import { ensureTeamCarDesign, evaluateCarDesign } from './rdDesignEngine.js';
import { REGULATION_LOBBY_TOPICS, isRegulationPackageSafe } from './teamPrincipalEngine.js';
import { getIntegrityModifiers } from './governanceEngine.js';

export const TELEMETRY_SCOUT_COST = 500_000;
export const INITIAL_POLITICAL_CAPITAL = 50;
export const FRIVOLOUS_PROTEST_PC_PENALTY = 12;
export const FRIVOLOUS_PROTEST_REP_PENALTY = -3;
export const FRIVOLOUS_PROTEST_HOSTILITY_GAIN = 25;
export const PROTEST_FILED_HOSTILITY_GAIN = 15;
export const COUNTER_PROTEST_HOSTILITY_THRESHOLD = 40;
export const COUNTER_PROTEST_BASE_PROB = 0.45;

export const LOBBY_BOOST_PC_COST = 15;
export const LOBBY_BOOST_EXTRA_FUNDS = 1_500_000;
export const LOBBY_NEUTRAL_BASE_SWAY = 0.45;
export const LOBBY_BOOST_SWAY_BONUS = 0.35;

export const PROTEST_FOCUS_AREAS = [
  { id: 'aero', label: 'Aerodinamika (Sayap & Flexi-Wing)', statKey: 'aero' },
  { id: 'engine', label: 'Powertrain & Aliran BBM', statKey: 'engine' },
  { id: 'chassis', label: 'Sasis, Floor & Ride Height', statKey: 'chassis' },
  { id: 'sporting', label: 'Cost Cap & Kepatuhan Sporting', statKey: null },
];

/**
 * Clamp Political Capital strictly within 0..100 integer range.
 */
export function clampPoliticalCapital(val) {
  return Math.max(0, Math.min(100, Math.round(Number(val) || 0)));
}

/**
 * Clamp Rival Hostility strictly within 0..100 integer range.
 */
export function clampHostility(val) {
  return Math.max(0, Math.min(100, Math.round(Number(val) || 0)));
}

/**
 * Map numeric rival hostility to UI tier metadata.
 */
export function getHostilityTier(hostility = 0) {
  const value = clampHostility(hostility);
  if (value < 20) {
    return { level: 'neutral', label: 'Netral', tone: 'info' };
  }
  if (value < 40) {
    return { level: 'tense', label: 'Tegang', tone: 'warning' };
  }
  if (value < 70) {
    return { level: 'hostile', label: 'Bermusuhan (Risiko Protes Balik)', tone: 'danger' };
  }
  return { level: 'feud', label: 'Musuh Bebuyutan (Siaga Protes Balik)', tone: 'danger' };
}

/**
 * Infer suspected illegal technical/sporting areas on a rival team from loopholes and compliance.
 */
export function inferRivalSuspectedAreas(rival = {}) {
  const loopholes = Array.isArray(rival.activeLoopholes) ? rival.activeLoopholes : [];
  const compliance = rival.complianceRating ?? 90;
  const hasViolation = loopholes.length > 0 || compliance < 85;
  const matchedSet = new Set();

  loopholes.forEach((lbl) => {
    const text = String(lbl || '');
    if (/wing|aero|drs|venturi|flexi|flap/i.test(text)) {
      matchedSet.add('aero');
    }
    if (/engine|fuel|turbo|ers|motor|oil|power|combustion/i.test(text)) {
      matchedSet.add('engine');
    }
    if (/floor|chassis|ride|sidepod|weight|brake|suspension|ballast/i.test(text)) {
      matchedSet.add('chassis');
    }
    if (/cost|cap|budget|sport|radio|bop/i.test(text)) {
      matchedSet.add('sporting');
    }
  });

  if (hasViolation && matchedSet.size === 0) {
    const perf = rival.performance || {};
    const candidates = [
      { id: 'aero', val: Number(perf.aero ?? 0) },
      { id: 'engine', val: Number(perf.engine ?? 0) },
      { id: 'chassis', val: Number(perf.chassis ?? 0) },
    ].sort((a, b) => b.val - a.val);
    matchedSet.add(candidates[0]?.id || 'aero');
  }

  const matchedAreas = Array.from(matchedSet);
  return {
    hasViolation,
    matchedAreas,
    primaryArea: matchedAreas[0] || null,
  };
}

/**
 * Generate paddock rumors and optional deep telemetry intel for a rival team.
 */
