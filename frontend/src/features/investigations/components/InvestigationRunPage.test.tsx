import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getCurrentInvestigation, streamInvestigationRun } from '../services/investigationSession'
import { createInvestigationFixture } from '../testFixtures'
import { InvestigationRunPage } from './InvestigationRunPage'

vi.mock('../services/investigationSession', () => ({
  getCurrentInvestigation: vi.fn(),
  streamInvestigationRun: vi.fn(),
}))

const renderPage = () => render(
  <MemoryRouter initialEntries={['/investigations/current/run']}>
    <Routes>
      <Route path="/investigations/current/run" element={<InvestigationRunPage />} />
      <Route path="/investigations/current/review" element={<div>Review route</div>} />
    </Routes>
  </MemoryRouter>
)

describe('InvestigationRunPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('does not show a fictional step total while the approved scope is loading', () => {
    vi.mocked(getCurrentInvestigation).mockReturnValue(new Promise(() => undefined))

    renderPage()

    expect(screen.getByText('Resolving approved scope')).toBeInTheDocument()
    expect(screen.queryByText(/0\/1 planned step/i)).not.toBeInTheDocument()
  })

  it('renders public activity and navigates only after validated completion', async () => {
    const approved = createInvestigationFixture({ revision: 3, status: 'approved' })
    const completed = createInvestigationFixture({ revision: 5, status: 'awaiting_approval' })
    let finishRun: () => void = () => { throw new Error('Run resolver was not assigned.') }
    vi.mocked(getCurrentInvestigation).mockResolvedValue(approved)
    vi.mocked(streamInvestigationRun).mockImplementation((_revision, _fingerprint, onActivity) => {
      onActivity({
        sequence: 3,
        intent: 'Execute the approved compatibility step.',
        action: 'Resolving current inputs and deterministic comparison integrity evidence.',
        status: 'running',
        evidenceIds: [],
        limitations: [],
      })
      return new Promise((resolve) => {
        finishRun = () => resolve(completed)
      })
    })

    renderPage()

    expect(await screen.findAllByText(/resolving current inputs/i)).toHaveLength(2)
    expect(screen.getByRole('progressbar')).toHaveAttribute('value', '0')
    finishRun()
    expect(await screen.findByText('Review route')).toBeInTheDocument()
  })

  it('aborts the stream from the visible cancel control', async () => {
    const approved = createInvestigationFixture({ revision: 3, status: 'approved' })
    vi.mocked(getCurrentInvestigation).mockResolvedValue(approved)
    vi.mocked(streamInvestigationRun).mockImplementation(
      (_revision, _fingerprint, _onActivity, signal) =>
        new Promise((_resolve, reject) => {
          signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
        })
    )

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel run' }))
    expect(await screen.findByRole('heading', { name: 'Investigation cancelled' })).toBeInTheDocument()
    expect(screen.getByText(/no evidence was completed before cancellation/i)).toBeInTheDocument()
  })

  it('counts skipped optional steps and distinguishes synthesis preparation', async () => {
    const approved = createInvestigationFixture({
      revision: 3,
      status: 'approved',
      plan: {
        ...createInvestigationFixture().plan!,
        steps: [
          createInvestigationFixture().plan!.steps[0],
          {
            ...createInvestigationFixture().plan!.steps[0],
            stepId: 'step-2',
            order: 2,
            capabilityId: 'waveform',
            capabilityLabel: 'Waveform',
          },
          {
            ...createInvestigationFixture().plan!.steps[0],
            stepId: 'step-3',
            order: 3,
            capabilityId: 'spectrum',
            capabilityLabel: 'Spectrum',
          },
        ],
      },
    })
    vi.mocked(getCurrentInvestigation).mockResolvedValue(approved)
    vi.mocked(streamInvestigationRun).mockImplementation((_revision, _fingerprint, onActivity) => {
      onActivity({
        sequence: 3,
        intent: 'Make compatibility evidence available.',
        action: 'Completed deterministic comparison integrity.',
        status: 'completed',
        evidenceIds: ['E-01'],
        limitations: [],
      })
      onActivity({
        sequence: 4,
        intent: 'Preserve completed evidence.',
        action: 'Waveform evidence was skipped with an explicit limitation.',
        status: 'skipped',
        evidenceIds: [],
        limitations: ['Waveform unavailable.'],
      })
      onActivity({
        sequence: 5,
        intent: 'Prepare evidence-linked answer and evidence order.',
        action: 'Providing compact structured evidence to the synthesis model.',
        status: 'running',
        evidenceIds: ['E-01'],
        limitations: [],
      })
      return new Promise(() => undefined)
    })

    renderPage()

    expect(await screen.findByText('2/3 planned steps')).toBeInTheDocument()
    expect(screen.getByText('AI synthesis preparation')).toBeInTheDocument()
    expect(screen.getByText('skipped')).toBeInTheDocument()
  })

  it('explains that completed evidence remains after partial cancellation', async () => {
    const approved = createInvestigationFixture({ revision: 3, status: 'approved' })
    vi.mocked(getCurrentInvestigation).mockResolvedValue(approved)
    vi.mocked(streamInvestigationRun).mockImplementation(
      (_revision, _fingerprint, onActivity, signal) =>
        new Promise((_resolve, reject) => {
          onActivity({
            sequence: 3,
            intent: 'Make compatibility evidence available.',
            action: 'Completed deterministic comparison integrity.',
            status: 'completed',
            evidenceIds: ['E-01'],
            limitations: [],
          })
          signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
        })
    )

    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel run' }))

    expect(await screen.findByText(/1 planned step was settled before cancellation/i)).toBeInTheDocument()
    expect(screen.getByText(/completed evidence remains available/i)).toBeInTheDocument()
  })
})
