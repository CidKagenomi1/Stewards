import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_TEAMS, INITIAL_REGULATIONS } from '../src/store/initialState.js';
import { createCarDesignFromPerformance, evaluateCarDesign } from '../src/engine/rdDesignEngine.js';
import { formatPreciseLapTime } from '../src/utils/formatters.js';
import { calculateRaceClassificationPoints } from '../src/engine/championshipEngine.js';
import {
  MIN_TEAM_HOLD_RACES,
  getTeamResaleInfo,
  getRedFlagFinishRule,
  advanceDynamicWeather,
  getTyreCompoundPaceDelta,
  shouldDriverPit,
  simulateRaceLap,
  getGridHeatModifier,
  debrisPctToHazardLevel,
  getTrackGripPct,
  formatRedFlagRestartGrid,
  isRepairableUnderRedFlag,
} from '../src/engine/raceSimulationEngine.js';

function createTestGrid() {
  const grid = [];
  let pos = 1;
  INITIAL_TEAMS.forEach((team) => {
    team.drivers.forEach((drv) => {
      const gap = Number(((pos - 1) * 0.85).toFixed(2));
      grid.push({
        id: drv.id,
        name: drv.name,
        nationality: drv.nationality,
        skill: drv.skill,
        reliability: team.performance.reliability,
        teamId: team.id,
        teamName: team.name,
        teamColor: team.color,
        pace: 94 - pos * 1.1,
        bestLapScore: 94 - pos * 1.1,
        position: pos,
        gapToLeader: gap,
        intervalSeconds: pos === 1 ? 0 : 0.85,
        totalRaceTimeSec: gap,
        lastLapTimeSec: null,
        bestLapTimeSec: null,
        pitStops: 0,
        justPitted: false,
        tyre: 'Soft',
        tyreWear: 100,
        penaltySeconds: 0,
        dnf: false,
        dnfReason: '',
      });
      pos += 1;
    });
  });
  return grid;
}

