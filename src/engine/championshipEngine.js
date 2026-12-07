export const DEFAULT_SEASON_ROUNDS = 10;

export const SEASON_CALENDAR_PRESETS = [
  {
    id: 'classic_10',
    label: 'Musim Singkat Klasik (10 Seri)',
    desc: '10 seri pembuka klasik mulai dari Monza.',
    rounds: 10,
  },
  {
    id: 'world_tour_16',
    label: 'World Championship Tour (16 Seri)',
    desc: '16 seri lintas benua dengan rotasi sirkuit global.',
    rounds: 16,
  },
  {
    id: 'full_f1_24',
    label: 'Full Season Grand Prix (24 Seri)',
    desc: 'Kalender maraton penuh 24 seri ala kejuaraan dunia modern.',
    rounds: 24,
  },
  {
    id: 'ultimate_28',
    label: 'Ultimate World Tour (Semua Sirkuit Aktif)',
    desc: 'Menggelar balapan di seluruh sirkuit FIA Grade 1 aktif (termasuk hasil ekspansi generator).',
    rounds: 99,
  },
  {
    id: 'european_leg',
    label: 'Tur Klasik Eropa (11 Seri)',
    desc: '11 sirkuit bersejarah Eropa (Monza, Silverstone, Spa, Monaco, Imola, dll).',
    circuitIds: [
      'monza',
      'silverstone',
      'spa',
      'monaco',
      'imola',
      'redbullring',
      'zandvoort',
      'catalunya',
      'nurburgring',
      'portimao',
      'mugello',
    ],
  },
  {
    id: 'street_night',
    label: 'Street & Night Series (8 Seri)',
    desc: '8 sirkuit jalan raya & balap malam penuh tembok pembatas.',
    circuitIds: [
      'monaco',
      'marinabay',
      'jeddah',
      'yasmarina',
      'lusail',
      'bahrain',
      'albertpark',
      'gilles_villeneuve',
    ],
  },
];

/**
 * Compute realistic lap count for a circuit layout based on session mode and race distance %.
 */
export function getRealisticLapCount(
  circuit,
  layoutName,
  { sessionMode = 'season', raceDistancePct = 100 } = {}
) {
  const layouts = Array.isArray(circuit?.layouts) ? circuit.layouts : [];
  const matchedLayout =
    layouts.find((l) => l.name === layoutName) || layouts[0] || null;
  const fullLaps = matchedLayout?.laps || 53;

  if (sessionMode === 'test') {
    return 10;
  }

  const pct = Number(raceDistancePct) || 100;
  return Math.max(15, Math.round(fullLaps * (pct / 100)));
}

/**
 * Compute realistic Sprint Race lap count (~30% of full GP distance, clamped 8-22 laps).
 */
export function getSprintLapCount(circuit, layoutName) {
  const layouts = Array.isArray(circuit?.layouts) ? circuit.layouts : [];
  const matchedLayout =
    layouts.find((l) => l.name === layoutName) || layouts[0] || null;
  const fullLaps = matchedLayout?.laps || 53;
  return Math.max(8, Math.min(22, Math.round(fullLaps * 0.3)));
}

/**
 * Create a standardized calendar round entry for a given circuit and round number.
 */
export function createCalendarRoundEntry(circuit, roundNumber = 1) {
  const defaultLayout = circuit?.layouts?.[0];
  return {
    round: roundNumber,
    circuitId: circuit.id,
    circuitName: circuit.name,
    country: circuit.country,
    location: circuit.location,
    flag: circuit.flag,
    lengthKm: circuit.lengthKm,
    defaultLayoutName: defaultLayout?.name || 'Grand Prix Circuit',
    defaultLaps: defaultLayout?.laps || 53,
    status: 'upcoming',
    winnerDriverId: null,
    winnerName: null,
    winnerTeam: null,
    winnerTeamColor: null,
    fastestLapDriverName: null,
    completedInLaps: null,
    raceSummary: null,
  };
}

/**
 * Renumber calendar entries sequentially (1..N).
 */
export function renumberCalendar(calendar = []) {
  return (calendar || []).map((entry, idx) => ({
    ...entry,
    round: idx + 1,
  }));
}

const POINTS_TOP_10 = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const POINTS_CLASSIC_TOP_6 = [10, 6, 4, 3, 2, 1];
const POINTS_ALL_GRID = [25, 20, 16, 13, 11, 9, 7, 5, 4, 3, 2, 1];

