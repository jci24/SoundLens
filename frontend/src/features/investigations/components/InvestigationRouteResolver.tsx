import { useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { Button } from '../../../components/ui/button'
import { getCurrentInvestigation } from '../services/investigationSession'
import type { IInvestigationSession, TInvestigationStatus } from '../types'
import './InvestigationRouteResolver.scss'

const routeForStatus = (status: TInvestigationStatus) => {
  if (status === 'approved' || status === 'running') {
    return '/investigations/current/run'
  }
  if (status === 'awaiting_approval' || status === 'completed') {
    return '/investigations/current/review'
  }
  return '/investigations/current/plan'
}

const InvestigationRouteResolver = () => {
  const [current, setCurrent] = useState<IInvestigationSession | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    getCurrentInvestigation()
      .then((investigation) => {
        if (active) setCurrent(investigation)
      })
      .catch((caughtError) => {
        if (!active) return
        setError(caughtError instanceof Error ? caughtError.message : 'The current investigation could not be restored.')
      })
    return () => {
      active = false
    }
  }, [attempt])

  const retry = () => {
    setCurrent(undefined)
    setError(null)
    setAttempt((value) => value + 1)
  }

  if (error) {
    return (
      <main className="investigation-resolver">
        <p className="investigation-resolver__eyebrow">Temporary workspace</p>
        <h1>Investigation restoration failed</h1>
        <p role="alert">{error}</p>
        <Button onClick={retry} type="button" variant="outline">
          Retry
        </Button>
      </main>
    )
  }

  if (current === undefined) {
    return (
      <main aria-live="polite" className="investigation-resolver">
        <p className="investigation-resolver__eyebrow">Temporary workspace</p>
        <h1>Restoring investigation</h1>
        <p>Checking the current backend session…</p>
      </main>
    )
  }

  return <Navigate replace to={current ? routeForStatus(current.status) : '/investigations/new'} />
}

export { InvestigationRouteResolver }
