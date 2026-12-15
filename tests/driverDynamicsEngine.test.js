import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEffectiveDriverStats,
  rollDriverMicroIncident,
  evaluatePostRaceDriverDynamics,
  applyUpgradeAdaptationToDrivers,
} from '../src/engine/driverDynamicsEngine.js';

describe('driverDynamicsEngine', () => {
  it('allows an in-form lower-skill driver to beat a fatigued, slumping high-skill driver in effective skill', () => {
    const underdog = {
      id: 'd_under',
      name: 'Underdog',
      skill: 83,
      form: 5,
      morale: 92,
      fatigue: 10,
      trait: 'Clutch',
      trackAffinities: { street: 2.5 },
    };
    const favorite = {
      id: 'd_fav',
      name: 'Favorite',
      skill: 91,
      form: -4,
      morale: 42,
      fatigue: 85,
      adaptationPenalty: 2.5,
      trait: 'Hothead',
      trackAffinities: { street: -1.5 },
    };

    const streetCircuit = { name: 'Monaco Street Circuit', type: 'Street' };
    const underdogStats = computeEffectiveDriverStats(underdog, {
      sessionType: 'race',
      circuit: streetCircuit,
      isHighPressure: true,
      isLateRace: true,
    });
    const favoriteStats = computeEffectiveDriverStats(favorite, {
      sessionType: 'race',
      circuit: streetCircuit,
      isHighPressure: true,
      isLateRace: true,
    });

    assert.ok(
      underdogStats.effectiveSkill > favoriteStats.effectiveSkill,
      `Expected underdog (${underdogStats.effectiveSkill}) > favorite (${favoriteStats.effectiveSkill})`
    );
  });

  it('applies Wet bonus for Rain Master and Qualifying boost for Qualifier', () => {
    const rainDriver = { skill: 84, wetSkill: 86, trait: 'Rain Master' };
    const qualiDriver = { skill: 84, consistency: 85, trait: 'Qualifier' };

    const wetStats = computeEffectiveDriverStats(rainDriver, {
      sessionType: 'race',
      trackCondition: 'Wet',
    });
    const qualiStats = computeEffectiveDriverStats(qualiDriver, {
      sessionType: 'qualifying',
      trackCondition: 'Dry',
    });
    const raceStats = computeEffectiveDriverStats(qualiDriver, {
      sessionType: 'race',
      trackCondition: 'Dry',
    });

    assert.equal(wetStats.effectiveWetSkill, 91);
    assert.ok(qualiStats.effectiveSkill > raceStats.effectiveSkill);
  });

  it('rolls micro-incidents on green laps when rng triggers and skips under Safety Car', () => {
    const driver = { skill: 80, consistency: 72, trait: 'Hothead' };
    const eff = computeEffectiveDriverStats(driver, { isHighPressure: true });

    const scRoll = rollDriverMicroIncident(driver, eff, { isGreen: false }, () => 0.0001);
    assert.equal(scRoll, null);

    const greenRoll = rollDriverMicroIncident(
      driver,
      eff,
      { isGreen: true, pushMode: 'push' },
      () => 0.0001
    );
    assert.ok(greenRoll !== null);
    assert.ok(greenRoll.timeLossSec > 0);
  });

  it('evolves driver trait through training/academy and shifts to Frustrated on low morale', () => {
    let youngHothead = {
      id: 'd_young',
      name: 'Junior Talent',
      age: 20,
      skill: 78,
      pace: 80,
      consistency: 75,
      morale: 80,
      trait: 'Hothead',
      isAcademyLoan: true,
      academyFocus: 'mental_discipline',
      traitProgress: { targetTrait: 'Calm', points: 85 },
      xpPool: { consistency: 80 },
    };

    const res = evaluatePostRaceDriverDynamics({
      driver: youngHothead,
      racePosition: 5,
      gridPosition: 10,
      teammatePosition: 8,
      teammateTrait: 'Veteran',
      isAcademyDriver: true,
      rng: () => 0.5,
    });

    assert.equal(res.updatedDriver.trait, 'Aggressive');
    assert.ok(res.updatedDriver.form > 0);
    assert.ok(res.updatedDriver.consistency > 75);
    assert.ok(res.events.some((e) => e.type === 'trait_shift'));

    const frustratedRes = evaluatePostRaceDriverDynamics({
      driver: { id: 'd_low', name: 'Unhappy', morale: 30, trait: 'Calm', trainingProgram: 'tyre_endurance' },
      racePosition: 18,
      dnf: true,
      teamOrderGiven: 'give_way',
      rng: () => 0.1,
    });
    assert.equal(frustratedRes.updatedDriver.trait, 'Frustrated');
  });

  it('applies higher upgrade adaptation penalty to low-adaptability drivers', () => {
    const drivers = [
      { id: 'd1', adaptability: 92, trait: 'Analytical' },
      { id: 'd2', adaptability: 70, trait: 'Hothead' },
    ];
    const updated = applyUpgradeAdaptationToDrivers(drivers, 2);
    assert.ok(updated[1].adaptationPenalty > updated[0].adaptationPenalty);
  });
});
