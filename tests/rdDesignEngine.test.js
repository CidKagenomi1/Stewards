import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AIRFLOW_MODES,
  SIDEPOD_DESIGNS,
  RD_SUBSYSTEMS,
  MAX_RD_DURATION_RACES,
  getRegulationDesignAllowances,
  createCarDesignFromPerformance,
  evaluateCarDesign,
  ensureTeamCarDesign,
  detuneDesignToLegal,
  quoteDesignRdProject,
  applyStatToCarDesignDepartment,
  syncTeamLoopholesWithDesign,
  classifyCircuitProfile,
  getRecommendedCarSetup,
  evaluateTrackMatch,
  levelToWingAngleDeg,
  levelToRideHeightMm,
  formatSubsystemMetric,
  formatSubsystemDelta,
  isTurboAllowedByRegulations,
  getSubsystemLevelValue,
  applySubsystemValueToCarDesign,
} from '../src/engine/rdDesignEngine.js';
import {
  createDesignRdProject,
  advanceTeamRdProjects,
  evaluateGreyAreaDetection,
  getManufacturerSubsystemOffer,
  getCustomerSubsystemCatalog,
} from '../src/engine/teamPrincipalEngine.js';
import { buildWeekendDriverPool } from '../src/engine/weekendEngine.js';
import {
  buildUpgradePosterSpec,
  getPosterCarAssetPath,
} from '../src/utils/upgradePosterGenerator.js';
import { INITIAL_TEAMS, INITIAL_REGULATIONS, INITIAL_CHARACTERISTICS } from '../src/store/initialState.js';

