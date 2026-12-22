/**
 * Pure R&D Grey Area (Black-Ops Hardware) catalog, race physics profile,
 * cross-department synergy mitigations, 3-layer detection, dossier tracking,
 * and post-season FIA Tribunal evaluation engine.
 *
 * Standalone module with no Zustand/store/UI dependencies.
 */

export const RIVAL_PROTEST_P1_THRESHOLD = 3;
export const TRIBUNAL_EVIDENCE_THRESHOLD = 35;

export const GREY_AREA_DETECTION_LAYERS = {
  stealth_protest: {
    id: 'stealth_protest',
    label: 'Stealth (Rival Protest)',
    shortLabel: 'Stealth',
    desc: '0% peluang terdeteksi razia acak. Hanya terbuka via Protes Resmi rival (mis. P1 3x beruntun) atau audit khusus.',
  },
  conditional_signature: {
    id: 'conditional_signature',
    label: 'Signature / Conditional',
    shortLabel: 'Conditional',
    desc: 'Peluang deteksi bergantung pada karakter sirkuit, periode Safety Car, dan intensitas pemakaian mode agresif.',
  },
  physical_parc_ferme: {
    id: 'physical_parc_ferme',
    label: 'Physical Check (Parc Fermé)',
    shortLabel: 'Physical',
    desc: 'Terdeteksi lewat inspeksi fisik & timbangan pasca-balap sesuai tingkat ketegasan regulasi FIA.',
  },
};

const PHYSICAL_STRICTNESS_MULT = {
  Lenient: 0.45,
  Balanced: 0.8,
  Strict: 1.15,
  'Zero-Tolerance': 1.45,
};

