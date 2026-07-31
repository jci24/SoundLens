using FastEndpoints;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Commands;

public sealed record PutInvestigationReviewCommand(
    long Revision,
    string Verdict,
    string? ReviewerNote,
    string AssessmentAgreement = InvestigationAssessmentAgreements.NotReviewed,
    string? AssessmentNote = null) : ICommand<InvestigationSession>;
