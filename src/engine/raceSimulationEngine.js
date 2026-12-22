import { getRegulationPitWallCapabilities } from './teamPrincipalEngine.js';
import {
  evaluateTrackMatch,
  ensureTeamCarDesign,
  evaluateCarDesign,
} from './rdDesignEngine.js';
import {
  computeEffectiveDriverStats,
  rollDriverMicroIncident,
} from './driverDynamicsEngine.js';
import { computeTeamGreyAreaRaceProfile } from './greyAreaEngine.js';

export const MIN_TEAM_HOLD_RACES = 3;

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

/**
 * Compute race heat / intensity bonus based on active grid team count (10-12 teams).
 * Fewer active teams = tighter, hotter championship battles with higher incident & overtake drama.
 */
export function getGridHeatModifier(activeTeamCount = 10) {
  if (activeTeamCount <= 10) {
    return {
      level: 'super_hot',
      label: '🔥 SUPER PANAS (10 Tim)',
      incidentBonus: 0.12,
      overtakeVarianceBonus: 2.0,
      excitementBonus: 7,
      dramaChanceBonus: 0.14,
    };
  }
  if (activeTeamCount === 11) {
    return {
      level: 'hot',
      label: '⚡ PANAS (11 Tim)',
      incidentBonus: 0.06,
      overtakeVarianceBonus: 1.0,
      excitementBonus: 3,
      dramaChanceBonus: 0.07,
    };
  }
  return {
    level: 'standard',
    label: '🏁 STANDAR PENUH (12 Tim)',
    incidentBonus: 0,
    overtakeVarianceBonus: 0,
    excitementBonus: 0,
    dramaChanceBonus: 0,
  };
}

/**
 * Evaluate G3 anti-flip cooldown and fair resale valuation for player-owned franchises.
 */
export function getTeamResaleInfo(team, racesCompleted = 0, constructorStandings = []) {
  if (!team) {
    return { canSell: false, cooldownRemaining: 0, resalePrice: 0, standingBonusPct: 0 };
  }

  const racesHeld = Math.max(0, (racesCompleted || 0) - (team.purchasedAtRace ?? 0));
  const cooldownRemaining = team.isOwnedByPlayer
    ? Math.max(0, MIN_TEAM_HOLD_RACES - racesHeld)
    : 0;
  const canSell = Boolean(team.isOwnedByPlayer) && cooldownRemaining === 0;

  const standingIdx = constructorStandings.findIndex((c) => c.teamId === team.id);
  const standingEntry = standingIdx >= 0 ? constructorStandings[standingIdx] : null;
  let standingBonusPct = 0;
  if (standingEntry && standingEntry.points > 0) {
    if (standingIdx === 0) standingBonusPct = 8;
    else if (standingIdx === 1) standingBonusPct = 5;
    else if (standingIdx === 2) standingBonusPct = 3;
  }

  // Base 92% brokerage factor prevents risk-free instant buy/sell flipping profit
  const multiplier = 0.92 + standingBonusPct / 100;
  const resalePrice = Math.round(((team.valuation || 0) * multiplier) / 100_000) * 100_000;

  return {
    canSell,
    cooldownRemaining,
    resalePrice,
    standingBonusPct,
  };
}

/**
 * Resolve G3 official Red Flag finish distance tiers (<25%, 25-49%, >=50%).
 */
export function getRedFlagFinishRule(lap = 0, totalLaps = 15) {
  const ratio = totalLaps > 0 ? lap / totalLaps : 0;

  if (ratio < 0.25) {
    return {
      tier: 'aborted_under_25',
      label: 'Dihentikan Dini (<25% Jarak)',
      pointsMultiplier: 0,
      payoutMultiplier: 0,
      refundPenalty: 1_500_000,
      reputationDelta: -6,
      fansDelta: -25_000,
      allowFastestLapBonus: false,
    };
  }

  if (ratio < 0.5) {
    return {
      tier: 'half_distance',
      label: 'Setengah Poin (25%–49% Jarak)',
      pointsMultiplier: 0.5,
      payoutMultiplier: 0.5,
      refundPenalty: 0,
      reputationDelta: -1,
      fansDelta: 12_000,
      allowFastestLapBonus: false,
    };
  }

  return {
    tier: 'full_distance',
    label: 'Poin Penuh (>=50% Jarak)',
    pointsMultiplier: 1,
    payoutMultiplier: 1,
    refundPenalty: 0,
    reputationDelta: 2,
    fansDelta: 35_000,
    allowFastestLapBonus: true,
  };
}

/**
 * Map percentage-based track debris (0..100%) to discrete hazard severity tier (0..3).
 */
export function debrisPctToHazardLevel(debrisPct = 0) {
  const pct = clamp(Number(debrisPct) || 0, 0, 100);
  if (pct < 20) return 0;
  if (pct < 45) return 1;
  if (pct < 75) return 2;
  return 3;
}

/**
 * Compute live track surface grip percentage (28..99%) from rubbering-in, wetness, and debris.
 */
export function getTrackGripPct({
  lap = 1,
  totalLaps = 53,
  trackWetnessPct = 0,
  debrisPct = 0,
} = {}) {
  const baseDry = 84 + Math.min(14, (Math.max(1, lap) / Math.max(15, totalLaps)) * 18);
  const rawGrip = baseDry - (Number(trackWetnessPct) || 0) * 0.48 - (Number(debrisPct) || 0) * 0.18;
  return Math.round(clamp(rawGrip, 28, 99));
}

/**
 * Advance real-time track weather condition smoothly each lap,
 * returning both discrete condition and percentage-based rain & standing-water metrics.
 */
