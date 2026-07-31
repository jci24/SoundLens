using FastEndpoints;
using FluentValidation;
using SoundLens.Api.Features.Investigations.Commands;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Endpoints;

public sealed class PutInvestigationReview
    : Endpoint<PutInvestigationReviewCommand, InvestigationSession>
{
    public override void Configure()
    {
        Put("/current/review");
        Group<InvestigationGroup>();
        Validator<PutInvestigationReviewValidator>();
        Summary(summary =>
        {
            summary.Summary = "Record the engineer review.";
            summary.Description = "Stores a bounded session-only verdict and note after revalidating the investigation revision.";
        });
    }

    public override async Task HandleAsync(PutInvestigationReviewCommand req, CancellationToken ct)
    {
        try
        {
            await Send.OkAsync(await req.ExecuteAsync(ct), ct);
        }
        catch (InvestigationStateException exception)
        {
            HttpContext.Response.StatusCode = StatusCodes.Status409Conflict;
            await HttpContext.Response.WriteAsJsonAsync(
                new { message = exception.Message },
                cancellationToken: ct);
        }
    }

    private sealed class PutInvestigationReviewValidator : Validator<PutInvestigationReviewCommand>
    {
        public PutInvestigationReviewValidator()
        {
            RuleFor(command => command.Revision).GreaterThan(0);
            RuleFor(command => command.Verdict)
                .Must(verdict => InvestigationVerdicts.Allowed.Contains(verdict))
                .WithMessage("Select a supported engineer verdict.");
            RuleFor(command => command.ReviewerNote)
                .MaximumLength(2_000);
            RuleFor(command => command.AssessmentAgreement)
                .Must(agreement => InvestigationAssessmentAgreements.Allowed.Contains(agreement))
                .WithMessage("Select a supported AI-assessment review.");
            RuleFor(command => command.AssessmentNote)
                .MaximumLength(2_000);
            RuleFor(command => command.AssessmentNote)
                .Must(note => !string.IsNullOrWhiteSpace(note))
                .When(command => InvestigationAssessmentAgreements.RequiresNote(command.AssessmentAgreement))
                .WithMessage("Explain partial agreement or disagreement with the AI assessment.");
        }
    }
}
