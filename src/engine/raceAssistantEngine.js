/**
 * Race Control Deputy Assistant, crew consultation briefings,
 * relaxed auto-handling, per-sector incident forms, sub-1-lap VSC timers,
 * staged VSC -> SC escalations, and live overtake commentary engine.
 */

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

export const SECTOR_INCIDENT_FORMS = {
  1: [
    {
      formId: 's1_lockup_gravel',
      sector: 1,
      label: 'Lock-up ke Gravel T1',
      zoneName: 'Zona Pengereman & Tikungan Pembuka S1',
      offLine: true,
      defaultFlag: 'yellow',
      debrisDelta: 12,
      canEscalateToSc: false,
      escalationReason: 'Mobil tertanam terlalu dalam di gravel trap Tikungan 1.',
    },
    {
      formId: 's1_kerb_wing_shatter',
      sector: 1,
      label: 'Serpihan Sayap di Kerb S1',
      zoneName: 'Zona Pengereman & Tikungan Pembuka S1',
      offLine: false,
      defaultFlag: 'double_yellow',
      debrisDelta: 28,
      canEscalateToSc: true,
      escalationReason: 'Serpihan karbon tajam menyebar melintasi racing line S1 saat marshal masuk.',
    },
    {
      formId: 's1_braking_contact',
      sector: 1,
      label: 'Benturan Zona Pengereman S1',
      zoneName: 'Zona Pengereman & Tikungan Pembuka S1',
      offLine: false,
      defaultFlag: 'vsc',
      debrisDelta: 36,
      canEscalateToSc: true,
      escalationReason: 'Mobil berhenti di dekat apex T1 dan butuh alat berat evakuasi di S1.',
    },
  ],
  2: [
    {
      formId: 's2_highspeed_spin',
      sector: 2,
      label: 'Melintir di Area Run-Off S2',
      zoneName: 'Tikungan Teknis & Esses Cepat S2',
      offLine: true,
      defaultFlag: 'yellow',
      debrisDelta: 10,
      canEscalateToSc: false,
      escalationReason: 'Mobil gagal menyalakan ulang mesin di run-off Esses S2.',
    },
    {
      formId: 's2_barrier_brush',
      sector: 2,
      label: 'Senggol Pagar Esses S2',
      zoneName: 'Tikungan Teknis & Esses Cepat S2',
      offLine: false,
      defaultFlag: 'double_yellow',
      debrisDelta: 30,
      canEscalateToSc: true,
      escalationReason: 'Panel pagar pembatas Esses S2 bergeser dan perlu perbaikan marshal.',
    },
    {
      formId: 's2_blind_apex_stall',
      sector: 2,
      label: 'Mobil Mogok di Blind Apex S2',
      zoneName: 'Tikungan Teknis & Esses Cepat S2',
      offLine: false,
      defaultFlag: 'vsc',
      debrisDelta: 32,
      canEscalateToSc: true,
      escalationReason: 'Evakuasi mobil mogok di blind apex S2 terlalu berbahaya tanpa Safety Car.',
    },
  ],
  3: [
    {
      formId: 's3_final_corner_wide',
      sector: 3,
      label: 'Melebar ke Kerb Akhir S3',
      zoneName: 'Chicane Akhir & Jalur Masuk Pit S3',
      offLine: true,
      defaultFlag: 'yellow',
      debrisDelta: 12,
      canEscalateToSc: false,
      escalationReason: 'Kerikil terbawa penuh ke racing line tikungan akhir S3.',
    },
    {
      formId: 's3_pit_entry_spin',
      sector: 3,
      label: 'Spin Dekat Jalur Masuk Pit S3',
      zoneName: 'Chicane Akhir & Jalur Masuk Pit S3',
      offLine: false,
      defaultFlag: 'double_yellow',
      debrisDelta: 26,
      canEscalateToSc: true,
      escalationReason: 'Posisi mobil memblokir jalur masuk pit lane S3 sehingga butuh netralisasi penuh.',
    },
    {
      formId: 's3_straight_oil_smoke',
      sector: 3,
      label: 'Asap & Ceceran Oli Trek Lurus S3',
      zoneName: 'Chicane Akhir & Jalur Masuk Pit S3',
      offLine: false,
      defaultFlag: 'vsc',
      debrisDelta: 34,
      canEscalateToSc: true,
      escalationReason: 'Ceceran oli di zona pengereman akhir S3 memicu cengkeraman nol dan butuh Safety Car.',
    },
  ],
};

function normalizeSectorNumber(sector) {
  const num = Number(sector);
  if (num === 1 || num === 2 || num === 3) return num;
  return 2;
}

export function pickSectorIncidentForm(
  sector,
  { incidentType = 'sector_incident' } = {},
  rng = Math.random
) {
  const sec = normalizeSectorNumber(sector);
  const forms = SECTOR_INCIDENT_FORMS[sec] || SECTOR_INCIDENT_FORMS[1];

  if (incidentType === 'mechanical_blowout') {
    const preferred = forms.find((f) => f.defaultFlag === 'vsc') || forms[forms.length - 1];
    return { ...preferred };
  }
  if (incidentType === 'tyre_puncture') {
    const preferred = forms.find((f) => f.defaultFlag === 'double_yellow') || forms[1];
    return { ...preferred };
  }
  if (incidentType === 'heavy_crash' || incidentType === 'lap1_chaos') {
    const preferred =
      forms.find((f) => f.canEscalateToSc && f.defaultFlag === 'vsc') || forms[forms.length - 1];
    return { ...preferred };
  }
  if (incidentType === 'teammate_clash') {
    const preferred = forms.find((f) => f.offLine) || forms[0];
    return { ...preferred };
  }
  if (incidentType === 'collision') {
    const idx = rng() < 0.45 ? 1 : 2;
    return { ...(forms[idx] || forms[forms.length - 1]) };
  }

  const pickIdx = Math.min(forms.length - 1, Math.max(0, Math.floor(rng() * forms.length)));
  return { ...forms[pickIdx] };
}

export function getSectorFlagLabel(decisionKey, sector = 1) {
  const sec = normalizeSectorNumber(sector);
  if (decisionKey === 'deploy_double_yellow_sector') {
    return `Double Yellow (Sector ${sec})`;
  }
  return `Yellow Flag (Sector ${sec})`;
}

export function createSubLapVscPlan({
  lapDuration = 74,
  incident = null,
  sector = null,
  trackCondition = 'Dry',
  debrisPct = 0,
  lap = 1,
  totalLaps = 15,
  rng = Math.random,
} = {}) {
  const safeLapDur = Math.max(30, Number(lapDuration) || 74);
  const vscTargetSec = clamp(
    Math.round(safeLapDur * (0.38 + rng() * 0.3)),
    18,
    Math.max(20, safeLapDur - 12)
  );

  const isCleanDryManual = !incident && debrisPct < 20 && trackCondition === 'Dry';
  let escalationChance = 0.3;
  if (isCleanDryManual) {
    escalationChance = 0;
  } else if (incident?.canEscalateToSc || trackCondition === 'Wet' || debrisPct >= 45) {
    escalationChance = 0.5;
  }

  let escalationPlan = null;
  if (escalationChance > 0 && rng() < escalationChance) {
    const resolvedSector = normalizeSectorNumber(sector ?? incident?.sector ?? 2);
    const triggerAtSec = clamp(
      Math.round(vscTargetSec * (0.42 + rng() * 0.28)),
      10,
      Math.max(12, vscTargetSec - 6)
    );
    const lateOrWetBonus = trackCondition === 'Wet' || lap >= totalLaps - 3 ? 2 : 0;
    const excitementBoost = clamp(8 + Math.round(rng() * 2) + lateOrWetBonus, 8, 12);
    const reason =
      incident?.escalationReason ||
      (trackCondition === 'Wet'
        ? `Genangan air & visibilitas memburuk di Sektor ${resolvedSector} saat evakuasi berlangsung.`
        : `Marshal melaporkan kerusakan lebih parah di Sektor ${resolvedSector} — alat berat wajib masuk lintasan.`);
    escalationPlan = {
      triggerAtSec,
      sector: resolvedSector,
      reason,
      excitementBoost,
    };
  }

  return {
    vscElapsedSec: 0,
    vscTargetSec,
    vscEndingSoon: false,
    escalationPlan,
  };
}

