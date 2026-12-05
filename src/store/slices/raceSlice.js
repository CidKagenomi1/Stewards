import worldCircuitsData from '../../data/worldCircuits.json';
import { INITIAL_RACE_SETUP, INITIAL_LIVE_RACE } from '../initialState.js';
import { useRaceTimerStore } from '../useRaceTimerStore.js';
import { getSimulationModifiers, calculateLuxuryTax } from '../../engine/regulationModifiers.js';
import {
  calculateRaceClassificationPoints,
  applyRaceResultToStandings,
} from '../../engine/championshipEngine.js';
import {
  getRedFlagFinishRule,
  advanceDynamicWeather,
  simulateRaceLap,
} from '../../engine/raceSimulationEngine.js';
import {
  buildIncidentBriefing,
  pickAssistantAutoDecision,
  shouldAssistantResumeGreenFlag,
  buildOvertakeCommentary,
} from '../../engine/raceAssistantEngine.js';

let raceUidCounter = 0;
function nextUid(prefix = 'id') {
  raceUidCounter += 1;
  return `${prefix}_${Date.now()}_${raceUidCounter}`;
}

function appendRadioEntries(existing = [], entries = []) {
  const stamped = entries.map((e) => ({
    id: e.id || nextUid('rad'),
    lap: e.lap ?? 1,
    category: e.category || 'DEPUTY',
    text: e.text,
  }));
  return [...stamped, ...existing].slice(0, 30);
}

const calcLapDuration = (flagStatus, paceMultiplier = 1) => {
  // Variasi durasi lap normal di atas 1 menit: 68 - 84 detik (disesuaikan modifier regulasi & cuaca)
  const base = Math.round((70 + Math.floor(Math.random() * 15) - 2) * paceMultiplier);
  if (flagStatus === 'Red Flag') {
    return base;
  }
  if (flagStatus === 'Safety Car') {
    return Math.round(base * 1.8);
  }
  if (flagStatus === 'Virtual Safety Car') {
    return Math.round(base * 1.42);
  }
  if (typeof flagStatus === 'string' && flagStatus.startsWith('Double Yellow')) {
    return Math.round(base * 1.32);
  }
  if (typeof flagStatus === 'string' && flagStatus.startsWith('Yellow Flag')) {
    return Math.round(base * 1.18);
  }
  return base;
};

function sortDriversByCumulativeTime(drivers) {
  const running = drivers
    .filter((d) => !d.dnf)
    .sort(
      (a, b) =>
        (a.totalRaceTimeSec || 0) +
        (a.penaltySeconds || 0) -
        ((b.totalRaceTimeSec || 0) + (b.penaltySeconds || 0))
    );
  const dnfs = drivers.filter((d) => d.dnf);
  const leaderEff =
    running.length > 0 ? (running[0].totalRaceTimeSec || 0) + (running[0].penaltySeconds || 0) : 0;

  const ranked = running.map((d, idx) => {
    const eff = (d.totalRaceTimeSec || 0) + (d.penaltySeconds || 0);
    const prevEff =
      idx === 0
        ? eff
        : (running[idx - 1].totalRaceTimeSec || 0) + (running[idx - 1].penaltySeconds || 0);
    return {
      ...d,
      position: idx + 1,
      gapToLeader: idx === 0 ? 0 : Number(Math.max(0.05, eff - leaderEff).toFixed(2)),
      intervalSeconds: idx === 0 ? 0 : Number(Math.max(0.05, eff - prevEff).toFixed(2)),
    };
  });

  return [...ranked, ...dnfs];
}

