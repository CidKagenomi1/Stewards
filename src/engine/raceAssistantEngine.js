/**
 * Race Control Deputy Assistant, crew consultation briefings,
 * relaxed auto-handling, and live overtake commentary engine.
 */

export function buildIncidentBriefing(incident = {}, context = {}) {
  const { trackCondition = 'Dry', lap = 1, totalLaps = 15 } = context;
  const type = incident.type || 'collision';
  const isWet = trackCondition === 'Wet';

  if (type === 'collision') {
    const recommendedDecision = isWet ? 'deploy_sc' : 'deploy_vsc';
    return {
      speaker: 'Deputy Elena Vance',
      role: 'Deputy Race Director',
      question: `Chief, ada crash antara ${incident.involved?.[0] || 'pembalap'} dan ${incident.involved?.[1] || 'lawannya'} di Lap ${lap}/${totalLaps} serta puing berserakan di lintasan — kita turunkan SC, VSC, atau langsung All Red (Red Flag)?`,
      crewOpinions: [
        {
          speaker: 'Marco Bellini',
          role: 'Chief Track Marshal',
          tone: 'warn',
          text: isWet
            ? 'Aspal sangat licin dan puing di zona pengereman berbahaya. Saran saya turunkan Full Safety Car agar marshal aman membersihkan lintasan.'
            : 'Ada serpihan sayap depan di racing line. VSC sudah cukup untuk marshal menyapu puing tanpa membuang banyak lap.',
        },
        {
          speaker: 'Hendrik Van Der Berg',
          role: 'Chief Steward',
          tone: 'info',
          text: 'Bila tidak ada netralisasi sama sekali, mobil di belakang berisiko menghantam puing. Jika ingin balapan tetap mengalir, minimal VSC aman.',
        },
      ],
      recommendedDecision,
      options: [
        {
          key: 'deploy_vsc',
          label: 'Virtual Safety Car (VSC)',
          sublabel: 'Marshal sapu puing dengan delta kecepatan — duel tetap terjaga',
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
    ],
  };
}

/**
 * Pick Deputy Assistant's automatic decision in Relaxed Watch Mode or when delegated.
 */
export function pickAssistantAutoDecision(incident = {}, context = {}) {
  const { trackCondition = 'Dry' } = context;
  const type = incident.type || 'collision';

  if (type === 'collision') {
    const decisionKey = trackCondition === 'Wet' ? 'deploy_sc' : 'deploy_vsc';
    return {
      decisionKey,
      radioMessage:
        decisionKey === 'deploy_sc'
          ? `Deputy Elena: Crash di lintasan basah! Saya langsung turunkan Full Safety Car agar kondisi aman, Chief.`
          : `Deputy Elena: Ada senggolan & puing di trek — saya aktifkan VSC sebentar agar marshal menyapu lintasan.`,
    };
  }

  if (type === 'heavy_rain') {
    return {
      decisionKey: 'no_action',
      radioMessage:
        'Deputy Elena: Hujan turun deras, namun trek aman untuk ban Wet — saya biarkan Green Flag agar tim beradu strategi pit!',
    };
  }

  if (type === 'unsafe_release') {
    return {
      decisionKey: 'fine_team_250k',
      radioMessage: `Deputy Elena: Unsafe release ${incident.teamName || 'tim'} saya tindak dengan denda $250,000 agar balapan tetap berjalan lancar.`,
    };
  }

  return {
    decisionKey: 'time_penalty_5s',
    radioMessage: `Deputy Elena: Track limits berulang oleh ${incident.involved?.[0] || 'pembalap'} langsung saya beri penalti +5 detik.`,
  };
}

/**
 * Automatically return from Safety Car / VSC to Green Flag in Watch Mode once debris is cleared.
 */
export function shouldAssistantResumeGreenFlag({
  safetyCar = 'Green Flag',
  trackHazardLevel = 0,
  trackCondition = 'Dry',
  lapsUnderCaution = 0,
} = {}) {
  const isNeutralized = safetyCar === 'Safety Car' || safetyCar === 'Virtual Safety Car';
  if (!isNeutralized) return false;
  if (trackHazardLevel > 0) return false;
  if (trackCondition === 'Wet' && lapsUnderCaution < 2) return false;
  return lapsUnderCaution >= 1;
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