export function createSectorYellowPlan({
  lapDuration = 74,
  sector = 1,
  isDouble = false,
  rng = Math.random,
} = {}) {
  const safeLapDur = Math.max(30, Number(lapDuration) || 74);
  const ratio = isDouble ? 0.32 + rng() * 0.18 : 0.22 + rng() * 0.16;
  const maxTarget = Math.max(14, safeLapDur - 12);
  const targetSec = clamp(Math.round(safeLapDur * ratio), 10, maxTarget);

  return {
    sector: normalizeSectorNumber(sector),
    isDouble: Boolean(isDouble),
    elapsedSec: 0,
    targetSec,
  };
}

export function advanceCautionTimer(liveRace = {}, { deltaSec = 1 } = {}) {
  const step = Math.max(0, Number(deltaSec) || 0);
  const lap = liveRace.lap || 1;
  const activeFlag = liveRace.safetyCar || 'Green Flag';

  if (activeFlag === 'Virtual Safety Car') {
    const nextElapsed = (liveRace.vscElapsedSec || 0) + step;
    const targetSec =
      liveRace.vscTargetSec > 0
        ? liveRace.vscTargetSec
        : Math.max(18, Math.round((liveRace.lapDuration || 74) * 0.55));
    const plan = liveRace.vscEscalationPlan || null;

    if (plan && nextElapsed >= plan.triggerAtSec) {
      const sector = normalizeSectorNumber(plan.sector ?? liveRace.debrisSector ?? 2);
      const excitementBoost = plan.excitementBoost ?? 9;
      return {
        action: 'escalate_to_sc',
        sector,
        reason: plan.reason,
        excitementBoost,
        radioEntries: [
          {
            lap,
            category: 'SAFETY',
            text: `🚨 Deputy Elena: ESKALASI VSC → SAFETY CAR! Situasi di Sektor ${sector} memburuk — ${plan.reason} Safety Car langsung keluar dari pit lane!`,
          },
          {
            lap,
            category: 'DRAMA',
            text: `📻 Pit Wall: "Safety Car turun mendadak saat VSC! Semua tim berebut panggil pembalap masuk pit — drama balapan memuncak (+${excitementBoost}% Drama)!"`,
          },
        ],
        historyEntry: {
          id: `esc_${Date.now()}_${lap}`,
          lap,
          title: `ESKALASI VSC → SAFETY CAR (Sektor ${sector})`,
          decisionLog: `DEPUTY ELENA: ${plan.reason} Netralisasi dinaikkan dari VSC ke Full Safety Car (+${excitementBoost}% Drama Lintasan).`,
        },
        dramaHighlight: {
          id: `dr_esc_${Date.now()}_${lap}`,
          lap,
          category: 'SAFETY',
          title: `ESKALASI VSC → SC di Sektor ${sector}!`,
          detail: plan.reason,
        },
      };
    }

    if (nextElapsed >= targetSec) {
      const sector = normalizeSectorNumber(
        liveRace.debrisSector ?? liveRace.activeSectorIncident?.sector ?? 2
      );
      const durationSec = Math.round(nextElapsed);
      return {
        action: 'end_vsc_to_green',
        durationSec,
        sector,
        radioEntries: [
          {
            lap,
            category: 'DEPUTY',
            text: `Deputy Elena: VSC selesai dalam ${durationSec}s (<1 lap)! Jalur Sektor ${sector} bersih — Green Flag kembali berkibar!`,
          },
        ],
        historyEntry: {
          id: `vsc_end_${Date.now()}_${lap}`,
          lap,
          title: `VSC BERAKHIR (${durationSec}s • <1 Lap)`,
          decisionLog: `DEPUTY ELENA: Marshal menyelesaikan evakuasi di Sektor ${sector} hanya dalam ${durationSec} detik. Balapan kembali ke Green Flag.`,
        },
      };
    }

    if (!liveRace.vscEndingSoon && targetSec - nextElapsed <= 8 && targetSec > 10) {
      return {
        action: 'vsc_ending_soon',
        vscElapsedSec: nextElapsed,
        radioEntries: [
          {
            lap,
            category: 'SAFETY',
            text: 'Deputy Elena: VSC ENDING! Marshal keluar dari lintasan — seluruh pembalap bersiap kembali ke Green Flag!',
          },
        ],
      };
    }

    return {
      action: 'tick_vsc',
      vscElapsedSec: nextElapsed,
    };
  }

  if (
    typeof activeFlag === 'string' &&
    (activeFlag.startsWith('Yellow Flag') || activeFlag.startsWith('Double Yellow')) &&
    liveRace.sectorYellowTimer
  ) {
    const timer = liveRace.sectorYellowTimer;
    const nextElapsed = (timer.elapsedSec || 0) + step;
    if (nextElapsed >= timer.targetSec) {
      const sector = normalizeSectorNumber(timer.sector);
      const flagLabel = timer.isDouble ? 'Double Yellow' : 'Yellow Flag';
      return {
        action: 'end_sector_yellow_to_green',
        sector,
        isDouble: Boolean(timer.isDouble),
        radioEntries: [
          {
            lap,
            category: 'DEPUTY',
            text: `Deputy Elena: ${flagLabel} Sektor ${sector} dicabut — lintasan kembali aman (Green Flag)!`,
          },
        ],
      };
    }
    return {
      action: 'tick_sector_yellow',
      sectorYellowTimer: {
        ...timer,
        elapsedSec: nextElapsed,
      },
    };
  }

  return { action: 'none' };
}

