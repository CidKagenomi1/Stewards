import React, { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import Navbar from './Navbar.jsx';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import { useRaceTimerStore } from '../../store/useRaceTimerStore.js';
import '../../styles/layout.css';
import '../../styles/dashboard.css';

export default function AppLayout() {
  const { isRacing, isFinished, isPaused, tickRaceSecond } = useRaceManagerStore(
    useShallow((state) => ({
      isRacing: state.liveRace.isRacing,
      isFinished: state.liveRace.isFinished,
      isPaused: state.liveRace.isPaused,
      tickRaceSecond: state.tickRaceSecond,
    }))
  );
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

  return (
    <div className={`rm-app-wrapper ${isRacing ? 'theme-grandprix-dark' : 'theme-motorsport-carbon'}`}>
      <Navbar />
      <main className="rm-page-body">
        <Outlet />
      </main>
    </div>
  );
}

