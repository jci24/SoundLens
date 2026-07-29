import { ArrowLeft, ArrowRight, CheckCircle2, FileAudio, Info, ShieldCheck, Upload } from 'lucide-react'
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '../../../components/ui/button'
import type { IImportedFileResult } from '../../../common/contracts/import'
import { uploadFiles } from '../../import/services/importFiles'
import { getCurrentInvestigation, putCurrentInvestigation } from '../services/investigationSession'
import type { IInvestigationRecording, IInvestigationSession } from '../types'
import './InvestigationDraftPage.scss'

interface IInvestigationDraftPageProps {
  mode: 'edit' | 'summary'
  onImportedFiles: (files: IImportedFileResult[]) => void
}

interface IFileCardProps {
  file: File | null
  label: string
  onChange: (file: File | null) => void
  restored: IInvestigationRecording | null
}

const FileCard = ({ file, label, onChange, restored }: IFileCardProps) => {
  const inputId = `investigation-${label.toLowerCase()}-file`
  const displayedName = file?.name ?? restored?.fileName

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.files?.[0] ?? null)
  }

  return (
    <div className="investigation-draft__file-card">
      <div className="investigation-draft__file-icon">
        <FileAudio aria-hidden="true" size={20} />
      </div>
      <div>
        <label htmlFor={inputId}>{label} output</label>
        <p>Choose one WAV recording</p>
      </div>
      <input
        accept=".wav,audio/wav"
        aria-label={`${label} WAV file`}
        id={inputId}
        onChange={handleChange}
        type="file"
      />
      <Button asChild size="sm" variant="outline">
        <label htmlFor={inputId}>
          <Upload aria-hidden="true" />
          {displayedName ? 'Replace' : 'Choose file'}
        </label>
      </Button>
      {displayedName && (
        <div className="investigation-draft__selected-file">
          <span className="sl-data">{displayedName}</span>
          <CheckCircle2 aria-label="File selected" size={14} />
        </div>
      )}
    </div>
  )
}

const emptyContext = {
  product: '',
  build: '',
  firmware: '',
  testCondition: '',
  acceptanceCriterion: '',
}