/**
 * Resolve points array matching the active sporting regulation.
 * @param {string} pointsSystem
 * @param {number[]} [customPointsTable]
 * @returns {number[]}
 */
export function getPointsTable(pointsSystem, customPointsTable) {
  if (pointsSystem === 'Custom' && Array.isArray(customPointsTable) && customPointsTable.length > 0) {
    return customPointsTable.map((val) => {
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
    });
  }
  if (pointsSystem === 'Klasik Top 6 (10-6-4-3-2-1)') {
    return POINTS_CLASSIC_TOP_6;
  }
  if (pointsSystem === 'Americas All-Points') {
    return POINTS_ALL_GRID;
  }
  return POINTS_TOP_10;
}

/**
 * Deterministically build an ordered season calendar from worldCircuits.
 * Season 1 starts at Monza (matching initial race setup & paddock news).
 * Later seasons rotate the starting offset for fresh schedules.
 */
export function buildSeasonCalendar(circuits, season = 1, totalRounds = DEFAULT_SEASON_ROUNDS) {
  if (!Array.isArray(circuits) || circuits.length === 0) {
    return [];
  }

  const targetCount = Math.min(totalRounds, circuits.length);
  const selected = [];
  const usedIds = new Set();

  const pushCircuit = (circuit) => {
    if (!circuit || usedIds.has(circuit.id)) return;
    usedIds.add(circuit.id);
    selected.push(createCalendarRoundEntry(circuit, selected.length + 1));
  };

  if (season === 1) {
    const monza = circuits.find((c) => c.id === 'monza');
    if (monza) pushCircuit(monza);
    for (let i = 0; i < circuits.length && selected.length < targetCount; i += 1) {
      pushCircuit(circuits[i]);
    }
    return selected;
  }

  const startOffset = ((season - 1) * 5) % circuits.length;
  const step = circuits.length > 7 ? 3 : 1;
  let cursor = startOffset;
  let attempts = 0;

  while (selected.length < targetCount && attempts < circuits.length * 3) {
    pushCircuit(circuits[cursor % circuits.length]);
    cursor += step;
    attempts += 1;
  }

  for (let i = 0; i < circuits.length && selected.length < targetCount; i += 1) {
    pushCircuit(circuits[i]);
  }

  return selected;
}

/**
 * Build a deduplicated, ordered season calendar from a named preset format.
 */
export function buildCalendarFromPreset(circuits, presetId = 'classic_10', season = 1) {
  if (!Array.isArray(circuits) || circuits.length === 0) {
    return [];
  }

  const preset =
    SEASON_CALENDAR_PRESETS.find((p) => p.id === presetId) || SEASON_CALENDAR_PRESETS[0];

  if (Array.isArray(preset.circuitIds) && preset.circuitIds.length > 0) {
    const circuitMap = new Map(circuits.map((c) => [c.id, c]));
    const selected = [];
    const usedIds = new Set();

    preset.circuitIds.forEach((cid) => {
      const c = circuitMap.get(cid);
      if (c && !usedIds.has(c.id)) {
        usedIds.add(c.id);
        selected.push(createCalendarRoundEntry(c, selected.length + 1));
      }
    });

    return selected;
  }

  const rounds = Math.min(preset.rounds || DEFAULT_SEASON_ROUNDS, circuits.length);
  return buildSeasonCalendar(circuits, season, rounds);
}

/**
 * Initialize empty driver standings roster from configured league teams.
 */