export const GREY_AREA_HARDWARE_CATALOG = [
  {
    id: 'ga_super_capacitor',
    name: 'Super Capacitor',
    department: 'system',
    detectionLayer: 'conditional_signature',
    toggleable: true,
    installCost: 7_500_000,
    stripCost: 2_000_000,
    compliancePenalty: 12,
    raceEffects: {
      slowCornerExitDelta: -0.24,
      straightAccelDelta: -0.15,
      highSpeedCornerDelta: 0,
      qualiBoostDelta: -0.10,
      tyreDegMultiplier: 1.04,
      overheatPenaltyMultiplier: 1.0,
      lap1StartPenaltySec: 0,
      topSpeedDragPenalty: 0,
    },
    riskModifiers: {
      heavyCrashProbDelta: 0.018,
      wetCrashMultiplier: 1.8,
      wornTyreCrashMultiplier: 1.5,
      mechDnfProbDelta: 0.015,
      bumpyDnfMultiplier: 1.0,
      overheatDnfMultiplier: 1.4,
      dsqOnFail: false,
      crashReason: 'Super Capacitor Snap Oversteer',
      dnfReason: 'Super Capacitor Overload',
    },
    synergyMitigations: [
      {
        source: 'reliability.cooling',
        reduces: 'mechDnfProbDelta',
        factor: 0.35,
        label: 'Pendinginan Reliabilitas Kuat',
      },
      {
        source: 'ga_dielectric_cooling',
        reduces: 'mechDnfProbDelta',
        factor: 0.45,
        label: 'Dielectric Cooling',
      },
      {
        source: 'aero.downforce',
        reduces: 'heavyCrashProbDelta',
        factor: 0.25,
        label: 'Downforce Aero Tinggi',
      },
    ],
    detectionConfig: {
      baseProb: 0.07,
      scalesWithDeployUsage: true,
      scalesWithStopAndGo: false,
      scalesWithSafetyCar: false,
      protestP1Threshold: null,
    },
    loopholeLabel: 'Super Capacitor Illegal Deployment Spike',
    description:
      'Hardware penyimpan listrik sementara yang melepas daya secara instan dan brutal ke motor listrik di tikungan pelan & awal lurusan. Rawan wheelspin/heavy crash & overload.',
  },
  {
    id: 'ga_centrifugal_supercharger',
    name: 'Centrifugal Supercharger + Clutch',
    department: 'engine',
    detectionLayer: 'conditional_signature',
    toggleable: true,
    installCost: 8_000_000,
    stripCost: 2_200_000,
    compliancePenalty: 13,
    raceEffects: {
      slowCornerExitDelta: -0.20,
      straightAccelDelta: -0.12,
      highSpeedCornerDelta: -0.04,
      qualiBoostDelta: -0.09,
      tyreDegMultiplier: 1.0,
      overheatPenaltyMultiplier: 1.0,
      lap1StartPenaltySec: 0,
      topSpeedDragPenalty: 0.07,
    },
    riskModifiers: {
      heavyCrashProbDelta: 0,
      wetCrashMultiplier: 1.0,
      wornTyreCrashMultiplier: 1.0,
      mechDnfProbDelta: 0.016,
      bumpyDnfMultiplier: 1.0,
      overheatDnfMultiplier: 1.25,
      dsqOnFail: false,
      crashReason: null,
      dnfReason: 'Supercharger Clutch Snap',
    },
    synergyMitigations: [
      {
        source: 'reliability.forging',
        reduces: 'mechDnfProbDelta',
        factor: 0.30,
        label: 'Forging Internal Kuat',
      },
      {
        source: 'reliability.lubrication',
        reduces: 'mechDnfProbDelta',
        factor: 0.25,
        label: 'Lubrikasi Presisi',
      },
    ],
    detectionConfig: {
      baseProb: 0.06,
      scalesWithDeployUsage: false,
      scalesWithStopAndGo: true,
      scalesWithSafetyCar: true,
      protestP1Threshold: null,
    },
    loopholeLabel: 'Supercharger Mechanical Clutch Signature',
    description:
      'Turbo dengan kopling mekanis yang menghilangkan lag secara instan tanpa MGU-H. Suara kopling rawan terdengar saat RPM rendah (stop-and-go / Safety Car).',
  },
  {
    id: 'ga_stealth_oil_burn',
    name: 'Stealth Oil-Burn Injection',
    department: 'engine',
    detectionLayer: 'stealth_protest',
    toggleable: true,
    installCost: 6_500_000,
    stripCost: 1_800_000,
    compliancePenalty: 10,
    raceEffects: {
      slowCornerExitDelta: -0.06,
      straightAccelDelta: -0.14,
      highSpeedCornerDelta: -0.05,
      qualiBoostDelta: -0.24,
      tyreDegMultiplier: 1.0,
      overheatPenaltyMultiplier: 1.05,
      lap1StartPenaltySec: 0,
      topSpeedDragPenalty: 0,
    },
    riskModifiers: {
      heavyCrashProbDelta: 0,
      wetCrashMultiplier: 1.0,
      wornTyreCrashMultiplier: 1.0,
      mechDnfProbDelta: 0.013,
      bumpyDnfMultiplier: 1.0,
      overheatDnfMultiplier: 1.35,
      dsqOnFail: false,
      crashReason: null,
      dnfReason: 'Oil-Burn Engine Overheat',
    },
    synergyMitigations: [
      {
        source: 'reliability.lubrication',
        reduces: 'mechDnfProbDelta',
        factor: 0.30,
        label: 'Lubrikasi Presisi',
      },
      {
        source: 'reliability.cooling',
        reduces: 'mechDnfProbDelta',
        factor: 0.25,
        label: 'Pendinginan Reliabilitas Kuat',
      },
      {
        source: 'ga_dielectric_cooling',
        reduces: 'mechDnfProbDelta',
        factor: 0.40,
        label: 'Dielectric Cooling',
      },
    ],
    detectionConfig: {
      baseProb: 0,
      scalesWithDeployUsage: false,
      scalesWithStopAndGo: false,
      scalesWithSafetyCar: false,
      protestP1Threshold: 3,
    },
    loopholeLabel: 'Auxiliary Oil-Burn Injection',
    description:
      'Injeksi oli beraditif khusus ke ruang bakar untuk lonjakan tenaga kualifikasi & overtake. Tak terdeteksi razia biasa — hanya terbongkar via Protes Resmi rival (P1 3x beruntun).',
  },
  {
    id: 'ga_4ws_suspension',
    name: '4-Wheel Steering (4WS) System',
    department: 'chassis',
    detectionLayer: 'physical_parc_ferme',
    toggleable: false,
    installCost: 8_500_000,
    stripCost: 2_500_000,
    compliancePenalty: 15,
    raceEffects: {
      slowCornerExitDelta: -0.20,
      straightAccelDelta: 0,
      highSpeedCornerDelta: -0.24,
      qualiBoostDelta: -0.16,
      tyreDegMultiplier: 0.96,
      overheatPenaltyMultiplier: 1.0,
      lap1StartPenaltySec: 1.65,
      topSpeedDragPenalty: 0,
    },
    riskModifiers: {
      heavyCrashProbDelta: 0.024,
      wetCrashMultiplier: 1.4,
      wornTyreCrashMultiplier: 1.25,
      mechDnfProbDelta: 0.008,
      bumpyDnfMultiplier: 1.7,
      overheatDnfMultiplier: 1.0,
      dsqOnFail: false,
      crashReason: '4WS Rear Actuator Lock-Up Crash',
      dnfReason: '4WS Rear Steering Failure',
    },
    synergyMitigations: [
      {
        source: 'chassis.suspension',
        reduces: 'heavyCrashProbDelta',
        factor: 0.30,
        label: 'Suspensi Sasis Kokoh',
      },
    ],
    detectionConfig: {
      baseProb: 0.24,
      scalesWithDeployUsage: false,
      scalesWithStopAndGo: false,
      scalesWithSafetyCar: false,
      protestP1Threshold: null,
    },
    loopholeLabel: 'Illegal 4-Wheel Steering Rear Suspension',
    description:
      'Aktuator suspensi belakang membuat roda belakang ikut berbelok tipis untuk cornering super tajam. Menambah bobot buritan (start Lap 1 berat) dan risiko heavy crash ekstrem.',
  },
  {
    id: 'ga_hidden_ballast',
    name: 'Depletable / Hidden Ballast',
    department: 'chassis',
    detectionLayer: 'physical_parc_ferme',
    toggleable: false,
    installCost: 5_500_000,
    stripCost: 1_500_000,
    compliancePenalty: 14,
    raceEffects: {
      slowCornerExitDelta: -0.11,
      straightAccelDelta: -0.10,
      highSpeedCornerDelta: -0.12,
      qualiBoostDelta: -0.14,
      tyreDegMultiplier: 0.88,
      overheatPenaltyMultiplier: 1.0,
      lap1StartPenaltySec: 0,
      topSpeedDragPenalty: 0,
    },
    riskModifiers: {
      heavyCrashProbDelta: 0.011,
      wetCrashMultiplier: 1.3,
      wornTyreCrashMultiplier: 1.2,
      mechDnfProbDelta: 0.002,
      bumpyDnfMultiplier: 1.2,
      overheatDnfMultiplier: 1.0,
      dsqOnFail: true,
      crashReason: 'Ballast CoG Shift Braking Crash',
      dnfReason: 'Ballast Tank Mounting Failure',
    },
    synergyMitigations: [
      {
        source: 'chassis.brakes',
        reduces: 'heavyCrashProbDelta',
        factor: 0.35,
        label: 'Sistem Rem Sasis Kuat',
      },
    ],
    detectionConfig: {
      baseProb: 0.26,
      scalesWithDeployUsage: false,
      scalesWithStopAndGo: false,
      scalesWithSafetyCar: false,
      protestP1Threshold: null,
    },
    loopholeLabel: 'Depletable Hidden Ballast Tank',
    description:
      'Mobil berjalan lebih ringan dari batas bobot minimum selama balap untuk pace & degradasi ban unggul. Gagal timbangan Parc Fermé berujung diskualifikasi (DSQ) instan.',
  },
  {
    id: 'ga_hollow_lattice_alloy',
    name: '3D-Printed Hollow-Lattice Alloy',
    department: 'reliability',
    detectionLayer: 'stealth_protest',
    toggleable: false,
    installCost: 7_000_000,
    stripCost: 2_000_000,
    compliancePenalty: 11,
    raceEffects: {
      slowCornerExitDelta: -0.05,
      straightAccelDelta: -0.09,
      highSpeedCornerDelta: -0.05,
      qualiBoostDelta: -0.08,
      tyreDegMultiplier: 0.98,
      overheatPenaltyMultiplier: 0.85,
      lap1StartPenaltySec: 0,
      topSpeedDragPenalty: 0,
    },
    riskModifiers: {
      heavyCrashProbDelta: 0,
      wetCrashMultiplier: 1.0,
      wornTyreCrashMultiplier: 1.0,
      mechDnfProbDelta: 0.014,
      bumpyDnfMultiplier: 1.85,
      overheatDnfMultiplier: 1.5,
      dsqOnFail: false,
      crashReason: null,
      dnfReason: 'Hollow-Lattice Alloy Brittle Fracture',
    },
    synergyMitigations: [
      {
        source: 'reliability.cooling',
        reduces: 'mechDnfProbDelta',
        factor: 0.35,
        label: 'Pendinginan Reliabilitas Kuat',
      },
      {
        source: 'ga_dielectric_cooling',
        reduces: 'mechDnfProbDelta',
        factor: 0.45,
        label: 'Dielectric Cooling',
      },
    ],
    detectionConfig: {
      baseProb: 0,
      scalesWithDeployUsage: false,
      scalesWithStopAndGo: false,
      scalesWithSafetyCar: false,
      protestP1Threshold: 3,
      costCapAuditWeight: 1.5,
    },
    loopholeLabel: 'Exotic Hollow-Lattice Manufacturing Alloy',
    description:
      'Material logam cetak 3D berongga (non-beracun, melanggar aturan manufaktur eksotis/Cost Cap) yang ringan & tahan panas. Brittle terhadap kerb keras dan overheat ekstrem.',
  },
  {
    id: 'ga_dielectric_cooling',
    name: 'Dielectric Micro-Channel Cooling',
    department: 'reliability',
    detectionLayer: 'physical_parc_ferme',
    toggleable: true,
    installCost: 6_000_000,
    stripCost: 1_800_000,
    compliancePenalty: 11,
    raceEffects: {
      slowCornerExitDelta: -0.03,
      straightAccelDelta: -0.04,
      highSpeedCornerDelta: 0,
      qualiBoostDelta: -0.04,
      tyreDegMultiplier: 1.0,
      overheatPenaltyMultiplier: 0.55,
      lap1StartPenaltySec: 0,
      topSpeedDragPenalty: 0,
    },
    riskModifiers: {
      heavyCrashProbDelta: 0,
      wetCrashMultiplier: 1.0,
      wornTyreCrashMultiplier: 1.0,
      mechDnfProbDelta: 0.011,
      bumpyDnfMultiplier: 1.2,
      overheatDnfMultiplier: 0.8,
      dsqOnFail: false,
      crashReason: null,
      dnfReason: 'Dielectric Cooling Safe-Mode Shutdown',
    },
    synergyMitigations: [
      {
        source: 'reliability.cooling',
        reduces: 'mechDnfProbDelta',
        factor: 0.25,
        label: 'Saluran Pendingin Terkalibrasi',
      },
    ],
    detectionConfig: {
      baseProb: 0.20,
      scalesWithDeployUsage: false,
      scalesWithStopAndGo: false,
      scalesWithSafetyCar: false,
      protestP1Threshold: null,
    },
    loopholeLabel: 'High-Pressure Dielectric Micro-Channel Cooling',
    description:
      'Sistem pendingin fluida dielektrik saluran mikro (non-beracun) untuk meredam overheat & memitigasi risiko failure komponen Grey Area lain. Bocor memicu safe-mode shutdown bersih.',
  },
];