export function advanceDynamicWeather(
  weatherMode = 'Dry',
  currentCondition = 'Dry',
  lap = 1,
  totalLaps = 15,
  rng = Math.random,
  currentWeatherState = null
) {
  const prevWetness = Number(currentWeatherState?.trackWetnessPct ?? (currentCondition === 'Wet' ? 78 : currentCondition === 'Damp' ? 35 : 0));
  const prevRain = Number(currentWeatherState?.rainIntensityPct ?? (currentCondition === 'Wet' ? 75 : currentCondition === 'Damp' ? 28 : 0));

  if (weatherMode === 'Dry') {
    const nextWetness = Math.max(0, Math.round(prevWetness - 12));
    const nextCondition =
      nextWetness >= 55 ? 'Wet' : nextWetness >= 18 ? 'Damp' : 'Dry';
    const changed = nextCondition !== currentCondition;
    let transitionLog = null;
    if (changed) {
      transitionLog =
        nextCondition === 'Damp'
          ? 'Genangan air mulai surut! Lintasan berangsur mengering menuju kondisi Damp.'
          : 'Racing line sudah kering sempurna! Kondisi lintasan kembali ke Dry.';
    }
    return {
      trackCondition: nextCondition,
      forecast:
        nextCondition === 'Wet'
          ? 'Lintasan Masih Basah — Mulai Mengering'
          : nextCondition === 'Damp'
          ? 'Lintasan Lembab — Berangsur Kering'
          : 'Cerah Stabil',
      changed,
      transitionLog,
      rainIntensityPct: 0,
      trackWetnessPct: nextWetness,
    };
  }

  if (weatherMode === 'Wet') {
    const delta = Math.round((rng() * 2 - 1) * 10);
    const rainIntensityPct = Math.round(clamp((prevRain >= 55 ? prevRain : 74) + delta, 62, 95));
    const targetWet = Math.round(clamp(rainIntensityPct * 0.92 + 8, 68, 96));
    const trackWetnessPct = Math.round(clamp(prevWetness + (targetWet - prevWetness) * 0.45, 68, 96));
    return {
      trackCondition: 'Wet',
      forecast:
        rainIntensityPct >= 82
          ? 'Hujan Badai — Risiko Aquaplaning!'
          : 'Hujan Deras Berkelanjutan',
      changed: false,
      transitionLog: null,
      rainIntensityPct,
      trackWetnessPct,
    };
  }

  let nextCondition = currentCondition;
  const roll = rng();
  const probScale = totalLaps > 20 ? Math.min(1, 20 / totalLaps) : 1;

  if (currentCondition === 'Dry') {
    if (lap >= 2 && lap < totalLaps && roll < 0.24 * probScale) {
      nextCondition = 'Damp';
    }
  } else if (currentCondition === 'Damp') {
    if (roll < 0.4 * probScale) {
      nextCondition = 'Wet';
    } else if (roll > 1 - 0.28 * probScale) {
      nextCondition = 'Dry';
    }
  } else if (currentCondition === 'Wet') {
    if (roll < 0.3 * probScale) {
      nextCondition = 'Damp';
    }
  }

  const changed = nextCondition !== currentCondition;
  let rainIntensityPct = 0;
  let trackWetnessPct = 0;

  if (nextCondition === 'Dry') {
    rainIntensityPct = 0;
    trackWetnessPct = Math.round(clamp(prevWetness - 10, 0, 15));
  } else if (nextCondition === 'Damp') {
    const jitter = Math.round((rng() * 2 - 1) * 8);
    rainIntensityPct = Math.round(clamp((prevRain >= 15 && prevRain <= 50 ? prevRain : 30) + jitter, 20, 45));
    const targetWet = Math.round(clamp(rainIntensityPct * 1.15, 25, 52));
    trackWetnessPct = Math.round(clamp(prevWetness + (targetWet - prevWetness) * 0.5, 25, 52));
  } else {
    const jitter = Math.round((rng() * 2 - 1) * 9);
    rainIntensityPct = Math.round(clamp((prevRain >= 55 ? prevRain : 74) + jitter, 60, 92));
    const targetWet = Math.round(clamp(rainIntensityPct * 0.96 + 4, 60, 94));
    trackWetnessPct = Math.round(clamp(prevWetness + (targetWet - prevWetness) * 0.5, 60, 94));
  }

  const forecastMap = {
    Dry: lap >= totalLaps - 3 ? 'Cerah Hingga Finis' : 'Awan Gelap Terpantau di Radar',
    Damp: 'Gerimis & Lintasan Lembap',
    Wet:
      rainIntensityPct >= 82
        ? 'Hujan Badai — Risiko Aquaplaning!'
        : 'Hujan Deras Aktif di Seluruh Sektor',
  };

  let transitionLog = null;
  if (changed) {
    if (nextCondition === 'Damp' && currentCondition === 'Dry') {
      transitionLog = `CUACA DINAMIS: Gerimis mulai turun (${rainIntensityPct}% intensitas) membasahi beberapa tikungan!`;
    } else if (nextCondition === 'Wet') {
      transitionLog = `CUACA DINAMIS: Hujan deras turun (${rainIntensityPct}% • Genangan ${trackWetnessPct}%)! Seluruh tim bergegas menyiapkan ban Wet.`;
    } else if (nextCondition === 'Damp' && currentCondition === 'Wet') {
      transitionLog = `CUACA DINAMIS: Hujan mulai mereda (${rainIntensityPct}%), racing line perlahan mengering.`;
    } else if (nextCondition === 'Dry') {
      transitionLog = 'CUACA DINAMIS: Lintasan kembali kering — tim bersiap beralih ke ban Slick.';
    }
  }

  return {
    trackCondition: nextCondition,
    forecast: forecastMap[nextCondition] || 'Tidak Menentu',
    changed,
    transitionLog,
    rainIntensityPct,
    trackWetnessPct,
  };
}

/**
 * Pace delta (seconds per lap) from tyre compound vs track surface condition.
 */
export function getTyreCompoundPaceDelta(tyre, trackCondition) {
  if (trackCondition === 'Wet') {
    return tyre === 'Wet' ? -0.6 : 7.2;
  }
  if (trackCondition === 'Damp') {
    if (tyre === 'Wet') return -0.2;
    if (tyre === 'Soft') return 1.4;
    if (tyre === 'Medium') return 1.8;
    return 2.5;
  }
  // Dry
  if (tyre === 'Soft') return -0.9;
  if (tyre === 'Medium') return 0;
  if (tyre === 'Hard') return 0.7;
  return 5.8; // Wet tyre overheating on dry track
}

function chooseDryCompound(currentTyre, lapsRemaining, mustChangeCompound) {
  if (mustChangeCompound) {
    if (currentTyre === 'Soft') return lapsRemaining > 10 ? 'Hard' : 'Medium';
    if (currentTyre === 'Medium') return lapsRemaining <= 8 ? 'Soft' : 'Hard';
    if (currentTyre === 'Hard') return lapsRemaining <= 8 ? 'Soft' : 'Medium';
  }
  if (lapsRemaining <= 7) return 'Soft';
  if (lapsRemaining <= 14) return 'Medium';
  return 'Hard';
}

/**
 * Decide whether an AI team pits this lap and which tyre compound it fits.
 */
