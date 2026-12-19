/**
 * Team Academy Engine:
 * - Youth prospect generation (age 16-18, hidden potentialOvr, hidden traits, stable personalities)
 * - Scouting estimation without ever exposing raw potentialOvr
 * - Probabilistic training & experience progression
 * - Objective Trait Discovery during training & test sessions
 * - End-of-season aging, graduation/release (max age 21), and multi-criteria AI recruitment
 */

import {
  DRIVER_ATTRIBUTE_IDS,
  calculateOvrFromAttributes,
  clampAttr,
  ensureDriverAttributes,
  syncDriverWithAttributes,
} from './driverAttributesEngine.js';
import {
  TRAIT_CATALOG,
  ensureDriverTraits,
  evaluateTraitDiscovery,
  generateDriverTraits,
} from './driverTraitsCatalog.js';
import {
  ensureDriverPersonalities,
  generateDriverPersonalities,
  getPersonalityEffects,
} from './driverPersonalityEngine.js';

export const ACADEMY_MIN_AGE = 16;
export const ACADEMY_MAX_AGE = 21;
export const ACADEMY_DEFAULT_SLOTS = 3;
export const ACADEMY_FACTORY_SLOTS = 4;

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

export const ACADEMY_TRAINING_FOCUSES = {
  pace_sprint: {
    id: 'pace_sprint',
    label: 'Qualifying & Raw Pace',
    cost: 180_000,
    primaryAttr: 'pace',
    secondaryAttr: 'braking',
    discoveryHint: { sessionsCompleted: 1, cleanRaces: 1, highSpeedSessions: 1 },
    description: 'Fokus pada kecepatan satu lap, titik pengereman akhir, dan ritme kualifikasi.',
  },
  cornering_apex: {
    id: 'cornering_apex',
    label: 'Cornering & Apex Control',
    cost: 170_000,
    primaryAttr: 'cornering',
    secondaryAttr: 'adaptability',
    discoveryHint: { sessionsCompleted: 1, technicalSessions: 1, streetSessions: 1 },
    description: 'Latihan presisi tikungan lambat/cepat dan kontrol batas lintasan.',
  },
  racecraft_duels: {
    id: 'racecraft_duels',
    label: 'Racecraft & Wheel-to-Wheel',
    cost: 190_000,
    primaryAttr: 'overtaking',
    secondaryAttr: 'defending',
    tertiaryAttr: 'racecraft',
    discoveryHint: { sessionsCompleted: 1, overtakes: 2, defenses: 2 },
    description: 'Simulasi duel roda-ke-roda, strategi menyalip, dan pertahanan posisi.',
  },
  consistency_tyres: {
    id: 'consistency_tyres',
    label: 'Consistency & Tire Management',
    cost: 160_000,
    primaryAttr: 'consistency',
    secondaryAttr: 'tireManagement',
    discoveryHint: { sessionsCompleted: 1, lowVarianceSessions: 1, lowWearRaces: 1, cleanRaces: 1 },
    description: 'Simulasi long-run untuk menjaga ritme lap stabil dan menghemat umur ban.',
  },
  wet_mastery: {
    id: 'wet_mastery',
    label: 'Wet Weather Proving Ground',
    cost: 200_000,
    primaryAttr: 'wetWeather',
    secondaryAttr: 'adaptability',
    discoveryHint: { sessionsCompleted: 1, wetSessions: 1 },
    description: 'Latihan visibilitas rendah dan pengendalian mobil di lintasan basah.',
  },
};

const PROSPECT_FIRST_NAMES = [
  'Kimi', 'Oliver', 'Gabriel', 'Arvid', 'Andrea', 'Isack', 'Zane', 'Victor', 'Dino', 'Paul',
  'Jak', 'Franco', 'Leonardo', 'Rafael', 'Kush', 'Ritomo', 'Ugo', 'Sami', 'Luke', 'Theo',
  'Ryo', 'Bima', 'Raka', 'Matias', 'Henrik', 'Lukas', 'enzo', 'Noel', 'Callan', 'Soren',
];