export function getRivalPaddockIntel(rival = {}, { scouted = false, hostility = 0 } = {}) {
  const perf = rival.performance || {};
  const compliance = rival.complianceRating ?? 90;
  const rumors = [];

  if (Number(perf.engine ?? 0) >= 88) {
    rumors.push('Anomali top speed di lintasan lurus');
  }
  if (Number(perf.aero ?? 0) >= 88) {
    rumors.push('Indikasi flexi-wing di tikungan cepat');
  }
  if (Number(perf.chassis ?? 0) >= 88) {
    rumors.push('Cengkeraman floor & ride height ekstrem');
  }
  if (compliance < 82) {
    rumors.push('Rumor paddock: kepatuhan teknis meragukan');
  }
  if (compliance < 72) {
    rumors.push('Teknisi rival diduga eksploitasi celah regulasi');
  }
  if (rumors.length === 0) {
    rumors.push('Belum ada anomali mencolok di permukaan');
  }

  let suspectedArea = null;
  let confidenceLabel = null;
  let telemetrySummary = null;

  if (scouted) {
    const inference = inferRivalSuspectedAreas(rival);
    suspectedArea = inference.primaryArea;
    if (inference.hasViolation) {
      confidenceLabel = 'Tinggi';
      const areaMeta =
        PROTEST_FOCUS_AREAS.find((a) => a.id === suspectedArea) || PROTEST_FOCUS_AREAS[0];
      telemetrySummary = `Telemetri mendeteksi anomali kuat pada sektor ${areaMeta.label} (${
        rival.activeLoopholes?.[0] || `kepatuhan ${compliance}/100`
      }).`;
    } else if (compliance < 88) {
      confidenceLabel = 'Sedang';
      telemetrySummary =
        'Data telemetri menunjukkan margin tipis di batas legal, namun belum ada bukti pelanggaran jelas.';
    } else {
      confidenceLabel = 'Rendah (Tampak Legal)';
      telemetrySummary =
        'Mobil rival tampak patuh regulasi FIA — protes berisiko tinggi ditolak (frivolous).';
    }
  }

  return {
    rumors,
    hostility: clampHostility(hostility),
    hostilityTier: getHostilityTier(hostility),
    scouted: Boolean(scouted),
    suspectedArea,
    confidenceLabel,
    telemetrySummary,
  };
}

/**
 * Build an evidence-weighted FIA scrutineering protest dossier against a rival team.
 */
export function buildRivalProtestDossier({
  filerTeam,
  rivalTeam,
  focusAreaId = 'aero',
  week = 1,
  scouted = false,
  politicalCapital = INITIAL_POLITICAL_CAPITAL,
} = {}) {
  const area = PROTEST_FOCUS_AREAS.find((a) => a.id === focusAreaId) || PROTEST_FOCUS_AREAS[0];
  const { hasViolation, matchedAreas } = inferRivalSuspectedAreas(rivalTeam);
  const areaMatched = hasViolation && matchedAreas.includes(area.id);

  const pcBonus = ((clampPoliticalCapital(politicalCapital) - 50) / 50) * 0.08;
  let base;
  if (areaMatched) {
    base = 0.78 + (scouted ? 0.12 : 0) + pcBonus;
  } else if (hasViolation) {
    base = 0.34 + (scouted ? 0.08 : 0) + pcBonus;
  } else {
    base = 0.1 + pcBonus;
  }
  const evidenceStrength = Number(Math.max(0.08, Math.min(0.95, base)).toFixed(2));

  const dossierTag = scouted ? 'berkas analisis telemetri' : 'laporan pengamatan paddock';

  return {
    id: `issue_protest_${Date.now()}`,
    teamId: rivalTeam.id,
    teamName: rivalTeam.name,
    title: `Protes Resmi ${filerTeam.name}: Dugaan Pelanggaran ${area.label} (${rivalTeam.name})`,
    category: 'Celah Regulasi Teknis',
    severity: areaMatched ? 'High' : 'Medium',
    discoveredWeek: week,
    description: `${filerTeam.name} mengajukan dossier protes resmi (${dossierTag}) menyoroti area ${area.label} milik ${rivalTeam.name}.`,
    status: 'investigating',
    source: 'rival_protest',
    filedByTeamId: filerTeam.id,
    filedByTeamName: filerTeam.name,
    focusAreaId: area.id,
    focusStatKey: area.statKey,
    areaMatched,
    evidenceStrength,
    fineAmount: areaMatched ? 7_500_000 : 5_000_000,
    reputationImpact: 5,
  };
}

/**
 * Evaluate whether a hostile rival files a counter-protest when the player team runs Grey Area parts.
 */
