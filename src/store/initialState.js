export const INITIAL_TEAMS = [
  {
    id: 'team_apex',
    name: 'Apex Grand Prix',
    country: 'United Kingdom',
    color: '#F5A623',
    valuation: 320_000_000,
    budget: 140_000_000,
    performance: { engine: 94, aero: 92, reliability: 88, chassis: 90 },
    drivers: [
      { id: 'd1', name: 'Lucas Vance', nationality: 'GB', skill: 93, salary: 22_000_000 },
      { id: 'd2', name: 'Nico Lindqvist', nationality: 'SE', skill: 86, salary: 12_000_000 }
    ],
    complianceRating: 88,
    activeLoopholes: ['Flexi-Wings (Rear Wing Aero Flex)'],
    owner: 'Vance Racing Holdings',
    isOwnedByPlayer: false,
    forSale: true,
    askingPrice: 340_000_000,
    licenseActive: true
  },
  {
    id: 'team_scuderia',
    name: 'Scuderia Veloce',
    country: 'Italy',
    color: '#EF4444',
    valuation: 380_000_000,
    budget: 145_000_000,
    performance: { engine: 96, aero: 89, reliability: 84, chassis: 91 },
    drivers: [
      { id: 'd3', name: 'Matteo Rossi', nationality: 'IT', skill: 95, salary: 28_000_000 },
      { id: 'd4', name: 'Carlos Morales', nationality: 'ES', skill: 89, salary: 16_000_000 }
    ],
    complianceRating: 82,
    activeLoopholes: ['Fuel-Flow Sensor Trick'],
    owner: 'Veloce Automobili SpA',
    isOwnedByPlayer: false,
    forSale: false,
    askingPrice: 420_000_000,
    licenseActive: true
  },
  {
    id: 'team_silver',
    name: 'Silver Arrows Motorsport',
    country: 'Germany',
    color: '#38BDF8',
    valuation: 360_000_000,
    budget: 138_000_000,
    performance: { engine: 91, aero: 95, reliability: 93, chassis: 92 },
    drivers: [
      { id: 'd5', name: 'Erik Schmidt', nationality: 'DE', skill: 91, salary: 20_000_000 },
      { id: 'd6', name: 'Alexander Cole', nationality: 'GB', skill: 88, salary: 14_000_000 }
    ],
    complianceRating: 94,
    activeLoopholes: [],
    owner: 'Stuttgart Dynamics Corp',
    isOwnedByPlayer: false,
    forSale: false,
    askingPrice: 390_000_000,
    licenseActive: true
  },
  {
    id: 'team_nordic',
    name: 'Nordic Racing Group',
    country: 'Finland',
    color: '#10B981',
    valuation: 140_000_000,
    budget: 85_000_000,
    performance: { engine: 84, aero: 82, reliability: 90, chassis: 83 },
    drivers: [
      { id: 'd7', name: 'Mikael Hakka', nationality: 'FI', skill: 85, salary: 8_000_000 },
      { id: 'd8', name: 'Jonas Dahl', nationality: 'NO', skill: 80, salary: 4_500_000 }
    ],
    complianceRating: 98,
    activeLoopholes: [],
    owner: 'Nordic Private Equity',
    isOwnedByPlayer: false,
    forSale: true,
    askingPrice: 145_000_000,
    licenseActive: true
  },
  {
    id: 'team_trident',
    name: 'Trident GP Engineering',
    country: 'United States',
    color: '#8B5CF6',
    valuation: 110_000_000,
    budget: 70_000_000,
    performance: { engine: 80, aero: 81, reliability: 79, chassis: 80 },
    drivers: [
      { id: 'd9', name: 'Chase Hunter', nationality: 'US', skill: 82, salary: 5_000_000 },
      { id: 'd10', name: 'Tatsuya Sato', nationality: 'JP', skill: 79, salary: 3_800_000 }
    ],
    complianceRating: 90,
    activeLoopholes: ['Brake Duct Air Bypass'],
    owner: 'Lone Star Sports Venture',
    isOwnedByPlayer: false,
    forSale: true,
    askingPrice: 115_000_000,
    licenseActive: true
  },
  {
    id: 'team_solaris',
    name: 'Solaris E-Tech Racing',
    country: 'France',
    color: '#EC4899',
    valuation: 95_000_000,
    budget: 62_000_000,
    performance: { engine: 78, aero: 79, reliability: 82, chassis: 77 },
    drivers: [
      { id: 'd11', name: 'Julien Laurent', nationality: 'FR', skill: 81, salary: 4_200_000 },
      { id: 'd12', name: 'Liam Davies', nationality: 'AU', skill: 77, salary: 3_000_000 }
    ],
    complianceRating: 96,
    activeLoopholes: [],
    owner: 'Independent Motorsports Ltd',
    isOwnedByPlayer: false,
    forSale: true,
    askingPrice: 90_000_000,
    licenseActive: true
  }
];

