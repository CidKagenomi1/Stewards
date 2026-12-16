export const GREY_AREA_CAUGHT_SUSPICION_DELTA = 12;
export const REJECTED_FLAG_PROPOSAL_SUSPICION_DELTA = 5;
export const REJECTED_FLAG_PROPOSAL_THRESHOLD = 2;
export const AGGRESSIVE_LOBBY_SUSPICION_DELTA = 4;
export const SUSPICION_CLEAN_RACE_DECAY = 5;
export const MAX_SUSPICION_LOG_ENTRIES = 10;

export const AUDIT_COOLDOWN_RACES = 3;
export const AUDIT_BACKFIRE_SUSPICION_DELTA = 5;
export const AUDIT_BACKFIRE_FINE = 6_000_000;

export const ETHICS_PROBE_PROBABILITY = 0.45;
export const ETHICS_PROBE_FINE = 4_000_000;
export const ETHICS_PROBE_REP_DELTA = -5;
export const ETHICS_PROBE_BOARD_DELTA = -4;

export const SCANDAL_SUSPENSION_RACES = 2;
export const SCANDAL_POINTS_PENALTY = 10;
export const SCANDAL_SPONSOR_DROP_PROBABILITY = 0.35;
export const SCANDAL_REP_DELTA = -8;

/**
 * Clamp integrity suspicion strictly within 0..100 integer range.
 */
export function clampSuspicion(val) {
  return Math.max(0, Math.min(100, Math.round(Number(val) || 0)));
}

/**
 * Record a suspicion-raising event into Team Principal state and mark the current race as biased.
 */
export function recordSuspicionEvent(
  tpState = {},
  { source, delta = 0, label = '', round = 1 } = {}
) {
  const appliedDelta = Math.max(0, Math.round(Number(delta) || 0));
  const nextSuspicion = clampSuspicion((tpState.integritySuspicion || 0) + appliedDelta);
  const entry = {
    id: `susp_${round}_${source}_${Date.now()}`,
    source,
    delta: appliedDelta,
    label,
    round,
  };
  const suspicionLog = [entry, ...(tpState.suspicionLog || [])].slice(
    0,
    MAX_SUSPICION_LOG_ENTRIES
  );

  return {
    ...tpState,
    integritySuspicion: nextSuspicion,
    hadBiasedActionThisRace: true,
    suspicionLog,
  };
}

/**
 * Evaluate post-GP suspicion delta: add grey-area catch penalties or decay on clean races.
 */
export function evaluatePostRaceSuspicion(
  currentSuspicion = 0,
  { hadBiasedActionThisRace = false, caughtGreyCount = 0 } = {}
) {
  const baseSuspicion = clampSuspicion(currentSuspicion);
  const greyCount = Math.max(0, Math.floor(Number(caughtGreyCount) || 0));
  const greyDelta = greyCount * GREY_AREA_CAUGHT_SUSPICION_DELTA;
  const hadBiasedAction = Boolean(hadBiasedActionThisRace) || greyCount > 0;

  if (hadBiasedAction) {
    const nextSuspicion = clampSuspicion(baseSuspicion + greyDelta);
    return {
      nextSuspicion,
      delta: nextSuspicion - baseSuspicion,
      greyDelta,
      hadBiasedAction,
      decayed: false,
    };
  }

  const nextSuspicion = clampSuspicion(baseSuspicion - SUSPICION_CLEAN_RACE_DECAY);
  return {
    nextSuspicion,
    delta: nextSuspicion - baseSuspicion,
    greyDelta: 0,
    hadBiasedAction: false,
    decayed: nextSuspicion < baseSuspicion,
  };
}

/**
 * Derive audit cost multiplier and FIA lobby approval penalty from integrity suspicion.
 */
export function getIntegrityModifiers(suspicion = 0) {
  const value = clampSuspicion(suspicion);
  if (value < 30) {
    return { level: 'clean', auditCostMultiplier: 1.0, lobbyApprovalPenalty: 0 };
  }
  if (value < 60) {
    return { level: 'rumor', auditCostMultiplier: 1.3, lobbyApprovalPenalty: 0.15 };
  }
  if (value < 85) {
    return { level: 'ethics_probe', auditCostMultiplier: 1.6, lobbyApprovalPenalty: 0.25 };
  }
  return { level: 'scandal', auditCostMultiplier: 2.0, lobbyApprovalPenalty: 0.35 };
}

/**
 * Compute dynamic audit cost scaled by current suspicion tier.
 */
export function getDynamicAuditCost(baseAuditCost, suspicion = 0) {
  const { auditCostMultiplier } = getIntegrityModifiers(suspicion);
  return Math.round((Number(baseAuditCost) || 0) * auditCostMultiplier);
}

/**
 * Evaluate post-GP tier sanctions for ethics_probe (60-84%) and scandal (>=85%).
 */
export function evaluatePostRaceIntegrityConsequences(
  suspicion = 0,
  { hasActiveSponsors = false, rng = Math.random } = {}
) {
  const value = clampSuspicion(suspicion);
  if (value >= 85) {
    return {
      triggered: true,
      tier: 'scandal',
      fineAmount: 0,
      reputationDelta: SCANDAL_REP_DELTA,
      boardDelta: 0,
      raceControlSuspendedRaces: SCANDAL_SUSPENSION_RACES,
      constructorPointsPenalty: SCANDAL_POINTS_PENALTY,
      dropSponsor: Boolean(hasActiveSponsors) && rng() < SCANDAL_SPONSOR_DROP_PROBABILITY,
    };
  }

  if (value >= 60) {
    if (rng() < ETHICS_PROBE_PROBABILITY) {
      return {
        triggered: true,
        tier: 'ethics_probe',
        fineAmount: ETHICS_PROBE_FINE,
        reputationDelta: ETHICS_PROBE_REP_DELTA,
        boardDelta: ETHICS_PROBE_BOARD_DELTA,
        raceControlSuspendedRaces: 0,
        constructorPointsPenalty: 0,
        dropSponsor: false,
      };
    }
    return {
      triggered: false,
      tier: 'ethics_probe',
      fineAmount: 0,
      reputationDelta: 0,
      boardDelta: 0,
      raceControlSuspendedRaces: 0,
      constructorPointsPenalty: 0,
      dropSponsor: false,
    };
  }

  return {
    triggered: false,
    tier: value >= 30 ? 'rumor' : 'clean',
    fineAmount: 0,
    reputationDelta: 0,
    boardDelta: 0,
    raceControlSuspendedRaces: 0,
    constructorPointsPenalty: 0,
    dropSponsor: false,
  };
}