export function evaluateRivalCounterProtest({
  managedTeam,
  rivalTeams = [],
  rivalHostility = {},
  regulations = {},
  week = 1,
  rng = Math.random,
} = {}) {
  if (!managedTeam) {
    return { triggered: false, issue: null, rival: null };
  }

  const designEval = evaluateCarDesign(ensureTeamCarDesign(managedTeam), regulations);
  const violations = designEval.greyAreaViolations || [];
  const legacyGrey = managedTeam.activeGreyAreas || [];
  if (violations.length === 0 && legacyGrey.length === 0) {
    return { triggered: false, issue: null, rival: null };
  }

  const hostileRivals = (rivalTeams || [])
    .filter(
      (t) =>
        t &&
        t.id !== managedTeam.id &&
        t.licenseActive &&
        !t.isOwnedByPlayer &&
        clampHostility(rivalHostility[t.id] || 0) >= COUNTER_PROTEST_HOSTILITY_THRESHOLD
    )
    .sort(
      (a, b) =>
        clampHostility(rivalHostility[b.id] || 0) - clampHostility(rivalHostility[a.id] || 0)
    );

  if (hostileRivals.length === 0) {
    return { triggered: false, issue: null, rival: null };
  }

  const rival = hostileRivals[0];
  const hostility = clampHostility(rivalHostility[rival.id] || 0);
  const prob = Math.min(
    0.85,
    COUNTER_PROTEST_BASE_PROB + ((hostility - COUNTER_PROTEST_HOSTILITY_THRESHOLD) / 100) * 0.5
  );

  if (rng() >= prob) {
    return { triggered: false, issue: null, rival, hostility, prob };
  }

  const firstDept = violations[0]?.department;
  const focusAreaId = ['aero', 'engine', 'chassis'].includes(firstDept) ? firstDept : 'aero';
  const areaMeta =
    PROTEST_FOCUS_AREAS.find((a) => a.id === focusAreaId) || PROTEST_FOCUS_AREAS[0];

  const issue = {
    id: `issue_counter_protest_${week}_${rival.id}_${Date.now()}`,
    teamId: managedTeam.id,
    teamName: managedTeam.name,
    title: `Protes Balik ${rival.name}: Dugaan Grey Area ${areaMeta.label} (${managedTeam.name})`,
    category: 'Celah Regulasi Teknis',
    severity: 'High',
    discoveredWeek: week,
    description: `Memanas pasca-perseteruan politik, ${rival.name} melayangkan protes resmi menargetkan komponen Grey Area ${areaMeta.label} milik ${managedTeam.name}.`,
    status: 'investigating',
    source: 'rival_counter_protest',
    filedByTeamId: rival.id,
    filedByTeamName: rival.name,
    focusAreaId,
    focusStatKey: focusAreaId,
    areaMatched: true,
    evidenceStrength: 0.78,
    fineAmount: 7_000_000,
    reputationImpact: 6,
  };

  return { triggered: true, issue, rival, hostility, prob };
}

/**
 * Validate whether a regulation lobby topic is eligible before charging budget or cooldown.
 */
export const LOBBY_REGULATION_CATEGORIES = [
  { id: 'all', label: 'Semua' },
  { id: 'finance', label: 'Keuangan & BoP' },
  { id: 'aero', label: 'Aero & Sasis' },
  { id: 'powertrain', label: 'Powertrain' },
  { id: 'sporting', label: 'Sporting' },
];

