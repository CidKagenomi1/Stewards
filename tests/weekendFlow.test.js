import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_TEAMS } from '../src/store/initialState.js';
import {
  getSprintLapCount,
  calculateSprintClassificationPoints,
  applySprintResultToStandings,
  applyRaceResultToStandings,
  createInitialDriverStandings,
  createInitialConstructorStandings,
} from '../src/engine/championshipEngine.js';
import {
  simulateQualifyingSession,
  buildSprintStartingGrid,
} from '../src/engine/raceSimulationEngine.js';

describe('Race Weekend (Qualifying & Sprint)', () => {
  it('computes realistic Sprint lap count (~30% of GP distance, clamped 8-22)', () => {
    const monza = { layouts: [{ name: 'Full', laps: 53 }] };
    const spa = { layouts: [{ name: 'Full', laps: 44 }] };
    const shortTrack = { layouts: [{ name: 'Short', laps: 20 }] };

    assert.equal(getSprintLapCount(monza, 'Full'), 16);
    assert.equal(getSprintLapCount(spa, 'Full'), 13);
    assert.equal(getSprintLapCount(shortTrack, 'Short'), 8);
  });

  it('simulates 3-stage Qualifying (Q1 -> Q2 -> Q3) with ordered grid and pole driver', () => {
    const activeTeams = INITIAL_TEAMS.filter((t) => t.licenseActive);
    const result = simulateQualifyingSession({
      teams: activeTeams,
      circuit: { id: 'monza', name: 'Monza', lengthKm: 5.793 },
      weatherMode: 'Dry',
    });

    assert.ok(result.poleDriver);
    assert.equal(result.grid.length, 20);
    assert.equal(result.grid[0].gridPosition, 1);
    assert.equal(result.grid[0].gapToPoleSec, 0);
    assert.equal(result.grid[0].qualiSegment, 'Q3');
    assert.equal(result.grid[19].gridPosition, 20);
    assert.equal(result.grid[19].qualiSegment, 'Q1');
  });

  it('reverses Top 10 for Sprint starting grid when reverseGridSprints is enabled', () => {
    const activeTeams = INITIAL_TEAMS.filter((t) => t.licenseActive);
    const quali = simulateQualifyingSession({
      teams: activeTeams,
      circuit: { id: 'monza', name: 'Monza', lengthKm: 5.793 },
      weatherMode: 'Dry',
    });

    const normalSprint = buildSprintStartingGrid(quali.grid, false);
    assert.equal(normalSprint[0].driverId, quali.grid[0].driverId);
    assert.equal(normalSprint[9].driverId, quali.grid[9].driverId);

    const reversedSprint = buildSprintStartingGrid(quali.grid, true);
    assert.equal(reversedSprint[0].driverId, quali.grid[9].driverId);
    assert.equal(reversedSprint[9].driverId, quali.grid[0].driverId);
    assert.equal(reversedSprint[10].driverId, quali.grid[10].driverId);
  });

  it('awards Sprint Top 8 points (8-7-6-5-4-3-2-1) without incrementing GP race counts', () => {
    const activeTeams = INITIAL_TEAMS.filter((t) => t.licenseActive);
    const drivers = [];
    activeTeams.forEach((team) => {
      team.drivers.forEach((d) => {
        drivers.push({
          id: d.id,
          name: d.name,
          nationality: d.nationality,
          teamId: team.id,
          teamName: team.name,
          teamColor: team.color,
          position: drivers.length + 1,
          dnf: false,
          bestLapTimeSec: 81.5,
        });
      });
    });

    const sprintRes = calculateSprintClassificationPoints(drivers);
    assert.equal(sprintRes.classification[0].totalPoints, 8);
    assert.equal(sprintRes.classification[7].totalPoints, 1);
    assert.equal(sprintRes.classification[8].totalPoints, 0);

    const baseDrivers = createInitialDriverStandings(activeTeams);
    const baseCtors = createInitialConstructorStandings(activeTeams);

    const afterSprint = applySprintResultToStandings(
      baseDrivers,
      baseCtors,
      sprintRes,
      activeTeams
    );
    const sprintWinner = afterSprint.driverStandings.find(
      (d) => d.driverId === drivers[0].id
    );
    assert.equal(sprintWinner.points, 8);
    assert.equal(sprintWinner.races, 0);
    assert.equal(sprintWinner.wins, 0);

    const afterViaUnified = applyRaceResultToStandings(
      baseDrivers,
      baseCtors,
      sprintRes,
      activeTeams,
      { isSprint: true }
    );
    const unifiedWinner = afterViaUnified.driverStandings.find(
      (d) => d.driverId === drivers[0].id
    );
    assert.equal(unifiedWinner.points, 8);
    assert.equal(unifiedWinner.races, 0);
    assert.equal(unifiedWinner.wins, 0);
  });
});
