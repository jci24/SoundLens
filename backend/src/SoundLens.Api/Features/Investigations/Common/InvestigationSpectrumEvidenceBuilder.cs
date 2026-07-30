using SoundLens.Api.Features.Comparisons.Common;
using SoundLens.Api.Features.Import.Common;
using SoundLens.Api.Features.Spectra.Common;
using SoundLens.Api.Features.Waveforms.Common;

namespace SoundLens.Api.Features.Investigations.Common;

public sealed class InvestigationSpectrumEvidenceBuilder(
    IImportedFileStore importedFileStore,
    IWaveformService waveformService,
    ISpectrumService spectrumService,
    SignalAlignmentService alignmentService,
    RecordingComparisonProvenanceService provenanceService)
{
    public const int RequestedFftSize = 4096;
    public const int RequestedBinCount = RequestedFftSize / 2 + 1;

    public async Task<InvestigationSpectrumEvidence> BuildAsync(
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
            throw new InvalidDataException("The selected WAV recordings could not be decoded for spectrum review.");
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
            throw new InvalidDataException("No aligned signal pair is available for spectrum review.");
        }

        var selectedIds = alignedSignals
            .SelectMany(pair => new[] { pair.SignalIdA, pair.SignalIdB })
            .ToArray();
        var spectrum = spectrumService.BuildFrequencySpectra(
            [verified.FileA, verified.FileB],
            RequestedBinCount,
            RequestedFftSize,
            selectedIds,
            startTimeSeconds: null,
            endTimeSeconds: null,
            ct);
        var signalsById = spectrum.SelectedSignals.ToDictionary(signal => signal.SignalId, StringComparer.Ordinal);
        if (selectedIds.Any(id =>
                !signalsById.TryGetValue(id, out var signal) ||
                signal.Points.Count == 0))
        {
            throw new InvalidDataException("An aligned spectrum signal became unavailable during execution.");
        }

        var method = new RecordingComparisonMetricMethod(
            "relative_line_spectrum",
            "Relative line spectrum",
            "dB rel.",
            "soundlens_rectangular_line_spectrum",
            "1",
            "One-sided relative-amplitude FFT line spectrum using a rectangular window and no overlap.");
        var specification = new RecordingComparisonAnalysisSpecification(
            "investigation-spectrum-v1",
            "full_duration",
            "overlay_only",
            $"requested_bins={RequestedBinCount};requested_fft={RequestedFftSize};actual_fft={spectrum.Analysis.FftLength}",
            [method]);
        var provenance = provenanceService.Create(
            verified,
            specification,
            alignedSignals,
            regionOfInterest: null);
        var limitations = provenance.Limitations
            .Select(limitation => limitation.Detail)
            .Concat(spectrum.Analysis.FftLength < RequestedFftSize
                ? [$"FFT length was reduced to {spectrum.Analysis.FftLength} samples because the selected full-duration signal was shorter than {RequestedFftSize} samples."]
                : [])
            .Append("Relative dB values are not calibrated physical SPL.")
            .Append("Spectral findings identify bounded signal features; they do not establish audibility or cause.")
            .Distinct(StringComparer.Ordinal)
            .ToArray();
        var referenceIds = alignedSignals.Select(pair => pair.SignalIdA).ToHashSet(StringComparer.Ordinal);

        return new InvestigationSpectrumEvidence(
            "E-04",
            InvestigationPlanFactory.SpectrumCapabilityId,
            "full_duration",
            RequestedBinCount,
            RequestedFftSize,
            spectrum.Analysis.FftLength,
            spectrum.Analysis.FrequencyResolutionHz,
            spectrum.Analysis.Window,
            spectrum.Analysis.SpectrumType,
            spectrum.Analysis.AmplitudeUnit,
            alignedSignals.Select(pair => new InvestigationSpectrumSignalPair(
                pair.SignalIdA,
                pair.DisplayNameA,
                pair.SignalIdB,
                pair.DisplayNameB,
                Math.Min(
                    signalsById[pair.SignalIdA].Points[^1].FrequencyHz,
                    signalsById[pair.SignalIdB].Points[^1].FrequencyHz)))
                .ToArray(),
            spectrum.SelectedSignals
                .SelectMany(signal => signal.Findings.Select(finding => new InvestigationSpectrumFinding(
                    signal.SignalId,
                    referenceIds.Contains(signal.SignalId) ? "reference" : "target",
                    finding.Category,
                    finding.Severity,
                    finding.Label,
                    finding.Detail)))
                .ToArray(),
            limitations,
            ToSnapshot(provenance));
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
}
