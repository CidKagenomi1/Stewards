/**
 * Pure post-race technical scrutineering & loophole detection engine.
 * Synchronizes directly with active championship regulations and strictness.
 */

const STRICTNESS_PROBS = {
  Lenient: 0.22,
  Balanced: 0.45,
  Strict: 0.68,
  'Zero-Tolerance': 0.88,
};

/**
 * Determine which technical/financial rules are policed vs legalized under active regulations.
 */
export function getActiveScrutineeringTemplates(regulations = {}) {
  const formula = regulations.engineFormula || '';
  const layout = regulations.engineLayout || '';
  const isElectric = layout === 'Electric' || formula.includes('Electric');
  const isOpenFormula = layout === 'Open' || (!layout && formula.includes('Open'));
  const fuelFlow = regulations.fuelFlowLimitKgH ?? 105;
  const activeWings = regulations.aeroActiveWings || '';
  const flexiMm = regulations.flexiWingToleranceMm ?? 8;
  const costCap = regulations.costCapModel || '';
  const weightKg = regulations.minCarWeightKg ?? 798;
  const bop = regulations.balanceOfPerformance || '';
  const rpm = regulations.rpmLimit || '';
  const pitLimit = regulations.pitLaneSpeedLimitKmh ?? 80;

  const eligibleTemplates = [];
  const legalizedRules = [];

  // 1. Aero Deflection / Flexi-Wing
  if (!activeWings.includes('Active') && flexiMm <= 12) {
    eligibleTemplates.push({
      id: 'flexi_wing',
      category: 'Celah Regulasi Teknis',
      severity: 'High',
      fineAmount: 7_500_000,
      reputationImpact: 5,
      buildTitle: (team) => `Sayap Fleksibel Melebihi Toleransi ${flexiMm}mm: ${team.name}`,
      buildDesc: (team, circuit) =>
        `Uji beban pasca-balap di ${circuit} mendeteksi sayap ${team.name} melentur melewati batas ${flexiMm} mm pada kecepatan tinggi untuk mencuri top speed di trek lurus.`,
    });
  } else {
    legalizedRules.push('Active Aero / Flexi-Wing >12mm');
  }

  // 2. Fuel Flow Trick
  if (!isElectric && fuelFlow > 0) {
    eligibleTemplates.push({
      id: 'fuel_flow_trick',
      category: 'Kecurangan Teknis / Cheating',
      severity: 'Critical',
      fineAmount: 14_000_000,
      reputationImpact: 8,
      buildTitle: (team) => `Bypass Sensor Aliran BBM (>${fuelFlow} kg/h): ${team.name}`,
      buildDesc: (team, circuit) =>
        `Telemetri pasca-GP ${circuit} mengungkap lonjakan aliran bahan bakar ${team.name} melewati batas ${fuelFlow} kg/h di antara jeda sampling sensor FIA.`,
    });
  } else {
    legalizedRules.push(isElectric ? 'All-Electric (Nol BBM)' : 'Fuel Flow Unlimited');
  }

  // 3. Cost Cap Breach
  if (!costCap.includes('Open Spending')) {
    const capM = regulations.budgetCapMillions ?? 135;
    eligibleTemplates.push({
      id: 'budget_cap_breach',
      category: 'Finansial & Lisensi',
      severity: 'Medium',
      fineAmount: 5_500_000,
      reputationImpact: 4,
      buildTitle: (team) => `Indikasi Pelanggaran Cost Cap $${capM}M: ${team.name}`,
      buildDesc: (team, circuit) =>
        `Audit pasca-seri ${circuit} menemukan pengeluaran komponen riset ${team.name} berpotensi melewati plafon anggaran $${capM}M melalui pos kontrak eksternal.`,
    });
  } else {
    legalizedRules.push('Open Spending (Tanpa Cost Cap)');
  }

  // 4. Underweight / Ballast Manipulation
  if (weightKg >= 680 || bop.includes('Success Ballast')) {
    eligibleTemplates.push({
      id: 'underweight_ballast',
      category: 'Kecurangan Teknis / Cheating',
      severity: 'High',
      fineAmount: 9_000_000,
      reputationImpact: 6,
      buildTitle: (team) => `Anomali Bobot Minimum & Ballast: ${team.name}`,
      buildDesc: (team, circuit) =>
        `Penimbangan Parc Ferme usai GP ${circuit} mendapati selisih bobot mencurigakan pada tangki penyeimbang ${team.name} di bawah standar regulasi ${weightKg} kg.`,
    });
  } else {
    legalizedRules.push('Sasis Ultra-Ringan Bebas Ballast');
  }

  // 5. Hidden Traction Control
  if (!regulations.tractionControlAllowed) {
    eligibleTemplates.push({
      id: 'hidden_traction_control',
      category: 'Kecurangan Teknis / Cheating',
      severity: 'Critical',
      fineAmount: 12_500_000,
      reputationImpact: 7,
      buildTitle: (team) => `Dugaan Software Traction Control Tersembunyi: ${team.name}`,
      buildDesc: (team, circuit) =>
        `Analisis ECU standar selepas GP ${circuit} menemukan algoritma pemotong torsi mencurigakan milik ${team.name} yang meniru Traction Control ilegal.`,
    });
  } else {
    legalizedRules.push('Traction Control Legal');
  }

  // 6. Illegal Active Suspension
  if (!regulations.activeSuspensionAllowed) {
    eligibleTemplates.push({
      id: 'illegal_active_suspension',
      category: 'Celah Regulasi Teknis',
      severity: 'High',
      fineAmount: 8_500_000,
      reputationImpact: 5,
      buildTitle: (team) => `Suspensi Hidrolik Dinamis Ilegal: ${team.name}`,
      buildDesc: (team, circuit) =>
        `Inspektor menemukan katup hidrolik tersembunyi pada suspensi ${team.name} di ${circuit} yang otomatis menurunkan ground clearance di tikungan cepat.`,
    });
  } else {
    legalizedRules.push('Suspensi Aktif Legal');
  }

  // 7. RPM Over-Rev Bypass
  if (!isElectric && !rpm.includes('Tanpa Batas')) {
    eligibleTemplates.push({
      id: 'rpm_overrev',
      category: 'Kecurangan Teknis / Cheating',
      severity: 'High',
      fineAmount: 10_000_000,
      reputationImpact: 6,
      buildTitle: (team) => `Manipulasi Limiter Putaran Mesin (RPM): ${team.name}`,
      buildDesc: (team, circuit) =>
        `Log audio dan sensor poros engkol ${team.name} di ${circuit} menunjukkan putaran mesin sempat melampaui batas regulasi saat mode kualifikasi & menyalip.`,
    });
  } else if (!isElectric) {
    legalizedRules.push('RPM Tanpa Batas');
  }

  // 8. Coded Radio Coaching (only when Radio Ban is active)
  if (regulations.radioCoachingBan) {
    eligibleTemplates.push({
      id: 'coded_radio_coaching',
      category: 'Pelanggaran Sportif',
      severity: 'Medium',
      fineAmount: 4_500_000,
      reputationImpact: 4,
      buildTitle: (team) => `Pesan Dasbor Terkode (Pelanggaran Radio Ban): ${team.name}`,
      buildDesc: (team, circuit) =>
        `Pengawas menemukan pit-wall ${team.name} mengirim kode strategi ban lewat tampilan LED setir di GP ${circuit}, melanggar larangan total Radio Coaching Ban.`,
    });
  }

  // 9. Pit Lane Limiter Bypass
  if (pitLimit < 100) {
    eligibleTemplates.push({
      id: 'pit_limiter_bypass',
      category: 'Disiplin & Keselamatan Balap',
      severity: 'Medium',
      fineAmount: 3_500_000,
      reputationImpact: 3,
      buildTitle: (team) => `Kalibrasi Pit Limiter Melampaui ${pitLimit} km/h: ${team.name}`,
      buildDesc: (team, circuit) =>
        `Radar pit-lane GP ${circuit} mencatat mobil ${team.name} berakselerasi lebih cepat dari batas resmi ${pitLimit} km/h akibat jeda aktivasi limiter.`,
    });
  } else {
    legalizedRules.push('Pit Lane Bebas 100 km/h');
  }

  // 10. Engine Spec / Compression Bypass
  if (!isElectric && !isOpenFormula) {
    eligibleTemplates.push({
      id: 'engine_spec_bypass',
      category: 'Celah Regulasi Teknis',
      severity: 'High',
      fineAmount: 9_500_000,
      reputationImpact: 6,
      buildTitle: (team) => `Anomali Rasio Kompresi & Ruang Bakar: ${team.name}`,
      buildDesc: (team, circuit) =>
        `Pemeriksaan mesin pasca-balap di ${circuit} mendeteksi celah ruang bakar ${team.name} berubah saat suhu puncak guna menyiasati regulasi ${formula}.`,
    });
  } else if (isOpenFormula) {
    legalizedRules.push('Open Formula (Arsitektur Mesin Bebas)');
  }

  return { eligibleTemplates, legalizedRules };
}

