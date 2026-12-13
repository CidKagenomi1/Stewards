/**
 * Pure R&D car design breakdown, FIA allowance calculation, and Grey Area evaluation engine.
 * Standalone module with no store dependencies.
 */

export const MIN_DESIGN_LEVEL = 40;
export const MAX_DESIGN_LEVEL = 105;
export const MAX_DOMINANT_STAT = 99;
export const MAX_RD_DURATION_RACES = 5;
export const PRIVATEER_MAX_RD_DELTA = 2;

export const DESIGN_RD_BASE_COST_PER_PT = {
  aero: 2_600_000,
  chassis: 2_600_000,
  reliability: 2_400_000,
  engine: 3_200_000,
  system: 2_500_000,
};

export const PHILOSOPHY_RETOOL_COSTS = {
  airflowMode: 4_500_000,
  sidepodDesign: 5_500_000,
};

export const GREY_AREA_EXCESS_SURCHARGE_PER_PT = 1_800_000;
export const RD_DETUNE_COST_PER_COMPONENT = 1_500_000;
export const RD_DETUNE_MAX_COST = 4_500_000;

export const DURATION_CORRELATION_RATES = {
  1: 0.92,
  2: 0.85,
  3: 0.78,
  4: 0.7,
  5: 0.62,
};

const VALID_DEPARTMENTS = new Set(['aero', 'chassis', 'engine', 'reliability', 'system']);
const DEPT_DISPLAY_NAMES = {
  aero: 'Aero',
  chassis: 'Sasis',
  engine: 'Mesin',
  reliability: 'Reliabilitas',
  system: 'Sistem ECU',
};

export const AIRFLOW_MODES = {
  inwash: {
    id: 'inwash',
    label: 'Inwash (Aliran Dalam)',
    desc: 'Mengarahkan aliran udara ke dalam bodi dan lantai. Stabil, minim dirty air, serta lebih ramah batas regulasi FIA.',
    dirtyAirFactor: 0.85,
    downforceMultiplier: 0.99,
    legalityOffset: 2,
  },
  outwash: {
    id: 'outwash',
    label: 'Outwash (Aliran Keluar)',
    desc: 'Mendorong udara kotor keluar roda depan demi puncak downforce lebih tinggi, tetapi lebih ketat diawasi scrutineering.',
    dirtyAirFactor: 1.25,
    downforceMultiplier: 1.02,
    legalityOffset: -3,
  },
};

export const SIDEPOD_DESIGNS = {
  downwash: {
    id: 'downwash',
    label: 'Downwash (All-Rounder)',
    desc: 'Aliran menurun seimbang menuju beam wing dan diffuser. Stabil di berbagai karakter sirkuit tanpa penalti kepatuhan.',
    aeroBonus: 0,
    chassisBonus: 0,
    coolingDelta: 0,
    dragDelta: 0,
    legalityOffset: 0,
  },
  inwash_bathtub: {
    id: 'inwash_bathtub',
    label: 'Inwash Bathtub (Traksi & Pendinginan)',
    desc: 'Saluran cekung bagian atas menjaga efisiensi pendinginan mesin dan traksi sasis, sedikit mengorbankan drag lurus.',
    aeroBonus: -1,
    chassisBonus: 1,
    coolingDelta: 4,
    dragDelta: 1,
    legalityOffset: 1,
  },
  zeropod: {
    id: 'zeropod',
    label: 'Zeropod (Ultra-Low Drag)',
    desc: 'Bodi ultra-ramping memaksimalkan efisiensi aero di trek lurus, namun pendinginan sempit dan rentan batas legalitas.',
    aeroBonus: 2,
    chassisBonus: 0,
    coolingDelta: -4,
    dragDelta: -3,
    legalityOffset: -3,
  },
  aggressive_undercut: {
    id: 'aggressive_undercut',
    label: 'Aggressive Undercut (Floor Seal)',
    desc: 'Celah bawah sidepod ekstrem menyegel lantai mobil untuk grip tikungan cepat, dengan tuntutan pengemasan ketat.',
    aeroBonus: 1,
    chassisBonus: 2,
    coolingDelta: -2,
    dragDelta: 0,
    legalityOffset: -2,
  },
};

export const RD_SUBSYSTEMS = [
  {
    id: 'frontWingAngle',
    department: 'aero',
    label: 'Sudut Sayap Depan',
    shortLabel: 'Sayap Depan',
    loopholeLabel: 'Flexi Front Wing / Over-Spec Wing Angle',
  },
  {
    id: 'rearWingAngle',
    department: 'aero',
    label: 'Sudut Sayap Belakang',
    shortLabel: 'Sayap Belakang',
    loopholeLabel: 'Flexi Rear Wing / Mini-DRS Slot Gap',
  },
  {
    id: 'chassisAirflow',
    department: 'chassis',
    label: 'Airflow Sasis (Inwash/Outwash)',
    shortLabel: 'Airflow Sasis',
    loopholeLabel: 'Illegal Outwash Vortex / Bargeboard Bypass',
  },
  {
    id: 'rideHeight',
    department: 'chassis',
    label: 'Ride Height (Ground Clearance)',
    shortLabel: 'Ride Height',
    loopholeLabel: 'Sub-Minimum Ride Height / Bib Stiffness Trick',
  },
  {
    id: 'sidepod',
    department: 'chassis',
    label: 'Bentuk Desain Sidepod',
    shortLabel: 'Sidepod',
    loopholeLabel: 'Non-Compliant Sidepod Cooling & Impact Structure',
  },
  {
    id: 'intakeSize',
    department: 'engine',
    label: 'Intake Size (Airbox Plenum)',
    shortLabel: 'Intake',
    loopholeLabel: 'Variable Geometry Intake Plenum Bypass',
  },
  {
    id: 'turboSize',
    department: 'engine',
    label: 'Turbo Size (Compressor)',
    shortLabel: 'Turbo',
    loopholeLabel: 'Over-Boost Turbo Pressure / Waste-Gate Trick',
  },
  {
    id: 'exhaustHeader',
    department: 'engine',
    label: 'Header Exhaust (Inconel)',
    shortLabel: 'Header Exhaust',
    loopholeLabel: 'Blown Exhaust Routing / Thin-Wall Bypass',
  },
  {
    id: 'coolingDurability',
    department: 'reliability',
    label: 'Pendinginan & Ketahanan',
    shortLabel: 'Pendinginan',
    loopholeLabel: 'Party Mode ECU / Thermal Bypass',
  },
  {
    id: 'engineMapping',
    department: 'system',
    label: 'ECU Engine Mapping (Push/Balance/Save)',
    shortLabel: 'Engine Mapping',
    loopholeLabel: 'Illegal Party Mode / Over-Fuel ECU Map',
  },
  {
    id: 'energyMapping',
    department: 'system',
    label: 'ERS Energy Mapping (Harvest/Balance/Deploy)',
    shortLabel: 'Energy Mapping',
    loopholeLabel: 'ERS MGU-K Over-Deploy / Harvest Bypass',
  },
];

/**
 * Determine whether ERS/Hybrid Energy Mapping R&D is permitted under current FIA rules.
 */
export function isErsAllowedByRegulations(regulations = {}) {
  const layout = String(regulations.engineLayout || '');
  const formula = String(regulations.engineFormula || '');
  const isElectric = layout === 'Electric' || formula.includes('Electric');
  if (isElectric) return true;
  const ersRule = String(regulations.ersHybridSystem || '');
  if (ersRule.includes('Dilarang')) return false;
  return true;
}

/**
 * Determine whether Turbo Size R&D is permitted under current FIA engine aspiration rules.
 */
export function isTurboAllowedByRegulations(regulations = {}) {
  const layout = String(regulations.engineLayout || '');
  const aspiration = String(regulations.engineAspiration || '');
  const formula = String(regulations.engineFormula || '');

  if (layout === 'Electric' || aspiration === 'Electric' || formula.includes('Electric')) {
    return false;
  }
  if (
    aspiration === 'Naturally Aspirated' ||
    (!aspiration && formula.includes('Naturally Aspirated'))
  ) {
    return false;
  }
  return true;
}

const STRICTNESS_DETECTION_BASE = {
  Lenient: 0.08,
  Balanced: 0.14,
  Strict: 0.22,
  'Zero-Tolerance': 0.34,
};

function clampNumber(value, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, num));
}

function clampInt(value, min, max) {
  return Math.round(clampNumber(value, min, max));
}

function getSubsystemLevel(design, subId) {
  switch (subId) {
    case 'frontWingAngle':
      return design.aero.frontWingAngle;
    case 'rearWingAngle':
      return design.aero.rearWingAngle;
    case 'chassisAirflow':
      return design.chassis.airflowLevel;
    case 'rideHeight':
      return design.chassis.rideHeight;
    case 'sidepod':
      return design.chassis.sidepodLevel;
    case 'intakeSize':
      return design.engine.intakeSize;
    case 'turboSize':
      return design.engine.turboSize;
    case 'exhaustHeader':
      return design.engine.exhaustHeader;
    case 'powerUnit':
      return design.engine.intakeSize;
    case 'coolingDurability':
      return design.reliability.coolingDurability;
    case 'engineMapping':
      return design.system.engineMapping;
    case 'energyMapping':
      return design.system.energyMapping;
    default:
      return MIN_DESIGN_LEVEL;
  }
}

function setSubsystemLevel(design, subId, nextLevel) {
  const clamped = clampInt(nextLevel, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL);
  switch (subId) {
    case 'frontWingAngle':
      design.aero.frontWingAngle = clamped;
      break;
    case 'rearWingAngle':
      design.aero.rearWingAngle = clamped;
      break;
    case 'chassisAirflow':
      design.chassis.airflowLevel = clamped;
      break;
    case 'rideHeight':
      design.chassis.rideHeight = clamped;
      break;
    case 'sidepod':
      design.chassis.sidepodLevel = clamped;
      break;
    case 'intakeSize':
      design.engine.intakeSize = clamped;
      break;
    case 'turboSize':
      design.engine.turboSize = clamped;
      break;
    case 'exhaustHeader':
      design.engine.exhaustHeader = clamped;
      break;
    case 'powerUnit':
      design.engine.intakeSize = clamped;
      design.engine.turboSize = clamped;
      design.engine.exhaustHeader = clamped;
      break;
    case 'coolingDurability':
      design.reliability.coolingDurability = clamped;
      break;
    case 'engineMapping':
      design.system.engineMapping = clamped;
      break;
    case 'energyMapping':
      design.system.energyMapping = clamped;
      break;
    default:
      break;
  }
}

