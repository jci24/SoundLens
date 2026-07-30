namespace SoundLens.Api.Features.Investigations.Commands;

public sealed record InvestigationMarkdownExportResponse(
    string FileName,
    string Markdown);
