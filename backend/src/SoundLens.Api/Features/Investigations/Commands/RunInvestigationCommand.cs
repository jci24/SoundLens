namespace SoundLens.Api.Features.Investigations.Commands;

public sealed record RunInvestigationCommand(
    long Revision,
    string PlanFingerprint);