/**
 * Compute dynamic FIA technical design allowances per sub-component from active regulations.
 */
export function getRegulationDesignAllowances(regulations = {}) {
  const flexiMm = regulations.flexiWingToleranceMm ?? 8;
  const activeWings = String(regulations.aeroActiveWings || '');
  const aeroConcept = String(regulations.aeroConcept || '');
  const strictness = regulations.scrutineeringStrictness || 'Strict';
  const weightKg = regulations.minCarWeightKg ?? 798;
  const engineLayout = regulations.engineLayout || '';
  const engineAspiration = String(regulations.engineAspiration || '');
  const engineFormula = String(regulations.engineFormula || '');
  const exhaustRule = String(regulations.exhaustRule || '');
  const fuelFlow = regulations.fuelFlowLimitKgH ?? 105;
  const rpmLimit = String(regulations.rpmLimit || '');
  const isElectric = engineLayout === 'Electric' || engineFormula.includes('Electric');

  let wingAllowance = 90;
  if (flexiMm >= 14) wingAllowance += 4;
  else if (flexiMm <= 5) wingAllowance -= 3;
  if (activeWings.includes('Active')) wingAllowance += 4;
  else if (activeWings.includes('Statis')) wingAllowance -= 2;
  wingAllowance = clampInt(wingAllowance, 82, 98);

  let airflowAllowance = 90;
  if (aeroConcept.includes('Open Aero')) airflowAllowance += 5;
  else if (aeroConcept.includes('Ground Effect')) airflowAllowance -= 1;
  if (strictness === 'Zero-Tolerance') airflowAllowance -= 2;
  else if (strictness === 'Lenient') airflowAllowance += 3;
  airflowAllowance = clampInt(airflowAllowance, 82, 98);

  let rideHeightAllowance = 90;
  if (regulations.activeSuspensionAllowed) rideHeightAllowance += 5;
  if (aeroConcept.includes('Fan Car')) rideHeightAllowance += 4;
  else if (aeroConcept.includes('Ground Effect')) rideHeightAllowance -= 1;
  rideHeightAllowance = clampInt(rideHeightAllowance, 82, 98);

  let sidepodAllowance = 90;
  if (weightKg < 720) sidepodAllowance += 3;
  else if (weightKg >= 820) sidepodAllowance -= 2;
  sidepodAllowance = clampInt(sidepodAllowance, 82, 98);

  let powerUnitAllowance = 91;
  if (engineLayout === 'Open' || isElectric) powerUnitAllowance += 4;
  if (!isElectric) {
    if (fuelFlow <= 0 || fuelFlow >= 120) powerUnitAllowance += 3;
    else if (fuelFlow <= 95) powerUnitAllowance -= 2;
    if (rpmLimit.includes('Tanpa Batas')) powerUnitAllowance += 3;
  }
  powerUnitAllowance = clampInt(powerUnitAllowance, 84, 99);

  let turboAllowance = powerUnitAllowance;
  if (engineAspiration === 'Quad-Turbo') turboAllowance += 2;
  else if (engineAspiration === 'Single Turbo') turboAllowance -= 1;
  turboAllowance = clampInt(turboAllowance, 84, 99);

  let exhaustAllowance = powerUnitAllowance;
  if (exhaustRule.includes('Free') || exhaustRule.includes('Open')) exhaustAllowance += 2;
  exhaustAllowance = clampInt(exhaustAllowance, 84, 99);

  let coolingAllowance = 92;
  if (strictness === 'Lenient') coolingAllowance += 3;
  else if (strictness === 'Zero-Tolerance') coolingAllowance -= 2;
  coolingAllowance = clampInt(coolingAllowance, 86, 99);

  let engineMapAllowance = 91;
  if (strictness === 'Lenient') engineMapAllowance += 3;
  else if (strictness === 'Zero-Tolerance') engineMapAllowance -= 2;
  engineMapAllowance = clampInt(engineMapAllowance, 85, 99);

  const ersRule = String(regulations.ersHybridSystem || '');
  let energyMapAllowance = engineMapAllowance;
  if (ersRule.includes('Unlimited') || ersRule.includes('350')) energyMapAllowance += 3;
  energyMapAllowance = clampInt(energyMapAllowance, 85, 99);

  return {
    frontWingAngle: wingAllowance,
    rearWingAngle: wingAllowance,
    chassisAirflow: airflowAllowance,
    rideHeight: rideHeightAllowance,
    sidepod: sidepodAllowance,
    intakeSize: powerUnitAllowance,
    turboSize: turboAllowance,
    exhaustHeader: exhaustAllowance,
    powerUnit: powerUnitAllowance,
    coolingDurability: coolingAllowance,
    engineMapping: engineMapAllowance,
    energyMapping: energyMapAllowance,
  };
}

/**
 * Construct a valid carDesign object deterministically from legacy 4-stat performance values.
 */
