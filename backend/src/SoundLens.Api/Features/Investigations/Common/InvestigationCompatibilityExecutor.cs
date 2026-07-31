using FastEndpoints;
using Microsoft.Extensions.Logging;
using SoundLens.Api.Features.Comparisons.Commands;
using SoundLens.Api.Features.Comparisons.Common;
using SoundLens.Api.Features.Import.Common;
using SoundLens.Api.Features.Waveforms.Common;

namespace SoundLens.Api.Features.Investigations.Common;

public sealed class InvestigationCompatibilityExecutor(
    IImportedFileStore importedFileStore,
    IWaveformService waveformService,
    SignalAlignmentService alignmentService,
    RecordingComparisonIntegrityService integrityService,
    RecordingComparisonProvenanceService provenanceService,
    InvestigationSpectrumEvidenceBuilder spectrumEvidenceBuilder,
    IInvestigationSynthesisService synthesisService,
    IInvestigationSessionStore investigationStore,
    ILogger<InvestigationCompatibilityExecutor> logger)
{
    public async Task<InvestigationSession> ExecuteAsync(
        long revision,
        string planFingerprint,
        Action<InvestigationActivityEvent> onActivity,
        CancellationToken ct)
    {
        var running = BeginRun(revision, planFingerprint, onActivity);
        try
        {
            var compatibility = await BuildCompatibilityAsync(running, ct);
            running = CompleteCompatibility(running.Revision, planFingerprint, compatibility, onActivity);

            if (running.Plan!.Steps.Any(step =>
                    step.CapabilityId == InvestigationPlanFactory.LevelDynamicsCapabilityId))
            {
                running = StartLevelDynamics(running.Revision, planFingerprint, onActivity);
                try
                {
                    var dynamics = await BuildLevelDynamicsAsync(running, ct);
                    running = CompleteLevelDynamics(
                        running.Revision,
                        planFingerprint,
                        dynamics,
                        onActivity);
                }
                catch (OperationCanceledException) when (ct.IsCancellationRequested)
                {
                    throw;
                }
                catch (Exception exception)
                {
                    running = SkipLevelDynamics(
                        running.Revision,
                        planFingerprint,
                        SafeFailure(exception),
                        onActivity);
                }
            }

            if (running.Plan!.Steps.Any(step =>
                    step.CapabilityId == InvestigationPlanFactory.WaveformCapabilityId))
            {
                running = StartWaveform(running.Revision, planFingerprint, onActivity);
                try
                {
                    var waveform = await BuildWaveformAsync(running, ct);
                    running = CompleteWaveform(
                        running.Revision,
                        planFingerprint,
                        waveform,
                        onActivity);
                }
                catch (OperationCanceledException) when (ct.IsCancellationRequested)
                {
                    throw;
                }
                catch (Exception exception)
                {
                    running = SkipWaveform(
                        running.Revision,
                        planFingerprint,
                        SafeFailure(exception),
                        onActivity);
                }
            }

            if (running.Plan!.Steps.Any(step =>
                    step.CapabilityId == InvestigationPlanFactory.SpectrumCapabilityId))
            {
                running = StartSpectrum(running.Revision, planFingerprint, onActivity);
                try
                {
                    var spectrum = await spectrumEvidenceBuilder.BuildAsync(running, ct);
                    running = CompleteSpectrum(
                        running.Revision,
                        planFingerprint,
                        spectrum,
                        onActivity);
                }
                catch (OperationCanceledException) when (ct.IsCancellationRequested)
                {
                    throw;
                }
                catch (Exception exception)
                {
                    running = SkipSpectrum(
                        running.Revision,
                        planFingerprint,
                        SafeFailure(exception),
                        onActivity);
                }
            }

            running = StartSynthesis(running.Revision, planFingerprint, onActivity);
            var observations = InvestigationFindingsBuilder.BuildObserved(running);
            try
            {
                var synthesis = await synthesisService.SynthesizeAsync(running, observations, ct);
                running = CompleteSynthesis(
                    running.Revision,
                    planFingerprint,
                    observations,
                    synthesis,
                    onActivity);
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception exception)
            {
                logger.LogWarning(
                    "Investigation synthesis fell back after {FailureCategory}.",
                    SynthesisFailureCategory(exception));
                running = CompleteSynthesisFallback(
                    running.Revision,
                    planFingerprint,
                    observations,
                    "AI answer was unavailable or did not satisfy the grounded-output contract.",
                    onActivity);
            }

            return FinishRun(running.Revision, planFingerprint);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            TryFinish(running.Revision, planFingerprint, InvestigationStatuses.Cancelled,
                "Execution was cancelled before the approved plan completed.");
            throw;
        }
        catch (Exception exception)
        {
            TryFinish(running.Revision, planFingerprint, InvestigationStatuses.Failed,
                SafeFailure(exception));
            throw;
        }
    }

    private InvestigationSession BeginRun(
        long revision,
        string planFingerprint,
        Action<InvestigationActivityEvent> onActivity) =>
        investigationStore.Update(revision, session =>
        {
            ValidateApprovedPlan(session, planFingerprint);
            var activity = NewActivity(
                session,
                "Execute the approved evidence plan.",
                "Resolving current inputs and deterministic comparison integrity evidence.",
                "running",
                [],
                []);
            onActivity(activity);
            return session with
            {
                Status = InvestigationStatuses.Running,
                Steps = session.Plan!.Steps
                    .Select((step, index) => new InvestigationStepState(
                        step.StepId,
                        index == 0 ? "running" : "pending",
                        []))
                    .ToArray(),
                Activity = [.. session.Activity, activity],
                EvidenceReferences = [],
                CompatibilityEvidence = null,
                LevelDynamicsEvidence = null,
                WaveformEvidence = null,
                SpectrumEvidence = null,
                GroundedFindings = null,
                Review = null
            };
        });

    private async Task<CompatibilityResult> BuildCompatibilityAsync(
        InvestigationSession running,
        CancellationToken ct)
    {
        var referenceFile = importedFileStore.GetByRecordingId(running.Reference.RecordingId)
            ?? throw new InvalidDataException("The reference recording is no longer available.");
        var targetFile = importedFileStore.GetByRecordingId(running.Target.RecordingId)
            ?? throw new InvalidDataException("The target recording is no longer available.");
        var verified = await provenanceService.VerifyInputsAsync(referenceFile, targetFile, ct);
        var waveform = waveformService.BuildTimeWaveforms(
            [verified.FileA, verified.FileB],
            WaveformOptions.MinimumBinCount,
            selectedSignalIds: null,
            startTimeSeconds: null,
            endTimeSeconds: null,
            ct);
        var reference = waveform.Recordings.SingleOrDefault(item =>
            item.RecordingId == running.Reference.RecordingId);
        var target = waveform.Recordings.SingleOrDefault(item =>
            item.RecordingId == running.Target.RecordingId);
        if (reference is null || target is null)
        {
            throw new InvalidDataException("The selected WAV recordings could not be decoded for compatibility review.");
        }

        var alignment = alignmentService.Align(reference, target);
        var alignedSignals = alignment.Entries
            .Where(entry =>
                entry.Outcome == SignalAlignmentOutcome.Matched &&
                entry.Source is not null &&
                entry.Target is not null)
            .Select(entry => new RecordingComparisonSignalPair(
                entry.Source!.SignalId,
                entry.Source.DisplayName,
                entry.Source.ChannelIndex,
                entry.Target!.SignalId,
                entry.Target.DisplayName,
                entry.Target.ChannelIndex,
                entry.Basis))
            .ToArray();
        var integrity = integrityService.Assess(
            reference,
            target,
            alignment,
            waveform.SelectedSignals,
            regionOfInterest: null);
        var specification = new RecordingComparisonAnalysisSpecification(
            "comparison-integrity-v1",
            "full_duration",
            "not_applicable",
            "not_applicable",
            []);
        var provenance = provenanceService.Create(
            verified,
            specification,
            alignedSignals,
            regionOfInterest: null);
        var limitations = integrity.Checks
            .Where(check => check.Status is "limited" or "unknown")
            .Select(check => check.Detail)
            .Concat(provenance.Limitations.Select(limitation => limitation.Detail))
            .Distinct(StringComparer.Ordinal)
            .ToArray();
        var evidence = new InvestigationCompatibilityEvidence(
            "E-01",
            InvestigationPlanFactory.CompatibilityCapabilityId,
            "full_duration",
            integrity.Status,
            new RecordingPairSnapshot(
                running.Reference.RecordingId,
                running.Reference.FileName,
                running.Target.RecordingId,
                running.Target.FileName),
            integrity.Checks
                .Select(check => new InvestigationCompatibilityCheck(
                    check.Code,
                    check.Status,
                    check.Label,
                    check.Detail))
                .ToArray(),
            limitations,
            ToSnapshot(provenance));
        return new CompatibilityResult(evidence, limitations, provenance.EvidenceFingerprint);
    }

    private InvestigationSession CompleteCompatibility(
        long revision,
        string planFingerprint,
        CompatibilityResult result,
        Action<InvestigationActivityEvent> onActivity) =>
        investigationStore.Update(revision, session =>
        {
            EnsureRunningPlan(session, planFingerprint);
            var activity = NewActivity(
                session,
                "Make compatibility evidence available for engineer review.",
                "Completed deterministic comparison integrity and provenance checks.",
                "completed",
                ["E-01"],
                result.Limitations);
            onActivity(activity);
            return session with
            {
                Steps = session.Steps
                    .Select((step, index) => index == 0
                        ? step with { Status = "completed", EvidenceIds = ["E-01"] }
                        : step)
                    .ToArray(),
                Activity = [.. session.Activity, activity],
                EvidenceReferences =
                [
                    new InvestigationEvidenceReference(
                        "E-01",
                        InvestigationPlanFactory.CompatibilityCapabilityId,
                        "full_duration",
                        result.ProvenanceFingerprint)
                ],
                Limitations = result.Limitations,
                CompatibilityEvidence = result.Evidence
            };
        });

    private InvestigationSession StartLevelDynamics(
        long revision,
        string planFingerprint,
        Action<InvestigationActivityEvent> onActivity) =>
        investigationStore.Update(revision, session =>
        {
            EnsureRunningPlan(session, planFingerprint);
            var activity = NewActivity(
                session,
                "Execute the approved level and dynamics step.",
                "Computing aligned peak, RMS, crest-factor, and clipping evidence.",
                "running",
                [],
                []);
            onActivity(activity);
            return session with
            {
                Steps = session.Steps
                    .Select(step => IsCapabilityStep(session, step, InvestigationPlanFactory.LevelDynamicsCapabilityId)
                        ? step with { Status = "running" }
                        : step)
                    .ToArray(),
                Activity = [.. session.Activity, activity]
            };
        });

    private static async Task<InvestigationLevelDynamicsEvidence> BuildLevelDynamicsAsync(
        InvestigationSession running,
        CancellationToken ct)
    {
        var comparison = await new GetRecordingComparisonCommand(
            running.Reference.RecordingId,
            running.Target.RecordingId,
            StartTimeSeconds: null,
            EndTimeSeconds: null).ExecuteAsync(ct);

        return new InvestigationLevelDynamicsEvidence(
            "E-02",
            InvestigationPlanFactory.LevelDynamicsCapabilityId,
            "full_duration",
            comparison.AnalysisSpecification.DifferenceConvention,
            comparison.SignalObservations.Select(observation => new InvestigationLevelDynamicsObservation(
                observation.SignalIdA,
                observation.DisplayNameA,
                observation.SignalIdB,
                observation.DisplayNameB,
                observation.PeakAmplitudeA,
                observation.PeakAmplitudeB,
                observation.PeakAmplitudeDelta,
                observation.RmsAmplitudeA,
                observation.RmsAmplitudeB,
                observation.RmsAmplitudeDelta,
                observation.CrestFactorA,
                observation.CrestFactorB,
                observation.CrestFactorDelta,
                observation.ClippingSampleCountA,
                observation.ClippingSampleCountB,
                observation.ClippingSampleCountDelta)).ToArray(),
            comparison.AggregateMetrics.Select(metric => new InvestigationMetricAggregate(
                metric.MetricKey,
                metric.Unit,
                metric.ComparedPairCount,
                metric.MissingValueCount,
                metric.MeanDifference,
                metric.MedianDifference,
                metric.MinimumDifference,
                metric.MaximumDifference,
                metric.Spread)).ToArray(),
            comparison.AnalysisSpecification.MetricMethods.Select(method => new InvestigationMetricMethod(
                method.MetricKey,
                method.Label,
                method.Unit,
                method.MethodId,
                method.MethodVersion,
                method.Definition)).ToArray(),
            comparison.Limitations.Select(limitation => limitation.Detail)
                .Concat(comparison.AnalysisProvenance.Limitations.Select(limitation => limitation.Detail))
                .Append("Digital full-scale values are not calibrated physical SPL.")
                .Distinct(StringComparer.Ordinal)
                .ToArray(),
            ToSnapshot(comparison.AnalysisProvenance));
    }

    private InvestigationSession CompleteLevelDynamics(
        long revision,
        string planFingerprint,
        InvestigationLevelDynamicsEvidence evidence,
        Action<InvestigationActivityEvent> onActivity) =>
        investigationStore.Update(revision, session =>
        {
            EnsureRunningPlan(session, planFingerprint);
            var activity = NewActivity(
                session,
                "Make level and dynamics evidence available for engineer review.",
                "Completed deterministic aligned level and dynamics measurements.",
                "completed",
                ["E-02"],
                evidence.Limitations);
            onActivity(activity);
            return session with
            {
                Steps = session.Steps
                    .Select(step => IsCapabilityStep(session, step, InvestigationPlanFactory.LevelDynamicsCapabilityId)
                        ? step with { Status = "completed", EvidenceIds = ["E-02"] }
                        : step)
                    .ToArray(),
                Activity = [.. session.Activity, activity],
                EvidenceReferences =
                [
                    .. session.EvidenceReferences,
                    new InvestigationEvidenceReference(
                        "E-02",
                        InvestigationPlanFactory.LevelDynamicsCapabilityId,
                        "full_duration",
                        evidence.Provenance.EvidenceFingerprint)
                ],
                Limitations = session.Limitations.Concat(evidence.Limitations)
                    .Distinct(StringComparer.Ordinal)
                    .ToArray(),
                LevelDynamicsEvidence = evidence
            };
        });

    private InvestigationSession SkipLevelDynamics(
        long revision,
        string planFingerprint,
        string limitation,
        Action<InvestigationActivityEvent> onActivity) =>
        investigationStore.Update(revision, session =>
        {
            EnsureRunningPlan(session, planFingerprint);
            var activity = NewActivity(
                session,
                "Preserve completed evidence when optional analysis is unavailable.",
                "Level and dynamics evidence was skipped with an explicit limitation.",
                "skipped",
                [],
                [limitation]);
            onActivity(activity);
            return session with
            {
                Steps = session.Steps
                    .Select(step => IsCapabilityStep(session, step, InvestigationPlanFactory.LevelDynamicsCapabilityId)
                        ? step with { Status = "skipped" }
                        : step)
                    .ToArray(),
                Activity = [.. session.Activity, activity],
                Limitations = session.Limitations.Append(limitation)
                    .Distinct(StringComparer.Ordinal)
                    .ToArray()
            };
        });

    private InvestigationSession StartWaveform(
        long revision,
        string planFingerprint,
        Action<InvestigationActivityEvent> onActivity) =>
        investigationStore.Update(revision, session =>
        {
            EnsureRunningPlan(session, planFingerprint);
            var activity = NewActivity(
                session,
                "Execute the approved time-domain step.",
                "Computing aligned full-duration waveform envelopes at 1,200 bins.",
                "running",
                [],
                []);
            onActivity(activity);
            return session with
            {
                Steps = session.Steps
                    .Select(step => IsCapabilityStep(session, step, InvestigationPlanFactory.WaveformCapabilityId)
                        ? step with { Status = "running" }
                        : step)
                    .ToArray(),
                Activity = [.. session.Activity, activity]
            };
        });

    private async Task<InvestigationWaveformEvidence> BuildWaveformAsync(
        InvestigationSession running,
        CancellationToken ct)
    {
        var referenceFile = importedFileStore.GetByRecordingId(running.Reference.RecordingId)
            ?? throw new InvalidDataException("The reference recording is no longer available.");
        var targetFile = importedFileStore.GetByRecordingId(running.Target.RecordingId)
            ?? throw new InvalidDataException("The target recording is no longer available.");
        var verified = await provenanceService.VerifyInputsAsync(referenceFile, targetFile, ct);
        var waveform = waveformService.BuildTimeWaveforms(
            [verified.FileA, verified.FileB],
            WaveformOptions.MinimumBinCount,
            selectedSignalIds: null,
            startTimeSeconds: null,
            endTimeSeconds: null,
            ct);
        var reference = waveform.Recordings.SingleOrDefault(item =>
            item.RecordingId == running.Reference.RecordingId);
        var target = waveform.Recordings.SingleOrDefault(item =>
            item.RecordingId == running.Target.RecordingId);
        if (reference is null || target is null)
        {
            throw new InvalidDataException("The selected WAV recordings could not be decoded for waveform review.");
        }

        var alignment = alignmentService.Align(reference, target);
        var alignedSignals = alignment.Entries
            .Where(entry =>
                entry.Outcome == SignalAlignmentOutcome.Matched &&
                entry.Source is not null &&
                entry.Target is not null)
            .Select(entry => new RecordingComparisonSignalPair(
                entry.Source!.SignalId,
                entry.Source.DisplayName,
                entry.Source.ChannelIndex,
                entry.Target!.SignalId,
                entry.Target.DisplayName,
                entry.Target.ChannelIndex,
                entry.Basis))
            .ToArray();
        if (alignedSignals.Length == 0)
        {
            throw new InvalidDataException("No aligned signal pair is available for waveform review.");
        }

        var selectedIds = alignedSignals
            .SelectMany(pair => new[] { pair.SignalIdA, pair.SignalIdB })
            .ToArray();
        var selected = waveformService.BuildTimeWaveforms(
            [verified.FileA, verified.FileB],
            WaveformOptions.DefaultBinCount,
            selectedIds,
            startTimeSeconds: null,
            endTimeSeconds: null,
            ct);
        var signalsById = selected.SelectedSignals.ToDictionary(signal => signal.SignalId, StringComparer.Ordinal);
        if (selectedIds.Any(id => !signalsById.ContainsKey(id)))
        {
            throw new InvalidDataException("An aligned waveform signal became unavailable during execution.");
        }

        var method = new RecordingComparisonMetricMethod(
            "waveform_envelope",
            "Waveform envelope",
            "normalized_fs",
            "soundlens_min_max_waveform_envelope",
            "1",
            "Minimum and maximum normalized sample amplitude in each backend-computed time bin.");
        var specification = new RecordingComparisonAnalysisSpecification(
            "investigation-waveform-v1",
            "full_duration",
            "overlay_only",
            $"bin_count={WaveformOptions.DefaultBinCount}",
            [method]);
        var provenance = provenanceService.Create(
            verified,
            specification,
            alignedSignals,
            regionOfInterest: null);
        var limitations = provenance.Limitations
            .Select(limitation => limitation.Detail)
            .Append("Waveform envelopes are decimated min/max evidence and do not preserve every source sample.")
            .Append("Normalized digital amplitude is not calibrated physical SPL.")
            .Distinct(StringComparer.Ordinal)
            .ToArray();

        return new InvestigationWaveformEvidence(
            "E-03",
            InvestigationPlanFactory.WaveformCapabilityId,
            "full_duration",
            WaveformOptions.DefaultBinCount,
            "normalized_fs",
            method.MethodId,
            method.MethodVersion,
            alignedSignals.Select(pair => new InvestigationWaveformSignalPair(
                pair.SignalIdA,
                pair.DisplayNameA,
                pair.SignalIdB,
                pair.DisplayNameB,
                Math.Min(signalsById[pair.SignalIdA].DurationSeconds, signalsById[pair.SignalIdB].DurationSeconds)))
                .ToArray(),
            limitations,
            ToSnapshot(provenance));
    }

    private InvestigationSession CompleteWaveform(
        long revision,
        string planFingerprint,
        InvestigationWaveformEvidence evidence,
        Action<InvestigationActivityEvent> onActivity) =>
        investigationStore.Update(revision, session =>
        {
            EnsureRunningPlan(session, planFingerprint);
            var activity = NewActivity(
                session,
                "Make time-domain evidence available for engineer review.",
                "Completed deterministic aligned waveform envelope generation.",
                "completed",
                ["E-03"],
                evidence.Limitations);
            onActivity(activity);
            return session with
            {
                Steps = session.Steps
                    .Select(step => IsCapabilityStep(session, step, InvestigationPlanFactory.WaveformCapabilityId)
                        ? step with { Status = "completed", EvidenceIds = ["E-03"] }
                        : step)
                    .ToArray(),
                Activity = [.. session.Activity, activity],
                EvidenceReferences =
                [
                    .. session.EvidenceReferences,
                    new InvestigationEvidenceReference(
                        "E-03",
                        InvestigationPlanFactory.WaveformCapabilityId,
                        "full_duration",
                        evidence.Provenance.EvidenceFingerprint)
                ],
                Limitations = session.Limitations.Concat(evidence.Limitations)
                    .Distinct(StringComparer.Ordinal)
                    .ToArray(),
                WaveformEvidence = evidence
            };
        });

    private InvestigationSession SkipWaveform(
        long revision,
        string planFingerprint,
        string limitation,
        Action<InvestigationActivityEvent> onActivity) =>
        investigationStore.Update(revision, session =>
        {
            EnsureRunningPlan(session, planFingerprint);
            var activity = NewActivity(
                session,
                "Preserve completed evidence when optional analysis is unavailable.",
                "Waveform evidence was skipped with an explicit limitation.",
                "skipped",
                [],
                [limitation]);
            onActivity(activity);
            return session with
            {
                Steps = session.Steps
                    .Select(step => IsCapabilityStep(session, step, InvestigationPlanFactory.WaveformCapabilityId)
                        ? step with { Status = "skipped" }
                        : step)
                    .ToArray(),
                Activity = [.. session.Activity, activity],
                Limitations = session.Limitations.Append(limitation)
                    .Distinct(StringComparer.Ordinal)
                    .ToArray()
            };
        });

    private InvestigationSession StartSpectrum(
        long revision,
        string planFingerprint,
        Action<InvestigationActivityEvent> onActivity) =>
        investigationStore.Update(revision, session =>
        {
            EnsureRunningPlan(session, planFingerprint);
            var activity = NewActivity(
                session,
                "Execute the approved frequency-domain step.",
                "Computing aligned relative line spectra with the validated FFT method.",
                "running",
                [],
                []);
            onActivity(activity);
            return session with
            {
                Steps = session.Steps
                    .Select(step => IsCapabilityStep(session, step, InvestigationPlanFactory.SpectrumCapabilityId)
                        ? step with { Status = "running" }
                        : step)
                    .ToArray(),
                Activity = [.. session.Activity, activity]
            };
        });

    private InvestigationSession CompleteSpectrum(
        long revision,
        string planFingerprint,
        InvestigationSpectrumEvidence evidence,
        Action<InvestigationActivityEvent> onActivity) =>
        investigationStore.Update(revision, session =>
        {
            EnsureRunningPlan(session, planFingerprint);
            var activity = NewActivity(
                session,
                "Make frequency-domain evidence available for engineer review.",
                "Completed deterministic aligned relative line spectra.",
                "completed",
                ["E-04"],
                evidence.Limitations);
            onActivity(activity);
            return session with
            {
                Steps = session.Steps
                    .Select(step => IsCapabilityStep(session, step, InvestigationPlanFactory.SpectrumCapabilityId)
                        ? step with { Status = "completed", EvidenceIds = ["E-04"] }
                        : step)
                    .ToArray(),
                Activity = [.. session.Activity, activity],
                EvidenceReferences =
                [
                    .. session.EvidenceReferences,
                    new InvestigationEvidenceReference(
                        "E-04",
                        InvestigationPlanFactory.SpectrumCapabilityId,
                        "full_duration",
                        evidence.Provenance.EvidenceFingerprint)
                ],
                Limitations = session.Limitations.Concat(evidence.Limitations)
                    .Distinct(StringComparer.Ordinal)
                    .ToArray(),
                SpectrumEvidence = evidence
            };
        });

    private InvestigationSession SkipSpectrum(
        long revision,
        string planFingerprint,
        string limitation,
        Action<InvestigationActivityEvent> onActivity) =>
        investigationStore.Update(revision, session =>
        {
            EnsureRunningPlan(session, planFingerprint);
            var activity = NewActivity(
                session,
                "Preserve completed evidence when optional analysis is unavailable.",
                "Spectrum evidence was skipped with an explicit limitation.",
                "skipped",
                [],
                [limitation]);
            onActivity(activity);
            return session with
            {
                Steps = session.Steps
                    .Select(step => IsCapabilityStep(session, step, InvestigationPlanFactory.SpectrumCapabilityId)
                        ? step with { Status = "skipped" }
                        : step)
                    .ToArray(),
                Activity = [.. session.Activity, activity],
                Limitations = session.Limitations.Append(limitation)
                    .Distinct(StringComparer.Ordinal)
                    .ToArray()
            };
        });

    private InvestigationSession StartSynthesis(
        long revision,
        string planFingerprint,
        Action<InvestigationActivityEvent> onActivity) =>
        investigationStore.Update(revision, session =>
        {
            EnsureRunningPlan(session, planFingerprint);
            var activity = NewActivity(
                session,
                "Prepare evidence-linked answer and evidence order.",
                "Providing compact structured evidence, methods, and limitations to the synthesis model.",
                "running",
                session.EvidenceReferences.Select(reference => reference.EvidenceId).ToArray(),
                []);
            onActivity(activity);
            return session with { Activity = [.. session.Activity, activity] };
        });

    private InvestigationSession CompleteSynthesis(
        long revision,
        string planFingerprint,
        IReadOnlyList<InvestigationFindingStatement> observations,
        GeneratedInvestigationSynthesis synthesis,
        Action<InvestigationActivityEvent> onActivity) =>
        investigationStore.Update(revision, session =>
        {
            EnsureRunningPlan(session, planFingerprint);
            var evidenceIds = session.EvidenceReferences
                .Select(reference => reference.EvidenceId)
                .ToArray();
            var activity = NewActivity(
                session,
                "Make grounded findings available for engineer review.",
                "Validated evidence citations and bounded AI curation.",
                "completed",
                evidenceIds,
                []);
            var keyFindings = synthesis.RankedObservationIndexes
                .Select(index => observations[index])
                .ToArray();
            var primaryEvidenceIds = synthesis.Answer.EvidenceIds
                .Concat(keyFindings.SelectMany(finding => finding.EvidenceIds))
                .Distinct(StringComparer.Ordinal)
                .Take(2)
                .ToArray();
            onActivity(activity);
            return session with
            {
                Activity = [.. session.Activity, activity],
                GroundedFindings = new InvestigationGroundedFindings(
                    "available",
                    synthesis.Answer,
                    keyFindings,
                    observations,
                    synthesis.NextActions,
                    primaryEvidenceIds,
                    [])
            };
        });

    private InvestigationSession CompleteSynthesisFallback(
        long revision,
        string planFingerprint,
        IReadOnlyList<InvestigationFindingStatement> observations,
        string limitation,
        Action<InvestigationActivityEvent> onActivity) =>
        investigationStore.Update(revision, session =>
        {
            EnsureRunningPlan(session, planFingerprint);
            var evidenceIds = session.EvidenceReferences
                .Select(reference => reference.EvidenceId)
                .ToArray();
            var activity = NewActivity(
                session,
                "Preserve deterministic findings when the AI answer is unavailable.",
                "Completed the investigation with deterministic observations and an explicit AI-answer limitation.",
                "limited",
                evidenceIds,
                [limitation]);
            onActivity(activity);
            return session with
            {
                Activity = [.. session.Activity, activity],
                Limitations = session.Limitations.Append(limitation)
                    .Distinct(StringComparer.Ordinal)
                    .ToArray(),
                GroundedFindings = new InvestigationGroundedFindings(
                    "unavailable",
                    null,
                    [],
                    observations,
                    [InvestigationFindingsBuilder.BuildFallbackNextAction(session)],
                    [],
                    [limitation])
            };
        });

    private InvestigationSession FinishRun(long revision, string planFingerprint) =>
        investigationStore.Update(revision, session =>
        {
            EnsureRunningPlan(session, planFingerprint);
            return session with { Status = InvestigationStatuses.AwaitingApproval };
        });

    private void TryFinish(
        long runningRevision,
        string planFingerprint,
        string status,
        string limitation)
    {
        try
        {
            investigationStore.Update(runningRevision, session =>
            {
                EnsureRunningPlan(session, planFingerprint);
                return session with
                {
                    Status = status,
                    Steps = session.Steps
                        .Select(step => step.Status == "completed"
                            ? step
                            : step with { Status = status })
                        .ToArray(),
                    Activity =
                    [
                        .. session.Activity,
                        NewActivity(
                            session,
                            "Stop deterministic execution safely.",
                            status == InvestigationStatuses.Cancelled
                                ? "Execution cancelled."
                                : "Execution failed without replacing completed evidence.",
                            status,
                            [],
                            [limitation])
                    ],
                    Limitations = session.Limitations.Append(limitation)
                        .Distinct(StringComparer.Ordinal)
                        .ToArray()
                };
            });
        }
        catch (InvestigationStateException)
        {
            // A replaced investigation must never be overwritten by a late completion.
        }
    }

    private static InvestigationProvenanceSnapshot ToSnapshot(
        RecordingComparisonAnalysisProvenance provenance) =>
        new(
            provenance.ContractVersion,
            provenance.RecordingA.Algorithm,
            provenance.RecordingA.Value,
            provenance.RecordingB.Algorithm,
            provenance.RecordingB.Value,
            provenance.ImplementationId,
            provenance.ImplementationVersion,
            provenance.ApplicationBuildVersion,
            provenance.DecoderId,
            provenance.DecoderVersion,
            provenance.ParameterFingerprint,
            provenance.EvidenceFingerprint,
            provenance.Limitations.Select(limitation => limitation.Detail).ToArray());

    private static void ValidateApprovedPlan(
        InvestigationSession session,
        string fingerprint)
    {
        if (session.Status != InvestigationStatuses.Approved || session.Plan is null)
        {
            throw new InvestigationStateException("Only an approved plan can be executed.");
        }
        if (!string.Equals(session.Plan.Fingerprint, fingerprint, StringComparison.Ordinal))
        {
            throw new InvestigationStateException("The plan changed. Refresh before execution.");
        }
    }

    private static void EnsureRunningPlan(
        InvestigationSession session,
        string fingerprint)
    {
        if (session.Status != InvestigationStatuses.Running ||
            session.Plan is null ||
            !string.Equals(session.Plan.Fingerprint, fingerprint, StringComparison.Ordinal))
        {
            throw new InvestigationStateException("The running investigation changed before completion.");
        }
    }

    private static bool IsCapabilityStep(
        InvestigationSession session,
        InvestigationStepState state,
        string capabilityId) =>
        session.Plan!.Steps.Any(step =>
            step.StepId == state.StepId &&
            step.CapabilityId == capabilityId);

    private static InvestigationActivityEvent NewActivity(
        InvestigationSession session,
        string intent,
        string action,
        string status,
        IReadOnlyList<string> evidenceIds,
        IReadOnlyList<string> limitations) =>
        new(
            session.Activity.Count + 1,
            intent,
            action,
            status,
            evidenceIds,
            limitations);

    private static string SafeFailure(Exception exception) =>
        exception switch
        {
            InvalidDataException => exception.Message,
            ArgumentException => exception.Message,
            _ => "The requested evidence could not be produced safely."
        };

    private static string SynthesisFailureCategory(Exception exception) =>
        exception switch
        {
            InvalidDataException when exception.Message.Contains("not valid JSON", StringComparison.Ordinal) =>
                "invalid_json",
            InvalidDataException when exception.Message.Contains("cited evidence", StringComparison.Ordinal) ||
                                      exception.Message.Contains("citations were invalid", StringComparison.Ordinal) =>
                "invalid_citation",
            InvalidDataException when exception.Message.Contains("generated measurement", StringComparison.Ordinal) =>
                "generated_measurement",
            InvalidDataException when exception.Message.Contains("sound-pressure or standards", StringComparison.Ordinal) =>
                "physical_spl_or_standard",
            InvalidDataException when exception.Message.Contains("causal or perceptual", StringComparison.Ordinal) =>
                "causal_or_perceptual",
            InvalidDataException when exception.Message.Contains("pass or fail", StringComparison.Ordinal) =>
                "pass_fail",
            InvalidDataException when exception.Message.Contains("acceptance or rejection", StringComparison.Ordinal) =>
                "accept_reject",
            InvalidDataException when exception.Message.Contains("verdict", StringComparison.Ordinal) =>
                "verdict",
            InvalidDataException when exception.Message.Contains("requirements outcome", StringComparison.Ordinal) =>
                "requirements_outcome",
            InvalidDataException when exception.Message.Contains("text was invalid", StringComparison.Ordinal) =>
                "invalid_text",
            InvalidDataException => "invalid_shape",
            InvalidOperationException => "configuration",
            _ => "provider_or_transport"
        };

    private sealed record CompatibilityResult(
        InvestigationCompatibilityEvidence Evidence,
        IReadOnlyList<string> Limitations,
        string ProvenanceFingerprint);
}
