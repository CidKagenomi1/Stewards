import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import worldCircuitsData from '../src/data/worldCircuits.json' with { type: 'json' };
import {
  INITIAL_TEAMS,
  INITIAL_REGULATIONS,
  INITIAL_CHARACTERISTICS,
} from '../src/store/initialState.js';
import {
  createInitialDriverStandings,
  createInitialConstructorStandings,
  applyRaceResultToStandings,
} from '../src/engine/championshipEngine.js';
import {
  SPRINT_POINTS_TABLE,
  getWeekendSessions,
  getSprintLapCount,
  buildWeekendDriverPool,
  simulateQualifyingPhase,
  simulateFullQualifying,
  calculateSprintClassificationPoints,
  fastForwardRaceToFinish,
} from '../src/engine/weekendEngine.js';

describe('weekendEngine', () => {
  const activeTeams = INITIAL_TEAMS.filter((t) => t.licenseActive);
  const monza = worldCircuitsData.find((c) => c.id === 'monza') || worldCircuitsData[0];

  it('returns correct weekend sessions and sprint lap counts', () => {
    assert.deepEqual(getWeekendSessions(false), ['qualifying', 'race']);
    assert.deepEqual(getWeekendSessions(true), [
      'sprint_qualifying',
      'sprint_race',
      'qualifying',
      'race',
    ]);

    assert.equal(getSprintLapCount(53), 16);
    assert.equal(getSprintLapCount(15), 8);
    assert.equal(getSprintLapCount(100), 24);
  });

  it('runs Q1 -> Q2 -> Q3 knockouts (20 -> 15 -> 10) with ascending lap times', () => {
    const pool = buildWeekendDriverPool(
      activeTeams,
      INITIAL_REGULATIONS,
      INITIAL_CHARACTERISTICS,
      'Dry'
    );
    assert.equal(pool.length, 20);

    const q1 = simulateQualifyingPhase({
      drivers: pool,
      phase: 'Q1',
      circuit: monza,
      weather: 'Dry',
      regulations: INITIAL_REGULATIONS,
      characteristics: INITIAL_CHARACTERISTICS,
    });
    assert.equal(q1.results.length, 20);
    assert.equal(q1.advancing.length, 15);
    assert.equal(q1.eliminated.length, 5);
    for (let i = 1; i < q1.results.length; i += 1) {
      assert.ok(q1.results[i].lapTimeSec >= q1.results[i - 1].lapTimeSec);
    }

    const q2 = simulateQualifyingPhase({
      drivers: q1.advancing,
      phase: 'Q2',
      circuit: monza,
      weather: 'Dry',
      regulations: INITIAL_REGULATIONS,
      characteristics: INITIAL_CHARACTERISTICS,
    });
    assert.equal(q2.results.length, 15);
    assert.equal(q2.advancing.length, 10);
    assert.equal(q2.eliminated.length, 5);

    const q3 = simulateQualifyingPhase({
      drivers: q2.advancing,
      phase: 'Q3',
      circuit: monza,
      weather: 'Dry',
      regulations: INITIAL_REGULATIONS,
      characteristics: INITIAL_CHARACTERISTICS,
    });
    assert.equal(q3.results.length, 10);
    assert.equal(q3.eliminated.length, 0);
  });

  it('simulates full qualifying and supports Sprint reverse top-10 grid without altering P11-P20', () => {
    const standard = simulateFullQualifying({
      teams: activeTeams,
      circuit: monza,
      weather: 'Dry',
      regulations: INITIAL_REGULATIONS,
      characteristics: INITIAL_CHARACTERISTICS,
      type: 'qualifying',
      reverseTopTen: false,
    });
    assert.equal(standard.finalGrid.length, 20);
    assert.equal(standard.reverseGridApplied, false);
    assert.equal(standard.finalGrid[0].id, standard.poleSitter.driverId);

    const reversed = simulateFullQualifying({
      teams: activeTeams,
      circuit: monza,
      weather: 'Dry',
      regulations: INITIAL_REGULATIONS,
      characteristics: INITIAL_CHARACTERISTICS,
      type: 'sprint_qualifying',
      reverseTopTen: true,
    });
    assert.equal(reversed.finalGrid.length, 20);
    assert.equal(reversed.reverseGridApplied, true);
    // Pole sitter (fastest in SQ3) starts P10 when top 10 is reversed
    assert.equal(reversed.finalGrid[9].id, reversed.poleSitter.driverId);
    // P11-P20 remain sorted after SQ2/SQ1 knockouts
    for (let i = 10; i < 20; i += 1) {
      assert.ok(reversed.finalGrid[i].eliminatedIn === 'SQ1' || reversed.finalGrid[i].eliminatedIn === 'SQ2');
    }
  });

  it('awards Sprint Top 8 points (8-7-6-5-4-3-2-1) and merges points without GP race counts', () => {
    const pool = buildWeekendDriverPool(
      activeTeams,
      INITIAL_REGULATIONS,
      INITIAL_CHARACTERISTICS,
      'Dry'
    );
    const mockSprintFinish = pool.map((d, idx) => ({
      ...d,
      position: idx + 1,
      dnf: idx === 19,
      dnfReason: idx === 19 ? 'Engine Blowout' : '',
      bestLapTimeSec: 78.2 + idx * 0.1,
    }));

    const sprintRes = calculateSprintClassificationPoints(mockSprintFinish, { awardPoints: true });
    for (let i = 0; i < 8; i += 1) {
      assert.equal(sprintRes.classification[i].totalPoints, SPRINT_POINTS_TABLE[i]);
    }
    assert.equal(sprintRes.classification[8].totalPoints, 0);
    assert.equal(sprintRes.classification[19].totalPoints, 0);

    const initDrivers = createInitialDriverStandings(activeTeams);
    const initConstructors = createInitialConstructorStandings(activeTeams);

    const updated = applyRaceResultToStandings(
      initDrivers,
      initConstructors,
      sprintRes,
      activeTeams,
      { isSprint: true }
    );

    const p1Id = sprintRes.classification[0].driverId;
    const p1Standing = updated.driverStandings.find((d) => d.driverId === p1Id);
    assert.equal(p1Standing.points, 8);
    assert.equal(p1Standing.races, 0);
    assert.equal(p1Standing.wins, 0);
    assert.equal(p1Standing.podiums, 0);
    assert.equal(p1Standing.sprintWins, 1);

    const p1TeamStanding = updated.constructorStandings.find(
      (c) => c.teamId === sprintRes.classification[0].teamId
    );
    assert.ok(p1TeamStanding.points >= 8);
    assert.equal(p1TeamStanding.races, 0);
    assert.equal(p1TeamStanding.wins, 0);
  });

  it('fast-forwards a full race cleanly to the final lap with valid sorted positions', () => {
    const pool = buildWeekendDriverPool(
      activeTeams,
      INITIAL_REGULATIONS,
      INITIAL_CHARACTERISTICS,
      'Dry'
    ).map((d, idx) => ({
      ...d,
      gridPosition: idx + 1,
      position: idx + 1,
      positionDelta: 0,
      gapToLeader: Number((idx * 0.85).toFixed(2)),
      intervalSeconds: idx === 0 ? 0 : 0.85,
      totalRaceTimeSec: Number((idx * 0.85).toFixed(2)),
      tyre: 'Medium',
      tyreWear: 100,
      pitStops: 0,
      penaltySeconds: 0,
      dnf: false,
      dnfReason: '',
    }));

    const ff = fastForwardRaceToFinish({
      initialDrivers: pool,
      startLap: 1,
      totalLaps: 16,
      weatherMode: 'Dry',
      initialTrackCondition: 'Dry',
      regulations: INITIAL_REGULATIONS,
      characteristics: INITIAL_CHARACTERISTICS,
      activeTeamsCount: activeTeams.length,
    });

    assert.equal(ff.lap, 16);
    assert.equal(ff.drivers.length, 20);
    const finishers = ff.drivers.filter((d) => !d.dnf);
    assert.ok(finishers.length >= 10);
    for (let i = 0; i < finishers.length; i += 1) {
      assert.equal(finishers[i].position, i + 1);
      if (i > 0) {
        assert.ok(finishers[i].totalRaceTimeSec >= finishers[i - 1].totalRaceTimeSec);
      }
    }
  });
});