export function buildIncidentBriefing(incident = {}, context = {}) {
  const { trackCondition = 'Dry', lap = 1, totalLaps = 15 } = context;
  const type = incident.type || 'collision';
  const isWet = trackCondition === 'Wet';
  const hasSectorMeta =
    (incident.sector !== undefined && incident.sector !== null) ||
    Boolean(incident.sectorFormLabel);
  const sector = normalizeSectorNumber(incident.sector ?? 2);
  const sectorSuffix = hasSectorMeta
    ? ` di Sektor ${sector}${incident.sectorFormLabel ? ` (${incident.sectorFormLabel})` : ''}`
    : '';

  if (type === 'sector_incident') {
    const formLabel = incident.sectorFormLabel || `Insiden Sektor ${sector}`;
    const zoneLabel = incident.sectorZone || `Sektor ${sector}`;
    let recommendedDecision = 'deploy_vsc';
    if (isWet && (incident.canEscalateToSc || (incident.hazardLevel ?? 1) >= 2)) {
      recommendedDecision = 'deploy_sc';
    } else if (incident.offLine && !isWet) {
      recommendedDecision = 'deploy_yellow_sector';
    } else if (incident.defaultFlag === 'double_yellow' && !isWet) {
      recommendedDecision = 'deploy_double_yellow_sector';
    }

    return {
      speaker: 'Deputy Elena Vance',
      role: 'Deputy Race Director',
      question: `Chief! Laporan marshal di Sektor ${sector} (${zoneLabel}): ${formLabel} melibatkan ${incident.involved?.[0] || 'pembalap'} pada Lap ${lap}/${totalLaps}. Mau cukup Yellow Flag Sektor ${sector}, Double Yellow Sektor ${sector}, VSC singkat (<1 lap), atau langsung SC?`,
      crewOpinions: [
        {
          speaker: 'Marco Bellini',
          role: 'Chief Track Marshal',
          tone: incident.canEscalateToSc ? 'warn' : 'info',
          text: incident.canEscalateToSc
            ? `Posisi insiden di Sektor ${sector} sensitif dan rawan eskalasi. Jika kita mulai dari VSC singkat (<1 lap), bersiaplah bila marshal meminta naik ke Safety Car.`
            : `Insiden berada di luar racing line utama Sektor ${sector}. Yellow Flag lokal Sektor ${sector} sudah memadai tanpa menahan seluruh grid.`,
        },
        {
          speaker: 'Hendrik Van Der Berg',
          role: 'Chief Steward',
          tone: 'info',
          text: 'Penanganan per sektor menjaga ritme balapan tetap sengit. VSC singkat (<1 lap) hanya dipakai jika marshal wajib masuk ke racing line.',
        },
      ],
      recommendedDecision,
      options: [
        {
          key: 'deploy_yellow_sector',
          label: `Yellow Flag (Sektor ${sector})`,
          sublabel: `Bendera kuning lokal di Sektor ${sector} — ritme balap tetap mengalir`,
          variant: 'warning',
        },
        {
          key: 'deploy_double_yellow_sector',
          label: `Double Yellow (Sektor ${sector})`,
          sublabel: `Marshal siap bekerja di tepi trek Sektor ${sector} dengan perlambatan lokal`,
          variant: 'warning',
        },
        {
          key: 'deploy_vsc',
          label: 'Virtual Safety Car (VSC <1 Lap)',
          sublabel: 'Netralisasi singkat di bawah 1 lap (berpotensi naik ke SC bila memburuk)',
          variant: 'warning',
        },
        {
          key: 'deploy_sc',
          label: 'Full Safety Car (SC)',
          sublabel: 'Kumpulkan seluruh mobil dalam konvoi aman selama evakuasi berat',
          variant: 'warning',
        },
        {
          key: 'no_action',
          label: 'Tetap Green Flag (Berisiko)',
          sublabel: `Biarkan balapan berjalan — risiko serpihan meningkat di Sektor ${sector}`,
          variant: 'outline',
        },
      ],
    };
  }

  if (type === 'lap1_chaos') {
    const severe = (incident.hazardLevel ?? 3) >= 3 || isWet;
    const recommendedDecision = severe ? 'deploy_sc' : 'deploy_vsc';
    return {
      speaker: 'Deputy Elena Vance',
      role: 'Deputy Race Director',
      question: `Chief! Kekacauan Tikungan 1 Lap ${lap}: ${incident.involved?.join(', ') || 'beberapa mobil'} terlibat benturan beruntun saat start! Banyak serpihan karbon di zona pengereman — turun SC, VSC, atau langsung All Red?`,
      crewOpinions: [
        {
          speaker: 'Marco Bellini',
          role: 'Chief Track Marshal',
          tone: 'warn',
          text: '30 mobil menumpuk di belakang insiden Lap 1. Full Safety Car atau Red Flag sangat disarankan bila pembatas dan puing menutup racing line.',
        },
        {
          speaker: 'Hendrik Van Der Berg',
          role: 'Chief Steward',
          tone: 'info',
          text: 'Insiden Lap 1 lazimnya diselidiki setelah lintasan diamankan. Prioritas utama sekarang adalah menetralisir grid sebelum rombongan kembali melewati T1.',
        },
      ],
      recommendedDecision,
      options: [
        {
          key: 'deploy_sc',
          label: 'Full Safety Car (SC)',
          sublabel: 'Kumpulkan seluruh 30 mobil dalam konvoi aman selama evakuasi T1',
          variant: 'warning',
        },
        {
          key: 'deploy_red_flag',
          label: 'All Red (Red Flag)',
          sublabel: 'Hentikan lomba & bersihkan puing total untuk Standing Restart baru',
          variant: 'danger',
        },
        {
          key: 'deploy_vsc',
          label: 'Virtual Safety Car (VSC)',
          sublabel: 'Marshal bergerak cepat menyapu sisi trek tanpa menghentikan jarak grid',
          variant: 'warning',
        },
        {
          key: 'no_action',
          label: 'Tetap Green Flag (Berisiko)',
          sublabel: 'Biarkan balapan berjalan — risiko tabrakan sekunder sangat tinggi',
          variant: 'outline',
        },
      ],
    };
  }

  if (type === 'heavy_crash') {
    const severe = (incident.hazardLevel ?? 3) >= 3;
    const recommendedDecision = severe ? 'deploy_red_flag' : 'deploy_sc';
    return {
      speaker: 'Deputy Elena Vance',
      role: 'Deputy Race Director',
      question: `ALARM MERAH, Chief! ${incident.involved?.[0] || 'Pembalap'} menghantam pagar pembatas dengan keras di Lap ${lap}/${totalLaps} (${incident.teamName || 'Tim'}). Pembalap selamat, namun barrier TechPro rusak dan puing menutup trek!`,
      crewOpinions: [
        {
          speaker: 'Marco Bellini',
          role: 'Chief Track Marshal',
          tone: 'warn',
          text: severe
            ? 'Pagar pembatas harus diperbaiki dengan derek berat. Mengibarkan Red Flag adalah langkah paling aman.'
            : 'Mobil berhenti di zona run-off dan puing tersebar. Full Safety Car wajib diterjunkan agar alat berat bisa masuk.',
        },
        {
          speaker: 'Hendrik Van Der Berg',
          role: 'Chief Steward',
          tone: 'info',
          text: 'Bila ada pihak yang mendorong keluar lintasan dengan sengaja, kita juga bisa menjatuhkan Black Flag (DSQ) atau penalti berat setelah evakuasi.',
        },
      ],
      recommendedDecision,
      options: [
        {
          key: 'deploy_red_flag',
          label: 'All Red (Red Flag)',
          sublabel: 'Hentikan sesi untuk perbaikan pembatas & pembersihan total lintasan',
          variant: 'danger',
        },
        {
          key: 'deploy_sc',
          label: 'Full Safety Car (SC)',
          sublabel: 'Kendalikan kecepatan seluruh mobil selagi mobil derek mengevakuasi rongsokan',
          variant: 'warning',
        },
        {
          key: 'deploy_vsc',
          label: 'Virtual Safety Car (VSC)',
          sublabel: 'Evakuasi cepat dengan delta kecepatan (berisiko bila barrier rusak)',
          variant: 'warning',
        },
        {
          key: 'disqualify_black_flag',
          label: 'Black Flag — Diskualifikasi Pemicu',
          sublabel: 'Diskualifikasi langsung pembalap pemicu manuver berbahaya',
          variant: 'danger',
        },
      ],
    };
  }

  if (type === 'teammate_clash') {
    let recommendedDecision = (incident.hazardLevel ?? 0) > 0 ? 'deploy_vsc' : 'time_penalty_5s';
    if (!isWet && (incident.hazardLevel ?? 0) > 0) {
      if (incident.offLine) recommendedDecision = 'deploy_yellow_sector';
      else if (incident.defaultFlag === 'double_yellow') recommendedDecision = 'deploy_double_yellow_sector';
    }
    return {
      speaker: 'Deputy Elena Vance',
      role: 'Deputy Race Director',
      question: `DRAMA PADDOCK! Rekan setim di ${incident.teamName || 'tim'} — ${incident.involved?.[0] || 'Pembalap 1'} dan ${incident.involved?.[1] || 'Pembalap 2'} — saling senggol akibat menolak team orders${sectorSuffix} di Lap ${lap}! Bagaimana sikap Stewards?`,
      crewOpinions: [
        {
          speaker: 'Hendrik Van Der Berg',
          role: 'Chief Steward',
          tone: 'warn',
          text: 'Perang saudara antar rekan setim kerap berujung manuver nekat. Penalti +5 detik atau bendera Hitam-Putih mengirim pesan tegas tanpa merugikan tim lain.',
        },
        {
          speaker: 'Marco Bellini',
          role: 'Chief Track Marshal',
          tone: 'info',
          text: hasSectorMeta
            ? `Ada serpihan endplate di ${incident.sectorFormLabel || `Sektor ${sector}`}. Yellow Flag lokal Sektor ${sector} atau VSC singkat (<1 lap) sudah cukup.`
            : 'Ada sedikit serpihan endplate di pinggir apex, namun dapat diatasi dengan VSC singkat bila diperlukan.',
        },
      ],
      recommendedDecision,
      options: [
        {
          key: 'time_penalty_5s',
          label: 'Penalti +5 Detik',
          sublabel: 'Hukum pembalap yang memaksakan manuver terhadap rekan setimnya',
          variant: 'warning',
        },
        {
          key: 'black_and_white_flag',
          label: 'Black & White Flag (Peringatan Resmi)',
          sublabel: 'Peringatan terakhir keras sebelum penalti berat dijatuhkan',
          variant: 'outline',
        },
        {
          key: 'fine_team_250k',
          label: 'Denda Tim $250,000',
          sublabel: 'Tegur manajemen pit wall karena gagal mengendalikan pembalapnya',
          variant: 'finance',
        },
        {
          key: 'deploy_yellow_sector',
          label: `Yellow Flag (Sektor ${sector})`,
          sublabel: `Bendera kuning lokal di Sektor ${sector} tanpa mengganggu sektor lain`,
          variant: 'warning',
        },
        {
          key: 'deploy_double_yellow_sector',
          label: `Double Yellow (Sektor ${sector})`,
          sublabel: `Perlambatan ketat di Sektor ${sector} untuk sapu endplate`,
          variant: 'warning',
        },
        {
          key: 'deploy_vsc',
          label: 'Aktifkan VSC (<1 Lap)',
          sublabel: 'Prioritaskan keselamatan lintasan singkat sambil tim bereskan internal',
          variant: 'warning',
        },
        {
          key: 'no_action',
          label: 'Biarkan Mereka Bertarung (Let Them Race)',
          sublabel: 'Anggap insiden balap murni — antusiasme penonton melonjak',
          variant: 'success',
        },
      ],
    };
  }

  if (type === 'mechanical_blowout') {
    let recommendedDecision = 'deploy_vsc';
    if (!isWet && incident.offLine) {
      recommendedDecision = 'deploy_yellow_sector';
    } else if (!isWet && incident.defaultFlag === 'double_yellow') {
      recommendedDecision = 'deploy_double_yellow_sector';
    }
    return {
      speaker: 'Deputy Elena Vance',
      role: 'Deputy Race Director',
      question: `Chief, mobil ${incident.involved?.[0] || 'pembalap'} (${incident.teamName || 'tim'}) mengalami ${incident.failureReason || 'kerusakan mesin parah'}${sectorSuffix} di Lap ${lap} dan berhenti di pinggir trek dengan asap tebal! Turunkan Yellow S${sector}, Double Yellow S${sector}, VSC (<1 lap), atau SC?`,
      crewOpinions: [
        {
          speaker: 'Marco Bellini',
          role: 'Chief Track Marshal',
          tone: 'warn',
          text: incident.canEscalateToSc
            ? `Mobil berhenti di area sensitif Sektor ${sector}${incident.sectorFormLabel ? ` (${incident.sectorFormLabel})` : ''}. VSC singkat (<1 lap) berpotensi naik ke SC jika derek berat diperlukan.`
            : `Mobil mogok di dekat jalur cepat Sektor ${sector}. Yellow Flag lokal atau VSC singkat ideal agar marshal mendorong mobil keluar dengan aman.`,
        },
      ],
      recommendedDecision,
      options: [
        {
          key: 'deploy_yellow_sector',
          label: `Yellow Flag (Sektor ${sector})`,
          sublabel: `Bendera kuning lokal di Sektor ${sector} untuk mobil menepi`,
          variant: 'warning',
        },
        {
          key: 'deploy_double_yellow_sector',
          label: `Double Yellow (Sektor ${sector})`,
          sublabel: `Perlambatan lokal ketat di Sektor ${sector} saat marshal dorong mobil`,
          variant: 'warning',
        },
        {
          key: 'deploy_vsc',
          label: 'Virtual Safety Car (VSC <1 Lap)',
          sublabel: 'Amankan sektor singkat (bisa eskalasi ke SC bila evakuasi rumit)',
          variant: 'warning',
        },
        {
          key: 'deploy_sc',
          label: 'Full Safety Car (SC)',
          sublabel: 'Netralisasi penuh bila lokasi berhenti terlalu dekat racing line',
          variant: 'warning',
        },
        {
          key: 'no_action',
          label: 'Lanjut Green Flag (Berisiko)',
          sublabel: 'Biarkan balapan mengalir tanpa menahan ritme pemimpin lomba',
          variant: 'outline',
        },
      ],
    };
  }

  if (type === 'tyre_puncture') {
    let recommendedDecision = 'deploy_vsc';
    if (!isWet && incident.offLine) {
      recommendedDecision = 'deploy_yellow_sector';
    } else if (!isWet && incident.defaultFlag === 'double_yellow') {
      recommendedDecision = 'deploy_double_yellow_sector';
    }
    return {
      speaker: 'Deputy Elena Vance',
      role: 'Deputy Race Director',
      question: `Chief, ban ${incident.involved?.[0] || 'pembalap'} (${incident.teamName || 'tim'}) meledak${sectorSuffix} pada Lap ${lap}! Mobil meluncur lambat ke pit dengan karet ban terkelupas di lintasan.`,
      crewOpinions: [
        {
          speaker: 'Marco Bellini',
          role: 'Chief Track Marshal',
          tone: 'warn',
          text: incident.canEscalateToSc
            ? `Potongan ban di Sektor ${sector} bisa merusak lantai mobil lain. Double Yellow S${sector} atau VSC singkat (<1 lap) sangat disarankan; waspadai eskalasi ke SC.`
            : 'Potongan ban karet di racing line bisa merusak lantai mobil lain. Yellow lokal atau VSC singkat sangat disarankan untuk pembersihan.',
        },
      ],
      recommendedDecision,
      options: [
        {
          key: 'deploy_yellow_sector',
          label: `Yellow Flag (Sektor ${sector})`,
          sublabel: `Bendera kuning lokal di Sektor ${sector} saat marshal memantau serpihan`,
          variant: 'warning',
        },
        {
          key: 'deploy_double_yellow_sector',
          label: `Double Yellow (Sektor ${sector})`,
          sublabel: `Sapu cepat serpihan karet di Sektor ${sector} tanpa VSC penuh`,
          variant: 'warning',
        },
        {
          key: 'deploy_vsc',
          label: 'Virtual Safety Car (VSC <1 Lap)',
          sublabel: 'Sapu serpihan ban dari racing line secara singkat (<1 lap)',
          variant: 'warning',
        },
        {
          key: 'deploy_sc',
          label: 'Full Safety Car (SC)',
          sublabel: 'Rapatkan barisan selama pembersihan karet menyeluruh',
          variant: 'warning',
        },
        {
          key: 'no_action',
          label: 'Tetap Green Flag',
          sublabel: 'Serpihan di luar racing line utama — biarkan duel berlanjut',
          variant: 'outline',
        },
      ],
    };
  }

  if (type === 'pit_disaster') {
    return {
      speaker: 'Deputy Elena Vance',
      role: 'Deputy Race Director',
      question: `Chief, insiden di pit box ${incident.teamName || 'tim'} melibatkan ${incident.involved?.[0] || 'pembalap'} pada Lap ${lap}! Wheel gun macet memicu kekacauan dan hampir menyenggol kru di pit lane.`,
      crewOpinions: [
        {
          speaker: 'Hendrik Van Der Berg',
          role: 'Chief Steward',
          tone: 'warn',
          text: 'Keselamatan kru pit adalah prioritas FIA. Denda $250,000 adalah standar tegas, atau penalti Drive-Through bila terbukti membahayakan kru lain.',
        },
      ],
      recommendedDecision: 'fine_team_250k',
      options: [
        {
          key: 'fine_team_250k',
          label: 'Denda Tim $250,000',
          sublabel: 'Sanksi pelanggaran prosedur pit-lane ke kas liga',
          variant: 'finance',
        },
        {
          key: 'drive_through',
          label: 'Penalti Drive-Through (+15 Detik)',
          sublabel: 'Hukuman waktu berat atas pelanggaran keselamatan pit lane',
          variant: 'danger',
        },
        {
          key: 'black_and_white_flag',
          label: 'Black & White Flag (Peringatan)',
          sublabel: 'Peringatan resmi keselamatan pit bagi kru dan pembalap',
          variant: 'outline',
        },
        {
          key: 'no_action',
          label: 'No Further Action',
          sublabel: 'Tidak ada kru terluka — cukup catatan teknis',
          variant: 'outline',
        },
      ],
    };
  }

  if (type === 'collision') {
    let recommendedDecision = isWet ? 'deploy_sc' : 'deploy_vsc';
    if (!isWet && incident.offLine) {
      recommendedDecision = 'deploy_yellow_sector';
    } else if (!isWet && incident.defaultFlag === 'double_yellow') {
      recommendedDecision = 'deploy_double_yellow_sector';
    }
    return {
      speaker: 'Deputy Elena Vance',
      role: 'Deputy Race Director',
      question: `Chief, ada crash antara ${incident.involved?.[0] || 'pembalap'} dan ${incident.involved?.[1] || 'lawannya'}${sectorSuffix} di Lap ${lap}/${totalLaps} serta puing berserakan di lintasan — kita turunkan SC, VSC, atau langsung All Red (Red Flag)?`,
      crewOpinions: [
        {
          speaker: 'Marco Bellini',
          role: 'Chief Track Marshal',
          tone: 'warn',
          text: isWet
            ? 'Aspal sangat licin dan puing di zona pengereman berbahaya. Saran saya turunkan Full Safety Car agar marshal aman membersihkan lintasan.'
            : incident.canEscalateToSc
            ? `Ada serpihan sayap depan di racing line Sektor ${sector}. Kita bisa mulai dari VSC singkat (<1 lap) atau Double Yellow S${sector}, tapi waspadai potensi eskalasi ke Safety Car!`
            : 'Ada serpihan sayap depan di racing line. VSC sudah cukup untuk marshal menyapu puing tanpa membuang banyak lap.',
        },
        {
          speaker: 'Hendrik Van Der Berg',
          role: 'Chief Steward',
          tone: 'info',
          text: 'Bila tidak ada netralisasi sama sekali, mobil di belakang berisiko menghantam puing. Jika ingin balapan tetap mengalir, minimal Yellow Flag lokal atau VSC aman.',
        },
      ],
      recommendedDecision,
      options: [
        {
          key: 'deploy_yellow_sector',
          label: `Yellow Flag (Sektor ${sector})`,
          sublabel: `Bendera kuning lokal di Sektor ${sector} untuk insiden pinggir trek`,
          variant: 'warning',
        },
        {
          key: 'deploy_double_yellow_sector',
          label: `Double Yellow (Sektor ${sector})`,
          sublabel: `Perlambatan ketat khusus Sektor ${sector} saat marshal sapu puing`,
          variant: 'warning',
        },
        {
          key: 'deploy_vsc',
          label: 'Virtual Safety Car (VSC <1 Lap)',
          sublabel: 'Marshal sapu puing singkat (<1 lap) — bisa naik jadi SC bila memburuk',
          variant: 'warning',
        },
        {
          key: 'deploy_sc',
          label: 'Full Safety Car (SC)',
          sublabel: 'Mobil pemandu turun, barisan merapat aman selama evakuasi',
          variant: 'warning',
        },
        {
          key: 'deploy_red_flag',
          label: 'All Red (Red Flag)',
          sublabel: 'Hentikan sesi sementara, semua mobil masuk pit lane',
          variant: 'danger',
        },
        {
          key: 'time_penalty_5s',
          label: 'Penalti +5 Detik (Tanpa SC)',
          sublabel: 'Hukum pemicu benturan sambil membiarkan Green Flag',
          variant: 'outline',
        },
        {
          key: 'drive_through',
          label: 'Drive-Through (+15 Detik)',
          sublabel: 'Hukuman keras bagi penyebab tabrakan sembrono',
          variant: 'danger',
        },
        {
          key: 'no_action',
          label: 'Tetap Green Flag (Beresiko)',
          sublabel: 'Insiden balap normal — risiko puing di lintasan masih aktif',
          variant: 'outline',
        },
      ],
    };
  }

  if (type === 'heavy_rain') {
    const recommendedDecision = lap >= totalLaps - 2 ? 'deploy_vsc' : 'no_action';
    return {
      speaker: 'Deputy Elena Vance',
      role: 'Deputy Race Director',
      question: `Chief, hujan deras mulai mengguyur sirkuit pada Lap ${lap}/${totalLaps}! Mau biarkan tim bertarung memakai ban Wet, aktifkan VSC/SC, atau langsung All Red?`,
      crewOpinions: [
        {
          speaker: 'Marco Bellini',
          role: 'Chief Track Marshal',
          tone: 'info',
          text: 'Genangan air mulai terbentuk, namun visibilitas masih dapat dikendalikan dengan ban Wet. Kebanyakan tim siap masuk pit lap ini.',
        },
        {
          speaker: 'Hendrik Van Der Berg',
          role: 'Chief Steward',
          tone: 'warn',
          text: 'Penonton suka melihat drama pergantian ban hujan di bawah Green Flag, kecuali kalau situasi dirasa terlalu berisiko.',
        },
      ],
      recommendedDecision,
      options: [
        {
          key: 'no_action',
          label: 'Biarkan Green Flag (Duel Ban Wet)',
          sublabel: 'Tim bebas adu strategi pit ke ban hujan secara alami',
          variant: 'success',
        },
        {
          key: 'deploy_vsc',
          label: 'Aktifkan VSC (Jaga Jarak Aman)',
          sublabel: 'Kurangi kecepatan mobil selagi grid beralih ke ban Wet',
          variant: 'warning',
        },
        {
          key: 'deploy_sc',
          label: 'Turunkan Safety Car (SC)',
          sublabel: 'Konvoi aman sampai mayoritas mobil mengganti ban hujan',
          variant: 'warning',
        },
        {
          key: 'deploy_red_flag',
          label: 'All Red (Tangguhkan Sesi)',
          sublabel: 'Hentikan balapan di pit lane hingga badai mereda',
          variant: 'danger',
        },
      ],
    };
  }

  if (type === 'unsafe_release') {
    return {
      speaker: 'Deputy Elena Vance',
      role: 'Deputy Race Director',
      question: `Chief, kru pit ${incident.teamName || 'tim'} melepas ${incident.involved?.[0] || 'pembalap'} terlalu mepet di fast-lane pit. Mau kita jatuhkan denda tim $250,000, penalti waktu, atau No Further Action?`,
      crewOpinions: [
        {
          speaker: 'Hendrik Van Der Berg',
          role: 'Chief Steward',
          tone: 'info',
          text: 'Preseden regulasi memprioritaskan denda tim $250,000 karena kesalahan berasal dari sinyal rilis kru pit, bukan manuver pembalap.',
        },
      ],
      recommendedDecision: 'fine_team_250k',
      options: [
        {
          key: 'fine_team_250k',
          label: 'Denda Tim $250,000',
          sublabel: 'Sanksi finansial resmi disetor ke kas liga tanpa merusak duel trek',
          variant: 'finance',
        },
        {
          key: 'time_penalty_5s',
          label: 'Penalti +5 Detik',
          sublabel: 'Tambahkan 5 detik ke total waktu pembalap bersangkutan',
          variant: 'warning',
        },
        {
          key: 'stop_go_10s',
          label: 'Penalti 10s Stop & Go',
          sublabel: 'Hukuman waktu berat untuk pelanggaran keselamatan pit lane',
          variant: 'danger',
        },
        {
          key: 'no_action',
          label: 'No Further Action',
          sublabel: 'Berikan peringatan lisan saja kepada tim',
          variant: 'outline',
        },
      ],
    };
  }

  // Default: track_limits
  return {
    speaker: 'Deputy Elena Vance',
    role: 'Deputy Race Director',
    question: `Chief, sensor mendeteksi ${incident.involved?.[0] || 'pembalap'} melewati batas lintasan berulang kali di Lap ${lap}. Jatuhkan penalti +5 detik atau biarkan tetap balapan?`,
    crewOpinions: [
      {
        speaker: 'Hendrik Van Der Berg',
        role: 'Chief Steward',
        tone: 'info',
        text: 'Catatan 3 kali pelanggaran berturut-turut sudah melewati batas peringatan. Penalti +5 detik adalah putusan paling adil dan konsisten.',
      },
    ],
    recommendedDecision: 'time_penalty_5s',
    options: [
      {
        key: 'time_penalty_5s',
        label: 'Penalti +5 Detik',
        sublabel: 'Standar resmi pelanggaran track limits berulang',
        variant: 'warning',
      },
      {
        key: 'no_action',
        label: 'Peringatan / No Action',
        sublabel: 'Biarkan balapan berjalan tanpa perubahan selisih waktu',
        variant: 'outline',
      },
      {
        key: 'stop_go_10s',
        label: 'Penalti 10s Stop & Go',
        sublabel: 'Sanksi keras untuk efek jera langsung di klasemen live',
        variant: 'danger',
      },
      {
        key: 'black_and_white_flag',
        label: 'Black & White Flag (Peringatan Akhir)',
        sublabel: 'Tampilkan bendera peringatan resmi untuk batas lintasan',
        variant: 'outline',
      },
    ],
  };
}