const CATALOG_MAP = new Map(GREY_AREA_HARDWARE_CATALOG.map((item) => [item.id, item]));

export function getGreyAreaHardwareById(id) {
  return CATALOG_MAP.get(id) || null;
}

export function getActiveTeamGreyAreaParts(team) {
  const ids = Array.isArray(team?.installedGreyAreaParts) ? team.installedGreyAreaParts : [];
  if (ids.length === 0) return [];
  const seen = new Set();
  const result = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    const item = CATALOG_MAP.get(id);
    if (item) {
      seen.add(id);
      result.push(item);
    }
  }
  return result;
}

export function isGreyAreaPartEngaged(team, part) {
  if (!part) return false;
  if (!part.toggleable) return true;
  const toggles = team?.activeGreyAreaToggles || {};
  return toggles[part.id] !== false;
}

/**
 * Derive coarse circuit profile keyword from circuit metadata if not explicitly passed.
 */
export function resolveCircuitGreyAreaProfile(circuit = null, explicitProfile = null) {
  if (explicitProfile && typeof explicitProfile === 'string') {
    return explicitProfile;
  }
  if (!circuit) return 'balanced';

  const typeStr = String(circuit.type || circuit.category || circuit.characteristics || '').toLowerCase();
  const nameStr = String(circuit.name || '').toLowerCase();
  const lengthKm = Number(circuit.lengthKm || 5.0);
  const corners = Number(circuit.corners || circuit.turns || 14);
  const straights = String(circuit.straightLevel || '').toLowerCase();

  if (
    typeStr.includes('street') ||
    typeStr.includes('stop') ||
    nameStr.includes('monaco') ||
    nameStr.includes('singapore') ||
    nameStr.includes('baku') ||
    nameStr.includes('las vegas')
  ) {
    if (typeStr.includes('street') || corners >= 16 || nameStr.includes('monaco') || nameStr.includes('singapore')) {
      return 'stop_and_go';
    }
  }

  if (
    typeStr.includes('bumpy') ||
    nameStr.includes('sebring') ||
    nameStr.includes('interlagos') ||
    nameStr.includes('austin') ||
    nameStr.includes('cota') ||
    nameStr.includes('baku')
  ) {
    return 'bumpy';
  }

  if (
    typeStr.includes('speed') ||
    typeStr.includes('power') ||
    straights.includes('high') ||
    nameStr.includes('monza') ||
    nameStr.includes('spa') ||
    nameStr.includes('jeddah') ||
    lengthKm >= 5.8
  ) {
    return 'high_speed';
  }

  if (typeStr.includes('technical') || corners >= 15) {
    return 'technical';
  }

  return 'balanced';
}

