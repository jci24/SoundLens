import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getCurrentInvestigation } from '../services/investigationSession'
import { createInvestigationFixture } from '../testFixtures'
import { InvestigationReviewPage } from './InvestigationReviewPage'

vi.mock('../services/investigationSession', () => ({
  getCurrentInvestigation: vi.fn(),
}))

describe('InvestigationReviewPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders backend compatibility evidence and keeps the decision with the engineer', async () => {
    vi.mocked(getCurrentInvestigation).mockResolvedValue(createInvestigationFixture({
      status: 'completed',
      compatibilityEvidence: {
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
        checks: [{
          code: 'Calibration',
          status: 'unknown',
          label: 'Calibration',
          detail: 'Validated acoustic calibration is not available.',
        }],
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
      },
    }))

    render(<MemoryRouter><InvestigationReviewPage /></MemoryRouter>)

    expect(await screen.findByText('E-01')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Calibration' })).toBeInTheDocument()
    expect(screen.getByText(/must not be interpreted as physical SPL/i)).toBeInTheDocument()
    expect(screen.getByText(/engineer verdict: not assigned/i)).toBeInTheDocument()
    expect(screen.queryByText(/target passes/i)).not.toBeInTheDocument()
  })
})
