namespace SoundLens.Api.Features.Investigations.Common;

public sealed class InMemoryInvestigationSessionStore : IInvestigationSessionStore
{
    private readonly object _lock = new();
    private InvestigationSession? _current;

    public InvestigationSession? Current
    {
        get
        {
            lock (_lock)
            {
                return _current;
            }
        }
    }

    public InvestigationSession Replace(InvestigationSession session)
    {
        lock (_lock)
        {
            var nextRevision = _current is null ? 1 : _current.Revision + 1;
            _current = session with { Revision = nextRevision };
            return _current;
        }
    }

    public void Clear()
    {
        lock (_lock)
        {
            _current = null;
        }
    }
}
