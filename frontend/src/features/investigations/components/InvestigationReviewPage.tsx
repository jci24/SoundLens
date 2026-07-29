import { AlertTriangle, CheckCircle2, ChevronDown, CircleHelp, FileAudio, FileSearch, Link2, ShieldCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../../components/ui/button'
import { getCurrentInvestigation } from '../services/investigationSession'
import type { IInvestigationSession } from '../types'
import './InvestigationReviewPage.scss'

const statusIcon = (status: string) => {
  if (status === 'matched' || status === 'complete') return <CheckCircle2 aria-hidden="true" />
  if (status === 'unknown') return <CircleHelp aria-hidden="true" />
  return <AlertTriangle aria-hidden="true" />
}

const emptyCapabilities = [
  'Level and dynamics evidence',
  'Time-domain waveform evidence',
  'Frequency-domain spectrum evidence',
  'Grounded AI interpretation',
]

const InvestigationReviewPage = () => {
  const [investigation, setInvestigation] = useState<IInvestigationSession | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const evidenceRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    let active = true
    getCurrentInvestigation()
      .then((current) => {
        if (!active) return
        if (!current?.compatibilityEvidence) {
          throw new Error('Compatibility evidence is not available for review.')
        }
        setInvestigation(current)
        setStatus('ready')
      })
      .catch((caughtError) => {
        if (!active) return
        setError(caughtError instanceof Error ? caughtError.message : 'The review could not be restored.')
        setStatus('error')
      })
    return () => {
      active = false
    }
  }, [attempt])

  const retry = () => {
    setError(null)
    setStatus('loading')
    setAttempt((value) => value + 1)
  }

  const focusEvidence = () => {
    evidenceRef.current?.focus({ preventScroll: true })
    evidenceRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  if (status === 'loading') {
    return (
      <main aria-live="polite" className="investigation-results investigation-results--status">
        <p className="investigation-results__eyebrow">Results</p>
        <h1>Restoring investigation evidence</h1>
        <p>Loading the current backend-owned evidence package…</p>
      </main>
    )
  }

  if (status === 'error' || !investigation?.compatibilityEvidence) {
    return (
      <main className="investigation-results investigation-results--status">
        <p className="investigation-results__eyebrow">Results</p>
        <h1>Review unavailable</h1>
        <div className="investigation-results__error" role="alert">{error ?? 'Compatibility evidence is unavailable.'}</div>
        <div className="investigation-results__status-actions">
          <Button onClick={retry} variant="outline">Retry</Button>
          <Button asChild variant="ghost"><Link to="/investigations/current/plan">Return to plan</Link></Button>
        </div>
      </main>
    )
  }

  const evidence = investigation.compatibilityEvidence
  return (
    <main className="investigation-results">
      <header className="investigation-results__header">
        <div>
          <p className="investigation-results__eyebrow">Results · Engineer review</p>
          <h1>Investigation evidence</h1>
        </div>
        <div className="investigation-results__header-status">
          <span className={`investigation-results__status investigation-results__status--${evidence.status}`}>
            {statusIcon(evidence.status)}
            Evidence {evidence.status}
          </span>
          <span>No decision recorded</span>
        </div>
      </header>

      <div className="investigation-results__workspace">
        <aside aria-label="Investigation scope" className="investigation-results__scope">
          <section>
            <p className="investigation-results__eyebrow">Engineering question</p>
            <h2>{investigation.question}</h2>
          </section>

          <section>
            <p className="investigation-results__eyebrow">Recording pair</p>
            <div className="investigation-results__recording">
              <FileAudio aria-hidden="true" size={15} />
              <div><span>Reference</span><strong className="sl-data">{investigation.reference.fileName}</strong></div>
            </div>
            <div className="investigation-results__recording">
              <FileAudio aria-hidden="true" size={15} />
              <div><span>Target</span><strong className="sl-data">{investigation.target.fileName}</strong></div>
            </div>
          </section>

          <section>
            <p className="investigation-results__eyebrow">Executed scope</p>
            <dl>
              <div><dt>Capability</dt><dd>Comparison integrity</dd></div>
              <div><dt>Region</dt><dd>Full duration</dd></div>
              <div><dt>Channels</dt><dd>{investigation.reference.channelMode}</dd></div>
              <div><dt>Plan revision</dt><dd className="sl-data">{investigation.revision}</dd></div>
            </dl>
          </section>

          <section>
            <p className="investigation-results__eyebrow">Evidence index</p>
            <button className="investigation-results__citation" onClick={focusEvidence} type="button">
              <span className="sl-data">E-01</span>
              Comparison integrity
              <Link2 aria-hidden="true" size={12} />
            </button>
          </section>
        </aside>

        <section aria-labelledby="evidence-heading" className="investigation-results__evidence">
          <div className="investigation-results__section-heading">
            <div>
              <p className="investigation-results__eyebrow">Backend-computed</p>
              <h2 id="evidence-heading">Evidence</h2>
            </div>
            <p>1 evidence item</p>
          </div>

          <article
            aria-labelledby="e-01-heading"
            className="investigation-results__evidence-card"
            id="E-01"
            ref={evidenceRef}
            tabIndex={-1}
          >
            <header>
              <div>
                <span className="investigation-results__evidence-id sl-data">{evidence.evidenceId}</span>
                <div>
                  <p className="investigation-results__eyebrow">Comparison integrity</p>
                  <h3 id="e-01-heading">Are these recordings structurally comparable?</h3>
                </div>
              </div>
              <span className={`investigation-results__status investigation-results__status--${evidence.status}`}>
                {evidence.status}
              </span>
            </header>

            <div className="investigation-results__checks">
              {evidence.checks.map((check) => (
                <section key={check.code}>
                  {statusIcon(check.status)}
                  <div>
                    <div><h4>{check.label}</h4><span>{check.status}</span></div>
                    <p>{check.detail}</p>
                  </div>
                </section>
              ))}
            </div>

            <section className="investigation-results__limitations">
              <p className="investigation-results__eyebrow">Evidence limitations</p>
              <ul>{evidence.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
            </section>

            <details className="investigation-results__provenance">
              <summary>Method and provenance <ChevronDown aria-hidden="true" size={14} /></summary>
              <dl>
                <div><dt>Contract</dt><dd className="sl-data">{evidence.provenance.contractVersion}</dd></div>
                <div><dt>Implementation</dt><dd className="sl-data">{evidence.provenance.implementationId}@{evidence.provenance.implementationVersion}</dd></div>
                <div><dt>Decoder</dt><dd className="sl-data">{evidence.provenance.decoderId}@{evidence.provenance.decoderVersion}</dd></div>
                <div><dt>Evidence fingerprint</dt><dd className="sl-data">{evidence.provenance.evidenceFingerprint}</dd></div>
                <div><dt>Parameter fingerprint</dt><dd className="sl-data">{evidence.provenance.parameterFingerprint}</dd></div>
              </dl>
            </details>
          </article>

          <section aria-labelledby="not-produced-heading" className="investigation-results__not-produced">
            <FileSearch aria-hidden="true" size={18} />
            <div>
              <h3 id="not-produced-heading">Not produced in this run</h3>
              <p>The approved plan contained only comparison-integrity analysis.</p>
              <ul>{emptyCapabilities.map((capability) => <li key={capability}>{capability}</li>)}</ul>
            </div>
          </section>
        </section>

        <aside aria-label="Findings and review" className="investigation-results__findings">
          <section>
            <p className="investigation-results__eyebrow">Observed</p>
            <h2>Compatibility checks</h2>
            <ul className="investigation-results__observations">
              {evidence.checks.map((check) => (
                <li key={check.code}>
                  <p>{check.detail}</p>
                  <button onClick={focusEvidence} type="button"><span className="sl-data">E-01</span></button>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <p className="investigation-results__eyebrow">Interpretation</p>
            <h2>Not generated</h2>
            <p>Grounded AI interpretation is not available in this MVP slice. No audibility, cause, or pass/fail conclusion has been inferred.</p>
          </section>

          <section>
            <p className="investigation-results__eyebrow">Next actions</p>
            <h2>Engineer review</h2>
            <ul>
              <li>Review every compatibility limitation.</li>
              <li>Decide whether more evidence is required.</li>
              <li>Use human listening where perceptual impact matters.</li>
            </ul>
          </section>

          <section className="investigation-results__future">
            <ShieldCheck aria-hidden="true" size={16} />
            <div>
              <h2>Verdict and report</h2>
              <p>Not available in this MVP slice. The engineer remains the decision owner.</p>
            </div>
          </section>

          <details className="investigation-results__trace">
            <summary>Activity trace <span>{investigation.activity.length}</span></summary>
            <ol>
              {investigation.activity.map((event) => (
                <li key={event.sequence}>
                  <span className="sl-data">{String(event.sequence).padStart(2, '0')}</span>
                  <div><strong>{event.action}</strong><p>{event.intent}</p></div>
                </li>
              ))}
            </ol>
          </details>
        </aside>
      </div>
    </main>
  )
}

export { InvestigationReviewPage }
