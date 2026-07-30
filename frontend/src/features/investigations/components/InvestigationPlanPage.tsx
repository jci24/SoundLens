import { ArrowLeft, ChevronDown, FileCheck2, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '../../../components/ui/button'
import {
  approveInvestigationPlan,
  generateInvestigationPlan,
  getCurrentInvestigation,
  updateInvestigationPlan,
} from '../services/investigationSession'
import type { IInvestigationActivityEvent, IInvestigationSession } from '../types'
import {
  InvestigationPlanningStatus,
  MINIMUM_PLANNING_DISPLAY_MS,
} from './InvestigationPlanningStatus'
import './InvestigationWorkflow.scss'

const wait = (durationMs: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, durationMs))

const InvestigationPlanPage = () => {
  const navigate = useNavigate()
  const [investigation, setInvestigation] = useState<IInvestigationSession | null>(null)
  const [status, setStatus] = useState<'loading' | 'generating' | 'ready' | 'adjusting' | 'approving' | 'error'>('loading')
  const [planningActivity, setPlanningActivity] = useState<IInvestigationActivityEvent[]>([])
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    getCurrentInvestigation()
      .then(async (current) => {
        if (!active) return
        if (!current) throw new Error('No current investigation is available.')
        if (current.status === 'draft') {
          const startedAt = performance.now()
          setStatus('generating')
          const planned = await generateInvestigationPlan(
            current.revision,
            (activity) => {
              if (active) setPlanningActivity((events) => [...events, activity])
            }
          )
          await wait(Math.max(0, MINIMUM_PLANNING_DISPLAY_MS - (performance.now() - startedAt)))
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

  const toggleCapability = async (capabilityId: string, selected: boolean) => {
    if (!investigation?.plan || capabilityId === 'comparison_integrity') return
    const capabilityIds = investigation.plan.steps.map((step) => step.capabilityId)
    const nextCapabilityIds = selected
      ? [...capabilityIds, capabilityId]
      : capabilityIds.filter((id) => id !== capabilityId)

    setStatus('adjusting')
    setError(null)
    try {
      const updated = await updateInvestigationPlan(
        investigation.revision,
        investigation.plan.fingerprint,
        nextCapabilityIds
      )
      setInvestigation(updated)
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'The plan could not be updated.')
    } finally {
      setStatus('ready')
    }
  }

  if (status === 'generating') {
    return <InvestigationPlanningStatus activity={planningActivity} />
  }

  if (status === 'loading') {
    return (
      <main className="investigation-workflow investigation-workflow--status" aria-live="polite">
        <p>Restoring investigation…</p>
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

  return (
    <main className="investigation-workflow">
      <header className="investigation-workflow__header">
        <p className="investigation-workflow__eyebrow">Plan review · Engineer approval required</p>
        <h1>Review the proposed investigation plan</h1>
        <p>AI proposed the plan. SoundLens validated every step against backend-defined capabilities before showing it here.</p>
      </header>

      <section aria-labelledby="plan-objective" className="investigation-workflow__objective">
        <div>
          <p className="investigation-workflow__eyebrow">Investigation objective</p>
          <h2 id="plan-objective">{investigation.plan.objective}</h2>
          <p>{investigation.question}</p>
        </div>
        <dl>
          <div><dt>Reference</dt><dd className="sl-data">{investigation.reference.fileName}</dd></div>
          <div><dt>Target</dt><dd className="sl-data">{investigation.target.fileName}</dd></div>
          <div><dt>Plan</dt><dd className="sl-data">{investigation.plan.version}</dd></div>
        </dl>
      </section>

      <section aria-labelledby="plan-steps-heading" className="investigation-workflow__plan">
        <div className="investigation-workflow__section-heading">
          <div>
            <p className="investigation-workflow__eyebrow">Proposed sequence</p>
            <h2 id="plan-steps-heading">{investigation.plan.steps.length} validated {investigation.plan.steps.length === 1 ? 'capability' : 'capabilities'} selected</h2>
          </div>
          <p><FileCheck2 aria-hidden="true" size={14} />Deterministic evidence only</p>
        </div>
        <fieldset className="investigation-workflow__capability-controls">
          <legend>Evidence scope</legend>
          <label>
            <input checked disabled type="checkbox" />
            <span><strong>Comparison integrity</strong><small>Required safety and provenance step</small></span>
          </label>
          <label>
            <input
              checked={investigation.plan.steps.some((step) => step.capabilityId === 'level_dynamics')}
              disabled={status === 'adjusting'}
              onChange={(event) => void toggleCapability('level_dynamics', event.target.checked)}
              type="checkbox"
            />
            <span><strong>Level and dynamics</strong><small>Peak, RMS, crest factor, and clipping</small></span>
          </label>
          <label>
            <input
              checked={investigation.plan.steps.some((step) => step.capabilityId === 'waveform')}
              disabled={status === 'adjusting'}
              onChange={(event) => void toggleCapability('waveform', event.target.checked)}
              type="checkbox"
            />
            <span><strong>Waveform</strong><small>Aligned full-duration min/max envelopes</small></span>
          </label>
          <label>
            <input
              checked={investigation.plan.steps.some((step) => step.capabilityId === 'spectrum')}
              disabled={status === 'adjusting'}
              onChange={(event) => void toggleCapability('spectrum', event.target.checked)}
              type="checkbox"
            />
            <span><strong>Spectrum</strong><small>Relative line spectra and bounded findings</small></span>
          </label>
        </fieldset>
        <ol>
          {investigation.plan.steps.map((step, index) => (
            <li className="investigation-workflow__plan-card" key={step.stepId}>
              <div className="investigation-workflow__step-index">{String(index + 1).padStart(2, '0')}</div>
              <div>
                <div className="investigation-workflow__step-heading">
                  <div>
                    <p className="investigation-workflow__eyebrow">{step.capabilityLabel}</p>
                    <h3>{step.title}</h3>
                  </div>
                  <span className="investigation-workflow__tool sl-data">{step.capabilityId}</span>
                </div>
                <p>{step.purpose}</p>
                <details>
                  <summary>
                    Method, evidence, and completion details
                    <ChevronDown aria-hidden="true" size={15} />
                  </summary>
                  <dl>
                    <div><dt>Required evidence</dt><dd>{step.requiredEvidence.join(', ')}</dd></div>
                    <div><dt>Completion</dt><dd>{step.completionCriteria.join(' ')}</dd></div>
                    <div><dt>Scope</dt><dd>Full duration of the approved pair</dd></div>
                    <div><dt>Cost class</dt><dd>{step.costClass}</dd></div>
                    <div><dt>Approval</dt><dd>{step.requiresApproval ? 'Required before execution' : 'Covered by plan approval'}</dd></div>
                  </dl>
                </details>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {investigation.limitations.length > 0 && (
        <section className="investigation-workflow__limitations">
          <h2>Planning limitations</h2>
          <ul>{investigation.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
        </section>
      )}

      {error && <div className="investigation-workflow__error" role="alert">{error}</div>}
      <footer className="investigation-workflow__footer">
        <Button asChild variant="ghost">
          <Link to="/investigations/new"><ArrowLeft aria-hidden="true" />Edit draft</Link>
        </Button>
        <div>
          <p>
            <ShieldCheck aria-hidden="true" size={14} />
            Approval is bound to revision {investigation.revision} and fingerprint <span className="sl-data">{investigation.plan.fingerprint.slice(0, 18)}…</span>
          </p>
          {investigation.status === 'plan_ready' ? (
            <Button disabled={status === 'approving' || status === 'adjusting'} onClick={approve}>
              {status === 'approving' ? 'Approving…' : status === 'adjusting' ? 'Updating plan…' : 'Approve and run'}
            </Button>
          ) : investigation.status === 'approved' ? (
            <Button onClick={() => navigate('/investigations/current/run')}>Continue to run</Button>
          ) : investigation.status === 'awaiting_approval' || investigation.status === 'completed' ? (
            <Button onClick={() => navigate('/investigations/current/review')}>View evidence</Button>
          ) : null}
        </div>
      </footer>
    </main>
  )
}

export { InvestigationPlanPage }
