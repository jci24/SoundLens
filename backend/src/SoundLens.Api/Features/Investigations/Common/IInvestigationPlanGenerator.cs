namespace SoundLens.Api.Features.Investigations.Common;

public interface IInvestigationPlanGenerator
{
    Task<GeneratedInvestigationPlan> GenerateAsync(
        InvestigationSession investigation,
        CancellationToken ct);
}

public sealed record GeneratedInvestigationPlan(
    string Objective,
    string StepTitle,
    string StepPurpose,
    IReadOnlyList<string> CapabilityIds,
    IReadOnlyList<string> Limitations);
