import { getSimulationModifiers } from './regulationModifiers.js';
import {
  evaluateTrackMatch,
  ensureTeamCarDesign,
  evaluateCarDesign,
} from './rdDesignEngine.js';
import {
  advanceDynamicWeather,
  getGridHeatModifier,
  getTrackGripPct,
  simulateRaceLap,
} from './raceSimulationEngine.js';
import {
  computeEffectiveDriverStats,
  normalizeDriverDynamics,
} from './driverDynamicsEngine.js';
import {
  computeTeamGreyAreaRaceProfile,
  getActiveTeamGreyAreaParts,
  resolveCircuitGreyAreaProfile,
} from './greyAreaEngine.js';

export const SPRINT_POINTS_TABLE = [8, 7, 6, 5, 4, 3, 2, 1];

/**
 * Return ordered session keys for a standard or sprint race weekend.
 */
export function getWeekendSessions(sprintWeekend = false) {
  return sprintWeekend
    ? ['sprint_qualifying', 'sprint_race', 'qualifying', 'race']
    : ['qualifying', 'race'];
}

/**
 * Compute Sprint Race lap count (~30% of GP distance, clamped to 8-24 laps).
 */
export function getSprintLapCount(gpLaps = 53) {
  const numericLaps =
    typeof gpLaps === 'object' && gpLaps !== null
      ? gpLaps.layouts?.[0]?.laps || 53
      : gpLaps;
  return Math.max(8, Math.min(24, Math.round((Number(numericLaps) || 53) * 0.3)));
}

/**
 * Build normalized active driver pool with regulation-adjusted carScore and pace.
 */
export function buildWeekendDriverPool(
  activeTeams = [],
  regulations = {},
  characteristics = {},
  trackCondition = 'Dry',
  circuit = null
) {
  const teamsList = (activeTeams || []).filter((t) => t.licenseActive !== false);
  if (teamsList.length === 0) return [];

  const mods = getSimulationModifiers(regulations, characteristics, trackCondition);
  const teamEvaluations = new Map();
  const teamCarScores = teamsList.map((t) => {
    const baseScore =
      ((t.performance?.engine ?? 80) +
        (t.performance?.aero ?? 80) +
        (t.performance?.chassis ?? 80)) /
      3;
    const trackMatch = circuit ? evaluateTrackMatch(t, circuit, regulations) : null;
    if (trackMatch) {
      teamEvaluations.set(t.id, trackMatch);
    }
    return baseScore + (trackMatch ? trackMatch.effectiveCarScoreDelta : 0);
  });
  const avgCarScore =
    teamCarScores.reduce((sum, score) => sum + score, 0) / teamCarScores.length;

  const pool = [];
  teamsList.forEach((team, idx) => {
    const rawCarScore = teamCarScores[idx];
    const carScore = rawCarScore + (avgCarScore - rawCarScore) * (mods.bopCompression ?? 0);
    const trackMatch = teamEvaluations.get(team.id) || null;
    const designEval = evaluateCarDesign(ensureTeamCarDesign(team), regulations);
    const gaParts = getActiveTeamGreyAreaParts(team);
    const circuitProfile = resolveCircuitGreyAreaProfile(circuit);
    const greyAreaMeta =
      gaParts.length > 0
        ? {
            installedParts: gaParts.map((p) => p.id),
            activeToggles: { ...(team.activeGreyAreaToggles || {}) },
            circuitProfile,
            teamSnapshot: {
              id: team.id,
              performance: { ...(team.performance || {}) },
              carDesign: designEval.design,
              installedGreyAreaParts: [...(team.installedGreyAreaParts || [])],
              activeGreyAreaToggles: { ...(team.activeGreyAreaToggles || {}) },
            },
          }
        : null;
    const designModifiers = {
      tyreWearMult: trackMatch?.tyreWearMult ?? 1,
      mechDnfMult: trackMatch?.mechDnfMult ?? 1,
      overtakeBonus: trackMatch?.overtakeBonus ?? 0,
      systemTelemetry: designEval.systemTelemetry,
      synergyProfile: designEval.synergyProfile,
      greyArea: greyAreaMeta,
    };

    (team.drivers || []).forEach((rawDriver) => {
      const driver = normalizeDriverDynamics(rawDriver);
      const eff = computeEffectiveDriverStats(driver, {
        sessionType: 'race',
        circuit,
      });
      const pace =
        eff.effectiveSkill * (mods.driverWeight ?? 0.38) +
        carScore * (mods.carWeight ?? 0.62) +
        (Math.random() * 2 - 1);

      pool.push({
        id: driver.id,
        name: driver.name,
        nationality: driver.nationality,
        skill: driver.skill ?? 80,
        effectiveSkill: eff.effectiveSkill,
        aggression: driver.aggression ?? 78,
        consistency: eff.effectiveConsistency,
        wetSkill: eff.effectiveWetSkill,
        tyreManagement: eff.effectiveTyreManagement,
        trait: driver.trait || 'Calm',
        form: driver.form,
        fatigue: driver.fatigue,
        morale: driver.morale ?? 75,
        adaptability: driver.adaptability,
        adaptationPenalty: driver.adaptationPenalty,
        trackAffinities: driver.trackAffinities,
        varianceMult: eff.varianceMult,
        incidentRiskMult: eff.incidentRiskMult,
        tyreWearMult: eff.tyreWearMult,
        dynamicsBreakdown: eff.breakdown,
        rivalId: driver.rivalId ?? null,
        tier: team.tier || 'Factory',
        reliability: team.performance?.reliability ?? 85,
        teamId: team.id,
        teamName: team.name,
        teamColor: team.color,
        carScore,
        pace,
        designModifiers,
      });
    });
  });

  return pool;
}

