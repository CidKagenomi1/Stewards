/**
 * Unified 10-attribute driver rating and OVR calculation engine.
 * Used identically for both main grid drivers and Team Academy prospects.
 */

export const DRIVER_ATTRIBUTE_DEFS = [
  { id: 'pace', label: 'Pace', weight: 0.20, desc: 'Kecepatan keseluruhan pembalap.' },
  { id: 'cornering', label: 'Cornering', weight: 0.13, desc: 'Kemampuan melewati tikungan.' },
  { id: 'braking', label: 'Braking', weight: 0.11, desc: 'Kemampuan dan akurasi pengereman.' },
  { id: 'overtaking', label: 'Overtaking', weight: 0.10, desc: 'Kemampuan melakukan manuver menyalip.' },
  { id: 'defending', label: 'Defending', weight: 0.08, desc: 'Kemampuan mempertahankan posisi.' },
  { id: 'consistency', label: 'Consistency', weight: 0.12, desc: 'Konsistensi waktu lap.' },
  { id: 'adaptability', label: 'Adaptability', weight: 0.07, desc: 'Kemampuan beradaptasi dengan perubahan kondisi lintasan.' },
  { id: 'tireManagement', label: 'Tire Management', weight: 0.08, desc: 'Kemampuan mengelola degradasi ban.' },
  { id: 'wetWeather', label: 'Wet Weather', weight: 0.05, desc: 'Kemampuan berkendara dalam kondisi hujan.' },
  { id: 'racecraft', label: 'Racecraft', weight: 0.06, desc: 'Kemampuan mengambil keputusan dalam situasi balapan.' },
];

export const DRIVER_ATTRIBUTE_IDS = DRIVER_ATTRIBUTE_DEFS.map((a) => a.id);

export function clampAttr(val, min = 1, max = 100) {
  const num = Number(val);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, Math.round(num)));
}

/**
 * Compute official Overall Rating (OVR, 1-100) from the 10 base attributes.
 */
export function calculateOvrFromAttributes(attributes = {}) {
  let weighted = 0;
  for (const def of DRIVER_ATTRIBUTE_DEFS) {
    const val = clampAttr(attributes[def.id] ?? 60, 1, 100);
    weighted += val * def.weight;
  }
  return clampAttr(Math.round(weighted), 1, 100);
}

/**
 * Deterministically derive 10 attributes from a legacy driver object so existing
 * pro drivers keep an identical OVR (`skill`) without breaking backward compatibility.
 */
export function deriveAttributesFromLegacyDriver(driver = {}) {
  const base = clampAttr(driver.skill ?? 80, 40, 99);
  const consistency = clampAttr(driver.consistency ?? base, 35, 99);
  const wetWeather = clampAttr(driver.wetSkill ?? base - 1, 35, 99);
  const tireManagement = clampAttr(driver.tyreManagement ?? consistency, 35, 99);
  const adaptability = clampAttr(driver.adaptability ?? Math.round((base + consistency) / 2), 35, 99);
  const aggression = clampAttr(driver.aggression ?? 78, 35, 99);

  const raw = {
    pace: base,
    cornering: clampAttr(base + Math.round((consistency - base) * 0.25)),
    braking: clampAttr(base + Math.round((aggression - 78) * 0.12)),
    overtaking: clampAttr(Math.round(base * 0.72 + aggression * 0.28)),
    defending: clampAttr(Math.round(base * 0.65 + consistency * 0.35)),
    consistency,
    adaptability,
    tireManagement,
    wetWeather,
    racecraft: clampAttr(Math.round((base + consistency + adaptability) / 3)),
  };

  // Nudge pace/cornering gently if rounded OVR drifted by >1 from legacy `skill`
  const computed = calculateOvrFromAttributes(raw);
  const diff = base - computed;
  if (Math.abs(diff) >= 1) {
    raw.pace = clampAttr(raw.pace + diff, 1, 100);
    raw.cornering = clampAttr(raw.cornering + diff, 1, 100);
  }

  return raw;
}

/**
 * Ensure a driver object has a valid 10-attribute map and synchronized OVR.
 */
export function ensureDriverAttributes(driver = {}) {
  const existing = driver.attributes;
  const hasAllTen =
    existing &&
    typeof existing === 'object' &&
    DRIVER_ATTRIBUTE_IDS.every((id) => typeof existing[id] === 'number' && Number.isFinite(existing[id]));

  const attributes = hasAllTen
    ? DRIVER_ATTRIBUTE_IDS.reduce((acc, id) => {
        acc[id] = clampAttr(existing[id], 1, 100);
        return acc;
      }, {})
    : deriveAttributesFromLegacyDriver(driver);

  const ovr = calculateOvrFromAttributes(attributes);
  return { attributes, ovr };
}

/**
 * Return a new driver object with updated 10 attributes, OVR (`skill` & `ovr`),
 * and legacy alias fields kept in sync.
 */
export function syncDriverWithAttributes(driver = {}, nextAttributes = {}) {
  const attributes = DRIVER_ATTRIBUTE_IDS.reduce((acc, id) => {
    acc[id] = clampAttr(nextAttributes[id] ?? driver.attributes?.[id] ?? 60, 1, 100);
    return acc;
  }, {});
  const ovr = calculateOvrFromAttributes(attributes);

  return {
    ...driver,
    attributes,
    ovr,
    skill: ovr,
    consistency: attributes.consistency,
    wetSkill: attributes.wetWeather,
    tyreManagement: attributes.tireManagement,
    adaptability: attributes.adaptability,
  };
}
