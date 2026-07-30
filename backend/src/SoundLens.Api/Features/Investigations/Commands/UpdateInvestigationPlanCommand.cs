using FastEndpoints;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Commands;

public sealed record UpdateInvestigationPlanCommand(
    long Revision,
    string PlanFingerprint,
    IReadOnlyList<string> CapabilityIds) : ICommand<InvestigationSession>;
