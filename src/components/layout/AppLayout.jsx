import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import Navbar from './Navbar.jsx';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import { useRaceTimerStore } from '../../store/useRaceTimerStore.js';
import '../../styles/layout.css';
import '../../styles/dashboard.css';

export default function AppLayout() {
  const {
    isRacing,
    isFinished,
    isPaused,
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
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    if (!isTeamPrincipal) {
      setIsScrolled(false);
      return;
    }

    const handleScroll = () => {
      const y = window.scrollY || window.pageYOffset || 0;
      setIsScrolled((prev) => {
        if (!prev && y > 120) return true;
        if (prev && y < 60) return false;
        return prev;
      });
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isTeamPrincipal]);

  const isTpScrolled = isTeamPrincipal && isScrolled;
  const startCountdown = useRaceTimerStore((state) => state.startCountdown);
  const decrementStartCountdown = useRaceTimerStore((state) => state.decrementStartCountdown);

  // Auto-tick live race timer per 1 detik di level AppLayout agar simulasi tetap berjalan saat berpindah halaman
  useEffect(() => {
    if (!isRacing || isFinished || isPaused) return;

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

  return (
    <div
      className={`rm-app-wrapper ${isRacing ? 'theme-grandprix-dark' : 'theme-motorsport-carbon'} ${
        isTpScrolled ? 'rm-tp-scrolled' : ''
      }`}
    >
      <Navbar isTpScrolled={isTpScrolled} />
      <main className="rm-page-body">
        <Outlet />
      </main>
    </div>
  );
}