export const LOBBY_REGULATION_FIELDS = [
  // Finance & BoP
  {
    fieldKey: 'budgetCapMillions',
    category: 'finance',
    label: 'Plafon Cost Cap ($M)',
    timing: 'major_rule_change',
    options: [90, 105, 120, 135, 150, 165, 180, 200].map((v) => ({ value: v, label: `$${v}M` })),
    stanceProfile: 'higher_factory',
  },
  {
    fieldKey: 'costCapModel',
    category: 'finance',
    label: 'Model Cost Cap',
    timing: 'major_rule_change',
    options: [
      { value: 'Hard Cost Cap (Ketat)', label: 'Hard Cost Cap (Ketat)' },
      { value: 'Soft Cost Cap + Luxury Tax (Fleksibel)', label: 'Soft Cost Cap + Luxury Tax' },
      { value: 'Open Spending (Bebas Belanja Konglomerat)', label: 'Open Spending (Tanpa Batas)' },
    ],
    factoryValues: ['Open Spending (Bebas Belanja Konglomerat)'],
    privateerValues: ['Hard Cost Cap (Ketat)'],
  },
  {
    fieldKey: 'balanceOfPerformance',
    category: 'finance',
    label: 'Balance of Performance (BoP)',
    timing: 'major_rule_change',
    options: [
      { value: 'Tanpa BoP (Kebebasan Murni)', label: 'Tanpa BoP (Kebebasan Murni)' },
      { value: 'Success Ballast (+15kg per Menang)', label: 'Success Ballast (+15kg)' },
      { value: 'Equalization Power/Weight AI', label: 'Equalization Power/Weight AI' },
    ],
    factoryValues: ['Tanpa BoP (Kebebasan Murni)'],
    privateerValues: ['Equalization Power/Weight AI'],
  },
  {
    fieldKey: 'rdAllocationSystem',
    category: 'finance',
    label: 'Sistem Alokasi R&D',
    timing: 'major_rule_change',
    options: [
      { value: 'ADUO (Catch-Up)', label: 'ADUO (Catch-Up)' },
      { value: 'Upgrade Token', label: 'Upgrade Token' },
      { value: 'Engine Equalization', label: 'Engine Equalization' },
    ],
    factoryValues: ['Upgrade Token'],
    privateerValues: ['ADUO (Catch-Up)', 'Engine Equalization'],
  },
  {
    fieldKey: 'teamLoanPolicy',
    category: 'finance',
    label: 'Kebijakan Pinjaman Tim',
    timing: 'major_rule_change',
    options: [
      { value: 'Dilarang (Anti-Utang FIA)', label: 'Dilarang (Anti-Utang)' },
      { value: 'Terbatas (Maks $25M • Dihitung Cost Cap)', label: 'Terbatas (Maks $25M)' },
      { value: 'Bebas (Tanpa Plafon • Bebas Cost Cap)', label: 'Bebas (Tanpa Plafon)' },
    ],
    factoryValues: ['Dilarang (Anti-Utang FIA)'],
    privateerValues: ['Bebas (Tanpa Plafon • Bebas Cost Cap)'],
  },
  {
    fieldKey: 'excludeDriverSalaries',
    category: 'finance',
    label: 'Gaji Pembalap di Luar Cost Cap',
    timing: 'major_rule_change',
    options: [
      { value: true, label: 'Dikecualikan dari Cost Cap' },
      { value: false, label: 'Masuk Beban Cost Cap' },
    ],
    factoryValues: [true],
    privateerValues: [false],
  },
  {
    fieldKey: 'excludeEngineRnD',
    category: 'finance',
    label: 'R&D Mesin di Luar Cost Cap',
    timing: 'major_rule_change',
    options: [
      { value: true, label: 'Dikecualikan dari Cost Cap' },
      { value: false, label: 'Masuk Beban Cost Cap' },
    ],
    factoryValues: [true],
    privateerValues: [false],
  },
  // Aero & Chassis
  {
    fieldKey: 'aeroConcept',
    category: 'aero',
    label: 'Konsep Aerodinamika',
    timing: 'major_rule_change',
    options: [
      { value: 'Ground Effect Venturi (Minim Dirty Air)', label: 'Ground Effect Venturi' },
      { value: 'Flat Bottom Klasik + High Wings', label: 'Flat Bottom + High Wings' },
      { value: 'Open Aero Freedom (Inovasi Terbuka)', label: 'Open Aero Freedom' },
      { value: 'Blown Diffuser (Exhaust-Assisted Floor)', label: 'Blown Diffuser' },
      { value: 'Low-Drag Slipstream Spec', label: 'Low-Drag Slipstream Spec' },
    ],
    factoryValues: ['Open Aero Freedom (Inovasi Terbuka)', 'Blown Diffuser (Exhaust-Assisted Floor)'],
    privateerValues: ['Low-Drag Slipstream Spec'],
  },
  {
    fieldKey: 'aeroActiveWings',
    category: 'aero',
    label: 'Sayap Aktif / DRS',
    timing: 'technical_directive',
    options: [
      { value: 'Dilarang Sayap Bergerak (Statis)', label: 'Sayap Statis 100%' },
      { value: 'Hanya DRS Belakang (Gap <1.0s)', label: 'DRS Belakang (<1.0s)' },
      { value: 'Active Aerodynamics Bebas (Depan & Belakang Dinamis)', label: 'Active Aero Depan & Belakang' },
    ],
    factoryValues: ['Active Aerodynamics Bebas (Depan & Belakang Dinamis)'],
    privateerValues: ['Dilarang Sayap Bergerak (Statis)'],
  },
  {
    fieldKey: 'aeroTestingHandicap',
    category: 'aero',
    label: 'Handicap Wind Tunnel (ATR)',
    timing: 'technical_directive',
    options: [
      { value: 'Off (Bebas Terowongan Angin)', label: 'Off (Bebas Wind Tunnel)' },
      { value: 'Balanced (ATR Standar)', label: 'Balanced (ATR Standar)' },
      { value: 'Aggressive Catch-Up (ATR)', label: 'Aggressive Catch-Up (ATR)' },
    ],
    factoryValues: ['Off (Bebas Terowongan Angin)'],
    privateerValues: ['Aggressive Catch-Up (ATR)'],
  },
  {
    fieldKey: 'minCarWeightKg',
    category: 'aero',
    label: 'Bobot Minimum Mobil (kg)',
    timing: 'technical_directive',
    options: [760, 775, 790, 798, 810, 825].map((v) => ({ value: v, label: `${v} kg` })),
    stanceProfile: 'lower_factory',
  },
  {
    fieldKey: 'minRideHeightMm',
    category: 'aero',
    label: 'Ride Height Minimum (mm)',
    timing: 'technical_directive',
    options: [20, 28, 35, 42, 50].map((v) => ({ value: v, label: `${v} mm` })),
    stanceProfile: 'lower_factory',
  },
  {
    fieldKey: 'activeSuspensionAllowed',
    category: 'aero',
    label: 'Suspensi Aktif',
    timing: 'major_rule_change',
    options: [
      { value: true, label: 'Diizinkan' },
      { value: false, label: 'Dilarang' },
    ],
    factoryValues: [true],
    privateerValues: [false],
  },
  {
    fieldKey: 'tractionControlAllowed',
    category: 'aero',
    label: 'Traction Control',
    timing: 'technical_directive',
    options: [
      { value: true, label: 'Diizinkan' },
      { value: false, label: 'Dilarang' },
    ],
  },
  // Powertrain
  {
    fieldKey: 'engineFormula',
    category: 'powertrain',
    label: 'Formula Mesin',
    timing: 'major_rule_change',
    options: [
      { value: 'Open Formula (BoP Equivalent)', label: 'Open Formula (BoP)' },
      { value: 'Hybrid-Turbo V6 (1.6L)', label: 'Hybrid-Turbo V6 (1.6L)' },
      { value: 'Hybrid-Turbo V8 (2.0L)', label: 'Hybrid-Turbo V8 (2.0L)' },
      { value: 'Naturally Aspirated V10 (3.0L)', label: 'NA V10 (3.0L)' },
      { value: 'Naturally Aspirated V12 Screamer (3.5L)', label: 'NA V12 Screamer (3.5L)' },
      { value: 'Twin-Turbo V8 (3.0L)', label: 'Twin-Turbo V8 (3.0L)' },
      { value: 'Turbocharged Inline-4 (2.0L)', label: 'Turbo Inline-4 (2.0L)' },
      { value: 'Full Electric E-Drive', label: 'Full Electric E-Drive' },
    ],
    factoryValues: ['Hybrid-Turbo V6 (1.6L)', 'Twin-Turbo V8 (3.0L)'],
    privateerValues: ['Turbocharged Inline-4 (2.0L)', 'Open Formula (BoP Equivalent)'],
  },
  {
    fieldKey: 'ersHybridSystem',
    category: 'powertrain',
    label: 'Sistem Hybrid ERS',
    timing: 'major_rule_change',
    options: [
      { value: 'Dilarang (Pure ICE Murni)', label: 'Dilarang (Pure ICE)' },
      { value: 'Standar 160 kW MGU-K', label: 'Standar 160 kW MGU-K' },
      { value: 'Unlimited KERS (>350 kW)', label: 'Unlimited KERS (>350 kW)' },
    ],
    factoryValues: ['Unlimited KERS (>350 kW)'],
    privateerValues: ['Dilarang (Pure ICE Murni)'],
  },
  {
    fieldKey: 'overtakeSystem',
    category: 'powertrain',
    label: 'Sistem Overtake',
    timing: 'technical_directive',
    options: [
      { value: 'DRS Konvensional', label: 'DRS Konvensional' },
      { value: 'Push-to-Pass (Kuota Boost)', label: 'Push-to-Pass (Boost)' },
      { value: 'Tanpa Bantuan Overtake', label: 'Tanpa Bantuan Overtake' },
    ],
  },
  {
    fieldKey: 'fuelFlowLimitKgH',
    category: 'powertrain',
    label: 'Batas Aliran BBM (kg/h)',
    timing: 'technical_directive',
    options: [85, 95, 105, 115, 125].map((v) => ({ value: v, label: `${v} kg/h` })),
    stanceProfile: 'higher_factory',
  },
  {
    fieldKey: 'refuelingPermitted',
    category: 'powertrain',
    label: 'Refueling Pit Stop',
    timing: 'technical_directive',
    options: [
      { value: true, label: 'Diizinkan' },
      { value: false, label: 'Dilarang' },
    ],
  },
  // Sporting & Scrutineering
  {
    fieldKey: 'scrutineeringStrictness',
    category: 'sporting',
    label: 'Ketegasan Scrutineering',
    timing: 'technical_directive',
    options: [
      { value: 'Lenient', label: 'Longgar (Lenient)' },
      { value: 'Balanced', label: 'Seimbang (Balanced)' },
      { value: 'Strict', label: 'Ketat (Strict)' },
      { value: 'Zero-Tolerance', label: 'Nol Toleransi' },
    ],
  },
  {
    fieldKey: 'tireSupplierRule',
    category: 'sporting',
    label: 'Aturan Pemasok Ban',
    timing: 'major_rule_change',
    options: [
      { value: 'Single Supplier (Pirelli-style)', label: 'Single Supplier (2 Kompon)' },
      { value: 'Single Supplier Bebas Kompon', label: 'Single Supplier Bebas' },
      { value: 'Open Tire War (Multi-Brand Michelin vs Pirelli)', label: 'Open Tire War' },
    ],
    factoryValues: ['Open Tire War (Multi-Brand Michelin vs Pirelli)'],
    privateerValues: ['Single Supplier (Pirelli-style)'],
  },
  {
    fieldKey: 'mandatoryPitStops',
    category: 'sporting',
    label: 'Pit Stop Wajib',
    timing: 'technical_directive',
    options: [
      { value: 0, label: '0 Pit Wajib' },
      { value: 1, label: '1 Pit Wajib' },
      { value: 2, label: '2 Pit Wajib' },
    ],
  },
  {
    fieldKey: 'pitLaneSpeedLimitKmh',
    category: 'sporting',
    label: 'Batas Kecepatan Pit Lane',
    timing: 'technical_directive',
    options: [60, 80, 100].map((v) => ({ value: v, label: `${v} km/h` })),
  },
  {
    fieldKey: 'trackLimitsPolicy',
    category: 'sporting',
    label: 'Kebijakan Track Limits',
    timing: 'technical_directive',
    options: [
      { value: 'Zero-Tolerance Track Limits', label: 'Zero-Tolerance Limits' },
      { value: 'Standard Stewards', label: 'Standard Stewards' },
      { value: 'Let Them Race (Bebas Duel)', label: 'Let Them Race (Bebas Duel)' },
    ],
  },
  {
    fieldKey: 'radioCoachingBan',
    category: 'sporting',
    label: 'Larangan Radio Coaching',
    timing: 'technical_directive',
    options: [
      { value: false, label: 'Bebas Coaching' },
      { value: true, label: 'Dilarang (Ketat)' },
    ],
  },
  {
    fieldKey: 'reverseGridSprints',
    category: 'sporting',
    label: 'Reverse Grid Sprint',
    timing: 'technical_directive',
    options: [
      { value: true, label: 'Aktif (Top 10 Terbalik)' },
      { value: false, label: 'Nonaktif' },
    ],
    factoryValues: [false],
    privateerValues: [true],
  },
  {
    fieldKey: 'pointsSystem',
    category: 'sporting',
    label: 'Sistem Poin Kejuaraan',
    timing: 'major_rule_change',
    options: [
      { value: 'Top 10 (25-18-15-12-10-8-6-4-2-1)', label: 'Modern Top 10' },
      { value: 'Klasik Top 6 (10-6-4-3-2-1)', label: 'Klasik Top 6' },
      { value: 'Americas All-Points', label: 'All-Points Grid' },
    ],
    factoryValues: ['Klasik Top 6 (10-6-4-3-2-1)'],
    privateerValues: ['Americas All-Points'],
  },
  {
    fieldKey: 'bonusFastestLapPoint',
    category: 'sporting',
    label: 'Bonus Poin Fastest Lap',
    timing: 'technical_directive',
    options: [
      { value: true, label: 'Aktif (+1 Poin)' },
      { value: false, label: 'Nonaktif' },
    ],
  },
  {
    fieldKey: 'polePositionBonusPoint',
    category: 'sporting',
    label: 'Bonus Poin Pole Position',
    timing: 'technical_directive',
    options: [
      { value: true, label: 'Aktif (+1 Poin)' },
      { value: false, label: 'Nonaktif' },
    ],
  },
  {
    fieldKey: 'doublePointsFinale',
    category: 'sporting',
    label: 'Double Points Seri Final',
    timing: 'technical_directive',
    options: [
      { value: true, label: 'Aktif (2x Poin)' },
      { value: false, label: 'Nonaktif' },
    ],
  },
];

