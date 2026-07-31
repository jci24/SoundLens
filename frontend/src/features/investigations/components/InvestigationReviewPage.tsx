import { Download, FileAudio, Link2, Save, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../../components/ui/button'
import {
  exportInvestigationMarkdown,
  exportInvestigationPdf,
  getCurrentInvestigation,
  putInvestigationReview,
} from '../services/investigationSession'
import type { IInvestigationDownload } from '../services/investigationSession'
import type {
  IInvestigationFindingStatement,
  IInvestigationSession,
  TInvestigationAssessmentAgreement,
  TInvestigationVerdict,
} from '../types'
import { InvestigationEvidenceWorkspace } from './InvestigationEvidenceWorkspace'
import './InvestigationReviewPage.scss'

const verdictLabels: Record<TInvestigationVerdict, string> = {
  accept: 'Accept',
  needs_investigation: 'Needs investigation',
  reject: 'Reject',
  no_decision: 'No decision',
}

const agreementLabels: Record<TInvestigationAssessmentAgreement, string> = {
  not_reviewed: 'Not reviewed',
  agree: 'Agree',
  partially_agree: 'Partially agree',
  disagree: 'Disagree',
}

const InvestigationReviewPage = () => {
  const [investigation, setInvestigation] = useState<IInvestigationSession | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [verdict, setVerdict] = useState<TInvestigationVerdict>('no_decision')
  const [reviewerNote, setReviewerNote] = useState('')
  const [assessmentAgreement, setAssessmentAgreement] =
    useState<TInvestigationAssessmentAgreement>('not_reviewed')
  const [assessmentNote, setAssessmentNote] = useState('')
  const [reviewStatus, setReviewStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [exportStatus, setExportStatus] = useState<'idle' | 'markdown' | 'pdf' | 'error'>('idle')
  const [reviewError, setReviewError] = useState<string | null>(null)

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
        setAssessmentAgreement(current.review?.assessmentAgreement ?? 'not_reviewed')
        setAssessmentNote(current.review?.assessmentNote ?? '')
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

  const focusEvidence = (evidenceId: string) => {
    const target = document.getElementById(evidenceId)
    if (target instanceof HTMLDetailsElement) target.open = true
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const markReviewDirty = () => {
    setReviewStatus('idle')
    setReviewError(null)
  }

  const saveReview = async () => {
    if (!investigation) return
    if ((assessmentAgreement === 'partially_agree' || assessmentAgreement === 'disagree') && !assessmentNote.trim()) {
      setReviewError('Explain partial agreement or disagreement with the AI assessment.')
      setReviewStatus('error')
      return
    }
    setReviewStatus('saving')
    setReviewError(null)
    try {
      const updated = await putInvestigationReview(
        investigation.revision,
        verdict,
        reviewerNote,
        assessmentAgreement,
        assessmentNote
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

  const findings = investigation.groundedFindings
  const answer = findings?.answer
  const keyFindings = findings?.keyFindings ?? []
  const observed = findings?.observed ?? investigation.compatibilityEvidence.checks.map((check) => ({
    text: check.detail,
    evidenceIds: ['E-01'],
  }))

  return (
    <main className="investigation-results">
      <header className="investigation-results__header">
        <div>
          <p className="investigation-results__eyebrow">Results · Human review</p>
          <h1>Investigation answer</h1>
        </div>
        <div className="investigation-results__header-status">
          <span className={`investigation-results__status investigation-results__status--${investigation.compatibilityEvidence.status}`}>
            Evidence {investigation.compatibilityEvidence.status}
          </span>
          <span>{investigation.review
            ? `Engineer verdict: ${verdictLabels[investigation.review.verdict]}`
            : 'No decision recorded'}</span>
        </div>
      </header>

      <div className="investigation-results__workspace">
        <InvestigationScope investigation={investigation} focusEvidence={focusEvidence} />

        <section aria-label="AI-curated results and evidence" className="investigation-results__evidence">
          <section className="investigation-results__answer">
            <p className="investigation-results__eyebrow">Answer to the engineering question</p>
            <h2>{investigation.question}</h2>
            {answer ? (
              <>
                <p className="investigation-results__answer-text">{answer.text}</p>
                <EvidenceCitations evidenceIds={answer.evidenceIds} focusEvidence={focusEvidence} />
                <p className="investigation-results__answer-label">AI selected · backend rendered · no verdict assigned</p>
              </>
            ) : (
              <p className="investigation-results__answer-unavailable">
                AI answer unavailable. Review the deterministic findings and limitations below.
              </p>
            )}
          </section>

          <Limitations investigation={investigation} mobile />

          <section className="investigation-results__key-findings">
            <p className="investigation-results__eyebrow">Key findings</p>
            <h2>{keyFindings.length > 0 ? 'Ranked for this question' : 'Deterministic observations'}</h2>
            <FindingList
              findings={keyFindings.length > 0 ? keyFindings : observed}
              focusEvidence={focusEvidence}
              ordered={keyFindings.length > 0}
            />
            <details className="investigation-results__all-findings">
              <summary>All observed findings <span>{observed.length}</span></summary>
              <FindingList findings={observed} focusEvidence={focusEvidence} />
            </details>
          </section>

          <InvestigationEvidenceWorkspace investigation={investigation} />
        </section>

        <aside aria-label="Limitations and human review" className="investigation-results__findings">
          <Limitations investigation={investigation} />

          <section>
            <p className="investigation-results__eyebrow">Next actions</p>
            <h2>Engineer follow-up</h2>
            <FindingList findings={findings?.nextActions ?? []} focusEvidence={focusEvidence} />
            {!findings && <p>Review every produced evidence item and limitation before deciding.</p>}
          </section>

          <section className="investigation-results__review investigation-results__assessment-review">
            <ShieldCheck aria-hidden="true" size={16} />
            <div>
              <p className="investigation-results__eyebrow">AI-assessment feedback</p>
              <h2>Was the answer useful and accurate?</h2>
              <p>This feedback reviews the AI summary. It does not decide whether the target is acceptable.</p>
              <label htmlFor="investigation-assessment-agreement">Assessment</label>
              <select
                id="investigation-assessment-agreement"
                onChange={(event) => {
                  setAssessmentAgreement(event.target.value as TInvestigationAssessmentAgreement)
                  markReviewDirty()
                }}
                value={assessmentAgreement}
              >
                {Object.entries(agreementLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              <label htmlFor="investigation-assessment-note">
                Assessment note {(assessmentAgreement === 'partially_agree' || assessmentAgreement === 'disagree') && '(required)'}
              </label>
              <textarea
                id="investigation-assessment-note"
                maxLength={2000}
                onChange={(event) => {
                  setAssessmentNote(event.target.value)
                  markReviewDirty()
                }}
                placeholder="What was accurate, incomplete, or misleading?"
                rows={3}
                value={assessmentNote}
              />
            </div>
          </section>

          <section className="investigation-results__review">
            <ShieldCheck aria-hidden="true" size={16} />
            <div>
              <p className="investigation-results__eyebrow">Engineer-owned decision</p>
              <h2>Verdict and report</h2>
              <label htmlFor="investigation-verdict">Verdict</label>
              <select
                id="investigation-verdict"
                onChange={(event) => {
                  setVerdict(event.target.value as TInvestigationVerdict)
                  markReviewDirty()
                }}
                value={verdict}
              >
                {Object.entries(verdictLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              <label htmlFor="investigation-review-note">Reviewer note</label>
              <textarea
                id="investigation-review-note"
                maxLength={2000}
                onChange={(event) => {
                  setReviewerNote(event.target.value)
                  markReviewDirty()
                }}
                placeholder="Optional rationale, external criterion, or unresolved question"
                rows={4}
                value={reviewerNote}
              />
              <Button disabled={reviewStatus === 'saving'} onClick={saveReview}>
                <Save aria-hidden="true" />
                {reviewStatus === 'saving' ? 'Saving…' : reviewStatus === 'saved' ? 'Review saved' : 'Save human review'}
              </Button>
              <div className="investigation-results__exports">
                <Button disabled={exportStatus === 'markdown' || exportStatus === 'pdf'} onClick={() => exportReport('markdown')} variant="outline">
                  <Download aria-hidden="true" />
                  {exportStatus === 'markdown' ? 'Preparing…' : 'Markdown'}
                </Button>
                <Button disabled={exportStatus === 'markdown' || exportStatus === 'pdf'} onClick={() => exportReport('pdf')} variant="outline">
                  <Download aria-hidden="true" />
                  {exportStatus === 'pdf' ? 'Preparing…' : 'PDF'}
                </Button>
              </div>
              <p>Exports reconstruct every evidence item backend-side and keep AI feedback separate from the verdict.</p>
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

const InvestigationScope = ({
  investigation,
  focusEvidence,
}: {
  investigation: IInvestigationSession
  focusEvidence: (evidenceId: string) => void
}) => {
  const evidenceIds = [
    'E-01',
    investigation.levelDynamicsEvidence ? 'E-02' : null,
    investigation.waveformEvidence ? 'E-03' : null,
    investigation.spectrumEvidence ? 'E-04' : null,
  ].filter((evidenceId): evidenceId is string => Boolean(evidenceId))
  return (
    <aside aria-label="Investigation scope" className="investigation-results__scope">
    <section>
      <p className="investigation-results__eyebrow">Engineering question</p>
      <h2>{investigation.question}</h2>
    </section>
    <section>
      <p className="investigation-results__eyebrow">Recording pair</p>
      {([['Reference', investigation.reference.fileName], ['Target', investigation.target.fileName]] as const).map(([role, fileName]) => (
        <div className="investigation-results__recording" key={role}>
          <FileAudio aria-hidden="true" size={15} />
          <div><span>{role}</span><strong className="sl-data">{fileName}</strong></div>
        </div>
      ))}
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
      {evidenceIds.map((evidenceId) => (
        <button
          aria-label={`${evidenceLabel(evidenceId)} ${evidenceId}`}
          className="investigation-results__citation"
          key={evidenceId}
          onClick={() => focusEvidence(evidenceId)}
          type="button"
        >
          <span className="sl-data">{evidenceId}</span>
          {evidenceLabel(evidenceId)}
          <Link2 aria-hidden="true" size={12} />
        </button>
      ))}
    </section>
    </aside>
  )
}

const FindingList = ({
  findings,
  focusEvidence,
  ordered = false,
}: {
  findings: IInvestigationFindingStatement[]
  focusEvidence: (evidenceId: string) => void
  ordered?: boolean
}) => {
  const List = ordered ? 'ol' : 'ul'
  return (
    <List className="investigation-results__observations">
      {findings.map((finding, index) => (
        <li key={`${finding.text}-${index}`}>
          <p>{finding.text}</p>
          <EvidenceCitations evidenceIds={finding.evidenceIds} focusEvidence={focusEvidence} />
        </li>
      ))}
    </List>
  )
}

const EvidenceCitations = ({
  evidenceIds,
  focusEvidence,
}: {
  evidenceIds: string[]
  focusEvidence: (evidenceId: string) => void
}) => (
  <div className="investigation-results__citation-list">
    {evidenceIds.map((evidenceId) => (
      <button key={evidenceId} onClick={() => focusEvidence(evidenceId)} type="button">
        <span className="sl-data">{evidenceId}</span>
      </button>
    ))}
  </div>
)

const Limitations = ({
  investigation,
  mobile = false,
}: {
  investigation: IInvestigationSession
  mobile?: boolean
}) => (
  <section className={`investigation-results__boundaries${mobile ? ' investigation-results__boundaries--mobile' : ''}`}>
    <p className="investigation-results__eyebrow">Limitations</p>
    <h2>Boundaries</h2>
    <ul>{investigation.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
  </section>
)

const evidenceLabel = (evidenceId: string) => {
  if (evidenceId === 'E-02') return 'Level and dynamics'
  if (evidenceId === 'E-03') return 'Waveform'
  if (evidenceId === 'E-04') return 'Spectrum'
  return 'Comparison integrity'
}

export { InvestigationReviewPage }