export function shouldDriverPit(
  driver,
  { lap, totalLaps, trackCondition, safetyCar, regulations }
) {
  const lapsRemaining = Math.max(0, totalLaps - lap);
  if (lapsRemaining < 1) {
    return { shouldPit: false, nextTyre: driver.tyre, reason: null };
  }

  if (trackCondition === 'Wet' && driver.tyre !== 'Wet') {
    return { shouldPit: true, nextTyre: 'Wet', reason: 'Ganti Ban Hujan' };
  }

  if (trackCondition === 'Dry' && driver.tyre === 'Wet') {
    return {
      shouldPit: true,
      nextTyre: chooseDryCompound(driver.tyre, lapsRemaining, false),
      reason: 'Kering — Kembali ke Slick',
    };
  }

  const isNeutralized = safetyCar === 'Safety Car' || safetyCar === 'Virtual Safety Car';
  const wearThreshold = isNeutralized ? 44 : 28;
  const mandatoryStops = regulations?.mandatoryPitStops ?? 1;
  const mustChangeCompound =
    mandatoryStops > 0 &&
    driver.pitStops === 0 &&
    regulations?.tireSupplierRule === 'Single Supplier (Pirelli-style)';

  if (driver.tyreWear <= wearThreshold && (lapsRemaining >= 2 || driver.tyreWear <= 20)) {
    const nextTyre =
      trackCondition === 'Wet'
        ? 'Wet'
        : chooseDryCompound(driver.tyre, lapsRemaining, mustChangeCompound);
    return {
      shouldPit: true,
      nextTyre,
      reason: isNeutralized ? 'Pit Strategis SC/VSC' : 'Keausan Ban Kritis',
    };
  }

  if (
    mandatoryStops >= 2 &&
    (driver.pitStops || 0) < mandatoryStops &&
    lapsRemaining <= 4 &&
    lapsRemaining >= 2
  ) {
    const nextTyre =
      trackCondition === 'Wet'
        ? 'Wet'
        : chooseDryCompound(driver.tyre, lapsRemaining, mustChangeCompound);
    return {
      shouldPit: true,
      nextTyre,
      reason: `Pit Wajib Regulasi (${mandatoryStops}x Pit)`,
    };
  }

  return { shouldPit: false, nextTyre: driver.tyre, reason: null };
}

/**
 * Simulate 1 complete race lap with cumulative race time, AI pit stops, dynamic weather impact,
 * and G3 debris hazard / neutralization tension consequences.
 */
