/**
 * Pure simulation modifiers engine derived from commissioner regulations,
 * car/driver characteristics, weather, and active teams.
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

  // 2. Balance of Performance (BoP) Compression toward Grid Average
  let bopCompression = 0;
  if (regulations.balanceOfPerformance?.includes('Success Ballast')) {
    bopCompression = 0.25;
  } else if (regulations.balanceOfPerformance?.includes('Equalization')) {
    bopCompression = 0.45;
  }

  // 3. Lap Pace Multiplier (lower = faster laps, higher = slower laps)
  let pace = 1.0;
  const formula = regulations.engineFormula || '';
  if (formula.includes('V10')) pace -= 0.03;
  else if (formula.includes('V8')) pace -= 0.02;
  else if (formula.includes('Inline-4')) pace += 0.03;
  else if (formula.includes('Electric')) pace += 0.02;

  const rpm = regulations.rpmLimit || '';
  if (rpm.includes('Tanpa Batas')) pace -= 0.03;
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

  if (weather === 'Wet') pace += 0.12;
  else if (weather === 'Dynamic') pace += 0.05;

  const lapPaceMultiplier = clamp(Number(pace.toFixed(3)), 0.86, 1.18);

  // 4. Tyre Wear Multiplier
  let tyreWearMultiplier = 1.0;
  const tireRule = regulations.tireSupplierRule || '';
  if (tireRule.includes('Open Tire War')) tyreWearMultiplier = 1.18;
  else if (tireRule.includes('Bebas Kompon')) tyreWearMultiplier = 0.80;

  if (regulations.refuelingPermitted) {
    tyreWearMultiplier *= 1.08;
  }

  // 5. Overtake / Lap Score Variance
  let overtakeVariance = 6.5;
  const aero = regulations.aeroConcept || '';
  if (aero.includes('Ground Effect')) overtakeVariance = 10;
  else if (aero.includes('Open Aero')) overtakeVariance = 9;
  else if (aero.includes('Flat Bottom')) overtakeVariance = 6.5;

  const activeWings = regulations.aeroActiveWings || '';
  if (activeWings.includes('Active')) overtakeVariance += 1.5;
  else if (activeWings.includes('DRS')) overtakeVariance += 0.5;

  if (regulations.activeSuspensionAllowed) {
    overtakeVariance -= 0.5;
  }

  // 6. Incident Trigger Probability
  let incidentChance = 0.32;
  const strictness = regulations.scrutineeringStrictness || 'Strict';
  if (strictness === 'Zero-Tolerance') incidentChance += 0.12;
  else if (strictness === 'Strict') incidentChance += 0.05;
  else if (strictness === 'Lenient') incidentChance -= 0.10;

  if (weather === 'Wet') incidentChance += 0.08;
  else if (weather === 'Dynamic') incidentChance += 0.04;

  if (regulations.tractionControlAllowed) {
    incidentChance -= 0.06;
  }
  incidentChance = clamp(Number(incidentChance.toFixed(3)), 0.12, 0.55);

  // 7. Mechanical DNF Probability per Lap
  let mechanicalDnfChance = 0.008;
  if (rpm.includes('Tanpa Batas')) mechanicalDnfChance += 0.015;
  else if (rpm.includes('18,000')) mechanicalDnfChance += 0.008;
  else if (rpm.includes('12,000')) mechanicalDnfChance -= 0.004;
  mechanicalDnfChance = clamp(mechanicalDnfChance, 0.002, 0.03);

  // 8. Fan & TV Broadcast Multipliers
  let fanGrowthMultiplier = 1.0;
  let tvBonusMultiplier = 1.0;

  if (formula.includes('V10') || rpm.includes('18,000') || rpm.includes('Tanpa Batas')) {
    fanGrowthMultiplier += 0.25;
    tvBonusMultiplier += 0.15;
  }
  if (formula.includes('Open')) {
    fanGrowthMultiplier += 0.15;
    tvBonusMultiplier += 0.10;
  }
  if (regulations.refuelingPermitted) {
    fanGrowthMultiplier += 0.10;
  }
  if (regulations.reverseGridSprints) {
    fanGrowthMultiplier += 0.12;
    tvBonusMultiplier += 0.10;
  }
  if ((regulations.fuelType || '').includes('Sustainable E-Fuel')) {
    tvBonusMultiplier += 0.12;
  }

  return {
    driverWeight,
    carWeight,
    bopCompression,
    lapPaceMultiplier,
    tyreWearMultiplier: Number(tyreWearMultiplier.toFixed(3)),
    overtakeVariance,
    incidentChance,
    mechanicalDnfChance,
    fanGrowthMultiplier: Number(fanGrowthMultiplier.toFixed(2)),
    tvBonusMultiplier: Number(tvBonusMultiplier.toFixed(2)),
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
