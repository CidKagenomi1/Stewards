import worldCircuitsData from '../../data/worldCircuits.json';
import {
  INITIAL_RACE_SETUP,
  INITIAL_WEEKEND_STATE,
  INITIAL_LIVE_RACE,
  MIN_ACTIVE_GRID_TEAMS,
  MAX_ACTIVE_GRID_TEAMS,
} from '../initialState.js';
import { useRaceTimerStore } from '../useRaceTimerStore.js';
import {
  getSimulationModifiers,
  calculateGrandPrixFinancials,
  buildTestSessionReport,
} from '../../engine/regulationModifiers.js';
import {
  generatePostRaceScrutineeringIssues,
  resolveOpenScrutineeringIssuesByFia,
  buildGreyAreaScrutineeringIssue,
} from '../../engine/scrutineeringEngine.js';
import {
  evaluateGreyAreaHardwareDetection,
  appendGreyAreaDossierEntries,
  evaluatePostSeasonTribunal,
} from '../../engine/greyAreaEngine.js';
import {
  calculateRaceClassificationPoints,
  applyRaceResultToStandings,
  sortConstructorStandings,
  getRealisticLapCount,
} from '../../engine/championshipEngine.js';
import {
  getRedFlagFinishRule,
  advanceDynamicWeather,
  simulateRaceLap,
  getGridHeatModifier,
  debrisPctToHazardLevel,
  getTrackGripPct,
  formatRedFlagRestartGrid,
} from '../../engine/raceSimulationEngine.js';
import {
  getWeekendSessions,
  getSprintLapCount,
  buildWeekendDriverPool,
  simulateQualifyingPhase,
  simulateFullQualifying,
  calculateSprintClassificationPoints,
  fastForwardRaceToFinish,
} from '../../engine/weekendEngine.js';
import {
  evaluatePostRaceDriverDynamics,
  applyUpgradeAdaptationToDrivers,
  TRAINING_PROGRAMS,
} from '../../engine/driverDynamicsEngine.js';
import {
  buildIncidentBriefing,
  pickAssistantAutoDecision,
  shouldControlAutoResumeGreenFlag,
  buildOvertakeCommentary,
  buildDramaRadioEntries,
  buildStewardsReactionRadio,
  pickSectorIncidentForm,
  getSectorFlagLabel,
  createSubLapVscPlan,
  createSectorYellowPlan,
  advanceCautionTimer,
} from '../../engine/raceAssistantEngine.js';
import {
  executeSetDriverPaceMode,
  executeSetDriverErsMode,
  executeTriggerDriverPushToPass,
  executeRequestDriverPitStop,
  executeIssueTeamOrder,
  executeTickRedFlagSecond,
} from '../../application/pitWallUseCases.js';
import {
  advanceTeamRdProjects,
  calculateTeamCrashBill,
  calculateTeamRacePrize,
  evaluateSponsorRacePayouts,
  updateManagedDriversMorale,
  evaluateGreyAreaDetection,
  evaluateBoardConfidenceDelta,
  evaluateRaceControlFlagProposal,
  RD_DEPARTMENTS,
  ALL_RD_DEPARTMENTS,
  PUSH_TO_PASS_QUOTA,
  getRegulationPitWallCapabilities,
  maybeGenerateMidSeasonFiaDirective,
  hasPlayerWonConstructorChampionship,
} from '../../engine/teamPrincipalEngine.js';
import {
  recordSuspicionEvent,
  evaluatePostRaceSuspicion,
  evaluatePostRaceIntegrityConsequences,
  GREY_AREA_CAUGHT_SUSPICION_DELTA,
  REJECTED_FLAG_PROPOSAL_SUSPICION_DELTA,
  REJECTED_FLAG_PROPOSAL_THRESHOLD,
  MAX_SUSPICION_LOG_ENTRIES,
} from '../../engine/governanceEngine.js';
import {
  evaluateRivalCounterProtest,
  clampPoliticalCapital,
  clampHostility,
  FRIVOLOUS_PROTEST_PC_PENALTY,
  FRIVOLOUS_PROTEST_REP_PENALTY,
  FRIVOLOUS_PROTEST_HOSTILITY_GAIN,
  INITIAL_POLITICAL_CAPITAL,
} from '../../engine/politicsEngine.js';
import {
  INITIAL_TEAM_PRINCIPAL_STATE,
  getTeamPrincipalTeamState,
  patchTeamPrincipalTeamState,
  appendTeamTransaction,
} from '../../domain/teamPrincipalState.js';
import {
  ensureTeamCarDesign,
  evaluateCarDesign,
  detuneDesignToLegal,
  syncTeamLoopholesWithDesign,
  normalizeCarSetup,
} from '../../engine/rdDesignEngine.js';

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
  return [...stamped, ...existing].slice(0, 50);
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

