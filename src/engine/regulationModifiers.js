/**
 * Pure simulation modifiers, live car telemetry, and paddock politics engine
 * derived from commissioner regulations, car/driver characteristics, weather, and active teams.
 */

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

export function getSimulationModifiers(regulations = {}, characteristics = {}, weather = 'Dry') {
  // 1. Car vs Driver Disparity Weights
  let driverWeight = 0.55;
  let carWeight = 0.45;
  if (characteristics.carDisparity === 'Spec-Series') {
    driverWeight = 0.85;
    carWeight = 0.15;
  } else if (characteristics.carDisparity === 'Open Engineering') {
    driverWeight = 0.35;
    carWeight = 0.65;
  }

  if (regulations.manualGearboxRequired) {
    driverWeight = clamp(Number((driverWeight + 0.12).toFixed(2)), 0.2, 0.92);
    carWeight = Number((1 - driverWeight).toFixed(2));
  }
  if (regulations.radioCoachingBan) {
    driverWeight = clamp(Number((driverWeight + 0.08).toFixed(2)), 0.2, 0.95);
    carWeight = Number((1 - driverWeight).toFixed(2));
  }

  // 2. Balance of Performance (BoP) Compression toward Grid Average
  let bopCompression = 0;
  if (regulations.balanceOfPerformance?.includes('Success Ballast')) {
    bopCompression = 0.25;
  } else if (regulations.balanceOfPerformance?.includes('Equalization')) {
    bopCompression = 0.45;
  }

  const atr = regulations.aeroTestingHandicap || '';
  if (atr.includes('Aggressive')) {
    bopCompression = Math.min(0.6, Number((bopCompression + 0.12).toFixed(2)));
  } else if (atr.includes('Off')) {
    bopCompression = Math.max(0, Number((bopCompression - 0.05).toFixed(2)));
  }

  // 3. Lap Pace Multiplier (lower = faster laps, higher = slower laps)
  let pace = 1.0;
  const formula = regulations.engineFormula || '';
  const layout = regulations.engineLayout || '';
  const aspiration = regulations.engineAspiration || '';
  const dispL =
    typeof regulations.engineDisplacementL === 'number' ? regulations.engineDisplacementL : null;
  const isElectric = layout === 'Electric' || formula.includes('Electric');

  if (layout === 'W16' || formula.includes('W16')) pace -= 0.045;
  else if (layout === 'V12' || formula.includes('V12')) pace -= 0.04;
  else if (layout === 'V10' || formula.includes('V10')) pace -= 0.03;
  else if (layout === 'V8' || formula.includes('V8')) pace -= 0.02;
  else if (layout === 'Rotary' || formula.includes('Rotary')) pace -= 0.02;
  else if (layout === 'Inline-4' || formula.includes('Inline-4')) pace += 0.03;
  else if (isElectric) pace += 0.02;

  if (!isElectric) {
    if (aspiration === 'Quad-Turbo') pace -= 0.03;
    else if (aspiration === 'Twin-Turbo') pace -= 0.015;
    else if (aspiration === 'Supercharged') pace -= 0.018;

    if (dispL !== null && dispL > 0) {
      pace -= clamp((dispL - 2.4) * 0.012, -0.02, 0.045);
    }
  }

  const rpm = regulations.rpmLimit || '';
  if (rpm.includes('22,000')) pace -= 0.035;
  else if (rpm.includes('Tanpa Batas')) pace -= 0.03;
  else if (rpm.includes('18,000')) pace -= 0.02;
  else if (rpm.includes('12,000')) pace += 0.03;

  const fuelFlow = regulations.fuelFlowLimitKgH ?? 105;
  if (fuelFlow === 0) pace -= 0.025;
  else if (fuelFlow > 120) pace -= 0.015;
  else if (fuelFlow < 95) pace += 0.02;

  const weightKg = regulations.minCarWeightKg ?? 798;
  pace += ((weightKg - 798) / 100) * 0.03;

  const ers = regulations.ersHybridSystem || '';
  if (ers.includes('Unlimited')) pace -= 0.02;
  else if (ers.includes('Dilarang')) pace += 0.015;

  const aero = regulations.aeroConcept || '';
  if (aero.includes('Fan Car')) pace -= 0.035;
  else if (aero.includes('Blown Diffuser')) pace -= 0.015;
  else if (aero.includes('Low-Drag')) pace -= 0.01;

  const rideHeightMm = regulations.minRideHeightMm ?? 35;
  if (rideHeightMm < 35) pace -= (35 - rideHeightMm) * 0.0006;
  else if (rideHeightMm > 35) pace += (rideHeightMm - 35) * 0.0005;

  if (regulations.cockpitManualOverride) {
    pace -= 0.015;
  }
  if (characteristics.safetyStandard === 'Classic Open Cockpit') {
    pace -= 0.006;
  }

  if (weather === 'Wet') pace += 0.12;
  else if (weather === 'Dynamic') pace += 0.05;

  const lapPaceMultiplier = clamp(Number(pace.toFixed(3)), 0.82, 1.18);

  // 4. Tyre Wear Multiplier
  let tyreWearMultiplier = 1.0;
  const tireRule = regulations.tireSupplierRule || '';
  if (tireRule.includes('Open Tire War')) tyreWearMultiplier = 1.18;
  else if (tireRule.includes('Bebas Kompon')) tyreWearMultiplier = 0.8;

  if (regulations.refuelingPermitted) {
    tyreWearMultiplier *= 1.08;
  }
  if (aero.includes('Fan Car')) {
    tyreWearMultiplier *= 1.22;
  }
  if (!isElectric && dispL !== null && dispL > 3.0) {
    tyreWearMultiplier *= 1 + (dispL - 3.0) * 0.04;
  }

  // 5. Overtake / Lap Score Variance
  let overtakeVariance = 6.5;
  if (aero.includes('Low-Drag')) overtakeVariance = 11;
  else if (aero.includes('Ground Effect')) overtakeVariance = 10;
  else if (aero.includes('Open Aero')) overtakeVariance = 9;
  else if (aero.includes('Blown Diffuser')) overtakeVariance = 7.8;
  else if (aero.includes('Fan Car')) overtakeVariance = 10.5;
  else if (aero.includes('Flat Bottom')) overtakeVariance = 6.5;

  const wingComplexity = regulations.wingComplexity || 'Multi-Element Modern';
  if (wingComplexity.includes('Klasik')) overtakeVariance += 1.2;
  else if (wingComplexity.includes('Bebas')) overtakeVariance -= 1.2;

  const brakeReg = regulations.brakeRegulation || 'Carbon-Carbon Modern';
  if (brakeReg.includes('Baja')) overtakeVariance += 1.6;

  const activeWings = regulations.aeroActiveWings || '';
  if (activeWings.includes('Active')) overtakeVariance += 1.5;
  else if (activeWings.includes('DRS')) overtakeVariance += 0.5;

  const overtakeSystem = regulations.overtakeSystem || '';
  if (overtakeSystem.includes('Push-to-Pass')) overtakeVariance += 1.8;
  else if (overtakeSystem.includes('Active Aero Override')) overtakeVariance += 2.2;
  else if (overtakeSystem.includes('Pure Racing')) overtakeVariance -= 0.8;

  if (regulations.activeSuspensionAllowed) {
    overtakeVariance -= 0.5;
  }
  if (regulations.cockpitManualOverride) {
    overtakeVariance += 1.5;
  }
  if (regulations.radioCoachingBan) {
    overtakeVariance += 1.2;
  }
  if (regulations.trackLimitsPolicy === 'Let Them Race (Bebas Duel)') {
    overtakeVariance += 1.5;
  }
  if (characteristics.driverAggressionPenalty === 'Lenient (Hard Racing)') {
    overtakeVariance += 1.0;
  } else if (characteristics.driverAggressionPenalty === 'Strict (Zero-Contact)') {
    overtakeVariance -= 0.8;
  }

  // 6. Incident Trigger Probability
  let incidentChance = 0.32;
  const strictness = regulations.scrutineeringStrictness || 'Strict';
  if (strictness === 'Zero-Tolerance') incidentChance += 0.12;
  else if (strictness === 'Strict') incidentChance += 0.05;
  else if (strictness === 'Lenient') incidentChance -= 0.1;

  if (weather === 'Wet') incidentChance += 0.08;
  else if (weather === 'Dynamic') incidentChance += 0.04;

  if (regulations.tractionControlAllowed) {
    incidentChance -= 0.06;
  }
  if (aero.includes('Fan Car')) incidentChance += 0.05;
  if (rideHeightMm < 25) incidentChance += (25 - rideHeightMm) * 0.003;
  else if (rideHeightMm > 40) incidentChance -= (rideHeightMm - 40) * 0.0015;
  if (brakeReg.includes('Baja')) incidentChance += 0.03;
  else if (brakeReg.includes('Regen')) incidentChance -= 0.02;
  if (overtakeSystem.includes('Active Aero Override')) incidentChance += 0.04;
  if (weightKg < 660) incidentChance += 0.06;
  if (regulations.manualGearboxRequired) incidentChance += 0.06;
  if (regulations.cockpitManualOverride) incidentChance += 0.05;
  if (regulations.radioCoachingBan) incidentChance += 0.04;
  if (regulations.trackLimitsPolicy === 'Let Them Race (Bebas Duel)') incidentChance += 0.05;
  if (characteristics.safetyStandard === 'Classic Open Cockpit') incidentChance += 0.05;
  if (characteristics.driverAggressionPenalty === 'Lenient (Hard Racing)') incidentChance += 0.04;
  else if (characteristics.driverAggressionPenalty === 'Strict (Zero-Contact)') incidentChance -= 0.05;

  if (typeof characteristics.driverSuperlicenseThreshold === 'number') {
    if (characteristics.driverSuperlicenseThreshold <= 25) incidentChance += 0.03;
    else if (characteristics.driverSuperlicenseThreshold >= 45) incidentChance -= 0.03;
  }

  const pitLimit = regulations.pitLaneSpeedLimitKmh ?? 80;
  let pitStopTimeDeltaSec = 0;
  if (pitLimit >= 100) {
    pitStopTimeDeltaSec = -2.5;
    incidentChance += 0.03;
  } else if (pitLimit <= 60) {
    pitStopTimeDeltaSec = 2.5;
  }

  incidentChance = clamp(Number(incidentChance.toFixed(3)), 0.12, 0.65);

  // 7. Mechanical DNF Probability per Lap
  let mechanicalDnfChance = 0.008;
  if (layout === 'W16' || formula.includes('W16')) mechanicalDnfChance += 0.014;
  else if (layout === 'Rotary' || formula.includes('Rotary')) mechanicalDnfChance += 0.012;
  else if (layout === 'V12' || formula.includes('V12')) mechanicalDnfChance += 0.01;

  if (!isElectric) {
    if (aspiration === 'Quad-Turbo') mechanicalDnfChance += 0.014;
    else if (aspiration === 'Supercharged') mechanicalDnfChance += 0.006;
    else if (aspiration === 'Twin-Turbo') mechanicalDnfChance += 0.004;

    if (dispL !== null && dispL >= 4.5) {
      mechanicalDnfChance += 0.008;
    }
  }

  if (rpm.includes('22,000')) mechanicalDnfChance += 0.016;
  else if (rpm.includes('Tanpa Batas')) mechanicalDnfChance += 0.015;
  else if (rpm.includes('18,000')) mechanicalDnfChance += 0.008;
  else if (rpm.includes('12,000')) mechanicalDnfChance -= 0.004;

  if (regulations.cockpitManualOverride) {
    mechanicalDnfChance += 0.008;
  }
  if (regulations.rdAllocationSystem === 'Upgrade Token') {
    mechanicalDnfChance += 0.006;
  }
  mechanicalDnfChance = clamp(Number(mechanicalDnfChance.toFixed(4)), 0.002, 0.055);

  // 8. Fan & TV Broadcast Multipliers
  let fanGrowthMultiplier = 1.0;
  let tvBonusMultiplier = 1.0;

  if (layout === 'W16' || formula.includes('W16')) {
    fanGrowthMultiplier += 0.25;
    tvBonusMultiplier += 0.14;
  } else if (layout === 'Rotary' || formula.includes('Rotary')) {
    fanGrowthMultiplier += 0.2;
    tvBonusMultiplier += 0.1;
  } else if (layout === 'V12' || formula.includes('V12')) {
    fanGrowthMultiplier += 0.3;
    tvBonusMultiplier += 0.15;
  } else if (layout === 'V10' || formula.includes('V10') || rpm.includes('18,000') || rpm.includes('Tanpa Batas')) {
    fanGrowthMultiplier += 0.25;
    tvBonusMultiplier += 0.15;
  }
  if (!isElectric) {
    if (aspiration === 'Quad-Turbo') fanGrowthMultiplier += 0.12;
    else if (aspiration === 'Supercharged') fanGrowthMultiplier += 0.08;
    if (dispL !== null && dispL >= 4.5) fanGrowthMultiplier += 0.1;
  }
  if (rpm.includes('22,000')) {
    fanGrowthMultiplier += 0.25;
    tvBonusMultiplier += 0.12;
  }
  if (formula.includes('Open')) {
    fanGrowthMultiplier += 0.15;
    tvBonusMultiplier += 0.1;
  }
  if ((regulations.exhaustRule || '').includes('Open Exhaust')) {
    fanGrowthMultiplier += 0.15;
    tvBonusMultiplier -= 0.05;
  }
  if (regulations.refuelingPermitted) {
    fanGrowthMultiplier += 0.1;
  }
  if (regulations.reverseGridSprints) {
    fanGrowthMultiplier += 0.12;
    tvBonusMultiplier += 0.1;
  }
  if (regulations.manualGearboxRequired) {
    fanGrowthMultiplier += 0.1;
  }
  if (regulations.cockpitManualOverride) {
    fanGrowthMultiplier += 0.08;
  }
  if (regulations.radioCoachingBan) {
    fanGrowthMultiplier += 0.08;
  }
  if (regulations.trackLimitsPolicy === 'Let Them Race (Bebas Duel)') {
    fanGrowthMultiplier += 0.08;
  }
  if ((regulations.fuelType || '').includes('Sustainable E-Fuel')) {
    tvBonusMultiplier += 0.12;
  }
  if (characteristics.safetyStandard === 'Classic Open Cockpit') {
    fanGrowthMultiplier += 0.08;
  }
  if (characteristics.driverAggressionPenalty === 'Lenient (Hard Racing)') {
    fanGrowthMultiplier += 0.06;
  }
  if (
    typeof characteristics.driverSuperlicenseThreshold === 'number' &&
    characteristics.driverSuperlicenseThreshold <= 25
  ) {
    fanGrowthMultiplier += 0.05;
  }

  return {
    driverWeight,
    carWeight,
    bopCompression,
    lapPaceMultiplier,
    tyreWearMultiplier: Number(tyreWearMultiplier.toFixed(3)),
    overtakeVariance: Number(overtakeVariance.toFixed(2)),
    incidentChance,
    mechanicalDnfChance,
    pitStopTimeDeltaSec,
    fanGrowthMultiplier: Number(fanGrowthMultiplier.toFixed(2)),
    tvBonusMultiplier: Number(Math.max(0.75, tvBonusMultiplier).toFixed(2)),
  };
}

