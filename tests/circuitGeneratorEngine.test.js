import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import worldCircuitsData from '../src/data/worldCircuits.json' with { type: 'json' };
import circuitExpansionPool from '../src/data/circuitExpansionPool.json' with { type: 'json' };
import {
  getAvailableExpansionCircuits,
  rollRandomCircuitProposal,
} from '../src/engine/circuitGeneratorEngine.js';

describe('circuitGeneratorEngine', () => {
  it('provides 51 unique real-life expansion circuits (including Grade 2 & planned venues) with zero ID overlap against worldCircuits', () => {
    assert.equal(circuitExpansionPool.length, 51);
    const poolIds = new Set(circuitExpansionPool.map((c) => c.id));
    assert.equal(poolIds.size, 51);

    worldCircuitsData.forEach((c) => {
      assert.equal(c.grade, 'FIA Grade 1', `Expected base circuit ${c.id} to be FIA Grade 1`);
    });

    const baseIds = new Set(worldCircuitsData.map((c) => c.id));
    circuitExpansionPool.forEach((c) => {
      assert.equal(baseIds.has(c.id), false, `Duplicate ID across base & pool: ${c.id}`);
      assert.ok(Array.isArray(c.layouts) && c.layouts.length >= 1);
      assert.ok(typeof c.baseCostMillions === 'number' && c.baseCostMillions > 0);
      assert.ok(['Revitalisasi', 'Ekspansi', 'Rekonstruksi'].includes(c.projectType));
    });

    assert.ok(poolIds.has('mandalika'));
    assert.ok(poolIds.has('hockenheim'));
    assert.ok(poolIds.has('istanbulpark'));
    assert.ok(poolIds.has('lemans'));
    assert.ok(poolIds.has('bathurst'));
    assert.ok(poolIds.has('kyalami'));
    assert.ok(poolIds.has('qiddiya'));
    assert.ok(poolIds.has('madring'));
    assert.ok(poolIds.has('bintan_green'));
    assert.ok(poolIds.has('kigali_bugesera'));
  });

  it('filters out owned circuits and supports category/region filtering', () => {
    const owned = [...worldCircuitsData, { id: 'mandalika' }];
    const available = getAvailableExpansionCircuits(circuitExpansionPool, owned);
    assert.equal(available.length, 50);
    assert.equal(available.some((c) => c.id === 'mandalika'), false);

    const plannedProjects = getAvailableExpansionCircuits(circuitExpansionPool, worldCircuitsData, {
      category: 'Proyek & Rencana Baru',
    });
    assert.equal(plannedProjects.length, 12);

    const asiaClassic = getAvailableExpansionCircuits(circuitExpansionPool, worldCircuitsData, {
      category: 'Eks-F1 Klasik',
      region: 'Asia-Pacific',
    });
    assert.ok(asiaClassic.length >= 2);
    asiaClassic.forEach((c) => {
      assert.equal(c.eraStatus, 'Eks-F1 Klasik');
      assert.equal(c.region, 'Asia-Pacific');
    });
  });

  it('rolls a proposal with exact itemized billing sum and returns null when pool is exhausted', () => {
    const rolled = rollRandomCircuitProposal(circuitExpansionPool, worldCircuitsData, {
      rng: () => 0.25,
    });

    assert.ok(rolled);
    assert.ok(rolled.circuit);
    const p = rolled.proposal;
    assert.equal(
      p.resurfacingAndSafetyCost + p.paddockAndPitCost + p.fiaHomologationFee,
      p.totalCost
    );
    assert.ok(p.totalCost >= 5_000_000);
    assert.ok(p.reputationBonus >= 2);
    assert.ok(p.fanHypeBonus >= 30_000);

    const exhausted = rollRandomCircuitProposal(circuitExpansionPool, [
      ...worldCircuitsData,
      ...circuitExpansionPool,
    ]);
    assert.equal(exhausted, null);
  });
});
