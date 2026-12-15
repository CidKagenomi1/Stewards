import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const RACE_SOUND_URL = '/sounds/racing-sound.mp3';
export const RACE_COUNTDOWN_START_SEC = 2;
export const RACE_LOOP_START_SEC = 7;

let raceAudio = null;
let lastPlaybackDesired = false;
let unlockListenerAttached = false;

function getRaceAudio() {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return null;
  }
  if (!raceAudio) {
    raceAudio = new Audio(RACE_SOUND_URL);
    raceAudio.loop = false;
    raceAudio.preload = 'auto';
    raceAudio.addEventListener('ended', () => {
      if (!lastPlaybackDesired) return;
      raceAudio.currentTime = RACE_LOOP_START_SEC;
      raceAudio.play().catch(() => {});
    });
  }
  return raceAudio;
}

function detachUnlockListeners() {
  if (!unlockListenerAttached || typeof window === 'undefined') return;
  window.removeEventListener('pointerdown', handleUserUnlock, true);
  window.removeEventListener('keydown', handleUserUnlock, true);
  unlockListenerAttached = false;
}

function handleUserUnlock() {
  detachUnlockListeners();
  if (!lastPlaybackDesired) return;
  const audio = getRaceAudio();
  if (audio && audio.paused) {
    audio.play().catch(() => {});
  }
}

function attachUnlockListeners() {
  if (unlockListenerAttached || typeof window === 'undefined') return;
  unlockListenerAttached = true;
  window.addEventListener('pointerdown', handleUserUnlock, { capture: true, once: true });
  window.addEventListener('keydown', handleUserUnlock, { capture: true, once: true });
}

function computeEffectiveVolume(raceVolume, isMuted, safetyCar) {
  if (isMuted) return 0;
  const base = Math.max(0, Math.min(1, Number(raceVolume) || 0));
  if (safetyCar === 'Safety Car' || safetyCar === 'Virtual Safety Car') {
    return Number((base * 0.45).toFixed(3));
  }
  return base;
}

export const useAudioStore = create(
  persist(
    (set, get) => ({
      isMuted: false,
      raceVolume: 0.75,
      currentSafetyCar: 'Clear',

      setRaceVolume: (volume) => {
        const clamped = Math.max(0, Math.min(1, Number(volume) || 0));
        set({ raceVolume: clamped, isMuted: clamped === 0 ? true : false });
        const audio = getRaceAudio();
        if (audio) {
          const { isMuted, currentSafetyCar } = get();
          audio.muted = isMuted;
          audio.volume = computeEffectiveVolume(clamped, isMuted, currentSafetyCar);
        }
      },

      toggleMute: () => {
        const nextMuted = !get().isMuted;
        set({ isMuted: nextMuted });
        const audio = getRaceAudio();
        if (audio) {
          const { raceVolume, currentSafetyCar } = get();
          audio.muted = nextMuted;
          audio.volume = computeEffectiveVolume(raceVolume, nextMuted, currentSafetyCar);
          if (!nextMuted && lastPlaybackDesired && audio.paused) {
            audio.play().catch(() => {});
          }
        }
      },

      seekToRaceLoopStart: () => {
        const audio = getRaceAudio();
        if (!audio) return;
        if (audio.currentTime < RACE_LOOP_START_SEC) {
          audio.currentTime = RACE_LOOP_START_SEC;
        }
      },

      syncRaceAudio: ({ active, paused, safetyCar = 'Clear', inCountdown = false }) => {
        const audio = getRaceAudio();
        if (!audio) return;

        const { isMuted, raceVolume } = get();
        set({ currentSafetyCar: safetyCar });

        audio.muted = isMuted;
        audio.volume = computeEffectiveVolume(raceVolume, isMuted, safetyCar);

        const shouldPlay = Boolean(active) && !paused && safetyCar !== 'Red Flag';
        lastPlaybackDesired = shouldPlay;

        if (!active) {
          detachUnlockListeners();
          if (!audio.paused) {
            audio.pause();
          }
          audio.currentTime = 0;
          return;
        }

        if (inCountdown && audio.currentTime < RACE_COUNTDOWN_START_SEC) {
          audio.currentTime = RACE_COUNTDOWN_START_SEC;
        } else if (!inCountdown && audio.currentTime < RACE_LOOP_START_SEC) {
          audio.currentTime = RACE_LOOP_START_SEC;
        }

        if (!shouldPlay) {
          detachUnlockListeners();
          if (!audio.paused) {
            audio.pause();
          }
          return;
        }

        if (audio.paused) {
          const playPromise = audio.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
              attachUnlockListeners();
            });
          }
        }
      },
    }),
    {
      name: 'race_manager_audio',
      version: 3,
      migrate: (persistedState, version) => {
        if (!persistedState || typeof persistedState !== 'object') {
          return persistedState;
        }
        if (version < 3) {
          const prevVol = typeof persistedState.raceVolume === 'number' ? persistedState.raceVolume : 0.4;
          return {
            ...persistedState,
            raceVolume: prevVol <= 0.65 ? 0.75 : Math.min(1, Number((prevVol + 0.1).toFixed(2))),
          };
        }
        return persistedState;
      },
      partialize: (state) => ({
        isMuted: state.isMuted,
        raceVolume: state.raceVolume,
      }),
    }
  )
);
