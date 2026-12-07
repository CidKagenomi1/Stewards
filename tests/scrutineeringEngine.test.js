import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_REGULATIONS, INITIAL_TEAMS } from '../src/store/initialState.js';
import {
  getActiveScrutineeringTemplates,
  generatePostRaceScrutineeringIssues,
} from '../src/engine/scrutineeringEngine.js';

describe('scrutineeringEngine', () => {
  it('reduces policed templates when technical innovations are legalized', () => {
    const strictSummary = getActiveScrutineeringTemplates({
      ...INITIAL_REGULATIONS,
      engineLayout: 'V6',
      engineFormula: 'Hybrid-Turbo V6 (1.6L)',
      aeroActiveWings: 'Hanya DRS Belakang (Gap <1.0s)',
      flexiWingToleranceMm: 6,
      costCapModel: 'Hard Cost Cap (Ketat)',
      tractionControlAllowed: false,
      activeSuspensionAllowed: false,
    });

    const freeSummary = getActiveScrutineeringTemplates({
      ...INITIAL_REGULATIONS,
      engineLayout: 'Open',
      engineFormula: 'Open Formula (BoP Equivalent)',
      aeroActiveWings: 'Active Aerodynamics Bebas (Depan & Belakang Dinamis)',
      fuelFlowLimitKgH: 0,
      rpmLimit: 'Tanpa Batas RPM (Unlimited Free RPM)',
      costCapModel: 'Open Spending (Bebas Belanja Konglomerat)',
      tractionControlAllowed: true,
      activeSuspensionAllowed: true,
      pitLaneSpeedLimitKmh: 100,
      minCarWeightKg: 600,
      balanceOfPerformance: 'Tanpa BoP (Kebebasan Murni)',
    });

    assert.ok(strictSummary.eligibleTemplates.length >= 8);
    assert.equal(freeSummary.eligibleTemplates.length, 0);
    assert.ok(freeSummary.legalizedRules.length >= 7);
  });

  it('unlocks coded_radio_coaching only when radioCoachingBan is enabled', () => {
    const off = getActiveScrutineeringTemplates({ ...INITIAL_REGULATIONS, radioCoachingBan: false });
    const on = getActiveScrutineeringTemplates({ ...INITIAL_REGULATIONS, radioCoachingBan: true });

    assert.equal(
      off.eligibleTemplates.some((t) => t.id === 'coded_radio_coaching'),
      false
    );
    assert.equal(
      on.eligibleTemplates.some((t) => t.id === 'coded_radio_coaching'),
      true
    );
  });

  it('spawns valid post-race issues respecting queue cap and avoids duplicates', () => {
    const seq = [0.1, 0.2, 0.3, 0.4, 0.15, 0.25, 0.35, 0.45];
    let idx = 0;
    const rng = () => {
      const val = seq[idx % seq.length];
      idx += 1;
      return val;
    };

    const issues = generatePostRaceScrutineeringIssues({
      regulations: {
        ...INITIAL_REGULATIONS,
        engineLayout: 'V6',
        engineFormula: 'Hybrid-Turbo V6 (1.6L)',
        scrutineeringStrictness: 'Zero-Tolerance',
      },
      teams: INITIAL_TEAMS,
      existingIssues: [],
      circuitName: 'Monza',
      week: 2,
      rng,
    });

    assert.ok(issues.length >= 1 && issues.length <= 2);
    issues.forEach((issue) => {
      assert.equal(issue.status, 'investigating');
      assert.equal(issue.discoveredWeek, 2);
      assert.ok(issue.fineAmount > 0);
      assert.ok(issue.description.includes('Monza'));
    });

    // Respect open queue cap of 8
    const fullQueue = Array.from({ length: 8 }, (_, i) => ({
      id: `open_${i}`,
      teamId: `t_${i}`,
      status: 'investigating',
    }));
    const capped = generatePostRaceScrutineeringIssues({
      regulations: { ...INITIAL_REGULATIONS, scrutineeringStrictness: 'Zero-Tolerance' },
      teams: INITIAL_TEAMS,
      existingIssues: fullQueue,
      circuitName: 'Monza',
      week: 3,
      rng: () => 0.01,
    });
    assert.equal(capped.length, 0);
  });
});
