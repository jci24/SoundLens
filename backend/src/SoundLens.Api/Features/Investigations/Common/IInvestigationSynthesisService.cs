namespace SoundLens.Api.Features.Investigations.Common;

public interface IInvestigationSynthesisService
{
    Task<GeneratedInvestigationSynthesis> SynthesizeAsync(
        InvestigationSession investigation,
        IReadOnlyList<InvestigationFindingStatement> observations,
        CancellationToken ct);
}

public sealed record GeneratedInvestigationSynthesis(
    IReadOnlyList<InvestigationFindingStatement> Interpretation,
    IReadOnlyList<InvestigationFindingStatement> NextActions);