export function calculateLuxuryTax(regulations = {}, activeTeams = []) {
  if (!(regulations.costCapModel || '').includes('Soft Cost Cap')) {
    return 0;
  }
  const capDollars = (regulations.budgetCapMillions ?? 135) * 1_000_000;
  const rawTax = activeTeams.reduce((sum, team) => {
    const excess = Math.max(0, (team.budget || 0) - capDollars);
    return sum + excess * 0.15;
  }, 0);
  return Math.round(rawTax / 100_000) * 100_000;
}

/**
 * Compute synchronized Grand Prix revenue, regulatory taxes, and operating expenses
 * driven by regulations, active grid size, fan base, league reputation, and Red Flag distance tiers.
 */
export function calculateGrandPrixFinancials({
  regulations = {},
  characteristics = {},
  teams = [],
  fans = 2_450_000,
  reputation = 82,
  raceExcitement = 78,
  rfRule = null,
  activeCondition = 'Dry',
} = {}) {
  const mods = getSimulationModifiers(regulations, characteristics, activeCondition);
  const activeTeams = (teams || []).filter((t) => t.licenseActive);
  const activeTeamsCount = activeTeams.length;

  const excitementFactor =
    raceExcitement >= 85 ? 1.15 : raceExcitement <= 50 ? 0.78 : 1.0;

  const fanBonus = clamp(((fans - 2_450_000) / 5_000_000) * 0.25, -0.15, 0.4);
  const repBonus = ((reputation - 80) / 100) * 0.25;
  const audienceFactor = Number(clamp(1 + fanBonus + repBonus, 0.75, 1.55).toFixed(3));

  let sanctionFee = 4_500_000;
  let ticketGate = Math.round(2_800_000 * audienceFactor);
  let tvBonus = Math.round(
    3_200_000 * mods.tvBonusMultiplier * excitementFactor * audienceFactor
  );
  let franchiseFee = activeTeamsCount * 300_000;
  let luxuryTax = calculateLuxuryTax(regulations, activeTeams);
  let refundPenalty = 0;

  if (rfRule) {
    if (rfRule.tier === 'aborted_under_25') {
      sanctionFee = 0;
      ticketGate = 0;
      tvBonus = 0;
      franchiseFee = 0;
      luxuryTax = 0;
      refundPenalty = rfRule.refundPenalty ?? 1_500_000;
    } else if (rfRule.tier === 'half_distance') {
      sanctionFee = 2_000_000;
      ticketGate = Math.round(ticketGate * 0.5);
      tvBonus = Math.round(
        1_250_000 * mods.tvBonusMultiplier * excitementFactor * audienceFactor
      );
      luxuryTax = Math.round(luxuryTax * 0.5);
    } else {
      sanctionFee = 4_000_000;
      ticketGate = Math.round(ticketGate * 0.89);
      tvBonus = Math.round(
        2_500_000 * mods.tvBonusMultiplier * excitementFactor * audienceFactor
      );
    }
  }

  const strictness = regulations.scrutineeringStrictness || 'Strict';
  const strictnessDelta =
    strictness.includes('Zero-Tolerance') ||
    strictness.includes('Hyper') ||
    strictness.includes('Extreme')
      ? 600_000
      : strictness.includes('Lenient') || strictness.includes('Relaxed')
      ? -400_000
      : 0;
  const trackLimitPolicy = regulations.trackLimitsPolicy || '';
  const trackLimitDelta =
    trackLimitPolicy.includes('Zero-Tolerance') || trackLimitPolicy.includes('Zero Tolerance')
      ? 250_000
      : 0;
  const stewardsCost = 2_200_000 + strictnessDelta + trackLimitDelta;

  const safetyDelta =
    characteristics.safetyStandard === 'Classic Open Cockpit' ? -200_000 : 200_000;
  const safetyLogisticsCost = 1_500_000 + activeTeamsCount * 80_000 + safetyDelta;
  const operatingCost = stewardsCost + safetyLogisticsCost;

  const grossRevenue = sanctionFee + ticketGate + tvBonus + franchiseFee + luxuryTax;
  const totalExpenses = operatingCost + refundPenalty;
  const netProfit = grossRevenue - totalExpenses;

  return {
    sanctionFee,
    ticketGate,
    tvBonus,
    franchiseFee,
    luxuryTax,
    stewardsCost,
    safetyLogisticsCost,
    operatingCost,
    refundPenalty,
    grossRevenue,
    totalExpenses,
    netProfit,
    tvBonusMultiplier: mods.tvBonusMultiplier,
    audienceFactor,
    excitementFactor,
    activeTeamsCount,
  };
}

