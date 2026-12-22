export const SAVE_STORAGE_KEY = 'race_manager_save';

const EMPTY_SUMMARY = Object.freeze({
  exists: false,
  season: 1,
  round: 1,
  totalRounds: 10,
  racesCompleted: 0,
  leagueName: 'Apex World Championship',
  role: 'race_control',
  teamId: null,
  teamName: null,
  teamColor: null,
});

export function parseSavedGameRaw(rawJson) {
  if (!rawJson || typeof rawJson !== 'string') {
    return { ...EMPTY_SUMMARY };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ...EMPTY_SUMMARY };
  }

  const state = parsed && typeof parsed === 'object' ? parsed.state : null;
  if (!state || typeof state !== 'object') {
    return { ...EMPTY_SUMMARY };
  }

  // Explicitly unstarted fresh session; undefined indicates a legacy pre-v3.1 save
  if (state.hasStartedCareer === false) {
    return { ...EMPTY_SUMMARY };
  }

  const totalRounds =
    Array.isArray(state.calendar) && state.calendar.length > 0
      ? state.calendar.length
      : 10;
  const rawRoundIndex = Number(state.currentRoundIndex);
  const roundIndex = Number.isFinite(rawRoundIndex) ? Math.max(0, rawRoundIndex) : 0;
  const teams = Array.isArray(state.teams) ? state.teams : [];
  const managedTeam = state.managedTeamId
    ? teams.find((t) => t && t.id === state.managedTeamId && t.isOwnedByPlayer) || null
    : null;

  return {
    exists: true,
    season: Number(state.season) || 1,
    round: Math.min(roundIndex + 1, totalRounds),
    totalRounds,
    racesCompleted: Number(state.racesCompleted) || 0,
    leagueName: state.leagueName || 'Apex World Championship',
    role: managedTeam ? 'team_principal' : 'race_control',
    teamId: managedTeam?.id || null,
    teamName: managedTeam?.name || null,
    teamColor: managedTeam?.color || null,
  };
}

export function getSavedGameSummary(storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== 'function') {
    return { ...EMPTY_SUMMARY };
  }
  try {
    return parseSavedGameRaw(storage.getItem(SAVE_STORAGE_KEY));
  } catch {
    return { ...EMPTY_SUMMARY };
  }
}

export function hasSavedGame(storage = globalThis.localStorage) {
  return Boolean(getSavedGameSummary(storage).exists);
}
