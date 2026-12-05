import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getSimulationModifiers, calculateLuxuryTax } from '../src/engine/regulationModifiers.js';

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
