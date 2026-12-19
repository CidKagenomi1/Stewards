/**
 * Driver Personality Catalog, Synergy Combinations, and Behavioral Modifiers.
 * Personalities influence contracts, promotion desires, team orders, training focus,
 * AI recruitment, and future morale hooks — never base attributes directly.
 */

export const PERSONALITY_CATALOG = {
  // ── A. Mentality & Behavior ──
  analytical: {
    id: 'analytical',
    name: 'Analytical',
    category: 'mentality',
    description: 'Cenderung menganalisis situasi sebelum mengambil keputusan.',
  },
  calm_under_pressure: {
    id: 'calm_under_pressure',
    name: 'Calm Under Pressure',
    category: 'mentality',
    description: 'Tetap tenang ketika menghadapi tekanan.',
  },
  hot_headed: {
    id: 'hot_headed',
    name: 'Hot-Headed',
    category: 'mentality',
    description: 'Mudah terpancing emosi ketika menghadapi situasi tertentu.',
  },
  perfectionist: {
    id: 'perfectionist',
    name: 'Perfectionist',
    category: 'mentality',
    description: 'Menginginkan hasil yang sempurna.',
  },
  confident: {
    id: 'confident',
    name: 'Confident',
    category: 'mentality',
    description: 'Memiliki keyakinan tinggi terhadap kemampuannya.',
  },
  self_critical: {
    id: 'self_critical',
    name: 'Self-Critical',
    category: 'mentality',
    description: 'Cenderung menyalahkan diri sendiri setelah melakukan kesalahan.',
  },
  ambitious: {
    id: 'ambitious',
    name: 'Ambitious',
    category: 'mentality',
    description: 'Memiliki ambisi besar dalam karier.',
  },
  laid_back: {
    id: 'laid_back',
    name: 'Laid-Back',
    category: 'mentality',
    description: 'Memiliki sikap santai dan tidak mudah terganggu.',
  },
  determined: {
    id: 'determined',
    name: 'Determined',
    category: 'mentality',
    description: 'Tidak mudah menyerah ketika menghadapi kesulitan.',
  },
  impatient: {
    id: 'impatient',
    name: 'Impatient',
    category: 'mentality',
    description: 'Tidak suka menunggu kesempatan terlalu lama.',
  },

  // ── B. Team Relationship ──
  team_player: {
    id: 'team_player',
    name: 'Team Player',
    category: 'team_relationship',
    description: 'Mengutamakan kepentingan tim.',
  },
  lone_wolf: {
    id: 'lone_wolf',
    name: 'Lone Wolf',
    category: 'team_relationship',
    description: 'Lebih menyukai kemandirian.',
  },
  natural_leader: {
    id: 'natural_leader',
    name: 'Natural Leader',
    category: 'team_relationship',
    description: 'Memiliki kecenderungan menjadi pemimpin.',
  },
  egoistic: {
    id: 'egoistic',
    name: 'Egoistic',
    category: 'team_relationship',
    description: 'Lebih memprioritaskan pencapaian pribadi.',
  },
  loyal: {
    id: 'loyal',
    name: 'Loyal',
    category: 'team_relationship',
    description: 'Memiliki komitmen kuat terhadap tim.',
  },
  competitive_teammate: {
    id: 'competitive_teammate',
    name: 'Competitive Teammate',
    category: 'team_relationship',
    description: 'Memiliki keinginan kuat untuk mengalahkan rekan setim.',
  },
  supportive: {
    id: 'supportive',
    name: 'Supportive',
    category: 'team_relationship',
    description: 'Cenderung mendukung rekan setim.',
  },
  political: {
    id: 'political',
    name: 'Political',
    category: 'team_relationship',
    description: 'Cenderung memengaruhi keputusan internal tim.',
  },

  // ── C. Media & Public Relations ──
  media_friendly: {
    id: 'media_friendly',
    name: 'Media Friendly',
    category: 'media',
    description: 'Nyaman berinteraksi dengan media.',
  },
  media_shy: {
    id: 'media_shy',
    name: 'Media Shy',
    category: 'media',
    description: 'Tidak nyaman menjadi pusat perhatian.',
  },
  controversial: {
    id: 'controversial',
    name: 'Controversial',
    category: 'media',
    description: 'Lebih berpotensi terlibat kontroversi.',
  },
  charismatic: {
    id: 'charismatic',
    name: 'Charismatic',
    category: 'media',
    description: 'Memiliki daya tarik dan popularitas.',
  },
  reserved: {
    id: 'reserved',
    name: 'Reserved',
    category: 'media',
    description: 'Cenderung menjaga privasi.',
  },
  outspoken: {
    id: 'outspoken',
    name: 'Outspoken',
    category: 'media',
    description: 'Terbuka dalam menyampaikan pendapat.',
  },

  // ── D. Career & Motivation ──
  career_driven: {
    id: 'career_driven',
    name: 'Career Driven',
    category: 'career',
    description: 'Memprioritaskan perkembangan karier.',
  },
  money_motivated: {
    id: 'money_motivated',
    name: 'Money Motivated',
    category: 'career',
    description: 'Mempertimbangkan kompensasi sebagai faktor penting.',
  },
  glory_seeker: {
    id: 'glory_seeker',
    name: 'Glory Seeker',
    category: 'career',
    description: 'Memprioritaskan kemenangan dan pencapaian.',
  },
  team_loyalist: {
    id: 'team_loyalist',
    name: 'Team Loyalist',
    category: 'career',
    description: 'Lebih menyukai stabilitas dan loyalitas terhadap tim.',
  },
  risk_averse: {
    id: 'risk_averse',
    name: 'Risk Averse',
    category: 'career',
    description: 'Cenderung memilih keputusan yang aman.',
  },
  opportunity_seeker: {
    id: 'opportunity_seeker',
    name: 'Opportunity Seeker',
    category: 'career',
    description: 'Aktif mencari kesempatan karier yang lebih baik.',
  },
};