describe('rdDesignEngine', () => {
  it('round-trips legacy 4-stat performance cleanly via createCarDesignFromPerformance', () => {
    const samplePerf = { engine: 92, aero: 87, reliability: 84, chassis: 89 };
    const design = createCarDesignFromPerformance(samplePerf);
    const evaluation = evaluateCarDesign(design, INITIAL_REGULATIONS);

    assert.deepEqual(evaluation.dominantStats, samplePerf);
    assert.equal(evaluation.aeroBalance.status, 'optimal');
    assert.equal(evaluation.aeroBalance.penalty, 0);
  });

  it('computes dominant Aero from front and rear wing angles and penalizes severe imbalance', () => {
    const balanced = createCarDesignFromPerformance({ engine: 80, aero: 84, reliability: 80, chassis: 80 });
    const balancedEval = evaluateCarDesign(balanced, INITIAL_REGULATIONS);
    assert.equal(balancedEval.dominantStats.aero, 84);
    assert.equal(balancedEval.aeroBalance.penalty, 0);

    const imbalanced = {
      ...balanced,
      aero: {
        frontWingAngle: 92,
        rearWingAngle: 76,
      },
    };
    const imbalancedEval = evaluateCarDesign(imbalanced, INITIAL_REGULATIONS);
    assert.equal(imbalancedEval.aeroBalance.status, 'front_heavy');
    assert.equal(imbalancedEval.aeroBalance.absDiff, 16);
    assert.ok(imbalancedEval.aeroBalance.penalty > 0);
    // 92*0.48 + 76*0.52 = 83.68 -> minus penalty -> strictly lower than 84
    assert.ok(imbalancedEval.dominantStats.aero < 84);
  });

  it('computes dominant Chassis from airflow mode, ride height, and all 4 sidepod designs', () => {
    const base = createCarDesignFromPerformance({ engine: 85, aero: 85, reliability: 85, chassis: 85 });

    const inwashEval = evaluateCarDesign(base, INITIAL_REGULATIONS);
    const outwashEval = evaluateCarDesign(
      {
        ...base,
        chassis: { ...base.chassis, airflowMode: 'outwash' },
      },
      INITIAL_REGULATIONS
    );
    assert.ok(outwashEval.dominantStats.chassis > inwashEval.dominantStats.chassis);
    assert.ok(outwashEval.handlingProfile.dirtyAirFactor > inwashEval.handlingProfile.dirtyAirFactor);
    assert.ok(
      outwashEval.effectiveAllowances.chassisAirflow < inwashEval.effectiveAllowances.chassisAirflow
    );

    const sidepodKeys = Object.keys(SIDEPOD_DESIGNS);
    assert.deepEqual(sidepodKeys.sort(), [
      'aggressive_undercut',
      'downwash',
      'inwash_bathtub',
      'zeropod',
    ]);

    const zeropodEval = evaluateCarDesign(
      {
        ...base,
        chassis: { ...base.chassis, sidepodDesign: 'zeropod' },
      },
      INITIAL_REGULATIONS
    );
    const bathtubEval = evaluateCarDesign(
      {
        ...base,
        chassis: { ...base.chassis, sidepodDesign: 'inwash_bathtub' },
      },
      INITIAL_REGULATIONS
    );
    const undercutEval = evaluateCarDesign(
      {
        ...base,
        chassis: { ...base.chassis, sidepodDesign: 'aggressive_undercut' },
      },
      INITIAL_REGULATIONS
    );

    assert.ok(zeropodEval.dominantStats.aero > bathtubEval.dominantStats.aero);
    assert.ok(bathtubEval.dominantStats.reliability > zeropodEval.dominantStats.reliability);
    assert.ok(undercutEval.dominantStats.chassis > inwashEval.dominantStats.chassis);
  });

  it('adjusts FIA allowances dynamically when regulations change', () => {
    const strictAllowances = getRegulationDesignAllowances({
      ...INITIAL_REGULATIONS,
      flexiWingToleranceMm: 4,
      aeroActiveWings: 'Dilarang Sayap Bergerak (Statis)',
      activeSuspensionAllowed: false,
      aeroConcept: 'Ground Effect Venturi (Minim Dirty Air)',
      fuelFlowLimitKgH: 90,
      scrutineeringStrictness: 'Zero-Tolerance',
    });

    const openAllowances = getRegulationDesignAllowances({
      ...INITIAL_REGULATIONS,
      flexiWingToleranceMm: 18,
      aeroActiveWings: 'Active Aerodynamics Bebas (Depan & Belakang Dinamis)',
      activeSuspensionAllowed: true,
      aeroConcept: 'Open Aero Freedom (Inovasi Terbuka)',
      engineLayout: 'Open',
      fuelFlowLimitKgH: 130,
      rpmLimit: 'Tanpa Batas RPM',
      scrutineeringStrictness: 'Lenient',
    });

    assert.ok(openAllowances.frontWingAngle > strictAllowances.frontWingAngle);
    assert.ok(openAllowances.rearWingAngle > strictAllowances.rearWingAngle);
    assert.ok(openAllowances.chassisAirflow > strictAllowances.chassisAirflow);
    assert.ok(openAllowances.rideHeight > strictAllowances.rideHeight);
    assert.ok(openAllowances.powerUnit > strictAllowances.powerUnit);
    assert.ok(openAllowances.coolingDurability > strictAllowances.coolingDurability);
  });

  it('flags Grey Area violations when sub-components exceed FIA allowances and clears them on detune', () => {
    const base = createCarDesignFromPerformance({ engine: 82, aero: 82, reliability: 82, chassis: 82 });
    const overDesign = {
      aero: { frontWingAngle: 94, rearWingAngle: 95 },
      chassis: {
        airflowMode: 'outwash',
        airflowLevel: 92,
        rideHeight: 96,
        sidepodDesign: 'zeropod',
        sidepodLevel: 93,
      },
      engine: { intakeSize: 98, turboSize: 98, exhaustHeader: 98 },
      reliability: { coolingDurability: 96 },
    };

    const overEval = evaluateCarDesign(overDesign, INITIAL_REGULATIONS);
    assert.equal(overEval.isGreyAreaActive, true);
    assert.equal(overEval.greyAreaViolations.length, RD_SUBSYSTEMS.length);
    assert.ok(overEval.totalCompliancePenalty > 0);
    assert.ok(overEval.estimatedDetectionProb > 0);
    assert.ok(overEval.handlingProfile.porpoisingRisk > 0);

    // Single sub-component detune leaves other violations intact
    const partialDetune = detuneDesignToLegal(overDesign, INITIAL_REGULATIONS, 'turboSize');
    const partialEval = evaluateCarDesign(partialDetune, INITIAL_REGULATIONS);
    assert.equal(
      partialEval.greyAreaViolations.some((v) => v.subId === 'turboSize'),
      false
    );
    assert.equal(partialEval.isGreyAreaActive, true);

    // Full detune brings every sub-component back to legal spec
    const fullDetune = detuneDesignToLegal(overDesign, INITIAL_REGULATIONS);
    const fullEval = evaluateCarDesign(fullDetune, INITIAL_REGULATIONS);
    assert.equal(fullEval.isGreyAreaActive, false);
    assert.equal(fullEval.greyAreaViolations.length, 0);
    assert.equal(fullEval.totalCompliancePenalty, 0);
    assert.equal(fullEval.estimatedDetectionProb, 0);
    assert.ok(AIRFLOW_MODES[base.chassis.airflowMode]);
  });

  it('initializes every team in INITIAL_TEAMS with a valid carDesign matching initial performance', () => {
    assert.ok(INITIAL_TEAMS.length > 0);
    for (const team of INITIAL_TEAMS) {
      assert.ok(team.carDesign, `Expected carDesign on ${team.id}`);
      const normalized = ensureTeamCarDesign(team);
      const evalRes = evaluateCarDesign(normalized, INITIAL_REGULATIONS);
      assert.deepEqual(
        evalRes.dominantStats,
        team.performance,
        `Dominant stats mismatch for ${team.id}`
      );
    }
  });

  it('quotes dynamic Design R&D cost & duration capped at 5 GP across scales', () => {
    const factoryTeam = {
      id: 'team_factory_test',
      name: 'Factory Test',
      tier: 'Factory',
      budget: 120_000_000,
      performance: { engine: 80, aero: 80, reliability: 80, chassis: 80 },
      carDesign: createCarDesignFromPerformance({ engine: 80, aero: 80, reliability: 80, chassis: 80 }),
    };

    const emptyQuote = quoteDesignRdProject(factoryTeam, 'aero', { frontWingAngle: 80, rearWingAngle: 80 }, INITIAL_REGULATIONS);
    assert.equal(emptyQuote.ok, false);

    // Small +2 tweak -> 1 GP
    const smallQuote = quoteDesignRdProject(factoryTeam, 'aero', { frontWingAngle: 82, rearWingAngle: 80 }, INITIAL_REGULATIONS);
    assert.equal(smallQuote.ok, true);
    assert.equal(smallQuote.durationRaces, 1);
    assert.equal(smallQuote.entersGreyArea, false);

    // Medium +4 -> 2 GP
    const medQuote = quoteDesignRdProject(factoryTeam, 'aero', { frontWingAngle: 82, rearWingAngle: 82 }, INITIAL_REGULATIONS);
    assert.equal(medQuote.ok, true);
    assert.equal(medQuote.durationRaces, 2);

    // Large +6 -> 3 GP
    const largeQuote = quoteDesignRdProject(factoryTeam, 'aero', { frontWingAngle: 83, rearWingAngle: 83 }, INITIAL_REGULATIONS);
    assert.equal(largeQuote.ok, true);
    assert.equal(largeQuote.durationRaces, 3);

    // Heavy +9 -> 4 GP
    const heavyQuote = quoteDesignRdProject(factoryTeam, 'aero', { frontWingAngle: 85, rearWingAngle: 84 }, INITIAL_REGULATIONS);
    assert.equal(heavyQuote.ok, true);
    assert.equal(heavyQuote.durationRaces, 4);

    // Extreme overhaul + philosophy switch + Grey Area push -> hard capped at 5 GP
    const extremeQuote = quoteDesignRdProject(
      factoryTeam,
      'chassis',
      {
        airflowMode: 'outwash',
        airflowLevel: 95,
        rideHeight: 96,
        sidepodDesign: 'zeropod',
        sidepodLevel: 94,
      },
      INITIAL_REGULATIONS
    );
    assert.equal(extremeQuote.ok, true);
    assert.equal(extremeQuote.durationRaces, MAX_RD_DURATION_RACES);
    assert.equal(extremeQuote.durationRaces, 5);
    assert.equal(extremeQuote.entersGreyArea, true);
    assert.ok(extremeQuote.departmentViolations.length > 0);
    assert.ok(extremeQuote.philosophyChanges.length === 2);
    assert.ok(extremeQuote.cost > heavyQuote.cost);
  });

  it('enforces Privateer restrictions on Design R&D', () => {
    const privateerTeam = {
      id: 'team_priv_test',
      name: 'Privateer Test',
      tier: 'Privateer',
      budget: 50_000_000,
      performance: { engine: 78, aero: 78, reliability: 78, chassis: 78 },
      carDesign: createCarDesignFromPerformance({ engine: 78, aero: 78, reliability: 78, chassis: 78 }),
    };

    const engRes = quoteDesignRdProject(
      privateerTeam,
      'engine',
      { intakeSize: 79, turboSize: 79, exhaustHeader: 79 },
      INITIAL_REGULATIONS
    );
    assert.equal(engRes.ok, false);

    const bigAero = quoteDesignRdProject(privateerTeam, 'aero', { frontWingAngle: 81, rearWingAngle: 80 }, INITIAL_REGULATIONS);
    assert.equal(bigAero.ok, false);

    const philoSwitch = quoteDesignRdProject(privateerTeam, 'chassis', { airflowMode: 'outwash' }, INITIAL_REGULATIONS);
    assert.equal(philoSwitch.ok, false);

    const smallAero = quoteDesignRdProject(privateerTeam, 'aero', { frontWingAngle: 79, rearWingAngle: 79 }, INITIAL_REGULATIONS);
    assert.equal(smallAero.ok, true);
    assert.equal(smallAero.durationRaces, 1);
  });

  it('advances multi-GP Design R&D projects, updates carDesign & dominantStats on success, and keeps unchanged on failure', () => {
    const team = {
      id: 'team_adv_test',
      name: 'Advance Test',
      tier: 'Factory',
      budget: 100_000_000,
      performance: { engine: 80, aero: 80, reliability: 80, chassis: 80 },
      carDesign: createCarDesignFromPerformance({ engine: 80, aero: 80, reliability: 80, chassis: 80 }),
    };

    const created = createDesignRdProject(
      team,
      'aero',
      { frontWingAngle: 85, rearWingAngle: 85 },
      INITIAL_REGULATIONS,
      1
    );
    assert.equal(created.ok, true);
    assert.equal(created.project.totalRaces, 4);

    // Tick 3 races -> still in queue
    let queue = [created.project];
    for (let i = 0; i < 3; i += 1) {
      const step = advanceTeamRdProjects(team, queue, () => 0.1, INITIAL_REGULATIONS);
      assert.equal(step.completedReports.length, 0);
      assert.equal(step.remainingQueue.length, 1);
      queue = step.remainingQueue;
    }
    assert.equal(queue[0].racesRemaining, 1);

    // Failure roll on final GP -> no stat change
    const failOutcome = advanceTeamRdProjects(team, queue, () => 0.99, INITIAL_REGULATIONS);
    assert.equal(failOutcome.remainingQueue.length, 0);
    assert.equal(failOutcome.completedReports[0].failedCorrelation, true);
    assert.equal(failOutcome.updatedTeam.performance.aero, 80);
    assert.equal(failOutcome.updatedTeam.carDesign.aero.frontWingAngle, 80);

    // Success roll on final GP -> updates carDesign & derived dominantStat
    const okOutcome = advanceTeamRdProjects(team, queue, () => 0.1, INITIAL_REGULATIONS);
    assert.equal(okOutcome.remainingQueue.length, 0);
    assert.equal(okOutcome.completedReports[0].status, 'completed');
    assert.equal(okOutcome.completedReports[0].actualGain, 5);
    assert.equal(okOutcome.updatedTeam.performance.aero, 85);
    assert.equal(okOutcome.updatedTeam.carDesign.aero.frontWingAngle, 85);
    assert.equal(okOutcome.updatedTeam.carDesign.aero.rearWingAngle, 85);
  });

  it('syncs carDesign department on Customer Parts stat update while preserving chassis philosophy', () => {
    const base = createCarDesignFromPerformance(
      { engine: 75, aero: 75, reliability: 75, chassis: 75 },
      { airflowMode: 'outwash', sidepodDesign: 'aggressive_undercut' }
    );
    const synced = applyStatToCarDesignDepartment(base, 'chassis', 88);
    assert.equal(synced.chassis.airflowMode, 'outwash');
    assert.equal(synced.chassis.sidepodDesign, 'aggressive_undercut');

    const evaluated = evaluateCarDesign(synced, INITIAL_REGULATIONS);
    assert.equal(evaluated.dominantStats.chassis, 88);
  });

  it('detects over-allowance carDesign in evaluateGreyAreaDetection and stays clean for legal designs', () => {
    const legalTeam = {
      id: 'team_legal',
      complianceRating: 90,
      carDesign: createCarDesignFromPerformance({ engine: 82, aero: 82, reliability: 82, chassis: 82 }),
    };
    const legalCheck = evaluateGreyAreaDetection(legalTeam, INITIAL_REGULATIONS, () => 0.01);
    assert.equal(legalCheck.caught, false);

    const greyDesign = createCarDesignFromPerformance({ engine: 82, aero: 82, reliability: 82, chassis: 82 });
    greyDesign.aero.rearWingAngle = 95; // allowance is 90 under INITIAL_REGULATIONS
    const greyTeam = {
      id: 'team_grey',
      complianceRating: 78,
      carDesign: greyDesign,
    };

    const caughtCheck = evaluateGreyAreaDetection(greyTeam, INITIAL_REGULATIONS, () => 0.01);
    assert.equal(caughtCheck.caught, true);
    assert.equal(caughtCheck.source, 'rd_design');
    assert.equal(caughtCheck.violation.subId, 'rearWingAngle');
    assert.ok(caughtCheck.fineAmount >= 5_500_000);

    const escapedCheck = evaluateGreyAreaDetection(greyTeam, INITIAL_REGULATIONS, () => 0.99);
    assert.equal(escapedCheck.caught, false);
    assert.equal(escapedCheck.source, 'rd_design');
  });

  it('updates complianceRating & activeLoopholes when over-allowance design_rd completes and clears on forced rollback', () => {
    const team = {
      id: 'team_compliance_test',
      name: 'Compliance GP',
      tier: 'Factory',
      budget: 100_000_000,
      complianceRating: 88,
      activeLoopholes: ['Custom Legacy Note'],
      performance: { engine: 88, aero: 88, reliability: 88, chassis: 88 },
      carDesign: createCarDesignFromPerformance({ engine: 88, aero: 88, reliability: 88, chassis: 88 }),
    };

    const created = createDesignRdProject(
      team,
      'aero',
      { frontWingAngle: 94, rearWingAngle: 88 },
      INITIAL_REGULATIONS,
      1
    );
    assert.equal(created.ok, true);
    assert.equal(created.project.entersGreyArea, true);

    const readyProject = { ...created.project, racesRemaining: 1 };
    const outcome = advanceTeamRdProjects(team, [readyProject], () => 0.05, INITIAL_REGULATIONS);

    assert.equal(outcome.updatedTeam.performance.aero, 91);
    assert.ok(outcome.updatedTeam.complianceRating < 88);
    assert.ok(outcome.updatedTeam.activeLoopholes.includes('Custom Legacy Note'));
    assert.ok(
      outcome.updatedTeam.activeLoopholes.some((lbl) => lbl.includes('Front Wing'))
    );

    // Forced rollback on caught component
    const caught = evaluateGreyAreaDetection(outcome.updatedTeam, INITIAL_REGULATIONS, () => 0.01);
    assert.equal(caught.caught, true);
    assert.equal(caught.violation.subId, 'frontWingAngle');

    const rolledBackDesign = detuneDesignToLegal(
      outcome.updatedTeam.carDesign,
      INITIAL_REGULATIONS,
      caught.violation.subId
    );
    const rollbackEval = evaluateCarDesign(rolledBackDesign, INITIAL_REGULATIONS);
    const syncedLoopholes = syncTeamLoopholesWithDesign(
      outcome.updatedTeam.activeLoopholes,
      rollbackEval.greyAreaViolations
    );

    assert.equal(rollbackEval.isGreyAreaActive, false);
    assert.equal(rollbackEval.greyAreaViolations.length, 0);
    assert.equal(rollbackEval.dominantStats.aero, 89); // (90*0.48 + 88*0.52) = 88.96 -> 89
    assert.deepEqual(syncedLoopholes, ['Custom Legacy Note']);
  });

  it('classifies circuit profiles and computes bounded Track Match + recommended Car Setup', () => {
    const monza = {
      id: 'monza',
      name: 'Autodromo Nazionale Monza',
      type: 'Temple of Speed',
      characteristics: 'Ultra High Speed, Heavy Braking Chicanes, Slipstream Battles',
      turns: 11,
      lengthKm: 5.793,
    };
    const monaco = {
      id: 'monaco',
      name: 'Circuit de Monaco',
      type: 'Street Circuit',
      characteristics: 'Tight Twisty Corners, High Downforce, Bumpy Street Asphalt',
      turns: 19,
      lengthKm: 3.337,
    };
    const silverstone = {
      id: 'silverstone',
      name: 'Silverstone Circuit',
      type: 'Permanent Road Course',
      characteristics: 'Fast Flowing Corners',
      turns: 18,
      lengthKm: 5.891,
    };

    assert.equal(classifyCircuitProfile(monza).archetype, 'high_speed');
    assert.equal(classifyCircuitProfile(monaco).archetype, 'high_downforce');
    assert.equal(classifyCircuitProfile(silverstone).archetype, 'balanced');

    const zeropodTeam = {
      id: 'team_setup_test',
      performance: { engine: 85, aero: 85, reliability: 85, chassis: 85 },
      carDesign: createCarDesignFromPerformance(
        { engine: 85, aero: 85, reliability: 85, chassis: 85 },
        { airflowMode: 'inwash', sidepodDesign: 'zeropod' }
      ),
    };

    const recMonza = getRecommendedCarSetup(zeropodTeam.carDesign, monza, INITIAL_REGULATIONS);
    const monzaGood = evaluateTrackMatch(zeropodTeam, monza, INITIAL_REGULATIONS, recMonza);
    const monzaBad = evaluateTrackMatch(zeropodTeam, monza, INITIAL_REGULATIONS, {
      wingTrim: 3,
      rideHeightTrim: 2,
      coolingTrim: 2,
    });

    assert.ok(monzaGood.effectiveCarScoreDelta >= -2.5 && monzaGood.effectiveCarScoreDelta <= 2.5);
    assert.ok(monzaBad.effectiveCarScoreDelta >= -2.5 && monzaBad.effectiveCarScoreDelta <= 2.5);
    assert.ok(monzaGood.effectiveCarScoreDelta > monzaBad.effectiveCarScoreDelta);
    assert.ok(monzaGood.effectiveRating > monzaBad.effectiveRating);

    const recMonaco = getRecommendedCarSetup(zeropodTeam.carDesign, monaco, INITIAL_REGULATIONS);
    const monacoGood = evaluateTrackMatch(zeropodTeam, monaco, INITIAL_REGULATIONS, recMonaco);
    const monacoBad = evaluateTrackMatch(zeropodTeam, monaco, INITIAL_REGULATIONS, {
      wingTrim: -3,
      rideHeightTrim: -2,
      coolingTrim: 0,
    });

    assert.ok(monacoGood.effectiveCarScoreDelta > monacoBad.effectiveCarScoreDelta);
    assert.ok(monacoBad.tyreWearMult > monacoGood.tyreWearMult);
  });

  it('applies Track Match effectiveCarScoreDelta and designModifiers in buildWeekendDriverPool', () => {
    const monza = {
      id: 'monza',
      name: 'Autodromo Nazionale Monza',
      type: 'Temple of Speed',
      characteristics: 'Ultra High Speed, Slipstream Battles',
      turns: 11,
      lengthKm: 5.793,
    };
    const baseTeam = INITIAL_TEAMS[0];
    const tunedTeam = {
      ...baseTeam,
      carSetup: { wingTrim: -2, rideHeightTrim: -1, coolingTrim: -1 },
    };
    const mistunedTeam = {
      ...baseTeam,
      id: 'team_mistuned',
      drivers: baseTeam.drivers.map((d) => ({ ...d, id: `${d.id}_mis` })),
      carSetup: { wingTrim: 3, rideHeightTrim: 2, coolingTrim: 2 },
    };

    const pool = buildWeekendDriverPool(
      [tunedTeam, mistunedTeam],
      INITIAL_REGULATIONS,
      INITIAL_CHARACTERISTICS,
      'Dry',
      monza
    );
    const tunedDriver = pool.find((d) => d.teamId === tunedTeam.id);
    const mistunedDriver = pool.find((d) => d.teamId === mistunedTeam.id);

    assert.ok(tunedDriver.designModifiers);
    assert.ok(tunedDriver.carScore > mistunedDriver.carScore);
  });

  it('converts internal design levels into F1 physical metrics (degrees, mm, %, HP, °C)', () => {
    assert.equal(levelToWingAngleDeg(40), 5);
    assert.equal(levelToWingAngleDeg(60), 10);
    assert.equal(levelToWingAngleDeg(84), 16);
    assert.equal(levelToWingAngleDeg(88), 17);
    assert.equal(levelToWingAngleDeg(90), 17.5);
    assert.equal(levelToWingAngleDeg(105), 21.25);

    assert.equal(levelToRideHeightMm(80), 22);
    assert.equal(levelToRideHeightMm(95), 18);

    assert.equal(formatSubsystemMetric('frontWingAngle', 88), '17.0°');
    assert.equal(formatSubsystemMetric('rearWingAngle', 90), '17.5°');
    assert.equal(formatSubsystemMetric('chassisAirflow', 88), '16.0°');
    assert.equal(formatSubsystemMetric('rideHeight', 80), '22 mm');
    assert.equal(formatSubsystemMetric('sidepod', 80), '84%');
    assert.equal(formatSubsystemMetric('powerUnit', 90), '980 HP');
    assert.equal(formatSubsystemMetric('coolingDurability', 80), '+10.0°C');

    assert.equal(formatSubsystemDelta('frontWingAngle', 84, 88), '+1.0°');
    assert.equal(formatSubsystemDelta('frontWingAngle', 84, 85), '+0.25°');
    assert.equal(formatSubsystemDelta('rideHeight', 80, 95), '-4 mm');
    assert.equal(formatSubsystemDelta('powerUnit', 85, 90), '+16 HP');
    assert.equal(formatSubsystemMetric('intakeSize', 80), '88 mm');
    assert.equal(formatSubsystemMetric('turboSize', 80), '76 mm');
    assert.equal(formatSubsystemMetric('exhaustHeader', 80), '54 mm');
    assert.equal(formatSubsystemDelta('exhaustHeader', 80, 90), '+4 mm');
  });

  it('models intakeSize, turboSize, and exhaustHeader effects on HP, weight kg, temp °C, and Reliability', () => {
    const baseDesign = createCarDesignFromPerformance({
      engine: 82,
      aero: 82,
      reliability: 85,
      chassis: 82,
    });
    const baseEval = evaluateCarDesign(baseDesign, INITIAL_REGULATIONS);

    // Oversized turbo + intake with small exhaust -> higher HP, heavier, hotter °C, lower reliability
    const hotTurboEval = evaluateCarDesign(
      {
        ...baseDesign,
        engine: { intakeSize: 92, turboSize: 98, exhaustHeader: 78 },
      },
      INITIAL_REGULATIONS
    );
    assert.ok(hotTurboEval.engineTelemetry.horsepower > baseEval.engineTelemetry.horsepower);
    assert.ok(hotTurboEval.engineTelemetry.engineWeightKg > baseEval.engineTelemetry.engineWeightKg);
    assert.ok(hotTurboEval.engineTelemetry.operatingTempC > baseEval.engineTelemetry.operatingTempC);
    assert.ok(hotTurboEval.dominantStats.reliability < baseEval.dominantStats.reliability);

    // Upgraded Inconel exhaust header -> lighter engine kg, cooler °C, better reliability & chassis weight bonus
    const coolExhaustEval = evaluateCarDesign(
      {
        ...baseDesign,
        engine: { intakeSize: 82, turboSize: 82, exhaustHeader: 96 },
      },
      INITIAL_REGULATIONS
    );
    assert.ok(coolExhaustEval.engineTelemetry.engineWeightKg < baseEval.engineTelemetry.engineWeightKg);
    assert.ok(coolExhaustEval.engineTelemetry.operatingTempC < baseEval.engineTelemetry.operatingTempC);
    assert.ok(coolExhaustEval.dominantStats.reliability > baseEval.dominantStats.reliability);
  });

  it('disables turboSize under Naturally Aspirated & Electric rules and migrates legacy powerUnit saves', () => {
    const naRegs = {
      ...INITIAL_REGULATIONS,
      engineFormula: 'Naturally Aspirated V10 (3.0L)',
      engineAspiration: 'Naturally Aspirated',
    };
    const evRegs = {
      ...INITIAL_REGULATIONS,
      engineFormula: 'Full Electric E-Drive',
      engineLayout: 'Electric',
      engineAspiration: 'Electric',
    };

    assert.equal(isTurboAllowedByRegulations(INITIAL_REGULATIONS), true);
    assert.equal(isTurboAllowedByRegulations(naRegs), false);
    assert.equal(isTurboAllowedByRegulations(evRegs), false);

    // Legacy powerUnit shape normalizes cleanly into 3 engine fields
    const legacyTeam = {
      id: 'team_legacy_engine',
      name: 'Legacy Engine GP',
      tier: 'Factory',
      budget: 100_000_000,
      performance: { engine: 84, aero: 84, reliability: 84, chassis: 84 },
      carDesign: {
        aero: { frontWingAngle: 84, rearWingAngle: 84 },
        chassis: { airflowMode: 'inwash', airflowLevel: 84, rideHeight: 84, sidepodDesign: 'downwash', sidepodLevel: 84 },
        engine: { powerUnit: 84 },
        reliability: { coolingDurability: 84 },
      },
    };
    const normalized = ensureTeamCarDesign(legacyTeam);
    assert.equal(normalized.engine.intakeSize, 84);
    assert.equal(normalized.engine.turboSize, 84);
    assert.equal(normalized.engine.exhaustHeader, 84);

    // Under NA regulations, turboSize over-allowance is ignored in Grey Area violations and R&D quotes
    const naWithHighTurbo = {
      ...normalized,
      engine: { intakeSize: 84, turboSize: 99, exhaustHeader: 84 },
    };
    const naEval = evaluateCarDesign(naWithHighTurbo, naRegs);
    assert.equal(naEval.engineTelemetry.turboEnabled, false);
    assert.equal(naEval.greyAreaViolations.some((v) => v.subId === 'turboSize'), false);

    const turboOnlyQuote = quoteDesignRdProject(
      legacyTeam,
      'engine',
      { intakeSize: 84, turboSize: 88, exhaustHeader: 84 },
      naRegs
    );
    assert.equal(turboOnlyQuote.ok, false);
  });

  it('builds structured F1 upgrade poster spec with sanitized filename and physical telemetry', () => {
    const team = INITIAL_TEAMS[0];
    const report = {
      id: 'rd_test_poster',
      department: 'aero',
      label: 'Upgrade Aero (+2 Sayap Depan, +2 Sayap Belakang)',
      previousStat: 90,
      nextStat: 92,
      actualGain: 2,
      failedCorrelation: false,
      entersGreyArea: false,
      cost: 12_400_000,
      totalRaces: 2,
      completedAtRace: 4,
      changes: [
        { subId: 'frontWingAngle', label: 'Sayap Depan', from: 90, to: 92, delta: 2 },
        { subId: 'rearWingAngle', label: 'Sayap Belakang', from: 90, to: 92, delta: 2 },
      ],
      philosophyChanges: [],
    };

    const spec = buildUpgradePosterSpec({
      team,
      report,
      regulations: INITIAL_REGULATIONS,
      season: 2,
    });

    assert.equal(spec.filename, 'steward-upgrade-mclaren-aero-s2-r4.png');
    assert.ok(spec.carAssetPath.endsWith('assets/f1-pre2021-hero.png'));
    assert.ok(getPosterCarAssetPath('chassis').endsWith('assets/f1-pre2021-topdown.png'));
    assert.ok(getPosterCarAssetPath('engine').endsWith('assets/f1-pre2021-hero.png'));
    assert.equal(spec.season, 2);
    assert.equal(spec.round, 4);
    assert.equal(spec.previousStat, 90);
    assert.equal(spec.nextStat, 92);
    assert.equal(spec.actualGain, 2);
    assert.ok(spec.changeLines.some((line) => line.includes('17.5° → 18.0°')));
    assert.ok(spec.telemetry.frontWingText.endsWith('°'));
    assert.ok(spec.telemetry.rideHeightText.endsWith('mm'));
    assert.ok(spec.telemetry.horsepower > 800);
  });

  it('builds sorted per-subcomponent Supply Market catalog and applies single sub-component contracts', () => {
    const privateerBuyer = INITIAL_TEAMS.find((t) => t.tier !== 'Factory') || {
      id: 'team_priv_buyer',
      name: 'Privateer Buyer',
      tier: 'Privateer',
      performance: { engine: 74, aero: 74, reliability: 74, chassis: 74 },
      carDesign: createCarDesignFromPerformance({ engine: 74, aero: 74, reliability: 74, chassis: 74 }),
    };

    const intakeCatalog = getCustomerSubsystemCatalog(
      INITIAL_TEAMS,
      'intakeSize',
      privateerBuyer,
      INITIAL_REGULATIONS
    );
    assert.ok(intakeCatalog.length >= 2);
    assert.ok(intakeCatalog[0].customerSpecLevel >= intakeCatalog[1].customerSpecLevel);
    assert.ok(intakeCatalog[0].customerSpecMetric.endsWith('mm'));

    // Legal allowance cap: even if a Factory supplier has 96, customerSpecLevel stays <= FIA allowance
    const topFactory = INITIAL_TEAMS.find((t) => t.tier === 'Factory');
    const wingOffer = getManufacturerSubsystemOffer(topFactory, 'frontWingAngle', INITIAL_REGULATIONS);
    assert.equal(wingOffer.ok, true);
    assert.ok(wingOffer.customerSpecLevel <= 90);
    assert.ok(wingOffer.customerSpecMetric.endsWith('°'));

    // NA regulations block turboSize in Supply Market
    const naRegs = {
      ...INITIAL_REGULATIONS,
      engineFormula: 'Naturally Aspirated V10 (3.0L)',
      engineAspiration: 'Naturally Aspirated',
    };
    const turboCatalogNa = getCustomerSubsystemCatalog(
      INITIAL_TEAMS,
      'turboSize',
      privateerBuyer,
      naRegs
    );
    assert.equal(turboCatalogNa.length, 0);

    // Purchasing a single sub-component updates only that sub-component without overwriting sibling parts
    const buyerDesign = ensureTeamCarDesign(privateerBuyer);
    const beforeRear = getSubsystemLevelValue(buyerDesign, 'rearWingAngle');
    const updatedDesign = applySubsystemValueToCarDesign(
      buyerDesign,
      'frontWingAngle',
      wingOffer.customerSpecLevel
    );
    assert.equal(getSubsystemLevelValue(updatedDesign, 'frontWingAngle'), wingOffer.customerSpecLevel);
    assert.equal(getSubsystemLevelValue(updatedDesign, 'rearWingAngle'), beforeRear);
  });
});
