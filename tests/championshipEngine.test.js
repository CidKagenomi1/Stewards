import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import worldCircuitsData from '../src/data/worldCircuits.json' with { type: 'json' };
import { INITIAL_TEAMS, INITIAL_FREE_AGENTS } from '../src/store/initialState.js';
import {
  DEFAULT_SEASON_ROUNDS,
  SEASON_CALENDAR_PRESETS,
  getPointsTable,
  buildSeasonCalendar,
  buildCalendarFromPreset,
  getRealisticLapCount,
  renumberCalendar,
  createInitialDriverStandings,
  createInitialConstructorStandings,
  calculateRaceClassificationPoints,
  applyRaceResultToStandings,
  getTeamRecentRaceHistory,
} from '../src/engine/championshipEngine.js';

function makeMockDrivers() {
  const drivers = [];
  let pos = 1;
  INITIAL_TEAMS.forEach((team) => {
    team.drivers.forEach((drv) => {
      drivers.push({
        id: drv.id,
        name: drv.name,
        nationality: drv.nationality,
        teamId: team.id,
        teamName: team.name,
        teamColor: team.color,
        position: pos,
        pace: 100 - pos,
        bestLapScore: 100 - pos,
        dnf: false,
        dnfReason: '',
      });
      pos += 1;
    });
  });
  return drivers;
}

