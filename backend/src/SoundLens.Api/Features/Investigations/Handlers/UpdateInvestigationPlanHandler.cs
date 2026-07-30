using FastEndpoints;
using SoundLens.Api.Features.Investigations.Commands;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Handlers;

public sealed class UpdateInvestigationPlanHandler(IInvestigationSessionStore investigationStore)
    : CommandHandler<UpdateInvestigationPlanCommand, InvestigationSession>
{
    public override Task<InvestigationSession> ExecuteAsync(
        UpdateInvestigationPlanCommand command,
        CancellationToken ct = default)
    {
        var updated = investigationStore.Update(command.Revision, session =>
        {
            if (session.Status != InvestigationStatuses.PlanReady || session.Plan is null)
            {
                throw new InvestigationStateException("Only a ready plan can be adjusted.");
            }
            if (!string.Equals(session.Plan.Fingerprint, command.PlanFingerprint, StringComparison.Ordinal))
            {
                throw new InvestigationStateException("The plan changed. Refresh before adjusting it.");
            }

            var plan = InvestigationPlanFactory.Reconfigure(session.Plan, command.CapabilityIds);
            return session with
            {
                Plan = plan,
                Steps = plan.Steps
                    .Select(step => new InvestigationStepState(step.StepId, "pending", []))
                    .ToArray(),
                Activity =
                [
                    .. session.Activity,
                    new InvestigationActivityEvent(
                        session.Activity.Count + 1,
                        "Keep engineer control over the proposed evidence scope.",
                        "Updated the plan using backend-validated capabilities.",
                        "completed",
                        [],
                        [])
                ],
                EvidenceReferences = [],
                CompatibilityEvidence = null,
                LevelDynamicsEvidence = null,
                WaveformEvidence = null,
                SpectrumEvidence = null,
                GroundedFindings = null,
                Review = null
            };
        });

        return Task.FromResult(updated);
    }
}