function pickWeighted(items, weights, rng) {
  const total = weights.reduce((s, w) => s + w, 0);
  if (total <= 0) return items[0] || null;
  let roll = rng() * total;
  for (let i = 0; i < items.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return items[i];
  }
  return items[items.length - 1] || null;
}

/**
 * Generate 0..2 post-race scrutineering issues based on active regulations & strictness.
 */
export function generatePostRaceScrutineeringIssues({
  regulations = {},
  teams = [],
  existingIssues = [],
  circuitName = 'Grand Prix',
  week = 1,
  rng = Math.random,
} = {}) {
  const openIssues = (existingIssues || []).filter((i) => i.status === 'investigating');
  if (openIssues.length >= 8) return [];

  const { eligibleTemplates } = getActiveScrutineeringTemplates(regulations);
  if (eligibleTemplates.length === 0) return [];

  const activeTeams = (teams || []).filter((t) => t.licenseActive);
  if (activeTeams.length === 0) return [];

  const strictness = regulations.scrutineeringStrictness || 'Strict';
  let baseProb = STRICTNESS_PROBS[strictness] ?? 0.68;

  if (eligibleTemplates.length <= 3) {
    baseProb *= eligibleTemplates.length / 4;
  }

  const openKeys = new Set(
    openIssues.map((i) => `${i.teamId}::${i.templateId || i.id}`)
  );
  const capDollars = (regulations.budgetCapMillions ?? 135) * 1_000_000;

  const trySpawnOne = (prob) => {
    if (rng() >= prob) return null;

    // Shuffle-order template candidate search to avoid always colliding with open issues
    const tplWeights = eligibleTemplates.map(() => 1);
    const chosenTpl = pickWeighted(eligibleTemplates, tplWeights, rng);
    if (!chosenTpl) return null;

    const candidateTeams = activeTeams.filter(
      (team) => !openKeys.has(`${team.id}::${chosenTpl.id}`)
    );
    if (candidateTeams.length === 0) return null;

    const teamWeights = candidateTeams.map((team) => {
      let w = Math.max(4, 105 - (team.complianceRating ?? 90));
      if (chosenTpl.id === 'budget_cap_breach' && (team.budget || 0) > capDollars) {
        w *= 3;
      }
      return w;
    });

    const chosenTeam = pickWeighted(candidateTeams, teamWeights, rng);
    if (!chosenTeam) return null;

    openKeys.add(`${chosenTeam.id}::${chosenTpl.id}`);

    return {
      id: `issue_scrut_${week}_${chosenTpl.id}_${chosenTeam.id}_${Math.floor(rng() * 10000)}`,
      templateId: chosenTpl.id,
      teamId: chosenTeam.id,
      teamName: chosenTeam.name,
      title: chosenTpl.buildTitle(chosenTeam),
      category: chosenTpl.category,
      severity: chosenTpl.severity,
      discoveredWeek: week,
      description: chosenTpl.buildDesc(chosenTeam, circuitName),
      status: 'investigating',
      fineAmount: chosenTpl.fineAmount,
      reputationImpact: chosenTpl.reputationImpact,
      resolvedNotes: '',
    };
  };

  const spawned = [];
  const first = trySpawnOne(baseProb);
  if (first) spawned.push(first);

  if (strictness === 'Zero-Tolerance' && openIssues.length + spawned.length < 8) {
    const second = trySpawnOne(baseProb * 0.45);
    if (second) spawned.push(second);
  }

  return spawned;
}
