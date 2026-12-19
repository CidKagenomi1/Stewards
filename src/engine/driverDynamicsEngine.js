import { ensureDriverAttributes } from './driverAttributesEngine.js';
import {
  ensureDriverTraits,
  evaluateActiveTraitModifiers,
  evaluateTraitDiscovery,
} from './driverTraitsCatalog.js';

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

export const DRIVER_TRAITS = {
  Calm: {
    label: 'Calm',
    category: 'mental',
    description: 'Stabil di bawah tekanan dan minim kesalahan, namun kurang agresif saat menyalip.',
    pros: '+Konsistensi, +Tahan Tekanan, Varians Lap -10%',
    cons: 'Agresivitas overtake sedikit lebih rendah',
    consistencyBonus: 2.5,
    pressureBonus: 1.8,
    raceSkillDelta: -0.3,
    qualiSkillDelta: 0,
    wetBonus: 0,
    varianceMult: 0.9,
    incidentRiskMult: 0.72,
    tyreWearMult: 0.98,
    adaptabilityBonus: 1,
  },
  Aggressive: {
    label: 'Aggressive',
    category: 'racecraft',
    description: 'Cepat saat menyerang dan duel roda-ke-roda, namun lebih berisiko membuat kesalahan.',
    pros: '+0.9 Pace Balapan, Kuat dalam duel',
    cons: 'Varians +12%, Risiko insiden +25%',
    consistencyBonus: -1.0,
    pressureBonus: 0.2,
    raceSkillDelta: 0.9,
    qualiSkillDelta: 0.3,
    wetBonus: 0,
    varianceMult: 1.12,
    incidentRiskMult: 1.25,
    tyreWearMult: 1.04,
    adaptabilityBonus: 0,
  },
  Hothead: {
    label: 'Hothead',
    category: 'mental',
    description: 'Kecepatan mentah tinggi saat memimpin, tetapi mudah terpancing emosi dan choke di bawah tekanan.',
    pros: '+1.4 Pace Mentah saat kondisi normal',
    cons: 'Choke -2.5 di bawah tekanan, Risiko insiden +45%',
    consistencyBonus: -3.0,
    pressureBonus: -2.5,
    raceSkillDelta: 1.4,
    qualiSkillDelta: 0.8,
    wetBonus: -0.5,
    varianceMult: 1.22,
    incidentRiskMult: 1.45,
    tyreWearMult: 1.07,
    adaptabilityBonus: -1,
  },
  'Tyre Whisperer': {
    label: 'Tyre Whisperer',
    category: 'technique',
    description: 'Sangat halus menjaga temperatur dan keausan ban, tetapi sedikit kalah eksplosif di satu lap kualifikasi.',
    pros: 'Keausan Ban -12%, +1.2 Pace Stint Panjang',
    cons: '-0.6 Pace Kualifikasi',
    consistencyBonus: 1.5,
    pressureBonus: 0.5,
    raceSkillDelta: 0.6,
    qualiSkillDelta: -0.6,
    wetBonus: 0.5,
    varianceMult: 0.94,
    incidentRiskMult: 0.85,
    tyreWearMult: 0.88,
    adaptabilityBonus: 0,
  },
  Veteran: {
    label: 'Veteran',
    category: 'experience',
    description: 'Berpengalaman membaca balapan dan cepat beradaptasi dengan mobil baru.',
    pros: '+2.5 Konsistensi, +2.0 Tahan Tekanan, +2 Adaptasi',
    cons: 'Sedikit kalah eksplosif dibanding talenta muda',
    consistencyBonus: 2.5,
    pressureBonus: 2.0,
    raceSkillDelta: 0.4,
    qualiSkillDelta: -0.3,
    wetBonus: 1.0,
    varianceMult: 0.88,
    incidentRiskMult: 0.7,
    tyreWearMult: 0.96,
    adaptabilityBonus: 2,
  },
  Qualifier: {
    label: 'Qualifier',
    category: 'technique',
    description: 'Spesialis satu lap cepat di Q1–Q3, namun terkadang kesulitan menjaga ritme panjang di hari Minggu.',
    pros: '+2.5 Skill Efektif di Kualifikasi',
    cons: '-0.8 Pace Manajemen Stint Balapan',
    consistencyBonus: 0,
    pressureBonus: 0.5,
    raceSkillDelta: -0.8,
    qualiSkillDelta: 2.5,
    wetBonus: 0,
    varianceMult: 1.02,
    incidentRiskMult: 1.0,
    tyreWearMult: 1.03,
    adaptabilityBonus: 0,
  },
  'Rain Master': {
    label: 'Rain Master',
    category: 'weather',
    description: 'Merasa nyaman di lintasan basah dan licin, meski sedikit kurang optimal saat trek kering sempurna.',
    pros: '+4.5 Wet Skill saat Hujan/Lembap',
    cons: '-0.4 Pace di trek kering total',
    consistencyBonus: 0.5,
    pressureBonus: 0.8,
    raceSkillDelta: -0.4,
    qualiSkillDelta: -0.3,
    wetBonus: 4.5,
    varianceMult: 0.98,
    incidentRiskMult: 0.85,
    tyreWearMult: 0.99,
    adaptabilityBonus: 1,
  },
  Analytical: {
    label: 'Analytical',
    category: 'technique',
    description: 'Cepat memahami karakter mobil setelah upgrade R&D atau perubahan regulasi.',
    pros: '+3.0 Adaptasi Upgrade/Regulasi, +1.0 Konsistensi',
    cons: 'Kurang spontan saat duel mendadak',
    consistencyBonus: 1.0,
    pressureBonus: 0.8,
    raceSkillDelta: 0.2,
    qualiSkillDelta: 0.5,
    wetBonus: 0.3,
    varianceMult: 0.92,
    incidentRiskMult: 0.82,
    tyreWearMult: 0.97,
    adaptabilityBonus: 3,
  },
  Clutch: {
    label: 'Clutch',
    category: 'mental',
    description: 'Performa justru meningkat tajam saat tekanan memuncak di lap akhir atau perebutan gelar.',
    pros: '+2.6 Skill Efektif saat Tekanan Tinggi',
    cons: 'Terkadang lambat panas di sesi biasa',
    consistencyBonus: 0.5,
    pressureBonus: 2.6,
    raceSkillDelta: 0.2,
    qualiSkillDelta: 0.4,
    wetBonus: 0.5,
    varianceMult: 1.0,
    incidentRiskMult: 0.85,
    tyreWearMult: 1.0,
    adaptabilityBonus: 0,
  },
  'Raw Speed': {
    label: 'Raw Speed',
    category: 'rookie',
    description: 'Bakat mentah berkecepatan tinggi, tetapi belum matang secara konsistensi dan manajemen ban.',
    pros: '+1.6 Kecepatan Mentah',
    cons: '-3.0 Konsistensi, Risiko insiden +25%',
    consistencyBonus: -3.0,
    pressureBonus: -1.0,
    raceSkillDelta: 1.6,
    qualiSkillDelta: 1.2,
    wetBonus: -0.5,
    varianceMult: 1.18,
    incidentRiskMult: 1.25,
    tyreWearMult: 1.06,
    adaptabilityBonus: -1,
  },
  Inconsistent: {
    label: 'Inconsistent',
    category: 'mental',
    description: 'Bisa tampil brilian di satu seri lalu menghilang di seri berikutnya.',
    pros: 'Potensi spike performa tak terduga',
    cons: 'Varians +25%, -2.5 Konsistensi',
    consistencyBonus: -2.5,
    pressureBonus: -1.2,
    raceSkillDelta: 0,
    qualiSkillDelta: 0,
    wetBonus: 0,
    varianceMult: 1.25,
    incidentRiskMult: 1.2,
    tyreWearMult: 1.02,
    adaptabilityBonus: -1,
  },
  Frustrated: {
    label: 'Frustrated',
    category: 'mental',
    description: 'Kehilangan kepercayaan diri akibat situasi tim atau rentetan hasil buruk.',
    pros: 'Berusaha membuktikan diri di kualifikasi (+0.4)',
    cons: '-1.5 Pace Balapan, -2.5 Konsistensi, Risiko insiden +20%',
    consistencyBonus: -2.5,
    pressureBonus: -2.0,
    raceSkillDelta: -1.5,
    qualiSkillDelta: 0.4,
    wetBonus: -1.0,
    varianceMult: 1.15,
    incidentRiskMult: 1.2,
    tyreWearMult: 1.05,
    adaptabilityBonus: -2,
  },
};