function getPhaseOffsetSec(phase) {
  if (phase === 'Q1' || phase === 'SQ1') return 0.45;
  if (phase === 'Q2' || phase === 'SQ2') return 0.1;
  return -0.25;
}

function getPhaseAdvanceCutoff(phase, count) {
  if (phase === 'Q1' || phase === 'SQ1') return Math.min(15, count);
  if (phase === 'Q2' || phase === 'SQ2') return Math.min(10, count);
  return count;
}

/**
 * Simulate one qualifying knockout segment (Q1/Q2/Q3 or SQ1/SQ2/SQ3).
 */
export function simulateQualifyingPhase({
  drivers = [],
  phase = 'Q1',
  circuit = null,
  weather = 'Dry',
  regulations = {},
  characteristics = {},
} = {}) {
  const trackCondition =
    weather === 'Wet'
      ? 'Wet'
      : weather === 'Dynamic' && Math.random() < 0.3
      ? 'Damp'
      : 'Dry';
  const mods = getSimulationModifiers(regulations, characteristics, trackCondition);
  const lengthRatio = (circuit?.lengthKm || 5.5) / 5.5;
  const baseLapSec = Math.max(66, Math.min(104, 78 * lengthRatio));
  const phaseOffset = getPhaseOffsetSec(phase);
  const tyre = trackCondition === 'Wet' ? 'Wet' : 'Soft';

  const timed = (drivers || []).map((driver) => {
    const eff = computeEffectiveDriverStats(driver, {
      sessionType: 'qualifying',
      trackCondition,
      circuit,
      isHighPressure: phase === 'Q3' || phase === 'SQ3',
    });
    const consistency = eff.effectiveConsistency;
    const wetSkill = eff.effectiveWetSkill;
    const effectiveSkill =
      trackCondition === 'Wet'
        ? eff.effectiveSkill * 0.55 + wetSkill * 0.45
        : trackCondition === 'Damp'
        ? eff.effectiveSkill * 0.78 + wetSkill * 0.22
        : eff.effectiveSkill;

    const paceScore =
      effectiveSkill * (mods.driverWeight ?? 0.38) +
      (driver.carScore ?? 82) * (mods.carWeight ?? 0.62);
    const varianceRange = Math.max(0.14, (105 - consistency) * 0.011) * (eff.varianceMult ?? 1);
    const randomDelta = (Math.random() * 2 - 1) * varianceRange;
    const skillDelta = (86 - paceScore) * 0.095;
    const gaTeamSnap = driver.designModifiers?.greyArea?.teamSnapshot;
    const gaQualiDelta = gaTeamSnap
      ? computeTeamGreyAreaRaceProfile(gaTeamSnap, {
          circuit,
          circuitProfile: driver.designModifiers?.greyArea?.circuitProfile,
          trackCondition,
          isQuali: true,
          driverSkill: effectiveSkill,
        }).qualiDeltaSec
      : 0;
    const rawLap =
      (baseLapSec + phaseOffset + skillDelta + gaQualiDelta + randomDelta) *
      (mods.lapPaceMultiplier ?? 1);
    const lapTimeSec = Number(Math.max(58, rawLap).toFixed(3));

    return {
      ...driver,
      driverId: driver.id,
      lapTimeSec,
      tyre,
    };
  });

  timed.sort((a, b) => a.lapTimeSec - b.lapTimeSec);
  const bestLapTimeSec = timed[0]?.lapTimeSec ?? baseLapSec;

  const results = timed.map((entry, idx) => ({
    ...entry,
    phasePosition: idx + 1,
    gapToLeader: idx === 0 ? 0 : Number((entry.lapTimeSec - bestLapTimeSec).toFixed(3)),
  }));

  const cutoff = getPhaseAdvanceCutoff(phase, results.length);
  const isFinalSegment = phase === 'Q3' || phase === 'SQ3';
  const advancing = isFinalSegment ? results : results.slice(0, cutoff);
  const eliminated = isFinalSegment ? [] : results.slice(cutoff);

  return {
    results,
    advancing,
    eliminated,
    bestLapTimeSec,
  };
}