export function formatLobbyOptionValue(fieldKey, value) {
  const field = LOBBY_REGULATION_FIELDS.find((f) => f.fieldKey === fieldKey);
  if (field) {
    const opt = field.options.find((o) => o.value === value);
    if (opt) return opt.label;
  }
  if (typeof value === 'boolean') return value ? 'Aktif' : 'Nonaktif';
  return String(value ?? '-');
}

/**
 * Validate whether a regulation lobby request (legacy topicId or { fieldKey, targetValue }) is eligible.
 */
export function validateRegulationLobbyPreflight(
  topicOrRequest,
  regulations = {},
  pendingChanges = []
) {
  if (topicOrRequest && typeof topicOrRequest === 'object') {
    const { fieldKey, targetValue } = topicOrRequest;
    const field = LOBBY_REGULATION_FIELDS.find((f) => f.fieldKey === fieldKey);
    if (!field) {
      return { eligible: false, reason: 'Poin regulasi tidak ditemukan.' };
    }
    const validOpt = field.options.find((o) => o.value === targetValue);
    if (!validOpt) {
      return { eligible: false, reason: 'Target nilai regulasi tidak valid.' };
    }
    const timing = field.timing || 'technical_directive';
    const topic = {
      id: `reg_${fieldKey}`,
      fieldKey,
      targetValue,
      label: `${field.label}: ${validOpt.label}`,
      timing,
    };

    if (regulations[fieldKey] === targetValue) {
      return {
        eligible: false,
        topic,
        timing,
        reason: 'Nilai regulasi saat ini sudah sama dengan target yang dipilih.',
      };
    }

    if (
      (pendingChanges || []).some(
        (p) => p && p.fieldKey === fieldKey && p.targetValue === targetValue
      )
    ) {
      return {
        eligible: false,
        topic,
        timing,
        reason: 'Perubahan ke nilai ini sudah disetujui dan dijadwalkan musim depan.',
      };
    }

    const candidatePatch = { [fieldKey]: targetValue };
    const candidateRegs = { ...regulations, ...candidatePatch };
    if (!isRegulationPackageSafe(candidateRegs, {})) {
      return {
        eligible: false,
        topic,
        timing,
        reason: 'Ditolak pre-flight FIA: kombinasi regulasi melanggar batas keselamatan/non-kontroversial.',
      };
    }

    return {
      eligible: true,
      topic,
      field,
      timing,
      candidatePatch,
      candidateRegs,
      reason: null,
    };
  }

  const topicId = topicOrRequest;
  const topic = REGULATION_LOBBY_TOPICS.find((t) => t.id === topicId);
  if (!topic) {
    return { eligible: false, reason: 'Topik lobi regulasi tidak ditemukan.' };
  }

  const timing = topic.timing || 'technical_directive';
  if ((pendingChanges || []).some((p) => p && p.topicId === topicId)) {
    return {
      eligible: false,
      topic,
      timing,
      reason: 'Perubahan ini sudah disetujui dan dijadwalkan berlaku musim depan.',
    };
  }

  if (topicId === 'lobby_radio_ban' && !regulations.radioCoachingBan) {
    return {
      eligible: false,
      topic,
      timing,
      reason: 'Larangan Radio Coaching sudah tidak aktif.',
    };
  }
  if (
    topicId === 'lobby_bop' &&
    regulations.balanceOfPerformance === 'Tanpa BoP (Kebebasan Murni)'
  ) {
    return {
      eligible: false,
      topic,
      timing,
      reason: 'Regulasi sudah menggunakan mode Tanpa BoP.',
    };
  }
  if (topicId === 'lobby_cost_cap' && (regulations.budgetCapMillions ?? 135) >= 200) {
    return {
      eligible: false,
      topic,
      timing,
      reason: 'Cost Cap sudah mencapai batas maksimum ($200M).',
    };
  }

  const candidatePatch = topic.patchFn(regulations);
  const candidateRegs = { ...regulations, ...candidatePatch };
  if (!isRegulationPackageSafe(candidateRegs, {})) {
    return {
      eligible: false,
      topic,
      timing,
      reason: 'Ditolak pre-flight FIA: melanggar batas keselamatan/non-kontroversial.',
    };
  }

  return {
    eligible: true,
    topic,
    timing,
    candidatePatch,
    candidateRegs,
    reason: null,
  };
}