/**
 * Evaluate live car performance telemetry, acoustics, safety alerts, and controversial directives.
 */
export function evaluateRegulationTelemetry(regulations = {}, characteristics = {}) {
  const mods = getSimulationModifiers(regulations, characteristics, 'Dry');
  const formula = regulations.engineFormula || '';
  const layout = regulations.engineLayout || '';
  const aspiration = regulations.engineAspiration || '';
  const dispL =
    typeof regulations.engineDisplacementL === 'number' ? regulations.engineDisplacementL : null;
  const isElectric = layout === 'Electric' || formula.includes('Electric');
  const rpm = regulations.rpmLimit || '';
  const fuelFlow = regulations.fuelFlowLimitKgH ?? 105;
  const aero = regulations.aeroConcept || '';
  const activeWings = regulations.aeroActiveWings || '';
  const overtakeSystem = regulations.overtakeSystem || '';
  const exhaustRule = regulations.exhaustRule || 'Standard Silenced';
  const weightKg = regulations.minCarWeightKg ?? 798;
  const wingComplexity = regulations.wingComplexity || 'Multi-Element Modern';
  const brakeReg = regulations.brakeRegulation || 'Carbon-Carbon Modern';
  const rideHeightMm = regulations.minRideHeightMm ?? 35;
  const flexiMm = regulations.flexiWingToleranceMm ?? 8;

  // Top Speed (km/h)
  let topSpeed = 338;
  if (layout === 'W16' || formula.includes('W16')) topSpeed += 22;
  else if (layout === 'V12' || formula.includes('V12')) topSpeed += 18;
  else if (layout === 'V8' || formula.includes('V8')) topSpeed += 16;
  else if (layout === 'V10' || formula.includes('V10')) topSpeed += 14;
  else if (layout === 'Rotary' || formula.includes('Rotary')) topSpeed += 12;
  else if (layout === 'Open' || formula.includes('Open')) topSpeed += 10;
  else if (isElectric) topSpeed -= 14;
  else if (layout === 'Inline-4' || formula.includes('Inline-4')) topSpeed -= 10;

  if (!isElectric) {
    if (aspiration === 'Quad-Turbo') topSpeed += 16;
    else if (aspiration === 'Twin-Turbo') topSpeed += 10;
    else if (aspiration === 'Supercharged') topSpeed += 9;
    else if (aspiration === 'Single Turbo') topSpeed += 4;

    if (dispL !== null && dispL > 0) {
      topSpeed += Math.round((dispL - 2.4) * 7);
    }
  }

  if (rpm.includes('22,000')) topSpeed += 16;
  else if (rpm.includes('Tanpa Batas')) topSpeed += 15;
  else if (rpm.includes('18,000')) topSpeed += 9;
  else if (rpm.includes('12,000')) topSpeed -= 12;

  if (fuelFlow === 0) topSpeed += 14;
  else if (fuelFlow >= 130) topSpeed += 7;
  else if (fuelFlow <= 90) topSpeed -= 7;

  if (activeWings.includes('Active')) topSpeed += 12;
  else if (activeWings.includes('DRS')) topSpeed += 6;
  if (aero.includes('Low-Drag')) topSpeed += 14;
  if (wingComplexity.includes('Klasik')) topSpeed += 6;
  else if (wingComplexity.includes('Bebas')) topSpeed -= 4;
  if (overtakeSystem.includes('Active Aero Override')) topSpeed += 8;
  if (regulations.cockpitManualOverride) topSpeed += 6;
  if (weightKg < 798) topSpeed += Math.round((798 - weightKg) * 0.06);
  const topSpeedKmh = clamp(Math.round(topSpeed), 295, 415);

  // Cornering G
  let cornering = 4.6;
  if (aero.includes('Fan Car')) cornering += 1.2;
  else if (aero.includes('Open Aero')) cornering += 0.6;
  else if (aero.includes('Blown Diffuser')) cornering += 0.55;
  else if (aero.includes('Ground Effect')) cornering += 0.4;
  else if (aero.includes('Low-Drag')) cornering -= 0.5;
  else if (aero.includes('Flat Bottom')) cornering -= 0.3;

  if (wingComplexity.includes('Klasik')) cornering -= 0.35;
  else if (wingComplexity.includes('Bebas')) cornering += 0.45;
  if (brakeReg.includes('Regen')) cornering += 0.15;

  cornering += clamp((35 - rideHeightMm) * 0.022, -0.35, 0.45);
  if (regulations.activeSuspensionAllowed) cornering += 0.4;
  cornering += ((flexiMm - 8) / 17) * 0.25;
  cornering += ((798 - weightKg) / 100) * 0.25;
  const corneringG = Number(clamp(cornering, 3.4, 6.6).toFixed(1));

  // Estimated Monza Lap (s)
  const estimatedMonzaLapSec = Number((79.5 * mods.lapPaceMultiplier).toFixed(1));

  // Acoustics (dB)
  let acousticDb = 114;
  if (isElectric) acousticDb = 86;
  else if (layout === 'V12' || formula.includes('V12')) acousticDb = 132;
  else if (layout === 'Rotary' || formula.includes('Rotary')) acousticDb = 130;
  else if (layout === 'V10' || formula.includes('V10')) acousticDb = 128;
  else if (layout === 'W16' || formula.includes('W16')) acousticDb = 127;
  else if (layout === 'V8' || formula.includes('V8')) acousticDb = 124;
  else if (layout === 'Open' || formula.includes('Open')) acousticDb = 121;
  else if (layout === 'Inline-4' || formula.includes('Inline-4')) acousticDb = 109;

  if (!isElectric) {
    if (aspiration === 'Naturally Aspirated') acousticDb += 5;
    else if (aspiration === 'Supercharged') acousticDb += 4;
    if (dispL !== null && dispL > 0) {
      acousticDb += Math.round((dispL - 2.4) * 2.5);
    }
    if (rpm.includes('22,000')) acousticDb += 8;
    else if (rpm.includes('Tanpa Batas')) acousticDb += 7;
    else if (rpm.includes('18,000')) acousticDb += 4;
    else if (rpm.includes('12,000')) acousticDb -= 5;
    if (exhaustRule.includes('Open Exhaust')) acousticDb += 6;
  }
  acousticDb = clamp(Math.round(acousticDb), 84, 146);

  let acousticLabel = 'Teredam Modern';
  if (acousticDb <= 92) acousticLabel = 'Senyap (Motor Listrik)';
  else if (acousticDb >= 136) acousticLabel = 'Ekstrem — Memekakkan';
  else if (acousticDb >= 126) acousticLabel = 'Raungan High-Rev';
  else if (acousticDb >= 118) acousticLabel = 'Bertenaga & Agresif';

  // Risk & Excitement indices
  const dnfRiskPct = clamp(Math.round(mods.mechanicalDnfChance * 650), 2, 32);
  const incidentRiskPct = clamp(Math.round(mods.incidentChance * 100), 12, 68);
  const overtakeIndex = clamp(Math.round(mods.overtakeVariance * 7.2), 20, 99);
  const fanExcitement = clamp(Math.round(52 + mods.fanGrowthMultiplier * 26), 45, 99);

  // Controversial directives detection
  const controversialFlags = [];
  if (layout === 'V12' || formula.includes('V12')) {
    controversialFlags.push({
      id: 'v12_screamer',
      label: `V12 Screamer ${dispL ? `${dispL.toFixed(1)}L` : '3.5L'}`,
      detail: 'Mesin 12 silinder boros BBM — sponsor Eco memprotes keras.',
    });
  }
  if (layout === 'W16' || formula.includes('W16')) {
    controversialFlags.push({
      id: 'w16_monster',
      label: 'Mesin W16 Monster',
      detail: '16 silinder super kompleks — bobot termal brutal & biaya riset gila-gilaan.',
    });
  }
  if (layout === 'Rotary' || formula.includes('Rotary')) {
    controversialFlags.push({
      id: 'rotary_wankel',
      label: 'Mesin Rotary Wankel',
      detail: 'Putaran liar tanpa piston konvensional — konsumsi oli & emisi diprotes.',
    });
  }
  if (!isElectric && aspiration === 'Quad-Turbo') {
    controversialFlags.push({
      id: 'quad_turbo',
      label: 'Induksi Quad-Turbo',
      detail: 'Empat turbocharger menghasilkan tenaga tidak wajar & rawan overheat.',
    });
  }
  if (!isElectric && dispL !== null && dispL >= 4.5) {
    controversialFlags.push({
      id: 'big_displacement',
      label: `Volume Mesin Ekstrem (${dispL.toFixed(1)}L)`,
      detail: 'Kapasitas silinder raksasa melampaui standar balap modern!',
    });
  }
  if (rpm.includes('22,000') || rpm.includes('Tanpa Batas')) {
    controversialFlags.push({
      id: 'extreme_rpm',
      label: rpm.includes('22,000') ? '22.000 RPM Ekstrem' : 'Unlimited RPM',
      detail: 'Risiko mesin jebol & suara memekakkan telinga melonjak tajam.',
    });
  }
  if (exhaustRule.includes('Open Exhaust')) {
    controversialFlags.push({
      id: 'open_exhaust',
      label: 'Open Exhaust (No Muffler)',
      detail: 'Knalpot bebas peredam: fans histeris, tapi penalti bonus TV/Eco.',
    });
  }
  if (fuelFlow === 0) {
    controversialFlags.push({
      id: 'unlimited_fuel',
      label: 'Unlimited Fuel Flow',
      detail: 'Aliran BBM tanpa batas mendorong kecepatan menembus batas aman.',
    });
  }
  if (aero.includes('Fan Car')) {
    controversialFlags.push({
      id: 'fan_car',
      label: 'Fan Car Suction Floor',
      detail: 'Kipas hisap ala Brabham BT46B: grip luar biasa, protes rival & aus ban brutal.',
    });
  }
  if (weightKg < 660) {
    controversialFlags.push({
      id: 'ultra_light',
      label: `Sasis Ultra-Ringan (${weightKg} kg)`,
      detail: 'Mengorbankan bobot struktur proteksi — peringatan keras Safety Committee!',
    });
  }
  if (regulations.manualGearboxRequired) {
    controversialFlags.push({
      id: 'manual_gearbox',
      label: 'Manual Gearbox (H-Pattern)',
      detail: 'Tanpa paddle-shift: skill pembalap dominan, rawan miss-shift & spin.',
    });
  }
  if (regulations.cockpitManualOverride) {
    controversialFlags.push({
      id: 'cockpit_override',
      label: 'Cockpit Manual Override',
      detail: 'Pembalap bebas atur boost & sayap manual di kokpit — aksi gila & rawan crash.',
    });
  }
  if (regulations.radioCoachingBan) {
    controversialFlags.push({
      id: 'radio_ban',
      label: 'Radio Coaching Ban',
      detail: 'Tim dilarang mendikte strategi lewat radio — memicu blunder pit & drama.',
    });
  }
  if (regulations.trackLimitsPolicy === 'Let Them Race (Bebas Duel)') {
    controversialFlags.push({
      id: 'let_them_race',
      label: 'Let Them Race (Bebas Duel)',
      detail: 'Duel roda-ke-roda tanpa penalti ketat — rivalitas memanas.',
    });
  }
  if ((regulations.pitLaneSpeedLimitKmh ?? 80) >= 100) {
    controversialFlags.push({
      id: 'fast_pit_lane',
      label: 'Pit Lane 100 km/h',
      detail: 'Pit stop super cepat tapi membahayakan mekanik di pit lane.',
    });
  }
  if ((regulations.costCapModel || '').includes('Open Spending')) {
    controversialFlags.push({
      id: 'open_spending',
      label: 'Open Spending Konglomerat',
      detail: 'Tanpa batas belanja — tim kecil terancam gulung tikar.',
    });
  }
  if (characteristics.safetyStandard === 'Classic Open Cockpit') {
    controversialFlags.push({
      id: 'open_cockpit',
      label: 'Kokpit Terbuka (Tanpa Halo)',
      detail: 'Menghapus pelindung Halo titanium — penolakan keras GPDA & Safety Committee!',
    });
  }

  const controversyScore = clamp(controversialFlags.length * 16, 0, 100);

  let safetyAlert = null;
  if (
    weightKg < 660 ||
    characteristics.safetyStandard === 'Classic Open Cockpit' ||
    (aero.includes('Fan Car') && fuelFlow === 0) ||
    (regulations.pitLaneSpeedLimitKmh ?? 80) >= 100 ||
    ((layout === 'W16' || (dispL !== null && dispL >= 5.0)) && (aspiration === 'Quad-Turbo' || fuelFlow === 0))
  ) {
    safetyAlert =
      'GPDA & Safety Alert: Kombinasi kecepatan ekstrem / kokpit terbuka / mesin monster / sasis ultra-ringan memicu keberatan keras asosiasi pembalap!';
  } else if (controversialFlags.length >= 4) {
    safetyAlert =
      'Peringatan Komite Teknis: Terlalu banyak direktif kontroversial sekaligus dapat memicu badai politik di paddock.';
  }

  const isOpenFormula = layout === 'Open' || (!layout && formula.includes('Open'));
  const displacementLabel = isElectric
    ? 'All-Electric Dual-Motor'
    : isOpenFormula
    ? 'Open Formula (BoP Bebas)'
    : `${dispL !== null && dispL > 0 ? `${dispL.toFixed(1)}L ` : ''}${layout || ''} ${aspiration || ''}`.trim() || formula;

  const mins = Math.floor(estimatedMonzaLapSec / 60);
  const secs = (estimatedMonzaLapSec - mins * 60).toFixed(1).padStart(4, '0');
  const estimatedMonzaLapFormatted = `${mins}:${secs}`;
  const driverWeightPct = Math.round(mods.driverWeight * 100);
  const carWeightPct = Math.round(mods.carWeight * 100);

  return {
    topSpeedKmh,
    corneringG,
    estimatedMonzaLapSec,
    estimatedMonzaLapFormatted,
    acousticDb,
    acousticLabel,
    displacementLabel,
    driverWeightPct,
    carWeightPct,
    dnfRiskPct,
    incidentRiskPct,
    overtakeIndex,
    fanExcitement,
    controversialFlags,
    controversyScore,
    safetyAlert,
  };
}

