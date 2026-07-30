using FastEndpoints;
using SoundLens.Api.Features.Investigations.Commands;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Endpoints;

public sealed class ExportInvestigationMarkdown(InvestigationReportService reportService)
    : EndpointWithoutRequest<InvestigationMarkdownExportResponse>
{
    public override void Configure()
    {
        Get("/current/export/markdown");
        Group<InvestigationGroup>();
        Summary(summary => summary.Summary = "Export the current investigation as Markdown.");
    }

    public override async Task HandleAsync(CancellationToken ct)
    {
        try
        {
            var report = reportService.Prepare();
            await Send.OkAsync(
                new InvestigationMarkdownExportResponse(
                    InvestigationReportFileName.Build(report.Investigation, "md"),
                    InvestigationReportMarkdownWriter.Write(report)),
                ct);
        }
        catch (InvestigationStateException exception)
        {
            HttpContext.Response.StatusCode = StatusCodes.Status409Conflict;
            await HttpContext.Response.WriteAsJsonAsync(new { message = exception.Message }, cancellationToken: ct);
        }
    }
}
