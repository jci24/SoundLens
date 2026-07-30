using SoundLens.Api.Features.Comparisons.Common;
using SoundLens.Api.Features.Import.Common;
using SoundLens.Api.Features.Investigations.Common;
using SoundLens.Api.Features.Spectra.Common;
using SoundLens.Api.Features.Waveforms.Common;
using Microsoft.Extensions.Logging.Abstractions;

namespace SoundLens.Tests;

public sealed class InvestigationCancellationTests
{
    [Fact]
    public void Store_RejectsLateExecutionUpdateAfterCancellationRevision()
    {
        var store = new InMemoryInvestigationSessionStore();
        var plan = InvestigationPlanFactory.Create(new GeneratedInvestigationPlan(
            "Check compatibility.",
            "Check comparison integrity",
            "Review compatibility evidence.",
            [InvestigationPlanFactory.CompatibilityCapabilityId],
            []));
        var running = store.Replace(new InvestigationSession(
            "inv_cancel_race",
            0,
            InvestigationStatuses.Running,
            "Can these files be compared?",
            new InvestigationRecording("reference", "reference.wav", 1, 1, 48000, 1, "mono"),
            new InvestigationRecording("target", "target.wav", 1, 1, 48000, 1, "mono"),
            new InvestigationContext(null, null, null, null, null),
            plan,
            [new InvestigationStepState("step-1", "running", [])],
            [],
            [],
            [],
            null,
            null,
            null,
            null,
            null,
            null));

        var cancelled = store.Update(running.Revision, session => session with
        {
            Status = InvestigationStatuses.Cancelled,
            Steps = [new InvestigationStepState("step-1", "cancelled", [])]
        });

        Assert.Throws<InvestigationStateException>(() =>
            store.Update(running.Revision, session => session with
            {
                Status = InvestigationStatuses.AwaitingApproval
            }));
        Assert.Equal(cancelled, store.Current);
        Assert.Equal(InvestigationStatuses.Cancelled, store.Current!.Status);
    }

    [Fact]
    public async Task Executor_RecordsCancellationWithoutEvidence()
    {
        var paths = new[]
        {
            Path.Combine(Path.GetTempPath(), $"soundlens-cancel-a-{Guid.NewGuid():N}.wav"),
            Path.Combine(Path.GetTempPath(), $"soundlens-cancel-b-{Guid.NewGuid():N}.wav")
        };
        await File.WriteAllBytesAsync(paths[0], [1, 2, 3]);
        await File.WriteAllBytesAsync(paths[1], [4, 5, 6]);
        var files = new[]
        {
            new ImportedFileSummary("a.wav", 3, paths[0], "audio/wav"),
            new ImportedFileSummary("b.wav", 3, paths[1], "audio/wav")
        };
        var importedStore = new InMemoryImportedFileStore();
        importedStore.Replace(files);
        var investigationStore = new InMemoryInvestigationSessionStore();
        var plan = InvestigationPlanFactory.Create(new GeneratedInvestigationPlan(
            "Check compatibility.",
            "Check comparison integrity",
            "Review compatibility evidence.",
            [InvestigationPlanFactory.CompatibilityCapabilityId],
            []));
        var session = investigationStore.Replace(new InvestigationSession(
            "inv_v1_cancel",
            0,
            InvestigationStatuses.Approved,
            "Can these files be compared?",
            Recording(files[0]),
            Recording(files[1]),
            new InvestigationContext(null, null, null, null, null),
            plan,
            [new InvestigationStepState("step-1", "pending", [])],
            [],
            [],
            [],
            null,
            null,
            null,
            null,
            null,
            null));
        var alignmentService = new SignalAlignmentService();
        var provenanceService = new RecordingComparisonProvenanceService();
        var spectrumBuilder = new InvestigationSpectrumEvidenceBuilder(
            importedStore,
            new UnreachableWaveformService(),
            new SpectrumService(),
            alignmentService,
            provenanceService);
        var executor = new InvestigationCompatibilityExecutor(
            importedStore,
            new UnreachableWaveformService(),
            alignmentService,
            new RecordingComparisonIntegrityService(),
            provenanceService,
            spectrumBuilder,
            new UnreachableSynthesisService(),
            investigationStore,
            NullLogger<InvestigationCompatibilityExecutor>.Instance);
        using var cancellation = new CancellationTokenSource();
        cancellation.Cancel();

        try
        {
            await Assert.ThrowsAnyAsync<OperationCanceledException>(() => executor.ExecuteAsync(
                session.Revision,
                plan.Fingerprint,
                _ => { },
                cancellation.Token));

            Assert.Equal(InvestigationStatuses.Cancelled, investigationStore.Current!.Status);
            Assert.Empty(investigationStore.Current.EvidenceReferences);
            Assert.Contains(investigationStore.Current.Limitations, limitation =>
                limitation.Contains("cancelled", StringComparison.OrdinalIgnoreCase));
        }
        finally
        {
            foreach (var path in paths) File.Delete(path);
        }
    }

    private static InvestigationRecording Recording(ImportedFileSummary file) =>
        new(
            ImportedFileIdentity.BuildRecordingId(file),
            file.FileName,
            file.SizeBytes,
            0,
            0,
            1,
            "mono");

    private sealed class UnreachableWaveformService : IWaveformService
    {
        public TimeWaveformResponse BuildTimeWaveforms(
            IReadOnlyList<ImportedFileSummary> files,
            int requestedBinCount,
            IReadOnlyList<string>? selectedSignalIds,
            double? startTimeSeconds,
            double? endTimeSeconds,
            CancellationToken cancellationToken) =>
            throw new InvalidOperationException("Cancellation should occur before waveform decoding.");
    }

    private sealed class UnreachableSynthesisService : IInvestigationSynthesisService
    {
        public Task<GeneratedInvestigationSynthesis> SynthesizeAsync(
            InvestigationSession investigation,
            IReadOnlyList<InvestigationFindingStatement> observations,
            CancellationToken ct) =>
            throw new InvalidOperationException("Cancellation should occur before synthesis.");
    }
}
