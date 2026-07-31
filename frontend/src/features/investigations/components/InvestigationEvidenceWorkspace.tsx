import { AlertTriangle, CheckCircle2, ChevronDown, CircleHelp, FileSearch } from 'lucide-react'
import type { ReactNode } from 'react'
import type { IInvestigationSession } from '../types'
import { InvestigationSpectrumChart } from './InvestigationSpectrumChart'
import { InvestigationWaveformChart } from './InvestigationWaveformChart'
import './InvestigationEvidenceWorkspace.scss'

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

interface IEvidenceCard {
  id: string
  label: string
  status: string
  body: ReactNode
}

interface IInvestigationEvidenceWorkspaceProps {
  investigation: IInvestigationSession
}

const InvestigationEvidenceWorkspace = ({ investigation }: IInvestigationEvidenceWorkspaceProps) => {
  const compatibility = investigation.compatibilityEvidence!
  const dynamics = investigation.levelDynamicsEvidence
  const waveform = investigation.waveformEvidence
  const spectrum = investigation.spectrumEvidence
  const primaryIds = investigation.groundedFindings?.primaryEvidenceIds ?? []

  const cards: IEvidenceCard[] = [
    {
      id: 'E-01',
      label: 'Comparison integrity',
      status: compatibility.status,
      body: (
        <>
          <div className="investigation-results__checks">
            {compatibility.checks.map((check) => (
              <section key={check.code}>
                {statusIcon(check.status)}
                <div>
                  <div><h4>{check.label}</h4><span>{check.status}</span></div>
                  <p>{check.detail}</p>
                </div>
              </section>
            ))}
          </div>
          <EvidenceLimitations limitations={compatibility.limitations} />
          <details className="investigation-results__provenance">
            <summary>Method and provenance <ChevronDown aria-hidden="true" size={14} /></summary>
            <dl>
              <div><dt>Contract</dt><dd className="sl-data">{compatibility.provenance.contractVersion}</dd></div>
              <div><dt>Implementation</dt><dd className="sl-data">{compatibility.provenance.implementationId}@{compatibility.provenance.implementationVersion}</dd></div>
              <div><dt>Decoder</dt><dd className="sl-data">{compatibility.provenance.decoderId}@{compatibility.provenance.decoderVersion}</dd></div>
              <div><dt>Evidence fingerprint</dt><dd className="sl-data">{compatibility.provenance.evidenceFingerprint}</dd></div>
              <div><dt>Parameter fingerprint</dt><dd className="sl-data">{compatibility.provenance.parameterFingerprint}</dd></div>
            </dl>
          </details>
        </>
      ),
    },
  ]

  if (dynamics) {
    cards.push({
      id: 'E-02',
      label: 'Level and dynamics',
      status: 'complete',
      body: (
        <>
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
          <EvidenceLimitations limitations={dynamics.limitations} />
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
        </>
      ),
    })
  }

  if (waveform) {
    cards.push({
      id: 'E-03',
      label: 'Waveform',
      status: 'complete',
      body: (
        <>
          <InvestigationWaveformChart evidence={waveform} />
          <EvidenceLimitations limitations={waveform.limitations} />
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
        </>
      ),
    })
  }

  if (spectrum) {
    cards.push({
      id: 'E-04',
      label: 'Spectrum',
      status: 'complete',
      body: (
        <>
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
          <EvidenceLimitations limitations={spectrum.limitations} />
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
        </>
      ),
    })
  }

  const primary = primaryIds
    .map((id) => cards.find((card) => card.id === id))
    .filter((card): card is IEvidenceCard => Boolean(card))
  const primarySet = new Set(primary.map((card) => card.id))
  const secondary = cards.filter((card) => !primarySet.has(card.id))

  return (
    <div className="investigation-evidence-workspace">
      <div className="investigation-results__section-heading">
        <div>
          <p className="investigation-results__eyebrow">Backend-computed</p>
          <h2 id="evidence-heading">Evidence</h2>
        </div>
        <p>{cards.length} evidence {cards.length === 1 ? 'item' : 'items'}</p>
      </div>

      {primary.length > 0 && (
        <EvidenceGroup cards={primary} defaultOpen heading="Key evidence" />
      )}
      <EvidenceGroup
        cards={secondary}
        defaultOpen={primary.length === 0 && investigation.groundedFindings?.synthesisStatus !== 'available'}
        heading="All evidence"
      />
      {(!dynamics || !waveform || !spectrum || !investigation.groundedFindings) && (
        <section aria-labelledby="not-produced-heading" className="investigation-results__not-produced">
          <FileSearch aria-hidden="true" size={18} />
          <div>
            <h3 id="not-produced-heading">Not produced in this run</h3>
            <p>These capabilities were not included in the approved run or did not produce evidence.</p>
            <ul>
              {!dynamics && <li>Level and dynamics evidence</li>}
              {!waveform && <li>Time-domain waveform evidence</li>}
              {!spectrum && <li>Frequency-domain spectrum evidence</li>}
              {!investigation.groundedFindings && <li>Grounded AI assessment</li>}
            </ul>
          </div>
        </section>
      )}
    </div>
  )
}

const EvidenceGroup = ({
  cards,
  defaultOpen,
  heading,
}: {
  cards: IEvidenceCard[]
  defaultOpen: boolean
  heading: string
}) => {
  if (cards.length === 0) return null
  return (
    <section className="investigation-evidence-group">
      <header>
        <h3>{heading}</h3>
        <span>{cards.length}</span>
      </header>
      {cards.map((card) => (
        <details
          aria-label={evidenceQuestion(card.id)}
          className="investigation-results__evidence-card"
          data-evidence-id={card.id}
          id={card.id}
          key={card.id}
          open={defaultOpen ? true : undefined}
          role="article"
          tabIndex={-1}
        >
          <summary>
            <span className="investigation-results__evidence-id sl-data">{card.id}</span>
            <span>
              <span className="investigation-results__eyebrow">{card.label}</span>
              <strong>{evidenceQuestion(card.id)}</strong>
            </span>
            <span className={`investigation-results__status investigation-results__status--${card.status}`}>
              {card.status}
            </span>
            <ChevronDown aria-hidden="true" size={16} />
          </summary>
          <div className="investigation-evidence-group__body">{card.body}</div>
        </details>
      ))}
    </section>
  )
}

const EvidenceLimitations = ({ limitations }: { limitations: string[] }) =>
  limitations.length > 0 ? (
    <section className="investigation-results__limitations">
      <p className="investigation-results__eyebrow">Evidence limitations</p>
      <ul>{limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
    </section>
  ) : null

const evidenceQuestion = (id: string) => {
  if (id === 'E-02') return 'How do aligned digital levels differ?'
  if (id === 'E-03') return 'How do the aligned waveform envelopes compare?'
  if (id === 'E-04') return 'How do the aligned relative spectra compare?'
  return 'Are these recordings structurally comparable?'
}

export { InvestigationEvidenceWorkspace }