/**
 * Simulate an entire 3-segment Qualifying or Sprint Qualifying session.
 */
export function simulateFullQualifying({
  teams = [],
  circuit = null,
  weather = 'Dry',
  regulations = {},
  characteristics = {},
  type = 'qualifying',
  reverseTopTen = false,
} = {}) {
  const trackCondition = weather === 'Wet' ? 'Wet' : 'Dry';
  const pool = buildWeekendDriverPool(teams, regulations, characteristics, trackCondition);
  const isSprint = type === 'sprint_qualifying';
  const p1Label = isSprint ? 'SQ1' : 'Q1';
  const p2Label = isSprint ? 'SQ2' : 'Q2';
  const p3Label = isSprint ? 'SQ3' : 'Q3';

  const q1 = simulateQualifyingPhase({
    drivers: pool,
    phase: p1Label,
    circuit,
    weather,
    regulations,
    characteristics,
  });

  const q2 = simulateQualifyingPhase({
    drivers: q1.advancing,
    phase: p2Label,
    circuit,
    weather,
    regulations,
    characteristics,
  });

  const q3 = simulateQualifyingPhase({
    drivers: q2.advancing,
    phase: p3Label,
    circuit,
    weather,
    regulations,
    characteristics,
  });

  const q1Map = new Map(q1.results.map((r) => [r.id, r.lapTimeSec]));
  const q2Map = new Map(q2.results.map((r) => [r.id, r.lapTimeSec]));
  const q3Map = new Map(q3.results.map((r) => [r.id, r.lapTimeSec]));
  const eliminatedQ2Ids = new Set(q2.eliminated.map((r) => r.id));
  const eliminatedQ1Ids = new Set(q1.eliminated.map((r) => r.id));

  const combinedOrder = [...q3.results, ...q2.eliminated, ...q1.eliminated];
  const fastestEntry = q3.results[0] || combinedOrder[0] || null;
  const poleTimeSec = fastestEntry?.lapTimeSec ?? null;

  let orderedForGrid = combinedOrder;
  let reverseGridApplied = false;
  if (isSprint && reverseTopTen && combinedOrder.length > 0) {
    const top10 = combinedOrder.slice(0, 10).reverse();
    const rest = combinedOrder.slice(10);
    orderedForGrid = [...top10, ...rest];
    reverseGridApplied = true;
  }

  const finalGrid = orderedForGrid.map((entry, idx) => {
    const q1TimeSec = q1Map.get(entry.id) ?? null;
    const q2TimeSec = q2Map.get(entry.id) ?? null;
    const q3TimeSec = q3Map.get(entry.id) ?? null;
    const bestTimeSec = q3TimeSec ?? q2TimeSec ?? q1TimeSec ?? entry.lapTimeSec;
    const eliminatedIn = eliminatedQ1Ids.has(entry.id)
      ? p1Label
      : eliminatedQ2Ids.has(entry.id)
      ? p2Label
      : null;

    return {
      ...entry,
      driverId: entry.id,
      gridPosition: idx + 1,
      q1TimeSec,
      q2TimeSec,
      q3TimeSec,
      bestTimeSec,
      eliminatedIn,
      gapToPoleSec:
        poleTimeSec !== null && bestTimeSec !== null
          ? Number(Math.max(0, bestTimeSec - poleTimeSec).toFixed(3))
          : 0,
    };
  });

  return {
    type,
    phase: 'done',
    q1Results: q1.results,
    q2Results: q2.results,
    q3Results: q3.results,
    finalGrid,
    poleSitter: fastestEntry
      ? {
          driverId: fastestEntry.id,
          name: fastestEntry.name,
          teamId: fastestEntry.teamId,
          teamName: fastestEntry.teamName,
          teamColor: fastestEntry.teamColor,
          lapTimeSec: poleTimeSec,
        }
      : null,
    poleTimeSec,
    reverseGridApplied,
  };
}

/**
 * Calculate Sprint Race classification & Top 8 points (8-7-6-5-4-3-2-1).
 */
