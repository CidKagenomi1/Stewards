import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_TEAMS, INITIAL_FREE_AGENTS } from '../src/store/initialState.js';
import {
  createInitialDriverStandings,
  createInitialConstructorStandings,
} from '../src/engine/championshipEngine.js';
import {
  ensureTeamHasTwoDrivers,
  releaseTeamDriversToMarket,
  runOffSeasonDriverMarket,
} from '../src/engine/driverMarketEngine.js';

describe('driverMarketEngine', () => {
  it('signs 2 top free agents when activating a reserve team and releases 2 drivers when moving a team to market', () => {
    const reserveTeam = INITIAL_TEAMS.find((t) => !t.licenseActive);
    assert.equal(reserveTeam.drivers.length, 0);

    const signed = ensureTeamHasTwoDrivers(reserveTeam, INITIAL_FREE_AGENTS, () => 0.5);
    assert.equal(signed.updatedTeam.drivers.length, 2);
    assert.equal(signed.signedDrivers.length, 2);
    assert.equal(signed.remainingFreeAgents.length, INITIAL_FREE_AGENTS.length - 2);
    signed.updatedTeam.drivers.forEach((d) => {
      assert.ok(d.contractSeasonsLeft >= 1 && d.contractSeasonsLeft <= 3);
    });

    const released = releaseTeamDriversToMarket(signed.updatedTeam, signed.remainingFreeAgents);
    assert.equal(released.updatedTeam.drivers.length, 0);
    assert.equal(released.releasedDrivers.length, 2);
    assert.equal(released.freeAgents.length, INITIAL_FREE_AGENTS.length);
    released.releasedDrivers.forEach((d) => {
      assert.equal(d.formerTeamName, reserveTeam.name);
      assert.equal(d.contractSeasonsLeft, 0);
    });
  });

  it('executes Silly Season transfers, Civil War breakups with mutual rivalries, and guarantees 2 drivers per active team', () => {
    const activeTeams = INITIAL_TEAMS.filter((t) => t.licenseActive);
    const driverStandings = createInitialDriverStandings(activeTeams);
    const constructorStandings = createInitialConstructorStandings(activeTeams);

    // Trigger Civil War at Scuderia Veloce (d3 Hothead + d4 Tyre Whisperer)
    const result = runOffSeasonDriverMarket({
      teams: INITIAL_TEAMS,
      freeAgents: INITIAL_FREE_AGENTS,
      driverStandings,
      constructorStandings,
      seasonCivilWars: { team_scuderia: 2 },
      season: 1,
      rng: () => 0.5,
    });

    const nextActive = result.teams.filter((t) => t.licenseActive);
    const nextReserve = result.teams.filter((t) => !t.licenseActive);

    assert.equal(nextActive.length, 10);
    nextActive.forEach((t) => {
      assert.equal(t.drivers.length, 2, `${t.name} must have 2 drivers`);
    });
    nextReserve.forEach((t) => {
      assert.equal(t.drivers.length, 0, `${t.name} in reserve must hold 0 drivers`);
    });

    const totalPoolCount =
      nextActive.reduce((sum, t) => sum + t.drivers.length, 0) + result.freeAgents.length;
    assert.equal(totalPoolCount, 30);

    // Civil War should have created a breakup headline and transfers
    assert.ok(result.transfers.length > 0);
    assert.ok(result.newsItems.some((n) => n.headline.includes('PECAH KONGSI')));

    // d3 (Hothead at Scuderia Veloce) should have left Scuderia Veloce and gained d4 as rivalId
    const scuderia = result.teams.find((t) => t.id === 'team_scuderia');
    assert.ok(!scuderia.drivers.some((d) => d.id === 'd3'));
    const d4 = scuderia.drivers.find((d) => d.id === 'd4') || result.freeAgents.find((d) => d.id === 'd4');
    if (d4) {
      assert.equal(d4.rivalId, 'd3');
    }
  });
});