/**
 * Pick Deputy Assistant's automatic decision in Relaxed Watch Mode or when delegated.
 */
export function pickAssistantAutoDecision(incident = {}, context = {}) {
  const { trackCondition = 'Dry' } = context;
  const type = incident.type || 'collision';
  const isWet = trackCondition === 'Wet';
  const sector = normalizeSectorNumber(incident.sector ?? 2);

  if (type === 'sector_incident') {
    const formLabel = incident.sectorFormLabel || `insiden Sektor ${sector}`;
    if (isWet && (incident.canEscalateToSc || (incident.hazardLevel ?? 1) >= 2)) {
      return {
        decisionKey: 'deploy_sc',
        sector,
        flagStatus: 'Safety Car',
        radioMessage: `Deputy Elena: ${formLabel} di lintasan basah! Saya langsung terjunkan Full Safety Car demi keamanan Sektor ${sector}.`,
      };
    }
    if (incident.offLine && !isWet) {
      const flagStatus = getSectorFlagLabel('deploy_yellow_sector', sector);
      return {
        decisionKey: 'deploy_yellow_sector',
        sector,
        flagStatus,
        radioMessage: `Deputy Elena: ${formLabel} di luar racing line — saya kibarkan ${flagStatus} agar balapan tetap mengalir!`,
      };
    }
    if (incident.defaultFlag === 'double_yellow' && !isWet) {
      const flagStatus = getSectorFlagLabel('deploy_double_yellow_sector', sector);
      return {
        decisionKey: 'deploy_double_yellow_sector',
        sector,
        flagStatus,
        radioMessage: `Deputy Elena: ${formLabel} butuh penanganan marshal cepat — saya kibarkan ${flagStatus}!`,
      };
    }
    return {
      decisionKey: 'deploy_vsc',
      sector,
      flagStatus: 'Virtual Safety Car',
      radioMessage: `Deputy Elena: ${formLabel} mengganggu jalur cepat Sektor ${sector}! Saya aktifkan VSC singkat (<1 lap) sambil memantau eskalasi.`,
    };
  }

  if (type === 'lap1_chaos') {
    return {
      decisionKey: 'deploy_sc',
      sector,
      flagStatus: 'Safety Car',
      radioMessage:
        'Deputy Elena: Kekacauan Tikungan 1 Lap 1! Saya langsung terjunkan Full Safety Car agar seluruh grid aman.',
    };
  }

  if (type === 'heavy_crash') {
    const decisionKey = (incident.hazardLevel ?? 3) >= 3 ? 'deploy_red_flag' : 'deploy_sc';
    return {
      decisionKey,
      sector,
      flagStatus: decisionKey === 'deploy_red_flag' ? 'Red Flag' : 'Safety Car',
      radioMessage:
        decisionKey === 'deploy_red_flag'
          ? `Deputy Elena: Kecelakaan keras ${incident.involved?.[0] || 'pembalap'} merusak pembatas — Red Flag langsung saya kibarkan!`
          : `Deputy Elena: Kecelakaan berat di lintasan — Full Safety Car keluar untuk evakuasi mobil.`,
    };
  }

  if (type === 'teammate_clash') {
    if ((incident.hazardLevel ?? 0) > 0) {
      if (!isWet && incident.offLine) {
        const flagStatus = getSectorFlagLabel('deploy_yellow_sector', sector);
        return {
          decisionKey: 'deploy_yellow_sector',
          sector,
          flagStatus,
          radioMessage: `Deputy Elena: Rekan setim ${incident.teamName || 'tim'} bersenggolan di tepi Sektor ${sector} — cukup ${flagStatus}!`,
        };
      }
      if (!isWet && incident.defaultFlag === 'double_yellow' && (incident.hazardLevel ?? 1) <= 1) {
        const flagStatus = getSectorFlagLabel('deploy_double_yellow_sector', sector);
        return {
          decisionKey: 'deploy_double_yellow_sector',
          sector,
          flagStatus,
          radioMessage: `Deputy Elena: Rekan setim ${incident.teamName || 'tim'} meninggalkan serpihan di Sektor ${sector} — saya aktifkan ${flagStatus}!`,
        };
      }
      return {
        decisionKey: 'deploy_vsc',
        sector,
        flagStatus: 'Virtual Safety Car',
        radioMessage: `Deputy Elena: Rekan setim ${incident.teamName || 'tim'} bersenggolan! Saya aktifkan VSC singkat (<1 lap) untuk membersihkan serpihan.`,
      };
    }
    return {
      decisionKey: 'time_penalty_5s',
      sector,
      flagStatus: null,
      radioMessage: `Deputy Elena: Benturan internal tim ${incident.teamName || ''} — saya jatuhkan penalti +5 detik kepada pemicunya.`,
    };
  }

  if (type === 'mechanical_blowout') {
    if (!isWet && incident.offLine) {
      const flagStatus = getSectorFlagLabel('deploy_yellow_sector', sector);
      return {
        decisionKey: 'deploy_yellow_sector',
        sector,
        flagStatus,
        radioMessage: `Deputy Elena: Mobil ${incident.involved?.[0] || 'pembalap'} menepi di luar jalur Sektor ${sector} — ${flagStatus} dikibarkan!`,
      };
    }
    if (!isWet && incident.defaultFlag === 'double_yellow' && (incident.hazardLevel ?? 1) <= 1) {
      const flagStatus = getSectorFlagLabel('deploy_double_yellow_sector', sector);
      return {
        decisionKey: 'deploy_double_yellow_sector',
        sector,
        flagStatus,
        radioMessage: `Deputy Elena: Mobil ${incident.involved?.[0] || 'pembalap'} mogok di Sektor ${sector} — ${flagStatus} dikibarkan untuk evakuasi cepat!`,
      };
    }
    return {
      decisionKey: 'deploy_vsc',
      sector,
      flagStatus: 'Virtual Safety Car',
      radioMessage: `Deputy Elena: Mobil ${incident.involved?.[0] || 'pembalap'} mogok di sektor cepat — VSC singkat (<1 lap) diaktifkan untuk evakuasi marshal.`,
    };
  }

  if (type === 'tyre_puncture') {
    if (!isWet && incident.offLine) {
      const flagStatus = getSectorFlagLabel('deploy_yellow_sector', sector);
      return {
        decisionKey: 'deploy_yellow_sector',
        sector,
        flagStatus,
        radioMessage: `Deputy Elena: Ban ${incident.involved?.[0] || 'pembalap'} pecah di tepi Sektor ${sector} — ${flagStatus} diaktifkan!`,
      };
    }
    if (!isWet && incident.defaultFlag === 'double_yellow' && (incident.hazardLevel ?? 1) <= 1) {
      const flagStatus = getSectorFlagLabel('deploy_double_yellow_sector', sector);
      return {
        decisionKey: 'deploy_double_yellow_sector',
        sector,
        flagStatus,
        radioMessage: `Deputy Elena: Ban ${incident.involved?.[0] || 'pembalap'} pecah — ${flagStatus} dikibarkan agar marshal sapu karet di Sektor ${sector}!`,
      };
    }
    return {
      decisionKey: 'deploy_vsc',
      sector,
      flagStatus: 'Virtual Safety Car',
      radioMessage: `Deputy Elena: Ban ${incident.involved?.[0] || 'pembalap'} pecah! VSC singkat (<1 lap) diaktifkan untuk menyapu serpihan karet.`,
    };
  }

  if (type === 'pit_disaster') {
    return {
      decisionKey: 'fine_team_250k',
      sector,
      flagStatus: null,
      radioMessage: `Deputy Elena: Insiden pit lane ${incident.teamName || 'tim'} saya sanksi denda $250,000 demi keselamatan kru.`,
    };
  }

  if (type === 'collision') {
    if (!isWet && incident.offLine) {
      const flagStatus = getSectorFlagLabel('deploy_yellow_sector', sector);
      return {
        decisionKey: 'deploy_yellow_sector',
        sector,
        flagStatus,
        radioMessage: `Deputy Elena: Senggolan di luar racing line Sektor ${sector} — saya kibarkan ${flagStatus} saja!`,
      };
    }
    if (!isWet && incident.defaultFlag === 'double_yellow' && (incident.hazardLevel ?? 1) <= 1) {
      const flagStatus = getSectorFlagLabel('deploy_double_yellow_sector', sector);
      return {
        decisionKey: 'deploy_double_yellow_sector',
        sector,
        flagStatus,
        radioMessage: `Deputy Elena: Serpihan lokal di Sektor ${sector} — ${flagStatus} aktif agar balapan tetap seru!`,
      };
    }
    const decisionKey = isWet ? 'deploy_sc' : 'deploy_vsc';
    return {
      decisionKey,
      sector,
      flagStatus: decisionKey === 'deploy_sc' ? 'Safety Car' : 'Virtual Safety Car',
      radioMessage:
        decisionKey === 'deploy_sc'
          ? `Deputy Elena: Crash di lintasan basah! Saya langsung turunkan Full Safety Car agar kondisi aman, Chief.`
          : `Deputy Elena: Ada senggolan & puing di trek — saya aktifkan VSC singkat (<1 lap) agar marshal menyapu lintasan.`,
    };
  }

  if (type === 'heavy_rain') {
    return {
      decisionKey: 'no_action',
      sector,
      flagStatus: null,
      radioMessage:
        'Deputy Elena: Hujan turun deras, namun trek aman untuk ban Wet — saya biarkan Green Flag agar tim beradu strategi pit!',
    };
  }

  if (type === 'unsafe_release') {
    return {
      decisionKey: 'fine_team_250k',
      sector,
      flagStatus: null,
      radioMessage: `Deputy Elena: Unsafe release ${incident.teamName || 'tim'} saya tindak dengan denda $250,000 agar balapan tetap berjalan lancar.`,
    };
  }

  return {
    decisionKey: 'time_penalty_5s',
    sector,
    flagStatus: null,
    radioMessage: `Deputy Elena: Track limits berulang oleh ${incident.involved?.[0] || 'pembalap'} langsung saya beri penalti +5 detik.`,
  };
}

