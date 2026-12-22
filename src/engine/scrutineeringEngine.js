/**
 * Pure post-race technical scrutineering & loophole detection engine.
 * Synchronizes directly with active championship regulations and strictness.
 */

import { sortConstructorStandings } from './championshipEngine.js';
import { evaluatePostSeasonTribunal } from './greyAreaEngine.js';

export { evaluatePostSeasonTribunal };

const GREY_AREA_TEMPLATE_IDS = {
  ga_super_capacitor: 'super_capacitor_spike',
  ga_centrifugal_supercharger: 'supercharger_clutch_audio',
  ga_stealth_oil_burn: 'stealth_oil_burn_protest',
  ga_4ws_suspension: 'illegal_4ws_actuator',
  ga_hidden_ballast: 'underweight_ballast',
  ga_hollow_lattice_alloy: 'lattice_alloy_audit',
  ga_dielectric_cooling: 'dielectric_cooling_leak',
};

/**
 * Build a standardized scrutineering issue record from a 3-layer Grey Area detection.
 */
export function buildGreyAreaScrutineeringIssue({
  team,
  detection,
  circuitName = 'Grand Prix',
  week = 1,
  rng = Math.random,
}) {
  const part = detection?.item;
  const partId = detection?.partId || part?.id || 'unknown';
  const partName = part?.name || partId;
  const layer = detection?.detectionLayer || 'physical_parc_ferme';
  const isProtest = detection?.triggerType === 'rival_protest';
  const fineAmount = Number(detection?.fineAmount) || 7_500_000;
  const fineM = (fineAmount / 1_000_000).toFixed(1);
  const dsqNote = detection?.dsqOnFail
    ? ' Mobil dinyatakan gagal timbangan Parc Fermé (DSQ)!'
    : '';
  const titlePrefix = isProtest
    ? 'PROTES RIVAL'
    : layer === 'conditional_signature'
    ? 'ANOMALI TELEMETRI/AKUSTIK'
    : 'RAZIA PARC FERMÉ';

  return {
    id: `issue_ga_${week}_${partId}_${team?.id || 'team'}_${Math.floor(rng() * 10000)}`,
    templateId: GREY_AREA_TEMPLATE_IDS[partId] || `grey_area_${partId}`,
    source: isProtest ? 'rival_protest' : 'black_ops_hardware',
    detectionLayer: layer,
    greyAreaPartId: partId,
    dsqOnFail: Boolean(detection?.dsqOnFail),
    teamId: team?.id || '',
    teamName: team?.name || 'Tim',
    title: `${titlePrefix}: ${partName} (${team?.name || 'Tim'})`,
    category: isProtest
      ? 'Protes Resmi Tim Rival'
      : layer === 'conditional_signature'
      ? 'Anomali Telemetri / Akustik'
      : 'Kecurangan Teknis / Cheating',
    severity: 'Critical',
    discoveredWeek: week,
    description: `${detection?.detailReason || `Inspeksi pasca-GP ${circuitName} membongkar ${partName}.`} Komponen dicabut paksa dan tim dijatuhi denda -$${fineM}M.${dsqNote}`,
    status: 'resolved',
    resolvedBy: 'FIA AI',
    verdictType: detection?.dsqOnFail ? 'dsq_and_fine' : 'fine_and_penalty',
    fineAmount,
    reputationImpact: detection?.dsqOnFail ? 10 : 7,
    resolvedNotes: `Putusan FIA AI: ${partName} dicabut paksa serta denda -$${fineM}M.${dsqNote}`,
  };
}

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

/**
 * Evaluate an autonomous FIA AI verdict for an open scrutineering issue in Team Principal mode.
 */
