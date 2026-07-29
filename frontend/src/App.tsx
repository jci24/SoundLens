import { Navigate, Route, Routes } from 'react-router'
import { Toaster } from '@/components/ui/sonner'
import { InvestigationDraftPage } from './features/investigations/components/InvestigationDraftPage'
import { InvestigationPlanPage } from './features/investigations/components/InvestigationPlanPage'
import { InvestigationReviewPage } from './features/investigations/components/InvestigationReviewPage'
import { InvestigationRunPage } from './features/investigations/components/InvestigationRunPage'
import { InvestigationRouteResolver } from './features/investigations/components/InvestigationRouteResolver'
import { InvestigationShell } from './features/investigations/components/InvestigationShell'
import './App.scss'

const App = () => (
  <div className="app">
    <Routes>
      <Route element={<InvestigationShell />}>
        <Route index element={<InvestigationRouteResolver />} />
        <Route path="investigations/new" element={<InvestigationDraftPage />} />
        <Route path="investigations/current/plan" element={<InvestigationPlanPage />} />
        <Route path="investigations/current/run" element={<InvestigationRunPage />} />
        <Route path="investigations/current/review" element={<InvestigationReviewPage />} />
        <Route path="import" element={<Navigate replace to="/" />} />
        <Route path="setup" element={<Navigate replace to="/" />} />
        <Route path="analysis" element={<Navigate replace to="/" />} />
        <Route path="evidence" element={<Navigate replace to="/" />} />
        <Route path="*" element={<Navigate replace to="/" />} />
      </Route>
    </Routes>
    <Toaster closeButton position="top-right" />
  </div>
)

export { App }
