import {
  PUSH_TO_PASS_QUOTA,
  getRegulationPitWallCapabilities,
  evaluateTeamOrderCompliance,
} from '../engine/teamPrincipalEngine.js';

const VALID_PACE_MODES = ['push', 'balanced', 'conserve'];
const VALID_ERS_MODES = ['deploy', 'balanced', 'harvest'];
const VALID_PIT_COMPOUNDS = ['Soft', 'Medium', 'Hard', 'Wet'];
const VALID_TEAM_ORDERS = ['free', 'hold', 'swap'];

const MAX_RADIO_FEED_ENTRIES = 50;
const RADIO_COACHING_COOLDOWN_LAPS = 2;
const RED_FLAG_EXCITEMENT_FLOOR = 25;
const RED_FLAG_EXCITEMENT_DECAY_STEP = 2;
const RED_FLAG_DECAY_START_SEC = 20;
const RED_FLAG_DECAY_INTERVAL_SEC = 10;

let radioUidSeq = 0;

/**
 * Append radio entries to the live race feed, keeping the newest 50 items.
 */
export function appendRadioEntries(existing = [], entries = [], now = Date.now()) {
  const stamped = entries.map((entry) => {
    radioUidSeq += 1;
    return {
      id: entry.id || `rad_${now}_${radioUidSeq}`,
      lap: entry.lap ?? 1,
      category: entry.category || 'DEPUTY',
      text: entry.text,
    };
  });
  return [...stamped, ...existing].slice(0, MAX_RADIO_FEED_ENTRIES);
}

function findActiveManagedDriver(liveRace, managedTeamId, driverId) {
  return (liveRace?.drivers || []).find(
    (d) => d.id === driverId && d.teamId === managedTeamId && !d.dnf
  );
}

/**
 * Use case: Change a managed driver's pace/engine mode during an active race.
 */
export function executeSetDriverPaceMode(state, { driverId, mode, now = Date.now() } = {}) {
  if (!VALID_PACE_MODES.includes(mode)) {
    return { ok: false, reason: 'Mode pace tidak valid.' };
  }
  const lr = state.liveRace;
  if (!lr?.isRacing) return { ok: false, reason: 'Balapan tidak aktif.' };

  const target = findActiveManagedDriver(lr, state.managedTeamId, driverId);
  if (!target) return { ok: false, reason: 'Pembalap tidak aktif.' };

  const caps = getRegulationPitWallCapabilities(state.regulations);
  const currentLap = lr.lap || 1;
  if (
    caps.radioCoachingRestricted &&
    target.lastStrategyLap > 0 &&
    currentLap - target.lastStrategyLap < RADIO_COACHING_COOLDOWN_LAPS
  ) {
    return {
      ok: false,
      reason: 'Regulasi Radio Coaching Ban aktif: tunggu 2 lap sebelum ubah mode pace lagi.',
    };
  }

  const paceLabels = {
    push: 'Push Mode (Attack)',
    conserve: 'Conserve (Hemat Ban)',
    balanced: 'Balanced',
  };

  return {
    ok: true,
    statePatch: {
      liveRace: {
        ...lr,
        drivers: lr.drivers.map((d) =>
          d.id === driverId ? { ...d, paceMode: mode, lastStrategyLap: currentLap } : d
        ),
        radioFeed: appendRadioEntries(
          lr.radioFeed || [],
          [
            {
              lap: currentLap,
              category: 'PIT_WALL',
              text: `Pit Wall ke ${target.name}: Ubah engine/pace map ke ${paceLabels[mode]}.`,
            },
          ],
          now
        ),
      },
    },
  };
}

/**
 * Use case: Change a managed driver's ERS deployment mode if hybrid systems are permitted.
 */