function isSynergySourceActive(source, team, installedSet, carDesignEval = null) {
  const perf = team?.performance || {};
  const design = carDesignEval?.design || team?.carDesign || {};
  const relLevel = Number(perf.reliability ?? 80);
  const aeroLevel = Number(perf.aero ?? 80);
  const chassisLevel = Number(perf.chassis ?? 80);

  switch (source) {
    case 'ga_dielectric_cooling':
      return installedSet.has('ga_dielectric_cooling') && isGreyAreaPartEngaged(team, getGreyAreaHardwareById('ga_dielectric_cooling'));
    case 'reliability.cooling':
      return Number(design?.reliability?.coolingDurability ?? relLevel) >= 82 || relLevel >= 82;
    case 'reliability.forging':
      return Number(design?.reliability?.internalStrength ?? relLevel) >= 82 ||
        design?.reliability?.forgingType === 'reinforced_endurance' ||
        relLevel >= 82;
    case 'reliability.lubrication':
      return Number(design?.reliability?.lubricationLevel ?? relLevel) >= 82 ||
        design?.reliability?.lubricationType === 'high_pressure' ||
        relLevel >= 82;
    case 'aero.downforce':
      return aeroLevel >= 82 || Number(carDesignEval?.physicsTelemetry?.downforceKg ?? 0) >= 1700;
    case 'chassis.suspension':
      return chassisLevel >= 82 || Number(design?.chassis?.suspensionStiffness ?? chassisLevel) >= 82;
    case 'chassis.brakes':
      return chassisLevel >= 82 || design?.chassis?.brakeType === 'high_thermal_discs';
    default:
      return false;
  }
}

/**
 * Evaluate active cross-department synergy mitigations and warnings for installed Grey Area parts.
 */
export function evaluateGreyAreaSynergies(team, carDesignEval = null) {
  const activeParts = getActiveTeamGreyAreaParts(team);
  const installedSet = new Set(activeParts.map((p) => p.id));
  const activeMitigations = [];
  const partMitigationMap = {};
  const summaryWarnings = [];

  for (const part of activeParts) {
    const mitList = [];
    let mechFactor = 1;
    let crashFactor = 1;

    for (const mit of part.synergyMitigations || []) {
      const active = isSynergySourceActive(mit.source, team, installedSet, carDesignEval);
      const entry = { ...mit, partId: part.id, active };
      mitList.push(entry);
      if (active) {
        activeMitigations.push(entry);
        if (mit.reduces === 'mechDnfProbDelta') {
          mechFactor *= 1 - mit.factor;
        } else if (mit.reduces === 'heavyCrashProbDelta') {
          crashFactor *= 1 - mit.factor;
        }
      }
    }

    partMitigationMap[part.id] = {
      mitigations: mitList,
      mechRiskMult: Number(Math.max(0.25, mechFactor).toFixed(3)),
      crashRiskMult: Number(Math.max(0.3, crashFactor).toFixed(3)),
    };

    const engaged = isGreyAreaPartEngaged(team, part);
    if (!engaged) continue;

    if (part.id === 'ga_super_capacitor' && mechFactor >= 0.99) {
      summaryWarnings.push({
        id: `ga_warn_${part.id}_cooling`,
        severity: 'high',
        title: 'Super Capacitor Tanpa Mitigasi Pendinginan',
        detail:
          'Risiko Engine/System Failure dari Super Capacitor sedang penuh karena Pendinginan Reliabilitas < 82 dan Dielectric Cooling tidak aktif.',
        recommendation:
          'Tingkatkan Reliabilitas/Cooling ke >= 82 atau aktifkan Dielectric Micro-Channel Cooling untuk meredam risiko DNF.',
      });
    } else if (part.id === 'ga_4ws_suspension') {
      summaryWarnings.push({
        id: `ga_warn_${part.id}`,
        severity: 'high',
        title: '4WS Aktif: Start Lap 1 Berat & Risiko Heavy Crash Tinggi',
        detail:
          'Aktuator suspensi belakang menambah kecepatan cornering, tetapi memicu penalti akselerasi start Lap 1 dan risiko heavy crash di lintasan bumpy.',
        recommendation:
          'Pastikan suspensi sasis kokoh (>= 82) dan pertimbangkan mencopot 4WS di sirkuit sempit/bergelombang.',
      });
    } else if (part.id === 'ga_hidden_ballast') {
      summaryWarnings.push({
        id: `ga_warn_${part.id}`,
        severity: 'warning',
        title: 'Hidden Ballast Aktif: Ancaman DSQ Parc Fermé',
        detail:
          'Jika mobil gagal lolos penimbangan pasca-balap FIA, tim terancam diskualifikasi (DSQ) instan serta denda besar.',
        recommendation:
          'Pertimbangkan mencopot ballast sebelum regulasi Zero-Tolerance atau saat Dossier mendekati ambang Sidang.',
      });
    } else if (part.id === 'ga_hollow_lattice_alloy' && mechFactor >= 0.99) {
      summaryWarnings.push({
        id: `ga_warn_${part.id}_brittle`,
        severity: 'medium',
        title: 'Hollow-Lattice Alloy Rentan Retak Mendadak',
        detail:
          'Material berongga bersifat brittle saat menghantam kerb tinggi atau mengalami overheat tanpa pendinginan memadai.',
        recommendation:
          'Padukan dengan Pendinginan Reliabilitas >= 82 atau Dielectric Cooling untuk menurunkan risiko brittle fracture.',
      });
    } else if (part.id === 'ga_centrifugal_supercharger' && mechFactor >= 0.99) {
      summaryWarnings.push({
        id: `ga_warn_${part.id}_clutch`,
        severity: 'medium',
        title: 'Supercharger Clutch Belum Termitigasi',
        detail:
          'Kopling mekanis berisiko slip/snap dan suaranya mudah terdeteksi di sirkuit stop-and-go atau saat Safety Car.',
        recommendation:
          'Perkuat Forging/Lubrikasi Reliabilitas atau matikan toggle pada sirkuit berisiko tinggi.',
      });
    }
  }

  return {
    activeMitigations,
    partMitigationMap,
    summaryWarnings,
  };
}