export const TRAINING_PROGRAMS = {
  recovery: {
    id: 'recovery',
    name: 'Rest & Recovery',
    cost: 0,
    fatigueDelta: -22,
    moraleDelta: 4,
    xpTarget: null,
    xpAmount: 0,
    targetTrait: null,
    description: 'Pemulihan fisik dan mental penuh untuk menurunkan kelelahan dan memulihkan moral.',
  },
  sim_telemetry: {
    id: 'sim_telemetry',
    name: 'Simulator & Telemetry Lab',
    cost: 150_000,
    fatigueDelta: 7,
    moraleDelta: 1,
    xpTarget: 'adaptability',
    secondaryXpTarget: 'pace',
    xpAmount: 28,
    targetTrait: 'Analytical',
    description: 'Latihan korelasi simulator untuk mempercepat adaptasi upgrade dan membentuk karakter Analytical.',
  },
  tyre_endurance: {
    id: 'tyre_endurance',
    name: 'Tyre & Stint Management',
    cost: 120_000,
    fatigueDelta: 8,
    moraleDelta: 0,
    xpTarget: 'tyreManagement',
    secondaryXpTarget: 'consistency',
    xpAmount: 30,
    targetTrait: 'Tyre Whisperer',
    description: 'Simulasi long-run untuk mengasah manajemen ban dan mengarah ke karakter Tyre Whisperer.',
  },
  mental_coaching: {
    id: 'mental_coaching',
    name: 'Mental & Racecraft Coaching',
    cost: 140_000,
    fatigueDelta: 4,
    moraleDelta: 5,
    xpTarget: 'consistency',
    secondaryXpTarget: 'adaptability',
    xpAmount: 30,
    targetTrait: 'Calm',
    description: 'Pembinaan psikologis untuk meredam sifat Hothead/Frustrated menjadi Calm atau Clutch.',
  },
  wet_proving: {
    id: 'wet_proving',
    name: 'Wet Weather Proving Ground',
    cost: 160_000,
    fatigueDelta: 9,
    moraleDelta: 1,
    xpTarget: 'wetSkill',
    secondaryXpTarget: 'consistency',
    xpAmount: 32,
    targetTrait: 'Rain Master',
    description: 'Latihan khusus lintasan basah & visibilitas rendah menuju karakter Rain Master.',
  },
  physical_stamina: {
    id: 'physical_stamina',
    name: 'Physical & Reaction Drill',
    cost: 110_000,
    fatigueDelta: 6,
    moraleDelta: 2,
    xpTarget: 'pace',
    secondaryXpTarget: 'consistency',
    xpAmount: 26,
    targetTrait: 'Clutch',
    description: 'Latihan refleks start, stamina G-force, dan ketajaman satu lap.',
  },
};

