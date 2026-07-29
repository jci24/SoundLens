namespace SoundLens.Api.Features.Investigations.Common;

public sealed record InvestigationRecording(
    string RecordingId,
    string FileName,
    long SizeBytes,
    double DurationSeconds,
    int SampleRate,
    int Channels,
    string ChannelMode);

public sealed record InvestigationContext(
    string? Product,
    string? Build,
    string? Firmware,
    string? TestCondition,
    string? AcceptanceCriterion);

public sealed record InvestigationSession(
    string InvestigationId,
    long Revision,
    string Status,
    string Question,
    InvestigationRecording Reference,
    InvestigationRecording Target,
    InvestigationContext Context);

public static class InvestigationStatuses
{
    public const string Draft = "draft";
}
