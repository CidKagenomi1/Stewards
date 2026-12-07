const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

/**
 * Formats a numeric dollar amount as USD without decimal places.
 */
export function formatCurrency(amount) {
  return currencyFormatter.format(amount ?? 0);
}

/**
 * Formats a numeric dollar amount in compact form (e.g. $45M, $12.5M, $300K).
 */
export function formatCompactCurrency(amount) {
  const numeric = Number(amount);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);

  const trimZero = (val) => val.toFixed(1).replace(/\.0$/, '');

  if (abs >= 1_000_000_000) {
    return `${sign}$${trimZero(abs / 1_000_000_000)}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}$${trimZero(abs / 1_000_000)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${trimZero(abs / 1_000)}K`;
  }
  return `${sign}$${Math.round(abs)}`;
}

/**
 * Formats a duration in seconds to MM:SS.
 */
export function formatLapTime(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
}

/**
 * Formats a race lap duration in seconds to M:SS.cc (e.g. 1:12.45).
 */
export function formatPreciseLapTime(seconds) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) {
    return '-';
  }
  const mins = Math.floor(seconds / 60);
  const rem = (seconds % 60).toFixed(2).padStart(5, '0');
  return `${mins}:${rem}`;
}

/**
 * Formats a race time gap in seconds (e.g. +12.4s, or +1.0 menit once >= 60s).
 */
export function formatTimeGap(seconds) {
  const numeric = Number(seconds);
  const safe = Number.isFinite(numeric) ? Math.max(0, numeric) : 0;
  if (safe >= 60) {
    return `+${(safe / 60).toFixed(1)} menit`;
  }
  return `+${safe.toFixed(1)}s`;
}
