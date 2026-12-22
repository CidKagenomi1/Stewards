import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout.jsx';
import ErrorBoundary from './components/common/ErrorBoundary.jsx';

// Route-level code splitting
const MainMenuPage = lazy(() => import('./pages/MainMenu/MainMenuPage.jsx'));
const DashboardPage = lazy(() => import('./pages/Dashboard/DashboardPage.jsx'));
const StandingsPage = lazy(() => import('./pages/Standings/StandingsPage.jsx'));
const CircuitsPage = lazy(() => import('./pages/Circuits/CircuitsPage.jsx'));
const RegulationsPage = lazy(() => import('./pages/Regulations/RegulationsPage.jsx'));
const CarDriverSpecsPage = lazy(() => import('./pages/CarDriverSpecs/CarDriverSpecsPage.jsx'));
const StandingsSpecsPage = lazy(() => import('./pages/TeamPrincipal/StandingsSpecsPage.jsx'));
const TeamsPage = lazy(() => import('./pages/Teams/TeamsPage.jsx'));
const InvestigationsPage = lazy(() => import('./pages/Investigations/InvestigationsPage.jsx'));
const FinancePage = lazy(() => import('./pages/Finance/FinancePage.jsx'));
const SettingsPage = lazy(() => import('./pages/Settings/SettingsPage.jsx'));

function PageLoader() {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '64px 24px',
        color: 'var(--clr-text-secondary)',
        fontFamily: 'var(--font-heading)',
        fontSize: '14px',
        fontWeight: 600,
        letterSpacing: '0.04em',
      }}
    >
      Memuat modul Race Manager...
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<MainMenuPage />} />
            <Route path="/menu-settings" element={<SettingsPage fromMainMenu />} />
            <Route element={<AppLayout />}>
              <Route path="/hq" element={<DashboardPage />} />
              <Route path="/standings" element={<StandingsPage />} />
              <Route path="/circuits" element={<CircuitsPage />} />
              <Route path="/regulations" element={<RegulationsPage />} />
              <Route path="/car-driver-specs" element={<CarDriverSpecsPage />} />
              <Route path="/tp/standings-specs" element={<StandingsSpecsPage />} />
              <Route path="/teams" element={<TeamsPage />} />
              <Route path="/team-hq" element={<Navigate to="/hq?hq=team&tab=overview" replace />} />
              <Route path="/investigations" element={<InvestigationsPage />} />
              <Route path="/finance" element={<FinancePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
