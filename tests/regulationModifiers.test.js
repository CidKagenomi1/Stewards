import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getSimulationModifiers,
  calculateLuxuryTax,
  calculateGrandPrixFinancials,
  evaluateRegulationTelemetry,
  evaluatePaddockReaction,
  buildTestSessionReport,
} from '../src/engine/regulationModifiers.js';
import { INITIAL_TEAMS } from '../src/store/initialState.js';

describe('getSimulationModifiers', () => {
  it('assigns higher driverWeight for Spec-Series and higher carWeight for Open Engineering', () => {
    const spec = getSimulationModifiers({}, { carDisparity: 'Spec-Series' }, 'Dry');
    const open = getSimulationModifiers({}, { carDisparity: 'Open Engineering' }, 'Dry');

    assert.equal(spec.driverWeight, 0.85);
    assert.equal(spec.carWeight, 0.15);
    assert.equal(open.driverWeight, 0.35);
    assert.equal(open.carWeight, 0.65);
  });

  it('computes BoP compression correctly for Success Ballast and Equalization', () => {
    const none = getSimulationModifiers({ balanceOfPerformance: 'Tanpa BoP (Kebebasan Murni)' }, {}, 'Dry');
    const ballast = getSimulationModifiers({ balanceOfPerformance: 'Success Ballast (+15kg per Menang)' }, {}, 'Dry');
    const eq = getSimulationModifiers({ balanceOfPerformance: 'Equalization Power/Weight AI' }, {}, 'Dry');

    assert.equal(none.bopCompression, 0);
    assert.equal(ballast.bopCompression, 0.25);
    assert.equal(eq.bopCompression, 0.45);
  });

  it('increases lapPaceMultiplier and incidentChance in Wet weather', () => {
    const dry = getSimulationModifiers({ scrutineeringStrictness: 'Strict' }, {}, 'Dry');
    const wet = getSimulationModifiers({ scrutineeringStrictness: 'Strict' }, {}, 'Wet');

    assert.ok(wet.lapPaceMultiplier > dry.lapPaceMultiplier);
    assert.ok(wet.incidentChance > dry.incidentChance);
  });

  it('scales mechanicalDnfChance with RPM limit and fan/TV multipliers with V10 & E-Fuel', () => {
    const eco = getSimulationModifiers(
      { rpmLimit: '12,000 RPM (Ekonomis & Tahan Banting)', engineFormula: 'Hybrid-Turbo V6 (1.6L)', fuelType: 'Standard Racing Fuel (102 RON)' },
      {},
      'Dry'
    );
    const wild = getSimulationModifiers(
      { rpmLimit: 'Tanpa Batas RPM (Unlimited Free RPM)', engineFormula: 'Naturally Aspirated V10 (3.0L)', fuelType: '100% Sustainable E-Fuel (Zero Net Fossil)' },
      {},
      'Dry'
    );

    assert.ok(wild.mechanicalDnfChance > eco.mechanicalDnfChance);
    assert.ok(wild.fanGrowthMultiplier > eco.fanGrowthMultiplier);
    assert.ok(wild.tvBonusMultiplier > eco.tvBonusMultiplier);
  });
});

describe('calculateLuxuryTax', () => {
  const sampleTeams = [
    { id: 't1', budget: 155_000_000 },
    { id: 't2', budget: 120_000_000 },
  ];

  it('returns 15% of over-cap budget rounded to $100k under Soft Cost Cap', () => {
    const tax = calculateLuxuryTax(
      { costCapModel: 'Soft Cost Cap + Luxury Tax (Fleksibel)', budgetCapMillions: 135 },
      sampleTeams
    );
    // Excess = 20,000,000 -> 15% = 3,000,000
    assert.equal(tax, 3_000_000);
  });

  it('returns 0 under Hard Cost Cap or Open Spending', () => {
    assert.equal(
      calculateLuxuryTax({ costCapModel: 'Hard Cost Cap (Ketat)', budgetCapMillions: 135 }, sampleTeams),
      0
    );
    assert.equal(
      calculateLuxuryTax({ costCapModel: 'Open Spending (Bebas Belanja Konglomerat)', budgetCapMillions: 135 }, sampleTeams),
      0
    );
  });
});

