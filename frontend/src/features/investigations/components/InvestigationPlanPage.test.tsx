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
    expect(generateInvestigationPlan).toHaveBeenCalledWith(1, expect.any(Function))
    expect(screen.getByText('Comparison integrity')).toBeInTheDocument()
    expect(screen.queryByText('Why is only one step proposed?')).not.toBeInTheDocument()
    expect(screen.getByText(/approval is bound to revision 2/i)).toBeInTheDocument()
    fireEvent.click(screen.getByText('Method, evidence, and completion details'))
    expect(screen.getByText(/sample_rate/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Approve and run' }))

    await waitFor(() => expect(approveInvestigationPlan).toHaveBeenCalledWith(2, 'sha256:plan'))
    expect(await screen.findByText('Run route')).toBeInTheDocument()
  })

  it('shows the AI-selected sequence without capability controls', async () => {
    const planned = createInvestigationFixture()
    const aiSelected = createInvestigationFixture({
      plan: {
        ...planned.plan!,
        steps: [
          ...planned.plan!.steps,
          {
            stepId: 'step-2',
            order: 2,
            title: 'Compare level and dynamics',
            purpose: 'Measure aligned digital evidence.',
            capabilityId: 'level_dynamics',
            capabilityLabel: 'Level and dynamics',
            requiredEvidence: ['aligned_signals'],
            completionCriteria: ['Evidence is available.'],
            costClass: 'bounded',
            requiresApproval: true,
          },
        ],
      },
    })
    vi.mocked(getCurrentInvestigation).mockResolvedValue(aiSelected)

    renderPage()

    expect(await screen.findByText('Compare level and dynamics')).toBeInTheDocument()
    expect(screen.getByText(/2 validated capabilities selected/i)).toBeInTheDocument()
    expect(screen.getByText(/AI selected this evidence sequence for your question/i)).toBeInTheDocument()
    expect(screen.getByText(/edit the question or context and let AI prepare a new plan/i)).toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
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
