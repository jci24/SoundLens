using FastEndpoints;
using SoundLens.Api.Features.Investigations.Commands;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Handlers;

public sealed class GenerateInvestigationPlanHandler(
    IInvestigationSessionStore investigationStore,
    IInvestigationPlanGenerator planGenerator)
    : CommandHandler<GenerateInvestigationPlanCommand, InvestigationSession>
{
    public override async Task<InvestigationSession> ExecuteAsync(
        GenerateInvestigationPlanCommand command,
        CancellationToken ct = default)
    {
        var current = investigationStore.Current
            ?? throw new InvestigationStateException("The current investigation is unavailable.");
        if (current.Revision != command.Revision)
        {
            throw new InvestigationStateException("The investigation changed. Refresh before generating a plan.");
        }
        if (current.Status is not (InvestigationStatuses.Draft or InvestigationStatuses.PlanReady))
        {
            throw new InvestigationStateException("A plan cannot be generated in the investigation's current state.");
        }

        var generated = await planGenerator.GenerateAsync(current, ct);
        var plan = InvestigationPlanFactory.Create(generated);

        return investigationStore.Update(command.Revision, session =>
        {
            if (session.Status is not (InvestigationStatuses.Draft or InvestigationStatuses.PlanReady))
            {
                throw new InvestigationStateException("A plan cannot be generated in the investigation's current state.");
            }

            return session with
            {
                Status = InvestigationStatuses.PlanReady,
                Plan = plan,
                Steps = plan.Steps
                    .Select(step => new InvestigationStepState(step.StepId, "pending", []))
                    .ToArray(),
                Activity =
                [
                    new InvestigationActivityEvent(
                        1,
                        "Prepare a bounded evidence investigation.",
                        $"AI proposed {plan.Steps.Count} backend-validated evidence {(plan.Steps.Count == 1 ? "step" : "steps")}.",
                        "completed",
                        [],
                        generated.Limitations)
                ],
                EvidenceReferences = [],
                Limitations = generated.Limitations,
                CompatibilityEvidence = null,
                LevelDynamicsEvidence = null,
                WaveformEvidence = null,
                SpectrumEvidence = null,
                GroundedFindings = null,
                Review = null
            };
        });
    }
}
