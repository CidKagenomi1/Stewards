import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AIRFLOW_MODES,
  SIDEPOD_DESIGNS,
  AERO_FRONT_WING_PARTS,
  AERO_REAR_WING_PARTS,
  AERO_VENTURI_PARTS,
  AERO_ACTIVE_MODE_PARTS,
  ENGINE_CONFIG_PARTS,
  ENGINE_VOLUME_PARTS,
  ENGINE_TURBO_COUNT_PARTS,
  ENGINE_STANDARD_PRESETS,
  RD_STANDARD_PRESETS_BY_DEPT,
  getStandardPresetsForDept,
  supportsStandardRdMode,
  applyEngineStandardPreset,
  detectEngineStandardPreset,
  ENGINE_INTAKE_PARTS,
  ENGINE_COMBUSTION_PARTS,
  ENGINE_TURBO_PARTS,
  ENGINE_EXHAUST_PARTS,
  RELIABILITY_COOLING_PARTS,
  RELIABILITY_OIL_PARTS,
  RELIABILITY_FORGING_PARTS,
  SYSTEM_BATTERY_PARTS,
  SYSTEM_MOTOR_PARTS,
  SYSTEM_GEARBOX_PARTS,
  CHASSIS_SUSPENSION_PARTS,
  CHASSIS_BRAKE_PARTS,
  CHASSIS_BALLAST_PARTS,
  CHASSIS_BARGEBOARD_PARTS,
  CHASSIS_FLOOR_EDGE_PARTS,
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
  normalizeCarSetup,
  evaluateTrackMatch,
  levelToWingAngleDeg,
  levelToRideHeightMm,
  formatSubsystemMetric,
  formatSubsystemDelta,
  isTurboAllowedByRegulations,
  isErsAllowedByRegulations,
  isElectricRegulations,
  isEngineRdAllowedByRegulations,
  isOpenEngineFormulaByRegulations,
  getSubsystemLevelValue,
  applySubsystemValueToCarDesign,
  diagnoseCarDesignHealth,
  diagnoseCarDesignChange,
  evaluateDesignSynergies,
  getActiveAeroRegulationMode,
  getAeroActiveModeCatalog,
  computeCarTrackProfileRatings,
} from '../src/engine/rdDesignEngine.js';
import {
  createDesignRdProject,
  advanceTeamRdProjects,
  evaluateGreyAreaDetection,
  getManufacturerSubsystemOffer,
  getThirdPartySubsystemOffer,
  getCustomerSubsystemCatalog,
  THIRD_PARTY_SUBSYSTEM_SUPPLIERS,
  isOffSeasonRdWindow,
  resolveInstantOffSeasonRdProject,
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
      system: { engineMapping: 96, energyMapping: 96 },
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

  it('allows full in-house Design R&D for Privateer teams without tier locks', () => {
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
    assert.equal(engRes.ok, true);

    const bigAero = quoteDesignRdProject(privateerTeam, 'aero', { frontWingAngle: 81, rearWingAngle: 80 }, INITIAL_REGULATIONS);
    assert.equal(bigAero.ok, true);

    const philoSwitch = quoteDesignRdProject(privateerTeam, 'chassis', { airflowMode: 'outwash' }, INITIAL_REGULATIONS);
    assert.equal(philoSwitch.ok, true);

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
    assert.ok(spec.carAssetPath.endsWith('assets/f1-pre2021-hero.webp'));
    assert.ok(getPosterCarAssetPath('chassis').endsWith('assets/f1-pre2021-topdown.webp'));
    assert.ok(getPosterCarAssetPath('engine').endsWith('assets/f1-pre2021-hero.webp'));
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
    assert.ok(wingOffer.supplierPhilosophyTag && wingOffer.supplierPhilosophyTag.length > 0);
  });

  it('gives Factory teams distinct airflow and sidepod philosophies for Privateer Supply Market', () => {
    const factoryTeams = INITIAL_TEAMS.filter((t) => t.tier === 'Factory');
    const sidepods = new Set(factoryTeams.map((t) => t.carDesign.chassis.sidepodDesign));
    const airflows = new Set(factoryTeams.map((t) => t.carDesign.chassis.airflowMode));

    assert.ok(sidepods.size >= 4, `Expected 4 distinct sidepod designs, got ${sidepods.size}`);
    assert.ok(airflows.has('inwash') && airflows.has('outwash'));
  });

  it('calibrates aero balance window (absDiff <= 8 optimal) and diagnoses innovation verdicts accurately', () => {
    const base = createCarDesignFromPerformance({ engine: 82, aero: 82, reliability: 82, chassis: 82 });

    // absDiff === 8 (2.0°) should remain penalty-free
    const nearBalanced = {
      ...base,
      aero: { frontWingAngle: 86, rearWingAngle: 78 },
    };
    const nearEval = evaluateCarDesign(nearBalanced, INITIAL_REGULATIONS);
    assert.equal(nearEval.aeroBalance.penalty, 0);
    assert.equal(nearEval.aeroBalance.status, 'optimal');

    // absDiff === 9 (2.25°) should trigger penalty
    const slightlyImbalanced = {
      ...base,
      aero: { frontWingAngle: 87, rearWingAngle: 78 },
    };
    assert.ok(evaluateCarDesign(slightlyImbalanced, INITIAL_REGULATIONS).aeroBalance.penalty >= 1);

    // 1. Optimal innovation: balanced +2 aero wing upgrade within allowance
    const optimalDraft = {
      ...base,
      aero: { frontWingAngle: 84, rearWingAngle: 84 },
    };
    const optDiag = diagnoseCarDesignChange(base, optimalDraft, INITIAL_REGULATIONS);
    assert.equal(optDiag.verdict, 'optimal');
    assert.equal(optDiag.statDeltas.aero, 2);

    // 2. Strategic trade-off: zeropod improves aero cleanly while tightening cooling/reliability
    const zeropodDraft = {
      ...base,
      chassis: { ...base.chassis, sidepodDesign: 'zeropod' },
    };
    const tradeDiag = diagnoseCarDesignChange(base, zeropodDraft, INITIAL_REGULATIONS);
    assert.equal(tradeDiag.verdict, 'tradeoff');
    assert.ok(tradeDiag.statDeltas.aero > 0);
    assert.ok(tradeDiag.statDeltas.reliability < 0);

    // 3. Risky Grey Area innovation: boosting turbo beyond FIA allowance
    const greyDraft = {
      ...base,
      engine: { ...base.engine, turboSize: 96, exhaustHeader: 92 },
    };
    const greyDiag = diagnoseCarDesignChange(base, greyDraft, INITIAL_REGULATIONS);
    assert.equal(greyDiag.verdict, 'risky_grey');

    // 4. Bad / imbalanced design: extreme wing imbalance lowering aero rating
    const badDraft = {
      ...base,
      aero: { frontWingAngle: 85, rearWingAngle: 64 },
    };
    const badDiag = diagnoseCarDesignChange(base, badDraft, INITIAL_REGULATIONS);
    assert.equal(badDiag.verdict, 'bad');
    assert.ok(badDiag.statDeltas.aero < 0);
    assert.ok(badDiag.recommendations.length > 0);

    // 5. Health audit catches existing aero imbalance
    const health = diagnoseCarDesignHealth(badDraft, INITIAL_REGULATIONS);
    assert.ok(health.issues.some((i) => i.id === 'aero_imbalance'));
    assert.ok(health.healthScore < 100);
  });

  it('rewards creative synergies (Low-Drag Rocket, Cornering Scalpel, Endurance Tank, Slipstream Hunter) in Track Match & Verdict', () => {
    const base = createCarDesignFromPerformance({ engine: 86, aero: 86, reliability: 86, chassis: 86 });

    // Low-Drag build: lower rear wing intentionally while keeping absDiff <= 8
    const lowDragBuild = {
      ...base,
      aero: { frontWingAngle: 86, rearWingAngle: 80 },
      chassis: { ...base.chassis, sidepodDesign: 'zeropod' },
    };
    const lowDragEval = evaluateCarDesign(lowDragBuild, INITIAL_REGULATIONS);
    assert.ok(
      lowDragEval.synergyProfile.activeSynergies.some((s) => s.id === 'low_drag_rocket')
    );

    const highSpeedTrack = { name: 'Monza', type: 'High Speed', characteristics: 'Long Straight', turns: 11, lengthKm: 5.8 };
    const baseMonza = evaluateTrackMatch({ performance: { engine: 86, aero: 86, reliability: 86, chassis: 86 }, carDesign: base }, highSpeedTrack, INITIAL_REGULATIONS);
    const rocketMonza = evaluateTrackMatch({ performance: { engine: 86, aero: 86, reliability: 86, chassis: 86 }, carDesign: lowDragBuild }, highSpeedTrack, INITIAL_REGULATIONS);
    assert.ok(rocketMonza.effectiveCarScoreDelta > baseMonza.effectiveCarScoreDelta);

    // Deliberate rear wing trim on balanced aero should read as Strategic Trade-Off rather than bad
    const wingLowDragDraft = {
      ...base,
      aero: { frontWingAngle: 86, rearWingAngle: 82 },
    };
    const lowDragVerdict = diagnoseCarDesignChange(base, wingLowDragDraft, INITIAL_REGULATIONS);
    assert.equal(lowDragVerdict.verdict, 'tradeoff');

    // Light Engine + Aggressive Undercut -> Cornering Scalpel reduces tyre wear
    const agileBuild = {
      ...base,
      aero: { frontWingAngle: 88, rearWingAngle: 85 },
      chassis: { ...base.chassis, sidepodDesign: 'aggressive_undercut', rideHeight: 88 },
      engine: { intakeSize: 82, turboSize: 82, exhaustHeader: 92 },
    };
    const agileEval = evaluateDesignSynergies(agileBuild, evaluateCarDesign(agileBuild, INITIAL_REGULATIONS));
    assert.ok(agileEval.activeSynergies.some((s) => s.id === 'cornering_scalpel'));

    // Inwash Bathtub + Cooling -> Endurance Tank
    const tankBuild = {
      ...base,
      chassis: { ...base.chassis, sidepodDesign: 'inwash_bathtub' },
      reliability: { coolingDurability: 90 },
    };
    const tankEval = evaluateCarDesign(tankBuild, INITIAL_REGULATIONS);
    assert.ok(tankEval.synergyProfile.activeSynergies.some((s) => s.id === 'endurance_tank'));
  });

  it('supports system department (engineMapping & energyMapping 3-state curves, Pure ICE ERS lock, R&D, and Supply Market)', () => {
    assert.equal(isErsAllowedByRegulations(INITIAL_REGULATIONS), true);
    const pureIceRegs = { ...INITIAL_REGULATIONS, ersHybridSystem: 'Dilarang (Pure ICE Murni)' };
    assert.equal(isErsAllowedByRegulations(pureIceRegs), false);

    const factoryTeam = {
      id: 'team_sys_test',
      name: 'System Factory',
      tier: 'Factory',
      budget: 120_000_000,
      performance: { engine: 80, aero: 80, reliability: 80, chassis: 80 },
      carDesign: createCarDesignFromPerformance({ engine: 80, aero: 80, reliability: 80, chassis: 80 }),
    };

    const baseSysEval = evaluateCarDesign(factoryTeam.carDesign, INITIAL_REGULATIONS);
    const boostedDesign = {
      ...factoryTeam.carDesign,
      system: { engineMapping: 90, energyMapping: 90 },
    };
    const boostedEval = evaluateCarDesign(boostedDesign, INITIAL_REGULATIONS);

    assert.ok(boostedEval.systemTelemetry.systemRating > baseSysEval.systemTelemetry.systemRating);
    assert.ok(boostedEval.systemTelemetry.engineMap.push.lapDeltaSec < baseSysEval.systemTelemetry.engineMap.push.lapDeltaSec);
    assert.ok(boostedEval.systemTelemetry.engineMap.save.lapDeltaSec < baseSysEval.systemTelemetry.engineMap.save.lapDeltaSec);
    assert.ok(boostedEval.systemTelemetry.energyMap.deploy.lapDeltaSec < baseSysEval.systemTelemetry.energyMap.deploy.lapDeltaSec);
    assert.ok(boostedEval.systemTelemetry.energyMap.harvest.batteryGain > baseSysEval.systemTelemetry.energyMap.harvest.batteryGain);

    // Quote & advance system R&D project cleanly
    const created = createDesignRdProject(factoryTeam, 'system', { engineMapping: 86, energyMapping: 85 }, 1, INITIAL_REGULATIONS);
    assert.equal(created.ok, true);
    let curTeam = factoryTeam;
    let curQueue = [created.project];
    let completed = [];
    for (let r = 0; r < created.project.totalRaces; r += 1) {
      const adv = advanceTeamRdProjects(curTeam, curQueue, () => 0.01, INITIAL_REGULATIONS);
      curTeam = adv.updatedTeam;
      curQueue = adv.remainingQueue;
      completed = completed.concat(adv.completedReports);
    }
    assert.equal(completed.length, 1);
    assert.equal(completed[0].department, 'system');
    assert.ok(completed[0].nextStat > completed[0].previousStat);
    assert.equal(curTeam.carDesign.system.engineMapping, 86);

    // Supply Market offers engineMapping cleanly and locks energyMapping under Pure ICE
    const privateer = INITIAL_TEAMS.find((t) => t.tier !== 'Factory');
    const engineMapCatalog = getCustomerSubsystemCatalog(INITIAL_TEAMS, 'engineMapping', privateer, INITIAL_REGULATIONS);
    assert.ok(engineMapCatalog.length >= 2);
    assert.ok(engineMapCatalog[0].customerSpecMetric.endsWith('%'));

    const lockedEnergyCatalog = getCustomerSubsystemCatalog(INITIAL_TEAMS, 'energyMapping', privateer, pureIceRegs);
    assert.equal(lockedEnergyCatalog.length, 0);

    // normalizeCarSetup validates startEngineMode & startEnergyMode
    const normValid = normalizeCarSetup({
      wingTrim: 2,
      startEngineMode: 'push',
      startEnergyMode: 'deploy',
    });
    assert.equal(normValid.startEngineMode, 'push');
    assert.equal(normValid.startEnergyMode, 'deploy');

    const normFallback = normalizeCarSetup({
      startEngineMode: 'invalid_mode',
      startEnergyMode: 'weird',
    });
    assert.equal(normFallback.startEngineMode, 'balanced');
    assert.equal(normFallback.startEnergyMode, 'balanced');

    // buildUpgradePosterSpec handles system department and exposes car archetype
    const posterSpec = buildUpgradePosterSpec({
      team: curTeam,
      report: completed[0],
      regulations: INITIAL_REGULATIONS,
      season: 1,
    });
    assert.equal(posterSpec.department, 'system');
    assert.equal(posterSpec.departmentLabel, 'SISTEM (ECU & ENERGY)');
    assert.ok(posterSpec.archetype && posterSpec.archetype.length > 0);
    assert.ok(posterSpec.systemRating > 0);
  });

  it('evaluates Engine & Reliability Select-Part trade-offs across weight, response, straight speed, temp, and mechanical risk', () => {
    const base = createCarDesignFromPerformance({ engine: 82, aero: 82, reliability: 82, chassis: 82 });

    // Top-speed heavy combo: Stage 3 + Overbore + Wide Long Turbo + Aero-Routed
    const straightSpec = {
      ...base,
      engine: {
        ...base.engine,
        intakeType: 'stage3',
        combustionType: 'overbore',
        turboType: 'wide_long_turbo',
        exhaustType: 'aero_routed',
      },
    };
    const straightEval = evaluateCarDesign(straightSpec, INITIAL_REGULATIONS);

    // Light agile corner-exit combo: Stage 1 + Overstroke + Short Turbo + Short/Log
    const agileSpec = {
      ...base,
      engine: {
        ...base.engine,
        intakeType: 'stage1',
        combustionType: 'overstroke',
        turboType: 'short_turbo',
        exhaustType: 'short_log',
      },
    };
    const agileEval = evaluateCarDesign(agileSpec, INITIAL_REGULATIONS);

    assert.ok(straightEval.engineTelemetry.horsepower > agileEval.engineTelemetry.horsepower);
    assert.ok(straightEval.engineTelemetry.straightSpeedScore > agileEval.engineTelemetry.straightSpeedScore);
    assert.ok(agileEval.engineTelemetry.responseScore > straightEval.engineTelemetry.responseScore);
    assert.ok(agileEval.engineTelemetry.engineWeightKg < straightEval.engineTelemetry.engineWeightKg);
    assert.ok(straightEval.engineTelemetry.operatingTempC > agileEval.engineTelemetry.operatingTempC);

    // Reliability Select-Part trade-offs: Compact + Low-Drag Oil + Lightweight Race vs Heavy-Duty + High-Pressure + Reinforced
    const fragileRel = {
      ...straightSpec,
      reliability: {
        ...base.reliability,
        coolingType: 'compact',
        lubricationType: 'low_drag',
        forgingType: 'lightweight_race',
      },
    };
    const enduranceRel = {
      ...straightSpec,
      reliability: {
        ...base.reliability,
        coolingType: 'heavy_duty',
        lubricationType: 'high_pressure',
        forgingType: 'reinforced_endurance',
      },
    };
    const fragileEval = evaluateCarDesign(fragileRel, INITIAL_REGULATIONS);
    const enduranceEval = evaluateCarDesign(enduranceRel, INITIAL_REGULATIONS);

    assert.ok(enduranceEval.dominantStats.reliability > fragileEval.dominantStats.reliability);
    assert.ok(enduranceEval.engineTelemetry.operatingTempC < fragileEval.engineTelemetry.operatingTempC);
    assert.ok(fragileEval.engineTelemetry.horsepower > enduranceEval.engineTelemetry.horsepower);
    assert.ok(fragileEval.dominantStats.aero > enduranceEval.dominantStats.aero);
    assert.equal(enduranceEval.reliabilityTelemetry.highGProtection, 'Maksimal');
    assert.equal(fragileEval.reliabilityTelemetry.highGProtection, 'Tipis');

    // Quote R&D project for changing Engine / Reliability parts without slider deltas
    const factoryTeam = {
      id: 'team_parts_quote',
      name: 'Parts Factory',
      tier: 'Factory',
      budget: 100_000_000,
      performance: { engine: 82, aero: 82, reliability: 82, chassis: 82 },
      carDesign: base,
    };
    const engineQuote = quoteDesignRdProject(factoryTeam, 'engine', straightSpec.engine, INITIAL_REGULATIONS);
    assert.equal(engineQuote.ok, true);
    assert.ok(engineQuote.philosophyChanges.length >= 4);

    const relQuote = quoteDesignRdProject(factoryTeam, 'reliability', enduranceRel.reliability, INITIAL_REGULATIONS);
    assert.equal(relQuote.ok, true);
    assert.ok(relQuote.philosophyChanges.length >= 2);
  });

  it('evaluates Venturi Tunnel, regulation-adaptive DRS/Active Aero, and Chassis/System Select-Part trade-offs', () => {
    const base = createCarDesignFromPerformance({ engine: 82, aero: 82, reliability: 82, chassis: 82 });

    // Regulation mode detection & catalog adaptation
    assert.equal(getActiveAeroRegulationMode(INITIAL_REGULATIONS), 'drs');
    assert.equal(
      getActiveAeroRegulationMode({
        ...INITIAL_REGULATIONS,
        aeroActiveWings: 'Active Aerodynamics Bebas (Depan & Belakang Dinamis)',
      }),
      'active_aero'
    );
    const staticRegs = {
      ...INITIAL_REGULATIONS,
      aeroActiveWings: 'Dilarang Sayap Bergerak (Statis)',
      overtakeSystem: 'Pure Racing (Tanpa Bantuan)',
    };
    assert.equal(getActiveAeroRegulationMode(staticRegs), 'disabled');
    assert.match(getAeroActiveModeCatalog(staticRegs).aggressive_flap.label, /Terkunci/i);

    // Aggressive Venturi + Extreme Stall vs High-Clearance + Compact Flap
    const deepVenturiDesign = {
      ...base,
      aero: {
        ...base.aero,
        venturiType: 'aggressive_venturi',
        activeAeroMode: 'aggressive_flap',
      },
    };
    const highFloorDesign = {
      ...base,
      aero: {
        ...base.aero,
        venturiType: 'high_clearance_floor',
        activeAeroMode: 'conservative_flap',
      },
    };
    const deepEval = evaluateCarDesign(deepVenturiDesign, INITIAL_REGULATIONS);
    const highEval = evaluateCarDesign(highFloorDesign, INITIAL_REGULATIONS);

    assert.ok(deepEval.handlingProfile.porpoisingRisk > highEval.handlingProfile.porpoisingRisk);
    assert.ok(deepEval.engineTelemetry.straightSpeedScore > highEval.engineTelemetry.straightSpeedScore);
    assert.equal(deepEval.aeroTelemetry.kerbTolerance, 'Rentan');
    assert.equal(highEval.aeroTelemetry.kerbTolerance, 'Tinggi');
    assert.ok(deepEval.aeroTelemetry.vortexIntensity > highEval.aeroTelemetry.vortexIntensity);

    // Under static wing rules, changing activeAeroMode is locked & rejected cleanly
    const factoryTeam = {
      id: 'team_aero_chassis_sys',
      name: 'Aero System Works',
      tier: 'Factory',
      budget: 120_000_000,
      performance: { engine: 82, aero: 82, reliability: 82, chassis: 82 },
      carDesign: base,
    };
    const staticLockedQuote = quoteDesignRdProject(
      factoryTeam,
      'aero',
      { activeAeroMode: 'aggressive_flap' },
      staticRegs
    );
    assert.equal(staticLockedQuote.ok, false);

    const aeroDrsQuote = quoteDesignRdProject(
      factoryTeam,
      'aero',
      { venturiType: 'aggressive_venturi', activeAeroMode: 'aggressive_flap' },
      INITIAL_REGULATIONS
    );
    assert.equal(aeroDrsQuote.ok, true);
    assert.ok(aeroDrsQuote.philosophyChanges.length >= 2);

    // Track Match: bumpy street circuit punishes deep venturi & favors high clearance
    const bumpyStreet = { id: 'monaco_test', name: 'Monaco Street', category: 'Street', distanceKm: 3.3 };
    const fastTrack = { id: 'monza_test', name: 'Monza GP', category: 'High-Speed', distanceKm: 5.79 };
    const deepBumpyMatch = evaluateTrackMatch(
      { ...factoryTeam, carDesign: deepVenturiDesign },
      bumpyStreet,
      INITIAL_REGULATIONS
    );
    const highBumpyMatch = evaluateTrackMatch(
      { ...factoryTeam, carDesign: highFloorDesign },
      bumpyStreet,
      INITIAL_REGULATIONS
    );
    const deepFastMatch = evaluateTrackMatch(
      { ...factoryTeam, carDesign: deepVenturiDesign },
      fastTrack,
      INITIAL_REGULATIONS
    );
    assert.ok(highBumpyMatch.effectiveCarScoreDelta > deepBumpyMatch.effectiveCarScoreDelta);
    assert.ok(deepFastMatch.effectiveCarScoreDelta > deepBumpyMatch.effectiveCarScoreDelta);

    // Chassis + System Select-Part trade-offs & quotes
    const agileChassisSys = {
      ...base,
      chassis: {
        ...base.chassis,
        suspensionType: 'anti_dive',
        brakeType: 'sprint_rotors',
        ballastType: 'front_biased',
      },
      system: {
        ...base.system,
        batteryType: 'sprint_cell',
        motorType: 'harvest_winding',
        gearboxType: 'carbon_ultralight',
      },
    };
    const agileSysEval = evaluateCarDesign(agileChassisSys, INITIAL_REGULATIONS);
    const baseEval = evaluateCarDesign(base, INITIAL_REGULATIONS);
    assert.ok(agileSysEval.engineTelemetry.responseScore > baseEval.engineTelemetry.responseScore);
    assert.ok(agileSysEval.engineTelemetry.engineWeightKg < baseEval.engineTelemetry.engineWeightKg);
    assert.ok(agileSysEval.chassisTelemetry.partTyreWearDelta > baseEval.chassisTelemetry.partTyreWearDelta);
    assert.ok(
      agileSysEval.systemTelemetry.energyMap.harvest.batteryGain >
        baseEval.systemTelemetry.energyMap.harvest.batteryGain
    );

    const chassisQuote = quoteDesignRdProject(
      factoryTeam,
      'chassis',
      agileChassisSys.chassis,
      INITIAL_REGULATIONS
    );
    assert.equal(chassisQuote.ok, true);
    assert.equal(chassisQuote.philosophyChanges.length, 3);

    const systemQuote = quoteDesignRdProject(
      factoryTeam,
      'system',
      agileChassisSys.system,
      INITIAL_REGULATIONS
    );
    assert.equal(systemQuote.ok, true);
    assert.equal(systemQuote.philosophyChanges.length, 3);

    // Supply Market philosophyOverride exposure for Aero, Chassis & System parts
    const privateerTeam = {
      id: 'team_priv_market',
      name: 'Privateer Test',
      tier: 'Privateer',
      budget: 90_000_000,
      performance: { engine: 78, aero: 78, reliability: 78, chassis: 78 },
      carDesign: base,
    };
    const fwOffers = getCustomerSubsystemCatalog(INITIAL_TEAMS, 'frontWingAngle', privateerTeam, INITIAL_REGULATIONS);
    assert.ok(fwOffers.length > 0);
    assert.ok(fwOffers.some((o) => Boolean(o.philosophyOverride?.frontWingType && o.philosophyOverride?.venturiType)));

    const rwDrsOffers = getCustomerSubsystemCatalog(INITIAL_TEAMS, 'rearWingAngle', privateerTeam, INITIAL_REGULATIONS);
    assert.ok(rwDrsOffers.some((o) => Boolean(o.philosophyOverride?.rearWingType && o.philosophyOverride?.activeAeroMode)));

    const wingDesignQuote = quoteDesignRdProject(
      factoryTeam,
      'aero',
      { frontWingType: 'high_downforce', rearWingType: 'low_drag' },
      INITIAL_REGULATIONS
    );
    assert.equal(wingDesignQuote.ok, true);
    assert.ok(wingDesignQuote.philosophyChanges.some((c) => c.key === 'frontWingType'));
    assert.ok(wingDesignQuote.philosophyChanges.some((c) => c.key === 'rearWingType'));

    const rwStaticOffers = getCustomerSubsystemCatalog(INITIAL_TEAMS, 'rearWingAngle', privateerTeam, staticRegs);
    assert.ok(rwStaticOffers.every((o) => o.philosophyOverride?.activeAeroMode === undefined));

    const rhOffers = getCustomerSubsystemCatalog(INITIAL_TEAMS, 'rideHeight', privateerTeam, INITIAL_REGULATIONS);
    assert.ok(rhOffers.some((o) => Boolean(o.philosophyOverride?.suspensionType && o.philosophyOverride?.brakeType && o.philosophyOverride?.ballastType)));

    const engMapOffers = getCustomerSubsystemCatalog(INITIAL_TEAMS, 'engineMapping', privateerTeam, INITIAL_REGULATIONS);
    assert.ok(engMapOffers.some((o) => Boolean(o.philosophyOverride?.gearboxType)));

    const ersMapOffers = getCustomerSubsystemCatalog(INITIAL_TEAMS, 'energyMapping', privateerTeam, INITIAL_REGULATIONS);
    assert.ok(ersMapOffers.some((o) => Boolean(o.philosophyOverride?.batteryType && o.philosophyOverride?.motorType)));

    // Poster telemetry spec includes Venturi, Active Aero, Chassis & System part labels
    const posterSpec = buildUpgradePosterSpec({
      team: { ...factoryTeam, carDesign: agileChassisSys },
      report: { department: 'aero', label: 'Venturi & DRS Upgrade', previousStat: 82, nextStat: 85, actualGain: 3 },
      regulations: INITIAL_REGULATIONS,
      season: 2,
    });
    assert.ok(posterSpec.telemetry.venturiLabel);
    assert.ok(posterSpec.telemetry.activeAeroLabel);
    assert.ok(posterSpec.telemetry.chassisPartsLabel);
    assert.ok(posterSpec.telemetry.systemPartsLabel);

    const profileRatings = computeCarTrackProfileRatings(deepEval);
    assert.deepEqual(
      profileRatings.map((r) => r.label),
      ['Main Straight', 'Fast Corner', 'Slow Corner', 'Overtake', 'Reliability']
    );
    assert.ok(profileRatings.every((r) => r.value >= 40 && r.value <= 99));

    // Chassis Airflow Stage 1-5 (Bargeboard & Floor Edge) + Supply Market Stage 2 cap
    const airflowStageQuote = quoteDesignRdProject(
      factoryTeam,
      'chassis',
      { bargeboardType: 'stage5', floorEdgeType: 'stage5' },
      INITIAL_REGULATIONS
    );
    assert.equal(airflowStageQuote.ok, true);
    assert.ok(airflowStageQuote.philosophyChanges.some((c) => c.key === 'bargeboardType'));
    assert.ok(airflowStageQuote.philosophyChanges.some((c) => c.key === 'floorEdgeType'));

    const airflowOffers = getCustomerSubsystemCatalog(INITIAL_TEAMS, 'chassisAirflow', privateerTeam, INITIAL_REGULATIONS);
    assert.ok(airflowOffers.length > 0);
    assert.ok(
      airflowOffers.every(
        (o) =>
          ['stage1', 'stage2'].includes(o.philosophyOverride?.bargeboardType) &&
          ['stage1', 'stage2'].includes(o.philosophyOverride?.floorEdgeType)
      )
    );
  });

  it('exposes combustionChamber, lubricationSystem, and internalForging as separate Supply Market sub-components', () => {
    const engineSubs = RD_SUBSYSTEMS.filter((s) => s.department === 'engine').map((s) => s.id);
    assert.deepEqual(engineSubs, ['intakeSize', 'combustionChamber', 'turboSize', 'exhaustHeader']);

    const reliabilitySubs = RD_SUBSYSTEMS.filter((s) => s.department === 'reliability').map((s) => s.id);
    assert.deepEqual(reliabilitySubs, ['coolingDurability', 'lubricationSystem', 'internalForging']);

    assert.equal(formatSubsystemMetric('combustionChamber', 80), '948 HP');
    assert.equal(formatSubsystemMetric('lubricationSystem', 80), '7.4 bar');
    assert.equal(formatSubsystemMetric('internalForging', 80), '17900 RPM');

    const privateerTeam = INITIAL_TEAMS.find((t) => !t.isFactory && t.active);
    const combustionOffers = getCustomerSubsystemCatalog(INITIAL_TEAMS, 'combustionChamber', privateerTeam, INITIAL_REGULATIONS);
    const oilOffers = getCustomerSubsystemCatalog(INITIAL_TEAMS, 'lubricationSystem', privateerTeam, INITIAL_REGULATIONS);
    const forgingOffers = getCustomerSubsystemCatalog(INITIAL_TEAMS, 'internalForging', privateerTeam, INITIAL_REGULATIONS);
    assert.ok(combustionOffers.length > 0 && combustionOffers[0].philosophyOverride?.combustionType);
    assert.ok(oilOffers.length > 0 && oilOffers[0].philosophyOverride?.lubricationType);
    assert.ok(forgingOffers.length > 0 && forgingOffers[0].philosophyOverride?.forgingType);
  });

  it('computes physicsTelemetry (HP, Downforce, Weight, P/W, L/D) and 5 track ratings', () => {
    const team = {
      id: 'phys_team',
      tier: 'Factory',
      performance: { engine: 85, aero: 86, reliability: 84, chassis: 85 },
      carDesign: createCarDesignFromPerformance({ engine: 85, aero: 86, reliability: 84, chassis: 85 }),
    };
    const evalRes = evaluateCarDesign(team.carDesign, INITIAL_REGULATIONS);
    const phys = evalRes.physicsTelemetry;
    assert.ok(phys);
    assert.ok(phys.powerHp >= 750);
    assert.ok(phys.downforceKg >= 950);
    assert.equal(
      phys.totalWeightKg,
      Number((phys.engineWeightKg + phys.chassisWeightKg).toFixed(1))
    );
    assert.ok(phys.powerToWeight > 800);
    assert.ok(phys.downforceToDrag > 1.5);

    const trackRatings = computeCarTrackProfileRatings(evalRes);
    assert.deepEqual(
      trackRatings.map((r) => r.id),
      ['mainStraight', 'fastCorner', 'slowCorner', 'overtake', 'reliability']
    );
    trackRatings.forEach((r) => {
      assert.ok(r.value >= 40 && r.value <= 99);
    });
  });

  it('supports Open Formula (BoP Bebas) I6/V6/V8 engine configs and turbo count options', () => {
    assert.deepEqual(Object.keys(ENGINE_CONFIG_PARTS), ['i6', 'v6', 'v8']);
    assert.deepEqual(Object.keys(ENGINE_TURBO_COUNT_PARTS), ['na', 'single', 'twin']);

    const openRegs = {
      ...INITIAL_REGULATIONS,
      engineFormula: 'Open Formula (BoP Equivalent)',
      engineLayout: 'Open',
      engineAspiration: 'Twin-Turbo',
      engineDisplacementL: 3.0,
    };
    const v6Regs = {
      ...INITIAL_REGULATIONS,
      engineFormula: 'Hybrid-Turbo V6 (1.6L)',
      engineLayout: 'V6',
      engineAspiration: 'Single Turbo',
      engineDisplacementL: 1.6,
    };
    const evRegs = {
      ...INITIAL_REGULATIONS,
      engineFormula: 'Full Electric E-Drive',
      engineLayout: 'Electric',
      engineAspiration: 'Electric',
      engineDisplacementL: 0,
    };

    assert.equal(isOpenEngineFormulaByRegulations(openRegs), true);
    assert.equal(isOpenEngineFormulaByRegulations(v6Regs), false);
    assert.equal(isOpenEngineFormulaByRegulations(evRegs), false);

    const base = createCarDesignFromPerformance({ engine: 82, aero: 82, reliability: 82, chassis: 82 });
    const i6NaEval = evaluateCarDesign(
      { ...base, engine: { ...base.engine, engineConfig: 'i6', turboCount: 'na' } },
      openRegs
    );
    const v8TwinEval = evaluateCarDesign(
      { ...base, engine: { ...base.engine, engineConfig: 'v8', turboCount: 'twin' } },
      openRegs
    );

    assert.equal(i6NaEval.engineTelemetry.isOpenFormula, true);
    assert.equal(i6NaEval.engineTelemetry.turboEnabled, false);
    assert.equal(v8TwinEval.engineTelemetry.turboEnabled, true);
    assert.ok(v8TwinEval.engineTelemetry.horsepower > i6NaEval.engineTelemetry.horsepower);
    assert.ok(v8TwinEval.engineTelemetry.engineWeightKg > i6NaEval.engineTelemetry.engineWeightKg);
    assert.ok(i6NaEval.engineTelemetry.responseScore > v8TwinEval.engineTelemetry.responseScore);

    const factoryTeam = {
      id: 'team_open_bop',
      name: 'Open BoP Team',
      tier: 'Factory',
      budget: 150_000_000,
      performance: { engine: 82, aero: 82, reliability: 82, chassis: 82 },
      carDesign: base,
    };

    const openQuote = quoteDesignRdProject(
      factoryTeam,
      'engine',
      { engineConfig: 'v8', turboCount: 'twin' },
      openRegs
    );
    assert.equal(openQuote.ok, true);
    assert.ok(openQuote.philosophyChanges.some((c) => c.key === 'engineConfig'));
    assert.ok(openQuote.philosophyChanges.some((c) => c.key === 'turboCount'));

    const naQuoteIgnoringTurbo = quoteDesignRdProject(
      factoryTeam,
      'engine',
      { turboCount: 'na', turboType: 'wide_long_turbo' },
      openRegs
    );
    assert.equal(naQuoteIgnoringTurbo.ok, true);
    assert.ok(naQuoteIgnoringTurbo.philosophyChanges.some((c) => c.key === 'turboCount'));
    assert.equal(
      naQuoteIgnoringTurbo.philosophyChanges.some((c) => c.key === 'turboType'),
      false
    );

    // Non-open regulations ignore engineConfig and turboCount changes
    const stdIgnored = quoteDesignRdProject(
      factoryTeam,
      'engine',
      { engineConfig: 'v8', turboCount: 'twin' },
      v6Regs
    );
    assert.equal(stdIgnored.ok, false);
  });

  it('removes all Engine R&D options and ICE grey area violations under Full Electric (EV) regulations', () => {
    const evRegs = {
      ...INITIAL_REGULATIONS,
      engineFormula: 'Full Electric E-Drive',
      engineLayout: 'Electric',
      engineAspiration: 'Electric',
      engineDisplacementL: 0,
    };

    assert.equal(isElectricRegulations(evRegs), true);
    assert.equal(isEngineRdAllowedByRegulations(evRegs), false);

    const factoryTeam = {
      id: 'team_ev_test',
      name: 'EV Factory',
      tier: 'Factory',
      budget: 120_000_000,
      performance: { engine: 82, aero: 82, reliability: 82, chassis: 82 },
      carDesign: createCarDesignFromPerformance({ engine: 82, aero: 82, reliability: 82, chassis: 82 }),
    };

    const engineQuote = quoteDesignRdProject(
      factoryTeam,
      'engine',
      { intakeSize: 88, intakeType: 'stage3' },
      evRegs
    );
    assert.equal(engineQuote.ok, false);
    assert.match(engineQuote.reason, /Full Electric|EV/i);

    const evOverEngine = {
      ...factoryTeam.carDesign,
      engine: {
        ...factoryTeam.carDesign.engine,
        intakeSize: 99,
        combustionLevel: 99,
        turboSize: 99,
        exhaustHeader: 99,
      },
    };
    const evEval = evaluateCarDesign(evOverEngine, evRegs);
    assert.equal(evEval.engineTelemetry.isElectric, true);
    assert.equal(evEval.engineTelemetry.engineRdAllowed, false);
    assert.equal(
      evEval.greyAreaViolations.some((v) => v.department === 'engine'),
      false
    );

    const supplier = INITIAL_TEAMS.find((t) => t.tier === 'Factory');
    const offer = getManufacturerSubsystemOffer(supplier, 'intakeSize', evRegs);
    assert.equal(offer.ok, false);
  });

  it('allows all R&D part choices without negative FIA legality penalties', () => {
    const catalogs = [
      AIRFLOW_MODES,
      SIDEPOD_DESIGNS,
      AERO_FRONT_WING_PARTS,
      AERO_REAR_WING_PARTS,
      AERO_VENTURI_PARTS,
      AERO_ACTIVE_MODE_PARTS,
      ENGINE_CONFIG_PARTS,
      ENGINE_TURBO_COUNT_PARTS,
      ENGINE_INTAKE_PARTS,
      ENGINE_COMBUSTION_PARTS,
      ENGINE_TURBO_PARTS,
      ENGINE_EXHAUST_PARTS,
      RELIABILITY_COOLING_PARTS,
      RELIABILITY_OIL_PARTS,
      RELIABILITY_FORGING_PARTS,
      CHASSIS_BARGEBOARD_PARTS,
      CHASSIS_FLOOR_EDGE_PARTS,
      CHASSIS_SUSPENSION_PARTS,
      CHASSIS_BRAKE_PARTS,
      CHASSIS_BALLAST_PARTS,
      SYSTEM_BATTERY_PARTS,
      SYSTEM_MOTOR_PARTS,
      SYSTEM_GEARBOX_PARTS,
    ];

    for (const catalog of catalogs) {
      for (const part of Object.values(catalog)) {
        assert.ok(
          (part.legalityOffset ?? 0) >= 0,
          `Expected non-negative legalityOffset for ${part.id}, got ${part.legalityOffset}`
        );
      }
    }

    const baseAllowances = getRegulationDesignAllowances(INITIAL_REGULATIONS);
    const aggressiveDesign = createCarDesignFromPerformance(
      { engine: 82, aero: 82, reliability: 82, chassis: 82 },
      {
        airflowMode: 'outwash',
        sidepodDesign: 'zeropod',
        frontWingType: 'high_downforce',
        rearWingType: 'high_downforce',
        venturiType: 'aggressive_venturi',
        activeAeroMode: 'aggressive_flap',
        bargeboardType: 'stage5',
        floorEdgeType: 'stage5',
        intakeType: 'stage3',
        combustionType: 'overbore',
        turboType: 'wide_long_turbo',
        exhaustType: 'aero_routed',
        forgingType: 'lightweight_race',
      }
    );
    const aggEval = evaluateCarDesign(aggressiveDesign, INITIAL_REGULATIONS);
    for (const key of Object.keys(baseAllowances)) {
      assert.ok(
        aggEval.effectiveAllowances[key] >= baseAllowances[key],
        `Expected allowance for ${key} (${aggEval.effectiveAllowances[key]}) >= base (${baseAllowances[key]})`
      );
    }
    assert.equal(aggEval.isGreyAreaActive, false);
  });

  it('includes 1 unique cheap basic third-party real-life supplier per subsystem in Supply Market', () => {
    const subIds = RD_SUBSYSTEMS.map((s) => s.id);
    assert.equal(subIds.length, 14);

    const names = new Set();
    for (const subId of subIds) {
      const vendor = THIRD_PARTY_SUBSYSTEM_SUPPLIERS[subId];
      assert.ok(vendor, `Missing third-party supplier for ${subId}`);
      assert.ok(vendor.supplierName.length > 0);
      names.add(vendor.supplierName);
    }
    assert.equal(names.size, subIds.length);
    assert.ok(names.has('Rolls-Royce Power Systems'));
    assert.ok(names.has('Dassault Aviation'));
    assert.ok(names.has('Cosworth Engineering'));

    const privateerTeam = INITIAL_TEAMS.find((t) => t.tier !== 'Factory' && t.licenseActive);
    for (const subId of subIds) {
      const catalog = getCustomerSubsystemCatalog(INITIAL_TEAMS, subId, privateerTeam, INITIAL_REGULATIONS);
      const thirdPartyOffers = catalog.filter((o) => o.isThirdParty);
      const factoryOffers = catalog.filter((o) => !o.isThirdParty);
      assert.equal(thirdPartyOffers.length, 1, `Expected 1 third-party offer for ${subId}`);
      const tpOffer = thirdPartyOffers[0];
      assert.ok(tpOffer.customerSpecLevel <= 68);
      for (const fOffer of factoryOffers) {
        assert.ok(
          tpOffer.cost < fOffer.cost,
          `Expected third-party ${tpOffer.supplierName} (${tpOffer.cost}) cheaper than ${fOffer.supplierName} (${fOffer.cost})`
        );
      }
    }

    const evRegs = {
      ...INITIAL_REGULATIONS,
      engineFormula: 'Full Electric E-Drive',
      engineLayout: 'Electric',
      engineAspiration: 'Electric',
      engineDisplacementL: 0,
    };
    const naRegs = {
      ...INITIAL_REGULATIONS,
      engineFormula: 'Naturally Aspirated V10 (3.0L)',
      engineLayout: 'V10',
      engineAspiration: 'Naturally Aspirated',
      engineDisplacementL: 3.0,
    };
    const pureIceRegs = {
      ...INITIAL_REGULATIONS,
      ersHybridSystem: 'Dilarang (Pure ICE Murni)',
    };
    const staticWingRegs = {
      ...INITIAL_REGULATIONS,
      aeroActiveWings: 'Dilarang Sayap Bergerak (Statis)',
      overtakeSystem: 'Pure Racing (Tanpa Bantuan)',
    };

    assert.equal(getThirdPartySubsystemOffer('intakeSize', evRegs).ok, false);
    assert.equal(getThirdPartySubsystemOffer('turboSize', naRegs).ok, false);
    assert.equal(getThirdPartySubsystemOffer('energyMapping', pureIceRegs).ok, false);

    const dallaraStatic = getThirdPartySubsystemOffer('rearWingAngle', staticWingRegs);
    assert.equal(dallaraStatic.ok, true);
    assert.equal(dallaraStatic.philosophyOverride.activeAeroMode, undefined);
  });

  it('resolves Pre-Season and After-Season R&D instantaneously without GP waiting', () => {
    assert.equal(
      isOffSeasonRdWindow({ seasonFinished: false, currentRoundIndex: 0, calendar: [{ completed: false }] }),
      true
    );
    assert.equal(
      isOffSeasonRdWindow({ seasonFinished: true, currentRoundIndex: 9, calendar: [{ completed: true }] }),
      true
    );
    assert.equal(
      isOffSeasonRdWindow({ seasonFinished: false, currentRoundIndex: 1, calendar: [{ completed: true }, { completed: false }] }),
      false
    );
    assert.equal(
      isOffSeasonRdWindow({ seasonFinished: false, currentRoundIndex: 0, calendar: [{ completed: true }] }),
      false
    );

    const team = {
      id: 'team_offseason',
      name: 'OffSeason Factory',
      tier: 'Factory',
      budget: 120_000_000,
      performance: { engine: 80, aero: 80, reliability: 80, chassis: 80 },
      carDesign: createCarDesignFromPerformance({ engine: 80, aero: 80, reliability: 80, chassis: 80 }),
    };

    const aduoRegs = {
      ...INITIAL_REGULATIONS,
      rdAllocationSystem: 'ADUO (Catch-Up)',
    };
    const created = createDesignRdProject(
      team,
      'engine',
      { intakeSize: 84, combustionLevel: 84, turboSize: 84, exhaustHeader: 84 },
      aduoRegs,
      0
    );
    assert.equal(created.ok, true);
    assert.equal(created.project.forNextSeason, true);

    const { updatedTeam, report } = resolveInstantOffSeasonRdProject(
      team,
      created.project,
      aduoRegs,
      0,
      () => 0.01
    );
    assert.ok(report);
    assert.equal(report.totalRaces, 0);
    assert.equal(report.racesRemaining, 0);
    assert.equal(report.status, 'completed');
    assert.equal(report.forNextSeason, false);
    assert.equal(report.failedCorrelation, false);
    assert.ok(updatedTeam.performance.engine > team.performance.engine);
    assert.equal(updatedTeam.carDesign.engine.intakeSize, 84);

    // Correlation failure in off-season still returns failed report without stat gain
    const failed = resolveInstantOffSeasonRdProject(
      team,
      created.project,
      aduoRegs,
      0,
      () => 0.99
    );
    assert.equal(failed.report.failedCorrelation, true);
    assert.equal(failed.report.actualGain, 0);
    assert.equal(failed.updatedTeam.performance.engine, team.performance.engine);
  });

  it('computes SECU ERS deployment (kW/HP vs km/h) and MGU-K harvestment (kW vs Push/Balance/Save) profiles', () => {
    const baseDesign = createCarDesignFromPerformance({ engine: 82, aero: 82, reliability: 82, chassis: 82 });

    const stdEval = evaluateCarDesign(baseDesign, INITIAL_REGULATIONS);
    const stdDeploy = stdEval.systemTelemetry.ersDeploymentProfile;
    const stdHarvest = stdEval.systemTelemetry.mgukHarvestProfile;

    assert.equal(stdDeploy.points.length, 9);
    assert.equal(stdDeploy.points[0].speedKmh, 60);
    assert.equal(stdDeploy.points[8].speedKmh, 360);
    assert.ok(stdDeploy.peakKw > 120 && stdDeploy.peakKw <= 170);
    assert.ok(stdDeploy.peakHp > stdDeploy.peakKw);
    assert.ok(stdDeploy.points[2].deployKw >= stdDeploy.points[0].deployKw);
    assert.ok(stdDeploy.points[2].deployKw > stdDeploy.points[8].deployKw);

    assert.deepEqual(
      stdHarvest.modes.map((m) => m.mode),
      ['push', 'balance', 'save']
    );
    assert.ok(stdHarvest.modes[0].kw < stdHarvest.modes[1].kw);
    assert.ok(stdHarvest.modes[1].kw < stdHarvest.modes[2].kw);

    // Unlimited KERS scales significantly higher
    const unlimitedEval = evaluateCarDesign(
      { ...baseDesign, system: { ...baseDesign.system, energyMapping: 94, motorType: 'deploy_winding' } },
      { ...INITIAL_REGULATIONS, ersHybridSystem: 'Bebas KERS Unlimited (>350 kW)' }
    );
    assert.ok(unlimitedEval.systemTelemetry.ersDeploymentProfile.peakKw > 350);
    assert.ok(unlimitedEval.systemTelemetry.mgukHarvestProfile.maxHarvestKw > 300);

    // Pure ICE disables deployment and harvest curves
    const pureIceEval = evaluateCarDesign(baseDesign, {
      ...INITIAL_REGULATIONS,
      ersHybridSystem: 'Dilarang (Pure ICE Murni)',
    });
    assert.equal(pureIceEval.systemTelemetry.ersDeploymentProfile.peakKw, 0);
    assert.equal(pureIceEval.systemTelemetry.mgukHarvestProfile.maxHarvestKw, 0);
  });

  it('defaults legacy saves without engineVolume to v24 and isolates volume effects to Open Formula', () => {
    const legacyTeam = {
      ...INITIAL_TEAMS[0],
      carDesign: {
        ...createCarDesignFromPerformance(INITIAL_TEAMS[0].performance),
        engine: {
          ...createCarDesignFromPerformance(INITIAL_TEAMS[0].performance).engine,
        },
      },
    };
    delete legacyTeam.carDesign.engine.engineVolume;

    const normalized = ensureTeamCarDesign(legacyTeam);
    assert.equal(normalized.engine.engineVolume, 'v24');
    assert.deepEqual(Object.keys(ENGINE_VOLUME_PARTS), ['v16', 'v24', 'v30', 'v40']);

    const openRegs = {
      ...INITIAL_REGULATIONS,
      engineFormula: 'Open Formula (BoP Equivalent)',
      engineLayout: 'Open',
      engineAspiration: 'Twin-Turbo',
      engineDisplacementL: 3.0,
    };
    const closedRegs = {
      ...INITIAL_REGULATIONS,
      engineFormula: 'Hybrid-Turbo V6 (1.6L)',
      engineLayout: 'V6',
      engineAspiration: 'Single Turbo',
      engineDisplacementL: 1.6,
    };

    const designV16 = {
      ...normalized,
      engine: { ...normalized.engine, engineVolume: 'v16' },
    };
    const designV40 = {
      ...normalized,
      engine: { ...normalized.engine, engineVolume: 'v40' },
    };

    // Under Open Formula, v40 produces significantly more HP, weight, temp, and less response than v16
    const openV16 = evaluateCarDesign(designV16, openRegs);
    const openV40 = evaluateCarDesign(designV40, openRegs);
    assert.equal(openV16.engineTelemetry.parts.engineVolume, 'v16');
    assert.equal(openV40.engineTelemetry.parts.engineVolume, 'v40');
    assert.ok(openV40.engineTelemetry.horsepower > openV16.engineTelemetry.horsepower);
    assert.ok(openV40.engineTelemetry.engineWeightKg > openV16.engineTelemetry.engineWeightKg);
    assert.ok(openV40.engineTelemetry.operatingTempC > openV16.engineTelemetry.operatingTempC);
    assert.ok(openV16.engineTelemetry.responseScore > openV40.engineTelemetry.responseScore);

    // Under Non-Open Formula, engineVolume does not affect evaluation
    const closedV16 = evaluateCarDesign(designV16, closedRegs);
    const closedV40 = evaluateCarDesign(designV40, closedRegs);
    assert.equal(closedV16.engineTelemetry.horsepower, closedV40.engineTelemetry.horsepower);
    assert.equal(closedV16.engineTelemetry.engineWeightKg, closedV40.engineTelemetry.engineWeightKg);
    assert.equal(closedV16.engineTelemetry.operatingTempC, closedV40.engineTelemetry.operatingTempC);
    assert.equal(closedV16.engineTelemetry.responseScore, closedV40.engineTelemetry.responseScore);

    // quoteDesignRdProject charges retooling when engineVolume changes in Open Formula, and locks it otherwise
    const teamWithV24 = {
      ...legacyTeam,
      carDesign: { ...normalized, engine: { ...normalized.engine, engineVolume: 'v24' } },
    };
    const openQuote = quoteDesignRdProject(
      teamWithV24,
      'engine',
      { ...teamWithV24.carDesign.engine, engineVolume: 'v40' },
      openRegs
    );
    assert.equal(openQuote.ok, true);
    assert.ok(openQuote.cost > 0);
    assert.ok(
      openQuote.philosophyChanges.some((c) => c.label?.includes('Volume Mesin')) ||
        openQuote.label.includes('Volume Mesin'),
      'Expected quote to include Volume Mesin change'
    );

    const closedQuote = quoteDesignRdProject(
      teamWithV24,
      'engine',
      { ...teamWithV24.carDesign.engine, engineVolume: 'v40' },
      closedRegs
    );
    assert.equal(closedQuote.ok, false);
  });

  it('supports ENGINE_STANDARD_PRESETS, generic registry, apply/detect helpers, and NA/Open Formula rules', () => {
    assert.equal(supportsStandardRdMode('engine'), true);
    assert.equal(supportsStandardRdMode('aero'), false);
    assert.equal(supportsStandardRdMode('chassis'), false);
    assert.equal(supportsStandardRdMode('system'), false);
    assert.equal(supportsStandardRdMode('reliability'), false);
    assert.equal(getStandardPresetsForDept('engine'), ENGINE_STANDARD_PRESETS);
    assert.equal(RD_STANDARD_PRESETS_BY_DEPT.aero, null);

    const openRegs = {
      ...INITIAL_REGULATIONS,
      engineFormula: 'Open Formula (BoP Equivalent)',
      engineLayout: 'Open',
      engineAspiration: 'Twin-Turbo',
      engineDisplacementL: 3.0,
    };
    const turboRegs = {
      ...INITIAL_REGULATIONS,
      engineFormula: 'Hybrid-Turbo V6 (1.6L)',
      engineLayout: 'V6',
      engineAspiration: 'Single Turbo',
      engineDisplacementL: 1.6,
    };
    const naRegs = {
      ...INITIAL_REGULATIONS,
      engineFormula: 'Naturally Aspirated V10 (3.0L)',
      engineLayout: 'V10',
      engineAspiration: 'Naturally Aspirated',
      engineDisplacementL: 3.0,
    };

    const baseEngine = {
      ...createCarDesignFromPerformance(INITIAL_TEAMS[0].performance).engine,
      engineConfig: 'v8',
      engineVolume: 'v30',
      turboType: 'wide_short_turbo',
    };

    for (const [presetId, preset] of Object.entries(ENGINE_STANDARD_PRESETS)) {
      // Open Formula: sets turboCount + parts, preserves engineConfig & engineVolume
      const appliedOpen = applyEngineStandardPreset(baseEngine, presetId, openRegs);
      assert.equal(appliedOpen.engineConfig, 'v8');
      assert.equal(appliedOpen.engineVolume, 'v30');
      assert.equal(appliedOpen.turboCount, preset.openFormulaTurboCount);
      assert.equal(appliedOpen.intakeType, preset.parts.intakeType);
      assert.equal(appliedOpen.combustionType, preset.parts.combustionType);
      assert.equal(appliedOpen.exhaustType, preset.parts.exhaustType);
      if (preset.openFormulaTurboCount === 'na') {
        assert.equal(appliedOpen.turboType, baseEngine.turboType);
      } else {
        assert.equal(appliedOpen.turboType, preset.parts.turboType);
      }
      assert.equal(detectEngineStandardPreset(appliedOpen, openRegs), presetId);

      // Standard Turbo Formula: applies parts, keeps engineConfig/engineVolume/turboCount
      const appliedTurbo = applyEngineStandardPreset(baseEngine, presetId, turboRegs);
      assert.equal(appliedTurbo.engineConfig, 'v8');
      assert.equal(appliedTurbo.engineVolume, 'v30');
      assert.equal(appliedTurbo.turboCount, baseEngine.turboCount);
      assert.equal(appliedTurbo.turboType, preset.parts.turboType);
      assert.equal(detectEngineStandardPreset(appliedTurbo, turboRegs), presetId);

      // Naturally Aspirated Formula: preserves turboType untouched, still detects preset
      const appliedNa = applyEngineStandardPreset(baseEngine, presetId, naRegs);
      assert.equal(appliedNa.turboType, baseEngine.turboType);
      assert.equal(detectEngineStandardPreset(appliedNa, naRegs), presetId);
    }

    // Changing engineConfig or engineVolume alone still matches preset
    const balancedV16I6 = {
      ...applyEngineStandardPreset(baseEngine, 'balanced', openRegs),
      engineConfig: 'i6',
      engineVolume: 'v16',
    };
    assert.equal(detectEngineStandardPreset(balancedV16I6, openRegs), 'balanced');

    // Manual tweak of a single sub-component yields null (Custom Spec)
    const customSpec = {
      ...applyEngineStandardPreset(baseEngine, 'balanced', openRegs),
      exhaustType: 'aero_routed',
    };
    assert.equal(detectEngineStandardPreset(customSpec, openRegs), null);

    // Invalid presetId returns shallow copy unchanged
    const unchanged = applyEngineStandardPreset(baseEngine, 'non_existent', openRegs);
    assert.deepEqual(unchanged, baseEngine);
  });
});
