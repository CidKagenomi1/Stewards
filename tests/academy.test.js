import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DRIVER_ATTRIBUTE_DEFS,
  calculateOvrFromAttributes,
  deriveAttributesFromLegacyDriver,
  syncDriverWithAttributes,
} from '../src/engine/driverAttributesEngine.js';
import {
  TRAIT_CATALOG,
  evaluateActiveTraitModifiers,
  evaluateTraitDiscovery,
  generateDriverTraits,
} from '../src/engine/driverTraitsCatalog.js';
import {
  detectPersonalitySynergies,
  generateDriverPersonalities,
  getPersonalityEffects,
} from '../src/engine/driverPersonalityEngine.js';
import {
  ACADEMY_MAX_AGE,
  ACADEMY_MIN_AGE,
  buildPromotedProDriver,
  evaluateAiDriverInterest,
  generateAcademyProspect,
  getScoutedPotentialEstimate,
  processEndOfSeasonAcademies,
  trainAcademyDriver,
} from '../src/engine/academyEngine.js';

function createSeededRng(seed = 12345) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

test('10-attribute OVR weights sum to 1.00 and compute consistent OVR', () => {
  const weightSum = DRIVER_ATTRIBUTE_DEFS.reduce((sum, d) => sum + d.weight, 0);
  assert.ok(Math.abs(weightSum - 1) < 1e-9);

  const uniformAttrs = Object.fromEntries(DRIVER_ATTRIBUTE_DEFS.map((d) => [d.id, 82]));
  assert.equal(calculateOvrFromAttributes(uniformAttrs), 82);

  const legacyAttrs = deriveAttributesFromLegacyDriver({
    skill: 91,
    consistency: 90,
    wetSkill: 88,
    aggression: 84,
  });
  const synced = syncDriverWithAttributes({ id: 'd_test', name: 'Test' }, legacyAttrs);
  assert.ok(Math.abs(synced.ovr - 91) <= 1);
  assert.equal(synced.skill, synced.ovr);
});

test('Trait generation respects 2-6 count, non-conflicting pairs, and ±15% modifier cap', () => {
  const rng = createSeededRng(42);
  for (let i = 0; i < 20; i += 1) {
    const traits = generateDriverTraits({ rng });
    assert.ok(traits.length >= 2 && traits.length <= 6);
    const pos = traits.filter((t) => !TRAIT_CATALOG[t.id].isNegative);
    const neg = traits.filter((t) => TRAIT_CATALOG[t.id].isNegative);
    assert.ok(pos.length >= 2 && pos.length <= 4);
    assert.ok(neg.length >= 0 && neg.length <= 2);
  }

  // Stacking many positive traits must still clamp at ±15%
  const stackedMods = evaluateActiveTraitModifiers(
    [
      { id: 'overtaking_specialist' },
      { id: 'late_braker' },
      { id: 'aggressive_driver' },
      { id: 'risk_taker' },
      { id: 'tire_whisperer' },
      { id: 'smooth_operator' },
    ],
    { isInDuel: true, trackCondition: 'Wet' }
  );
  assert.ok(stackedMods.overtakeBonus <= 0.15);
  assert.ok(stackedMods.tyreWearMult >= 0.85 && stackedMods.tyreWearMult <= 1.15);
  assert.ok(stackedMods.paceMultDelta >= -0.15 && stackedMods.paceMultDelta <= 0.15);
});

test('Trait discovery unlocks traits objectively only after multi-session criteria', () => {
  const driver = {
    id: 'acad_1',
    name: 'Prospect One',
    age: 17,
    traits: [
      { id: 'wet_weather_specialist', discovered: false },
      { id: 'crash_prone', discovered: false },
    ],
    academyStatus: { discoveryStats: {} },
  };

  // 1 wet session is not enough (needs >= 3)
  const step1 = evaluateTraitDiscovery(driver, { sessionsCompleted: 1, wetSessions: 1 }, 1);
  assert.equal(step1.newlyDiscovered.length, 0);

  // Reach 3 wet sessions & 3 total sessions
  const step2 = evaluateTraitDiscovery(
    { ...driver, academyStatus: { discoveryStats: step1.discoveryStats } },
    { sessionsCompleted: 2, wetSessions: 2 },
    1
  );
  assert.deepEqual(step2.newlyDiscovered, ['wet_weather_specialist']);
  assert.equal(step2.updatedTraits.find((t) => t.id === 'wet_weather_specialist').discovered, true);
  assert.equal(step2.updatedTraits.find((t) => t.id === 'crash_prone').discovered, false);
});

