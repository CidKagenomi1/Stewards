import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import worldCircuitsData from '../data/worldCircuits.json';
import {
  INITIAL_TEAMS,
  INITIAL_FREE_AGENTS,
  INITIAL_REGULATIONS,
  INITIAL_RACE_SETUP,
  INITIAL_WEEKEND_STATE,
  MAX_ACTIVE_GRID_TEAMS,
  FACTORY_DESIGN_PROFILES,
} from './initialState.js';
import {
  DEFAULT_SEASON_ROUNDS,
  buildSeasonCalendar,
  getRealisticLapCount,
  createInitialDriverStandings,
  createInitialConstructorStandings,
  sortDriverStandings,
  sortConstructorStandings,
} from '../engine/championshipEngine.js';
import { createLeagueSlice } from './slices/leagueSlice.js';
import { createRaceSlice } from './slices/raceSlice.js';
import {
  createTeamPrincipalSlice,
  INITIAL_TEAM_PRINCIPAL_STATE,
  INITIAL_TEAM_SCOPE_STATE,
} from './slices/teamPrincipalSlice.js';
import {
  MIN_DESIGN_LEVEL,
  MAX_DESIGN_LEVEL,
  ensureTeamCarDesign,
} from '../engine/rdDesignEngine.js';
import { TEAM_SPONSOR_CATALOG } from '../engine/teamPrincipalEngine.js';
import { ensureDriverAttributes, syncDriverWithAttributes } from '../engine/driverAttributesEngine.js';
import { ensureDriverTraits } from '../engine/driverTraitsCatalog.js';
import { ensureDriverPersonalities } from '../engine/driverPersonalityEngine.js';
import { ensureTeamAcademy } from '../engine/academyEngine.js';

function hydratePersistedDriver(driver) {
  if (!driver) return driver;
  const { attributes } = ensureDriverAttributes(driver);
  return {
    ...syncDriverWithAttributes(driver, attributes),
    traits: ensureDriverTraits(driver),
    personalities: ensureDriverPersonalities(driver),
  };
}