/**
 * Compute aggregate race & qualifying pace modifiers and physical crash/DNF risks
 * for a single car/team from its installed & engaged Grey Area hardware.
 */
export function computeTeamGreyAreaRaceProfile(team, context = {}) {
  const activeParts = getActiveTeamGreyAreaParts(team);
  if (activeParts.length === 0) {
    return {
      activeParts: [],
      engagedParts: [],
      lapTimeDeltaSec: 0,
      qualiDeltaSec: 0,
      tyreWearMult: 1,
      overheatPenaltyMult: 1,
      lap1StartPenaltySec: 0,
      heavyCrashProbDelta: 0,
      mechDnfProbDelta: 0,
      crashReasons: [],
      dnfReasons: [],
      activeMitigations: [],
      lowRpmSignatureExposed: false,
    };
  }

  const circuitProfile = resolveCircuitGreyAreaProfile(context.circuit, context.circuitProfile);
  const trackCondition = context.trackCondition || 'Dry';
  const tyreWear = typeof context.tyreWear === 'number' ? context.tyreWear : 100;
  const isLap1 = Boolean(context.isLap1);
  const isQuali = Boolean(context.isQuali);
  const deployActive = Boolean(context.deployActive);
  const paceMode = context.paceMode || 'balanced';
  const safetyCarActive = Boolean(context.safetyCarActive);
  const driverSkill = typeof context.driverSkill === 'number' ? context.driverSkill : 80;

  const isWet = trackCondition === 'Wet' || trackCondition === 'Damp';
  const isWornTyre = tyreWear < 55;
  const isBumpy = circuitProfile === 'bumpy';
  const isStopAndGo = circuitProfile === 'stop_and_go';
  const isHighSpeed = circuitProfile === 'high_speed';
  const isTechnical = circuitProfile === 'technical';
  const isHotTrack = Boolean(
    context.isHotTrack ||
      Number(context.circuit?.ambientTempC ?? 0) >= 32 ||
      String(context.circuit?.climate || '').toLowerCase().includes('hot')
  );

  const synergy = evaluateGreyAreaSynergies(team, context.carDesignEval || null);
  const engagedParts = activeParts.filter((p) => isGreyAreaPartEngaged(team, p));

  let lapTimeDeltaSec = 0;
  let qualiDeltaSec = 0;
  let tyreWearMult = 1;
  let overheatPenaltyMult = 1;
  let lap1StartPenaltySec = 0;
  let heavyCrashProbDelta = 0;
  let mechDnfProbDelta = 0;
  const crashReasons = [];
  const dnfReasons = [];
  let lowRpmSignatureExposed = false;

  const slowWeight = isStopAndGo ? 1.35 : isTechnical ? 1.15 : isHighSpeed ? 0.65 : 1.0;
  const straightWeight = isHighSpeed ? 1.35 : isStopAndGo ? 0.75 : 1.0;
  const highCornerWeight = isTechnical ? 1.3 : isHighSpeed ? 1.15 : isStopAndGo ? 0.85 : 1.0;

  for (const part of engagedParts) {
    const fx = part.raceEffects || {};
    const risk = part.riskModifiers || {};
    const mit = synergy.partMitigationMap[part.id] || { mechRiskMult: 1, crashRiskMult: 1 };

    let partLapDelta =
      (fx.slowCornerExitDelta || 0) * slowWeight +
      (fx.straightAccelDelta || 0) * straightWeight +
      (fx.highSpeedCornerDelta || 0) * highCornerWeight +
      (fx.topSpeedDragPenalty || 0) * (isHighSpeed ? 1.45 : 1.0);

    // Extra boost when driver pushes/deploys on boost-oriented parts
    if ((part.id === 'ga_super_capacitor' || part.id === 'ga_stealth_oil_burn') && (deployActive || paceMode === 'push')) {
      partLapDelta *= 1.25;
    } else if (part.id === 'ga_super_capacitor' && paceMode === 'conserve') {
      partLapDelta *= 0.65;
    }

    if (isHotTrack && part.id === 'ga_dielectric_cooling') {
      partLapDelta -= 0.14;
    }

    lapTimeDeltaSec += partLapDelta;
    qualiDeltaSec += fx.qualiBoostDelta || 0;
    tyreWearMult *= fx.tyreDegMultiplier ?? 1;
    overheatPenaltyMult *= fx.overheatPenaltyMultiplier ?? 1;

    if (isLap1 && fx.lap1StartPenaltySec) {
      lap1StartPenaltySec += fx.lap1StartPenaltySec;
    }

    // Physical Heavy Crash risk
    let partCrash = risk.heavyCrashProbDelta || 0;
    if (partCrash > 0) {
      if (isWet) partCrash *= risk.wetCrashMultiplier ?? 1;
      if (isWornTyre) partCrash *= risk.wornTyreCrashMultiplier ?? 1;
      if (isBumpy && part.id === 'ga_4ws_suspension') partCrash *= 1.35;
      if ((deployActive || paceMode === 'push') && part.id === 'ga_super_capacitor') {
        partCrash *= 1.25;
      }
      if (driverSkill >= 85 && (part.id === 'ga_super_capacitor' || part.id === 'ga_4ws_suspension')) {
        partCrash *= 0.85;
      }
      partCrash *= mit.crashRiskMult;
      heavyCrashProbDelta += partCrash;
      if (risk.crashReason) crashReasons.push({ partId: part.id, reason: risk.crashReason, weight: partCrash });
    }

    // Physical Mechanical/Engine DNF risk
    let partMech = risk.mechDnfProbDelta || 0;
    if (partMech > 0) {
      if (isBumpy) partMech *= risk.bumpyDnfMultiplier ?? 1;
      if (isHotTrack || paceMode === 'push') partMech *= risk.overheatDnfMultiplier ?? 1;
      partMech *= mit.mechRiskMult;
      mechDnfProbDelta += partMech;
      if (risk.dnfReason) dnfReasons.push({ partId: part.id, reason: risk.dnfReason, weight: partMech });
    }

    if (part.id === 'ga_centrifugal_supercharger' && (isStopAndGo || safetyCarActive)) {
      lowRpmSignatureExposed = true;
    }
  }

  return {
    activeParts,
    engagedParts,
    lapTimeDeltaSec: Number(lapTimeDeltaSec.toFixed(3)),
    qualiDeltaSec: Number((isQuali ? qualiDeltaSec : qualiDeltaSec).toFixed(3)),
    tyreWearMult: Number(tyreWearMult.toFixed(3)),
    overheatPenaltyMult: Number(overheatPenaltyMult.toFixed(3)),
    lap1StartPenaltySec: Number(lap1StartPenaltySec.toFixed(2)),
    heavyCrashProbDelta: Number(heavyCrashProbDelta.toFixed(5)),
    mechDnfProbDelta: Number(mechDnfProbDelta.toFixed(5)),
    crashReasons,
    dnfReasons,
    activeMitigations: synergy.activeMitigations,
    lowRpmSignatureExposed,
  };
}