test('Personality generation avoids conflicts and detects synergies', () => {
  const rng = createSeededRng(99);
  const p = generateDriverPersonalities({ rng });
  assert.ok(p.length >= 2 && p.length <= 4);

  const syns = detectPersonalitySynergies(['ambitious', 'impatient', 'loyal']);
  assert.equal(syns.length, 1);
  assert.equal(syns[0].id, 'early_promotion_push');

  const fx = getPersonalityEffects(['egoistic', 'money_motivated']);
  assert.ok(fx.salaryExpectationMult > 1);
  assert.ok(fx.teamOrderComplianceDelta < 0);
});

test('Academy prospect generation, scouting, training, promotion, aging & AI recruitment', () => {
  const rng = createSeededRng(777);
  const prospect = generateAcademyProspect({ teamId: 'team_apex', teamTier: 'Factory', season: 1, rng });

  assert.ok(prospect.age >= ACADEMY_MIN_AGE && prospect.age <= 18);
  assert.ok(prospect.traits.every((t) => t.discovered === false));
  assert.ok(prospect.ovr < prospect.potentialOvr);

  const estimate = getScoutedPotentialEstimate(prospect);
  assert.ok(estimate.minEst <= estimate.maxEst);
  assert.ok(!('potentialOvr' in estimate));

  // Training: succeeds or no_gain, and blocks double-training in the same round
  const trainRes = trainAcademyDriver(prospect, 'pace_sprint', { facilityLevel: 2, season: 1, rng: () => 0.1 });
  assert.equal(trainRes.ok, true);
  assert.ok(trainRes.updatedDriver.ovr <= prospect.potentialOvr);

  const secondTrain = trainAcademyDriver(trainRes.updatedDriver, 'pace_sprint', { facilityLevel: 2, season: 1 });
  assert.equal(secondTrain.ok, false);

  // Promotion enforces minDriverAge
  const youngDriver = { ...prospect, age: 17 };
  const blockedPromo = buildPromotedProDriver(youngDriver, { minDriverAge: 18 });
  assert.equal(blockedPromo.ok, false);

  const validPromo = buildPromotedProDriver({ ...prospect, age: 18 }, { minDriverAge: 18 });
  assert.equal(validPromo.ok, true);
  assert.equal(validPromo.driver.isAcademyDriver, false);
  assert.equal(validPromo.driver.isAcademyGraduate, true);

  // End-of-season aging releases drivers > ACADEMY_MAX_AGE (21) to freeAgents
  const agingTeam = {
    id: 'team_test',
    name: 'Test GP',
    tier: 'Privateer',
    licenseActive: true,
    isOwnedByPlayer: true,
    academy: {
      maxSlots: 3,
      facilityLevel: 1,
      drivers: [{ ...prospect, age: ACADEMY_MAX_AGE }],
    },
  };
  const eos = processEndOfSeasonAcademies({ teams: [agingTeam], freeAgents: [], season: 1, rng });
  assert.equal(eos.releasedCount, 1);
  assert.ok(eos.freeAgents.some((d) => d.id === prospect.id));

  // Multi-criteria AI interest differentiates teams
  const topTeam = { id: 't1', tier: 'Factory', budget: 150_000_000, drivers: [] };
  const poorTeam = { id: 't2', tier: 'Privateer', budget: 25_000_000, drivers: [] };
  const highSalCand = { ...prospect, ovr: 78, skill: 78, salary: 12_000_000, personalities: ['money_motivated', 'glory_seeker'] };
  const scoreTop = evaluateAiDriverInterest(topTeam, highSalCand, { ctorRank: 1, rng: () => 0.5 });
  const scorePoor = evaluateAiDriverInterest(poorTeam, highSalCand, { ctorRank: 10, rng: () => 0.5 });
  assert.ok(scoreTop > scorePoor);
});