describe('raceSimulationEngine (G2 & G3)', () => {
  it('formats precise lap times into M:SS.cc', () => {
    assert.equal(formatPreciseLapTime(72.45), '1:12.45');
    assert.equal(formatPreciseLapTime(64.08), '1:04.08');
    assert.equal(formatPreciseLapTime(null), '-');
  });

  it('enforces 3-race hold cooldown and fair resale valuation on player teams (G3 anti-flip)', () => {
    const solaris = INITIAL_TEAMS.find((t) => t.id === 'team_solaris');
    const ownedJustBought = { ...solaris, isOwnedByPlayer: true, purchasedAtRace: 2 };

    const lockedInfo = getTeamResaleInfo(ownedJustBought, 2, []);
    assert.equal(lockedInfo.canSell, false);
    assert.equal(lockedInfo.cooldownRemaining, MIN_TEAM_HOLD_RACES);
    assert.ok(lockedInfo.resalePrice < ownedJustBought.valuation);

    const unlockedAfter3 = getTeamResaleInfo(ownedJustBought, 5, [
      { teamId: solaris.id, points: 45 },
    ]);
    assert.equal(unlockedAfter3.canSell, true);
    assert.equal(unlockedAfter3.cooldownRemaining, 0);
    assert.equal(unlockedAfter3.standingBonusPct, 8);
    assert.equal(unlockedAfter3.resalePrice, solaris.valuation); // 0.92 + 0.08 = 1.00
  });

  it('evaluates Red Flag finish distance tiers (<25%, 25-49%, >=50%)', () => {
    const under25 = getRedFlagFinishRule(2, 15);
    assert.equal(under25.tier, 'aborted_under_25');
    assert.equal(under25.pointsMultiplier, 0);
    assert.equal(under25.refundPenalty, 1_500_000);

    const half = getRedFlagFinishRule(5, 15);
    assert.equal(half.tier, 'half_distance');
    assert.equal(half.pointsMultiplier, 0.5);
    assert.equal(half.allowFastestLapBonus, false);

    const full = getRedFlagFinishRule(8, 15);
    assert.equal(full.tier, 'full_distance');
    assert.equal(full.pointsMultiplier, 1);
    assert.equal(full.allowFastestLapBonus, true);
  });

  it('transitions Dynamic weather reliably and penalizes mismatched tyre compounds (G2)', () => {
    const stableDry = advanceDynamicWeather('Dry', 'Dry', 5, 15, () => 0.01);
    assert.equal(stableDry.trackCondition, 'Dry');
    assert.equal(stableDry.changed, false);

    const toDamp = advanceDynamicWeather('Dynamic', 'Dry', 4, 15, () => 0.1);
    assert.equal(toDamp.trackCondition, 'Damp');
    assert.equal(toDamp.changed, true);

    const toWet = advanceDynamicWeather('Dynamic', 'Damp', 5, 15, () => 0.2);
    assert.equal(toWet.trackCondition, 'Wet');
    assert.equal(toWet.changed, true);

    assert.ok(getTyreCompoundPaceDelta('Soft', 'Wet') > getTyreCompoundPaceDelta('Wet', 'Wet'));
    assert.ok(getTyreCompoundPaceDelta('Wet', 'Dry') > getTyreCompoundPaceDelta('Medium', 'Dry'));
  });

  it('triggers AI pit stops on wet transition or critical tyre wear & enforces 2-compound rule', () => {
    const slickDriver = { id: 'd1', tyre: 'Soft', tyreWear: 80, pitStops: 0 };
    const wetDecision = shouldDriverPit(slickDriver, {
      lap: 5,
      totalLaps: 15,
      trackCondition: 'Wet',
      safetyCar: 'Green Flag',
      regulations: INITIAL_REGULATIONS,
    });
    assert.equal(wetDecision.shouldPit, true);
    assert.equal(wetDecision.nextTyre, 'Wet');

    const wornDriver = { id: 'd2', tyre: 'Soft', tyreWear: 26, pitStops: 0 };
    const dryWearDecision = shouldDriverPit(wornDriver, {
      lap: 6,
      totalLaps: 15,
      trackCondition: 'Dry',
      safetyCar: 'Green Flag',
      regulations: INITIAL_REGULATIONS,
    });
    assert.equal(dryWearDecision.shouldPit, true);
    assert.notEqual(dryWearDecision.nextTyre, 'Soft'); // Mandatory second compound
  });

  it('accumulates cumulative race time, ranks cleanly, and triggers G3 hazard / SC excitement penalties', () => {
    const grid = createTestGrid();
    // Put lead driver into pit threshold to verify pit loss drops them realistically without teleporting randomly
    grid[0].tyreWear = 22;

    const lapStep = simulateRaceLap({
      drivers: grid,
      lap: 4,
      totalLaps: 15,
      baseLapDuration: 74,
      trackCondition: 'Dry',
      safetyCar: 'Green Flag',
      mods: {
        lapPaceMultiplier: 1,
        tyreWearMultiplier: 1,
        overtakeVariance: 4,
        mechanicalDnfChance: 0,
      },
      regulations: INITIAL_REGULATIONS,
      trackHazardLevel: 2,
      unnecessaryNeutralizationLaps: 0,
      raceExcitement: 80,
      rng: () => 0.1, // Triggers secondary debris crash when trackHazardLevel === 2
    });

    assert.equal(lapStep.pitEvents.length, 1);
    assert.ok(lapStep.hazardEvent !== null);
    assert.equal(lapStep.nextHazardLevel, 0);
    assert.equal(lapStep.integrityDelta, -5);

    const pittedDriver = lapStep.drivers.find((d) => d.id === grid[0].id);
    assert.equal(pittedDriver.pitStops, 1);
    assert.equal(pittedDriver.justPitted, true);
    assert.equal(pittedDriver.tyreWear, 100);
    assert.ok(pittedDriver.totalRaceTimeSec > 90); // Base lap + 21.5s pit loss

    // Now deploy unnecessary Safety Car on clean dry track -> drains race excitement
    const scStep = simulateRaceLap({
      drivers: lapStep.drivers,
      lap: 5,
      totalLaps: 15,
      baseLapDuration: 74,
      trackCondition: 'Dry',
      safetyCar: 'Safety Car',
      mods: { lapPaceMultiplier: 1, tyreWearMultiplier: 1, overtakeVariance: 4, mechanicalDnfChance: 0 },
      regulations: INITIAL_REGULATIONS,
      trackHazardLevel: 0,
      unnecessaryNeutralizationLaps: 0,
      raceExcitement: 80,
      rng: () => 0.5,
    });
    assert.equal(scStep.nextUnnecessaryNeutralizationLaps, 1);
    assert.equal(scStep.nextRaceExcitement, 72);
  });

  it('prefers lowest bestLapTimeSec and supports Red Flag scaled classification points', () => {
    const grid = createTestGrid();
    grid[0].bestLapTimeSec = 73.5;
    grid[2].bestLapTimeSec = 71.2; // P3 holds clean fastest lap

    const halfPoints = calculateRaceClassificationPoints(grid, INITIAL_REGULATIONS, {
      pointsMultiplier: 0.5,
      allowFastestLapBonus: false,
    });
    assert.equal(halfPoints.fastestLap?.driverId, grid[2].id);
    assert.equal(halfPoints.fastestLap?.bestLapTimeSec, 71.2);
    assert.equal(halfPoints.fastestLap?.bonusAwarded, false);
    assert.equal(halfPoints.classification[0].totalPoints, 13); // round(25 * 0.5)
    assert.equal(halfPoints.classification[2].totalPoints, 8); // round(15 * 0.5), no FL bonus

    const zeroPoints = calculateRaceClassificationPoints(grid, INITIAL_REGULATIONS, {
      pointsMultiplier: 0,
      allowFastestLapBonus: false,
    });
    assert.equal(zeroPoints.classification[0].totalPoints, 0);
  });

  it('simulates full active 20-driver grid cleanly and reports mechanicalDnfs with varied reasons', () => {
    const grid = createTestGrid();
    assert.equal(grid.length, 20);

    const step = simulateRaceLap({
      drivers: grid,
      lap: 3,
      totalLaps: 15,
      baseLapDuration: 74,
      trackCondition: 'Dry',
      safetyCar: 'Green Flag',
      mods: {
        lapPaceMultiplier: 1,
        tyreWearMultiplier: 1,
        overtakeVariance: 6.5,
        mechanicalDnfChance: 0.95,
      },
      regulations: INITIAL_REGULATIONS,
      trackHazardLevel: 0,
      unnecessaryNeutralizationLaps: 0,
      raceExcitement: 78,
      rng: () => 0.05,
    });

    assert.equal(step.drivers.length, 20);
    assert.ok(step.mechanicalDnfs.length >= 1);
    assert.ok(typeof step.mechanicalDnfs[0].reason === 'string' && step.mechanicalDnfs[0].reason.length > 0);
  });

  it('scales grid heat intensity higher when fewer teams (10 vs 11 vs 12) are active', () => {
    const heat10 = getGridHeatModifier(10);
    const heat11 = getGridHeatModifier(11);
    const heat12 = getGridHeatModifier(12);

    assert.equal(heat10.level, 'super_hot');
    assert.equal(heat11.level, 'hot');
    assert.equal(heat12.level, 'standard');
    assert.ok(heat10.incidentBonus > heat11.incidentBonus);
    assert.ok(heat11.incidentBonus > heat12.incidentBonus);
    assert.ok(heat10.overtakeVarianceBonus > heat11.overtakeVarianceBonus);
    assert.ok(heat11.overtakeVarianceBonus > heat12.overtakeVarianceBonus);
    assert.ok(heat10.excitementBonus > heat11.excitementBonus);
    assert.ok(heat11.excitementBonus > heat12.excitementBonus);
  });

  it('tracks percentage rain, standing water, debris hazard, and track grip realistically', () => {
    assert.equal(debrisPctToHazardLevel(10), 0);
    assert.equal(debrisPctToHazardLevel(30), 1);
    assert.equal(debrisPctToHazardLevel(60), 2);
    assert.equal(debrisPctToHazardLevel(85), 3);

    const dryGrip = getTrackGripPct({ lap: 40, totalLaps: 53, trackWetnessPct: 0, debrisPct: 0 });
    const wetGrip = getTrackGripPct({ lap: 40, totalLaps: 53, trackWetnessPct: 85, debrisPct: 40 });
    assert.ok(dryGrip >= 90);
    assert.ok(wetGrip < 55);

    const wetStep = advanceDynamicWeather('Wet', 'Wet', 10, 53, () => 0.5, {
      rainIntensityPct: 80,
      trackWetnessPct: 82,
    });
    assert.equal(wetStep.trackCondition, 'Wet');
    assert.ok(wetStep.rainIntensityPct >= 62 && wetStep.rainIntensityPct <= 95);
    assert.ok(wetStep.trackWetnessPct >= 68 && wetStep.trackWetnessPct <= 96);

    const grid = createTestGrid();
    const scClearStep = simulateRaceLap({
      drivers: grid,
      lap: 12,
      totalLaps: 53,
      baseLapDuration: 74,
      trackCondition: 'Wet',
      safetyCar: 'Safety Car',
      mods: { lapPaceMultiplier: 1.08, tyreWearMultiplier: 1, overtakeVariance: 4, mechanicalDnfChance: 0 },
      regulations: INITIAL_REGULATIONS,
      debrisPct: 60,
      debrisSector: 2,
      trackWetnessPct: 82,
      rainIntensityPct: 80,
      sessionMode: 'season',
      rng: () => 0.5,
    });
    assert.equal(scClearStep.nextDebrisPct, 0);
    assert.equal(scClearStep.nextDebrisSector, null);
    assert.equal(scClearStep.nextHazardLevel, 0);
    assert.ok(scClearStep.nextTrackGripPct < 60);
  });

  it('lines up running cars tightly on fresh tyres for Red Flag Standing & Rolling restarts while preserving penalties and DNFs', () => {
    const sample = [
      { id: 'd1', name: 'A', position: 1, totalRaceTimeSec: 1200, penaltySeconds: 0, tyre: 'Hard', tyreWear: 35, dnf: false },
      { id: 'd2', name: 'B', position: 2, totalRaceTimeSec: 1218, penaltySeconds: 0, tyre: 'Hard', tyreWear: 40, dnf: false },
      { id: 'd3', name: 'C', position: 3, totalRaceTimeSec: 1222, penaltySeconds: 5, tyre: 'Soft', tyreWear: 22, dnf: false },
      { id: 'd4', name: 'D', position: 4, totalRaceTimeSec: 1230, penaltySeconds: 0, tyre: 'Medium', tyreWear: 55, dnf: true, dnfReason: 'Heavy Crash' },
    ];

    const standing = formatRedFlagRestartGrid(sample, {
      restartFlag: 'Green Flag',
      trackCondition: 'Dry',
      lapsRemaining: 6,
    });
    assert.equal(standing[0].position, 1);
    assert.equal(standing[0].gapToLeader, 0);
    assert.equal(standing[1].position, 2);
    assert.equal(standing[1].gapToLeader, 0.35);
    assert.equal(standing[1].intervalSeconds, 0.35);
    assert.equal(standing[2].position, 3);
    assert.equal(standing[2].gapToLeader, 0.7);
    // Effective time (totalRaceTimeSec + penaltySeconds) must preserve P3's 0.7s gap behind leader
    assert.equal(Number((standing[2].totalRaceTimeSec + standing[2].penaltySeconds).toFixed(2)), 1200.7);
    assert.equal(standing[0].tyre, 'Soft');
    assert.equal(standing[0].tyreWear, 100);
    assert.equal(standing[3].dnf, true);

    const rollingWet = formatRedFlagRestartGrid(sample, {
      restartFlag: 'Safety Car',
      trackCondition: 'Wet',
      lapsRemaining: 20,
    });
    assert.equal(rollingWet[1].gapToLeader, 0.45);
    assert.equal(rollingWet[2].gapToLeader, 0.9);
    assert.equal(rollingWet[0].tyre, 'Wet');
    assert.equal(rollingWet[0].tyreWear, 100);
  });

  it('applies Pit Wall paceMode, regulation-gated ERS, manual pitRequest, and Team Order swap in simulateRaceLap', () => {
    const baseCars = [
      {
        id: 'd_push',
        name: 'Push Car',
        teamId: 'team_player',
        teamName: 'Player GP',
        teamColor: '#ef4444',
        position: 1,
        pace: 90,
        wetSkill: 85,
        reliability: 99,
        tyre: 'Medium',
        tyreWear: 90,
        pitStops: 0,
        totalRaceTimeSec: 100,
        penaltySeconds: 0,
        dnf: false,
        paceMode: 'push',
        ersMode: 'deploy',
        ersCharge: 80,
      },
      {
        id: 'd_conserve',
        name: 'Conserve Car',
        teamId: 'team_player',
        teamName: 'Player GP',
        teamColor: '#ef4444',
        position: 2,
        pace: 90,
        wetSkill: 85,
        reliability: 99,
        tyre: 'Medium',
        tyreWear: 90,
        pitStops: 0,
        totalRaceTimeSec: 100.8,
        penaltySeconds: 0,
        dnf: false,
        paceMode: 'conserve',
        ersMode: 'harvest',
        ersCharge: 60,
        pitRequest: 'Soft',
      },
    ];

    const mods = { lapPaceMultiplier: 1, tyreWearMultiplier: 1, overtakeVariance: 0, mechanicalDnfChance: 0 };

    // 1. With ERS enabled: push+deploy is faster, wears more, drains ERS; conserve+harvest charges ERS; pitRequest forces pit
    const stepErs = simulateRaceLap({
      drivers: baseCars,
      lap: 3,
      totalLaps: 20,
      baseLapDuration: 74,
      trackCondition: 'Dry',
      safetyCar: 'Green Flag',
      mods,
      regulations: { ...INITIAL_REGULATIONS, ersHybridSystem: 'Standar 160 kW MGU-K' },
      managedTeamId: 'team_player',
      rng: () => 0.5,
    });
    const pushRes = stepErs.drivers.find((d) => d.id === 'd_push');
    const consRes = stepErs.drivers.find((d) => d.id === 'd_conserve');
    assert.ok(pushRes.tyreWear < 90);
    assert.equal(pushRes.ersCharge, 55); // 80 - 25
    assert.equal(consRes.ersCharge, 80); // 60 + 20
    assert.equal(consRes.tyre, 'Soft');
    assert.equal(consRes.pitStops, 1);
    assert.equal(consRes.pitRequest, null);

    // 2. With Pure ICE (ERS disabled): ersCharge stays untouched even if ersMode is deploy
    const stepPureIce = simulateRaceLap({
      drivers: baseCars,
      lap: 3,
      totalLaps: 20,
      baseLapDuration: 74,
      trackCondition: 'Dry',
      safetyCar: 'Green Flag',
      mods,
      regulations: { ...INITIAL_REGULATIONS, engineLayout: 'V10', ersHybridSystem: 'Dilarang (Pure ICE Murni)' },
      managedTeamId: 'team_player',
      rng: () => 0.5,
    });
    assert.equal(stepPureIce.drivers.find((d) => d.id === 'd_push').ersCharge, 80);

    // 3. Team Order swap flips adjacent player cars within 2.5s
    const closePair = [
      { ...baseCars[0], paceMode: 'balanced', ersMode: 'balanced', totalRaceTimeSec: 200 },
      { ...baseCars[1], paceMode: 'balanced', ersMode: 'balanced', pitRequest: null, totalRaceTimeSec: 201 },
    ];
    const stepSwap = simulateRaceLap({
      drivers: closePair,
      lap: 4,
      totalLaps: 20,
      baseLapDuration: 74,
      trackCondition: 'Dry',
      safetyCar: 'Green Flag',
      mods,
      regulations: INITIAL_REGULATIONS,
      managedTeamId: 'team_player',
      teamOrder: 'swap',
      rng: () => 0.5,
    });
    assert.equal(stepSwap.swappedDrivers, true);
    assert.equal(stepSwap.drivers[0].id, 'd_conserve');
    assert.equal(stepSwap.drivers[1].id, 'd_push');
  });

  it('repairs eligible collision DNFs during Red Flag restart while keeping heavy crashes and mechanical blowouts OUT', () => {
    assert.equal(isRepairableUnderRedFlag({ dnf: true, dnfReason: 'Lap 1 Collision', dnfLap: 2 }, 3), true);
    assert.equal(isRepairableUnderRedFlag({ dnf: true, dnfReason: 'Debris Collision', dnfLap: 5 }, 6), true);
    assert.equal(isRepairableUnderRedFlag({ dnf: true, dnfReason: 'Lap 1 Collision', dnfLap: 2 }, 10), false);
    assert.equal(isRepairableUnderRedFlag({ dnf: true, dnfReason: 'Heavy Crash', dnfLap: 5 }, 5), false);
    assert.equal(isRepairableUnderRedFlag({ dnf: true, dnfReason: 'Engine Blowout', dnfLap: 5 }, 5), false);

    const grid = [
      { id: 'd1', name: 'Leader', position: 1, totalRaceTimeSec: 500, penaltySeconds: 0, tyre: 'Hard', tyreWear: 50, dnf: false },
      { id: 'd2', name: 'Repairable', position: 2, totalRaceTimeSec: 510, penaltySeconds: 0, tyre: 'Soft', tyreWear: 60, dnf: true, dnfReason: 'Lap 1 Collision', dnfLap: 2 },
      { id: 'd3', name: 'Blown', position: 3, totalRaceTimeSec: 515, penaltySeconds: 0, tyre: 'Medium', tyreWear: 70, dnf: true, dnfReason: 'Engine Blowout', dnfLap: 2 },
    ];

    const restarted = formatRedFlagRestartGrid(grid, {
      restartFlag: 'Green Flag',
      trackCondition: 'Dry',
      lapsRemaining: 12,
      currentLap: 3,
      allowRedFlagRepair: true,
    });

    const repairedCar = restarted.find((d) => d.id === 'd2');
    const blownCar = restarted.find((d) => d.id === 'd3');
    assert.equal(repairedCar.dnf, false);
    assert.equal(repairedCar.repairedUnderRedFlag, true);
    assert.equal(repairedCar.position, 2); // back of running pack
    assert.equal(repairedCar.tyre, 'Medium');
    assert.equal(repairedCar.tyreWear, 100);
    assert.equal(blownCar.dnf, true);
  });

  it('applies calibrated 3-state engineMapping & energyMapping curves dynamically in simulateRaceLap', () => {
    const baseDesign = createCarDesignFromPerformance({ engine: 85, aero: 85, reliability: 85, chassis: 85 });
    const highSysEval = evaluateCarDesign(
      { ...baseDesign, system: { engineMapping: 95, energyMapping: 95 } },
      INITIAL_REGULATIONS
    );
    const lowSysEval = evaluateCarDesign(
      { ...baseDesign, system: { engineMapping: 50, energyMapping: 50 } },
      INITIAL_REGULATIONS
    );

    const makeDriver = (id, sysEval, paceMode, ersMode) => ({
      id,
      name: id,
      teamId: 'team_sys',
      teamName: 'Sys Team',
      teamColor: '#38bdf8',
      position: 1,
      pace: 88,
      skill: 88,
      consistency: 90,
      wetSkill: 85,
      trait: 'Calm',
      reliability: 95,
      tyre: 'Soft',
      tyreWear: 100,
      pitStops: 0,
      dnf: false,
      totalRaceTimeSec: 0,
      penaltySeconds: 0,
      paceMode,
      ersMode,
      ersCharge: 80,
      designModifiers: {
        tyreWearMult: 1,
        mechDnfMult: 1,
        overtakeBonus: 0,
        systemTelemetry: sysEval.systemTelemetry,
      },
    });

    let pushDrivers = [
      makeDriver('d_high_push', highSysEval, 'push', 'deploy'),
      makeDriver('d_low_push', lowSysEval, 'push', 'deploy'),
    ];
    for (let lap = 5; lap <= 7; lap += 1) {
      const stepPush = simulateRaceLap({
        drivers: pushDrivers,
        lap,
        totalLaps: 50,
        trackCondition: 'Dry',
        regulations: INITIAL_REGULATIONS,
        managedTeamId: 'team_sys',
        rng: () => 0.5,
      });
      pushDrivers = stepPush.drivers;
    }

    const highPush = pushDrivers.find((d) => d.id === 'd_high_push');
    const lowPush = pushDrivers.find((d) => d.id === 'd_low_push');
    assert.ok(highPush.lastLapTimeSec < lowPush.lastLapTimeSec);
    assert.ok(highPush.tyreWear > lowPush.tyreWear);
    assert.ok(highPush.ersCharge > lowPush.ersCharge);

    const stepHarvest = simulateRaceLap({
      drivers: [
        makeDriver('d_high_harvest', highSysEval, 'balanced', 'harvest'),
        makeDriver('d_low_harvest', lowSysEval, 'balanced', 'harvest'),
      ],
      lap: 6,
      totalLaps: 50,
      trackCondition: 'Dry',
      regulations: INITIAL_REGULATIONS,
      managedTeamId: 'team_sys',
      rng: () => 0.5,
    });

    const highHarv = stepHarvest.drivers.find((d) => d.id === 'd_high_harvest');
    const lowHarv = stepHarvest.drivers.find((d) => d.id === 'd_low_harvest');
    assert.ok(highHarv.ersCharge > lowHarv.ersCharge);
    assert.ok(highHarv.lastLapTimeSec < lowHarv.lastLapTimeSec);
  });
});