function getBaseTeamLobbyStance(team = {}, topicOrRequest, regulations = {}) {
  const tier = team.tier || 'Midfield';

  if (topicOrRequest && typeof topicOrRequest === 'object') {
    const { fieldKey, targetValue } = topicOrRequest;
    const field = LOBBY_REGULATION_FIELDS.find((f) => f.fieldKey === fieldKey);
    if (!field) return 'neutral';

    if (field.stanceProfile === 'higher_factory') {
      const currentNum = Number(regulations[fieldKey] ?? targetValue);
      const targetNum = Number(targetValue);
      if (targetNum > currentNum) {
        return tier === 'Factory' ? 'yes' : tier === 'Midfield' ? 'neutral' : 'no';
      }
      if (targetNum < currentNum) {
        return tier === 'Factory' ? 'no' : tier === 'Midfield' ? 'neutral' : 'yes';
      }
      return 'neutral';
    }

    if (field.stanceProfile === 'lower_factory') {
      const currentNum = Number(regulations[fieldKey] ?? targetValue);
      const targetNum = Number(targetValue);
      if (targetNum < currentNum) {
        return tier === 'Factory' ? 'yes' : tier === 'Midfield' ? 'neutral' : 'no';
      }
      if (targetNum > currentNum) {
        return tier === 'Factory' ? 'no' : tier === 'Midfield' ? 'neutral' : 'yes';
      }
      return 'neutral';
    }

    if (field.factoryValues?.includes(targetValue)) {
      return tier === 'Factory' ? 'yes' : tier === 'Midfield' ? 'neutral' : 'no';
    }
    if (field.privateerValues?.includes(targetValue)) {
      return tier === 'Factory' ? 'no' : tier === 'Midfield' ? 'neutral' : 'yes';
    }

    if (fieldKey === 'radioCoachingBan') {
      if (targetValue === false) {
        return tier === 'Factory' || tier === 'Midfield' ? 'yes' : 'neutral';
      }
      return tier === 'Factory' ? 'no' : 'neutral';
    }

    return tier === 'Midfield' ? 'yes' : 'neutral';
  }

  const topicId = topicOrRequest;
  if (topicId === 'lobby_cost_cap' || topicId === 'lobby_bop') {
    if (tier === 'Factory') return 'yes';
    if (tier === 'Midfield') return 'neutral';
    return 'no';
  }
  if (topicId === 'lobby_radio_ban') {
    if (tier === 'Factory' || tier === 'Midfield') return 'yes';
    return 'neutral';
  }
  return 'neutral';
}

