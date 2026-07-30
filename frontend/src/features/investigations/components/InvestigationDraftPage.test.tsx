import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { uploadFiles } from '../../import/services/importFiles'
import { getCurrentInvestigation, putCurrentInvestigation } from '../services/investigationSession'
import type { IInvestigationSession } from '../types'
import { InvestigationDraftPage } from './InvestigationDraftPage'

vi.mock('../../import/services/importFiles', () => ({
  uploadFiles: vi.fn(),
}))

vi.mock('../services/investigationSession', () => ({
  getCurrentInvestigation: vi.fn(),
  putCurrentInvestigation: vi.fn(),
}))

const draft: IInvestigationSession = {
  investigationId: 'inv_v1_1234567890abcdef12345678',
  revision: 1,
  status: 'draft',
  question: 'Did the target output change?',
  reference: {
    recordingId: 'reference-id',
    fileName: 'reference.wav',
    sizeBytes: 128,
    durationSeconds: 1,
    sampleRate: 48000,
    channels: 1,
    channelMode: 'mono',
  },
  target: {
    recordingId: 'target-id',
    fileName: 'target.wav',
    sizeBytes: 128,
    durationSeconds: 1,
    sampleRate: 48000,
    channels: 1,
    channelMode: 'mono',
  },
  context: {
    product: 'Voice Processor',
    build: '417',
    firmware: null,
    testCondition: null,
    acceptanceCriterion: null,
  },
  plan: null,
  steps: [],
  activity: [],
  evidenceReferences: [],
  limitations: [],
  compatibilityEvidence: null,
  levelDynamicsEvidence: null,
  waveformEvidence: null,
  spectrumEvidence: null,
  groundedFindings: null,
  review: null,
}

const renderPage = () => render(
  <MemoryRouter initialEntries={['/investigations/new']}>
    <Routes>
      <Route
        path="/investigations/new"
        element={<InvestigationDraftPage />}
      />
      <Route path="/investigations/current/plan" element={<div>Draft summary route</div>} />
    </Routes>
  </MemoryRouter>
)

describe('InvestigationDraftPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('restores a current draft into the editable workflow', async () => {
    vi.mocked(getCurrentInvestigation).mockResolvedValue(draft)

    renderPage()

    expect(await screen.findByDisplayValue(draft.question)).toBeInTheDocument()
    expect(screen.getByText('reference.wav')).toBeInTheDocument()
    expect(screen.getByText('target.wav')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Voice Processor')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /update and review plan/i })).toBeInTheDocument()
  })

  it('requires both files when creating a new investigation', async () => {
    vi.mocked(getCurrentInvestigation).mockResolvedValue(null)
    renderPage()
    await screen.findByRole('heading', { name: /what do you need to verify/i })

    fireEvent.change(screen.getByLabelText('Engineering question'), {
      target: { value: 'Compare the target with the reference' },
    })
    const reference = new File(['reference'], 'reference.wav', { type: 'audio/wav' })
    fireEvent.change(screen.getByLabelText('Reference WAV file'), {
      target: { files: [reference] },
    })
    fireEvent.click(screen.getByRole('button', { name: /build investigation plan/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/choose both/i)
    expect(uploadFiles).not.toHaveBeenCalled()
  })

  it('shows a retryable restoration failure', async () => {
    vi.mocked(getCurrentInvestigation)
      .mockRejectedValueOnce(new Error('Temporary workspace unavailable.'))
      .mockResolvedValueOnce(null)

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Temporary workspace unavailable.')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByRole('heading', { name: /what do you need to verify/i })).toBeInTheDocument()
    expect(getCurrentInvestigation).toHaveBeenCalledTimes(2)
  })

  it('uploads the ordered pair, stores the draft, and navigates to its summary', async () => {
    vi.mocked(getCurrentInvestigation).mockResolvedValue(null)
    vi.mocked(uploadFiles).mockResolvedValue({
      succeededFiles: [
        { recordingId: 'reference-id', fileName: 'reference.wav', sizeBytes: 10, contentType: 'audio/wav' },
        { recordingId: 'target-id', fileName: 'target.wav', sizeBytes: 11, contentType: 'audio/wav' },
      ],
      failedFiles: [],
    })
    vi.mocked(putCurrentInvestigation).mockResolvedValue(draft)

    renderPage()
    await screen.findByRole('heading', { name: /what do you need to verify/i })
    fireEvent.change(screen.getByLabelText('Engineering question'), {
      target: { value: draft.question },
    })
    const reference = new File(['reference'], 'reference.wav', { type: 'audio/wav' })
    const target = new File(['target'], 'target.wav', { type: 'audio/wav' })
    fireEvent.change(screen.getByLabelText('Reference WAV file'), { target: { files: [reference] } })
    fireEvent.change(screen.getByLabelText('Target WAV file'), { target: { files: [target] } })
    fireEvent.click(screen.getByRole('button', { name: /build investigation plan/i }))

    await waitFor(() => expect(putCurrentInvestigation).toHaveBeenCalledWith(
      expect.objectContaining({
        question: draft.question,
        referenceRecordingId: 'reference-id',
        targetRecordingId: 'target-id',
      })
    ))
    expect(await screen.findByText('Draft summary route')).toBeInTheDocument()
  })
})
