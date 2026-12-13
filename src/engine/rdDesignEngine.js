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

const VALID_DEPARTMENTS = new Set(['aero', 'chassis', 'engine', 'reliability']);
const DEPT_DISPLAY_NAMES = {
  aero: 'Aero',
  chassis: 'Sasis',
  engine: 'Mesin',
  reliability: 'Reliabilitas',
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
];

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
    Math.abs(weightDeltaKg) >= 2.0 ? clampInt(-weightDeltaKg * 0.25, -2, 2) : 0;

  const frontWing = design.aero.frontWingAngle;
  const rearWing = design.aero.rearWingAngle;
  const diff = frontWing - rearWing;
  const absDiff = Math.abs(diff);
  const aeroBalancePenalty = absDiff <= 6 ? 0 : Math.min(4, Math.floor((absDiff - 4) / 3));
  const aeroBalanceStatus =
    absDiff <= 6 ? 'optimal' : diff > 0 ? 'front_heavy' : 'rear_heavy';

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

  return {
    design,
    dominantStats: {
      engine: dominantEngine,
      aero: dominantAero,
      reliability: dominantReliability,
      chassis: dominantChassis,
    },
    aeroBalance: {
      diff,
      absDiff,
      penalty: aeroBalancePenalty,
      status: aeroBalanceStatus,
    },
    effectiveAllowances,
    greyAreaViolations,
    isGreyAreaActive: greyAreaViolations.length > 0,
    totalExcess,
    totalCompliancePenalty,
    estimatedDetectionProb,
    handlingProfile: {
      frontGrip: frontWing,
      rearDownforce: rearWing,
      straightLineEfficiency: clampInt(100 - (rearWing - 70) * 0.45 - sidepodMeta.dragDelta * 2, 40, 100),
      dirtyAirFactor: airflowMeta.dirtyAirFactor,
      coolingMargin: sidepodMeta.coolingDelta,
      porpoisingRisk,
    },
    engineTelemetry: {
      turboEnabled,
      horsepower,
      engineWeightKg,
      weightDeltaKg,
      operatingTempC,
      thermalImbalance: Number(thermalImbalance.toFixed(2)),
      reliabilityTempDelta,
      chassisWeightDelta,
    },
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
  return {
    coolingDurability: clampInt(
      patch.coolingDurability ?? curDept.coolingDurability,
      MIN_DESIGN_LEVEL,
      MAX_DESIGN_LEVEL
    ),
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

  const currentDominantStat = currentEval.dominantStats[department];
  const projectedDominantStat = projectedEval.dominantStats[department];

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

export const DEFAULT_CAR_SETUP = {
  wingTrim: 0,
  rideHeightTrim: 0,
  coolingTrim: 0,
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

  // 3. Airflow & cooling trim
  if (airflowMeta.id === 'outwash') {
    delta += 0.25;
  }
  delta += -setup.coolingTrim * 0.18;

  const effectiveCarScoreDelta = Number(clampNumber(delta, -2.5, 2.5).toFixed(1));

  const rawWear =
    1 +
    porpoisingRisk * 0.12 -
    setup.rideHeightTrim * 0.03 +
    (profile.isBumpy && setup.rideHeightTrim < 0 ? 0.05 : 0) +
    (evalRes.aeroBalance.penalty > 0 ? 0.03 : 0);
  const tyreWearMult = Number(clampNumber(rawWear, 0.9, 1.14).toFixed(2));

  const rawMech =
    1 -
    sidepodMeta.coolingDelta * 0.025 -
    setup.coolingTrim * 0.07 +
    (evalRes.engineTelemetry?.thermalImbalance || 0) * 0.015;
  const mechDnfMult = Number(clampNumber(rawMech, 0.78, 1.28).toFixed(2));

  const overtakeBonus = Number(
    clampNumber(airflowMeta.id === 'inwash' ? 0.08 : -0.06, -0.12, 0.12).toFixed(2)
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
