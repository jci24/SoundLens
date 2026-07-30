import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'

vi.mock('./features/investigations/components/InvestigationDraftPage', () => ({
  InvestigationDraftPage: () => <div>New verification investigation</div>,
}))

vi.mock('./features/investigations/components/InvestigationPlanPage', () => ({
  InvestigationPlanPage: () => <div>Investigation plan workspace</div>,
}))

vi.mock('./features/investigations/components/InvestigationRunPage', () => ({
  InvestigationRunPage: () => <div>Investigation run workspace</div>,
}))

vi.mock('./features/investigations/components/InvestigationReviewPage', () => ({
  InvestigationReviewPage: () => <div>Investigation results workspace</div>,
}))

const investigation = (status: string) => ({
  investigationId: 'inv_v1_1234567890abcdef12345678',
  revision: 2,
  status,
  question: 'Did the target output change?',
  reference: { recordingId: 'reference-id', fileName: 'reference.wav' },
  target: { recordingId: 'target-id', fileName: 'target.wav' },
  context: {},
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
})

const renderApp = (initialEntry = '/') => render(
  <MemoryRouter initialEntries={[initialEntry]}>
    <App />
  </MemoryRouter>
)

describe('App investigation workflow', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('opens a new investigation when the backend session is empty', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))

    renderApp()

    expect(screen.getByRole('heading', { name: 'Restoring investigation' })).toBeInTheDocument()
    expect(await screen.findByText('New verification investigation')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'New' })).toHaveAttribute('aria-current', 'step')
  })

  it.each([
    ['draft', 'Investigation plan workspace', 'Plan review'],
    ['plan_ready', 'Investigation plan workspace', 'Plan review'],
    ['cancelled', 'Investigation plan workspace', 'Plan review'],
    ['failed', 'Investigation plan workspace', 'Plan review'],
    ['approved', 'Investigation run workspace', 'Running'],
    ['running', 'Investigation run workspace', 'Running'],
    ['awaiting_approval', 'Investigation results workspace', 'Results'],
    ['completed', 'Investigation results workspace', 'Results'],
  ])('resumes %s at the correct workflow state', async (status, content, step) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => investigation(status),
    }))

    renderApp()

    expect(await screen.findByText(content)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: step })).toHaveAttribute('aria-current', 'step')
  })

  it.each(['/import', '/setup', '/analysis', '/evidence', '/unknown'])(
    'redirects the retired %s route through the investigation resolver',
    async (legacyRoute) => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))

      renderApp(legacyRoute)

      expect(await screen.findByText('New verification investigation')).toBeInTheDocument()
    }
  )

  it('shows a retryable restoration failure', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({ message: 'Workspace unavailable.' }) })
      .mockResolvedValueOnce({ ok: false, status: 404 })
    vi.stubGlobal('fetch', fetchMock)

    renderApp()

    expect(await screen.findByRole('alert')).toHaveTextContent('Workspace unavailable.')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('New verification investigation')).toBeInTheDocument()
  })

  it('allows navigation only to completed workflow states', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => investigation('completed'),
    }))

    renderApp()
    expect(await screen.findByText('Investigation results workspace')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Plan review' }))

    expect(await screen.findByText('Investigation plan workspace')).toBeInTheDocument()
  })
})
