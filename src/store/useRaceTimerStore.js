import { create } from 'zustand';

/**
 * Ephemeral (non-persisted) store for high-frequency live race timer ticks
 * and the 10-second pre-race start lights countdown.
 */
export const useRaceTimerStore = create((set) => ({
  lapElapsed: 0,
  startCountdown: 0,
  setLapElapsed: (val) => set({ lapElapsed: val }),
  resetLapElapsed: () => set({ lapElapsed: 0, startCountdown: 0 }),
  triggerStartCountdown: (seconds = 5) => set({ lapElapsed: 0, startCountdown: seconds }),
  decrementStartCountdown: () =>
    set((state) => ({
      startCountdown: state.startCountdown > 0 ? state.startCountdown - 1 : 0,
    })),
  skipStartCountdown: () => set({ startCountdown: 0 }),
}));
