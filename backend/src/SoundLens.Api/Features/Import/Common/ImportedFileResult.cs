namespace SoundLens.Api.Features.Import.Common;

public sealed record ImportedFileResult(
    string RecordingId,
    string FileName,
    long SizeBytes,
    string ContentType);
