/**
 * Unified Driver Trait Catalog, Situational Mechanical Modifiers (±15% cap),
 * and Objective Trait Discovery Engine.
 */

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

export const TRAIT_MODIFIER_CAP = 0.15; // ±15% aggregate cap

export const TRAIT_CATALOG = {
  // ── A. Driving Traits ──
  smooth_operator: {
    id: 'smooth_operator',
    name: 'Smooth Operator',
    category: 'driving',
    isNegative: false,
    description: 'Mengurangi degradasi ban sebesar 5%.',
    effects: { tyreWearDelta: -0.05 },
    discoveryRule: { stat: 'lowWearRaces', threshold: 3, minSessions: 3, label: '3 sesi dengan keausan ban rendah' },
  },
  late_braker: {
    id: 'late_braker',
    name: 'Late Braker',
    category: 'driving',
    isNegative: false,
    description: 'Efektivitas pengereman ketika melakukan overtake meningkat 8%.',
    effects: { overtakeDelta: 0.08 },
    discoveryRule: { stat: 'overtakes', threshold: 5, minSessions: 3, label: '5 manuver overtake sukses' },
  },
  precision_driver: {
    id: 'precision_driver',
    name: 'Precision Driver',
    category: 'driving',
    isNegative: false,
    description: 'Mengurangi kesalahan ketika melewati tikungan sebesar 10%.',
    effects: { incidentRiskDelta: -0.10 },
    discoveryRule: { stat: 'cleanRaces', threshold: 4, minSessions: 4, label: '4 sesi bersih tanpa kesalahan tikungan' },
  },
  aggressive_driver: {
    id: 'aggressive_driver',
    name: 'Aggressive Driver',
    category: 'driving',
    isNegative: false,
    description: 'Peluang overtake meningkat 8%, tetapi risiko insiden meningkat 5%.',
    effects: { overtakeDelta: 0.08, incidentRiskDelta: 0.05 },
    discoveryRule: { stat: 'overtakes', threshold: 6, minSessions: 3, label: '6 manuver duel agresif' },
  },
  conservative_driver: {
    id: 'conservative_driver',
    name: 'Conservative Driver',
    category: 'driving',
    isNegative: false,
    description: 'Risiko insiden berkurang 10%, tetapi peluang overtake berkurang 5%.',
    effects: { incidentRiskDelta: -0.10, overtakeDelta: -0.05 },
    discoveryRule: { stat: 'cleanRaces', threshold: 5, minSessions: 4, label: '5 sesi tanpa insiden sama sekali' },
  },
  cornering_specialist: {
    id: 'cornering_specialist',
    name: 'Cornering Specialist',
    category: 'driving',
    isNegative: false,
    description: 'Efektivitas cornering meningkat 8%.',
    effects: { technicalPaceDelta: 0.08 },
    discoveryRule: { stat: 'technicalSessions', threshold: 3, minSessions: 3, label: '3 sesi impresif di trek teknis' },
  },
  straight_line_specialist: {
    id: 'straight_line_specialist',
    name: 'Straight-Line Specialist',
    category: 'driving',
    isNegative: false,
    description: 'Performa pada sektor lurus meningkat 6%.',
    effects: { highSpeedPaceDelta: 0.06 },
    discoveryRule: { stat: 'highSpeedSessions', threshold: 3, minSessions: 3, label: '3 sesi kuat di trek high-speed' },
  },
  tire_whisperer: {
    id: 'tire_whisperer',
    name: 'Tire Whisperer',
    category: 'driving',
    isNegative: false,
    description: 'Degradasi ban berkurang 10%.',
    effects: { tyreWearDelta: -0.10 },
    discoveryRule: { stat: 'lowWearRaces', threshold: 5, minSessions: 4, label: '5 sesi dengan manajemen ban istimewa' },
  },
  adaptive_driver: {
    id: 'adaptive_driver',
    name: 'Adaptive Driver',
    category: 'driving',
    isNegative: false,
    description: 'Penalti akibat perubahan kondisi lintasan berkurang 15%.',
    effects: { conditionPenaltyDelta: -0.15 },
    discoveryRule: { stat: 'wetSessions', threshold: 3, minSessions: 3, label: '3 sesi kondisi lintasan berubah' },
  },
  braking_master: {
    id: 'braking_master',
    name: 'Braking Master',
    category: 'driving',
    isNegative: false,
    description: 'Akurasi pengereman meningkat 10%.',
    effects: { incidentRiskDelta: -0.06, overtakeDelta: 0.04 },
    discoveryRule: { stat: 'cleanRaces', threshold: 4, minSessions: 4, label: '4 sesi tanpa lock-up pengereman' },
  },
  risk_taker: {
    id: 'risk_taker',
    name: 'Risk Taker',
    category: 'driving',
    isNegative: false,
    description: 'Peluang keberhasilan manuver meningkat 10%, tetapi risiko insiden meningkat 8%.',
    effects: { overtakeDelta: 0.10, incidentRiskDelta: 0.08 },
    discoveryRule: { stat: 'overtakes', threshold: 7, minSessions: 4, label: '7 manuver berisiko tinggi' },
  },
  metronome: {
    id: 'metronome',
    name: 'Metronome',
    category: 'driving',
    isNegative: false,
    description: 'Variasi waktu lap berkurang 15%.',
    effects: { varianceDelta: -0.15 },
    discoveryRule: { stat: 'lowVarianceSessions', threshold: 5, minSessions: 5, label: '5 sesi dengan variasi lap sangat rendah' },
  },

  // ── B. Mental Traits ──
  focused: {
    id: 'focused',
    name: 'Focused',
    category: 'mental',
    isNegative: false,
    description: 'Risiko kesalahan berkurang 5%.',
    effects: { incidentRiskDelta: -0.05 },
    discoveryRule: { stat: 'cleanRaces', threshold: 3, minSessions: 3, label: '3 sesi dengan fokus tinggi' },
  },
  mentally_strong: {
    id: 'mentally_strong',
    name: 'Mentally Strong',
    category: 'mental',
    isNegative: false,
    description: 'Dampak tekanan terhadap performa berkurang 40%.',
    effects: { pressureMitigation: 0.40 },
    discoveryRule: { stat: 'pressureSessions', threshold: 3, minSessions: 4, label: '3 sesi tetap stabil di bawah tekanan' },
  },
  clutch_performer: {
    id: 'clutch_performer',
    name: 'Clutch Performer',
    category: 'mental',
    isNegative: false,
    description: 'Performa meningkat 3% dalam situasi kritis.',
    effects: { highPressurePaceDelta: 0.03 },
    discoveryRule: { stat: 'pressureSessions', threshold: 4, minSessions: 4, label: '4 performa impresif di momen kritis' },
  },
  pressure_sensitive: {
    id: 'pressure_sensitive',
    name: 'Pressure Sensitive',
    category: 'mental',
    isNegative: true,
    description: 'Performa berkurang 4% ketika berada di bawah tekanan tinggi.',
    effects: { highPressurePaceDelta: -0.04 },
    discoveryRule: { stat: 'pressureErrors', threshold: 3, minSessions: 3, label: '3 kali penurunan pace di bawah tekanan' },
  },
  fearless: {
    id: 'fearless',
    name: 'Fearless',
    category: 'mental',
    isNegative: false,
    description: 'Efektivitas defending meningkat 6% ketika duel.',
    effects: { defendDelta: 0.06 },
    discoveryRule: { stat: 'defenses', threshold: 5, minSessions: 3, label: '5 duel bertahan tanpa gentar' },
  },
  easily_frustrated: {
    id: 'easily_frustrated',
    name: 'Easily Frustrated',
    category: 'mental',
    isNegative: true,
    description: 'Dapat memengaruhi respons setelah mengalami insiden atau kegagalan.',
    effects: { incidentRiskDelta: 0.05, varianceDelta: 0.05 },
    discoveryRule: { stat: 'incidents', threshold: 3, minSessions: 3, label: 'Penurunan ritme pasca-insiden berulang' },
  },
  competitive: {
    id: 'competitive',
    name: 'Competitive',
    category: 'mental',
    isNegative: false,
    description: 'Performa meningkat 3% ketika bersaing langsung dengan pembalap lain.',
    effects: { duelPaceDelta: 0.03 },
    discoveryRule: { stat: 'overtakes', threshold: 4, minSessions: 3, label: '4 duel ketat melawan rival' },
  },
  comeback_mentality: {
    id: 'comeback_mentality',
    name: 'Comeback Mentality',
    category: 'mental',
    isNegative: false,
    description: 'Performa meningkat 4% ketika tertinggal dari target posisi.',
    effects: { comebackPaceDelta: 0.04 },
    discoveryRule: { stat: 'comebackDrives', threshold: 3, minSessions: 4, label: '3 kali bangkit dari posisi tertinggal' },
  },
  unpredictable: {
    id: 'unpredictable',
    name: 'Unpredictable',
    category: 'mental',
    isNegative: false,
    description: 'Variasi keputusan manuver meningkat, tetapi risiko kesalahan juga meningkat 5%.',
    effects: { varianceDelta: 0.08, incidentRiskDelta: 0.05, overtakeDelta: 0.04 },
    discoveryRule: { stat: 'sessionsCompleted', threshold: 5, minAge: 18, label: 'Terlihat setelah 5 sesi & usia 18+' },
  },

  // ── C. Racecraft Traits ──
  overtaking_specialist: {
    id: 'overtaking_specialist',
    name: 'Overtaking Specialist',
    category: 'racecraft',
    isNegative: false,
    description: 'Peluang overtake meningkat 10%.',
    effects: { overtakeDelta: 0.10 },
    discoveryRule: { stat: 'overtakes', threshold: 8, minSessions: 4, label: '8 overtake sukses di lintasan' },
  },
  defensive_master: {
    id: 'defensive_master',
    name: 'Defensive Master',
    category: 'racecraft',
    isNegative: false,
    description: 'Peluang mempertahankan posisi meningkat 10%.',
    effects: { defendDelta: 0.10 },
    discoveryRule: { stat: 'defenses', threshold: 7, minSessions: 4, label: '7 kali bertahan sukses dalam duel' },
  },
  wheel_to_wheel_expert: {
    id: 'wheel_to_wheel_expert',
    name: 'Wheel-to-Wheel Expert',
    category: 'racecraft',
    isNegative: false,
    description: 'Risiko insiden ketika duel berkurang 12%.',
    effects: { duelIncidentDelta: -0.12 },
    discoveryRule: { stat: 'cleanRaces', threshold: 5, minSessions: 4, label: '5 sesi duel bersih tanpa kontak' },
  },
  opportunist: {
    id: 'opportunist',
    name: 'Opportunist',
    category: 'racecraft',
    isNegative: false,
    description: 'Peluang memanfaatkan kesalahan lawan meningkat 12%.',
    effects: { overtakeDelta: 0.07 },
    discoveryRule: { stat: 'overtakes', threshold: 5, minSessions: 4, label: '5 kali menyalip saat celah terbuka' },
  },
  first_lap_specialist: {
    id: 'first_lap_specialist',
    name: 'First Lap Specialist',
    category: 'racecraft',
    isNegative: false,
    description: 'Performa meningkat 6% pada lap pertama.',
    effects: { firstLapPaceDelta: 0.06 },
    discoveryRule: { stat: 'goodStarts', threshold: 4, minSessions: 4, label: '4 start lap pertama yang impresif' },
  },
  drs_specialist: {
    id: 'drs_specialist',
    name: 'DRS Specialist',
    category: 'racecraft',
    isNegative: false,
    description: 'Efektivitas serangan menggunakan DRS meningkat 8%.',
    effects: { drsOvertakeDelta: 0.08 },
    discoveryRule: { stat: 'overtakes', threshold: 5, minSessions: 3, label: '5 serangan DRS efektif' },
  },
  traffic_manager: {
    id: 'traffic_manager',
    name: 'Traffic Manager',
    category: 'racecraft',
    isNegative: false,
    description: 'Penalti dirty air berkurang 10%.',
    effects: { dirtyAirDelta: -0.10 },
    discoveryRule: { stat: 'cleanRaces', threshold: 4, minSessions: 4, label: '4 sesi konsisten di tengah traffic' },
  },
  race_strategist: {
    id: 'race_strategist',
    name: 'Race Strategist',
    category: 'racecraft',
    isNegative: false,
    description: 'Efektivitas keputusan strategi balapan meningkat 8%.',
    effects: { strategyDelta: 0.08 },
    discoveryRule: { stat: 'sessionsCompleted', threshold: 6, minAge: 18, label: 'Terlihat setelah 6 sesi & usia 18+' },
  },
  undercut_specialist: {
    id: 'undercut_specialist',
    name: 'Undercut Specialist',
    category: 'racecraft',
    isNegative: false,
    description: 'Keuntungan dari strategi undercut meningkat 10%.',
    effects: { undercutDelta: 0.10 },
    discoveryRule: { stat: 'lowWearRaces', threshold: 4, minSessions: 4, label: '4 sesi out-lap tajam' },
  },
  safety_car_specialist: {
    id: 'safety_car_specialist',
    name: 'Safety Car Specialist',
    category: 'racecraft',
    isNegative: false,
    description: 'Efektivitas restart setelah Safety Car meningkat 8%.',
    effects: { restartPaceDelta: 0.08 },
    discoveryRule: { stat: 'sessionsCompleted', threshold: 5, minAge: 18, label: 'Terlihat setelah 5 sesi & usia 18+' },
  },
  defensive_line_master: {
    id: 'defensive_line_master',
    name: 'Defensive Line Master',
    category: 'racecraft',
    isNegative: false,
    description: 'Efektivitas bertahan melalui racing line meningkat 8%.',
    effects: { defendDelta: 0.08 },
    discoveryRule: { stat: 'defenses', threshold: 6, minSessions: 4, label: '6 kali menutup racing line dengan bersih' },
  },
  overtake_opportunist: {
    id: 'overtake_opportunist',
    name: 'Overtake Opportunist',
    category: 'racecraft',
    isNegative: false,
    description: 'Peluang overtake meningkat 10% ketika lawan melakukan kesalahan.',
    effects: { overtakeDelta: 0.08 },
    discoveryRule: { stat: 'overtakes', threshold: 6, minSessions: 4, label: '6 overtake oportunis' },
  },

  // ── D. Environmental Traits ──
  wet_weather_specialist: {
    id: 'wet_weather_specialist',
    name: 'Wet Weather Specialist',
    category: 'environmental',
    isNegative: false,
    description: 'Performa saat hujan meningkat 8%.',
    effects: { wetPaceDelta: 0.08 },
    discoveryRule: { stat: 'wetSessions', threshold: 3, minSessions: 3, label: '3 sesi impresif di lintasan basah' },
  },
  rain_master: {
    id: 'rain_master',
    name: 'Rain Master',
    category: 'environmental',
    isNegative: false,
    description: 'Performa saat hujan meningkat 12%.',
    effects: { wetPaceDelta: 0.12 },
    discoveryRule: { stat: 'wetSessions', threshold: 6, minSessions: 5, label: '6 sesi luar biasa saat hujan' },
  },
  changing_conditions_expert: {
    id: 'changing_conditions_expert',
    name: 'Changing Conditions Expert',
    category: 'environmental',
    isNegative: false,
    description: 'Penalti akibat perubahan cuaca berkurang 20%.',
    effects: { conditionPenaltyDelta: -0.15 },
    discoveryRule: { stat: 'wetSessions', threshold: 4, minSessions: 4, label: '4 sesi cuaca berubah-ubah' },
  },
  street_circuit_specialist: {
    id: 'street_circuit_specialist',
    name: 'Street Circuit Specialist',
    category: 'environmental',
    isNegative: false,
    description: 'Performa di street circuit meningkat 6%.',
    effects: { streetPaceDelta: 0.06 },
    discoveryRule: { stat: 'streetSessions', threshold: 3, minSessions: 3, label: '3 sesi kuat di sirkuit jalan raya' },
  },
  high_speed_specialist: {
    id: 'high_speed_specialist',
    name: 'High Speed Specialist',
    category: 'environmental',
    isNegative: false,
    description: 'Performa di sirkuit high-speed meningkat 6%.',
    effects: { highSpeedPaceDelta: 0.06 },
    discoveryRule: { stat: 'highSpeedSessions', threshold: 3, minSessions: 3, label: '3 sesi kuat di sirkuit kecepatan tinggi' },
  },
  technical_circuit_specialist: {
    id: 'technical_circuit_specialist',
    name: 'Technical Circuit Specialist',
    category: 'environmental',
    isNegative: false,
    description: 'Performa di sirkuit teknis meningkat 6%.',
    effects: { technicalPaceDelta: 0.06 },
    discoveryRule: { stat: 'technicalSessions', threshold: 3, minSessions: 3, label: '3 sesi kuat di sirkuit teknis' },
  },
  low_grip_specialist: {
    id: 'low_grip_specialist',
    name: 'Low Grip Specialist',
    category: 'environmental',
    isNegative: false,
    description: 'Penalti ketika kondisi grip rendah berkurang 10%.',
    effects: { lowGripMitigation: 0.10 },
    discoveryRule: { stat: 'wetSessions', threshold: 3, minSessions: 3, label: '3 sesi stabil pada kondisi grip rendah' },
  },
  hot_weather_specialist: {
    id: 'hot_weather_specialist',
    name: 'Hot Weather Specialist',
    category: 'environmental',
    isNegative: false,
    description: 'Penalti performa akibat suhu tinggi berkurang.',
    effects: { hotWeatherMitigation: 0.08 },
    discoveryRule: { stat: 'sessionsCompleted', threshold: 5, minAge: 18, label: 'Terlihat setelah 5 sesi & usia 18+' },
  },

  // ── E. Negative Traits ──
  tire_eater: {
    id: 'tire_eater',
    name: 'Tire Eater',
    category: 'negative',
    isNegative: true,
    description: 'Degradasi ban meningkat 10%.',
    effects: { tyreWearDelta: 0.10 },
    discoveryRule: { stat: 'highWearRaces', threshold: 3, minSessions: 3, label: '3 sesi dengan keausan ban berlebih' },
  },
  crash_prone: {
    id: 'crash_prone',
    name: 'Crash Prone',
    category: 'negative',
    isNegative: true,
    description: 'Risiko insiden meningkat 10%.',
    effects: { incidentRiskDelta: 0.10 },
    discoveryRule: { stat: 'incidents', threshold: 3, minSessions: 3, label: '3 insiden/kesalahan berulang' },
  },
  inconsistent: {
    id: 'inconsistent',
    name: 'Inconsistent',
    category: 'negative',
    isNegative: true,
    description: 'Variasi waktu lap meningkat 10%.',
    effects: { varianceDelta: 0.10 },
    discoveryRule: { stat: 'highVarianceSessions', threshold: 3, minSessions: 3, label: '3 sesi dengan waktu lap tidak stabil' },
  },
  poor_defender: {
    id: 'poor_defender',
    name: 'Poor Defender',
    category: 'negative',
    isNegative: true,
    description: 'Efektivitas defending berkurang 8%.',
    effects: { defendDelta: -0.08 },
    discoveryRule: { stat: 'failedDefenses', threshold: 4, minSessions: 3, label: '4 kali kehilangan posisi saat duel bertahan' },
  },
  poor_starter: {
    id: 'poor_starter',
    name: 'Poor Starter',
    category: 'negative',
    isNegative: true,
    description: 'Efektivitas start berkurang 8%.',
    effects: { firstLapPaceDelta: -0.08 },
    discoveryRule: { stat: 'poorStarts', threshold: 3, minSessions: 3, label: '3 kali kehilangan posisi di lap pembuka' },
  },
  overaggressive: {
    id: 'overaggressive',
    name: 'Overaggressive',
    category: 'negative',
    isNegative: true,
    description: 'Risiko insiden ketika duel meningkat 10%.',
    effects: { duelIncidentDelta: 0.10 },
    discoveryRule: { stat: 'incidents', threshold: 3, minSessions: 3, label: '3 insiden akibat agresivitas berlebih' },
  },
  wet_weather_struggler: {
    id: 'wet_weather_struggler',
    name: 'Wet Weather Struggler',
    category: 'negative',
    isNegative: true,
    description: 'Performa saat hujan berkurang 8%.',
    effects: { wetPaceDelta: -0.08 },
    discoveryRule: { stat: 'wetStruggles', threshold: 2, minSessions: 3, label: '2 sesi kesulitan berat di trek basah' },
  },
  unreliable_performer: {
    id: 'unreliable_performer',
    name: 'Unreliable Performer',
    category: 'negative',
    isNegative: true,
    description: 'Risiko kesalahan meningkat pada situasi tertentu.',
    effects: { incidentRiskDelta: 0.08, varianceDelta: 0.06 },
    discoveryRule: { stat: 'incidents', threshold: 3, minSessions: 4, label: 'Pola kesalahan tak terduga dalam beberapa sesi' },
  },
};

