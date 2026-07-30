using FastEndpoints;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Endpoints;

public sealed class ExportInvestigationPdf(InvestigationReportService reportService)
    : EndpointWithoutRequest
{
    public override void Configure()
    {
        Get("/current/export/pdf");
        Group<InvestigationGroup>();
        Summary(summary => summary.Summary = "Export the current investigation as PDF.");
    }

    public override async Task HandleAsync(CancellationToken ct)
    {
        try
        {
            var report = reportService.Prepare();
            await Send.BytesAsync(
                InvestigationReportPdfWriter.Write(report),
                InvestigationReportFileName.Build(report.Investigation, "pdf"),
                "application/pdf",
                lastModified: report.ExportedAtUtc,
                cancellation: ct);
        }
        catch (InvestigationStateException exception)
        {
            HttpContext.Response.StatusCode = StatusCodes.Status409Conflict;
            await HttpContext.Response.WriteAsJsonAsync(new { message = exception.Message }, cancellationToken: ct);
        }
    }
}
