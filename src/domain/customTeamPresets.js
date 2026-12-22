export const CUSTOM_TEAM_COUNTRIES = [
  'Indonesia',
  'Malaysia',
  'Singapore',
  'Japan',
  'South Korea',
  'Australia',
  'United Kingdom',
  'Italy',
  'Germany',
  'France',
  'Spain',
  'Netherlands',
  'Austria',
  'Switzerland',
  'Sweden',
  'United States',
  'Canada',
  'Brazil',
  'United Arab Emirates',
  'Saudi Arabia',
];

export const CUSTOM_TEAM_NAME_POOL = [
  'Nusantara GP',
  'Garuda Motorsport',
  'Krakatoa Racing',
  'Archipelago GP',
  'Bima Velocity',
  'Valkyrie Works',
  'Obsidian GP',
  'Zenith Scuderia',
  'Pacific Apex',
  'Titan Motorsport',
  'Halcyon Racing',
  'Meridian GP',
  'Sovereign Autosport',
  'Vortex Engineering',
  'Kestrel Racing',
  'Hyperion Works',
  'Aether Grand Prix',
  'Monarch Racing',
];

export const CUSTOM_TEAM_LIVERY_COLORS = [
  '#38BDF8',
  '#10B981',
  '#F59E0B',
  '#E10600',
  '#A855F7',
  '#EC4899',
  '#F97316',
  '#E2E8F0',
];

export function pickRandomUnusedTeamName(existingTeams = [], currentName = '') {
  const taken = new Set(
    (existingTeams || []).map((t) => String(t?.name || '').trim().toLowerCase())
  );
  const currentLower = String(currentName || '').trim().toLowerCase();
  const candidates = CUSTOM_TEAM_NAME_POOL.filter((n) => {
    const lower = n.toLowerCase();
    return !taken.has(lower) && lower !== currentLower;
  });
  if (candidates.length > 0) {
    return candidates[Math.floor(Math.random() * candidates.length)];
  }
  const suffix = Math.floor(10 + Math.random() * 89);
  return `Motorsport Entry ${suffix}`;
}

export function pickRandomCountry(currentCountry = '') {
  const candidates = CUSTOM_TEAM_COUNTRIES.filter((c) => c !== currentCountry);
  const pool = candidates.length > 0 ? candidates : CUSTOM_TEAM_COUNTRIES;
  return pool[Math.floor(Math.random() * pool.length)];
}