function buildRaceFinishUpdate(state, updatedDrivers, { isRedFlag = false } = {}) {
  const { liveRace } = state;
  const activeCondition = liveRace.trackCondition || liveRace.weather || 'Dry';
  const mods = getSimulationModifiers(state.regulations, state.characteristics, activeCondition);
  const activeTeams = state.teams.filter((t) => t.licenseActive);
  const podium = updatedDrivers.filter((d) => !d.dnf).slice(0, 3);

  const rfRule = isRedFlag ? getRedFlagFinishRule(liveRace.lap, liveRace.totalLaps) : null;
  const pointsMultiplier = rfRule ? rfRule.pointsMultiplier : 1;
  const allowFastestLapBonus = rfRule ? rfRule.allowFastestLapBonus : true;

  const raceExcitement = liveRace.raceExcitement ?? 78;
  const unnecessaryNeutralizationLaps = liveRace.unnecessaryNeutralizationLaps ?? 0;
  const excitementFactor =
    raceExcitement >= 85 ? 1.15 : raceExcitement <= 50 ? 0.78 : 1.0;

  let sanctionFee = 4_500_000;
  let ticketGate = 2_800_000;
  let tvBonus = Math.round(3_200_000 * mods.tvBonusMultiplier * excitementFactor);
  let luxuryTax = calculateLuxuryTax(state.regulations, activeTeams);
  let refundPenalty = 0;

  if (rfRule) {
    if (rfRule.tier === 'aborted_under_25') {
      sanctionFee = 0;
      ticketGate = 0;
      tvBonus = 0;
      luxuryTax = 0;
      refundPenalty = rfRule.refundPenalty;
    } else if (rfRule.tier === 'half_distance') {
      sanctionFee = 2_000_000;
      ticketGate = 1_250_000;
      tvBonus = Math.round(1_250_000 * mods.tvBonusMultiplier * excitementFactor);
      luxuryTax = Math.round(luxuryTax * 0.5);
    } else {
      sanctionFee = 4_000_000;
      ticketGate = 2_500_000;
      tvBonus = Math.round(2_500_000 * mods.tvBonusMultiplier * excitementFactor);
    }
  }

  const totalReward = sanctionFee + ticketGate + tvBonus + luxuryTax - refundPenalty;
  const baseFans = rfRule ? rfRule.fansDelta : 45_000;
  const fansGained =
    baseFans >= 0 ? Math.round(baseFans * mods.fanGrowthMultiplier) : baseFans;

  const raceResult = calculateRaceClassificationPoints(updatedDrivers, state.regulations, {
    pointsMultiplier,
    allowFastestLapBonus,
  });

  const standingsUpdate =
    pointsMultiplier > 0
      ? applyRaceResultToStandings(
          state.driverStandings,
          state.constructorStandings,
          raceResult,
          state.teams
        )
      : {
          driverStandings: state.driverStandings,
          constructorStandings: state.constructorStandings,
        };

  const finishRepDelta =
    (rfRule ? rfRule.reputationDelta : 3) +
    (unnecessaryNeutralizationLaps >= 2 ? -2 : raceExcitement >= 85 ? 1 : 0);
  const totalRepDelta = (liveRace.reputationDelta || 0) + finishRepDelta;
  const nextReputation = Math.max(10, Math.min(100, state.reputation + finishRepDelta));

  const currentIdx = state.currentRoundIndex ?? 0;
  const currentRoundObj = state.calendar?.[currentIdx];
  const winnerEntry = podium[0] || raceResult.classification.find((c) => !c.dnf);

  const updatedCalendar = (state.calendar || []).map((entry, idx) =>
    idx === currentIdx
      ? {
          ...entry,
          status: 'completed',
          winnerDriverId:
            pointsMultiplier > 0 ? winnerEntry?.id || winnerEntry?.driverId || null : null,
          winnerName:
            pointsMultiplier > 0
              ? winnerEntry?.name || null
              : 'Dibatalkan (<25% Jarak)',
          winnerTeam: pointsMultiplier > 0 ? winnerEntry?.teamName || null : 'Tanpa Poin',
          winnerTeamColor: pointsMultiplier > 0 ? winnerEntry?.teamColor || null : null,
          fastestLapDriverName:
            pointsMultiplier > 0 ? raceResult.fastestLap?.driverName || null : null,
          completedInLaps: isRedFlag ? liveRace.lap : liveRace.totalLaps,
        }
      : entry
  );

  const nextRoundIndex = currentIdx + 1;
  const isSeasonComplete = updatedCalendar.length > 0 && nextRoundIndex >= updatedCalendar.length;
  const nextRound = !isSeasonComplete ? updatedCalendar[nextRoundIndex] : null;
  const nextCircuit = nextRound
    ? state.circuits.find((c) => c.id === nextRound.circuitId) || state.circuits[0]
    : null;

  const finishTx =
    totalReward >= 0
      ? {
          id: (isRedFlag ? 'tx_rf_finish_' : 'tx_race_') + Date.now(),
          label: isRedFlag
            ? `Hadiah GP ${liveRace.circuit?.name} (${rfRule.label}, Lap ${liveRace.lap})`
            : `Hadiah Penyelenggaraan GP ${liveRace.circuit?.name} (Izin Sirkuit & Tiket)`,
          amount: totalReward,
          type: 'income',
          week: state.racesCompleted + 1,
        }
      : {
          id: 'tx_rf_refund_' + Date.now(),
          label: `Penalti Refund Tiket GP ${liveRace.circuit?.name} (Red Flag <25% Jarak)`,
          amount: Math.abs(totalReward),
          type: 'expense',
          week: state.racesCompleted + 1,
        };

  const raceNews = {
    id: (isRedFlag ? 'news_rf_finish_' : 'news_gp_') + Date.now(),
    week: state.racesCompleted + 1,
    headline:
      rfRule?.tier === 'aborted_under_25'
        ? `GP ${liveRace.circuit?.name.toUpperCase()} DIHENTIKAN DINI (<25%): PENYELENGGARA KENA REFUND TIKET!`
        : isRedFlag
        ? `BENDERA MERAH MENGAKHIRI GP ${liveRace.circuit?.name.toUpperCase()}: ${podium[0]?.name} DISAHKAN (${rfRule.label})!`
        : `BENDERA FINIS DI ${liveRace.circuit?.name.toUpperCase()}: ${podium[0]?.name} KELUAR SEBAGAI JUARA!`,
    category: 'Grand Prix Result',
    content:
      rfRule?.tier === 'aborted_under_25'
        ? `Dihentikan pada Lap ${liveRace.lap}/${liveRace.totalLaps} (<25% jarak). Tidak ada poin kejuaraan dibagikan dan liga wajib membayar refund -$1.5M.`
        : isRedFlag
        ? `Balapan dihentikan pada Lap ${liveRace.lap} (${rfRule.label}). Antusiasme penonton: ${raceExcitement}%.`
        : `Podium Grand Prix: P1 ${podium[0]?.name} (${podium[0]?.teamName}), P2 ${podium[1]?.name} (${podium[1]?.teamName}), P3 ${podium[2]?.name} (${podium[2]?.teamName}). Antusiasme balap: ${raceExcitement}%.`,
  };

  const seasonNews = isSeasonComplete
    ? [
        {
          id: 'news_finale_' + Date.now(),
          week: state.racesCompleted + 1,
          headline: `PENOBATAN JUARA DUNIA MUSIM ${state.season}: ${standingsUpdate.driverStandings[0]?.name} & ${standingsUpdate.constructorStandings[0]?.teamName}!`,
          category: 'Championship',
          content: `Seluruh ${updatedCalendar.length} seri Musim ${state.season} telah tuntas. ${standingsUpdate.driverStandings[0]?.name} (${standingsUpdate.driverStandings[0]?.points} pts) dan ${standingsUpdate.constructorStandings[0]?.teamName} (${standingsUpdate.constructorStandings[0]?.points} pts) memuncaki klasemen akhir.`,
        },
        raceNews,
      ]
    : [raceNews];

  return {
    funds: state.funds + totalReward,
    racesCompleted: state.racesCompleted + 1,
    reputation: nextReputation,
    fans: Math.max(100_000, state.fans + fansGained),
    calendar: updatedCalendar,
    currentRoundIndex: isSeasonComplete ? currentIdx : nextRoundIndex,
    seasonFinished: isSeasonComplete,
    driverStandings: standingsUpdate.driverStandings,
    constructorStandings: standingsUpdate.constructorStandings,
    selectedCircuitId: nextCircuit ? nextCircuit.id : state.selectedCircuitId,
    raceSetup: nextCircuit
      ? {
          ...state.raceSetup,
          circuitId: nextCircuit.id,
          layoutName: nextCircuit.layouts?.[0]?.name || 'Grand Prix Circuit',
          totalLaps: Math.min(
            25,
            nextCircuit.layouts?.[0]?.laps ? Math.round(nextCircuit.layouts[0].laps * 0.4) : 15
          ),
        }
      : state.raceSetup,
    finances: {
      ...state.finances,
      recentTransactions: [finishTx, ...state.finances.recentTransactions],
    },
    newsFeed: [...seasonNews, ...state.newsFeed],
    liveRace: {
      ...liveRace,
      lap: isRedFlag ? liveRace.lap : liveRace.totalLaps,
      isRacing: false,
      isFinished: true,
      isPaused: false,
      roundNumber: currentRoundObj?.round || liveRace.roundNumber || currentIdx + 1,
      seasonNumber: state.season,
      drivers: updatedDrivers,
      podium,
      raceClassification: raceResult.classification,
      fastestLap: pointsMultiplier > 0 ? raceResult.fastestLap : null,
      redFlagRule: rfRule,
      reputationDelta: totalRepDelta,
      financialReward: totalReward,
      rewardBreakdown: { sanctionFee, ticketGate, tvBonus, luxuryTax, refundPenalty },
      incidentsQueue: [],
    },
  };
}