/**
 * Evaluate paddock faction approval and identify grid winners & losers from current regulations.
 */
export function evaluatePaddockReaction(regulations = {}, teams = []) {
  const formula = regulations.engineFormula || '';
  const rpm = regulations.rpmLimit || '';
  const costCap = regulations.costCapModel || '';
  const budgetCap = regulations.budgetCapMillions ?? 135;
  const bop = regulations.balanceOfPerformance || '';
  const aero = regulations.aeroConcept || '';
  const weightKg = regulations.minCarWeightKg ?? 798;
  const fuelFlow = regulations.fuelFlowLimitKgH ?? 105;
  const flexiMm = regulations.flexiWingToleranceMm ?? 8;
  const telemetry = evaluateRegulationTelemetry(regulations);

  let factoryApproval = 68;
  let privateerApproval = 68;
  let fansApproval = telemetry.fanExcitement;

  // Spending & BoP impact
  if (costCap.includes('Open Spending')) {
    factoryApproval += 20;
    privateerApproval -= 38;
  } else if (costCap.includes('Hard Cost Cap')) {
    factoryApproval -= 12;
    privateerApproval += 18;
  } else {
    factoryApproval += 5;
    privateerApproval += 6;
  }

  if (budgetCap >= 200) {
    factoryApproval += 8;
    privateerApproval -= 14;
  } else if (budgetCap <= 110) {
    factoryApproval -= 10;
    privateerApproval += 12;
  }

  if (bop.includes('Equalization')) {
    factoryApproval -= 18;
    privateerApproval += 18;
  } else if (bop.includes('Success Ballast')) {
    factoryApproval -= 8;
    privateerApproval += 12;
  } else {
    factoryApproval += 10;
    privateerApproval -= 10;
  }

  if (regulations.excludeEngineRnD) factoryApproval += 8;
  if (regulations.aeroTestingHandicap?.includes('Aggressive')) {
    factoryApproval -= 10;
    privateerApproval += 12;
  }

  // Tech complexity & cost impact
  const layout = regulations.engineLayout || '';
  const aspiration = regulations.engineAspiration || '';
  const dispL =
    typeof regulations.engineDisplacementL === 'number' ? regulations.engineDisplacementL : 0;

  if (
    formula.includes('Open') ||
    formula.includes('V12') ||
    layout === 'W16' ||
    aspiration === 'Quad-Turbo' ||
    dispL >= 4.5
  ) {
    factoryApproval += 7;
    privateerApproval -= 10;
  } else if (formula.includes('Inline-4') || layout === 'Inline-4') {
    factoryApproval -= 12;
    privateerApproval += 14;
  }

  if (aero.includes('Fan Car') || aero.includes('Open Aero')) {
    factoryApproval += 7;
    privateerApproval -= 9;
  }
  if (regulations.activeSuspensionAllowed) {
    factoryApproval += 5;
    privateerApproval -= 7;
  }
  if (weightKg < 660 || (regulations.pitLaneSpeedLimitKmh ?? 80) >= 100) {
    factoryApproval -= 6;
    privateerApproval -= 8;
  }
  if (regulations.manualGearboxRequired || regulations.radioCoachingBan) {
    factoryApproval -= 5;
    privateerApproval += 6; // driver-led variance helps underdogs
  }

  factoryApproval = clamp(Math.round(factoryApproval), 12, 99);
  privateerApproval = clamp(Math.round(privateerApproval), 12, 99);
  fansApproval = clamp(Math.round(fansApproval), 25, 99);

  const overallConsensus = Math.round((factoryApproval + privateerApproval + fansApproval) / 3);
  const needsVeto = factoryApproval < 35 || privateerApproval < 35;

  let headlineSummary = 'Konsensus paddock stabil — Mayoritas tim siap merakit mobil sesuai regulasi.';
  if (needsVeto) {
    headlineSummary =
      privateerApproval < 35
        ? 'BOIKOT TIM PRIVATEER: Biaya & celah aturan dinilai mematikan tim independen (Butuh Executive Veto!).'
        : 'PROTES TIM PABRIKAN: Batasan keras & BoP memicu ancaman mundur dari konstruktor besar (Butuh Executive Veto!).';
  } else if (telemetry.controversialFlags.length >= 3 && fansApproval >= 85) {
    headlineSummary = 'Paddock memanas penuh kontroversi, tapi antusiasme fans & TV meledak!';
  }

  // Score active grid teams to find top winners & losers
  const activeTeams = (teams || []).filter((t) => t.licenseActive);
  const scoredTeams = activeTeams.map((team) => {
    const perf = team.performance || {};
    const driverSkills = (team.drivers || []).map((d) => d.skill || 80);
    const topDriverSkill = driverSkills.length > 0 ? Math.max(...driverSkills) : 80;
    const engineScore = perf.engine || 80;
    const aeroScore = perf.aero || 80;
    const relScore = perf.reliability || 80;
    const budgetM = (team.budget || 80_000_000) / 1_000_000;

    let delta = 0;
    let reason = 'Kompetitif merata di regulasi ini';

    if (
      formula.includes('V12') ||
      formula.includes('V10') ||
      formula.includes('V8') ||
      formula.includes('W16') ||
      dispL >= 4.0 ||
      fuelFlow === 0
    ) {
      const eDiff = (engineScore - 85) * 0.45;
      delta += eDiff;
      if (eDiff >= 2.5) reason = 'Powerunit bertenaga tinggi sangat diuntungkan';
      else if (eDiff <= -2) reason = 'Tertinggal di sektor tenaga mesin puncak';
    }

    if (aero.includes('Fan Car') || aero.includes('Open Aero') || flexiMm > 12) {
      const aDiff = (aeroScore - 85) * 0.45;
      delta += aDiff;
      if (aDiff >= 2.5) reason = 'Departemen aero elit menguasai grip & downforce';
    }

    if (rpm.includes('22,000') || rpm.includes('Tanpa Batas') || regulations.cockpitManualOverride) {
      const rDiff = (relScore - 85) * 0.35;
      delta += rDiff;
      if (rDiff <= -1.5) reason = 'Reliabilitas rendah rawan DNF pada RPM ekstrem';
    }

    if (regulations.manualGearboxRequired || regulations.radioCoachingBan) {
      const dDiff = (topDriverSkill - 84) * 0.4;
      delta += dDiff;
      if (dDiff >= 2.5) reason = 'Pembalap top bersinar tanpa bantuan elektronik/radio';
      else if (dDiff <= -1.5) reason = 'Skuad muda kesulitan di kokpit manual penuh';
    }

    if (costCap.includes('Open Spending')) {
      const bDiff = (budgetM - 110) * 0.12;
      delta += bDiff;
      if (bDiff >= 3) reason = 'Dana konglomerat bebas mendanai R&D tanpa batas';
      else if (bDiff <= -2.5) reason = 'Terhimpit perang belanja melawan tim raksasa';
    } else if (bop.includes('Equalization') || bop.includes('Success Ballast')) {
      if (team.tier === 'Privateer') {
        delta += 3.2;
        reason = 'Terbantu mekanisme BoP & penalti pemberat tim papan atas';
      } else if (budgetM > 130) {
        delta -= 1.8;
        reason = 'Keunggulan dominan teredam aturan penyetaraan performa';
      }
    }

    return {
      teamId: team.id,
      teamName: team.name,
      color: team.color,
      score: Number(delta.toFixed(1)),
      deltaLabel: `${delta >= 0 ? '+' : ''}${delta.toFixed(1)} idx`,
      reason,
    };
  });

  const sorted = [...scoredTeams].sort((a, b) => b.score - a.score);
  const winners = sorted.slice(0, 2);
  const winnerIds = new Set(winners.map((w) => w.teamId));
  const losers = sorted
    .filter((t) => !winnerIds.has(t.teamId))
    .slice(-2)
    .reverse();

  return {
    factoryApproval,
    privateerApproval,
    fansApproval,
    overallConsensus,
    needsVeto,
    headlineSummary,
    winners,
    losers,
  };
}

