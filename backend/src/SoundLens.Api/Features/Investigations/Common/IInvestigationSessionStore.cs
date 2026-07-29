namespace SoundLens.Api.Features.Investigations.Common;

public interface IInvestigationSessionStore
{
    InvestigationSession? Current { get; }

    InvestigationSession Replace(InvestigationSession session);

    InvestigationSession Update(
        long expectedRevision,
        Func<InvestigationSession, InvestigationSession> update);

    void Clear();
}
