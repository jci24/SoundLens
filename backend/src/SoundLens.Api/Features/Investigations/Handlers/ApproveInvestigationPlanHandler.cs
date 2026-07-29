using FastEndpoints;
using SoundLens.Api.Features.Investigations.Commands;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Handlers;

public sealed class ApproveInvestigationPlanHandler(IInvestigationSessionStore investigationStore)
    : CommandHandler<ApproveInvestigationPlanCommand, InvestigationSession>
{
    public override Task<InvestigationSession> ExecuteAsync(
        ApproveInvestigationPlanCommand command,
        CancellationToken ct = default)
    {
        var updated = investigationStore.Update(command.Revision, session =>
        {
            if (session.Status != InvestigationStatuses.PlanReady || session.Plan is null)
            {
                throw new InvestigationStateException("Only a ready plan can be approved.");
            }
            if (!string.Equals(
                    session.Plan.Fingerprint,
                    command.PlanFingerprint,
                    StringComparison.Ordinal))
            {
                throw new InvestigationStateException("The plan changed. Refresh before approving it.");
            }

            return session with
            {
                Status = InvestigationStatuses.Approved,
                Activity =
                [
                    .. session.Activity,
                    new InvestigationActivityEvent(
                        session.Activity.Count + 1,
                        "Require engineer control before deterministic execution.",
                        "Engineer approved the current plan revision and fingerprint.",
                        "completed",
                        [],
                        [])
                ]
            };
        });
        return Task.FromResult(updated);
    }
}