export function createInitialDriverStandings(teams = []) {
  const rows = [];
  teams.forEach((team) => {
    (team.drivers || []).forEach((driver) => {
      rows.push({
        driverId: driver.id,
        name: driver.name,
        nationality: driver.nationality,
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
    });
  });
  return sortDriverStandings(rows);
}

/**
 * Initialize empty constructor standings roster from configured league teams.
 */
export function createInitialConstructorStandings(teams = []) {
  const rows = teams.map((team) => ({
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
  }));
  return sortConstructorStandings(rows);
}

function compareStandingEntries(a, b, nameKey) {
  if (b.points !== a.points) return b.points - a.points;
  if (b.wins !== a.wins) return b.wins - a.wins;
  if (b.podiums !== a.podiums) return b.podiums - a.podiums;
  if (b.fastestLaps !== a.fastestLaps) return b.fastestLaps - a.fastestLaps;
  return String(a[nameKey] || '').localeCompare(String(b[nameKey] || ''));
}

export function sortDriverStandings(list = []) {
  return [...list].sort((a, b) => compareStandingEntries(a, b, 'name'));
}

export function sortConstructorStandings(list = []) {
  return [...list].sort((a, b) => compareStandingEntries(a, b, 'teamName'));
}

/**
 * Calculate race classification points and Fastest Lap bonus from live race drivers & active regulations.
 * Supports G2 precise bestLapTimeSec (preferring lowest clean lap time) and G3 Red Flag distance scaling.
 */
export function calculateRaceClassificationPoints(
  drivers = [],
  regulations = {},
  { pointsMultiplier = 1, allowFastestLapBonus = true, isSeasonFinale = false } = {}
) {
  const pointsSystem = regulations?.pointsSystem || 'Top 10 (25-18-15-12-10-8-6-4-2-1)';
  const pointsTable = getPointsTable(pointsSystem, regulations?.customPointsTable);
  const isAllPoints = pointsSystem === 'Americas All-Points';
  const pointsZoneCutoff = isAllPoints ? Infinity : pointsTable.length;
  const effectiveMultiplier =
    isSeasonFinale && regulations?.doublePointsFinale && pointsMultiplier > 0
      ? pointsMultiplier * 2
      : pointsMultiplier;
  const bonusEnabled =
    regulations?.bonusFastestLapPoint !== false && allowFastestLapBonus && effectiveMultiplier > 0;
  const poleBonusEnabled = Boolean(regulations?.polePositionBonusPoint) && effectiveMultiplier > 0;

  const classified = drivers
    .filter((d) => !d.dnf)
    .sort((a, b) => (a.position ?? 999) - (b.position ?? 999));
  const dnfs = drivers.filter((d) => d.dnf);

  const hasTimedLaps = classified.some(
    (d) => typeof d.bestLapTimeSec === 'number' && Number.isFinite(d.bestLapTimeSec) && d.bestLapTimeSec > 0
  );

  let fastestDriver = null;
  if (hasTimedLaps) {
    let bestTime = Infinity;
    classified.forEach((d) => {
      const lapT = d.bestLapTimeSec;
      if (typeof lapT === 'number' && Number.isFinite(lapT) && lapT > 0) {
        if (
          lapT < bestTime ||
          (lapT === bestTime && fastestDriver && (d.position ?? 999) < (fastestDriver.position ?? 999))
        ) {
          bestTime = lapT;
          fastestDriver = d;
        }
      }
    });
  } else {
    let fastestScore = -Infinity;
    classified.forEach((d) => {
      const score = d.bestLapScore ?? d.lapScore ?? d.pace ?? 0;
      if (
        score > fastestScore ||
        (score === fastestScore && fastestDriver && (d.position ?? 999) < (fastestDriver.position ?? 999))
      ) {
        fastestScore = score;
        fastestDriver = d;
      }
    });
  }

  const fastestLapEligibleForBonus =
    Boolean(fastestDriver) &&
    bonusEnabled &&
    (fastestDriver.position ?? 999) <= pointsZoneCutoff;

  const constructorPointsMap = {};

  const classification = [...classified, ...dnfs].map((d, idx) => {
    const pos = d.dnf ? null : d.position ?? idx + 1;
    let rawBasePoints = 0;

    if (!d.dnf && pos !== null) {
      if (pos <= pointsTable.length) {
        rawBasePoints = pointsTable[pos - 1];
      } else if (isAllPoints) {
        rawBasePoints = 1;
      }
    }

    const basePoints =
      effectiveMultiplier === 0
        ? 0
        : effectiveMultiplier === 1
        ? rawBasePoints
        : Math.round(rawBasePoints * effectiveMultiplier);

    const isFastestLap = Boolean(fastestDriver && !d.dnf && d.id === fastestDriver.id);
    const fastestLapBonus = isFastestLap && fastestLapEligibleForBonus ? 1 : 0;
    const poleBonus = poleBonusEnabled && !d.dnf && d.gridPosition === 1 ? 1 : 0;
    const totalPoints = basePoints + fastestLapBonus + poleBonus;

    constructorPointsMap[d.teamId] = (constructorPointsMap[d.teamId] || 0) + totalPoints;

    return {
      driverId: d.id,
      name: d.name,
      nationality: d.nationality,
      teamId: d.teamId,
      teamName: d.teamName,
      teamColor: d.teamColor,
      position: pos,
      dnf: Boolean(d.dnf),
      dnfReason: d.dnfReason || '',
      basePoints,
      fastestLapBonus,
      poleBonus,
      totalPoints,
      isFastestLap,
      bestLapTimeSec: d.bestLapTimeSec ?? null,
      gridPosition: d.gridPosition ?? null,
      gapToLeader: d.dnf ? null : (typeof d.gapToLeader === 'number' ? d.gapToLeader : null),
      pitStops: d.pitStops ?? 0,
      penaltySeconds: d.penaltySeconds ?? 0,
    };
  });

  const fastestLap = fastestDriver
    ? {
        driverId: fastestDriver.id,
        driverName: fastestDriver.name,
        teamId: fastestDriver.teamId,
        teamName: fastestDriver.teamName,
        teamColor: fastestDriver.teamColor,
        bestLapTimeSec: fastestDriver.bestLapTimeSec ?? null,
        bonusAwarded: fastestLapEligibleForBonus,
      }
    : null;

  return {
    classification,
    fastestLap,
    constructorPointsMap,
  };
}

/**
 * Merge a race result into current driver & constructor standings and return newly sorted standings.
 * When `isSprint` is true, only Championship points (and optional sprintWins) are awarded;
 * Grand Prix race/win/podium/FL/DNF counters remain untouched.
 */
export function applyRaceResultToStandings(
  driverStandings = [],
  constructorStandings = [],
  raceResult,
  teams = [],
  { isSprint = false } = {}
) {
  const driverMap = new Map();
  const constructorMap = new Map();

  const baseDrivers =
    driverStandings.length > 0 ? driverStandings : createInitialDriverStandings(teams);
  const baseConstructors =
    constructorStandings.length > 0
      ? constructorStandings
      : createInitialConstructorStandings(teams);

  baseDrivers.forEach((d) => driverMap.set(d.driverId, { ...d }));
  baseConstructors.forEach((c) => constructorMap.set(c.teamId, { ...c }));

  // Ensure any newly active drivers/teams exist
  teams.forEach((team) => {
    if (!constructorMap.has(team.id)) {
      constructorMap.set(team.id, {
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
      if (!driverMap.has(drv.id)) {
        driverMap.set(drv.id, {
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

  const teamsWithRaceEntry = new Set();

  (raceResult?.classification || []).forEach((entry) => {
    const drv = driverMap.get(entry.driverId);
    if (drv) {
      drv.points += entry.totalPoints;
      if (isSprint) {
        if (!entry.dnf && entry.position === 1) {
          drv.sprintWins = (drv.sprintWins || 0) + 1;
        }
      } else {
        drv.races += 1;
        if (!entry.dnf && entry.position === 1) drv.wins += 1;
        if (!entry.dnf && entry.position >= 1 && entry.position <= 3) drv.podiums += 1;
        if (entry.isFastestLap) drv.fastestLaps += 1;
        if (entry.dnf) drv.dnfs += 1;
      }
    }

    const ctor = constructorMap.get(entry.teamId);
    if (ctor) {
      ctor.points += entry.totalPoints;
      if (isSprint) {
        if (!entry.dnf && entry.position === 1) {
          ctor.sprintWins = (ctor.sprintWins || 0) + 1;
        }
      } else {
        if (!teamsWithRaceEntry.has(entry.teamId)) {
          ctor.races += 1;
          teamsWithRaceEntry.add(entry.teamId);
        }
        if (!entry.dnf && entry.position === 1) ctor.wins += 1;
        if (!entry.dnf && entry.position >= 1 && entry.position <= 3) ctor.podiums += 1;
        if (entry.isFastestLap) ctor.fastestLaps += 1;
        if (entry.dnf) ctor.dnfs += 1;
      }
    }
  });

  return {
    driverStandings: sortDriverStandings(Array.from(driverMap.values())),
    constructorStandings: sortConstructorStandings(Array.from(constructorMap.values())),
  };
}

const SPRINT_POINTS_TOP_8 = [8, 7, 6, 5, 4, 3, 2, 1];

/**
 * Calculate Sprint Race classification points (Top 8: 8-7-6-5-4-3-2-1).
 */
export function calculateSprintClassificationPoints(drivers = []) {
  const classified = drivers
    .filter((d) => !d.dnf)
    .sort((a, b) => (a.position ?? 999) - (b.position ?? 999));
  const dnfs = drivers.filter((d) => d.dnf);
  const constructorPointsMap = {};

  const classification = [...classified, ...dnfs].map((d, idx) => {
    const pos = d.dnf ? null : d.position ?? idx + 1;
    const totalPoints =
      !d.dnf && pos !== null && pos <= SPRINT_POINTS_TOP_8.length
        ? SPRINT_POINTS_TOP_8[pos - 1]
        : 0;
    constructorPointsMap[d.teamId] = (constructorPointsMap[d.teamId] || 0) + totalPoints;

    return {
      driverId: d.id,
      name: d.name,
      nationality: d.nationality,
      teamId: d.teamId,
      teamName: d.teamName,
      teamColor: d.teamColor,
      position: pos,
      dnf: Boolean(d.dnf),
      dnfReason: d.dnfReason || '',
      basePoints: totalPoints,
      fastestLapBonus: 0,
      poleBonus: 0,
      totalPoints,
      isFastestLap: false,
      bestLapTimeSec: d.bestLapTimeSec ?? null,
    };
  });

  return {
    classification,
    fastestLap: null,
    constructorPointsMap,
  };
}

/**
 * Merge Sprint Race points into current driver & constructor standings (points only; GP race counts unchanged).
 */
export function applySprintResultToStandings(
  driverStandings = [],
  constructorStandings = [],
  sprintResult,
  teams = []
) {
  const driverMap = new Map();
  const constructorMap = new Map();

  const baseDrivers =
    driverStandings.length > 0 ? driverStandings : createInitialDriverStandings(teams);
  const baseConstructors =
    constructorStandings.length > 0
      ? constructorStandings
      : createInitialConstructorStandings(teams);

  baseDrivers.forEach((d) => driverMap.set(d.driverId, { ...d }));
  baseConstructors.forEach((c) => constructorMap.set(c.teamId, { ...c }));

  (sprintResult?.classification || []).forEach((entry) => {
    const drv = driverMap.get(entry.driverId);
    if (drv && entry.totalPoints > 0) {
      drv.points += entry.totalPoints;
    }
    const ctor = constructorMap.get(entry.teamId);
    if (ctor && entry.totalPoints > 0) {
      ctor.points += entry.totalPoints;
    }
  });

  return {
    driverStandings: sortDriverStandings(Array.from(driverMap.values())),
    constructorStandings: sortConstructorStandings(Array.from(constructorMap.values())),
  };
}

/**
 * Collect recent completed race results for a specific team across the current season
 * and past archived seasons (newest first), used for scrutineering performance context.
 */
export function getTeamRecentRaceHistory(
  teamId,
  { season = 1, calendar = [], championshipHistory = [], limit = 6 } = {}
) {
  if (!teamId || limit <= 0) return [];

  const results = [];
  const pushFromCalendar = (cal, seasonNumber) => {
    if (!Array.isArray(cal) || cal.length === 0) return;
    for (let i = cal.length - 1; i >= 0; i -= 1) {
      if (results.length >= limit) break;
      const roundEntry = cal[i];
      if (!roundEntry || roundEntry.status !== 'completed') continue;
      const classification = roundEntry.raceSummary?.classification;
      if (!Array.isArray(classification) || classification.length === 0) continue;

      const driverResults = classification.filter((row) => row.teamId === teamId);
      if (driverResults.length === 0) continue;

      results.push({
        seasonNumber: roundEntry.raceSummary?.season ?? seasonNumber,
        round: roundEntry.round,
        circuitName: roundEntry.circuitName,
        flag: roundEntry.flag,
        trackCondition: roundEntry.raceSummary?.trackCondition || 'Dry',
        roundEntry,
        driverResults,
      });
    }
  };

  pushFromCalendar(calendar, season);

  if (results.length < limit && Array.isArray(championshipHistory)) {
    for (const archivedSeason of championshipHistory) {
      if (results.length >= limit) break;
      if (!archivedSeason) continue;
      pushFromCalendar(archivedSeason.calendar, archivedSeason.season);
    }
  }

  return results;
}