export function executeSetDriverErsMode(state, { driverId, mode } = {}) {
  if (!VALID_ERS_MODES.includes(mode)) {
    return { ok: false, reason: 'Mode ERS tidak valid.' };
  }
  const caps = getRegulationPitWallCapabilities(state.regulations);
  if (!caps.ersEnabled) {
    return { ok: false, reason: 'Regulasi saat ini melarang sistem Hybrid/ERS (Pure ICE).' };
  }

  const lr = state.liveRace;
  if (!lr?.isRacing) return { ok: false, reason: 'Balapan tidak aktif.' };

  const target = findActiveManagedDriver(lr, state.managedTeamId, driverId);
  if (!target) return { ok: false, reason: 'Pembalap tidak aktif.' };

  return {
    ok: true,
    statePatch: {
      liveRace: {
        ...lr,
        drivers: lr.drivers.map((d) => (d.id === driverId ? { ...d, ersMode: mode } : d)),
      },
    },
  };
}

/**
 * Use case: Activate one Push-to-Pass charge for a managed driver on the current lap.
 */
export function executeTriggerDriverPushToPass(state, { driverId, now = Date.now() } = {}) {
  const caps = getRegulationPitWallCapabilities(state.regulations);
  if (!caps.pushToPassEnabled) {
    return { ok: false, reason: 'Push-to-Pass tidak aktif pada regulasi saat ini.' };
  }
  const lr = state.liveRace;
  if (!lr?.isRacing) return { ok: false, reason: 'Balapan tidak aktif.' };

  const target = findActiveManagedDriver(lr, state.managedTeamId, driverId);
  if (!target) return { ok: false, reason: 'Pembalap tidak aktif.' };
  if ((target.p2pRemaining ?? 0) <= 0) {
    return { ok: false, reason: 'Kuota Push-to-Pass sudah habis.' };
  }
  if (target.p2pActive) {
    return { ok: false, reason: 'Push-to-Pass sudah aktif untuk lap ini.' };
  }

  return {
    ok: true,
    statePatch: {
      liveRace: {
        ...lr,
        drivers: lr.drivers.map((d) =>
          d.id === driverId
            ? {
                ...d,
                p2pActive: true,
                p2pRemaining: Math.max(0, (d.p2pRemaining ?? PUSH_TO_PASS_QUOTA) - 1),
              }
            : d
        ),
        radioFeed: appendRadioEntries(
          lr.radioFeed || [],
          [
            {
              lap: lr.lap || 1,
              category: 'PIT_WALL',
              text: `Pit Wall ke ${target.name}: Push-to-Pass aktif untuk lap ini!`,
            },
          ],
          now
        ),
      },
    },
  };
}

/**
 * Use case: Schedule or cancel a pit stop request for a managed driver.
 */
export function executeRequestDriverPitStop(state, { driverId, compound, now = Date.now() } = {}) {
  if (compound !== null && !VALID_PIT_COMPOUNDS.includes(compound)) {
    return { ok: false, reason: 'Kompon ban tidak valid.' };
  }
  const lr = state.liveRace;
  if (!lr?.isRacing) return { ok: false, reason: 'Balapan tidak aktif.' };

  const target = findActiveManagedDriver(lr, state.managedTeamId, driverId);
  if (!target) return { ok: false, reason: 'Pembalap tidak aktif.' };

  const message = compound
    ? `Pit Wall ke ${target.name}: Box, box! Masuk pit di akhir lap ini untuk ban ${compound}.`
    : `Pit Wall ke ${target.name}: Stay out! Perintah pit dibatalkan.`;

  return {
    ok: true,
    statePatch: {
      liveRace: {
        ...lr,
        drivers: lr.drivers.map((d) =>
          d.id === driverId ? { ...d, pitRequest: compound } : d
        ),
        radioFeed: appendRadioEntries(
          lr.radioFeed || [],
          [{ lap: lr.lap || 1, category: 'PIT_WALL', text: message }],
          now
        ),
      },
    },
  };
}

/**
 * Use case: Issue team orders (free, hold, or swap) between the two managed drivers.
 */