export function simulateRaceLap({
  drivers = [],
  lap = 2,
  totalLaps = 15,
  baseLapDuration = 74,
  trackCondition = 'Dry',
  safetyCar = 'Green Flag',
  mods = {},
  regulations = {},
  trackHazardLevel = 0,
  unnecessaryNeutralizationLaps = 0,
  raceExcitement = 78,
  debrisPct = undefined,
  debrisSector = null,
  trackWetnessPct = undefined,
  rainIntensityPct: _rainIntensityPct = undefined,
  sessionMode = 'season',
  managedTeamId = null,
  teamOrder = 'free',
  circuit = null,
  rng = Math.random,
}) {
  const pitWallCaps = getRegulationPitWallCapabilities(regulations);
  const prevPositions = new Map(drivers.map((d) => [d.id, d.position || 99]));
  let runningCount = drivers.filter((d) => !d.dnf).length;

  const hasExplicitDebrisPct = typeof debrisPct === 'number' && Number.isFinite(debrisPct);
  const currentDebrisPct = hasExplicitDebrisPct
    ? clamp(Math.round(debrisPct), 0, 100)
    : trackHazardLevel >= 3
    ? 85
    : trackHazardLevel === 2
    ? 60
    : trackHazardLevel === 1
    ? 30
    : 0;

  let nextDebrisPct = currentDebrisPct;
  let nextDebrisSector = debrisSector;
  let nextHazardLevel = hasExplicitDebrisPct
    ? debrisPctToHazardLevel(currentDebrisPct)
    : trackHazardLevel;
  let hazardEvent = null;
  let integrityDelta = 0;
  let nextUnnecessaryNeutralizationLaps = unnecessaryNeutralizationLaps;
  let nextRaceExcitement = raceExcitement;

  const isGreen = safetyCar === 'Green Flag';
  const isNeutralized = safetyCar === 'Safety Car' || safetyCar === 'Virtual Safety Car';
  const isCaution =
    isNeutralized ||
    (typeof safetyCar === 'string' &&
      (safetyCar.startsWith('Yellow Flag') || safetyCar.startsWith('Double Yellow')));

  const minRunningForHazard = Math.min(12, Math.max(5, Math.floor(drivers.length * 0.45)));
  const minRunningForMechDnf = Math.min(14, Math.max(6, Math.floor(drivers.length * 0.5)));

  // G3: Ignored debris under Green Flag risks a secondary multi-car crash
  const secondaryVictimIds = new Set();
  const hasSignificantHazard = hasExplicitDebrisPct
    ? currentDebrisPct >= 20
    : trackHazardLevel >= 1;

  if (isGreen && hasSignificantHazard && runningCount > minRunningForHazard) {
    let crashProb = hasExplicitDebrisPct
      ? currentDebrisPct >= 50
        ? 0.55
        : 0.3
      : trackHazardLevel >= 2
      ? 0.55
      : 0.3;
    if (hasExplicitDebrisPct && sessionMode === 'test' && currentDebrisPct < 65) {
      crashProb = 0;
    }
    if (rng() < crashProb) {
      const candidates = drivers.filter((d) => !d.dnf && (d.position || 99) >= 3);
      if (candidates.length > 0) {
        const pick = candidates[Math.floor(rng() * candidates.length)];
        secondaryVictimIds.add(pick.id);
        nextDebrisPct = 0;
        nextDebrisSector = null;
        nextHazardLevel = 0;
        integrityDelta -= 5;
        nextRaceExcitement = clamp(nextRaceExcitement - 6, 10, 100);
        hazardEvent = {
          title: `KECELAKAAN LANJUTAN: ${pick.name} Terkena Puing Lintasan!`,
          decisionLog:
            'KONSEKUENSI RACE CONTROL: Puing insiden sebelumnya tidak segera dinetralisir dan memicu kecelakaan lanjutan (-5% Integritas Liga).',
        };
      }
    }
  } else if (isGreen && hasExplicitDebrisPct && currentDebrisPct < 8 && lap % 8 === 0) {
    nextDebrisPct = clamp(currentDebrisPct + 1, 0, 8);
    nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
  } else if (isCaution && (hasExplicitDebrisPct ? currentDebrisPct > 0 : trackHazardLevel > 0)) {
    if (!hasExplicitDebrisPct) {
      nextDebrisPct = 0;
      nextDebrisSector = null;
      nextHazardLevel = 0;
      integrityDelta += 1;
      hazardEvent = {
        title: 'MARSHAL CLEARANCE: Puing Lintasan Dibersihkan',
        decisionLog: `RACE DIRECTOR: Marshal berhasil membersihkan puing lintasan saat ${safetyCar} aktif (+1% Integritas Liga).`,
      };
    } else {
      let clearAmount = 30;
      if (safetyCar === 'Safety Car') {
        clearAmount = 70;
      } else if (safetyCar === 'Virtual Safety Car') {
        clearAmount = 45;
      } else if (
        debrisSector &&
        typeof safetyCar === 'string' &&
        safetyCar.includes(`Sector ${debrisSector}`)
      ) {
        clearAmount = 45;
      }
      nextDebrisPct = Math.max(0, currentDebrisPct - clearAmount);
      nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
      if (nextDebrisPct < 20) {
        nextDebrisSector = null;
      }
      if (currentDebrisPct >= 20 && nextDebrisPct < 20) {
        integrityDelta += 1;
        hazardEvent = {
          title: 'MARSHAL CLEARANCE: Puing Lintasan Dibersihkan',
          decisionLog: `RACE DIRECTOR: Marshal berhasil menurunkan serpihan lintasan menjadi ${nextDebrisPct}% saat ${safetyCar} aktif (+1% Integritas Liga).`,
        };
      }
    }
  }

  // G3: Over-neutralization without hazard or heavy rain drains fan excitement
  if (isNeutralized && trackHazardLevel === 0 && trackCondition !== 'Wet') {
    nextUnnecessaryNeutralizationLaps += 1;
    nextRaceExcitement = clamp(
      nextRaceExcitement - (safetyCar === 'Safety Car' ? 8 : 5),
      10,
      100
    );
  }

  const scSlowdown =
    safetyCar === 'Safety Car'
      ? 0.35
      : safetyCar === 'Virtual Safety Car'
      ? 0.62
      : 1.0;
  const scTimeMult =
    safetyCar === 'Safety Car'
      ? 1.65
      : safetyCar === 'Virtual Safety Car'
      ? 1.35
      : typeof safetyCar === 'string' && safetyCar.startsWith('Double Yellow')
      ? 1.22
      : typeof safetyCar === 'string' && safetyCar.startsWith('Yellow Flag')
      ? 1.12
      : 1.0;

  const pitEvents = [];
  const mechanicalDnfs = [];
  const heavyCrashes = [];
  const punctureEvents = [];
  const deployUsageByTeam = {};
  const lowRpmExposureByTeam = {};
  const mechReasons = [
    'Engine Blowout',
    'Hydraulics Failure',
    'Gearbox Seizure',
    'Brake Failure',
    'ERS Overheat',
  ];

  const updatedDrivers = drivers.map((d) => {
    if (d.dnf) {
      return { ...d, justPitted: false };
    }

    if (secondaryVictimIds.has(d.id)) {
      runningCount -= 1;
      return {
        ...d,
        dnf: true,
        dnfReason: 'Debris Collision',
        dnfLap: lap,
        justPitted: false,
      };
    }

    const paceMode = d.paceMode || 'balanced';
    const isLateRace = totalLaps > 0 && lap >= Math.ceil(totalLaps * 0.72);
    const isHighPressure =
      isLateRace && (d.position <= 5 || (typeof d.intervalSeconds === 'number' && d.intervalSeconds > 0 && d.intervalSeconds < 1.5));
    const isInDuel =
      typeof d.intervalSeconds === 'number' && d.intervalSeconds > 0 && d.intervalSeconds < 1.2;
    const isBehindTarget = (d.position || 10) > (d.gridPosition || 10) + 2;
    const effStats = computeEffectiveDriverStats(d, {
      sessionType: 'race',
      trackCondition,
      isHighPressure,
      isLateRace,
      isFirstLap: lap === 1,
      isInDuel,
      isBehindTarget,
    });
    const engMap = d.designModifiers?.systemTelemetry?.engineMap;
    const mapKey = paceMode === 'conserve' ? 'save' : paceMode === 'push' ? 'push' : 'balanced';
    const paceDeltaSec = engMap
      ? engMap[mapKey].lapDeltaSec
      : paceMode === 'push'
      ? -0.45
      : paceMode === 'conserve'
      ? 0.35
      : 0;
    const paceWearMult = engMap
      ? engMap[mapKey].wearMult
      : paceMode === 'push'
      ? 1.35
      : paceMode === 'conserve'
      ? 0.7
      : 1.0;
    const paceMechMult = engMap
      ? engMap[mapKey].mechMult
      : paceMode === 'push'
      ? 1.25
      : paceMode === 'conserve'
      ? 0.85
      : 1.0;

    const gaTeamSnap = d.designModifiers?.greyArea?.teamSnapshot || null;
    const deployActiveThisLap =
      (d.ersMode === 'deploy' && (d.ersCharge ?? 80) >= 10) ||
      paceMode === 'push' ||
      Boolean(d.p2pActive);
    const gaProfile = gaTeamSnap
      ? computeTeamGreyAreaRaceProfile(gaTeamSnap, {
          circuit,
          circuitProfile: d.designModifiers?.greyArea?.circuitProfile,
          trackCondition,
          tyreWear: d.tyreWear,
          isLap1: lap === 1,
          deployActive: deployActiveThisLap,
          paceMode,
          safetyCarActive: isNeutralized,
          driverSkill: effStats.effectiveSkill,
        })
      : null;

    if (gaProfile && d.teamId) {
      if (deployActiveThisLap && isGreen && gaProfile.engagedParts.some((p) => p.id === 'ga_super_capacitor')) {
        deployUsageByTeam[d.teamId] = (deployUsageByTeam[d.teamId] || 0) + 1;
      }
      if (gaProfile.lowRpmSignatureExposed) {
        lowRpmExposureByTeam[d.teamId] = (lowRpmExposureByTeam[d.teamId] || 0) + 1;
      }
    }

    const lengthScale = totalLaps > 20 ? Math.min(1, 20 / Math.max(15, totalLaps)) : 1;
    const modeScale = sessionMode === 'test' ? 0.6 : 1;

    if (isGreen && gaProfile && gaProfile.heavyCrashProbDelta > 0 && runningCount > minRunningForHazard) {
      const gaCrashProb = gaProfile.heavyCrashProbDelta * lengthScale * modeScale;
      if (rng() < gaCrashProb) {
        runningCount -= 1;
        const primaryCrash =
          gaProfile.crashReasons.reduce(
            (best, cur) => (!best || cur.weight > best.weight ? cur : best),
            null
          )?.reason || 'Grey Area Heavy Crash';
        heavyCrashes.push({
          driverId: d.id,
          driverName: d.name,
          teamId: d.teamId,
          teamName: d.teamName,
          teamColor: d.teamColor,
          position: d.position,
          reason: primaryCrash,
          lap,
        });
        nextDebrisPct = clamp(nextDebrisPct + 35, 0, 100);
        nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
        return {
          ...d,
          dnf: true,
          dnfReason: primaryCrash,
          dnfLap: lap,
          justPitted: false,
        };
      }
    }

    if (runningCount > minRunningForMechDnf && safetyCar !== 'Safety Car') {
      const baseDnfProb =
        (mods.mechanicalDnfChance ?? 0.008) *
        (1 - (d.reliability || 85) / 115) *
        lengthScale *
        modeScale *
        paceMechMult *
        (d.designModifiers?.mechDnfMult ?? 1);
      const gaMechBonus = gaProfile ? gaProfile.mechDnfProbDelta * lengthScale * modeScale : 0;
      const dnfProb = baseDnfProb + gaMechBonus;
      const mechRoll = rng();
      if (mechRoll < dnfProb) {
        runningCount -= 1;
        const gaTopDnf =
          gaProfile && gaProfile.dnfReasons.length > 0 && mechRoll >= baseDnfProb
            ? gaProfile.dnfReasons.reduce(
                (best, cur) => (!best || cur.weight > best.weight ? cur : best),
                null
              )?.reason
            : null;
        const reason = gaTopDnf || mechReasons[Math.floor(rng() * mechReasons.length)] || 'Mechanical Failure';
        mechanicalDnfs.push({
          driverId: d.id,
          driverName: d.name,
          teamId: d.teamId,
          teamName: d.teamName,
          teamColor: d.teamColor,
          position: d.position,
          reason,
        });
        return {
          ...d,
          dnf: true,
          dnfReason: reason,
          dnfLap: lap,
          justPitted: false,
        };
      }
    }

    const pitDecision = d.pitRequest
      ? { shouldPit: true, nextTyre: d.pitRequest, reason: 'Perintah Pit Wall (Box Now)' }
      : shouldDriverPit(d, {
          lap,
          totalLaps,
          trackCondition,
          safetyCar,
          regulations,
        });

    let activeTyre = d.tyre;
    let newWear = d.tyreWear;
    let pitStops = d.pitStops || 0;
    let pitLossSec = 0;
    let hadPuncture = false;

    if (pitDecision.shouldPit) {
      activeTyre = pitDecision.nextTyre;
      newWear = 100;
      pitStops += 1;
      const basePitLoss =
        safetyCar === 'Safety Car'
          ? 11.5
          : safetyCar === 'Virtual Safety Car'
          ? 14.0
          : 21.5;
      const botchedRoll = rng();
      const isBotchedPit = drivers.length >= 16 && botchedRoll > 0.92;
      const botchedDelaySec = isBotchedPit ? Number((6 + rng() * 5).toFixed(1)) : 0;
      pitLossSec = Math.max(8, basePitLoss + (mods.pitStopTimeDeltaSec || 0) + botchedDelaySec);
      pitEvents.push({
        lap,
        driverId: d.id,
        driverName: d.name,
        teamId: d.teamId,
        teamName: d.teamName,
        teamColor: d.teamColor,
        fromTyre: d.tyre,
        toTyre: activeTyre,
        reason: isBotchedPit ? 'Pit Stop Bermasalah (Wheel Gun)' : pitDecision.reason,
        pitLossSec,
        botchedPit: isBotchedPit,
        botchedDelaySec,
      });
    } else {
      const baseWearRate =
        d.tyre === 'Soft' ? 4.6 : d.tyre === 'Medium' ? 3.1 : d.tyre === 'Hard' ? 2.1 : 2.5;
      const traitWearMult = effStats.tyreWearMult ?? (d.trait === 'Tyre Whisperer' ? 0.88 : 1.0);
      const wearLoss =
        baseWearRate *
        scSlowdown *
        (mods.tyreWearMultiplier ?? 1) *
        traitWearMult *
        paceWearMult *
        (d.designModifiers?.tyreWearMult ?? 1) *
        (gaProfile?.tyreWearMult ?? 1);
      newWear = Math.max(12, Math.round(d.tyreWear - wearLoss));

      // Sudden puncture risk if running critically worn tyres or heavy track debris in green conditions
      const debrisPunctureBonus =
        hasExplicitDebrisPct && currentDebrisPct >= 20 ? 0.04 * (currentDebrisPct / 50) : 0;
      const punctureRisk = newWear <= 24 ? 0.16 + debrisPunctureBonus : debrisPunctureBonus * 0.5;
      if (isGreen && punctureRisk > 0 && rng() < punctureRisk && lapsRemainingCheck(lap, totalLaps)) {
        hadPuncture = true;
        activeTyre = trackCondition === 'Wet' ? 'Wet' : 'Medium';
        newWear = 100;
        pitStops += 1;
        pitLossSec = 27.5;
        punctureEvents.push({
          lap,
          driverId: d.id,
          driverName: d.name,
          teamId: d.teamId,
          teamName: d.teamName,
          teamColor: d.teamColor,
          position: d.position,
        });
        pitEvents.push({
          lap,
          driverId: d.id,
          driverName: d.name,
          teamId: d.teamId,
          teamName: d.teamName,
          teamColor: d.teamColor,
          fromTyre: d.tyre,
          toTyre: activeTyre,
          reason: 'Pit Darurat — Ban Pecah!',
          pitLossSec,
          botchedPit: false,
          botchedDelaySec: 0,
        });
      }
    }

    const hasExplicitWetness = typeof trackWetnessPct === 'number' && Number.isFinite(trackWetnessPct);
    const effectiveWetness = hasExplicitWetness
      ? clamp(trackWetnessPct, 0, 100)
      : trackCondition === 'Wet'
      ? 80
      : trackCondition === 'Damp'
      ? 38
      : 0;
    const rawConditionPenalty = hasExplicitWetness
      ? (effectiveWetness / 100) * 5.2 + (effectiveWetness >= 80 ? 1.4 : 0)
      : trackCondition === 'Wet'
      ? 4.5
      : trackCondition === 'Damp'
      ? 2.0
      : 0;
    const conditionPenalty = rawConditionPenalty * (effStats.conditionPenaltyMult ?? 1);
    const duelTraitDeltaSec = isInDuel
      ? -((effStats.overtakeBonus || 0) + (effStats.defendBonus || 0)) * 0.9
      : 0;
    const wetSkillOffset =
      trackCondition === 'Wet' || trackCondition === 'Damp'
        ? (80 - (effStats.effectiveWetSkill ?? d.wetSkill ?? 80)) * 0.04
        : 0;
    const cliffPenalty = newWear < 35 ? (35 - newWear) * 0.16 : 0;
    const compoundDelta = getTyreCompoundPaceDelta(activeTyre, trackCondition);
    const baselineEffSkill = d.effectiveSkill ?? d.skill ?? 80;
    const liveSkillShift = (effStats.effectiveSkill - baselineEffSkill) * (mods.driverWeight ?? 0.38);
    const effectivePace = (d.pace || 85) + liveSkillShift;
    const skillCarOffset = (88 - effectivePace) * 0.14;
    const traitAggroMult = effStats.varianceMult ?? (d.trait === 'Hothead' || d.trait === 'Aggressive' ? 1.1 : 1.0);
    const varianceSec = (rng() * 2 - 1) * ((mods.overtakeVariance ?? 6.5) * 0.12 * traitAggroMult);
    const microIncident =
      !pitDecision.shouldPit && !hadPuncture
        ? rollDriverMicroIncident(d, effStats, { isGreen, trackCondition, pushMode: paceMode }, rng)
        : null;
    const microIncidentSec = microIncident?.timeLossSec ?? 0;
    if (microIncident?.extraWear) {
      newWear = Math.max(12, newWear - microIncident.extraWear);
    }
    const nextPenaltySec = (d.penaltySeconds || 0) + (microIncident?.penaltySec ?? 0);

    let ersCharge = typeof d.ersCharge === 'number' ? d.ersCharge : 80;
    let ersDeltaSec = 0;
    if (pitWallCaps.ersEnabled && managedTeamId && d.teamId === managedTeamId) {
      const ersMode = d.ersMode || 'balanced';
      const ersMap = d.designModifiers?.systemTelemetry?.energyMap;
      const highPowerBonus = pitWallCaps.isHighPowerErs ? -0.2 : 0;
      if (ersMode === 'deploy' && ersCharge >= 10 && isGreen) {
        ersDeltaSec = ersMap
          ? Number((ersMap.deploy.lapDeltaSec + highPowerBonus).toFixed(2))
          : pitWallCaps.ersDeployBonusSec;
        const drain = ersMap
          ? Math.max(10, ersMap.deploy.batteryDrain + (pitWallCaps.isHighPowerErs ? 5 : 0))
          : pitWallCaps.ersDeployDrain;
        ersCharge = Math.max(0, ersCharge - drain);
      } else if (ersMode === 'harvest') {
        ersDeltaSec = ersMap ? ersMap.harvest.lapDeltaSec : pitWallCaps.ersHarvestPenaltySec;
        const gain = ersMap
          ? ersMap.harvest.batteryGain + (pitWallCaps.isHighPowerErs ? 5 : 0)
          : pitWallCaps.ersHarvestGain;
        ersCharge = Math.min(100, ersCharge + gain);
      } else {
        ersDeltaSec = ersMap ? ersMap.balanced.lapDeltaSec : 0;
        const gain = ersMap ? ersMap.balanced.batteryGain : 5;
        ersCharge = Math.min(100, ersCharge + gain);
      }
    }

    const p2pDeltaSec =
      pitWallCaps.pushToPassEnabled && d.p2pActive && isGreen ? -0.65 : 0;

    const gaPaceDeltaSec = gaProfile
      ? gaProfile.lapTimeDeltaSec + (lap === 1 ? gaProfile.lap1StartPenaltySec : 0)
      : 0;

    const rawGreenLap =
      (baseLapDuration || 74) * (mods.lapPaceMultiplier ?? 1) +
      skillCarOffset +
      wetSkillOffset +
      compoundDelta +
      conditionPenalty +
      cliffPenalty +
      paceDeltaSec +
      duelTraitDeltaSec +
      ersDeltaSec +
      p2pDeltaSec +
      gaPaceDeltaSec +
      microIncidentSec +
      varianceSec;

    const lapTimeSec = Number(
      Math.max(55, rawGreenLap * scTimeMult + pitLossSec).toFixed(2)
    );
    const totalRaceTimeSec = Number(((d.totalRaceTimeSec || 0) + lapTimeSec).toFixed(2));
    const isCleanFastLapCandidate = !pitDecision.shouldPit && !hadPuncture && isGreen;
    const bestLapTimeSec = isCleanFastLapCandidate
      ? d.bestLapTimeSec
        ? Math.min(d.bestLapTimeSec, lapTimeSec)
        : lapTimeSec
      : d.bestLapTimeSec ?? null;

    const lapScore = Number((120 - lapTimeSec).toFixed(2));

    return {
      ...d,
      tyre: activeTyre,
      tyreWear: newWear,
      pitStops,
      justPitted: pitDecision.shouldPit || hadPuncture,
      pitRequest: pitDecision.shouldPit ? null : d.pitRequest ?? null,
      penaltySeconds: nextPenaltySec,
      lastIncidentLabel: microIncident?.label ?? d.lastIncidentLabel ?? null,
      ersCharge,
      p2pActive: false,
      lastLapTimeSec: lapTimeSec,
      bestLapTimeSec,
      totalRaceTimeSec,
      lapScore,
      bestLapScore: Math.max(d.bestLapScore ?? 0, lapScore),
    };
  });

  // Sort running drivers by cumulative race time + stewards time penalties
  const running = updatedDrivers
    .filter((d) => !d.dnf)
    .sort(
      (a, b) =>
        (a.totalRaceTimeSec || 0) +
        (a.penaltySeconds || 0) -
        ((b.totalRaceTimeSec || 0) + (b.penaltySeconds || 0))
    );

  // Compress pack gaps authentically behind Safety Car while preserving cumulative order
  let bunchedRunning =
    safetyCar === 'Safety Car' && running.length > 0
      ? running.map((d, idx) => {
          const leaderEff = (running[0].totalRaceTimeSec || 0) + (running[0].penaltySeconds || 0);
          const curEff = (d.totalRaceTimeSec || 0) + (d.penaltySeconds || 0);
          const maxScEff = leaderEff + idx * 0.75;
          const compressedTotal =
            curEff > maxScEff
              ? Number((maxScEff - (d.penaltySeconds || 0)).toFixed(2))
              : d.totalRaceTimeSec;
          return { ...d, totalRaceTimeSec: compressedTotal };
        })
      : running;

  let swappedDrivers = false;
  if (managedTeamId && teamOrder === 'swap' && isGreen) {
    const teamIndices = [];
    bunchedRunning.forEach((d, idx) => {
      if (d.teamId === managedTeamId) teamIndices.push(idx);
    });
    if (teamIndices.length === 2) {
      const front = bunchedRunning[teamIndices[0]];
      const back = bunchedRunning[teamIndices[1]];
      const frontEff = (front.totalRaceTimeSec || 0) + (front.penaltySeconds || 0);
      const backEff = (back.totalRaceTimeSec || 0) + (back.penaltySeconds || 0);
      if (backEff - frontEff <= 2.5) {
        bunchedRunning = bunchedRunning
          .map((d) => {
            if (d.id === back.id) {
              return {
                ...d,
                totalRaceTimeSec: Number(
                  Math.max(0, frontEff - 0.15 - (d.penaltySeconds || 0)).toFixed(2)
                ),
              };
            }
            if (d.id === front.id) {
              return {
                ...d,
                totalRaceTimeSec: Number(
                  Math.max(0, frontEff + 0.15 - (d.penaltySeconds || 0)).toFixed(2)
                ),
              };
            }
            return d;
          })
          .sort(
            (a, b) =>
              (a.totalRaceTimeSec || 0) +
              (a.penaltySeconds || 0) -
              ((b.totalRaceTimeSec || 0) + (b.penaltySeconds || 0))
          );
        swappedDrivers = true;
      }
    }
  }

  const leaderEffTime =
    bunchedRunning.length > 0
      ? (bunchedRunning[0].totalRaceTimeSec || 0) + (bunchedRunning[0].penaltySeconds || 0)
      : 0;

  let overtakeCount = 0;
  const rankedRunning = bunchedRunning.map((d, idx) => {
    const newPos = idx + 1;
    const oldPos = prevPositions.get(d.id) || newPos;
    if (newPos < oldPos) overtakeCount += 1;

    const effTime = (d.totalRaceTimeSec || 0) + (d.penaltySeconds || 0);
    const prevEffTime =
      idx === 0
        ? effTime
        : (bunchedRunning[idx - 1].totalRaceTimeSec || 0) +
          (bunchedRunning[idx - 1].penaltySeconds || 0);

    return {
      ...d,
      position: newPos,
      gapToLeader: idx === 0 ? 0 : Number(Math.max(0.05, effTime - leaderEffTime).toFixed(2)),
      intervalSeconds: idx === 0 ? 0 : Number(Math.max(0.05, effTime - prevEffTime).toFixed(2)),
    };
  });

  if (isGreen) {
    const excitementBoost = overtakeCount >= 3 ? 4 : overtakeCount >= 1 ? 2 : 0;
    nextRaceExcitement = clamp(nextRaceExcitement + excitementBoost, 10, 100);
  }

  const dnfs = updatedDrivers.filter((d) => d.dnf);
  const effectiveFinalWetness =
    typeof trackWetnessPct === 'number' && Number.isFinite(trackWetnessPct)
      ? clamp(trackWetnessPct, 0, 100)
      : trackCondition === 'Wet'
      ? 80
      : trackCondition === 'Damp'
      ? 38
      : 0;
  const nextTrackGripPct = getTrackGripPct({
    lap,
    totalLaps,
    trackWetnessPct: effectiveFinalWetness,
    debrisPct: nextDebrisPct,
  });

  return {
    drivers: [...rankedRunning, ...dnfs],
    pitEvents,
    mechanicalDnfs,
    heavyCrashes,
    punctureEvents,
    hazardEvent,
    nextHazardLevel,
    nextDebrisPct,
    nextDebrisSector,
    nextTrackGripPct,
    nextUnnecessaryNeutralizationLaps,
    nextRaceExcitement,
    integrityDelta,
    overtakeCount,
    swappedDrivers,
    greyAreaLapTelemetry: {
      deployUsageByTeam,
      lowRpmExposureByTeam,
      safetyCarLap: isNeutralized ? 1 : 0,
    },
  };
}

