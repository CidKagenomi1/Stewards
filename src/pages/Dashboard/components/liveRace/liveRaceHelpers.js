export function getTyreCode(tyre) {
  if (tyre === 'Soft') return { letter: 'S', modifier: 'soft' };
  if (tyre === 'Medium') return { letter: 'M', modifier: 'medium' };
  if (tyre === 'Wet') return { letter: 'W', modifier: 'wet' };
  return { letter: 'H', modifier: 'hard' };
}

export function getWearLevel(wear) {
  if (wear > 60) return 'good';
  if (wear > 35) return 'warn';
  return 'crit';
}

export function getLiveSectorState(sectorNum, flagStatus) {
  if (flagStatus === 'Red Flag' || flagStatus === 'Safety Car') {
    return { cls: 'red', label: flagStatus === 'Red Flag' ? 'RED' : 'SC' };
  }
  if (flagStatus === 'Virtual Safety Car') {
    return { cls: 'yellow', label: 'VSC' };
  }
  if (typeof flagStatus === 'string' && flagStatus.includes(`Sector ${sectorNum}`)) {
    return { cls: 'yellow', label: flagStatus.startsWith('Double') ? 'DBL YEL' : 'YELLOW' };
  }
  return { cls: 'green', label: 'CLEAR' };
}

export function getDriverTrackPosition(lap, progressPct, gapToLeader, lapDuration) {
  const safeDur = Math.max(20, lapDuration || 72);
  const continuousLap = (lap - 1) + progressPct / 100 - (gapToLeader || 0) / safeDur;
  const lapBucket = Math.floor(continuousLap);
  const trackPct = Math.min(100, Math.max(0, (continuousLap - lapBucket) * 100));
  return { trackPct, lapBucket };
}

export function getDriverShortCode(name) {
  const parts = String(name || 'DRV').trim().split(/\s+/);
  const last = parts[parts.length - 1] || 'DRV';
  return last.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'DRV';
}
