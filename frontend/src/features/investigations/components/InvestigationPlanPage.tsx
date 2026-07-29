import { ArrowLeft, ChevronDown, ShieldCheck, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '../../../components/ui/button'
import {
  approveInvestigationPlan,
  generateInvestigationPlan,
  getCurrentInvestigation,
} from '../services/investigationSession'
import type { IInvestigationSession } from '../types'
import './InvestigationWorkflow.scss'

const InvestigationPlanPage = () => {
  const navigate = useNavigate()
  const [investigation, setInvestigation] = useState<IInvestigationSession | null>(null)
  const [status, setStatus] = useState<'loading' | 'generating' | 'ready' | 'approving' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    getCurrentInvestigation()
      .then(async (current) => {
        if (!active) return
        if (!current) throw new Error('No current investigation is available.')
        if (current.status === 'draft') {
          setStatus('generating')
          const planned = await generateInvestigationPlan(current.revision)
          if (!active) return
          setInvestigation(planned)
          setStatus('ready')
          return
        }
        setInvestigation(current)
        setStatus('ready')
      })
      .catch((caughtError) => {
        if (!active) return
        setError(caughtError instanceof Error ? caughtError.message : 'The plan could not be prepared.')
        setStatus('error')
      })
    return () => {
      active = false
    }
  }, [attempt])

  const approve = async () => {
    if (!investigation?.plan) return
    setStatus('approving')
    setError(null)
    try {
      const approved = await approveInvestigationPlan(
        investigation.revision,
        investigation.plan.fingerprint
      )
      setInvestigation(approved)
      navigate('/investigations/current/run')
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'The plan could not be approved.')
      setStatus('ready')
    }
  }

  if (status === 'loading' || status === 'generating') {
    return (
      <main className="investigation-workflow investigation-workflow--status" aria-live="polite">
        <Sparkles aria-hidden="true" />
        <p>{status === 'generating' ? 'AI is preparing one bounded compatibility plan…' : 'Restoring investigation…'}</p>
      </main>
    )
  }

  if (status === 'error' || !investigation?.plan) {
    return (
      <main className="investigation-workflow investigation-workflow--status">
        <h2>Plan unavailable</h2>
        <div className="investigation-workflow__error" role="alert">{error ?? 'No validated plan is available.'}</div>
        <div className="investigation-workflow__actions">
          <Button
            onClick={() => {
              setError(null)
              setStatus('loading')
              setAttempt((value) => value + 1)
            }}
            variant="outline"
          >
            Retry
          </Button>
          <Button asChild variant="ghost"><Link to="/investigations/new">Edit investigation</Link></Button>
        </div>
      </main>
    )
  }

  const step = investigation.plan.steps[0]
  return (
    <main className="investigation-workflow">
      <header className="investigation-workflow__header">
        <p className="investigation-workflow__eyebrow">Step 2 of 4 · Engineer approval required</p>
        <h2>Review the proposed investigation plan</h2>
        <p>AI shaped the planning language. SoundLens constrained it to one backend-defined capability.</p>
      </header>

      <section className="investigation-workflow__scope">
        <div><span>Question</span><strong>{investigation.question}</strong></div>
        <div><span>Reference</span><strong className="sl-data">{investigation.reference.fileName}</strong></div>
        <div><span>Target</span><strong className="sl-data">{investigation.target.fileName}</strong></div>
      </section>

      <section className="investigation-workflow__plan-card">
        <div className="investigation-workflow__step-index">01</div>
        <div>
          <p className="investigation-workflow__eyebrow">{step.capabilityLabel}</p>
          <h3>{step.title}</h3>
          <p>{step.purpose}</p>
          <details>
            <summary>
              Evidence and completion contract
              <ChevronDown aria-hidden="true" size={15} />
            </summary>
            <dl>
              <div><dt>Required evidence</dt><dd>{step.requiredEvidence.join(', ')}</dd></div>
              <div><dt>Completion</dt><dd>{step.completionCriteria.join(' ')}</dd></div>
              <div><dt>Scope</dt><dd>Full duration</dd></div>
              <div><dt>Cost</dt><dd>{step.costClass}</dd></div>
            </dl>
          </details>
        </div>
      </section>

      {investigation.limitations.length > 0 && (
        <section className="investigation-workflow__limitations">
          <h3>Planning limitations</h3>
          <ul>{investigation.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
        </section>
      )}

      {error && <div className="investigation-workflow__error" role="alert">{error}</div>}
      <footer className="investigation-workflow__footer">
        <Button asChild variant="ghost">
          <Link to="/investigations/new"><ArrowLeft aria-hidden="true" />Edit draft</Link>
        </Button>
        <div>
          <p><ShieldCheck aria-hidden="true" size={14} />Approval is bound to revision {investigation.revision} and this plan fingerprint.</p>
          {investigation.status === 'plan_ready' ? (
            <Button disabled={status === 'approving'} onClick={approve}>
              {status === 'approving' ? 'Approving…' : 'Approve and run'}
            </Button>
          ) : investigation.status === 'approved' ? (
            <Button onClick={() => navigate('/investigations/current/run')}>Continue to run</Button>
          ) : investigation.status === 'completed' ? (
            <Button onClick={() => navigate('/investigations/current/review')}>View evidence</Button>
          ) : null}
        </div>
      </footer>
    </main>
  )
}

export { InvestigationPlanPage }