/**
 * Automatically return from Safety Car / VSC / Sector Yellow to Green Flag in Watch Mode once debris is cleared.
 */
export function shouldAssistantResumeGreenFlag({
  safetyCar = 'Green Flag',
  trackHazardLevel = 0,
  trackCondition = 'Dry',
  lapsUnderCaution = 0,
} = {}) {
  const isSectorYellow =
    typeof safetyCar === 'string' &&
    (safetyCar.startsWith('Yellow Flag') || safetyCar.startsWith('Double Yellow'));
  const isNeutralized =
    safetyCar === 'Safety Car' || safetyCar === 'Virtual Safety Car' || isSectorYellow;
  if (!isNeutralized) return false;
  if (trackHazardLevel > 0) return false;
  if (trackCondition === 'Wet' && !isSectorYellow && lapsUnderCaution < 2) return false;
  return lapsUnderCaution >= 1;
}

/**
 * Determine whether Race Control AI (Mode Santai or Team Principal FIA AI)
 * should automatically resume Green Flag from Safety Car / VSC.
 */
export function shouldControlAutoResumeGreenFlag({
  assistantMode = 'consult',
  isTpRacing = false,
  ...resumeParams
} = {}) {
  if (assistantMode !== 'auto' && !isTpRacing) return false;
  return shouldAssistantResumeGreenFlag(resumeParams);
}