const PROSPECT_LAST_NAMES = [
  'Antonelli', 'Lindblad', 'Bortoleto', 'Hadjar', 'Maloney', 'Martins', 'Beganovic', 'Aron',
  'Crawford', 'Colapinto', 'Fornaroli', 'Camara', 'Maini', 'Miyata', 'Ugochukwu', 'Browning',
  'Wijaya', 'Santoso', 'Tanaka', 'Vestergaard', 'Keller', 'Navarro', 'Moretti', 'Delgado',
  'Lindqvist', 'Sato', 'Silva', 'Kovac', 'Almeida', 'Bianchi',
];

const PROSPECT_NATIONALITIES = [
  'IT', 'GB', 'BR', 'FR', 'ID', 'JP', 'SE', 'DE', 'ES', 'AU', 'NL', 'FI', 'US', 'AR', 'KR', 'NO',
];

function formatNameToken(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function deterministicHash(str = '') {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

/**
 * Generate a new youth academy prospect (age 16-18) with hidden potential & hidden traits.
 */
export function generateAcademyProspect({
  teamId = 'team_apex',
  teamTier = 'Privateer',
  season = 1,
  usedNames = new Set(),
  rng = Math.random,
} = {}) {
  let fullName = '';
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const first = formatNameToken(
      PROSPECT_FIRST_NAMES[Math.floor(rng() * PROSPECT_FIRST_NAMES.length)]
    );
    const last = PROSPECT_LAST_NAMES[Math.floor(rng() * PROSPECT_LAST_NAMES.length)];
    const candidate = `${first} ${last}`;
    if (!usedNames.has(candidate.toLowerCase())) {
      fullName = candidate;
      usedNames.add(candidate.toLowerCase());
      break;
    }
  }
  if (!fullName) {
    fullName = `Junior Driver ${Math.floor(100 + rng() * 899)}`;
  }

  const nationality = PROSPECT_NATIONALITIES[Math.floor(rng() * PROSPECT_NATIONALITIES.length)];
  const age = ACADEMY_MIN_AGE + Math.floor(rng() * 3); // 16-18

  // Potential OVR distribution: Factory teams slightly better scouting network
  const tierRoll = rng() + (teamTier === 'Factory' ? 0.08 : 0);
  let potentialOvr;
  if (tierRoll > 0.94) {
    potentialOvr = 89 + Math.floor(rng() * 7); // 89-95 Generational
  } else if (tierRoll > 0.68) {
    potentialOvr = 82 + Math.floor(rng() * 7); // 82-88 GP Winner / Strong
  } else if (tierRoll > 0.25) {
    potentialOvr = 75 + Math.floor(rng() * 7); // 75-81 Solid Midfield
  } else {
    potentialOvr = 68 + Math.floor(rng() * 7); // 68-74 Role / Reserve
  }
  potentialOvr = clampAttr(potentialOvr, 66, 95);

  // Starting OVR between 54 and min(69, potentialOvr - 8)
  const targetStartOvr = clampAttr(
    55 + (age - 16) * 3 + Math.floor(rng() * 7),
    53,
    Math.min(70, potentialOvr - 8)
  );

  const attributes = {};
  DRIVER_ATTRIBUTE_IDS.forEach((attrId) => {
    const variance = Math.floor(rng() * 11) - 5; // -5..+5
    attributes[attrId] = clampAttr(targetStartOvr + variance, 45, 76);
  });

  const ovr = calculateOvrFromAttributes(attributes);
  const traits = generateDriverTraits({
    rng,
    minPositive: 2,
    maxPositive: 4,
    minNegative: 0,
    maxNegative: 2,
    allDiscovered: false,
  });
  const personalities = generateDriverPersonalities({ rng, min: 2, max: 4 });
  const focusKeys = Object.keys(ACADEMY_TRAINING_FOCUSES);
  const defaultFocus = focusKeys[Math.floor(rng() * focusKeys.length)];

  const id = `acad_${teamId}_${season}_${Date.now()}_${Math.floor(rng() * 10000)}`;

  return {
    id,
    name: fullName,
    nationality,
    age,
    attributes,
    ovr,
    skill: ovr,
    consistency: attributes.consistency,
    wetSkill: attributes.wetWeather,
    tyreManagement: attributes.tireManagement,
    adaptability: attributes.adaptability,
    potentialOvr, // HIDDEN — never display directly in UI
    scoutConfidence: teamTier === 'Factory' ? 35 : 25,
    traits,
    personalities,
    salary: 350_000 + Math.floor(rng() * 300_000),
    isAcademyDriver: true,
    academyStatus: {
      originTeamId: teamId,
      joinedSeason: season,
      trainingFocus: defaultFocus,
      trainedThisRound: false,
      sessionsCompleted: 0,
      trainingHistory: [],
      discoveryStats: {
        sessionsCompleted: 0,
        cleanRaces: 0,
        wetSessions: 0,
        wetStruggles: 0,
        lowWearRaces: 0,
        highWearRaces: 0,
        overtakes: 0,
        defenses: 0,
        failedDefenses: 0,
        incidents: 0,
        lowVarianceSessions: 0,
        highVarianceSessions: 0,
        pressureSessions: 0,
        pressureErrors: 0,
        goodStarts: 0,
        poorStarts: 0,
        comebackDrives: 0,
        streetSessions: 0,
        highSpeedSessions: 0,
        technicalSessions: 0,
      },
    },
  };
}

/**
 * Ensure a team has an initialized `academy` structure with youth prospects.
 */
export function ensureTeamAcademy(team, { season = 1, usedNames = new Set(), rng = Math.random } = {}) {
  if (!team) return team;
  const maxSlots = team.tier === 'Factory' ? ACADEMY_FACTORY_SLOTS : ACADEMY_DEFAULT_SLOTS;
  const existing = team.academy;
  if (existing && Array.isArray(existing.drivers)) {
    return {
      ...team,
      academy: {
        maxSlots: existing.maxSlots || maxSlots,
        facilityLevel: existing.facilityLevel || (team.tier === 'Factory' ? 2 : 1),
        drivers: existing.drivers.map((d) => normalizeAcademyDriver(d, team.id, season, rng)),
      },
    };
  }

  const initialCount = team.licenseActive ? 2 : 1;
  const drivers = [];
  for (let i = 0; i < initialCount; i += 1) {
    drivers.push(
      generateAcademyProspect({
        teamId: team.id,
        teamTier: team.tier,
        season,
        usedNames,
        rng,
      })
    );
  }

  return {
    ...team,
    academy: {
      maxSlots,
      facilityLevel: team.tier === 'Factory' ? 2 : 1,
      drivers,
    },
  };
}

export function normalizeAcademyDriver(driver = {}, teamId = 'team_apex', season = 1, rng = Math.random) {
  const { attributes, ovr } = ensureDriverAttributes(driver);
  const traits = ensureDriverTraits(driver, rng);
  const personalities = ensureDriverPersonalities(driver, rng);
  const potentialOvr = clampAttr(
    typeof driver.potentialOvr === 'number' ? driver.potentialOvr : Math.max(ovr + 10, 78),
    ovr,
    96
  );

  return {
    ...syncDriverWithAttributes(driver, attributes),
    age: typeof driver.age === 'number' ? driver.age : 17,
    potentialOvr,
    scoutConfidence: clamp(typeof driver.scoutConfidence === 'number' ? driver.scoutConfidence : 30, 10, 100),
    traits,
    personalities,
    isAcademyDriver: true,
    academyStatus: {
      originTeamId: teamId,
      joinedSeason: season,
      trainingFocus: 'pace_sprint',
      trainedThisRound: false,
      sessionsCompleted: 0,
      trainingHistory: [],
      discoveryStats: {},
      ...(driver.academyStatus || {}),
    },
  };
}

/**
 * Return a scouting estimate range & qualitative tier WITHOUT revealing exact `potentialOvr`.
 */
export function getScoutedPotentialEstimate(driver = {}) {
  const currentOvr = driver.ovr ?? driver.skill ?? 60;
  const truePot = clampAttr(driver.potentialOvr ?? currentOvr + 12, currentOvr, 96);
  const confidence = clamp(driver.scoutConfidence ?? 30, 10, 100);

  // Half-width shrinks from ±7 at confidence=10 down to ±2 at confidence=100
  const halfWidth = Math.max(2, Math.round(7 - (confidence / 100) * 5));
  const hashOffset = (deterministicHash(driver.id || driver.name) % 3) - 1; // -1, 0, +1
  const center = clampAttr(truePot + (confidence < 75 ? hashOffset : 0), currentOvr, 96);

  const minEst = clampAttr(center - halfWidth, currentOvr, 95);
  const maxEst = clampAttr(Math.max(minEst + 2, center + halfWidth), minEst + 2, 99);

  let tierLabel = 'Prospek Reguler';
  const midpoint = (minEst + maxEst) / 2;
  if (midpoint >= 88) tierLabel = 'Bakat Generasional';
  else if (midpoint >= 82) tierLabel = 'Calon Pemenang GP';
  else if (midpoint >= 75) tierLabel = 'Talenta Solid';

  const confidenceLabel =
    confidence >= 80 ? 'Tinggi' : confidence >= 50 ? 'Sedang' : 'Rendah';

  return {
    minEst,
    maxEst,
    tierLabel,
    confidence,
    confidenceLabel,
  };
}

/**
 * Execute one academy training session for a youth driver.
 * Training is probabilistic and does not guarantee OVR growth.
 */
export function trainAcademyDriver(
  driver,
  focusId = null,
  { facilityLevel = 1, season = 1, rng = Math.random } = {}
) {
  const norm = normalizeAcademyDriver(driver, driver?.academyStatus?.originTeamId, season, rng);
  if (norm.academyStatus?.trainedThisRound) {
    return { ok: false, reason: `${norm.name} sudah menjalani sesi latihan pada seri ini.` };
  }

  const chosenFocusId = focusId || norm.academyStatus?.trainingFocus || 'pace_sprint';
  const focus = ACADEMY_TRAINING_FOCUSES[chosenFocusId] || ACADEMY_TRAINING_FOCUSES.pace_sprint;
  const currentOvr = norm.ovr ?? norm.skill ?? 60;
  const potOvr = norm.potentialOvr ?? currentOvr;
  const gap = Math.max(0, potOvr - currentOvr);

  const ageMult = norm.age <= 18 ? 1.15 : norm.age <= 20 ? 1.0 : 0.8;
  const gapMult = gap <= 0 ? 0.05 : clamp(gap / 18, 0.15, 1.2);
  const facilityMult = 1 + Math.max(0, (facilityLevel - 1) * 0.1);
  const persEffects = getPersonalityEffects(norm.personalities);

  const pSuccess = clamp(0.28 * ageMult * gapMult * facilityMult, 0.05, 0.72);
  const pBreakthrough = norm.age <= 19 && gap >= 12 ? clamp(0.08 * gapMult, 0.01, 0.09) : 0;

  const roll = rng();
  const nextAttrs = { ...norm.attributes };
  const attrGains = {};
  let outcome = 'no_gain';

  // Cap individual attribute growth so OVR respects potentialOvr
  const maxAttrCeiling = Math.min(98, potOvr + 4);

  if (gap > 0 && roll < pBreakthrough) {
    outcome = 'breakthrough';
    if (nextAttrs[focus.primaryAttr] < maxAttrCeiling) {
      nextAttrs[focus.primaryAttr] = clampAttr(nextAttrs[focus.primaryAttr] + 2, 1, maxAttrCeiling);
      attrGains[focus.primaryAttr] = 2;
    }
    if (focus.secondaryAttr && nextAttrs[focus.secondaryAttr] < maxAttrCeiling) {
      nextAttrs[focus.secondaryAttr] = clampAttr(nextAttrs[focus.secondaryAttr] + 1, 1, maxAttrCeiling);
      attrGains[focus.secondaryAttr] = 1;
    }
  } else if (gap > 0 && roll < pSuccess) {
    outcome = 'attribute_gain';
    if (nextAttrs[focus.primaryAttr] < maxAttrCeiling) {
      nextAttrs[focus.primaryAttr] = clampAttr(nextAttrs[focus.primaryAttr] + 1, 1, maxAttrCeiling);
      attrGains[focus.primaryAttr] = 1;
    }
    if (focus.secondaryAttr && rng() < 0.45 && nextAttrs[focus.secondaryAttr] < maxAttrCeiling) {
      nextAttrs[focus.secondaryAttr] = clampAttr(nextAttrs[focus.secondaryAttr] + 1, 1, maxAttrCeiling);
      attrGains[focus.secondaryAttr] = 1;
    }
  }

  // Enforce Potential OVR ceiling for standard training
  let projectedOvr = calculateOvrFromAttributes(nextAttrs);
  if (projectedOvr > potOvr) {
    // Revert excess if it crossed potentialOvr
    Object.keys(attrGains).forEach((k) => {
      nextAttrs[k] = norm.attributes[k];
      delete attrGains[k];
    });
    projectedOvr = currentOvr;
    outcome = 'no_gain';
  }

  const ovrDelta = projectedOvr - currentOvr;

  // Update discovery stats & check if any hidden traits unlock
  const hint = { ...(focus.discoveryHint || { sessionsCompleted: 1 }) };
  // Negative-trait observation chance during intense training
  if (rng() < 0.22) {
    if (chosenFocusId === 'consistency_tyres') hint.highWearRaces = 1;
    if (chosenFocusId === 'wet_mastery') hint.wetStruggles = 1;
    if (chosenFocusId === 'racecraft_duels') hint.incidents = 1;
  }

  // Personality analytical/determined gives occasional bonus discovery tick
  if (persEffects.trainingDiscoveryMult > 1.05 && rng() < 0.3) {
    hint.cleanRaces = (hint.cleanRaces || 0) + 1;
  }

  const discoveryRes = evaluateTraitDiscovery(
    norm,
    {
      ...hint,
      sessionsCompleted: 1,
    },
    season
  );

  const nextConfidence = clamp((norm.scoutConfidence ?? 30) + (outcome === 'breakthrough' ? 12 : 8), 10, 100);
  const historyEntry = {
    season,
    focusId: chosenFocusId,
    focusLabel: focus.label,
    outcome,
    ovrDelta,
    attrGains,
    discoveredTraits: discoveryRes.newlyDiscovered,
  };

  const synced = syncDriverWithAttributes(
    {
      ...norm,
      scoutConfidence: nextConfidence,
      traits: discoveryRes.updatedTraits,
      academyStatus: {
        ...norm.academyStatus,
        trainingFocus: chosenFocusId,
        trainedThisRound: true,
        sessionsCompleted: (norm.academyStatus?.sessionsCompleted || 0) + 1,
        trainingHistory: [historyEntry, ...(norm.academyStatus?.trainingHistory || [])].slice(0, 12),
        discoveryStats: discoveryRes.discoveryStats,
      },
    },
    nextAttrs
  );

  const newlyNames = discoveryRes.newlyDiscovered.map((id) => TRAIT_CATALOG[id]?.name || id);
  const summary =
    outcome === 'breakthrough'
      ? `Terobosan latihan! ${norm.name} mencatat peningkatan signifikan (${ovrDelta > 0 ? `+${ovrDelta} OVR` : 'atribut naik'}).`
      : outcome === 'attribute_gain'
      ? `Latihan berhasil: atribut ${norm.name} meningkat${ovrDelta > 0 ? ` (+${ovrDelta} OVR)` : ''}.`
      : `${norm.name} menyelesaikan latihan tanpa kenaikan OVR langsung (data scouting bertambah).`;

  return {
    ok: true,
    updatedDriver: synced,
    outcome,
    ovrDelta,
    attrGains,
    cost: focus.cost,
    newlyDiscoveredTraits: newlyNames,
    summary,
  };
}

/**
 * Promote an eligible academy driver to a main championship racing seat.
 */
export function buildPromotedProDriver(
  academyDriver,
  { offeredSalary = null, seasons = 2, roleStatus = 'equal', minDriverAge = 18 } = {}
) {
  if (!academyDriver) return { ok: false, reason: 'Pembalap akademi tidak ditemukan.' };
  const age = academyDriver.age ?? 18;
  if (age < minDriverAge) {
    return {
      ok: false,
      reason: `${academyDriver.name} baru berusia ${age} tahun (regulasi FIA mensyaratkan minimal ${minDriverAge} tahun untuk kursi GP).`,
    };
  }

  const ovr = academyDriver.ovr ?? academyDriver.skill ?? 65;
  const defaultRookieSalary = Math.max(900_000, Math.round((ovr * 32_000) / 100_000) * 100_000);
  const finalSalary = offeredSalary ?? defaultRookieSalary;

  const promoted = {
    ...academyDriver,
    salary: finalSalary,
    contractSeasonsLeft: Math.max(1, Math.min(4, Number(seasons) || 2)),
    roleStatus,
    morale: 85,
    isAcademyDriver: false,
    isAcademyGraduate: true,
    originAcademyTeamId: academyDriver.academyStatus?.originTeamId || null,
  };

  return { ok: true, driver: promoted };
}

/**
 * Multi-criteria AI interest scoring for recruiting an academy graduate / free agent.
 * Avoids all AI teams chasing only the highest OVR driver.
 */
export function evaluateAiDriverInterest(team, candidate, { ctorRank = 6, rng = Math.random } = {}) {
  if (!team || !candidate) return -999;

  const ovr = candidate.ovr ?? candidate.skill ?? 70;
  const est = getScoutedPotentialEstimate(candidate);
  const midpointPot = (est.minEst + est.maxEst) / 2;
  const age = candidate.age ?? 22;
  const persEffects = getPersonalityEffects(candidate.personalities || []);
  const persSet = new Set(candidate.personalities || []);

  // Top teams care mostly about immediate OVR; midfield/backmarkers value youth + potential + affordability
  const isTopTeam = ctorRank <= 3 || team.tier === 'Factory' && (team.budget ?? 0) >= 120_000_000;
  const ovrWeight = isTopTeam ? 1.35 : 0.9;
  const potWeight = isTopTeam ? 0.35 : 0.75;
  const youthBonus = age <= 21 ? (isTopTeam ? 2 : 6) : 0;

  // Budget fit: penalize expensive/money_motivated drivers for poorer teams
  const expectedSalary = Math.max(
    candidate.salary || 1_500_000,
    Math.round(((ovr - 55) * 450_000 * persEffects.salaryExpectationMult) / 100_000) * 100_000
  );
  const budgetRatio = expectedSalary / Math.max(20_000_000, team.budget || 50_000_000);
  const budgetPenalty = budgetRatio > 0.14 ? (budgetRatio - 0.14) * 90 : 0;

  // Roster personality harmony check
  let chemistryDelta = 0;
  const existingDrivers = team.drivers || [];
  const hasHotOrEgo = existingDrivers.some((d) =>
    (d.personalities || []).some((p) => p === 'egoistic' || p === 'hot_headed')
  );
  if (hasHotOrEgo && (persSet.has('egoistic') || persSet.has('hot_headed'))) {
    chemistryDelta -= 7; // Avoid civil war risk
  }
  if (persSet.has('team_player') || persSet.has('supportive')) {
    chemistryDelta += 3;
  }

  // Ambition alignment
  let ambitionDelta = 0;
  if (isTopTeam && (persSet.has('glory_seeker') || persSet.has('ambitious'))) {
    ambitionDelta += 4;
  } else if (!isTopTeam && persSet.has('opportunity_seeker')) {
    ambitionDelta += 3;
  }

  const jitter = rng() * 4 - 2;
  return Number(
    (ovr * ovrWeight + (midpointPot - ovr) * potWeight + youthBonus - budgetPenalty + chemistryDelta + ambitionDelta + jitter).toFixed(2)
  );
}

/**
 * End-of-season academy processing:
 * - Ages all academy drivers by +1 year and resets per-round training lock
 * - Graduates/releases drivers exceeding ACADEMY_MAX_AGE (21) to freeAgents
 * - Refills empty academy slots with new 16-18yo prospects
 */
export function processEndOfSeasonAcademies({
  teams = [],
  freeAgents = [],
  season = 1,
  minDriverAge = 18,
  rng = Math.random,
} = {}) {
  const nextSeason = season + 1;
  const usedNames = new Set();
  teams.forEach((t) => {
    (t.drivers || []).forEach((d) => d?.name && usedNames.add(d.name.toLowerCase()));
    (t.academy?.drivers || []).forEach((d) => d?.name && usedNames.add(d.name.toLowerCase()));
  });
  freeAgents.forEach((d) => d?.name && usedNames.add(d.name.toLowerCase()));

  const releasedToMarket = [];
  const newsItems = [];

  const updatedTeams = teams.map((team) => {
    const ensured = ensureTeamAcademy(team, { season, usedNames, rng });
    const academy = ensured.academy;
    const keptAcademyDrivers = [];

    for (const rawDrv of academy.drivers) {
      const aged = {
        ...rawDrv,
        age: (rawDrv.age ?? 17) + 1,
        academyStatus: {
          ...rawDrv.academyStatus,
          trainedThisRound: false,
        },
      };

      // If driver exceeded max academy age (>21), release to market if not promoted
      if (aged.age > ACADEMY_MAX_AGE) {
        const marketReady = {
          ...aged,
          isAcademyDriver: false,
          isAcademyGraduate: true,
          contractSeasonsLeft: 0,
          formerTeamName: `${team.name} Academy`,
          originAcademyTeamId: team.id,
          releaseReason: 'Lulus Akademi (Batas Usia)',
        };
        releasedToMarket.push(marketReady);
        if (team.isOwnedByPlayer) {
          newsItems.push({
            id: `news_acad_grad_${aged.id}_${nextSeason}`,
            week: 1,
            headline: `LULUSAN AKADEMI DILEPAS: ${aged.name.toUpperCase()} MASUK BURSA BEBAS`,
            category: 'Silly Season',
            content: `${aged.name} (${aged.age} thn, OVR ${aged.ovr}) mencapai batas usia akademi ${team.name} tanpa promosi dan kini terbuka untuk direkrut tim lain.`,
          });
        }
      } else {
        keptAcademyDrivers.push(aged);
      }
    }

    // Refill 1 prospect if academy has space (keep lively youth pipeline)
    const targetCount = team.licenseActive ? Math.min(academy.maxSlots, 3) : 1;
    while (keptAcademyDrivers.length < targetCount) {
      keptAcademyDrivers.push(
        generateAcademyProspect({
          teamId: team.id,
          teamTier: team.tier,
          season: nextSeason,
          usedNames,
          rng,
        })
      );
    }

    return {
      ...ensured,
      academy: {
        ...academy,
        drivers: keptAcademyDrivers,
      },
    };
  });

  const nextFreeAgents = [
    ...freeAgents,
    ...releasedToMarket.filter((d) => !freeAgents.some((f) => f.id === d.id)),
  ].sort((a, b) => (b.ovr ?? b.skill ?? 70) - (a.ovr ?? a.skill ?? 70));

  return {
    teams: updatedTeams,
    freeAgents: nextFreeAgents,
    releasedCount: releasedToMarket.length,
    minDriverAge,
    newsItems,
  };
}
