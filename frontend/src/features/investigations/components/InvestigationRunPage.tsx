import { AlertTriangle, CheckCircle2, LoaderCircle, OctagonX, Radio } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../../components/ui/button'
import { getCurrentInvestigation, streamInvestigationRun } from '../services/investigationSession'
import type { IInvestigationActivityEvent, IInvestigationSession } from '../types'
import './InvestigationWorkflow.scss'

const InvestigationRunPage = () => {
  const navigate = useNavigate()
  const controller = useRef<AbortController | null>(null)
  const [investigation, setInvestigation] = useState<IInvestigationSession | null>(null)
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
        if (current.status === 'awaiting_approval' || current.status === 'completed') {
          navigate('/investigations/current/review', { replace: true })
          return
        }
        if (current.status !== 'approved') {
          throw new Error(`The investigation cannot run from its ${current.status} state.`)
        }
        setInvestigation(current)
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
        if (active && (completed.status === 'awaiting_approval' || completed.status === 'completed')) {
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

  const currentActivity = activity.at(-1)
  const plannedStepCount = investigation?.plan?.steps.length ?? 0
  const completedEvidenceCount = new Set(
    activity.flatMap((event) => event.status === 'completed' ? event.evidenceIds : [])
  ).size
  const skippedStepCount = activity.filter((event) => event.status === 'skipped').length
  const settledStepCount = Math.min(
    plannedStepCount,
    completedEvidenceCount + skippedStepCount
  )
  const isSynthesisPhase = Boolean(currentActivity) && (
    currentActivity!.action.toLowerCase().includes('ai answer') ||
    currentActivity!.action.toLowerCase().includes('interpretation') ||
    currentActivity!.action.toLowerCase().includes('synthesis') ||
    currentActivity!.action.toLowerCase().includes('structured evidence')
  )

  return (
    <main className="investigation-workflow investigation-workflow--run">
      <header className="investigation-workflow__header">
        <p className="investigation-workflow__eyebrow">Running · Deterministic execution</p>
        <h1>{status === 'cancelled' ? 'Investigation cancelled' : 'Executing the approved plan'}</h1>
        <p>SoundLens is resolving the approved scope. AI does not compute measurements or silently change the plan.</p>
      </header>

      {investigation && (
        <section aria-label="Approved execution scope" className="investigation-workflow__run-scope">
          <div>
            <p className="investigation-workflow__eyebrow">Approved scope</p>
            <h2>{investigation.plan?.objective}</h2>
          </div>
          <dl>
            <div><dt>Reference</dt><dd className="sl-data">{investigation.reference.fileName}</dd></div>
            <div><dt>Target</dt><dd className="sl-data">{investigation.target.fileName}</dd></div>
            <div><dt>Region</dt><dd>Full duration</dd></div>
          </dl>
        </section>
      )}

      <section className="investigation-workflow__progress" aria-live="polite">
        <div className="investigation-workflow__progress-heading">
          <div>
            {status === 'running' ? (
              <LoaderCircle className="investigation-workflow__spinner" aria-hidden="true" />
            ) : status === 'cancelled' ? (
              <OctagonX aria-hidden="true" />
            ) : (
              <Radio aria-hidden="true" />
            )}
            <span>{status === 'loading'
              ? 'Preparing approved run'
              : status === 'running'
                ? isSynthesisPhase ? 'AI synthesis preparation' : 'Deterministic execution'
                : status}</span>
          </div>
          <span className="investigation-workflow__status">
            {plannedStepCount === 0
              ? 'Resolving approved scope'
              : `${settledStepCount}/${plannedStepCount} planned ${plannedStepCount === 1 ? 'step' : 'steps'}`}
          </span>
        </div>
        <progress
          max={Math.max(plannedStepCount, 1)}
          value={plannedStepCount > 0 && (status === 'running' || status === 'cancelled') ? settledStepCount : undefined}
        >
          {status === 'cancelled' ? 'Cancelled' : 'In progress'}
        </progress>
        <p>{currentActivity?.action ?? 'Validating the approved revision and evidence scope.'}</p>
      </section>

      <section className="investigation-workflow__activity" aria-label="Investigation activity">
        <div className="investigation-workflow__section-heading">
          <div>
            <p className="investigation-workflow__eyebrow">Public execution record</p>
            <h2>Activity trace</h2>
          </div>
          <p>{activity.length} {activity.length === 1 ? 'event' : 'events'}</p>
        </div>
        <ol>
          {activity.length === 0 && <li className="investigation-workflow__activity-empty">Waiting for the first backend activity event…</li>}
          {activity.map((event) => (
            <li key={`${event.sequence}-${event.status}`}>
              <span className={`investigation-workflow__status investigation-workflow__status--${event.status}`}>
                {event.status === 'completed' && <CheckCircle2 aria-hidden="true" size={11} />}
                {event.status === 'skipped' && <AlertTriangle aria-hidden="true" size={11} />}
                {event.status}
              </span>
              <div>
                <strong>{event.action}</strong>
                <p>{event.intent}</p>
                {event.evidenceIds.length > 0 && <p className="sl-data">Evidence: {event.evidenceIds.join(', ')}</p>}
                {event.limitations.map((limitation) => <p key={limitation}>Limitation: {limitation}</p>)}
              </div>
            </li>
          ))}
        </ol>
      </section>

      {error && <div className="investigation-workflow__error" role="alert">{error}</div>}
      {status === 'cancelled' && (
        <div className="investigation-workflow__limitations" role="status">
          {settledStepCount > 0
            ? `${settledStepCount} planned ${settledStepCount === 1 ? 'step was' : 'steps were'} settled before cancellation. Completed evidence remains available in the temporary investigation.`
            : 'No evidence was completed before cancellation. Return to the plan after the backend records cancellation.'}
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