export const POSITIVE_TRAIT_IDS = Object.values(TRAIT_CATALOG)
  .filter((t) => !t.isNegative)
  .map((t) => t.id);

export const NEGATIVE_TRAIT_IDS = Object.values(TRAIT_CATALOG)
  .filter((t) => t.isNegative)
  .map((t) => t.id);

const MUTUALLY_EXCLUSIVE_TRAITS = [
  ['tire_whisperer', 'tire_eater'],
  ['smooth_operator', 'tire_eater'],
  ['aggressive_driver', 'conservative_driver'],
  ['conservative_driver', 'overaggressive'],
  ['aggressive_driver', 'overaggressive'],
  ['risk_taker', 'conservative_driver'],
  ['precision_driver', 'crash_prone'],
  ['focused', 'inconsistent'],
  ['metronome', 'inconsistent'],
  ['metronome', 'unpredictable'],
  ['mentally_strong', 'pressure_sensitive'],
  ['clutch_performer', 'pressure_sensitive'],
  ['defensive_master', 'poor_defender'],
  ['defensive_line_master', 'poor_defender'],
  ['first_lap_specialist', 'poor_starter'],
  ['wet_weather_specialist', 'wet_weather_struggler'],
  ['rain_master', 'wet_weather_struggler'],
  ['wet_weather_specialist', 'rain_master'],
];