/**
 * Evaluate the 3-layer detection model for all installed Black-Ops Hardware parts.
 */
export function evaluateGreyAreaHardwareDetection(
  team,
  regulations = {},
  raceContext = {},
  rng = Math.random
) {
  const activeParts = getActiveTeamGreyAreaParts(team);
  if (activeParts.length === 0) {
    return {
      caught: false,
      detections: [],
      primaryDetection: null,
      partProbs: {},
      triggeredRivalProtest: false,
    };
  }

  const strictness = regulations?.scrutineeringStrictness || 'Strict';
  const strictnessMult = PHYSICAL_STRICTNESS_MULT[strictness] ?? 1.0;
  const circuitProfile = resolveCircuitGreyAreaProfile(raceContext.circuit, raceContext.circuitProfile);
  const safetyCarCount = Math.max(0, Number(raceContext.safetyCarCount || 0));
  const deployUsageTicks = Math.max(0, Number(raceContext.deployUsageTicks || 0));
  const lowRpmExposure = Math.max(0, Number(raceContext.lowRpmExposure || 0));
  const complianceOffset = Math.max(0, (85 - (team?.complianceRating ?? 85)) * 0.003);
  const consecutiveP1Wins = Math.max(0, Number(team?.consecutiveP1Wins || 0));
  const suspicionMeter = Math.max(0, Number(team?.suspicionMeter || 0));

  const detections = [];
  const partProbs = {};
  let triggeredRivalProtest = false;

  for (const part of activeParts) {
    const cfg = part.detectionConfig || {};
    const engaged = isGreyAreaPartEngaged(team, part);
    let prob = 0;
    let triggerType = part.detectionLayer;
    let detailReason = '';

    if (part.detectionLayer === 'stealth_protest') {
      const p1Threshold = cfg.protestP1Threshold || RIVAL_PROTEST_P1_THRESHOLD;
      if (consecutiveP1Wins >= p1Threshold || suspicionMeter >= 80) {
        prob = 1;
        triggerType = 'rival_protest';
        triggeredRivalProtest = true;
        detailReason =
          consecutiveP1Wins >= p1Threshold
            ? `Dominasi P1 ${consecutiveP1Wins}x beruntun memicu Protes Resmi tim rival.`
            : `Tingkat kecurigaan paddock (${suspicionMeter}/100) memicu Protes Resmi tim rival.`;
      } else {
        prob = 0;
      }
    } else if (part.detectionLayer === 'conditional_signature') {
      let raw = cfg.baseProb || 0.06;
      if (cfg.scalesWithStopAndGo && circuitProfile === 'stop_and_go') {
        raw += 0.22;
      }
      if (cfg.scalesWithSafetyCar && safetyCarCount > 0) {
        raw += Math.min(0.30, safetyCarCount * 0.12);
      }
      if (cfg.scalesWithSafetyCar && lowRpmExposure > 0) {
        raw += Math.min(0.18, lowRpmExposure * 0.03);
      }
      if (cfg.scalesWithDeployUsage && deployUsageTicks > 0) {
        raw += Math.min(0.28, deployUsageTicks * 0.02);
      }
      raw += complianceOffset;
      if (!engaged) {
        raw *= 0.25;
      }
      prob = Math.max(0, Math.min(0.92, raw));
      detailReason =
        part.id === 'ga_centrifugal_supercharger'
          ? `Anomali akustik kopling mekanis terekam saat RPM rendah (${circuitProfile}, ${safetyCarCount} SC).`
          : `Lonjakan kurva power delivery telemetri terdeteksi (${deployUsageTicks} lap deploy agresif).`;
    } else if (part.detectionLayer === 'physical_parc_ferme') {
      let raw = (cfg.baseProb || 0.2) * strictnessMult + complianceOffset;
      if (!engaged && part.toggleable) {
        raw *= 0.7;
      }
      prob = Math.max(0, Math.min(0.95, raw));
      detailReason =
        part.id === 'ga_hidden_ballast'
          ? 'Mobil gagal memenuhi batas bobot minimum pada timbangan Parc Fermé (DSQ).'
          : part.id === 'ga_4ws_suspension'
          ? 'Inspeksi geometri suspensi belakang mengungkap aktuator 4-Wheel Steering ilegal.'
          : 'Pemeriksaan sistem pendingin Parc Fermé mendeteksi saluran fluida dielektrik bertekanan tinggi.';
    }

    partProbs[part.id] = Number(prob.toFixed(3));

    if (prob > 0 && (prob >= 1 || rng() < prob)) {
      const fineAmount =
        part.id === 'ga_hidden_ballast'
          ? 12_000_000
          : part.detectionLayer === 'stealth_protest'
          ? 10_500_000
          : part.detectionLayer === 'physical_parc_ferme'
          ? 9_000_000
          : 7_500_000;

      detections.push({
        partId: part.id,
        item: part,
        detectionLayer: part.detectionLayer,
        triggerType,
        dsqOnFail: Boolean(part.riskModifiers?.dsqOnFail),
        fineAmount,
        prob: Number(prob.toFixed(3)),
        detailReason,
      });
    }
  }

  return {
    caught: detections.length > 0,
    detections,
    primaryDetection: detections[0] || null,
    partProbs,
    triggeredRivalProtest,
  };
}

