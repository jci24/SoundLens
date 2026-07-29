import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  approveInvestigationPlan,
  generateInvestigationPlan,
  getCurrentInvestigation,
} from '../services/investigationSession'
import { createInvestigationFixture } from '../testFixtures'
import { InvestigationPlanPage } from './InvestigationPlanPage'

vi.mock('../services/investigationSession', () => ({
  getCurrentInvestigation: vi.fn(),
  generateInvestigationPlan: vi.fn(),
  approveInvestigationPlan: vi.fn(),
}))

const renderPage = () => render(
  <MemoryRouter initialEntries={['/investigations/current/plan']}>
    <Routes>
      <Route path="/investigations/current/plan" element={<InvestigationPlanPage />} />
      <Route path="/investigations/current/run" element={<div>Run route</div>} />
    </Routes>
  </MemoryRouter>
)

describe('InvestigationPlanPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('generates a bounded plan, exposes details, and requires explicit approval', async () => {
    const draft = createInvestigationFixture({ revision: 1, status: 'draft', plan: null })
    const planned = createInvestigationFixture()
    vi.mocked(getCurrentInvestigation).mockResolvedValue(draft)
    vi.mocked(generateInvestigationPlan).mockResolvedValue(planned)
    vi.mocked(approveInvestigationPlan).mockResolvedValue(
      createInvestigationFixture({ revision: 3, status: 'approved' })
    )

    renderPage()

    expect(await screen.findByRole('heading', { name: 'Preparing your investigation' })).toBeInTheDocument()
    expect(screen.getByText('Reading the engineering question')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Review the proposed investigation plan' })).not.toBeInTheDocument()
    expect(await screen.findByRole(
      'heading',
      { name: 'Review the proposed investigation plan' },
      { timeout: 2500 }
    )).toBeInTheDocument()
    expect(generateInvestigationPlan).toHaveBeenCalledWith(1)
    expect(screen.getByText('Comparison integrity')).toBeInTheDocument()
    expect(screen.getByText('Why is only one step proposed?')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Why is only one step proposed?'))
    expect(screen.getByText(/only method currently validated/i)).toBeInTheDocument()
    expect(screen.getByText(/approval is bound to revision 2/i)).toBeInTheDocument()
    fireEvent.click(screen.getByText('Method, evidence, and completion details'))
    expect(screen.getByText(/sample_rate/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Approve and run' }))

    await waitFor(() => expect(approveInvestigationPlan).toHaveBeenCalledWith(2, 'sha256:plan'))
    expect(await screen.findByText('Run route')).toBeInTheDocument()
  })

  it('shows missing AI configuration as a retryable error', async () => {
    const draft = createInvestigationFixture({ revision: 1, status: 'draft', plan: null })
    vi.mocked(getCurrentInvestigation).mockResolvedValue(draft)
    vi.mocked(generateInvestigationPlan).mockRejectedValue(new Error('OpenAI API key is not configured.'))

    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('OpenAI API key is not configured.')
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('keeps a stale approval failure visible without navigating', async () => {
    const planned = createInvestigationFixture()
    vi.mocked(getCurrentInvestigation).mockResolvedValue(planned)
    vi.mocked(approveInvestigationPlan).mockRejectedValue(
      new Error('The investigation revision or plan fingerprint is stale.')
    )

    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Approve and run' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/fingerprint is stale/i)
    expect(screen.queryByText('Run route')).not.toBeInTheDocument()
  })
})