export const useRaceManagerStore = create(
  persist(
    (set, get) => ({
      ...createLeagueSlice(set, get),
      ...createRaceSlice(set, get),
      ...createTeamPrincipalSlice(set, get),
    }),
    {
      name: 'race_manager_save',
      version: 30,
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

        if (version < 5) {
          const initTeamMap = new Map(INITIAL_TEAMS.map((t) => [t.id, t]));
          const existingTeams = Array.isArray(nextState.teams) && nextState.teams.length > 0
            ? nextState.teams
            : INITIAL_TEAMS;

          const enrichedTeams = existingTeams.map((team) => {
            const template = initTeamMap.get(team.id);
            const tplDrivers = new Map((template?.drivers || []).map((d) => [d.id, d]));
            return {
              ...team,
              tier: team.tier || template?.tier || ((team.drivers?.length || 0) <= 1 ? 'Privateer' : 'Factory'),
              drivers: (team.drivers || []).map((drv) => {
                const tplDrv = tplDrivers.get(drv.id);
                return {
                  ...drv,
                  aggression: drv.aggression ?? tplDrv?.aggression ?? 78,
                  consistency: drv.consistency ?? tplDrv?.consistency ?? 82,
                  wetSkill: drv.wetSkill ?? tplDrv?.wetSkill ?? 80,
                  trait: drv.trait || tplDrv?.trait || 'Calm',
                  rivalId: drv.rivalId !== undefined ? drv.rivalId : (tplDrv?.rivalId ?? null),
                };
              }),
            };
          });

          const existingIds = new Set(enrichedTeams.map((t) => t.id));
          const mergedTeams = [
            ...enrichedTeams,
            ...INITIAL_TEAMS.filter((t) => !existingIds.has(t.id)),
          ];

          const prevDrivers = Array.isArray(nextState.driverStandings)
            ? nextState.driverStandings
            : createInitialDriverStandings(mergedTeams);
          const prevConstructors = Array.isArray(nextState.constructorStandings)
            ? nextState.constructorStandings
            : createInitialConstructorStandings(mergedTeams);

          const driverStandingsMap = new Map(prevDrivers.map((d) => [d.driverId, { ...d }]));
          const ctorStandingsMap = new Map(prevConstructors.map((c) => [c.teamId, { ...c }]));

          mergedTeams.forEach((team) => {
            if (!ctorStandingsMap.has(team.id)) {
              ctorStandingsMap.set(team.id, {
                teamId: team.id,
                teamName: team.name,
                country: team.country,
                color: team.color,
                points: 0,
                wins: 0,
                podiums: 0,
                fastestLaps: 0,
                dnfs: 0,
                races: 0,
              });
            }
            (team.drivers || []).forEach((drv) => {
              if (!driverStandingsMap.has(drv.id)) {
                driverStandingsMap.set(drv.id, {
                  driverId: drv.id,
                  name: drv.name,
                  nationality: drv.nationality,
                  teamId: team.id,
                  teamName: team.name,
                  teamColor: team.color,
                  points: 0,
                  wins: 0,
                  podiums: 0,
                  fastestLaps: 0,
                  dnfs: 0,
                  races: 0,
                });
              }
            });
          });

          nextState = {
            ...nextState,
            teams: mergedTeams,
            driverStandings: sortDriverStandings(Array.from(driverStandingsMap.values())),
            constructorStandings: sortConstructorStandings(Array.from(ctorStandingsMap.values())),
            liveRace: nextState.liveRace
              ? {
                  ...nextState.liveRace,
                  rivalries: nextState.liveRace.rivalries || {},
                  dramaHighlights: Array.isArray(nextState.liveRace.dramaHighlights)
                    ? nextState.liveRace.dramaHighlights
                    : [],
                }
              : nextState.liveRace,
          };
        }

        if (version < 6) {
          const currentTeams = Array.isArray(nextState.teams) ? nextState.teams : INITIAL_TEAMS;
          const activeTeams = currentTeams.filter((t) => t.licenseActive);
          if (activeTeams.length > MAX_ACTIVE_GRID_TEAMS) {
            let kept = 0;
            const cappedTeams = currentTeams.map((t) => {
              if (t.licenseActive && kept < 10) {
                kept += 1;
                return t;
              }
              return {
                ...t,
                licenseActive: false,
                forSale: t.isOwnedByPlayer ? false : true,
              };
            });
            nextState = {
              ...nextState,
              teams: cappedTeams,
            };
          }
        }

        if (version < 8) {
          nextState = {
            ...nextState,
            regulations: {
              ...INITIAL_REGULATIONS,
              ...(nextState.regulations || {}),
            },
            customRegulationPresets: Array.isArray(nextState.customRegulationPresets)
              ? nextState.customRegulationPresets
              : [],
          };
        }

        if (version < 9) {
          const prevSetup = nextState.raceSetup || INITIAL_RACE_SETUP;
          const circuit =
            worldCircuitsData.find((c) => c.id === (prevSetup.circuitId || nextState.selectedCircuitId)) ||
            worldCircuitsData[0];
          const sessionMode = prevSetup.sessionMode || 'season';
          const raceDistancePct = prevSetup.raceDistancePct ?? 100;
          const layoutName = prevSetup.layoutName || circuit?.layouts?.[0]?.name || 'Grand Prix Circuit';
          const updatedTotalLaps =
            (prevSetup.totalLaps ?? 15) <= 25 && sessionMode !== 'test'
              ? getRealisticLapCount(circuit, layoutName, { sessionMode, raceDistancePct })
              : prevSetup.totalLaps ?? 53;

          const updatedCalendar = (nextState.calendar || []).map((entry) => {
            if ((entry.defaultLaps ?? 15) <= 25) {
              const calCircuit = worldCircuitsData.find((c) => c.id === entry.circuitId);
              if (calCircuit?.layouts?.[0]?.laps) {
                return { ...entry, defaultLaps: calCircuit.layouts[0].laps };
              }
            }
            return entry;
          });

          const lr = nextState.liveRace;
          const lrCond = lr?.trackCondition || (lr?.weather === 'Wet' ? 'Wet' : 'Dry');
          const lrHazard = lr?.trackHazardLevel ?? 0;

          nextState = {
            ...nextState,
            calendar: updatedCalendar,
            raceSetup: {
              ...INITIAL_RACE_SETUP,
              ...prevSetup,
              sessionMode,
              raceDistancePct,
              calendarPreset: prevSetup.calendarPreset || 'classic_10',
              layoutName,
              totalLaps: updatedTotalLaps,
            },
            liveRace: lr
              ? {
                  ...lr,
                  sessionMode: lr.sessionMode || sessionMode,
                  rainIntensityPct:
                    lr.rainIntensityPct ?? (lrCond === 'Wet' ? 75 : lrCond === 'Damp' ? 30 : 0),
                  trackWetnessPct:
                    lr.trackWetnessPct ?? (lrCond === 'Wet' ? 80 : lrCond === 'Damp' ? 35 : 0),
                  debrisPct:
                    lr.debrisPct ?? (lrHazard >= 3 ? 80 : lrHazard === 2 ? 55 : lrHazard === 1 ? 28 : 0),
                  debrisSector: lr.debrisSector ?? null,
                  trackGripPct:
                    lr.trackGripPct ?? (lrCond === 'Wet' ? 48 : lrCond === 'Damp' ? 70 : 88),
                }
              : lr,
          };
        }

        if (version < 10) {
          nextState = {
            ...nextState,
            unlockedCircuits: Array.isArray(nextState.unlockedCircuits)
              ? nextState.unlockedCircuits
              : [],
          };
        }

        if (version < 11) {
          const currentTeams = Array.isArray(nextState.teams) && nextState.teams.length > 0
            ? nextState.teams
            : INITIAL_TEAMS;
          const activeDriverIds = new Set();
          const poolMap = new Map();

          // Existing free agents first
          if (Array.isArray(nextState.freeAgents)) {
            nextState.freeAgents.forEach((d) => {
              if (d?.id) poolMap.set(d.id, { ...d, contractSeasonsLeft: 0 });
            });
          }

          // Clear drivers from inactive teams and move them to free agents
          const cleanedTeams = currentTeams.map((team) => {
            if (!team.licenseActive) {
              (team.drivers || []).forEach((d) => {
                if (d?.id && !poolMap.has(d.id)) {
                  poolMap.set(d.id, {
                    ...d,
                    contractSeasonsLeft: 0,
                    formerTeamName: team.name,
                  });
                }
              });
              return { ...team, drivers: [] };
            }
            const driversWithContracts = (team.drivers || []).map((d, idx) => {
              if (d?.id) activeDriverIds.add(d.id);
              return {
                ...d,
                contractSeasonsLeft: d.contractSeasonsLeft ?? (idx === 0 ? 2 : 1),
              };
            });
            return { ...team, drivers: driversWithContracts };
          });

          // Ensure all INITIAL_FREE_AGENTS not already on an active team exist in pool
          INITIAL_FREE_AGENTS.forEach((fa) => {
            if (!activeDriverIds.has(fa.id) && !poolMap.has(fa.id)) {
              poolMap.set(fa.id, { ...fa });
            }
          });

          const sortedPool = Array.from(poolMap.values()).sort(
            (a, b) => (b.skill || 75) - (a.skill || 75)
          );

          // Ensure every active team has 2 drivers
          const balancedTeams = cleanedTeams.map((team) => {
            if (!team.licenseActive) return team;
            const nextDrivers = [...(team.drivers || [])];
            while (nextDrivers.length < 2 && sortedPool.length > 0) {
              const signed = sortedPool.shift();
              activeDriverIds.add(signed.id);
              nextDrivers.push({
                ...signed,
                contractSeasonsLeft: 2,
              });
            }
            return { ...team, drivers: nextDrivers };
          });

          const activeOnly = balancedTeams.filter((t) => t.licenseActive);
          nextState = {
            ...nextState,
            teams: balancedTeams,
            freeAgents: sortedPool,
            transferHistory: Array.isArray(nextState.transferHistory)
              ? nextState.transferHistory
              : [],
            seasonCivilWars:
              nextState.seasonCivilWars && typeof nextState.seasonCivilWars === 'object'
                ? nextState.seasonCivilWars
                : {},
            constructorStandings:
              Array.isArray(nextState.constructorStandings) &&
              nextState.constructorStandings.length > 0
                ? nextState.constructorStandings.filter((c) =>
                    activeOnly.some((t) => t.id === c.teamId)
                  )
                : createInitialConstructorStandings(activeOnly),
          };
        }

        if (version < 12) {
          nextState = {
            ...nextState,
            weekendState: nextState.weekendState || INITIAL_WEEKEND_STATE,
            liveRace: nextState.liveRace
              ? {
                  ...nextState.liveRace,
                  raceType: nextState.liveRace.raceType || 'gp',
                  weekendRecap: nextState.liveRace.weekendRecap ?? null,
                }
              : nextState.liveRace,
          };
        }

        if (version < 13) {
          const firstOwnedTeam = (nextState.teams || []).find((t) => t && t.isOwnedByPlayer);
          nextState = {
            ...nextState,
            managedTeamId: nextState.managedTeamId ?? (firstOwnedTeam ? firstOwnedTeam.id : null),
            teamPrincipalState: {
              ...INITIAL_TEAM_PRINCIPAL_STATE,
              ...(nextState.teamPrincipalState || {}),
            },
          };
        }

        if (version < 14) {
          nextState = {
            ...nextState,
            teamPrincipalState: {
              ...INITIAL_TEAM_PRINCIPAL_STATE,
              ...(nextState.teamPrincipalState || {}),
              activeSponsors: Array.isArray(nextState.teamPrincipalState?.activeSponsors)
                ? nextState.teamPrincipalState.activeSponsors
                : [],
            },
          };
        }

        if (version < 15) {
          nextState = {
            ...nextState,
            teamPrincipalState: {
              ...INITIAL_TEAM_PRINCIPAL_STATE,
              ...(nextState.teamPrincipalState || {}),
              boardConfidence:
                typeof nextState.teamPrincipalState?.boardConfidence === 'number'
                  ? nextState.teamPrincipalState.boardConfidence
                  : 75,
              lastProtestRace: nextState.teamPrincipalState?.lastProtestRace ?? -10,
              lastLobbyRace: nextState.teamPrincipalState?.lastLobbyRace ?? -10,
              lastPressRound: nextState.teamPrincipalState?.lastPressRound ?? 0,
            },
          };
        }

        if (version < 16) {
          nextState = {
            ...nextState,
            teams: (nextState.teams || []).map((team) =>
              team
                ? {
                    ...team,
                    carDesign: ensureTeamCarDesign(team),
                  }
                : team
            ),
          };
        }

        if (version < 17) {
          const initTeamMap = new Map(INITIAL_TEAMS.map((t) => [t.id, t]));
          const oldDefaultNames = new Set([
            'Apex Grand Prix',
            'Scuderia Veloce',
            'Silver Arrows Motorsport',
            'Nordic Racing Group',
            'Trident GP Engineering',
            'Solaris E-Tech Racing',
            'Sakura Works Racing',
            'Valkyrie Motorsport',
            'Helvetia Sauber GP',
            'Meridian Pacific Racing',
            'Garuda Nusantara GP',
            'Carioca Speed Lab',
            'Maple Leaf Autosport',
            'Al-Noor Desert GP',
            'Azteca Racing Team',
            'Iberia Corsa',
            'Alpine Star Privateers',
            'Seoul Horizon Motorsport',
            'Celtic Storm Engineering',
            'Pampas Motorsport',
            'Indodax Racing',
            'Nubank Racing',
            'Kraken Racing',
            'Binance GP',
            'Bitso Racing',
            'Santander GP',
            'Ledger Motorsport',
            'Stripe Motorsport',
            'OKX Racing',
          ]);

          const migratedTeams = (nextState.teams || []).map((team) => {
            if (!team) return team;
            const base = initTeamMap.get(team.id);
            if (!base) return team;
            const shouldRename = !team.isOwnedByPlayer || oldDefaultNames.has(team.name);
            return {
              ...team,
              name: shouldRename ? base.name : team.name,
              country: base.country,
              owner: base.owner,
            };
          });

          const teamNameMap = new Map(migratedTeams.map((t) => [t.id, t.name]));
          const sponsorMap = new Map(TEAM_SPONSOR_CATALOG.map((s) => [s.id, s]));

          nextState = {
            ...nextState,
            teams: migratedTeams,
            constructorStandings: (nextState.constructorStandings || []).map((row) =>
              row && teamNameMap.has(row.teamId)
                ? { ...row, teamName: teamNameMap.get(row.teamId) }
                : row
            ),
            driverStandings: (nextState.driverStandings || []).map((row) =>
              row && teamNameMap.has(row.teamId)
                ? { ...row, teamName: teamNameMap.get(row.teamId) }
                : row
            ),
            issues: (nextState.issues || []).map((issue) =>
              issue && teamNameMap.has(issue.teamId)
                ? { ...issue, teamName: teamNameMap.get(issue.teamId) }
                : issue
            ),
            teamPrincipalState: nextState.teamPrincipalState
              ? {
                  ...nextState.teamPrincipalState,
                  activeSponsors: (nextState.teamPrincipalState.activeSponsors || []).map((sp) => {
                    const fresh = sp ? sponsorMap.get(sp.id) : null;
                    return fresh
                      ? {
                          ...sp,
                          name: fresh.name,
                          parodyOf: fresh.parodyOf,
                          industry: fresh.industry,
                          description: fresh.description,
                        }
                      : sp;
                  }),
                }
              : nextState.teamPrincipalState,
          };
        }

        if (version < 18) {
          const clampLevel = (v) =>
            Math.max(MIN_DESIGN_LEVEL, Math.min(MAX_DESIGN_LEVEL, Math.round(v)));
          nextState = {
            ...nextState,
            teams: (nextState.teams || []).map((team) => {
              if (!team) return team;
              const profile = team.tier === 'Factory' ? FACTORY_DESIGN_PROFILES[team.id] : null;
              if (!profile) return team;
              const currentDesign = ensureTeamCarDesign(team);
              const isUniformDefault =
                currentDesign.chassis.airflowMode === 'inwash' &&
                currentDesign.chassis.sidepodDesign === 'downwash';
              if (team.isOwnedByPlayer && !isUniformDefault) {
                return team;
              }
              if (team.isOwnedByPlayer) {
                return team;
              }
              return {
                ...team,
                carDesign: {
                  ...currentDesign,
                  aero: {
                    frontWingAngle: clampLevel(
                      currentDesign.aero.frontWingAngle + (profile.frontWingDelta || 0)
                    ),
                    rearWingAngle: clampLevel(
                      currentDesign.aero.rearWingAngle + (profile.rearWingDelta || 0)
                    ),
                  },
                  chassis: {
                    ...currentDesign.chassis,
                    airflowMode: profile.airflowMode,
                    sidepodDesign: profile.sidepodDesign,
                  },
                  engine: {
                    intakeSize: clampLevel(
                      currentDesign.engine.intakeSize + (profile.intakeDelta || 0)
                    ),
                    turboSize: clampLevel(
                      currentDesign.engine.turboSize + (profile.turboDelta || 0)
                    ),
                    exhaustHeader: clampLevel(
                      currentDesign.engine.exhaustHeader + (profile.exhaustDelta || 0)
                    ),
                  },
                },
              };
            }),
          };
        }

        if (version < 19) {
          nextState = {
            ...nextState,
            teams: (nextState.teams || []).map((team) =>
              team
                ? {
                    ...team,
                    carDesign: ensureTeamCarDesign(team),
                  }
                : team
            ),
          };
        }

        if (version < 20) {
          nextState = {
            ...nextState,
            teams: (nextState.teams || []).map((team) => {
              if (!team) return team;
              const currentDesign = ensureTeamCarDesign(team);
              const profile = team.tier === 'Factory' ? FACTORY_DESIGN_PROFILES[team.id] : null;
              if (!profile || team.isOwnedByPlayer) {
                return { ...team, carDesign: currentDesign };
              }
              return {
                ...team,
                carDesign: {
                  ...currentDesign,
                  engine: {
                    ...currentDesign.engine,
                    intakeType: profile.intakeType || currentDesign.engine.intakeType,
                    combustionType: profile.combustionType || currentDesign.engine.combustionType,
                    turboType: profile.turboType || currentDesign.engine.turboType,
                    exhaustType: profile.exhaustType || currentDesign.engine.exhaustType,
                  },
                  reliability: {
                    ...currentDesign.reliability,
                    coolingType: profile.coolingType || currentDesign.reliability.coolingType,
                    lubricationType:
                      profile.lubricationType || currentDesign.reliability.lubricationType,
                    forgingType: profile.forgingType || currentDesign.reliability.forgingType,
                  },
                },
              };
            }),
          };
        }

        if (version < 21) {
          nextState = {
            ...nextState,
            teams: (nextState.teams || []).map((team) => {
              if (!team) return team;
              const currentDesign = ensureTeamCarDesign(team);
              const profile = team.tier === 'Factory' ? FACTORY_DESIGN_PROFILES[team.id] : null;
              if (!profile || team.isOwnedByPlayer) {
                return { ...team, carDesign: currentDesign };
              }
              return {
                ...team,
                carDesign: {
                  ...currentDesign,
                  chassis: {
                    ...currentDesign.chassis,
                    suspensionType: profile.suspensionType || currentDesign.chassis.suspensionType,
                    brakeType: profile.brakeType || currentDesign.chassis.brakeType,
                    ballastType: profile.ballastType || currentDesign.chassis.ballastType,
                  },
                  system: {
                    ...currentDesign.system,
                    batteryType: profile.batteryType || currentDesign.system.batteryType,
                    motorType: profile.motorType || currentDesign.system.motorType,
                    gearboxType: profile.gearboxType || currentDesign.system.gearboxType,
                  },
                },
              };
            }),
          };
        }

        if (version < 22) {
          nextState = {
            ...nextState,
            teams: (nextState.teams || []).map((team) => {
              if (!team) return team;
              const currentDesign = ensureTeamCarDesign(team);
              const profile = team.tier === 'Factory' ? FACTORY_DESIGN_PROFILES[team.id] : null;
              if (!profile || team.isOwnedByPlayer) {
                return { ...team, carDesign: currentDesign };
              }
              return {
                ...team,
                carDesign: {
                  ...currentDesign,
                  aero: {
                    ...currentDesign.aero,
                    venturiType: profile.venturiType || currentDesign.aero.venturiType,
                    activeAeroMode: profile.activeAeroMode || currentDesign.aero.activeAeroMode,
                  },
                },
              };
            }),
            rdQueue: Array.isArray(nextState.rdQueue)
              ? nextState.rdQueue.map((project) => {
                  if (!project || project.department !== 'aero' || !project.targetDepartmentDesign) {
                    return project;
                  }
                  return {
                    ...project,
                    targetDepartmentDesign: {
                      venturiType: 'balanced_venturi',
                      activeAeroMode: 'balanced_flap',
                      ...project.targetDepartmentDesign,
                    },
                  };
                })
              : nextState.rdQueue,
          };
        }

        if (version < 23) {
          const tp = nextState.teamPrincipalState || { ...INITIAL_TEAM_PRINCIPAL_STATE };
          const existingByTeam =
            tp.teamStateByTeam && typeof tp.teamStateByTeam === 'object'
              ? { ...tp.teamStateByTeam }
              : {};
          const ownedTeams = (nextState.teams || []).filter((t) => t && t.isOwnedByPlayer);
          const primaryTeamId =
            nextState.managedTeamId || ownedTeams[0]?.id || null;

          if (primaryTeamId && !existingByTeam[primaryTeamId]) {
            existingByTeam[primaryTeamId] = {
              ...INITIAL_TEAM_SCOPE_STATE,
              boardConfidence:
                typeof tp.boardConfidence === 'number' ? tp.boardConfidence : 75,
              teamTransactions: Array.isArray(tp.teamTransactions)
                ? tp.teamTransactions
                : [],
              lastRaceSummary: tp.lastRaceSummary || null,
              lastProtestRace: tp.lastProtestRace ?? -10,
              lastLobbyRace: tp.lastLobbyRace ?? -10,
              lastPressRound: tp.lastPressRound ?? 0,
            };
          }

          ownedTeams.forEach((ot) => {
            if (!existingByTeam[ot.id]) {
              existingByTeam[ot.id] = { ...INITIAL_TEAM_SCOPE_STATE };
            }
          });

          nextState = {
            ...nextState,
            teamPrincipalState: {
              ...INITIAL_TEAM_PRINCIPAL_STATE,
              ...tp,
              teamStateByTeam: existingByTeam,
            },
          };
        }

        if (version < 24) {
          const tp = nextState.teamPrincipalState || {};
          nextState = {
            ...nextState,
            teamPrincipalState: {
              ...INITIAL_TEAM_PRINCIPAL_STATE,
              ...tp,
              hadBiasedActionThisRace: Boolean(tp.hadBiasedActionThisRace),
              rejectedFlagProposalsThisRace: Number(tp.rejectedFlagProposalsThisRace) || 0,
              suspicionLog: Array.isArray(tp.suspicionLog) ? tp.suspicionLog : [],
            },
          };
        }

        if (version < 25) {
          const tp = nextState.teamPrincipalState || {};
          nextState = {
            ...nextState,
            teamPrincipalState: {
              ...INITIAL_TEAM_PRINCIPAL_STATE,
              ...tp,
              lastAuditRace: tp.lastAuditRace ?? -10,
            },
          };
        }

        if (version < 26) {
          const tp = nextState.teamPrincipalState || {};
          nextState = {
            ...nextState,
            teamPrincipalState: {
              ...INITIAL_TEAM_PRINCIPAL_STATE,
              ...tp,
              politicalCapital:
                typeof tp.politicalCapital === 'number'
                  ? tp.politicalCapital
                  : INITIAL_TEAM_PRINCIPAL_STATE.politicalCapital,
              rivalHostility:
                tp.rivalHostility && typeof tp.rivalHostility === 'object'
                  ? tp.rivalHostility
                  : {},
              scoutedRivals:
                tp.scoutedRivals && typeof tp.scoutedRivals === 'object'
                  ? tp.scoutedRivals
                  : {},
            },
          };
        }

        if (version < 27) {
          const tp = nextState.teamPrincipalState || {};
          nextState = {
            ...nextState,
            teamPrincipalState: {
              ...INITIAL_TEAM_PRINCIPAL_STATE,
              ...tp,
              pendingRegulationChanges: Array.isArray(tp.pendingRegulationChanges)
                ? tp.pendingRegulationChanges
                : [],
            },
          };
        }

        if (version < 28) {
          nextState = {
            ...nextState,
            teams: (nextState.teams || []).map((team) => {
              if (!team) return team;
              const currentDesign = ensureTeamCarDesign(team);
              const profile = team.tier === 'Factory' ? FACTORY_DESIGN_PROFILES[team.id] : null;
              if (!profile || team.isOwnedByPlayer) {
                return { ...team, carDesign: currentDesign };
              }
              return {
                ...team,
                carDesign: {
                  ...currentDesign,
                  aero: {
                    ...currentDesign.aero,
                    frontWingType: profile.frontWingType || currentDesign.aero.frontWingType,
                    rearWingType: profile.rearWingType || currentDesign.aero.rearWingType,
                  },
                },
              };
            }),
          };
        }

        if (version < 29) {
          nextState = {
            ...nextState,
            teams: (nextState.teams || []).map((team) => {
              if (!team) return team;
              const currentDesign = ensureTeamCarDesign(team);
              const profile = team.tier === 'Factory' ? FACTORY_DESIGN_PROFILES[team.id] : null;
              if (!profile || team.isOwnedByPlayer) {
                return { ...team, carDesign: currentDesign };
              }
              return {
                ...team,
                carDesign: {
                  ...currentDesign,
                  chassis: {
                    ...currentDesign.chassis,
                    bargeboardType: profile.bargeboardType || currentDesign.chassis.bargeboardType,
                    floorEdgeType: profile.floorEdgeType || currentDesign.chassis.floorEdgeType,
                  },
                },
              };
            }),
          };
        }

        if (version < 30) {
          const usedNames = new Set();
          (nextState.teams || []).forEach((t) => {
            (t?.drivers || []).forEach((d) => d?.name && usedNames.add(d.name.toLowerCase()));
            (t?.academy?.drivers || []).forEach((d) => d?.name && usedNames.add(d.name.toLowerCase()));
          });
          (nextState.freeAgents || []).forEach((d) => d?.name && usedNames.add(d.name.toLowerCase()));

          nextState = {
            ...nextState,
            teams: (nextState.teams || []).map((team) => {
              if (!team) return team;
              const hydratedTeam = {
                ...team,
                drivers: (team.drivers || []).map(hydratePersistedDriver),
              };
              return ensureTeamAcademy(hydratedTeam, {
                season: nextState.season || 1,
                usedNames,
              });
            }),
            freeAgents: (nextState.freeAgents || []).map(hydratePersistedDriver),
          };
        }

        return nextState;
      },
      merge: (persistedState, currentState) => {
        const unlocked = Array.isArray(persistedState?.unlockedCircuits)
          ? persistedState.unlockedCircuits
          : [];
        const baseIds = new Set(worldCircuitsData.map((c) => c.id));
        const seen = new Set(baseIds);
        const dedupedUnlocked = [];
        unlocked.forEach((c) => {
          if (c && c.id && !seen.has(c.id)) {
            seen.add(c.id);
            dedupedUnlocked.push(c);
          }
        });
        const mergedCircuits = [...worldCircuitsData, ...dedupedUnlocked];
        const validCircuitIds = new Set(mergedCircuits.map((c) => c.id));
        const fallbackCircuit =
          mergedCircuits.find((c) => c.id === 'monza') || mergedCircuits[0];
        const fallbackId = fallbackCircuit?.id || 'monza';

        const mergedSelectedId = validCircuitIds.has(persistedState?.selectedCircuitId)
          ? persistedState.selectedCircuitId
          : validCircuitIds.has(currentState.selectedCircuitId)
          ? currentState.selectedCircuitId
          : fallbackId;

        const baseRaceSetup = persistedState?.raceSetup || currentState.raceSetup;
        const mergedSetupCircuitId = validCircuitIds.has(baseRaceSetup?.circuitId)
          ? baseRaceSetup.circuitId
          : fallbackId;

        const rawTeams = Array.isArray(persistedState?.teams)
          ? persistedState.teams
          : currentState.teams;
        const hydratedTeams = Array.isArray(rawTeams)
          ? rawTeams.map((team) =>
              team
                ? ensureTeamAcademy(
                    {
                      ...team,
                      drivers: (team.drivers || []).map(hydratePersistedDriver),
                      carDesign: ensureTeamCarDesign(team),
                    },
                    { season: persistedState?.season || 1 }
                  )
                : team
            )
          : rawTeams;

        return {
          ...currentState,
          ...(persistedState || {}),
          teams: hydratedTeams,
          selectedCircuitId: mergedSelectedId,
          raceSetup: baseRaceSetup
            ? { ...baseRaceSetup, circuitId: mergedSetupCircuitId }
            : baseRaceSetup,
          unlockedCircuits: dedupedUnlocked,
          circuits: mergedCircuits,
        };
      },
    }
  )
);