export const ACADEMY_FOCUSES = {
  telemetry_sim: {
    id: 'telemetry_sim',
    name: 'Academy: Telemetry & Qualifying',
    xpTarget: 'pace',
    secondaryXpTarget: 'adaptability',
    xpAmount: 36,
    targetTrait: 'Qualifier',
    altTrait: 'Analytical',
  },
  tyre_conservation: {
    id: 'tyre_conservation',
    name: 'Academy: Endurance & Tyres',
    xpTarget: 'tyreManagement',
    secondaryXpTarget: 'consistency',
    xpAmount: 36,
    targetTrait: 'Tyre Whisperer',
    altTrait: 'Calm',
  },
  mental_discipline: {
    id: 'mental_discipline',
    name: 'Academy: Mental & Racecraft',
    xpTarget: 'consistency',
    secondaryXpTarget: 'pace',
    xpAmount: 38,
    targetTrait: 'Calm',
    altTrait: 'Clutch',
  },
  wet_mastery: {
    id: 'wet_mastery',
    name: 'Academy: All-Weather Mastery',
    xpTarget: 'wetSkill',
    secondaryXpTarget: 'adaptability',
    xpAmount: 38,
    targetTrait: 'Rain Master',
    altTrait: 'Analytical',
  },
};

export function getTraitMetadata(trait) {
  return DRIVER_TRAITS[trait] || DRIVER_TRAITS.Calm;
}