function conflictsWithExisting(candidateId, selectedSet) {
  if (selectedSet.has(candidateId)) return true;
  for (const [a, b] of MUTUALLY_EXCLUSIVE_TRAITS) {
    if (candidateId === a && selectedSet.has(b)) return true;
    if (candidateId === b && selectedSet.has(a)) return true;
  }
  return false;
}

function pickRandomFiltered(pool, selectedSet, count, rng) {
  const available = pool.filter((id) => !conflictsWithExisting(id, selectedSet));
  const picked = [];
  for (let i = 0; i < count && available.length > 0; i += 1) {
    const idx = Math.floor(rng() * available.length);
    const [chosen] = available.splice(idx, 1);
    if (!conflictsWithExisting(chosen, selectedSet)) {
      selectedSet.add(chosen);
      picked.push(chosen);
    }
  }
  return picked;
}

/**
 * Generate 2-4 Positive Traits and 0-2 Negative Traits (total 2-6).
 */
export function generateDriverTraits({
  rng = Math.random,
  minPositive = 2,
  maxPositive = 4,
  minNegative = 0,
  maxNegative = 2,
  allDiscovered = false,
} = {}) {
  const posCount = minPositive + Math.floor(rng() * (maxPositive - minPositive + 1));
  const negCount = minNegative + Math.floor(rng() * (maxNegative - minNegative + 1));
  const selected = new Set();

  const positives = pickRandomFiltered(POSITIVE_TRAIT_IDS, selected, posCount, rng);
  const negatives = pickRandomFiltered(NEGATIVE_TRAIT_IDS, selected, negCount, rng);

  return [...positives, ...negatives].map((id) => ({
    id,
    discovered: Boolean(allDiscovered),
  }));
}

