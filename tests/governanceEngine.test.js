import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GREY_AREA_CAUGHT_SUSPICION_DELTA,
  MAX_SUSPICION_LOG_ENTRIES,
  ETHICS_PROBE_FINE,
  ETHICS_PROBE_REP_DELTA,
  ETHICS_PROBE_BOARD_DELTA,
  SCANDAL_SUSPENSION_RACES,
  SCANDAL_POINTS_PENALTY,
  SCANDAL_REP_DELTA,
  clampSuspicion,
  recordSuspicionEvent,
  evaluatePostRaceSuspicion,
  getIntegrityModifiers,
  getDynamicAuditCost,
  evaluatePostRaceIntegrityConsequences,
} from '../src/engine/governanceEngine.js';
import {
  AUDIT_COST,
  evaluateRegulationLobby,
} from '../src/engine/teamPrincipalEngine.js';

describe('governanceEngine — Multi-Sumber Kecurigaan', () => {
  it('recordSuspicionEvent adds delta, clamps to 100, sets hadBiasedActionThisRace, and caps log at 10', () => {
    let tp = {
      integritySuspicion: 85,
      hadBiasedActionThisRace: false,
      suspicionLog: [],
    };

    tp = recordSuspicionEvent(tp, {
      source: 'bailout',
      delta: 25,
      label: 'Backdoor Bailout FIA',
      round: 4,
    });

    assert.equal(tp.integritySuspicion, 100);
    assert.equal(tp.hadBiasedActionThisRace, true);
    assert.equal(tp.suspicionLog.length, 1);
    assert.equal(tp.suspicionLog[0].source, 'bailout');
    assert.equal(tp.suspicionLog[0].delta, 25);
    assert.equal(tp.suspicionLog[0].round, 4);

    let logState = { integritySuspicion: 0, suspicionLog: [] };
    for (let i = 1; i <= 12; i += 1) {
      logState = recordSuspicionEvent(logState, {
        source: 'regulation_lobby',
        delta: 4,
        label: `Lobi #${i}`,
        round: i,
      });
    }
    assert.equal(logState.suspicionLog.length, MAX_SUSPICION_LOG_ENTRIES);
    assert.equal(logState.suspicionLog[0].round, 12);
  });

  it('evaluatePostRaceSuspicion decays clean races by -5 and clamps at 0', () => {
    const decayed = evaluatePostRaceSuspicion(20, {
      hadBiasedActionThisRace: false,
      caughtGreyCount: 0,
    });
    assert.deepEqual(decayed, {
      nextSuspicion: 15,
      delta: -5,
      greyDelta: 0,
      hadBiasedAction: false,
      decayed: true,
    });

    const floored = evaluatePostRaceSuspicion(3, {
      hadBiasedActionThisRace: false,
      caughtGreyCount: 0,
    });
    assert.equal(floored.nextSuspicion, 0);
    assert.equal(floored.delta, -3);
    assert.equal(floored.decayed, true);
  });

  it('evaluatePostRaceSuspicion blocks decay when hadBiasedActionThisRace is true', () => {
    const res = evaluatePostRaceSuspicion(24, {
      hadBiasedActionThisRace: true,
      caughtGreyCount: 0,
    });
    assert.deepEqual(res, {
      nextSuspicion: 24,
      delta: 0,
      greyDelta: 0,
      hadBiasedAction: true,
      decayed: false,
    });
  });

  it('evaluatePostRaceSuspicion adds +12 per caught grey area and clamps at 100', () => {
    const oneCaught = evaluatePostRaceSuspicion(10, {
      hadBiasedActionThisRace: false,
      caughtGreyCount: 1,
    });
    assert.deepEqual(oneCaught, {
      nextSuspicion: 10 + GREY_AREA_CAUGHT_SUSPICION_DELTA,
      delta: GREY_AREA_CAUGHT_SUSPICION_DELTA,
      greyDelta: GREY_AREA_CAUGHT_SUSPICION_DELTA,
      hadBiasedAction: true,
      decayed: false,
    });

    const twoCaughtClamped = evaluatePostRaceSuspicion(85, {
      hadBiasedActionThisRace: true,
      caughtGreyCount: 2,
    });
    assert.equal(twoCaughtClamped.nextSuspicion, 100);
    assert.equal(twoCaughtClamped.delta, 15);
    assert.equal(twoCaughtClamped.greyDelta, 24);
    assert.equal(twoCaughtClamped.decayed, false);
    assert.equal(clampSuspicion(105), 100);
  });
});

