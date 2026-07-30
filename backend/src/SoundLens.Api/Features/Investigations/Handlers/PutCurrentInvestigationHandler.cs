using FastEndpoints;
using SoundLens.Api.Features.Import.Common;
using SoundLens.Api.Features.Investigations.Commands;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Handlers;

public sealed class PutCurrentInvestigationHandler(
    IImportedFileStore importedFileStore,
    IImportedRecordingMetadataReader metadataReader,
    IInvestigationSessionStore investigationStore)
    : CommandHandler<PutCurrentInvestigationCommand, InvestigationSession>
{
    public override Task<InvestigationSession> ExecuteAsync(
        PutCurrentInvestigationCommand command,
        CancellationToken ct = default)
    {
        var referenceFile = ResolveWav(command.ReferenceRecordingId, "reference");
        var targetFile = ResolveWav(command.TargetRecordingId, "target");

        ImportedRecordingInventoryItem reference;
        ImportedRecordingInventoryItem target;
        try
        {
            reference = metadataReader.Read(referenceFile);
            target = metadataReader.Read(targetFile);
        }
        catch (Exception exception) when (
            exception is InvalidDataException or
            NotSupportedException or
            EndOfStreamException or
            IOException)
        {
            ThrowError("Reference and target must be readable WAV recordings.");
            throw;
        }

        var existing = investigationStore.Current;
        if (existing is not null &&
            (importedFileStore.GetByRecordingId(existing.Reference.RecordingId) is null ||
             importedFileStore.GetByRecordingId(existing.Target.RecordingId) is null))
        {
            investigationStore.Clear();
            existing = null;
        }
        var session = new InvestigationSession(
            existing?.InvestigationId ?? $"inv_v1_{Guid.NewGuid():N}"[..31],
            existing?.Revision ?? 0,
            InvestigationStatuses.Draft,
            command.Question.Trim(),
            ToRecording(reference),
            ToRecording(target),
            new InvestigationContext(
                Normalize(command.Product),
                Normalize(command.Build),
                Normalize(command.Firmware),
                Normalize(command.TestCondition),
                Normalize(command.AcceptanceCriterion)),
            Plan: null,
            Steps: [],
            Activity: [],
            EvidenceReferences: [],
            Limitations: [],
            CompatibilityEvidence: null,
            LevelDynamicsEvidence: null,
            WaveformEvidence: null,
            SpectrumEvidence: null,
            GroundedFindings: null,
            Review: null);

        return Task.FromResult(investigationStore.Replace(session));
    }

    private ImportedFileSummary ResolveWav(string recordingId, string role)
    {
        var file = importedFileStore.GetByRecordingId(recordingId);
        if (file is null)
        {
            ThrowError($"The selected {role} recording is not available in the current import session.");
        }

        if (!string.Equals(Path.GetExtension(file!.FileName), ".wav", StringComparison.OrdinalIgnoreCase))
        {
            ThrowError($"The selected {role} recording must be a WAV file.");
        }

        return file;
    }

    private static InvestigationRecording ToRecording(ImportedRecordingInventoryItem recording) =>
        new(
            recording.RecordingId,
            recording.FileName,
            recording.SizeBytes,
            recording.DurationSeconds,
            recording.SampleRate,
            recording.Channels,
            recording.ChannelMode);

    private static string? Normalize(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
