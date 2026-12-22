import React, { useEffect } from 'react';
import { Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import Navbar, { SidebarMenu } from './Navbar.jsx';
import { normalizeTeamHqTab } from './teamHqTabs.js';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import { useRaceTimerStore } from '../../store/useRaceTimerStore.js';
import '../../styles/layout.css';
import '../../styles/dashboard.css';

export default function AppLayout() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const {
    isRacing,
    isFinished,
    isPaused,
    season,
    isTeamPrincipal,
    pendingFlagProposal,
    activeIncidentId,
    tickRaceSecond,
    resolvePendingFlagProposal,
    resolveLiveIncident,
  } = useRaceManagerStore(
    useShallow((state) => ({
      isRacing: state.liveRace.isRacing,
      isFinished: state.liveRace.isFinished,
      isPaused: state.liveRace.isPaused,
      season: state.season || 1,
      isTeamPrincipal: Boolean(
        (state.teams || []).find(
          (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
        )
      ),
      pendingFlagProposal: state.liveRace.pendingFlagProposal,
      activeIncidentId: state.liveRace.incidentsQueue?.[0]?.id || null,
      tickRaceSecond: state.tickRaceSecond,
      resolvePendingFlagProposal: state.resolvePendingFlagProposal,
      resolveLiveIncident: state.resolveLiveIncident,
    }))
  );
  const startCountdown = useRaceTimerStore((state) => state.startCountdown);
  const decrementStartCountdown = useRaceTimerStore((state) => state.decrementStartCountdown);

  // Auto-tick live race timer per 1 detik di level AppLayout agar simulasi tetap berjalan saat berpindah halaman
  useEffect(() => {
    if (!isRacing || isFinished || isPaused) return undefined;

    const timer = setInterval(() => {
      if (useRaceTimerStore.getState().startCountdown > 0) {
        decrementStartCountdown();
      } else {
        tickRaceSecond(1);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [isRacing, isFinished, isPaused, tickRaceSecond, decrementStartCountdown]);

  useEffect(() => {
    if (!isRacing || isFinished) {
      if (startCountdown > 0) {
        useRaceTimerStore.getState().skipStartCountdown();
      }
    }
  }, [isRacing, isFinished, startCountdown]);

  useEffect(() => {
    if (!isRacing || isFinished || !pendingFlagProposal || !resolvePendingFlagProposal) return undefined;
    const timer = window.setTimeout(() => {
      resolvePendingFlagProposal();
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [isRacing, isFinished, pendingFlagProposal, resolvePendingFlagProposal]);

  useEffect(() => {
    if (!isRacing || isFinished || !isTeamPrincipal || !activeIncidentId || !resolveLiveIncident) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      resolveLiveIncident(activeIncidentId, 'delegate_assistant');
    }, 600);
    return () => window.clearTimeout(timer);
  }, [isRacing, isFinished, isTeamPrincipal, activeIncidentId, resolveLiveIncident]);

  const isLabCompact =
    isTeamPrincipal &&
    location.pathname === '/hq' &&
    normalizeTeamHqTab(searchParams.get('tab')) === 'laboratory';

  return (
    <div
      className={`rm-app-wrapper ${isRacing ? 'theme-grandprix-dark' : 'theme-motorsport-carbon'}`}
    >
      <aside className="rm-app-rail" aria-hidden="true">
        <span className="rm-app-rail-label" translate="no">STEWARD</span>
        <span className="rm-app-rail-bar" />
        <span className={`rm-app-rail-label ${isRacing ? 'rm-app-rail-label--live' : ''}`}>
          {isRacing ? 'LIVE' : `S${String(season).padStart(2, '0')}`}
        </span>
      </aside>
      <div className="rm-app-main-col">
        <Navbar />
        <div className="rm-workspace-row">
          {!(isRacing && !isFinished) && <SidebarMenu />}
          <main className={`rm-page-body${isLabCompact ? ' rm-page-body--lab' : ''}`}>
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
