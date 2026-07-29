import { LoaderCircle, OctagonX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../../components/ui/button'
import { getCurrentInvestigation, streamInvestigationRun } from '../services/investigationSession'
import type { IInvestigationActivityEvent } from '../types'
import './InvestigationWorkflow.scss'

const InvestigationRunPage = () => {
  const navigate = useNavigate()
  const controller = useRef<AbortController | null>(null)
  const [activity, setActivity] = useState<IInvestigationActivityEvent[]>([])
  const [status, setStatus] = useState<'loading' | 'running' | 'cancelled' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const start = async () => {
      try {
        const current = await getCurrentInvestigation()
        if (!active) return
        if (!current?.plan) throw new Error('No approved investigation plan is available.')
        if (current.status === 'completed') {
          navigate('/investigations/current/review', { replace: true })
          return
        }
        if (current.status !== 'approved') {
          throw new Error(`The investigation cannot run from its ${current.status} state.`)
        }
        controller.current = new AbortController()
        setActivity(current.activity)
        setStatus('running')
        const completed = await streamInvestigationRun(
          current.revision,
          current.plan.fingerprint,
          (event) => {
            if (active) setActivity((events) => [...events, event])
          },
          controller.current.signal
        )
        if (active && completed.status === 'completed') {
          navigate('/investigations/current/review', { replace: true })
        }
      } catch (caughtError) {
        if (!active) return
        if (caughtError instanceof DOMException && caughtError.name === 'AbortError') {
          setStatus('cancelled')
          return
        }
        setError(caughtError instanceof Error ? caughtError.message : 'The investigation run failed.')
        setStatus('error')
      }
    }
    void start()
    return () => {
      active = false
      controller.current?.abort()
    }
  }, [navigate])

  const cancel = () => {
    controller.current?.abort()
    setStatus('cancelled')
  }

  return (
    <main className="investigation-workflow investigation-workflow--run">
      <header className="investigation-workflow__header">
        <p className="investigation-workflow__eyebrow">Step 3 of 4 · Deterministic execution</p>
        <h2>{status === 'cancelled' ? 'Investigation cancelled' : 'Running comparison integrity'}</h2>
        <p>SoundLens is resolving the approved scope. AI is not computing or interpreting measurements.</p>
      </header>

      <section className="investigation-workflow__progress" aria-live="polite">
        <div>
          {status === 'running' && <LoaderCircle className="investigation-workflow__spinner" aria-hidden="true" />}
          <span>{status === 'loading' ? 'Preparing run' : status === 'running' ? 'Step 1 of 1' : status}</span>
        </div>
        <progress max={1} value={status === 'running' ? 0.5 : status === 'cancelled' ? 0 : 1}>
          {status === 'running' ? '50%' : status === 'cancelled' ? '0%' : '100%'}
        </progress>
      </section>

      <section className="investigation-workflow__activity" aria-label="Investigation activity">
        <h3>Activity trace</h3>
        <ol>
          {activity.map((event) => (
            <li key={`${event.sequence}-${event.status}`}>
              <span className={`investigation-workflow__status investigation-workflow__status--${event.status}`}>
                {event.status}
              </span>
              <div><strong>{event.action}</strong><p>{event.intent}</p></div>
            </li>
          ))}
        </ol>
      </section>

      {error && <div className="investigation-workflow__error" role="alert">{error}</div>}
      {status === 'cancelled' && (
        <div className="investigation-workflow__limitations" role="status">
          No compatibility evidence was produced. Return to the plan after the backend records cancellation.
        </div>
      )}
      <footer className="investigation-workflow__footer">
        <span />
        <Button disabled={status !== 'running'} onClick={cancel} variant="outline">
          <OctagonX aria-hidden="true" />
          Cancel run
        </Button>
      </footer>
    </main>
  )
}

export { InvestigationRunPage }