export function evaluateFiaAiScrutineeringDecision(
  issue,
  regulations = {},
  rng = Math.random
) {
  const strictness = regulations.scrutineeringStrictness || 'Strict';
  const severity = issue?.severity || 'Medium';

  let weights;
  if (typeof issue?.evidenceStrength === 'number') {
    const strictMod =
      strictness === 'Zero-Tolerance'
        ? 0.1
        : strictness === 'Strict'
        ? 0.05
        : strictness === 'Balanced'
        ? 0
        : -0.1;
    const effectiveProb = Math.max(0.05, Math.min(0.95, issue.evidenceStrength + strictMod));
    const fineWeight = effectiveProb * (issue.areaMatched ? 0.85 : 0.65);
    const closeWeight = Math.max(0, effectiveProb - fineWeight);
    weights = {
      fine_and_penalty: fineWeight,
      close_loophole: closeWeight,
      ignore_drama: Math.max(0, 1 - fineWeight - closeWeight),
    };
  } else if (strictness === 'Zero-Tolerance' || (strictness === 'Strict' && severity === 'Critical')) {
    weights = { fine_and_penalty: 0.72, close_loophole: 0.25, ignore_drama: 0.03 };
  } else if (strictness === 'Strict') {
    weights = { fine_and_penalty: 0.50, close_loophole: 0.42, ignore_drama: 0.08 };
  } else if (strictness === 'Balanced') {
    weights = { fine_and_penalty: 0.32, close_loophole: 0.53, ignore_drama: 0.15 };
  } else {
    weights = { fine_and_penalty: 0.15, close_loophole: 0.45, ignore_drama: 0.40 };
  }

  const r = rng();
  let decisionType = 'ignore_drama';
  if (r < weights.fine_and_penalty) {
    decisionType = 'fine_and_penalty';
  } else if (r < weights.fine_and_penalty + weights.close_loophole) {
    decisionType = 'close_loophole';
  }

  const teamName = issue?.teamName || 'Tim';

  if (decisionType === 'fine_and_penalty') {
    const fineAmount = Math.max(0, Number(issue?.fineAmount) || 5_000_000);
    const constructorPointsPenalty = severity === 'Critical' ? 10 : 5;
    const fineLabel = `$${(fineAmount / 1_000_000).toFixed(1)}M`;
    const isProtestDossier =
      issue?.source === 'rival_protest' || issue?.source === 'rival_counter_protest';
    const detuneStatKey = isProtestDossier && issue?.focusStatKey ? issue.focusStatKey : null;
    const detuneDelta = detuneStatKey ? (issue.areaMatched ? 2 + Math.floor(rng() * 3) : 2) : 0;
    const detuneText =
      detuneStatKey && detuneDelta > 0
        ? ` serta forced detune -${detuneDelta} ${detuneStatKey.toUpperCase()}`
        : '';

    return {
      decisionType,
      fineAmount,
      constructorPointsPenalty,
      detuneStatKey,
      detuneDelta,
      repChange: 6,
      resolvedNotes: `Putusan FIA AI: Sanksi denda ${fineLabel} serta pengurangan ${constructorPointsPenalty} poin konstruktor${detuneText} untuk ${teamName}.`,
      newsHeadline: `PUTUSAN FIA: ${teamName} Didenda ${fineLabel} & -${constructorPointsPenalty} Poin${detuneDelta > 0 ? ` (-${detuneDelta} ${detuneStatKey.toUpperCase()})` : ''}!`,
    };
  }

  if (decisionType === 'close_loophole') {
    return {
      decisionType,
      fineAmount: 0,
      constructorPointsPenalty: 0,
      detuneStatKey: null,
      detuneDelta: 0,
      repChange: 3,
      resolvedNotes: `Putusan FIA AI: Technical Directive diterbitkan untuk menutup celah teknis ${teamName} tanpa denda finansial.`,
      newsHeadline: `PUTUSAN FIA: Celah Teknis ${teamName} Ditutup via Technical Directive`,
    };
  }

  return {
    decisionType,
    fineAmount: 0,
    constructorPointsPenalty: 0,
    detuneStatKey: null,
    detuneDelta: 0,
    frivolousProtest: issue?.source === 'rival_protest',
    repChange: -2,
    resolvedNotes: `Putusan FIA AI: Protes ditolak — bukti pelanggaran ${teamName} dinilai tidak mencukupi untuk penalti.`,
    newsHeadline: `PUTUSAN FIA: Investigasi ${teamName} Ditutup Tanpa Sanksi`,
  };
}

/**
 * Automatically adjudicate all open ('investigating') scrutineering issues via FIA AI.
 */
