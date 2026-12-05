import { create } from 'zustand';

/**
 * Ephemeral (non-persisted) store for high-frequency live race timer ticks.
 * Keeps 1-second timer updates out of localStorage and prevents global re-renders.
 */
export const useRaceTimerStore = create((set) => ({
  lapElapsed: 0,
  setLapElapsed: (val) => set({ lapElapsed: val }),
  resetLapElapsed: () => set({ lapElapsed: 0 }),
}));