/**
 * Generate crisp live-timing overtake commentary highlights between two race states.
 */
export function buildOvertakeCommentary(prevDrivers = [], nextDrivers = [], lap = 1) {
  const prevMap = new Map(prevDrivers.map((d) => [d.id, d]));
  const events = [];

  nextDrivers
    .filter((d) => !d.dnf && !d.justPitted)
    .forEach((d) => {
      const prev = prevMap.get(d.id);
      if (!prev || prev.dnf) return;
      const gain = (prev.position || d.position) - d.position;
      if (gain <= 0) return;

      if (d.position === 1) {
        events.push({
          priority: 100,
          category: 'OVERTAKE',
          lap,
          text: `PEREBUTAN P1! ${d.name} (${d.teamName}) mengambil alih pimpinan lomba di Lap ${lap}!`,
        });
      } else if (d.position <= 3 || gain >= 2) {
        events.push({
          priority: d.position <= 3 ? 60 + gain : 30 + gain,
          category: 'OVERTAKE',
          lap,
          text: `Salip impresif Lap ${lap}: ${d.name} naik ${gain} posisi ke P${d.position} (+${d.gapToLeader?.toFixed(1)}s).`,
        });
      }
    });

  return events
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 2)
    .map(({ priority: _p, ...rest }) => rest);
}