export function createCarDesignFromPerformance(performance = {}, overrides = {}) {
  const perf = performance || {};
  const airflowMode = AIRFLOW_MODES[overrides.airflowMode] ? overrides.airflowMode : 'inwash';
  const sidepodDesign = SIDEPOD_DESIGNS[overrides.sidepodDesign]
    ? overrides.sidepodDesign
    : 'downwash';
  const airflowMeta = AIRFLOW_MODES[airflowMode];
  const sidepodMeta = SIDEPOD_DESIGNS[sidepodDesign];

  const targetAero = clampInt(perf.aero ?? 80, MIN_DESIGN_LEVEL, MAX_DOMINANT_STAT);
  const targetChassis = clampInt(perf.chassis ?? 80, MIN_DESIGN_LEVEL, MAX_DOMINANT_STAT);
  const targetEngine = clampInt(perf.engine ?? 80, MIN_DESIGN_LEVEL, MAX_DOMINANT_STAT);
  const targetReliability = clampInt(perf.reliability ?? 80, MIN_DESIGN_LEVEL, MAX_DOMINANT_STAT);

  const baseWing = clampInt(targetAero - sidepodMeta.aeroBonus, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL);
  const baseChassis = clampInt(
    (targetChassis - sidepodMeta.chassisBonus) / airflowMeta.downforceMultiplier,
    MIN_DESIGN_LEVEL,
    MAX_DESIGN_LEVEL
  );
  const baseCooling = clampInt(
    targetReliability - sidepodMeta.coolingDelta * 0.5,
    MIN_DESIGN_LEVEL,
    MAX_DESIGN_LEVEL
  );
  const baseSystem = clampInt(
    (targetEngine + targetReliability) / 2,
    MIN_DESIGN_LEVEL,
    MAX_DESIGN_LEVEL
  );

  return {
    aero: {
      frontWingAngle: clampInt(overrides.frontWingAngle ?? baseWing, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      rearWingAngle: clampInt(overrides.rearWingAngle ?? baseWing, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
    },
    chassis: {
      airflowMode,
      airflowLevel: clampInt(overrides.airflowLevel ?? baseChassis, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      rideHeight: clampInt(overrides.rideHeight ?? baseChassis, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      sidepodDesign,
      sidepodLevel: clampInt(overrides.sidepodLevel ?? baseChassis, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
    },
    engine: {
      intakeSize: clampInt(
        overrides.intakeSize ?? overrides.powerUnit ?? targetEngine,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      turboSize: clampInt(
        overrides.turboSize ?? overrides.powerUnit ?? targetEngine,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      exhaustHeader: clampInt(
        overrides.exhaustHeader ?? overrides.powerUnit ?? targetEngine,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
    },
    reliability: {
      coolingDurability: clampInt(overrides.coolingDurability ?? baseCooling, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
    },
    system: {
      engineMapping: clampInt(overrides.engineMapping ?? baseSystem, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      energyMapping: clampInt(overrides.energyMapping ?? baseSystem, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
    },
  };
}

function normalizeCarDesign(carDesign, fallbackPerformance = {}) {
  const fallback = createCarDesignFromPerformance(fallbackPerformance);
  if (!carDesign || typeof carDesign !== 'object') {
    return fallback;
  }

  const aero = carDesign.aero || {};
  const chassis = carDesign.chassis || {};
  const engine = carDesign.engine || {};
  const reliability = carDesign.reliability || {};
  const system = carDesign.system || {};

  return {
    aero: {
      frontWingAngle: clampInt(
        aero.frontWingAngle ?? fallback.aero.frontWingAngle,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      rearWingAngle: clampInt(
        aero.rearWingAngle ?? fallback.aero.rearWingAngle,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
    },
    chassis: {
      airflowMode: AIRFLOW_MODES[chassis.airflowMode]
        ? chassis.airflowMode
        : fallback.chassis.airflowMode,
      airflowLevel: clampInt(
        chassis.airflowLevel ?? fallback.chassis.airflowLevel,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      rideHeight: clampInt(
        chassis.rideHeight ?? fallback.chassis.rideHeight,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      sidepodDesign: SIDEPOD_DESIGNS[chassis.sidepodDesign]
        ? chassis.sidepodDesign
        : fallback.chassis.sidepodDesign,
      sidepodLevel: clampInt(
        chassis.sidepodLevel ?? fallback.chassis.sidepodLevel,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
    },
    engine: {
      intakeSize: clampInt(
        engine.intakeSize ?? engine.powerUnit ?? fallback.engine.intakeSize,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      turboSize: clampInt(
        engine.turboSize ?? engine.powerUnit ?? fallback.engine.turboSize,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      exhaustHeader: clampInt(
        engine.exhaustHeader ?? engine.powerUnit ?? fallback.engine.exhaustHeader,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
    },
    reliability: {
      coolingDurability: clampInt(
        reliability.coolingDurability ?? fallback.reliability.coolingDurability,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
    },
    system: {
      engineMapping: clampInt(
        system.engineMapping ?? fallback.system.engineMapping,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      energyMapping: clampInt(
        system.energyMapping ?? fallback.system.energyMapping,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
    },
  };
}

/**
 * Ensure a team has a complete, normalized carDesign derived from its performance if missing.
 */
export function ensureTeamCarDesign(team) {
  return normalizeCarDesign(team?.carDesign, team?.performance);
}

/**
 * Evaluate dominant car performance stats, aero balance, handling profile,
 * and FIA Grey Area allowance violations from a carDesign and active regulations.
 */
export function evaluateCarDesign(carDesign, regulations = {}) {
  const design = normalizeCarDesign(carDesign);
  const baseAllowances = getRegulationDesignAllowances(regulations);
  const airflowMeta = AIRFLOW_MODES[design.chassis.airflowMode];
  const sidepodMeta = SIDEPOD_DESIGNS[design.chassis.sidepodDesign];

  const turboEnabled = isTurboAllowedByRegulations(regulations);
  const ersEnabled = isErsAllowedByRegulations(regulations);

  const effectiveAllowances = {
    frontWingAngle: baseAllowances.frontWingAngle,
    rearWingAngle: baseAllowances.rearWingAngle,
    chassisAirflow: clampInt(baseAllowances.chassisAirflow + airflowMeta.legalityOffset, 78, 99),
    rideHeight: baseAllowances.rideHeight,
    sidepod: clampInt(baseAllowances.sidepod + sidepodMeta.legalityOffset, 78, 99),
    intakeSize: baseAllowances.intakeSize,
    turboSize: baseAllowances.turboSize,
    exhaustHeader: baseAllowances.exhaustHeader,
    powerUnit: baseAllowances.powerUnit,
    coolingDurability: baseAllowances.coolingDurability,
    engineMapping: baseAllowances.engineMapping,
    energyMapping: baseAllowances.energyMapping,
  };

  const { intakeSize, turboSize, exhaustHeader } = design.engine;
  const dominantEngine = clampInt(
    turboEnabled
      ? intakeSize * 0.35 + turboSize * 0.4 + exhaustHeader * 0.25
      : intakeSize * 0.58 + exhaustHeader * 0.42,
    MIN_DESIGN_LEVEL,
    MAX_DOMINANT_STAT
  );

  const horsepower = turboEnabled
    ? Math.round(
        800 +
          (intakeSize - MIN_DESIGN_LEVEL) * 1.4 +
          (turboSize - MIN_DESIGN_LEVEL) * 2.0 +
          (exhaustHeader - MIN_DESIGN_LEVEL) * 1.0
      )
    : Math.round(
        780 +
          (intakeSize - MIN_DESIGN_LEVEL) * 2.4 +
          (exhaustHeader - MIN_DESIGN_LEVEL) * 1.7
      );

  const weightDeltaKg = Number(
    (
      (intakeSize - 80) * 0.12 +
      (turboEnabled ? (turboSize - 80) * 0.18 : 0) -
      (exhaustHeader - 80) * 0.22
    ).toFixed(1)
  );
  const engineWeightKg = Number((150 + weightDeltaKg).toFixed(1));
  const thermalImbalance =
    (turboEnabled ? (turboSize - exhaustHeader) * 0.32 : 0) +
    (intakeSize - exhaustHeader) * 0.16;
  const operatingTempC = Number(
    (102 + thermalImbalance * 1.4 + Math.max(0, (dominantEngine - 92) * 0.4)).toFixed(1)
  );
  const reliabilityTempDelta = clampInt(-thermalImbalance * 0.45, -4, 3);
  const chassisWeightDelta =
    Math.abs(weightDeltaKg) >= 1.0 ? clampInt(-weightDeltaKg * 0.3, -2, 2) : 0;

  const frontWing = design.aero.frontWingAngle;
  const rearWing = design.aero.rearWingAngle;
  const diff = frontWing - rearWing;
  const absDiff = Math.abs(diff);
  const aeroBalancePenalty = absDiff <= 8 ? 0 : Math.min(4, Math.floor((absDiff - 6) / 3));
  const aeroBalanceStatus =
    absDiff <= 8 ? 'optimal' : diff > 0 ? 'front_heavy' : 'rear_heavy';

  const dominantAero = clampInt(
    frontWing * 0.48 + rearWing * 0.52 - aeroBalancePenalty + sidepodMeta.aeroBonus,
    MIN_DESIGN_LEVEL,
    MAX_DOMINANT_STAT
  );

  const rawChassis =
    (design.chassis.airflowLevel * 0.35 +
      design.chassis.rideHeight * 0.35 +
      design.chassis.sidepodLevel * 0.3) *
      airflowMeta.downforceMultiplier +
    sidepodMeta.chassisBonus +
    chassisWeightDelta;
  const dominantChassis = clampInt(rawChassis, MIN_DESIGN_LEVEL, MAX_DOMINANT_STAT);

  const dominantReliability = clampInt(
    design.reliability.coolingDurability + sidepodMeta.coolingDelta * 0.5 + reliabilityTempDelta,
    MIN_DESIGN_LEVEL,
    MAX_DOMINANT_STAT
  );

  const greyAreaViolations = [];
  for (const sub of RD_SUBSYSTEMS) {
    if (sub.id === 'turboSize' && !turboEnabled) {
      continue;
    }
    if (sub.id === 'energyMapping' && !ersEnabled) {
      continue;
    }
    const currentLevel = getSubsystemLevel(design, sub.id);
    const allowance = effectiveAllowances[sub.id];
    if (currentLevel > allowance) {
      const excess = currentLevel - allowance;
      greyAreaViolations.push({
        subId: sub.id,
        department: sub.department,
        label: sub.label,
        loopholeLabel: sub.loopholeLabel,
        currentLevel,
        allowance,
        excess,
        compliancePenalty: Math.min(20, excess * 3),
        riskContribution: Number((excess * 0.045).toFixed(3)),
      });
    }
  }

  const totalExcess = greyAreaViolations.reduce((sum, v) => sum + v.excess, 0);
  const totalCompliancePenalty = greyAreaViolations.reduce(
    (sum, v) => sum + v.compliancePenalty,
    0
  );
  const strictness = regulations.scrutineeringStrictness || 'Strict';
  const strictBase = STRICTNESS_DETECTION_BASE[strictness] ?? 0.22;

  const estimatedDetectionProb =
    greyAreaViolations.length === 0
      ? 0
      : Number(
          clampNumber(
            strictBase + greyAreaViolations.length * 0.06 + totalExcess * 0.03,
            0.1,
            0.85
          ).toFixed(2)
        );

  const porpoisingRisk = Number(
    clampNumber(
      Math.max(0, design.chassis.rideHeight - effectiveAllowances.rideHeight) * 0.14 +
        (design.chassis.rideHeight > 92 ? (design.chassis.rideHeight - 92) * 0.04 : 0),
      0,
      1
    ).toFixed(2)
  );

  const engineMapping = design.system.engineMapping;
  const energyMapping = design.system.energyMapping;
  const systemRating = clampInt(
    ersEnabled ? engineMapping * 0.55 + energyMapping * 0.45 : engineMapping,
    MIN_DESIGN_LEVEL,
    MAX_DOMINANT_STAT
  );
  const mNorm = clampNumber((engineMapping - 80) / 20, -1.5, 1.25);
  const eNorm = ersEnabled ? clampNumber((energyMapping - 80) / 20, -1.5, 1.25) : 0;

  const systemTelemetry = {
    ersEnabled,
    systemRating,
    engineMap: {
      push: {
        lapDeltaSec: Number((-0.45 - mNorm * 0.12).toFixed(2)),
        wearMult: Number((1.35 - mNorm * 0.08).toFixed(2)),
        mechMult: Number((1.25 - mNorm * 0.1).toFixed(2)),
      },
      balanced: {
        lapDeltaSec: Number((-mNorm * 0.05).toFixed(2)),
        wearMult: Number((1.0 - mNorm * 0.03).toFixed(2)),
        mechMult: Number((1.0 - mNorm * 0.04).toFixed(2)),
      },
      save: {
        lapDeltaSec: Number((0.35 - mNorm * 0.1).toFixed(2)),
        wearMult: Number((0.7 - mNorm * 0.04).toFixed(2)),
        mechMult: Number((0.85 - mNorm * 0.05).toFixed(2)),
      },
    },
    energyMap: {
      deploy: ersEnabled
        ? {
            lapDeltaSec: Number((-0.35 - eNorm * 0.14).toFixed(2)),
            batteryDrain: Math.max(14, Math.round(25 - eNorm * 5)),
          }
        : { lapDeltaSec: 0, batteryDrain: 0 },
      balanced: ersEnabled
        ? {
            lapDeltaSec: Number((-eNorm * 0.04).toFixed(2)),
            batteryGain: Math.max(2, Math.round(5 + eNorm * 3)),
          }
        : { lapDeltaSec: 0, batteryGain: 0 },
      harvest: ersEnabled
        ? {
            lapDeltaSec: Number((0.2 - eNorm * 0.08).toFixed(2)),
            batteryGain: Math.max(12, Math.round(20 + eNorm * 6)),
          }
        : { lapDeltaSec: 0, batteryGain: 0 },
    },
  };

  const handlingProfile = {
    frontGrip: frontWing,
    rearDownforce: rearWing,
    straightLineEfficiency: clampInt(100 - (rearWing - 70) * 0.45 - sidepodMeta.dragDelta * 2, 40, 100),
    dirtyAirFactor: airflowMeta.dirtyAirFactor,
    coolingMargin: sidepodMeta.coolingDelta,
    porpoisingRisk,
  };

  const engineTelemetry = {
    turboEnabled,
    horsepower,
    engineWeightKg,
    weightDeltaKg,
    operatingTempC,
    thermalImbalance: Number(thermalImbalance.toFixed(2)),
    reliabilityTempDelta,
    chassisWeightDelta,
  };

  const aeroBalance = {
    diff,
    absDiff,
    penalty: aeroBalancePenalty,
    status: aeroBalanceStatus,
  };

  const dominantStats = {
    engine: dominantEngine,
    aero: dominantAero,
    reliability: dominantReliability,
    chassis: dominantChassis,
  };

  const synergyProfile = evaluateDesignSynergies(design, {
    dominantStats,
    aeroBalance,
    handlingProfile,
    engineTelemetry,
  });

  return {
    design,
    dominantStats,
    aeroBalance,
    effectiveAllowances,
    greyAreaViolations,
    isGreyAreaActive: greyAreaViolations.length > 0,
    totalExcess,
    totalCompliancePenalty,
    estimatedDetectionProb,
    handlingProfile,
    engineTelemetry,
    systemTelemetry,
    synergyProfile,
  };
}

/**
 * Evaluate creative car design synergies and active vehicle archetype from aero, chassis, engine, and cooling choices.
 */
export function evaluateDesignSynergies(carDesign, evalContext = null) {
  const design = normalizeCarDesign(carDesign);
  const sidepodId = design.chassis.sidepodDesign;
  const airflowId = design.chassis.airflowMode;
  const frontWing = design.aero.frontWingAngle;
  const rearWing = design.aero.rearWingAngle;
  const rideHeight = design.chassis.rideHeight;
  const coolingDurability = design.reliability.coolingDurability;

  const sidepodMeta = SIDEPOD_DESIGNS[sidepodId] || SIDEPOD_DESIGNS.downwash;
  const straightLineEff =
    evalContext?.handlingProfile?.straightLineEfficiency ??
    clampInt(100 - (rearWing - 70) * 0.45 - sidepodMeta.dragDelta * 2, 40, 100);
  const horsepower = evalContext?.engineTelemetry?.horsepower ?? 890;
  const weightDeltaKg = evalContext?.engineTelemetry?.weightDeltaKg ?? 0;
  const operatingTempC = evalContext?.engineTelemetry?.operatingTempC ?? 102;
  const reliabilityTempDelta = evalContext?.engineTelemetry?.reliabilityTempDelta ?? 0;
  const aeroBalanceStatus =
    evalContext?.aeroBalance?.status ?? (Math.abs(frontWing - rearWing) <= 8 ? 'optimal' : 'imbalanced');

  const lowDrag = clampInt(
    straightLineEff * 0.6 +
      (sidepodId === 'zeropod' ? 18 : sidepodId === 'downwash' ? 6 : 0) +
      Math.max(0, (horsepower - 870) * 0.35) +
      Math.max(0, frontWing - rearWing) * 1.4,
    25,
    100
  );

  const agility = clampInt(
    62 +
      (sidepodId === 'aggressive_undercut' ? 14 : sidepodId === 'inwash_bathtub' ? 6 : 0) +
      (frontWing > rearWing ? 8 : 0) +
      (rideHeight >= 85 ? 10 : Math.max(0, (rideHeight - 75) * 0.8)) +
      (weightDeltaKg <= -0.8 ? Math.min(14, Math.round(Math.abs(weightDeltaKg) * 6)) : 0),
    25,
    100
  );

  const endurance = clampInt(
    60 +
      (sidepodId === 'inwash_bathtub' ? 14 : sidepodId === 'downwash' ? 5 : 0) +
      Math.max(0, (coolingDurability - 75) * 0.9) +
      (reliabilityTempDelta > 0 ? reliabilityTempDelta * 6 : 0) +
      (operatingTempC <= 102 ? 8 : 0),
    25,
    100
  );

  const racecraft = clampInt(
    60 +
      (airflowId === 'inwash' ? 14 : 2) +
      (aeroBalanceStatus === 'optimal' ? 10 : 0) +
      (lowDrag >= 65 ? 8 : 0) +
      (frontWing >= 82 && rearWing >= 82 ? 5 : 0),
    25,
    100
  );

  const activeSynergies = [];

  if (
    (sidepodId === 'zeropod' || rearWing <= frontWing - 3 || straightLineEff >= 90) &&
    horsepower >= 890
  ) {
    activeSynergies.push({
      id: 'low_drag_rocket',
      label: 'Low-Drag Rocket',
      desc: 'Kombinasi drag rendah & tenaga puncak memberi kecepatan lurus superior.',
      circuitBonusType: 'high_speed',
      trackBonusDelta: 0.65,
      tyreWearDelta: 0,
      mechDnfDelta: 0,
      overtakeDelta: 0.02,
    });
  }

  if (
    (sidepodId === 'aggressive_undercut' || frontWing >= rearWing + 2) &&
    (weightDeltaKg <= -0.8 || rideHeight >= 86)
  ) {
    activeSynergies.push({
      id: 'cornering_scalpel',
      label: 'Cornering Scalpel',
      desc: 'Front-end tajam + lantai gesit mengunci grip di tikungan teknis & menghemat ban.',
      circuitBonusType: 'high_downforce',
      trackBonusDelta: 0.55,
      tyreWearDelta: -0.03,
      mechDnfDelta: 0,
      overtakeDelta: 0,
    });
  }

  if (
    (sidepodId === 'inwash_bathtub' || coolingDurability >= 86) &&
    operatingTempC <= 102.5
  ) {
    activeSynergies.push({
      id: 'endurance_tank',
      label: 'Endurance Tank',
      desc: 'Pendinginan masif & suhu kerja rendah memangkas risiko DNF mekanis secara signifikan.',
      circuitBonusType: 'balanced',
      trackBonusDelta: 0.2,
      tyreWearDelta: 0,
      mechDnfDelta: -0.08,
      overtakeDelta: 0,
    });
  }

  if (
    airflowId === 'inwash' &&
    aeroBalanceStatus === 'optimal' &&
    (straightLineEff >= 85 || sidepodId === 'zeropod')
  ) {
    activeSynergies.push({
      id: 'slipstream_hunter',
      label: 'Slipstream Hunter',
      desc: 'Airflow Inwash bersih + aero seimbang mempermudah duel menyalip jarak dekat.',
      circuitBonusType: null,
      trackBonusDelta: 0.15,
      tyreWearDelta: 0,
      mechDnfDelta: 0,
      overtakeDelta: 0.06,
    });
  }

  const archetype =
    activeSynergies[0]?.label ||
    (lowDrag >= agility && lowDrag >= endurance && lowDrag >= 78
      ? 'Top-Speed Specialist'
      : agility >= endurance && agility >= 78
      ? 'Technical Cornering'
      : endurance >= 78
      ? 'Endurance Cruiser'
      : 'Balanced All-Rounder');

  return {
    archetype,
    indices: {
      lowDrag,
      agility,
      endurance,
      racecraft,
    },
    activeSynergies,
  };
}

/**
 * Clamp one sub-component (or all over-allowance sub-components) down to FIA legal allowance.
 */
export function detuneDesignToLegal(carDesign, regulations = {}, subId = null) {
  const nextDesign = normalizeCarDesign(carDesign);
  const { effectiveAllowances } = evaluateCarDesign(nextDesign, regulations);

  const targets = subId ? RD_SUBSYSTEMS.filter((s) => s.id === subId) : RD_SUBSYSTEMS;
  for (const sub of targets) {
    const current = getSubsystemLevel(nextDesign, sub.id);
    const legalMax = effectiveAllowances[sub.id];
    if (current > legalMax) {
      setSubsystemLevel(nextDesign, sub.id, legalMax);
    }
  }

  return nextDesign;
}

const RD_LOOPHOLE_LABELS = new Set([
  ...RD_SUBSYSTEMS.map((s) => s.loopholeLabel),
  'Fuel-Flow Sensor / Compression Bypass',
]);

/**
 * Sync activeLoopholes with current R&D over-allowance violations while preserving unrelated labels.
 */
export function syncTeamLoopholesWithDesign(existingLoopholes = [], greyAreaViolations = []) {
  const preserved = (existingLoopholes || []).filter((lbl) => lbl && !RD_LOOPHOLE_LABELS.has(lbl));
  const violationLabels = (greyAreaViolations || [])
    .map((v) => v?.loopholeLabel)
    .filter(Boolean);
  return Array.from(new Set([...preserved, ...violationLabels]));
}

/**
 * Sync one department of a carDesign to match a target dominant stat (e.g. Customer Parts or legacy R&D)
 * while preserving existing chassis philosophy choices.
 */
export function applyStatToCarDesignDepartment(carDesign, department, targetStat) {
  const design = normalizeCarDesign(carDesign);
  if (!VALID_DEPARTMENTS.has(department)) {
    return design;
  }

  const derived = createCarDesignFromPerformance(
    { [department]: clampInt(targetStat, MIN_DESIGN_LEVEL, MAX_DOMINANT_STAT) },
    {
      airflowMode: design.chassis.airflowMode,
      sidepodDesign: design.chassis.sidepodDesign,
    }
  );

  return {
    ...design,
    [department]: derived[department],
  };
}

/**
 * Read the numeric level of a specific sub-component from a normalized carDesign.
 */
export function getSubsystemLevelValue(carDesign, subId) {
  const design = normalizeCarDesign(carDesign);
  return getSubsystemLevel(design, subId);
}

/**
 * Return a cloned carDesign with a single sub-component updated (plus optional chassis philosophy override).
 */
export function applySubsystemValueToCarDesign(
  carDesign,
  subId,
  nextLevel,
  philosophyOverride = {}
) {
  const base = normalizeCarDesign(carDesign);
  const nextDesign = {
    aero: { ...base.aero },
    chassis: { ...base.chassis },
    engine: { ...base.engine },
    reliability: { ...base.reliability },
    system: { ...base.system },
  };
  setSubsystemLevel(nextDesign, subId, nextLevel);

  const override = philosophyOverride && typeof philosophyOverride === 'object' ? philosophyOverride : {};
  if (subId === 'chassisAirflow' && AIRFLOW_MODES[override.airflowMode]) {
    nextDesign.chassis.airflowMode = override.airflowMode;
  }
  if (subId === 'sidepod' && SIDEPOD_DESIGNS[override.sidepodDesign]) {
    nextDesign.chassis.sidepodDesign = override.sidepodDesign;
  }
  return nextDesign;
}

function mergeDepartmentDesign(currentDesign, department, targetDepartmentDesign = {}) {
  const curDept = currentDesign[department] || {};
  const patch = targetDepartmentDesign && typeof targetDepartmentDesign === 'object' ? targetDepartmentDesign : {};

  if (department === 'aero') {
    return {
      frontWingAngle: clampInt(patch.frontWingAngle ?? curDept.frontWingAngle, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      rearWingAngle: clampInt(patch.rearWingAngle ?? curDept.rearWingAngle, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
    };
  }
  if (department === 'chassis') {
    return {
      airflowMode: AIRFLOW_MODES[patch.airflowMode] ? patch.airflowMode : curDept.airflowMode,
      airflowLevel: clampInt(patch.airflowLevel ?? curDept.airflowLevel, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      rideHeight: clampInt(patch.rideHeight ?? curDept.rideHeight, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      sidepodDesign: SIDEPOD_DESIGNS[patch.sidepodDesign] ? patch.sidepodDesign : curDept.sidepodDesign,
      sidepodLevel: clampInt(patch.sidepodLevel ?? curDept.sidepodLevel, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
    };
  }
  if (department === 'engine') {
    return {
      intakeSize: clampInt(
        patch.intakeSize ?? patch.powerUnit ?? curDept.intakeSize,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      turboSize: clampInt(
        patch.turboSize ?? patch.powerUnit ?? curDept.turboSize,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      exhaustHeader: clampInt(
        patch.exhaustHeader ?? patch.powerUnit ?? curDept.exhaustHeader,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
    };
  }
  if (department === 'reliability') {
    return {
      coolingDurability: clampInt(
        patch.coolingDurability ?? curDept.coolingDurability,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
    };
  }
  return {
    engineMapping: clampInt(patch.engineMapping ?? curDept.engineMapping, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
    energyMapping: clampInt(patch.energyMapping ?? curDept.energyMapping, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
  };
}

function buildDesignRdLabel(department, changes, philosophyChanges) {
  const deptName = DEPT_DISPLAY_NAMES[department] || department;
  const parts = [];
  for (const ch of philosophyChanges) {
    parts.push(ch.toLabel || ch.to);
  }
  for (const c of changes) {
    const sign = c.delta > 0 ? '+' : '';
    parts.push(`${sign}${c.delta} ${c.label}`);
  }
  const hasPhilosophy = philosophyChanges.length > 0;
  const prefix = hasPhilosophy ? `Rombak ${deptName}` : `Upgrade ${deptName}`;
  return parts.length > 0 ? `${prefix} (${parts.join(', ')})` : prefix;
}

/**
 * Compute dynamic R&D cost, GP duration (capped at 5 GP), correlation rate, and Grey Area impact
 * for applying sub-component and philosophy changes to a department.
 */
export function quoteDesignRdProject(team, department, targetDepartmentDesign, regulations = {}) {
  if (!team || !team.performance) {
    return { ok: false, reason: 'Data tim tidak valid.' };
  }
  if (!VALID_DEPARTMENTS.has(department)) {
    return { ok: false, reason: 'Departemen R&D tidak dikenali.' };
  }

  const currentDesign = ensureTeamCarDesign(team);
  const nextDept = mergeDepartmentDesign(currentDesign, department, targetDepartmentDesign);
  if (department === 'engine' && !isTurboAllowedByRegulations(regulations)) {
    nextDept.turboSize = currentDesign.engine.turboSize;
  }
  if (department === 'system' && !isErsAllowedByRegulations(regulations)) {
    nextDept.energyMapping = currentDesign.system.energyMapping;
  }
  const projectedDesign = {
    ...currentDesign,
    [department]: nextDept,
  };

  const deptSubs = RD_SUBSYSTEMS.filter((s) => s.department === department);
  const changes = [];
  let totalPositiveDelta = 0;
  let totalNegativeDelta = 0;

  for (const sub of deptSubs) {
    const from = getSubsystemLevel(currentDesign, sub.id);
    const to = getSubsystemLevel(projectedDesign, sub.id);
    const delta = to - from;
    if (delta !== 0) {
      changes.push({
        subId: sub.id,
        label: sub.shortLabel,
        from,
        to,
        delta,
      });
      if (delta > 0) totalPositiveDelta += delta;
      else totalNegativeDelta += Math.abs(delta);
    }
  }

  const philosophyChanges = [];
  const airflowModeChanged =
    department === 'chassis' && projectedDesign.chassis.airflowMode !== currentDesign.chassis.airflowMode;
  const sidepodDesignChanged =
    department === 'chassis' && projectedDesign.chassis.sidepodDesign !== currentDesign.chassis.sidepodDesign;

  if (airflowModeChanged) {
    const fromMode = AIRFLOW_MODES[currentDesign.chassis.airflowMode];
    const toMode = AIRFLOW_MODES[projectedDesign.chassis.airflowMode];
    philosophyChanges.push({
      key: 'airflowMode',
      from: currentDesign.chassis.airflowMode,
      to: projectedDesign.chassis.airflowMode,
      label: `Airflow: ${toMode?.label || projectedDesign.chassis.airflowMode}`,
      toLabel: toMode?.id === 'outwash' ? 'Outwash' : 'Inwash',
      fromLabel: fromMode?.label || currentDesign.chassis.airflowMode,
    });
  }

  if (sidepodDesignChanged) {
    const fromSidepod = SIDEPOD_DESIGNS[currentDesign.chassis.sidepodDesign];
    const toSidepod = SIDEPOD_DESIGNS[projectedDesign.chassis.sidepodDesign];
    philosophyChanges.push({
      key: 'sidepodDesign',
      from: currentDesign.chassis.sidepodDesign,
      to: projectedDesign.chassis.sidepodDesign,
      label: `Sidepod: ${toSidepod?.label || projectedDesign.chassis.sidepodDesign}`,
      toLabel: toSidepod?.label?.split(' (')[0] || projectedDesign.chassis.sidepodDesign,
      fromLabel: fromSidepod?.label || currentDesign.chassis.sidepodDesign,
    });
  }

  if (changes.length === 0 && philosophyChanges.length === 0) {
    return { ok: false, reason: 'Belum ada perubahan desain untuk diterapkan.' };
  }

  const isFactory = team.tier === 'Factory';
  if (!isFactory && department === 'engine') {
    return {
      ok: false,
      reason: 'Tim Privateer tidak memiliki pabrik mesin — wajib membeli Power Unit dari Pabrikan.',
    };
  }
  if (!isFactory && (totalPositiveDelta > PRIVATEER_MAX_RD_DELTA || philosophyChanges.length > 0)) {
    return {
      ok: false,
      reason:
        'Tim Privateer hanya dapat melakukan riset in-house skala kecil (maks +2 poin tanpa rombak konsep) atau membeli Customer Parts dari Pabrikan.',
    };
  }

  const currentEval = evaluateCarDesign(currentDesign, regulations);
  const projectedEval = evaluateCarDesign(projectedDesign, regulations);

  const currentDeptViolations = currentEval.greyAreaViolations.filter(
    (v) => v.department === department
  );
  const departmentViolations = projectedEval.greyAreaViolations.filter(
    (v) => v.department === department
  );
  const currentDeptExcess = currentDeptViolations.reduce((sum, v) => sum + v.excess, 0);
  const projectedDeptExcess = departmentViolations.reduce((sum, v) => sum + v.excess, 0);
  const addedGreyExcess = Math.max(0, projectedDeptExcess - currentDeptExcess);

  let cost;
  let durationRaces;
  let correlationSuccessRate;

  if (totalPositiveDelta === 0 && philosophyChanges.length === 0) {
    cost = 1_500_000;
    durationRaces = 1;
    correlationSuccessRate = 0.98;
  } else {
    const baseDeltaCost =
      totalPositiveDelta * (DESIGN_RD_BASE_COST_PER_PT[department] || 2_600_000);
    const retoolCost =
      (airflowModeChanged ? PHILOSOPHY_RETOOL_COSTS.airflowMode : 0) +
      (sidepodDesignChanged ? PHILOSOPHY_RETOOL_COSTS.sidepodDesign : 0);

    const positiveTargets = changes.filter((c) => c.delta > 0).map((c) => c.to);
    const maxTarget =
      positiveTargets.length > 0
        ? Math.max(...positiveTargets)
        : Math.max(...deptSubs.map((s) => getSubsystemLevel(projectedDesign, s.id)));

    let tierMultiplier = 1;
    if (maxTarget >= 92) {
      tierMultiplier = 1.25;
    } else if (maxTarget >= 85) {
      tierMultiplier = 1.12;
    }

    const greySurcharge = addedGreyExcess * GREY_AREA_EXCESS_SURCHARGE_PER_PT;
    cost = Math.max(
      2_000_000,
      Math.round(((baseDeltaCost + retoolCost) * tierMultiplier + greySurcharge) / 100_000) * 100_000
    );

    const complexity =
      totalPositiveDelta +
      (airflowModeChanged ? 3 : 0) +
      (sidepodDesignChanged ? 4 : 0) +
      (addedGreyExcess > 0 ? 1 : 0);

    if (complexity <= 2) durationRaces = 1;
    else if (complexity <= 4) durationRaces = 2;
    else if (complexity <= 7) durationRaces = 3;
    else if (complexity <= 10) durationRaces = 4;
    else durationRaces = MAX_RD_DURATION_RACES;

    const baseCorr = DURATION_CORRELATION_RATES[durationRaces] ?? 0.62;
    correlationSuccessRate = Number(
      clampNumber(baseCorr - (addedGreyExcess > 0 ? 0.03 : 0), 0.55, 0.95).toFixed(2)
    );
  }

  const currentDominantStat =
    department === 'system'
      ? currentEval.systemTelemetry.systemRating
      : currentEval.dominantStats[department];
  const projectedDominantStat =
    department === 'system'
      ? projectedEval.systemTelemetry.systemRating
      : projectedEval.dominantStats[department];

  return {
    ok: true,
    department,
    label: buildDesignRdLabel(department, changes, philosophyChanges),
    cost,
    durationRaces,
    correlationSuccessRate,
    changes,
    philosophyChanges,
    totalPositiveDelta,
    totalNegativeDelta,
    currentDominantStat,
    projectedDominantStat,
    dominantDelta: projectedDominantStat - currentDominantStat,
    targetDepartmentDesign: nextDept,
    projectedDesign,
    projectedEval,
    entersGreyArea: departmentViolations.length > 0,
    addedGreyExcess,
    departmentViolations,
  };
}

const VALID_ENGINE_MODES = new Set(['conserve', 'balanced', 'push']);
const VALID_ENERGY_MODES = new Set(['harvest', 'balanced', 'deploy']);

export const DEFAULT_CAR_SETUP = {
  wingTrim: 0,
  rideHeightTrim: 0,
  coolingTrim: 0,
  startEngineMode: 'balanced',
  startEnergyMode: 'balanced',
};

/**
 * Normalize race-weekend garage setup values into valid integer bounds.
 */
export function normalizeCarSetup(setup = {}) {
  const s = setup && typeof setup === 'object' ? setup : {};
  return {
    wingTrim: clampInt(s.wingTrim ?? DEFAULT_CAR_SETUP.wingTrim, -3, 3),
    rideHeightTrim: clampInt(s.rideHeightTrim ?? DEFAULT_CAR_SETUP.rideHeightTrim, -2, 2),
    coolingTrim: clampInt(s.coolingTrim ?? DEFAULT_CAR_SETUP.coolingTrim, -2, 2),
    startEngineMode: VALID_ENGINE_MODES.has(s.startEngineMode)
      ? s.startEngineMode
      : DEFAULT_CAR_SETUP.startEngineMode,
    startEnergyMode: VALID_ENERGY_MODES.has(s.startEnergyMode)
      ? s.startEnergyMode
      : DEFAULT_CAR_SETUP.startEnergyMode,
  };
}

/**
 * Classify a circuit into a technical archetype for car setup and design matching.
 */
export function classifyCircuitProfile(circuit = null) {
  const text = `${circuit?.type || ''} ${circuit?.characteristics || ''} ${circuit?.name || ''}`;
  if (/street|monaco|singapore|tight|twisty|slow|technical|high downforce|bumpy/i.test(text)) {
    return {
      archetype: 'high_downforce',
      label: 'High Downforce / Teknis',
      idealWingTrim: 2,
      idealRideHeightTrim: 1,
      isBumpy: true,
    };
  }
  if (
    /ultra high speed|temple of speed|slipstream|power|long straight|high speed/i.test(text) ||
    ((circuit?.turns ?? 16) <= 13 && (circuit?.lengthKm ?? 5) >= 4.5)
  ) {
    return {
      archetype: 'high_speed',
      label: 'High Speed / Low Drag',
      idealWingTrim: -2,
      idealRideHeightTrim: -1,
      isBumpy: false,
    };
  }
  return {
    archetype: 'balanced',
    label: 'Seimbang / All-Round',
    idealWingTrim: 0,
    idealRideHeightTrim: 0,
    isBumpy: false,
  };
}

/**
 * Compute an engineer-recommended instant garage setup for the given design, circuit, and regulations.
 */
export function getRecommendedCarSetup(carDesign, circuit = null, regulations = {}) {
  const profile = classifyCircuitProfile(circuit);
  const evalRes = evaluateCarDesign(carDesign, regulations);
  const sidepodId = evalRes.design.chassis.sidepodDesign;

  let wingTrim = profile.idealWingTrim;
  if (sidepodId === 'zeropod' && profile.archetype === 'high_downforce') {
    wingTrim += 1;
  } else if (sidepodId === 'inwash_bathtub' && profile.archetype === 'high_speed') {
    wingTrim -= 1;
  }

  const rideHeightTrim =
    profile.isBumpy && evalRes.handlingProfile.porpoisingRisk > 0.15
      ? 2
      : profile.idealRideHeightTrim;

  const coolingMargin = evalRes.handlingProfile.coolingMargin;
  const coolingTrim =
    coolingMargin <= -3
      ? 1
      : profile.archetype === 'high_speed' && coolingMargin >= 2
      ? -1
      : 0;

  return normalizeCarSetup({
    wingTrim,
    rideHeightTrim,
    coolingTrim,
    startEngineMode: 'balanced',
    startEnergyMode: profile.archetype === 'high_speed' ? 'deploy' : 'balanced',
  });
}

/**
 * Evaluate how well a team's R&D carDesign and instant carSetup match a target circuit,
 * returning an effective rating delta and non-pace simulation multipliers.
 */
export function evaluateTrackMatch(team, circuit = null, regulations = {}, setupOverride = null) {
  const design = ensureTeamCarDesign(team);
  const setup = normalizeCarSetup(setupOverride ?? team?.carSetup);
  const evalRes = evaluateCarDesign(design, regulations);
  const profile = classifyCircuitProfile(circuit);
  const sidepodMeta = SIDEPOD_DESIGNS[design.chassis.sidepodDesign];
  const airflowMeta = AIRFLOW_MODES[design.chassis.airflowMode];
  const porpoisingRisk = evalRes.handlingProfile.porpoisingRisk || 0;

  // 1. Wing & sidepod alignment
  const wingDist = Math.abs(setup.wingTrim - profile.idealWingTrim);
  let delta = 1.1 - wingDist * 0.45;

  if (profile.archetype === 'high_speed') {
    if (sidepodMeta.dragDelta < 0) delta += 0.65;
    else if (sidepodMeta.dragDelta > 0) delta -= 0.35;
    if (
      design.aero.rearWingAngle < design.aero.frontWingAngle ||
      evalRes.handlingProfile.straightLineEfficiency >= 88
    ) {
      delta += Math.min(
        0.45,
        Math.max(0.15, (evalRes.handlingProfile.straightLineEfficiency - 84) * 0.05)
      );
    }
  } else if (profile.archetype === 'high_downforce') {
    if (sidepodMeta.id === 'aggressive_undercut' || sidepodMeta.id === 'inwash_bathtub') {
      delta += 0.55;
    } else if (sidepodMeta.id === 'zeropod') {
      delta -= 0.35;
    }
    if (design.aero.frontWingAngle > design.aero.rearWingAngle) {
      delta += 0.25;
    }
  } else {
    if (sidepodMeta.id === 'downwash') delta += 0.35;
    if (evalRes.aeroBalance.status === 'optimal') delta += 0.35;
  }

  // 2. Ride height alignment
  if (profile.isBumpy) {
    if (setup.rideHeightTrim < 0 || porpoisingRisk > 0.2) {
      delta -= setup.rideHeightTrim < 0 && porpoisingRisk > 0.2 ? 0.8 : 0.5;
    } else if (setup.rideHeightTrim >= 1) {
      delta += 0.35;
    }
  } else if (setup.rideHeightTrim < 0 && porpoisingRisk < 0.35) {
    delta += 0.4;
  }

  // 3. Airflow, cooling trim, and active design synergies
  if (airflowMeta.id === 'outwash') {
    delta += 0.25;
  }
  delta += -setup.coolingTrim * 0.18;

  const synergies = evalRes.synergyProfile?.activeSynergies || [];
  let synergyWearDelta = 0;
  let synergyMechDelta = 0;
  let synergyOvertakeDelta = 0;

  for (const syn of synergies) {
    if (!syn.circuitBonusType || syn.circuitBonusType === profile.archetype) {
      delta += syn.trackBonusDelta || 0;
    }
    synergyWearDelta += syn.tyreWearDelta || 0;
    synergyMechDelta += syn.mechDnfDelta || 0;
    synergyOvertakeDelta += syn.overtakeDelta || 0;
  }

  const effectiveCarScoreDelta = Number(clampNumber(delta, -2.5, 2.5).toFixed(1));

  const rawWear =
    1 +
    porpoisingRisk * 0.12 -
    setup.rideHeightTrim * 0.03 +
    (profile.isBumpy && setup.rideHeightTrim < 0 ? 0.05 : 0) +
    (evalRes.aeroBalance.penalty > 0 ? 0.03 : 0) +
    synergyWearDelta;
  const tyreWearMult = Number(clampNumber(rawWear, 0.88, 1.14).toFixed(2));

  const rawMech =
    1 -
    sidepodMeta.coolingDelta * 0.025 -
    setup.coolingTrim * 0.07 +
    (evalRes.engineTelemetry?.thermalImbalance || 0) * 0.015 +
    synergyMechDelta;
  const mechDnfMult = Number(clampNumber(rawMech, 0.75, 1.28).toFixed(2));

  const overtakeBonus = Number(
    clampNumber(
      (airflowMeta.id === 'inwash' ? 0.08 : -0.06) + synergyOvertakeDelta,
      -0.12,
      0.16
    ).toFixed(2)
  );

  const { engine, aero, reliability, chassis } = evalRes.dominantStats;
  const baseAvgRating = Math.round((engine + aero + reliability + chassis) / 4);
  const effectiveRating = Number((baseAvgRating + effectiveCarScoreDelta).toFixed(1));

  const matchTier =
    effectiveCarScoreDelta >= 0.8
      ? { id: 'strong', label: 'UNGGUL', tone: 'success' }
      : effectiveCarScoreDelta <= -0.8
      ? { id: 'weak', label: 'KURANG COCOK', tone: 'warning' }
      : { id: 'neutral', label: 'SEIMBANG', tone: 'info' };

  const highlights = [];
  if (synergies[0]) {
    highlights.push(`Sinergi Aktif (${synergies[0].label}): ${synergies[0].desc}`);
  }
  if (wingDist === 0) {
    highlights.push(`Trim sayap selaras karakter ${profile.label}.`);
  } else if (wingDist >= 2) {
    highlights.push(`Trim sayap kurang ideal untuk ${profile.label} (geser mendekati ${profile.idealWingTrim >= 0 ? `+${profile.idealWingTrim}` : profile.idealWingTrim}).`);
  }
  if (profile.isBumpy && (setup.rideHeightTrim < 0 || porpoisingRisk > 0.2)) {
    highlights.push('Ride height terlalu rendah memicu risiko porpoising & aus ban di trek bergelombang.');
  } else if (profile.archetype === 'high_speed' && sidepodMeta.dragDelta < 0) {
    highlights.push('Desain Zeropod memberi keunggulan top speed di trek lurus.');
  } else if (mechDnfMult >= 1.12) {
    highlights.push('Margin pendinginan sempit — risiko DNF mekanis sedikit meningkat.');
  } else if (airflowMeta.id === 'inwash') {
    highlights.push('Airflow Inwash mengurangi dirty air saat duel menyalip.');
  }

  return {
    circuitName: circuit?.name || 'Sirkuit Standar',
    profile,
    setup,
    baseAvgRating,
    effectiveCarScoreDelta,
    effectiveRating,
    matchTier,
    tyreWearMult,
    mechDnfMult,
    overtakeBonus,
    archetype: evalRes.synergyProfile?.archetype || 'Balanced All-Rounder',
    activeSynergies: synergies,
    highlights: highlights.slice(0, 2),
  };
}

/**
 * Convert internal 40..105 wing design level to physical F1 Angle of Attack in degrees (5.0°..21.25°).
 */
export function levelToWingAngleDeg(level) {
  const clamped = clampNumber(level, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL);
  return Number((5 + (clamped - MIN_DESIGN_LEVEL) * 0.25).toFixed(2));
}

/**
 * Convert internal 40..105 airflow design level to physical deflection angle in degrees (4.0°..20.25°).
 */
export function levelToAirflowAngleDeg(level) {
  const clamped = clampNumber(level, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL);
  return Number((4 + (clamped - MIN_DESIGN_LEVEL) * 0.25).toFixed(2));
}

/**
 * Convert internal 40..105 ride height design level to physical ground clearance in mm.
 */
export function levelToRideHeightMm(level) {
  const clamped = clampNumber(level, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL);
  return Math.max(12, Math.round(48 - clamped * 0.32));
}

function getSubsystemPhysicalValue(subId, level) {
  const clamped = clampNumber(level, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL);
  switch (subId) {
    case 'frontWingAngle':
    case 'rearWingAngle':
      return levelToWingAngleDeg(clamped);
    case 'chassisAirflow':
      return levelToAirflowAngleDeg(clamped);
    case 'rideHeight':
      return levelToRideHeightMm(clamped);
    case 'sidepod':
      return Math.round(62 + (clamped - MIN_DESIGN_LEVEL) * 0.55);
    case 'intakeSize':
      return Math.round(68 + (clamped - MIN_DESIGN_LEVEL) * 0.5);
    case 'turboSize':
      return Math.round(52 + (clamped - MIN_DESIGN_LEVEL) * 0.6);
    case 'exhaustHeader':
      return Math.round(38 + (clamped - MIN_DESIGN_LEVEL) * 0.4);
    case 'powerUnit':
      return Math.round(820 + (clamped - MIN_DESIGN_LEVEL) * 3.2);
    case 'coolingDurability':
      return Number(((clamped - MIN_DESIGN_LEVEL) * 0.25).toFixed(2));
    case 'engineMapping':
    case 'energyMapping':
      return Math.round(70 + (clamped - MIN_DESIGN_LEVEL) * 0.5);
    default:
      return Math.round(clamped);
  }
}

/**
 * Format an internal sub-component level into an F1 engineering physical metric string.
 */
export function formatSubsystemMetric(subId, level) {
  const val = getSubsystemPhysicalValue(subId, level);
  switch (subId) {
    case 'frontWingAngle':
    case 'rearWingAngle':
    case 'chassisAirflow':
      return `${val.toFixed(1)}°`;
    case 'rideHeight':
    case 'intakeSize':
    case 'turboSize':
    case 'exhaustHeader':
      return `${val} mm`;
    case 'sidepod':
    case 'engineMapping':
    case 'energyMapping':
      return `${val}%`;
    case 'powerUnit':
      return `${val} HP`;
    case 'coolingDurability':
      return `+${val.toFixed(1)}°C`;
    default:
      return `${val}`;
  }
}

/**
 * Format the signed physical delta between two internal levels of a sub-component.
 */
export function formatSubsystemDelta(subId, fromLevel, toLevel) {
  const fromVal = getSubsystemPhysicalValue(subId, fromLevel);
  const toVal = getSubsystemPhysicalValue(subId, toLevel);
  const diff = Number((toVal - fromVal).toFixed(2));
  const sign = diff > 0 ? '+' : '';

  switch (subId) {
    case 'frontWingAngle':
    case 'rearWingAngle':
    case 'chassisAirflow': {
      const decimals = Number.isInteger(Number((diff * 10).toFixed(4))) ? 1 : 2;
      return `${sign}${diff.toFixed(decimals)}°`;
    }
    case 'rideHeight':
    case 'intakeSize':
    case 'turboSize':
    case 'exhaustHeader':
      return `${sign}${Math.round(diff)} mm`;
    case 'sidepod':
    case 'engineMapping':
    case 'energyMapping':
      return `${sign}${Math.round(diff)}%`;
    case 'powerUnit':
      return `${sign}${Math.round(diff)} HP`;
    case 'coolingDurability': {
      const decimals = Number.isInteger(Number((diff * 10).toFixed(4))) ? 1 : 2;
      return `${sign}${diff.toFixed(decimals)}°C`;
    }
    default:
      return `${sign}${Math.round(diff)}`;
  }
}

/**
 * Audit a carDesign's current technical health, active penalties, and actionable fixes.
 */
export function diagnoseCarDesignHealth(carDesign, regulations = {}) {
  const evalRes = evaluateCarDesign(carDesign, regulations);
  const issues = [];
  let deduction = 0;

  if (evalRes.aeroBalance.penalty > 0) {
    const degDiff = (evalRes.aeroBalance.absDiff * 0.25).toFixed(2).replace(/\.00$/, '.0');
    const fixText =
      evalRes.aeroBalance.status === 'front_heavy'
        ? 'Naikkan Sudut Sayap Belakang atau turunkan Sayap Depan agar selisih <= 2.0°.'
        : 'Naikkan Sudut Sayap Depan atau turunkan Sayap Belakang agar selisih <= 2.0°.';
    issues.push({
      id: 'aero_imbalance',
      severity: evalRes.aeroBalance.penalty >= 2 ? 'high' : 'medium',
      title: `Aero Tidak Seimbang (-${evalRes.aeroBalance.penalty} Aero)`,
      detail: `Selisih sudut sayap depan vs belakang mencapai ${degDiff}° (${
        evalRes.aeroBalance.status === 'front_heavy' ? 'Front-Heavy / Oversteer' : 'Rear-Heavy / Understeer'
      }).`,
      recommendation: fixText,
    });
    deduction += evalRes.aeroBalance.penalty * 8;
  }

  if (evalRes.engineTelemetry.reliabilityTempDelta < 0 || evalRes.engineTelemetry.operatingTempC >= 106) {
    issues.push({
      id: 'thermal_overheat',
      severity: evalRes.engineTelemetry.reliabilityTempDelta <= -2 ? 'high' : 'medium',
      title: `Suhu Operasi Mesin Tinggi (${evalRes.engineTelemetry.operatingTempC}°C)`,
      detail: `Ketidakseimbangan Intake/Turbo terhadap Header Exhaust menekan Reliabilitas (${
        evalRes.engineTelemetry.reliabilityTempDelta >= 0
          ? `+${evalRes.engineTelemetry.reliabilityTempDelta}`
          : evalRes.engineTelemetry.reliabilityTempDelta
      }).`,
      recommendation: 'Upgrade Header Exhaust (Inconel) atau Pendinginan & Ketahanan untuk menurunkan suhu kerja.',
    });
    deduction += Math.max(1, -evalRes.engineTelemetry.reliabilityTempDelta) * 7;
  }

  if (evalRes.engineTelemetry.chassisWeightDelta < 0) {
    issues.push({
      id: 'engine_heavy',
      severity: 'medium',
      title: `Bobot Unit Tenaga Berat (${evalRes.engineTelemetry.engineWeightKg} kg)`,
      detail: `Tambahan massa dari Intake/Turbo menekan performa Sasis sebesar ${evalRes.engineTelemetry.chassisWeightDelta} poin.`,
      recommendation: 'Upgrade Header Exhaust ringan untuk memangkas bobot unit tenaga.',
    });
    deduction += Math.abs(evalRes.engineTelemetry.chassisWeightDelta) * 6;
  }

  if (evalRes.handlingProfile.porpoisingRisk >= 0.2) {
    const pct = Math.round(evalRes.handlingProfile.porpoisingRisk * 100);
    issues.push({
      id: 'porpoising',
      severity: pct >= 40 ? 'high' : 'medium',
      title: `Risiko Porpoising Tinggi (${pct}%)`,
      detail: 'Ground clearance lantai mobil terlalu rendah di permukaan bergelombang.',
      recommendation: 'Naikkan ground clearance atau atur Ride Height Trim +1/+2 di Setup Mobil.',
    });
    deduction += Math.round(evalRes.handlingProfile.porpoisingRisk * 25);
  }

  if (evalRes.greyAreaViolations.length > 0) {
    const partNames = evalRes.greyAreaViolations.map((v) => v.shortLabel || v.label).join(', ');
    issues.push({
      id: 'grey_area',
      severity: 'warning',
      title: `Melanggar Batas FIA — Grey Area (${Math.round(evalRes.estimatedDetectionProb * 100)}% Risiko Razia)`,
      detail: `Komponen di atas batas regulasi: ${partNames} (+${evalRes.totalExcess} pt excess).`,
      recommendation: 'Pertahankan jika siap menanggung risiko razia FIA, atau Detune ke Legal untuk aman.',
    });
    deduction += evalRes.totalExcess * 5;
  }

  return {
    issues,
    healthScore: Math.max(0, Math.min(100, Math.round(100 - deduction))),
    evalRes,
  };
}

/**
 * Compare current vs proposed carDesign across all 4 departments and diagnose whether the innovation
 * is optimal, a strategic trade-off, risky Grey Area, or a flawed/imbalanced design.
 */
export function diagnoseCarDesignChange(currentDesign, draftDesign, regulations = {}) {
  const currentEval = evaluateCarDesign(currentDesign, regulations);
  const draftEval = evaluateCarDesign(draftDesign, regulations);

  const statDeltas = {
    engine: draftEval.dominantStats.engine - currentEval.dominantStats.engine,
    aero: draftEval.dominantStats.aero - currentEval.dominantStats.aero,
    chassis: draftEval.dominantStats.chassis - currentEval.dominantStats.chassis,
    reliability: draftEval.dominantStats.reliability - currentEval.dominantStats.reliability,
  };
  const systemDelta =
    (draftEval.systemTelemetry?.systemRating ?? 0) -
    (currentEval.systemTelemetry?.systemRating ?? 0);
  const netStatDelta =
    statDeltas.engine + statDeltas.aero + statDeltas.chassis + statDeltas.reliability;

  const airflowChanged = currentEval.design.chassis.airflowMode !== draftEval.design.chassis.airflowMode;
  const sidepodChanged = currentEval.design.chassis.sidepodDesign !== draftEval.design.chassis.sidepodDesign;
  const anySubsystemChanged = RD_SUBSYSTEMS.some(
    (sub) => getSubsystemLevel(currentEval.design, sub.id) !== getSubsystemLevel(draftEval.design, sub.id)
  );
  const hasAnyChange = airflowChanged || sidepodChanged || anySubsystemChanged;

  const positives = [];
  const warnings = [];
  const recommendations = [];

  for (const [deptKey, label] of [
    ['aero', 'Aero'],
    ['chassis', 'Sasis'],
    ['engine', 'Mesin'],
    ['reliability', 'Reliabilitas'],
  ]) {
    const d = statDeltas[deptKey];
    if (d > 0) positives.push(`${label} Dominan naik +${d} poin.`);
    else if (d < 0) warnings.push(`${label} Dominan turun ${d} poin.`);
  }
  if (systemDelta > 0) {
    positives.push(`Sistem ECU & Energy Mapping naik +${systemDelta} poin (kalibrasi Push/Save/Deploy makin tajam).`);
  } else if (systemDelta < 0) {
    warnings.push(`Sistem ECU & Energy Mapping turun ${systemDelta} poin.`);
  }

  const currentSynergyIds = new Set(
    (currentEval.synergyProfile?.activeSynergies || []).map((s) => s.id)
  );
  const newlyUnlockedSynergies = (draftEval.synergyProfile?.activeSynergies || []).filter(
    (s) => !currentSynergyIds.has(s.id)
  );
  for (const syn of newlyUnlockedSynergies) {
    positives.push(`Sinergi kreatif aktif: ${syn.label} — ${syn.desc}`);
  }

  const straightLineDelta =
    (draftEval.handlingProfile?.straightLineEfficiency ?? 0) -
    (currentEval.handlingProfile?.straightLineEfficiency ?? 0);
  const isDeliberateLowDragSpec =
    draftEval.design.aero.rearWingAngle < currentEval.design.aero.rearWingAngle &&
    draftEval.aeroBalance.penalty === 0 &&
    straightLineDelta >= 2;
  if (isDeliberateLowDragSpec) {
    positives.push(
      `Low-Drag Spec (+${straightLineDelta} efisiensi trek lurus) memperkuat kecepatan puncak di sirkuit High Speed.`
    );
  }

  const hpDelta = draftEval.engineTelemetry.horsepower - currentEval.engineTelemetry.horsepower;
  if (hpDelta > 0) positives.push(`Output tenaga bertambah +${hpDelta} HP.`);
  else if (hpDelta < 0) warnings.push(`Output tenaga turun ${hpDelta} HP.`);

  const weightDelta = Number(
    (draftEval.engineTelemetry.engineWeightKg - currentEval.engineTelemetry.engineWeightKg).toFixed(1)
  );
  if (weightDelta <= -0.3) positives.push(`Bobot mesin berkurang ${Math.abs(weightDelta)} kg.`);

  if (sidepodChanged) {
    const sp = SIDEPOD_DESIGNS[draftEval.design.chassis.sidepodDesign];
    if (sp?.dragDelta < 0) positives.push(`Sidepod ${sp.label.split(' (')[0]} memangkas drag trek lurus.`);
    if (sp?.coolingDelta > 0) positives.push(`Sidepod ${sp.label.split(' (')[0]} menambah margin pendinginan.`);
  }
  if (airflowChanged) {
    const mode = AIRFLOW_MODES[draftEval.design.chassis.airflowMode];
    if (mode?.id === 'outwash') {
      positives.push('Airflow Outwash meningkatkan efisiensi downforce puncak sasis.');
    } else if (mode?.id === 'inwash') {
      positives.push('Airflow Inwash mengurangi dirty air & memperlonggar batas legalitas FIA (+2).');
    }
  }

  let newTechnicalPenalty = false;
  let newMildTradeoff = false;

  // Aero Balance Check
  const aeroPenaltyDelta = draftEval.aeroBalance.penalty - currentEval.aeroBalance.penalty;
  if (aeroPenaltyDelta > 0) {
    newTechnicalPenalty = true;
    const degDiff = (draftEval.aeroBalance.absDiff * 0.25).toFixed(2).replace(/\.00$/, '.0');
    warnings.push(
      `Memicu penalti Aero Balance (-${draftEval.aeroBalance.penalty} Aero) karena selisih sayap ${degDiff}° (${
        draftEval.aeroBalance.status === 'front_heavy' ? 'Front-Heavy' : 'Rear-Heavy'
      }).`
    );
    recommendations.push(
      draftEval.aeroBalance.status === 'front_heavy'
        ? 'Seimbangkan dengan menaikkan Sudut Sayap Belakang atau mengurangi Sayap Depan.'
        : 'Seimbangkan dengan menaikkan Sudut Sayap Depan atau mengurangi Sayap Belakang.'
    );
  } else if (aeroPenaltyDelta < 0) {
    positives.push('Mengurangi/memperbaiki ketidakseimbangan sayap depan-belakang.');
  }

  // Engine Thermal Check
  const tempRelDelta =
    draftEval.engineTelemetry.reliabilityTempDelta - currentEval.engineTelemetry.reliabilityTempDelta;
  const tempDiff = Number(
    (draftEval.engineTelemetry.operatingTempC - currentEval.engineTelemetry.operatingTempC).toFixed(1)
  );
  if (tempRelDelta < 0) {
    newTechnicalPenalty = true;
    warnings.push(
      `Suhu mesin naik menjadi ${draftEval.engineTelemetry.operatingTempC}°C sehingga Reliabilitas tertekan.`
    );
    recommendations.push(
      'Upgrade Header Exhaust atau Pendinginan & Ketahanan agar suhu kembali stabil.'
    );
  } else if (tempDiff >= 0.8 && draftEval.engineTelemetry.operatingTempC >= 105) {
    newMildTradeoff = true;
    warnings.push(`Suhu operasi mesin menghangat +${tempDiff}°C (${draftEval.engineTelemetry.operatingTempC}°C).`);
  }

  // Engine Weight -> Chassis Penalty Check
  const chassisWtDelta =
    draftEval.engineTelemetry.chassisWeightDelta - currentEval.engineTelemetry.chassisWeightDelta;
  if (chassisWtDelta < 0) {
    newTechnicalPenalty = true;
    warnings.push(
      `Tambahan bobot unit tenaga (${draftEval.engineTelemetry.engineWeightKg} kg) memberi penalti ke Sasis.`
    );
    recommendations.push('Kompensasi dengan Header Exhaust ringan atau upgrade komponen Sasis.');
  }

  // Porpoising Risk Check
  const porpDelta = draftEval.handlingProfile.porpoisingRisk - currentEval.handlingProfile.porpoisingRisk;
  if (porpDelta >= 0.15 && draftEval.handlingProfile.porpoisingRisk >= 0.2) {
    newTechnicalPenalty = true;
    warnings.push(
      `Risiko porpoising naik menjadi ${Math.round(draftEval.handlingProfile.porpoisingRisk * 100)}%.`
    );
    recommendations.push('Pertimbangkan menaikkan Ride Height Trim di Setup Mobil pada trek bergelombang.');
  }

  // Sidepod Cooling Margin Trade-off
  if (draftEval.handlingProfile.coolingMargin < currentEval.handlingProfile.coolingMargin) {
    newMildTradeoff = true;
    warnings.push(
      `Margin pendinginan sidepod menyempit (${draftEval.handlingProfile.coolingMargin}).`
    );
    if (statDeltas.reliability < 0) {
      recommendations.push('Tingkatkan Pendinginan & Ketahanan untuk menutup turunnya margin pendinginan.');
    }
  }

  // Grey Area Check
  const addedGreyExcess = Math.max(0, draftEval.totalExcess - currentEval.totalExcess);
  if (addedGreyExcess > 0) {
    warnings.push(
      `Melewati batas regulasi FIA (+${addedGreyExcess} pt excess), risiko razia menjadi ${Math.round(
        draftEval.estimatedDetectionProb * 100
      )}%.`
    );
    recommendations.push('Pastikan siap menghadapi pengawasan Steward atau sesuaikan ke batas legal.');
  }

  const hasPositiveStatDelta = Object.values(statDeltas).some((d) => d > 0) || systemDelta > 0;
  const hasNegativeStatDelta = Object.values(statDeltas).some((d) => d < 0) || systemDelta < 0;
  const effectiveCombinedDelta = netStatDelta + systemDelta;

  let verdict = 'optimal';
  let title = 'INOVASI OPTIMAL';
  let tone = 'success';
  let summary = 'Perubahan meningkatkan performa mobil secara bersih tanpa memicu bottleneck teknis baru.';

  if (!hasAnyChange) {
    verdict = 'unchanged';
    title = 'BELUM ADA PERUBAHAN';
    tone = 'neutral';
    summary = 'Geser slider sub-komponen atau ubah filosofi desain untuk melihat evaluasi Kepala Teknisi.';
  } else if (isDeliberateLowDragSpec && effectiveCombinedDelta >= -2 && addedGreyExcess === 0 && !newTechnicalPenalty) {
    verdict = 'tradeoff';
    title = 'TRADE-OFF STRATEGIS (LOW-DRAG SPEC)';
    tone = 'info';
    summary =
      'Sayap belakang dilandaikan secara sengaja untuk mengejar kecepatan puncak di sirkuit High Speed sambil menjaga keseimbangan aero.';
  } else if (effectiveCombinedDelta < 0 || (effectiveCombinedDelta === 0 && newTechnicalPenalty)) {
    verdict = 'bad';
    title = 'DESAIN BERMASALAH / TIDAK SEIMBANG';
    tone = 'danger';
    summary =
      effectiveCombinedDelta < 0
        ? `Net performa mobil turun (${effectiveCombinedDelta} poin total) atau memicu penalti teknis baru.`
        : 'Perubahan memicu penalti keseimbangan/suhu baru tanpa peningkatan net rating.';
  } else if (addedGreyExcess > 0) {
    verdict = 'risky_grey';
    title = 'INOVASI BERISIKO (GREY AREA FIA)';
    tone = 'warning';
    summary = `Performa naik (+${effectiveCombinedDelta} net poin), namun desain memasuki zona terlarang FIA (risiko razia ${Math.round(
      draftEval.estimatedDetectionProb * 100
    )}%).`;
  } else if ((hasPositiveStatDelta && hasNegativeStatDelta) || newMildTradeoff || newTechnicalPenalty) {
    verdict = 'tradeoff';
    title = 'TRADE-OFF STRATEGIS';
    tone = 'info';
    summary =
      'Inovasi meningkatkan area tertentu dengan pengorbanan terukur di sektor lain. Periksa catatan penyeimbang di bawah.';
  } else if (effectiveCombinedDelta === 0 && newlyUnlockedSynergies.length === 0) {
    summary = 'Penyesuaian halus tanpa penalti tambahan (dampak netral terhadap rating 4 departemen).';
  }

  return {
    verdict,
    title,
    summary,
    tone,
    hasAnyChange,
    statDeltas,
    systemDelta,
    netStatDelta,
    newlyUnlockedSynergies,
    positives,
    warnings,
    recommendations,
    currentEval,
    draftEval,
  };
}
