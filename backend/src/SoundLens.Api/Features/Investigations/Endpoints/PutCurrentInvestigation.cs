using FastEndpoints;
using FluentValidation;
using SoundLens.Api.Features.Investigations.Commands;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Endpoints;

public sealed class PutCurrentInvestigation
    : Endpoint<PutCurrentInvestigationCommand, InvestigationSession>
{
    public override void Configure()
    {
        Put("/current");
        Group<InvestigationGroup>();
        Validator<PutCurrentInvestigationValidator>();
        Summary(summary =>
        {
            summary.Summary = "Create or replace the current temporary investigation draft.";
            summary.Description = "Resolves the reference and target against the active import session and stores browser-safe investigation context in memory.";
        });
    }

    public override async Task HandleAsync(PutCurrentInvestigationCommand req, CancellationToken ct)
    {
        var result = await req.ExecuteAsync(ct);
        await Send.OkAsync(result, ct);
    }

    private sealed class PutCurrentInvestigationValidator : Validator<PutCurrentInvestigationCommand>
    {
        public PutCurrentInvestigationValidator()
        {
            RuleFor(command => command.Question)
                .Must(question => !string.IsNullOrWhiteSpace(question))
                .WithMessage("Question is required.")
                .MaximumLength(2000);
            RuleFor(command => command.ReferenceRecordingId)
                .NotEmpty()
                .MaximumLength(128);
            RuleFor(command => command.TargetRecordingId)
                .NotEmpty()
                .MaximumLength(128);
            RuleFor(command => command)
                .Must(command => !string.Equals(
                    command.ReferenceRecordingId,
                    command.TargetRecordingId,
                    StringComparison.Ordinal))
                .WithMessage("ReferenceRecordingId and TargetRecordingId must refer to different recordings.");
            RuleFor(command => command.Product).MaximumLength(200);
            RuleFor(command => command.Build).MaximumLength(200);
            RuleFor(command => command.Firmware).MaximumLength(200);
            RuleFor(command => command.TestCondition).MaximumLength(1000);
            RuleFor(command => command.AcceptanceCriterion).MaximumLength(1000);
        }
    }
}
