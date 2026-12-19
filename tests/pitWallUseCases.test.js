import test from 'node:test';
import assert from 'node:assert/strict';

import { INITIAL_REGULATIONS } from '../src/domain/seeds/initialWorldData.js';
import {
  executeSetDriverPaceMode,
  executeSetDriverErsMode,
  executeTriggerDriverPushToPass,
  executeRequestDriverPitStop,
  executeIssueTeamOrder,
  executeTickRedFlagSecond,
} from '../src/application/pitWallUseCases.js';

function buildRaceState(overrides = {}) {
  return {
    managedTeamId: 'team_player',
    regulations: {
      ...INITIAL_REGULATIONS,
      ersHybridSystem: 'Standar 160 kW MGU-K',
      overtakeSystem: 'Push-to-Pass (Kuota Boost)',
      radioCoachingBan: false,
    },
    liveRace: {
      isRacing: true,
      lap: 5,
      simSpeed: 1,
      raceExcitement: 80,
      redFlagElapsedSec: 0,
      radioFeed: [],
      drivers: [
        {
          id: 'drv_1',
          name: 'Alex Nova',
          teamId: 'team_player',
          position: 2,
          dnf: false,
          paceMode: 'balanced',
          ersMode: 'balanced',
          lastStrategyLap: 0,
          p2pRemaining: 3,
          p2pActive: false,
          pitRequest: null,
          morale: 85,
          trait: 'Calm',
        },
        {
          id: 'drv_2',
          name: 'Marco Vance',
          teamId: 'team_player',
          position: 3,
          dnf: false,
          paceMode: 'balanced',
          ersMode: 'balanced',
          lastStrategyLap: 0,
          p2pRemaining: 3,
          p2pActive: false,
          pitRequest: null,
          morale: 85,
          trait: 'Calm',
        },
      ],
    },
    ...overrides,
  };
}

test('executeSetDriverPaceMode updates pace mode and enforces Radio Coaching Ban cooldown', () => {
  const base = buildRaceState();
  const res1 = executeSetDriverPaceMode(base, { driverId: 'drv_1', mode: 'push', now: 100 });
  assert.equal(res1.ok, true);
  assert.equal(res1.statePatch.liveRace.drivers[0].paceMode, 'push');
  assert.equal(res1.statePatch.liveRace.drivers[0].lastStrategyLap, 5);
  assert.equal(res1.statePatch.liveRace.radioFeed.length, 1);

  const restrictedState = buildRaceState({
    regulations: { ...base.regulations, radioCoachingBan: true },
    liveRace: {
      ...res1.statePatch.liveRace,
      lap: 6,
    },
  });
  const res2 = executeSetDriverPaceMode(restrictedState, { driverId: 'drv_1', mode: 'conserve', now: 200 });
  assert.equal(res2.ok, false);
  assert.match(res2.reason, /Radio Coaching Ban/);
});

test('executeSetDriverErsMode validates mode and blocks Pure ICE regulations', () => {
  const base = buildRaceState();
  const okRes = executeSetDriverErsMode(base, { driverId: 'drv_1', mode: 'deploy' });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.statePatch.liveRace.drivers[0].ersMode, 'deploy');

  const iceState = buildRaceState({
    regulations: { ...base.regulations, ersHybridSystem: 'Dilarang (Pure ICE Murni)' },
  });
  const blockedRes = executeSetDriverErsMode(iceState, { driverId: 'drv_1', mode: 'deploy' });
  assert.equal(blockedRes.ok, false);
});

test('executeTriggerDriverPushToPass activates P2P, decrements quota, and prevents duplicate activation', () => {
  const base = buildRaceState();
  const res1 = executeTriggerDriverPushToPass(base, { driverId: 'drv_1', now: 300 });
  assert.equal(res1.ok, true);
  assert.equal(res1.statePatch.liveRace.drivers[0].p2pActive, true);
  assert.equal(res1.statePatch.liveRace.drivers[0].p2pRemaining, 2);

  const activeState = buildRaceState({ liveRace: res1.statePatch.liveRace });
  const res2 = executeTriggerDriverPushToPass(activeState, { driverId: 'drv_1', now: 301 });
  assert.equal(res2.ok, false);
});

test('executeRequestDriverPitStop schedules and cancels pit compound requests', () => {
  const base = buildRaceState();
  const boxRes = executeRequestDriverPitStop(base, { driverId: 'drv_1', compound: 'Soft', now: 400 });
  assert.equal(boxRes.ok, true);
  assert.equal(boxRes.statePatch.liveRace.drivers[0].pitRequest, 'Soft');

  const cancelState = buildRaceState({ liveRace: boxRes.statePatch.liveRace });
  const stayOutRes = executeRequestDriverPitStop(cancelState, { driverId: 'drv_1', compound: null, now: 401 });
  assert.equal(stayOutRes.ok, true);
  assert.equal(stayOutRes.statePatch.liveRace.drivers[0].pitRequest, null);
});

test('executeIssueTeamOrder handles hold and free orders cleanly', () => {
  const base = buildRaceState();
  const holdRes = executeIssueTeamOrder(base, { order: 'hold', now: 500 });
  assert.equal(holdRes.ok, true);
  assert.equal(holdRes.statePatch.liveRace.teamOrder, 'hold');

  const freeRes = executeIssueTeamOrder(base, { order: 'free', now: 501 });
  assert.equal(freeRes.ok, true);
  assert.equal(freeRes.statePatch.liveRace.teamOrder, 'free');
});

test('executeTickRedFlagSecond decays excitement after 20s and emits radio at 30s and 60s', () => {
  const lr0 = {
    lap: 12,
    simSpeed: 1,
    redFlagElapsedSec: 29,
    raceExcitement: 78,
    radioFeed: [],
  };
  const lr30 = executeTickRedFlagSecond(lr0, { delta: 1, now: 600 });
  assert.equal(lr30.redFlagElapsedSec, 30);
  assert.equal(lr30.raceExcitement, 76);
  assert.equal(lr30.radioFeed.length, 1);

  const lr60 = executeTickRedFlagSecond({ ...lr30, redFlagElapsedSec: 59 }, { delta: 1, now: 700 });
  assert.equal(lr60.redFlagElapsedSec, 60);
  assert.equal(lr60.radioFeed.length, 2);
});