export function calculateSprintClassificationPoints(drivers = [], { awardPoints = true } = {}) {
  const classified = drivers
    .filter((d) => !d.dnf)
    .sort((a, b) => (a.position ?? 999) - (b.position ?? 999));
  const dnfs = drivers.filter((d) => d.dnf);
  const constructorPointsMap = {};

  let fastestDriver = null;
  let bestLap = Infinity;
  classified.forEach((d) => {
    if (typeof d.bestLapTimeSec === 'number' && Number.isFinite(d.bestLapTimeSec) && d.bestLapTimeSec > 0) {
      if (d.bestLapTimeSec < bestLap) {
        bestLap = d.bestLapTimeSec;
        fastestDriver = d;
      }
    }
  });

  const classification = [...classified, ...dnfs].map((d, idx) => {
    const pos = d.dnf ? null : d.position ?? idx + 1;
    const totalPoints =
      awardPoints && !d.dnf && pos !== null && pos <= SPRINT_POINTS_TABLE.length
        ? SPRINT_POINTS_TABLE[pos - 1]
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
      isFastestLap: Boolean(fastestDriver && !d.dnf && d.id === fastestDriver.id),
      bestLapTimeSec: d.bestLapTimeSec ?? null,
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
        bonusAwarded: false,
      }
    : null;

  return {
    classification,
    fastestLap,
    constructorPointsMap,
  };
}

/**
 * Synchronously fast-forward a race (Sprint or GP) from startLap to totalLaps.
 */
export function fastForwardRaceToFinish({
  initialDrivers = [],
  startLap = 1,
  totalLaps = 53,
  weatherMode = 'Dry',
  initialTrackCondition = 'Dry',
  initialRainIntensityPct = 0,
  initialTrackWetnessPct = 0,
  regulations = {},
  characteristics = {},
  activeTeamsCount = 10,
  rivalries: _rivalries = {},
} = {}) {
  let drivers = initialDrivers.map((d) => ({ ...d }));
  let trackCondition = initialTrackCondition;
  let rainIntensityPct = initialRainIntensityPct;
  let trackWetnessPct = initialTrackWetnessPct;
  let debrisPct = 0;
  let debrisSector = null;
  let trackHazardLevel = 0;
  let raceExcitement = 78;
  const dramaHighlights = [];

  const gridHeat = getGridHeatModifier(activeTeamsCount);
  const start = Math.max(1, startLap);
  const end = Math.max(start, totalLaps);

  for (let lap = start; lap <= end; lap += 1) {
    const weatherStep = advanceDynamicWeather(
      weatherMode,
      trackCondition,
      lap,
      end,
      Math.random,
      {
        rainIntensityPct,
        trackWetnessPct,
      }
    );

    trackCondition = weatherStep.trackCondition;
    rainIntensityPct =
      weatherStep.rainIntensityPct ??
      (trackCondition === 'Wet' ? 75 : trackCondition === 'Damp' ? 30 : 0);
    trackWetnessPct =
      weatherStep.trackWetnessPct ??
      (trackCondition === 'Wet' ? 78 : trackCondition === 'Damp' ? 35 : 0);

    const mods = getSimulationModifiers(regulations, characteristics, trackCondition);
    const heatMods = {
      ...mods,
      overtakeVariance: (mods.overtakeVariance ?? 6.5) + gridHeat.overtakeVarianceBonus,
    };

    const prevPosMap = new Map(drivers.map((d) => [d.id, d.position]));
    const simStep = simulateRaceLap({
      drivers,
      lap,
      totalLaps: end,
      baseLapDuration: 74,
      trackCondition,
      safetyCar: 'Green Flag',
      mods: heatMods,
      regulations,
      trackHazardLevel,
      unnecessaryNeutralizationLaps: 0,
      raceExcitement,
      debrisPct,
      debrisSector,
      trackWetnessPct,
      rainIntensityPct,
      sessionMode: 'season',
    });

    drivers = simStep.drivers.map((d) => {
      if (d.dnf) return { ...d, positionDelta: 0 };
      const prevPos = prevPosMap.get(d.id) ?? d.position;
      return {
        ...d,
        positionDelta: prevPos - d.position,
      };
    });

    debrisPct = Math.max(0, (simStep.nextDebrisPct ?? 0) - 25);
    debrisSector = debrisPct >= 20 ? simStep.nextDebrisSector ?? null : null;
    trackHazardLevel = debrisPct >= 20 ? 1 : 0;
    raceExcitement = simStep.nextRaceExcitement ?? raceExcitement;

    if (simStep.mechanicalDnfs?.length > 0 && dramaHighlights.length < 6) {
      const m = simStep.mechanicalDnfs[0];
      dramaHighlights.push({
        id: `ff_mech_${lap}_${m.driverId}`,
        lap,
        category: 'DNF',
        title: `${m.driverName} Gagal Finis (${m.reason})`,
        detail: `Insiden mekanis pada Lap ${lap} saat simulasi cepat.`,
      });
    }
  }

  return {
    drivers,
    trackCondition,
    rainIntensityPct,
    trackWetnessPct,
    trackGripPct: getTrackGripPct({
      lap: end,
      totalLaps: end,
      trackWetnessPct,
      debrisPct: 0,
    }),
    lap: end,
    dramaHighlights,
  };
}
