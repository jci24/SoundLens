using FastEndpoints;
using FluentValidation;
using SoundLens.Api.Features.Investigations.Commands;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Endpoints;

public sealed class UpdateInvestigationPlan
    : Endpoint<UpdateInvestigationPlanCommand, InvestigationSession>
{
    public override void Configure()
    {
        Put("/current/plan");
        Group<InvestigationGroup>();
        Validator<UpdateInvestigationPlanValidator>();
        Summary(summary =>
        {
            summary.Summary = "Adjust the current investigation plan.";
            summary.Description = "Allows only backend-defined capability toggles and issues a new plan fingerprint.";
        });
    }

    public override async Task HandleAsync(UpdateInvestigationPlanCommand req, CancellationToken ct)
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

    private sealed class UpdateInvestigationPlanValidator : Validator<UpdateInvestigationPlanCommand>
    {
        public UpdateInvestigationPlanValidator()
        {
            RuleFor(command => command.Revision).GreaterThan(0);
            RuleFor(command => command.PlanFingerprint).NotEmpty().MaximumLength(80);
            RuleFor(command => command.CapabilityIds)
                .NotNull()
                .Must(ids => ids.Count >= 1 && ids.Count <= InvestigationPlanFactory.AllowedCapabilityIds.Count)
                .WithMessage("Select only validated capabilities.")
                .Must(ids => ids.Distinct(StringComparer.Ordinal).Count() == ids.Count)
                .WithMessage("Each capability may be selected only once.");
            RuleForEach(command => command.CapabilityIds)
                .Must(id => InvestigationPlanFactory.AllowedCapabilityIds.Contains(id, StringComparer.Ordinal))
                .WithMessage("The plan contains an unavailable capability.");
        }
    }
}
