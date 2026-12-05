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
