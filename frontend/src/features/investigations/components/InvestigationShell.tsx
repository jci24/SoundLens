import { Check, ChevronRight } from 'lucide-react'
import { Outlet, useLocation, useNavigate } from 'react-router'
import './InvestigationShell.scss'

const workflowStates = [
  { label: 'New', compactLabel: 'New', path: '/investigations/new' },
  { label: 'Plan review', compactLabel: 'Plan', path: '/investigations/current/plan' },
  { label: 'Running', compactLabel: 'Run', path: '/investigations/current/run' },
  { label: 'Results', compactLabel: 'Results', path: '/investigations/current/review' },
] as const

const routeIndex = (pathname: string) => {
  const index = workflowStates.findIndex(({ path }) => path === pathname)
  return index < 0 ? 0 : index
}

const InvestigationShell = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const activeIndex = routeIndex(location.pathname)

  return (
    <div className="investigation-shell">
      <header className="investigation-shell__header">
        <button
          className="investigation-shell__brand"
          onClick={() => navigate('/')}
          type="button"
        >
          <span className="investigation-shell__mark" aria-hidden="true">
            <svg height="16" viewBox="0 0 16 16" width="16">
              <path d="M2 8c2-4 4-4 6 0s4 4 6 0" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
              <circle cx="8" cy="8" fill="currentColor" r="1.45" />
            </svg>
          </span>
          <span>SoundLens</span>
        </button>

        <nav aria-label="Investigation progress" className="investigation-shell__progress">
          <ol>
            {workflowStates.map((state, index) => {
              const isActive = index === activeIndex
              const isComplete = index < activeIndex
              return (
                <li key={state.path}>
                  {index > 0 && <ChevronRight aria-hidden="true" size={12} />}
                  <button
                    aria-label={state.label}
                    aria-current={isActive ? 'step' : undefined}
                    disabled={!isComplete && !isActive}
                    onClick={() => isComplete && navigate(state.path)}
                    type="button"
                  >
                    {isComplete && <Check aria-hidden="true" size={11} />}
                    <span className="investigation-shell__label">{state.label}</span>
                    <span aria-hidden="true" className="investigation-shell__compact-label">{state.compactLabel}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>

        <p className="investigation-shell__session">Temporary investigation</p>
      </header>
      <div className="investigation-shell__content">
        <Outlet />
      </div>
    </div>
  )
}

export { InvestigationShell }