describe('controversial rules, telemetry & paddock reaction', () => {
  it('applies controversial cockpit, Fan Car, V12, and pit speed modifiers cleanly', () => {
    const base = getSimulationModifiers({}, {}, 'Dry');
    const wild = getSimulationModifiers(
      {
        engineFormula: 'Naturally Aspirated V12 Screamer (3.5L)',
        rpmLimit: '22,000 RPM (Ultra-Screamer)',
        exhaustRule: 'Open Exhaust (No Muffler)',
        aeroConcept: 'Fan Car / Active Suction Floor',
        minCarWeightKg: 600,
        manualGearboxRequired: true,
        cockpitManualOverride: true,
        radioCoachingBan: true,
        pitLaneSpeedLimitKmh: 100,
      },
      {},
      'Dry'
    );

    assert.ok(wild.driverWeight > base.driverWeight);
    assert.ok(wild.lapPaceMultiplier < base.lapPaceMultiplier);
    assert.ok(wild.tyreWearMultiplier > base.tyreWearMultiplier);
    assert.ok(wild.incidentChance > base.incidentChance);
    assert.ok(wild.mechanicalDnfChance > base.mechanicalDnfChance);
    assert.equal(wild.pitStopTimeDeltaSec, -2.5);
  });

  it('computes high acoustic dB, top speed, safetyAlert, and controversialFlags in telemetry', () => {
    const telemetry = evaluateRegulationTelemetry({
      engineFormula: 'Naturally Aspirated V12 Screamer (3.5L)',
      rpmLimit: '22,000 RPM (Ultra-Screamer)',
      exhaustRule: 'Open Exhaust (No Muffler)',
      fuelFlowLimitKgH: 0,
      aeroConcept: 'Fan Car / Active Suction Floor',
      aeroActiveWings: 'Active Aerodynamics Bebas (Depan & Belakang Dinamis)',
      minCarWeightKg: 600,
      manualGearboxRequired: true,
      cockpitManualOverride: true,
      radioCoachingBan: true,
      pitLaneSpeedLimitKmh: 100,
    });

    assert.ok(telemetry.acousticDb > 130);
    assert.ok(telemetry.topSpeedKmh >= 375);
    assert.ok(telemetry.corneringG >= 5.5);
    assert.ok(telemetry.controversialFlags.length >= 8);
    assert.ok(typeof telemetry.safetyAlert === 'string' && telemetry.safetyAlert.length > 0);
  });

  it('flags needsVeto on Open Spending + high budget and identifies grid winners/losers', () => {
    const reaction = evaluatePaddockReaction(
      {
        costCapModel: 'Open Spending (Bebas Belanja Konglomerat)',
        budgetCapMillions: 260,
        balanceOfPerformance: 'Tanpa BoP (Kebebasan Murni)',
        engineFormula: 'Naturally Aspirated V12 Screamer (3.5L)',
        aeroConcept: 'Fan Car / Active Suction Floor',
      },
      INITIAL_TEAMS
    );

    assert.equal(reaction.needsVeto, true);
    assert.ok(reaction.privateerApproval < 35);
    assert.equal(reaction.winners.length, 2);
    assert.equal(reaction.losers.length, 2);
  });

  it('scales telemetry and modifiers with custom engine displacement, W16/Rotary layouts, and Quad-Turbo', () => {
    const small = evaluateRegulationTelemetry({
      engineLayout: 'V6',
      engineAspiration: 'Single Turbo',
      engineDisplacementL: 1.6,
    });
    const monster = evaluateRegulationTelemetry({
      engineLayout: 'W16',
      engineAspiration: 'Quad-Turbo',
      engineDisplacementL: 5.5,
      fuelFlowLimitKgH: 0,
    });

    assert.ok(monster.topSpeedKmh > small.topSpeedKmh + 25);
    assert.ok(monster.acousticDb > small.acousticDb);
    assert.ok(monster.dnfRiskPct > small.dnfRiskPct);
    assert.ok(monster.controversialFlags.some((f) => f.id === 'w16_monster'));
    assert.ok(monster.controversialFlags.some((f) => f.id === 'quad_turbo'));
    assert.ok(monster.controversialFlags.some((f) => f.id === 'big_displacement'));
    assert.ok(typeof monster.safetyAlert === 'string' && monster.safetyAlert.length > 0);

    const rotaryMods = getSimulationModifiers({
      engineLayout: 'Rotary',
      engineAspiration: 'Naturally Aspirated',
      engineDisplacementL: 2.6,
    });
    const rotaryTel = evaluateRegulationTelemetry({
      engineLayout: 'Rotary',
      engineAspiration: 'Naturally Aspirated',
      engineDisplacementL: 2.6,
    });
    assert.ok(rotaryMods.fanGrowthMultiplier > 1.15);
    assert.ok(rotaryTel.controversialFlags.some((f) => f.id === 'rotary_wankel'));
  });

  it('wires safetyStandard, driverAggressionPenalty, and driverSuperlicenseThreshold into modifiers & telemetry', () => {
    const strict = getSimulationModifiers(
      {},
      {
        carDisparity: 'Medium',
        safetyStandard: 'FIA Grade 1 Halo & Titanium Cell',
        driverAggressionPenalty: 'Strict (Zero-Contact)',
        driverSuperlicenseThreshold: 50,
      },
      'Dry'
    );
    const wild = getSimulationModifiers(
      {},
      {
        carDisparity: 'Medium',
        safetyStandard: 'Classic Open Cockpit',
        driverAggressionPenalty: 'Lenient (Hard Racing)',
        driverSuperlicenseThreshold: 20,
      },
      'Dry'
    );

    assert.ok(wild.incidentChance > strict.incidentChance);
    assert.ok(wild.overtakeVariance > strict.overtakeVariance);
    assert.ok(wild.fanGrowthMultiplier > strict.fanGrowthMultiplier);

    const tel = evaluateRegulationTelemetry(
      { manualGearboxRequired: true },
      { carDisparity: 'Spec-Series', safetyStandard: 'Classic Open Cockpit' }
    );
    assert.ok(tel.controversialFlags.some((f) => f.id === 'open_cockpit'));
    assert.ok(typeof tel.safetyAlert === 'string' && tel.safetyAlert.length > 0);
    assert.equal(tel.driverWeightPct + tel.carWeightPct, 100);
    assert.ok(tel.driverWeightPct >= 90);
  });
});

