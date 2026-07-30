using SoundLens.Api.Features.Import.Common;

namespace SoundLens.Api.Features.Investigations.Common;

public sealed record PreparedInvestigationReport(
    InvestigationSession Investigation,
    DateTimeOffset ExportedAtUtc);

public sealed class InvestigationReportService(
    IInvestigationSessionStore investigationStore,
    IImportedFileStore importedFileStore)
{
    public PreparedInvestigationReport Prepare()
    {
        var investigation = investigationStore.Current ??
            throw new InvestigationStateException("The current investigation is unavailable.");
        if (investigation.Status is not (InvestigationStatuses.AwaitingApproval or InvestigationStatuses.Completed) ||
            investigation.Plan is null ||
            investigation.CompatibilityEvidence is null ||
            investigation.GroundedFindings is null)
        {
            throw new InvestigationStateException("A completed evidence run is required before export.");
        }
        if (importedFileStore.GetByRecordingId(investigation.Reference.RecordingId) is null ||
            importedFileStore.GetByRecordingId(investigation.Target.RecordingId) is null)
        {
            throw new InvestigationStateException("The investigation recordings are no longer available.");
        }

        var evidenceById = new Dictionary<string, object?>
        {
            ["E-01"] = investigation.CompatibilityEvidence,
            ["E-02"] = investigation.LevelDynamicsEvidence,
            ["E-03"] = investigation.WaveformEvidence,
            ["E-04"] = investigation.SpectrumEvidence
        };
        if (investigation.EvidenceReferences.Count == 0 ||
            investigation.EvidenceReferences.Any(reference =>
                !evidenceById.TryGetValue(reference.EvidenceId, out var evidence) || evidence is null))
        {
            throw new InvestigationStateException("The current evidence package is incomplete.");
        }

        return new PreparedInvestigationReport(investigation, DateTimeOffset.UtcNow);
    }
}