/**
 * Map a legacy single `driver.trait` string to unified multi-trait objects.
 */
export function mapLegacyTraitToTraits(legacyTrait, rng = Math.random) {
  const LEGACY_MAP = {
    Calm: ['precision_driver', 'focused'],
    Aggressive: ['aggressive_driver', 'overtaking_specialist'],
    Hothead: ['risk_taker', 'overaggressive'],
    'Tyre Whisperer': ['tire_whisperer', 'smooth_operator'],
    Veteran: ['race_strategist', 'mentally_strong', 'metronome'],
    Qualifier: ['straight_line_specialist', 'braking_master'],
    'Rain Master': ['rain_master', 'changing_conditions_expert'],
    Analytical: ['adaptive_driver', 'traffic_manager'],
    Clutch: ['clutch_performer', 'comeback_mentality'],
    'Raw Speed': ['first_lap_specialist', 'inconsistent'],
    Inconsistent: ['inconsistent', 'unpredictable'],
    Frustrated: ['easily_frustrated', 'pressure_sensitive'],
  };

  const seedIds = LEGACY_MAP[legacyTrait] || ['focused', 'smooth_operator'];
  const selected = new Set();
  const list = [];

  seedIds.forEach((id) => {
    if (TRAIT_CATALOG[id] && !conflictsWithExisting(id, selected)) {
      selected.add(id);
      list.push({ id, discovered: true });
    }
  });

  // Top up to at least 2 positive traits if needed
  const extra = pickRandomFiltered(POSITIVE_TRAIT_IDS, selected, Math.max(0, 2 - list.length), rng);
  extra.forEach((id) => list.push({ id, discovered: true }));

  return list;
}