/**
 * Append seasonal evidence entries to a team's Grey Area dossier for Post-Season Tribunal review.
 */
export function appendGreyAreaDossierEntries(
  existingDossier = [],
  team,
  raceContext = {},
  detectionResult = null,
  raceRound = 1
) {
  const nextDossier = Array.isArray(existingDossier) ? [...existingDossier] : [];
  const activeParts = getActiveTeamGreyAreaParts(team);
  if (activeParts.length === 0) return nextDossier;

  const circuitProfile = resolveCircuitGreyAreaProfile(raceContext.circuit, raceContext.circuitProfile);
  const deployUsageTicks = Math.max(0, Number(raceContext.deployUsageTicks || 0));
  const safetyCarCount = Math.max(0, Number(raceContext.safetyCarCount || 0));
  const caughtIds = new Set((detectionResult?.detections || []).map((d) => d.partId));

  for (const part of activeParts) {
    const engaged = isGreyAreaPartEngaged(team, part);
    const wasCaught = caughtIds.has(part.id);
    if (!engaged && !wasCaught) continue;

    let evidenceStrength = part.detectionLayer === 'stealth_protest' ? 4 : 6;
    if (part.id === 'ga_super_capacitor') {
      evidenceStrength += Math.min(8, Math.round(deployUsageTicks * 0.6));
    } else if (part.id === 'ga_centrifugal_supercharger') {
      if (circuitProfile === 'stop_and_go') evidenceStrength += 5;
      evidenceStrength += Math.min(6, safetyCarCount * 2);
    } else if (part.id === 'ga_stealth_oil_burn' && (team?.consecutiveP1Wins || 0) >= 2) {
      evidenceStrength += 6;
    } else if (part.id === 'ga_hidden_ballast' || part.id === 'ga_4ws_suspension') {
      evidenceStrength += 3;
    }

    if (wasCaught) {
      evidenceStrength += 12;
    }

    nextDossier.push({
      partId: part.id,
      partName: part.name,
      raceRound,
      detectionLayer: part.detectionLayer,
      evidenceStrength,
      status: wasCaught ? 'investigated' : 'suspected',
    });
  }

  return nextDossier.slice(-60);
}

/**
 * Mark all existing dossier entries for a specific part as stripped (grants 40% leniency discount at Tribunal).
 */
export function markDossierPartStripped(existingDossier = [], partId) {
  if (!Array.isArray(existingDossier)) return [];
  return existingDossier.map((entry) =>
    entry.partId === partId && entry.status !== 'stripped'
      ? { ...entry, status: 'stripped' }
      : entry
  );
}

/**
 * Compute total effective dossier score for display in UI or Tribunal review.
 */