function lapsRemainingCheck(lap, totalLaps) {
  return Math.max(0, totalLaps - lap) >= 1;
}

/**
 * Check whether a DNF driver's car can be repaired in pit lane during a Red Flag stoppage.
 * Fatal/mechanical blowouts and stale DNFs (>2 laps ago) cannot rejoin.
 */
export function isRepairableUnderRedFlag(driver, currentLap = null) {
  if (!driver || !driver.dnf) return false;
  if (
    typeof currentLap === 'number' &&
    typeof driver.dnfLap === 'number' &&
    currentLap - driver.dnfLap > 2
  ) {
    return false;
  }

  const reason = String(driver.dnfReason || '').toLowerCase();
  if (
    /heavy crash|engine|mesin|gearbox|hidrolik|hydraulic|brake|rem|ers|blowout|seizure|black flag|disqualif|fire|api/.test(
      reason
    )
  ) {
    return false;
  }

  return /lap 1|collision|debris|tabrak|senggol|wing|suspension|puncture|contact|spin|damage|kerusakan/.test(
    reason
  );
}

/**
 * Line up all running cars in tight Standing (0.35s) or Rolling SC (0.45s) formation
 * for a Red Flag restart, applying FIA free tyre changes and repairing eligible pit-lane cars.
 */
export function formatRedFlagRestartGrid(
  drivers = [],
  {
    restartFlag = 'Green Flag',
    trackCondition = 'Dry',
    lapsRemaining = 10,
    currentLap = null,
    allowRedFlagRepair = true,
  } = {}
) {
  const running = drivers
    .filter((d) => !d.dnf)
    .sort((a, b) => {
      const effA = (a.totalRaceTimeSec || 0) + (a.penaltySeconds || 0);
      const effB = (b.totalRaceTimeSec || 0) + (b.penaltySeconds || 0);
      if (effA !== effB) return effA - effB;
      return (a.position ?? 999) - (b.position ?? 999);
    });

  const allDnfs = drivers.filter((d) => d.dnf);
  const repaired = allowRedFlagRepair
    ? allDnfs
        .filter((d) => isRepairableUnderRedFlag(d, currentLap))
        .map((d) => ({
          ...d,
          dnf: false,
          dnfReason: '',
          repairedUnderRedFlag: true,
        }))
    : [];
  const stillDnf = allDnfs.filter((d) => !repaired.some((r) => r.id === d.id));

  const combinedRunning = [...running, ...repaired];
  if (combinedRunning.length === 0) return [...stillDnf];

  const spacing = restartFlag === 'Safety Car' ? 0.45 : 0.35;
  const leaderEff =
    (combinedRunning[0].totalRaceTimeSec || 0) + (combinedRunning[0].penaltySeconds || 0);
  const restartCompound =
    trackCondition === 'Wet'
      ? 'Wet'
      : lapsRemaining <= 8
      ? 'Soft'
      : lapsRemaining <= 18
      ? 'Medium'
      : 'Hard';

  const linedUpRunning = combinedRunning.map((d, idx) => {
    const targetEff = Number((leaderEff + idx * spacing).toFixed(2));
    const adjustedRaceTime = Number((targetEff - (d.penaltySeconds || 0)).toFixed(2));
    return {
      ...d,
      position: idx + 1,
      positionDelta: 0,
      totalRaceTimeSec: adjustedRaceTime,
      gapToLeader: Number((idx * spacing).toFixed(2)),
      intervalSeconds: idx === 0 ? 0 : spacing,
      justPitted: false,
      tyre: restartCompound,
      tyreWear: 100,
    };
  });

  return [...linedUpRunning, ...stillDnf];
}

