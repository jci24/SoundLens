using FastEndpoints;
using SoundLens.Api.Features.Investigations.Commands;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Handlers;

public sealed class PutInvestigationReviewHandler(IInvestigationSessionStore investigationStore)
    : CommandHandler<PutInvestigationReviewCommand, InvestigationSession>
{
    public override Task<InvestigationSession> ExecuteAsync(
        PutInvestigationReviewCommand command,
        CancellationToken ct = default)
    {
        var updated = investigationStore.Update(command.Revision, session =>
        {
            if (session.Status is not (InvestigationStatuses.AwaitingApproval or InvestigationStatuses.Completed))
            {
                throw new InvestigationStateException("Review is available only after evidence execution.");
            }

            var review = new InvestigationReview(
                command.Verdict,
                string.IsNullOrWhiteSpace(command.ReviewerNote)
                    ? null
                    : command.ReviewerNote.Trim());
            var activity = new InvestigationActivityEvent(
                session.Activity.Count + 1,
                "Keep the final verification decision with the engineer.",
                "Engineer review recorded.",
                "completed",
                session.EvidenceReferences.Select(reference => reference.EvidenceId).ToArray(),
                []);
            return session with
            {
                Status = InvestigationStatuses.Completed,
                Review = review,
                Activity = [.. session.Activity, activity]
            };
        });
        return Task.FromResult(updated);
    }
}