export function normalizeDriverDynamics(driver = {}) {
  const xpPool = {
    pace: 0,
    consistency: 0,
    wetSkill: 0,
    tyreManagement: 0,
    adaptability: 0,
    ...(driver.xpPool || {}),
  };

  return {
    ...driver,
    age: typeof driver.age === 'number' ? driver.age : 25,
    peakAge: typeof driver.peakAge === 'number' ? driver.peakAge : 28,
    developmentCurve: driver.developmentCurve || 'steady',
    form: clamp(typeof driver.form === 'number' ? driver.form : 0, -5, 5),
    fatigue: clamp(typeof driver.fatigue === 'number' ? driver.fatigue : 10, 0, 100),
    adaptability: clamp(typeof driver.adaptability === 'number' ? driver.adaptability : 80, 50, 99),
    tyreManagement: clamp(
      typeof driver.tyreManagement === 'number' ? driver.tyreManagement : driver.consistency ?? 80,
      50,
      99
    ),
    adaptationPenalty: clamp(
      typeof driver.adaptationPenalty === 'number' ? driver.adaptationPenalty : 0,
      0,
      5
    ),
    trackAffinities: driver.trackAffinities || {},
    trainingProgram: driver.trainingProgram || 'recovery',
    academyFocus: driver.academyFocus || 'mental_discipline',
    traitProgress: driver.traitProgress || { targetTrait: null, points: 0 },
    xpPool,
  };
}

function getCircuitCategory(circuit) {
  if (!circuit) return 'technical';
  const tags = `${circuit.type || ''} ${circuit.layout || ''} ${circuit.name || ''}`.toLowerCase();
  if (tags.includes('street') || tags.includes('monaco') || tags.includes('baku') || tags.includes('singapore')) {
    return 'street';
  }
  if (tags.includes('speed') || tags.includes('monza') || tags.includes('spa') || tags.includes('jeddah')) {
    return 'high_speed';
  }
  return 'technical';
}

/**
 * Computes effective race/qualifying stats from base skill + multi-factor dynamics.
 */
