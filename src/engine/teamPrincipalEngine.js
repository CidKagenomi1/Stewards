import { evaluateRegulationTelemetry } from './regulationModifiers.js';
import { clampSuspicion, getIntegrityModifiers } from './governanceEngine.js';
import { getPersonalityEffects } from './driverPersonalityEngine.js';
import { ensureTeamHasTwoDrivers } from './driverMarketEngine.js';
import {
  GREY_AREA_HARDWARE_CATALOG,
  GREY_AREA_DETECTION_LAYERS,
  RIVAL_PROTEST_P1_THRESHOLD,
  TRIBUNAL_EVIDENCE_THRESHOLD,
  evaluateGreyAreaHardwareDetection,
  evaluatePostSeasonTribunal,
} from './greyAreaEngine.js';

export {
  GREY_AREA_HARDWARE_CATALOG,
  GREY_AREA_DETECTION_LAYERS,
  RIVAL_PROTEST_P1_THRESHOLD,
  TRIBUNAL_EVIDENCE_THRESHOLD,
  evaluateGreyAreaHardwareDetection,
  evaluatePostSeasonTribunal,
};
import {
  RD_SUBSYSTEMS,
  getRegulationDesignAllowances,
  createCarDesignFromPerformance,
  ensureTeamCarDesign,
  evaluateCarDesign,
  quoteDesignRdProject,
  applyStatToCarDesignDepartment,
  getSubsystemLevelValue,
  isTurboAllowedByRegulations,
  isErsAllowedByRegulations,
  isEngineRdAllowedByRegulations,
  isOpenEngineFormulaByRegulations,
  formatSubsystemMetric,
  AERO_FRONT_WING_PARTS,
  AERO_REAR_WING_PARTS,
  AERO_VENTURI_PARTS,
  getActiveAeroRegulationMode,
  getAeroActiveModeCatalog,
  ENGINE_CONFIG_PARTS,
  ENGINE_TURBO_COUNT_PARTS,
  ENGINE_INTAKE_PARTS,
  ENGINE_COMBUSTION_PARTS,
  ENGINE_TURBO_PARTS,
  ENGINE_EXHAUST_PARTS,
  RELIABILITY_COOLING_PARTS,
  RELIABILITY_OIL_PARTS,
  RELIABILITY_FORGING_PARTS,
  SYSTEM_BATTERY_PARTS,
  SYSTEM_MOTOR_PARTS,
  SYSTEM_GEARBOX_PARTS,
  CHASSIS_SUSPENSION_PARTS,
  CHASSIS_BRAKE_PARTS,
  CHASSIS_BALLAST_PARTS,
  CHASSIS_BARGEBOARD_PARTS,
  CHASSIS_FLOOR_EDGE_PARTS,
  syncTeamLoopholesWithDesign,
  MAX_RD_DURATION_RACES,
  RD_DETUNE_COST_PER_COMPONENT,
  RD_DETUNE_MAX_COST,
} from './rdDesignEngine.js';

export {
  quoteDesignRdProject,
  MAX_RD_DURATION_RACES,
  RD_DETUNE_COST_PER_COMPONENT,
  RD_DETUNE_MAX_COST,
};

export const MAX_CONCURRENT_RD = 2;
export const ENGINE_RD_SLOTS_PER_WEEK = 1;
export const UPGRADE_TOKENS_PER_SEASON = 5;
export const MAX_PERFORMANCE_STAT = 99;

/**
 * Evaluate a team's active R&D allocation mode (Engine Equalization, Upgrade Token, or ADUO Catch-Up).
 * Only Engine Equalization removes the non-engine concurrent slot cap and caps Engine R&D at 1 slot/week.
 */
export function getTeamRdAllocationStatus(
  team,
  regulations = {},
  allTeams = [],
  season = 1,
  teamState = {},
  currentWeek = 1,
  activeTeamQueue = []
) {
  const system = String(regulations?.rdAllocationSystem || 'ADUO (Catch-Up)');
  const isEngineEqualizationMode = system === 'Engine Equalization';
  const isTokenMode = system === 'Upgrade Token';
  const isAduoMode = system === 'ADUO (Catch-Up)';

  let aduoBonusSlots = 0;
  let performanceRank = null;
  if (isAduoMode && team) {
    const activeTeams = (allTeams || []).filter((t) => t && t.active !== false);
    const ranked = [...activeTeams].sort(
      (a, b) => getTeamAvgPerformance(b.performance) - getTeamAvgPerformance(a.performance)
    );
    const idx = ranked.findIndex((t) => t.id === team.id);
    if (idx !== -1) {
      performanceRank = idx + 1;
      if (idx >= 3) {
        aduoBonusSlots = 1;
      }
    }
  }

  const nonEngineUnlimited = isEngineEqualizationMode;
  const maxConcurrentSlots = nonEngineUnlimited ? null : MAX_CONCURRENT_RD + aduoBonusSlots;

  const hasActiveEngineProject = (activeTeamQueue || []).some((p) => p?.department === 'engine');
  const usedEngineThisWeek =
    isEngineEqualizationMode &&
    (hasActiveEngineProject || Number(teamState?.lastEngineRdWeek) === Number(currentWeek));
  const engineMaxSlotsPerWeek = isEngineEqualizationMode ? ENGINE_RD_SLOTS_PER_WEEK : null;
  const engineSlotsUsedThisWeek = isEngineEqualizationMode ? (usedEngineThisWeek ? 1 : 0) : 0;
  const engineSlotsRemainingThisWeek = isEngineEqualizationMode
    ? Math.max(0, ENGINE_RD_SLOTS_PER_WEEK - engineSlotsUsedThisWeek)
    : null;

  const tokenQuota = isTokenMode ? UPGRADE_TOKENS_PER_SEASON : null;
  const tokensUsed = isTokenMode && teamState?.rdTokenSeason === season
    ? Math.max(0, Number(teamState?.rdTokensUsed || 0))
    : 0;
  const tokensRemaining = isTokenMode
    ? Math.max(0, UPGRADE_TOKENS_PER_SEASON - tokensUsed)
    : null;

  const nextSeasonOnlyDepts = isAduoMode ? ['engine', 'reliability'] : [];
  const dnfRiskIncreased = isTokenMode;

  return {
    system,
    isEngineEqualizationMode,
    isTokenMode,
    isAduoMode,
    aduoBonusSlots,
    performanceRank,
    maxConcurrentSlots,
    nonEngineUnlimited,
    nextSeasonOnlyDepts,
    dnfRiskIncreased,
    engineMaxSlotsPerWeek,
    engineSlotsUsedThisWeek,
    engineSlotsRemainingThisWeek,
    tokenQuota,
    tokensUsed,
    tokensRemaining,
  };
}

/**
 * Resolve the active concurrent R&D slot limit from FIA regulations.
 */
export function getMaxConcurrentRdSlots(
  regulations = {},
  team = null,
  allTeams = [],
  department = null
) {
  if (regulations?.rdAllocationSystem === 'Engine Equalization') {
    return department === 'engine' ? ENGINE_RD_SLOTS_PER_WEEK : null;
  }
  return getTeamRdAllocationStatus(team, regulations, allTeams).maxConcurrentSlots;
}

export const CUSTOM_TEAM_FOUNDING_FEE = 45_000_000;
export const FACTORY_UPGRADE_COST = 50_000_000;
export const FACTORY_UPGRADE_MIN_AVG_PERF = 76;
export const FACTORY_UPGRADE_MIN_BOARD = 65;
export const FACTORY_UPGRADE_MIN_RACES = 3;
export const FACTORY_UPGRADE_VALUATION_BONUS = 70_000_000;

/**
 * Evaluate whether a Privateer team is eligible to upgrade into a full Factory (Works) team.
 */
export function evaluateFactoryUpgradeEligibility(
  team,
  { racesCompleted = 0, boardConfidence = 75 } = {}
) {
  if (!team) {
    return {
      eligible: false,
      isAlreadyFactory: false,
      cost: FACTORY_UPGRADE_COST,
      valuationBonus: FACTORY_UPGRADE_VALUATION_BONUS,
      avgPerf: 0,
      racesActive: 0,
      checks: { budget: false, avgPerf: false, boardConfidence: false, racesActive: false },
      missingReasons: ['Data tim tidak ditemukan.'],
    };
  }
  if (isFactoryTeam(team)) {
    return {
      eligible: false,
      isAlreadyFactory: true,
      cost: FACTORY_UPGRADE_COST,
      valuationBonus: FACTORY_UPGRADE_VALUATION_BONUS,
      avgPerf: getTeamAvgPerformance(team),
      racesActive: Math.max(0, (racesCompleted || 0) - (team.purchasedAtRace ?? 0)),
      checks: { budget: true, avgPerf: true, boardConfidence: true, racesActive: true },
      missingReasons: ['Tim sudah berstatus Pabrikan (Factory).'],
    };
  }

  const avgPerf = getTeamAvgPerformance(team);
  const racesActive = Math.max(0, (racesCompleted || 0) - (team.purchasedAtRace ?? 0));
  const budgetOk = (team.budget || 0) >= FACTORY_UPGRADE_COST;
  const avgPerfOk = avgPerf >= FACTORY_UPGRADE_MIN_AVG_PERF;
  const boardOk = (boardConfidence ?? 75) >= FACTORY_UPGRADE_MIN_BOARD;
  const racesOk = racesActive >= FACTORY_UPGRADE_MIN_RACES;

  const missingReasons = [];
  if (!budgetOk) {
    missingReasons.push(
      `Kas tim belum cukup (butuh $${(FACTORY_UPGRADE_COST / 1_000_000).toFixed(0)}M).`
    );
  }
  if (!avgPerfOk) {
    missingReasons.push(
      `Rata-rata performa mobil minimal ${FACTORY_UPGRADE_MIN_AVG_PERF} (saat ini ${avgPerf}).`
    );
  }
  if (!boardOk) {
    missingReasons.push(
      `Kepercayaan Dewan minimal ${FACTORY_UPGRADE_MIN_BOARD}% (saat ini ${boardConfidence}%).`
    );
  }
  if (!racesOk) {
    missingReasons.push(
      `Tim harus aktif minimal ${FACTORY_UPGRADE_MIN_RACES} seri balapan (saat ini ${racesActive}/${FACTORY_UPGRADE_MIN_RACES}).`
    );
  }

  return {
    eligible: budgetOk && avgPerfOk && boardOk && racesOk,
    isAlreadyFactory: false,
    cost: FACTORY_UPGRADE_COST,
    valuationBonus: FACTORY_UPGRADE_VALUATION_BONUS,
    avgPerf,
    racesActive,
    checks: {
      budget: budgetOk,
      avgPerf: avgPerfOk,
      boardConfidence: boardOk,
      racesActive: racesOk,
    },
    missingReasons,
  };
}
export const CUSTOM_TEAM_BUDGET_TIERS = {
  shoestring: {
    id: 'shoestring',
    label: 'Sederhana (Perintis)',
    initialBudget: 15_000_000,
    performance: { engine: 64, aero: 66, reliability: 67, chassis: 65 },
  },
  lean: {
    id: 'lean',
    label: 'Hemat (Lean)',
    initialBudget: 30_000_000,
    performance: { engine: 67, aero: 69, reliability: 70, chassis: 68 },
  },
  standard: {
    id: 'standard',
    label: 'Standar (Standard)',
    initialBudget: 50_000_000,
    performance: { engine: 69, aero: 71, reliability: 72, chassis: 70 },
  },
  ambitious: {
    id: 'ambitious',
    label: 'Ambisius (Ambitious)',
    initialBudget: 75_000_000,
    performance: { engine: 71, aero: 73, reliability: 73, chassis: 72 },
  },
};

/**
 * Build a brand-new player-owned Privateer team ready for league registration.
 */
