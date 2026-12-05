import React, { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import Navbar from './Navbar.jsx';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import '../../styles/layout.css';

export default function AppLayout() {
  const { isRacing, isFinished, isPaused, tickRaceSecond } = useRaceManagerStore(
    useShallow((state) => ({
      isRacing: state.liveRace.isRacing,
      isFinished: state.liveRace.isFinished,
      isPaused: state.liveRace.isPaused,
      tickRaceSecond: state.tickRaceSecond,
    }))
  );

  // Auto-tick live race timer per 1 detik di level AppLayout agar simulasi tetap berjalan saat berpindah halaman
  useEffect(() => {
    if (!isRacing || isFinished || isPaused) return;

    const timer = setInterval(() => {
      tickRaceSecond(1);
    }, 1000);

    return () => clearInterval(timer);
  }, [isRacing, isFinished, isPaused, tickRaceSecond]);

  return (
    <div className={`rm-app-wrapper ${isRacing ? 'theme-grandprix-dark' : 'theme-motorsport-carbon'}`}>
      <Navbar />
      <main className="rm-page-body">
        <Outlet />
      </main>
    </div>
  );
}