export function computeTeamDossierSummary(team, regulations = {}) {
  const dossier = Array.isArray(team?.seasonGreyAreaDossier) ? team.seasonGreyAreaDossier : [];
  const costCapActive = !String(regulations?.costCapModel || '').includes('Open Spending');
  let totalEvidence = 0;
  const byPart = {};

  for (const entry of dossier) {
    const part = getGreyAreaHardwareById(entry.partId);
    let weight = Number(entry.evidenceStrength || 0);
    if (entry.status === 'stripped') {
      weight *= 0.6;
    }
    if (costCapActive && part?.detectionConfig?.costCapAuditWeight) {
      weight *= part.detectionConfig.costCapAuditWeight;
    }
    totalEvidence += weight;
    byPart[entry.partId] = (byPart[entry.partId] || 0) + weight;
  }

  let primaryPartId = null;
  let maxPartEvidence = 0;
  for (const [partId, score] of Object.entries(byPart)) {
    if (score > maxPartEvidence) {
      maxPartEvidence = score;
      primaryPartId = partId;
    }
  }

  return {
    totalEvidence: Number(totalEvidence.toFixed(1)),
    byPart,
    primaryPartId,
    entryCount: dossier.length,
    atRisk: totalEvidence >= TRIBUNAL_EVIDENCE_THRESHOLD,
  };
}

/**
 * Run FIA Post-Season Tribunal on all teams based on accumulated seasonGreyAreaDossier.
 */
export function evaluatePostSeasonTribunal(teams = [], regulations = {}, rng = Math.random) {
  const strictness = regulations?.scrutineeringStrictness || 'Strict';
  const verdicts = [];
  const teamUpdatesMap = {};
  const constructorPointPenalties = {};
  const newsItems = [];
  const issues = [];

  for (const team of teams || []) {
    const summary = computeTeamDossierSummary(team, regulations);
    if (summary.totalEvidence < TRIBUNAL_EVIDENCE_THRESHOLD || !summary.primaryPartId) {
      continue;
    }

    const primaryPart = getGreyAreaHardwareById(summary.primaryPartId);
    const primaryPartName = primaryPart?.name || summary.primaryPartId;

    let verdict = 'fine_only';
    let fineAmount = 5_500_000;
    let pointsDeduction = 0;
    let bannedPartId = null;

    if (summary.totalEvidence >= 80) {
      verdict = 'season_ban';
      fineAmount = 14_000_000;
      pointsDeduction = 20;
      bannedPartId = summary.primaryPartId;
    } else if (summary.totalEvidence >= 55) {
      verdict = 'points_deduction';
      fineAmount = 9_500_000;
      pointsDeduction = 12;
    } else if (strictness === 'Lenient' && rng() > 0.65) {
      verdict = 'cleared';
      fineAmount = 0;
      pointsDeduction = 0;
    }

    const existingBans = Array.isArray(team.bannedGreyAreaParts) ? team.bannedGreyAreaParts : [];
    const nextBans = bannedPartId
      ? Array.from(new Set([...existingBans, bannedPartId]))
      : existingBans;

    const result = {
      teamId: team.id,
      teamName: team.name,
      totalEvidence: summary.totalEvidence,
      primaryPartId: summary.primaryPartId,
      primaryPartName,
      verdict,
      fineAmount,
      pointsDeduction,
      bannedPartId,
      bannedPartName: bannedPartId ? primaryPartName : null,
      entryCount: summary.entryCount,
    };

    verdicts.push(result);
    teamUpdatesMap[team.id] = {
      fineAmount,
      pointsDeduction,
      bannedGreyAreaParts: nextBans,
    };
    if (pointsDeduction > 0) {
      constructorPointPenalties[team.id] = pointsDeduction;
    }

    const fineM = (fineAmount / 1_000_000).toFixed(1);
    const verdictLabel =
      verdict === 'season_ban'
        ? `Denda $${fineM}M, -${pointsDeduction} Poin Konstruktor & Ban ${primaryPartName} Musim Depan`
        : verdict === 'points_deduction'
        ? `Denda $${fineM}M & -${pointsDeduction} Poin Konstruktor`
        : verdict === 'fine_only'
        ? `Denda $${fineM}M`
        : 'Lolos Sidang (Bukti Tidak Cukup)';

    newsItems.push({
      id: `news_tribunal_${team.id}_${Date.now()}_${Math.floor(rng() * 1000)}`,
      headline: `SIDANG POST-SEASON FIA: ${team.name.toUpperCase()} — ${verdict === 'cleared' ? 'LOLOS' : 'TERBUKTI MELANGGAR'}!`,
      category: 'Scrutineering',
      content: `Hasil audit berkas dossier (${summary.totalEvidence} pt bukti, fokus ${primaryPartName}): ${verdictLabel}.`,
    });

    issues.push({
      id: `issue_tribunal_${team.id}_${Date.now()}_${Math.floor(rng() * 1000)}`,
      templateId: 'post_season_tribunal',
      source: 'post_season_tribunal',
      teamId: team.id,
      teamName: team.name,
      title: `Sidang Post-Season FIA: ${primaryPartName} (${team.name})`,
      category: 'Sidang Akhir Musim (Tribunal)',
      severity: verdict === 'season_ban' ? 'Critical' : verdict === 'points_deduction' ? 'High' : 'Medium',
      status: 'resolved',
      resolvedBy: 'FIA Tribunal',
      verdictType: verdict,
      fineAmount,
      constructorPointsPenalty: pointsDeduction,
      greyAreaPartId: summary.primaryPartId,
      reputationImpact: verdict === 'cleared' ? 2 : 8,
      description: `Audit akhir musim membuka ${summary.entryCount} entri bukti dossier terkait ${primaryPartName} dengan skor bukti ${summary.totalEvidence}.`,
      resolvedNotes: `Putusan FIA Post-Season Tribunal: ${verdictLabel}.`,
    });
  }

  return {
    verdicts,
    teamUpdatesMap,
    constructorPointPenalties,
    newsItems,
    issues,
  };
}
