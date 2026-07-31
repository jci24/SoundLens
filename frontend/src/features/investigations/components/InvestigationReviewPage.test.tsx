import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  exportInvestigationMarkdown,
  exportInvestigationPdf,
  getCurrentInvestigation,
  getInvestigationSpectrum,
  getInvestigationWaveform,
  putInvestigationReview,
} from '../services/investigationSession'
import { createInvestigationFixture } from '../testFixtures'
import type {
  IInvestigationCompatibilityEvidence,
  IInvestigationLevelDynamicsEvidence,
  IInvestigationSpectrumEvidence,
  IInvestigationWaveformEvidence,
} from '../types'
import { InvestigationReviewPage } from './InvestigationReviewPage'

vi.mock('../services/investigationSession', () => ({
  getCurrentInvestigation: vi.fn(),
  getInvestigationSpectrum: vi.fn(),
  getInvestigationWaveform: vi.fn(),
  putInvestigationReview: vi.fn(),
  exportInvestigationMarkdown: vi.fn(),
  exportInvestigationPdf: vi.fn(),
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

const levelDynamicsEvidence: IInvestigationLevelDynamicsEvidence = {
  evidenceId: 'E-02',
  evidenceType: 'level_dynamics',
  scope: 'full_duration',
  differenceConvention: 'compare_a_minus_compare_b',
  observations: [{
    referenceSignalId: 'reference-channel-1',
    referenceDisplayName: 'Channel 1',
    targetSignalId: 'target-channel-1',
    targetDisplayName: 'Channel 1',
    peakAmplitudeReference: 0.5,
    peakAmplitudeTarget: 0.4,
    peakAmplitudeDelta: 0.1,
    rmsAmplitudeReference: 0.25,
    rmsAmplitudeTarget: 0.2,
    rmsAmplitudeDelta: 0.05,
    crestFactorReference: 2,
    crestFactorTarget: 2,
    crestFactorDelta: 0,
    clippingSampleCountReference: 0,
    clippingSampleCountTarget: 0,
    clippingSampleCountDelta: 0,
  }],
  aggregateMetrics: [{
    metricKey: 'rmsAmplitudeDelta',
    unit: 'FS',
    comparedPairCount: 1,
    missingValueCount: 0,
    meanDifference: 0.05,
    medianDifference: 0.05,
    minimumDifference: 0.05,
    maximumDifference: 0.05,
    spread: 0,
  }],
  methods: [{
    metricKey: 'rmsAmplitudeDelta',
    label: 'RMS amplitude',
    unit: 'FS',
    methodId: 'normalized_rms_amplitude',
    methodVersion: '1',
    definition: 'Square root of the mean squared normalized decoded samples.',
  }],
  limitations: ['Digital amplitude is not calibrated physical SPL.'],
  provenance: compatibilityEvidence.provenance,
}

const waveformEvidence: IInvestigationWaveformEvidence = {
  evidenceId: 'E-03',
  evidenceType: 'waveform',
  scope: 'full_duration',
  binCount: 1200,
  amplitudeUnit: 'normalized_fs',
  methodId: 'soundlens_min_max_waveform_envelope',
  methodVersion: '1',
  signalPairs: [{
    referenceSignalId: 'reference-channel-1',
    referenceDisplayName: 'Channel 1',
    targetSignalId: 'target-channel-1',
    targetDisplayName: 'Channel 1',
    durationSeconds: 1,
  }],
  limitations: ['Waveform envelopes do not preserve every source sample.'],
  provenance: compatibilityEvidence.provenance,
}

const spectrumEvidence: IInvestigationSpectrumEvidence = {
  evidenceId: 'E-04',
  evidenceType: 'spectrum',
  scope: 'full_duration',
  requestedBinCount: 2049,
  requestedFftSize: 4096,
  actualFftLength: 4096,
  frequencyResolutionHz: 11.71875,
  window: 'Rectangular',
  spectrumType: 'Relative amplitude',
  amplitudeUnit: 'dB rel.',
  signalPairs: [{
    referenceSignalId: 'reference-channel-1',
    referenceDisplayName: 'Channel 1',
    targetSignalId: 'target-channel-1',
    targetDisplayName: 'Channel 1',
    maximumFrequencyHz: 24000,
  }],
  findings: [{
    signalId: 'target-channel-1',
    recordingRole: 'target',
    category: 'spectral_peak',
    severity: 'info',
    label: 'Prominent spectral peak',
    detail: 'A bounded detector found a prominent line.',
  }],
  limitations: ['Relative dB values are not calibrated physical SPL.'],
  provenance: compatibilityEvidence.provenance,
}

describe('InvestigationReviewPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders only backend compatibility evidence and keeps the decision with the engineer', async () => {
    vi.mocked(getCurrentInvestigation).mockResolvedValue(completedInvestigation)

    render(<MemoryRouter><InvestigationReviewPage /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Investigation answer' })).toBeInTheDocument()
    expect(screen.getAllByText('E-01').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByRole('heading', { name: 'Calibration' })).toBeInTheDocument()
    expect(screen.getByText(/must not be interpreted as physical SPL/i)).toBeInTheDocument()
    expect(screen.getByText(/no decision recorded/i)).toBeInTheDocument()
    expect(screen.getByText(/AI answer unavailable/i)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /verdict and report/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /save human review/i })).toBeInTheDocument()
    expect(screen.queryByText(/target passes/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /expert evidence/i })).not.toBeInTheDocument()
  })

  it('focuses the current evidence card from scope and finding citations', async () => {
    vi.mocked(getCurrentInvestigation).mockResolvedValue(completedInvestigation)

    render(<MemoryRouter><InvestigationReviewPage /></MemoryRouter>)
    await screen.findByRole('heading', { name: 'Investigation answer' })
    const evidenceCard = screen.getByRole('article', {
      name: 'Are these recordings structurally comparable?',
    })

    fireEvent.click(screen.getByRole('button', { name: /comparison integrity/i }))
    expect(evidenceCard).toHaveFocus()

    fireEvent.click(screen.getAllByRole('button', { name: 'E-01' })[0])
    expect(evidenceCard).toHaveFocus()
  })

  it('renders backend grounded findings and focuses their evidence citations', async () => {
    vi.mocked(getCurrentInvestigation).mockResolvedValue(createInvestigationFixture({
      status: 'awaiting_approval',
      compatibilityEvidence,
      groundedFindings: {
        synthesisStatus: 'available',
        answer: {
          text: 'The structural evidence supports a bounded engineer comparison.',
          evidenceIds: ['E-01'],
        },
        keyFindings: [{
          text: 'Both recordings use the same sample rate.',
          evidenceIds: ['E-01'],
        }],
        observed: [{
          text: 'Both recordings use the same sample rate.',
          evidenceIds: ['E-01'],
        }],
        nextActions: [{
          text: 'Review the cited limitations before recording a decision.',
          evidenceIds: ['E-01'],
        }],
        primaryEvidenceIds: ['E-01'],
        limitations: [],
      },
    }))

    render(<MemoryRouter><InvestigationReviewPage /></MemoryRouter>)

    const evidenceCard = await screen.findByRole('article', {
      name: 'Are these recordings structurally comparable?',
    })
    expect(screen.getByRole('heading', { name: 'Ranked for this question' })).toBeInTheDocument()
    expect(screen.getByText(/structural evidence supports a bounded engineer comparison/i)).toBeInTheDocument()
    expect(screen.queryByText('Grounded AI answer', { selector: 'li' })).not.toBeInTheDocument()

    const answer = screen.getByText(/structural evidence supports/i).closest('section')
    fireEvent.click(within(answer!).getByRole('button', { name: 'E-01' }))
    expect(evidenceCard).toHaveFocus()
  })

  it('opens AI-selected primary evidence and keeps every secondary item under All evidence', async () => {
    vi.mocked(getCurrentInvestigation).mockResolvedValue(createInvestigationFixture({
      status: 'awaiting_approval',
      compatibilityEvidence,
      levelDynamicsEvidence,
      groundedFindings: {
        synthesisStatus: 'available',
        answer: {
          text: 'The cited level evidence contains differences that require engineer review.',
          evidenceIds: ['E-02'],
        },
        keyFindings: [{
          text: 'RMS amplitude differs across the aligned pair.',
          evidenceIds: ['E-02'],
        }],
        observed: [{
          text: 'RMS amplitude differs across the aligned pair.',
          evidenceIds: ['E-02'],
        }],
        nextActions: [{
          text: 'Review the cited evidence and limitations before deciding.',
          evidenceIds: ['E-02'],
        }],
        primaryEvidenceIds: ['E-02'],
        limitations: [],
      },
    }))

    render(<MemoryRouter><InvestigationReviewPage /></MemoryRouter>)

    const primary = await screen.findByRole('article', { name: 'How do aligned digital levels differ?' })
    const secondary = screen.getByRole('article', { name: 'Are these recordings structurally comparable?' })
    expect(primary).toHaveAttribute('open')
    expect(secondary).not.toHaveAttribute('open')
    expect(screen.getByRole('heading', { name: 'Key evidence' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'All evidence' })).toBeInTheDocument()
  })

  it('keeps deterministic observations when synthesis is unavailable', async () => {
    vi.mocked(getCurrentInvestigation).mockResolvedValue(createInvestigationFixture({
      status: 'awaiting_approval',
      compatibilityEvidence,
      limitations: ['AI answer was unavailable or invalid.'],
      groundedFindings: {
        synthesisStatus: 'unavailable',
        answer: null,
        keyFindings: [],
        observed: [{
          text: 'Both recordings use the same sample rate.',
          evidenceIds: ['E-01'],
        }],
        nextActions: [{
          text: 'Review the measured evidence before deciding.',
          evidenceIds: ['E-01'],
        }],
        primaryEvidenceIds: [],
        limitations: ['AI answer was unavailable or invalid.'],
      },
    }))

    render(<MemoryRouter><InvestigationReviewPage /></MemoryRouter>)

    expect((await screen.findAllByText('Both recordings use the same sample rate.')).length).toBeGreaterThan(0)
    expect(screen.getByText(/AI answer unavailable/i)).toBeInTheDocument()
    expect(screen.getAllByText(/AI answer was unavailable or invalid/i).length).toBeGreaterThan(0)
    expect(screen.getByText('Review the measured evidence before deciding.')).toBeInTheDocument()
  })

  it('saves the engineer-owned verdict with the current revision', async () => {
    const awaiting = createInvestigationFixture({
      revision: 14,
      status: 'awaiting_approval',
      compatibilityEvidence,
    })
    vi.mocked(getCurrentInvestigation).mockResolvedValue(awaiting)
    vi.mocked(putInvestigationReview).mockResolvedValue(createInvestigationFixture({
      ...awaiting,
      revision: 15,
      status: 'completed',
      review: {
        verdict: 'needs_investigation',
        reviewerNote: 'Repeat under the controlled thermal condition.',
        assessmentAgreement: 'agree',
        assessmentNote: null,
      },
    }))

    render(<MemoryRouter><InvestigationReviewPage /></MemoryRouter>)

    await screen.findByRole('heading', { name: 'Investigation answer' })
    fireEvent.change(screen.getByLabelText('Assessment'), {
      target: { value: 'agree' },
    })
    fireEvent.change(screen.getByLabelText('Verdict'), {
      target: { value: 'needs_investigation' },
    })
    fireEvent.change(screen.getByLabelText('Reviewer note'), {
      target: { value: 'Repeat under the controlled thermal condition.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save human review' }))

    await waitFor(() => expect(putInvestigationReview).toHaveBeenCalledWith(
      14,
      'needs_investigation',
      'Repeat under the controlled thermal condition.',
      'agree',
      ''
    ))
    expect(await screen.findByText(/Engineer verdict: Needs investigation/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Review saved' })).toBeInTheDocument()
  })

  it('requires an assessment note for partial agreement without changing the verdict', async () => {
    vi.mocked(getCurrentInvestigation).mockResolvedValue(createInvestigationFixture({
      revision: 21,
      status: 'awaiting_approval',
      compatibilityEvidence,
    }))

    render(<MemoryRouter><InvestigationReviewPage /></MemoryRouter>)
    await screen.findByRole('heading', { name: 'Investigation answer' })
    fireEvent.change(screen.getByLabelText('Assessment'), {
      target: { value: 'partially_agree' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save human review' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/explain partial agreement/i)
    expect(putInvestigationReview).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Verdict')).toHaveValue('no_decision')
  })

  it('downloads backend-produced Markdown and PDF reports', async () => {
    vi.mocked(getCurrentInvestigation).mockResolvedValue(completedInvestigation)
    vi.mocked(exportInvestigationMarkdown).mockResolvedValue({
      fileName: 'investigation.md',
      blob: new Blob(['# report'], { type: 'text/markdown' }),
    })
    vi.mocked(exportInvestigationPdf).mockResolvedValue({
      fileName: 'investigation.pdf',
      blob: new Blob(['pdf'], { type: 'application/pdf' }),
    })
    const createObjectUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:report')
    const revokeObjectUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)

    render(<MemoryRouter><InvestigationReviewPage /></MemoryRouter>)
    await screen.findByRole('heading', { name: 'Investigation answer' })

    fireEvent.click(screen.getByRole('button', { name: 'Markdown' }))
    await waitFor(() => expect(exportInvestigationMarkdown).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('button', { name: 'PDF' }))
    await waitFor(() => expect(exportInvestigationPdf).toHaveBeenCalledTimes(1))

    expect(createObjectUrl).toHaveBeenCalledTimes(2)
    expect(click).toHaveBeenCalledTimes(2)
    expect(revokeObjectUrl).toHaveBeenCalledTimes(2)
  })

  it('renders backend level and dynamics values and focuses E-02 citations', async () => {
    vi.mocked(getCurrentInvestigation).mockResolvedValue(createInvestigationFixture({
      status: 'completed',
      compatibilityEvidence,
      levelDynamicsEvidence,
    }))

    render(<MemoryRouter><InvestigationReviewPage /></MemoryRouter>)

    const card = await screen.findByRole('article', { name: 'How do aligned digital levels differ?' })
    expect(screen.getAllByText('0.0500 FS').length).toBeGreaterThan(0)
    expect(screen.getByText(/normalized_rms_amplitude@1/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /level and dynamics/i }))
    expect(card).toHaveFocus()
  })

  it('restores backend waveform bins and focuses E-03 citations', async () => {
    vi.mocked(getCurrentInvestigation).mockResolvedValue(createInvestigationFixture({
      status: 'completed',
      compatibilityEvidence,
      waveformEvidence,
    }))
    vi.mocked(getInvestigationWaveform).mockResolvedValue({
      requestedBinCount: 1200,
      failedFiles: [],
      selectedSignals: [
        {
          signalId: 'reference-channel-1',
          recordingId: 'reference-id',
          recordingFileName: 'reference.wav',
          displayName: 'Channel 1',
          durationSeconds: 1,
          sampleRate: 48000,
          channelIndex: 0,
          amplitudeUnit: 'normalized_fs',
          isCalibrated: false,
          bins: [[-0.2, 0.3], [-0.1, 0.2]],
        },
        {
          signalId: 'target-channel-1',
          recordingId: 'target-id',
          recordingFileName: 'target.wav',
          displayName: 'Channel 1',
          durationSeconds: 1,
          sampleRate: 48000,
          channelIndex: 0,
          amplitudeUnit: 'normalized_fs',
          isCalibrated: false,
          bins: [[-0.3, 0.4], [-0.2, 0.1]],
        },
      ],
    })

    render(<MemoryRouter><InvestigationReviewPage /></MemoryRouter>)

    const card = await screen.findByRole('article', {
      name: 'How do the aligned waveform envelopes compare?',
    })
    expect(await screen.findByRole('img', {
      name: /reference and target normalized waveform envelopes/i,
    })).toBeInTheDocument()
    expect(getInvestigationWaveform).toHaveBeenCalledWith(waveformEvidence)
    fireEvent.click(screen.getByRole('button', { name: /waveform/i }))
    expect(card).toHaveFocus()
  })

  it('restores backend spectrum points, discloses methods, and focuses E-04 citations', async () => {
    vi.mocked(getCurrentInvestigation).mockResolvedValue(createInvestigationFixture({
      status: 'completed',
      compatibilityEvidence,
      spectrumEvidence,
    }))
    vi.mocked(getInvestigationSpectrum).mockResolvedValue({
      requestedBinCount: 2049,
      failedFiles: [],
      xAxis: { unit: 'Hz', minimum: 0, maximum: 24000, ticks: [0, 1000, 10000] },
      yAxis: { unit: 'dB rel.', minimum: -120, maximum: 0, ticks: [0, -40, -80, -120] },
      analysis: {
        method: 'Line spectrum',
        window: 'Rectangular',
        overlapPercent: 0,
        fftLength: 4096,
        frequencyResolutionHz: 11.71875,
        averagingMode: 'Mean amplitude',
        spectrumType: 'Relative amplitude',
        amplitudeUnit: 'dB rel.',
        isCalibrated: false,
      },
      selectedSignals: [
        {
          signalId: 'reference-channel-1',
          recordingId: 'reference-id',
          recordingFileName: 'reference.wav',
          displayName: 'Channel 1',
          durationSeconds: 1,
          sampleRate: 48000,
          channelIndex: 0,
          amplitudeUnit: 'dB rel.',
          isCalibrated: false,
          points: [{ frequencyHz: 10, value: -20 }, { frequencyHz: 1000, value: -5 }],
        },
        {
          signalId: 'target-channel-1',
          recordingId: 'target-id',
          recordingFileName: 'target.wav',
          displayName: 'Channel 1',
          durationSeconds: 1,
          sampleRate: 48000,
          channelIndex: 0,
          amplitudeUnit: 'dB rel.',
          isCalibrated: false,
          points: [{ frequencyHz: 10, value: -25 }, { frequencyHz: 1000, value: -4 }],
        },
      ],
    })

    render(<MemoryRouter><InvestigationReviewPage /></MemoryRouter>)

    const card = await screen.findByRole('article', {
      name: 'How do the aligned relative spectra compare?',
    })
    expect(await screen.findByRole('img', {
      name: /reference and target relative spectra/i,
    })).toBeInTheDocument()
    expect(screen.getByText(/prominent spectral peak/i)).toBeInTheDocument()
    expect(screen.getByText(/do not establish audibility or cause/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /spectrum/i }))
    expect(card).toHaveFocus()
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
    expect(await screen.findByRole('heading', { name: 'Investigation answer' })).toBeInTheDocument()
  })
})