describe('governanceEngine — Tier Consequences & Dynamic Audit', () => {
  it('getIntegrityModifiers and getDynamicAuditCost scale across all 4 suspicion tiers', () => {
    assert.deepEqual(getIntegrityModifiers(15), {
      level: 'clean',
      auditCostMultiplier: 1.0,
      lobbyApprovalPenalty: 0,
    });
    assert.deepEqual(getIntegrityModifiers(45), {
      level: 'rumor',
      auditCostMultiplier: 1.3,
      lobbyApprovalPenalty: 0.15,
    });
    assert.deepEqual(getIntegrityModifiers(70), {
      level: 'ethics_probe',
      auditCostMultiplier: 1.6,
      lobbyApprovalPenalty: 0.25,
    });
    assert.deepEqual(getIntegrityModifiers(90), {
      level: 'scandal',
      auditCostMultiplier: 2.0,
      lobbyApprovalPenalty: 0.35,
    });

    assert.equal(getDynamicAuditCost(AUDIT_COST, 10), 5_000_000);
    assert.equal(getDynamicAuditCost(AUDIT_COST, 40), 6_500_000);
    assert.equal(getDynamicAuditCost(AUDIT_COST, 65), 8_000_000);
    assert.equal(getDynamicAuditCost(AUDIT_COST, 85), 10_000_000);
  });

  it('evaluatePostRaceIntegrityConsequences handles clean/rumor, ethics_probe, and scandal', () => {
    const clean = evaluatePostRaceIntegrityConsequences(25, { hasActiveSponsors: true, rng: () => 0.01 });
    assert.equal(clean.triggered, false);
    assert.equal(clean.tier, 'clean');

    const rumor = evaluatePostRaceIntegrityConsequences(55, { hasActiveSponsors: true, rng: () => 0.01 });
    assert.equal(rumor.triggered, false);
    assert.equal(rumor.tier, 'rumor');

    const probeMissed = evaluatePostRaceIntegrityConsequences(70, { rng: () => 0.9 });
    assert.equal(probeMissed.triggered, false);
    assert.equal(probeMissed.tier, 'ethics_probe');

    const probeHit = evaluatePostRaceIntegrityConsequences(70, { rng: () => 0.1 });
    assert.equal(probeHit.triggered, true);
    assert.equal(probeHit.tier, 'ethics_probe');
    assert.equal(probeHit.fineAmount, ETHICS_PROBE_FINE);
    assert.equal(probeHit.reputationDelta, ETHICS_PROBE_REP_DELTA);
    assert.equal(probeHit.boardDelta, ETHICS_PROBE_BOARD_DELTA);

    const scandalDrop = evaluatePostRaceIntegrityConsequences(90, {
      hasActiveSponsors: true,
      rng: () => 0.1,
    });
    assert.equal(scandalDrop.triggered, true);
    assert.equal(scandalDrop.tier, 'scandal');
    assert.equal(scandalDrop.raceControlSuspendedRaces, SCANDAL_SUSPENSION_RACES);
    assert.equal(scandalDrop.constructorPointsPenalty, SCANDAL_POINTS_PENALTY);
    assert.equal(scandalDrop.reputationDelta, SCANDAL_REP_DELTA);
    assert.equal(scandalDrop.dropSponsor, true);

    const scandalKeepSponsor = evaluatePostRaceIntegrityConsequences(85, {
      hasActiveSponsors: true,
      rng: () => 0.9,
    });
    assert.equal(scandalKeepSponsor.dropSponsor, false);
  });

  it('evaluateRegulationLobby reduces approvalProb under rumor and scandal suspicion', () => {
    const regs = { budgetCapMillions: 135, flexiWingToleranceMm: 8 };

    const cleanRes = evaluateRegulationLobby('lobby_cost_cap', regs, () => 0.5, { suspicion: 0 });
    assert.equal(cleanRes.approvalProb, 0.55);
    assert.equal(cleanRes.approved, true);

    const rumorRes = evaluateRegulationLobby('lobby_cost_cap', regs, () => 0.5, { suspicion: 45 });
    assert.equal(rumorRes.approvalProb, 0.4);
    assert.equal(rumorRes.approved, false);

    const scandalRes = evaluateRegulationLobby('lobby_cost_cap', regs, () => 0.15, { suspicion: 90 });
    assert.equal(scandalRes.approvalProb, 0.2);
    assert.equal(scandalRes.approved, true);
  });
});
