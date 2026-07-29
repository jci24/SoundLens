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
    IInvestigationSessionStore investigationStore)
{
    public async Task<InvestigationSession> ExecuteAsync(
        long revision,
        string planFingerprint,
        Action<InvestigationActivityEvent> onActivity,
        CancellationToken ct)
    {
        InvestigationSession running;
        try
        {
            running = investigationStore.Update(revision, session =>
            {
                ValidateApprovedPlan(session, planFingerprint);
                var activity = NewActivity(
                    session,
                    "Execute the approved compatibility step.",
                    "Resolving current inputs and deterministic comparison integrity evidence.",
                    "running",
                    [],
                    []);
                onActivity(activity);
                return session with
                {
                    Status = InvestigationStatuses.Running,
                    Steps = [new InvestigationStepState("step-1", "running", [])],
                    Activity = [.. session.Activity, activity]
                };
            });
        }
        catch
        {
            throw;
        }

        try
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
                InvestigationPlanFactory.CapabilityId,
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
                new InvestigationProvenanceSnapshot(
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
                    provenance.Limitations.Select(limitation => limitation.Detail).ToArray()));

            var completed = investigationStore.Update(running.Revision, session =>
            {
                EnsureRunningPlan(session, planFingerprint);
                var activity = NewActivity(
                    session,
                    "Make compatibility evidence available for engineer review.",
                    "Completed deterministic comparison integrity and provenance checks.",
                    "completed",
                    ["E-01"],
                    limitations);
                onActivity(activity);
                return session with
                {
                    Status = InvestigationStatuses.Completed,
                    Steps = [new InvestigationStepState("step-1", "completed", ["E-01"])],
                    Activity = [.. session.Activity, activity],
                    EvidenceReferences =
                    [
                        new InvestigationEvidenceReference(
                            "E-01",
                            InvestigationPlanFactory.CapabilityId,
                            "full_duration",
                            provenance.EvidenceFingerprint)
                    ],
                    Limitations = limitations,
                    CompatibilityEvidence = evidence
                };
            });
            return completed;
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            TryFinish(running.Revision, planFingerprint, InvestigationStatuses.Cancelled,
                "Execution was cancelled before compatibility evidence completed.");
            throw;
        }
        catch (Exception exception)
        {
            TryFinish(running.Revision, planFingerprint, InvestigationStatuses.Failed,
                SafeFailure(exception));
            throw;
        }
    }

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
                    Steps = [new InvestigationStepState("step-1", status, [])],
                    Activity =
                    [
                        .. session.Activity,
                        NewActivity(
                            session,
                            "Stop deterministic execution safely.",
                            status == InvestigationStatuses.Cancelled
                                ? "Execution cancelled."
                                : "Execution failed without producing evidence.",
                            status,
                            [],
                            [limitation])
                    ],
                    Limitations = [limitation]
                };
            });
        }
        catch (InvestigationStateException)
        {
            // A replaced investigation must never be overwritten by a late completion.
        }
    }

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
        exception is InvalidDataException
            ? exception.Message
            : "Compatibility execution failed before validated evidence was produced.";
}
