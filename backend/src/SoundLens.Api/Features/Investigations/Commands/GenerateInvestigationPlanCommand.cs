using FastEndpoints;
using SoundLens.Api.Features.Investigations.Common;

namespace SoundLens.Api.Features.Investigations.Commands;

public sealed record GenerateInvestigationPlanCommand(long Revision)
    : ICommand<InvestigationSession>;