export function executeIssueTeamOrder(state, { order, now = Date.now() } = {}) {
  if (!VALID_TEAM_ORDERS.includes(order)) {
    return { ok: false, reason: 'Perintah tim tidak valid.' };
  }
  const lr = state.liveRace;
  if (!lr?.isRacing || !state.managedTeamId) {
    return { ok: false, reason: 'Balapan atau tim tidak aktif.' };
  }

  if (order === 'swap') {
    const teamCars = (lr.drivers || [])
      .filter((d) => d.teamId === state.managedTeamId && !d.dnf)
      .sort((a, b) => (a.position || 99) - (b.position || 99));

    if (teamCars.length < 2) {
      return { ok: false, reason: 'Butuh 2 mobil aktif di lintasan untuk swap posisi.' };
    }
    const [frontDriver, backDriver] = teamCars;
    const compliance = evaluateTeamOrderCompliance(frontDriver, backDriver);
    if (!compliance.complied) {
      return {
        ok: false,
        rebelled: true,
        message: compliance.radioMessage,
        statePatch: {
          liveRace: {
            ...lr,
            teamOrder: 'free',
            teamOrderSwapTargetId: null,
            teamOrderRebellionCount: (lr.teamOrderRebellionCount || 0) + 1,
            radioFeed: appendRadioEntries(
              lr.radioFeed || [],
              [{ lap: lr.lap || 1, category: 'DRAMA', text: compliance.radioMessage }],
              now
            ),
          },
        },
      };
    }

    return {
      ok: true,
      rebelled: false,
      message: compliance.radioMessage,
      statePatch: {
        liveRace: {
          ...lr,
          teamOrder: 'swap',
          teamOrderSwapTargetId: backDriver.id,
          radioFeed: appendRadioEntries(
            lr.radioFeed || [],
            [{ lap: lr.lap || 1, category: 'PIT_WALL', text: compliance.radioMessage }],
            now
          ),
        },
      },
    };
  }

  const orderText =
    order === 'hold'
      ? 'Pit Wall: Hold Position! Jaga jarak aman dan hindari duel antar rekan setim.'
      : 'Pit Wall: Free to Race! Kedua pembalap diizinkan bertarung bersih.';

  return {
    ok: true,
    rebelled: false,
    message: orderText,
    statePatch: {
      liveRace: {
        ...lr,
        teamOrder: order,
        teamOrderSwapTargetId: null,
        radioFeed: appendRadioEntries(
          lr.radioFeed || [],
          [{ lap: lr.lap || 1, category: 'PIT_WALL', text: orderText }],
          now
        ),
      },
    },
  };
}

/**
 * Use case: Advance Red Flag suspension timer and decay broadcast excitement on delay milestones.
 */
export function executeTickRedFlagSecond(liveRace, { delta = 1, now = Date.now() } = {}) {
  const mult = liveRace.simSpeed || 1;
  const prevElapsed = liveRace.redFlagElapsedSec || 0;
  const nextElapsed = prevElapsed + delta * mult;
  const crossedDecayTick =
    nextElapsed >= RED_FLAG_DECAY_START_SEC &&
    Math.floor(nextElapsed / RED_FLAG_DECAY_INTERVAL_SEC) >
      Math.floor(prevElapsed / RED_FLAG_DECAY_INTERVAL_SEC);
  const nextExcitement = crossedDecayTick
    ? Math.max(RED_FLAG_EXCITEMENT_FLOOR, (liveRace.raceExcitement ?? 78) - RED_FLAG_EXCITEMENT_DECAY_STEP)
    : liveRace.raceExcitement ?? 78;

  let nextRadio = liveRace.radioFeed;
  if (prevElapsed < 30 && nextElapsed >= 30) {
    nextRadio = appendRadioEntries(
      liveRace.radioFeed,
      [
        {
          lap: liveRace.lap,
          category: 'SAFETY',
          text: 'Deputy Elena: Penundaan Red Flag sudah melewati 30 detik — antusiasme penonton mulai turun, segera siapkan restart bila trek aman.',
        },
      ],
      now
    );
  } else if (prevElapsed < 60 && nextElapsed >= 60) {
    nextRadio = appendRadioEntries(
      liveRace.radioFeed,
      [
        {
          lap: liveRace.lap,
          category: 'SAFETY',
          text: 'Deputy Elena: Red Flag berlangsung lebih dari 1 menit! Rating siaran dan antusiasme tribun terus merosot.',
        },
      ],
      now
    );
  }

  return {
    ...liveRace,
    redFlagElapsedSec: nextElapsed,
    raceExcitement: nextExcitement,
    radioFeed: nextRadio,
  };
}
