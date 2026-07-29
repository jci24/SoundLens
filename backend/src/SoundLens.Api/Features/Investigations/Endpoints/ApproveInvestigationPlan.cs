using FastEndpoints;
using FluentValidation;
using SoundLens.Api.Features.Investigations.Commands;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Endpoints;

public sealed class ApproveInvestigationPlan
    : Endpoint<ApproveInvestigationPlanCommand, InvestigationSession>
{
    public override void Configure()
    {
        Post("/current/approve");
        Group<InvestigationGroup>();
        Validator<ApproveInvestigationPlanValidator>();
        Summary(summary =>
        {
            summary.Summary = "Approve the current investigation plan.";
            summary.Description = "Fails closed unless both the backend revision and plan fingerprint still match.";
        });
    }

    public override async Task HandleAsync(ApproveInvestigationPlanCommand req, CancellationToken ct)
    {
        try
        {
            await Send.OkAsync(await req.ExecuteAsync(ct), ct);
        }
        catch (InvestigationStateException exception)
        {
            HttpContext.Response.StatusCode = StatusCodes.Status409Conflict;
            await HttpContext.Response.WriteAsJsonAsync(new { message = exception.Message }, cancellationToken: ct);
        }
    }

    private sealed class ApproveInvestigationPlanValidator
        : Validator<ApproveInvestigationPlanCommand>
    {
        public ApproveInvestigationPlanValidator()
        {
            RuleFor(command => command.Revision).GreaterThan(0);
            RuleFor(command => command.PlanFingerprint)
                .NotEmpty()
                .MaximumLength(80);
        }
    }
}