export const INITIAL_ISSUES = [
  {
    id: 'issue_flexi_wing',
    teamId: 'team_apex',
    teamName: 'Apex Grand Prix',
    title: 'Sayap Belakang Fleksibel (Aero Loophole)',
    category: 'Celah Regulasi Teknis',
    severity: 'High',
    discoveredWeek: 1,
    description: 'Inspektor FIA menemukan sayap belakang Apex GP melentur lebih dari 15mm saat kecepatan >280 km/h, memberikan keuntungan top speed ilegal tanpa terdeteksi uji statis beban reguler.',
    status: 'investigating',
    fineAmount: 8_000_000,
    reputationImpact: 5,
    resolvedNotes: ''
  },
  {
    id: 'issue_fuel_trick',
    teamId: 'team_scuderia',
    teamName: 'Scuderia Veloce',
    title: 'Dugaan Manipulasi Sensor Aliran Bahan Bakar',
    category: 'Kecurangan Teknis / Cheating',
    severity: 'Critical',
    discoveredWeek: 2,
    description: 'Sinyal sensor laju aliran bahan bakar Scuderia Veloce sinkron secara mencurigakan dengan frekuensi getaran mesin untuk menyuntikkan ekstra 3% bahan bakar di luar pemantauan sensor resmi.',
    status: 'investigating',
    fineAmount: 15_000_000,
    reputationImpact: 8,
    resolvedNotes: ''
  },
  {
    id: 'issue_budget_cap',
    teamId: 'team_trident',
    teamName: 'Trident GP Engineering',
    title: 'Potensi Pelanggaran Ambang Batas Budget Cap',
    category: 'Finansial & Lisensi',
    severity: 'Medium',
    discoveredWeek: 3,
    description: 'Audit independen menemukan Trident GP menyembunyikan biaya katering dan gaji insinyur senior ke anak perusahaan non-balap guna menghindari batasan anggaran musim ini.',
    status: 'investigating',
    fineAmount: 4_000_000,
    reputationImpact: 3,
    resolvedNotes: ''
  }
];

export const INITIAL_FINANCES = {
  tvBroadcastDeal: 8_500_000,
  titleSponsorDeal: 4_200_000,
  hostSanctionFees: 3_000_000,
  teamFranchiseTax: 1_800_000,
  stewardsOperatingCost: 3_500_000,
  safetyAndLogistics: 2_100_000,
  recentTransactions: [
    { id: 'tx_init', label: 'Injeksi Modal Pembentukan Asosiasi', amount: 125_000_000, type: 'income', week: 1 }
  ]
};

export const INITIAL_REGULATIONS = {
  engineFormula: 'Open Formula (BoP Equivalent)',
  rpmLimit: '15,000 RPM (Standar Kompetisi)',
  fuelFlowLimitKgH: 105,
  fuelType: '100% Sustainable E-Fuel (Zero Net Fossil)',
  ersHybridSystem: 'Standar 160 kW MGU-K',
  refuelingPermitted: false,
  aeroConcept: 'Ground Effect Venturi (Minim Dirty Air)',
  aeroActiveWings: 'Hanya DRS Belakang (Gap <1.0s)',
  flexiWingToleranceMm: 8,
  minCarWeightKg: 798,
  activeSuspensionAllowed: false,
  tractionControlAllowed: false,
  costCapModel: 'Soft Cost Cap + Luxury Tax (Fleksibel)',
  budgetCapMillions: 135,
  excludeDriverSalaries: true,
  excludeEngineRnD: false,
  balanceOfPerformance: 'Success Ballast (+15kg per Menang)',
  tireSupplierRule: 'Single Supplier (Pirelli-style)',
  reverseGridSprints: false,
  pointsSystem: 'Top 10 (25-18-15-12-10-8-6-4-2-1)',
  bonusFastestLapPoint: true,
  scrutineeringStrictness: 'Strict'
};

export const INITIAL_CHARACTERISTICS = {
  carDisparity: 'Medium',
  safetyStandard: 'FIA Grade 1 Halo & Titanium Cell',
  driverSuperlicenseThreshold: 40,
  minDriverAge: 18,
  driverAggressionPenalty: 'Standard Stewards Hearing'
};

export const INITIAL_RACE_SETUP = {
  circuitId: 'monza',
  layoutName: 'Grand Prix Circuit (Full)',
  weather: 'Dry',
  totalLaps: 15,
  sprintRace: false
};

export const INITIAL_LIVE_RACE = {
  isRacing: false,
  isFinished: false,
  isPaused: false,
  simSpeed: 1,
  lap: 0,
  totalLaps: 15,
  lapDuration: 74,
  roundNumber: 1,
  seasonNumber: 1,
  safetyCar: 'Green Flag',
  weather: 'Dry',
  weatherMode: 'Dry',
  trackCondition: 'Dry',
  weatherForecast: 'Cerah Stabil',
  trackHazardLevel: 0,
  unnecessaryNeutralizationLaps: 0,
  raceExcitement: 78,
  redFlagRule: null,
  reputationDelta: 0,
  autoPausedByIncident: false,
  lapsUnderCaution: 0,
  rainConsulted: false,
  pitStopHistory: [],
  radioFeed: [],
  circuit: null,
  drivers: [],
  incidentsQueue: [],
  incidentHistory: [],
  podium: null,
  raceClassification: [],
  fastestLap: null,
  financialReward: 0,
  rewardBreakdown: null
};

export const INITIAL_NEWS_FEED = [
  {
    id: 'news_1',
    week: 1,
    headline: 'Penyelenggara Tetapkan Monza Sebagai Seri Pembuka Kejuaraan Dunia',
    category: 'Official',
    content: 'Race Control HQ bersiap menyambut seri Grand Prix di Autodromo Nazionale Monza.'
  }
];
