/**
 * Pure circuit expansion & project billing engine.
 * Selects real-life non-F1 / former-F1 / heritage circuits and generates
 * itemized Revitalisasi, Ekspansi, or Rekonstruksi bills.
 */

const PROJECT_PROFILES = {
  Revitalisasi: {
    resurfacingShare: 0.44,
    paddockShare: 0.36,
    homologationShare: 0.2,
    reputationBonus: 2,
    baseFans: 45_000,
  },
  Ekspansi: {
    resurfacingShare: 0.42,
    paddockShare: 0.4,
    homologationShare: 0.18,
    reputationBonus: 3,
    baseFans: 65_000,
  },
  Rekonstruksi: {
    resurfacingShare: 0.52,
    paddockShare: 0.34,
    homologationShare: 0.14,
    reputationBonus: 4,
    baseFans: 85_000,
  },
};

function roundTo100k(amount) {
  return Math.round(amount / 100_000) * 100_000;
}

/**
 * Filter real-life expansion circuits not yet owned by the league.
 */
export function getAvailableExpansionCircuits(
  pool = [],
  ownedCircuits = [],
  { category = 'ALL', region = 'ALL' } = {}
) {
  const ownedIds = new Set((ownedCircuits || []).map((c) => c.id));
  return (pool || []).filter((c) => {
    if (!c || ownedIds.has(c.id)) return false;
    if (category !== 'ALL' && c.eraStatus !== category) return false;
    if (region !== 'ALL' && c.region !== region) return false;
    return true;
  });
}

/**
 * Roll a random circuit proposal from the unowned pool and compute itemized project billing.
 */
export function rollRandomCircuitProposal(
  pool = [],
  ownedCircuits = [],
  { category = 'ALL', region = 'ALL', excludeId = null, rng = Math.random } = {}
) {
  const available = getAvailableExpansionCircuits(pool, ownedCircuits, { category, region });
  if (available.length === 0) return null;

  const candidates =
    excludeId && available.length > 1
      ? available.filter((c) => c.id !== excludeId)
      : available;

  const picked = candidates[Math.floor(rng() * candidates.length)] || candidates[0];
  if (!picked) return null;

  const projectType = PROJECT_PROFILES[picked.projectType] ? picked.projectType : 'Ekspansi';
  const profile = PROJECT_PROFILES[projectType];
  const baseDollars = (picked.baseCostMillions ?? 18) * 1_000_000;
  const varianceFactor = 0.9 + rng() * 0.22; // 0.90 .. 1.12
  const rawTotal = roundTo100k(baseDollars * varianceFactor);

  const resurfacingAndSafetyCost = roundTo100k(rawTotal * profile.resurfacingShare);
  const paddockAndPitCost = roundTo100k(rawTotal * profile.paddockShare);
  const fiaHomologationFee = Math.max(
    500_000,
    rawTotal - resurfacingAndSafetyCost - paddockAndPitCost
  );
  const totalCost = resurfacingAndSafetyCost + paddockAndPitCost + fiaHomologationFee;

  const fanHypeBonus = Math.round(profile.baseFans * (0.9 + rng() * 0.25));

  return {
    circuit: picked,
    proposal: {
      projectType,
      resurfacingAndSafetyCost,
      paddockAndPitCost,
      fiaHomologationFee,
      totalCost,
      reputationBonus: profile.reputationBonus,
      fanHypeBonus,
      brief: picked.projectBrief,
    },
  };
}
