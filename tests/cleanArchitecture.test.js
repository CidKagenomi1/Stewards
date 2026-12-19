import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SAVE_VERSION,
  migratePersistedState,
  mergePersistedState,
} from '../src/infrastructure/persistence/saveMigration.js';
import {
  INITIAL_TEAM_PRINCIPAL_STATE,
  getTeamPrincipalTeamState,
  getTeamLoanRegulationRule,
} from '../src/domain/teamPrincipalState.js';
import { INITIAL_TEAMS, INITIAL_REGULATIONS } from '../src/domain/seeds/initialWorldData.js';
import {
  executeInjectFiaBailout,
  executeOrderIndependentAudit,
  executeTakeTeamLoan,
  executeRepayTeamLoan,
} from '../src/application/teamFinanceUseCases.js';

test('saveMigration migrates legacy v1 save and merges circuits cleanly without Zustand', () => {
  assert.equal(SAVE_VERSION, 29);
  const migrated = migratePersistedState({ season: 1, teams: INITIAL_TEAMS }, 1);
  assert.ok(Array.isArray(migrated.calendar) && migrated.calendar.length > 0);
  assert.ok(Array.isArray(migrated.driverStandings) && migrated.driverStandings.length > 0);
  assert.ok(Array.isArray(migrated.constructorStandings) && migrated.constructorStandings.length > 0);

  const merged = mergePersistedState(
    {
      selectedCircuitId: 'non_existent_track',
      unlockedCircuits: [{ id: 'monza', name: 'Duplicate Monza' }, { id: 'custom_bali', name: 'Bali Street' }],
    },
    {
      selectedCircuitId: 'monza',
      teams: INITIAL_TEAMS,
      raceSetup: { circuitId: 'monza' },
    }
  );
  assert.equal(merged.selectedCircuitId, 'monza');
  assert.equal(merged.unlockedCircuits.length, 1);
  assert.equal(merged.unlockedCircuits[0].id, 'custom_bali');
});

test('teamFinanceUseCases execute loans, bailouts, and audits as pure functions', () => {
  const ownedTeam = {
    ...INITIAL_TEAMS[0],
    id: 'team_player',
    name: 'Player GP',
    isOwnedByPlayer: true,
    budget: 20_000_000,
  };
  const baseState = {
    funds: 100_000_000,
    reputation: 80,
    racesCompleted: 2,
    finances: { recentTransactions: [] },
    newsFeed: [],
    regulations: { ...INITIAL_REGULATIONS },
    managedTeamId: 'team_player',
    teams: [ownedTeam],
    teamPrincipalState: { ...INITIAL_TEAM_PRINCIPAL_STATE },
  };

  // 1. Take loan
  const loanRes = executeTakeTeamLoan(baseState, { amount: 10_000_000, now: 1000 });
  assert.equal(loanRes.ok, true);
  assert.equal(loanRes.remainingLoan, 10_500_000);
  assert.equal(loanRes.statePatch.funds, 90_000_000);
  assert.equal(loanRes.statePatch.teams[0].budget, 30_000_000);

  const afterLoanState = { ...baseState, ...loanRes.statePatch };
  assert.equal(
    getTeamPrincipalTeamState(afterLoanState.teamPrincipalState, 'team_player').loanBalance,
    10_500_000
  );

  // 2. Repay partial loan
  const repayRes = executeRepayTeamLoan(afterLoanState, { amount: 5_000_000, now: 2000 });
  assert.equal(repayRes.ok, true);
  assert.equal(repayRes.paid, 5_000_000);
  assert.equal(repayRes.remainingLoan, 5_500_000);

  // 3. Inject bailout -> raises suspicion, lowers reputation
  const bailoutRes = executeInjectFiaBailout(baseState, { amount: 10_000_000, now: 3000 });
  assert.equal(bailoutRes.ok, true);
  assert.ok(bailoutRes.suspicion > 0);
  assert.ok(bailoutRes.statePatch.reputation < 80);

  // 4. Independent audit -> reduces suspicion
  const auditState = { ...baseState, ...bailoutRes.statePatch };
  const auditRes = executeOrderIndependentAudit(auditState, { now: 4000 });
  assert.equal(auditRes.ok, true);
  assert.ok(auditRes.suspicion < bailoutRes.suspicion);

  // 5. Loan regulation rule
  const banned = getTeamLoanRegulationRule({ teamLoanPolicy: 'Dilarang (Anti-Utang)' });
  assert.equal(banned.allowed, false);
});
