namespace SoundLens.Api.Features.Investigations.Common;

public static class InvestigationReportFileName
{
    public static string Build(InvestigationSession investigation, string extension) =>
        $"soundlens-{investigation.InvestigationId}-{DateTimeOffset.UtcNow:yyyyMMdd-HHmmss}.{extension}";
}