function computeQualifyingLapSec({
  driver,
  carScore,
  mods,
  trackCondition,
  baseLapSec = 78,
  segmentOffset = 0,
}) {
  const eff = computeEffectiveDriverStats(driver, {
    sessionType: 'qualifying',
    trackCondition,
    isHighPressure: segmentOffset < 0,
  });
  const consistency = eff.effectiveConsistency;
  const wetSkill = eff.effectiveWetSkill;
  const effectiveSkill =
    trackCondition === 'Wet'
      ? eff.effectiveSkill * 0.55 + wetSkill * 0.45
      : trackCondition === 'Damp'
      ? eff.effectiveSkill * 0.78 + wetSkill * 0.22
      : eff.effectiveSkill;

  const varianceRange = Math.max(0.18, (105 - consistency) * 0.012) * (eff.varianceMult ?? 1);
  const randomDelta = (Math.random() * 2 - 1) * varianceRange;
  const paceScore =
    effectiveSkill * (mods?.driverWeight ?? 0.38) +
    carScore * (mods?.carWeight ?? 0.62);

  // Higher paceScore => faster lap time
  const skillDelta = (86 - paceScore) * 0.095;
  const rawLap = (baseLapSec + segmentOffset + skillDelta + randomDelta) * (mods?.lapPaceMultiplier ?? 1);
  return {
    timeSec: Number(Math.max(58, rawLap).toFixed(3)),
    paceScore,
  };
}