/**
 * Forecast how every active grid team and the FIA voting block lean on a regulation lobby petition.
 */
export function forecastRegulationGridVote({
  topicId,
  fieldKey,
  targetValue,
  teams = [],
  regulations = {},
  suspicion = 0,
  managedTeamId = null,
  pendingChanges = [],
} = {}) {
  const request = fieldKey ? { fieldKey, targetValue } : topicId;
  const preflight = validateRegulationLobbyPreflight(request, regulations, pendingChanges);
  const activeTeams = (teams || []).filter((t) => t && t.licenseActive);
  const activeTeamMap = new Map(activeTeams.map((t) => [t.id, t]));

  const teamVotes = activeTeams.map((t) => {
    if (t.isOwnedByPlayer || (managedTeamId && t.id === managedTeamId)) {
      return { teamId: t.id, teamName: t.name, stance: 'yes', reason: 'Tim Anda' };
    }

    const supplierIds = Object.values(t.partSuppliers || {})
      .map((s) => s?.supplierId)
      .filter(Boolean);
    const alliedSupplier = supplierIds
      .map((id) => activeTeamMap.get(id))
      .find((sup) => sup && sup.tier === 'Factory');

    if (alliedSupplier) {
      return {
        teamId: t.id,
        teamName: t.name,
        stance: getBaseTeamLobbyStance(alliedSupplier, request, regulations),
        reason: `Aliansi pemasok (${alliedSupplier.name})`,
      };
    }

    return {
      teamId: t.id,
      teamName: t.name,
      stance: getBaseTeamLobbyStance(t, request, regulations),
      reason: `Preferensi tier ${t.tier || 'Midfield'}`,
    };
  });

  let fiaStance = 'neutral';
  if (!preflight.eligible || suspicion >= 60) {
    fiaStance = 'no';
  } else if (suspicion >= 30) {
    fiaStance = 'neutral';
  } else if (preflight.timing === 'technical_directive') {
    fiaStance = 'yes';
  }

  let yesCount = fiaStance === 'yes' ? 1 : 0;
  let neutralCount = fiaStance === 'neutral' ? 1 : 0;
  let noCount = fiaStance === 'no' ? 1 : 0;

  teamVotes.forEach((v) => {
    if (v.stance === 'yes') yesCount += 1;
    else if (v.stance === 'neutral') neutralCount += 1;
    else noCount += 1;
  });

  const totalVoters = teamVotes.length + 1;
  const neededVotes = Math.floor(totalVoters / 2) + 1;

  return {
    preflight,
    teamVotes,
    fiaStance,
    yesCount,
    neutralCount,
    noCount,
    totalVoters,
    neededVotes,
  };
}