export const createRaceSlice = (set, get) => ({
  // ── Selected Circuit, Assistant Preferences & Setup Balapan ──
  circuits: worldCircuitsData,
  selectedCircuitId: 'monza',
  raceSetup: INITIAL_RACE_SETUP,
  liveRace: INITIAL_LIVE_RACE,
  assistantMode: 'consult', // 'consult' | 'auto'
  autoPauseOnIncident: true,

  setAssistantMode: (mode) => {
    const nextMode = mode === 'auto' ? 'auto' : 'consult';
    set((state) => {
      if (!state.liveRace?.isRacing) {
        return { assistantMode: nextMode };
      }

      const modeMsg =
        nextMode === 'auto'
          ? 'Deputy Elena: Mode Santai aktif! Duduk santai saja Chief — insiden rutin & VSC/SC akan saya tangani otomatis.'
          : 'Deputy Elena: Mode Diskusi Radio aktif kembali! Saya akan langsung melapor ke ruang diskusi bila ada insiden.';

      return {
        assistantMode: nextMode,
        liveRace: {
          ...state.liveRace,
          isPaused:
            nextMode === 'auto' && state.liveRace.autoPausedByIncident
              ? false
              : state.liveRace.isPaused,
          autoPausedByIncident:
            nextMode === 'auto' ? false : state.liveRace.autoPausedByIncident,
          radioFeed: appendRadioEntries(state.liveRace.radioFeed, [
            { lap: state.liveRace.lap, category: 'DEPUTY', text: modeMsg },
          ]),
        },
      };
    });
  },

  toggleAutoPauseOnIncident: () => {
    set((state) => ({
      autoPauseOnIncident: !state.autoPauseOnIncident,
    }));
  },

  // 1. Setup Balapan & Pemilihan Sirkuit
  setRaceSetup: (patch) => {
    set((state) => ({
      raceSetup: { ...state.raceSetup, ...patch },
    }));
  },

  selectCircuit: (circuitId) => {
    const c = get().circuits.find((item) => item.id === circuitId);
    if (!c) return;
    set((state) => {
      const idx = state.currentRoundIndex ?? 0;
      const updatedCalendar =
        !state.seasonFinished && state.calendar?.[idx]?.status === 'upcoming'
          ? state.calendar.map((entry, entryIdx) =>
              entryIdx === idx
                ? {
                    ...entry,
                    circuitId: c.id,
                    circuitName: c.name,
                    country: c.country,
                    location: c.location,
                    flag: c.flag,
                    lengthKm: c.lengthKm,
                  }
                : entry
            )
          : state.calendar;

      return {
        selectedCircuitId: circuitId,
        calendar: updatedCalendar,
        raceSetup: {
          ...state.raceSetup,
          circuitId: circuitId,
          layoutName: c.layouts[0]?.name || 'Grand Prix Circuit',
          totalLaps: Math.min(25, c.layouts[0]?.laps ? Math.round(c.layouts[0].laps * 0.4) : 15),
        },
      };
    });
  },

  // 2. Memulai Balapan Live (Masuk ke Tampilan Race)
  startGrandPrix: () => {
    const state = get();
    if (state.seasonFinished) return false;
    const circuit = state.circuits.find((c) => c.id === state.raceSetup.circuitId) || state.circuits[0];

    const activeTeams = state.teams.filter((t) => t.licenseActive);
    if (activeTeams.length === 0) return false;

    const weatherMode = state.raceSetup.weather || 'Dry';
    const initialTrackCondition = weatherMode === 'Wet' ? 'Wet' : 'Dry';
    const initialForecast =
      weatherMode === 'Wet'
        ? 'Hujan Deras Berkelanjutan'
        : weatherMode === 'Dynamic'
        ? 'Awan Gelap Terpantau di Radar'
        : 'Cerah Stabil';

    const mods = getSimulationModifiers(state.regulations, state.characteristics, initialTrackCondition);
    const teamCarScores = activeTeams.map(
      (t) => (t.performance.engine + t.performance.aero + t.performance.chassis) / 3
    );
    const avgCarScore = teamCarScores.reduce((sum, s) => sum + s, 0) / teamCarScores.length;

    let startingDrivers = [];

    activeTeams.forEach((team) => {
      const rawCarScore = (team.performance.engine + team.performance.aero + team.performance.chassis) / 3;
      const carScore = rawCarScore + (avgCarScore - rawCarScore) * mods.bopCompression;

      team.drivers.forEach((driver) => {
        const pace = driver.skill * mods.driverWeight + carScore * mods.carWeight + (Math.random() * 4 - 2);
        startingDrivers.push({
          id: driver.id,
          name: driver.name,
          nationality: driver.nationality,
          skill: driver.skill,
          reliability: team.performance.reliability,
          teamId: team.id,
          teamName: team.name,
          teamColor: team.color,
          carScore,
          pace,
          bestLapScore: pace,
          gap: 0,
          gapToLeader: 0,
          intervalSeconds: 0,
          totalRaceTimeSec: 0,
          lastLapTimeSec: null,
          bestLapTimeSec: null,
          pitStops: 0,
          justPitted: false,
          tyre:
            initialTrackCondition === 'Wet'
              ? 'Wet'
              : Math.random() > 0.45
              ? 'Medium'
              : 'Soft',
          tyreWear: 100,
          trackLimitStrikes: 0,
          penaltySeconds: 0,
          dnf: false,
          dnfReason: '',
        });
      });
    });

    startingDrivers.sort((a, b) => b.pace - a.pace);
    startingDrivers = startingDrivers.map((d, index) => {
      const initGap = Number((index * 0.85).toFixed(2));
      return {
        ...d,
        position: index + 1,
        positionDelta: 0,
        gapToLeader: initGap,
        intervalSeconds: index === 0 ? 0 : 0.85,
        totalRaceTimeSec: initGap,
      };
    });

    const initialLapDuration = calcLapDuration('Green Flag', mods.lapPaceMultiplier);
    useRaceTimerStore.getState().resetLapElapsed();

    const openingText =
      state.assistantMode === 'auto'
        ? 'Deputy Elena: Radio Race Control terhubung (Mode Santai). Silakan nikmati live timing — saya siap membantu mengawal jalannya lomba!'
        : 'Deputy Elena: Radio Race Control terhubung, Chief. Semua transponder aktif dan saya siap berkonsultasi kapan pun ada insiden!';

    set({
      liveRace: {
        isRacing: true,
        isFinished: false,
        isPaused: false,
        autoPausedByIncident: false,
        simSpeed: 1,
        lap: 1,
        totalLaps: state.raceSetup.totalLaps,
        lapDuration: initialLapDuration,
        roundNumber: (state.currentRoundIndex ?? 0) + 1,
        seasonNumber: state.season,
        safetyCar: 'Green Flag',
        weather: weatherMode,
        weatherMode,
        trackCondition: initialTrackCondition,
        weatherForecast: initialForecast,
        trackHazardLevel: 0,
        unnecessaryNeutralizationLaps: 0,
        lapsUnderCaution: 0,
        rainConsulted: initialTrackCondition === 'Wet',
        raceExcitement: 78,
        redFlagRule: null,
        reputationDelta: 0,
        pitStopHistory: [],
        radioFeed: appendRadioEntries([], [{ lap: 1, category: 'DEPUTY', text: openingText }]),
        circuit: circuit,
        drivers: startingDrivers,
        incidentsQueue: [],
        incidentHistory: [],
        podium: null,
        raceClassification: [],
        fastestLap: null,
        financialReward: 0,
        rewardBreakdown: null,
      },
    });
    return true;
  },

  // 3. Simulasi 1 Lap Balapan Live (G2 + G3 + Race Assistant)
  tickLiveRace: () => {
    const state = get();
    const { liveRace } = state;
    if (!liveRace.isRacing || liveRace.isFinished || liveRace.isPaused) return;

    const nextLap = liveRace.lap + 1;
    const weatherMode = liveRace.weatherMode || liveRace.weather || 'Dry';
    const currentCondition = liveRace.trackCondition || (weatherMode === 'Wet' ? 'Wet' : 'Dry');

    const weatherStep = advanceDynamicWeather(
      weatherMode,
      currentCondition,
      nextLap,
      liveRace.totalLaps
    );
    const activeCondition = weatherStep.trackCondition;
    const mods = getSimulationModifiers(state.regulations, state.characteristics, activeCondition);

    const prevPosMap = new Map(liveRace.drivers.map((d) => [d.id, d.position]));

    const simStep = simulateRaceLap({
      drivers: liveRace.drivers,
      lap: nextLap,
      totalLaps: liveRace.totalLaps,
      baseLapDuration: liveRace.lapDuration || 74,
      trackCondition: activeCondition,
      safetyCar: liveRace.safetyCar,
      mods,
      regulations: state.regulations,
      trackHazardLevel: liveRace.trackHazardLevel ?? 0,
      unnecessaryNeutralizationLaps: liveRace.unnecessaryNeutralizationLaps ?? 0,
      raceExcitement: liveRace.raceExcitement ?? 78,
    });

    const updatedDriversWithDelta = simStep.drivers.map((d) => {
      if (d.dnf) return { ...d, positionDelta: 0 };
      const prevPos = prevPosMap.get(d.id) ?? d.position;
      return {
        ...d,
        positionDelta: prevPos - d.position,
      };
    });

    let activeDrivers = updatedDriversWithDelta;
    let activeSafetyCar = liveRace.safetyCar;
    let nextHazardLevel = simStep.nextHazardLevel;
    let nextHistory = [...liveRace.incidentHistory];
    let nextRadioFeed = [...(liveRace.radioFeed || [])];
    let fineIncome = 0;
    let newTx = state.finances.recentTransactions;
    let extraRepDelta = 0;

    // Live overtake commentary
    const overtakeEntries = buildOvertakeCommentary(liveRace.drivers, activeDrivers, nextLap);
    if (overtakeEntries.length > 0) {
      nextRadioFeed = appendRadioEntries(nextRadioFeed, overtakeEntries);
    }

    if (weatherStep.changed && weatherStep.transitionLog) {
      nextHistory = [
        {
          id: 'wx_' + Date.now(),
          lap: nextLap,
          title: `PERUBAHAN CUACA: ${activeCondition.toUpperCase()}`,
          decisionLog: weatherStep.transitionLog,
        },
        ...nextHistory,
      ];
      nextRadioFeed = appendRadioEntries(nextRadioFeed, [
        { lap: nextLap, category: 'CUACA', text: weatherStep.transitionLog },
      ]);
    }

    if (simStep.hazardEvent) {
      nextHistory = [
        {
          id: 'haz_' + Date.now(),
          lap: nextLap,
          ...simStep.hazardEvent,
        },
        ...nextHistory,
      ];
      nextRadioFeed = appendRadioEntries(nextRadioFeed, [
        {
          lap: nextLap,
          category: 'SAFETY',
          text: simStep.hazardEvent.decisionLog,
        },
      ]);
    }

    const nextPitHistory =
      simStep.pitEvents.length > 0
        ? [
            ...simStep.pitEvents.map((e) => ({ ...e, id: nextUid('pit') })),
            ...(liveRace.pitStopHistory || []),
          ].slice(0, 30)
        : liveRace.pitStopHistory || [];

    const nextLapsUnderCaution =
      activeSafetyCar === 'Safety Car' || activeSafetyCar === 'Virtual Safety Car'
        ? (liveRace.lapsUnderCaution ?? 0) + 1
        : 0;
    let updatedLapsUnderCaution = nextLapsUnderCaution;

    // In Mode Santai, Deputy automatically returns to Green Flag once debris is cleared
    if (
      state.assistantMode === 'auto' &&
      shouldAssistantResumeGreenFlag({
        safetyCar: activeSafetyCar,
        trackHazardLevel: nextHazardLevel,
        trackCondition: activeCondition,
        lapsUnderCaution: nextLapsUnderCaution,
      })
    ) {
      activeSafetyCar = 'Green Flag';
      updatedLapsUnderCaution = 0;
      nextRadioFeed = appendRadioEntries(nextRadioFeed, [
        {
          lap: nextLap,
          category: 'DEPUTY',
          text: 'Deputy Elena: Lintasan sudah bersih & aman! Saya kembalikan ke Green Flag agar pertarungan berlanjut.',
        },
      ]);
    }

    let rainConsulted = Boolean(liveRace.rainConsulted);
    let candidateIncident = null;

    // Rain escalation consultation
    if (
      weatherStep.changed &&
      activeCondition === 'Wet' &&
      !rainConsulted &&
      liveRace.incidentsQueue.length === 0 &&
      nextLap < liveRace.totalLaps
    ) {
      rainConsulted = true;
      candidateIncident = {
        id: 'inc_rain_' + Date.now(),
        lap: nextLap,
        type: 'heavy_rain',
        title: `Hujan Deras Mengguyur ${liveRace.circuit?.name || 'Sirkuit'}`,
        severity: 'High',
        desc: `Radar mendeteksi hujan lebat di Lap ${nextLap}. Tim mulai beralih ke ban Wet dan tingkat grip menurun tajam.`,
        involved: [],
        teamName: 'All Teams',
        suggestedSC: 'Virtual Safety Car',
      };
    }

    if (
      !candidateIncident &&
      liveRace.incidentsQueue.length === 0 &&
      Math.random() < mods.incidentChance &&
      activeSafetyCar === 'Green Flag' &&
      nextLap < liveRace.totalLaps
    ) {
      const activeOnes = activeDrivers.filter((d) => !d.dnf);
      if (activeOnes.length >= 4) {
        const idx1 = Math.floor(Math.random() * (activeOnes.length - 2)) + 1;
        const d1 = activeOnes[idx1];
        const d2 = activeOnes[idx1 + 1] || activeOnes[0];

        const pittingCar = simStep.pitEvents[0];
        const useUnsafeRelease = simStep.pitEvents.length >= 2 && pittingCar;

        const incidentTypes = [
          {
            type: 'collision',
            title: `Benturan Overtake di Tikungan: ${d1.name} vs ${d2.name}`,
            severity: 'High',
            desc: `${d1.name} (${d1.teamName}) mencoba manuver agresif di sisi dalam dan bersenggolan dengan ${d2.name} (${d2.teamName}). Puing sayap depan berserakan di lintasan!`,
            involved: [d1.name, d2.name],
            driver1Id: d1.id,
            driver2Id: d2.id,
            teamId: d1.teamId,
            teamName: d1.teamName,
            suggestedSC: 'Virtual Safety Car',
          },
          {
            type: 'track_limits',
            title: `Pelanggaran Batas Lintasan Berulang: ${d1.name}`,
            severity: 'Medium',
            desc: `Pengawas sensor melaporkan ${d1.name} melanggar track limits 3 kali berturut-turut di chicane keluar tikungan untuk memangkas waktu delta.`,
            involved: [d1.name],
            driver1Id: d1.id,
            teamId: d1.teamId,
            teamName: d1.teamName,
            suggestedSC: 'Green Flag',
          },
          {
            type: 'unsafe_release',
            title: `Dugaan Unsafe Release di Pit-Lane: ${pittingCar?.teamName || d1.teamName}`,
            severity: 'High',
            desc: `Kru pit ${pittingCar?.teamName || d1.teamName} melepaskan ${pittingCar?.driverName || d1.name} tepat di jalur ${d2.name} yang sedang melaju di fast-lane pit.`,
            involved: [pittingCar?.driverName || d1.name, d2.name],
            driver1Id: pittingCar?.driverId || d1.id,
            teamId: pittingCar?.teamId || d1.teamId,
            teamName: pittingCar?.teamName || d1.teamName,
            suggestedSC: 'Green Flag',
          },
        ];

        const chosen = useUnsafeRelease
          ? incidentTypes[2]
          : incidentTypes[Math.floor(Math.random() * incidentTypes.length)];
        if (chosen.type === 'collision') {
          nextHazardLevel = 2;
        }
        candidateIncident = {
          id: 'inc_' + Date.now(),
          lap: nextLap,
          ...chosen,
          status: 'pending',
        };
      }
    }

    let newIncidents = [...liveRace.incidentsQueue];
    let shouldAutoPause = false;

    if (candidateIncident) {
      const briefing = buildIncidentBriefing(candidateIncident, {
        lap: nextLap,
        totalLaps: liveRace.totalLaps,
        trackCondition: activeCondition,
        safetyCar: activeSafetyCar,
      });

      if (state.assistantMode === 'auto') {
        const auto = pickAssistantAutoDecision(candidateIncident, {
          trackCondition: activeCondition,
        });
        let penaltySec = 0;

        if (auto.decisionKey === 'deploy_vsc') {
          activeSafetyCar = 'Virtual Safety Car';
          if (nextHazardLevel > 0) {
            nextHazardLevel = 0;
            extraRepDelta += 1;
          }
        } else if (auto.decisionKey === 'deploy_sc') {
          activeSafetyCar = 'Safety Car';
          if (nextHazardLevel > 0) {
            nextHazardLevel = 0;
            extraRepDelta += 1;
          }
        } else if (auto.decisionKey === 'fine_team_250k') {
          fineIncome = 250_000;
          newTx = [
            {
              id: 'tx_fine_' + Date.now(),
              label: `Denda Insiden Pit-Lane Grand Prix (Asisten)`,
              amount: fineIncome,
              type: 'income',
              week: state.racesCompleted + 1,
            },
            ...newTx,
          ];
        } else if (auto.decisionKey === 'time_penalty_5s') {
          penaltySec = 5;
        }

        if (penaltySec > 0 && candidateIncident.driver1Id) {
          activeDrivers = sortDriversByCumulativeTime(
            activeDrivers.map((d) =>
              d.id === candidateIncident.driver1Id
                ? { ...d, penaltySeconds: (d.penaltySeconds || 0) + penaltySec }
                : d
            )
          );
        }

        nextHistory = [
          {
            id: candidateIncident.id,
            lap: nextLap,
            title: candidateIncident.title,
            decisionLog: `ASISTEN OTOMATIS: ${auto.radioMessage}`,
          },
          ...nextHistory,
        ];
        nextRadioFeed = appendRadioEntries(nextRadioFeed, [
          { lap: nextLap, category: 'DEPUTY', text: auto.radioMessage },
        ]);
      } else {
        newIncidents.push({ ...candidateIncident, briefing });
        nextRadioFeed = appendRadioEntries(nextRadioFeed, [
          { lap: nextLap, category: 'DEPUTY', text: briefing.question },
        ]);
        if (state.autoPauseOnIncident) {
          shouldAutoPause = true;
        }
      }
    }

    const totalLapRepDelta = simStep.integrityDelta + extraRepDelta;
    const updatedReputation = Math.max(10, Math.min(100, state.reputation + totalLapRepDelta));
    const cumulativeRepDelta = (liveRace.reputationDelta || 0) + totalLapRepDelta;

    const intermediateState = {
      ...state,
      funds: state.funds + fineIncome,
      reputation: updatedReputation,
      finances: {
        ...state.finances,
        recentTransactions: newTx,
      },
      liveRace: {
        ...liveRace,
        lap: nextLap,
        safetyCar: activeSafetyCar,
        isPaused: shouldAutoPause ? true : liveRace.isPaused,
        autoPausedByIncident: shouldAutoPause ? true : liveRace.autoPausedByIncident,
        trackCondition: activeCondition,
        weatherForecast: weatherStep.forecast,
        trackHazardLevel: nextHazardLevel,
        unnecessaryNeutralizationLaps: simStep.nextUnnecessaryNeutralizationLaps,
        lapsUnderCaution: updatedLapsUnderCaution,
        rainConsulted,
        raceExcitement: simStep.nextRaceExcitement,
        reputationDelta: cumulativeRepDelta,
        pitStopHistory: nextPitHistory,
        radioFeed: nextRadioFeed,
        drivers: activeDrivers,
        incidentsQueue: newIncidents,
        incidentHistory: nextHistory,
      },
    };

    if (nextLap >= liveRace.totalLaps) {
      useRaceTimerStore.getState().resetLapElapsed();
      set(buildRaceFinishUpdate(intermediateState, activeDrivers, { isRedFlag: false }));
      return;
    }

    const nextLapDuration = calcLapDuration(activeSafetyCar, mods.lapPaceMultiplier);
    useRaceTimerStore.getState().resetLapElapsed();

    set({
      funds: intermediateState.funds,
      reputation: updatedReputation,
      finances: intermediateState.finances,
      liveRace: {
        ...intermediateState.liveRace,
        lapDuration: nextLapDuration,
      },
    });
  },

  // 4. Pengendalian Bendera oleh Race Director
  setSafetyCar: (status) => {
    set((state) => {
      const { liveRace } = state;
      if (liveRace.safetyCar === status) return state;

      const isRed = status === 'Red Flag';
      const isCautionOrRed = status !== 'Green Flag';
      const clearedDebris = isCautionOrRed && (liveRace.trackHazardLevel ?? 0) > 0;

      const activeCondition = liveRace.trackCondition || liveRace.weather || 'Dry';
      const mods = getSimulationModifiers(state.regulations, state.characteristics, activeCondition);
      const currentElapsed = useRaceTimerStore.getState().lapElapsed || 0;
      const currentProgress = liveRace.lapDuration > 0 ? currentElapsed / liveRace.lapDuration : 0;
      const newDuration = calcLapDuration(status, mods.lapPaceMultiplier);
      const newElapsed = Math.min(newDuration - 2, Math.round(currentProgress * newDuration));
      useRaceTimerStore.getState().setLapElapsed(Math.max(0, newElapsed));

      const extraLogs = [];
      if (isRed) {
        extraLogs.push({
          id: 'rf_' + Date.now(),
          lap: liveRace.lap,
          title: 'RED FLAG: Sesi Balapan Ditangguhkan!',
          decisionLog:
            'RACE DIRECTOR: Red Flag resmi dikibarkan. Seluruh mobil diperintahkan masuk ke pit-lane. Sesi balapan dijeda.',
        });
      } else if (clearedDebris) {
        extraLogs.push({
          id: 'clr_' + Date.now(),
          lap: liveRace.lap,
          title: 'MARSHAL CLEARANCE: Puing Lintasan Dibersihkan',
          decisionLog: `RACE DIRECTOR: ${status} diterjunkan tepat waktu untuk membersihkan puing lintasan (+1% Integritas).`,
        });
      }

      const nextRep = clearedDebris ? Math.min(100, state.reputation + 1) : state.reputation;
      const nextRepDelta = clearedDebris
        ? (liveRace.reputationDelta || 0) + 1
        : liveRace.reputationDelta || 0;

      return {
        reputation: nextRep,
        liveRace: {
          ...liveRace,
          safetyCar: status,
          isPaused: isRed ? true : liveRace.isPaused,
          lapDuration: newDuration,
          trackHazardLevel: clearedDebris ? 0 : liveRace.trackHazardLevel ?? 0,
          reputationDelta: nextRepDelta,
          incidentHistory:
            extraLogs.length > 0
              ? [...extraLogs, ...liveRace.incidentHistory]
              : liveRace.incidentHistory,
        },
      };
    });
  },

  resumeFromRedFlag: (restartFlag = 'Green Flag') => {
    const state = get();
    const { liveRace } = state;
    const mods = getSimulationModifiers(state.regulations, state.characteristics, liveRace.weather);
    const newDuration = calcLapDuration(restartFlag, mods.lapPaceMultiplier);
    const restartNotice = {
      id: 'restart_' + Date.now(),
      lap: liveRace.lap,
      title: `🟢 RESTART SESI: ${restartFlag}`,
      decisionLog: `RACE DIRECTOR: Sesi balapan dilanjutkan kembali dengan status ${restartFlag}!`,
    };

    useRaceTimerStore.getState().resetLapElapsed();
    set({
      liveRace: {
        ...liveRace,
        safetyCar: restartFlag,
        isPaused: false,
        lapDuration: newDuration,
        incidentHistory: [restartNotice, ...liveRace.incidentHistory],
      },
    });
  },

  callRedFlagFinish: () => {
    const state = get();
    useRaceTimerStore.getState().resetLapElapsed();
    set(buildRaceFinishUpdate(state, state.liveRace.drivers, { isRedFlag: true }));
  },

  tickRaceSecond: (delta = 1) => {
    const state = get();
    const { liveRace } = state;
    if (!liveRace.isRacing || liveRace.isFinished || liveRace.isPaused) return;

    const mult = liveRace.simSpeed || 1;
    const currentElapsed = useRaceTimerStore.getState().lapElapsed || 0;
    const newElapsed = currentElapsed + delta * mult;

    if (newElapsed >= (liveRace.lapDuration || 72)) {
      get().tickLiveRace();
    } else {
      useRaceTimerStore.getState().setLapElapsed(newElapsed);
    }
  },

  setSimSpeed: (speed) => {
    set((state) => ({
      liveRace: {
        ...state.liveRace,
        simSpeed: speed,
      },
    }));
  },

  // 5. Keputusan Vonis Stewards / Konsultasi Radio atas Insiden Live
  resolveLiveIncident: (incidentId, rawDecisionKey) => {
    const state = get();
    const { liveRace } = state;
    const inc = liveRace.incidentsQueue.find((i) => i.id === incidentId);
    if (!inc) return;

    const activeCondition = liveRace.trackCondition || liveRace.weather || 'Dry';
    let decisionKey = rawDecisionKey;
    let delegateNote = null;

    if (rawDecisionKey === 'delegate_assistant') {
      const auto = pickAssistantAutoDecision(inc, { trackCondition: activeCondition });
      decisionKey = auto.decisionKey;
      delegateNote = auto.radioMessage;
    }

    let decisionLog = '';
    let radioConfirm = '';
    let penaltyImpactSeconds = 0;
    let fineToLeague = 0;
    let scToTrigger = liveRace.safetyCar;
    let nextHazardLevel = liveRace.trackHazardLevel ?? 0;
    let repChange = 0;

    if (decisionKey === 'no_action') {
      if (inc.type === 'collision' && scToTrigger === 'Green Flag') {
        nextHazardLevel = 2;
        decisionLog = `VONIS STEWARDS: No Further Action untuk insiden ${inc.title}. PERINGATAN: Puing lintasan tetap aktif di Green Flag!`;
        radioConfirm = 'Deputy Elena: Baik Chief, Green Flag dipertahankan. Hati-hati, Marshal melaporkan masih ada puing di trek.';
      } else {
        decisionLog = `VONIS STEWARDS: Tidak ada tindakan lebih lanjut (No Further Action) untuk insiden ${inc.title}. Dinyatakan insiden balap normal.`;
        radioConfirm = 'Deputy Elena: Copy Chief, sesi dilanjutkan dengan Green Flag.';
      }
    } else if (decisionKey === 'time_penalty_5s') {
      decisionLog = `VONIS STEWARDS: Penalti waktu +5 Detik dijatuhkan kepada ${inc.involved[0]} atas manuver pelanggaran.`;
      radioConfirm = `Deputy Elena: Penalti +5 detik sudah dicatat di transponder ${inc.involved[0]}.`;
      penaltyImpactSeconds = 5;
    } else if (decisionKey === 'stop_go_10s') {
      decisionLog = `VONIS STEWARDS: Penalti 10-Second Stop-and-Go dijatuhkan kepada ${inc.involved[0]}!`;
      radioConfirm = `Deputy Elena: Putusan tegas! Penalti 10s Stop & Go dikirimkan ke tim ${inc.involved[0]}.`;
      penaltyImpactSeconds = 10;
    } else if (decisionKey === 'fine_team_250k' || decisionKey === 'fine_team_50k') {
      decisionLog = `VONIS STEWARDS: Tim ${inc.teamName || inc.involved[0]} dijatuhi denda sebesar $250,000 disetor ke kas liga.`;
      radioConfirm = `Deputy Elena: Notifikasi denda $250,000 resmi dikirimkan ke ${inc.teamName || inc.involved[0]}.`;
      fineToLeague = 250_000;
    } else if (decisionKey === 'deploy_vsc') {
      decisionLog = `RACE DIRECTOR: Virtual Safety Car (VSC) diaktifkan guna evakuasi lintasan & pembersihan puing.`;
      radioConfirm = 'Deputy Elena: Virtual Safety Car diaktifkan! Marshal sedang bergerak menyapu lintasan.';
      scToTrigger = 'Virtual Safety Car';
      if (nextHazardLevel > 0) {
        nextHazardLevel = 0;
        repChange += 1;
      }
    } else if (decisionKey === 'deploy_sc') {
      decisionLog = `RACE DIRECTOR: Full Safety Car (SC) resmi diterjunkan ke lintasan! Seluruh mobil merapatkan barisan.`;
      radioConfirm = 'Deputy Elena: Safety Car keluar dari pit-lane sekarang, seluruh barisan merapat aman.';
      scToTrigger = 'Safety Car';
      if (nextHazardLevel > 0) {
        nextHazardLevel = 0;
        repChange += 1;
      }
    } else if (decisionKey === 'deploy_red_flag') {
      decisionLog = `RACE DIRECTOR: ALL RED — Red Flag resmi dikibarkan! Sesi dihentikan sementara di pit lane.`;
      radioConfirm = 'Deputy Elena: All Red! Bendera merah dikibarkan, seluruh mobil kembali masuk pit lane.';
      scToTrigger = 'Red Flag';
      if (nextHazardLevel > 0) {
        nextHazardLevel = 0;
        repChange += 1;
      }
    }

    const withPenalties = liveRace.drivers.map((d) => {
      if (d.id === inc.driver1Id && penaltyImpactSeconds > 0) {
        return {
          ...d,
          penaltySeconds: (d.penaltySeconds || 0) + penaltyImpactSeconds,
        };
      }
      return d;
    });

    const updatedDrivers =
      penaltyImpactSeconds > 0 ? sortDriversByCumulativeTime(withPenalties) : withPenalties;

    const newTx =
      fineToLeague > 0
        ? [
            {
              id: 'tx_fine_' + Date.now(),
              label: `Denda Insiden Pit-Lane Grand Prix`,
              amount: fineToLeague,
              type: 'income',
              week: state.racesCompleted + 1,
            },
            ...state.finances.recentTransactions,
          ]
        : state.finances.recentTransactions;

    const mods = getSimulationModifiers(state.regulations, state.characteristics, activeCondition);
    const updatedLapDuration =
      scToTrigger !== liveRace.safetyCar
        ? calcLapDuration(scToTrigger, mods.lapPaceMultiplier)
        : liveRace.lapDuration;

    const isRedFlagTriggered = scToTrigger === 'Red Flag';
    const nextPausedState = isRedFlagTriggered
      ? true
      : liveRace.autoPausedByIncident
      ? false
      : liveRace.isPaused;

    set({
      funds: state.funds + fineToLeague,
      reputation: Math.max(10, Math.min(100, state.reputation + repChange)),
      finances: {
        ...state.finances,
        recentTransactions: newTx,
      },
      liveRace: {
        ...liveRace,
        safetyCar: scToTrigger,
        isPaused: nextPausedState,
        autoPausedByIncident: false,
        lapDuration: updatedLapDuration,
        trackHazardLevel: nextHazardLevel,
        reputationDelta: (liveRace.reputationDelta || 0) + repChange,
        drivers: updatedDrivers,
        incidentsQueue: liveRace.incidentsQueue.filter((i) => i.id !== incidentId),
        incidentHistory: [
          { id: inc.id, lap: inc.lap, title: inc.title, decisionLog },
          ...liveRace.incidentHistory,
        ],
        radioFeed: appendRadioEntries(liveRace.radioFeed, [
          {
            lap: liveRace.lap,
            category: 'DEPUTY',
            text: delegateNote || radioConfirm,
          },
        ]),
      },
    });
  },

  exitRaceView: () => {
    useRaceTimerStore.getState().resetLapElapsed();
    set((state) => ({
      liveRace: {
        ...state.liveRace,
        isRacing: false,
        isFinished: false,
        autoPausedByIncident: false,
      },
    }));
  },

  togglePauseRace: () => {
    set((state) => ({
      liveRace: {
        ...state.liveRace,
        isPaused: !state.liveRace.isPaused,
        autoPausedByIncident: false,
      },
    }));
  },
});