function applySafetyCarTransition(state, status, options = {}) {
  const { liveRace } = state;
  if (liveRace.safetyCar === status) return state;

  const isRed = status === 'Red Flag';
  const isGreen = status === 'Green Flag';
  const isVsc = status === 'Virtual Safety Car';
  const isSc = status === 'Safety Car';
  const isSectorYellow =
    typeof status === 'string' &&
    (status.startsWith('Yellow Flag') || status.startsWith('Double Yellow'));
  const isCautionOrRed = !isGreen;
  const currentDebrisPct = liveRace.debrisPct ?? 0;
  const hadDebris = currentDebrisPct >= 20 || (liveRace.trackHazardLevel ?? 0) > 0;

  let nextDebrisPct = currentDebrisPct;
  let nextDebrisSector = liveRace.debrisSector ?? null;
  if (isRed) {
    nextDebrisPct = 0;
    nextDebrisSector = null;
  } else if (isCautionOrRed && currentDebrisPct > 0) {
    const clearAmt =
      isSc
        ? 70
        : isVsc
        ? 45
        : 30;
    nextDebrisPct = Math.max(0, currentDebrisPct - clearAmt);
    if (nextDebrisPct < 20) nextDebrisSector = null;
  }
  const nextHazardLevel = isRed ? 0 : debrisPctToHazardLevel(nextDebrisPct);
  const clearedDebris = isCautionOrRed && hadDebris && nextHazardLevel === 0;

  const activeCondition = liveRace.trackCondition || liveRace.weather || 'Dry';
  const mods = getSimulationModifiers(state.regulations, state.characteristics, activeCondition);
  const currentElapsed = useRaceTimerStore.getState().lapElapsed || 0;
  const currentProgress = liveRace.lapDuration > 0 ? currentElapsed / liveRace.lapDuration : 0;
  const newDuration = calcLapDuration(status, mods.lapPaceMultiplier);
  const newElapsed = Math.min(newDuration - 2, Math.round(currentProgress * newDuration));
  useRaceTimerStore.getState().setLapElapsed(Math.max(0, newElapsed));

  let vscFields = {
    vscElapsedSec: 0,
    vscTargetSec: 0,
    vscEndingSoon: false,
    vscEscalationPlan: null,
  };
  let nextSectorYellowTimer = null;
  let nextActiveSectorIncident = liveRace.activeSectorIncident ?? null;
  let nextLastEscalationNotice = liveRace.lastEscalationNotice ?? null;

  if (isVsc) {
    const vscPlan = createSubLapVscPlan({
      lapDuration: newDuration,
      incident: options.incident || liveRace.activeSectorIncident || null,
      sector: options.sector ?? nextDebrisSector ?? liveRace.activeSectorIncident?.sector ?? 2,
      trackCondition: activeCondition,
      debrisPct: nextDebrisPct,
      lap: liveRace.lap || 1,
      totalLaps: liveRace.totalLaps || 15,
    });
    vscFields = {
      vscElapsedSec: vscPlan.vscElapsedSec,
      vscTargetSec: vscPlan.vscTargetSec,
      vscEndingSoon: vscPlan.vscEndingSoon,
      vscEscalationPlan: vscPlan.escalationPlan,
    };
  } else if (isSectorYellow && options.managedByAssistant) {
    const matchSec = status.match(/Sector (\d)/);
    const secNum = matchSec ? Number(matchSec[1]) : nextDebrisSector || 1;
    nextSectorYellowTimer = createSectorYellowPlan({
      lapDuration: newDuration,
      sector: secNum,
      isDouble: status.startsWith('Double Yellow'),
    });
  } else if (isGreen) {
    nextActiveSectorIncident = null;
    nextLastEscalationNotice = null;
  }

  const extraLogs = [];
  if (isRed) {
    extraLogs.push({
      id: 'rf_' + Date.now(),
      lap: liveRace.lap,
      title: 'RED FLAG: Sesi Balapan Ditangguhkan!',
      decisionLog:
        'RACE DIRECTOR: Red Flag resmi dikibarkan. Seluruh mobil masuk pit-lane. Waktu penundaan terus berjalan hingga Restart diinstruksikan.',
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
  const nextTrackGripPct = getTrackGripPct({
    lap: liveRace.lap || 1,
    totalLaps: liveRace.totalLaps || 53,
    trackWetnessPct: liveRace.trackWetnessPct ?? 0,
    debrisPct: nextDebrisPct,
  });

  const isSeasonSession =
    (liveRace.sessionMode || state.raceSetup?.sessionMode || 'season') === 'season';

  return {
    reputation: isSeasonSession ? nextRep : state.reputation,
    liveRace: {
      ...liveRace,
      safetyCar: status,
      redFlagElapsedSec: 0,
      isPaused: isRed && liveRace.autoPausedByIncident ? false : liveRace.isPaused,
      autoPausedByIncident: isRed ? false : liveRace.autoPausedByIncident,
      lapDuration: newDuration,
      debrisPct: nextDebrisPct,
      debrisSector: nextDebrisSector,
      trackGripPct: nextTrackGripPct,
      trackHazardLevel: nextHazardLevel,
      ...vscFields,
      sectorYellowTimer: nextSectorYellowTimer,
      activeSectorIncident: nextActiveSectorIncident,
      lastEscalationNotice: nextLastEscalationNotice,
      reputationDelta: isSeasonSession ? nextRepDelta : liveRace.reputationDelta || 0,
      incidentHistory:
        extraLogs.length > 0
          ? [...extraLogs, ...liveRace.incidentHistory]
          : liveRace.incidentHistory,
    },
  };
}

function makeRoundKey(state) {
  const sessionMode = state.raceSetup?.sessionMode || 'season';
  const circuitId = state.raceSetup?.circuitId || state.selectedCircuitId || 'monza';
  if (sessionMode === 'season') {
    return `season_${state.season || 1}_r${state.currentRoundIndex ?? 0}_${circuitId}`;
  }
  return `${sessionMode}_${circuitId}`;
}

function createFreshWeekendState(roundKey = null, sprintWeekend = false) {
  return {
    ...INITIAL_WEEKEND_STATE,
    roundKey,
    sprintWeekend: Boolean(sprintWeekend),
    sessions: getWeekendSessions(Boolean(sprintWeekend)),
  };
}

function resolveWeekendState(state) {
  const roundKey = makeRoundKey(state);
  const existing = state.weekendState;
  if (existing && existing.roundKey === roundKey) {
    return existing;
  }
  return createFreshWeekendState(roundKey, Boolean(state.raceSetup?.sprintRace));
}

function bridgeRaceSetupToWeekendState(state, mergedSetup, patch = {}) {
  const nextSelectedCircuitId = mergedSetup.circuitId || state.selectedCircuitId;
  let wk = resolveWeekendState({
    ...state,
    selectedCircuitId: nextSelectedCircuitId,
    raceSetup: mergedSetup,
  });

  if (patch.sprintRace !== undefined) {
    const sprintEnabled = Boolean(patch.sprintRace);
    const nextSessions = getWeekendSessions(sprintEnabled);
    const prevSession = wk.sessions?.[wk.currentStepIndex] || 'race';

    let nextStepIndex = 0;
    if (sprintEnabled) {
      if ((wk.currentStepIndex || 0) === 0 && !wk.activeQualifying && !wk.qualifyingResult) {
        nextStepIndex = 0;
      } else {
        const mappedIdx = nextSessions.indexOf(prevSession);
        nextStepIndex = mappedIdx >= 0 ? mappedIdx : 0;
      }
    } else if (prevSession === 'sprint_qualifying' || prevSession === 'sprint_race') {
      nextStepIndex = wk.qualifyingResult ? nextSessions.indexOf('race') : 0;
    } else {
      const mappedIdx = nextSessions.indexOf(prevSession);
      nextStepIndex = mappedIdx >= 0 ? mappedIdx : 0;
    }

    wk = {
      ...wk,
      sprintWeekend: sprintEnabled,
      sessions: nextSessions,
      currentStepIndex: Math.max(0, Math.min(nextSessions.length - 1, nextStepIndex)),
    };
  }

  return {
    selectedCircuitId: nextSelectedCircuitId,
    weekendState: wk,
  };
}

function buildWeekendRecap(state, wkOverride = null) {
  const sessionMode = state.raceSetup?.sessionMode || state.liveRace?.sessionMode || 'season';
  if (sessionMode === 'test') return null;
  const wk = wkOverride || state.weekendState || {};
  return {
    sprintWeekend: Boolean(wk.sprintWeekend),
    poleSitter: wk.qualifyingResult?.poleSitter || null,
    sprintWinner: wk.sprintResult?.winnerName
      ? {
          name: wk.sprintResult.winnerName,
          teamName: wk.sprintResult.winnerTeam,
          teamColor: wk.sprintResult.winnerTeamColor,
        }
      : null,
  };
}

function buildStartingDriversFromGrid(state, customGrid, initialTrackCondition, isSprint = false) {
  const activeTeams = state.teams.filter((t) => t.licenseActive);
  const activeCircuit =
    (state.circuits || []).find((c) => c.id === state.raceSetup?.circuitId) ||
    state.circuits?.[0] ||
    null;
  const pool = buildWeekendDriverPool(
    activeTeams,
    state.regulations,
    state.characteristics,
    initialTrackCondition,
    activeCircuit
  );

  const gridOrderMap = new Map(
    Array.isArray(customGrid)
      ? customGrid.map((entry, idx) => [entry.driverId || entry.id, entry.gridPosition || idx + 1])
      : []
  );

  const teamSetupMap = new Map(
    activeTeams.map((t) => [t.id, normalizeCarSetup(t?.carSetup)])
  );
  const pitWallCaps = getRegulationPitWallCapabilities(state.regulations);

  const enriched = pool.map((driver) => {
    const isManaged = Boolean(state.managedTeamId && driver.teamId === state.managedTeamId);
    const teamSetup = isManaged ? teamSetupMap.get(driver.teamId) : null;
    return {
      ...driver,
      bestLapScore: driver.pace,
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
          : isSprint
          ? 'Soft'
          : Math.random() > 0.45
          ? 'Medium'
          : 'Soft',
      tyreWear: 100,
      trackLimitStrikes: 0,
      penaltySeconds: 0,
      dnf: false,
      dnfReason: '',
      paceMode: teamSetup?.startEngineMode || 'balanced',
      ersMode:
        teamSetup && pitWallCaps.ersEnabled ? teamSetup.startEnergyMode : 'balanced',
      ersCharge: 80,
      p2pRemaining: PUSH_TO_PASS_QUOTA,
      p2pActive: false,
      pitRequest: null,
      lastStrategyLap: 0,
    };
  });

  if (gridOrderMap.size > 0) {
    enriched.sort(
      (a, b) => (gridOrderMap.get(a.id) ?? 999) - (gridOrderMap.get(b.id) ?? 999)
    );
  } else {
    enriched.sort((a, b) => b.pace - a.pace);
  }

  return enriched.map((d, index) => {
    const initGap = Number((index * 0.85).toFixed(2));
    return {
      ...d,
      gridPosition: index + 1,
      position: index + 1,
      positionDelta: 0,
      gapToLeader: initGap,
      intervalSeconds: index === 0 ? 0 : 0.85,
      totalRaceTimeSec: initGap,
    };
  });
}

function buildSprintFinishUpdate(state, updatedDrivers, { isRedFlag = false } = {}) {
  const { liveRace } = state;
  const sessionMode = liveRace.sessionMode || state.raceSetup?.sessionMode || 'season';
  const podium = updatedDrivers.filter((d) => !d.dnf).slice(0, 3);
  const awardPoints = sessionMode === 'season';
  const sprintResult = calculateSprintClassificationPoints(updatedDrivers, { awardPoints });

  const standingsUpdate = awardPoints
    ? applyRaceResultToStandings(
        state.driverStandings,
        state.constructorStandings,
        sprintResult,
        state.teams,
        { isSprint: true }
      )
    : {
        driverStandings: state.driverStandings,
        constructorStandings: state.constructorStandings,
      };

  const winnerEntry = podium[0] || sprintResult.classification.find((c) => !c.dnf);
  const sprintSummary = {
    winnerDriverId: winnerEntry?.id || winnerEntry?.driverId || null,
    winnerName: winnerEntry?.name || '-',
    winnerTeam: winnerEntry?.teamName || '-',
    winnerTeamColor: winnerEntry?.teamColor || '#E10600',
    reverseGridApplied: Boolean(state.regulations?.reverseGridSprints),
    classification: sprintResult.classification,
    completedInLaps: isRedFlag ? liveRace.lap : liveRace.totalLaps,
  };

  const sprintNews =
    sessionMode === 'season'
      ? [
          {
            id: nextUid('news_sprint'),
            week: (state.racesCompleted ?? 0) + 1,
            headline: `SPRINT RACE ${liveRace.circuit?.name?.toUpperCase()}: ${sprintSummary.winnerName} REBUT POSISI TERDEPAN!`,
            category: 'Sprint Result',
            content: `${sprintSummary.winnerName} (${sprintSummary.winnerTeam}) menjuarai Sprint Race (${sprintSummary.completedInLaps} Laps) dan meraih +8 poin kejuaraan.`,
          },
        ]
      : [];

  const wk = resolveWeekendState(state);
  const sprintIdx = wk.sessions.indexOf('sprint_race');
  const nextStepIndex =
    sprintIdx >= 0 ? Math.max(wk.currentStepIndex, sprintIdx + 1) : wk.currentStepIndex + 1;

  return {
    driverStandings: standingsUpdate.driverStandings,
    constructorStandings: standingsUpdate.constructorStandings,
    newsFeed: sprintNews.length > 0 ? [...sprintNews, ...state.newsFeed] : state.newsFeed,
    weekendState: {
      ...wk,
      currentStepIndex: nextStepIndex,
      sprintResult: sprintSummary,
    },
    liveRace: {
      ...liveRace,
      raceType: 'sprint',
      lap: isRedFlag ? liveRace.lap : liveRace.totalLaps,
      isRacing: false,
      isFinished: true,
      isPaused: false,
      drivers: updatedDrivers,
      podium,
      raceClassification: sprintResult.classification,
      fastestLap: sprintResult.fastestLap,
      redFlagRule: null,
      redFlagElapsedSec: 0,
      reputationDelta: 0,
      financialReward: 0,
      rewardBreakdown: null,
      incidentsQueue: [],
    },
  };
}

function buildRaceFinishUpdate(state, updatedDrivers, { isRedFlag = false, wkOverride = null } = {}) {
  const { liveRace } = state;
  const sessionMode = liveRace.sessionMode || 'season';
  const activeCondition = liveRace.trackCondition || liveRace.weather || 'Dry';
  const mods = getSimulationModifiers(state.regulations, state.characteristics, activeCondition);
  const podium = updatedDrivers.filter((d) => !d.dnf).slice(0, 3);
  const weekendRecap = buildWeekendRecap(state, wkOverride);
  const freshWeekend = createFreshWeekendState(null, Boolean(state.raceSetup?.sprintRace));

  const rfRule = isRedFlag ? getRedFlagFinishRule(liveRace.lap, liveRace.totalLaps) : null;
  const pointsMultiplier =
    sessionMode === 'test' ? 0 : rfRule ? rfRule.pointsMultiplier : 1;
  const allowFastestLapBonus =
    sessionMode === 'test' ? false : rfRule ? rfRule.allowFastestLapBonus : true;

  const isSeasonFinale =
    sessionMode === 'season' &&
    (state.currentRoundIndex ?? 0) >= Math.max(0, (state.calendar?.length || 1) - 1);
  const raceResult = calculateRaceClassificationPoints(updatedDrivers, state.regulations, {
    pointsMultiplier,
    allowFastestLapBonus,
    isSeasonFinale,
  });

  if (sessionMode !== 'season') {
    const testReport =
      sessionMode === 'test'
        ? buildTestSessionReport({
            drivers: updatedDrivers,
            classification: raceResult.classification,
            teams: state.teams,
            regulations: state.regulations,
            characteristics: state.characteristics,
            trackCondition: activeCondition,
            totalLaps: isRedFlag ? liveRace.lap : liveRace.totalLaps,
          })
        : null;

    return {
      weekendState: freshWeekend,
      liveRace: {
        ...liveRace,
        raceType: 'gp',
        weekendRecap,
        testReport,
        lap: isRedFlag ? liveRace.lap : liveRace.totalLaps,
        isRacing: false,
        isFinished: true,
        isPaused: false,
        drivers: updatedDrivers,
        podium,
        raceClassification: raceResult.classification,
        fastestLap: raceResult.fastestLap,
        redFlagRule: rfRule,
        reputationDelta: 0,
        financialReward: 0,
        rewardBreakdown: null,
        incidentsQueue: [],
      },
    };
  }

  const raceExcitement = liveRace.raceExcitement ?? 78;
  const unnecessaryNeutralizationLaps = liveRace.unnecessaryNeutralizationLaps ?? 0;

  const gpFin = calculateGrandPrixFinancials({
    regulations: state.regulations,
    characteristics: state.characteristics,
    teams: state.teams,
    fans: state.fans,
    reputation: state.reputation,
    raceExcitement,
    rfRule,
    activeCondition,
  });

  const {
    sanctionFee,
    ticketGate,
    tvBonus,
    franchiseFee,
    luxuryTax,
    operatingCost,
    refundPenalty,
    netProfit: totalReward,
  } = gpFin;
  const baseFans = rfRule ? rfRule.fansDelta : 45_000;
  const fansGained =
    baseFans >= 0 ? Math.round(baseFans * mods.fanGrowthMultiplier) : baseFans;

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

  const postRaceIssues =
    rfRule?.tier === 'aborted_under_25'
      ? []
      : generatePostRaceScrutineeringIssues({
          regulations: state.regulations,
          teams: state.teams,
          existingIssues: state.issues,
          circuitName: liveRace.circuit?.name || 'Grand Prix',
          week: (state.racesCompleted ?? 0) + 1,
        });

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
          raceSummary: {
            season: state.season,
            round: currentRoundObj?.round || currentIdx + 1,
            circuitId: entry.circuitId,
            circuitName: liveRace.circuit?.name || entry.circuitName,
            trackCondition: activeCondition,
            weatherMode: liveRace.weatherMode || liveRace.weather || 'Dry',
            totalLaps: liveRace.totalLaps,
            completedInLaps: isRedFlag ? liveRace.lap : liveRace.totalLaps,
            raceExcitement,
            redFlagRule: rfRule
              ? {
                  tier: rfRule.tier,
                  label: rfRule.label,
                  pointsMultiplier: rfRule.pointsMultiplier,
                }
              : null,
            fastestLap: pointsMultiplier > 0 ? raceResult.fastestLap : null,
            weekendRecap,
            sprintClassification:
              (wkOverride || state.weekendState)?.sprintResult?.classification || null,
            classification: raceResult.classification,
            dramaHighlights: (liveRace.dramaHighlights || []).slice(0, 5),
            scrutineeringFindings: postRaceIssues.map((i) => ({
              id: i.id,
              teamId: i.teamId,
              teamName: i.teamName,
              title: i.title,
              category: i.category,
              severity: i.severity,
            })),
          },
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

  const topDrama = liveRace.dramaHighlights?.[0];
  const dramaSuffix = topDrama ? ` Sorotan drama: ${topDrama.title}.` : '';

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
        ? `Balapan dihentikan pada Lap ${liveRace.lap} (${rfRule.label}). Antusiasme penonton: ${raceExcitement}%.${dramaSuffix}`
        : `Podium Grand Prix: P1 ${podium[0]?.name} (${podium[0]?.teamName}), P2 ${podium[1]?.name} (${podium[1]?.teamName}), P3 ${podium[2]?.name} (${podium[2]?.teamName}). Antusiasme balap: ${raceExcitement}%.${dramaSuffix}`,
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

  const scrutineeringNews =
    postRaceIssues.length > 0
      ? [
          {
            id: 'news_scrut_' + Date.now(),
            week: state.racesCompleted + 1,
            headline: `RAZIA SCRUTINEERING GP ${liveRace.circuit?.name.toUpperCase()}: ${postRaceIssues.length} TEMUAN BARU!`,
            category: 'Scrutineering',
            content: postRaceIssues.map((i) => i.title).join(' | '),
          },
        ]
      : [];

  let updatedTeams = state.teams;
  let nextTpState = state.teamPrincipalState;
  const tpNews = [];
  const tpIssues = [];
  let integrityRepDelta = 0;
  let integrityPointsPenalty = 0;
  const primaryManagedId = state.managedTeamId || null;

  const ownedActiveTeams = (state.teams || []).filter(
    (t) => t && t.isOwnedByPlayer && (t.licenseActive || t.id === state.managedTeamId)
  );
  let loanRepaidTotal = 0;
  const loanRepayLeagueTxs = [];
  if (ownedActiveTeams.length > 0) {
    const raceWeek = state.racesCompleted + 1;
    const raceLabel = liveRace.circuit?.name || 'Grand Prix';
    let workingTp = state.teamPrincipalState || { ...INITIAL_TEAM_PRINCIPAL_STATE };
    let caughtGreyCount = 0;
    const caughtGreyLogs = [];
    const postRaceTeamContexts = [];

    ownedActiveTeams.forEach((managedTeam) => {
      const currentTp = workingTp;
      const teamScope = getTeamPrincipalTeamState(currentTp, managedTeam.id);

      const crashBill = calculateTeamCrashBill(managedTeam.id, updatedDrivers);
      const prize = calculateTeamRacePrize(
        managedTeam.id,
        raceResult.classification,
        managedTeam.tier
      );
      const sponsorOutcome = evaluateSponsorRacePayouts(
        managedTeam.id,
        currentTp.activeSponsors || [],
        raceResult.classification,
        updatedDrivers
      );
      const rdOutcome = advanceTeamRdProjects(
        managedTeam,
        currentTp.rdQueue || [],
        Math.random,
        state.regulations
      );
      const teamWithRdAdapt =
        (rdOutcome.completedProjects?.length || 0) > 0
          ? {
              ...rdOutcome.updatedTeam,
              drivers: applyUpgradeAdaptationToDrivers(
                rdOutcome.updatedTeam.drivers,
                rdOutcome.completedProjects.length * 2
              ),
            }
          : rdOutcome.updatedTeam;
      const moraleDrivers = updateManagedDriversMorale(
        teamWithRdAdapt,
        raceResult.classification,
        updatedDrivers
      );
      const classByDriver = new Map(
        (raceResult.classification || []).map((row) => [row.driverId, row])
      );
      let trainingCostTotal = 0;
      const driverDynamicsEvents = [];
      const updatedMoraleDrivers = moraleDrivers.map((d, idx) => {
        const cls = classByDriver.get(d.id);
        const mate = moraleDrivers[idx === 0 ? 1 : 0];
        const mateCls = mate ? classByDriver.get(mate.id) : null;
        const prog = TRAINING_PROGRAMS[d.trainingProgram] || TRAINING_PROGRAMS.recovery;
        if (prog.cost > 0 && (managedTeam.budget || 0) >= trainingCostTotal + prog.cost) {
          trainingCostTotal += prog.cost;
        }
        const dynRes = evaluatePostRaceDriverDynamics({
          driver: d,
          racePosition: cls?.position ?? 12,
          gridPosition: cls?.gridPosition ?? cls?.position ?? 12,
          teammatePosition: mateCls?.position ?? null,
          dnf: Boolean(cls?.dnf),
          dnfReason: cls?.dnfReason ?? null,
          teammateTrait: mate?.trait ?? null,
          isAcademyDriver: Boolean(d.isAcademyLoan || (d.age ?? 25) <= 22),
        });
        if (dynRes.events?.length) {
          driverDynamicsEvents.push(...dynRes.events);
        }
        return dynRes.updatedDriver;
      });
      let nextTeamBudget = Math.max(
        0,
        (managedTeam.budget || 0) +
          prize.totalPrize +
          sponsorOutcome.totalPayout -
          crashBill.totalCost -
          trainingCostTotal
      );
      let nextLoanBalance = teamScope.loanBalance || 0;
      let autoLoanInstallment = 0;
      if (nextLoanBalance > 0 && nextTeamBudget > 0) {
        autoLoanInstallment = Math.min(
          nextLoanBalance,
          Math.max(2_500_000, Math.round((nextLoanBalance * 0.25) / 100_000) * 100_000),
          nextTeamBudget
        );
        if (autoLoanInstallment > 0) {
          nextTeamBudget -= autoLoanInstallment;
          nextLoanBalance = Math.max(0, nextLoanBalance - autoLoanInstallment);
          loanRepaidTotal += autoLoanInstallment;
          loanRepayLeagueTxs.push({
            id: nextUid('tx_fia_loan_repay'),
            label: `Cicilan Pinjaman Bank dari ${managedTeam.name}`,
            amount: autoLoanInstallment,
            type: 'income',
            week: raceWeek,
          });
        }
      }

    let teamPerfAfterGrey = { ...(rdOutcome.updatedTeam.performance || {}) };
    let teamCarDesignAfterGrey = ensureTeamCarDesign(rdOutcome.updatedTeam);
    let teamGreyAreas = [...(managedTeam.activeGreyAreas || [])];
    let teamInstalledGa = [...(managedTeam.installedGreyAreaParts || [])];
    let teamGaToggles = { ...(managedTeam.activeGreyAreaToggles || {}) };
    let teamGaDossier = [...(managedTeam.seasonGreyAreaDossier || [])];
    const teamWonP1 = (raceResult.classification || []).some(
      (c) => c.position === 1 && c.teamId === managedTeam.id && !c.dnf
    );
    const nextConsecutiveP1Wins = teamWonP1 ? (managedTeam.consecutiveP1Wins || 0) + 1 : 0;
    let nextSuspicionMeter = managedTeam.suspicionMeter || 0;
    let teamLoopholes = [...(rdOutcome.updatedTeam.activeLoopholes || [])];
    let teamCompliance =
      rdOutcome.updatedTeam.complianceRating ?? managedTeam.complianceRating ?? 85;
    let caughtGreyReport = null;
    let greyAreaDsqPointsPenalty = 0;

    const gaTel = liveRace.greyAreaTelemetry || {};
    const teamRaceContext = {
      circuit: liveRace.circuit || null,
      safetyCarCount: gaTel.safetyCarCount || 0,
      deployUsageTicks: gaTel.deployUsageByTeam?.[managedTeam.id] || 0,
      lowRpmExposure: gaTel.lowRpmExposureByTeam?.[managedTeam.id] || 0,
    };

    if (teamInstalledGa.length > 0) {
      const hwDet = evaluateGreyAreaHardwareDetection(
        {
          ...rdOutcome.updatedTeam,
          installedGreyAreaParts: teamInstalledGa,
          activeGreyAreaToggles: teamGaToggles,
          complianceRating: teamCompliance,
          consecutiveP1Wins: nextConsecutiveP1Wins,
          suspicionMeter: nextSuspicionMeter,
        },
        state.regulations,
        teamRaceContext
      );
      teamGaDossier = appendGreyAreaDossierEntries(
        teamGaDossier,
        {
          ...rdOutcome.updatedTeam,
          installedGreyAreaParts: teamInstalledGa,
          activeGreyAreaToggles: teamGaToggles,
          consecutiveP1Wins: nextConsecutiveP1Wins,
        },
        teamRaceContext,
        hwDet,
        raceWeek
      );

      if (hwDet.caught && hwDet.detections.length > 0) {
        hwDet.detections.forEach((det) => {
          const detPart = det.item;
          teamInstalledGa = teamInstalledGa.filter((id) => id !== det.partId);
          delete teamGaToggles[det.partId];
          teamLoopholes = teamLoopholes.filter((lbl) => lbl !== detPart.loopholeLabel);
          teamCompliance = Math.min(95, teamCompliance + (detPart.compliancePenalty || 10));
          nextTeamBudget = Math.max(0, nextTeamBudget - det.fineAmount);
          nextSuspicionMeter = Math.min(100, nextSuspicionMeter + 12);

          if (det.dsqOnFail) {
            const teamRacePts = (raceResult.classification || [])
              .filter((c) => c.teamId === managedTeam.id)
              .reduce((sum, c) => sum + (c.points || 0), 0);
            greyAreaDsqPointsPenalty += teamRacePts;
          }

          caughtGreyReport = {
            id: detPart.id,
            name: detPart.name,
            fineAmount: det.fineAmount,
            detectionLayer: det.detectionLayer,
            dsqOnFail: Boolean(det.dsqOnFail),
          };
          caughtGreyCount += 1;
          caughtGreyLogs.push({
            id: nextUid(`susp_${raceWeek}_ga_hw_caught`),
            source: det.triggerType === 'rival_protest' ? 'rival_protest' : 'grey_area_caught',
            delta: GREY_AREA_CAUGHT_SUSPICION_DELTA,
            label: `Black-Ops Grey Area: ${detPart.name} (${managedTeam.name})`,
            round: raceWeek,
          });

          tpIssues.push(
            buildGreyAreaScrutineeringIssue({
              team: managedTeam,
              detection: det,
              circuitName: raceLabel,
              week: raceWeek,
            })
          );
          const fineM = (det.fineAmount / 1_000_000).toFixed(1);
          tpNews.push({
            id: nextUid('news_ga_hw_caught'),
            week: raceWeek,
            headline:
              det.triggerType === 'rival_protest'
                ? `PROTES RIVAL BERHASIL! ${managedTeam.name.toUpperCase()} TERCIDUK ${detPart.name.toUpperCase()}!`
                : `TERCIDUK! ${managedTeam.name.toUpperCase()} KETAHUAN MEMAKAI ${detPart.name.toUpperCase()}!`,
            category: 'Scrutineering',
            content: `${det.detailReason} Komponen dicabut paksa & denda -$${fineM}M${det.dsqOnFail ? ' (poin GP didiskualifikasi!)' : ''}.`,
          });
        });
        if (hwDet.triggeredRivalProtest) {
          nextSuspicionMeter = Math.min(100, nextSuspicionMeter + 10);
        }
      } else if (teamWonP1) {
        nextSuspicionMeter = Math.min(100, nextSuspicionMeter + 8);
      }
    }

    const greyCheck = evaluateGreyAreaDetection(
      {
        ...rdOutcome.updatedTeam,
        carDesign: teamCarDesignAfterGrey,
        activeGreyAreas: teamGreyAreas,
        installedGreyAreaParts: [],
        complianceRating: teamCompliance,
      },
      state.regulations
    );
    if (greyCheck.caught && greyCheck.item) {
      const caughtItem = greyCheck.item;
      const isRdDesignCatch = greyCheck.source === 'rd_design' && greyCheck.violation;
      if (isRdDesignCatch) {
        teamCarDesignAfterGrey = detuneDesignToLegal(
          teamCarDesignAfterGrey,
          state.regulations,
          greyCheck.violation.subId
        );
        const rollbackEval = evaluateCarDesign(teamCarDesignAfterGrey, state.regulations);
        teamPerfAfterGrey = {
          ...teamPerfAfterGrey,
          ...rollbackEval.dominantStats,
        };
        teamLoopholes = syncTeamLoopholesWithDesign(
          teamLoopholes,
          rollbackEval.greyAreaViolations
        );
        teamCompliance = Math.min(95, teamCompliance + (greyCheck.violation.compliancePenalty || 8));
      } else {
        Object.entries(caughtItem.statBoosts || {}).forEach(([statKey, boost]) => {
          teamPerfAfterGrey[statKey] = Math.max(
            40,
            Number(teamPerfAfterGrey[statKey] ?? 70) - boost
          );
        });
        teamGreyAreas = teamGreyAreas.filter((id) => id !== caughtItem.id);
        teamLoopholes = teamLoopholes.filter((lbl) => lbl !== caughtItem.loopholeLabel);
        teamCompliance = Math.min(95, teamCompliance + caughtItem.compliancePenalty);
      }

      nextTeamBudget = Math.max(0, nextTeamBudget - greyCheck.fineAmount);
      caughtGreyReport = {
        id: caughtItem.id,
        name: caughtItem.name,
        fineAmount: greyCheck.fineAmount,
      };
      caughtGreyCount += 1;
      caughtGreyLogs.push({
        id: nextUid(`susp_${raceWeek}_grey_area_caught`),
        source: 'grey_area_caught',
        delta: GREY_AREA_CAUGHT_SUSPICION_DELTA,
        label: `Razia Grey Area: ${caughtItem.name} (${managedTeam.name})`,
        round: raceWeek,
      });
      const fineM = (greyCheck.fineAmount / 1_000_000).toFixed(1);
      const rollbackDetail = isRdDesignCatch
        ? `Desain ${greyCheck.violation.label} dipaksa rollback ke batas allowance legal FIA (${greyCheck.violation.allowance})`
        : `Komponen terlarang ${caughtItem.name} langsung dicabut paksa`;

      tpIssues.push({
        id: nextUid('issue_grey_caught'),
        teamId: managedTeam.id,
        teamName: managedTeam.name,
        title: `TERCIDUK SCRUTINEERING: ${caughtItem.name} (${managedTeam.name})`,
        category: 'Celah Regulasi Teknis',
        severity: 'Critical',
        discoveredWeek: raceWeek,
        description: `Razia pasca-GP ${raceLabel} menemukan desain over-allowance pada ${caughtItem.name}. ${rollbackDetail} dan tim dijatuhi denda -$${fineM}M!`,
        status: 'resolved',
        resolvedBy: 'FIA AI',
        verdictType: 'fine_and_penalty',
        fineAmount: greyCheck.fineAmount,
        reputationImpact: 6,
        resolvedNotes: `Putusan FIA AI: ${rollbackDetail} serta denda -$${fineM}M telah dipotong dari kas tim.`,
      });
      tpNews.push({
        id: nextUid('news_grey_caught'),
        week: raceWeek,
        headline: `RAZIA FIA! ${managedTeam.name.toUpperCase()} TERCIDUK OVER-ALLOWANCE ${caughtItem.name.toUpperCase()}!`,
        category: 'Scrutineering',
        content: `Pengawas teknis membongkar paksa ${caughtItem.name} milik ${managedTeam.name} pasca-GP ${raceLabel} (${rollbackDetail}) dan menjatuhkan denda -$${fineM}M.`,
      });
    }

    driverDynamicsEvents.forEach((ev) => {
      if (ev.type === 'trait_shift') {
        tpNews.push({
          id: nextUid('news_trait_shift'),
          week: raceWeek,
          headline: `EVOLUSI KARAKTER: ${ev.driverName.toUpperCase()} KINI ${ev.toTrait.toUpperCase()}`,
          category: 'Driver Academy & Training',
          content: `Melalui program ${ev.reason}, karakter ${ev.driverName} berevolusi dari ${ev.fromTrait} menjadi ${ev.toTrait}.`,
        });
      } else if (ev.type === 'skill_up') {
        tpNews.push({
          id: nextUid('news_skill_up'),
          week: raceWeek,
          headline: `PENINGKATAN SKILL: ${ev.driverName.toUpperCase()} NAIK KE ${ev.newSkill}`,
          category: 'Driver Academy & Training',
          content: `Hasil latihan dan performa lintasan mengangkat rating skill dasar ${ev.driverName} menjadi ${ev.newSkill}.`,
        });
      }
    });

    if (greyAreaDsqPointsPenalty > 0) {
      integrityPointsPenalty += greyAreaDsqPointsPenalty;
    }

    updatedTeams = updatedTeams.map((t) => {
      if (t.id === managedTeam.id) {
        return {
          ...rdOutcome.updatedTeam,
          carDesign: teamCarDesignAfterGrey,
          performance: teamPerfAfterGrey,
          activeGreyAreas: teamGreyAreas,
          installedGreyAreaParts: teamInstalledGa,
          activeGreyAreaToggles: teamGaToggles,
          seasonGreyAreaDossier: teamGaDossier,
          consecutiveP1Wins: nextConsecutiveP1Wins,
          suspicionMeter: nextSuspicionMeter,
          activeLoopholes: teamLoopholes,
          complianceRating: teamCompliance,
          drivers: updatedMoraleDrivers,
          budget: nextTeamBudget,
        };
      }
      if (!t.licenseActive || !Array.isArray(t.drivers) || t.drivers.length === 0) {
        return t;
      }
      const aiWonP1 = (raceResult.classification || []).some(
        (c) => c.position === 1 && c.teamId === t.id && !c.dnf
      );
      const nextAiP1 = aiWonP1 ? (t.consecutiveP1Wins || 0) + 1 : 0;
      const nextAiDrivers = t.drivers.map((d, idx) => {
        const cls = classByDriver.get(d.id);
        const mate = t.drivers[idx === 0 ? 1 : 0];
        const mateCls = mate ? classByDriver.get(mate.id) : null;
        return evaluatePostRaceDriverDynamics({
          driver: d,
          racePosition: cls?.position ?? 12,
          gridPosition: cls?.gridPosition ?? cls?.position ?? 12,
          teammatePosition: mateCls?.position ?? null,
          dnf: Boolean(cls?.dnf),
          dnfReason: cls?.dnfReason ?? null,
          teammateTrait: mate?.trait ?? null,
          isAcademyDriver: Boolean(d.isAcademyLoan || (d.age ?? 25) <= 22),
        }).updatedDriver;
      });
      return { ...t, drivers: nextAiDrivers, consecutiveP1Wins: nextAiP1 };
    });

    const newTeamTxs = [
      {
        id: nextUid('tx_tp_prize'),
        label: `Hadiah & Stipend GP ${raceLabel} (${prize.totalPoints} Poin)`,
        amount: prize.totalPrize,
        type: 'income',
        week: raceWeek,
      },
    ];
    if (sponsorOutcome.totalPayout > 0) {
      newTeamTxs.unshift({
        id: nextUid('tx_tp_sponsor'),
        label: `Pencairan Sponsor GP ${raceLabel} (${sponsorOutcome.reports.length} kontrak)`,
        amount: sponsorOutcome.totalPayout,
        type: 'income',
        week: raceWeek,
      });
    }
    if (caughtGreyReport) {
      newTeamTxs.unshift({
        id: nextUid('tx_tp_grey_fine'),
        label: `Denda Scrutineering Grey Area (${caughtGreyReport.name})`,
        amount: caughtGreyReport.fineAmount,
        type: 'expense',
        week: raceWeek,
      });
    }
    sponsorOutcome.terminatedSponsors.forEach((sp) => {
      tpNews.push({
        id: nextUid('news_tp_sp_term'),
        week: raceWeek,
        headline: `SPONSOR CABUT: ${sp.name.toUpperCase()} PUTUS KONTRAK DENGAN ${managedTeam.name.toUpperCase()}!`,
        category: 'Teams',
        content: `${sp.name} memutus kontrak secara sepihak setelah gagal memenuhi target (${sp.targetLabel}) 3 balapan beruntun.`,
      });
    });
    sponsorOutcome.expiredSponsors.forEach((sp) => {
      tpNews.push({
        id: nextUid('news_tp_sp_exp'),
        week: raceWeek,
        headline: `KONTRAK SPONSOR SELESAI: ${sp.name.toUpperCase()} (${managedTeam.name.toUpperCase()})`,
        category: 'Teams',
        content: `Masa kerja sama dengan ${sp.name} telah berakhir (total kontribusi $${(
          (sp.totalEarned || 0) / 1_000_000
        ).toFixed(1)}M).`,
      });
    });
    if (autoLoanInstallment > 0) {
      newTeamTxs.unshift({
        id: nextUid('tx_tp_loan_repay'),
        label:
          nextLoanBalance === 0
            ? `Pelunasan Otomatis Pinjaman Bank GP ${raceLabel}`
            : `Cicilan Otomatis Pinjaman Bank GP ${raceLabel} (Sisa $${(nextLoanBalance / 1_000_000).toFixed(1)}M)`,
        amount: autoLoanInstallment,
        type: 'expense',
        week: raceWeek,
      });
    }
    if (crashBill.totalCost > 0) {
      newTeamTxs.unshift({
        id: nextUid('tx_tp_crash'),
        label: `Biaya Perbaikan Crash/DNF GP ${raceLabel} (${crashBill.incidents.length} insiden)`,
        amount: crashBill.totalCost,
        type: 'expense',
        week: raceWeek,
      });
      tpNews.push({
        id: nextUid('news_tp_crash'),
        week: raceWeek,
        headline: `TAGIHAN KERUSAKAN ${managedTeam.name.toUpperCase()}: $${(crashBill.totalCost / 1_000_000).toFixed(1)}M!`,
        category: 'Teams',
        content: `DNF di GP ${raceLabel} memakan biaya perbaikan dari kas tim (${crashBill.incidents.map((i) => `${i.driverName}: ${i.reason}`).join(', ')}).`,
      });
    }

    rdOutcome.completedReports.forEach((report) => {
      const deptLabel =
        ALL_RD_DEPARTMENTS.find((d) => d.id === report.department)?.shortLabel || report.department;
      if (report.failedCorrelation) {
        tpNews.push({
          id: nextUid('news_tp_rd_fail'),
          week: raceWeek,
          headline: `R&D GAGAL KORELASI: ${managedTeam.name.toUpperCase()} (${deptLabel})`,
          category: 'Teams',
          content: `Paket ${report.label} untuk ${deptLabel} tidak memberikan peningkatan performa di lintasan (+0 poin teknis).`,
        });
      } else if (report.forNextSeason) {
        tpNews.push({
          id: nextUid('news_tp_rd_next'),
          week: raceWeek,
          headline: `R&D MUSIM DEPAN SELESAI: ${managedTeam.name.toUpperCase()} (${deptLabel})`,
          category: 'Teams',
          content: `Paket ${report.label} selesai diriset (aturan ADUO) dan siap aktif mulai musim depan (proyeksi ${deptLabel}: ${report.previousStat} → ${report.nextStat}).`,
        });
      } else {
        tpNews.push({
          id: nextUid('news_tp_rd_ok'),
          week: raceWeek,
          headline: `UPGRADE SUKSES: ${managedTeam.name.toUpperCase()} +${report.actualGain} ${deptLabel.toUpperCase()}!`,
          category: 'Teams',
          content: `Paket ${report.label} berhasil terpasang sempurna. Indeks ${deptLabel} naik dari ${report.previousStat} menjadi ${report.nextStat}.`,
        });
      }
    });

    workingTp = {
      ...currentTp,
      rdQueue: rdOutcome.remainingQueue,
      rdHistory: [
        ...rdOutcome.completedReports.map((r) => ({ ...r, completedAtRace: raceWeek })),
        ...(currentTp.rdHistory || []),
      ].slice(0, 30),
      activeSponsors: sponsorOutcome.updatedSponsors,
    };
    workingTp = appendTeamTransaction(workingTp, managedTeam.id, newTeamTxs);
    workingTp = patchTeamPrincipalTeamState(workingTp, managedTeam.id, {
      loanBalance: nextLoanBalance,
    });

    postRaceTeamContexts.push({
      managedTeam,
      teamScope,
      nextTeamBudget,
      prize,
      sponsorOutcome,
      crashBill,
      rdOutcome,
      caughtGreyReport,
    });
    });

    const suspicionOutcome = evaluatePostRaceSuspicion(workingTp.integritySuspicion || 0, {
      hadBiasedActionThisRace: Boolean(workingTp.hadBiasedActionThisRace),
      caughtGreyCount,
    });

    const targetTeamId = primaryManagedId || ownedActiveTeams[0]?.id || null;
    const hasPrimarySponsors = (workingTp.activeSponsors || []).some(
      (s) => s.teamId === targetTeamId
    );
    const integrityConsequence = evaluatePostRaceIntegrityConsequences(
      suspicionOutcome.nextSuspicion,
      { hasActiveSponsors: hasPrimarySponsors, rng: Math.random }
    );

    let nextSuspendedRaces = Math.max(0, (workingTp.raceControlSuspendedRaces || 0) - 1);
    let nextActiveSponsors = workingTp.activeSponsors || [];
    let integrityBoardDelta = 0;

    if (integrityConsequence.triggered) {
      integrityRepDelta = integrityConsequence.reputationDelta;
      const targetTeamName =
        (updatedTeams || []).find((t) => t.id === targetTeamId)?.name || 'Tim Anda';

      if (integrityConsequence.tier === 'ethics_probe') {
        integrityBoardDelta = integrityConsequence.boardDelta;
        if (integrityConsequence.fineAmount > 0 && targetTeamId) {
          updatedTeams = (updatedTeams || []).map((t) =>
            t.id === targetTeamId
              ? { ...t, budget: Math.max(0, (t.budget || 0) - integrityConsequence.fineAmount) }
              : t
          );
          const ctxMatch = postRaceTeamContexts.find((c) => c.managedTeam.id === targetTeamId);
          if (ctxMatch) {
            ctxMatch.nextTeamBudget = Math.max(
              0,
              ctxMatch.nextTeamBudget - integrityConsequence.fineAmount
            );
          }
          workingTp = appendTeamTransaction(workingTp, targetTeamId, {
            id: nextUid('tx_tp_ethics_fine'),
            label: 'Denda Investigasi Dewan Etik FIA',
            amount: integrityConsequence.fineAmount,
            type: 'expense',
            week: raceWeek,
          });
        }
        tpNews.push({
          id: nextUid('news_ethics_probe'),
          week: raceWeek,
          headline: `INVESTIGASI DEWAN ETIK FIA: ${targetTeamName.toUpperCase()} DIDENDA $${(
            integrityConsequence.fineAmount / 1_000_000
          ).toFixed(1)}M!`,
          category: 'Kontroversi',
          content: `Dewan Etik FIA menjatuhkan denda -$${(
            integrityConsequence.fineAmount / 1_000_000
          ).toFixed(1)}M akibat tingginya kecurigaan konflik kepentingan (Reputasi ${integrityConsequence.reputationDelta}%, Board ${integrityConsequence.boardDelta}%).`,
        });
      } else if (integrityConsequence.tier === 'scandal') {
        nextSuspendedRaces = Math.max(
          nextSuspendedRaces,
          integrityConsequence.raceControlSuspendedRaces
        );
        integrityPointsPenalty = integrityConsequence.constructorPointsPenalty;

        if (integrityConsequence.dropSponsor && targetTeamId) {
          const dropped = nextActiveSponsors.find((s) => s.teamId === targetTeamId);
          if (dropped) {
            nextActiveSponsors = nextActiveSponsors.filter(
              (s) => !(s.teamId === targetTeamId && s.id === dropped.id)
            );
            tpNews.push({
              id: nextUid('news_scandal_sponsor'),
              week: raceWeek,
              headline: `SPONSOR MUNDUR AKIBAT SKANDAL: ${dropped.name.toUpperCase()} TINGGALKAN ${targetTeamName.toUpperCase()}!`,
              category: 'Kontroversi',
              content: `${dropped.name} memutus kontrak lebih awal menyusul skandal integritas paddock yang menyeret ${targetTeamName}.`,
            });
          }
        }

        tpNews.push({
          id: nextUid('news_scandal_sanction'),
          week: raceWeek,
          headline: `SKANDAL INTEGRITAS! ${targetTeamName.toUpperCase()} -${integrityPointsPenalty} POIN & RACE CONTROL DIBEKUKAN!`,
          category: 'Kontroversi',
          content: `Dewan Etik FIA menjatuhkan sanksi berat: -${integrityPointsPenalty} poin konstruktor dan pembekuan kendali Race Control selama ${integrityConsequence.raceControlSuspendedRaces} seri.`,
        });
      }
    }

    workingTp = {
      ...workingTp,
      integritySuspicion: suspicionOutcome.nextSuspicion,
      hadBiasedActionThisRace: false,
      rejectedFlagProposalsThisRace: 0,
      raceControlSuspendedRaces: nextSuspendedRaces,
      activeSponsors: nextActiveSponsors,
      suspicionLog: [...caughtGreyLogs, ...(workingTp.suspicionLog || [])].slice(
        0,
        MAX_SUSPICION_LOG_ENTRIES
      ),
    };

    postRaceTeamContexts.forEach((ctx) => {
      const boardOutcome = evaluateBoardConfidenceDelta(ctx.managedTeam, {
        currentConfidence: ctx.teamScope.boardConfidence ?? 75,
        classification: raceResult.classification,
        raceDrivers: updatedDrivers,
        teamBudget: ctx.nextTeamBudget,
        suspicion: suspicionOutcome.nextSuspicion,
      });
      const appliedBoardDelta =
        ctx.managedTeam.id === targetTeamId ? integrityBoardDelta : 0;
      const finalBoardConfidence = Math.max(
        0,
        Math.min(100, boardOutcome.nextConfidence + appliedBoardDelta)
      );

      workingTp = patchTeamPrincipalTeamState(workingTp, ctx.managedTeam.id, {
        boardConfidence: finalBoardConfidence,
        lastRaceSummary: {
          raceName: raceLabel,
          round: raceWeek,
          prize: ctx.prize,
          sponsorPayout: ctx.sponsorOutcome.totalPayout,
          sponsorReports: ctx.sponsorOutcome.reports,
          crashBill: ctx.crashBill,
          completedRd: ctx.rdOutcome.completedReports,
          caughtGreyReport: ctx.caughtGreyReport,
          boardDelta: boardOutcome.delta + appliedBoardDelta,
          suspicionDelta: suspicionOutcome.delta,
          integrityConsequence: integrityConsequence.triggered ? integrityConsequence : null,
        },
      });
    });

    nextTpState = workingTp;
  }

  // Simulasi R&D tim rival AI agar hasil upgrade seluruh tim ikut masuk berita paddock
  const rivalCandidates = (updatedTeams || []).filter(
    (t) =>
      t.licenseActive &&
      !t.isOwnedByPlayer &&
      (t.budget || 0) >= 4_000_000 &&
      ['engine', 'aero', 'chassis'].some((dept) => (t.performance?.[dept] ?? 0) < 99)
  );
  if (rivalCandidates.length > 0) {
    const shuffledRivals = [...rivalCandidates].sort(() => Math.random() - 0.5);
    const pickCount = Math.min(2, shuffledRivals.length);
    const raceWeek = state.racesCompleted + 1;
    const upgradedMap = new Map();

    for (let i = 0; i < pickCount; i++) {
      const rival = shuffledRivals[i];
      const upgradableDepts = RD_DEPARTMENTS.filter(
        (d) => (rival.performance?.[d.id] ?? 0) < 99
      );
      if (upgradableDepts.length === 0) continue;
      const chosenDept =
        upgradableDepts[Math.floor(Math.random() * upgradableDepts.length)];
      const prevStat = rival.performance?.[chosenDept.id] ?? 70;
      const gain = prevStat < 95 && Math.random() < 0.35 ? 2 : 1;
      const nextStat = Math.min(99, prevStat + gain);
      const upgradeCost = gain === 2 ? 5_000_000 : 3_000_000;
      if ((rival.budget || 0) < upgradeCost) continue;

      upgradedMap.set(rival.id, {
        ...rival,
        budget: (rival.budget || 0) - upgradeCost,
        performance: {
          ...(rival.performance || {}),
          [chosenDept.id]: nextStat,
        },
      });
      tpNews.push({
        id: nextUid(`news_ai_rd_${rival.id}`),
        week: raceWeek,
        headline: `UPGRADE RIVAL: ${rival.name.toUpperCase()} +${nextStat - prevStat} ${chosenDept.shortLabel.toUpperCase()}!`,
        category: 'Teams',
        content: `${rival.name} merilis paket pengembangan ${chosenDept.shortLabel} terbaru (indeks naik ${prevStat} → ${nextStat}).`,
      });
    }

    if (upgradedMap.size > 0) {
      updatedTeams = (updatedTeams || []).map((t) => upgradedMap.get(t.id) || t);
    }
  }

  const combinedIssues =
    tpIssues.length > 0 || postRaceIssues.length > 0
      ? [...tpIssues, ...postRaceIssues, ...(state.issues || [])]
      : state.issues;

  let finalIssues = combinedIssues;
  let finalTeams = (updatedTeams || []).map((t) => {
    if (!t?.academy?.drivers) return t;
    return {
      ...t,
      academy: {
        ...t.academy,
        drivers: t.academy.drivers.map((d) => ({
          ...d,
          academyStatus: {
            ...(d.academyStatus || {}),
            trainedThisRound: false,
          },
        })),
      },
    };
  });
  let finalConstructorStandings = standingsUpdate.constructorStandings;
  let finalFunds = state.funds + totalReward + loanRepaidTotal;
  let finalReputation = Math.max(10, Math.min(100, nextReputation + integrityRepDelta));
  let finalRecentTxs = [...loanRepayLeagueTxs, finishTx, ...state.finances.recentTransactions];
  let nextRegulations = state.regulations;
  const fiaNewsItems = [];

  if (integrityPointsPenalty > 0) {
    const penalizedTeamId = primaryManagedId || ownedActiveTeams[0]?.id || null;
    if (penalizedTeamId) {
      finalConstructorStandings = sortConstructorStandings(
        finalConstructorStandings.map((c) =>
          c.teamId === penalizedTeamId
            ? { ...c, points: Math.max(0, (c.points || 0) - integrityPointsPenalty) }
            : c
        )
      );
    }
  }

  let nextLastTribunalResults = state.lastTribunalResults || [];
  if (isSeasonComplete) {
    const tribunal = evaluatePostSeasonTribunal(finalTeams, state.regulations);
    if (tribunal.verdicts.length > 0) {
      nextLastTribunalResults = tribunal.verdicts.map((v) => ({ ...v, season: state.season }));
      finalTeams = finalTeams.map((t) => {
        const upd = tribunal.teamUpdatesMap[t.id];
        if (!upd) return t;
        return {
          ...t,
          budget: Math.max(0, (t.budget || 0) - upd.fineAmount),
          bannedGreyAreaParts: upd.bannedGreyAreaParts,
        };
      });
      finalConstructorStandings = sortConstructorStandings(
        finalConstructorStandings.map((c) => {
          const pen = tribunal.constructorPointPenalties[c.teamId] || 0;
          if (!pen) return c;
          return { ...c, points: Math.max(0, (c.points || 0) - pen) };
        })
      );
      tribunal.newsItems.forEach((n) => fiaNewsItems.push({ ...n, week: state.racesCompleted + 1 }));
      finalIssues = [
        ...tribunal.issues.map((iss) => ({ ...iss, discoveredWeek: state.racesCompleted + 1 })),
        ...finalIssues,
      ];
    } else {
      nextLastTribunalResults = [];
    }
  }

  const managedTeam =
    (updatedTeams || []).find((t) => t.id === (primaryManagedId || ownedActiveTeams[0]?.id)) ||
    ownedActiveTeams[0] ||
    null;

  if (managedTeam) {
    const raceWeek = state.racesCompleted + 1;
    const latestManagedTeam =
      (updatedTeams || []).find((t) => t.id === managedTeam.id) || managedTeam;
    const rivalTeams = (updatedTeams || []).filter(
      (t) => t && t.licenseActive && !t.isOwnedByPlayer
    );
    const counterProtest = evaluateRivalCounterProtest({
      managedTeam: latestManagedTeam,
      rivalTeams,
      rivalHostility: nextTpState?.rivalHostility || {},
      regulations: state.regulations,
      week: raceWeek,
      rng: Math.random,
    });

    const issuesForScrutineering =
      counterProtest.triggered && counterProtest.issue
        ? [counterProtest.issue, ...combinedIssues]
        : combinedIssues;

    if (counterProtest.triggered && counterProtest.issue) {
      fiaNewsItems.push({
        id: nextUid('news_counter_protest'),
        week: raceWeek,
        headline: `PROTES BALIK RIVAL: ${counterProtest.rival.name.toUpperCase()} LAPORKAN ${managedTeam.name.toUpperCase()} KE FIA!`,
        category: 'Scrutineering',
        content: `Ketegangan paddock memuncak! ${counterProtest.rival.name} mengajukan protes balik atas komponen Grey Area milik ${managedTeam.name}.`,
      });
    }

    const fiaScrut = resolveOpenScrutineeringIssuesByFia({
      issues: issuesForScrutineering,
      teams: updatedTeams,
      constructorStandings: finalConstructorStandings,
      regulations: state.regulations,
      week: raceWeek,
      managedTeamId: state.managedTeamId,
    });
    if (fiaScrut.resolvedCount > 0) {
      finalIssues = fiaScrut.issues;
      finalTeams = fiaScrut.teams;
      finalConstructorStandings = fiaScrut.constructorStandings;
      finalFunds += fiaScrut.leagueFineRevenue;
      finalReputation = Math.max(10, Math.min(100, finalReputation + fiaScrut.repDelta));
      finalRecentTxs = [...fiaScrut.leagueTransactions, ...finalRecentTxs];
      fiaNewsItems.push(...fiaScrut.newsItems);
      if (fiaScrut.managedTeamFineTxs.length > 0 && nextTpState && state.managedTeamId) {
        nextTpState = appendTeamTransaction(
          nextTpState,
          state.managedTeamId,
          fiaScrut.managedTeamFineTxs
        );
      }
      if (fiaScrut.frivolousProtests?.length > 0 && nextTpState) {
        let nextPc = nextTpState.politicalCapital ?? INITIAL_POLITICAL_CAPITAL;
        const nextHostilityMap = { ...(nextTpState.rivalHostility || {}) };
        fiaScrut.frivolousProtests.forEach((fp) => {
          nextPc = clampPoliticalCapital(nextPc - FRIVOLOUS_PROTEST_PC_PENALTY);
          if (fp.rivalTeamId) {
            nextHostilityMap[fp.rivalTeamId] = clampHostility(
              (nextHostilityMap[fp.rivalTeamId] || 0) + FRIVOLOUS_PROTEST_HOSTILITY_GAIN
            );
          }
          finalReputation = Math.max(
            10,
            Math.min(100, finalReputation + FRIVOLOUS_PROTEST_REP_PENALTY)
          );
          fiaNewsItems.push({
            id: nextUid('news_frivolous_protest'),
            week: raceWeek,
            headline: `PROTES TIDAK TERBUKTI: ${managedTeam.name.toUpperCase()} DIKENAI PENALTI POLITIK PADDOCK`,
            category: 'Kontroversi',
            content: `Protes terhadap ${fp.rivalTeamName} dinyatakan frivolous (-${FRIVOLOUS_PROTEST_PC_PENALTY} Modal Politik, Reputasi ${FRIVOLOUS_PROTEST_REP_PENALTY}%, Hostilitas ${fp.rivalTeamName} +${FRIVOLOUS_PROTEST_HOSTILITY_GAIN}).`,
          });
        });
        nextTpState = {
          ...nextTpState,
          politicalCapital: nextPc,
          rivalHostility: nextHostilityMap,
        };
      }
    } else if (counterProtest.triggered && counterProtest.issue) {
      finalIssues = issuesForScrutineering;
    }

    if (
      !isSeasonComplete &&
      hasPlayerWonConstructorChampionship({
        teams: state.teams,
        managedTeamId: state.managedTeamId,
        championshipHistory: state.championshipHistory,
      })
    ) {
      const midSeasonDirective = maybeGenerateMidSeasonFiaDirective(
        state.regulations,
        state.characteristics
      );
      if (midSeasonDirective.changed) {
        nextRegulations = midSeasonDirective.nextRegulations;
        fiaNewsItems.push({
          id: nextUid('news_fia_mid_reg'),
          week: raceWeek,
          headline: 'DIREKTIF REGULASI FIA: PENYESUAIAN NON-KONTROVERSIAL',
          category: 'Regulasi',
          content: midSeasonDirective.summary,
        });
      }
    }
  }

  return {
    funds: finalFunds,
    racesCompleted: state.racesCompleted + 1,
    reputation: finalReputation,
    fans: Math.max(100_000, state.fans + fansGained),
    regulations: nextRegulations,
    calendar: updatedCalendar,
    currentRoundIndex: isSeasonComplete ? currentIdx : nextRoundIndex,
    seasonFinished: isSeasonComplete,
    driverStandings: standingsUpdate.driverStandings,
    constructorStandings: finalConstructorStandings,
    teams: finalTeams,
    teamPrincipalState: nextTpState,
    selectedCircuitId: nextCircuit ? nextCircuit.id : state.selectedCircuitId,
    raceSetup: nextCircuit
      ? {
          ...state.raceSetup,
          circuitId: nextCircuit.id,
          layoutName: nextCircuit.layouts?.[0]?.name || 'Grand Prix Circuit',
          totalLaps: getRealisticLapCount(
            nextCircuit,
            nextCircuit.layouts?.[0]?.name || 'Grand Prix Circuit',
            {
              sessionMode: 'season',
              raceDistancePct: state.raceSetup?.raceDistancePct ?? 100,
            }
          ),
        }
      : state.raceSetup,
    finances: {
      ...state.finances,
      recentTransactions: finalRecentTxs,
    },
    issues: finalIssues,
    lastTribunalResults: nextLastTribunalResults,
    newsFeed: [...fiaNewsItems, ...tpNews, ...scrutineeringNews, ...seasonNews, ...state.newsFeed],
    liveRace: {
      ...liveRace,
      raceType: 'gp',
      weekendRecap,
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
      rewardBreakdown: {
        sanctionFee,
        ticketGate,
        tvBonus,
        franchiseFee,
        luxuryTax,
        operatingCost,
        refundPenalty,
      },
      incidentsQueue: [],
    },
    weekendState: freshWeekend,
  };
}

function launchLiveSession(state, set, { raceType = 'gp', customGrid = null } = {}) {
  const sessionMode = state.raceSetup?.sessionMode || 'season';
  if (sessionMode === 'season' && state.seasonFinished) return false;
  const circuit =
    state.circuits.find((c) => c.id === state.raceSetup.circuitId) || state.circuits[0];

  const activeTeams = state.teams.filter((t) => t.licenseActive);
  if (
    activeTeams.length < MIN_ACTIVE_GRID_TEAMS ||
    activeTeams.length > MAX_ACTIVE_GRID_TEAMS
  ) {
    return false;
  }

  const isSprint = raceType === 'sprint' && sessionMode !== 'test';
  const gridHeat = getGridHeatModifier(activeTeams.length);
  const totalLaps = isSprint
    ? getSprintLapCount(state.raceSetup.totalLaps)
    : state.raceSetup.totalLaps;

  const weatherMode = state.raceSetup.weather || 'Dry';
  const initialTrackCondition = weatherMode === 'Wet' ? 'Wet' : 'Dry';
  const initialRainIntensityPct = weatherMode === 'Wet' ? 76 : 0;
  const initialTrackWetnessPct = weatherMode === 'Wet' ? 78 : 0;
  const initialTrackGripPct = getTrackGripPct({
    lap: 1,
    totalLaps,
    trackWetnessPct: initialTrackWetnessPct,
    debrisPct: 0,
  });
  const initialForecast =
    weatherMode === 'Wet'
      ? 'Hujan Deras Berkelanjutan'
      : weatherMode === 'Dynamic'
      ? 'Awan Gelap Terpantau di Radar'
      : 'Cerah Stabil';

  const mods = getSimulationModifiers(
    state.regulations,
    state.characteristics,
    initialTrackCondition
  );
  const startingDrivers = buildStartingDriversFromGrid(
    state,
    customGrid,
    initialTrackCondition,
    isSprint
  );

  const initialRivalries = {};
  startingDrivers.forEach((drv) => {
    if (drv.rivalId) {
      const key = [drv.id, drv.rivalId].sort().join('|');
      initialRivalries[key] = 2;
    }
  });

  const initialLapDuration = calcLapDuration('Green Flag', mods.lapPaceMultiplier);
  if (sessionMode !== 'test') {
    useRaceTimerStore.getState().triggerStartCountdown(5);
  } else {
    useRaceTimerStore.getState().resetLapElapsed();
  }

  const openingText =
    sessionMode === 'test'
      ? 'Deputy Elena: Sesi Test & Shakedown dimulai. Semua transponder telemetri aktif — fokus pengumpulan data ban & setup.'
      : isSprint
      ? `Deputy Elena: Sprint Race (${totalLaps} Laps) dimulai! Poin Top 8 (8-7-6-5-4-3-2-1) diperebutkan.`
      : state.assistantMode === 'auto'
      ? 'Deputy Elena: Radio Race Control terhubung (Mode Santai). Silakan nikmati live timing — saya siap membantu mengawal jalannya lomba!'
      : 'Deputy Elena: Radio Race Control terhubung, Chief. Semua transponder aktif dan saya siap berkonsultasi kapan pun ada insiden!';

  set({
    liveRace: {
      sessionMode,
      raceType: isSprint ? 'sprint' : 'gp',
      weekendRecap: null,
      isRacing: true,
      isFinished: false,
      isPaused: false,
      autoPausedByIncident: false,
      simSpeed: 1,
      lap: 1,
      totalLaps,
      lapDuration: initialLapDuration,
      roundNumber: sessionMode === 'season' ? (state.currentRoundIndex ?? 0) + 1 : 0,
      seasonNumber: state.season,
      safetyCar: 'Green Flag',
      weather: weatherMode,
      weatherMode,
      trackCondition: initialTrackCondition,
      weatherForecast: initialForecast,
      rainIntensityPct: initialRainIntensityPct,
      trackWetnessPct: initialTrackWetnessPct,
      debrisPct: 0,
      debrisSector: null,
      trackGripPct: initialTrackGripPct,
      trackHazardLevel: 0,
      unnecessaryNeutralizationLaps: 0,
      lapsUnderCaution: 0,
      vscElapsedSec: 0,
      vscTargetSec: 0,
      vscEndingSoon: false,
      vscEscalationPlan: null,
      sectorYellowTimer: null,
      activeSectorIncident: null,
      lastEscalationNotice: null,
      rainConsulted: initialTrackCondition === 'Wet',
      raceExcitement: Math.min(100, 78 + gridHeat.excitementBonus),
      gridHeat,
      redFlagRule: null,
      redFlagElapsedSec: 0,
      reputationDelta: 0,
      pitStopHistory: [],
      radioFeed: appendRadioEntries([], [{ lap: 1, category: 'DEPUTY', text: openingText }]),
      rivalries: initialRivalries,
      dramaHighlights: [],
      circuit,
      drivers: startingDrivers,
      incidentsQueue: [],
      incidentHistory: [],
      teamOrder: 'free',
      teamOrderSwapTargetId: null,
      teamOrderRebellionCount: 0,
      pendingFlagProposal: null,
      flagProposalNotice: null,
      podium: null,
      raceClassification: [],
      fastestLap: null,
      financialReward: 0,
      rewardBreakdown: null,
    },
  });
  return true;
}

export const createRaceSlice = (set, get) => ({
  // ── Selected Circuit, Assistant Preferences & Setup Balapan ──
  circuits: worldCircuitsData,
  selectedCircuitId: 'monza',
  raceSetup: INITIAL_RACE_SETUP,
  weekendState: INITIAL_WEEKEND_STATE,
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

  // 1. Setup Balapan, Mode Sesi & Pemilihan Sirkuit
  setSessionMode: (mode) => {
    const nextMode = mode === 'single' || mode === 'test' ? mode : 'season';
    set((state) => {
      const circuits = state.circuits || worldCircuitsData;
      const currentRound = state.calendar?.[state.currentRoundIndex ?? 0];
      const targetCircuitId =
        nextMode === 'season' && !state.seasonFinished && currentRound?.circuitId
          ? currentRound.circuitId
          : state.raceSetup?.circuitId || state.selectedCircuitId;
      const circuit = circuits.find((c) => c.id === targetCircuitId) || circuits[0];
      const nextLayout =
        circuit?.layouts?.some((l) => l.name === state.raceSetup?.layoutName)
          ? state.raceSetup.layoutName
          : circuit?.layouts?.[0]?.name || 'Grand Prix Circuit';
      const raceDistancePct = state.raceSetup?.raceDistancePct ?? 100;

      return {
        selectedCircuitId: circuit?.id || state.selectedCircuitId,
        raceSetup: {
          ...state.raceSetup,
          sessionMode: nextMode,
          circuitId: circuit?.id || state.raceSetup?.circuitId,
          layoutName: nextLayout,
          totalLaps: getRealisticLapCount(circuit, nextLayout, {
            sessionMode: nextMode,
            raceDistancePct,
          }),
        },
        weekendState: createFreshWeekendState(
          nextMode === 'season'
            ? `season_${state.season || 1}_r${state.currentRoundIndex ?? 0}_${circuit?.id || 'monza'}`
            : `${nextMode}_${circuit?.id || 'monza'}`,
          Boolean(state.raceSetup?.sprintRace)
        ),
      };
    });
  },

  setRaceSetup: (patch) => {
    set((state) => {
      const merged = { ...state.raceSetup, ...patch };
      if (patch.totalLaps !== undefined) {
        const parsedLaps = Number(patch.totalLaps);
        if (Number.isFinite(parsedLaps)) {
          merged.totalLaps = Math.max(3, Math.min(120, Math.round(parsedLaps)));
        }
      } else if (
        patch.layoutName !== undefined ||
        patch.raceDistancePct !== undefined ||
        patch.circuitId !== undefined ||
        patch.sessionMode !== undefined
      ) {
        const circuits = state.circuits || worldCircuitsData;
        const circuit =
          circuits.find((c) => c.id === (merged.circuitId || state.selectedCircuitId)) ||
          circuits[0];
        merged.totalLaps = getRealisticLapCount(circuit, merged.layoutName, {
          sessionMode: merged.sessionMode || 'season',
          raceDistancePct: merged.raceDistancePct ?? 100,
        });
      }

      const bridged = bridgeRaceSetupToWeekendState(state, merged, patch);
      return {
        raceSetup: merged,
        ...bridged,
      };
    });
  },

  selectCircuit: (circuitId) => {
    if (get().managedTeamId) return;
    const c = get().circuits.find((item) => item.id === circuitId);
    if (!c) return;
    set((state) => {
      const sessionMode = state.raceSetup?.sessionMode || 'season';
      const raceDistancePct = state.raceSetup?.raceDistancePct ?? 100;
      const nextLayoutName = c.layouts?.[0]?.name || 'Grand Prix Circuit';
      const idx = state.currentRoundIndex ?? 0;
      const updatedCalendar =
        sessionMode === 'season' &&
        !state.seasonFinished &&
        state.calendar?.[idx]?.status === 'upcoming'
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
                    defaultLayoutName: nextLayoutName,
                    defaultLaps: c.layouts?.[0]?.laps || 53,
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
          layoutName: nextLayoutName,
          totalLaps: getRealisticLapCount(c, nextLayoutName, {
            sessionMode,
            raceDistancePct,
          }),
        },
        weekendState: createFreshWeekendState(
          sessionMode === 'season'
            ? `season_${state.season || 1}_r${idx}_${circuitId}`
            : `${sessionMode}_${circuitId}`,
          Boolean(state.raceSetup?.sprintRace)
        ),
      };
    });
  },

  toggleSprintWeekend: (enabled) => {
    const state = get();
    if (state.liveRace?.isRacing) return false;
    const wk = resolveWeekendState(state);
    if ((wk.currentStepIndex || 0) > 0 || wk.activeQualifying) return false;
    const nextSprint = Boolean(enabled);
    set({
      raceSetup: {
        ...state.raceSetup,
        sprintRace: nextSprint,
      },
      weekendState: createFreshWeekendState(wk.roundKey, nextSprint),
    });
    return true;
  },

  startNextWeekendSession: () => {
    const state = get();
    const sessionMode = state.raceSetup?.sessionMode || 'season';
    if (sessionMode === 'season' && state.seasonFinished) return false;

    if (sessionMode === 'test') {
      return launchLiveSession(state, set, { raceType: 'gp', customGrid: null });
    }

    const activeTeams = state.teams.filter((t) => t.licenseActive);
    if (
      activeTeams.length < MIN_ACTIVE_GRID_TEAMS ||
      activeTeams.length > MAX_ACTIVE_GRID_TEAMS
    ) {
      return false;
    }

    const wk = resolveWeekendState(state);
    const currentSession = wk.sessions[wk.currentStepIndex] || 'race';

    if (currentSession === 'qualifying' || currentSession === 'sprint_qualifying') {
      const circuit =
        state.circuits.find((c) => c.id === state.raceSetup.circuitId) || state.circuits[0];
      const weather = state.raceSetup.weather || 'Dry';
      const initialCond = weather === 'Wet' ? 'Wet' : 'Dry';
      const allDrivers = buildWeekendDriverPool(
        activeTeams,
        state.regulations,
        state.characteristics,
        initialCond,
        circuit
      );
      const isSprintQuali = currentSession === 'sprint_qualifying';
      const phase1 = isSprintQuali ? 'SQ1' : 'Q1';
      const sim1 = simulateQualifyingPhase({
        drivers: allDrivers,
        phase: phase1,
        circuit,
        weather,
        regulations: state.regulations,
        characteristics: state.characteristics,
      });

      set({
        weekendState: {
          ...wk,
          activeQualifying: {
            type: currentSession,
            phase: phase1,
            circuit,
            weather,
            allDrivers,
            q1Results: sim1.results,
            q2Results: null,
            q3Results: null,
            advancing: sim1.advancing,
            eliminatedQ1: sim1.eliminated,
            eliminatedQ2: [],
          },
        },
      });
      return true;
    }

    if (currentSession === 'sprint_race') {
      return launchLiveSession(state, set, {
        raceType: 'sprint',
        customGrid: wk.sprintGrid,
      });
    }

    return launchLiveSession(state, set, {
      raceType: 'gp',
      customGrid: wk.gpGrid,
    });
  },

  advanceQualifyingPhase: () => {
    const state = get();
    const wk = resolveWeekendState(state);
    const aq = wk.activeQualifying;
    if (!aq) return false;

    const isSprint = aq.type === 'sprint_qualifying';
    const p2Label = isSprint ? 'SQ2' : 'Q2';
    const p3Label = isSprint ? 'SQ3' : 'Q3';

    if (aq.phase === 'Q1' || aq.phase === 'SQ1') {
      const sim2 = simulateQualifyingPhase({
        drivers: aq.advancing,
        phase: p2Label,
        circuit: aq.circuit,
        weather: aq.weather,
        regulations: state.regulations,
        characteristics: state.characteristics,
      });
      set({
        weekendState: {
          ...wk,
          activeQualifying: {
            ...aq,
            phase: p2Label,
            q2Results: sim2.results,
            advancing: sim2.advancing,
            eliminatedQ2: sim2.eliminated,
          },
        },
      });
      return true;
    }

    if (aq.phase === 'Q2' || aq.phase === 'SQ2') {
      const sim3 = simulateQualifyingPhase({
        drivers: aq.advancing,
        phase: p3Label,
        circuit: aq.circuit,
        weather: aq.weather,
        regulations: state.regulations,
        characteristics: state.characteristics,
      });
      set({
        weekendState: {
          ...wk,
          activeQualifying: {
            ...aq,
            phase: p3Label,
            q3Results: sim3.results,
            advancing: sim3.results,
          },
        },
      });
      return true;
    }

    // Q3 / SQ3 done -> lock grid & advance weekend step
    const q1Map = new Map((aq.q1Results || []).map((r) => [r.id, r.lapTimeSec]));
    const q2Map = new Map((aq.q2Results || []).map((r) => [r.id, r.lapTimeSec]));
    const q3Map = new Map((aq.q3Results || []).map((r) => [r.id, r.lapTimeSec]));
    const elimQ1Ids = new Set((aq.eliminatedQ1 || []).map((r) => r.id));
    const elimQ2Ids = new Set((aq.eliminatedQ2 || []).map((r) => r.id));

    const combined = [
      ...(aq.q3Results || []),
      ...(aq.eliminatedQ2 || []),
      ...(aq.eliminatedQ1 || []),
    ];
    const fastestEntry = aq.q3Results?.[0] || combined[0] || null;
    const poleTimeSec = fastestEntry?.lapTimeSec ?? null;
    const reverseTopTen = isSprint && Boolean(state.regulations?.reverseGridSprints);

    const ordered = reverseTopTen
      ? [...combined.slice(0, 10).reverse(), ...combined.slice(10)]
      : combined;

    const finalGrid = ordered.map((entry, idx) => {
      const q1TimeSec = q1Map.get(entry.id) ?? null;
      const q2TimeSec = q2Map.get(entry.id) ?? null;
      const q3TimeSec = q3Map.get(entry.id) ?? null;
      const bestTimeSec = q3TimeSec ?? q2TimeSec ?? q1TimeSec ?? entry.lapTimeSec;
      return {
        ...entry,
        driverId: entry.id,
        gridPosition: idx + 1,
        q1TimeSec,
        q2TimeSec,
        q3TimeSec,
        bestTimeSec,
        eliminatedIn: elimQ1Ids.has(entry.id)
          ? isSprint
            ? 'SQ1'
            : 'Q1'
          : elimQ2Ids.has(entry.id)
          ? isSprint
            ? 'SQ2'
            : 'Q2'
          : null,
        gapToPoleSec:
          poleTimeSec !== null && bestTimeSec !== null
            ? Number(Math.max(0, bestTimeSec - poleTimeSec).toFixed(3))
            : 0,
      };
    });

    const qualiSummary = {
      type: aq.type,
      phase: 'done',
      q1Results: aq.q1Results,
      q2Results: aq.q2Results,
      q3Results: aq.q3Results,
      finalGrid,
      poleSitter: fastestEntry
        ? {
            driverId: fastestEntry.id,
            name: fastestEntry.name,
            teamId: fastestEntry.teamId,
            teamName: fastestEntry.teamName,
            teamColor: fastestEntry.teamColor,
            lapTimeSec: poleTimeSec,
          }
        : null,
      poleTimeSec,
      reverseGridApplied: reverseTopTen,
    };

    set({
      weekendState: {
        ...wk,
        currentStepIndex: Math.min(wk.sessions.length - 1, wk.currentStepIndex + 1),
        activeQualifying: null,
        ...(isSprint
          ? { sprintGrid: finalGrid, sprintQualifyingResult: qualiSummary }
          : { gpGrid: finalGrid, qualifyingResult: qualiSummary }),
      },
    });
    return true;
  },

  // Backward-compatible alias
  startGrandPrix: () => get().startNextWeekendSession(),

  // 3. Simulasi 1 Lap Balapan Live (G2 + G3 + Race Assistant)
  tickLiveRace: () => {
    const state = get();
    const { liveRace } = state;
    if (!liveRace.isRacing || liveRace.isFinished || liveRace.isPaused) return;

    const nextLap = liveRace.lap + 1;
    const sessionMode = liveRace.sessionMode || state.raceSetup?.sessionMode || 'season';
    const weatherMode = liveRace.weatherMode || liveRace.weather || 'Dry';
    const currentCondition = liveRace.trackCondition || (weatherMode === 'Wet' ? 'Wet' : 'Dry');

    let weatherStep = advanceDynamicWeather(
      weatherMode,
      currentCondition,
      nextLap,
      liveRace.totalLaps,
      Math.random,
      {
        rainIntensityPct: liveRace.rainIntensityPct,
        trackWetnessPct: liveRace.trackWetnessPct,
      }
    );
    const activeCondition = weatherStep.trackCondition;
    const activeRainIntensityPct = weatherStep.rainIntensityPct ?? (activeCondition === 'Wet' ? 75 : activeCondition === 'Damp' ? 30 : 0);
    const activeTrackWetnessPct = weatherStep.trackWetnessPct ?? (activeCondition === 'Wet' ? 78 : activeCondition === 'Damp' ? 35 : 0);
    const mods = getSimulationModifiers(state.regulations, state.characteristics, activeCondition);
    const activeTeamsCount = state.teams.filter((t) => t.licenseActive).length;
    const gridHeat = getGridHeatModifier(activeTeamsCount);
    const heatMods = {
      ...mods,
      overtakeVariance: (mods.overtakeVariance ?? 6.5) + gridHeat.overtakeVarianceBonus,
    };

    const prevPosMap = new Map(liveRace.drivers.map((d) => [d.id, d.position]));

    const simStep = simulateRaceLap({
      drivers: liveRace.drivers,
      lap: nextLap,
      totalLaps: liveRace.totalLaps,
      baseLapDuration: liveRace.lapDuration || 74,
      trackCondition: activeCondition,
      safetyCar: liveRace.safetyCar,
      mods: heatMods,
      regulations: state.regulations,
      trackHazardLevel: liveRace.trackHazardLevel ?? 0,
      unnecessaryNeutralizationLaps: liveRace.unnecessaryNeutralizationLaps ?? 0,
      raceExcitement: liveRace.raceExcitement ?? 78,
      debrisPct: liveRace.debrisPct ?? 0,
      debrisSector: liveRace.debrisSector ?? null,
      trackWetnessPct: activeTrackWetnessPct,
      rainIntensityPct: activeRainIntensityPct,
      sessionMode,
      managedTeamId: state.managedTeamId || null,
      teamOrder: liveRace.teamOrder || 'free',
      circuit: liveRace.circuit || null,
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
    let nextDebrisPct = simStep.nextDebrisPct ?? 0;
    let nextDebrisSector = simStep.nextDebrisSector ?? null;
    let nextHazardLevel = simStep.nextHazardLevel;
    let nextHistory = [...liveRace.incidentHistory];
    let nextRadioFeed = [...(liveRace.radioFeed || [])];
    let nextRivalries = { ...(liveRace.rivalries || {}) };
    let nextDramaHighlights = [...(liveRace.dramaHighlights || [])];
    let nextSeasonCivilWars = { ...(state.seasonCivilWars || {}) };
    let nextRaceExcitement = simStep.nextRaceExcitement;
    let fineIncome = 0;
    let newTx = state.finances.recentTransactions;
    let extraRepDelta = 0;

    let nextTeamOrder = liveRace.teamOrder || 'free';
    let nextTeamOrderSwapTargetId = liveRace.teamOrderSwapTargetId ?? null;
    if (simStep.swappedDrivers) {
      nextTeamOrder = 'free';
      nextTeamOrderSwapTargetId = null;
      nextRadioFeed = appendRadioEntries(nextRadioFeed, [
        {
          lap: nextLap,
          category: 'PIT_WALL',
          text: 'Pit Wall: Swap posisi antar pembalap selesai dieksekusi di lintasan.',
        },
      ]);
    }

    // Live overtake commentary
    const overtakeEntries = buildOvertakeCommentary(liveRace.drivers, activeDrivers, nextLap);
    if (overtakeEntries.length > 0) {
      nextRadioFeed = appendRadioEntries(nextRadioFeed, overtakeEntries);
    }

    // Mechanical blowout radio & history entries
    if (simStep.mechanicalDnfs?.length > 0) {
      const mechLogs = simStep.mechanicalDnfs.map((m) => ({
        id: nextUid('mech'),
        lap: nextLap,
        title: `GAGAL MEKANIS: ${m.driverName} (${m.reason})`,
        decisionLog: `TELEMETRI: ${m.driverName} (${m.teamName}) terpaksa DNF di posisi P${m.position} akibat ${m.reason}.`,
      }));
      nextHistory = [...mechLogs, ...nextHistory];
    }

    // Drama, team orders, rivalry & emotional radio entries
    const dramaEntries = buildDramaRadioEntries({
      prevDrivers: liveRace.drivers,
      nextDrivers: activeDrivers,
      lap: nextLap,
      totalLaps: liveRace.totalLaps,
      safetyCar: activeSafetyCar,
      trackCondition: activeCondition,
      pitEvents: simStep.pitEvents,
      mechanicalDnfs: simStep.mechanicalDnfs || [],
      punctureEvents: simStep.punctureEvents || [],
      rivalries: nextRivalries,
    });
    if (dramaEntries.length > 0) {
      nextRadioFeed = appendRadioEntries(nextRadioFeed, dramaEntries);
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

    if (simStep.heavyCrashes && simStep.heavyCrashes.length > 0) {
      simStep.heavyCrashes.forEach((hc) => {
        const msg = `HEAVY CRASH: ${hc.driverName} (${hc.teamName}) menghantam pembatas akibat ${hc.reason}!`;
        nextHistory = [
          {
            id: nextUid('ga_crash'),
            lap: nextLap,
            title: `HEAVY CRASH: ${hc.driverName}`,
            decisionLog: msg,
          },
          ...nextHistory,
        ];
        nextRadioFeed = appendRadioEntries(nextRadioFeed, [
          { lap: nextLap, category: 'INCIDENT', text: msg },
        ]);
        nextDramaHighlights = [
          { lap: nextLap, title: `HEAVY CRASH: ${hc.driverName} (${hc.reason})` },
          ...nextDramaHighlights,
        ].slice(0, 12);
      });
    }

    const prevGaTel = liveRace.greyAreaTelemetry || {
      safetyCarCount: 0,
      deployUsageByTeam: {},
      lowRpmExposureByTeam: {},
    };
    const nextDeployByTeam = { ...(prevGaTel.deployUsageByTeam || {}) };
    const nextLowRpmByTeam = { ...(prevGaTel.lowRpmExposureByTeam || {}) };
    Object.entries(simStep.greyAreaLapTelemetry?.deployUsageByTeam || {}).forEach(([tid, cnt]) => {
      nextDeployByTeam[tid] = (nextDeployByTeam[tid] || 0) + cnt;
    });
    Object.entries(simStep.greyAreaLapTelemetry?.lowRpmExposureByTeam || {}).forEach(([tid, cnt]) => {
      nextLowRpmByTeam[tid] = (nextLowRpmByTeam[tid] || 0) + cnt;
    });
    const nextGaTelemetry = {
      safetyCarCount:
        (prevGaTel.safetyCarCount || 0) +
        (activeSafetyCar === 'Safety Car' && liveRace.safetyCar !== 'Safety Car' ? 1 : 0),
      deployUsageByTeam: nextDeployByTeam,
      lowRpmExposureByTeam: nextLowRpmByTeam,
    };

    const nextPitHistory =
      simStep.pitEvents.length > 0
        ? [
            ...simStep.pitEvents.map((e) => ({ ...e, id: nextUid('pit') })),
            ...(liveRace.pitStopHistory || []),
          ].slice(0, 30)
        : liveRace.pitStopHistory || [];

    const isActiveSectorYellow =
      typeof activeSafetyCar === 'string' &&
      (activeSafetyCar.startsWith('Yellow Flag') || activeSafetyCar.startsWith('Double Yellow'));
    const nextLapsUnderCaution =
      activeSafetyCar === 'Safety Car' ||
      activeSafetyCar === 'Virtual Safety Car' ||
      isActiveSectorYellow
        ? (liveRace.lapsUnderCaution ?? 0) + 1
        : 0;
    let updatedLapsUnderCaution = nextLapsUnderCaution;

    let nextVscElapsedSec = liveRace.vscElapsedSec || 0;
    let nextVscTargetSec = liveRace.vscTargetSec || 0;
    let nextVscEndingSoon = Boolean(liveRace.vscEndingSoon);
    let nextVscEscalationPlan = liveRace.vscEscalationPlan || null;
    let nextSectorYellowTimer = liveRace.sectorYellowTimer || null;
    let nextActiveSectorIncident = liveRace.activeSectorIncident || null;
    let nextLastEscalationNotice = liveRace.lastEscalationNotice || null;

    const isTpRacing =
      Boolean(state.managedTeamId) &&
      activeDrivers.some((d) => d.teamId === state.managedTeamId);

    // Guarantee VSC never exceeds 1 full lap (handles +1 Lap skips or end-of-lap ticks)
    if (activeSafetyCar === 'Virtual Safety Car') {
      if (liveRace.vscEscalationPlan) {
        const plan = liveRace.vscEscalationPlan;
        const escSector = plan.sector ?? nextDebrisSector ?? nextActiveSectorIncident?.sector ?? 2;
        const escBoost = plan.excitementBoost ?? 9;
        activeSafetyCar = 'Safety Car';
        updatedLapsUnderCaution = 1;
        nextVscElapsedSec = 0;
        nextVscTargetSec = 0;
        nextVscEndingSoon = false;
        nextVscEscalationPlan = null;
        nextRaceExcitement = Math.min(100, nextRaceExcitement + escBoost);
        nextLastEscalationNotice = {
          sector: escSector,
          reason: plan.reason,
          excitementBoost: escBoost,
          lap: nextLap,
        };
        if (nextActiveSectorIncident) {
          nextActiveSectorIncident = {
            ...nextActiveSectorIncident,
            stage: 'escalated_sc',
          };
        }
        nextGaTelemetry.safetyCarCount = (nextGaTelemetry.safetyCarCount || 0) + 1;
        nextHistory = [
          {
            id: nextUid('esc'),
            lap: nextLap,
            title: `ESKALASI VSC → SAFETY CAR (Sektor ${escSector})`,
            decisionLog: `DEPUTY ELENA: ${plan.reason} Netralisasi dinaikkan ke Full Safety Car (+${escBoost}% Drama Lintasan).`,
          },
          ...nextHistory,
        ];
        nextDramaHighlights = [
          {
            id: nextUid('dr_esc'),
            lap: nextLap,
            category: 'SAFETY',
            title: `ESKALASI VSC → SC di Sektor ${escSector}!`,
            detail: plan.reason,
          },
          ...nextDramaHighlights,
        ].slice(0, 8);
        nextRadioFeed = appendRadioEntries(nextRadioFeed, [
          {
            lap: nextLap,
            category: 'SAFETY',
            text: `🚨 Deputy Elena: ESKALASI VSC → SAFETY CAR! Situasi di Sektor ${escSector} memburuk — ${plan.reason} Safety Car langsung keluar dari pit lane!`,
          },
          {
            lap: nextLap,
            category: 'DRAMA',
            text: `📻 Pit Wall: "Safety Car turun mendadak saat VSC! Semua tim berebut panggil pembalap masuk pit (+${escBoost}% Drama)!"`,
          },
        ]);
      } else {
        const escSector = nextDebrisSector ?? nextActiveSectorIncident?.sector ?? 2;
        activeSafetyCar = 'Green Flag';
        updatedLapsUnderCaution = 0;
        nextVscElapsedSec = 0;
        nextVscTargetSec = 0;
        nextVscEndingSoon = false;
        nextVscEscalationPlan = null;
        nextActiveSectorIncident = null;
        nextLastEscalationNotice = null;
        if (nextDebrisPct > 0 || nextHazardLevel > 0) {
          nextDebrisPct = Math.max(0, nextDebrisPct - 45);
          nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
          if (nextDebrisPct < 20) nextDebrisSector = null;
        }
        nextRadioFeed = appendRadioEntries(nextRadioFeed, [
          {
            lap: nextLap,
            category: 'DEPUTY',
            text: `Deputy Elena: VSC dituntaskan di bawah 1 lap! Jalur Sektor ${escSector} aman — balapan kembali ke Green Flag!`,
          },
        ]);
      }
    } else if (isActiveSectorYellow && nextLapsUnderCaution >= 1) {
      const clearSector = nextSectorYellowTimer?.sector ?? nextDebrisSector ?? 1;
      activeSafetyCar = 'Green Flag';
      updatedLapsUnderCaution = 0;
      nextSectorYellowTimer = null;
      nextActiveSectorIncident = null;
      if (nextDebrisPct > 0 || nextHazardLevel > 0) {
        nextDebrisPct = Math.max(0, nextDebrisPct - 35);
        nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
        if (nextDebrisPct < 20) nextDebrisSector = null;
      }
      nextRadioFeed = appendRadioEntries(nextRadioFeed, [
        {
          lap: nextLap,
          category: 'DEPUTY',
          text: `Deputy Elena: Bendera kuning Sektor ${clearSector} dicabut — seluruh sektor kembali Green Flag!`,
        },
      ]);
    } else if (
      shouldControlAutoResumeGreenFlag({
        assistantMode: state.assistantMode,
        isTpRacing,
        safetyCar: activeSafetyCar,
        trackHazardLevel: nextHazardLevel,
        trackCondition: activeCondition,
        lapsUnderCaution: nextLapsUnderCaution,
      })
    ) {
      activeSafetyCar = 'Green Flag';
      updatedLapsUnderCaution = 0;
      nextActiveSectorIncident = null;
      nextLastEscalationNotice = null;
      nextRadioFeed = appendRadioEntries(nextRadioFeed, [
        {
          lap: nextLap,
          category: isTpRacing ? 'SAFETY' : 'DEPUTY',
          text: isTpRacing
            ? 'FIA Race Control: Lintasan sudah bersih & aman! Sesi kembali ke Green Flag.'
            : 'Deputy Elena: Lintasan sudah bersih & aman! Saya kembalikan ke Green Flag agar pertarungan berlanjut.',
        },
      ]);
    }

    let rainConsulted = Boolean(liveRace.rainConsulted);
    let candidateIncident = null;

    // 1. Lap 1 Turn 1 Chaos (scaled by Grid Heat intensity, skipped in Test Session)
    if (
      sessionMode !== 'test' &&
      nextLap === 2 &&
      activeSafetyCar === 'Green Flag' &&
      liveRace.incidentsQueue.length === 0 &&
      Math.random() < 0.38 + gridHeat.dramaChanceBonus
    ) {
      const runningCars = activeDrivers.filter((d) => !d.dnf);
      if (runningCars.length >= 10) {
        const startIdx = Math.min(
          runningCars.length - 3,
          3 + Math.floor(Math.random() * Math.min(10, runningCars.length - 5))
        );
        const c1 = runningCars[startIdx];
        const c2 = runningCars[startIdx + 1];
        const c3 = runningCars[startIdx + 2];
        const twoOut = runningCars.length > 16 && Math.random() < 0.45;
        const victimIds = new Set(twoOut ? [c1.id, c2.id] : [c1.id]);

        activeDrivers = sortDriversByCumulativeTime(
          activeDrivers.map((d) => {
            if (victimIds.has(d.id)) {
              return { ...d, dnf: true, dnfReason: 'Lap 1 Collision', dnfLap: nextLap };
            }
            if (d.id === c3.id || (!twoOut && d.id === c2.id)) {
              return { ...d, totalRaceTimeSec: (d.totalRaceTimeSec || 0) + 4.5 };
            }
            return d;
          })
        );

        nextDebrisPct = Math.min(100, nextDebrisPct + 75);
        nextDebrisSector = 1;
        nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
        nextRaceExcitement = Math.min(100, nextRaceExcitement + 6);
        const involvedNames = twoOut ? [c1.name, c2.name, c3.name] : [c1.name, c2.name];
        const chaosTitle = `Kekacauan Start Lap 1 T1: ${involvedNames.join(' vs ')}`;
        nextDramaHighlights = [
          {
            id: nextUid('dr'),
            lap: nextLap,
            category: 'CRASH',
            title: chaosTitle,
            detail: `${twoOut ? '2 mobil' : '1 mobil'} langsung tersingkir di Tikungan 1.`,
          },
          ...nextDramaHighlights,
        ].slice(0, 8);

        nextRadioFeed = appendRadioEntries(nextRadioFeed, [
          {
            lap: nextLap,
            category: 'CRASH',
            text: `💥 START CHAOS! Benturan beruntun di Tikungan 1 melibatkan ${involvedNames.join(', ')}!`,
          },
        ]);

        const lap1Form = pickSectorIncidentForm(1, { incidentType: 'lap1_chaos' });
        candidateIncident = {
          id: nextUid('inc'),
          lap: nextLap,
          type: 'lap1_chaos',
          title: chaosTitle,
          severity: 'Critical',
          hazardLevel: 3,
          sector: 1,
          sectorFormId: lap1Form.formId,
          sectorFormLabel: lap1Form.label,
          sectorZone: lap1Form.zoneName,
          offLine: false,
          defaultFlag: lap1Form.defaultFlag,
          canEscalateToSc: lap1Form.canEscalateToSc,
          escalationReason: lap1Form.escalationReason,
          desc: `Start padat memicu senggolan beruntun antara ${involvedNames.join(', ')} di Tikungan 1. Puing karbon menutup racing line.`,
          involved: involvedNames,
          driver1Id: c1.id,
          driver2Id: c2.id,
          teamId: c1.teamId,
          teamName: c1.teamName,
          suggestedSC: 'Safety Car',
          status: 'pending',
        };
      }
    }

    // 2. Rain escalation consultation
    if (
      !candidateIncident &&
      (activeTrackWetnessPct >= 70 || (weatherStep.changed && activeCondition === 'Wet')) &&
      !rainConsulted &&
      liveRace.incidentsQueue.length === 0 &&
      nextLap < liveRace.totalLaps
    ) {
      rainConsulted = true;
      candidateIncident = {
        id: 'inc_rain_' + Date.now(),
        lap: nextLap,
        type: 'heavy_rain',
        title: `Hujan Deras (${activeRainIntensityPct}%) Mengguyur ${liveRace.circuit?.name || 'Sirkuit'}`,
        severity: 'High',
        desc: `Radar mendeteksi intensitas hujan ${activeRainIntensityPct}% dengan genangan air lintasan mencapai ${activeTrackWetnessPct}% di Lap ${nextLap}. Risiko aquaplaning meningkat tajam.`,
        involved: [],
        teamName: 'All Teams',
        suggestedSC: activeTrackWetnessPct >= 82 ? 'Safety Car' : 'Virtual Safety Car',
      };
    }

    // 3. Mechanical blowout requiring track neutralization
    if (
      !candidateIncident &&
      (simStep.mechanicalDnfs?.length || 0) > 0 &&
      liveRace.incidentsQueue.length === 0 &&
      activeSafetyCar === 'Green Flag' &&
      nextLap < liveRace.totalLaps &&
      Math.random() < 0.5
    ) {
      const m = simStep.mechanicalDnfs[0];
      nextDebrisPct = Math.min(100, nextDebrisPct + 25);
      nextDebrisSector = nextDebrisSector || Math.floor(Math.random() * 3) + 1;
      nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
      const mechForm = pickSectorIncidentForm(nextDebrisSector, {
        incidentType: 'mechanical_blowout',
      });
      candidateIncident = {
        id: nextUid('inc'),
        lap: nextLap,
        type: 'mechanical_blowout',
        title: `Mobil Mogok di Sektor ${nextDebrisSector}: ${m.driverName} (${m.reason})`,
        severity: 'High',
        hazardLevel: nextHazardLevel,
        failureReason: m.reason,
        sector: nextDebrisSector,
        sectorFormId: mechForm.formId,
        sectorFormLabel: mechForm.label,
        sectorZone: mechForm.zoneName,
        offLine: mechForm.offLine,
        defaultFlag: mechForm.defaultFlag,
        canEscalateToSc: mechForm.canEscalateToSc,
        escalationReason: mechForm.escalationReason,
        desc: `${m.driverName} (${m.teamName}) berhenti di ${mechForm.zoneName} akibat ${m.reason} (serpihan/oli ${nextDebrisPct}%).`,
        involved: [m.driverName],
        driver1Id: m.driverId,
        teamId: m.teamId,
        teamName: m.teamName,
        suggestedSC: 'Virtual Safety Car',
        status: 'pending',
      };
    }

    // 4. Tyre puncture incident
    if (
      !candidateIncident &&
      (simStep.punctureEvents?.length || 0) > 0 &&
      liveRace.incidentsQueue.length === 0 &&
      activeSafetyCar === 'Green Flag' &&
      nextLap < liveRace.totalLaps &&
      Math.random() < 0.6
    ) {
      const p = simStep.punctureEvents[0];
      nextDebrisPct = Math.min(100, nextDebrisPct + 22);
      nextDebrisSector = nextDebrisSector || Math.floor(Math.random() * 3) + 1;
      nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
      const punctureForm = pickSectorIncidentForm(nextDebrisSector, {
        incidentType: 'tyre_puncture',
      });
      candidateIncident = {
        id: nextUid('inc'),
        lap: nextLap,
        type: 'tyre_puncture',
        title: `Ban Pecah Mendadak di Sektor ${nextDebrisSector}: ${p.driverName}`,
        severity: 'Medium',
        hazardLevel: nextHazardLevel,
        sector: nextDebrisSector,
        sectorFormId: punctureForm.formId,
        sectorFormLabel: punctureForm.label,
        sectorZone: punctureForm.zoneName,
        offLine: punctureForm.offLine,
        defaultFlag: punctureForm.defaultFlag,
        canEscalateToSc: punctureForm.canEscalateToSc,
        escalationReason: punctureForm.escalationReason,
        desc: `Ban ${p.driverName} (${p.teamName}) pecah di ${punctureForm.zoneName}, meninggalkan serpihan karet di racing line (serpihan ${nextDebrisPct}%).`,
        involved: [p.driverName],
        driver1Id: p.driverId,
        teamId: p.teamId,
        teamName: p.teamName,
        suggestedSC: 'Virtual Safety Car',
        status: 'pending',
      };
    }

    // 5. General Green Flag dramatic incidents (expanded 10-type catalog + Grid Heat, scaled by lap distance)
    const activeOnesForIncident = activeDrivers.filter((d) => !d.dnf);
    const lapScale = liveRace.totalLaps > 20 ? Math.min(1, 20 / Math.max(15, liveRace.totalLaps)) : 1;
    const modeIncidentScale = sessionMode === 'test' ? 0.35 : 1;
    const effectiveIncidentChance = Math.min(
      0.75,
      (mods.incidentChance + 0.12 + gridHeat.incidentBonus) * lapScale * modeIncidentScale
    );

    if (
      !candidateIncident &&
      liveRace.incidentsQueue.length === 0 &&
      Math.random() < effectiveIncidentChance &&
      activeSafetyCar === 'Green Flag' &&
      nextLap < liveRace.totalLaps
    ) {
      const activeOnes = activeOnesForIncident;
      if (activeOnes.length >= 4) {
        // Look for close teammate pair for potential Civil War clash
        let teammatePair = null;
        for (let i = 0; i < activeOnes.length - 1; i += 1) {
          if (activeOnes[i].teamId === activeOnes[i + 1].teamId) {
            if (
              activeOnes[i].teamId === state.managedTeamId &&
              nextTeamOrder === 'hold'
            ) {
              continue;
            }
            teammatePair = [activeOnes[i], activeOnes[i + 1]];
            break;
          }
        }

        // Look for close rival pair or hothead for aggressive duel
        let duelPair = null;
        for (let i = 0; i < activeOnes.length - 1; i += 1) {
          const a = activeOnes[i];
          const b = activeOnes[i + 1];
          const pairKey = [a.id, b.id].sort().join('|');
          if (a.rivalId === b.id || b.rivalId === a.id || (nextRivalries[pairKey] || 0) >= 2) {
            duelPair = [a, b];
            break;
          }
        }

        const idx1 = Math.floor(Math.random() * (activeOnes.length - 2)) + 1;
        const d1 = duelPair ? duelPair[0] : activeOnes[idx1];
        const d2 = duelPair ? duelPair[1] : activeOnes[idx1 + 1] || activeOnes[0];

        const botchedPit = simStep.pitEvents.find((e) => e.botchedPit);
        const pittingCar = simStep.pitEvents[0];

        let chosen = null;

        if (botchedPit) {
          chosen = {
            type: 'pit_disaster',
            title: `Kekacauan Pit Box: ${botchedPit.teamName} (${botchedPit.driverName})`,
            severity: 'High',
            desc: `Wheel gun kru ${botchedPit.teamName} macet saat melayani ${botchedPit.driverName} (+${botchedPit.botchedDelaySec}s) hingga memicu kekacauan di jalur pit.`,
            involved: [botchedPit.driverName],
            driver1Id: botchedPit.driverId,
            teamId: botchedPit.teamId,
            teamName: botchedPit.teamName,
            suggestedSC: 'Green Flag',
          };
        } else if (simStep.pitEvents.length >= 2 && pittingCar && Math.random() < 0.65) {
          chosen = {
            type: 'unsafe_release',
            title: `Dugaan Unsafe Release di Pit-Lane: ${pittingCar.teamName}`,
            severity: 'High',
            desc: `Kru pit ${pittingCar.teamName} melepaskan ${pittingCar.driverName} tepat di jalur ${d2.name} yang sedang melaju di fast-lane pit.`,
            involved: [pittingCar.driverName, d2.name],
            driver1Id: pittingCar.driverId,
            teamId: pittingCar.teamId,
            teamName: pittingCar.teamName,
            suggestedSC: 'Green Flag',
          };
        } else if (teammatePair && Math.random() < 0.34) {
          const [tm1, tm2] = teammatePair;
          const hasDebris = Math.random() < 0.5;
          if (hasDebris) {
            nextDebrisPct = Math.min(100, nextDebrisPct + 22);
            nextDebrisSector = nextDebrisSector || Math.floor(Math.random() * 3) + 1;
            nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
          }
          const clashSec = nextDebrisSector || Math.floor(Math.random() * 3) + 1;
          const clashForm = pickSectorIncidentForm(clashSec, { incidentType: 'teammate_clash' });
          chosen = {
            type: 'teammate_clash',
            title: `PERANG SAUDARA ${tm1.teamName}: ${tm1.name} vs ${tm2.name}!`,
            severity: 'High',
            hazardLevel: hasDebris ? nextHazardLevel : 0,
            sector: clashSec,
            sectorFormId: clashForm.formId,
            sectorFormLabel: clashForm.label,
            sectorZone: clashForm.zoneName,
            offLine: clashForm.offLine,
            defaultFlag: clashForm.defaultFlag,
            canEscalateToSc: clashForm.canEscalateToSc,
            escalationReason: clashForm.escalationReason,
            desc: `${tm2.name} mengabaikan team orders di ${clashForm.zoneName} dan mencoba menyalip rekan setimnya ${tm1.name} hingga keduanya bersenggolan roda!`,
            involved: [tm2.name, tm1.name],
            driver1Id: tm2.id,
            driver2Id: tm1.id,
            teamId: tm1.teamId,
            teamName: tm1.teamName,
            suggestedSC: hasDebris
              ? clashForm.offLine
                ? `Yellow Flag (Sector ${clashSec})`
                : 'Virtual Safety Car'
              : 'Green Flag',
          };
          nextSeasonCivilWars[tm1.teamId] = (nextSeasonCivilWars[tm1.teamId] || 0) + 1;
          nextDramaHighlights = [
            {
              id: nextUid('dr'),
              lap: nextLap,
              category: 'DRAMA',
              title: chosen.title,
              detail: `Konflik internal tim di Lap ${nextLap}.`,
            },
            ...nextDramaHighlights,
          ].slice(0, 8);
        } else {
          const roll = Math.random();
          if (roll < 0.16 && activeOnes.length > 14) {
            // Heavy crash with barrier damage
            const crashIdx = Math.min(
              activeOnes.length - 1,
              2 + Math.floor(Math.random() * Math.max(1, activeOnes.length - 3))
            );
            const crashCar = activeOnes[crashIdx];
            activeDrivers = sortDriversByCumulativeTime(
              activeDrivers.map((d) =>
                d.id === crashCar.id
                  ? { ...d, dnf: true, dnfReason: 'Heavy Crash', dnfLap: nextLap }
                  : d
              )
            );
            nextDebrisPct = Math.min(100, nextDebrisPct + 75);
            nextDebrisSector = Math.floor(Math.random() * 3) + 1;
            nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
            nextRaceExcitement = Math.min(100, nextRaceExcitement + 5);
            const heavyForm = pickSectorIncidentForm(nextDebrisSector, {
              incidentType: 'heavy_crash',
            });
            chosen = {
              type: 'heavy_crash',
              title: `KECELAKAAN BERAT: ${crashCar.name} Menghantam Pembatas!`,
              severity: 'Critical',
              hazardLevel: nextHazardLevel,
              sector: nextDebrisSector,
              sectorFormId: heavyForm.formId,
              sectorFormLabel: heavyForm.label,
              sectorZone: heavyForm.zoneName,
              offLine: false,
              defaultFlag: heavyForm.defaultFlag,
              canEscalateToSc: heavyForm.canEscalateToSc,
              escalationReason: heavyForm.escalationReason,
              desc: `${crashCar.name} (${crashCar.teamName}) kehilangan kendali di Sektor ${nextDebrisSector} dan menghantam barrier TechPro! Serpihan menutup lintasan (${nextDebrisPct}%).`,
              involved: [crashCar.name],
              driver1Id: crashCar.id,
              teamId: crashCar.teamId,
              teamName: crashCar.teamName,
              suggestedSC: 'Red Flag',
            };
            nextDramaHighlights = [
              {
                id: nextUid('dr'),
                lap: nextLap,
                category: 'CRASH',
                title: chosen.title,
                detail: `Barrier rusak di Lap ${nextLap}, berpotensi Red Flag / SC.`,
              },
              ...nextDramaHighlights,
            ].slice(0, 8);
            nextRadioFeed = appendRadioEntries(nextRadioFeed, [
              {
                lap: nextLap,
                category: 'CRASH',
                text: `💥 HEAVY CRASH! ${crashCar.name} (${crashCar.teamName}) menghantam pembatas di Sektor ${nextDebrisSector} pada Lap ${nextLap}!`,
              },
            ]);
          } else if (roll < 0.46) {
            const sec = Math.floor(Math.random() * 3) + 1;
            const form = pickSectorIncidentForm(sec, { incidentType: 'sector_incident' });
            nextDebrisSector = sec;
            nextDebrisPct = Math.min(100, nextDebrisPct + form.debrisDelta);
            nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
            chosen = {
              type: 'sector_incident',
              title: `Sektor ${sec}: ${form.label} (${d1.name})`,
              severity: form.defaultFlag === 'vsc' ? 'High' : 'Medium',
              hazardLevel: nextHazardLevel,
              sector: sec,
              sectorFormId: form.formId,
              sectorFormLabel: form.label,
              sectorZone: form.zoneName,
              offLine: form.offLine,
              defaultFlag: form.defaultFlag,
              canEscalateToSc: form.canEscalateToSc,
              escalationReason: form.escalationReason,
              desc: `${d1.name} (${d1.teamName}) memicu insiden "${form.label}" di ${form.zoneName} (serpihan ${nextDebrisPct}%).`,
              involved: [d1.name],
              driver1Id: d1.id,
              teamId: d1.teamId,
              teamName: d1.teamName,
              suggestedSC:
                form.defaultFlag === 'yellow'
                  ? `Yellow Flag (Sector ${sec})`
                  : form.defaultFlag === 'double_yellow'
                  ? `Double Yellow (Sector ${sec})`
                  : 'Virtual Safety Car',
            };
            nextRadioFeed = appendRadioEntries(nextRadioFeed, [
              {
                lap: nextLap,
                category: 'INCIDENT',
                text: `⚠️ Sektor ${sec} (${form.label}): ${d1.name} (${d1.teamName}) — marshal Sektor ${sec} siaga!`,
              },
            ]);
          } else if (roll < 0.74) {
            nextDebrisPct = Math.min(100, nextDebrisPct + 38);
            nextDebrisSector = nextDebrisSector || Math.floor(Math.random() * 3) + 1;
            nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
            const colForm = pickSectorIncidentForm(nextDebrisSector, {
              incidentType: 'collision',
            });
            const pairKey = [d1.id, d2.id].sort().join('|');
            nextRivalries[pairKey] = (nextRivalries[pairKey] || 0) + 1;
            chosen = {
              type: 'collision',
              title: `Benturan Overtake di Sektor ${nextDebrisSector}: ${d1.name} vs ${d2.name}`,
              severity: 'High',
              hazardLevel: nextHazardLevel,
              sector: nextDebrisSector,
              sectorFormId: colForm.formId,
              sectorFormLabel: colForm.label,
              sectorZone: colForm.zoneName,
              offLine: colForm.offLine,
              defaultFlag: colForm.defaultFlag,
              canEscalateToSc: colForm.canEscalateToSc,
              escalationReason: colForm.escalationReason,
              desc: `${d1.name} (${d1.teamName}) mencoba manuver agresif di ${colForm.zoneName} (${colForm.label}) dan bersenggolan dengan ${d2.name} (${d2.teamName}). Puing sayap depan berserakan (${nextDebrisPct}%)!`,
              involved: [d1.name, d2.name],
              driver1Id: d1.id,
              driver2Id: d2.id,
              teamId: d1.teamId,
              teamName: d1.teamName,
              suggestedSC:
                colForm.defaultFlag === 'double_yellow'
                  ? `Double Yellow (Sector ${nextDebrisSector})`
                  : 'Virtual Safety Car',
            };
          } else {
            chosen = {
              type: 'track_limits',
              title: `Pelanggaran Batas Lintasan Berulang: ${d1.name}`,
              severity: 'Medium',
              desc: `Pengawas sensor melaporkan ${d1.name} melanggar track limits 3 kali berturut-turut di chicane keluar tikungan untuk memangkas waktu delta.`,
              involved: [d1.name],
              driver1Id: d1.id,
              teamId: d1.teamId,
              teamName: d1.teamName,
              suggestedSC: 'Green Flag',
            };
          }
        }

        if (chosen) {
          candidateIncident = {
            id: nextUid('inc'),
            lap: nextLap,
            ...chosen,
            status: 'pending',
          };
        }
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

        if (
          auto.decisionKey === 'deploy_yellow_sector' ||
          auto.decisionKey === 'deploy_double_yellow_sector'
        ) {
          const isDouble = auto.decisionKey === 'deploy_double_yellow_sector';
          const sec = candidateIncident.sector || nextDebrisSector || 1;
          activeSafetyCar = getSectorFlagLabel(auto.decisionKey, sec);
          const yelDuration = calcLapDuration(activeSafetyCar, mods.lapPaceMultiplier);
          nextSectorYellowTimer = createSectorYellowPlan({
            lapDuration: yelDuration,
            sector: sec,
            isDouble,
          });
          nextVscElapsedSec = 0;
          nextVscTargetSec = 0;
          nextVscEndingSoon = false;
          nextVscEscalationPlan = null;
          nextActiveSectorIncident = {
            sector: sec,
            label: candidateIncident.sectorFormLabel || candidateIncident.title,
            zoneName: candidateIncident.sectorZone || `Sektor ${sec}`,
            stage: isDouble ? 'double_yellow' : 'yellow',
          };
          if (nextDebrisPct > 0 || nextHazardLevel > 0) {
            nextDebrisPct = Math.max(0, nextDebrisPct - (isDouble ? 35 : 20));
            nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
            if (nextDebrisPct < 20) nextDebrisSector = null;
          }
        } else if (auto.decisionKey === 'deploy_vsc') {
          activeSafetyCar = 'Virtual Safety Car';
          const vscDur = calcLapDuration(activeSafetyCar, mods.lapPaceMultiplier);
          const vscPlan = createSubLapVscPlan({
            lapDuration: vscDur,
            incident: candidateIncident,
            sector: candidateIncident.sector || nextDebrisSector || 2,
            trackCondition: activeCondition,
            debrisPct: nextDebrisPct,
            lap: nextLap,
            totalLaps: liveRace.totalLaps,
          });
          nextVscElapsedSec = vscPlan.vscElapsedSec;
          nextVscTargetSec = vscPlan.vscTargetSec;
          nextVscEndingSoon = vscPlan.vscEndingSoon;
          nextVscEscalationPlan = vscPlan.escalationPlan;
          nextSectorYellowTimer = null;
          nextActiveSectorIncident = {
            sector: candidateIncident.sector || nextDebrisSector || 2,
            label: candidateIncident.sectorFormLabel || candidateIncident.title,
            zoneName: candidateIncident.sectorZone || `Sektor ${candidateIncident.sector || 2}`,
            stage: 'vsc',
          };
          if (nextDebrisPct > 0 || nextHazardLevel > 0) {
            nextDebrisPct = Math.max(0, nextDebrisPct - 45);
            nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
            if (nextDebrisPct < 20) nextDebrisSector = null;
            extraRepDelta += 1;
          }
        } else if (auto.decisionKey === 'deploy_sc') {
          activeSafetyCar = 'Safety Car';
          nextVscElapsedSec = 0;
          nextVscTargetSec = 0;
          nextVscEndingSoon = false;
          nextVscEscalationPlan = null;
          nextSectorYellowTimer = null;
          nextActiveSectorIncident = candidateIncident.sector
            ? {
                sector: candidateIncident.sector,
                label: candidateIncident.sectorFormLabel || candidateIncident.title,
                zoneName: candidateIncident.sectorZone || `Sektor ${candidateIncident.sector}`,
                stage: 'sc',
              }
            : nextActiveSectorIncident;
          if (nextDebrisPct > 0 || nextHazardLevel > 0) {
            nextDebrisPct = Math.max(0, nextDebrisPct - 70);
            nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
            if (nextDebrisPct < 20) nextDebrisSector = null;
            extraRepDelta += 1;
          }
        } else if (auto.decisionKey === 'deploy_red_flag') {
          activeSafetyCar = 'Red Flag';
          nextVscElapsedSec = 0;
          nextVscTargetSec = 0;
          nextVscEndingSoon = false;
          nextVscEscalationPlan = null;
          nextSectorYellowTimer = null;
          nextActiveSectorIncident = null;
          nextLastEscalationNotice = null;
          if (nextDebrisPct > 0 || nextHazardLevel > 0) {
            nextDebrisPct = 0;
            nextDebrisSector = null;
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

    const isSeasonSession = sessionMode === 'season';
    const nextTrackGripPct = getTrackGripPct({
      lap: nextLap,
      totalLaps: liveRace.totalLaps,
      trackWetnessPct: activeTrackWetnessPct,
      debrisPct: nextDebrisPct,
    });

    const intermediateState = {
      ...state,
      funds: isSeasonSession ? state.funds + fineIncome : state.funds,
      reputation: isSeasonSession ? updatedReputation : state.reputation,
      seasonCivilWars: isSeasonSession ? nextSeasonCivilWars : state.seasonCivilWars,
      finances: isSeasonSession
        ? {
            ...state.finances,
            recentTransactions: newTx,
          }
        : state.finances,
      liveRace: {
        ...liveRace,
        lap: nextLap,
        safetyCar: activeSafetyCar,
        redFlagElapsedSec:
          activeSafetyCar === 'Red Flag'
            ? liveRace.safetyCar === 'Red Flag'
              ? liveRace.redFlagElapsedSec || 0
              : 0
            : 0,
        isPaused: shouldAutoPause ? true : liveRace.isPaused,
        autoPausedByIncident: shouldAutoPause ? true : liveRace.autoPausedByIncident,
        trackCondition: activeCondition,
        weatherForecast: weatherStep.forecast,
        rainIntensityPct: activeRainIntensityPct,
        trackWetnessPct: activeTrackWetnessPct,
        debrisPct: nextDebrisPct,
        debrisSector: nextDebrisSector,
        trackGripPct: nextTrackGripPct,
        trackHazardLevel: nextHazardLevel,
        unnecessaryNeutralizationLaps: simStep.nextUnnecessaryNeutralizationLaps,
        lapsUnderCaution: updatedLapsUnderCaution,
        vscElapsedSec: nextVscElapsedSec,
        vscTargetSec: nextVscTargetSec,
        vscEndingSoon: nextVscEndingSoon,
        vscEscalationPlan: nextVscEscalationPlan,
        sectorYellowTimer: nextSectorYellowTimer,
        activeSectorIncident: nextActiveSectorIncident,
        lastEscalationNotice: nextLastEscalationNotice,
        rainConsulted,
        raceExcitement: nextRaceExcitement,
        reputationDelta: cumulativeRepDelta,
        pitStopHistory: nextPitHistory,
        radioFeed: nextRadioFeed,
        rivalries: nextRivalries,
        dramaHighlights: nextDramaHighlights,
        drivers: activeDrivers,
        incidentsQueue: newIncidents,
        incidentHistory: nextHistory,
        teamOrder: nextTeamOrder,
        teamOrderSwapTargetId: nextTeamOrderSwapTargetId,
        greyAreaTelemetry: nextGaTelemetry,
      },
    };

    if (nextLap >= liveRace.totalLaps) {
      useRaceTimerStore.getState().resetLapElapsed();
      const finishFn =
        liveRace.raceType === 'sprint' ? buildSprintFinishUpdate : buildRaceFinishUpdate;
      set(finishFn(intermediateState, activeDrivers, { isRedFlag: false }));
      return;
    }

    const nextLapDuration = calcLapDuration(activeSafetyCar, mods.lapPaceMultiplier);
    useRaceTimerStore.getState().resetLapElapsed();

    set({
      funds: intermediateState.funds,
      reputation: intermediateState.reputation,
      seasonCivilWars: intermediateState.seasonCivilWars,
      finances: intermediateState.finances,
      liveRace: {
        ...intermediateState.liveRace,
        lapDuration: nextLapDuration,
      },
    });
  },

  // 4. Pengendalian Bendera oleh Race Director (atau Usulan jika mode Team Principal)
  setSafetyCar: (status) => {
    set((state) => {
      const { liveRace } = state;
      if (!liveRace || liveRace.safetyCar === status) return state;

      const isTpRacing =
        Boolean(state.managedTeamId) &&
        (liveRace.drivers || []).some((d) => d.teamId === state.managedTeamId);

      if (isTpRacing) {
        const suspendedRaces = state.teamPrincipalState?.raceControlSuspendedRaces || 0;
        if (suspendedRaces > 0) {
          return {
            liveRace: {
              ...liveRace,
              flagProposalNotice: {
                approved: false,
                status,
                text: `Akses Race Control dibekukan Dewan Etik FIA (${suspendedRaces} seri tersisa).`,
              },
              radioFeed: appendRadioEntries(liveRace.radioFeed || [], [
                {
                  lap: liveRace.lap || 1,
                  category: 'DEPUTY',
                  text: `Usulan ${status} ditolak otomatis: kendali Race Control sedang dibekukan (${suspendedRaces} seri tersisa).`,
                },
              ]),
            },
          };
        }
        if (liveRace.pendingFlagProposal) return state;
        return {
          liveRace: {
            ...liveRace,
            pendingFlagProposal: {
              status,
              requestedAtLap: liveRace.lap || 1,
              createdAt: Date.now(),
            },
            flagProposalNotice: null,
            radioFeed: appendRadioEntries(liveRace.radioFeed || [], [
              {
                lap: liveRace.lap || 1,
                category: 'PIT_WALL',
                text: `Pit Wall mengajukan usulan ${status} ke Race Control — menunggu keputusan...`,
              },
            ]),
          },
        };
      }

      return applySafetyCarTransition(state, status);
    });
  },

  resolvePendingFlagProposal: () => {
    set((state) => {
      const { liveRace } = state;
      const proposal = liveRace?.pendingFlagProposal;
      if (!proposal) return state;

      const evalRes = evaluateRaceControlFlagProposal(proposal.status, liveRace);
      if (evalRes.approved) {
        const applied = applySafetyCarTransition(state, proposal.status);
        const appliedLiveRace = applied.liveRace || liveRace;
        return {
          ...applied,
          liveRace: {
            ...appliedLiveRace,
            pendingFlagProposal: null,
            flagProposalNotice: {
              approved: true,
              status: proposal.status,
              text: evalRes.reason,
            },
            radioFeed: appendRadioEntries(appliedLiveRace.radioFeed || [], [
              {
                lap: liveRace.lap || 1,
                category: 'SAFETY',
                text: evalRes.reason,
              },
            ]),
          },
        };
      }

      const rejectedRadioEntries = [
        {
          lap: liveRace.lap || 1,
          category: 'DEPUTY',
          text: evalRes.reason,
        },
      ];

      let nextTpState = state.teamPrincipalState;
      if (state.managedTeamId) {
        const tp = state.teamPrincipalState || { ...INITIAL_TEAM_PRINCIPAL_STATE };
        const nextRejectedCount = (tp.rejectedFlagProposalsThisRace || 0) + 1;
        let updatedTp = {
          ...tp,
          rejectedFlagProposalsThisRace: nextRejectedCount,
        };
        if (nextRejectedCount >= REJECTED_FLAG_PROPOSAL_THRESHOLD) {
          updatedTp = recordSuspicionEvent(updatedTp, {
            source: 'biased_flag_proposal',
            delta: REJECTED_FLAG_PROPOSAL_SUSPICION_DELTA,
            label: `Usulan ${proposal.status} ditolak berulang (${nextRejectedCount}x)`,
            round: (state.racesCompleted || 0) + 1,
          });
          rejectedRadioEntries.push({
            lap: liveRace.lap || 1,
            category: 'DEPUTY',
            text: `Paddock menyoroti intervensi bendera yang ditolak berulang (+${REJECTED_FLAG_PROPOSAL_SUSPICION_DELTA}% Kecurigaan).`,
          });
        }
        nextTpState = updatedTp;
      }

      return {
        teamPrincipalState: nextTpState,
        liveRace: {
          ...liveRace,
          pendingFlagProposal: null,
          flagProposalNotice: {
            approved: false,
            status: proposal.status,
            text: evalRes.reason,
          },
          radioFeed: appendRadioEntries(liveRace.radioFeed || [], rejectedRadioEntries),
        },
      };
    });
  },

  dismissFlagProposalNotice: () => {
    set((state) => ({
      liveRace: {
        ...state.liveRace,
        flagProposalNotice: null,
      },
    }));
  },

  resumeFromRedFlag: (restartFlag = 'Green Flag') => {
    const state = get();
    const { liveRace } = state;
    const prevCondition =
      liveRace.trackCondition || (liveRace.weather === 'Wet' ? 'Wet' : 'Dry');
    const weatherMode = liveRace.weatherMode || liveRace.weather || 'Dry';
    const prevRainPct = liveRace.rainIntensityPct ?? (prevCondition === 'Wet' ? 75 : prevCondition === 'Damp' ? 28 : 0);
    const prevWetnessPct = liveRace.trackWetnessPct ?? (prevCondition === 'Wet' ? 80 : prevCondition === 'Damp' ? 38 : 0);

    let nextCondition = prevCondition;
    let nextRainIntensityPct = prevRainPct;
    let nextTrackWetnessPct = prevWetnessPct;
    let nextForecast = liveRace.weatherForecast || 'Cerah Stabil';
    let weatherCalmedMsg = null;

    if (prevCondition === 'Wet' || prevRainPct >= 30) {
      if (weatherMode === 'Wet') {
        nextCondition = 'Damp';
        nextRainIntensityPct = 18;
        nextTrackWetnessPct = Math.min(prevWetnessPct, 42);
        nextForecast = 'Hujan Mereda — Gerimis Ringan';
        weatherCalmedMsg =
          'Cuaca membaik selama Red Flag: badai hujan mereda menjadi gerimis ringan (Damp).';
      } else {
        nextRainIntensityPct = 0;
        nextTrackWetnessPct = Math.max(0, Math.round(prevWetnessPct * 0.45));
        nextCondition = nextTrackWetnessPct >= 35 ? 'Damp' : 'Dry';
        nextForecast =
          nextCondition === 'Damp'
            ? 'Hujan Berhenti — Trek Berangsur Kering'
            : 'Cerah Stabil (Trek Kering)';
        weatherCalmedMsg =
          nextCondition === 'Damp'
            ? 'Hujan berhenti selama Red Flag! Lintasan mulai mengering (Damp).'
            : 'Hujan berhenti total dan racing line sudah mengering (Dry) saat restart!';
      }
    } else if (prevCondition === 'Damp') {
      nextCondition = 'Dry';
      nextRainIntensityPct = 0;
      nextTrackWetnessPct = Math.max(0, Math.round(prevWetnessPct * 0.3));
      nextForecast = 'Cerah Stabil';
      weatherCalmedMsg = 'Gerimis berhenti selama Red Flag — kondisi trek kembali Dry.';
    }

    const mods = getSimulationModifiers(state.regulations, state.characteristics, nextCondition);
    const newDuration = calcLapDuration(restartFlag, mods.lapPaceMultiplier);
    const lapsRemaining = Math.max(1, (liveRace.totalLaps || 15) - (liveRace.lap || 1));

    const restartedDrivers = formatRedFlagRestartGrid(liveRace.drivers, {
      restartFlag,
      trackCondition: nextCondition,
      lapsRemaining,
      currentLap: liveRace.lap || 1,
      allowRedFlagRepair: true,
    });

    const repairedJoiners = restartedDrivers.filter(
      (d) =>
        d.repairedUnderRedFlag &&
        (liveRace.drivers || []).some((prev) => prev.id === d.id && prev.dnf)
    );

    const nextTrackGripPct = getTrackGripPct({
      lap: liveRace.lap || 1,
      totalLaps: liveRace.totalLaps || 15,
      trackWetnessPct: nextTrackWetnessPct,
      debrisPct: 0,
    });

    const isStanding = restartFlag === 'Green Flag';
    const repairSuffix =
      repairedJoiners.length > 0
        ? ` Kru pit berhasil memperbaiki mobil ${repairedJoiners
            .map((r) => r.name)
            .join(', ')} untuk ikut restart dari barisan belakang!`
        : '';
    const restartNotice = {
      id: 'restart_' + Date.now(),
      lap: liveRace.lap,
      title: `🟢 RESTART SESI: ${isStanding ? 'Standing Restart (Green Flag)' : 'Rolling Restart (Behind SC)'}`,
      decisionLog: `RACE DIRECTOR: Seluruh ${restartedDrivers.filter((d) => !d.dnf).length} mobil aktif berbaris rapat di grid dengan ban segar untuk ${isStanding ? 'Standing Restart (Green Flag)' : 'Rolling Restart di belakang Safety Car'}!${repairSuffix}${weatherCalmedMsg ? ` ${weatherCalmedMsg}` : ''}`,
    };
    const restartRadioText = isStanding
      ? 'Deputy Elena: Lampu pit mati! Seluruh mobil sudah berbaris rapat di starting grid dengan ban baru — Standing Restart dimulai!'
      : 'Deputy Elena: Seluruh mobil keluar pit lane berbaris rapat di belakang Safety Car untuk Rolling Restart.';

    const radioAdditions = [{ lap: liveRace.lap, category: 'SAFETY', text: restartRadioText }];
    if (repairedJoiners.length > 0) {
      radioAdditions.unshift({
        lap: liveRace.lap,
        category: 'PIT_WALL',
        text: `REPAIR RED FLAG: ${repairedJoiners
          .map((r) => r.name)
          .join(', ')} selesai diperbaiki di pit lane dan kembali ke grid belakang!`,
      });
    }
    if (weatherCalmedMsg) {
      radioAdditions.unshift({
        lap: liveRace.lap,
        category: 'CUACA',
        text: `Deputy Elena: ${weatherCalmedMsg}`,
      });
    }

    useRaceTimerStore.getState().resetLapElapsed();
    set({
      liveRace: {
        ...liveRace,
        safetyCar: restartFlag,
        redFlagElapsedSec: 0,
        isPaused: false,
        lapDuration: newDuration,
        trackCondition: nextCondition,
        rainIntensityPct: nextRainIntensityPct,
        trackWetnessPct: nextTrackWetnessPct,
        weatherForecast: nextForecast,
        debrisPct: 0,
        debrisSector: null,
        trackHazardLevel: 0,
        trackGripPct: nextTrackGripPct,
        vscElapsedSec: 0,
        vscTargetSec: 0,
        vscEndingSoon: false,
        vscEscalationPlan: null,
        sectorYellowTimer: null,
        activeSectorIncident: null,
        lastEscalationNotice: null,
        lapsUnderCaution: isStanding ? 0 : liveRace.lapsUnderCaution ?? 0,
        raceExcitement: Math.min(100, (liveRace.raceExcitement ?? 78) + 5),
        drivers: restartedDrivers,
        incidentHistory: [restartNotice, ...liveRace.incidentHistory],
        radioFeed: appendRadioEntries(liveRace.radioFeed, radioAdditions),
      },
    });
  },

  callRedFlagFinish: () => {
    const state = get();
    useRaceTimerStore.getState().resetLapElapsed();
    const finishFn =
      state.liveRace?.raceType === 'sprint' ? buildSprintFinishUpdate : buildRaceFinishUpdate;
    set(finishFn(state, state.liveRace.drivers, { isRedFlag: true }));
  },

  tickRaceSecond: (delta = 1) => {
    const state = get();
    const { liveRace } = state;
    if (!liveRace.isRacing || liveRace.isFinished || liveRace.isPaused) return;

    const mult = liveRace.simSpeed || 1;
    if (liveRace.safetyCar === 'Red Flag') {
      set({ liveRace: executeTickRedFlagSecond(liveRace, { delta }) });
      return;
    }

    const deltaSec = delta * mult;
    let workingLiveRace = liveRace;
    const isVscActive = liveRace.safetyCar === 'Virtual Safety Car';
    const isSectorYellowActive =
      typeof liveRace.safetyCar === 'string' &&
      (liveRace.safetyCar.startsWith('Yellow Flag') || liveRace.safetyCar.startsWith('Double Yellow')) &&
      Boolean(liveRace.sectorYellowTimer);

    if (isVscActive || isSectorYellowActive) {
      const cautionRes = advanceCautionTimer(liveRace, { deltaSec });
      const activeCondition = liveRace.trackCondition || liveRace.weather || 'Dry';
      const mods = getSimulationModifiers(state.regulations, state.characteristics, activeCondition);
      const currentElapsed = useRaceTimerStore.getState().lapElapsed || 0;
      const currentProgress = liveRace.lapDuration > 0 ? currentElapsed / liveRace.lapDuration : 0;

      if (cautionRes.action === 'escalate_to_sc') {
        const newDuration = calcLapDuration('Safety Car', mods.lapPaceMultiplier);
        const rescaledElapsed = Math.min(newDuration - 2, Math.round(currentProgress * newDuration));
        useRaceTimerStore.getState().setLapElapsed(Math.max(0, rescaledElapsed));

        const prevGaTel = liveRace.greyAreaTelemetry || {
          safetyCarCount: 0,
          deployUsageByTeam: {},
          lowRpmExposureByTeam: {},
        };
        const nextExcitement = Math.max(
          10,
          Math.min(100, (liveRace.raceExcitement ?? 78) + (cautionRes.excitementBoost ?? 9))
        );
        const nextActiveInc = liveRace.activeSectorIncident
          ? { ...liveRace.activeSectorIncident, stage: 'escalated_sc' }
          : {
              sector: cautionRes.sector,
              label: `Eskalasi Sektor ${cautionRes.sector}`,
              zoneName: `Sektor ${cautionRes.sector}`,
              stage: 'escalated_sc',
            };

        set({
          liveRace: {
            ...liveRace,
            safetyCar: 'Safety Car',
            lapDuration: newDuration,
            vscElapsedSec: 0,
            vscTargetSec: 0,
            vscEndingSoon: false,
            vscEscalationPlan: null,
            sectorYellowTimer: null,
            activeSectorIncident: nextActiveInc,
            lastEscalationNotice: {
              sector: cautionRes.sector,
              reason: cautionRes.reason,
              excitementBoost: cautionRes.excitementBoost ?? 9,
              lap: liveRace.lap,
            },
            raceExcitement: nextExcitement,
            greyAreaTelemetry: {
              ...prevGaTel,
              safetyCarCount: (prevGaTel.safetyCarCount || 0) + 1,
            },
            incidentHistory: [cautionRes.historyEntry, ...(liveRace.incidentHistory || [])],
            dramaHighlights: [cautionRes.dramaHighlight, ...(liveRace.dramaHighlights || [])].slice(
              0,
              8
            ),
            radioFeed: appendRadioEntries(liveRace.radioFeed || [], cautionRes.radioEntries || []),
          },
        });
        return;
      }

      if (cautionRes.action === 'end_vsc_to_green') {
        const newDuration = calcLapDuration('Green Flag', mods.lapPaceMultiplier);
        const rescaledElapsed = Math.min(newDuration - 2, Math.round(currentProgress * newDuration));
        useRaceTimerStore.getState().setLapElapsed(Math.max(0, rescaledElapsed));

        const nextDebrisPct = Math.max(0, (liveRace.debrisPct ?? 0) - 45);
        const nextDebrisSector = nextDebrisPct < 20 ? null : liveRace.debrisSector ?? null;
        const nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
        const nextTrackGripPct = getTrackGripPct({
          lap: liveRace.lap || 1,
          totalLaps: liveRace.totalLaps || 53,
          trackWetnessPct: liveRace.trackWetnessPct ?? 0,
          debrisPct: nextDebrisPct,
        });

        set({
          liveRace: {
            ...liveRace,
            safetyCar: 'Green Flag',
            lapDuration: newDuration,
            debrisPct: nextDebrisPct,
            debrisSector: nextDebrisSector,
            trackHazardLevel: nextHazardLevel,
            trackGripPct: nextTrackGripPct,
            lapsUnderCaution: 0,
            vscElapsedSec: 0,
            vscTargetSec: 0,
            vscEndingSoon: false,
            vscEscalationPlan: null,
            sectorYellowTimer: null,
            activeSectorIncident: null,
            lastEscalationNotice: null,
            incidentHistory: [cautionRes.historyEntry, ...(liveRace.incidentHistory || [])],
            radioFeed: appendRadioEntries(liveRace.radioFeed || [], cautionRes.radioEntries || []),
          },
        });
        return;
      }

      if (cautionRes.action === 'end_sector_yellow_to_green') {
        const newDuration = calcLapDuration('Green Flag', mods.lapPaceMultiplier);
        const rescaledElapsed = Math.min(newDuration - 2, Math.round(currentProgress * newDuration));
        useRaceTimerStore.getState().setLapElapsed(Math.max(0, rescaledElapsed));

        const nextDebrisPct = Math.max(0, (liveRace.debrisPct ?? 0) - 35);
        const nextDebrisSector = nextDebrisPct < 20 ? null : liveRace.debrisSector ?? null;
        const nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
        const nextTrackGripPct = getTrackGripPct({
          lap: liveRace.lap || 1,
          totalLaps: liveRace.totalLaps || 53,
          trackWetnessPct: liveRace.trackWetnessPct ?? 0,
          debrisPct: nextDebrisPct,
        });

        set({
          liveRace: {
            ...liveRace,
            safetyCar: 'Green Flag',
            lapDuration: newDuration,
            debrisPct: nextDebrisPct,
            debrisSector: nextDebrisSector,
            trackHazardLevel: nextHazardLevel,
            trackGripPct: nextTrackGripPct,
            lapsUnderCaution: 0,
            sectorYellowTimer: null,
            activeSectorIncident: null,
            radioFeed: appendRadioEntries(liveRace.radioFeed || [], cautionRes.radioEntries || []),
          },
        });
        return;
      }

      if (cautionRes.action === 'vsc_ending_soon') {
        workingLiveRace = {
          ...liveRace,
          vscElapsedSec: cautionRes.vscElapsedSec,
          vscEndingSoon: true,
          radioFeed: appendRadioEntries(liveRace.radioFeed || [], cautionRes.radioEntries || []),
        };
      } else if (cautionRes.action === 'tick_vsc') {
        workingLiveRace = {
          ...liveRace,
          vscElapsedSec: cautionRes.vscElapsedSec,
        };
      } else if (cautionRes.action === 'tick_sector_yellow') {
        workingLiveRace = {
          ...liveRace,
          sectorYellowTimer: cautionRes.sectorYellowTimer,
        };
      }
    }

    const currentElapsed = useRaceTimerStore.getState().lapElapsed || 0;
    const newElapsed = currentElapsed + deltaSec;

    if (workingLiveRace !== liveRace) {
      set({ liveRace: workingLiveRace });
    }

    if (newElapsed >= (workingLiveRace.lapDuration || 72)) {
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
    let nextDebrisPct = liveRace.debrisPct ?? 0;
    let nextDebrisSector = liveRace.debrisSector ?? null;
    let nextHazardLevel = liveRace.trackHazardLevel ?? 0;
    let repChange = 0;
    let excitementDelta = 0;
    let disqualifyDriverId = null;

    let nextVscElapsedSec = liveRace.vscElapsedSec || 0;
    let nextVscTargetSec = liveRace.vscTargetSec || 0;
    let nextVscEndingSoon = Boolean(liveRace.vscEndingSoon);
    let nextVscEscalationPlan = liveRace.vscEscalationPlan || null;
    let nextSectorYellowTimer = liveRace.sectorYellowTimer || null;
    let nextActiveSectorIncident = liveRace.activeSectorIncident || null;
    let nextLastEscalationNotice = liveRace.lastEscalationNotice || null;

    if (decisionKey === 'no_action') {
      if ((inc.type === 'collision' || inc.type === 'lap1_chaos') && scToTrigger === 'Green Flag') {
        nextDebrisPct = Math.max(nextDebrisPct, 45);
        nextDebrisSector = nextDebrisSector || 2;
        nextHazardLevel = Math.max(nextHazardLevel, debrisPctToHazardLevel(nextDebrisPct));
        decisionLog = `VONIS STEWARDS: No Further Action untuk insiden ${inc.title}. PERINGATAN: Puing lintasan (${nextDebrisPct}%) tetap aktif di Green Flag!`;
        radioConfirm = 'Deputy Elena: Baik Chief, Green Flag dipertahankan. Hati-hati, Marshal melaporkan masih ada puing di trek.';
      } else if (inc.type === 'teammate_clash') {
        excitementDelta = 4;
        decisionLog = `VONIS STEWARDS: Let Them Race! Duel internal ${inc.teamName} dinyatakan insiden balap normal (+4% Antusiasme).`;
        radioConfirm = 'Deputy Elena: Copy Chief! Biarkan kedua rekan setim bertarung di lintasan — penonton bersorak!';
      } else {
        decisionLog = `VONIS STEWARDS: Tidak ada tindakan lebih lanjut (No Further Action) untuk insiden ${inc.title}. Dinyatakan insiden balap normal.`;
        radioConfirm = 'Deputy Elena: Copy Chief, sesi dilanjutkan dengan Green Flag.';
      }
    } else if (decisionKey === 'black_and_white_flag') {
      decisionLog = `VONIS STEWARDS: Black & White Flag (Peringatan Resmi) dikibarkan untuk ${inc.involved[0]} atas manuver agresif.`;
      radioConfirm = `Deputy Elena: Bendera Hitam-Putih ditampilkan untuk ${inc.involved[0]} — peringatan terakhir dari Race Control.`;
      repChange += 1;
    } else if (decisionKey === 'time_penalty_5s') {
      decisionLog = `VONIS STEWARDS: Penalti waktu +5 Detik dijatuhkan kepada ${inc.involved[0]} atas manuver pelanggaran.`;
      radioConfirm = `Deputy Elena: Penalti +5 detik sudah dicatat di transponder ${inc.involved[0]}.`;
      penaltyImpactSeconds = 5;
    } else if (decisionKey === 'stop_go_10s') {
      decisionLog = `VONIS STEWARDS: Penalti 10-Second Stop-and-Go dijatuhkan kepada ${inc.involved[0]}!`;
      radioConfirm = `Deputy Elena: Putusan tegas! Penalti 10s Stop & Go dikirimkan ke tim ${inc.involved[0]}.`;
      penaltyImpactSeconds = 10;
    } else if (decisionKey === 'drive_through') {
      decisionLog = `VONIS STEWARDS: Penalti Drive-Through (+15 Detik) dijatuhkan kepada ${inc.involved[0]}!`;
      radioConfirm = `Deputy Elena: Penalti Drive-Through (+15s) resmi dikirimkan ke ${inc.involved[0]}.`;
      penaltyImpactSeconds = 15;
      repChange += 1;
    } else if (decisionKey === 'disqualify_black_flag') {
      decisionLog = `VONIS STEWARDS: BLACK FLAG! ${inc.involved[0]} didiskualifikasi dari Grand Prix atas pelanggaran berat!`;
      radioConfirm = `Deputy Elena: Black Flag dikibarkan! ${inc.involved[0]} wajib masuk pit dan keluar dari balapan sekarang.`;
      disqualifyDriverId = inc.driver1Id;
      repChange += 2;
      excitementDelta = 5;
    } else if (decisionKey === 'fine_team_250k' || decisionKey === 'fine_team_50k') {
      decisionLog = `VONIS STEWARDS: Tim ${inc.teamName || inc.involved[0]} dijatuhi denda sebesar $250,000 disetor ke kas liga.`;
      radioConfirm = `Deputy Elena: Notifikasi denda $250,000 resmi dikirimkan ke ${inc.teamName || inc.involved[0]}.`;
      fineToLeague = 250_000;
    } else if (
      decisionKey === 'deploy_yellow_sector' ||
      decisionKey === 'deploy_double_yellow_sector'
    ) {
      const isDouble = decisionKey === 'deploy_double_yellow_sector';
      const sec = inc.sector || nextDebrisSector || 1;
      const flagLabel = getSectorFlagLabel(decisionKey, sec);
      const modsForYel = getSimulationModifiers(state.regulations, state.characteristics, activeCondition);
      const yelDuration = calcLapDuration(flagLabel, modsForYel.lapPaceMultiplier);
      decisionLog = `RACE DIRECTOR: ${flagLabel} dikibarkan untuk ${inc.sectorFormLabel || inc.title}.`;
      radioConfirm = `Deputy Elena: ${flagLabel} aktif di Sektor ${sec}! Sektor lain tetap balapan kecepatan penuh.`;
      scToTrigger = flagLabel;
      nextSectorYellowTimer = createSectorYellowPlan({
        lapDuration: yelDuration,
        sector: sec,
        isDouble,
      });
      nextVscElapsedSec = 0;
      nextVscTargetSec = 0;
      nextVscEndingSoon = false;
      nextVscEscalationPlan = null;
      nextActiveSectorIncident = {
        sector: sec,
        label: inc.sectorFormLabel || inc.title,
        zoneName: inc.sectorZone || `Sektor ${sec}`,
        stage: isDouble ? 'double_yellow' : 'yellow',
      };
      if (nextDebrisPct > 0 || nextHazardLevel > 0) {
        nextDebrisPct = Math.max(0, nextDebrisPct - (isDouble ? 35 : 20));
        nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
        if (nextDebrisPct < 20) nextDebrisSector = null;
      }
    } else if (decisionKey === 'deploy_vsc') {
      const modsForVsc = getSimulationModifiers(state.regulations, state.characteristics, activeCondition);
      const vscDuration = calcLapDuration('Virtual Safety Car', modsForVsc.lapPaceMultiplier);
      const vscPlan = createSubLapVscPlan({
        lapDuration: vscDuration,
        incident: inc,
        sector: inc.sector || nextDebrisSector || 2,
        trackCondition: activeCondition,
        debrisPct: nextDebrisPct,
        lap: liveRace.lap || 1,
        totalLaps: liveRace.totalLaps || 15,
      });
      decisionLog = `RACE DIRECTOR: Virtual Safety Car (VSC <1 Lap) diaktifkan (~${vscPlan.vscTargetSec}s) guna evakuasi lintasan & pembersihan puing.`;
      radioConfirm = `Deputy Elena: VSC singkat diaktifkan (~${vscPlan.vscTargetSec}s, <1 lap)! Marshal sedang bergerak menyapu lintasan.`;
      scToTrigger = 'Virtual Safety Car';
      nextVscElapsedSec = vscPlan.vscElapsedSec;
      nextVscTargetSec = vscPlan.vscTargetSec;
      nextVscEndingSoon = vscPlan.vscEndingSoon;
      nextVscEscalationPlan = vscPlan.escalationPlan;
      nextSectorYellowTimer = null;
      nextActiveSectorIncident = {
        sector: inc.sector || nextDebrisSector || 2,
        label: inc.sectorFormLabel || inc.title,
        zoneName: inc.sectorZone || `Sektor ${inc.sector || 2}`,
        stage: 'vsc',
      };
      if (nextDebrisPct > 0 || nextHazardLevel > 0) {
        nextDebrisPct = Math.max(0, nextDebrisPct - 45);
        nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
        if (nextDebrisPct < 20) nextDebrisSector = null;
        repChange += 1;
      }
    } else if (decisionKey === 'deploy_sc') {
      decisionLog = `RACE DIRECTOR: Full Safety Car (SC) resmi diterjunkan ke lintasan! Seluruh mobil merapatkan barisan.`;
      radioConfirm = 'Deputy Elena: Safety Car keluar dari pit-lane sekarang, seluruh barisan merapat aman.';
      scToTrigger = 'Safety Car';
      nextVscElapsedSec = 0;
      nextVscTargetSec = 0;
      nextVscEndingSoon = false;
      nextVscEscalationPlan = null;
      nextSectorYellowTimer = null;
      nextActiveSectorIncident = inc.sector
        ? {
            sector: inc.sector,
            label: inc.sectorFormLabel || inc.title,
            zoneName: inc.sectorZone || `Sektor ${inc.sector}`,
            stage: 'sc',
          }
        : nextActiveSectorIncident;
      if (nextDebrisPct > 0 || nextHazardLevel > 0) {
        nextDebrisPct = Math.max(0, nextDebrisPct - 70);
        nextHazardLevel = debrisPctToHazardLevel(nextDebrisPct);
        if (nextDebrisPct < 20) nextDebrisSector = null;
        repChange += 1;
      }
    } else if (decisionKey === 'deploy_red_flag') {
      decisionLog = `RACE DIRECTOR: ALL RED — Red Flag resmi dikibarkan! Sesi dihentikan sementara di pit lane.`;
      radioConfirm = 'Deputy Elena: All Red! Bendera merah dikibarkan, seluruh mobil kembali masuk pit lane.';
      scToTrigger = 'Red Flag';
      nextVscElapsedSec = 0;
      nextVscTargetSec = 0;
      nextVscEndingSoon = false;
      nextVscEscalationPlan = null;
      nextSectorYellowTimer = null;
      nextActiveSectorIncident = null;
      nextLastEscalationNotice = null;
      if (nextDebrisPct > 0 || nextHazardLevel > 0) {
        nextDebrisPct = 0;
        nextDebrisSector = null;
        nextHazardLevel = 0;
        repChange += 1;
      }
    }

    const withPenalties = liveRace.drivers.map((d) => {
      if (disqualifyDriverId && d.id === disqualifyDriverId) {
        return {
          ...d,
          dnf: true,
          dnfReason: 'Disqualified (Black Flag)',
        };
      }
      if (d.id === inc.driver1Id && penaltyImpactSeconds > 0) {
        return {
          ...d,
          penaltySeconds: (d.penaltySeconds || 0) + penaltyImpactSeconds,
        };
      }
      return d;
    });

    const updatedDrivers =
      penaltyImpactSeconds > 0 || disqualifyDriverId
        ? sortDriversByCumulativeTime(withPenalties)
        : withPenalties;

    const reactionRadio = buildStewardsReactionRadio(inc, decisionKey);
    const radioEntriesToAdd = [
      {
        lap: liveRace.lap,
        category: 'DEPUTY',
        text: delegateNote || radioConfirm,
      },
    ];
    if (reactionRadio) {
      radioEntriesToAdd.push({
        lap: liveRace.lap,
        category: decisionKey === 'disqualify_black_flag' ? 'DRAMA' : 'TEAM RADIO',
        text: reactionRadio,
      });
    }

    const nextDramaHighlights =
      decisionKey === 'disqualify_black_flag'
        ? [
            {
              id: nextUid('dr'),
              lap: liveRace.lap,
              category: 'DSQ',
              title: `BLACK FLAG: ${inc.involved[0]} Didiskualifikasi!`,
              detail: `${inc.teamName || 'Tim'} melayangkan protes keras ke Stewards.`,
            },
            ...(liveRace.dramaHighlights || []),
          ].slice(0, 8)
        : liveRace.dramaHighlights || [];

    // Escalate major drama into Commissioner Investigations if open queue allows
    const openIssuesCount = (state.issues || []).filter((i) => i.status === 'investigating').length;
    const canSpawnFollowupIssue =
      openIssuesCount < 8 &&
      inc.teamId &&
      inc.teamId !== 'All Teams' &&
      (inc.type === 'teammate_clash' || inc.type === 'pit_disaster' || decisionKey === 'disqualify_black_flag') &&
      Math.random() < 0.4;

    const updatedIssues = canSpawnFollowupIssue
      ? [
          {
            id: nextUid('issue_race'),
            teamId: inc.teamId,
            teamName: inc.teamName,
            title:
              inc.type === 'teammate_clash'
                ? `Sidang Disiplin Internal & Konflik Pembalap: ${inc.teamName}`
                : inc.type === 'pit_disaster'
                ? `Audit Keselamatan Kru Pit-Lane: ${inc.teamName}`
                : `Banding Resmi Diskualifikasi Black Flag: ${inc.teamName}`,
            category: 'Disiplin & Keselamatan Balap',
            severity: decisionKey === 'disqualify_black_flag' ? 'High' : 'Medium',
            discoveredWeek: state.racesCompleted + 1,
            description: `Insiden panas pada Lap ${inc.lap} di GP ${liveRace.circuit?.name || 'Grand Prix'} (${inc.title}) memicu laporan resmi Stewards untuk ditindaklanjuti Komisioner.`,
            status: 'investigating',
            fineAmount: 3_500_000,
            reputationImpact: 4,
            resolvedNotes: '',
          },
          ...(state.issues || []),
        ]
      : state.issues;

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
    const nextPausedState = liveRace.autoPausedByIncident ? false : liveRace.isPaused;

    const nextTrackGripPct = getTrackGripPct({
      lap: liveRace.lap || 1,
      totalLaps: liveRace.totalLaps || 53,
      trackWetnessPct: liveRace.trackWetnessPct ?? 0,
      debrisPct: nextDebrisPct,
    });

    const isSeasonSession =
      (liveRace.sessionMode || state.raceSetup?.sessionMode || 'season') === 'season';

    set({
      funds: isSeasonSession ? state.funds + fineToLeague : state.funds,
      reputation: isSeasonSession
        ? Math.max(10, Math.min(100, state.reputation + repChange))
        : state.reputation,
      issues: isSeasonSession ? updatedIssues : state.issues,
      finances: isSeasonSession
        ? {
            ...state.finances,
            recentTransactions: newTx,
          }
        : state.finances,
      liveRace: {
        ...liveRace,
        safetyCar: scToTrigger,
        redFlagElapsedSec: isRedFlagTriggered ? 0 : liveRace.redFlagElapsedSec || 0,
        isPaused: nextPausedState,
        autoPausedByIncident: false,
        lapDuration: updatedLapDuration,
        debrisPct: nextDebrisPct,
        debrisSector: nextDebrisSector,
        trackGripPct: nextTrackGripPct,
        trackHazardLevel: nextHazardLevel,
        vscElapsedSec: nextVscElapsedSec,
        vscTargetSec: nextVscTargetSec,
        vscEndingSoon: nextVscEndingSoon,
        vscEscalationPlan: nextVscEscalationPlan,
        sectorYellowTimer: nextSectorYellowTimer,
        activeSectorIncident: nextActiveSectorIncident,
        lastEscalationNotice: nextLastEscalationNotice,
        raceExcitement: Math.max(10, Math.min(100, (liveRace.raceExcitement ?? 78) + excitementDelta)),
        reputationDelta: isSeasonSession
          ? (liveRace.reputationDelta || 0) + repChange
          : liveRace.reputationDelta || 0,
        drivers: updatedDrivers,
        dramaHighlights: nextDramaHighlights,
        incidentsQueue: liveRace.incidentsQueue.filter((i) => i.id !== incidentId),
        incidentHistory: [
          { id: inc.id, lap: inc.lap, title: inc.title, decisionLog },
          ...liveRace.incidentHistory,
        ],
        radioFeed: appendRadioEntries(liveRace.radioFeed, radioEntriesToAdd),
      },
    });
  },

  skipCurrentSession: () => {
    const state = get();
    const sessionMode = state.raceSetup?.sessionMode || 'season';
    if (sessionMode === 'season' && state.seasonFinished) return false;

    const activeTeams = state.teams.filter((t) => t.licenseActive);
    if (
      activeTeams.length < MIN_ACTIVE_GRID_TEAMS ||
      activeTeams.length > MAX_ACTIVE_GRID_TEAMS
    ) {
      return false;
    }

    useRaceTimerStore.getState().resetLapElapsed();

    // Case 1: Currently in a live race (Sprint or GP)
    if (state.liveRace?.isRacing) {
      const lr = state.liveRace;
      const ff = fastForwardRaceToFinish({
        initialDrivers: lr.drivers,
        startLap: (lr.lap || 1) + 1,
        totalLaps: lr.totalLaps,
        weatherMode: lr.weatherMode || lr.weather || 'Dry',
        initialTrackCondition: lr.trackCondition || 'Dry',
        initialRainIntensityPct: lr.rainIntensityPct ?? 0,
        initialTrackWetnessPct: lr.trackWetnessPct ?? 0,
        regulations: state.regulations,
        characteristics: state.characteristics,
        activeTeamsCount: activeTeams.length,
        rivalries: lr.rivalries || {},
      });

      const mergedState = {
        ...state,
        liveRace: {
          ...lr,
          lap: ff.lap,
          trackCondition: ff.trackCondition,
          rainIntensityPct: ff.rainIntensityPct,
          trackWetnessPct: ff.trackWetnessPct,
          trackGripPct: ff.trackGripPct,
          dramaHighlights: [...ff.dramaHighlights, ...(lr.dramaHighlights || [])].slice(0, 8),
        },
      };

      const finishFn =
        lr.raceType === 'sprint' ? buildSprintFinishUpdate : buildRaceFinishUpdate;
      set(finishFn(mergedState, ff.drivers, { isRedFlag: false }));
      return true;
    }

    // Test mode shortcut
    if (sessionMode === 'test') {
      const ok = launchLiveSession(state, set, { raceType: 'gp', customGrid: null });
      if (!ok) return false;
      return get().skipCurrentSession();
    }

    const wk = resolveWeekendState(state);
    const currentSession = wk.activeQualifying
      ? wk.activeQualifying.type
      : wk.sessions[wk.currentStepIndex] || 'race';

    const circuit =
      state.circuits.find((c) => c.id === state.raceSetup.circuitId) || state.circuits[0];
    const weather = state.raceSetup.weather || 'Dry';

    // Case 2: Qualifying or Sprint Qualifying (in progress or pending)
    if (currentSession === 'qualifying' || currentSession === 'sprint_qualifying') {
      const isSprintQuali = currentSession === 'sprint_qualifying';
      const quali = simulateFullQualifying({
        teams: activeTeams,
        circuit,
        weather,
        regulations: state.regulations,
        characteristics: state.characteristics,
        type: currentSession,
        reverseTopTen: isSprintQuali && Boolean(state.regulations?.reverseGridSprints),
      });

      set({
        weekendState: {
          ...wk,
          currentStepIndex: Math.min(wk.sessions.length - 1, wk.currentStepIndex + 1),
          activeQualifying: null,
          ...(isSprintQuali
            ? { sprintGrid: quali.finalGrid, sprintQualifyingResult: quali }
            : { gpGrid: quali.finalGrid, qualifyingResult: quali }),
        },
      });
      return true;
    }

    // Case 3: Sprint Race or Grand Prix (pending from HQ)
    const isSprint = currentSession === 'sprint_race';
    const ok = launchLiveSession(state, set, {
      raceType: isSprint ? 'sprint' : 'gp',
      customGrid: isSprint ? wk.sprintGrid : wk.gpGrid,
    });
    if (!ok) return false;

    const freshState = get();
    const lr = freshState.liveRace;
    const ff = fastForwardRaceToFinish({
      initialDrivers: lr.drivers,
      startLap: 1,
      totalLaps: lr.totalLaps,
      weatherMode: lr.weatherMode || lr.weather || 'Dry',
      initialTrackCondition: lr.trackCondition || 'Dry',
      initialRainIntensityPct: lr.rainIntensityPct ?? 0,
      initialTrackWetnessPct: lr.trackWetnessPct ?? 0,
      regulations: freshState.regulations,
      characteristics: freshState.characteristics,
      activeTeamsCount: activeTeams.length,
      rivalries: lr.rivalries || {},
    });

    const mergedState = {
      ...freshState,
      liveRace: {
        ...lr,
        lap: ff.lap,
        trackCondition: ff.trackCondition,
        rainIntensityPct: ff.rainIntensityPct,
        trackWetnessPct: ff.trackWetnessPct,
        trackGripPct: ff.trackGripPct,
        dramaHighlights: ff.dramaHighlights,
      },
    };
    const finishFn = isSprint ? buildSprintFinishUpdate : buildRaceFinishUpdate;
    set(finishFn(mergedState, ff.drivers, { isRedFlag: false }));
    return true;
  },

  skipAllThisWeek: () => {
    let workingState = get();
    const sessionMode = workingState.raceSetup?.sessionMode || 'season';
    if (sessionMode === 'season' && workingState.seasonFinished) return false;

    const activeTeams = workingState.teams.filter((t) => t.licenseActive);
    if (
      activeTeams.length < MIN_ACTIVE_GRID_TEAMS ||
      activeTeams.length > MAX_ACTIVE_GRID_TEAMS
    ) {
      return false;
    }

    useRaceTimerStore.getState().resetLapElapsed();

    // If test mode, just fast-forward test session
    if (sessionMode === 'test') {
      if (!workingState.liveRace?.isRacing) {
        const ok = launchLiveSession(workingState, set, { raceType: 'gp', customGrid: null });
        if (!ok) return false;
      }
      return get().skipCurrentSession();
    }

    // If currently racing live GP, finish it immediately
    if (workingState.liveRace?.isRacing && workingState.liveRace?.raceType !== 'sprint') {
      return get().skipCurrentSession();
    }

    // If currently racing live Sprint, fast-forward Sprint first and commit its points
    if (workingState.liveRace?.isRacing && workingState.liveRace?.raceType === 'sprint') {
      const lr = workingState.liveRace;
      const ffSprint = fastForwardRaceToFinish({
        initialDrivers: lr.drivers,
        startLap: (lr.lap || 1) + 1,
        totalLaps: lr.totalLaps,
        weatherMode: lr.weatherMode || lr.weather || 'Dry',
        initialTrackCondition: lr.trackCondition || 'Dry',
        initialRainIntensityPct: lr.rainIntensityPct ?? 0,
        initialTrackWetnessPct: lr.trackWetnessPct ?? 0,
        regulations: workingState.regulations,
        characteristics: workingState.characteristics,
        activeTeamsCount: activeTeams.length,
        rivalries: lr.rivalries || {},
      });
      const sprintUpdate = buildSprintFinishUpdate(
        {
          ...workingState,
          liveRace: {
            ...lr,
            lap: ffSprint.lap,
            trackCondition: ffSprint.trackCondition,
            rainIntensityPct: ffSprint.rainIntensityPct,
            trackWetnessPct: ffSprint.trackWetnessPct,
            trackGripPct: ffSprint.trackGripPct,
            dramaHighlights: [...ffSprint.dramaHighlights, ...(lr.dramaHighlights || [])].slice(0, 8),
          },
        },
        ffSprint.drivers,
        { isRedFlag: false }
      );
      set(sprintUpdate);
      workingState = get();
    }

    let wk = resolveWeekendState(workingState);
    let stepIndex = wk.currentStepIndex || 0;
    const circuit =
      workingState.circuits.find((c) => c.id === workingState.raceSetup.circuitId) ||
      workingState.circuits[0];
    const weather = workingState.raceSetup.weather || 'Dry';

    let driverStandings = workingState.driverStandings;
    let constructorStandings = workingState.constructorStandings;
    let newsFeed = workingState.newsFeed;

    while (stepIndex < wk.sessions.length) {
      const sessionKey = wk.sessions[stepIndex];

      if (sessionKey === 'sprint_qualifying' || sessionKey === 'qualifying') {
        const isSprintQuali = sessionKey === 'sprint_qualifying';
        const quali = simulateFullQualifying({
          teams: activeTeams,
          circuit,
          weather,
          regulations: workingState.regulations,
          characteristics: workingState.characteristics,
          type: sessionKey,
          reverseTopTen: isSprintQuali && Boolean(workingState.regulations?.reverseGridSprints),
        });
        wk = {
          ...wk,
          activeQualifying: null,
          ...(isSprintQuali
            ? { sprintGrid: quali.finalGrid, sprintQualifyingResult: quali }
            : { gpGrid: quali.finalGrid, qualifyingResult: quali }),
        };
        stepIndex += 1;
        continue;
      }

      if (sessionKey === 'sprint_race') {
        const sprintLaps = getSprintLapCount(workingState.raceSetup.totalLaps);
        const initialTrackCondition = weather === 'Wet' ? 'Wet' : 'Dry';
        const initialDrivers = buildStartingDriversFromGrid(
          workingState,
          wk.sprintGrid,
          initialTrackCondition,
          true
        );
        const ffSprint = fastForwardRaceToFinish({
          initialDrivers,
          startLap: 1,
          totalLaps: sprintLaps,
          weatherMode: weather,
          initialTrackCondition,
          initialRainIntensityPct: weather === 'Wet' ? 76 : 0,
          initialTrackWetnessPct: weather === 'Wet' ? 78 : 0,
          regulations: workingState.regulations,
          characteristics: workingState.characteristics,
          activeTeamsCount: activeTeams.length,
        });

        const sprintRes = calculateSprintClassificationPoints(ffSprint.drivers, {
          awardPoints: sessionMode === 'season',
        });
        if (sessionMode === 'season') {
          const updatedStandings = applyRaceResultToStandings(
            driverStandings,
            constructorStandings,
            sprintRes,
            workingState.teams,
            { isSprint: true }
          );
          driverStandings = updatedStandings.driverStandings;
          constructorStandings = updatedStandings.constructorStandings;
        }

        const sprintPodium = ffSprint.drivers.filter((d) => !d.dnf).slice(0, 3);
        const winnerEntry = sprintPodium[0] || sprintRes.classification.find((c) => !c.dnf);
        const sprintSummary = {
          winnerDriverId: winnerEntry?.id || winnerEntry?.driverId || null,
          winnerName: winnerEntry?.name || '-',
          winnerTeam: winnerEntry?.teamName || '-',
          winnerTeamColor: winnerEntry?.teamColor || '#E10600',
          reverseGridApplied: Boolean(workingState.regulations?.reverseGridSprints),
          classification: sprintRes.classification,
          completedInLaps: sprintLaps,
        };

        if (sessionMode === 'season') {
          newsFeed = [
            {
              id: nextUid('news_sprint'),
              week: (workingState.racesCompleted ?? 0) + 1,
              headline: `SPRINT RACE ${circuit?.name?.toUpperCase()}: ${sprintSummary.winnerName} REBUT POSISI TERDEPAN!`,
              category: 'Sprint Result',
              content: `${sprintSummary.winnerName} (${sprintSummary.winnerTeam}) menjuarai Sprint Race (${sprintLaps} Laps) dan meraih +8 poin kejuaraan.`,
            },
            ...newsFeed,
          ];
        }

        wk = {
          ...wk,
          sprintResult: sprintSummary,
        };
        stepIndex += 1;
        continue;
      }

      if (sessionKey === 'race') {
        const gpLaps = workingState.raceSetup.totalLaps;
        const initialTrackCondition = weather === 'Wet' ? 'Wet' : 'Dry';
        const initialDrivers = buildStartingDriversFromGrid(
          workingState,
          wk.gpGrid,
          initialTrackCondition,
          false
        );
        const ffGp = fastForwardRaceToFinish({
          initialDrivers,
          startLap: 1,
          totalLaps: gpLaps,
          weatherMode: weather,
          initialTrackCondition,
          initialRainIntensityPct: weather === 'Wet' ? 76 : 0,
          initialTrackWetnessPct: weather === 'Wet' ? 78 : 0,
          regulations: workingState.regulations,
          characteristics: workingState.characteristics,
          activeTeamsCount: activeTeams.length,
        });

        const stateForGp = {
          ...workingState,
          driverStandings,
          constructorStandings,
          newsFeed,
          weekendState: {
            ...wk,
            currentStepIndex: stepIndex,
          },
          liveRace: {
            ...INITIAL_LIVE_RACE,
            sessionMode,
            raceType: 'gp',
            lap: ffGp.lap,
            totalLaps: gpLaps,
            roundNumber: sessionMode === 'season' ? (workingState.currentRoundIndex ?? 0) + 1 : 0,
            seasonNumber: workingState.season,
            weather,
            weatherMode: weather,
            trackCondition: ffGp.trackCondition,
            rainIntensityPct: ffGp.rainIntensityPct,
            trackWetnessPct: ffGp.trackWetnessPct,
            trackGripPct: ffGp.trackGripPct,
            circuit,
            dramaHighlights: ffGp.dramaHighlights,
            raceExcitement: Math.min(100, 78 + getGridHeatModifier(activeTeams.length).excitementBonus),
          },
        };

        set(buildRaceFinishUpdate(stateForGp, ffGp.drivers, { isRedFlag: false, wkOverride: wk }));
        return true;
      }

      stepIndex += 1;
    }

    return true;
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

  setDriverPaceMode: (driverId, mode) => {
    const result = executeSetDriverPaceMode(get(), { driverId, mode });
    if (!result.ok) return result;
    set(result.statePatch);
    return { ok: true };
  },

  setDriverErsMode: (driverId, mode) => {
    const result = executeSetDriverErsMode(get(), { driverId, mode });
    if (!result.ok) return result;
    set(result.statePatch);
    return { ok: true };
  },

  triggerDriverPushToPass: (driverId) => {
    const result = executeTriggerDriverPushToPass(get(), { driverId });
    if (!result.ok) return result;
    set(result.statePatch);
    return { ok: true };
  },

  requestDriverPitStop: (driverId, compound) => {
    const result = executeRequestDriverPitStop(get(), { driverId, compound });
    if (!result.ok) return result;
    set(result.statePatch);
    return { ok: true };
  },

  issueTeamOrder: (order) => {
    const result = executeIssueTeamOrder(get(), { order });
    if (result.statePatch) set(result.statePatch);
    if (!result.ok) {
      return result.rebelled
        ? { ok: false, rebelled: true, message: result.message }
        : result;
    }
    return { ok: true, rebelled: false, message: result.message };
  },
});