export const PERSONALITY_IDS = Object.keys(PERSONALITY_CATALOG);

const CONFLICTING_PERSONALITIES = [
  ['calm_under_pressure', 'hot_headed'],
  ['confident', 'self_critical'],
  ['ambitious', 'laid_back'],
  ['team_player', 'egoistic'],
  ['supportive', 'egoistic'],
  ['lone_wolf', 'team_player'],
  ['loyal', 'opportunity_seeker'],
  ['team_loyalist', 'opportunity_seeker'],
  ['media_friendly', 'media_shy'],
  ['outspoken', 'reserved'],
  ['charismatic', 'media_shy'],
];

function hasPersonalityConflict(candidateId, selectedSet) {
  if (selectedSet.has(candidateId)) return true;
  for (const [a, b] of CONFLICTING_PERSONALITIES) {
    if (candidateId === a && selectedSet.has(b)) return true;
    if (candidateId === b && selectedSet.has(a)) return true;
  }
  return false;
}

/**
 * Generate 2-4 stable, non-conflicting personalities for a driver.
 */
export function generateDriverPersonalities({ rng = Math.random, min = 2, max = 4 } = {}) {
  const count = min + Math.floor(rng() * (max - min + 1));
  const pool = [...PERSONALITY_IDS];
  const selected = new Set();
  const result = [];

  while (result.length < count && pool.length > 0) {
    const idx = Math.floor(rng() * pool.length);
    const [candidate] = pool.splice(idx, 1);
    if (!hasPersonalityConflict(candidate, selected)) {
      selected.add(candidate);
      result.push(candidate);
    }
  }
  return result;
}

/**
 * Map legacy single driver trait to initial personalities for backward compatibility.
 */
export function mapLegacyTraitToPersonalities(legacyTrait, rng = Math.random) {
  const SEED = {
    Calm: ['calm_under_pressure', 'team_player'],
    Aggressive: ['ambitious', 'competitive_teammate'],
    Hothead: ['hot_headed', 'outspoken'],
    'Tyre Whisperer': ['analytical', 'calm_under_pressure'],
    Veteran: ['natural_leader', 'loyal'],
    Qualifier: ['confident', 'perfectionist'],
    'Rain Master': ['determined', 'calm_under_pressure'],
    Analytical: ['analytical', 'perfectionist'],
    Clutch: ['determined', 'glory_seeker'],
    'Raw Speed': ['ambitious', 'impatient'],
    Inconsistent: ['laid_back', 'self_critical'],
    Frustrated: ['impatient', 'outspoken'],
  };

  const seeds = SEED[legacyTrait] || ['team_player', 'determined'];
  const selected = new Set();
  const result = [];

  seeds.forEach((id) => {
    if (PERSONALITY_CATALOG[id] && !hasPersonalityConflict(id, selected)) {
      selected.add(id);
      result.push(id);
    }
  });

  const targetTotal = 2 + Math.floor(rng() * 2); // 2-3
  const pool = PERSONALITY_IDS.filter((id) => !hasPersonalityConflict(id, selected));
  while (result.length < targetTotal && pool.length > 0) {
    const idx = Math.floor(rng() * pool.length);
    const [candidate] = pool.splice(idx, 1);
    if (!hasPersonalityConflict(candidate, selected)) {
      selected.add(candidate);
      result.push(candidate);
    }
  }
  return result;
}

export function ensureDriverPersonalities(driver = {}, rng = Math.random) {
  if (Array.isArray(driver.personalities) && driver.personalities.length > 0) {
    return driver.personalities.filter((id) => Boolean(PERSONALITY_CATALOG[id]));
  }
  return mapLegacyTraitToPersonalities(driver.trait, rng);
}