describe('calculateGrandPrixFinancials', () => {
  it('synchronizes GP revenue and operating expenses with regulations, grid teams, fans, reputation, and Red Flag tiers', () => {
    const base = calculateGrandPrixFinancials({
      regulations: {
        costCapModel: 'Soft Cost Cap + Luxury Tax (Fleksibel)',
        budgetCapMillions: 135,
        scrutineeringStrictness: 'Strict',
      },
      characteristics: { safetyStandard: 'FIA Grade 1 Halo & Titanium Cell' },
      teams: INITIAL_TEAMS,
      fans: 2_450_000,
      reputation: 82,
      raceExcitement: 78,
    });

    const highSpec = calculateGrandPrixFinancials({
      regulations: {
        engineFormula: 'Naturally Aspirated V12 Screamer (3.5L)',
        fuelType: '100% Sustainable E-Fuel (Zero Net Fossil)',
        costCapModel: 'Soft Cost Cap + Luxury Tax (Fleksibel)',
        budgetCapMillions: 120,
        scrutineeringStrictness: 'Hyper-Strict',
      },
      characteristics: { safetyStandard: 'FIA Grade 1 Halo & Titanium Cell' },
      teams: INITIAL_TEAMS,
      fans: 5_000_000,
      reputation: 95,
      raceExcitement: 90,
    });

    assert.equal(base.activeTeamsCount, 10);
    assert.equal(base.franchiseFee, 3_000_000);
    assert.ok(highSpec.tvBonus > base.tvBonus);
    assert.ok(highSpec.ticketGate > base.ticketGate);
    assert.ok(highSpec.luxuryTax > base.luxuryTax);
    assert.ok(highSpec.stewardsCost > base.stewardsCost);

    const aborted = calculateGrandPrixFinancials({
      regulations: {},
      characteristics: {},
      teams: INITIAL_TEAMS,
      rfRule: { tier: 'aborted_under_25', refundPenalty: 1_500_000 },
    });
    assert.equal(aborted.grossRevenue, 0);
    assert.equal(aborted.refundPenalty, 1_500_000);
    assert.ok(aborted.netProfit < 0);
  });
});

describe('buildTestSessionReport', () => {
  it('summarizes regulation impact and diagnoses gaps for the slowest 10 drivers', () => {
    const activeTeams = INITIAL_TEAMS.filter((t) => t.licenseActive);
    const allDrivers = activeTeams.flatMap((team) =>
      team.drivers.map((d) => ({
        ...d,
        teamId: team.id,
        teamName: team.name,
        teamColor: team.color,
      }))
    );
    const classification = allDrivers.map((d, idx) => ({
      position: idx + 1,
      driverId: d.id,
      name: d.name,
      teamId: d.teamId,
      teamName: d.teamName,
      teamColor: d.teamColor,
      gapToLeader: idx * 1.8,
      bestLapTimeSec: 80 + idx * 0.25,
      pitStops: 1,
      dnf: false,
      dnfReason: '',
    }));

    const report = buildTestSessionReport({
      drivers: allDrivers,
      classification,
      teams: activeTeams,
      regulations: { engineFormula: 'V10 Scream (3.0L)' },
      characteristics: { carDisparity: 'Medium' },
      trackCondition: 'Dry',
      totalLaps: 12,
    });

    assert.equal(report.slowestTen.length, 10);
    assert.equal(report.slowestTen[0].position, 11);
    assert.equal(report.slowestTen[9].position, 20);
    assert.ok(report.slowestTen[9].weakestSpec.label.length > 0);
    assert.ok(report.slowestTen[9].gapDiagnosis.length > 0);
    assert.ok(report.regulationSummary.highlights.length >= 4);
    assert.ok(report.topBottlenecks.length > 0);
  });
});
