import { Check, LoaderCircle, ShieldCheck, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import './InvestigationPlanningStatus.scss'

const planningPhases = [
  {
    title: 'Reading the engineering question',
    detail: 'Using the question, recording metadata, and structured test context.',
  },
  {
    title: 'Matching validated capabilities',
    detail: 'Checking which backend-owned methods can safely produce evidence.',
  },
  {
    title: 'Preparing the approval contract',
    detail: 'Binding scope, evidence requirements, and limitations for engineer review.',
  },
] as const

const phaseIntervalsMs = [550, 1100] as const

export const MINIMUM_PLANNING_DISPLAY_MS = 1650

const InvestigationPlanningStatus = () => {
  const [activePhase, setActivePhase] = useState(0)

  useEffect(() => {
    const timers = phaseIntervalsMs.map((delay, index) =>
      window.setTimeout(() => setActivePhase(index + 1), delay)
    )
    return () => timers.forEach(window.clearTimeout)
  }, [])

  return (
    <main
      aria-labelledby="planning-status-title"
      aria-live="polite"
      className="investigation-planning-status"
    >
      <div className="investigation-planning-status__signal" aria-hidden="true">
        <Sparkles size={19} />
        <span />
      </div>

      <header>
        <p>AI plan preparation</p>
        <h1 id="planning-status-title">Preparing your investigation</h1>
        <span>SoundLens is shaping the question into a bounded plan for your approval.</span>
      </header>

      <ol aria-label="Plan preparation progress">
        {planningPhases.map((phase, index) => {
          const isComplete = index < activePhase
          const isActive = index === activePhase
          return (
            <li
              aria-current={isActive ? 'step' : undefined}
              className={isComplete ? 'is-complete' : isActive ? 'is-active' : undefined}
              key={phase.title}
            >
              <span className="investigation-planning-status__phase-icon">
                {isComplete
                  ? <Check aria-hidden="true" size={13} />
                  : isActive
                    ? <LoaderCircle aria-hidden="true" size={14} />
                    : index + 1}
              </span>
              <div>
                <strong>{phase.title}</strong>
                <p>{phase.detail}</p>
              </div>
            </li>
          )
        })}
      </ol>

      <footer>
        <ShieldCheck aria-hidden="true" size={14} />
        AI receives structured context and recording metadata—not raw audio. No analysis runs before approval.
      </footer>
    </main>
  )
}

export { InvestigationPlanningStatus }