/**
 * Ensure driver has a normalized `traits` array.
 */
export function ensureDriverTraits(driver = {}, rng = Math.random) {
  if (Array.isArray(driver.traits) && driver.traits.length > 0) {
    return driver.traits
      .filter((t) => t && TRAIT_CATALOG[t.id])
      .map((t) => ({
        id: t.id,
        discovered: typeof t.discovered === 'boolean' ? t.discovered : true,
        ...(t.discoveredAtSeason ? { discoveredAtSeason: t.discoveredAtSeason } : {}),
      }));
  }
  if (driver.trait) {
    return mapLegacyTraitToTraits(driver.trait, rng);
  }
  return generateDriverTraits({ rng, allDiscovered: true });
}

/**
 * Evaluate aggregate situational trait modifiers for a race/qualifying lap,
 * strictly capped to [-15%, +15%] per modifier channel.
 */
export function evaluateActiveTraitModifiers(traits = [], context = {}) {
  const {
    trackCondition = 'Dry',
    circuitCategory = 'technical',
    isFirstLap = false,
    isHighPressure = false,
    isInDuel = false,
    isBehindTarget = false,
    isLowGrip = false,
    isHotWeather = false,
  } = context;

  let paceMultDelta = 0;
  let tyreWearDelta = 0;
  let incidentRiskDelta = 0;
  let varianceDelta = 0;
  let overtakeDelta = 0;
  let defendDelta = 0;
  let conditionPenaltyDelta = 0;
  let pressureMitigation = 0;

  for (const entry of traits || []) {
    const meta = TRAIT_CATALOG[entry?.id || entry];
    if (!meta?.effects) continue;
    const fx = meta.effects;

    if (fx.tyreWearDelta) tyreWearDelta += fx.tyreWearDelta;
    if (fx.incidentRiskDelta) incidentRiskDelta += fx.incidentRiskDelta;
    if (fx.varianceDelta) varianceDelta += fx.varianceDelta;
    if (fx.overtakeDelta) overtakeDelta += fx.overtakeDelta;
    if (fx.defendDelta) defendDelta += fx.defendDelta;
    if (fx.conditionPenaltyDelta) conditionPenaltyDelta += fx.conditionPenaltyDelta;
    if (fx.pressureMitigation) pressureMitigation += fx.pressureMitigation;

    if (isInDuel && fx.duelIncidentDelta) incidentRiskDelta += fx.duelIncidentDelta;
    if (isInDuel && fx.duelPaceDelta) paceMultDelta += fx.duelPaceDelta;
    if (isFirstLap && fx.firstLapPaceDelta) paceMultDelta += fx.firstLapPaceDelta;
    if (isHighPressure && fx.highPressurePaceDelta) paceMultDelta += fx.highPressurePaceDelta;
    if (isBehindTarget && fx.comebackPaceDelta) paceMultDelta += fx.comebackPaceDelta;

    if (trackCondition !== 'Dry' && fx.wetPaceDelta) paceMultDelta += fx.wetPaceDelta;
    if (isLowGrip && fx.lowGripMitigation) conditionPenaltyDelta -= fx.lowGripMitigation;
    if (isHotWeather && fx.hotWeatherMitigation) conditionPenaltyDelta -= fx.hotWeatherMitigation;

    if (circuitCategory === 'street' && fx.streetPaceDelta) paceMultDelta += fx.streetPaceDelta;
    if (circuitCategory === 'high_speed' && fx.highSpeedPaceDelta) paceMultDelta += fx.highSpeedPaceDelta;
    if (circuitCategory === 'technical' && (fx.technicalPaceDelta || fx.technicalPaceDelta === 0)) {
      paceMultDelta += fx.technicalPaceDelta;
    }
    if (isInDuel && fx.dirtyAirDelta) paceMultDelta -= fx.dirtyAirDelta * 0.25;
  }

  return {
    paceMultDelta: clamp(paceMultDelta, -TRAIT_MODIFIER_CAP, TRAIT_MODIFIER_CAP),
    tyreWearMult: clamp(1 + clamp(tyreWearDelta, -TRAIT_MODIFIER_CAP, TRAIT_MODIFIER_CAP), 0.85, 1.15),
    incidentRiskMult: clamp(1 + clamp(incidentRiskDelta, -TRAIT_MODIFIER_CAP, TRAIT_MODIFIER_CAP), 0.85, 1.15),
    varianceMult: clamp(1 + clamp(varianceDelta, -TRAIT_MODIFIER_CAP, TRAIT_MODIFIER_CAP), 0.85, 1.15),
    overtakeBonus: clamp(overtakeDelta, -TRAIT_MODIFIER_CAP, TRAIT_MODIFIER_CAP),
    defendBonus: clamp(defendDelta, -TRAIT_MODIFIER_CAP, TRAIT_MODIFIER_CAP),
    conditionPenaltyMult: clamp(1 + clamp(conditionPenaltyDelta, -TRAIT_MODIFIER_CAP, TRAIT_MODIFIER_CAP), 0.85, 1.15),
    pressureMitigation: clamp(pressureMitigation, 0, 0.50),
  };
}