const InvestigationDraftPage = ({ mode, onImportedFiles }: IInvestigationDraftPageProps) => {
  const navigate = useNavigate()
  const [current, setCurrent] = useState<IInvestigationSession | null>(null)
  const [question, setQuestion] = useState('')
  const [context, setContext] = useState(emptyContext)
  const [referenceFile, setReferenceFile] = useState<File | null>(null)
  const [targetFile, setTargetFile] = useState<File | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'saving' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [restoreAttempt, setRestoreAttempt] = useState(0)

  useEffect(() => {
    let isActive = true
    getCurrentInvestigation()
      .then((investigation) => {
        if (!isActive) return
        setCurrent(investigation)
        if (investigation) {
          setQuestion(investigation.question)
          setContext({
            product: investigation.context.product ?? '',
            build: investigation.context.build ?? '',
            firmware: investigation.context.firmware ?? '',
            testCondition: investigation.context.testCondition ?? '',
            acceptanceCriterion: investigation.context.acceptanceCriterion ?? '',
          })
        }
        setStatus('ready')
      })
      .catch((caughtError) => {
        if (!isActive) return
        setError(caughtError instanceof Error ? caughtError.message : 'The investigation could not be restored.')
        setStatus('error')
      })

    return () => {
      isActive = false
    }
  }, [restoreAttempt])

  const updateContext = (key: keyof typeof context, value: string) => {
    setContext((currentContext) => ({ ...currentContext, [key]: value }))
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (!question.trim()) {
      setError('Enter the engineering question this investigation should answer.')
      return
    }

    const hasNewFiles = referenceFile !== null || targetFile !== null
    if (hasNewFiles && (!referenceFile || !targetFile)) {
      setError('Choose both a reference WAV and a target WAV when replacing the comparison pair.')
      return
    }

    if (!hasNewFiles && !current) {
      setError('Choose one reference WAV and one target WAV.')
      return
    }

    setStatus('saving')
    try {
      let referenceRecordingId = current?.reference.recordingId
      let targetRecordingId = current?.target.recordingId

      if (referenceFile && targetFile) {
        const importResult = await uploadFiles([referenceFile, targetFile])
        if (
          importResult.failedFiles.length > 0 ||
          importResult.succeededFiles.length !== 2 ||
          !importResult.succeededFiles[0].recordingId ||
          !importResult.succeededFiles[1].recordingId
        ) {
          throw new Error('Both WAV files must import successfully before the investigation can be created.')
        }
        onImportedFiles(importResult.succeededFiles)
        referenceRecordingId = importResult.succeededFiles[0].recordingId
        targetRecordingId = importResult.succeededFiles[1].recordingId
      }

      const saved = await putCurrentInvestigation({
        question: question.trim(),
        referenceRecordingId: referenceRecordingId!,
        targetRecordingId: targetRecordingId!,
        product: context.product || null,
        build: context.build || null,
        firmware: context.firmware || null,
        testCondition: context.testCondition || null,
        acceptanceCriterion: context.acceptanceCriterion || null,
      })
      setCurrent(saved)
      setReferenceFile(null)
      setTargetFile(null)
      setStatus('ready')
      navigate('/investigations/current/plan')
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'The investigation draft could not be saved.')
      setStatus('ready')
    }
  }

  if (status === 'loading') {
    return <div className="investigation-draft investigation-draft--status">Restoring current investigation…</div>
  }

  if (status === 'error') {
    return (
      <main className="investigation-draft investigation-draft--status">
        <h2>Investigation restoration failed</h2>
        <div className="investigation-draft__error" role="alert">{error}</div>
        <Button
          onClick={() => {
            setError(null)
            setStatus('loading')
            setRestoreAttempt((attempt) => attempt + 1)
          }}
          type="button"
          variant="outline"
        >
          Retry
        </Button>
      </main>
    )
  }

  if (mode === 'summary' && current) {
    return (
      <main className="investigation-draft investigation-draft--summary">
        <header>
          <p className="investigation-draft__eyebrow">Temporary investigation · Draft</p>
          <h2>Investigation draft ready</h2>
          <p>The question and reference/target pair are stored for this backend session.</p>
        </header>
        <section className="investigation-draft__summary-card">
          <h3>Engineering question</h3>
          <p>{current.question}</p>
          <dl>
            <div><dt>Reference</dt><dd className="sl-data">{current.reference.fileName}</dd></div>
            <div><dt>Target</dt><dd className="sl-data">{current.target.fileName}</dd></div>
            <div><dt>Revision</dt><dd className="sl-data">{current.revision}</dd></div>
          </dl>
        </section>
        <div className="investigation-draft__notice">
          <Info aria-hidden="true" size={16} />
          AI plan generation and approval are intentionally introduced in the next thin slice.
        </div>
        <Button asChild variant="outline">
          <Link to="/investigations/new">
            <ArrowLeft aria-hidden="true" />
            Edit investigation
          </Link>
        </Button>
      </main>
    )
  }

  if (mode === 'summary') {
    return (
      <main className="investigation-draft investigation-draft--status">
        <h2>No current investigation</h2>
        <p>The previous draft is unavailable or its recordings were replaced.</p>
        <Button asChild><Link to="/investigations/new">Start investigation</Link></Button>
      </main>
    )
  }

  return (
    <main className="investigation-draft">
      <form onSubmit={handleSubmit}>
        <header className="investigation-draft__header">
          <p className="investigation-draft__eyebrow">Audio verification · Investigation draft</p>
          <h2>From engineering question to reviewable audio evidence</h2>
          <p>Define the question and identify the trusted reference and candidate target.</p>
        </header>

        <section className="investigation-draft__section">
          <label htmlFor="investigation-question">Engineering question</label>
          <textarea
            id="investigation-question"
            maxLength={2000}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="What changed between the reference and target, and what evidence is needed?"
            required
            rows={4}
            value={question}
          />
          <p className="investigation-draft__help">
            <Info aria-hidden="true" size={13} />
            A later slice will use this question to propose a bounded investigation plan.
          </p>
        </section>

        <section className="investigation-draft__files" aria-labelledby="investigation-files-heading">
          <h3 id="investigation-files-heading">Signal files</h3>
          <div>
            <FileCard file={referenceFile} label="Reference" onChange={setReferenceFile} restored={current?.reference ?? null} />
            <FileCard file={targetFile} label="Target" onChange={setTargetFile} restored={current?.target ?? null} />
          </div>
        </section>

        <section className="investigation-draft__section">
          <h3>Build and device context</h3>
          <div className="investigation-draft__metadata">
            {([
              ['product', 'Product', 200],
              ['build', 'Build', 200],
              ['firmware', 'Firmware', 200],
              ['testCondition', 'Test condition', 1000],
              ['acceptanceCriterion', 'Acceptance criterion', 1000],
            ] as const).map(([key, label, maxLength]) => (
              <label key={key}>
                <span>{label}</span>
                <input
                  maxLength={maxLength}
                  onChange={(event) => updateContext(key, event.target.value)}
                  placeholder={key === 'acceptanceCriterion' ? 'Not yet defined' : 'Optional'}
                  value={context[key]}
                />
              </label>
            ))}
          </div>
        </section>

        {error && <div className="investigation-draft__error" role="alert">{error}</div>}

        <footer className="investigation-draft__footer">
          <p>
            <ShieldCheck aria-hidden="true" size={14} />
            Audio remains in the temporary SoundLens workspace. AI receives structured context, not raw audio.
          </p>
          <Button disabled={status === 'saving'} size="lg" type="submit">
            {status === 'saving' ? 'Saving investigation…' : current ? 'Update investigation' : 'Create investigation'}
            <ArrowRight aria-hidden="true" />
          </Button>
        </footer>
      </form>
    </main>
  )
}

export { InvestigationDraftPage }