/**
 * Simulate a 3-stage Knockout Qualifying Session (Q1 -> Q2 -> Q3).
 * Returns ordered starting grid + pole sitter + per-segment lap times.
 */
export function simulateQualifyingSession({
  teams = [],
  regulations = {},
  _characteristics = {},
  circuit = null,
  weatherMode = 'Dry',
  mods = null,
} = {}) {
  const activeTeams = teams.filter((t) => t.licenseActive);
  const trackCondition =
    weatherMode === 'Wet'
      ? 'Wet'
      : weatherMode === 'Dynamic' && Math.random() < 0.35
      ? 'Damp'
      : 'Dry';

  const effectiveMods = mods || {
    driverWeight: regulations?.engineFormula === 'Spec-Series (100% Sama)' ? 0.65 : 0.38,
    carWeight: regulations?.engineFormula === 'Spec-Series (100% Sama)' ? 0.35 : 0.62,
    bopCompression:
      regulations?.balanceOfPerformance === 'Equalization'
        ? 0.55
        : regulations?.balanceOfPerformance?.includes('Success Ballast')
        ? 0.22
        : 0,
    lapPaceMultiplier: trackCondition === 'Wet' ? 1.12 : trackCondition === 'Damp' ? 1.05 : 1,
  };

  const teamScores = activeTeams.map((t) => {
    const base =
      ((t.performance?.engine ?? 80) + (t.performance?.aero ?? 80) + (t.performance?.chassis ?? 80)) / 3;
    const matchDelta = circuit ? evaluateTrackMatch(t, circuit, regulations).effectiveCarScoreDelta : 0;
    const sysRating =
      evaluateCarDesign(ensureTeamCarDesign(t), regulations).systemTelemetry?.systemRating ?? 80;
    const sysDelta = (sysRating - 80) * 0.03;
    return base + matchDelta + sysDelta;
  });
  const avgCarScore =
    teamScores.length > 0 ? teamScores.reduce((s, v) => s + v, 0) / teamScores.length : 82;

  const lengthKm = circuit?.lengthKm || 5.5;
  const baseLapSec = Math.max(66, Math.min(104, 62 + lengthKm * 3.1));

  // Q1: All drivers set a time
  const q1Entries = [];
  activeTeams.forEach((team, teamIdx) => {
    const rawCar = teamScores[teamIdx];
    const carScore = rawCar + (avgCarScore - rawCar) * (effectiveMods.bopCompression ?? 0);

    (team.drivers || []).forEach((driver) => {
      const gaQualiDelta =
        Array.isArray(team.installedGreyAreaParts) && team.installedGreyAreaParts.length > 0
          ? computeTeamGreyAreaRaceProfile(team, {
              circuit,
              trackCondition,
              isQuali: true,
              driverSkill: driver.skill ?? 80,
            }).qualiDeltaSec
          : 0;
      const { timeSec, paceScore } = computeQualifyingLapSec({
        driver,
        carScore,
        mods: effectiveMods,
        trackCondition,
        baseLapSec,
        segmentOffset: 0.45 + gaQualiDelta,
      });
      q1Entries.push({
        driverId: driver.id,
        name: driver.name,
        nationality: driver.nationality,
        driver,
        teamId: team.id,
        teamName: team.name,
        teamColor: team.color,
        carScore,
        paceScore,
        gaQualiDelta,
        q1TimeSec: timeSec,
        q2TimeSec: null,
        q3TimeSec: null,
        bestQualiTimeSec: timeSec,
        qualiSegment: 'Q1',
      });
    });
  });

  q1Entries.sort((a, b) => a.q1TimeSec - b.q1TimeSec);
  const totalDrivers = q1Entries.length;
  const q2CutCount = Math.min(16, Math.max(10, totalDrivers - 4));
  const q3CutCount = Math.min(10, totalDrivers);

  const q2Advancers = q1Entries.slice(0, q2CutCount);
  const q1Eliminated = q1Entries.slice(q2CutCount);

  // Q2: Top 16 (track rubbers in slightly, -0.25s faster)
  const q2Results = q2Advancers.map((entry) => {
    const { timeSec } = computeQualifyingLapSec({
      driver: entry.driver,
      carScore: entry.carScore,
      mods: effectiveMods,
      trackCondition,
      baseLapSec,
      segmentOffset: 0.15 + (entry.gaQualiDelta || 0),
    });
    return {
      ...entry,
      q2TimeSec: timeSec,
      bestQualiTimeSec: timeSec,
      qualiSegment: 'Q2',
    };
  });
  q2Results.sort((a, b) => a.q2TimeSec - b.q2TimeSec);

  const q3Advancers = q2Results.slice(0, q3CutCount);
  const q2Eliminated = q2Results.slice(q3CutCount);

  // Q3: Top 10 Shootout (fresh softs + peak grip, -0.35s faster)
  const q3Results = q3Advancers.map((entry) => {
    const { timeSec } = computeQualifyingLapSec({
      driver: entry.driver,
      carScore: entry.carScore,
      mods: effectiveMods,
      trackCondition,
      baseLapSec,
      segmentOffset: -0.2 + (entry.gaQualiDelta || 0),
    });
    return {
      ...entry,
      q3TimeSec: timeSec,
      bestQualiTimeSec: timeSec,
      qualiSegment: 'Q3',
    };
  });
  q3Results.sort((a, b) => a.q3TimeSec - b.q3TimeSec);

  const ordered = [...q3Results, ...q2Eliminated, ...q1Eliminated];
  const poleTimeSec = ordered[0]?.bestQualiTimeSec || baseLapSec;

  const grid = ordered.map((entry, idx) => {
    const { driver: _drv, ...clean } = entry;
    return {
      ...clean,
      gridPosition: idx + 1,
      gapToPoleSec: idx === 0 ? 0 : Number((entry.bestQualiTimeSec - poleTimeSec).toFixed(3)),
    };
  });

  return {
    circuitId: circuit?.id || null,
    circuitName: circuit?.name || 'Grand Prix',
    trackCondition,
    poleDriver: grid[0] || null,
    q2CutoffTimeSec: q2Results[q3CutCount - 1]?.q2TimeSec ?? null,
    q1CutoffTimeSec: q1Entries[q2CutCount - 1]?.q1TimeSec ?? null,
    grid,
  };
}

/**
 * Build Sprint starting grid from Qualifying grid, optionally reversing Top 10.
 */
export function buildSprintStartingGrid(qualifyingGrid = [], reverseGridSprints = false) {
  if (!Array.isArray(qualifyingGrid) || qualifyingGrid.length === 0) return [];
  if (!reverseGridSprints) {
    return qualifyingGrid.map((entry, idx) => ({
      ...entry,
      sprintGridPosition: idx + 1,
    }));
  }
  const top10 = qualifyingGrid.slice(0, 10).reverse();
  const rest = qualifyingGrid.slice(10);
  return [...top10, ...rest].map((entry, idx) => ({
    ...entry,
    sprintGridPosition: idx + 1,
  }));
}