export function computeEffectiveDriverStats(driver, context = {}) {
  const norm = normalizeDriverDynamics(driver);
  const { attributes, ovr } = ensureDriverAttributes(norm);
  const traits = ensureDriverTraits(norm);
  const traitMeta = getTraitMetadata(norm.trait);
  const {
    sessionType = 'race',
    trackCondition = 'Dry',
    circuit = null,
    isHighPressure = false,
    isLateRace = false,
    isFirstLap = false,
    isInDuel = false,
    isBehindTarget = false,
    weekendJitter = 0,
  } = context;

  const baseSkill = ovr ?? norm.skill ?? 80;
  const formDelta = Number((norm.form * 0.65).toFixed(2));
  const moraleVal = typeof norm.morale === 'number' ? norm.morale : 75;
  const moraleDelta = Number(((moraleVal - 72) * 0.055).toFixed(2));
  const fatiguePenalty =
    norm.fatigue > 40
      ? Number((((norm.fatigue - 40) / 60) * (isLateRace ? 4.0 : 2.6)).toFixed(2))
      : 0;

  const circuitCat = getCircuitCategory(circuit);
  const rawAffinity = norm.trackAffinities?.[circuitCat] ?? 0;
  const trackAffinityDelta = clamp(rawAffinity, -3.5, 3.5);

  // Adaptability reduces the temporary penalty after upgrades/regulation changes
  const adaptMitigation = clamp((attributes.adaptability - 75) * 0.05, -0.8, 1.2);
  const adaptationPenalty = Math.max(0, Number((norm.adaptationPenalty - Math.max(0, adaptMitigation)).toFixed(2)));

  const hasMultiTraits = Array.isArray(norm.traits) && norm.traits.length > 0;
  const traitMods = hasMultiTraits
    ? evaluateActiveTraitModifiers(traits, {
        trackCondition,
        circuitCategory: circuitCat,
        isFirstLap,
        isHighPressure,
        isInDuel,
        isBehindTarget,
      })
    : null;

  const traitSessionDelta = traitMods
    ? Number((traitMods.paceMultDelta * 18).toFixed(2))
    : sessionType === 'qualifying'
    ? traitMeta.qualiSkillDelta
    : traitMeta.raceSkillDelta;
  const pressureDelta = traitMods
    ? 0
    : isHighPressure
    ? traitMeta.pressureBonus
    : 0;

  const totalDelta =
    formDelta +
    moraleDelta +
    trackAffinityDelta +
    traitSessionDelta +
    pressureDelta +
    weekendJitter -
    fatiguePenalty -
    adaptationPenalty;

  const effectiveSkill = clamp(Number((baseSkill + totalDelta).toFixed(2)), 45, 99);
  const effectiveConsistency = clamp(
    Math.round(attributes.consistency + (traitMods ? 0 : traitMeta.consistencyBonus) - fatiguePenalty * 1.4 + norm.form * 0.5),
    40,
    99
  );
  const effectiveWetSkill = clamp(
    Math.round(attributes.wetWeather + (trackCondition !== 'Dry' && !traitMods ? traitMeta.wetBonus : 0) + norm.form * 0.4),
    40,
    99
  );

  const fatigueIncidentMult = norm.fatigue > 55 ? 1 + (norm.fatigue - 55) * 0.012 : 1;
  const pressureIncidentMult = isHighPressure && !traitMods && traitMeta.pressureBonus < 0 ? 1.28 : 1;
  const baseIncidentMult = traitMods ? traitMods.incidentRiskMult : traitMeta.incidentRiskMult;
  const baseVarianceMult = traitMods ? traitMods.varianceMult : traitMeta.varianceMult;
  const baseTyreWearMult = traitMods ? traitMods.tyreWearMult : traitMeta.tyreWearMult;

  return {
    effectiveSkill,
    effectiveConsistency,
    effectiveWetSkill,
    effectiveTyreManagement: clamp(
      Math.round(attributes.tireManagement + (baseTyreWearMult < 1 ? 3 : 0)),
      40,
      99
    ),
    varianceMult: Number((baseVarianceMult * (norm.fatigue > 65 ? 1.1 : 1)).toFixed(2)),
    incidentRiskMult: Number(
      (baseIncidentMult * fatigueIncidentMult * pressureIncidentMult).toFixed(2)
    ),
    tyreWearMult: baseTyreWearMult,
    overtakeBonus: traitMods ? traitMods.overtakeBonus : 0,
    defendBonus: traitMods ? traitMods.defendBonus : 0,
    conditionPenaltyMult: traitMods ? traitMods.conditionPenaltyMult : 1,
    breakdown: {
      baseSkill,
      formDelta,
      moraleDelta,
      trackAffinityDelta,
      traitSessionDelta,
      pressureDelta,
      fatiguePenalty,
      adaptationPenalty,
      totalDelta: Number(totalDelta.toFixed(2)),
    },
  };
}

/**
 * Rolls non-DNF race micro-incidents (lock-ups, wide moments, track limits) so high-skill
 * drivers aren't immune to mistakes under fatigue, pressure, or aggressive traits.
 */
