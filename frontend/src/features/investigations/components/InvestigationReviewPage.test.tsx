import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getCurrentInvestigation } from '../services/investigationSession'
import { createInvestigationFixture } from '../testFixtures'
import type { IInvestigationCompatibilityEvidence } from '../types'
import { InvestigationReviewPage } from './InvestigationReviewPage'

vi.mock('../services/investigationSession', () => ({
  getCurrentInvestigation: vi.fn(),
}))

const compatibilityEvidence: IInvestigationCompatibilityEvidence = {
  evidenceId: 'E-01',
  evidenceType: 'comparison_integrity',
  scope: 'full_duration',
  status: 'limited',
  recordingPair: {
    referenceRecordingId: 'reference-id',
    referenceFileName: 'reference.wav',
    targetRecordingId: 'target-id',
    targetFileName: 'target.wav',
  },
  checks: [
    {
      code: 'SampleRate',
      status: 'matched',
      label: 'Sample rate',
      detail: 'Both recordings use 48,000 Hz.',
    },
    {
      code: 'Calibration',
      status: 'unknown',
      label: 'Calibration',
      detail: 'Validated acoustic calibration is not available.',
    },
  ],
  limitations: ['Digital values must not be interpreted as physical SPL.'],
  provenance: {
    contractVersion: 'comparison-provenance-v1',
    recordingAAlgorithm: 'sha256',
    recordingAFingerprint: 'a',
    recordingBAlgorithm: 'sha256',
    recordingBFingerprint: 'b',
    implementationId: 'soundlens_recording_comparison',
    implementationVersion: '1',
    applicationBuildVersion: 'test',
    decoderId: 'soundlens_wav_pcm_ieee_float',
    decoderVersion: '1',
    parameterFingerprint: 'sha256:parameters',
    evidenceFingerprint: 'sha256:evidence',
    limitations: [],
  },
}

const completedInvestigation = createInvestigationFixture({
  status: 'completed',
  compatibilityEvidence,
})

describe('InvestigationReviewPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders only backend compatibility evidence and keeps the decision with the engineer', async () => {
    vi.mocked(getCurrentInvestigation).mockResolvedValue(completedInvestigation)

    render(<MemoryRouter><InvestigationReviewPage /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Investigation evidence' })).toBeInTheDocument()
    expect(screen.getAllByText('E-01')).toHaveLength(4)
    expect(screen.getByRole('heading', { name: 'Calibration' })).toBeInTheDocument()
    expect(screen.getByText(/must not be interpreted as physical SPL/i)).toBeInTheDocument()
    expect(screen.getByText(/no decision recorded/i)).toBeInTheDocument()
    expect(screen.getByText(/grounded AI interpretation is not available/i)).toBeInTheDocument()
    expect(screen.getByText(/verdict and report/i)).toBeInTheDocument()
    expect(screen.queryByText(/target passes/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /expert evidence/i })).not.toBeInTheDocument()
  })

  it('focuses the current evidence card from scope and finding citations', async () => {
    vi.mocked(getCurrentInvestigation).mockResolvedValue(completedInvestigation)

    render(<MemoryRouter><InvestigationReviewPage /></MemoryRouter>)
    await screen.findByRole('heading', { name: 'Investigation evidence' })
    const evidenceCard = screen.getByRole('article', {
      name: 'Are these recordings structurally comparable?',
    })

    fireEvent.click(screen.getByRole('button', { name: /comparison integrity/i }))
    expect(evidenceCard).toHaveFocus()

    fireEvent.click(screen.getAllByRole('button', { name: 'E-01' })[0])
    expect(evidenceCard).toHaveFocus()
  })

  it('distinguishes loading from a retryable missing-evidence failure', async () => {
    vi.mocked(getCurrentInvestigation)
      .mockRejectedValueOnce(new Error('Compatibility evidence is not available for review.'))
      .mockResolvedValueOnce(completedInvestigation)

    render(<MemoryRouter><InvestigationReviewPage /></MemoryRouter>)

    expect(screen.getByRole('heading', { name: 'Restoring investigation evidence' })).toBeInTheDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent(/not available for review/i)
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    await waitFor(() => expect(getCurrentInvestigation).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('heading', { name: 'Investigation evidence' })).toBeInTheDocument()
  })
})
