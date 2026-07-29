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

    public InvestigationSession Update(
        long expectedRevision,
        Func<InvestigationSession, InvestigationSession> update)
    {
        lock (_lock)
        {
            if (_current is null)
            {
                throw new InvestigationStateException("The current investigation is unavailable.");
            }
            if (_current.Revision != expectedRevision)
            {
                throw new InvestigationStateException("The investigation changed. Refresh before continuing.");
            }

            _current = update(_current) with { Revision = _current.Revision + 1 };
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

public sealed class InvestigationStateException(string message) : InvalidOperationException(message);