export function rollDriverMicroIncident(driver, effectiveStats, context = {}, rng = Math.random) {
  const { isGreen = true, trackCondition = 'Dry', pushMode = 'balanced' } = context;
  if (!isGreen) return null;

  const consistency = effectiveStats?.effectiveConsistency ?? driver.consistency ?? 82;
  const baseProb = Math.max(0.002, (102 - consistency) * 0.00055);
  const pushMult = pushMode === 'push' ? 1.45 : pushMode === 'conserve' ? 0.65 : 1.0;
  const wetMult = trackCondition === 'Wet' ? 1.35 : trackCondition === 'Damp' ? 1.18 : 1.0;
  const riskMult = effectiveStats?.incidentRiskMult ?? 1.0;

  const totalProb = clamp(baseProb * pushMult * wetMult * riskMult, 0.001, 0.065);
  if (rng() >= totalProb) return null;

  const roll = rng();
  if (roll < 0.45) {
    return {
      type: 'lock_up',
      label: 'Lock-up Rem',
      timeLossSec: Number((1.3 + rng() * 1.1).toFixed(2)),
      extraWear: 4,
      penaltySec: 0,
    };
  }
  if (roll < 0.85) {
    return {
      type: 'wide_moment',
      label: 'Melebar di Tikungan',
      timeLossSec: Number((0.8 + rng() * 0.9).toFixed(2)),
      extraWear: 1,
      penaltySec: 0,
    };
  }
  return {
    type: 'track_limits',
    label: 'Give-back Track Limits',
    timeLossSec: Number((1.5 + rng() * 0.8).toFixed(2)),
    extraWear: 0,
    penaltySec: 0,
  };
}

/**
 * Applies temporary adaptation penalty when a team installs a major R&D upgrade.
 */
export function applyUpgradeAdaptationToDrivers(drivers = [], upgradeMagnitude = 2) {
  if (!Array.isArray(drivers) || upgradeMagnitude <= 0) return drivers;
  return drivers.map((d) => {
    const norm = normalizeDriverDynamics(d);
    const traitMeta = getTraitMetadata(norm.trait);
    const effectiveAdapt = norm.adaptability + traitMeta.adaptabilityBonus * 4;
    const rawPenalty = effectiveAdapt >= 88 ? 0.5 : effectiveAdapt >= 78 ? 1.5 : 2.5;
    const scaled = Number(Math.min(4, (norm.adaptationPenalty || 0) + rawPenalty * (upgradeMagnitude / 2)).toFixed(1));
    return {
      ...norm,
      adaptationPenalty: scaled,
    };
  });
}

function getNextSoftenedTrait(currentTrait, targetTrait) {
  if (currentTrait === 'Frustrated') return 'Aggressive';
  if (currentTrait === 'Hothead' && (targetTrait === 'Calm' || targetTrait === 'Clutch')) {
    return 'Aggressive';
  }
  if (currentTrait === 'Aggressive' && targetTrait === 'Calm') return 'Calm';
  if (currentTrait === 'Raw Speed' || currentTrait === 'Inconsistent') return targetTrait;
  return targetTrait;
}

/**
 * Updates driver form, fatigue, XP progression, age curve, and trait evolution after a race.
 */
