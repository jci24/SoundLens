using FastEndpoints;
using SoundLens.Api.Features.Investigations.Commands;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Endpoints;

public sealed class GenerateInvestigationPlan
    : Endpoint<GenerateInvestigationPlanCommand, InvestigationSession>
{
    public override void Configure()
    {
        Post("/current/plan");
        Group<InvestigationGroup>();
        Summary(summary =>
        {
            summary.Summary = "Generate one bounded compatibility plan.";
            summary.Description = "Uses AI for planning language, then replaces capability policy with a backend-owned one-step contract.";
        });
    }

    public override async Task HandleAsync(GenerateInvestigationPlanCommand req, CancellationToken ct)
    {
        try
        {
            await Send.OkAsync(await req.ExecuteAsync(ct), ct);
        }
        catch (InvestigationStateException exception)
        {
            await SendErrorAsync(exception.Message, StatusCodes.Status409Conflict, ct);
        }
        catch (InvalidOperationException exception) when (exception.Message.Contains("API key", StringComparison.OrdinalIgnoreCase))
        {
            await SendErrorAsync(exception.Message, StatusCodes.Status503ServiceUnavailable, ct);
        }
        catch (InvalidDataException exception)
        {
            await SendErrorAsync(exception.Message, StatusCodes.Status422UnprocessableEntity, ct);
        }
    }

    private async Task SendErrorAsync(string message, int statusCode, CancellationToken ct)
    {
        HttpContext.Response.StatusCode = statusCode;
        await HttpContext.Response.WriteAsJsonAsync(new { message }, cancellationToken: ct);
    }
}
