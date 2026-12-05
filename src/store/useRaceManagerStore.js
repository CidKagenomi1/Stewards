import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import worldCircuitsData from '../data/worldCircuits.json';
import { INITIAL_TEAMS } from './initialState.js';
import {
  DEFAULT_SEASON_ROUNDS,
  buildSeasonCalendar,
  createInitialDriverStandings,
  createInitialConstructorStandings,
} from '../engine/championshipEngine.js';
import { createLeagueSlice } from './slices/leagueSlice.js';
import { createRaceSlice } from './slices/raceSlice.js';

export const useRaceManagerStore = create(
  persist(
    (set, get) => ({
      ...createLeagueSlice(set, get),
      ...createRaceSlice(set, get),
    }),
    {
      name: 'race_manager_save',
      version: 4,
      partialize: (state) => {
        const { circuits: _circuits, ...rest } = state;
        return rest;
      },
      migrate: (persistedState, version) => {
        if (!persistedState || typeof persistedState !== 'object') {
          return persistedState;
        }
        const teams = Array.isArray(persistedState.teams) && persistedState.teams.length > 0
          ? persistedState.teams
          : INITIAL_TEAMS;
        const season = persistedState.season || 1;
        const calendar =
          Array.isArray(persistedState.calendar) && persistedState.calendar.length > 0
            ? persistedState.calendar
            : buildSeasonCalendar(worldCircuitsData, season, DEFAULT_SEASON_ROUNDS);

        let nextState = { ...persistedState };

        if (version < 2 || !persistedState.driverStandings || !persistedState.constructorStandings) {
          nextState = {
            ...nextState,
            calendar,
            currentRoundIndex:
              typeof persistedState.currentRoundIndex === 'number'
                ? Math.min(persistedState.currentRoundIndex, Math.max(0, calendar.length - 1))
                : 0,
            seasonFinished: Boolean(persistedState.seasonFinished),
            driverStandings:
              Array.isArray(persistedState.driverStandings) && persistedState.driverStandings.length > 0
                ? persistedState.driverStandings
                : createInitialDriverStandings(teams),
            constructorStandings:
              Array.isArray(persistedState.constructorStandings) &&
              persistedState.constructorStandings.length > 0
                ? persistedState.constructorStandings
                : createInitialConstructorStandings(teams),
            championshipHistory: Array.isArray(persistedState.championshipHistory)
              ? persistedState.championshipHistory
              : [],
          };
        }

        if (version < 3 && nextState.liveRace) {
          const lr = nextState.liveRace;
          nextState = {
            ...nextState,
            liveRace: {
              ...lr,
              weatherMode: lr.weatherMode || lr.weather || 'Dry',
              trackCondition: lr.trackCondition || (lr.weather === 'Wet' ? 'Wet' : 'Dry'),
              weatherForecast: lr.weatherForecast || 'Cerah Stabil',
              trackHazardLevel: lr.trackHazardLevel ?? 0,
              unnecessaryNeutralizationLaps: lr.unnecessaryNeutralizationLaps ?? 0,
              raceExcitement: lr.raceExcitement ?? 78,
              redFlagRule: lr.redFlagRule ?? null,
              reputationDelta: lr.reputationDelta ?? 0,
              pitStopHistory: Array.isArray(lr.pitStopHistory) ? lr.pitStopHistory : [],
            },
          };
        }

        if (version < 4) {
          nextState = {
            ...nextState,
            assistantMode: nextState.assistantMode === 'auto' ? 'auto' : 'consult',
            autoPauseOnIncident:
              typeof nextState.autoPauseOnIncident === 'boolean'
                ? nextState.autoPauseOnIncident
                : true,
          };
          if (nextState.liveRace) {
            nextState = {
              ...nextState,
              liveRace: {
                ...nextState.liveRace,
                autoPausedByIncident: Boolean(nextState.liveRace.autoPausedByIncident),
                lapsUnderCaution: nextState.liveRace.lapsUnderCaution ?? 0,
                rainConsulted: Boolean(nextState.liveRace.rainConsulted),
                radioFeed: Array.isArray(nextState.liveRace.radioFeed)
                  ? nextState.liveRace.radioFeed
                  : [],
              },
            };
          }
        }

        return nextState;
      },
    }
  )
);
