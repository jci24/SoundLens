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
    expect(screen.getByText(/no compatibility evidence was produced/i)).toBeInTheDocument()
  })
})