export function buildCustomTeam({
  id = null,
  name,
  country = 'Indonesia',
  color = '#38BDF8',
  budgetTier = 'standard',
  ownerName = 'FIA Commissioner',
  licenseActive = true,
  currentRace = 0,
} = {}) {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  if (cleanName.length < 2 || cleanName.length > 36) {
    return { ok: false, reason: 'Nama tim harus 2–36 karakter.' };
  }

  const tierCfg = CUSTOM_TEAM_BUDGET_TIERS[budgetTier] || CUSTOM_TEAM_BUDGET_TIERS.standard;
  const cleanCountry =
    typeof country === 'string' && country.trim().length > 0 ? country.trim() : 'Indonesia';
  const cleanColor = /^#[0-9A-Fa-f]{6}$/.test(String(color || '').trim())
    ? String(color).trim().toUpperCase()
    : '#38BDF8';

  const teamId =
    id || `team_custom_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const entryFee = CUSTOM_TEAM_FOUNDING_FEE;
  const initialBudget = tierCfg.initialBudget;
  const totalCost = entryFee + initialBudget;
  const performance = { ...tierCfg.performance };
  const valuation = Math.round(totalCost * 1.15);

  const team = {
    id: teamId,
    name: cleanName,
    country: cleanCountry,
    tier: 'Privateer',
    color: cleanColor,
    valuation,
    budget: initialBudget,
    performance,
    carDesign: createCarDesignFromPerformance(performance),
    drivers: [],
    partSuppliers: {},
    complianceRating: 88,
    activeLoopholes: [],
    activeGreyAreas: [],
    owner: ownerName || 'FIA Commissioner',
    isOwnedByPlayer: true,
    isCustomTeam: true,
    forSale: false,
    askingPrice: Math.round(valuation * 1.05),
    purchasedAtRace: currentRace,
    licenseActive: Boolean(licenseActive),
    bannedFromGrid: false,
  };

  return {
    ok: true,
    team,
    entryFee,
    initialBudget,
    totalCost,
    budgetTier: tierCfg.id,
  };
}

/**
 * Create a new player-owned Privateer team entry for New Game career start.
 * Validates uniqueness, builds the team with existing custom team rules,
 * and signs two starting drivers from the free agent pool when grid slots allow.
 */
export function createNewGameCustomTeamEntry({
  baseTeams = [],
  baseFreeAgents = [],
  customTeam = null,
  ownerName = 'Commissioner Alif',
  maxActiveGridTeams = 12,
} = {}) {
  const cleanName = typeof customTeam?.name === 'string' ? customTeam.name.trim() : '';
  if (!cleanName) {
    return { ok: false, reason: 'Nama tim harus 2–36 karakter.' };
  }

  const duplicate = (baseTeams || []).some(
    (t) => t && String(t.name || '').trim().toLowerCase() === cleanName.toLowerCase()
  );
  if (duplicate) {
    return { ok: false, reason: `Nama tim "${cleanName}" sudah terdaftar di liga.` };
  }

  const activeCount = (baseTeams || []).filter((t) => t && t.licenseActive).length;
  const canActivate = activeCount < maxActiveGridTeams;

  const built = buildCustomTeam({
    name: cleanName,
    country: customTeam?.country,
    color: customTeam?.color,
    budgetTier: customTeam?.budgetTier,
    ownerName,
    licenseActive: canActivate,
    currentRace: 0,
  });
  if (!built.ok) return built;

  let finalTeam = built.team;
  let remainingFreeAgents = Array.isArray(baseFreeAgents) ? baseFreeAgents : [];

  if (canActivate) {
    const signedRes = ensureTeamHasTwoDrivers(finalTeam, remainingFreeAgents);
    finalTeam = signedRes.updatedTeam;
    remainingFreeAgents = signedRes.remainingFreeAgents;
  }

  return {
    ok: true,
    team: finalTeam,
    remainingFreeAgents,
    initialBudget: built.initialBudget,
    budgetTier: built.budgetTier,
    activatedOnGrid: canActivate,
  };
}

export const RD_DEPARTMENTS = [
  {
    id: 'engine',
    label: 'Unit Tenaga (Mesin)',
    shortLabel: 'Mesin',
    colorClass: 'rm-text-yellow',
    description: 'Kecepatan puncak di trek lurus dan efisiensi penyaluran tenaga.',
  },
  {
    id: 'aero',
    label: 'Aerodinamika',
    shortLabel: 'Aero',
    colorClass: 'rm-text-blue',
    description: 'Downforce tikungan cepat, stabilitas DRS, dan manajemen udara kotor.',
  },
  {
    id: 'reliability',
    label: 'Reliabilitas',
    shortLabel: 'Reliability',
    colorClass: 'rm-text-green',
    description: 'Ketahanan komponen terhadap suhu ekstrem dan pengurangan risiko DNF mekanis.',
  },
  {
    id: 'chassis',
    label: 'Sasis & Suspensi',
    shortLabel: 'Sasis',
    colorClass: 'rm-text-purple',
    description: 'Traksi keluar tikungan lambat, keseimbangan bobot, dan penghematan ban.',
  },
];

export const SYSTEM_RD_DEPARTMENT = {
  id: 'system',
  label: 'Sistem (ECU & Energy)',
  shortLabel: 'Sistem',
  colorClass: 'rm-text-blue',
  description: 'Kalibrasi Engine Mapping (Push/Balance/Save) dan ERS Energy Mapping (Harvest/Balance/Deploy).',
};

export const ALL_RD_DEPARTMENTS = [...RD_DEPARTMENTS, SYSTEM_RD_DEPARTMENT];

export const RD_PACKAGES = {
  minor: {
    id: 'minor',
    label: 'Paket Minor',
    baseCost: 4_500_000,
    durationRaces: 1,
    gainMin: 1,
    gainMax: 2,
    correlationSuccessRate: 0.88,
    desc: 'Pembaruan kecil dengan risiko rendah.',
  },
  major: {
    id: 'major',
    label: 'Paket Major',
    baseCost: 11_000_000,
    durationRaces: 2,
    gainMin: 2,
    gainMax: 4,
    correlationSuccessRate: 0.78,
    desc: 'Upgrade signifikan butuh 2 seri balapan.',
  },
  radical: {
    id: 'radical',
    label: 'Konsep Radikal',
    baseCost: 19_000_000,
    durationRaces: 3,
    gainMin: 4,
    gainMax: 7,
    correlationSuccessRate: 0.65,
    desc: 'Terobosan agresif berisiko tinggi gagal korelasi.',
  },
};

export const CRASH_DAMAGE_COSTS = {
  crash: 2_800_000,
  mechanical: 1_600_000,
  minor: 1_200_000,
};

export const BAILOUT_AMOUNT = 10_000_000;
export const BAILOUT_SUSPICION_DELTA = 18;
export const BAILOUT_REPUTATION_DELTA = -3;

export const AUDIT_COST = 5_000_000;
export const AUDIT_SUSPICION_REDUCTION = 15;

const TIER_STIPENDS = {
  Factory: 3_500_000,
  Midfield: 2_500_000,
  Backmarker: 1_800_000,
  Privateer: 1_800_000,
};

const POINTS_BONUS_PER_PT = 350_000;

/**
 * Determine whether a team has full Factory (works) R&D capabilities.
 */
export function isFactoryTeam(team) {
  return team?.tier === 'Factory';
}

/**
 * Compute internal R&D & data synergy when the player owns multiple active teams.
 */
export function getSisterTeamRdSynergy(team, teams = []) {
  const empty = {
    active: false,
    sisterCount: 0,
    sharedParts: false,
    costDiscountPct: 0,
    correlationBonus: 0,
    durationReduction: 0,
    sisterTeamNames: [],
  };
  if (!team || !team.isOwnedByPlayer || !Array.isArray(teams) || teams.length === 0) {
    return empty;
  }

  const sisterTeams = teams.filter(
    (t) => t && t.id !== team.id && t.isOwnedByPlayer && t.licenseActive
  );
  if (sisterTeams.length === 0) {
    return empty;
  }

  const sisterIds = new Set(sisterTeams.map((t) => t.id));
  const buyerUsesSisterPart = Object.values(team.partSuppliers || {}).some(
    (sup) => sup && sisterIds.has(sup.supplierId)
  );
  const sisterUsesTeamPart = sisterTeams.some((st) =>
    Object.values(st.partSuppliers || {}).some((sup) => sup && sup.supplierId === team.id)
  );
  const sharedParts = buyerUsesSisterPart || sisterUsesTeamPart;

  return {
    active: true,
    sisterCount: sisterTeams.length,
    sharedParts,
    costDiscountPct: sharedParts ? 0.15 : 0.1,
    correlationBonus: sharedParts ? 0.08 : 0.05,
    durationReduction: sharedParts ? 1 : 0,
    sisterTeamNames: sisterTeams.map((t) => t.name),
  };
}

/**
 * Compute dynamic R&D cost and eligibility for a team's department and package.
 */
export function getRdProjectQuote(team, department, packageId) {
  if (!team || !team.performance) {
    return { ok: false, reason: 'Data tim tidak valid.' };
  }
  const deptExists = RD_DEPARTMENTS.some((d) => d.id === department);
  if (!deptExists) {
    return { ok: false, reason: 'Departemen R&D tidak dikenali.' };
  }
  const pkg = RD_PACKAGES[packageId];
  if (!pkg) {
    return { ok: false, reason: 'Paket R&D tidak valid.' };
  }

  const currentStat = Number(team.performance[department] ?? 0);
  if (currentStat >= MAX_PERFORMANCE_STAT) {
    return { ok: false, reason: `Stat ${department} sudah mencapai batas maksimum (${MAX_PERFORMANCE_STAT}).` };
  }

  let multiplier = 1;
  if (currentStat >= 92) {
    multiplier = 1.25;
  } else if (currentStat >= 85) {
    multiplier = 1.1;
  }

  const cost = Math.round((pkg.baseCost * multiplier) / 100_000) * 100_000;

  return {
    ok: true,
    cost,
    currentStat,
    ...pkg,
  };
}

/**
 * Calculate Customer Spec part performance and price offered by a Factory manufacturer.
 */
export function getManufacturerPartOffer(supplierTeam, department) {
  if (!supplierTeam || !isFactoryTeam(supplierTeam)) {
    return { ok: false, reason: 'Pemasok harus merupakan tim Pabrikan (Factory).' };
  }
  const deptExists = RD_DEPARTMENTS.some((d) => d.id === department);
  if (!deptExists) {
    return { ok: false, reason: 'Jenis komponen tidak valid.' };
  }

  const factoryStat = Number(supplierTeam.performance?.[department] ?? 75);
  const customerSpecStat = Math.min(MAX_PERFORMANCE_STAT, Math.max(60, factoryStat - 2));

  const rawCost =
    department === 'engine'
      ? 6_000_000 + Math.max(0, customerSpecStat - 70) * 500_000
      : 3_500_000 + Math.max(0, customerSpecStat - 70) * 350_000;
  const cost = Math.max(3_000_000, Math.round(rawCost / 100_000) * 100_000);

  return {
    ok: true,
    supplierId: supplierTeam.id,
    supplierName: supplierTeam.name,
    supplierColor: supplierTeam.color,
    department,
    factoryStat,
    customerSpecStat,
    cost,
  };
}

/**
 * List all Factory manufacturer customer part offers for a given department, sorted best-first.
 */
export function getCustomerPartsCatalog(teams = [], department, buyerTeam = null) {
  return (teams || [])
    .filter((t) => t && isFactoryTeam(t) && t.id !== buyerTeam?.id)
    .map((t) => getManufacturerPartOffer(t, department))
    .filter((offer) => offer.ok)
    .sort((a, b) => b.customerSpecStat - a.customerSpecStat);
}

const SIDEPOD_PHILOSOPHY_TAGS = {
  zeropod: 'Zeropod • Ultra-Low Drag',
  inwash_bathtub: 'Inwash Bathtub • High Cooling',
  aggressive_undercut: 'Aggressive Undercut • Cornering',
  downwash: 'Downwash • All-Rounder',
};

function capAirflowStageForSupply(stageId) {
  return stageId === 'stage1' ? 'stage1' : 'stage2';
}

function getSupplierPhilosophyTag(subId, supplierDesign, regulations = {}) {
  if (subId === 'sidepod') {
    return SIDEPOD_PHILOSOPHY_TAGS[supplierDesign.chassis.sidepodDesign] || 'Downwash • All-Rounder';
  }
  if (subId === 'chassisAirflow') {
    const modeTag =
      supplierDesign.chassis.airflowMode === 'outwash'
        ? 'Outwash • Peak Downforce'
        : 'Inwash • Stabil & Legal';
    const bbCapped = capAirflowStageForSupply(supplierDesign.chassis.bargeboardType);
    const feCapped = capAirflowStageForSupply(supplierDesign.chassis.floorEdgeType);
    return `${modeTag} • Bargeboard ${CHASSIS_BARGEBOARD_PARTS[bbCapped]?.shortLabel || 'Stage 2'} • Floor ${CHASSIS_FLOOR_EDGE_PARTS[feCapped]?.shortLabel || 'Stage 2'}`;
  }
  if (subId === 'frontWingAngle') {
    const fwPart = AERO_FRONT_WING_PARTS[supplierDesign.aero.frontWingType];
    const venturiPart = AERO_VENTURI_PARTS[supplierDesign.aero.venturiType];
    return `${fwPart?.shortLabel || 'Flow-Opt'} Front • ${venturiPart?.shortLabel || 'Balanced Venturi'}`;
  }
  if (subId === 'rearWingAngle') {
    const rwPart = AERO_REAR_WING_PARTS[supplierDesign.aero.rearWingType];
    const mode = getActiveAeroRegulationMode(regulations);
    const catalog = getAeroActiveModeCatalog(regulations);
    const flapPart = catalog[supplierDesign.aero.activeAeroMode];
    if (mode === 'disabled') return `${rwPart?.shortLabel || 'Flow-Opt'} Rear • Sayap Statis`;
    return `${rwPart?.shortLabel || 'Flow-Opt'} Rear • ${flapPart?.shortLabel || 'Standard DRS'}`;
  }
  if (subId === 'turboSize') {
    const turboPart = ENGINE_TURBO_PARTS[supplierDesign.engine.turboType];
    return turboPart ? turboPart.label : 'Standard Hybrid Turbo';
  }
  if (subId === 'exhaustHeader') {
    const exhaustPart = ENGINE_EXHAUST_PARTS[supplierDesign.engine.exhaustType];
    return exhaustPart ? exhaustPart.label : 'Balanced Thermal Exhaust';
  }
  if (subId === 'intakeSize') {
    const intakePart = ENGINE_INTAKE_PARTS[supplierDesign.engine.intakeType];
    const intakeLabel = intakePart ? intakePart.label : 'Stage 2 (Balanced)';
    if (isOpenEngineFormulaByRegulations(regulations)) {
      const configPart = ENGINE_CONFIG_PARTS[supplierDesign.engine.engineConfig] || ENGINE_CONFIG_PARTS.v6;
      const turboCountPart =
        ENGINE_TURBO_COUNT_PARTS[supplierDesign.engine.turboCount] || ENGINE_TURBO_COUNT_PARTS.single;
      return `${configPart.shortLabel} • ${turboCountPart.shortLabel} • ${intakeLabel}`;
    }
    return intakeLabel;
  }
  if (subId === 'combustionChamber') {
    const combPart = ENGINE_COMBUSTION_PARTS[supplierDesign.engine.combustionType];
    return combPart ? combPart.label : 'Square (Balanced)';
  }
  if (subId === 'rideHeight') {
    const suspPart = CHASSIS_SUSPENSION_PARTS[supplierDesign.chassis.suspensionType];
    const brakePart = CHASSIS_BRAKE_PARTS[supplierDesign.chassis.brakeType];
    const ballastPart = CHASSIS_BALLAST_PARTS[supplierDesign.chassis.ballastType];
    return `${suspPart?.shortLabel || 'Compliant'} • ${brakePart?.shortLabel || 'Thermal'} • ${
      ballastPart?.shortLabel || 'Rear-Biased'
    }`;
  }
  if (subId === 'engineMapping') {
    const gbPart = SYSTEM_GEARBOX_PARTS[supplierDesign.system.gearboxType];
    return `${gbPart?.shortLabel || 'Titanium Gearbox'} • ${
      supplierDesign.system?.engineMapping >= 85 ? 'Push ECU Map' : 'Balanced ECU Map'
    }`;
  }
  if (subId === 'energyMapping') {
    const batPart = SYSTEM_BATTERY_PARTS[supplierDesign.system.batteryType];
    const motPart = SYSTEM_MOTOR_PARTS[supplierDesign.system.motorType];
    return `${batPart?.shortLabel || 'Endurance Pack'} • ${motPart?.shortLabel || 'Deploy Winding'}`;
  }
  if (subId === 'lubricationSystem') {
    const oilPart = RELIABILITY_OIL_PARTS[supplierDesign.reliability.lubricationType];
    return oilPart ? oilPart.label : 'Standard Multi-Stage Scavenge Pump';
  }
  if (subId === 'internalForging') {
    const forgingPart = RELIABILITY_FORGING_PARTS[supplierDesign.reliability.forgingType];
    return forgingPart ? forgingPart.label : 'Reinforced Endurance Spec';
  }
  const coolPart = RELIABILITY_COOLING_PARTS[supplierDesign.reliability.coolingType];
  return coolPart ? coolPart.label : 'Balanced Cooling';
}

/**
 * Calculate Customer Spec sub-component level, physical metric, and price offered by a Factory supplier.
 */
export function getManufacturerSubsystemOffer(
  supplierTeam,
  subId,
  regulations = {},
  buyerTeam = null
) {
  if (!supplierTeam || !isFactoryTeam(supplierTeam)) {
    return { ok: false, reason: 'Pemasok harus merupakan tim Pabrikan (Factory).' };
  }
  const sub = RD_SUBSYSTEMS.find((s) => s.id === subId);
  if (!sub) {
    return { ok: false, reason: 'Sub-komponen tidak valid.' };
  }
  if (sub.department === 'engine' && !isEngineRdAllowedByRegulations(regulations)) {
    return {
      ok: false,
      reason: 'Seluruh komponen Mesin (ICE) dinonaktifkan pada regulasi Full Electric (EV).',
    };
  }
  if (subId === 'turboSize' && !isTurboAllowedByRegulations(regulations)) {
    return {
      ok: false,
      reason: 'Komponen Turbo dinonaktifkan oleh regulasi Naturally Aspirated / Electric.',
    };
  }
  if (subId === 'energyMapping' && !isErsAllowedByRegulations(regulations)) {
    return {
      ok: false,
      reason: 'Komponen Energy Mapping (ERS) dinonaktifkan oleh regulasi Pure ICE.',
    };
  }

  const supplierDesign = ensureTeamCarDesign(supplierTeam);
  const evalRes = evaluateCarDesign(supplierDesign, regulations);
  const legalAllowance = evalRes.effectiveAllowances[subId] ?? 90;
  const supplierLevel = getSubsystemLevelValue(supplierDesign, subId);
  const isSisterTeam = Boolean(
    buyerTeam?.isOwnedByPlayer &&
      supplierTeam?.isOwnedByPlayer &&
      buyerTeam.id !== supplierTeam.id
  );
  const customerSpecLevel = Math.min(
    legalAllowance,
    Math.max(60, supplierLevel - (isSisterTeam ? 1 : 2))
  );

  const rawCost =
    sub.department === 'engine'
      ? 2_400_000 + Math.max(0, customerSpecLevel - 70) * 180_000
      : 1_600_000 + Math.max(0, customerSpecLevel - 70) * 140_000;
  const minCost = sub.department === 'engine' ? 1_800_000 : 1_400_000;
  const discountedRaw = isSisterTeam ? rawCost * 0.7 : rawCost;
  const cost = Math.max(minCost, Math.round(discountedRaw / 100_000) * 100_000);

  const philosophyOverride = {};
  if (subId === 'frontWingAngle') {
    philosophyOverride.frontWingType = supplierDesign.aero.frontWingType;
    philosophyOverride.venturiType = supplierDesign.aero.venturiType;
  } else if (subId === 'rearWingAngle') {
    philosophyOverride.rearWingType = supplierDesign.aero.rearWingType;
    if (getActiveAeroRegulationMode(regulations) !== 'disabled') {
      philosophyOverride.activeAeroMode = supplierDesign.aero.activeAeroMode;
    }
  } else if (subId === 'chassisAirflow') {
    philosophyOverride.airflowMode = supplierDesign.chassis.airflowMode;
    philosophyOverride.bargeboardType = capAirflowStageForSupply(supplierDesign.chassis.bargeboardType);
    philosophyOverride.floorEdgeType = capAirflowStageForSupply(supplierDesign.chassis.floorEdgeType);
  } else if (subId === 'sidepod') {
    philosophyOverride.sidepodDesign = supplierDesign.chassis.sidepodDesign;
  } else if (subId === 'intakeSize') {
    if (isOpenEngineFormulaByRegulations(regulations)) {
      philosophyOverride.engineConfig = supplierDesign.engine.engineConfig;
      philosophyOverride.turboCount = supplierDesign.engine.turboCount;
    }
    philosophyOverride.intakeType = supplierDesign.engine.intakeType;
  } else if (subId === 'combustionChamber') {
    philosophyOverride.combustionType = supplierDesign.engine.combustionType;
  } else if (subId === 'turboSize') {
    if (isOpenEngineFormulaByRegulations(regulations)) {
      philosophyOverride.turboCount = supplierDesign.engine.turboCount;
    }
    philosophyOverride.turboType = supplierDesign.engine.turboType;
  } else if (subId === 'exhaustHeader') {
    philosophyOverride.exhaustType = supplierDesign.engine.exhaustType;
  } else if (subId === 'coolingDurability') {
    philosophyOverride.coolingType = supplierDesign.reliability.coolingType;
  } else if (subId === 'lubricationSystem') {
    philosophyOverride.lubricationType = supplierDesign.reliability.lubricationType;
  } else if (subId === 'internalForging') {
    philosophyOverride.forgingType = supplierDesign.reliability.forgingType;
  } else if (subId === 'rideHeight') {
    philosophyOverride.suspensionType = supplierDesign.chassis.suspensionType;
    philosophyOverride.brakeType = supplierDesign.chassis.brakeType;
    philosophyOverride.ballastType = supplierDesign.chassis.ballastType;
  } else if (subId === 'engineMapping') {
    philosophyOverride.gearboxType = supplierDesign.system.gearboxType;
  } else if (subId === 'energyMapping') {
    philosophyOverride.batteryType = supplierDesign.system.batteryType;
    philosophyOverride.motorType = supplierDesign.system.motorType;
  }

  const supplierPhilosophyTag = getSupplierPhilosophyTag(subId, supplierDesign, regulations);

  return {
    ok: true,
    supplierId: supplierTeam.id,
    supplierName: supplierTeam.name,
    supplierColor: supplierTeam.color,
    subId,
    department: sub.department,
    subLabel: sub.label,
    shortLabel: sub.shortLabel,
    supplierLevel,
    customerSpecLevel,
    customerSpecMetric: formatSubsystemMetric(subId, customerSpecLevel),
    cost,
    isSisterTeam,
    discountPct: isSisterTeam ? 30 : 0,
    philosophyOverride,
    supplierPhilosophyTag,
  };
}

export const THIRD_PARTY_SUBSYSTEM_SUPPLIERS = {
  frontWingAngle: {
    supplierId: 'third_party_dassault',
    supplierName: 'Dassault Aviation',
    supplierColor: '#1D4ED8',
    baseSpecLevel: 68,
    cost: 700_000,
    philosophyOverride: {
      frontWingType: 'low_drag',
      venturiType: 'high_clearance_floor',
    },
    basicTag: 'Low-Drag Front • High Clearance',
  },
  rearWingAngle: {
    supplierId: 'third_party_dallara',
    supplierName: 'Dallara Automobili',
    supplierColor: '#D97706',
    baseSpecLevel: 68,
    cost: 700_000,
    philosophyOverride: {
      rearWingType: 'low_drag',
      activeAeroMode: 'conservative_flap',
    },
    basicTag: 'Low-Drag Rear • Compact Slot',
  },
  chassisAirflow: {
    supplierId: 'third_party_safran',
    supplierName: 'Safran Aerospace',
    supplierColor: '#0284C7',
    baseSpecLevel: 68,
    cost: 700_000,
    philosophyOverride: {
      airflowMode: 'inwash',
      bargeboardType: 'stage1',
      floorEdgeType: 'stage1',
    },
    basicTag: 'Inwash • Bargeboard Stage 1 • Floor Stage 1',
  },
  rideHeight: {
    supplierId: 'third_party_multimatic',
    supplierName: 'Multimatic Motorsports',
    supplierColor: '#DC2626',
    baseSpecLevel: 68,
    cost: 700_000,
    philosophyOverride: {
      suspensionType: 'compliant_grip',
      brakeType: 'high_thermal_discs',
      ballastType: 'rear_biased',
    },
    basicTag: 'Compliant • High-Thermal • Rear-Biased',
  },
  sidepod: {
    supplierId: 'third_party_lola',
    supplierName: 'Lola Cars',
    supplierColor: '#2563EB',
    baseSpecLevel: 68,
    cost: 700_000,
    philosophyOverride: {
      sidepodDesign: 'downwash',
    },
    basicTag: 'Downwash • Standar',
  },
  intakeSize: {
    supplierId: 'third_party_rolls_royce',
    supplierName: 'Rolls-Royce Power Systems',
    supplierColor: '#6366F1',
    baseSpecLevel: 68,
    cost: 900_000,
    philosophyOverride: {
      intakeType: 'stage1',
    },
    basicTag: 'Stage 1 (Compact Stock)',
  },
  combustionChamber: {
    supplierId: 'third_party_cosworth',
    supplierName: 'Cosworth Engineering',
    supplierColor: '#E11D48',
    baseSpecLevel: 68,
    cost: 900_000,
    philosophyOverride: {
      combustionType: 'overstroke',
    },
    basicTag: 'Overstroke (Long Stroke)',
  },
  turboSize: {
    supplierId: 'third_party_garrett',
    supplierName: 'Garrett Motion',
    supplierColor: '#EA580C',
    baseSpecLevel: 68,
    cost: 900_000,
    philosophyOverride: {
      turboType: 'short_turbo',
    },
    basicTag: 'Short Turbo (Entry)',
  },
  exhaustHeader: {
    supplierId: 'third_party_akrapovic',
    supplierName: 'Akrapovič Racing',
    supplierColor: '#EF4444',
    baseSpecLevel: 68,
    cost: 900_000,
    philosophyOverride: {
      exhaustType: 'short_log',
    },
    basicTag: 'Short / Log Header',
  },
  coolingDurability: {
    supplierId: 'third_party_pwr',
    supplierName: 'PWR Performance',
    supplierColor: '#0EA5E9',
    baseSpecLevel: 68,
    cost: 700_000,
    philosophyOverride: {
      coolingType: 'balanced',
    },
    basicTag: 'Balanced Cooling',
  },
  lubricationSystem: {
    supplierId: 'third_party_mahle',
    supplierName: 'Mahle Motorsport',
    supplierColor: '#0D9488',
    baseSpecLevel: 68,
    cost: 700_000,
    philosophyOverride: {
      lubricationType: 'standard_scavenge',
    },
    basicTag: 'Standard Scavenge',
  },
  internalForging: {
    supplierId: 'third_party_pankl',
    supplierName: 'Pankl Racing Systems',
    supplierColor: '#7C3AED',
    baseSpecLevel: 68,
    cost: 700_000,
    philosophyOverride: {
      forgingType: 'reinforced_endurance',
    },
    basicTag: 'Reinforced Endurance',
  },
  engineMapping: {
    supplierId: 'third_party_bosch',
    supplierName: 'Bosch Motorsport',
    supplierColor: '#B91C1C',
    baseSpecLevel: 68,
    cost: 700_000,
    philosophyOverride: {
      gearboxType: 'titanium_reinforced',
    },
    basicTag: 'Titanium Gearbox • Standar ECU',
  },
  energyMapping: {
    supplierId: 'third_party_marelli',
    supplierName: 'Magneti Marelli',
    supplierColor: '#059669',
    baseSpecLevel: 68,
    cost: 700_000,
    philosophyOverride: {
      batteryType: 'endurance_pack',
      motorType: 'harvest_winding',
    },
    basicTag: 'Endurance Pack • Harvest Winding',
  },
};

/**
 * Build a cheap, entry-level third-party supplier offer for a given sub-component.
 */
export function getThirdPartySubsystemOffer(subId, regulations = {}) {
  const sub = RD_SUBSYSTEMS.find((s) => s.id === subId);
  const vendor = THIRD_PARTY_SUBSYSTEM_SUPPLIERS[subId];
  if (!sub || !vendor) {
    return { ok: false, reason: 'Pemasok pihak ketiga untuk sub-komponen ini tidak tersedia.' };
  }
  if (sub.department === 'engine' && !isEngineRdAllowedByRegulations(regulations)) {
    return {
      ok: false,
      reason: 'Seluruh komponen Mesin (ICE) dinonaktifkan pada regulasi Full Electric (EV).',
    };
  }
  if (subId === 'turboSize' && !isTurboAllowedByRegulations(regulations)) {
    return {
      ok: false,
      reason: 'Komponen Turbo dinonaktifkan oleh regulasi Naturally Aspirated / Electric.',
    };
  }
  if (subId === 'energyMapping' && !isErsAllowedByRegulations(regulations)) {
    return {
      ok: false,
      reason: 'Komponen Energy Mapping (ERS) dinonaktifkan oleh regulasi Pure ICE.',
    };
  }

  const allowances = getRegulationDesignAllowances(regulations);
  const legalAllowance = allowances[subId] ?? 90;
  const customerSpecLevel = Math.min(legalAllowance, vendor.baseSpecLevel);

  const philosophyOverride = { ...vendor.philosophyOverride };
  if (subId === 'rearWingAngle' && getActiveAeroRegulationMode(regulations) === 'disabled') {
    delete philosophyOverride.activeAeroMode;
  }
  if (isOpenEngineFormulaByRegulations(regulations)) {
    if (subId === 'intakeSize') {
      philosophyOverride.engineConfig = 'i6';
      philosophyOverride.turboCount = 'single';
    } else if (subId === 'turboSize') {
      philosophyOverride.turboCount = 'single';
    }
  }

  const openPrefix =
    isOpenEngineFormulaByRegulations(regulations) && subId === 'intakeSize'
      ? 'I6 • 1 Turbo • '
      : '';
  const tagBody =
    subId === 'rearWingAngle' && getActiveAeroRegulationMode(regulations) === 'disabled'
      ? 'Low-Drag Rear • Sayap Statis'
      : vendor.basicTag;

  return {
    ok: true,
    isThirdParty: true,
    supplierId: vendor.supplierId,
    supplierName: vendor.supplierName,
    supplierColor: vendor.supplierColor,
    subId,
    department: sub.department,
    subLabel: sub.label,
    shortLabel: sub.shortLabel,
    supplierLevel: vendor.baseSpecLevel,
    customerSpecLevel,
    customerSpecMetric: formatSubsystemMetric(subId, customerSpecLevel),
    cost: vendor.cost,
    isSisterTeam: false,
    discountPct: 0,
    philosophyOverride,
    supplierPhilosophyTag: `Pihak Ke-3 • Spek Basic • ${openPrefix}${tagBody}`,
  };
}

/**
 * List all Factory manufacturer customer offers for a specific sub-component, sorted best-first,
 * plus 1 affordable basic-spec third-party engineering supplier.
 */
export function getCustomerSubsystemCatalog(
  teams = [],
  subId,
  buyerTeam = null,
  regulations = {}
) {
  const factoryOffers = (teams || [])
    .filter((t) => t && isFactoryTeam(t) && t.id !== buyerTeam?.id)
    .map((t) => getManufacturerSubsystemOffer(t, subId, regulations, buyerTeam))
    .filter((offer) => offer.ok)
    .sort((a, b) => b.customerSpecLevel - a.customerSpecLevel);

  const thirdPartyOffer = getThirdPartySubsystemOffer(subId, regulations);
  if (thirdPartyOffer.ok) {
    factoryOffers.push(thirdPartyOffer);
  }
  return factoryOffers;
}

/**
 * Create a new R&D project descriptor ready for rdQueue.
 */
export function createRdProject(team, department, packageId, currentRace = 0) {
  const quote = getRdProjectQuote(team, department, packageId);
  if (!quote.ok) {
    return { ok: false, reason: quote.reason };
  }

  const project = {
    id: `rd_${team.id}_${department}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    teamId: team.id,
    department,
    packageId,
    label: quote.label,
    cost: quote.cost,
    totalRaces: quote.durationRaces,
    racesRemaining: quote.durationRaces,
    gainMin: quote.gainMin,
    gainMax: quote.gainMax,
    correlationSuccessRate: quote.correlationSuccessRate,
    startedAtRace: currentRace,
  };

  return { ok: true, project };
}

