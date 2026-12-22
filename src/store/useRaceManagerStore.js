import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createLeagueSlice } from './slices/leagueSlice.js';
import { createRaceSlice } from './slices/raceSlice.js';
import { createTeamPrincipalSlice } from './slices/teamPrincipalSlice.js';
import {
  SAVE_VERSION,
  migratePersistedState,
  mergePersistedState,
} from '../infrastructure/persistence/saveMigration.js';

export const useRaceManagerStore = create(
  persist(
    (set, get) => ({
      ...createLeagueSlice(set, get),
      ...createRaceSlice(set, get),
      ...createTeamPrincipalSlice(set, get),
    }),
    {
      name: 'race_manager_save',
      version: SAVE_VERSION,
      partialize: (state) => {
        const { circuits: _circuits, ...rest } = state;
        return rest;
      },
      migrate: migratePersistedState,
      merge: mergePersistedState,
    }
  )
);