export function evaluatePostRaceDriverDynamics({
  driver,
  racePosition = 10,
  gridPosition = 10,
  teammatePosition = 10,
  dnf = false,
  dnfReason = null,
  teamOrderGiven = 'none',
  teammateTrait = null,
  isAcademyDriver = false,
  rng = Math.random,
} = {}) {
  const norm = normalizeDriverDynamics(driver);
  const events = [];

  // 1. Form update (-5 to +5)
  let formShift = 0;
  if (dnf) {
    formShift = dnfReason === 'Collision' || dnfReason === 'Driver Error' ? -2 : -1;
  } else {
    if (racePosition <= 3) formShift += 2;
    else if (racePosition <= 8) formShift += 1;
    else if (racePosition >= 16) formShift -= 1;

    if (gridPosition - racePosition >= 4) formShift += 1;
    if (teammatePosition && racePosition < teammatePosition) formShift += 1;
    else if (teammatePosition && racePosition - teammatePosition >= 5) formShift -= 1;
  }
  const nextForm = clamp(norm.form + formShift, -5, 5);

  // 2. Fatigue & Recovery from selected trainingProgram
  const program = TRAINING_PROGRAMS[norm.trainingProgram] || TRAINING_PROGRAMS.recovery;
  const raceFatigueLoad = dnf ? 8 : 13;
  const nextFatigue = clamp(norm.fatigue + raceFatigueLoad + program.fatigueDelta, 0, 100);
  const nextMorale = clamp(
    (typeof norm.morale === 'number' ? norm.morale : 75) +
      program.moraleDelta +
      (teamOrderGiven === 'give_way' ? -4 : 0),
    15,
    100
  );

  // 3. Decay car adaptation penalty after racing in it
  const nextAdaptationPenalty = Math.max(0, Number((norm.adaptationPenalty - 1.0).toFixed(1)));

  // 4. XP & Skill progression (Training + Academy + Age Curve)
  const xpPool = { ...norm.xpPool };
  let nextSkill = norm.skill ?? 80;
  let nextPace = norm.pace ?? nextSkill;
  let nextConsistency = norm.consistency ?? 82;
  let nextWetSkill = norm.wetSkill ?? 80;
  let nextTyreMgmt = norm.tyreManagement ?? 80;
  let nextAdaptability = norm.adaptability ?? 80;

  const ageFactor = norm.age <= 22 ? 1.35 : norm.age <= norm.peakAge ? 1.05 : 0.65;
  const academyCfg = isAcademyDriver ? ACADEMY_FOCUSES[norm.academyFocus] || ACADEMY_FOCUSES.mental_discipline : null;

  const primaryTarget = academyCfg ? academyCfg.xpTarget : program.xpTarget;
  const secondaryTarget = academyCfg ? academyCfg.secondaryXpTarget : program.secondaryXpTarget;
  const baseXp = academyCfg ? academyCfg.xpAmount : program.xpAmount;

  if (primaryTarget && baseXp > 0) {
    const gained = Math.round(baseXp * ageFactor * (dnf ? 0.6 : 1.0));
    xpPool[primaryTarget] = (xpPool[primaryTarget] || 0) + gained;
  }
  if (secondaryTarget && baseXp > 0) {
    xpPool[secondaryTarget] = (xpPool[secondaryTarget] || 0) + Math.round(baseXp * 0.45 * ageFactor);
  }

  // Race experience bonus for young drivers finishing clean races
  if (!dnf && norm.age <= 24) {
    xpPool.consistency = (xpPool.consistency || 0) + 12;
  }

  const statMax = isAcademyDriver ? 92 : 98;
  const applyStatLevelUp = (key, currentVal, label) => {
    if ((xpPool[key] || 0) >= 100 && currentVal < statMax) {
      xpPool[key] -= 100;
      events.push({ type: 'stat_up', driverId: norm.id, driverName: norm.name, stat: key, label });
      return currentVal + 1;
    }
    return currentVal;
  };

  const prevPace = nextPace;
  nextPace = applyStatLevelUp('pace', nextPace, 'Pace');
  nextConsistency = applyStatLevelUp('consistency', nextConsistency, 'Consistency');
  nextWetSkill = applyStatLevelUp('wetSkill', nextWetSkill, 'Wet Skill');
  nextTyreMgmt = applyStatLevelUp('tyreManagement', nextTyreMgmt, 'Tyre Management');
  nextAdaptability = applyStatLevelUp('adaptability', nextAdaptability, 'Adaptability');

  // Recompute overall skill gently if sub-stats improved or veteran declines
  if (nextPace > prevPace || (events.length >= 2 && nextSkill < statMax)) {
    nextSkill = clamp(nextSkill + 1, 55, statMax);
    events.push({ type: 'skill_up', driverId: norm.id, driverName: norm.name, newSkill: nextSkill });
  } else if (norm.age >= norm.peakAge + 5 && nextSkill > 72 && rng() < 0.08) {
    nextSkill -= 1;
    events.push({ type: 'age_decline', driverId: norm.id, driverName: norm.name, newSkill: nextSkill });
  }

  // 5. Trait Discovery (when using new multi-trait system) or legacy trait evolution fallback
  const hasMultiTraits = Array.isArray(norm.traits) && norm.traits.length > 0;
  let nextTraits = norm.traits;
  let nextDiscoveryStats = norm.academyStatus?.discoveryStats;
  let nextTrait = norm.trait || 'Calm';
  let traitProgress = { ...(norm.traitProgress || { targetTrait: null, points: 0 }) };

  if (hasMultiTraits) {
    const disc = evaluateTraitDiscovery(norm, {
      sessionsCompleted: 1,
      cleanRaces: dnf ? 0 : 1,
      overtakes: gridPosition > racePosition ? Math.max(0, gridPosition - racePosition) : 0,
      incidents: dnf ? 1 : 0,
    });
    nextTraits = disc.updatedTraits;
    nextDiscoveryStats = disc.discoveryStats;
  } else if (nextMorale < 38 && nextTrait !== 'Frustrated' && nextTrait !== 'Hothead' && rng() < 0.35) {
    const oldTrait = nextTrait;
    nextTrait = 'Frustrated';
    traitProgress = { targetTrait: null, points: 0 };
    events.push({
      type: 'trait_shift',
      driverId: norm.id,
      driverName: norm.name,
      fromTrait: oldTrait,
      toTrait: nextTrait,
      reason: 'Moral rendah & tekanan tim',
    });
  } else {
    const desiredTrait = academyCfg ? academyCfg.targetTrait : program.targetTrait;
    if (desiredTrait && desiredTrait !== nextTrait) {
      let progressGain = academyCfg ? 32 : 22;
      if (norm.age <= 23 && (teammateTrait === 'Veteran' || teammateTrait === 'Calm') && desiredTrait === 'Calm') {
        progressGain += 12;
      }

      if (traitProgress.targetTrait !== desiredTrait) {
        traitProgress = { targetTrait: desiredTrait, points: progressGain };
      } else {
        traitProgress.points = (traitProgress.points || 0) + progressGain;
      }

      if (traitProgress.points >= 100) {
        const oldTrait = nextTrait;
        nextTrait = getNextSoftenedTrait(oldTrait, desiredTrait);
        traitProgress = { targetTrait: nextTrait === desiredTrait ? null : desiredTrait, points: 0 };
        if (nextTrait !== oldTrait) {
          events.push({
            type: 'trait_shift',
            driverId: norm.id,
            driverName: norm.name,
            fromTrait: oldTrait,
            toTrait: nextTrait,
            reason: academyCfg ? academyCfg.name : program.name,
          });
        }
      }
    }
  }

  // Track affinity micro-improvement when finishing well
  const nextAffinities = { ...(norm.trackAffinities || {}) };
  if (!dnf && racePosition <= 6 && rng() < 0.25) {
    const cats = ['street', 'high_speed', 'technical'];
    const picked = cats[Math.floor(rng() * cats.length)];
    nextAffinities[picked] = clamp((nextAffinities[picked] || 0) + 0.5, -3, 3);
  }

  return {
    updatedDriver: {
      ...norm,
      skill: nextSkill,
      pace: nextPace,
      consistency: nextConsistency,
      wetSkill: nextWetSkill,
      tyreManagement: nextTyreMgmt,
      adaptability: nextAdaptability,
      form: nextForm,
      fatigue: nextFatigue,
      morale: nextMorale,
      adaptationPenalty: nextAdaptationPenalty,
      trait: nextTrait,
      ...(nextTraits ? { traits: nextTraits } : {}),
      ...(nextDiscoveryStats && norm.academyStatus
        ? { academyStatus: { ...norm.academyStatus, discoveryStats: nextDiscoveryStats } }
        : {}),
      traitProgress,
      xpPool,
      trackAffinities: nextAffinities,
    },
    events,
  };
}