/**
 * Update objective discovery counters and unlock any hidden traits whose
 * criteria are met. Never modifies or reveals `potentialOvr`.
 */
export function evaluateTraitDiscovery(driver, sessionStats = {}, season = 1) {
  const traits = ensureDriverTraits(driver);
  const prevStats = driver.academyStatus?.discoveryStats || {};
  const nextStats = {
    sessionsCompleted: (prevStats.sessionsCompleted || 0) + (sessionStats.sessionsCompleted || 0),
    cleanRaces: (prevStats.cleanRaces || 0) + (sessionStats.cleanRaces || 0),
    wetSessions: (prevStats.wetSessions || 0) + (sessionStats.wetSessions || 0),
    wetStruggles: (prevStats.wetStruggles || 0) + (sessionStats.wetStruggles || 0),
    lowWearRaces: (prevStats.lowWearRaces || 0) + (sessionStats.lowWearRaces || 0),
    highWearRaces: (prevStats.highWearRaces || 0) + (sessionStats.highWearRaces || 0),
    overtakes: (prevStats.overtakes || 0) + (sessionStats.overtakes || 0),
    defenses: (prevStats.defenses || 0) + (sessionStats.defenses || 0),
    failedDefenses: (prevStats.failedDefenses || 0) + (sessionStats.failedDefenses || 0),
    incidents: (prevStats.incidents || 0) + (sessionStats.incidents || 0),
    lowVarianceSessions: (prevStats.lowVarianceSessions || 0) + (sessionStats.lowVarianceSessions || 0),
    highVarianceSessions: (prevStats.highVarianceSessions || 0) + (sessionStats.highVarianceSessions || 0),
    pressureSessions: (prevStats.pressureSessions || 0) + (sessionStats.pressureSessions || 0),
    pressureErrors: (prevStats.pressureErrors || 0) + (sessionStats.pressureErrors || 0),
    goodStarts: (prevStats.goodStarts || 0) + (sessionStats.goodStarts || 0),
    poorStarts: (prevStats.poorStarts || 0) + (sessionStats.poorStarts || 0),
    comebackDrives: (prevStats.comebackDrives || 0) + (sessionStats.comebackDrives || 0),
    streetSessions: (prevStats.streetSessions || 0) + (sessionStats.streetSessions || 0),
    highSpeedSessions: (prevStats.highSpeedSessions || 0) + (sessionStats.highSpeedSessions || 0),
    technicalSessions: (prevStats.technicalSessions || 0) + (sessionStats.technicalSessions || 0),
  };

  const age = driver.age ?? 18;
  const newlyDiscovered = [];
  const updatedTraits = traits.map((entry) => {
    if (entry.discovered) return entry;
    const rule = TRAIT_CATALOG[entry.id]?.discoveryRule;
    if (!rule) return entry;

    const meetsSessions = nextStats.sessionsCompleted >= (rule.minSessions || 0);
    const meetsAge = rule.minAge ? age >= rule.minAge : true;
    const meetsStat = rule.stat ? (nextStats[rule.stat] || 0) >= (rule.threshold || 1) : true;

    if (meetsSessions && meetsAge && meetsStat) {
      newlyDiscovered.push(entry.id);
      return {
        ...entry,
        discovered: true,
        discoveredAtSeason: season,
      };
    }
    return entry;
  });

  return {
    updatedTraits,
    newlyDiscovered,
    discoveryStats: nextStats,
  };
}