/**
 * Generate emotional Team Radio, Team Orders, Rivalry, and Last-Lap Drama highlights.
 */
export function buildDramaRadioEntries({
  prevDrivers = [],
  nextDrivers = [],
  lap = 1,
  totalLaps = 15,
  safetyCar = 'Green Flag',
  trackCondition = 'Dry',
  pitEvents = [],
  mechanicalDnfs = [],
  punctureEvents = [],
  rivalries = {},
  rng = Math.random,
} = {}) {
  const entries = [];
  const running = nextDrivers.filter((d) => !d.dnf);
  const prevMap = new Map(prevDrivers.map((d) => [d.id, d]));

  // 1. Mechanical blowout panic radio
  mechanicalDnfs.slice(0, 1).forEach((m) => {
    entries.push({
      lap,
      category: 'MECHANICAL',
      text: `📻 ${m.driverName} (${m.teamName}): "Tenaga mesin hilang total! Ada asap dari belakang — saya harus menepi!" (${m.reason})`,
    });
  });

  // 2. Puncture & botched pit stop frustration
  punctureEvents.slice(0, 1).forEach((p) => {
    entries.push({
      lap,
      category: 'TEAM RADIO',
      text: `📻 ${p.driverName}: "BAN PECAH! Saya kehilangan grip di trek lurus, siap-siap masuk pit darurat!"`,
    });
  });

  const botched = pitEvents.find((p) => p.botchedPit);
  if (botched) {
    entries.push({
      lap,
      category: 'DRAMA',
      text: `📻 Pit Wall ${botched.teamName}: "Sial! Wheel gun macet (+${botched.botchedDelaySec}s)! Maaf ${botched.driverName}, kami kehilangan banyak posisi!"`,
    });
  }

  // 3. Teammate Team Orders / Civil War tension when teammates run back-to-back
  if (safetyCar === 'Green Flag' && entries.length < 2 && rng() < 0.35) {
    for (let i = 0; i < running.length - 1; i += 1) {
      const ahead = running[i];
      const behind = running[i + 1];
      if (ahead.teamId === behind.teamId && (behind.intervalSeconds ?? 9) < 1.1) {
        const isDefiant =
          behind.trait === 'Hothead' || ahead.trait === 'Hothead' || (behind.aggression ?? 75) >= 88;
        if (isDefiant) {
          entries.push({
            lap,
            category: 'DRAMA',
            text: `📻 ${ahead.teamName} Team Radio: "Jaga jarak dengan rekan setim!" — ${behind.name}: "Tidak mungkin! Saya jauh lebih cepat darinya!"`,
          });
        } else {
          entries.push({
            lap,
            category: 'TEAM RADIO',
            text: `📻 Race Engineer ${ahead.teamName}: "${ahead.name}, ${behind.name} sedang di strategi berbeda. Tolong jangan bertahan terlalu keras."`,
          });
        }
        break;
      }
    }
  }

  // 4. Rivalry duel radio when rivals run nose-to-tail
  if (safetyCar === 'Green Flag' && entries.length < 3 && rng() < 0.45) {
    for (let i = 0; i < running.length - 1; i += 1) {
      const ahead = running[i];
      const behind = running[i + 1];
      if ((behind.intervalSeconds ?? 9) > 1.2) continue;
      const pairKey = [ahead.id, behind.id].sort().join('|');
      const isRival =
        ahead.rivalId === behind.id ||
        behind.rivalId === ahead.id ||
        (rivalries[pairKey] || 0) >= 2;
      if (isRival) {
        entries.push({
          lap,
          category: 'DRAMA',
          text: `📻 ${behind.name}: "${ahead.name} terus menutup jalur di zona pengereman! Dia tidak memberi ruang sama sekali!"`,
        });
        break;
      }
    }
  }

  // 5. Critical tyre wear complaint or last-3-laps podium tension
  if (entries.length < 3 && lap >= totalLaps - 2 && running.length >= 2) {
    const p1 = running[0];
    const p2 = running[1];
    if ((p2.intervalSeconds ?? 9) < 1.5 && safetyCar === 'Green Flag') {
      entries.push({
        lap,
        category: 'DRAMA',
        text: `📻 FINAL LAP THRILLER: ${p2.name} menempel ketat ${p1.name} (+${p2.intervalSeconds?.toFixed(2)}s) memperebutkan kemenangan!`,
      });
    }
  } else if (entries.length < 3 && rng() < 0.32) {
    const sufferingTyre = running.find((d) => !d.justPitted && d.tyreWear <= 33);
    if (sufferingTyre) {
      entries.push({
        lap,
        category: 'TEAM RADIO',
        text: `📻 ${sufferingTyre.name}: "Ban ${sufferingTyre.tyre} saya sudah habis total! Saya meluncur ke mana-mana, kapan kita pit?!"`,
      });
    } else if (trackCondition === 'Wet' || trackCondition === 'Damp') {
      const rainStar = running.find(
        (d) => d.trait === 'Rain Master' && (prevMap.get(d.id)?.position || d.position) > d.position
      );
      if (rainStar) {
        entries.push({
          lap,
          category: 'TEAM RADIO',
          text: `📻 ${rainStar.name}: "Lintasan basah ini favorit saya! Terus dorong, kita salip satu per satu!"`,
        });
      }
    }
  }

  // 6. Privateer / Underdog surge into Top 10 points
  if (entries.length < 3 && rng() < 0.3) {
    const underdogTop = running.find(
      (d) =>
        d.tier === 'Privateer' &&
        d.position <= 10 &&
        (prevMap.get(d.id)?.position || 99) > 10
    );
    if (underdogTop) {
      entries.push({
        lap,
        category: 'DRAMA',
        text: `📻 Pit Wall ${underdogTop.teamName}: "LUAR BIASA ${underdogTop.name}! Kita menembus P${underdogTop.position} zona poin melawan tim pabrikan!"`,
      });
    }
  }

  return entries.slice(0, 3);
}