describe('championshipEngine', () => {
  it('returns correct points tables for all 3 regulation systems', () => {
    assert.deepEqual(
      getPointsTable('Top 10 (25-18-15-12-10-8-6-4-2-1)'),
      [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]
    );
    assert.deepEqual(getPointsTable('Klasik Top 6 (10-6-4-3-2-1)'), [10, 6, 4, 3, 2, 1]);
    assert.deepEqual(
      getPointsTable('Americas All-Points'),
      [25, 20, 16, 13, 11, 9, 7, 5, 4, 3, 2, 1]
    );
  });

  it('builds Season 1 calendar starting at Monza and rotates Season 2 cleanly', () => {
    const cal1 = buildSeasonCalendar(worldCircuitsData, 1, DEFAULT_SEASON_ROUNDS);
    assert.equal(cal1.length, 10);
    assert.equal(cal1[0].round, 1);
    assert.equal(cal1[0].circuitId, 'monza');
    assert.equal(new Set(cal1.map((c) => c.circuitId)).size, 10);

    const cal2 = buildSeasonCalendar(worldCircuitsData, 2, DEFAULT_SEASON_ROUNDS);
    assert.equal(cal2.length, 10);
    assert.equal(new Set(cal2.map((c) => c.circuitId)).size, 10);
    assert.notDeepEqual(
      cal1.map((c) => c.circuitId),
      cal2.map((c) => c.circuitId)
    );
  });

  it('awards Top 10 points and Fastest Lap bonus when FL driver finishes inside points zone', () => {
    const drivers = makeMockDrivers();
    // Give P3 the fastest lap score
    drivers[2].bestLapScore = 999;

    const result = calculateRaceClassificationPoints(drivers, {
      pointsSystem: 'Top 10 (25-18-15-12-10-8-6-4-2-1)',
      bonusFastestLapPoint: true,
    });

    assert.equal(result.classification[0].totalPoints, 25);
    assert.equal(result.classification[2].basePoints, 15);
    assert.equal(result.classification[2].fastestLapBonus, 1);
    assert.equal(result.classification[2].totalPoints, 16);
    assert.equal(result.classification[10].totalPoints, 0);
    assert.equal(result.fastestLap?.driverId, drivers[2].id);
    assert.equal(result.fastestLap?.bonusAwarded, true);
  });

  it('does NOT award Fastest Lap bonus if driver finishes outside Top 6 in Klasik mode or if disabled', () => {
    const drivers = makeMockDrivers();
    // P8 has fastest lap, outside Klasik Top 6
    drivers[7].bestLapScore = 999;

    const resultKlasik = calculateRaceClassificationPoints(drivers, {
      pointsSystem: 'Klasik Top 6 (10-6-4-3-2-1)',
      bonusFastestLapPoint: true,
    });
    assert.equal(resultKlasik.classification[0].totalPoints, 10);
    assert.equal(resultKlasik.classification[6].totalPoints, 0);
    assert.equal(resultKlasik.classification[7].fastestLapBonus, 0);
    assert.equal(resultKlasik.fastestLap?.bonusAwarded, false);

    // Put FL on P1 but turn off bonusFastestLapPoint
    drivers[0].bestLapScore = 1500;
    const resultDisabled = calculateRaceClassificationPoints(drivers, {
      pointsSystem: 'Klasik Top 6 (10-6-4-3-2-1)',
      bonusFastestLapPoint: false,
    });
    assert.equal(resultDisabled.classification[0].totalPoints, 10);
    assert.equal(resultDisabled.classification[0].fastestLapBonus, 0);
    assert.equal(resultDisabled.fastestLap?.bonusAwarded, false);
  });

  it('gives 0 points and excludes DNF drivers from Fastest Lap, while Americas All-Points pays all finishers', () => {
    const drivers = makeMockDrivers();
    drivers[0].dnf = true;
    drivers[0].bestLapScore = 5000;
    drivers[11].bestLapScore = 900;

    const result = calculateRaceClassificationPoints(drivers, {
      pointsSystem: 'Americas All-Points',
      bonusFastestLapPoint: true,
    });

    const dnfRow = result.classification.find((r) => r.driverId === drivers[0].id);
    const p12Row = result.classification.find((r) => r.driverId === drivers[11].id);
    assert.equal(dnfRow.totalPoints, 0);
    assert.equal(dnfRow.isFastestLap, false);
    assert.equal(p12Row.basePoints, 1); // 12th position in Americas All-Points table
    assert.equal(p12Row.fastestLapBonus, 1);
    assert.equal(p12Row.totalPoints, 2);
  });

  it('accumulates standings across races and breaks ties by wins then podiums', () => {
    const initialDrivers = createInitialDriverStandings(INITIAL_TEAMS);
    const initialConstructors = createInitialConstructorStandings(INITIAL_TEAMS);

    // Force identical 25 points for two drivers across 2 races: Driver A (1 win = 25), Driver B (18 + 7? No: P2 18 + P6 8? let's compare P1=25 vs P2=18+P7=6+FL1=25 -> tie on 25, P1 wins!)
    const race1Drivers = makeMockDrivers();
    // Swap position 1 -> d3 (team_scuderia), position 2 -> d1 (team_apex)
    race1Drivers[0].position = 2; // d1
    race1Drivers[2].position = 1; // d3
    race1Drivers[1].position = 3; // d2

    const race1 = calculateRaceClassificationPoints(race1Drivers, {
      pointsSystem: 'Top 10 (25-18-15-12-10-8-6-4-2-1)',
      bonusFastestLapPoint: false,
    });
    const afterRace1 = applyRaceResultToStandings(
      initialDrivers,
      initialConstructors,
      race1,
      INITIAL_TEAMS
    );

    assert.equal(afterRace1.driverStandings[0].driverId, race1Drivers[2].id);
    assert.equal(afterRace1.driverStandings[0].points, 25);
    assert.equal(afterRace1.driverStandings[0].wins, 1);

    // Check tie-breaker: Driver with 25 pts & 1 win beats Driver with 25 pts (18+7) & 0 wins
    const customRace2 = {
      classification: [
        {
          driverId: race1Drivers[0].id, // previously had 18 pts -> +7? Let's just verify sorting with wins
          teamId: race1Drivers[0].teamId,
          position: 7,
          dnf: false,
          totalPoints: 7,
          isFastestLap: true,
        },
      ],
    };
    const afterRace2 = applyRaceResultToStandings(
      afterRace1.driverStandings,
      afterRace1.constructorStandings,
      customRace2,
      INITIAL_TEAMS
    );
    const d1 = afterRace2.driverStandings.find((d) => d.driverId === race1Drivers[0].id);
    const d3 = afterRace2.driverStandings.find((d) => d.driverId === race1Drivers[2].id);
    assert.equal(d1.points, 25);
    assert.equal(d3.points, 25);
    assert.equal(d1.wins, 0);
    assert.equal(d3.wins, 1);
    assert.equal(afterRace2.driverStandings[0].driverId, d3.driverId);
  });

  it('configures 20 unique teams (10 active 2-car + 10 reserve 0-car) and 30 total unique drivers (20 active + 10 free agents)', () => {
    assert.equal(INITIAL_TEAMS.length, 20);
    const activeTeams = INITIAL_TEAMS.filter((t) => t.licenseActive);
    const reserveTeams = INITIAL_TEAMS.filter((t) => !t.licenseActive && t.forSale);
    assert.equal(activeTeams.length, 10);
    assert.equal(reserveTeams.length, 10);

    activeTeams.forEach((t) => {
      assert.equal(t.drivers.length, 2);
    });
    reserveTeams.forEach((t) => {
      assert.equal(t.drivers.length, 0);
    });

    const activeDrivers = INITIAL_TEAMS.flatMap((t) => t.drivers);
    assert.equal(activeDrivers.length, 20);
    assert.equal(INITIAL_FREE_AGENTS.length, 10);

    const allDrivers = [...activeDrivers, ...INITIAL_FREE_AGENTS];
    assert.equal(new Set(INITIAL_TEAMS.map((t) => t.id)).size, 20);
    assert.equal(new Set(allDrivers.map((d) => d.id)).size, 30);
    allDrivers.forEach((drv) => {
      assert.ok(typeof drv.trait === 'string' && drv.trait.length > 0);
      assert.ok(typeof drv.aggression === 'number');
      assert.ok(typeof drv.wetSkill === 'number');
      assert.ok(typeof drv.contractSeasonsLeft === 'number');
    });
  });

  it('supports Custom points table, Pole Position bonus, and Double Points Finale', () => {
    const drivers = makeMockDrivers();
    drivers[0].gridPosition = 1;
    drivers[1].gridPosition = 2;

    const customPts = [30, 22, 16, 12, 9, 7, 5, 3, 2, 1];
    assert.deepEqual(getPointsTable('Custom', customPts), customPts);

    const res = calculateRaceClassificationPoints(
      drivers,
      {
        pointsSystem: 'Custom',
        customPointsTable: customPts,
        polePositionBonusPoint: true,
        bonusFastestLapPoint: false,
        doublePointsFinale: true,
      },
      { isSeasonFinale: true }
    );

    // P1 gets 30 * 2 = 60 + 1 pole bonus = 61
    assert.equal(res.classification[0].basePoints, 60);
    assert.equal(res.classification[0].poleBonus, 1);
    assert.equal(res.classification[0].totalPoints, 61);
    // P2 gets 22 * 2 = 44
    assert.equal(res.classification[1].totalPoints, 44);
  });

  it('computes realistic GP lap counts, test session laps, and builds preset calendars cleanly', () => {
    const monza = worldCircuitsData.find((c) => c.id === 'monza');
    assert.equal(
      getRealisticLapCount(monza, 'Grand Prix Circuit (Full)', { sessionMode: 'season', raceDistancePct: 100 }),
      53
    );
    assert.equal(
      getRealisticLapCount(monza, 'Grand Prix Circuit (Full)', { sessionMode: 'single', raceDistancePct: 50 }),
      27
    );
    assert.equal(
      getRealisticLapCount(monza, 'Grand Prix Circuit (Full)', { sessionMode: 'test', raceDistancePct: 100 }),
      10
    );

    assert.ok(SEASON_CALENDAR_PRESETS.length >= 6);
    const full24 = buildCalendarFromPreset(worldCircuitsData, 'full_f1_24', 1);
    assert.equal(full24.length, 24);
    assert.equal(new Set(full24.map((r) => r.circuitId)).size, 24);
    assert.equal(full24[0].defaultLaps, 53);

    const euro = buildCalendarFromPreset(worldCircuitsData, 'european_leg', 1);
    assert.equal(euro.length, 11);
    const renumbered = renumberCalendar([...euro].reverse());
    assert.deepEqual(
      renumbered.map((r) => r.round),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
    );
  });

  it('includes gridPosition, gapToLeader, pitStops, and penaltySeconds in race classification archive', () => {
    const drivers = makeMockDrivers();
    drivers[0].gridPosition = 4;
    drivers[0].gapToLeader = 0;
    drivers[0].pitStops = 2;
    drivers[0].penaltySeconds = 0;

    drivers[1].gridPosition = 1;
    drivers[1].gapToLeader = 8.45;
    drivers[1].pitStops = 1;
    drivers[1].penaltySeconds = 5;

    drivers[2].dnf = true;
    drivers[2].gridPosition = 2;
    drivers[2].gapToLeader = 12.1;

    const res = calculateRaceClassificationPoints(drivers, {
      pointsSystem: 'Top 10 (25-18-15-12-10-8-6-4-2-1)',
    });

    assert.equal(res.classification[0].gridPosition, 4);
    assert.equal(res.classification[0].gapToLeader, 0);
    assert.equal(res.classification[0].pitStops, 2);
    assert.equal(res.classification[0].penaltySeconds, 0);

    assert.equal(res.classification[1].gridPosition, 1);
    assert.equal(res.classification[1].gapToLeader, 8.45);
    assert.equal(res.classification[1].pitStops, 1);
    assert.equal(res.classification[1].penaltySeconds, 5);

    const dnfRow = res.classification.find((r) => r.driverId === drivers[2].id);
    assert.equal(dnfRow.gridPosition, 2);
    assert.equal(dnfRow.gapToLeader, null);
  });

  it('collects team recent race history newest-first across current and archived seasons and skips legacy rounds', () => {
    const makeRound = (round, circuitId, circuitName, hasSummary = true) => ({
      round,
      circuitId,
      circuitName,
      flag: '🏁',
      status: 'completed',
      raceSummary: hasSummary
        ? {
            trackCondition: 'Dry',
            classification: [
              { driverId: 'd1', name: 'Lucas Vance', teamId: 'team_apex', position: round, gridPosition: 5, dnf: false },
              { driverId: 'd2', name: 'Nico Lindqvist', teamId: 'team_apex', position: round + 2, gridPosition: 6, dnf: false },
              { driverId: 'd3', name: 'Matteo Rossi', teamId: 'team_scuderia', position: 1, gridPosition: 1, dnf: false },
            ],
          }
        : null,
    });

    const currentCalendar = [
      makeRound(1, 'monza', 'Monza', true),
      makeRound(2, 'spa', 'Spa-Francorchamps', false), // legacy without raceSummary
      makeRound(3, 'silverstone', 'Silverstone', true),
      { round: 4, circuitId: 'monaco', circuitName: 'Monaco', flag: '🇲🇨', status: 'upcoming', raceSummary: null },
    ];

    const championshipHistory = [
      {
        season: 1,
        calendar: [
          makeRound(1, 'bahrain', 'Bahrain', true),
          makeRound(2, 'jeddah', 'Jeddah', true),
        ],
      },
    ];

    const apexHistory = getTeamRecentRaceHistory('team_apex', {
      season: 2,
      calendar: currentCalendar,
      championshipHistory,
      limit: 3,
    });

    assert.equal(apexHistory.length, 3);
    assert.deepEqual(
      apexHistory.map((h) => `${h.seasonNumber}-R${h.round}`),
      ['2-R3', '2-R1', '1-R2']
    );
    assert.equal(apexHistory[0].driverResults.length, 2);
    assert.equal(apexHistory[0].circuitName, 'Silverstone');
    assert.deepEqual(getTeamRecentRaceHistory(null, { calendar: currentCalendar }), []);
  });
});
