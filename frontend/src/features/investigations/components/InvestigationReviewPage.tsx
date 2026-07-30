import { AlertTriangle, CheckCircle2, ChevronDown, CircleHelp, Download, FileAudio, FileSearch, Link2, Save, ShieldCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../../components/ui/button'
import {
  exportInvestigationMarkdown,
  exportInvestigationPdf,
  getCurrentInvestigation,
  putInvestigationReview,
} from '../services/investigationSession'
import type { IInvestigationDownload } from '../services/investigationSession'
import type { IInvestigationSession, TInvestigationVerdict } from '../types'
import { InvestigationSpectrumChart } from './InvestigationSpectrumChart'
import { InvestigationWaveformChart } from './InvestigationWaveformChart'
import './InvestigationReviewPage.scss'

const statusIcon = (status: string) => {
  if (status === 'matched' || status === 'complete') return <CheckCircle2 aria-hidden="true" />
  if (status === 'unknown') return <CircleHelp aria-hidden="true" />
  return <AlertTriangle aria-hidden="true" />
}

const metricLabels: Record<string, string> = {
  peakAmplitudeDelta: 'Peak amplitude',
  rmsAmplitudeDelta: 'RMS amplitude',
  crestFactorDelta: 'Crest factor',
  clippingSampleCountDelta: 'Clipping samples',
}

const formatMetric = (value: number, unit: string) =>
  `${Number.isInteger(value) ? value : value.toFixed(4)} ${unit}`

const verdictLabels: Record<TInvestigationVerdict, string> = {
  accept: 'Accept',
  needs_investigation: 'Needs investigation',
  reject: 'Reject',
  no_decision: 'No decision',
}

const InvestigationReviewPage = () => {
  const [investigation, setInvestigation] = useState<IInvestigationSession | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [verdict, setVerdict] = useState<TInvestigationVerdict>('no_decision')
  const [reviewerNote, setReviewerNote] = useState('')
  const [reviewStatus, setReviewStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [exportStatus, setExportStatus] = useState<'idle' | 'markdown' | 'pdf' | 'error'>('idle')
  const [reviewError, setReviewError] = useState<string | null>(null)
  const evidenceRef = useRef<HTMLElement | null>(null)
  const dynamicsRef = useRef<HTMLElement | null>(null)
  const waveformRef = useRef<HTMLElement | null>(null)
  const spectrumRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    let active = true
    getCurrentInvestigation()
      .then((current) => {
        if (!active) return
        if (!current?.compatibilityEvidence) {
          throw new Error('Compatibility evidence is not available for review.')
        }
        setInvestigation(current)
        setVerdict(current.review?.verdict ?? 'no_decision')
        setReviewerNote(current.review?.reviewerNote ?? '')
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

  const focusEvidence = (evidenceId = 'E-01') => {
    const target = evidenceId === 'E-04'
      ? spectrumRef.current
      : evidenceId === 'E-03'
        ? waveformRef.current
        : evidenceId === 'E-02'
          ? dynamicsRef.current
          : evidenceRef.current
    target?.focus({ preventScroll: true })
    target?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  const saveReview = async () => {
    if (!investigation) return
    setReviewStatus('saving')
    setReviewError(null)
    try {
      const updated = await putInvestigationReview(
        investigation.revision,
        verdict,
        reviewerNote
      )
      setInvestigation(updated)
      setReviewStatus('saved')
    } catch (caughtError) {
      setReviewError(caughtError instanceof Error ? caughtError.message : 'The engineer review could not be saved.')
      setReviewStatus('error')
    }
  }

  const download = (artifact: IInvestigationDownload) => {
    const url = URL.createObjectURL(artifact.blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = artifact.fileName
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const exportReport = async (format: 'markdown' | 'pdf') => {
    setExportStatus(format)
    setReviewError(null)
    try {
      download(format === 'markdown'
        ? await exportInvestigationMarkdown()
        : await exportInvestigationPdf())
      setExportStatus('idle')
    } catch (caughtError) {
      setReviewError(caughtError instanceof Error ? caughtError.message : 'The report could not be exported.')
      setExportStatus('error')
    }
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
  const dynamics = investigation.levelDynamicsEvidence
  const waveform = investigation.waveformEvidence
  const spectrum = investigation.spectrumEvidence
  const findings = investigation.groundedFindings
  const evidenceCount = 1 + Number(Boolean(dynamics)) + Number(Boolean(waveform)) + Number(Boolean(spectrum))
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
          <span>{investigation.review
            ? `Engineer verdict: ${verdictLabels[investigation.review.verdict]}`
            : 'No decision recorded'}</span>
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
              <div><dt>Capabilities</dt><dd>{investigation.plan?.steps.map((step) => step.capabilityLabel).join(', ') ?? 'Comparison integrity'}</dd></div>
              <div><dt>Region</dt><dd>Full duration</dd></div>
              <div><dt>Channels</dt><dd>{investigation.reference.channelMode}</dd></div>
              <div><dt>Plan revision</dt><dd className="sl-data">{investigation.revision}</dd></div>
            </dl>
          </section>

          <section>
            <p className="investigation-results__eyebrow">Evidence index</p>
            <button className="investigation-results__citation" onClick={() => focusEvidence('E-01')} type="button">
              <span className="sl-data">E-01</span>
              Comparison integrity
              <Link2 aria-hidden="true" size={12} />
            </button>
            {dynamics && (
              <button className="investigation-results__citation" onClick={() => focusEvidence('E-02')} type="button">
                <span className="sl-data">E-02</span>
                Level and dynamics
                <Link2 aria-hidden="true" size={12} />
              </button>
            )}
            {waveform && (
              <button className="investigation-results__citation" onClick={() => focusEvidence('E-03')} type="button">
                <span className="sl-data">E-03</span>
                Waveform
                <Link2 aria-hidden="true" size={12} />
              </button>
            )}
            {spectrum && (
              <button className="investigation-results__citation" onClick={() => focusEvidence('E-04')} type="button">
                <span className="sl-data">E-04</span>
                Spectrum
                <Link2 aria-hidden="true" size={12} />
              </button>
            )}
          </section>
        </aside>

        <section aria-labelledby="evidence-heading" className="investigation-results__evidence">
          <div className="investigation-results__section-heading">
            <div>
              <p className="investigation-results__eyebrow">Backend-computed</p>
              <h2 id="evidence-heading">Evidence</h2>
            </div>
            <p>{evidenceCount} evidence {evidenceCount === 1 ? 'item' : 'items'}</p>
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

          {dynamics && (
            <article
              aria-labelledby="e-02-heading"
              className="investigation-results__evidence-card"
              id="E-02"
              ref={dynamicsRef}
              tabIndex={-1}
            >
              <header>
                <div>
                  <span className="investigation-results__evidence-id sl-data">{dynamics.evidenceId}</span>
                  <div>
                    <p className="investigation-results__eyebrow">Level and dynamics</p>
                    <h3 id="e-02-heading">How do aligned digital levels differ?</h3>
                  </div>
                </div>
                <span className="investigation-results__status investigation-results__status--complete">complete</span>
              </header>

              <div className="investigation-results__metric-grid">
                {dynamics.aggregateMetrics.map((metric) => (
                  <section key={metric.metricKey}>
                    <p>{metricLabels[metric.metricKey] ?? metric.metricKey}</p>
                    <strong className="sl-data">{formatMetric(metric.meanDifference, metric.unit)}</strong>
                    <span>Mean reference − target · {metric.comparedPairCount} aligned pair{metric.comparedPairCount === 1 ? '' : 's'}</span>
                  </section>
                ))}
              </div>

              <div className="investigation-results__metric-table-wrap">
                <table className="investigation-results__metric-table">
                  <thead>
                    <tr><th>Aligned channels</th><th>Peak FS</th><th>RMS FS</th><th>Crest ratio</th><th>Clipping samples</th></tr>
                  </thead>
                  <tbody>
                    {dynamics.observations.map((observation) => (
                      <tr key={`${observation.referenceSignalId}-${observation.targetSignalId}`}>
                        <th>{observation.referenceDisplayName} / {observation.targetDisplayName}</th>
                        <td className="sl-data">{observation.peakAmplitudeDelta.toFixed(4)}</td>
                        <td className="sl-data">{observation.rmsAmplitudeDelta.toFixed(4)}</td>
                        <td className="sl-data">{observation.crestFactorDelta.toFixed(4)}</td>
                        <td className="sl-data">{observation.clippingSampleCountDelta}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {dynamics.limitations.length > 0 && (
                <section className="investigation-results__limitations">
                  <p className="investigation-results__eyebrow">Evidence limitations</p>
                  <ul>{dynamics.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
                </section>
              )}

              <details className="investigation-results__provenance">
                <summary>Methods and provenance <ChevronDown aria-hidden="true" size={14} /></summary>
                <dl>
                  {dynamics.methods.map((method) => (
                    <div key={method.metricKey}><dt>{method.label}</dt><dd>{method.definition} <span className="sl-data">{method.methodId}@{method.methodVersion}</span></dd></div>
                  ))}
                  <div><dt>Difference</dt><dd>Reference − target <span className="sl-data">({dynamics.differenceConvention})</span></dd></div>
                  <div><dt>Evidence fingerprint</dt><dd className="sl-data">{dynamics.provenance.evidenceFingerprint}</dd></div>
                </dl>
              </details>
            </article>
          )}

          {waveform && (
            <article
              aria-labelledby="e-03-heading"
              className="investigation-results__evidence-card"
              id="E-03"
              ref={waveformRef}
              tabIndex={-1}
            >
              <header>
                <div>
                  <span className="investigation-results__evidence-id sl-data">{waveform.evidenceId}</span>
                  <div>
                    <p className="investigation-results__eyebrow">Time domain</p>
                    <h3 id="e-03-heading">How do the aligned waveform envelopes compare?</h3>
                  </div>
                </div>
                <span className="investigation-results__status investigation-results__status--complete">complete</span>
              </header>

              <InvestigationWaveformChart evidence={waveform} />

              {waveform.limitations.length > 0 && (
                <section className="investigation-results__limitations">
                  <p className="investigation-results__eyebrow">Evidence limitations</p>
                  <ul>{waveform.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
                </section>
              )}

              <details className="investigation-results__provenance">
                <summary>Method and provenance <ChevronDown aria-hidden="true" size={14} /></summary>
                <dl>
                  <div><dt>Method</dt><dd>Backend min/max envelope <span className="sl-data">{waveform.methodId}@{waveform.methodVersion}</span></dd></div>
                  <div><dt>Bins</dt><dd className="sl-data">{waveform.binCount}</dd></div>
                  <div><dt>Amplitude</dt><dd className="sl-data">{waveform.amplitudeUnit}</dd></div>
                  <div><dt>Scope</dt><dd>{waveform.scope.replace('_', ' ')}</dd></div>
                  <div><dt>Evidence fingerprint</dt><dd className="sl-data">{waveform.provenance.evidenceFingerprint}</dd></div>
                </dl>
              </details>
            </article>
          )}

          {spectrum && (
            <article
              aria-labelledby="e-04-heading"
              className="investigation-results__evidence-card"
              id="E-04"
              ref={spectrumRef}
              tabIndex={-1}
            >
              <header>
                <div>
                  <span className="investigation-results__evidence-id sl-data">{spectrum.evidenceId}</span>
                  <div>
                    <p className="investigation-results__eyebrow">Frequency domain</p>
                    <h3 id="e-04-heading">How do the aligned relative spectra compare?</h3>
                  </div>
                </div>
                <span className="investigation-results__status investigation-results__status--complete">complete</span>
              </header>

              <InvestigationSpectrumChart evidence={spectrum} />

              {spectrum.findings.length > 0 && (
                <section className="investigation-results__spectrum-findings">
                  <p className="investigation-results__eyebrow">Bounded detector findings</p>
                  <ul>
                    {spectrum.findings.map((finding, index) => (
                      <li key={`${finding.signalId}-${finding.category}-${index}`}>
                        <strong>{finding.recordingRole}: {finding.label}</strong>
                        {finding.detail && <p>{finding.detail}</p>}
                      </li>
                    ))}
                  </ul>
                  <p>Findings identify signal features only; they do not establish audibility or cause.</p>
                </section>
              )}

              {spectrum.limitations.length > 0 && (
                <section className="investigation-results__limitations">
                  <p className="investigation-results__eyebrow">Evidence limitations</p>
                  <ul>{spectrum.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
                </section>
              )}

              <details className="investigation-results__provenance">
                <summary>Method and provenance <ChevronDown aria-hidden="true" size={14} /></summary>
                <dl>
                  <div><dt>Method</dt><dd>{spectrum.spectrumType}</dd></div>
                  <div><dt>Window</dt><dd>{spectrum.window}</dd></div>
                  <div><dt>Requested FFT</dt><dd className="sl-data">{spectrum.requestedFftSize}</dd></div>
                  <div><dt>Actual FFT</dt><dd className="sl-data">{spectrum.actualFftLength}</dd></div>
                  <div><dt>Resolution</dt><dd className="sl-data">{spectrum.frequencyResolutionHz.toFixed(3)} Hz</dd></div>
                  <div><dt>Amplitude</dt><dd className="sl-data">{spectrum.amplitudeUnit}</dd></div>
                  <div><dt>Evidence fingerprint</dt><dd className="sl-data">{spectrum.provenance.evidenceFingerprint}</dd></div>
                </dl>
              </details>
            </article>
          )}

          {(!dynamics || !waveform || !spectrum || !findings) && (
            <section aria-labelledby="not-produced-heading" className="investigation-results__not-produced">
              <FileSearch aria-hidden="true" size={18} />
              <div>
                <h3 id="not-produced-heading">Not produced in this run</h3>
                <p>These capabilities were not included in the approved run or did not produce evidence.</p>
                <ul>
                  {!dynamics && <li>Level and dynamics evidence</li>}
                  {!waveform && <li>Time-domain waveform evidence</li>}
                  {!spectrum && <li>Frequency-domain spectrum evidence</li>}
                  {!findings && <li>Grounded AI interpretation</li>}
                </ul>
              </div>
            </section>
          )}
        </section>

        <aside aria-label="Findings and review" className="investigation-results__findings">
          <section>
            <p className="investigation-results__eyebrow">Observed</p>
            <h2>Measured findings</h2>
            <ul className="investigation-results__observations">
              {(findings?.observed ?? evidence.checks.map((check) => ({
                text: check.detail,
                evidenceIds: ['E-01'],
              }))).map((finding, index) => (
                <li key={`${finding.text}-${index}`}>
                  <p>{finding.text}</p>
                  <div>
                    {finding.evidenceIds.map((evidenceId) => (
                      <button key={evidenceId} onClick={() => focusEvidence(evidenceId)} type="button">
                        <span className="sl-data">{evidenceId}</span>
                      </button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <p className="investigation-results__eyebrow">Interpretation</p>
            <h2>{findings?.synthesisStatus === 'available' ? 'AI synthesis' : 'Not generated'}</h2>
            {findings?.synthesisStatus === 'available' ? (
              <ul className="investigation-results__observations">
                {findings.interpretation.map((finding, index) => (
                  <li key={`${finding.text}-${index}`}>
                    <p>{finding.text}</p>
                    <div>
                      {finding.evidenceIds.map((evidenceId) => (
                        <button key={evidenceId} onClick={() => focusEvidence(evidenceId)} type="button">
                          <span className="sl-data">{evidenceId}</span>
                        </button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p>{findings?.limitations[0] ?? 'Grounded AI interpretation is not available. No audibility, cause, or pass/fail conclusion has been inferred.'}</p>
            )}
          </section>

          <section>
            <p className="investigation-results__eyebrow">Next actions</p>
            <h2>Engineer review</h2>
            <ul className="investigation-results__observations">
              {(findings?.nextActions ?? []).map((finding, index) => (
                <li key={`${finding.text}-${index}`}>
                  <p>{finding.text}</p>
                  <div>
                    {finding.evidenceIds.map((evidenceId) => (
                      <button key={evidenceId} onClick={() => focusEvidence(evidenceId)} type="button">
                        <span className="sl-data">{evidenceId}</span>
                      </button>
                    ))}
                  </div>
                </li>
              ))}
              {!findings && <li>Review every evidence item and limitation before deciding.</li>}
            </ul>
          </section>

          <section>
            <p className="investigation-results__eyebrow">Limitations</p>
            <h2>Boundaries</h2>
            <ul>
              {investigation.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}
            </ul>
          </section>

          <section className="investigation-results__review">
            <ShieldCheck aria-hidden="true" size={16} />
            <div>
              <p className="investigation-results__eyebrow">Engineer-owned</p>
              <h2>Verdict and report</h2>
              <label htmlFor="investigation-verdict">Verdict</label>
              <select
                id="investigation-verdict"
                onChange={(event) => {
                  setVerdict(event.target.value as TInvestigationVerdict)
                  setReviewStatus('idle')
                }}
                value={verdict}
              >
                <option value="no_decision">No decision</option>
                <option value="accept">Accept</option>
                <option value="needs_investigation">Needs investigation</option>
                <option value="reject">Reject</option>
              </select>
              <label htmlFor="investigation-review-note">Reviewer note</label>
              <textarea
                id="investigation-review-note"
                maxLength={2000}
                onChange={(event) => {
                  setReviewerNote(event.target.value)
                  setReviewStatus('idle')
                }}
                placeholder="Optional rationale, external criterion, or unresolved question"
                rows={4}
                value={reviewerNote}
              />
              <Button disabled={reviewStatus === 'saving'} onClick={saveReview}>
                <Save aria-hidden="true" />
                {reviewStatus === 'saving' ? 'Saving…' : reviewStatus === 'saved' ? 'Review saved' : 'Save engineer review'}
              </Button>
              <div className="investigation-results__exports">
                <Button
                  disabled={exportStatus === 'markdown' || exportStatus === 'pdf'}
                  onClick={() => exportReport('markdown')}
                  variant="outline"
                >
                  <Download aria-hidden="true" />
                  {exportStatus === 'markdown' ? 'Preparing…' : 'Markdown'}
                </Button>
                <Button
                  disabled={exportStatus === 'markdown' || exportStatus === 'pdf'}
                  onClick={() => exportReport('pdf')}
                  variant="outline"
                >
                  <Download aria-hidden="true" />
                  {exportStatus === 'pdf' ? 'Preparing…' : 'PDF'}
                </Button>
              </div>
              <p>Exports use current backend evidence. AI interpretation is labelled separately from measured findings.</p>
              {reviewError && <p className="investigation-results__review-error" role="alert">{reviewError}</p>}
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
