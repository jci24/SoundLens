using FastEndpoints;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Commands;

public sealed record ApproveInvestigationPlanCommand(
    long Revision,
    string PlanFingerprint) : ICommand<InvestigationSession>;
