namespace SoundLens.Api.Features.Investigations.Common;

public interface IInvestigationSessionStore
{
    InvestigationSession? Current { get; }

    InvestigationSession Replace(InvestigationSession session);

    void Clear();
}
