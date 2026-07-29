import { AlertTriangle, CheckCircle2, CircleHelp } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../../components/ui/button'
import { getCurrentInvestigation } from '../services/investigationSession'
import type { IInvestigationSession } from '../types'
import './InvestigationWorkflow.scss'

const statusIcon = (status: string) => {
  if (status === 'matched') return <CheckCircle2 aria-hidden="true" />
  if (status === 'unknown') return <CircleHelp aria-hidden="true" />
  return <AlertTriangle aria-hidden="true" />
}

const InvestigationReviewPage = () => {
  const [investigation, setInvestigation] = useState<IInvestigationSession | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getCurrentInvestigation()
      .then((current) => {
        if (!current?.compatibilityEvidence) {
          throw new Error('Compatibility evidence is not available for review.')
        }
        setInvestigation(current)
      })
      .catch((caughtError) => {
        setError(caughtError instanceof Error ? caughtError.message : 'The review could not be restored.')
      })
  }, [])

  if (error || !investigation?.compatibilityEvidence) {
    return (
      <main className="investigation-workflow investigation-workflow--status">
        <h2>Review unavailable</h2>
        <div className="investigation-workflow__error" role="alert">{error ?? 'Restoring evidence…'}</div>
        <Button asChild variant="outline"><Link to="/investigations/current/plan">Return to plan</Link></Button>
      </main>
    )
  }

  const evidence = investigation.compatibilityEvidence
  return (
    <main className="investigation-workflow">
      <header className="investigation-workflow__header">
        <p className="investigation-workflow__eyebrow">Step 4 of 4 · Evidence review</p>
        <h2>Compatibility evidence is ready</h2>
        <p>These checks describe comparability and limitations. Acceptance remains unassigned.</p>
      </header>

      <section className="investigation-workflow__evidence-header" id="E-01" tabIndex={-1}>
        <div>
          <span className="sl-data">{evidence.evidenceId}</span>
          <h3>Comparison integrity</h3>
        </div>
        <span className={`investigation-workflow__status investigation-workflow__status--${evidence.status}`}>
          {evidence.status}
        </span>
      </section>

      <section className="investigation-workflow__checks">
        {evidence.checks.map((check) => (
          <article key={check.code}>
            {statusIcon(check.status)}
            <div>
              <div><h3>{check.label}</h3><span>{check.status}</span></div>
              <p>{check.detail}</p>
            </div>
          </article>
        ))}
      </section>

      <section className="investigation-workflow__limitations">
        <h3>Limitations</h3>
        <ul>{evidence.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
      </section>

      <details className="investigation-workflow__provenance">
        <summary>Provenance trace</summary>
        <dl>
          <div><dt>Contract</dt><dd className="sl-data">{evidence.provenance.contractVersion}</dd></div>
          <div><dt>Evidence fingerprint</dt><dd className="sl-data">{evidence.provenance.evidenceFingerprint}</dd></div>
          <div><dt>Parameter fingerprint</dt><dd className="sl-data">{evidence.provenance.parameterFingerprint}</dd></div>
          <div><dt>Decoder</dt><dd className="sl-data">{evidence.provenance.decoderId}@{evidence.provenance.decoderVersion}</dd></div>
        </dl>
      </details>

      <footer className="investigation-workflow__footer">
        <p>Engineer verdict: not assigned in this MVP slice.</p>
        <Button asChild variant="outline"><Link to="/evidence">Open expert evidence view</Link></Button>
      </footer>
    </main>
  )
}

export { InvestigationReviewPage }