/**
 * Generate emotional radio reaction from driver/team after a Stewards verdict.
 */
export function buildStewardsReactionRadio(incident = {}, decisionKey = 'no_action') {
  const driverName = incident.involved?.[0] || 'Pembalap';
  const teamName = incident.teamName || 'Tim';

  if (decisionKey === 'disqualify_black_flag') {
    return `📻 ${driverName} (${teamName}): "BLACK FLAG?! Kalian menghancurkan balapan kami! Ini keputusan Stewards paling memalukan!"`;
  }
  if (decisionKey === 'drive_through') {
    return `📻 ${driverName}: "Drive-through +15 detik?! Tidak masuk akal! Kami sedang bertarung ketat untuk posisi!"`;
  }
  if (decisionKey === 'stop_go_10s') {
    return `📻 ${driverName}: "10 detik Stop & Go?! Kalian baru saja mengakhiri peluang poin kami!"`;
  }
  if (decisionKey === 'time_penalty_5s') {
    return `📻 ${driverName}: "Penalti 5 detik untuk duel bersih seperti itu?! Stewards benar-benar tidak konsisten!"`;
  }
  if (decisionKey === 'fine_team_250k') {
    return `📻 Team Principal ${teamName}: "Denda $250,000 memang pahit, tapi kami terima demi keselamatan pit lane."`;
  }
  if (decisionKey === 'black_and_white_flag') {
    return `📻 Race Engineer ${teamName}: "Copy Race Control, bendera Hitam-Putih diterima. ${driverName}, jaga manuver tetap bersih!"`;
  }
  return null;
}