export function resolveOpenScrutineeringIssuesByFia({
  issues = [],
  teams = [],
  constructorStandings = [],
  regulations = {},
  week = 1,
  managedTeamId = null,
  rng = Math.random,
} = {}) {
  let leagueFineRevenue = 0;
  let repDelta = 0;
  let resolvedCount = 0;
  let pointsChanged = false;

  const teamFineDeductions = new Map();
  const teamPointsDeductions = new Map();
  const teamDetunes = new Map();
  const frivolousProtests = [];
  const leagueTransactions = [];
  const managedTeamFineTxs = [];
  const newsItems = [];

  const nextIssues = (issues || []).map((issue) => {
    if (!issue || issue.status !== 'investigating') return issue;

    const decision = evaluateFiaAiScrutineeringDecision(issue, regulations, rng);
    resolvedCount += 1;
    repDelta += decision.repChange;

    if (decision.fineAmount > 0) {
      leagueFineRevenue += decision.fineAmount;
      teamFineDeductions.set(
        issue.teamId,
        (teamFineDeductions.get(issue.teamId) || 0) + decision.fineAmount
      );
      leagueTransactions.push({
        id: `tx_fia_scrut_${week}_${issue.id}`,
        label: `Denda Putusan FIA: ${issue.teamName}`,
        amount: decision.fineAmount,
        type: 'income',
        week,
      });
      if (managedTeamId && issue.teamId === managedTeamId) {
        managedTeamFineTxs.push({
          id: `tx_tp_fia_scrut_${week}_${issue.id}`,
          label: `Denda Putusan Scrutineering FIA (${issue.category})`,
          amount: decision.fineAmount,
          type: 'expense',
          week,
        });
      }
    }

    if (decision.constructorPointsPenalty > 0) {
      pointsChanged = true;
      teamPointsDeductions.set(
        issue.teamId,
        (teamPointsDeductions.get(issue.teamId) || 0) + decision.constructorPointsPenalty
      );
    }

    if (decision.detuneStatKey && decision.detuneDelta > 0) {
      const existingDetune = teamDetunes.get(issue.teamId) || {};
      existingDetune[decision.detuneStatKey] =
        (existingDetune[decision.detuneStatKey] || 0) + decision.detuneDelta;
      teamDetunes.set(issue.teamId, existingDetune);
    }

    if (decision.frivolousProtest) {
      frivolousProtests.push({
        issueId: issue.id,
        filedByTeamId: issue.filedByTeamId || null,
        rivalTeamId: issue.teamId,
        rivalTeamName: issue.teamName,
      });
    }

    newsItems.push({
      id: `news_fia_scrut_${week}_${issue.id}`,
      week,
      headline: decision.newsHeadline,
      category: 'Scrutineering',
      content: decision.resolvedNotes,
    });

    return {
      ...issue,
      status: 'resolved',
      resolvedBy: 'FIA AI',
      verdictType: decision.decisionType,
      resolvedNotes: decision.resolvedNotes,
    };
  });

  const nextTeams =
    teamFineDeductions.size > 0 || teamDetunes.size > 0
      ? (teams || []).map((t) => {
          const deduction = teamFineDeductions.get(t.id) || 0;
          const detuneMap = teamDetunes.get(t.id) || null;
          if (!deduction && !detuneMap) return t;

          let nextPerf = t.performance;
          let nextCompliance = t.complianceRating;
          let nextLoopholes = t.activeLoopholes;

          if (detuneMap) {
            nextPerf = { ...(t.performance || {}) };
            let totalDelta = 0;
            Object.entries(detuneMap).forEach(([statKey, delta]) => {
              totalDelta += delta;
              nextPerf[statKey] = Math.max(40, Number(nextPerf[statKey] ?? 70) - delta);
            });
            nextCompliance = Math.min(95, (t.complianceRating ?? 85) + Math.min(10, totalDelta * 3));
            if (Array.isArray(t.activeLoopholes) && t.activeLoopholes.length > 0) {
              nextLoopholes = t.activeLoopholes.slice(1);
            }
          }

          return {
            ...t,
            budget: Math.max(0, (t.budget || 0) - deduction),
            performance: nextPerf,
            complianceRating: nextCompliance,
            activeLoopholes: nextLoopholes,
          };
        })
      : teams;

  const nextStandingsRaw = pointsChanged
    ? (constructorStandings || []).map((c) => {
        const ptsPenalty = teamPointsDeductions.get(c.teamId) || 0;
        if (!ptsPenalty) return c;
        return {
          ...c,
          points: Math.max(0, (c.points || 0) - ptsPenalty),
        };
      })
    : constructorStandings;

  const nextStandings = pointsChanged
    ? sortConstructorStandings(nextStandingsRaw)
    : nextStandingsRaw;

  return {
    issues: nextIssues,
    teams: nextTeams,
    constructorStandings: nextStandings,
    leagueFineRevenue,
    leagueTransactions,
    managedTeamFineTxs,
    newsItems,
    repDelta,
    resolvedCount,
    frivolousProtests,
    detunedCount: teamDetunes.size,
  };
}