/**
 * Create a dynamic sub-component Design R&D project ready for rdQueue.
 */
export function createDesignRdProject(
  team,
  department,
  targetDepartmentDesign,
  regulations = {},
  currentRace = 0,
  teams = []
) {
  const quote = quoteDesignRdProject(team, department, targetDepartmentDesign, regulations);
  if (!quote.ok) {
    return { ok: false, reason: quote.reason };
  }

  const synergy = getSisterTeamRdSynergy(team, teams);
  const finalCost = synergy.active
    ? Math.max(1_200_000, Math.round((quote.cost * (1 - synergy.costDiscountPct)) / 100_000) * 100_000)
    : quote.cost;
  const finalDuration =
    synergy.active && synergy.durationReduction > 0 && quote.durationRaces >= 3
      ? Math.max(2, quote.durationRaces - synergy.durationReduction)
      : quote.durationRaces;
  const finalCorrelation = synergy.active
    ? Math.min(0.98, Number((quote.correlationSuccessRate + synergy.correlationBonus).toFixed(2)))
    : quote.correlationSuccessRate;

  const forNextSeason =
    regulations?.rdAllocationSystem === 'ADUO (Catch-Up)' &&
    (department === 'engine' || department === 'reliability');

  const project = {
    id: `rd_design_${team.id}_${department}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    kind: 'design_rd',
    teamId: team.id,
    department,
    label: quote.label,
    cost: finalCost,
    totalRaces: finalDuration,
    racesRemaining: finalDuration,
    correlationSuccessRate: finalCorrelation,
    targetDepartmentDesign: quote.targetDepartmentDesign,
    changes: quote.changes,
    philosophyChanges: quote.philosophyChanges,
    entersGreyArea: quote.entersGreyArea,
    forNextSeason,
    projectedDominantStat: quote.projectedDominantStat,
    sisterSynergy: synergy.active ? synergy : null,
    startedAtRace: currentRace,
  };

  return {
    ok: true,
    project,
    quote: {
      ...quote,
      cost: finalCost,
      durationRaces: finalDuration,
      correlationSuccessRate: finalCorrelation,
      sisterSynergy: synergy.active ? synergy : null,
    },
  };
}

/**
 * Advance R&D projects for a managed team after a Grand Prix finishes.
 * Projects belonging to other teams are left untouched.
 */
export function advanceTeamRdProjects(
  team,
  rdQueue = [],
  rng = Math.random,
  regulations = {}
) {
  if (!team) {
    return { updatedTeam: team, remainingQueue: rdQueue, completedReports: [] };
  }

  let updatedPerformance = { ...(team.performance || {}) };
  let updatedCarDesign = ensureTeamCarDesign(team);
  let updatedPendingNextSeasonDesign = team.pendingNextSeasonDesign
    ? { ...team.pendingNextSeasonDesign }
    : {};
  let updatedCompliance = team.complianceRating ?? 85;
  let updatedLoopholes = [...(team.activeLoopholes || [])];
  const remainingQueue = [];
  const completedReports = [];

  for (const project of rdQueue) {
    if (!project || project.teamId !== team.id) {
      if (project) remainingQueue.push(project);
      continue;
    }

    const nextRemaining = (project.racesRemaining ?? 1) - 1;
    if (nextRemaining > 0) {
      remainingQueue.push({
        ...project,
        racesRemaining: nextRemaining,
      });
      continue;
    }

    const prevDesignEval =
      project.department === 'system' ? evaluateCarDesign(updatedCarDesign, regulations) : null;
    const current =
      project.department === 'system'
        ? Number(prevDesignEval?.systemTelemetry?.systemRating ?? 80)
        : Number(updatedPerformance[project.department] ?? 0);
    const success = rng() <= (project.correlationSuccessRate ?? 0.8);

    if (success) {
      if (project.kind === 'design_rd' && project.targetDepartmentDesign) {
        const prevEval = prevDesignEval || evaluateCarDesign(updatedCarDesign, regulations);
        const projectedCarDesign = {
          ...updatedCarDesign,
          [project.department]: {
            ...(updatedCarDesign[project.department] || {}),
            ...project.targetDepartmentDesign,
          },
        };
        const evalRes = evaluateCarDesign(projectedCarDesign, regulations);
        const nextVal =
          project.department === 'system'
            ? Number(evalRes.systemTelemetry?.systemRating ?? current)
            : Number(evalRes.dominantStats?.[project.department] ?? current);

        if (project.forNextSeason) {
          updatedPendingNextSeasonDesign = {
            ...updatedPendingNextSeasonDesign,
            [project.department]: {
              ...(updatedPendingNextSeasonDesign[project.department] || {}),
              ...project.targetDepartmentDesign,
            },
          };
        } else {
          updatedCarDesign = projectedCarDesign;
          updatedPerformance = {
            ...updatedPerformance,
            ...evalRes.dominantStats,
          };
          const penaltyDelta = evalRes.totalCompliancePenalty - prevEval.totalCompliancePenalty;
          updatedCompliance = Math.max(
            20,
            Math.min(98, Math.round(updatedCompliance - penaltyDelta))
          );
          updatedLoopholes = syncTeamLoopholesWithDesign(
            updatedLoopholes,
            evalRes.greyAreaViolations
          );
        }

        completedReports.push({
          ...project,
          racesRemaining: 0,
          status: 'completed',
          actualGain: nextVal - current,
          previousStat: current,
          nextStat: nextVal,
          failedCorrelation: false,
          forNextSeason: Boolean(project.forNextSeason),
          entersGreyArea: Boolean(project.entersGreyArea),
          greyAreaViolations: evalRes.greyAreaViolations,
        });
      } else {
        const span = (project.gainMax ?? 1) - (project.gainMin ?? 1) + 1;
        const rolledGain = (project.gainMin ?? 1) + Math.floor(rng() * span);
        const nextVal = Math.min(MAX_PERFORMANCE_STAT, current + rolledGain);
        updatedPerformance[project.department] = nextVal;
        updatedCarDesign = applyStatToCarDesignDepartment(
          updatedCarDesign,
          project.department,
          nextVal
        );

        completedReports.push({
          ...project,
          racesRemaining: 0,
          status: 'completed',
          actualGain: nextVal - current,
          previousStat: current,
          nextStat: nextVal,
          failedCorrelation: false,
        });
      }
    } else {
      completedReports.push({
        ...project,
        racesRemaining: 0,
        status: 'failed_correlation',
        actualGain: 0,
        previousStat: current,
        nextStat: current,
        failedCorrelation: true,
      });
    }
  }

  return {
    updatedTeam: {
      ...team,
      performance: updatedPerformance,
      carDesign: updatedCarDesign,
      complianceRating: updatedCompliance,
      activeLoopholes: updatedLoopholes,
      ...(Object.keys(updatedPendingNextSeasonDesign).length > 0
        ? { pendingNextSeasonDesign: updatedPendingNextSeasonDesign }
        : {}),
    },
    remainingQueue,
    completedReports,
  };
}

/**
 * Determine whether the championship is currently in a Pre-Season or After-Season off-season window
 * where R&D upgrades resolve instantaneously without waiting for GP weekends.
 */
export function isOffSeasonRdWindow({
  seasonFinished = false,
  currentRoundIndex = 0,
  calendar = [],
} = {}) {
  if (seasonFinished) return true;
  const roundIdx = Number(currentRoundIndex ?? 0);
  const firstRoundCompleted = Boolean(calendar?.[0]?.completed);
  return roundIdx <= 0 && !firstRoundCompleted;
}

/**
 * Resolve an off-season (Pre-Season / After-Season) R&D project instantaneously.
 */
export function resolveInstantOffSeasonRdProject(
  team,
  project,
  regulations = {},
  currentRace = 0,
  rng = Math.random
) {
  if (!team || !project) {
    return { updatedTeam: team, report: null };
  }
  const instantProject = {
    ...project,
    totalRaces: 0,
    racesRemaining: 1,
    forNextSeason: false,
    isInstantOffSeason: true,
  };
  const { updatedTeam, completedReports } = advanceTeamRdProjects(
    team,
    [instantProject],
    rng,
    regulations
  );
  const rawReport = completedReports[0] || null;
  const report = rawReport
    ? {
        ...rawReport,
        totalRaces: 0,
        racesRemaining: 0,
        completedAtRace: currentRace,
      }
    : null;
  return { updatedTeam, report };
}

/**
 * Apply any queued next-season R&D upgrades (e.g. ADUO Engine & Reliability) at season rollover.
 */
export function applyPendingNextSeasonDesigns(team, regulations = {}) {
  if (!team?.pendingNextSeasonDesign || Object.keys(team.pendingNextSeasonDesign).length === 0) {
    return { updatedTeam: team, appliedDepartments: [] };
  }
  const currentDesign = ensureTeamCarDesign(team);
  const appliedDepartments = [];
  const nextDesign = { ...currentDesign };

  Object.entries(team.pendingNextSeasonDesign).forEach(([dept, patch]) => {
    if (!patch || typeof patch !== 'object') return;
    nextDesign[dept] = {
      ...(nextDesign[dept] || {}),
      ...patch,
    };
    appliedDepartments.push(dept);
  });

  if (appliedDepartments.length === 0) {
    const cleanTeam = { ...team };
    delete cleanTeam.pendingNextSeasonDesign;
    return { updatedTeam: cleanTeam, appliedDepartments: [] };
  }

  const evalRes = evaluateCarDesign(nextDesign, regulations);
  const updatedTeam = {
    ...team,
    carDesign: nextDesign,
    performance: {
      ...(team.performance || {}),
      ...evalRes.dominantStats,
    },
  };
  delete updatedTeam.pendingNextSeasonDesign;

  return { updatedTeam, appliedDepartments };
}

/**
 * Calculate post-race repair costs for all DNFs suffered by the given team.
 */
export function calculateTeamCrashBill(teamId, raceDrivers = []) {
  const dnfs = (raceDrivers || []).filter((d) => d && d.teamId === teamId && d.dnf);
  let totalCost = 0;

  const incidents = dnfs.map((d) => {
    const reasonText = String(d.dnfReason || '').toLowerCase();
    let cost = CRASH_DAMAGE_COSTS.minor;
    if (/crash|tabrak|insiden|collision|wall|contact/.test(reasonText)) {
      cost = CRASH_DAMAGE_COSTS.crash;
    } else if (/mesin|engine|gearbox|hidrolik|hydraulic|power|turbo|rem|brake|mekanis|mechanical|elektronik/.test(reasonText)) {
      cost = CRASH_DAMAGE_COSTS.mechanical;
    }
    totalCost += cost;
    return {
      driverId: d.id,
      driverName: d.name,
      reason: d.dnfReason || 'Kerusakan Teknis',
      cost,
    };
  });

  return { totalCost, incidents };
}

/**
 * Calculate GP prize and base team stipend for a team based on race classification.
 */
export function calculateTeamRacePrize(teamId, classification = [], teamTier = 'Midfield') {
  const baseStipend = TIER_STIPENDS[teamTier] ?? TIER_STIPENDS.Midfield;
  const totalPoints = (classification || [])
    .filter((entry) => entry && entry.teamId === teamId)
    .reduce((sum, entry) => sum + (Number(entry.points) || 0), 0);
  const pointsBonus = totalPoints * POINTS_BONUS_PER_PT;

  return {
    baseStipend,
    pointsBonus,
    totalPoints,
    totalPrize: baseStipend + pointsBonus,
  };
}

export { clampSuspicion };

/**
 * Map numeric integrity suspicion to UI tier metadata.
 */
export function getSuspicionTier(suspicion = 0) {
  const value = clampSuspicion(suspicion);
  if (value < 30) {
    return {
      level: 'clean',
      label: 'Bersih / Dipercaya',
      tone: 'success',
      description: 'Paddock mempercayai integritas kepemimpinan ganda Anda.',
    };
  }
  if (value < 60) {
    return {
      level: 'rumor',
      label: 'Rumor Paddock',
      tone: 'warning',
      description: 'Tim rival mulai mencurigai konflik kepentingan antara FIA dan tim Anda.',
    };
  }
  if (value < 85) {
    return {
      level: 'ethics_probe',
      label: 'Investigasi Dewan Etik',
      tone: 'danger',
      description: 'Dewan Etik FIA memantau ketat setiap keputusan Anda. Risiko denda dan hilangnya reputasi.',
    };
  }
  return {
    level: 'scandal',
    label: 'SKANDAL BESAR',
    tone: 'danger',
    description: 'Krisis integritas level Crashgate! Risiko sanksi poin konstruktor dan pembekuan kendali Race Control.',
  };
}

/**
 * Decay integrity suspicion after a clean race, or retain when biased action occurred.
 */
export function evaluateSuspicionDecay(currentSuspicion = 0, hadBiasedAction = false) {
  return hadBiasedAction ? clampSuspicion(currentSuspicion) : clampSuspicion(currentSuspicion - 5);
}

export const PUSH_TO_PASS_QUOTA = 6;

/**
 * Derive Pit Wall capabilities dynamically from active FIA technical & sporting regulations.
 */
export function getRegulationPitWallCapabilities(regulations = {}) {
  const isElectric =
    regulations.engineLayout === 'Electric' ||
    regulations.engineFormula === 'Full Electric E-Drive';
  const ersRule = regulations.ersHybridSystem || 'Standar 160 kW MGU-K';
  const ersEnabled = isElectric || ersRule !== 'Dilarang (Pure ICE Murni)';
  const isHighPowerErs =
    isElectric || ersRule.includes('Unlimited') || ersRule.includes('350');

  const ersLabel = isElectric
    ? 'EV Battery Mode'
    : isHighPowerErs
    ? 'KERS Unlimited (>350 kW)'
    : ersEnabled
    ? 'ERS MGU-K (160 kW)'
    : 'Pure ICE (Tanpa Hybrid)';

  const ersDeployBonusSec = !ersEnabled ? 0 : isHighPowerErs ? -0.55 : -0.35;
  const ersDeployDrain = !ersEnabled ? 0 : isHighPowerErs ? 30 : 25;
  const ersHarvestGain = !ersEnabled ? 0 : isHighPowerErs ? 25 : 20;
  const ersHarvestPenaltySec = !ersEnabled ? 0 : 0.2;

  const pushToPassEnabled = regulations.overtakeSystem === 'Push-to-Pass (Kuota Boost)';
  const radioCoachingRestricted = Boolean(regulations.radioCoachingBan);
  const mandatoryPitStops = regulations.mandatoryPitStops ?? 1;
  const requireTwoCompounds =
    mandatoryPitStops > 0 &&
    regulations.tireSupplierRule === 'Single Supplier (Pirelli-style)';

  return {
    isElectric,
    ersEnabled,
    isHighPowerErs,
    ersLabel,
    ersDeployBonusSec,
    ersDeployDrain,
    ersHarvestGain,
    ersHarvestPenaltySec,
    pushToPassEnabled,
    radioCoachingRestricted,
    mandatoryPitStops,
    requireTwoCompounds,
  };
}

/**
 * Evaluate whether the front driver obeys a Team Order to swap positions with their teammate.
 */
export function evaluateTeamOrderCompliance(frontDriver, backDriver, rng = Math.random) {
  if (!frontDriver || !backDriver) {
    return {
      complied: false,
      obedienceProb: 0,
      radioMessage: 'Kedua mobil harus aktif di lintasan untuk menjalankan Team Order.',
    };
  }

  let obedience = 0.9;
  if (frontDriver.trait === 'Hothead') {
    obedience -= 0.4;
  } else if (frontDriver.trait === 'Aggressive') {
    obedience -= 0.22;
  } else if (frontDriver.trait === 'Calm' || frontDriver.trait === 'Veteran') {
    obedience += 0.08;
  }

  if (frontDriver.rivalId && frontDriver.rivalId === backDriver.id) {
    obedience -= 0.3;
  }

  if (typeof frontDriver.morale === 'number') {
    if (frontDriver.morale < 40) {
      obedience -= 0.2;
    } else if (frontDriver.morale >= 80) {
      obedience += 0.06;
    }
  }

  if (Array.isArray(frontDriver.personalities) && frontDriver.personalities.length > 0) {
    obedience += getPersonalityEffects(frontDriver.personalities).teamOrderComplianceDelta;
  }

  const clampedProb = Math.max(0.15, Math.min(0.98, obedience));
  const complied = rng() <= clampedProb;

  return {
    complied,
    obedienceProb: Number(clampedProb.toFixed(2)),
    radioMessage: complied
      ? `${frontDriver.name}: "Copy Pit Wall, saya beri jalan untuk ${backDriver.name} di sektor berikutnya."`
      : `${frontDriver.name}: "No! Saya lebih cepat di lintasan, jangan suruh saya mengalah ke ${backDriver.name}!"`,
  };
}

export const MAX_ACTIVE_TEAM_SPONSORS = 5;

export const TEAM_SPONSOR_CATALOG = [
  // Tier 1 (minAvgPerf: 0)
  {
    id: 'sp_richie',
    name: 'Celsius',
    parodyOf: 'Celsius',
    industry: 'Energy Drink',
    tier: 1,
    minAvgPerf: 0,
    basePerRace: 1_200_000,
    targetBonus: 700_000,
    targetType: 'both_cars_finish',
    targetLabel: 'Kedua mobil finis tanpa DNF',
    durationRaces: 6,
    description: 'Brand minuman energi kebugaran yang aktif di motorsport dan menuntut kedua mobil menyentuh garis finis.',
  },
  {
    id: 'sp_pirellino',
    name: 'Pirelli',
    parodyOf: 'Pirelli',
    industry: 'Motorsport Tyres',
    tier: 1,
    minAvgPerf: 0,
    basePerRace: 1_300_000,
    targetBonus: 800_000,
    targetType: 'finish_top_10',
    targetLabel: 'Minimal 1 mobil finis Top 10',
    durationRaces: 6,
    description: 'Pemasok ban performa tinggi asal Milan yang memberi bonus saat mobil Anda menembus zona poin.',
  },
  {
    id: 'sp_bwter',
    name: 'BWT',
    parodyOf: 'BWT',
    industry: 'Water Tech',
    tier: 1,
    minAvgPerf: 0,
    basePerRace: 1_400_000,
    targetBonus: 750_000,
    targetType: 'both_cars_finish',
    targetLabel: 'Kedua mobil finis tanpa DNF',
    durationRaces: 6,
    description: 'Brand teknologi pengolahan air asal Austria yang mengutamakan durabilitas mesin dan eksposur sepanjang lomba.',
  },
  {
    id: 'sp_kikstream',
    name: 'Kick',
    parodyOf: 'Kick',
    industry: 'Streaming',
    tier: 1,
    minAvgPerf: 0,
    basePerRace: 1_500_000,
    targetBonus: 900_000,
    targetType: 'finish_top_10',
    targetLabel: 'Minimal 1 mobil finis Top 10',
    durationRaces: 5,
    description: 'Platform live-streaming agresif yang memburu sorotan kamera di barisan tengah dan zona poin.',
  },
  {
    id: 'sp_castrolix',
    name: 'Castrol',
    parodyOf: 'Castrol',
    industry: 'Lubricants',
    tier: 1,
    minAvgPerf: 0,
    basePerRace: 1_350_000,
    targetBonus: 850_000,
    targetType: 'finish_top_10',
    targetLabel: 'Minimal 1 mobil finis Top 10',
    durationRaces: 6,
    description: 'Produsen pelumas balap legendaris dengan target konsisten menembus 10 besar.',
  },

  // Tier 2 (minAvgPerf: 78)
  {
    id: 'sp_reddbullz',
    name: 'Prime Hydration',
    parodyOf: 'Prime Hydration',
    industry: 'Sports Beverage',
    tier: 2,
    minAvgPerf: 78,
    basePerRace: 2_200_000,
    targetBonus: 1_400_000,
    targetType: 'score_10_points',
    targetLabel: 'Tim mencetak minimal 10 poin GP',
    durationRaces: 7,
    description: 'Brand minuman hidrasi global dengan jangkauan audiens muda dan target raihan poin ganda setiap akhir pekan.',
  },
  {
    id: 'sp_monstarr',
    name: 'Oakley',
    parodyOf: 'Oakley',
    industry: 'Performance Eyewear',
    tier: 2,
    minAvgPerf: 78,
    basePerRace: 2_100_000,
    targetBonus: 1_300_000,
    targetType: 'finish_top_10',
    targetLabel: 'Minimal 1 mobil finis Top 10',
    durationRaces: 7,
    description: 'Brand kacamata dan perlengkapan balap performa tinggi yang siap mendanai tim kompetitif.',
  },
  {
    id: 'sp_shella',
    name: 'Shell V-Power',
    parodyOf: 'Shell',
    industry: 'Fuel & Energy',
    tier: 2,
    minAvgPerf: 78,
    basePerRace: 2_400_000,
    targetBonus: 1_500_000,
    targetType: 'both_cars_finish',
    targetLabel: 'Kedua mobil finis tanpa DNF',
    durationRaces: 8,
    description: 'Mitra bahan bakar balap kelas dunia yang menuntut keandalan penuh dari kedua garasi.',
  },
  {
    id: 'sp_petronix',
    name: 'Mobil 1',
    parodyOf: 'Mobil 1',
    industry: 'Synthetic Lubricants',
    tier: 2,
    minAvgPerf: 78,
    basePerRace: 2_500_000,
    targetBonus: 1_600_000,
    targetType: 'score_10_points',
    targetLabel: 'Tim mencetak minimal 10 poin GP',
    durationRaces: 8,
    description: 'Produsen pelumas sintetis motorsport terkemuka dengan bonus besar untuk performa tim papan atas.',
  },
  {
    id: 'sp_dhexpress',
    name: 'DHL',
    parodyOf: 'DHL',
    industry: 'Logistics',
    tier: 2,
    minAvgPerf: 78,
    basePerRace: 2_000_000,
    targetBonus: 1_250_000,
    targetType: 'both_cars_finish',
    targetLabel: 'Kedua mobil finis tanpa DNF',
    durationRaces: 7,
    description: 'Raksasa logistik kargo GP yang mengapresiasi tim dengan pengiriman finis ganda yang presisi.',
  },

  // Tier 3 (minAvgPerf: 85)
  {
    id: 'sp_oracel',
    name: 'AWS',
    parodyOf: 'AWS',
    industry: 'Enterprise Cloud',
    tier: 3,
    minAvgPerf: 85,
    basePerRace: 3_400_000,
    targetBonus: 2_200_000,
    targetType: 'score_15_points',
    targetLabel: 'Tim mencetak minimal 15 poin GP',
    durationRaces: 8,
    description: 'Platform cloud & analitik telemetri balap yang mencari mitra penantang gelar juara konstruktor.',
  },
  {
    id: 'sp_hpinkjet',
    name: 'HP',
    parodyOf: 'HP',
    industry: 'Tech Hardware',
    tier: 3,
    minAvgPerf: 85,
    basePerRace: 3_200_000,
    targetBonus: 2_000_000,
    targetType: 'score_10_points',
    targetLabel: 'Tim mencetak minimal 10 poin GP',
    durationRaces: 8,
    description: 'Brand komputasi legendaris dengan ekspektasi raihan poin rutin di setiap Grand Prix.',
  },
  {
    id: 'sp_crocsy',
    name: 'Crypto.com',
    parodyOf: 'Crypto.com',
    industry: 'Digital Exchange',
    tier: 3,
    minAvgPerf: 85,
    basePerRace: 3_800_000,
    targetBonus: 2_600_000,
    targetType: 'podium_finish',
    targetLabel: 'Minimal 1 mobil naik Podium (Top 3)',
    durationRaces: 6,
    description: 'Bursa aset digital global yang berani membayar mahal demi eksposur langsung di atas panggung podium.',
  },
  {
    id: 'sp_tagheuerz',
    name: 'Richard Mille',
    parodyOf: 'Richard Mille',
    industry: 'Luxury Watches',
    tier: 3,
    minAvgPerf: 85,
    basePerRace: 3_500_000,
    targetBonus: 2_400_000,
    targetType: 'podium_finish',
    targetLabel: 'Minimal 1 mobil naik Podium (Top 3)',
    durationRaces: 8,
    description: 'Pembuat jam tangan mewah ultra-ringan asal Swiss yang hanya berpartner dengan tim pemburu trofi.',
  },
  {
    id: 'sp_santandero',
    name: 'Santander',
    parodyOf: 'Santander',
    industry: 'Global Banking',
    tier: 3,
    minAvgPerf: 85,
    basePerRace: 3_300_000,
    targetBonus: 2_100_000,
    targetType: 'score_15_points',
    targetLabel: 'Tim mencetak minimal 15 poin GP',
    durationRaces: 8,
    description: 'Institusi perbankan global berlogo api merah dengan target ambisius setiap pekan balap.',
  },

  // Tier 4 (minAvgPerf: 90 or Top 3 Constructors)
  {
    id: 'sp_aramko',
    name: 'Aramco',
    parodyOf: 'Aramco',
    industry: 'Mega Energy',
    tier: 4,
    minAvgPerf: 90,
    basePerRace: 5_000_000,
    targetBonus: 3_800_000,
    targetType: 'podium_finish',
    targetLabel: 'Minimal 1 mobil naik Podium (Top 3)',
    durationRaces: 10,
    description: 'Raksasa energi global dengan anggaran besar bagi tim elite papan atas.',
  },
  {
    id: 'sp_rollexx',
    name: 'Rolex',
    parodyOf: 'Rolex',
    industry: 'Ultra Luxury Watches',
    tier: 4,
    minAvgPerf: 90,
    basePerRace: 4_800_000,
    targetBonus: 4_200_000,
    targetType: 'win_race',
    targetLabel: 'Menang Grand Prix (P1)',
    durationRaces: 10,
    description: 'Simbol supremasi motorsport paling prestisius. Hanya kemenangan GP yang membuka bonus penuhnya.',
  },
  {
    id: 'sp_emirattes',
    name: 'Emirates',
    parodyOf: 'Emirates',
    industry: 'Global Aviation',
    tier: 4,
    minAvgPerf: 90,
    basePerRace: 4_600_000,
    targetBonus: 3_500_000,
    targetType: 'score_15_points',
    targetLabel: 'Tim mencetak minimal 15 poin GP',
    durationRaces: 10,
    description: 'Maskapai global kelas utama dengan kesepakatan jangka panjang bernilai puluhan juta dolar.',
  },
];

/**
 * Compute average technical rating of a team's 4 performance stats.
 */
export function getTeamAvgPerformance(team) {
  if (!team || !team.performance) return 0;
  const { engine = 0, aero = 0, reliability = 0, chassis = 0 } = team.performance;
  return Math.round((engine + aero + reliability + chassis) / 4);
}

/**
 * Check whether a team satisfies a sponsor's minimum performance or Top-3 constructor standing requirement.
 */
export function isSponsorEligibleForTeam(sponsor, team, constructorStandings = []) {
  if (!sponsor || !team) return false;
  const avgPerf = getTeamAvgPerformance(team);
  if (avgPerf >= (sponsor.minAvgPerf ?? 0)) {
    return true;
  }
  if (sponsor.tier === 4) {
    const idx = (constructorStandings || []).findIndex((c) => c.teamId === team.id);
    return idx >= 0 && idx < 3 && (constructorStandings[idx]?.points || 0) > 0;
  }
  return false;
}

/**
 * Evaluate active sponsor base payouts, target bonuses, missed streaks, and contract expirations post-GP.
 */
export function evaluateSponsorRacePayouts(
  teamId,
  activeSponsors = [],
  classification = [],
  raceDrivers = []
) {
  const teamClassEntries = (classification || []).filter((c) => c && c.teamId === teamId);
  const teamDrivers = (raceDrivers || []).filter((d) => d && d.teamId === teamId);
  const teamPoints = teamClassEntries.reduce((sum, c) => sum + (Number(c.points) || 0), 0);

  const finisherPositions = teamDrivers
    .filter((d) => !d.dnf && typeof d.position === 'number')
    .map((d) => d.position);
  const bestPos = finisherPositions.length > 0 ? Math.min(...finisherPositions) : 99;
  const bothFinished = teamDrivers.length >= 2 && teamDrivers.every((d) => !d.dnf);

  let totalPayout = 0;
  const updatedSponsors = [];
  const terminatedSponsors = [];
  const expiredSponsors = [];
  const reports = [];

  for (const sp of activeSponsors || []) {
    if (!sp) continue;
    if (sp.teamId !== teamId) {
      updatedSponsors.push(sp);
      continue;
    }

    let targetMet = false;
    switch (sp.targetType) {
      case 'both_cars_finish':
        targetMet = bothFinished;
        break;
      case 'finish_top_10':
        targetMet = bestPos <= 10;
        break;
      case 'score_10_points':
        targetMet = teamPoints >= 10;
        break;
      case 'score_15_points':
        targetMet = teamPoints >= 15;
        break;
      case 'podium_finish':
        targetMet = bestPos <= 3;
        break;
      case 'win_race':
        targetMet = bestPos === 1;
        break;
      default:
        targetMet = false;
    }

    const raceEarned = (sp.basePerRace || 0) + (targetMet ? sp.targetBonus || 0 : 0);
    totalPayout += raceEarned;

    const isSeasonal = sp.contractUnit === 'season';
    const nextRacesRemaining = isSeasonal
      ? sp.racesRemaining ?? 0
      : (sp.racesRemaining ?? 1) - 1;
    const nextMissedStreak = targetMet ? 0 : (sp.missedStreak ?? 0) + 1;
    const nextTotalEarned = (sp.totalEarned || 0) + raceEarned;

    const report = {
      sponsorId: sp.id,
      name: sp.name,
      targetLabel: sp.targetLabel,
      targetMet,
      earned: raceEarned,
      missedStreak: nextMissedStreak,
      status: 'active',
    };

    if (nextMissedStreak >= 3) {
      report.status = 'terminated_missed';
      terminatedSponsors.push({
        ...sp,
        racesRemaining: nextRacesRemaining,
        missedStreak: nextMissedStreak,
        totalEarned: nextTotalEarned,
      });
    } else if (!isSeasonal && nextRacesRemaining <= 0) {
      report.status = 'expired';
      expiredSponsors.push({
        ...sp,
        racesRemaining: 0,
        missedStreak: nextMissedStreak,
        totalEarned: nextTotalEarned,
      });
    } else {
      updatedSponsors.push({
        ...sp,
        racesRemaining: nextRacesRemaining,
        missedStreak: nextMissedStreak,
        totalEarned: nextTotalEarned,
      });
    }

    reports.push(report);
  }

  return {
    totalPayout,
    updatedSponsors,
    terminatedSponsors,
    expiredSponsors,
    reports,
  };
}

/**
 * Severance cost for releasing a contracted driver early.
 */
export function getDriverSeveranceCost(driver) {
  if (!driver) return 0;
  return (
    Math.round(
      (((driver.salary || 2_000_000) * Math.max(0, driver.contractSeasonsLeft || 0) * 0.5) /
        100_000)
    ) * 100_000
  );
}

/**
 * Buyout clause cost to poach a contracted driver from a rival team.
 */
export function getDriverBuyoutCost(driver) {
  if (!driver) return 0;
  return (
    Math.round(
      (((driver.salary || 4_000_000) * Math.max(1, driver.contractSeasonsLeft || 1) * 1.35) /
        100_000)
    ) * 100_000
  );
}

/**
 * Upfront signing bonus paid when a driver signs or renews a contract.
 */
export function getDriverSigningBonus(driver, offeredSalary, seasons = 2) {
  if (!driver) return 0;
  const salary = Number(offeredSalary) || driver.salary || getDriverExpectedSalary(driver, 'equal');
  const dur = Math.max(1, Math.min(4, Number(seasons) || 2));
  const rate = 0.15 + (dur - 1) * 0.05;
  return Math.max(100_000, Math.round((salary * rate) / 50_000) * 50_000);
}

/**
 * Expected annual salary for a driver given skill and offered team role.
 */
export function getDriverExpectedSalary(driver, roleStatus = 'equal') {
  if (!driver) return 2_000_000;
  const skillBaseline = Math.max(2_000_000, ((driver.skill || 75) - 70) * 1_000_000);
  let base = Math.max(driver.salary || 0, skillBaseline);

  if (roleStatus === 'support' && (driver.skill || 75) >= 88) {
    base *= 1.15;
  } else if (roleStatus === 'number1') {
    base *= 0.95;
  }

  return Math.round(base / 100_000) * 100_000;
}

/**
 * Evaluate whether a driver accepts a contract offer based on salary, role, and car competitiveness.
 */
export function evaluateContractOffer(
  driver,
  { offeredSalary, seasons: _seasons = 2, roleStatus = 'equal', teamAvgPerf = 82 } = {}
) {
  if (!driver) {
    return { accepted: false, expectedSalary: 0, moraleDelta: 0, reason: 'Data pembalap tidak valid.' };
  }

  const expectedSalary = getDriverExpectedSalary(driver, roleStatus);
  const ratio = expectedSalary > 0 ? (Number(offeredSalary) || 0) / expectedSalary : 1;

  if ((driver.skill || 75) >= 90 && teamAvgPerf < 80 && ratio < 1.1) {
    return {
      accepted: false,
      expectedSalary,
      moraleDelta: -8,
      reason: `${driver.name} menilai performa mobil (${teamAvgPerf}) belum kompetitif — butuh minimal 110% gaji ekspektasi ($${(
        (expectedSalary * 1.1) /
        1_000_000
      ).toFixed(1)}M).`,
    };
  }

  if (ratio < 0.92) {
    return {
      accepted: false,
      expectedSalary,
      moraleDelta: -8,
      reason: `${driver.name} menolak tawaran karena gaji terlalu rendah dari ekspektasi ($${(
        expectedSalary / 1_000_000
      ).toFixed(1)}M).`,
    };
  }

  return {
    accepted: true,
    expectedSalary,
    moraleDelta: 10,
    reason: `${driver.name} menyetujui kontrak baru dengan status ${
      roleStatus === 'number1' ? 'Pembalap No. 1' : roleStatus === 'support' ? 'Support' : 'Setara'
    }.`,
  };
}

/**
 * Update morale of managed team drivers after a Grand Prix based on results and role satisfaction.
 */
export function updateManagedDriversMorale(team, classification = [], raceDrivers = []) {
  if (!team || !Array.isArray(team.drivers)) return [];

  const maxTeammateSkill = Math.max(...team.drivers.map((d) => d?.skill || 75), 0);

  return team.drivers.map((d) => {
    let morale = typeof d.morale === 'number' ? d.morale : 75;
    const raceEntry = (raceDrivers || []).find((rd) => rd && rd.id === d.id);
    const classEntry = (classification || []).find(
      (c) => c && (c.driverId === d.id || c.id === d.id)
    );

    const isDnf = raceEntry ? Boolean(raceEntry.dnf) : Boolean(classEntry?.dnf);
    const pos = raceEntry?.position ?? classEntry?.position ?? 99;

    if (isDnf) {
      morale -= 7;
    } else if (pos <= 3) {
      morale += 8;
    } else if (pos <= 10) {
      morale += 4;
    } else {
      morale -= 2;
    }

    if (d.roleStatus === 'support' && team.drivers.length >= 2 && (d.skill || 75) >= maxTeammateSkill) {
      const hasLowerSkillTeammate = team.drivers.some(
        (other) => other.id !== d.id && (other.skill || 75) < (d.skill || 75)
      );
      if (hasLowerSkillTeammate) {
        morale -= 4;
      }
    }

    return {
      ...d,
      morale: Math.max(10, Math.min(100, Math.round(morale))),
    };
  });
}

export const GREY_AREA_DECOMMISSION_COST = 2_000_000;

export const GREY_AREA_CATALOG = [
  {
    id: 'ga_flexi_wings',
    name: 'Flexi-Wings (Sayap Fleksibel)',
    loopholeLabel: 'Flexi-Wings (Rear Wing Aero Flex)',
    cost: 6_000_000,
    statBoosts: { aero: 4 },
    compliancePenalty: 12,
    description:
      'Sayap belakang melentur di kecepatan tinggi untuk mencuri +4 Aero secara instan.',
  },
  {
    id: 'ga_fuel_flow',
    name: 'Fuel-Flow Sensor Trick',
    loopholeLabel: 'Fuel-Flow Sensor Trick',
    cost: 8_000_000,
    statBoosts: { engine: 5 },
    compliancePenalty: 16,
    description:
      'Memanfaatkan jeda sampling sensor BBM untuk lonjakan +5 Engine.',
  },
  {
    id: 'ga_ballast',
    name: 'Hidden Ballast Manipulation',
    loopholeLabel: 'Hidden Ballast Manipulation',
    cost: 5_500_000,
    statBoosts: { chassis: 4 },
    compliancePenalty: 12,
    description:
      'Distribusi pemberat tersembunyi untuk keseimbangan tikungan +4 Chassis.',
  },
  {
    id: 'ga_party_mode',
    name: 'Party Mode Engine Mapping',
    loopholeLabel: 'Party Mode Engine Mapping',
    cost: 6_500_000,
    statBoosts: { engine: 3, reliability: 2 },
    compliancePenalty: 10,
    description:
      'Pemetaan ECU agresif rahasia untuk +3 Engine dan +2 Reliability.',
  },
];

/**
 * Evaluate post-race scrutineering detection risk for Black-Ops Hardware (3-layer model),
 * over-allowance R&D designs (primary), or legacy active grey-area catalog items (fallback).
 */
export function evaluateGreyAreaDetection(team, regulations = {}, rng = Math.random, raceContext = {}) {
  if (!team) {
    return { caught: false, item: null, fineAmount: 0, prob: 0 };
  }

  if (Array.isArray(team.installedGreyAreaParts) && team.installedGreyAreaParts.length > 0) {
    const hwRes = evaluateGreyAreaHardwareDetection(team, regulations, raceContext, rng);
    if (hwRes.caught && hwRes.primaryDetection) {
      const det = hwRes.primaryDetection;
      return {
        caught: true,
        source: 'black_ops_hardware',
        detectionLayer: det.detectionLayer,
        triggerType: det.triggerType,
        dsqOnFail: det.dsqOnFail,
        detailReason: det.detailReason,
        detections: hwRes.detections,
        triggeredRivalProtest: hwRes.triggeredRivalProtest,
        item: det.item,
        fineAmount: det.fineAmount,
        prob: det.prob,
        partProbs: hwRes.partProbs,
      };
    }
  }

  if (team.carDesign) {
    const evalRes = evaluateCarDesign(team.carDesign, regulations);
    if (evalRes.greyAreaViolations.length > 0) {
      const prob = Math.max(
        0.1,
        Math.min(
          0.88,
          evalRes.estimatedDetectionProb + Math.max(0, (85 - (team.complianceRating ?? 85)) * 0.005)
        )
      );

      if (rng() < prob) {
        const totalWeight = evalRes.greyAreaViolations.reduce(
          (sum, v) => sum + Math.max(1, v.excess),
          0
        );
        let roll = rng() * totalWeight;
        let violation = evalRes.greyAreaViolations[0];
        for (const v of evalRes.greyAreaViolations) {
          roll -= Math.max(1, v.excess);
          if (roll <= 0) {
            violation = v;
            break;
          }
        }
        const fineAmount =
          Math.round((5_500_000 + violation.excess * 1_200_000) / 100_000) * 100_000;

        return {
          caught: true,
          source: 'rd_design',
          violation,
          item: {
            id: violation.subId,
            name: violation.label,
            loopholeLabel: violation.loopholeLabel,
            compliancePenalty: violation.compliancePenalty,
          },
          fineAmount,
          prob: Number(prob.toFixed(2)),
        };
      }

      return {
        caught: false,
        source: 'rd_design',
        violation: null,
        item: null,
        fineAmount: 0,
        prob: Number(prob.toFixed(2)),
      };
    }
  }

  const activeIds = team?.activeGreyAreas || [];
  if (activeIds.length === 0) {
    return { caught: false, item: null, fineAmount: 0, prob: 0 };
  }

  const rawProb =
    0.15 +
    activeIds.length * 0.14 +
    Math.max(0, (85 - (team.complianceRating ?? 85)) * 0.008);
  const prob = Math.max(0.12, Math.min(0.78, rawProb));

  if (rng() < prob) {
    const pickedId = activeIds[Math.floor(rng() * activeIds.length)] || activeIds[0];
    const item =
      GREY_AREA_CATALOG.find((g) => g.id === pickedId) || GREY_AREA_CATALOG[0];
    return {
      caught: true,
      source: 'legacy_catalog',
      item,
      fineAmount: 8_000_000,
      prob: Number(prob.toFixed(2)),
    };
  }

  return { caught: false, item: null, fineAmount: 0, prob: Number(prob.toFixed(2)) };
}

export const RIVAL_PROTEST_COST = 2_000_000;
export const REGULATION_LOBBY_COST = 1_500_000;
export const POLITICS_COOLDOWN_RACES = 2;

export const REGULATION_LOBBY_TOPICS = [
  {
    id: 'lobby_cost_cap',
    label: 'Longgarkan Cost Cap (+$10M)',
    desc: 'Melobi FIA menaikkan plafon anggaran liga sebesar $10M.',
    timing: 'major_rule_change',
    patchFn: (regs = {}) => ({
      budgetCapMillions: Math.min(200, (regs.budgetCapMillions ?? 135) + 10),
    }),
  },
  {
    id: 'lobby_radio_ban',
    label: 'Cabut Larangan Radio Coaching',
    desc: 'Menuntut FIA mencabut pembatasan instruksi radio dari Pit Wall.',
    timing: 'technical_directive',
    patchFn: () => ({ radioCoachingBan: false }),
  },
  {
    id: 'lobby_bop',
    label: 'Hapus Penyetaraan BoP',
    desc: 'Memprotes sistem BoP agar keunggulan teknik mobil tidak dipangkas.',
    timing: 'major_rule_change',
    patchFn: () => ({ balanceOfPerformance: 'Tanpa BoP (Kebebasan Murni)' }),
  },
];

/**
 * Check whether a regulation package is completely free of controversial flags.
 */
export function isRegulationPackageSafe(regulations = {}, characteristics = {}) {
  const telemetry = evaluateRegulationTelemetry(regulations, characteristics);
  return (telemetry.controversialFlags || []).length === 0;
}

export const SAFE_FIA_SEASON_DIRECTIVES = [
  {
    id: 'safe_cap_adjust',
    buildPatch: (regs = {}) => {
      const cur = regs.budgetCapMillions ?? 135;
      const next = cur >= 145 ? 135 : cur + 5;
      return {
        patch: { budgetCapMillions: next },
        summary: `Penyesuaian Cost Cap FIA Musim Baru menjadi $${next}M (aman & seimbang).`,
      };
    },
  },
  {
    id: 'safe_pit_mandate',
    buildPatch: (regs = {}) => {
      const nextStops = (regs.mandatoryPitStops ?? 1) === 1 ? 2 : 1;
      return {
        patch: { mandatoryPitStops: nextStops },
        summary: `Direktif Ban Strategis: FIA menetapkan ${nextStops}x Pit Stop Wajib untuk musim baru.`,
      };
    },
  },
  {
    id: 'safe_flexi_tighten',
    buildPatch: (regs = {}) => {
      const cur = regs.flexiWingToleranceMm ?? 8;
      const next = cur <= 6 ? 8 : 6;
      return {
        patch: { flexiWingToleranceMm: next },
        summary: `Kalibrasi Uji Beban Sayap FIA: Toleransi defleksi disetel ke ${next}mm.`,
      };
    },
  },
  {
    id: 'safe_atr_handicap',
    buildPatch: (regs = {}) => {
      const nextAtr =
        regs.aeroTestingHandicap === 'Strict (Fokus Tim Papan Bawah)'
          ? 'Balanced (ATR Standar)'
          : 'Strict (Fokus Tim Papan Bawah)';
      return {
        patch: { aeroTestingHandicap: nextAtr },
        summary: `Penyetaraan Riset Terowongan Angin (ATR): FIA mengadopsi mode ${nextAtr}.`,
      };
    },
  },
  {
    id: 'safe_pit_speed_limit',
    buildPatch: (regs = {}) => {
      const cur = regs.pitLaneSpeedLimitKmh ?? 80;
      const next = cur === 60 ? 80 : 60;
      return {
        patch: { pitLaneSpeedLimitKmh: next },
        summary: `Direktif Keselamatan Pit Lane: Batas kecepatan pit disetel ke ${next} km/h.`,
      };
    },
  },
  {
    id: 'safe_scrutineering_strictness',
    buildPatch: (regs = {}) => {
      const cur = regs.scrutineeringStrictness || 'Strict';
      const next = cur === 'Strict' ? 'Balanced' : 'Strict';
      return {
        patch: { scrutineeringStrictness: next },
        summary: `Kalibrasi Inspeksi Parc Ferme: Ketegasan scrutineering FIA disetel ke mode ${next}.`,
      };
    },
  },
  {
    id: 'safe_fuel_flow_tweak',
    buildPatch: (regs = {}) => {
      const layout = regs.engineLayout || '';
      const formula = regs.engineFormula || '';
      const isElectric = layout === 'Electric' || formula.includes('Electric');
      const cur = regs.fuelFlowLimitKgH ?? 105;
      if (isElectric || cur <= 0) {
        return { patch: null, summary: '' };
      }
      const next = cur === 100 ? 105 : 100;
      return {
        patch: { fuelFlowLimitKgH: next },
        summary: `Kalibrasi Sensor Aliran BBM FIA: Batas laju BBM disesuaikan ke ${next} kg/h.`,
      };
    },
  },
  {
    id: 'safe_min_weight_tweak',
    buildPatch: (regs = {}) => {
      const cur = regs.minCarWeightKg ?? 798;
      const next = cur === 790 ? 798 : 790;
      return {
        patch: { minCarWeightKg: next },
        summary: `Standar Bobot Sasis FIA: Bobot minimum mobil ditetapkan ke ${next} kg (termasuk pembalap).`,
      };
    },
  },
];

/**
 * Generate a safe, non-controversial seasonal regulation update when FIA plays conservatively.
 */
export function generateSafeFiaSeasonUpdate(
  currentRegulations = {},
  characteristics = {},
  rng = Math.random
) {
  const total = SAFE_FIA_SEASON_DIRECTIVES.length;
  const startIdx = Math.floor(rng() * total) % total;

  for (let offset = 0; offset < total; offset += 1) {
    const directive = SAFE_FIA_SEASON_DIRECTIVES[(startIdx + offset) % total];
    if (!directive) continue;
    const { patch, summary } = directive.buildPatch(currentRegulations);
    if (!patch || typeof patch !== 'object') continue;

    const hasChange = Object.entries(patch).some(
      ([k, v]) => currentRegulations[k] !== v
    );
    if (!hasChange) continue;

    const candidate = { ...currentRegulations, ...patch };
    if (isRegulationPackageSafe(candidate, characteristics)) {
      return {
        nextRegulations: candidate,
        summary,
        changed: true,
      };
    }
  }

  return {
    nextRegulations: currentRegulations,
    summary: 'FIA mempertahankan regulasi stabil tanpa perubahan kontroversial.',
    changed: false,
  };
}

/**
 * Occasionally issue a safe, non-controversial FIA mid-season Technical Directive after a GP.
 */
export function maybeGenerateMidSeasonFiaDirective(
  currentRegulations = {},
  characteristics = {},
  { probability = 0.28, rng = Math.random } = {}
) {
  if (rng() >= probability) {
    return {
      nextRegulations: currentRegulations,
      summary: '',
      changed: false,
    };
  }
  return generateSafeFiaSeasonUpdate(currentRegulations, characteristics, rng);
}

/**
 * Return true once any player-owned/managed team has won at least 1 Constructors' Championship.
 */
export function hasPlayerWonConstructorChampionship({
  teams = [],
  managedTeamId = null,
  championshipHistory = [],
} = {}) {
  const playerTeamIds = new Set(
    (teams || [])
      .filter((t) => t && (t.isOwnedByPlayer || (managedTeamId && t.id === managedTeamId)))
      .map((t) => t.id)
  );
  if (managedTeamId) {
    playerTeamIds.add(managedTeamId);
  }
  if (playerTeamIds.size === 0) return false;

  return (championshipHistory || []).some(
    (entry) =>
      entry?.constructorChampion?.teamId &&
      playerTeamIds.has(entry.constructorChampion.teamId)
  );
}

/**
 * Evaluate a Team Principal's regulation protest/lobbying petition.
 */
export function evaluateRegulationLobby(
  topicId,
  regulations = {},
  rng = Math.random,
  { suspicion = 0 } = {}
) {
  const topic = REGULATION_LOBBY_TOPICS.find((t) => t.id === topicId);
  if (!topic) {
    return { ok: false, reason: 'Topik lobi regulasi tidak ditemukan.' };
  }
  if (topicId === 'lobby_radio_ban' && !regulations.radioCoachingBan) {
    return { ok: false, reason: 'Larangan Radio Coaching saat ini tidak aktif.' };
  }
  if (
    topicId === 'lobby_bop' &&
    regulations.balanceOfPerformance === 'Tanpa BoP (Kebebasan Murni)'
  ) {
    return { ok: false, reason: 'Regulasi sudah menggunakan mode Tanpa BoP.' };
  }

  const candidatePatch = topic.patchFn(regulations);
  const candidateRegs = { ...regulations, ...candidatePatch };
  if (
    !isRegulationPackageSafe(candidateRegs, {}) ||
    (candidateRegs.flexiWingToleranceMm ?? 8) > 12
  ) {
    return {
      ok: true,
      approved: false,
      patch: null,
      approvalProb: 0,
      headline: `PETISI DITOLAK FIA: ${topic.label.toUpperCase()}`,
      detail:
        'Komite Keselamatan FIA menolak: kebijakan baru harus tetap aman dan non-kontroversial.',
    };
  }

  const { lobbyApprovalPenalty } = getIntegrityModifiers(suspicion);
  const approvalProb = Number(Math.max(0.1, 0.55 - lobbyApprovalPenalty).toFixed(2));
  const approved = rng() <= approvalProb;
  const patch = approved ? candidatePatch : null;

  return {
    ok: true,
    approved,
    patch,
    approvalProb,
    headline: approved
      ? `LOBI DIKABULKAN FIA: ${topic.label.toUpperCase()}!`
      : `PETISI DITOLAK FIA: ${topic.label.toUpperCase()}`,
    detail: approved
      ? `Komite Teknis FIA menyetujui usulan regulasi "${topic.label}" dan langsung memberlakukannya.`
      : `Mayoritas tim dan komite regulasi FIA menolak petisi "${topic.label}".`,
  };
}

/**
 * Map Board Confidence (0-100) to status tier metadata.
 */
export function getBoardConfidenceTier(confidence = 75) {
  const value = Math.max(0, Math.min(100, Math.round(Number(confidence) || 0)));
  if (value >= 70) {
    return { level: 'full_backing', label: 'Dukungan Penuh', tone: 'success' };
  }
  if (value >= 40) {
    return { level: 'monitored', label: 'Dalam Pantauan', tone: 'warning' };
  }
  if (value >= 20) {
    return { level: 'hot_seat', label: 'Kursi Panas (Ultimatum)', tone: 'danger' };
  }
  return { level: 'crisis', label: 'Krisis Dewan Direksi', tone: 'danger' };
}

/**
 * Evaluate post-GP Board Confidence delta based on team tier expectations, DNFs, budget, and suspicion.
 */
export function evaluateBoardConfidenceDelta(
  team,
  {
    currentConfidence = 75,
    classification = [],
    raceDrivers = [],
    teamBudget = 0,
    suspicion = 0,
  } = {}
) {
  if (!team) {
    return { delta: 0, nextConfidence: currentConfidence };
  }

  const teamDrivers = (raceDrivers || []).filter((d) => d && d.teamId === team.id);
  const dnfCount = teamDrivers.filter((d) => d.dnf).length;
  const finisherPos = teamDrivers
    .filter((d) => !d.dnf && typeof d.position === 'number')
    .map((d) => d.position);
  const classPos = (classification || [])
    .filter((c) => c && c.teamId === team.id && !c.dnf && typeof c.position === 'number')
    .map((c) => c.position);

  const allPos = finisherPos.length > 0 ? finisherPos : classPos;
  const bestPos = allPos.length > 0 ? Math.min(...allPos) : 99;

  let delta = 0;
  if (team.tier === 'Factory') {
    if (bestPos <= 3) delta += 6;
    else if (bestPos <= 6) delta += 1;
    else delta -= 6;
  } else if (team.tier === 'Midfield') {
    if (bestPos <= 6) delta += 6;
    else if (bestPos <= 10) delta += 3;
    else delta -= 3;
  } else {
    if (bestPos <= 10) delta += 7;
    else if (bestPos <= 14) delta += 2;
    else delta -= 1;
  }

  if (dnfCount >= 2) delta -= 5;
  if (teamBudget < 10_000_000) delta -= 4;
  if (suspicion >= 85) delta -= 5;

  const nextConfidence = Math.max(0, Math.min(100, Math.round(currentConfidence + delta)));
  return { delta, nextConfidence };
}

/**
 * Objective Race Control evaluation of a Team Principal's live flag proposal.
 */
export function evaluateRaceControlFlagProposal(
  requestedStatus,
  liveRace = {},
  rng = Math.random
) {
  const debrisPct = liveRace.debrisPct ?? 0;
  const trackWetnessPct = liveRace.trackWetnessPct ?? 0;
  const trackHazardLevel = liveRace.trackHazardLevel ?? 0;
  const hasIncident = (liveRace.incidentsQueue || []).length > 0;
  const currentFlag = liveRace.safetyCar || 'Green Flag';

  if (requestedStatus === 'Red Flag') {
    const approved = debrisPct >= 65 || trackWetnessPct >= 85 || trackHazardLevel >= 3;
    return {
      approved,
      reason: approved
        ? 'Race Control: Usulan Red Flag disetujui — bahaya ekstrem di lintasan!'
        : 'Race Control: Usulan Red Flag ditolak. Kondisi lintasan belum memenuhi ambang darurat penghentian sesi.',
    };
  }

  if (requestedStatus === 'Safety Car') {
    const approved =
      debrisPct >= 35 || trackWetnessPct >= 70 || trackHazardLevel >= 2 || hasIncident;
    return {
      approved,
      reason: approved
        ? 'Race Control: Safety Car dikerahkan sesuai permintaan darurat.'
        : 'Race Control: Usulan Safety Car ditolak — belum ada bahaya atau puing yang cukup berat.',
    };
  }

  if (requestedStatus === 'Virtual Safety Car') {
    const approved =
      debrisPct >= 18 || trackWetnessPct >= 55 || trackHazardLevel >= 1 || hasIncident;
    return {
      approved,
      reason: approved
        ? 'Race Control: Virtual Safety Car (VSC) diaktifkan di seluruh lintasan.'
        : 'Race Control: Usulan VSC ditolak — lintasan terpantau cukup aman untuk balapan penuh.',
    };
  }

  if (
    typeof requestedStatus === 'string' &&
    (requestedStatus.startsWith('Yellow Flag') || requestedStatus.startsWith('Double Yellow'))
  ) {
    const approved =
      debrisPct >= 10 || trackHazardLevel >= 1 || trackWetnessPct >= 45 || rng() < 0.35;
    return {
      approved,
      reason: approved
        ? `Race Control: Menyetujui pengibaran ${requestedStatus}.`
        : `Race Control: Usulan ${requestedStatus} ditolak — marshal sektor menyatakan trek bersih.`,
    };
  }

  if (requestedStatus === 'Green Flag') {
    const approved =
      debrisPct < 20 && trackHazardLevel === 0 && currentFlag !== 'Red Flag';
    return {
      approved,
      reason: approved
        ? 'Race Control: Setuju — lintasan dinyatakan bersih, kembali ke Green Flag!'
        : 'Race Control: Penolakan Green Flag — puing atau bahaya lintasan belum sepenuhnya dibersihkan.',
    };
  }

  return {
    approved: false,
    reason: 'Race Control: Usulan bendera tidak dikenali.',
  };
}
