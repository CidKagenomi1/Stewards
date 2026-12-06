export const MIN_ACTIVE_GRID_TEAMS = 10;
export const MAX_ACTIVE_GRID_TEAMS = 12;

export const INITIAL_TEAMS = [
  {
    id: 'team_apex',
    name: 'Apex Grand Prix',
    country: 'United Kingdom',
    tier: 'Factory',
    color: '#F5A623',
    valuation: 320_000_000,
    budget: 140_000_000,
    performance: { engine: 94, aero: 92, reliability: 88, chassis: 90 },
    drivers: [
      {
        id: 'd1',
        name: 'Lucas Vance',
        nationality: 'GB',
        skill: 93,
        salary: 22_000_000,
        aggression: 88,
        consistency: 91,
        wetSkill: 90,
        trait: 'Aggressive',
        rivalId: 'd3'
      },
      {
        id: 'd2',
        name: 'Nico Lindqvist',
        nationality: 'SE',
        skill: 86,
        salary: 12_000_000,
        aggression: 72,
        consistency: 87,
        wetSkill: 84,
        trait: 'Calm',
        rivalId: 'd1'
      }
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
    tier: 'Factory',
    color: '#EF4444',
    valuation: 380_000_000,
    budget: 145_000_000,
    performance: { engine: 96, aero: 89, reliability: 84, chassis: 91 },
    drivers: [
      {
        id: 'd3',
        name: 'Matteo Rossi',
        nationality: 'IT',
        skill: 95,
        salary: 28_000_000,
        aggression: 92,
        consistency: 90,
        wetSkill: 88,
        trait: 'Hothead',
        rivalId: 'd1'
      },
      {
        id: 'd4',
        name: 'Carlos Morales',
        nationality: 'ES',
        skill: 89,
        salary: 16_000_000,
        aggression: 79,
        consistency: 89,
        wetSkill: 85,
        trait: 'Tyre Whisperer',
        rivalId: 'd6'
      }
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
    tier: 'Factory',
    color: '#38BDF8',
    valuation: 360_000_000,
    budget: 138_000_000,
    performance: { engine: 91, aero: 95, reliability: 93, chassis: 92 },
    drivers: [
      {
        id: 'd5',
        name: 'Erik Schmidt',
        nationality: 'DE',
        skill: 91,
        salary: 20_000_000,
        aggression: 76,
        consistency: 94,
        wetSkill: 92,
        trait: 'Veteran',
        rivalId: 'd15'
      },
      {
        id: 'd6',
        name: 'Alexander Cole',
        nationality: 'GB',
        skill: 88,
        salary: 14_000_000,
        aggression: 84,
        consistency: 86,
        wetSkill: 89,
        trait: 'Qualifier',
        rivalId: 'd4'
      }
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
    tier: 'Factory',
    color: '#10B981',
    valuation: 140_000_000,
    budget: 85_000_000,
    performance: { engine: 84, aero: 82, reliability: 90, chassis: 83 },
    drivers: [
      {
        id: 'd7',
        name: 'Mikael Hakka',
        nationality: 'FI',
        skill: 85,
        salary: 8_000_000,
        aggression: 68,
        consistency: 90,
        wetSkill: 93,
        trait: 'Rain Master',
        rivalId: 'd13'
      },
      {
        id: 'd8',
        name: 'Jonas Dahl',
        nationality: 'NO',
        skill: 80,
        salary: 4_500_000,
        aggression: 71,
        consistency: 81,
        wetSkill: 85,
        trait: 'Calm',
        rivalId: 'd17'
      }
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
    tier: 'Factory',
    color: '#8B5CF6',
    valuation: 110_000_000,
    budget: 70_000_000,
    performance: { engine: 80, aero: 81, reliability: 79, chassis: 80 },
    drivers: [
      {
        id: 'd9',
        name: 'Chase Hunter',
        nationality: 'US',
        skill: 82,
        salary: 5_000_000,
        aggression: 90,
        consistency: 75,
        wetSkill: 74,
        trait: 'Hothead',
        rivalId: 'd11'
      },
      {
        id: 'd10',
        name: 'Tatsuya Sato',
        nationality: 'JP',
        skill: 79,
        salary: 3_800_000,
        aggression: 85,
        consistency: 77,
        wetSkill: 81,
        trait: 'Aggressive',
        rivalId: 'd14'
      }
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
    tier: 'Factory',
    color: '#EC4899',
    valuation: 95_000_000,
    budget: 62_000_000,
    performance: { engine: 78, aero: 79, reliability: 82, chassis: 77 },
    drivers: [
      {
        id: 'd11',
        name: 'Julien Laurent',
        nationality: 'FR',
        skill: 81,
        salary: 4_200_000,
        aggression: 83,
        consistency: 79,
        wetSkill: 80,
        trait: 'Qualifier',
        rivalId: 'd9'
      },
      {
        id: 'd12',
        name: 'Liam Davies',
        nationality: 'AU',
        skill: 77,
        salary: 3_000_000,
        aggression: 77,
        consistency: 78,
        wetSkill: 76,
        trait: 'Rookie',
        rivalId: 'd19'
      }
    ],
    complianceRating: 96,
    activeLoopholes: [],
    owner: 'Independent Motorsports Ltd',
    isOwnedByPlayer: false,
    forSale: true,
    askingPrice: 90_000_000,
    licenseActive: true
  },
  {
    id: 'team_sakura',
    name: 'Sakura Works Racing',
    country: 'Japan',
    tier: 'Factory',
    color: '#F97316',
    valuation: 240_000_000,
    budget: 122_000_000,
    performance: { engine: 90, aero: 87, reliability: 91, chassis: 88 },
    drivers: [
      {
        id: 'd13',
        name: 'Kenji Takahashi',
        nationality: 'JP',
        skill: 88,
        salary: 14_000_000,
        aggression: 80,
        consistency: 90,
        wetSkill: 89,
        trait: 'Tyre Whisperer',
        rivalId: 'd7'
      },
      {
        id: 'd14',
        name: 'Haruto Sato',
        nationality: 'JP',
        skill: 83,
        salary: 6_500_000,
        aggression: 89,
        consistency: 78,
        wetSkill: 84,
        trait: 'Hothead',
        rivalId: 'd10'
      }
    ],
    complianceRating: 91,
    activeLoopholes: ['Variable Intake Plenum Geometry'],
    owner: 'Sakura Heavy Industries',
    isOwnedByPlayer: false,
    forSale: false,
    askingPrice: 260_000_000,
    licenseActive: true
  },
  {
    id: 'team_valkyrie',
    name: 'Valkyrie Motorsport',
    country: 'Austria',
    tier: 'Factory',
    color: '#14B8A6',
    valuation: 310_000_000,
    budget: 136_000_000,
    performance: { engine: 92, aero: 94, reliability: 87, chassis: 93 },
    drivers: [
      {
        id: 'd15',
        name: 'Lukas Gruber',
        nationality: 'AT',
        skill: 92,
        salary: 21_000_000,
        aggression: 94,
        consistency: 89,
        wetSkill: 91,
        trait: 'Aggressive',
        rivalId: 'd5'
      },
      {
        id: 'd16',
        name: 'Rafael Silva',
        nationality: 'BR',
        skill: 87,
        salary: 11_000_000,
        aggression: 87,
        consistency: 84,
        wetSkill: 88,
        trait: 'Rain Master',
        rivalId: 'd15'
      }
    ],
    complianceRating: 85,
    activeLoopholes: ['Ride-Height Bib Damper Trick'],
    owner: 'Valkyrie Energy Group',
    isOwnedByPlayer: false,
    forSale: false,
    askingPrice: 335_000_000,
    licenseActive: true
  },
  {
    id: 'team_helvetia',
    name: 'Helvetia Sauber GP',
    country: 'Switzerland',
    tier: 'Factory',
    color: '#A855F7',
    valuation: 165_000_000,
    budget: 92_000_000,
    performance: { engine: 85, aero: 84, reliability: 88, chassis: 85 },
    drivers: [
      {
        id: 'd17',
        name: 'Marco Keller',
        nationality: 'CH',
        skill: 84,
        salary: 7_200_000,
        aggression: 70,
        consistency: 88,
        wetSkill: 82,
        trait: 'Calm',
        rivalId: 'd8'
      },
      {
        id: 'd18',
        name: 'Theo Bernard',
        nationality: 'BE',
        skill: 81,
        salary: 4_800_000,
        aggression: 78,
        consistency: 80,
        wetSkill: 86,
        trait: 'Rain Master',
        rivalId: 'd20'
      }
    ],
    complianceRating: 95,
    activeLoopholes: [],
    owner: 'Zurich Precision AG',
    isOwnedByPlayer: false,
    forSale: true,
    askingPrice: 170_000_000,
    licenseActive: true
  },
  {
    id: 'team_meridian',
    name: 'Meridian Pacific Racing',
    country: 'Australia',
    tier: 'Factory',
    color: '#EAB308',
    valuation: 150_000_000,
    budget: 88_000_000,
    performance: { engine: 83, aero: 85, reliability: 86, chassis: 84 },
    drivers: [
      {
        id: 'd19',
        name: 'Jack Harrison',
        nationality: 'AU',
        skill: 85,
        salary: 7_800_000,
        aggression: 86,
        consistency: 83,
        wetSkill: 81,
        trait: 'Qualifier',
        rivalId: 'd12'
      },
      {
        id: 'd20',
        name: 'Ethan Brooks',
        nationality: 'NZ',
        skill: 80,
        salary: 4_100_000,
        aggression: 74,
        consistency: 84,
        wetSkill: 83,
        trait: 'Tyre Whisperer',
        rivalId: 'd18'
      }
    ],
    complianceRating: 93,
    activeLoopholes: [],
    owner: 'Southern Cross Holdings',
    isOwnedByPlayer: false,
    forSale: true,
    askingPrice: 155_000_000,
    licenseActive: true
  },
  {
    id: 'team_garuda',
    name: 'Garuda Nusantara GP',
    country: 'Indonesia',
    tier: 'Privateer',
    color: '#DC2626',
    valuation: 78_000_000,
    budget: 54_000_000,
    performance: { engine: 79, aero: 78, reliability: 81, chassis: 79 },
    drivers: [
      {
        id: 'd21',
        name: 'Arya Pratama',
        nationality: 'ID',
        skill: 82,
        salary: 3_500_000,
        aggression: 84,
        consistency: 82,
        wetSkill: 94,
        trait: 'Rain Master',
        rivalId: 'd28'
      }
    ],
    complianceRating: 94,
    activeLoopholes: [],
    owner: 'Nusantara Motorsport Syndicate',
    isOwnedByPlayer: false,
    forSale: true,
    askingPrice: 75_000_000,
    licenseActive: false
  },
  {
    id: 'team_samba',
    name: 'Carioca Speed Lab',
    country: 'Brazil',
    tier: 'Privateer',
    color: '#22C55E',
    valuation: 72_000_000,
    budget: 50_000_000,
    performance: { engine: 80, aero: 76, reliability: 74, chassis: 78 },
    drivers: [
      {
        id: 'd22',
        name: 'Gabriel Costa',
        nationality: 'BR',
        skill: 81,
        salary: 3_200_000,
        aggression: 95,
        consistency: 71,
        wetSkill: 86,
        trait: 'Hothead',
        rivalId: 'd30'
      }
    ],
    complianceRating: 87,
    activeLoopholes: [],
    owner: 'Rio Racing Ventures',
    isOwnedByPlayer: false,
    forSale: true,
    askingPrice: 70_000_000,
    licenseActive: false
  },
  {
    id: 'team_maple',
    name: 'Maple Leaf Autosport',
    country: 'Canada',
    tier: 'Privateer',
    color: '#FB7185',
    valuation: 82_000_000,
    budget: 58_000_000,
    performance: { engine: 78, aero: 80, reliability: 87, chassis: 79 },
    drivers: [
      {
        id: 'd23',
        name: 'Noah Tremblay',
        nationality: 'CA',
        skill: 79,
        salary: 3_100_000,
        aggression: 65,
        consistency: 89,
        wetSkill: 84,
        trait: 'Calm',
        rivalId: 'd25'
      }
    ],
    complianceRating: 97,
    activeLoopholes: [],
    owner: 'Montreal Track Partners',
    isOwnedByPlayer: false,
    forSale: true,
    askingPrice: 80_000_000,
    licenseActive: false
  },
  {
    id: 'team_desert',
    name: 'Al-Noor Desert GP',
    country: 'United Arab Emirates',
    tier: 'Privateer',
    color: '#FBBF24',
    valuation: 88_000_000,
    budget: 68_000_000,
    performance: { engine: 82, aero: 77, reliability: 76, chassis: 78 },
    drivers: [
      {
        id: 'd24',
        name: 'Tariq Al-Mansoor',
        nationality: 'AE',
        skill: 80,
        salary: 4_000_000,
        aggression: 89,
        consistency: 76,
        wetSkill: 68,
        trait: 'Aggressive',
        rivalId: 'd26'
      }
    ],
    complianceRating: 89,
    activeLoopholes: [],
    owner: 'Oasis Sovereign Racing',
    isOwnedByPlayer: false,
    forSale: true,
    askingPrice: 92_000_000,
    licenseActive: false
  },
  {
    id: 'team_aztec',
    name: 'Azteca Racing Team',
    country: 'Mexico',
    tier: 'Privateer',
    color: '#06B6D4',
    valuation: 74_000_000,
    budget: 52_000_000,
    performance: { engine: 77, aero: 78, reliability: 83, chassis: 77 },
    drivers: [
      {
        id: 'd25',
        name: 'Diego Alvarez',
        nationality: 'MX',
        skill: 79,
        salary: 2_900_000,
        aggression: 73,
        consistency: 85,
        wetSkill: 78,
        trait: 'Tyre Whisperer',
        rivalId: 'd23'
      }
    ],
    complianceRating: 92,
    activeLoopholes: [],
    owner: 'Grupo Veloz Mexico',
    isOwnedByPlayer: false,
    forSale: true,
    askingPrice: 72_000_000,
    licenseActive: false
  },
  {
    id: 'team_iberian',
    name: 'Iberia Corsa',
    country: 'Spain',
    tier: 'Privateer',
    color: '#FB923C',
    valuation: 68_000_000,
    budget: 48_000_000,
    performance: { engine: 76, aero: 77, reliability: 78, chassis: 76 },
    drivers: [
      {
        id: 'd26',
        name: 'Javier Navarro',
        nationality: 'ES',
        skill: 78,
        salary: 2_700_000,
        aggression: 88,
        consistency: 74,
        wetSkill: 79,
        trait: 'Aggressive',
        rivalId: 'd24'
      }
    ],
    complianceRating: 91,
    activeLoopholes: [],
    owner: 'Madrid Competition SL',
    isOwnedByPlayer: false,
    forSale: true,
    askingPrice: 66_000_000,
    licenseActive: false
  },
  {
    id: 'team_alpine_stars',
    name: 'Alpine Star Privateers',
    country: 'France',
    tier: 'Privateer',
    color: '#60A5FA',
    valuation: 60_000_000,
    budget: 44_000_000,
    performance: { engine: 75, aero: 76, reliability: 80, chassis: 75 },
    drivers: [
      {
        id: 'd27',
        name: 'Antoine Moreau',
        nationality: 'FR',
        skill: 76,
        salary: 2_200_000,
        aggression: 82,
        consistency: 70,
        wetSkill: 77,
        trait: 'Rookie',
        rivalId: 'd29'
      }
    ],
    complianceRating: 95,
    activeLoopholes: [],
    owner: 'Lyon Privateer Club',
    isOwnedByPlayer: false,
    forSale: true,
    askingPrice: 58_000_000,
    licenseActive: false
  },
  {
    id: 'team_koreatech',
    name: 'Seoul Horizon Motorsport',
    country: 'South Korea',
    tier: 'Privateer',
    color: '#818CF8',
    valuation: 84_000_000,
    budget: 60_000_000,
    performance: { engine: 81, aero: 79, reliability: 84, chassis: 80 },
    drivers: [
      {
        id: 'd28',
        name: 'Min-Jun Park',
        nationality: 'KR',
        skill: 81,
        salary: 3_600_000,
        aggression: 79,
        consistency: 83,
        wetSkill: 82,
        trait: 'Qualifier',
        rivalId: 'd21'
      }
    ],
    complianceRating: 96,
    activeLoopholes: [],
    owner: 'Han River Mobility',
    isOwnedByPlayer: false,
    forSale: true,
    askingPrice: 82_000_000,
    licenseActive: false
  },
  {
    id: 'team_celtic',
    name: 'Celtic Storm Engineering',
    country: 'Ireland',
    tier: 'Privateer',
    color: '#34D399',
    valuation: 52_000_000,
    budget: 40_000_000,
    performance: { engine: 74, aero: 74, reliability: 73, chassis: 75 },
    drivers: [
      {
        id: 'd29',
        name: "Connor O'Brien",
        nationality: 'IE',
        skill: 76,
        salary: 2_000_000,
        aggression: 96,
        consistency: 68,
        wetSkill: 88,
        trait: 'Hothead',
        rivalId: 'd27'
      }
    ],
    complianceRating: 86,
    activeLoopholes: [],
    owner: 'Dublin Racing Co-op',
    isOwnedByPlayer: false,
    forSale: true,
    askingPrice: 48_000_000,
    licenseActive: false
  },
  {
    id: 'team_pampas',
    name: 'Pampas Motorsport',
    country: 'Argentina',
    tier: 'Privateer',
    color: '#38BDF8',
    valuation: 50_000_000,
    budget: 38_000_000,
    performance: { engine: 73, aero: 75, reliability: 75, chassis: 74 },
    drivers: [
      {
        id: 'd30',
        name: 'Mateo Fernandez',
        nationality: 'AR',
        skill: 75,
        salary: 1_800_000,
        aggression: 86,
        consistency: 69,
        wetSkill: 75,
        trait: 'Rookie',
        rivalId: 'd22'
      }
    ],
    complianceRating: 90,
    activeLoopholes: [],
    owner: 'Buenos Aires Speed Club',
    isOwnedByPlayer: false,
    forSale: true,
    askingPrice: 45_000_000,
    licenseActive: false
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
  },
  {
    id: 'issue_valkyrie_bib',
    teamId: 'team_valkyrie',
    teamName: 'Valkyrie Motorsport',
    title: 'Perangkat Pengatur Tinggi Lantai Kokpit (Front Bib Damper)',
    category: 'Celah Regulasi Teknis',
    severity: 'High',
    discoveredWeek: 3,
    description: 'Tim rival memprotes mekanisme pengatur ground clearance bagian depan mobil Valkyrie Motorsport yang dicurigai dapat disetel ulang secara cepat di antara kualifikasi dan balapan.',
    status: 'investigating',
    fineAmount: 10_000_000,
    reputationImpact: 6,
    resolvedNotes: ''
  },
  {
    id: 'issue_sakura_plenum',
    teamId: 'team_sakura',
    teamName: 'Sakura Works Racing',
    title: 'Anomali Geometri Intake Plenum Mesin',
    category: 'Celah Regulasi Teknis',
    severity: 'Medium',
    discoveredWeek: 4,
    description: 'Pemeriksaan scrutineering menemukan komponen intake Sakura Works berubah karakteristik ekspansinya pada suhu tinggi untuk menambah torsi putaran tengah.',
    status: 'investigating',
    fineAmount: 6_500_000,
    reputationImpact: 4,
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
  engineLayout: 'Open',
  engineAspiration: 'Twin-Turbo',
  engineDisplacementL: 3.0,
  rpmLimit: '15,000 RPM (Standar Kompetisi)',
  fuelFlowLimitKgH: 105,
  fuelType: '100% Sustainable E-Fuel (Zero Net Fossil)',
  ersHybridSystem: 'Standar 160 kW MGU-K',
  exhaustRule: 'Standard Silenced',
  overtakeSystem: 'DRS Konvensional',
  refuelingPermitted: false,
  aeroConcept: 'Ground Effect Venturi (Minim Dirty Air)',
  aeroActiveWings: 'Hanya DRS Belakang (Gap <1.0s)',
  flexiWingToleranceMm: 8,
  aeroTestingHandicap: 'Balanced (ATR Standar)',
  minCarWeightKg: 798,
  activeSuspensionAllowed: false,
  tractionControlAllowed: false,
  manualGearboxRequired: false,
  cockpitManualOverride: false,
  radioCoachingBan: false,
  costCapModel: 'Soft Cost Cap + Luxury Tax (Fleksibel)',
  budgetCapMillions: 135,
  excludeDriverSalaries: true,
  excludeEngineRnD: false,
  balanceOfPerformance: 'Success Ballast (+15kg per Menang)',
  tireSupplierRule: 'Single Supplier (Pirelli-style)',
  mandatoryPitStops: 1,
  pitLaneSpeedLimitKmh: 80,
  trackLimitsPolicy: 'Standard Stewards',
  artificialRainEnabled: false,
  reverseGridSprints: false,
  pointsSystem: 'Top 10 (25-18-15-12-10-8-6-4-2-1)',
  customPointsTable: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1],
  bonusFastestLapPoint: true,
  polePositionBonusPoint: false,
  doublePointsFinale: false,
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
  sessionMode: 'season', // 'season' | 'single' | 'test'
  raceDistancePct: 100,
  calendarPreset: 'classic_10',
  circuitId: 'monza',
  layoutName: 'Grand Prix Circuit (Full)',
  weather: 'Dry',
  totalLaps: 53,
  sprintRace: false
};

export const INITIAL_LIVE_RACE = {
  sessionMode: 'season',
  isRacing: false,
  isFinished: false,
  isPaused: false,
  simSpeed: 1,
  lap: 0,
  totalLaps: 53,
  lapDuration: 74,
  roundNumber: 1,
  seasonNumber: 1,
  safetyCar: 'Green Flag',
  weather: 'Dry',
  weatherMode: 'Dry',
  trackCondition: 'Dry',
  weatherForecast: 'Cerah Stabil',
  rainIntensityPct: 0,
  trackWetnessPct: 0,
  debrisPct: 0,
  debrisSector: null,
  trackGripPct: 86,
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
  rivalries: {},
  dramaHighlights: [],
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