export const PERSONALITY_SYNERGY_RULES = [
  {
    pair: ['ambitious', 'impatient'],
    id: 'early_promotion_push',
    label: 'Menuntut Promosi Cepat',
    desc: 'Lebih mungkin meminta promosi atau status First Driver.',
  },
  {
    pair: ['calm_under_pressure', 'determined'],
    id: 'resilient_mindset',
    label: 'Mental Baja',
    desc: 'Lebih mampu bertahan menghadapi kegagalan.',
  },
  {
    pair: ['egoistic', 'competitive_teammate'],
    id: 'teammate_friction',
    label: 'Risiko Konflik Garasi',
    desc: 'Risiko konflik dengan rekan setim lebih tinggi.',
  },
  {
    pair: ['team_player', 'supportive'],
    id: 'garage_harmony',
    label: 'Harmoni Tim',
    desc: 'Lebih mudah menjaga hubungan dengan rekan setim.',
  },
  {
    pair: ['media_friendly', 'charismatic'],
    id: 'commercial_star',
    label: 'Daya Tarik Komersial',
    desc: 'Potensi nilai komersial dan sponsor lebih tinggi.',
  },
  {
    pair: ['hot_headed', 'outspoken'],
    id: 'media_controversy',
    label: 'Rentan Kontroversi',
    desc: 'Lebih berpotensi menimbulkan kontroversi di media.',
  },
  {
    pair: ['loyal', 'team_loyalist'],
    id: 'long_term_anchor',
    label: 'Pilar Jangka Panjang',
    desc: 'Lebih menyukai kontrak jangka panjang bersama tim asal.',
  },
  {
    pair: ['career_driven', 'opportunity_seeker'],
    id: 'upward_mobility',
    label: 'Pemburu Kursi Papan Atas',
    desc: 'Lebih aktif mencari kesempatan di tim yang lebih kuat.',
  },
  {
    pair: ['perfectionist', 'self_critical'],
    id: 'high_self_expectation',
    label: 'Ekspektasi Tinggi',
    desc: 'Lebih mudah kecewa terhadap hasil yang tidak sesuai ekspektasi.',
  },
  {
    pair: ['lone_wolf', 'reserved'],
    id: 'private_operator',
    label: 'Independen',
    desc: 'Cenderung menjaga jarak dari aktivitas sosial tim.',
  },
];

/**
 * Detect active synergy combinations on a driver's personality list.
 */
export function detectPersonalitySynergies(personalities = []) {
  const set = new Set(personalities || []);
  return PERSONALITY_SYNERGY_RULES.filter((rule) => rule.pair.every((p) => set.has(p)));
}

/**
 * Compute behavioral modifiers from a driver's personalities.
 * Note: Does NOT modify base attributes; also exposes futureMoraleHook for later phases.
 */
export function getPersonalityEffects(personalities = []) {
  const set = new Set(personalities || []);

  let trainingDiscoveryMult = 1.0;
  let salaryExpectationMult = 1.0;
  let loyaltyScore = 0;
  let promotionImpatience = 0;
  let teamOrderComplianceDelta = 0;
  let civilWarRiskDelta = 0;
  let commercialBonusPct = 0;
  let aiMobilityWeight = 0;

  if (set.has('analytical')) trainingDiscoveryMult += 0.12;
  if (set.has('determined')) trainingDiscoveryMult += 0.10;
  if (set.has('laid_back')) trainingDiscoveryMult -= 0.06;

  if (set.has('money_motivated')) salaryExpectationMult += 0.14;
  if (set.has('glory_seeker')) salaryExpectationMult += 0.06;
  if (set.has('loyal')) {
    salaryExpectationMult -= 0.06;
    loyaltyScore += 2;
  }
  if (set.has('team_loyalist')) {
    salaryExpectationMult -= 0.05;
    loyaltyScore += 2;
  }

  if (set.has('ambitious')) promotionImpatience += 1;
  if (set.has('impatient')) promotionImpatience += 2;
  if (set.has('opportunity_seeker')) {
    promotionImpatience += 1;
    aiMobilityWeight += 2;
  }
  if (set.has('career_driven')) aiMobilityWeight += 1;

  if (set.has('team_player')) teamOrderComplianceDelta += 0.10;
  if (set.has('supportive')) teamOrderComplianceDelta += 0.08;
  if (set.has('egoistic')) {
    teamOrderComplianceDelta -= 0.18;
    civilWarRiskDelta += 0.12;
  }
  if (set.has('competitive_teammate')) {
    teamOrderComplianceDelta -= 0.10;
    civilWarRiskDelta += 0.10;
  }
  if (set.has('hot_headed')) {
    teamOrderComplianceDelta -= 0.12;
    civilWarRiskDelta += 0.08;
  }

  if (set.has('media_friendly')) commercialBonusPct += 5;
  if (set.has('charismatic')) commercialBonusPct += 8;

  return {
    trainingDiscoveryMult: Number(trainingDiscoveryMult.toFixed(2)),
    salaryExpectationMult: Number(salaryExpectationMult.toFixed(2)),
    loyaltyScore,
    promotionImpatience,
    teamOrderComplianceDelta: Number(teamOrderComplianceDelta.toFixed(2)),
    civilWarRiskDelta: Number(civilWarRiskDelta.toFixed(2)),
    commercialBonusPct,
    aiMobilityWeight,
    // Hook reserved for future Morale implementation (not active yet)
    futureMoraleHook: {
      resilienceBonus: set.has('calm_under_pressure') || set.has('determined') ? 1 : 0,
      frustrationSensitivity: set.has('perfectionist') || set.has('self_critical') ? 1 : 0,
    },
  };
}