/**
 * Builds a diagnostic Test Session report evaluating how the active regulations
 * performed on track and pinpointing technical/driver gaps for the slowest 10 drivers.
 */
export function buildTestSessionReport({
  drivers = [],
  classification = [],
  teams = [],
  regulations = {},
  characteristics = {},
  trackCondition = 'Dry',
  totalLaps = 12,
} = {}) {
  const mods = getSimulationModifiers(regulations, characteristics, trackCondition);
  const telemetry = evaluateRegulationTelemetry(regulations, characteristics);
  const paddock = evaluatePaddockReaction(regulations, teams);

  const ordered =
    classification.length > 0
      ? classification
      : drivers.map((d, idx) => ({
          position: d.position || idx + 1,
          driverId: d.id,
          name: d.name,
          teamId: d.teamId,
          teamName: d.teamName,
          teamColor: d.teamColor,
          gapToLeader: d.gapToLeader ?? 0,
          bestLapTimeSec: d.bestLapTimeSec ?? null,
          pitStops: d.pitStops ?? 0,
          dnf: Boolean(d.dnf),
          dnfReason: d.dnfReason || '',
        }));

  const finishers = ordered.filter((c) => !c.dnf);
  const lastFinisher = finishers[finishers.length - 1];
  const fieldSpreadSec =
    finishers.length > 1 ? Number((lastFinisher?.gapToLeader ?? 0).toFixed(2)) : 0;
  const dnfCount = ordered.filter((c) => c.dnf).length;
  const totalPits = ordered.reduce((sum, c) => sum + (c.pitStops || 0), 0);
  const avgPitStops = ordered.length > 0 ? Number((totalPits / ordered.length).toFixed(1)) : 0;
  const validLaps = ordered
    .map((c) => c.bestLapTimeSec)
    .filter((t) => typeof t === 'number' && Number.isFinite(t) && t > 0);
  const fastestLapSec = validLaps.length > 0 ? Math.min(...validLaps) : null;

  const highlights = [
    `Formula ${regulations.engineFormula || 'Standard'} • Top Speed ${telemetry.topSpeedKmh} km/h • Akustik ${telemetry.acousticDb} dB`,
    `Bobot Regulasi: ${Math.round((mods.carWeight ?? 0.5) * 100)}% Mobil vs ${Math.round((mods.driverWeight ?? 0.5) * 100)}% Pembalap (${regulations.balanceOfPerformance || 'BoP'})`,
    `Sebaran Grid P1–P${finishers.length || ordered.length}: +${fieldSpreadSec.toFixed(1)}s • Varians Overtake ${Number(mods.overtakeVariance ?? 6.5).toFixed(1)}`,
    `Reliabilitas Uji (${totalLaps} Laps): ${dnfCount} DNF • Rata-rata Pit Stop ${avgPitStops}x (Wajib: ${regulations.mandatoryPitStops ?? 1}x)`,
  ];

  const teamMap = new Map((teams || []).map((t) => [t.id, t]));
  const driverMap = new Map((drivers || []).map((d) => [d.id, d]));

  const slowestCount = Math.min(10, ordered.length);
  const slowestSlice = ordered.slice(-slowestCount);
  const bottleneckCounts = {
    Engine: 0,
    Aero: 0,
    Chassis: 0,
    Reliabilitas: 0,
  };

  const slowestTen = slowestSlice.map((entry) => {
    const id = entry.driverId || entry.id;
    const drv = driverMap.get(id);
    const team = teamMap.get(entry.teamId);
    const perf = team?.performance || {};
    const specCandidates = [
      { key: 'engine', label: 'Engine', score: perf.engine ?? 80 },
      { key: 'aero', label: 'Aero', score: perf.aero ?? 80 },
      { key: 'chassis', label: 'Chassis', score: perf.chassis ?? 80 },
      { key: 'reliability', label: 'Reliabilitas', score: perf.reliability ?? 80 },
    ].sort((a, b) => a.score - b.score);

    const weakestSpec = specCandidates[0];
    bottleneckCounts[weakestSpec.label] = (bottleneckCounts[weakestSpec.label] || 0) + 1;

    const driverSkill = drv?.skill ?? 80;
    const wetSkill = drv?.wetSkill ?? 80;
    const carAvg = Math.round(
      ((perf.engine ?? 80) + (perf.aero ?? 80) + (perf.chassis ?? 80) + (perf.reliability ?? 80)) / 4
    );

    let gapDiagnosis = '';
    if (entry.dnf) {
      gapDiagnosis = `DNF (${entry.dnfReason || 'Gagal Teknis'}) — Reliabilitas ${perf.reliability ?? 80}/100`;
    } else if (trackCondition !== 'Dry' && wetSkill < 82) {
      gapDiagnosis = `Kalah adaptasi trek ${trackCondition} (Wet Skill ${wetSkill}/100)`;
    } else if (weakestSpec.score <= 80) {
      gapDiagnosis = `Defisit ${weakestSpec.label} (${weakestSpec.score}/100) menghambat pace`;
    } else if (driverSkill <= 82) {
      gapDiagnosis = `Skill pembalap tertinggal (${driverSkill}/100) vs grid depan`;
    } else {
      gapDiagnosis = `Kalah efisiensi setup & ban (${entry.pitStops ?? 0}x pit, ${weakestSpec.label} ${weakestSpec.score})`;
    }

    return {
      position: entry.position,
      driverId: id,
      driverName: entry.name,
      teamId: entry.teamId,
      teamName: entry.teamName,
      teamColor: entry.teamColor,
      gapToLeader: entry.gapToLeader ?? 0,
      bestLapTimeSec: entry.bestLapTimeSec ?? null,
      pitStops: entry.pitStops ?? 0,
      dnf: Boolean(entry.dnf),
      dnfReason: entry.dnfReason || '',
      weakestSpec,
      driverSkill,
      carAvg,
      gapDiagnosis,
    };
  });

  const topBottlenecks = Object.entries(bottleneckCounts)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => ({ label, count }));

  return {
    trackCondition,
    totalLaps,
    regulationSummary: {
      topSpeedKmh: telemetry.topSpeedKmh,
      acousticDb: telemetry.acousticDb,
      carWeightPct: Math.round((mods.carWeight ?? 0.5) * 100),
      driverWeightPct: Math.round((mods.driverWeight ?? 0.5) * 100),
      fieldSpreadSec,
      dnfCount,
      avgPitStops,
      fastestLapSec,
      overallConsensus: paddock.overallConsensus,
      controversyCount: telemetry.controversialFlags.length,
      highlights,
    },
    slowestTen,
    topBottlenecks,
  };
}