/**
 * Simulate the full FIA & Grid voting outcome for a regulation lobby petition.
 */
export function simulateRegulationGridVote({
  topicId,
  fieldKey,
  targetValue,
  teams = [],
  regulations = {},
  suspicion = 0,
  managedTeamId = null,
  pendingChanges = [],
  boostMode = 'none',
  rng = Math.random,
} = {}) {
  const forecast = forecastRegulationGridVote({
    topicId,
    fieldKey,
    targetValue,
    teams,
    regulations,
    suspicion,
    managedTeamId,
    pendingChanges,
  });

  if (!forecast.preflight.eligible) {
    return { ok: false, reason: forecast.preflight.reason };
  }

  const { lobbyApprovalPenalty } = getIntegrityModifiers(suspicion);
  const boostBonus =
    boostMode === 'political_capital' || boostMode === 'extra_funds'
      ? LOBBY_BOOST_SWAY_BONUS
      : 0;
  const swayProb = Math.max(
    0.05,
    Math.min(0.95, LOBBY_NEUTRAL_BASE_SWAY - lobbyApprovalPenalty + boostBonus)
  );

  let finalYes = 0;
  let finalNo = 0;

  forecast.teamVotes.forEach((v) => {
    if (v.stance === 'yes') {
      finalYes += 1;
    } else if (v.stance === 'no') {
      finalNo += 1;
    } else if (rng() < swayProb) {
      finalYes += 1;
    } else {
      finalNo += 1;
    }
  });

  if (forecast.fiaStance === 'yes') {
    finalYes += 1;
  } else if (forecast.fiaStance === 'no') {
    finalNo += 1;
  } else if (rng() < swayProb) {
    finalYes += 1;
  } else {
    finalNo += 1;
  }

  const approved = finalYes >= forecast.neededVotes;
  const timing = forecast.preflight.timing;
  const topic = forecast.preflight.topic;
  const timingNote =
    timing === 'major_rule_change'
      ? 'Dijadwalkan berlaku pada pergantian musim baru.'
      : 'Berlaku segera sebagai Technical Directive FIA.';

  return {
    ok: true,
    approved,
    timing,
    patch: approved ? forecast.preflight.candidatePatch : null,
    topic,
    finalYes,
    finalNo,
    totalVoters: forecast.totalVoters,
    neededVotes: forecast.neededVotes,
    fiaStance: forecast.fiaStance,
    boostMode,
    headline: approved
      ? `VOTING DISETUJUI (${finalYes}-${finalNo}): ${topic.label.toUpperCase()}!`
      : `VOTING DITOLAK (${finalYes}-${finalNo}): ${topic.label.toUpperCase()}`,
    detail: approved
      ? `Mayoritas grid & FIA menyetujui "${topic.label}" (${finalYes} setuju vs ${finalNo} menolak). ${timingNote}`
      : `Petisi "${topic.label}" gagal meraih kuorum ${forecast.neededVotes} suara (${finalYes} setuju vs ${finalNo} menolak).`,
  };
}
