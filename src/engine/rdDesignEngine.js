/**
 * Pure R&D car design breakdown, FIA allowance calculation, and Grey Area evaluation engine.
 * Standalone module with no store dependencies.
 */

import { evaluateGreyAreaSynergies, getActiveTeamGreyAreaParts } from './greyAreaEngine.js';

export const MIN_DESIGN_LEVEL = 40;
export const MAX_DESIGN_LEVEL = 105;
export const MAX_DOMINANT_STAT = 99;
export const MAX_RD_DURATION_RACES = 5;
export const PRIVATEER_MAX_RD_DELTA = 2;

export const DESIGN_RD_BASE_COST_PER_PT = {
  aero: 2_600_000,
  chassis: 2_600_000,
  reliability: 2_400_000,
  engine: 3_200_000,
  system: 2_500_000,
};

export const PHILOSOPHY_RETOOL_COSTS = {
  airflowMode: 4_500_000,
  sidepodDesign: 5_500_000,
};

export const GREY_AREA_EXCESS_SURCHARGE_PER_PT = 1_800_000;
export const RD_DETUNE_COST_PER_COMPONENT = 1_500_000;
export const RD_DETUNE_MAX_COST = 4_500_000;

export const DURATION_CORRELATION_RATES = {
  1: 0.92,
  2: 0.85,
  3: 0.78,
  4: 0.7,
  5: 0.62,
};

const VALID_DEPARTMENTS = new Set(['aero', 'chassis', 'engine', 'reliability', 'system']);
const DEPT_DISPLAY_NAMES = {
  aero: 'Aero',
  chassis: 'Sasis',
  engine: 'Mesin',
  reliability: 'Reliabilitas',
  system: 'Sistem ECU',
};

export const AIRFLOW_MODES = {
  inwash: {
    id: 'inwash',
    label: 'Inwash (Aliran Dalam)',
    desc: 'Mengarahkan aliran udara ke dalam bodi dan lantai. Stabil, minim dirty air, serta lebih ramah batas regulasi FIA.',
    dirtyAirFactor: 0.85,
    downforceMultiplier: 0.99,
    legalityOffset: 2,
  },
  outwash: {
    id: 'outwash',
    label: 'Outwash (Aliran Keluar)',
    desc: 'Mendorong udara kotor keluar roda depan demi puncak downforce lebih tinggi, tetapi lebih ketat diawasi scrutineering.',
    dirtyAirFactor: 1.25,
    downforceMultiplier: 1.02,
    legalityOffset: 0,
  },
};

export const SIDEPOD_DESIGNS = {
  downwash: {
    id: 'downwash',
    label: 'Downwash (All-Rounder)',
    desc: 'Aliran menurun seimbang menuju beam wing dan diffuser. Stabil di berbagai karakter sirkuit tanpa penalti kepatuhan.',
    aeroBonus: 0,
    chassisBonus: 0,
    coolingDelta: 0,
    dragDelta: 0,
    legalityOffset: 0,
  },
  inwash_bathtub: {
    id: 'inwash_bathtub',
    label: 'Inwash Bathtub (Traksi & Pendinginan)',
    desc: 'Saluran cekung bagian atas menjaga efisiensi pendinginan mesin dan traksi sasis, sedikit mengorbankan drag lurus.',
    aeroBonus: -1,
    chassisBonus: 1,
    coolingDelta: 4,
    dragDelta: 1,
    legalityOffset: 1,
  },
  zeropod: {
    id: 'zeropod',
    label: 'Zeropod (Ultra-Low Drag)',
    desc: 'Bodi ultra-ramping memaksimalkan efisiensi aero di trek lurus, namun pendinginan sempit dan rentan batas legalitas.',
    aeroBonus: 2,
    chassisBonus: 0,
    coolingDelta: -4,
    dragDelta: -3,
    legalityOffset: 0,
  },
  aggressive_undercut: {
    id: 'aggressive_undercut',
    label: 'Aggressive Undercut (Floor Seal)',
    desc: 'Celah bawah sidepod ekstrem menyegel lantai mobil untuk grip tikungan cepat, dengan tuntutan pengemasan ketat.',
    aeroBonus: 1,
    chassisBonus: 2,
    coolingDelta: -2,
    dragDelta: 0,
    legalityOffset: 0,
  },
};

export const AERO_FRONT_WING_PARTS = {
  low_drag: {
    id: 'low_drag',
    label: 'Low-Drag (Slim Nose Flap)',
    shortLabel: 'Low-Drag',
    desc: 'Profil sayap depan landai meminimalkan hambatan udara depan untuk top speed lurusan maksimal, namun gigitan masuk tikungan lebih halus.',
    targetAngleDelta: -5,
    aeroDelta: -1,
    straightDelta: 2,
    responseDelta: -1,
    legalityOffset: 1,
    retoolCost: 2_200_000,
  },
  flow_optimization: {
    id: 'flow_optimization',
    label: 'Flow-Optimization (Outwash Endplate)',
    shortLabel: 'Flow-Opt',
    desc: 'Geometri endplate & slot terkalibrasi mengarahkan aliran udara bersih ke lantai Venturi dan sidepod tanpa mengorbankan drag.',
    targetAngleDelta: 0,
    aeroDelta: 0,
    straightDelta: 1,
    responseDelta: 1,
    legalityOffset: 0,
    retoolCost: 2_600_000,
  },
  high_downforce: {
    id: 'high_downforce',
    label: 'High-Downforce (Multi-Cascade)',
    shortLabel: 'High-DF',
    desc: 'Elemen flap depan bertingkat & agresif menciptakan grip turn-in tajam di tikungan cepat maupun lambat, dengan drag lurusan lebih tinggi.',
    targetAngleDelta: 5,
    aeroDelta: 2,
    straightDelta: -2,
    responseDelta: 2,
    legalityOffset: 0,
    retoolCost: 3_400_000,
  },
};

export const AERO_REAR_WING_PARTS = {
  low_drag: {
    id: 'low_drag',
    label: 'Low-Drag (Spoon / Monza Spec)',
    shortLabel: 'Low-Drag',
    desc: 'Mainplane tipis bersudut landai memangkas drag trek lurus secara drastis untuk sirkuit berkecepatan tinggi.',
    targetAngleDelta: -6,
    aeroDelta: -1,
    straightDelta: 3,
    responseDelta: -1,
    legalityOffset: 1,
    retoolCost: 2_400_000,
  },
  flow_optimization: {
    id: 'flow_optimization',
    label: 'Flow-Optimization (Vortex-Clean)',
    shortLabel: 'Flow-Opt',
    desc: 'Profil sayap belakang efisien menjaga keseimbangan antara traksi keluar tikungan, stabilitas beam wing, dan kecepatan puncak.',
    targetAngleDelta: 0,
    aeroDelta: 0,
    straightDelta: 1,
    responseDelta: 1,
    legalityOffset: 0,
    retoolCost: 2_800_000,
  },
  high_downforce: {
    id: 'high_downforce',
    label: 'High-Downforce (Deep Spoon)',
    shortLabel: 'High-DF',
    desc: 'Sayap belakang dalam bersudut curam memaksimalkan cengkeraman traksi dan stabilitas pengereman di sirkuit teknis, dengan penalti drag.',
    targetAngleDelta: 6,
    aeroDelta: 2,
    straightDelta: -2,
    responseDelta: 1,
    legalityOffset: 0,
    retoolCost: 3_600_000,
  },
};

export const AERO_VENTURI_PARTS = {
  high_clearance_floor: {
    id: 'high_clearance_floor',
    label: 'High-Clearance Floor (Konservatif)',
    shortLabel: 'High Clearance',
    desc: 'Terowongan Venturi lebih dangkal dengan jarak lantai aman. Bebas porpoising & tangguh melibas kerb di sirkuit bergelombang, namun puncak downforce lantai sedikit berkurang.',
    aeroDelta: -1,
    straightDelta: -1,
    porpoisingDelta: -12,
    kerbTolerance: 'Tinggi',
    weightDeltaKg: 0,
    legalityOffset: 1,
    retoolCost: 2_500_000,
  },
  balanced_venturi: {
    id: 'balanced_venturi',
    label: 'Balanced Ground Effect',
    shortLabel: 'Balanced Venturi',
    desc: 'Profil terowongan lantai seimbang antara tarikan ground effect tikungan cepat dan kestabilan plank terhadap gundukan aspal.',
    aeroDelta: 0,
    straightDelta: 0,
    porpoisingDelta: 0,
    kerbTolerance: 'Normal',
    weightDeltaKg: 0,
    legalityOffset: 0,
    retoolCost: 2_500_000,
  },
  aggressive_venturi: {
    id: 'aggressive_venturi',
    label: 'Deep Venturi / Low-Ride',
    shortLabel: 'Deep Venturi',
    desc: 'Kanal hisap Venturi dalam berprofil agresif menghasilkan downforce ground effect masif dengan drag minim, namun rentan porpoising dan benturan lantai di sirkuit bergelombang.',
    aeroDelta: 2,
    straightDelta: 1,
    porpoisingDelta: 18,
    kerbTolerance: 'Rentan',
    weightDeltaKg: 0.5,
    legalityOffset: 0,
    retoolCost: 4_500_000,
  },
};

export const MACARENA_ROTATION_DIRS = {
  cw: { id: 'cw', label: 'Putar Atas (CW)', shortLabel: 'Atas (CW)' },
  ccw: { id: 'ccw', label: 'Putar Bawah (CCW)', shortLabel: 'Bawah (CCW)' },
};

export const AERO_ACTIVE_MODE_PARTS = {
  conservative_flap: {
    id: 'conservative_flap',
    label: 'Compact Slot Opening (Grip Bias)',
    shortLabel: 'Compact Slot',
    desc: 'Bukaan flap terukur menjaga kestabilan aliran belakang dan transisi pengereman, namun keuntungan top speed lebih moderat.',
    aeroDelta: 1,
    straightDelta: -1,
    responseDelta: 1,
    vortexIntensity: 0.35,
    flapOpenDeltaDeg: -4,
    legalityOffset: 1,
    retoolCost: 2_000_000,
  },
  balanced_flap: {
    id: 'balanced_flap',
    label: 'Standard Balanced Transition',
    shortLabel: 'Balanced Active',
    desc: 'Kalibrasi bukaan elemen atas seimbang antara pengurangan drag lurusan dan kestabilan penyatuan ulang aliran udara saat flap menutup.',
    aeroDelta: 0,
    straightDelta: 0,
    responseDelta: 0,
    vortexIntensity: 0.65,
    flapOpenDeltaDeg: -10,
    legalityOffset: 0,
    retoolCost: 2_200_000,
  },
  aggressive_flap: {
    id: 'aggressive_flap',
    label: 'Extreme Stall Slot (Top Speed Bias)',
    shortLabel: 'Extreme Stall',
    desc: 'Bukaan slot lebar melepaskan drag maksimum di trek lurus (kecepatan puncak melejit), dengan risiko pusaran vortex besar dan sensitivitas pengereman.',
    aeroDelta: -1,
    straightDelta: 3,
    responseDelta: -1,
    vortexIntensity: 0.92,
    flapOpenDeltaDeg: -17,
    legalityOffset: 0,
    retoolCost: 3_800_000,
  },
  macarena_wing: {
    id: 'macarena_wing',
    label: 'Macarena Wing (180° Flip Flap)',
    shortLabel: 'Macarena Wing',
    desc: 'Mekanisme engsel rotasi 180° membalik flap sayap belakang hingga terbalik di lurusan untuk memutus drag secara radikal, dengan bobot aktuator ekstra dan sensitivitas pengereman tinggi.',
    aeroDelta: -1,
    straightDelta: 4,
    responseDelta: -2,
    vortexIntensity: 0.96,
    flapOpenDeltaDeg: -24,
    legalityOffset: 0,
    retoolCost: 5_200_000,
  },
};

export function getActiveAeroRegulationMode(regulations = {}) {
  const activeWings = String(regulations.aeroActiveWings || '');
  const overtakeSystem = String(regulations.overtakeSystem || '');
  if (activeWings.includes('Active') || overtakeSystem.includes('Active Aero')) {
    return 'active_aero';
  }
  if (activeWings.includes('Dilarang') || activeWings.includes('Statis')) {
    return 'disabled';
  }
  if (activeWings.includes('DRS') || overtakeSystem.includes('DRS')) {
    return 'drs';
  }
  return 'disabled';
}

export function getAeroActiveModeCatalog(regulations = {}) {
  const mode = getActiveAeroRegulationMode(regulations);
  const copyByMode = {
    drs: {
      conservative_flap: {
        label: 'Compact DRS Slot',
        shortLabel: 'Compact DRS',
        desc: 'Celah bukaan DRS ringkas meminimalkan gangguan stall di tikungan cepat, namun tambahan kecepatan menyalip lebih halus.',
      },
      balanced_flap: {
        label: 'Standard FIA DRS Opening',
        shortLabel: 'Standard DRS',
        desc: 'Bukaan DRS belakang standar (gap <1.0s) dengan keseimbangan drag reduction di lurusan dan re-attachment cepat saat mengerem.',
      },
      aggressive_flap: {
        label: 'Max-Gap DRS Stall',
        shortLabel: 'Max-Gap DRS',
        desc: 'Desain endplate & engsel DRS bukaan ekstrem untuk top speed agresif di zona DRS, memicu vortex ujung sayap yang tinggi.',
      },
      macarena_wing: {
        label: 'Macarena Wing (180° DRS Flip)',
        shortLabel: 'Macarena Wing',
        desc: 'Engsel tengah memutar flap belakang 180° penuh di zona DRS untuk memangkas drag secara radikal; arah putar (CW/CCW) bisa dipilih.',
      },
    },
    active_aero: {
      conservative_flap: {
        label: 'Z-Mode Cornering Bias',
        shortLabel: 'Z-Mode Bias',
        desc: 'Prioritas transisi aktif menuju mode high-downforce tikungan (Z-Mode) dengan stabilitas puncak saat pengereman keras.',
      },
      balanced_flap: {
        label: 'Balanced X-Z Transition',
        shortLabel: 'Balanced X-Z',
        desc: 'Perpindahan sinkron antara sayap depan & belakang di lurusan (X-Mode) dan tikungan (Z-Mode) secara seimbang.',
      },
      aggressive_flap: {
        label: 'X-Mode Ultra-Low Drag',
        shortLabel: 'X-Mode Drag',
        desc: 'Mengutamakan penataan sudut mendatar ekstrem di trek lurus (X-Mode) demi kecepatan puncak masif dengan konsekuensi vortex lebih kuat.',
      },
      macarena_wing: {
        label: 'Macarena Wing (180° Active Flip)',
        shortLabel: 'Macarena Wing',
        desc: 'Mekanisme Active Aero membalik flap belakang 180° penuh saat X-Mode untuk top speed maksimum; arah rotasi (CW/CCW) dapat disesuaikan.',
      },
    },
    disabled: {
      conservative_flap: {
        label: 'Sayap Statis — Terkunci Regulasi',
        shortLabel: 'Sayap Statis',
        desc: 'Elemen sayap terkunci permanen oleh regulasi FIA. Perubahan profil flap aktif dinonaktifkan.',
      },
      balanced_flap: {
        label: 'Sayap Statis — Terkunci Regulasi',
        shortLabel: 'Sayap Statis',
        desc: 'Elemen sayap terkunci permanen oleh regulasi FIA. Perubahan profil flap aktif dinonaktifkan.',
      },
      aggressive_flap: {
        label: 'Sayap Statis — Terkunci Regulasi',
        shortLabel: 'Sayap Statis',
        desc: 'Elemen sayap terkunci permanen oleh regulasi FIA. Perubahan profil flap aktif dinonaktifkan.',
      },
      macarena_wing: {
        label: 'Sayap Statis — Terkunci Regulasi',
        shortLabel: 'Sayap Statis',
        desc: 'Elemen sayap terkunci permanen oleh regulasi FIA. Perubahan profil flap aktif dinonaktifkan.',
      },
    },
  };
  const overrides = copyByMode[mode] || copyByMode.disabled;
  return Object.fromEntries(
    Object.entries(AERO_ACTIVE_MODE_PARTS).map(([id, part]) => [
      id,
      {
        ...part,
        ...(overrides[id] || {}),
      },
    ])
  );
}

export const ENGINE_INTAKE_PARTS = {
  stage1: {
    id: 'stage1',
    label: 'Stage 1 (Compact Stock)',
    shortLabel: 'Stage 1',
    desc: 'Plenum ringkas paling ringan dengan respon gas cepat, namun suplai udara RPM atas terbatas.',
    hpDelta: -8,
    weightDeltaKg: -1.2,
    responseDelta: 2,
    straightDelta: -2,
    tempDeltaC: -1.0,
    engineDelta: -1,
    legalityOffset: 1,
    retoolCost: 1_800_000,
  },
  stage2: {
    id: 'stage2',
    label: 'Stage 2 (Mid-Range Plenum)',
    shortLabel: 'Stage 2',
    desc: 'Kapasitas plenum seimbang antara respon keluar tikungan dan tenaga trek lurus.',
    hpDelta: 0,
    weightDeltaKg: 0,
    responseDelta: 0,
    straightDelta: 0,
    tempDeltaC: 0,
    engineDelta: 0,
    legalityOffset: 0,
    retoolCost: 2_500_000,
  },
  stage3: {
    id: 'stage3',
    label: 'Stage 3 (High-Flow Carbon)',
    shortLabel: 'Stage 3',
    desc: 'Intake karbon bervolume besar untuk tenaga puncak dan tarikan lurusan, dengan bobot & jeda respon lebih tinggi.',
    hpDelta: 18,
    weightDeltaKg: 1.5,
    responseDelta: -1,
    straightDelta: 3,
    tempDeltaC: 1.2,
    engineDelta: 2,
    legalityOffset: 0,
    retoolCost: 4_000_000,
  },
};

export const ENGINE_COMBUSTION_PARTS = {
  overstroke: {
    id: 'overstroke',
    label: 'Overstroke (Long Stroke)',
    shortLabel: 'Overstroke',
    desc: 'Langkah piston panjang memaksimalkan torsi bawah & akselerasi keluar tikungan lambat dengan suhu dingin.',
    hpDelta: -12,
    weightDeltaKg: -0.3,
    responseDelta: 3,
    straightDelta: -2,
    tempDeltaC: -1.2,
    engineDelta: -1,
    legalityOffset: 1,
    retoolCost: 3_000_000,
  },
  square: {
    id: 'square',
    label: 'Square (Balanced 1:1)',
    shortLabel: 'Square',
    desc: 'Rasio bore & stroke seimbang 1:1 untuk fleksibilitas torsi menengah maupun top speed.',
    hpDelta: 0,
    weightDeltaKg: 0,
    responseDelta: 0,
    straightDelta: 0,
    tempDeltaC: 0,
    engineDelta: 0,
    legalityOffset: 0,
    retoolCost: 3_000_000,
  },
  overbore: {
    id: 'overbore',
    label: 'Overbore (High-RPM)',
    shortLabel: 'Overbore',
    desc: 'Diameter silinder lebar untuk putaran mesin tinggi & kecepatan puncak lurusan, mengorbankan torsi bawah dan suhu.',
    hpDelta: 16,
    weightDeltaKg: 0.8,
    responseDelta: -2,
    straightDelta: 3,
    tempDeltaC: 1.8,
    engineDelta: 2,
    legalityOffset: 0,
    retoolCost: 3_800_000,
  },
};

export const ENGINE_TURBO_PARTS = {
  short_turbo: {
    id: 'short_turbo',
    label: 'Short Turbo',
    shortLabel: 'Short Turbo',
    desc: 'Turbin paling ringan dengan spool instan di tikungan sempit; tekanan boost atas terbatas.',
    hpDelta: -14,
    weightDeltaKg: -1.4,
    responseDelta: 3,
    straightDelta: -2,
    tempDeltaC: -1.2,
    engineDelta: -1,
    legalityOffset: 1,
    retoolCost: 2_800_000,
  },
  small_turbo: {
    id: 'small_turbo',
    label: 'Small Turbo',
    shortLabel: 'Small Turbo',
    desc: 'Kompresor kompak yang ringan dan responsif dengan boost menengah yang stabil.',
    hpDelta: 0,
    weightDeltaKg: -0.6,
    responseDelta: 1,
    straightDelta: 0,
    tempDeltaC: 0,
    engineDelta: 0,
    legalityOffset: 0,
    retoolCost: 3_200_000,
  },
  wide_short_turbo: {
    id: 'wide_short_turbo',
    label: 'Wide Short Turbo',
    shortLabel: 'Wide Short Turbo',
    desc: 'Kompresor lebar berpipa pendek: mempertahankan respon gesit sekaligus mendongkrak tenaga trek lurus.',
    hpDelta: 10,
    weightDeltaKg: 0.9,
    responseDelta: 1,
    straightDelta: 2,
    tempDeltaC: 1.0,
    engineDelta: 1,
    legalityOffset: 0,
    retoolCost: 4_200_000,
  },
  wide_long_turbo: {
    id: 'wide_long_turbo',
    label: 'Wide Long Turbo',
    shortLabel: 'Wide Long Turbo',
    desc: 'Turbo besar berpipa panjang untuk tenaga puncak & top speed maksimal, namun berat, lag, dan panas.',
    hpDelta: 24,
    weightDeltaKg: 2.2,
    responseDelta: -2,
    straightDelta: 4,
    tempDeltaC: 2.5,
    engineDelta: 3,
    legalityOffset: 0,
    retoolCost: 5_400_000,
  },
};

export const ENGINE_EXHAUST_PARTS = {
  short_log: {
    id: 'short_log',
    label: 'Short / Log',
    shortLabel: 'Short / Log',
    desc: 'Header pendek paling ringan dengan respon bawah cepat, namun aliran gas buang atas terbatas & lebih panas.',
    hpDelta: -8,
    weightDeltaKg: -1.8,
    responseDelta: 2,
    straightDelta: -1,
    tempDeltaC: 1.2,
    aeroDelta: 0,
    engineDelta: -1,
    legalityOffset: 1,
    retoolCost: 2_000_000,
  },
  equal_length: {
    id: 'equal_length',
    label: 'Equal-Length',
    shortLabel: 'Equal-Length',
    desc: 'Pipa sama panjang yang menjaga aliran buang seimbang dan mendinginkan ruang mesin secara efektif.',
    hpDelta: 8,
    weightDeltaKg: 0,
    responseDelta: 0,
    straightDelta: 1,
    tempDeltaC: -0.8,
    aeroDelta: 0,
    engineDelta: 0,
    legalityOffset: 0,
    retoolCost: 3_000_000,
  },
  aero_routed: {
    id: 'aero_routed',
    label: 'Aero-Routed (Inconel)',
    shortLabel: 'Aero-Routed',
    desc: 'Rute buang rapat berlapis Inconel ringan yang membantu efisiensi aero belakang dan kecepatan lurus.',
    hpDelta: 12,
    weightDeltaKg: -0.8,
    responseDelta: 0,
    straightDelta: 2,
    tempDeltaC: 0.8,
    aeroDelta: 1,
    engineDelta: 1,
    legalityOffset: 0,
    retoolCost: 4_400_000,
  },
};

export const ENGINE_CONFIG_PARTS = {
  i6: {
    id: 'i6',
    label: 'Inline-6 (I6)',
    shortLabel: 'I6',
    desc: 'Konfigurasi 6 silinder segaris yang lebih ringan, responsif, dan lebih dingin; tenaga puncak sedikit di bawah V8.',
    hpDelta: -6,
    weightDeltaKg: -1.5,
    responseDelta: 2,
    straightDelta: -1,
    tempDeltaC: -1.0,
    engineDelta: 0,
    legalityOffset: 0,
    retoolCost: 3_500_000,
  },
  v6: {
    id: 'v6',
    label: 'V6 Compact',
    shortLabel: 'V6',
    desc: 'Arsitektur V6 kompak seimbang untuk pengemasan aero dan efisiensi termal di berbagai karakter sirkuit.',
    hpDelta: 0,
    weightDeltaKg: 0,
    responseDelta: 0,
    straightDelta: 0,
    tempDeltaC: 0,
    engineDelta: 0,
    legalityOffset: 0,
    retoolCost: 3_500_000,
  },
  v8: {
    id: 'v8',
    label: 'V8 High-Output',
    shortLabel: 'V8',
    desc: 'Delapan silinder bertenaga besar untuk kecepatan puncak trek lurus, dengan bobot & suhu kerja lebih tinggi.',
    hpDelta: 18,
    weightDeltaKg: 2.2,
    responseDelta: -1,
    straightDelta: 3,
    tempDeltaC: 1.6,
    engineDelta: 2,
    legalityOffset: 0,
    retoolCost: 5_000_000,
  },
};

export const ENGINE_TURBO_COUNT_PARTS = {
  na: {
    id: 'na',
    label: '0 Turbo (Naturally Aspirated)',
    shortLabel: '0 Turbo (NA)',
    desc: 'Tanpa turbocharger: sangat ringan, respon gas instan, dan suhu kerja lebih dingin.',
    hpDelta: -16,
    weightDeltaKg: -2.0,
    responseDelta: 3,
    straightDelta: -2,
    tempDeltaC: -1.5,
    engineDelta: -1,
    legalityOffset: 0,
    retoolCost: 2_800_000,
  },
  single: {
    id: 'single',
    label: '1 Turbo (Single Turbo)',
    shortLabel: '1 Turbo',
    desc: 'Satu turbocharger seimbang antara respon keluar tikungan, bobot, dan dorongan lurusan.',
    hpDelta: 0,
    weightDeltaKg: 0,
    responseDelta: 0,
    straightDelta: 0,
    tempDeltaC: 0,
    engineDelta: 0,
    legalityOffset: 0,
    retoolCost: 3_200_000,
  },
  twin: {
    id: 'twin',
    label: '2 Turbo (Twin-Turbo)',
    shortLabel: '2 Turbo',
    desc: 'Dua turbocharger paralel untuk semburan tenaga & top speed maksimal dengan konsekuensi bobot dan panas.',
    hpDelta: 16,
    weightDeltaKg: 1.8,
    responseDelta: -1,
    straightDelta: 3,
    tempDeltaC: 1.8,
    engineDelta: 1,
    legalityOffset: 0,
    retoolCost: 4_800_000,
  },
};

export const ENGINE_VOLUME_PARTS = {
  v16: {
    id: 'v16',
    label: '1.6L (Compact Race)',
    shortLabel: '1.6L',
    desc: 'Kapasitas ringkas: paling ringan, suhu dingin, dan respon keluar tikungan cepat; tenaga puncak lebih rendah.',
    hpDelta: -18,
    weightDeltaKg: -3.0,
    responseDelta: 3,
    straightDelta: -2,
    tempDeltaC: -1.8,
    engineDelta: -1,
    legalityOffset: 0,
    retoolCost: 3_200_000,
  },
  v24: {
    id: 'v24',
    label: '2.4L (Mid-Capacity Balanced)',
    shortLabel: '2.4L',
    desc: 'Kapasitas menengah seimbang antara tenaga, bobot unit daya, respon gas, dan stabilitas termal.',
    hpDelta: 0,
    weightDeltaKg: 0,
    responseDelta: 0,
    straightDelta: 0,
    tempDeltaC: 0,
    engineDelta: 0,
    legalityOffset: 0,
    retoolCost: 3_500_000,
  },
  v30: {
    id: 'v30',
    label: '3.0L (High-Capacity)',
    shortLabel: '3.0L',
    desc: 'Kapasitas besar untuk tenaga puncak & tarikan lurusan lebih kuat dengan kenaikan bobot & suhu moderat.',
    hpDelta: 16,
    weightDeltaKg: 2.4,
    responseDelta: -1,
    straightDelta: 2,
    tempDeltaC: 1.4,
    engineDelta: 1,
    legalityOffset: 0,
    retoolCost: 4_200_000,
  },
  v40: {
    id: 'v40',
    label: '4.0L (Big-Block Max Output)',
    shortLabel: '4.0L',
    desc: 'Kapasitas ekstrem berdaya maksimal di trek lurus; paling berat, respon lebih lambat, dan suhu kerja paling tinggi.',
    hpDelta: 32,
    weightDeltaKg: 5.0,
    responseDelta: -2,
    straightDelta: 4,
    tempDeltaC: 2.8,
    engineDelta: 2,
    legalityOffset: 0,
    retoolCost: 5_200_000,
  },
};

export const ENGINE_STANDARD_PRESETS = {
  balanced: {
    id: 'balanced',
    label: 'Balanced / All-Rounder',
    shortLabel: 'Balanced',
    badgeTone: 'info',
    tagline: 'Ideal untuk mayoritas kalender balap.',
    desc: 'Paket seimbang antara top speed, respon keluar tikungan, bobot unit daya, dan stabilitas suhu kerja.',
    parts: {
      intakeType: 'stage2',
      combustionType: 'square',
      turboType: 'small_turbo',
      exhaustType: 'equal_length',
    },
    openFormulaTurboCount: 'single',
  },
  high_power: {
    id: 'high_power',
    label: 'High-Power / Straight-Line Spec',
    shortLabel: 'High-Power',
    badgeTone: 'warning',
    tagline: 'Ideal untuk sirkuit cepat & trek lurus panjang.',
    desc: 'Memaksimalkan tenaga puncak (HP) dan tarikan lurusan dengan konsekuensi bobot serta suhu kerja lebih tinggi.',
    parts: {
      intakeType: 'stage3',
      combustionType: 'overbore',
      turboType: 'wide_long_turbo',
      exhaustType: 'aero_routed',
    },
    openFormulaTurboCount: 'twin',
  },
  torque_agility: {
    id: 'torque_agility',
    label: 'Torque & Agility Spec',
    shortLabel: 'Torque & Agility',
    badgeTone: 'purple',
    tagline: 'Ideal untuk sirkuit teknis & tikungan lambat.',
    desc: 'Memprioritaskan torsi bawah, respon gas cepat, bobot ringan, dan suhu kerja lebih dingin.',
    parts: {
      intakeType: 'stage1',
      combustionType: 'overstroke',
      turboType: 'short_turbo',
      exhaustType: 'short_log',
    },
    openFormulaTurboCount: 'single',
  },
  cooling_reliability: {
    id: 'cooling_reliability',
    label: 'Cooling & Reliability Spec',
    shortLabel: 'Cooling & Rel.',
    badgeTone: 'success',
    tagline: 'Ideal untuk cuaca panas & menjaga margin legalitas.',
    desc: 'Menekan suhu kerja mesin serendah mungkin sekaligus memberi margin keamanan ekstra terhadap batas regulasi.',
    parts: {
      intakeType: 'stage1',
      combustionType: 'overstroke',
      turboType: 'short_turbo',
      exhaustType: 'equal_length',
    },
    openFormulaTurboCount: 'na',
  },
};

export const RD_STANDARD_PRESETS_BY_DEPT = {
  engine: ENGINE_STANDARD_PRESETS,
  aero: null,
  chassis: null,
  system: null,
  reliability: null,
};

export function getStandardPresetsForDept(department) {
  return RD_STANDARD_PRESETS_BY_DEPT[department] || null;
}

export function supportsStandardRdMode(department) {
  const presets = getStandardPresetsForDept(department);
  return Boolean(presets && Object.keys(presets).length > 0);
}

export function applyEngineStandardPreset(engineDesign = {}, presetId, regulations = {}) {
  const preset = ENGINE_STANDARD_PRESETS[presetId];
  if (!preset) return { ...engineDesign };

  const isOpenFormula = isOpenEngineFormulaByRegulations(regulations);
  const nextTurboCount = isOpenFormula ? preset.openFormulaTurboCount : engineDesign.turboCount;
  const effectiveTurbo =
    isTurboAllowedByRegulations(regulations) && !(isOpenFormula && nextTurboCount === 'na');

  return {
    ...engineDesign,
    engineConfig: engineDesign.engineConfig,
    engineVolume: engineDesign.engineVolume,
    turboCount: nextTurboCount,
    intakeType: preset.parts.intakeType,
    combustionType: preset.parts.combustionType,
    turboType: effectiveTurbo ? preset.parts.turboType : engineDesign.turboType,
    exhaustType: preset.parts.exhaustType,
  };
}

export function detectEngineStandardPreset(engineDesign = {}, regulations = {}) {
  if (!engineDesign || typeof engineDesign !== 'object') return null;

  const isOpenFormula = isOpenEngineFormulaByRegulations(regulations);
  const effectiveTurbo =
    isTurboAllowedByRegulations(regulations) && !(isOpenFormula && engineDesign.turboCount === 'na');

  for (const preset of Object.values(ENGINE_STANDARD_PRESETS)) {
    if (engineDesign.intakeType !== preset.parts.intakeType) continue;
    if (engineDesign.combustionType !== preset.parts.combustionType) continue;
    if (engineDesign.exhaustType !== preset.parts.exhaustType) continue;
    if (isOpenFormula && engineDesign.turboCount !== preset.openFormulaTurboCount) continue;
    if (effectiveTurbo && engineDesign.turboType !== preset.parts.turboType) continue;
    return preset.id;
  }

  return null;
}

export const RELIABILITY_COOLING_PARTS = {
  compact: {
    id: 'compact',
    label: 'Compact / Slim Cooling',
    shortLabel: 'Compact Cooling',
    desc: 'Radiator ringkas & bobot ringan yang membantu sidepod ramping (aero), namun cepat overheat di sirkuit panas.',
    weightDeltaKg: -1.3,
    aeroDelta: 1,
    straightDelta: 1,
    coolingMarginDelta: -4,
    tempDeltaC: 1.8,
    reliabilityDelta: -2,
    mechDnfDelta: 0.05,
    legalityOffset: 0,
    retoolCost: 2_200_000,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced Cooling',
    shortLabel: 'Balanced Cooling',
    desc: 'Kapasitas radiator & intercooler standar untuk mayoritas balapan tanpa mengorbankan bobot atau drag.',
    weightDeltaKg: 0,
    aeroDelta: 0,
    straightDelta: 0,
    coolingMarginDelta: 0,
    tempDeltaC: 0,
    reliabilityDelta: 0,
    mechDnfDelta: 0,
    legalityOffset: 0,
    retoolCost: 2_400_000,
  },
  heavy_duty: {
    id: 'heavy_duty',
    label: 'High-Capacity / Heavy Duty',
    shortLabel: 'Heavy-Duty Cooling',
    desc: 'Mencegah overheat saat memakai spek Overbore atau Wide Long Turbo, namun bobot & hambatan udara sedikit naik.',
    weightDeltaKg: 1.8,
    aeroDelta: -1,
    straightDelta: -1,
    coolingMarginDelta: 6,
    tempDeltaC: -2.4,
    reliabilityDelta: 3,
    mechDnfDelta: -0.08,
    legalityOffset: 1,
    retoolCost: 3_600_000,
  },
};

export const RELIABILITY_OIL_PARTS = {
  low_drag: {
    id: 'low_drag',
    label: 'Low-Drag / Low-Viscosity Oil Pump',
    shortLabel: 'Low-Drag Oil Pump',
    desc: 'Hambatan mekanis kecil sehingga tenaga mesin naik, namun lapisan pelindung tipis pada suhu & RPM ekstrem.',
    hpDelta: 10,
    weightDeltaKg: -0.3,
    responseDelta: 1,
    straightDelta: 1,
    tempDeltaC: 0.8,
    reliabilityDelta: -2,
    mechDnfDelta: 0.06,
    highGProtection: 'Tipis',
    legalityOffset: 0,
    retoolCost: 2_600_000,
  },
  standard_scavenge: {
    id: 'standard_scavenge',
    label: 'Standard Multi-Stage Scavenge Pump',
    shortLabel: 'Standard Scavenge',
    desc: 'Sirkulasi oli multi-tahap yang seimbang untuk kondisi balap normal.',
    hpDelta: 0,
    weightDeltaKg: 0,
    responseDelta: 0,
    straightDelta: 0,
    tempDeltaC: 0,
    reliabilityDelta: 0,
    mechDnfDelta: 0,
    highGProtection: 'Normal',
    legalityOffset: 0,
    retoolCost: 2_600_000,
  },
  high_pressure: {
    id: 'high_pressure',
    label: 'High-Pressure Anti-G Oil System',
    shortLabel: 'High-Pressure Anti-G',
    desc: 'Menjaga tekanan oli tetap stabil di tikungan high-G ekstrem (anti oil starvation), namun beban pompa sedikit memakan tenaga.',
    hpDelta: -8,
    weightDeltaKg: 0.6,
    responseDelta: 0,
    straightDelta: -1,
    tempDeltaC: -0.6,
    reliabilityDelta: 3,
    mechDnfDelta: -0.09,
    highGProtection: 'Maksimal',
    legalityOffset: 0,
    retoolCost: 3_800_000,
  },
};

export const RELIABILITY_FORGING_PARTS = {
  lightweight_race: {
    id: 'lightweight_race',
    label: 'Lightweight Race Spec',
    shortLabel: 'Lightweight Race',
    desc: 'Piston & conrod ringan untuk akselerasi putaran cepat, namun toleransi umur pakai lebih pendek.',
    hpDelta: 6,
    weightDeltaKg: -0.8,
    responseDelta: 2,
    straightDelta: 0,
    tempDeltaC: 0.7,
    reliabilityDelta: -2,
    mechDnfDelta: 0.07,
    legalityOffset: 0,
    retoolCost: 3_200_000,
  },
  reinforced_endurance: {
    id: 'reinforced_endurance',
    label: 'Reinforced Endurance Spec',
    shortLabel: 'Reinforced Endurance',
    desc: 'Komponen tempa tahan gempuran over-rev & suhu tinggi sepanjang musim; bobot rotasi sedikit lebih berat.',
    hpDelta: 0,
    weightDeltaKg: 0.5,
    responseDelta: -1,
    straightDelta: 0,
    tempDeltaC: -0.3,
    reliabilityDelta: 2,
    mechDnfDelta: -0.06,
    legalityOffset: 1,
    retoolCost: 3_500_000,
  },
};

export const SYSTEM_BATTERY_PARTS = {
  sprint_cell: {
    id: 'sprint_cell',
    label: 'High-Discharge Sprint Cell',
    shortLabel: 'Sprint Cell',
    desc: 'Baterai ringan dengan semburan daya instan kuat saat Deploy, namun lebih cepat panas & boros baterai.',
    weightDeltaKg: -1.6,
    deployDeltaSec: -0.06,
    batteryDrainDelta: 2,
    tempDeltaC: 1.1,
    responseDelta: 1,
    retoolCost: 3_000_000,
  },
  endurance_pack: {
    id: 'endurance_pack',
    label: 'High-Density Endurance Pack',
    shortLabel: 'Endurance Pack',
    desc: 'Kapasitas & stabilitas termal tinggi untuk stint panjang dengan konsumsi baterai lebih irit; bobot lebih berat.',
    weightDeltaKg: 0,
    deployDeltaSec: 0,
    batteryDrainDelta: -3,
    tempDeltaC: 0,
    responseDelta: 0,
    retoolCost: 3_200_000,
  },
};

export const SYSTEM_MOTOR_PARTS = {
  harvest_winding: {
    id: 'harvest_winding',
    label: 'Harvest-Focused Winding',
    shortLabel: 'Harvest Winding',
    desc: 'Gulungan motor dioptimalkan untuk memanen energi cepat saat pengereman (efektif di sirkuit stop-and-go).',
    harvestGainDelta: 4,
    deployDeltaSec: 0.02,
    straightDelta: -1,
    responseDelta: 1,
    retoolCost: 2_800_000,
  },
  deploy_winding: {
    id: 'deploy_winding',
    label: 'Deployment-Focused Winding',
    shortLabel: 'Deploy Winding',
    desc: 'Fokus menjaga dorongan tenaga listrik berkesinambungan di trek lurus panjang.',
    harvestGainDelta: 0,
    deployDeltaSec: -0.04,
    straightDelta: 1,
    responseDelta: 0,
    retoolCost: 3_000_000,
  },
};

export const SYSTEM_GEARBOX_PARTS = {
  carbon_ultralight: {
    id: 'carbon_ultralight',
    label: 'Carbon-Composite Ultra-Light Casing',
    shortLabel: 'Carbon Gearbox',
    desc: 'Pusat gravitasi lebih rendah & bobot ringan untuk respon tajam, namun lebih rentan saat menghantam kerb tinggi.',
    weightDeltaKg: -1.6,
    responseDelta: 2,
    bumpyMechDnfDelta: 0.05,
    retoolCost: 3_400_000,
  },
  titanium_reinforced: {
    id: 'titanium_reinforced',
    label: 'Titanium-Reinforced Casing',
    shortLabel: 'Titanium Gearbox',
    desc: 'Casing transmisi sangat kuat untuk sirkuit bergelombang & kerb agresif, dengan bobot sedikit lebih berat.',
    weightDeltaKg: 0,
    responseDelta: 0,
    bumpyMechDnfDelta: -0.06,
    retoolCost: 3_200_000,
  },
};

export const CHASSIS_SUSPENSION_PARTS = {
  anti_dive: {
    id: 'anti_dive',
    label: 'Anti-Dive / Stiff Aero Platform',
    shortLabel: 'Anti-Dive Stiff',
    desc: 'Menjaga ketinggian lantai tetap rata saat mengerem & menikung kencang agar aero optimal, tapi lebih keras ke ban & trek bergelombang.',
    aeroDelta: 1,
    tyreWearDelta: 0.05,
    smoothPaceDelta: 0.35,
    bumpyPaceDelta: -0.4,
    retoolCost: 3_200_000,
  },
  compliant_grip: {
    id: 'compliant_grip',
    label: 'Compliant / Mechanical Grip Setup',
    shortLabel: 'Compliant Grip',
    desc: 'Suspensi lebih lembut melibas kerb & menjaga ban lebih awet, dengan sedikit kompromi stabilitas aero puncak.',
    aeroDelta: 0,
    tyreWearDelta: -0.04,
    smoothPaceDelta: 0,
    bumpyPaceDelta: 0.35,
    retoolCost: 3_000_000,
  },
};

export const CHASSIS_BRAKE_PARTS = {
  sprint_rotors: {
    id: 'sprint_rotors',
    label: 'Lightweight Sprint Rotors',
    shortLabel: 'Sprint Rotors',
    desc: 'Mengurangi unsprung weight agar mobil lebih lincah belok, namun cepat panas di sirkuit heavy braking.',
    weightDeltaKg: -1.2,
    responseDelta: 2,
    heavyBrakeMechDelta: 0.04,
    retoolCost: 2_400_000,
  },
  high_thermal_discs: {
    id: 'high_thermal_discs',
    label: 'High-Thermal Carbon Discs',
    shortLabel: 'High-Thermal Discs',
    desc: 'Tahan suhu pengereman ekstrem tanpa brake fade pada trek heavy braking; bobot sedikit lebih berat.',
    weightDeltaKg: 0,
    responseDelta: 0,
    heavyBrakeMechDelta: -0.05,
    retoolCost: 2_600_000,
  },
};

export const CHASSIS_BALLAST_PARTS = {
  front_biased: {
    id: 'front_biased',
    label: 'Front-Biased Ballast',
    shortLabel: 'Front-Biased',
    desc: 'Turn-in masuk tikungan lebih tajam dan responsif, tetapi ban depan lebih cepat aus.',
    responseDelta: 2,
    tyreWearDelta: 0.03,
    techPaceDelta: 0.25,
    retoolCost: 1_800_000,
  },
  rear_biased: {
    id: 'rear_biased',
    label: 'Rear-Biased Ballast',
    shortLabel: 'Rear-Biased',
    desc: 'Traksi keluar tikungan lebih menggigit & ban lebih awet, namun sedikit cenderung understeer saat turn-in.',
    responseDelta: -1,
    tyreWearDelta: -0.02,
    techPaceDelta: 0,
    retoolCost: 1_800_000,
  },
};

export const CHASSIS_BARGEBOARD_PARTS = {
  stage1: {
    id: 'stage1',
    label: 'Stage 1 — Basic Turning Vanes',
    shortLabel: 'Stage 1',
    desc: 'Sirip pengarah udara dasar di belakang roda depan. Murah dan mudah dipasok, tetapi manajemen wake ban depan terbatas.',
    chassisDelta: -1,
    aeroDelta: 0,
    responseDelta: 0,
    straightDelta: 1,
    legalityOffset: 1,
    retoolCost: 1_500_000,
    supplyEligible: true,
  },
  stage2: {
    id: 'stage2',
    label: 'Stage 2 — Multi-Slot Bargeboard (Max Supply)',
    shortLabel: 'Stage 2',
    desc: 'Paket bargeboard multi-celah standar regulasi (batas maksimal yang boleh dibeli tim Privateer di Supply Market).',
    chassisDelta: 0,
    aeroDelta: 0,
    responseDelta: 0,
    straightDelta: 0,
    legalityOffset: 0,
    retoolCost: 2_200_000,
    supplyEligible: true,
  },
  stage3: {
    id: 'stage3',
    label: 'Stage 3 — Outwash Vortex Generator',
    shortLabel: 'Stage 3',
    desc: 'Pembangkit pusaran in-house Pabrikan mengarahkan aliran kotor menjauh dari kolong lantai secara presisi.',
    chassisDelta: 1,
    aeroDelta: 0,
    responseDelta: 1,
    straightDelta: 0,
    legalityOffset: 0,
    retoolCost: 3_200_000,
    supplyEligible: false,
  },
  stage4: {
    id: 'stage4',
    label: 'Stage 4 — Cascaded Boomerang Vanes',
    shortLabel: 'Stage 4',
    desc: 'Sirip bumerang bertingkat menghasilkan kontrol wake agresif di tikungan cepat dengan sensitivitas batas FIA.',
    chassisDelta: 1,
    aeroDelta: 1,
    responseDelta: 1,
    straightDelta: 0,
    legalityOffset: 0,
    retoolCost: 4_400_000,
    supplyEligible: false,
  },
  stage5: {
    id: 'stage5',
    label: 'Stage 5 — Extreme Lattice Turning Vanes',
    shortLabel: 'Stage 5',
    desc: 'Rangkaian sirip kisi karbon ultra-kompleks untuk puncak kestabilan sasis & aero, khusus R&D internal Pabrikan.',
    chassisDelta: 2,
    aeroDelta: 1,
    responseDelta: 2,
    straightDelta: 1,
    legalityOffset: 0,
    retoolCost: 5_800_000,
    supplyEligible: false,
  },
};

export const CHASSIS_FLOOR_EDGE_PARTS = {
  stage1: {
    id: 'stage1',
    label: 'Stage 1 — Straight Edge Strip',
    shortLabel: 'Stage 1',
    desc: 'Tepi lantai polos paling simpel dan tahan benturan kerb, namun segel tekanan kolong cepat bocor di tikungan cepat.',
    chassisDelta: -1,
    aeroDelta: 0,
    porpoisingDelta: -5,
    legalityOffset: 1,
    retoolCost: 1_500_000,
    supplyEligible: true,
  },
  stage2: {
    id: 'stage2',
    label: 'Stage 2 — Single-Scroll Edge Wing (Max Supply)',
    shortLabel: 'Stage 2',
    desc: 'Sayap tepi lantai tunggal seimbang (batas maksimal komponen Floor Edge yang tersedia di Supply Market).',
    chassisDelta: 0,
    aeroDelta: 0,
    porpoisingDelta: 0,
    legalityOffset: 0,
    retoolCost: 2_200_000,
    supplyEligible: true,
  },
  stage3: {
    id: 'stage3',
    label: 'Stage 3 — Dual-Vortex Floor Wing',
    shortLabel: 'Stage 3',
    desc: 'Dua bilah tepi lantai menyegel aliran di bawah sidepod, menambah grip tikungan cepat secara konsisten.',
    chassisDelta: 1,
    aeroDelta: 1,
    porpoisingDelta: 2,
    legalityOffset: 0,
    retoolCost: 3_300_000,
    supplyEligible: false,
  },
  stage4: {
    id: 'stage4',
    label: 'Stage 4 — Ice-Skate Aero Floor Edge',
    shortLabel: 'Stage 4',
    desc: 'Profil ice-skate menjaga segel lantai saat mobil miring (yaw) di tikungan panjang, namun sedikit menaikkan risiko porpoising.',
    chassisDelta: 2,
    aeroDelta: 1,
    porpoisingDelta: 5,
    legalityOffset: 0,
    retoolCost: 4_500_000,
    supplyEligible: false,
  },
  stage5: {
    id: 'stage5',
    label: 'Stage 5 — Full-Length Venturi Seal Wing',
    shortLabel: 'Stage 5',
    desc: 'Floor Edge Wing penuh berprofil agresif memaksimalkan hisapan ground effect & sasis, hanya lewat riset internal Pabrikan.',
    chassisDelta: 2,
    aeroDelta: 2,
    porpoisingDelta: 8,
    legalityOffset: 0,
    retoolCost: 5_900_000,
    supplyEligible: false,
  },
};

export const RD_SUBSYSTEMS = [
  {
    id: 'frontWingAngle',
    department: 'aero',
    label: 'Sudut Sayap Depan',
    shortLabel: 'Sayap Depan',
    loopholeLabel: 'Flexi Front Wing / Over-Spec Wing Angle',
  },
  {
    id: 'rearWingAngle',
    department: 'aero',
    label: 'Sudut Sayap Belakang',
    shortLabel: 'Sayap Belakang',
    loopholeLabel: 'Flexi Rear Wing / Mini-DRS Slot Gap',
  },
  {
    id: 'chassisAirflow',
    department: 'chassis',
    label: 'Airflow Sasis (Inwash/Outwash)',
    shortLabel: 'Airflow Sasis',
    loopholeLabel: 'Illegal Outwash Vortex / Bargeboard Bypass',
  },
  {
    id: 'rideHeight',
    department: 'chassis',
    label: 'Ride Height (Ground Clearance)',
    shortLabel: 'Ride Height',
    loopholeLabel: 'Sub-Minimum Ride Height / Bib Stiffness Trick',
  },
  {
    id: 'sidepod',
    department: 'chassis',
    label: 'Bentuk Desain Sidepod',
    shortLabel: 'Sidepod',
    loopholeLabel: 'Non-Compliant Sidepod Cooling & Impact Structure',
  },
  {
    id: 'intakeSize',
    department: 'engine',
    label: 'Intake Size (Airbox Plenum)',
    shortLabel: 'Intake',
    loopholeLabel: 'Variable Geometry Intake Plenum Bypass',
  },
  {
    id: 'combustionChamber',
    department: 'engine',
    label: 'Blok Mesin & Ruang Bakar (ICE)',
    shortLabel: 'Blok Mesin (ICE)',
    loopholeLabel: 'Illegal Pre-Chamber Ignition / Over-Compression Block',
  },
  {
    id: 'turboSize',
    department: 'engine',
    label: 'Turbo Size (Compressor)',
    shortLabel: 'Turbo',
    loopholeLabel: 'Over-Boost Turbo Pressure / Waste-Gate Trick',
  },
  {
    id: 'exhaustHeader',
    department: 'engine',
    label: 'Header Exhaust (Inconel)',
    shortLabel: 'Header Exhaust',
    loopholeLabel: 'Blown Exhaust Routing / Thin-Wall Bypass',
  },
  {
    id: 'coolingDurability',
    department: 'reliability',
    label: 'Sistem Pendinginan (Radiator)',
    shortLabel: 'Pendinginan',
    loopholeLabel: 'Party Mode ECU / Thermal Bypass',
  },
  {
    id: 'lubricationSystem',
    department: 'reliability',
    label: 'Pelumasan Dry Sump (Pompa Oli)',
    shortLabel: 'Pelumasan Oli',
    loopholeLabel: 'Auxiliary Oil Burn / Friction Modifier Additive',
  },
  {
    id: 'internalForging',
    department: 'reliability',
    label: 'Internal Forging (Piston & Conrod)',
    shortLabel: 'Internal Forging',
    loopholeLabel: 'Exotic Alloy Piston / Over-Rev Tolerance Bypass',
  },
  {
    id: 'engineMapping',
    department: 'system',
    label: 'ECU Engine Mapping (Push/Balance/Save)',
    shortLabel: 'Engine Mapping',
    loopholeLabel: 'Illegal Party Mode / Over-Fuel ECU Map',
  },
  {
    id: 'energyMapping',
    department: 'system',
    label: 'ERS Energy Mapping (Harvest/Balance/Deploy)',
    shortLabel: 'Energy Mapping',
    loopholeLabel: 'ERS MGU-K Over-Deploy / Harvest Bypass',
  },
];

/**
 * Determine whether ERS/Hybrid Energy Mapping R&D is permitted under current FIA rules.
 */
export function isErsAllowedByRegulations(regulations = {}) {
  const layout = String(regulations.engineLayout || '');
  const formula = String(regulations.engineFormula || '');
  const isElectric = layout === 'Electric' || formula.includes('Electric');
  if (isElectric) return true;
  const ersRule = String(regulations.ersHybridSystem || '');
  if (ersRule.includes('Dilarang')) return false;
  return true;
}

/**
 * Determine whether active championship regulations mandate a Full Electric powertrain.
 */
export function isElectricRegulations(regulations = {}) {
  const layout = String(regulations.engineLayout || '');
  const aspiration = String(regulations.engineAspiration || '');
  const formula = String(regulations.engineFormula || '');
  return layout === 'Electric' || aspiration === 'Electric' || formula.includes('Electric');
}

/**
 * Determine whether internal combustion Engine R&D is allowed under current regulations.
 */
export function isEngineRdAllowedByRegulations(regulations = {}) {
  return !isElectricRegulations(regulations);
}

/**
 * Determine whether Open Formula (BoP Bebas) engine architecture & turbo count R&D options are active.
 */
export function isOpenEngineFormulaByRegulations(regulations = {}) {
  if (isElectricRegulations(regulations)) return false;
  const layout = String(regulations.engineLayout || '');
  const formula = String(regulations.engineFormula || '');
  return layout === 'Open' || formula.includes('Open');
}

/**
 * Determine whether Turbo Size R&D is permitted under current FIA engine aspiration rules.
 */
export function isTurboAllowedByRegulations(regulations = {}) {
  const aspiration = String(regulations.engineAspiration || '');
  const formula = String(regulations.engineFormula || '');

  if (isElectricRegulations(regulations)) {
    return false;
  }
  if (
    aspiration === 'Naturally Aspirated' ||
    (!aspiration && formula.includes('Naturally Aspirated'))
  ) {
    return false;
  }
  return true;
}

const STRICTNESS_DETECTION_BASE = {
  Lenient: 0.08,
  Balanced: 0.14,
  Strict: 0.22,
  'Zero-Tolerance': 0.34,
};

function clampNumber(value, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, num));
}

function clampInt(value, min, max) {
  return Math.round(clampNumber(value, min, max));
}

function getSubsystemLevel(design, subId) {
  switch (subId) {
    case 'frontWingAngle':
      return design.aero.frontWingAngle;
    case 'rearWingAngle':
      return design.aero.rearWingAngle;
    case 'chassisAirflow':
      return design.chassis.airflowLevel;
    case 'rideHeight':
      return design.chassis.rideHeight;
    case 'sidepod':
      return design.chassis.sidepodLevel;
    case 'intakeSize':
      return design.engine.intakeSize;
    case 'combustionChamber':
      return design.engine.combustionLevel ?? Math.round((design.engine.intakeSize + design.engine.exhaustHeader) / 2);
    case 'turboSize':
      return design.engine.turboSize;
    case 'exhaustHeader':
      return design.engine.exhaustHeader;
    case 'powerUnit':
      return design.engine.intakeSize;
    case 'coolingDurability':
      return design.reliability.coolingDurability;
    case 'lubricationSystem':
      return design.reliability.lubricationLevel ?? design.reliability.coolingDurability;
    case 'internalForging':
      return design.reliability.forgingLevel ?? design.reliability.coolingDurability;
    case 'engineMapping':
      return design.system.engineMapping;
    case 'energyMapping':
      return design.system.energyMapping;
    default:
      return MIN_DESIGN_LEVEL;
  }
}

function setSubsystemLevel(design, subId, nextLevel) {
  const clamped = clampInt(nextLevel, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL);
  switch (subId) {
    case 'frontWingAngle':
      design.aero.frontWingAngle = clamped;
      break;
    case 'rearWingAngle':
      design.aero.rearWingAngle = clamped;
      break;
    case 'chassisAirflow':
      design.chassis.airflowLevel = clamped;
      break;
    case 'rideHeight':
      design.chassis.rideHeight = clamped;
      break;
    case 'sidepod':
      design.chassis.sidepodLevel = clamped;
      break;
    case 'intakeSize':
      design.engine.intakeSize = clamped;
      break;
    case 'combustionChamber':
      design.engine.combustionLevel = clamped;
      break;
    case 'turboSize':
      design.engine.turboSize = clamped;
      break;
    case 'exhaustHeader':
      design.engine.exhaustHeader = clamped;
      break;
    case 'powerUnit':
      design.engine.intakeSize = clamped;
      design.engine.combustionLevel = clamped;
      design.engine.turboSize = clamped;
      design.engine.exhaustHeader = clamped;
      break;
    case 'coolingDurability':
      design.reliability.coolingDurability = clamped;
      break;
    case 'lubricationSystem':
      design.reliability.lubricationLevel = clamped;
      break;
    case 'internalForging':
      design.reliability.forgingLevel = clamped;
      break;
    case 'engineMapping':
      design.system.engineMapping = clamped;
      break;
    case 'energyMapping':
      design.system.energyMapping = clamped;
      break;
    default:
      break;
  }
}

/**
 * Compute dynamic FIA technical design allowances per sub-component from active regulations.
 */
export function getRegulationDesignAllowances(regulations = {}) {
  const flexiMm = regulations.flexiWingToleranceMm ?? 8;
  const activeWings = String(regulations.aeroActiveWings || '');
  const aeroConcept = String(regulations.aeroConcept || '');
  const strictness = regulations.scrutineeringStrictness || 'Strict';
  const weightKg = regulations.minCarWeightKg ?? 798;
  const engineLayout = regulations.engineLayout || '';
  const engineAspiration = String(regulations.engineAspiration || '');
  const engineFormula = String(regulations.engineFormula || '');
  const exhaustRule = String(regulations.exhaustRule || '');
  const fuelFlow = regulations.fuelFlowLimitKgH ?? 105;
  const rpmLimit = String(regulations.rpmLimit || '');
  const isElectric = engineLayout === 'Electric' || engineFormula.includes('Electric');

  let wingAllowance = 90;
  if (flexiMm >= 14) wingAllowance += 4;
  else if (flexiMm <= 5) wingAllowance -= 3;
  if (activeWings.includes('Active')) wingAllowance += 4;
  else if (activeWings.includes('Statis')) wingAllowance -= 2;
  wingAllowance = clampInt(wingAllowance, 82, 98);

  let airflowAllowance = 90;
  if (aeroConcept.includes('Open Aero')) airflowAllowance += 5;
  else if (aeroConcept.includes('Ground Effect')) airflowAllowance -= 1;
  if (strictness === 'Zero-Tolerance') airflowAllowance -= 2;
  else if (strictness === 'Lenient') airflowAllowance += 3;
  airflowAllowance = clampInt(airflowAllowance, 82, 98);

  const rideHeightMm = regulations.minRideHeightMm ?? 35;
  let rideHeightAllowance = 90;
  if (regulations.activeSuspensionAllowed) rideHeightAllowance += 5;
  if (aeroConcept.includes('Fan Car')) rideHeightAllowance += 4;
  else if (aeroConcept.includes('Ground Effect')) rideHeightAllowance -= 1;
  if (rideHeightMm <= 20) rideHeightAllowance += 3;
  else if (rideHeightMm >= 50) rideHeightAllowance -= 2;
  rideHeightAllowance = clampInt(rideHeightAllowance, 82, 98);

  let sidepodAllowance = 90;
  if (weightKg < 720) sidepodAllowance += 3;
  else if (weightKg >= 820) sidepodAllowance -= 2;
  sidepodAllowance = clampInt(sidepodAllowance, 82, 98);

  let powerUnitAllowance = 91;
  if (engineLayout === 'Open' || isElectric) powerUnitAllowance += 4;
  if (!isElectric) {
    if (fuelFlow <= 0 || fuelFlow >= 120) powerUnitAllowance += 3;
    else if (fuelFlow <= 95) powerUnitAllowance -= 2;
    if (rpmLimit.includes('Tanpa Batas')) powerUnitAllowance += 3;
  }
  powerUnitAllowance = clampInt(powerUnitAllowance, 84, 99);

  let turboAllowance = powerUnitAllowance;
  if (engineAspiration === 'Quad-Turbo') turboAllowance += 2;
  else if (engineAspiration === 'Single Turbo') turboAllowance -= 1;
  turboAllowance = clampInt(turboAllowance, 84, 99);

  let exhaustAllowance = powerUnitAllowance;
  if (exhaustRule.includes('Free') || exhaustRule.includes('Open')) exhaustAllowance += 2;
  exhaustAllowance = clampInt(exhaustAllowance, 84, 99);

  let coolingAllowance = 92;
  if (strictness === 'Lenient') coolingAllowance += 3;
  else if (strictness === 'Zero-Tolerance') coolingAllowance -= 2;
  coolingAllowance = clampInt(coolingAllowance, 86, 99);

  let engineMapAllowance = 91;
  if (strictness === 'Lenient') engineMapAllowance += 3;
  else if (strictness === 'Zero-Tolerance') engineMapAllowance -= 2;
  engineMapAllowance = clampInt(engineMapAllowance, 85, 99);

  const ersRule = String(regulations.ersHybridSystem || '');
  let energyMapAllowance = engineMapAllowance;
  if (ersRule.includes('Unlimited') || ersRule.includes('350')) energyMapAllowance += 3;
  energyMapAllowance = clampInt(energyMapAllowance, 85, 99);

  return {
    frontWingAngle: wingAllowance,
    rearWingAngle: wingAllowance,
    chassisAirflow: airflowAllowance,
    rideHeight: rideHeightAllowance,
    sidepod: sidepodAllowance,
    intakeSize: powerUnitAllowance,
    combustionChamber: powerUnitAllowance,
    turboSize: turboAllowance,
    exhaustHeader: exhaustAllowance,
    powerUnit: powerUnitAllowance,
    coolingDurability: coolingAllowance,
    lubricationSystem: coolingAllowance,
    internalForging: coolingAllowance,
    engineMapping: engineMapAllowance,
    energyMapping: energyMapAllowance,
  };
}

/**
 * Construct a valid carDesign object deterministically from legacy 4-stat performance values.
 */
export function createCarDesignFromPerformance(performance = {}, overrides = {}) {
  const perf = performance || {};
  const airflowMode = AIRFLOW_MODES[overrides.airflowMode] ? overrides.airflowMode : 'inwash';
  const sidepodDesign = SIDEPOD_DESIGNS[overrides.sidepodDesign]
    ? overrides.sidepodDesign
    : 'downwash';
  const airflowMeta = AIRFLOW_MODES[airflowMode];
  const sidepodMeta = SIDEPOD_DESIGNS[sidepodDesign];

  const targetAero = clampInt(perf.aero ?? 80, MIN_DESIGN_LEVEL, MAX_DOMINANT_STAT);
  const targetChassis = clampInt(perf.chassis ?? 80, MIN_DESIGN_LEVEL, MAX_DOMINANT_STAT);
  const targetEngine = clampInt(perf.engine ?? 80, MIN_DESIGN_LEVEL, MAX_DOMINANT_STAT);
  const targetReliability = clampInt(perf.reliability ?? 80, MIN_DESIGN_LEVEL, MAX_DOMINANT_STAT);

  const frontWingType = AERO_FRONT_WING_PARTS[overrides.frontWingType]
    ? overrides.frontWingType
    : 'flow_optimization';
  const rearWingType = AERO_REAR_WING_PARTS[overrides.rearWingType]
    ? overrides.rearWingType
    : 'flow_optimization';
  const venturiType = AERO_VENTURI_PARTS[overrides.venturiType]
    ? overrides.venturiType
    : 'balanced_venturi';
  const activeAeroMode = AERO_ACTIVE_MODE_PARTS[overrides.activeAeroMode]
    ? overrides.activeAeroMode
    : 'balanced_flap';
  const macarenaRotationDir = overrides.macarenaRotationDir === 'ccw' ? 'ccw' : 'cw';

  const engineConfig = ENGINE_CONFIG_PARTS[overrides.engineConfig] ? overrides.engineConfig : 'v6';
  const engineVolume = ENGINE_VOLUME_PARTS[overrides.engineVolume] ? overrides.engineVolume : 'v24';
  const turboCount = ENGINE_TURBO_COUNT_PARTS[overrides.turboCount] ? overrides.turboCount : 'single';
  const intakeType = ENGINE_INTAKE_PARTS[overrides.intakeType] ? overrides.intakeType : 'stage2';
  const combustionType = ENGINE_COMBUSTION_PARTS[overrides.combustionType]
    ? overrides.combustionType
    : 'square';
  const turboType = ENGINE_TURBO_PARTS[overrides.turboType] ? overrides.turboType : 'small_turbo';
  const exhaustType = ENGINE_EXHAUST_PARTS[overrides.exhaustType]
    ? overrides.exhaustType
    : 'equal_length';

  const partEngineOffset =
    ENGINE_CONFIG_PARTS[engineConfig].engineDelta +
    ENGINE_VOLUME_PARTS[engineVolume].engineDelta +
    ENGINE_TURBO_COUNT_PARTS[turboCount].engineDelta +
    ENGINE_INTAKE_PARTS[intakeType].engineDelta +
    ENGINE_COMBUSTION_PARTS[combustionType].engineDelta +
    ENGINE_TURBO_PARTS[turboType].engineDelta +
    ENGINE_EXHAUST_PARTS[exhaustType].engineDelta;
  const coolingType = RELIABILITY_COOLING_PARTS[overrides.coolingType]
    ? overrides.coolingType
    : 'balanced';
  const lubricationType = RELIABILITY_OIL_PARTS[overrides.lubricationType]
    ? overrides.lubricationType
    : 'standard_scavenge';
  const forgingType = RELIABILITY_FORGING_PARTS[overrides.forgingType]
    ? overrides.forgingType
    : 'reinforced_endurance';
  const batteryType = SYSTEM_BATTERY_PARTS[overrides.batteryType]
    ? overrides.batteryType
    : 'endurance_pack';
  const motorType = SYSTEM_MOTOR_PARTS[overrides.motorType]
    ? overrides.motorType
    : 'deploy_winding';
  const gearboxType = SYSTEM_GEARBOX_PARTS[overrides.gearboxType]
    ? overrides.gearboxType
    : 'titanium_reinforced';
  const suspensionType = CHASSIS_SUSPENSION_PARTS[overrides.suspensionType]
    ? overrides.suspensionType
    : 'compliant_grip';
  const brakeType = CHASSIS_BRAKE_PARTS[overrides.brakeType]
    ? overrides.brakeType
    : 'high_thermal_discs';
  const ballastType = CHASSIS_BALLAST_PARTS[overrides.ballastType]
    ? overrides.ballastType
    : 'rear_biased';
  const bargeboardType = CHASSIS_BARGEBOARD_PARTS[overrides.bargeboardType]
    ? overrides.bargeboardType
    : 'stage2';
  const floorEdgeType = CHASSIS_FLOOR_EDGE_PARTS[overrides.floorEdgeType]
    ? overrides.floorEdgeType
    : 'stage2';

  const relPartOffset =
    RELIABILITY_COOLING_PARTS[coolingType].reliabilityDelta +
    RELIABILITY_OIL_PARTS[lubricationType].reliabilityDelta +
    RELIABILITY_FORGING_PARTS[forgingType].reliabilityDelta;

  const baseEngine = clampInt(
    targetEngine - partEngineOffset,
    MIN_DESIGN_LEVEL,
    MAX_DESIGN_LEVEL
  );
  const baseWing = clampInt(
    targetAero -
      sidepodMeta.aeroBonus -
      (AERO_FRONT_WING_PARTS[frontWingType].aeroDelta || 0) -
      (AERO_REAR_WING_PARTS[rearWingType].aeroDelta || 0) -
      (AERO_VENTURI_PARTS[venturiType].aeroDelta || 0) -
      (AERO_ACTIVE_MODE_PARTS[activeAeroMode].aeroDelta || 0) -
      (ENGINE_EXHAUST_PARTS[exhaustType].aeroDelta || 0) -
      (RELIABILITY_COOLING_PARTS[coolingType].aeroDelta || 0) -
      (CHASSIS_SUSPENSION_PARTS[suspensionType].aeroDelta || 0) -
      (CHASSIS_BARGEBOARD_PARTS[bargeboardType].aeroDelta || 0) -
      (CHASSIS_FLOOR_EDGE_PARTS[floorEdgeType].aeroDelta || 0),
    MIN_DESIGN_LEVEL,
    MAX_DESIGN_LEVEL
  );
  const baseChassis = clampInt(
    (targetChassis -
      sidepodMeta.chassisBonus -
      (CHASSIS_BARGEBOARD_PARTS[bargeboardType].chassisDelta || 0) -
      (CHASSIS_FLOOR_EDGE_PARTS[floorEdgeType].chassisDelta || 0)) /
      airflowMeta.downforceMultiplier,
    MIN_DESIGN_LEVEL,
    MAX_DESIGN_LEVEL
  );
  const baseCooling = clampInt(
    targetReliability - sidepodMeta.coolingDelta * 0.5 - relPartOffset,
    MIN_DESIGN_LEVEL,
    MAX_DESIGN_LEVEL
  );
  const baseSystem = clampInt(
    (targetEngine + targetReliability) / 2,
    MIN_DESIGN_LEVEL,
    MAX_DESIGN_LEVEL
  );

  return {
    aero: {
      frontWingType,
      rearWingType,
      frontWingAngle: clampInt(overrides.frontWingAngle ?? baseWing, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      rearWingAngle: clampInt(overrides.rearWingAngle ?? baseWing, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      venturiType,
      activeAeroMode,
      macarenaRotationDir,
    },
    chassis: {
      airflowMode,
      airflowLevel: clampInt(overrides.airflowLevel ?? baseChassis, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      bargeboardType,
      floorEdgeType,
      rideHeight: clampInt(overrides.rideHeight ?? baseChassis, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      sidepodDesign,
      sidepodLevel: clampInt(overrides.sidepodLevel ?? baseChassis, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      suspensionType,
      brakeType,
      ballastType,
    },
    engine: {
      engineConfig,
      engineVolume,
      turboCount,
      intakeType,
      combustionType,
      turboType,
      exhaustType,
      intakeSize: clampInt(
        overrides.intakeSize ?? overrides.powerUnit ?? baseEngine,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      combustionLevel: clampInt(
        overrides.combustionLevel ?? overrides.powerUnit ?? baseEngine,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      turboSize: clampInt(
        overrides.turboSize ?? overrides.powerUnit ?? baseEngine,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      exhaustHeader: clampInt(
        overrides.exhaustHeader ?? overrides.powerUnit ?? baseEngine,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
    },
    reliability: {
      coolingType,
      lubricationType,
      forgingType,
      coolingDurability: clampInt(overrides.coolingDurability ?? baseCooling, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      lubricationLevel: clampInt(overrides.lubricationLevel ?? baseCooling, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      forgingLevel: clampInt(overrides.forgingLevel ?? baseCooling, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
    },
    system: {
      batteryType,
      motorType,
      gearboxType,
      engineMapping: clampInt(overrides.engineMapping ?? baseSystem, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      energyMapping: clampInt(overrides.energyMapping ?? baseSystem, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
    },
  };
}

function normalizeCarDesign(carDesign, fallbackPerformance = {}) {
  const fallback = createCarDesignFromPerformance(fallbackPerformance);
  if (!carDesign || typeof carDesign !== 'object') {
    return fallback;
  }

  const aero = carDesign.aero || {};
  const chassis = carDesign.chassis || {};
  const engine = carDesign.engine || {};
  const reliability = carDesign.reliability || {};
  const system = carDesign.system || {};

  return {
    aero: {
      frontWingType: AERO_FRONT_WING_PARTS[aero.frontWingType]
        ? aero.frontWingType
        : fallback.aero.frontWingType,
      rearWingType: AERO_REAR_WING_PARTS[aero.rearWingType]
        ? aero.rearWingType
        : fallback.aero.rearWingType,
      frontWingAngle: clampInt(
        aero.frontWingAngle ?? fallback.aero.frontWingAngle,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      rearWingAngle: clampInt(
        aero.rearWingAngle ?? fallback.aero.rearWingAngle,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      venturiType: AERO_VENTURI_PARTS[aero.venturiType]
        ? aero.venturiType
        : fallback.aero.venturiType,
      activeAeroMode: AERO_ACTIVE_MODE_PARTS[aero.activeAeroMode]
        ? aero.activeAeroMode
        : fallback.aero.activeAeroMode,
      macarenaRotationDir: aero.macarenaRotationDir === 'ccw'
        ? 'ccw'
        : aero.macarenaRotationDir === 'cw'
        ? 'cw'
        : fallback.aero.macarenaRotationDir || 'cw',
    },
    chassis: {
      airflowMode: AIRFLOW_MODES[chassis.airflowMode]
        ? chassis.airflowMode
        : fallback.chassis.airflowMode,
      airflowLevel: clampInt(
        chassis.airflowLevel ?? fallback.chassis.airflowLevel,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      bargeboardType: CHASSIS_BARGEBOARD_PARTS[chassis.bargeboardType]
        ? chassis.bargeboardType
        : fallback.chassis.bargeboardType,
      floorEdgeType: CHASSIS_FLOOR_EDGE_PARTS[chassis.floorEdgeType]
        ? chassis.floorEdgeType
        : fallback.chassis.floorEdgeType,
      rideHeight: clampInt(
        chassis.rideHeight ?? fallback.chassis.rideHeight,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      sidepodDesign: SIDEPOD_DESIGNS[chassis.sidepodDesign]
        ? chassis.sidepodDesign
        : fallback.chassis.sidepodDesign,
      sidepodLevel: clampInt(
        chassis.sidepodLevel ?? fallback.chassis.sidepodLevel,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      suspensionType: CHASSIS_SUSPENSION_PARTS[chassis.suspensionType]
        ? chassis.suspensionType
        : fallback.chassis.suspensionType,
      brakeType: CHASSIS_BRAKE_PARTS[chassis.brakeType]
        ? chassis.brakeType
        : fallback.chassis.brakeType,
      ballastType: CHASSIS_BALLAST_PARTS[chassis.ballastType]
        ? chassis.ballastType
        : fallback.chassis.ballastType,
    },
    engine: {
      engineConfig: ENGINE_CONFIG_PARTS[engine.engineConfig]
        ? engine.engineConfig
        : fallback.engine.engineConfig,
      engineVolume: ENGINE_VOLUME_PARTS[engine.engineVolume]
        ? engine.engineVolume
        : fallback.engine.engineVolume,
      turboCount: ENGINE_TURBO_COUNT_PARTS[engine.turboCount]
        ? engine.turboCount
        : fallback.engine.turboCount,
      intakeType: ENGINE_INTAKE_PARTS[engine.intakeType]
        ? engine.intakeType
        : fallback.engine.intakeType,
      combustionType: ENGINE_COMBUSTION_PARTS[engine.combustionType]
        ? engine.combustionType
        : fallback.engine.combustionType,
      turboType: ENGINE_TURBO_PARTS[engine.turboType]
        ? engine.turboType
        : fallback.engine.turboType,
      exhaustType: ENGINE_EXHAUST_PARTS[engine.exhaustType]
        ? engine.exhaustType
        : fallback.engine.exhaustType,
      intakeSize: clampInt(
        engine.intakeSize ?? engine.powerUnit ?? fallback.engine.intakeSize,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      combustionLevel: clampInt(
        engine.combustionLevel ?? engine.powerUnit ?? Math.round(((engine.intakeSize ?? fallback.engine.intakeSize) + (engine.exhaustHeader ?? fallback.engine.exhaustHeader)) / 2),
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      turboSize: clampInt(
        engine.turboSize ?? engine.powerUnit ?? fallback.engine.turboSize,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      exhaustHeader: clampInt(
        engine.exhaustHeader ?? engine.powerUnit ?? fallback.engine.exhaustHeader,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
    },
    reliability: {
      coolingType: RELIABILITY_COOLING_PARTS[reliability.coolingType]
        ? reliability.coolingType
        : fallback.reliability.coolingType,
      lubricationType: RELIABILITY_OIL_PARTS[reliability.lubricationType]
        ? reliability.lubricationType
        : fallback.reliability.lubricationType,
      forgingType: RELIABILITY_FORGING_PARTS[reliability.forgingType]
        ? reliability.forgingType
        : fallback.reliability.forgingType,
      coolingDurability: clampInt(
        reliability.coolingDurability ?? fallback.reliability.coolingDurability,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      lubricationLevel: clampInt(
        reliability.lubricationLevel ?? reliability.coolingDurability ?? fallback.reliability.lubricationLevel,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      forgingLevel: clampInt(
        reliability.forgingLevel ?? reliability.coolingDurability ?? fallback.reliability.forgingLevel,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
    },
    system: {
      batteryType: SYSTEM_BATTERY_PARTS[system.batteryType]
        ? system.batteryType
        : fallback.system.batteryType,
      motorType: SYSTEM_MOTOR_PARTS[system.motorType]
        ? system.motorType
        : fallback.system.motorType,
      gearboxType: SYSTEM_GEARBOX_PARTS[system.gearboxType]
        ? system.gearboxType
        : fallback.system.gearboxType,
      engineMapping: clampInt(
        system.engineMapping ?? fallback.system.engineMapping,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      energyMapping: clampInt(
        system.energyMapping ?? fallback.system.energyMapping,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
    },
  };
}

/**
 * Ensure a team has a complete, normalized carDesign derived from its performance if missing.
 */
export function ensureTeamCarDesign(team) {
  return normalizeCarDesign(team?.carDesign, team?.performance);
}

/**
 * Evaluate dominant car performance stats, aero balance, handling profile,
 * and FIA Grey Area allowance violations from a carDesign and active regulations.
 */
export function evaluateCarDesign(carDesign, regulations = {}) {
  const design = normalizeCarDesign(carDesign);
  const baseAllowances = getRegulationDesignAllowances(regulations);
  const airflowMeta = AIRFLOW_MODES[design.chassis.airflowMode];
  const sidepodMeta = SIDEPOD_DESIGNS[design.chassis.sidepodDesign];

  const isElectric = isElectricRegulations(regulations);
  const engineRdAllowed = !isElectric;
  const isOpenFormula = isOpenEngineFormulaByRegulations(regulations);
  const ersEnabled = isErsAllowedByRegulations(regulations);
  const activeAeroRegMode = getActiveAeroRegulationMode(regulations);
  const activeAeroCatalog = getAeroActiveModeCatalog(regulations);
  const frontWingPart =
    AERO_FRONT_WING_PARTS[design.aero.frontWingType] || AERO_FRONT_WING_PARTS.flow_optimization;
  const rearWingPart =
    AERO_REAR_WING_PARTS[design.aero.rearWingType] || AERO_REAR_WING_PARTS.flow_optimization;
  const venturiPart = AERO_VENTURI_PARTS[design.aero.venturiType] || AERO_VENTURI_PARTS.balanced_venturi;
  const activeAeroPart =
    activeAeroRegMode === 'disabled'
      ? activeAeroCatalog.balanced_flap
      : activeAeroCatalog[design.aero.activeAeroMode] || activeAeroCatalog.balanced_flap;

  const {
    intakeSize,
    turboSize,
    exhaustHeader,
    engineConfig,
    engineVolume,
    turboCount,
    intakeType,
    combustionType,
    turboType,
    exhaustType,
  } = design.engine;
  const configPart = ENGINE_CONFIG_PARTS[engineConfig] || ENGINE_CONFIG_PARTS.v6;
  const volumePart = ENGINE_VOLUME_PARTS[engineVolume] || ENGINE_VOLUME_PARTS.v24;
  const turboCountPart = ENGINE_TURBO_COUNT_PARTS[turboCount] || ENGINE_TURBO_COUNT_PARTS.single;
  const turboEnabled =
    isTurboAllowedByRegulations(regulations) && !(isOpenFormula && turboCountPart.id === 'na');
  const intakePart = ENGINE_INTAKE_PARTS[intakeType] || ENGINE_INTAKE_PARTS.stage2;
  const combustionPart = ENGINE_COMBUSTION_PARTS[combustionType] || ENGINE_COMBUSTION_PARTS.square;
  const turboPart = ENGINE_TURBO_PARTS[turboType] || ENGINE_TURBO_PARTS.small_turbo;
  const exhaustPart = ENGINE_EXHAUST_PARTS[exhaustType] || ENGINE_EXHAUST_PARTS.equal_length;

  const coolingPart =
    RELIABILITY_COOLING_PARTS[design.reliability.coolingType] || RELIABILITY_COOLING_PARTS.balanced;
  const oilPart =
    RELIABILITY_OIL_PARTS[design.reliability.lubricationType] || RELIABILITY_OIL_PARTS.standard_scavenge;
  const forgingPart =
    RELIABILITY_FORGING_PARTS[design.reliability.forgingType] || RELIABILITY_FORGING_PARTS.reinforced_endurance;

  const batteryPart =
    SYSTEM_BATTERY_PARTS[design.system.batteryType] || SYSTEM_BATTERY_PARTS.endurance_pack;
  const motorPart =
    SYSTEM_MOTOR_PARTS[design.system.motorType] || SYSTEM_MOTOR_PARTS.deploy_winding;
  const gearboxPart =
    SYSTEM_GEARBOX_PARTS[design.system.gearboxType] || SYSTEM_GEARBOX_PARTS.titanium_reinforced;

  const suspensionPart =
    CHASSIS_SUSPENSION_PARTS[design.chassis.suspensionType] || CHASSIS_SUSPENSION_PARTS.compliant_grip;
  const brakePart =
    CHASSIS_BRAKE_PARTS[design.chassis.brakeType] || CHASSIS_BRAKE_PARTS.high_thermal_discs;
  const ballastPart =
    CHASSIS_BALLAST_PARTS[design.chassis.ballastType] || CHASSIS_BALLAST_PARTS.rear_biased;
  const bargeboardPart =
    CHASSIS_BARGEBOARD_PARTS[design.chassis.bargeboardType] || CHASSIS_BARGEBOARD_PARTS.stage2;
  const floorEdgePart =
    CHASSIS_FLOOR_EDGE_PARTS[design.chassis.floorEdgeType] || CHASSIS_FLOOR_EDGE_PARTS.stage2;

  const effectiveAllowances = {
    frontWingAngle: clampInt(
      baseAllowances.frontWingAngle +
        (frontWingPart.legalityOffset || 0) +
        (venturiPart.legalityOffset || 0),
      78,
      99
    ),
    rearWingAngle: clampInt(
      baseAllowances.rearWingAngle +
        (rearWingPart.legalityOffset || 0) +
        (activeAeroPart.legalityOffset || 0),
      78,
      99
    ),
    chassisAirflow: clampInt(
      baseAllowances.chassisAirflow +
        airflowMeta.legalityOffset +
        (bargeboardPart.legalityOffset || 0) +
        (floorEdgePart.legalityOffset || 0),
      78,
      99
    ),
    rideHeight: baseAllowances.rideHeight,
    sidepod: clampInt(baseAllowances.sidepod + sidepodMeta.legalityOffset, 78, 99),
    intakeSize: clampInt(baseAllowances.intakeSize + (intakePart.legalityOffset || 0), 80, 99),
    combustionChamber: clampInt(baseAllowances.combustionChamber + (combustionPart.legalityOffset || 0), 80, 99),
    turboSize: clampInt(baseAllowances.turboSize + (turboPart.legalityOffset || 0), 80, 99),
    exhaustHeader: clampInt(baseAllowances.exhaustHeader + (exhaustPart.legalityOffset || 0), 80, 99),
    powerUnit: baseAllowances.powerUnit,
    coolingDurability: clampInt(
      baseAllowances.coolingDurability + (coolingPart.legalityOffset || 0),
      82,
      99
    ),
    lubricationSystem: clampInt(
      baseAllowances.lubricationSystem + (oilPart.legalityOffset || 0),
      82,
      99
    ),
    internalForging: clampInt(
      baseAllowances.internalForging + (forgingPart.legalityOffset || 0),
      82,
      99
    ),
    engineMapping: baseAllowances.engineMapping,
    energyMapping: baseAllowances.energyMapping,
  };

  const openConfigEngineDelta = isOpenFormula
    ? configPart.engineDelta + volumePart.engineDelta + turboCountPart.engineDelta
    : 0;
  const openConfigHpDelta = isOpenFormula
    ? configPart.hpDelta + volumePart.hpDelta + turboCountPart.hpDelta
    : 0;
  const openConfigWeightDeltaKg = isOpenFormula
    ? configPart.weightDeltaKg + volumePart.weightDeltaKg + turboCountPart.weightDeltaKg
    : 0;
  const openConfigTempDeltaC = isOpenFormula
    ? configPart.tempDeltaC + volumePart.tempDeltaC + turboCountPart.tempDeltaC
    : 0;
  const openConfigResponseDelta = isOpenFormula
    ? configPart.responseDelta + volumePart.responseDelta + turboCountPart.responseDelta
    : 0;
  const openConfigStraightDelta = isOpenFormula
    ? configPart.straightDelta + volumePart.straightDelta + turboCountPart.straightDelta
    : 0;

  const partEngineDelta = isElectric
    ? 0
    : intakePart.engineDelta +
      combustionPart.engineDelta +
      (turboEnabled ? turboPart.engineDelta : 0) +
      exhaustPart.engineDelta +
      openConfigEngineDelta;
  const partHpDelta =
    (isElectric
      ? 0
      : intakePart.hpDelta +
        combustionPart.hpDelta +
        (turboEnabled ? turboPart.hpDelta : 0) +
        exhaustPart.hpDelta +
        openConfigHpDelta) +
    (oilPart.hpDelta || 0) +
    (forgingPart.hpDelta || 0);
  const partWeightDeltaKg =
    (isElectric
      ? 0
      : intakePart.weightDeltaKg +
        combustionPart.weightDeltaKg +
        (turboEnabled ? turboPart.weightDeltaKg : 0) +
        exhaustPart.weightDeltaKg +
        openConfigWeightDeltaKg) +
    (coolingPart.weightDeltaKg || 0) +
    (oilPart.weightDeltaKg || 0) +
    (forgingPart.weightDeltaKg || 0) +
    (ersEnabled ? batteryPart.weightDeltaKg || 0 : 0) +
    (venturiPart.weightDeltaKg || 0) +
    (gearboxPart.weightDeltaKg || 0) +
    (brakePart.weightDeltaKg || 0);
  const partTempDeltaC =
    (isElectric
      ? 0
      : intakePart.tempDeltaC +
        combustionPart.tempDeltaC +
        (turboEnabled ? turboPart.tempDeltaC : 0) +
        exhaustPart.tempDeltaC +
        openConfigTempDeltaC) +
    (coolingPart.tempDeltaC || 0) +
    (oilPart.tempDeltaC || 0) +
    (forgingPart.tempDeltaC || 0) +
    (ersEnabled ? batteryPart.tempDeltaC || 0 : 0);
  const partResponseDelta =
    (isElectric
      ? 0
      : intakePart.responseDelta +
        combustionPart.responseDelta +
        (turboEnabled ? turboPart.responseDelta : 0) +
        exhaustPart.responseDelta +
        openConfigResponseDelta) +
    (frontWingPart.responseDelta || 0) +
    (rearWingPart.responseDelta || 0) +
    (activeAeroPart.responseDelta || 0) +
    (oilPart.responseDelta || 0) +
    (forgingPart.responseDelta || 0) +
    (ersEnabled ? (batteryPart.responseDelta || 0) + (motorPart.responseDelta || 0) : 0) +
    (gearboxPart.responseDelta || 0) +
    (brakePart.responseDelta || 0) +
    (ballastPart.responseDelta || 0) +
    (bargeboardPart.responseDelta || 0);
  const partStraightDelta =
    (isElectric
      ? 0
      : intakePart.straightDelta +
        combustionPart.straightDelta +
        (turboEnabled ? turboPart.straightDelta : 0) +
        exhaustPart.straightDelta +
        openConfigStraightDelta) +
    (frontWingPart.straightDelta || 0) +
    (rearWingPart.straightDelta || 0) +
    (venturiPart.straightDelta || 0) +
    (activeAeroPart.straightDelta || 0) +
    (bargeboardPart.straightDelta || 0) +
    (coolingPart.straightDelta || 0) +
    (oilPart.straightDelta || 0) +
    (ersEnabled ? motorPart.straightDelta || 0 : 0);
  const partReliabilityDelta =
    (coolingPart.reliabilityDelta || 0) +
    (oilPart.reliabilityDelta || 0) +
    (forgingPart.reliabilityDelta || 0);
  const partMechDnfDelta = Number(
    (
      (coolingPart.mechDnfDelta || 0) +
      (oilPart.mechDnfDelta || 0) +
      (forgingPart.mechDnfDelta || 0)
    ).toFixed(2)
  );

  const combustionLevel =
    design.engine.combustionLevel ?? Math.round((intakeSize + exhaustHeader) / 2);
  const dominantEngine = clampInt(
    (turboEnabled
      ? intakeSize * 0.25 + combustionLevel * 0.3 + turboSize * 0.25 + exhaustHeader * 0.2
      : intakeSize * 0.32 + combustionLevel * 0.4 + exhaustHeader * 0.28) + partEngineDelta,
    MIN_DESIGN_LEVEL,
    MAX_DOMINANT_STAT
  );

  const horsepower = turboEnabled
    ? Math.round(
        800 +
          (intakeSize - MIN_DESIGN_LEVEL) * 1.4 +
          (turboSize - MIN_DESIGN_LEVEL) * 2.0 +
          (exhaustHeader - MIN_DESIGN_LEVEL) * 1.0 +
          partHpDelta
      )
    : Math.round(
        780 +
          (intakeSize - MIN_DESIGN_LEVEL) * 2.4 +
          (exhaustHeader - MIN_DESIGN_LEVEL) * 1.7 +
          partHpDelta
      );

  const weightDeltaKg = Number(
    (
      (intakeSize - 80) * 0.12 +
      (turboEnabled ? (turboSize - 80) * 0.18 : 0) -
      (exhaustHeader - 80) * 0.22 +
      partWeightDeltaKg
    ).toFixed(1)
  );
  const engineWeightKg = Number((150 + weightDeltaKg).toFixed(1));
  const thermalImbalance =
    (turboEnabled ? (turboSize - exhaustHeader) * 0.32 : 0) +
    (intakeSize - exhaustHeader) * 0.16;
  const operatingTempC = Number(
    (102 + thermalImbalance * 1.4 + partTempDeltaC + Math.max(0, (dominantEngine - 92) * 0.4)).toFixed(1)
  );
  const reliabilityTempDelta = clampInt(-thermalImbalance * 0.45 - partTempDeltaC * 0.35, -4, 3);
  const chassisWeightDelta =
    Math.abs(weightDeltaKg) >= 1.0 ? clampInt(-weightDeltaKg * 0.3, -2, 2) : 0;

  const responseScore = clampInt(
    75 + partResponseDelta * 3 + Math.round(-Math.max(0, weightDeltaKg) * 0.8),
    40,
    100
  );
  const straightSpeedScore = clampInt(
    75 + partStraightDelta * 3 + Math.round((dominantEngine - 80) * 0.4),
    40,
    100
  );

  const frontWing = design.aero.frontWingAngle;
  const rearWing = design.aero.rearWingAngle;
  const diff = frontWing - rearWing;
  const absDiff = Math.abs(diff);
  const aeroBalancePenalty = absDiff <= 8 ? 0 : Math.min(4, Math.floor((absDiff - 6) / 3));
  const aeroBalanceStatus =
    absDiff <= 8 ? 'optimal' : diff > 0 ? 'front_heavy' : 'rear_heavy';

  const dominantAero = clampInt(
    frontWing * 0.48 +
      rearWing * 0.52 -
      aeroBalancePenalty +
      sidepodMeta.aeroBonus +
      (frontWingPart.aeroDelta || 0) +
      (rearWingPart.aeroDelta || 0) +
      (venturiPart.aeroDelta || 0) +
      (activeAeroPart.aeroDelta || 0) +
      (isElectric ? 0 : exhaustPart.aeroDelta || 0) +
      (coolingPart.aeroDelta || 0) +
      (suspensionPart.aeroDelta || 0) +
      (bargeboardPart.aeroDelta || 0) +
      (floorEdgePart.aeroDelta || 0),
    MIN_DESIGN_LEVEL,
    MAX_DOMINANT_STAT
  );

  const rawChassis =
    (design.chassis.airflowLevel * 0.35 +
      design.chassis.rideHeight * 0.35 +
      design.chassis.sidepodLevel * 0.3) *
      airflowMeta.downforceMultiplier +
    sidepodMeta.chassisBonus +
    (bargeboardPart.chassisDelta || 0) +
    (floorEdgePart.chassisDelta || 0) +
    chassisWeightDelta;
  const dominantChassis = clampInt(rawChassis, MIN_DESIGN_LEVEL, MAX_DOMINANT_STAT);

  const coolingBase = design.reliability.coolingDurability;
  const lubricationLevel = design.reliability.lubricationLevel ?? coolingBase;
  const forgingLevel = design.reliability.forgingLevel ?? coolingBase;
  const reliabilityBase = coolingBase * 0.45 + lubricationLevel * 0.28 + forgingLevel * 0.27;
  const dominantReliability = clampInt(
    reliabilityBase +
      sidepodMeta.coolingDelta * 0.5 +
      reliabilityTempDelta +
      partReliabilityDelta,
    MIN_DESIGN_LEVEL,
    MAX_DOMINANT_STAT
  );

  const greyAreaViolations = [];
  for (const sub of RD_SUBSYSTEMS) {
    if (!engineRdAllowed && sub.department === 'engine') {
      continue;
    }
    if (sub.id === 'turboSize' && !turboEnabled) {
      continue;
    }
    if (sub.id === 'energyMapping' && !ersEnabled) {
      continue;
    }
    const currentLevel = getSubsystemLevel(design, sub.id);
    const allowance = effectiveAllowances[sub.id];
    if (currentLevel > allowance) {
      const excess = currentLevel - allowance;
      greyAreaViolations.push({
        subId: sub.id,
        department: sub.department,
        label: sub.label,
        loopholeLabel: sub.loopholeLabel,
        currentLevel,
        allowance,
        excess,
        compliancePenalty: Math.min(20, excess * 3),
        riskContribution: Number((excess * 0.045).toFixed(3)),
      });
    }
  }

  const totalExcess = greyAreaViolations.reduce((sum, v) => sum + v.excess, 0);
  const totalCompliancePenalty = greyAreaViolations.reduce(
    (sum, v) => sum + v.compliancePenalty,
    0
  );
  const strictness = regulations.scrutineeringStrictness || 'Strict';
  const strictBase = STRICTNESS_DETECTION_BASE[strictness] ?? 0.22;

  const estimatedDetectionProb =
    greyAreaViolations.length === 0
      ? 0
      : Number(
          clampNumber(
            strictBase + greyAreaViolations.length * 0.06 + totalExcess * 0.03,
            0.1,
            0.85
          ).toFixed(2)
        );

  const porpoisingRisk = Number(
    clampNumber(
      Math.max(0, design.chassis.rideHeight - effectiveAllowances.rideHeight) * 0.14 +
        (design.chassis.rideHeight > 92 ? (design.chassis.rideHeight - 92) * 0.04 : 0) +
        ((venturiPart.porpoisingDelta || 0) + (floorEdgePart.porpoisingDelta || 0)) / 100,
      0,
      1
    ).toFixed(2)
  );

  const engineMapping = design.system.engineMapping;
  const energyMapping = design.system.energyMapping;
  const systemRating = clampInt(
    ersEnabled ? engineMapping * 0.55 + energyMapping * 0.45 : engineMapping,
    MIN_DESIGN_LEVEL,
    MAX_DOMINANT_STAT
  );
  const mNorm = clampNumber((engineMapping - 80) / 20, -1.5, 1.25);
  const eNorm = ersEnabled ? clampNumber((energyMapping - 80) / 20, -1.5, 1.25) : 0;

  const kwToHp = (kw) => Math.round(kw * 1.34102);
  const ersRuleStr = String(regulations.ersHybridSystem || '');
  const isUnlimitedErs = isElectric || ersRuleStr.includes('Unlimited') || ersRuleStr.includes('350');
  const regCapKw = !ersEnabled ? 0 : isElectric ? 460 : isUnlimitedErs ? 350 : 160;

  const peakDeployKw = !ersEnabled
    ? 0
    : isUnlimitedErs
    ? Math.round(
        clampNumber(
          (isElectric ? 460 : 365) +
            eNorm * 45 +
            (motorPart.id === 'deploy_winding' ? 18 : -8) +
            (batteryPart.id === 'sprint_cell' ? 16 : 0),
          260,
          560
        )
      )
    : Math.round(
        clampNumber(
          146 +
            eNorm * 12 +
            (motorPart.id === 'deploy_winding' ? 4 : -2) +
            (batteryPart.id === 'sprint_cell' ? 4 : 0),
          115,
          168
        )
      );

  const tractionBoost = (batteryPart.id === 'sprint_cell' ? 0.05 : 0) + clampNumber(eNorm * 0.05, -0.05, 0.07);
  const taperResist = (motorPart.id === 'deploy_winding' ? 0.08 : -0.05) + clampNumber(eNorm * 0.06, -0.06, 0.08);
  const balRatio = clampNumber(0.56 + eNorm * 0.04, 0.45, 0.68);
  const ersSpeedFactors = [
    { speedKmh: 60, factor: clampNumber(0.52 + tractionBoost, 0.35, 0.72) },
    { speedKmh: 100, factor: clampNumber(0.84 + tractionBoost * 0.7, 0.68, 0.96) },
    { speedKmh: 140, factor: 1.0 },
    { speedKmh: 180, factor: 1.0 },
    { speedKmh: 220, factor: 1.0 },
    { speedKmh: 260, factor: 1.0 },
    { speedKmh: 300, factor: clampNumber(0.95 + taperResist * 0.5, 0.76, 1.0) },
    { speedKmh: 330, factor: clampNumber(0.74 + taperResist, 0.44, 0.96) },
    { speedKmh: 360, factor: clampNumber(0.42 + taperResist * 1.2, 0.16, 0.82) },
  ];

  const ersDeploymentProfile = {
    regCapKw,
    peakKw: peakDeployKw,
    peakHp: kwToHp(peakDeployKw),
    points: ersSpeedFactors.map(({ speedKmh, factor }) => {
      const deployKw = Math.round(peakDeployKw * factor);
      const balancedKw = Math.round(deployKw * balRatio);
      return {
        speedKmh,
        deployKw,
        deployHp: kwToHp(deployKw),
        balancedKw,
        balancedHp: kwToHp(balancedKw),
      };
    }),
  };

  const maxHarvestKw = !ersEnabled
    ? 0
    : isUnlimitedErs
    ? Math.round(
        clampNumber(
          (isElectric ? 410 : 330) +
            eNorm * 40 +
            (motorPart.id === 'harvest_winding' ? 28 : 0) +
            (batteryPart.id === 'endurance_pack' ? 14 : -6),
          230,
          490
        )
      )
    : Math.round(
        clampNumber(
          142 +
            eNorm * 14 +
            (motorPart.id === 'harvest_winding' ? 12 : 0) +
            (batteryPart.id === 'endurance_pack' ? 6 : -3),
          105,
          168
        )
      );

  const pushHarvestKw = !ersEnabled
    ? 0
    : Math.round(maxHarvestKw * clampNumber(0.28 + eNorm * 0.04, 0.18, 0.38));
  const balanceHarvestKw = !ersEnabled
    ? 0
    : Math.round(
        maxHarvestKw *
          clampNumber(0.62 + eNorm * 0.05 + (motorPart.id === 'harvest_winding' ? 0.04 : 0), 0.48, 0.76)
      );

  const mgukHarvestProfile = {
    regCapKw,
    maxHarvestKw,
    modes: [
      { mode: 'push', label: 'Push', subLabel: 'Deploy', kw: pushHarvestKw, hp: kwToHp(pushHarvestKw) },
      { mode: 'balance', label: 'Balance', subLabel: 'Balance', kw: balanceHarvestKw, hp: kwToHp(balanceHarvestKw) },
      { mode: 'save', label: 'Save', subLabel: 'Harvest', kw: maxHarvestKw, hp: kwToHp(maxHarvestKw) },
    ],
  };

  const systemTelemetry = {
    ersEnabled,
    systemRating,
    ersDeploymentProfile,
    mgukHarvestProfile,
    parts: {
      batteryType: batteryPart.id,
      motorType: motorPart.id,
      gearboxType: gearboxPart.id,
    },
    engineMap: {
      push: {
        lapDeltaSec: Number((-0.45 - mNorm * 0.12).toFixed(2)),
        wearMult: Number((1.35 - mNorm * 0.08).toFixed(2)),
        mechMult: Number((1.25 - mNorm * 0.1).toFixed(2)),
      },
      balanced: {
        lapDeltaSec: Number((-mNorm * 0.05).toFixed(2)),
        wearMult: Number((1.0 - mNorm * 0.03).toFixed(2)),
        mechMult: Number((1.0 - mNorm * 0.04).toFixed(2)),
      },
      save: {
        lapDeltaSec: Number((0.35 - mNorm * 0.1).toFixed(2)),
        wearMult: Number((0.7 - mNorm * 0.04).toFixed(2)),
        mechMult: Number((0.85 - mNorm * 0.05).toFixed(2)),
      },
    },
    energyMap: {
      deploy: ersEnabled
        ? {
            lapDeltaSec: Number(
              (
                -0.35 -
                eNorm * 0.14 +
                (batteryPart.deployDeltaSec || 0) +
                (motorPart.deployDeltaSec || 0)
              ).toFixed(2)
            ),
            batteryDrain: Math.max(
              12,
              Math.round(25 - eNorm * 5 + (batteryPart.batteryDrainDelta || 0))
            ),
          }
        : { lapDeltaSec: 0, batteryDrain: 0 },
      balanced: ersEnabled
        ? {
            lapDeltaSec: Number((-eNorm * 0.04).toFixed(2)),
            batteryGain: Math.max(2, Math.round(5 + eNorm * 3)),
          }
        : { lapDeltaSec: 0, batteryGain: 0 },
      harvest: ersEnabled
        ? {
            lapDeltaSec: Number((0.2 - eNorm * 0.08).toFixed(2)),
            batteryGain: Math.max(
              10,
              Math.round(20 + eNorm * 6 + (motorPart.harvestGainDelta || 0))
            ),
          }
        : { lapDeltaSec: 0, batteryGain: 0 },
    },
  };

  const chassisTelemetry = {
    partTyreWearDelta: Number(
      ((suspensionPart.tyreWearDelta || 0) + (ballastPart.tyreWearDelta || 0)).toFixed(2)
    ),
    bumpyMechDnfDelta: gearboxPart.bumpyMechDnfDelta || 0,
    heavyBrakeMechDelta: brakePart.heavyBrakeMechDelta || 0,
    parts: {
      bargeboardType: bargeboardPart.id,
      floorEdgeType: floorEdgePart.id,
      suspensionType: suspensionPart.id,
      brakeType: brakePart.id,
      ballastType: ballastPart.id,
    },
  };

  const handlingProfile = {
    frontGrip: frontWing,
    rearDownforce: rearWing,
    straightLineEfficiency: clampInt(100 - (rearWing - 70) * 0.45 - sidepodMeta.dragDelta * 2, 40, 100),
    dirtyAirFactor: airflowMeta.dirtyAirFactor,
    coolingMargin: sidepodMeta.coolingDelta + (coolingPart.coolingMarginDelta || 0),
    porpoisingRisk,
  };

  const reliabilityTelemetry = {
    partMechDnfDelta,
    partReliabilityDelta,
    highGProtection: oilPart.highGProtection || 'Normal',
    parts: {
      coolingType: coolingPart.id,
      lubricationType: oilPart.id,
      forgingType: forgingPart.id,
    },
  };

  const engineTelemetry = {
    isElectric,
    isOpenFormula,
    engineRdAllowed,
    turboEnabled,
    horsepower,
    engineWeightKg,
    weightDeltaKg,
    operatingTempC,
    thermalImbalance: Number(thermalImbalance.toFixed(2)),
    reliabilityTempDelta,
    chassisWeightDelta,
    responseScore,
    straightSpeedScore,
    parts: {
      engineConfig: configPart.id,
      engineVolume: volumePart.id,
      turboCount: turboCountPart.id,
      intakeType: intakePart.id,
      combustionType: combustionPart.id,
      turboType: turboPart.id,
      exhaustType: exhaustPart.id,
    },
  };

  const aeroBalance = {
    diff,
    absDiff,
    penalty: aeroBalancePenalty,
    status: aeroBalanceStatus,
  };

  const dominantStats = {
    engine: dominantEngine,
    aero: dominantAero,
    reliability: dominantReliability,
    chassis: dominantChassis,
  };

  const synergyProfile = evaluateDesignSynergies(design, {
    dominantStats,
    aeroBalance,
    handlingProfile,
    engineTelemetry,
  });

  const aeroTelemetry = {
    frontWingType: frontWingPart.id,
    frontWingLabel: frontWingPart.shortLabel,
    rearWingType: rearWingPart.id,
    rearWingLabel: rearWingPart.shortLabel,
    venturiType: venturiPart.id,
    venturiLabel: venturiPart.shortLabel,
    kerbTolerance: venturiPart.kerbTolerance || 'Normal',
    porpoisingRisk,
    activeAeroRegMode,
    activeAeroMode: activeAeroPart.id,
    activeAeroLabel: activeAeroPart.shortLabel,
    vortexIntensity: activeAeroPart.vortexIntensity ?? 0.65,
    flapOpenDeltaDeg: activeAeroRegMode === 'disabled' ? 0 : activeAeroPart.flapOpenDeltaDeg ?? -10,
  };

  const powerHp = Math.round(
    horsepower + (ersEnabled ? (energyMapping - 80) * 1.2 : 0)
  );
  const chassisWeightKg = Number(
    (
      648 +
      (sidepodMeta.coolingDelta > 0 ? 3 : sidepodMeta.coolingDelta < 0 ? -3 : 0) -
      (design.chassis.rideHeight - 80) * 0.1 +
      (ballastPart.id === 'front_biased' ? 1 : 0) +
      (suspensionPart.id === 'stiff_aero' ? -2 : 0) +
      ((forgingPart.mechDnfDelta || 0) < 0 ? 2 : 0)
    ).toFixed(1)
  );
  const totalWeightKg = Number((engineWeightKg + chassisWeightKg).toFixed(1));
  const powerToWeight = Number(((powerHp / Math.max(1, totalWeightKg)) * 1000).toFixed(1));
  const downforceKg = clampInt(
    (1350 +
      (frontWing - 70) * 14 +
      (rearWing - 70) * 16 +
      (design.chassis.rideHeight - 70) * 9 +
      (design.chassis.airflowLevel - 70) * 7 +
      (sidepodMeta.aeroBonus + sidepodMeta.chassisBonus) * 28 +
      ((frontWingPart.aeroDelta || 0) +
        (rearWingPart.aeroDelta || 0) +
        (venturiPart.aeroDelta || 0) +
        (bargeboardPart.chassisDelta || 0) +
        (floorEdgePart.chassisDelta || 0)) *
        35 -
      aeroBalancePenalty * 35) *
      airflowMeta.downforceMultiplier,
    950,
    2600
  );
  const downforceToWeight = Number(((downforceKg / Math.max(1, totalWeightKg)) * 1000).toFixed(1));
  const dragIndex = Number(
    (
      (rearWing - 75) * 0.35 +
      (frontWing - 75) * 0.15 +
      sidepodMeta.dragDelta * 1.6 -
      (activeAeroRegMode !== 'disabled' && activeAeroPart.id === 'aggressive_flap' ? 2.5 : 0)
    ).toFixed(1)
  );
  const dragKg = clampInt(
    460 +
      (rearWing - 75) * 3.8 +
      (frontWing - 75) * 1.6 +
      sidepodMeta.dragDelta * 18 -
      (activeAeroRegMode !== 'disabled' && activeAeroPart.id === 'aggressive_flap' ? 25 : 0),
    280,
    720
  );
  const downforceToDrag = Number((downforceKg / Math.max(1, dragKg)).toFixed(2));

  const physicsTelemetry = {
    powerHp,
    downforceKg,
    dragKg,
    downforceToDrag,
    engineWeightKg,
    chassisWeightKg,
    totalWeightKg,
    powerToWeight,
    downforceToWeight,
    dragIndex,
  };

  return {
    design,
    dominantStats,
    aeroBalance,
    effectiveAllowances,
    greyAreaViolations,
    isGreyAreaActive: greyAreaViolations.length > 0,
    totalExcess,
    totalCompliancePenalty,
    estimatedDetectionProb,
    handlingProfile,
    aeroTelemetry,
    engineTelemetry,
    reliabilityTelemetry,
    chassisTelemetry,
    systemTelemetry,
    synergyProfile,
    physicsTelemetry,
  };
}

/**
 * Evaluate creative car design synergies and active vehicle archetype from aero, chassis, engine, and cooling choices.
 */
export function evaluateDesignSynergies(carDesign, evalContext = null) {
  const design = normalizeCarDesign(carDesign);
  const sidepodId = design.chassis.sidepodDesign;
  const airflowId = design.chassis.airflowMode;
  const frontWing = design.aero.frontWingAngle;
  const rearWing = design.aero.rearWingAngle;
  const rideHeight = design.chassis.rideHeight;
  const coolingDurability = design.reliability.coolingDurability;

  const sidepodMeta = SIDEPOD_DESIGNS[sidepodId] || SIDEPOD_DESIGNS.downwash;
  const straightLineEff =
    evalContext?.handlingProfile?.straightLineEfficiency ??
    clampInt(100 - (rearWing - 70) * 0.45 - sidepodMeta.dragDelta * 2, 40, 100);
  const horsepower = evalContext?.engineTelemetry?.horsepower ?? 890;
  const weightDeltaKg = evalContext?.engineTelemetry?.weightDeltaKg ?? 0;
  const operatingTempC = evalContext?.engineTelemetry?.operatingTempC ?? 102;
  const reliabilityTempDelta = evalContext?.engineTelemetry?.reliabilityTempDelta ?? 0;
  const responseScore = evalContext?.engineTelemetry?.responseScore ?? 75;
  const straightSpeedScore = evalContext?.engineTelemetry?.straightSpeedScore ?? 75;
  const aeroBalanceStatus =
    evalContext?.aeroBalance?.status ?? (Math.abs(frontWing - rearWing) <= 8 ? 'optimal' : 'imbalanced');

  const lowDrag = clampInt(
    straightLineEff * 0.52 +
      straightSpeedScore * 0.22 +
      (sidepodId === 'zeropod' ? 16 : sidepodId === 'downwash' ? 6 : 0) +
      Math.max(0, (horsepower - 870) * 0.3) +
      Math.max(0, frontWing - rearWing) * 1.4,
    25,
    100
  );

  const agility = clampInt(
    50 +
      Math.round((responseScore - 75) * 0.55) +
      (sidepodId === 'aggressive_undercut' ? 14 : sidepodId === 'inwash_bathtub' ? 6 : 0) +
      (frontWing > rearWing ? 8 : 0) +
      (rideHeight >= 85 ? 10 : Math.max(0, (rideHeight - 75) * 0.8)) +
      (weightDeltaKg <= -0.8 ? Math.min(14, Math.round(Math.abs(weightDeltaKg) * 6)) : 0),
    25,
    100
  );

  const endurance = clampInt(
    60 +
      (sidepodId === 'inwash_bathtub' ? 14 : sidepodId === 'downwash' ? 5 : 0) +
      Math.max(0, (coolingDurability - 75) * 0.9) +
      (reliabilityTempDelta > 0 ? reliabilityTempDelta * 6 : 0) +
      (operatingTempC <= 102 ? 8 : 0),
    25,
    100
  );

  const racecraft = clampInt(
    60 +
      (airflowId === 'inwash' ? 14 : 2) +
      (aeroBalanceStatus === 'optimal' ? 10 : 0) +
      (lowDrag >= 65 ? 8 : 0) +
      (frontWing >= 82 && rearWing >= 82 ? 5 : 0),
    25,
    100
  );

  const activeSynergies = [];

  if (
    (sidepodId === 'zeropod' || rearWing <= frontWing - 3 || straightLineEff >= 90) &&
    horsepower >= 890
  ) {
    activeSynergies.push({
      id: 'low_drag_rocket',
      label: 'Low-Drag Rocket',
      desc: 'Kombinasi drag rendah & tenaga puncak memberi kecepatan lurus superior.',
      circuitBonusType: 'high_speed',
      trackBonusDelta: 0.65,
      tyreWearDelta: 0,
      mechDnfDelta: 0,
      overtakeDelta: 0.02,
    });
  }

  if (
    (sidepodId === 'aggressive_undercut' || frontWing >= rearWing + 2) &&
    (weightDeltaKg <= -0.8 || rideHeight >= 86)
  ) {
    activeSynergies.push({
      id: 'cornering_scalpel',
      label: 'Cornering Scalpel',
      desc: 'Front-end tajam + lantai gesit mengunci grip di tikungan teknis & menghemat ban.',
      circuitBonusType: 'high_downforce',
      trackBonusDelta: 0.55,
      tyreWearDelta: -0.03,
      mechDnfDelta: 0,
      overtakeDelta: 0,
    });
  }

  if (
    (sidepodId === 'inwash_bathtub' || coolingDurability >= 86) &&
    operatingTempC <= 102.5
  ) {
    activeSynergies.push({
      id: 'endurance_tank',
      label: 'Endurance Tank',
      desc: 'Pendinginan masif & suhu kerja rendah memangkas risiko DNF mekanis secara signifikan.',
      circuitBonusType: 'balanced',
      trackBonusDelta: 0.2,
      tyreWearDelta: 0,
      mechDnfDelta: -0.08,
      overtakeDelta: 0,
    });
  }

  if (
    airflowId === 'inwash' &&
    aeroBalanceStatus === 'optimal' &&
    (straightLineEff >= 85 || sidepodId === 'zeropod')
  ) {
    activeSynergies.push({
      id: 'slipstream_hunter',
      label: 'Slipstream Hunter',
      desc: 'Airflow Inwash bersih + aero seimbang mempermudah duel menyalip jarak dekat.',
      circuitBonusType: null,
      trackBonusDelta: 0.15,
      tyreWearDelta: 0,
      mechDnfDelta: 0,
      overtakeDelta: 0.06,
    });
  }

  const archetype =
    activeSynergies[0]?.label ||
    (lowDrag >= agility && lowDrag >= endurance && lowDrag >= 78
      ? 'Top-Speed Specialist'
      : agility >= endurance && agility >= 78
      ? 'Technical Cornering'
      : endurance >= 78
      ? 'Endurance Cruiser'
      : 'Balanced All-Rounder');

  return {
    archetype,
    indices: {
      lowDrag,
      agility,
      endurance,
      racecraft,
    },
    activeSynergies,
  };
}

/**
 * Clamp one sub-component (or all over-allowance sub-components) down to FIA legal allowance.
 */
export function detuneDesignToLegal(carDesign, regulations = {}, subId = null) {
  const nextDesign = normalizeCarDesign(carDesign);
  const { effectiveAllowances } = evaluateCarDesign(nextDesign, regulations);

  const targets = subId ? RD_SUBSYSTEMS.filter((s) => s.id === subId) : RD_SUBSYSTEMS;
  for (const sub of targets) {
    const current = getSubsystemLevel(nextDesign, sub.id);
    const legalMax = effectiveAllowances[sub.id];
    if (current > legalMax) {
      setSubsystemLevel(nextDesign, sub.id, legalMax);
    }
  }

  return nextDesign;
}

const RD_LOOPHOLE_LABELS = new Set([
  ...RD_SUBSYSTEMS.map((s) => s.loopholeLabel),
  'Fuel-Flow Sensor / Compression Bypass',
]);

/**
 * Sync activeLoopholes with current R&D over-allowance violations while preserving unrelated labels.
 */
export function syncTeamLoopholesWithDesign(existingLoopholes = [], greyAreaViolations = []) {
  const preserved = (existingLoopholes || []).filter((lbl) => lbl && !RD_LOOPHOLE_LABELS.has(lbl));
  const violationLabels = (greyAreaViolations || [])
    .map((v) => v?.loopholeLabel)
    .filter(Boolean);
  return Array.from(new Set([...preserved, ...violationLabels]));
}

/**
 * Sync one department of a carDesign to match a target dominant stat (e.g. Customer Parts or legacy R&D)
 * while preserving existing chassis philosophy choices.
 */
export function applyStatToCarDesignDepartment(carDesign, department, targetStat) {
  const design = normalizeCarDesign(carDesign);
  if (!VALID_DEPARTMENTS.has(department)) {
    return design;
  }

  const derived = createCarDesignFromPerformance(
    { [department]: clampInt(targetStat, MIN_DESIGN_LEVEL, MAX_DOMINANT_STAT) },
    {
      airflowMode: design.chassis.airflowMode,
      sidepodDesign: design.chassis.sidepodDesign,
    }
  );

  return {
    ...design,
    [department]: derived[department],
  };
}

/**
 * Read the numeric level of a specific sub-component from a normalized carDesign.
 */
export function getSubsystemLevelValue(carDesign, subId) {
  const design = normalizeCarDesign(carDesign);
  return getSubsystemLevel(design, subId);
}

/**
 * Return a cloned carDesign with a single sub-component updated (plus optional chassis philosophy override).
 */
export function applySubsystemValueToCarDesign(
  carDesign,
  subId,
  nextLevel,
  philosophyOverride = {}
) {
  const base = normalizeCarDesign(carDesign);
  const nextDesign = {
    aero: { ...base.aero },
    chassis: { ...base.chassis },
    engine: { ...base.engine },
    reliability: { ...base.reliability },
    system: { ...base.system },
  };
  setSubsystemLevel(nextDesign, subId, nextLevel);

  const override = philosophyOverride && typeof philosophyOverride === 'object' ? philosophyOverride : {};
  if (subId === 'frontWingAngle') {
    if (AERO_FRONT_WING_PARTS[override.frontWingType]) {
      nextDesign.aero.frontWingType = override.frontWingType;
    }
    if (AERO_VENTURI_PARTS[override.venturiType]) {
      nextDesign.aero.venturiType = override.venturiType;
    }
  }
  if (subId === 'rearWingAngle') {
    if (AERO_REAR_WING_PARTS[override.rearWingType]) {
      nextDesign.aero.rearWingType = override.rearWingType;
    }
    if (AERO_ACTIVE_MODE_PARTS[override.activeAeroMode]) {
      nextDesign.aero.activeAeroMode = override.activeAeroMode;
    }
  }
  if (subId === 'chassisAirflow') {
    if (AIRFLOW_MODES[override.airflowMode]) {
      nextDesign.chassis.airflowMode = override.airflowMode;
    }
    if (CHASSIS_BARGEBOARD_PARTS[override.bargeboardType]) {
      nextDesign.chassis.bargeboardType = override.bargeboardType;
    }
    if (CHASSIS_FLOOR_EDGE_PARTS[override.floorEdgeType]) {
      nextDesign.chassis.floorEdgeType = override.floorEdgeType;
    }
  }
  if (subId === 'sidepod' && SIDEPOD_DESIGNS[override.sidepodDesign]) {
    nextDesign.chassis.sidepodDesign = override.sidepodDesign;
  }
  if (subId === 'intakeSize') {
    if (ENGINE_CONFIG_PARTS[override.engineConfig]) {
      nextDesign.engine.engineConfig = override.engineConfig;
    }
    if (ENGINE_VOLUME_PARTS[override.engineVolume]) {
      nextDesign.engine.engineVolume = override.engineVolume;
    }
    if (ENGINE_TURBO_COUNT_PARTS[override.turboCount]) {
      nextDesign.engine.turboCount = override.turboCount;
    }
    if (ENGINE_INTAKE_PARTS[override.intakeType]) {
      nextDesign.engine.intakeType = override.intakeType;
    }
  }
  if (subId === 'combustionChamber' && ENGINE_COMBUSTION_PARTS[override.combustionType]) {
    nextDesign.engine.combustionType = override.combustionType;
  }
  if (subId === 'turboSize') {
    if (ENGINE_TURBO_COUNT_PARTS[override.turboCount]) {
      nextDesign.engine.turboCount = override.turboCount;
    }
    if (ENGINE_TURBO_PARTS[override.turboType]) {
      nextDesign.engine.turboType = override.turboType;
    }
  }
  if (subId === 'exhaustHeader' && ENGINE_EXHAUST_PARTS[override.exhaustType]) {
    nextDesign.engine.exhaustType = override.exhaustType;
  }
  if (subId === 'coolingDurability' && RELIABILITY_COOLING_PARTS[override.coolingType]) {
    nextDesign.reliability.coolingType = override.coolingType;
  }
  if (subId === 'lubricationSystem' && RELIABILITY_OIL_PARTS[override.lubricationType]) {
    nextDesign.reliability.lubricationType = override.lubricationType;
  }
  if (subId === 'internalForging' && RELIABILITY_FORGING_PARTS[override.forgingType]) {
    nextDesign.reliability.forgingType = override.forgingType;
  }
  if (subId === 'rideHeight') {
    if (CHASSIS_SUSPENSION_PARTS[override.suspensionType]) {
      nextDesign.chassis.suspensionType = override.suspensionType;
    }
    if (CHASSIS_BRAKE_PARTS[override.brakeType]) {
      nextDesign.chassis.brakeType = override.brakeType;
    }
    if (CHASSIS_BALLAST_PARTS[override.ballastType]) {
      nextDesign.chassis.ballastType = override.ballastType;
    }
  }
  if (subId === 'engineMapping' && SYSTEM_GEARBOX_PARTS[override.gearboxType]) {
    nextDesign.system.gearboxType = override.gearboxType;
  }
  if (subId === 'energyMapping') {
    if (SYSTEM_BATTERY_PARTS[override.batteryType]) {
      nextDesign.system.batteryType = override.batteryType;
    }
    if (SYSTEM_MOTOR_PARTS[override.motorType]) {
      nextDesign.system.motorType = override.motorType;
    }
  }
  return nextDesign;
}

function mergeDepartmentDesign(currentDesign, department, targetDepartmentDesign = {}) {
  const curDept = currentDesign[department] || {};
  const patch = targetDepartmentDesign && typeof targetDepartmentDesign === 'object' ? targetDepartmentDesign : {};

  if (department === 'aero') {
    return {
      frontWingType: AERO_FRONT_WING_PARTS[patch.frontWingType]
        ? patch.frontWingType
        : curDept.frontWingType,
      rearWingType: AERO_REAR_WING_PARTS[patch.rearWingType]
        ? patch.rearWingType
        : curDept.rearWingType,
      frontWingAngle: clampInt(patch.frontWingAngle ?? curDept.frontWingAngle, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      rearWingAngle: clampInt(patch.rearWingAngle ?? curDept.rearWingAngle, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      venturiType: AERO_VENTURI_PARTS[patch.venturiType] ? patch.venturiType : curDept.venturiType,
      activeAeroMode: AERO_ACTIVE_MODE_PARTS[patch.activeAeroMode]
        ? patch.activeAeroMode
        : curDept.activeAeroMode,
      macarenaRotationDir: patch.macarenaRotationDir === 'ccw'
        ? 'ccw'
        : patch.macarenaRotationDir === 'cw'
        ? 'cw'
        : curDept.macarenaRotationDir || 'cw',
    };
  }
  if (department === 'chassis') {
    return {
      airflowMode: AIRFLOW_MODES[patch.airflowMode] ? patch.airflowMode : curDept.airflowMode,
      airflowLevel: clampInt(patch.airflowLevel ?? curDept.airflowLevel, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      bargeboardType: CHASSIS_BARGEBOARD_PARTS[patch.bargeboardType]
        ? patch.bargeboardType
        : curDept.bargeboardType,
      floorEdgeType: CHASSIS_FLOOR_EDGE_PARTS[patch.floorEdgeType]
        ? patch.floorEdgeType
        : curDept.floorEdgeType,
      rideHeight: clampInt(patch.rideHeight ?? curDept.rideHeight, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      sidepodDesign: SIDEPOD_DESIGNS[patch.sidepodDesign] ? patch.sidepodDesign : curDept.sidepodDesign,
      sidepodLevel: clampInt(patch.sidepodLevel ?? curDept.sidepodLevel, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
      suspensionType: CHASSIS_SUSPENSION_PARTS[patch.suspensionType]
        ? patch.suspensionType
        : curDept.suspensionType,
      brakeType: CHASSIS_BRAKE_PARTS[patch.brakeType] ? patch.brakeType : curDept.brakeType,
      ballastType: CHASSIS_BALLAST_PARTS[patch.ballastType] ? patch.ballastType : curDept.ballastType,
    };
  }
  if (department === 'engine') {
    return {
      engineConfig: ENGINE_CONFIG_PARTS[patch.engineConfig]
        ? patch.engineConfig
        : curDept.engineConfig,
      engineVolume: ENGINE_VOLUME_PARTS[patch.engineVolume]
        ? patch.engineVolume
        : curDept.engineVolume,
      turboCount: ENGINE_TURBO_COUNT_PARTS[patch.turboCount]
        ? patch.turboCount
        : curDept.turboCount,
      intakeType: ENGINE_INTAKE_PARTS[patch.intakeType] ? patch.intakeType : curDept.intakeType,
      combustionType: ENGINE_COMBUSTION_PARTS[patch.combustionType]
        ? patch.combustionType
        : curDept.combustionType,
      turboType: ENGINE_TURBO_PARTS[patch.turboType] ? patch.turboType : curDept.turboType,
      exhaustType: ENGINE_EXHAUST_PARTS[patch.exhaustType] ? patch.exhaustType : curDept.exhaustType,
      intakeSize: clampInt(
        patch.intakeSize ?? patch.powerUnit ?? curDept.intakeSize,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      combustionLevel: clampInt(
        patch.combustionLevel ?? patch.powerUnit ?? curDept.combustionLevel,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      turboSize: clampInt(
        patch.turboSize ?? patch.powerUnit ?? curDept.turboSize,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
      exhaustHeader: clampInt(
        patch.exhaustHeader ?? patch.powerUnit ?? curDept.exhaustHeader,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
    };
  }
  if (department === 'reliability') {
    return {
      coolingType: RELIABILITY_COOLING_PARTS[patch.coolingType]
        ? patch.coolingType
        : curDept.coolingType,
      lubricationType: RELIABILITY_OIL_PARTS[patch.lubricationType]
        ? patch.lubricationType
        : curDept.lubricationType,
      forgingType: RELIABILITY_FORGING_PARTS[patch.forgingType]
        ? patch.forgingType
        : curDept.forgingType,
      coolingDurability: clampInt(
        patch.coolingDurability ?? curDept.coolingDurability,
        MIN_DESIGN_LEVEL,
        MAX_DESIGN_LEVEL
      ),
    };
  }
  return {
    batteryType: SYSTEM_BATTERY_PARTS[patch.batteryType] ? patch.batteryType : curDept.batteryType,
    motorType: SYSTEM_MOTOR_PARTS[patch.motorType] ? patch.motorType : curDept.motorType,
    gearboxType: SYSTEM_GEARBOX_PARTS[patch.gearboxType] ? patch.gearboxType : curDept.gearboxType,
    engineMapping: clampInt(patch.engineMapping ?? curDept.engineMapping, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
    energyMapping: clampInt(patch.energyMapping ?? curDept.energyMapping, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL),
  };
}

function buildDesignRdLabel(department, changes, philosophyChanges) {
  const deptName = DEPT_DISPLAY_NAMES[department] || department;
  const parts = [];
  for (const ch of philosophyChanges) {
    parts.push(ch.toLabel || ch.to);
  }
  for (const c of changes) {
    const sign = c.delta > 0 ? '+' : '';
    parts.push(`${sign}${c.delta} ${c.label}`);
  }
  const hasPhilosophy = philosophyChanges.length > 0;
  const prefix = hasPhilosophy ? `Rombak ${deptName}` : `Upgrade ${deptName}`;
  return parts.length > 0 ? `${prefix} (${parts.join(', ')})` : prefix;
}

/**
 * Compute dynamic R&D cost, GP duration (capped at 5 GP), correlation rate, and Grey Area impact
 * for applying sub-component and philosophy changes to a department.
 */
export function quoteDesignRdProject(team, department, targetDepartmentDesign, regulations = {}) {
  if (!team || !team.performance) {
    return { ok: false, reason: 'Data tim tidak valid.' };
  }
  if (!VALID_DEPARTMENTS.has(department)) {
    return { ok: false, reason: 'Departemen R&D tidak dikenali.' };
  }
  if (department === 'engine' && !isEngineRdAllowedByRegulations(regulations)) {
    return {
      ok: false,
      reason: 'Regulasi Full Electric (EV) aktif — seluruh opsi R&D Mesin (ICE) dinonaktifkan.',
    };
  }

  const isOpenFormula = isOpenEngineFormulaByRegulations(regulations);
  const turboAllowed = isTurboAllowedByRegulations(regulations);
  const currentDesign = ensureTeamCarDesign(team);
  const nextDept = mergeDepartmentDesign(currentDesign, department, targetDepartmentDesign);
  if (department === 'engine' && !isOpenFormula) {
    nextDept.engineConfig = currentDesign.engine.engineConfig;
    nextDept.engineVolume = currentDesign.engine.engineVolume;
    nextDept.turboCount = currentDesign.engine.turboCount;
  }
  const effectiveTurboAllowed =
    turboAllowed && !(isOpenFormula && nextDept.turboCount === 'na');
  if (department === 'engine' && !effectiveTurboAllowed) {
    nextDept.turboSize = currentDesign.engine.turboSize;
    nextDept.turboType = currentDesign.engine.turboType;
  }
  const ersAllowed = isErsAllowedByRegulations(regulations);
  const activeAeroRegMode = getActiveAeroRegulationMode(regulations);
  if (department === 'aero' && activeAeroRegMode === 'disabled') {
    nextDept.activeAeroMode = currentDesign.aero.activeAeroMode;
  }
  if (department === 'system' && !ersAllowed) {
    nextDept.energyMapping = currentDesign.system.energyMapping;
    nextDept.batteryType = currentDesign.system.batteryType;
    nextDept.motorType = currentDesign.system.motorType;
  }
  const projectedDesign = {
    ...currentDesign,
    [department]: nextDept,
  };

  const deptSubs = RD_SUBSYSTEMS.filter((s) => s.department === department);
  const changes = [];
  let totalPositiveDelta = 0;
  let totalNegativeDelta = 0;

  for (const sub of deptSubs) {
    const from = getSubsystemLevel(currentDesign, sub.id);
    const to = getSubsystemLevel(projectedDesign, sub.id);
    const delta = to - from;
    if (delta !== 0) {
      changes.push({
        subId: sub.id,
        label: sub.shortLabel,
        from,
        to,
        delta,
      });
      if (delta > 0) totalPositiveDelta += delta;
      else totalNegativeDelta += Math.abs(delta);
    }
  }

  const philosophyChanges = [];
  const airflowModeChanged =
    department === 'chassis' && projectedDesign.chassis.airflowMode !== currentDesign.chassis.airflowMode;
  const sidepodDesignChanged =
    department === 'chassis' && projectedDesign.chassis.sidepodDesign !== currentDesign.chassis.sidepodDesign;

  if (airflowModeChanged) {
    const fromMode = AIRFLOW_MODES[currentDesign.chassis.airflowMode];
    const toMode = AIRFLOW_MODES[projectedDesign.chassis.airflowMode];
    philosophyChanges.push({
      key: 'airflowMode',
      from: currentDesign.chassis.airflowMode,
      to: projectedDesign.chassis.airflowMode,
      label: `Airflow: ${toMode?.label || projectedDesign.chassis.airflowMode}`,
      toLabel: toMode?.id === 'outwash' ? 'Outwash' : 'Inwash',
      fromLabel: fromMode?.label || currentDesign.chassis.airflowMode,
    });
  }

  if (sidepodDesignChanged) {
    const fromSidepod = SIDEPOD_DESIGNS[currentDesign.chassis.sidepodDesign];
    const toSidepod = SIDEPOD_DESIGNS[projectedDesign.chassis.sidepodDesign];
    philosophyChanges.push({
      key: 'sidepodDesign',
      from: currentDesign.chassis.sidepodDesign,
      to: projectedDesign.chassis.sidepodDesign,
      label: `Sidepod: ${toSidepod?.label || projectedDesign.chassis.sidepodDesign}`,
      toLabel: toSidepod?.label?.split(' (')[0] || projectedDesign.chassis.sidepodDesign,
      fromLabel: fromSidepod?.label || currentDesign.chassis.sidepodDesign,
    });
  }

  let enginePartRetoolCost = 0;
  let enginePartComplexity = 0;
  if (
    department === 'aero' ||
    department === 'engine' ||
    department === 'reliability' ||
    department === 'chassis' ||
    department === 'system'
  ) {
    const partSpecsByDept = {
      aero: [
        { key: 'frontWingType', catalog: AERO_FRONT_WING_PARTS, title: 'Front Wing' },
        { key: 'rearWingType', catalog: AERO_REAR_WING_PARTS, title: 'Rear Wing' },
        { key: 'venturiType', catalog: AERO_VENTURI_PARTS, title: 'Venturi Tunnel' },
        ...(activeAeroRegMode !== 'disabled'
          ? [
              {
                key: 'activeAeroMode',
                catalog: getAeroActiveModeCatalog(regulations),
                title: activeAeroRegMode === 'active_aero' ? 'Active Aero' : 'DRS Mode',
              },
            ]
          : []),
      ],
      engine: [
        ...(isOpenFormula
          ? [
              { key: 'engineConfig', catalog: ENGINE_CONFIG_PARTS, title: 'Konfigurasi Mesin' },
              { key: 'engineVolume', catalog: ENGINE_VOLUME_PARTS, title: 'Volume Mesin' },
              { key: 'turboCount', catalog: ENGINE_TURBO_COUNT_PARTS, title: 'Jumlah Turbo' },
            ]
          : []),
        { key: 'intakeType', catalog: ENGINE_INTAKE_PARTS, title: 'Intake' },
        { key: 'combustionType', catalog: ENGINE_COMBUSTION_PARTS, title: 'Ruang Bakar' },
        ...(effectiveTurboAllowed
          ? [{ key: 'turboType', catalog: ENGINE_TURBO_PARTS, title: 'Turbo' }]
          : []),
        { key: 'exhaustType', catalog: ENGINE_EXHAUST_PARTS, title: 'Exhaust' },
      ],
      reliability: [
        { key: 'coolingType', catalog: RELIABILITY_COOLING_PARTS, title: 'Cooling' },
        { key: 'lubricationType', catalog: RELIABILITY_OIL_PARTS, title: 'Dry Sump Oil' },
        { key: 'forgingType', catalog: RELIABILITY_FORGING_PARTS, title: 'Internal Forging' },
      ],
      chassis: [
        { key: 'bargeboardType', catalog: CHASSIS_BARGEBOARD_PARTS, title: 'Bargeboard' },
        { key: 'floorEdgeType', catalog: CHASSIS_FLOOR_EDGE_PARTS, title: 'Floor Edge' },
        { key: 'suspensionType', catalog: CHASSIS_SUSPENSION_PARTS, title: 'Suspensi' },
        { key: 'brakeType', catalog: CHASSIS_BRAKE_PARTS, title: 'Rem' },
        { key: 'ballastType', catalog: CHASSIS_BALLAST_PARTS, title: 'Distribusi Bobot' },
      ],
      system: [
        ...(ersAllowed
          ? [
              { key: 'batteryType', catalog: SYSTEM_BATTERY_PARTS, title: 'Baterai' },
              { key: 'motorType', catalog: SYSTEM_MOTOR_PARTS, title: 'Motor ERS' },
            ]
          : []),
        { key: 'gearboxType', catalog: SYSTEM_GEARBOX_PARTS, title: 'Gearbox' },
      ],
    };
    const partSpecs = partSpecsByDept[department] || [];
    for (const spec of partSpecs) {
      const fromId = currentDesign[department][spec.key];
      const toId = projectedDesign[department][spec.key];
      if (fromId !== toId) {
        const toPart = spec.catalog[toId];
        const fromPart = spec.catalog[fromId];
        philosophyChanges.push({
          key: spec.key,
          from: fromId,
          to: toId,
          label: `${spec.title}: ${toPart?.label || toId}`,
          toLabel: toPart?.shortLabel || toId,
          fromLabel: fromPart?.shortLabel || fromId,
        });
        enginePartRetoolCost += toPart?.retoolCost || 2_500_000;
        enginePartComplexity += 2;
      }
    }
  }

  if (changes.length === 0 && philosophyChanges.length === 0) {
    return { ok: false, reason: 'Belum ada perubahan desain untuk diterapkan.' };
  }

  const currentEval = evaluateCarDesign(currentDesign, regulations);
  const projectedEval = evaluateCarDesign(projectedDesign, regulations);

  const currentDeptViolations = currentEval.greyAreaViolations.filter(
    (v) => v.department === department
  );
  const departmentViolations = projectedEval.greyAreaViolations.filter(
    (v) => v.department === department
  );
  const currentDeptExcess = currentDeptViolations.reduce((sum, v) => sum + v.excess, 0);
  const projectedDeptExcess = departmentViolations.reduce((sum, v) => sum + v.excess, 0);
  const addedGreyExcess = Math.max(0, projectedDeptExcess - currentDeptExcess);

  let cost;
  let durationRaces;
  let correlationSuccessRate;

  if (totalPositiveDelta === 0 && philosophyChanges.length === 0) {
    cost = 1_500_000;
    durationRaces = 1;
    correlationSuccessRate = 0.98;
  } else {
    const baseDeltaCost =
      totalPositiveDelta * (DESIGN_RD_BASE_COST_PER_PT[department] || 2_600_000);
    const retoolCost =
      (airflowModeChanged ? PHILOSOPHY_RETOOL_COSTS.airflowMode : 0) +
      (sidepodDesignChanged ? PHILOSOPHY_RETOOL_COSTS.sidepodDesign : 0) +
      enginePartRetoolCost;

    const positiveTargets = changes.filter((c) => c.delta > 0).map((c) => c.to);
    const maxTarget =
      positiveTargets.length > 0
        ? Math.max(...positiveTargets)
        : Math.max(...deptSubs.map((s) => getSubsystemLevel(projectedDesign, s.id)));

    let tierMultiplier = 1;
    if (maxTarget >= 92) {
      tierMultiplier = 1.25;
    } else if (maxTarget >= 85) {
      tierMultiplier = 1.12;
    }

    const greySurcharge = addedGreyExcess * GREY_AREA_EXCESS_SURCHARGE_PER_PT;
    cost = Math.max(
      2_000_000,
      Math.round(((baseDeltaCost + retoolCost) * tierMultiplier + greySurcharge) / 100_000) * 100_000
    );

    const complexity =
      totalPositiveDelta +
      (airflowModeChanged ? 3 : 0) +
      (sidepodDesignChanged ? 4 : 0) +
      enginePartComplexity +
      (addedGreyExcess > 0 ? 1 : 0);

    if (complexity <= 2) durationRaces = 1;
    else if (complexity <= 4) durationRaces = 2;
    else if (complexity <= 7) durationRaces = 3;
    else if (complexity <= 10) durationRaces = 4;
    else durationRaces = MAX_RD_DURATION_RACES;

    const baseCorr = DURATION_CORRELATION_RATES[durationRaces] ?? 0.62;
    correlationSuccessRate = Number(
      clampNumber(baseCorr - (addedGreyExcess > 0 ? 0.03 : 0), 0.55, 0.95).toFixed(2)
    );
  }

  const currentDominantStat =
    department === 'system'
      ? currentEval.systemTelemetry.systemRating
      : currentEval.dominantStats[department];
  const projectedDominantStat =
    department === 'system'
      ? projectedEval.systemTelemetry.systemRating
      : projectedEval.dominantStats[department];

  return {
    ok: true,
    department,
    label: buildDesignRdLabel(department, changes, philosophyChanges),
    cost,
    durationRaces,
    correlationSuccessRate,
    changes,
    philosophyChanges,
    totalPositiveDelta,
    totalNegativeDelta,
    currentDominantStat,
    projectedDominantStat,
    dominantDelta: projectedDominantStat - currentDominantStat,
    targetDepartmentDesign: nextDept,
    projectedDesign,
    projectedEval,
    entersGreyArea: departmentViolations.length > 0,
    addedGreyExcess,
    departmentViolations,
  };
}

const VALID_ENGINE_MODES = new Set(['conserve', 'balanced', 'push']);
const VALID_ENERGY_MODES = new Set(['harvest', 'balanced', 'deploy']);

export const DEFAULT_CAR_SETUP = {
  wingTrim: 0,
  rideHeightTrim: 0,
  coolingTrim: 0,
  startEngineMode: 'balanced',
  startEnergyMode: 'balanced',
};

/**
 * Normalize race-weekend garage setup values into valid integer bounds.
 */
export function normalizeCarSetup(setup = {}) {
  const s = setup && typeof setup === 'object' ? setup : {};
  return {
    wingTrim: clampInt(s.wingTrim ?? DEFAULT_CAR_SETUP.wingTrim, -3, 3),
    rideHeightTrim: clampInt(s.rideHeightTrim ?? DEFAULT_CAR_SETUP.rideHeightTrim, -2, 2),
    coolingTrim: clampInt(s.coolingTrim ?? DEFAULT_CAR_SETUP.coolingTrim, -2, 2),
    startEngineMode: VALID_ENGINE_MODES.has(s.startEngineMode)
      ? s.startEngineMode
      : DEFAULT_CAR_SETUP.startEngineMode,
    startEnergyMode: VALID_ENERGY_MODES.has(s.startEnergyMode)
      ? s.startEnergyMode
      : DEFAULT_CAR_SETUP.startEnergyMode,
  };
}

/**
 * Classify a circuit into a technical archetype for car setup and design matching.
 */
export function classifyCircuitProfile(circuit = null) {
  const text = `${circuit?.type || ''} ${circuit?.characteristics || ''} ${circuit?.name || ''}`;
  if (/street|monaco|singapore|tight|twisty|slow|technical|high downforce|bumpy/i.test(text)) {
    return {
      archetype: 'high_downforce',
      label: 'High Downforce / Teknis',
      idealWingTrim: 2,
      idealRideHeightTrim: 1,
      isBumpy: true,
    };
  }
  if (
    /ultra high speed|temple of speed|slipstream|power|long straight|high speed/i.test(text) ||
    ((circuit?.turns ?? 16) <= 13 && (circuit?.lengthKm ?? 5) >= 4.5)
  ) {
    return {
      archetype: 'high_speed',
      label: 'High Speed / Low Drag',
      idealWingTrim: -2,
      idealRideHeightTrim: -1,
      isBumpy: false,
    };
  }
  return {
    archetype: 'balanced',
    label: 'Seimbang / All-Round',
    idealWingTrim: 0,
    idealRideHeightTrim: 0,
    isBumpy: false,
  };
}

/**
 * Compute an engineer-recommended instant garage setup for the given design, circuit, and regulations.
 */
export function getRecommendedCarSetup(carDesign, circuit = null, regulations = {}) {
  const profile = classifyCircuitProfile(circuit);
  const evalRes = evaluateCarDesign(carDesign, regulations);
  const sidepodId = evalRes.design.chassis.sidepodDesign;

  let wingTrim = profile.idealWingTrim;
  if (sidepodId === 'zeropod' && profile.archetype === 'high_downforce') {
    wingTrim += 1;
  } else if (sidepodId === 'inwash_bathtub' && profile.archetype === 'high_speed') {
    wingTrim -= 1;
  }

  const rideHeightTrim =
    profile.isBumpy && evalRes.handlingProfile.porpoisingRisk > 0.15
      ? 2
      : profile.idealRideHeightTrim;

  const coolingMargin = evalRes.handlingProfile.coolingMargin;
  const coolingTrim =
    coolingMargin <= -3
      ? 1
      : profile.archetype === 'high_speed' && coolingMargin >= 2
      ? -1
      : 0;

  return normalizeCarSetup({
    wingTrim,
    rideHeightTrim,
    coolingTrim,
    startEngineMode: 'balanced',
    startEnergyMode: profile.archetype === 'high_speed' ? 'deploy' : 'balanced',
  });
}

/**
 * Evaluate how well a team's R&D carDesign and instant carSetup match a target circuit,
 * returning an effective rating delta and non-pace simulation multipliers.
 */
export function evaluateTrackMatch(team, circuit = null, regulations = {}, setupOverride = null) {
  const design = ensureTeamCarDesign(team);
  const setup = normalizeCarSetup(setupOverride ?? team?.carSetup);
  const evalRes = evaluateCarDesign(design, regulations);
  const profile = classifyCircuitProfile(circuit);
  const sidepodMeta = SIDEPOD_DESIGNS[design.chassis.sidepodDesign];
  const airflowMeta = AIRFLOW_MODES[design.chassis.airflowMode];
  const porpoisingRisk = evalRes.handlingProfile.porpoisingRisk || 0;

  // 1. Wing & sidepod alignment
  const wingDist = Math.abs(setup.wingTrim - profile.idealWingTrim);
  let delta = 1.1 - wingDist * 0.45;

  const straightSpeedScore = evalRes.engineTelemetry?.straightSpeedScore ?? 75;
  const responseScore = evalRes.engineTelemetry?.responseScore ?? 75;
  const venturiType = evalRes.aeroTelemetry?.venturiType || design.aero.venturiType;
  const activeAeroMode = evalRes.aeroTelemetry?.activeAeroMode || design.aero.activeAeroMode;
  const activeAeroRegMode = evalRes.aeroTelemetry?.activeAeroRegMode || 'disabled';

  if (profile.archetype === 'high_speed') {
    if (sidepodMeta.dragDelta < 0) delta += 0.65;
    else if (sidepodMeta.dragDelta > 0) delta -= 0.35;
    if (venturiType === 'aggressive_venturi') delta += 0.3;
    if (activeAeroRegMode !== 'disabled' && activeAeroMode === 'macarena_wing') delta += 0.55;
    else if (activeAeroRegMode !== 'disabled' && activeAeroMode === 'aggressive_flap') delta += 0.45;
    if (
      design.aero.rearWingAngle < design.aero.frontWingAngle ||
      evalRes.handlingProfile.straightLineEfficiency >= 88
    ) {
      delta += Math.min(
        0.45,
        Math.max(0.15, (evalRes.handlingProfile.straightLineEfficiency - 84) * 0.05)
      );
    }
    delta += clampNumber((straightSpeedScore - 75) * 0.04, -0.6, 0.8);
  } else if (profile.archetype === 'high_downforce') {
    if (sidepodMeta.id === 'aggressive_undercut' || sidepodMeta.id === 'inwash_bathtub') {
      delta += 0.55;
    } else if (sidepodMeta.id === 'zeropod') {
      delta -= 0.35;
    }
    if (activeAeroRegMode !== 'disabled' && activeAeroMode === 'conservative_flap') delta += 0.3;
    if (design.aero.frontWingAngle > design.aero.rearWingAngle) {
      delta += 0.25;
    }
    delta += clampNumber((responseScore - 75) * 0.04, -0.6, 0.8);
  } else {
    if (sidepodMeta.id === 'downwash') delta += 0.35;
    if (evalRes.aeroBalance.status === 'optimal') delta += 0.35;
  }

  // 2. Ride height, venturi underbody, suspension, and ballast alignment
  const suspPart =
    CHASSIS_SUSPENSION_PARTS[design.chassis.suspensionType] || CHASSIS_SUSPENSION_PARTS.compliant_grip;
  const ballastPart =
    CHASSIS_BALLAST_PARTS[design.chassis.ballastType] || CHASSIS_BALLAST_PARTS.rear_biased;
  const gearboxPart =
    SYSTEM_GEARBOX_PARTS[design.system.gearboxType] || SYSTEM_GEARBOX_PARTS.titanium_reinforced;
  const brakePart =
    CHASSIS_BRAKE_PARTS[design.chassis.brakeType] || CHASSIS_BRAKE_PARTS.high_thermal_discs;

  if (profile.isBumpy) {
    if (setup.rideHeightTrim < 0 || porpoisingRisk > 0.2) {
      delta -= setup.rideHeightTrim < 0 && porpoisingRisk > 0.2 ? 0.8 : 0.5;
    } else if (setup.rideHeightTrim >= 1) {
      delta += 0.35;
    }
    if (venturiType === 'high_clearance_floor') delta += 0.4;
    else if (venturiType === 'aggressive_venturi') delta -= 0.45;
    delta += suspPart.bumpyPaceDelta || 0;
  } else {
    if (setup.rideHeightTrim < 0 && porpoisingRisk < 0.35) {
      delta += 0.4;
    }
    if (venturiType === 'aggressive_venturi') delta += 0.35;
    delta += suspPart.smoothPaceDelta || 0;
  }
  if (profile.archetype === 'high_downforce') {
    delta += ballastPart.techPaceDelta || 0;
  }

  // 3. Airflow, cooling trim, and active design synergies
  if (airflowMeta.id === 'outwash') {
    delta += 0.25;
  }
  delta += -setup.coolingTrim * 0.18;

  const synergies = evalRes.synergyProfile?.activeSynergies || [];
  let synergyWearDelta = 0;
  let synergyMechDelta = 0;
  let synergyOvertakeDelta = 0;

  for (const syn of synergies) {
    if (!syn.circuitBonusType || syn.circuitBonusType === profile.archetype) {
      delta += syn.trackBonusDelta || 0;
    }
    synergyWearDelta += syn.tyreWearDelta || 0;
    synergyMechDelta += syn.mechDnfDelta || 0;
    synergyOvertakeDelta += syn.overtakeDelta || 0;
  }

  const effectiveCarScoreDelta = Number(clampNumber(delta, -2.5, 2.5).toFixed(1));

  const rawWear =
    1 +
    porpoisingRisk * 0.12 -
    setup.rideHeightTrim * 0.03 +
    (profile.isBumpy && setup.rideHeightTrim < 0 ? 0.05 : 0) +
    (evalRes.aeroBalance.penalty > 0 ? 0.03 : 0) +
    (evalRes.chassisTelemetry?.partTyreWearDelta || 0) +
    synergyWearDelta;
  const tyreWearMult = Number(clampNumber(rawWear, 0.88, 1.16).toFixed(2));

  const rawMech =
    1 -
    sidepodMeta.coolingDelta * 0.025 -
    setup.coolingTrim * 0.07 +
    (evalRes.engineTelemetry?.thermalImbalance || 0) * 0.015 +
    (evalRes.reliabilityTelemetry?.partMechDnfDelta || 0) +
    (profile.isBumpy ? gearboxPart.bumpyMechDnfDelta || 0 : 0) +
    (profile.archetype === 'high_speed' || profile.isBumpy
      ? brakePart.heavyBrakeMechDelta || 0
      : 0) +
    synergyMechDelta;
  const mechDnfMult = Number(clampNumber(rawMech, 0.75, 1.28).toFixed(2));

  const overtakeBonus = Number(
    clampNumber(
      (airflowMeta.id === 'inwash' ? 0.08 : -0.06) + synergyOvertakeDelta,
      -0.12,
      0.16
    ).toFixed(2)
  );

  const { engine, aero, reliability, chassis } = evalRes.dominantStats;
  const baseAvgRating = Math.round((engine + aero + reliability + chassis) / 4);
  const effectiveRating = Number((baseAvgRating + effectiveCarScoreDelta).toFixed(1));

  const matchTier =
    effectiveCarScoreDelta >= 0.8
      ? { id: 'strong', label: 'UNGGUL', tone: 'success' }
      : effectiveCarScoreDelta <= -0.8
      ? { id: 'weak', label: 'KURANG COCOK', tone: 'warning' }
      : { id: 'neutral', label: 'SEIMBANG', tone: 'info' };

  const highlights = [];
  if (synergies[0]) {
    highlights.push(`Sinergi Aktif (${synergies[0].label}): ${synergies[0].desc}`);
  }
  if (wingDist === 0) {
    highlights.push(`Trim sayap selaras karakter ${profile.label}.`);
  } else if (wingDist >= 2) {
    highlights.push(`Trim sayap kurang ideal untuk ${profile.label} (geser mendekati ${profile.idealWingTrim >= 0 ? `+${profile.idealWingTrim}` : profile.idealWingTrim}).`);
  }
  if (profile.isBumpy && (setup.rideHeightTrim < 0 || porpoisingRisk > 0.2)) {
    highlights.push('Ride height terlalu rendah memicu risiko porpoising & aus ban di trek bergelombang.');
  } else if (profile.archetype === 'high_speed' && sidepodMeta.dragDelta < 0) {
    highlights.push('Desain Zeropod memberi keunggulan top speed di trek lurus.');
  } else if (mechDnfMult >= 1.12) {
    highlights.push('Margin pendinginan sempit — risiko DNF mekanis sedikit meningkat.');
  } else if (airflowMeta.id === 'inwash') {
    highlights.push('Airflow Inwash mengurangi dirty air saat duel menyalip.');
  }

  return {
    circuitName: circuit?.name || 'Sirkuit Standar',
    profile,
    setup,
    baseAvgRating,
    effectiveCarScoreDelta,
    effectiveRating,
    matchTier,
    tyreWearMult,
    mechDnfMult,
    overtakeBonus,
    archetype: evalRes.synergyProfile?.archetype || 'Balanced All-Rounder',
    activeSynergies: synergies,
    highlights: highlights.slice(0, 2),
  };
}

/**
 * Convert internal 40..105 wing design level to physical F1 Angle of Attack in degrees (5.0°..21.25°).
 */
export function levelToWingAngleDeg(level) {
  const clamped = clampNumber(level, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL);
  return Number((5 + (clamped - MIN_DESIGN_LEVEL) * 0.25).toFixed(2));
}

/**
 * Convert internal 40..105 airflow design level to physical deflection angle in degrees (4.0°..20.25°).
 */
export function levelToAirflowAngleDeg(level) {
  const clamped = clampNumber(level, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL);
  return Number((4 + (clamped - MIN_DESIGN_LEVEL) * 0.25).toFixed(2));
}

/**
 * Convert internal 40..105 ride height design level to physical ground clearance in mm.
 */
export function levelToRideHeightMm(level) {
  const clamped = clampNumber(level, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL);
  return Math.max(12, Math.round(48 - clamped * 0.32));
}

function getSubsystemPhysicalValue(subId, level) {
  const clamped = clampNumber(level, MIN_DESIGN_LEVEL, MAX_DESIGN_LEVEL);
  switch (subId) {
    case 'frontWingAngle':
    case 'rearWingAngle':
      return levelToWingAngleDeg(clamped);
    case 'chassisAirflow':
      return levelToAirflowAngleDeg(clamped);
    case 'rideHeight':
      return levelToRideHeightMm(clamped);
    case 'sidepod':
      return Math.round(62 + (clamped - MIN_DESIGN_LEVEL) * 0.55);
    case 'intakeSize':
      return Math.round(68 + (clamped - MIN_DESIGN_LEVEL) * 0.5);
    case 'turboSize':
      return Math.round(52 + (clamped - MIN_DESIGN_LEVEL) * 0.6);
    case 'exhaustHeader':
      return Math.round(38 + (clamped - MIN_DESIGN_LEVEL) * 0.4);
    case 'combustionChamber':
    case 'powerUnit':
      return Math.round(820 + (clamped - MIN_DESIGN_LEVEL) * 3.2);
    case 'coolingDurability':
      return Number(((clamped - MIN_DESIGN_LEVEL) * 0.25).toFixed(2));
    case 'lubricationSystem':
      return Number((4.2 + (clamped - MIN_DESIGN_LEVEL) * 0.08).toFixed(1));
    case 'internalForging':
      return Math.round(14500 + (clamped - MIN_DESIGN_LEVEL) * 85);
    case 'engineMapping':
    case 'energyMapping':
      return Math.round(70 + (clamped - MIN_DESIGN_LEVEL) * 0.5);
    default:
      return Math.round(clamped);
  }
}

/**
 * Format an internal sub-component level into an F1 engineering physical metric string.
 */
export function formatSubsystemMetric(subId, level) {
  const val = getSubsystemPhysicalValue(subId, level);
  switch (subId) {
    case 'frontWingAngle':
    case 'rearWingAngle':
    case 'chassisAirflow':
      return `${val.toFixed(1)}°`;
    case 'rideHeight':
    case 'intakeSize':
    case 'turboSize':
    case 'exhaustHeader':
      return `${val} mm`;
    case 'sidepod':
    case 'engineMapping':
    case 'energyMapping':
      return `${val}%`;
    case 'combustionChamber':
    case 'powerUnit':
      return `${val} HP`;
    case 'coolingDurability':
      return `+${val.toFixed(1)}°C`;
    case 'lubricationSystem':
      return `${val.toFixed(1)} bar`;
    case 'internalForging':
      return `${val} RPM`;
    default:
      return `${val}`;
  }
}

/**
 * Format the signed physical delta between two internal levels of a sub-component.
 */
export function formatSubsystemDelta(subId, fromLevel, toLevel) {
  const fromVal = getSubsystemPhysicalValue(subId, fromLevel);
  const toVal = getSubsystemPhysicalValue(subId, toLevel);
  const diff = Number((toVal - fromVal).toFixed(2));
  const sign = diff > 0 ? '+' : '';

  switch (subId) {
    case 'frontWingAngle':
    case 'rearWingAngle':
    case 'chassisAirflow': {
      const decimals = Number.isInteger(Number((diff * 10).toFixed(4))) ? 1 : 2;
      return `${sign}${diff.toFixed(decimals)}°`;
    }
    case 'rideHeight':
    case 'intakeSize':
    case 'turboSize':
    case 'exhaustHeader':
      return `${sign}${Math.round(diff)} mm`;
    case 'sidepod':
    case 'engineMapping':
    case 'energyMapping':
      return `${sign}${Math.round(diff)}%`;
    case 'combustionChamber':
    case 'powerUnit':
      return `${sign}${Math.round(diff)} HP`;
    case 'coolingDurability': {
      const decimals = Number.isInteger(Number((diff * 10).toFixed(4))) ? 1 : 2;
      return `${sign}${diff.toFixed(decimals)}°C`;
    }
    case 'lubricationSystem':
      return `${sign}${diff.toFixed(1)} bar`;
    case 'internalForging':
      return `${sign}${Math.round(diff)} RPM`;
    default:
      return `${sign}${Math.round(diff)}`;
  }
}

/**
 * Audit a carDesign's current technical health, active penalties, and actionable fixes.
 */
export function diagnoseCarDesignHealth(carDesign, regulations = {}, teamContext = null) {
  const evalRes = evaluateCarDesign(carDesign, regulations);
  const issues = [];
  let deduction = 0;

  if (evalRes.aeroBalance.penalty > 0) {
    const degDiff = (evalRes.aeroBalance.absDiff * 0.25).toFixed(2).replace(/\.00$/, '.0');
    const fixText =
      evalRes.aeroBalance.status === 'front_heavy'
        ? 'Naikkan Sudut Sayap Belakang atau turunkan Sayap Depan agar selisih <= 2.0°.'
        : 'Naikkan Sudut Sayap Depan atau turunkan Sayap Belakang agar selisih <= 2.0°.';
    issues.push({
      id: 'aero_imbalance',
      severity: evalRes.aeroBalance.penalty >= 2 ? 'high' : 'medium',
      title: `Aero Tidak Seimbang (-${evalRes.aeroBalance.penalty} Aero)`,
      detail: `Selisih sudut sayap depan vs belakang mencapai ${degDiff}° (${
        evalRes.aeroBalance.status === 'front_heavy' ? 'Front-Heavy / Oversteer' : 'Rear-Heavy / Understeer'
      }).`,
      recommendation: fixText,
    });
    deduction += evalRes.aeroBalance.penalty * 8;
  }

  if (evalRes.engineTelemetry.reliabilityTempDelta < 0 || evalRes.engineTelemetry.operatingTempC >= 106) {
    issues.push({
      id: 'thermal_overheat',
      severity: evalRes.engineTelemetry.reliabilityTempDelta <= -2 ? 'high' : 'medium',
      title: `Suhu Operasi Mesin Tinggi (${evalRes.engineTelemetry.operatingTempC}°C)`,
      detail: `Ketidakseimbangan Intake/Turbo terhadap Header Exhaust menekan Reliabilitas (${
        evalRes.engineTelemetry.reliabilityTempDelta >= 0
          ? `+${evalRes.engineTelemetry.reliabilityTempDelta}`
          : evalRes.engineTelemetry.reliabilityTempDelta
      }).`,
      recommendation: 'Upgrade Header Exhaust (Inconel) atau Pendinginan & Ketahanan untuk menurunkan suhu kerja.',
    });
    deduction += Math.max(1, -evalRes.engineTelemetry.reliabilityTempDelta) * 7;
  }

  if (evalRes.engineTelemetry.chassisWeightDelta < 0) {
    issues.push({
      id: 'engine_heavy',
      severity: 'medium',
      title: `Bobot Unit Tenaga Berat (${evalRes.engineTelemetry.engineWeightKg} kg)`,
      detail: `Tambahan massa dari Intake/Turbo menekan performa Sasis sebesar ${evalRes.engineTelemetry.chassisWeightDelta} poin.`,
      recommendation: 'Upgrade Header Exhaust ringan untuk memangkas bobot unit tenaga.',
    });
    deduction += Math.abs(evalRes.engineTelemetry.chassisWeightDelta) * 6;
  }

  if (evalRes.handlingProfile.porpoisingRisk >= 0.2) {
    const pct = Math.round(evalRes.handlingProfile.porpoisingRisk * 100);
    issues.push({
      id: 'porpoising',
      severity: pct >= 40 ? 'high' : 'medium',
      title: `Risiko Porpoising Tinggi (${pct}%)`,
      detail: 'Ground clearance lantai mobil terlalu rendah di permukaan bergelombang.',
      recommendation: 'Naikkan ground clearance atau atur Ride Height Trim +1/+2 di Setup Mobil.',
    });
    deduction += Math.round(evalRes.handlingProfile.porpoisingRisk * 25);
  }

  if (evalRes.greyAreaViolations.length > 0) {
    const partNames = evalRes.greyAreaViolations.map((v) => v.shortLabel || v.label).join(', ');
    issues.push({
      id: 'grey_area',
      severity: 'warning',
      title: `Melanggar Batas FIA — Grey Area (${Math.round(evalRes.estimatedDetectionProb * 100)}% Risiko Razia)`,
      detail: `Komponen di atas batas regulasi: ${partNames} (+${evalRes.totalExcess} pt excess).`,
      recommendation: 'Pertahankan jika siap menanggung risiko razia FIA, atau Detune ke Legal untuk aman.',
    });
    deduction += evalRes.totalExcess * 5;
  }

  if (teamContext && getActiveTeamGreyAreaParts(teamContext).length > 0) {
    const gaSynergy = evaluateGreyAreaSynergies(teamContext, evalRes);
    gaSynergy.summaryWarnings.forEach((warn) => {
      issues.push(warn);
      deduction += warn.severity === 'high' ? 8 : warn.severity === 'warning' ? 6 : 4;
    });
  }

  return {
    issues,
    healthScore: Math.max(0, Math.min(100, Math.round(100 - deduction))),
    evalRes,
  };
}

/**
 * Compare current vs proposed carDesign across all 4 departments and diagnose whether the innovation
 * is optimal, a strategic trade-off, risky Grey Area, or a flawed/imbalanced design.
 */
export function diagnoseCarDesignChange(currentDesign, draftDesign, regulations = {}) {
  const currentEval = evaluateCarDesign(currentDesign, regulations);
  const draftEval = evaluateCarDesign(draftDesign, regulations);

  const statDeltas = {
    engine: draftEval.dominantStats.engine - currentEval.dominantStats.engine,
    aero: draftEval.dominantStats.aero - currentEval.dominantStats.aero,
    chassis: draftEval.dominantStats.chassis - currentEval.dominantStats.chassis,
    reliability: draftEval.dominantStats.reliability - currentEval.dominantStats.reliability,
  };
  const systemDelta =
    (draftEval.systemTelemetry?.systemRating ?? 0) -
    (currentEval.systemTelemetry?.systemRating ?? 0);
  const netStatDelta =
    statDeltas.engine + statDeltas.aero + statDeltas.chassis + statDeltas.reliability;

  const airflowChanged = currentEval.design.chassis.airflowMode !== draftEval.design.chassis.airflowMode;
  const sidepodChanged = currentEval.design.chassis.sidepodDesign !== draftEval.design.chassis.sidepodDesign;
  const aeroPartChanged = ['frontWingType', 'rearWingType', 'venturiType', 'activeAeroMode'].some(
    (k) => currentEval.design.aero[k] !== draftEval.design.aero[k]
  );
  const enginePartChanged = [
    'engineConfig',
    'engineVolume',
    'turboCount',
    'intakeType',
    'combustionType',
    'turboType',
    'exhaustType',
  ].some((k) => currentEval.design.engine[k] !== draftEval.design.engine[k]);
  const relPartChanged = ['coolingType', 'lubricationType', 'forgingType'].some(
    (k) => currentEval.design.reliability[k] !== draftEval.design.reliability[k]
  );
  const chassisPartChanged = [
    'bargeboardType',
    'floorEdgeType',
    'suspensionType',
    'brakeType',
    'ballastType',
  ].some(
    (k) => currentEval.design.chassis[k] !== draftEval.design.chassis[k]
  );
  const systemPartChanged = ['batteryType', 'motorType', 'gearboxType'].some(
    (k) => currentEval.design.system[k] !== draftEval.design.system[k]
  );
  const anySubsystemChanged = RD_SUBSYSTEMS.some(
    (sub) => getSubsystemLevel(currentEval.design, sub.id) !== getSubsystemLevel(draftEval.design, sub.id)
  );
  const hasAnyChange =
    airflowChanged ||
    sidepodChanged ||
    aeroPartChanged ||
    enginePartChanged ||
    relPartChanged ||
    chassisPartChanged ||
    systemPartChanged ||
    anySubsystemChanged;

  const positives = [];
  const warnings = [];
  const recommendations = [];

  for (const [deptKey, label] of [
    ['aero', 'Aero'],
    ['chassis', 'Sasis'],
    ['engine', 'Mesin'],
    ['reliability', 'Reliabilitas'],
  ]) {
    const d = statDeltas[deptKey];
    if (d > 0) positives.push(`${label} Dominan naik +${d} poin.`);
    else if (d < 0) warnings.push(`${label} Dominan turun ${d} poin.`);
  }
  if (systemDelta > 0) {
    positives.push(`Sistem ECU & Energy Mapping naik +${systemDelta} poin (kalibrasi Push/Save/Deploy makin tajam).`);
  } else if (systemDelta < 0) {
    warnings.push(`Sistem ECU & Energy Mapping turun ${systemDelta} poin.`);
  }

  const currentSynergyIds = new Set(
    (currentEval.synergyProfile?.activeSynergies || []).map((s) => s.id)
  );
  const newlyUnlockedSynergies = (draftEval.synergyProfile?.activeSynergies || []).filter(
    (s) => !currentSynergyIds.has(s.id)
  );
  for (const syn of newlyUnlockedSynergies) {
    positives.push(`Sinergi kreatif aktif: ${syn.label} — ${syn.desc}`);
  }

  const straightLineDelta =
    (draftEval.handlingProfile?.straightLineEfficiency ?? 0) -
    (currentEval.handlingProfile?.straightLineEfficiency ?? 0);
  const isDeliberateLowDragSpec =
    draftEval.design.aero.rearWingAngle < currentEval.design.aero.rearWingAngle &&
    draftEval.aeroBalance.penalty === 0 &&
    straightLineDelta >= 2;
  if (isDeliberateLowDragSpec) {
    positives.push(
      `Low-Drag Spec (+${straightLineDelta} efisiensi trek lurus) memperkuat kecepatan puncak di sirkuit High Speed.`
    );
  }

  const hpDelta = draftEval.engineTelemetry.horsepower - currentEval.engineTelemetry.horsepower;
  if (hpDelta > 0) positives.push(`Output tenaga bertambah +${hpDelta} HP.`);
  else if (hpDelta < 0) warnings.push(`Output tenaga turun ${hpDelta} HP.`);

  const weightDelta = Number(
    (draftEval.engineTelemetry.engineWeightKg - currentEval.engineTelemetry.engineWeightKg).toFixed(1)
  );
  if (weightDelta <= -0.3) positives.push(`Bobot mesin berkurang ${Math.abs(weightDelta)} kg.`);

  const respDelta =
    (draftEval.engineTelemetry.responseScore ?? 75) -
    (currentEval.engineTelemetry.responseScore ?? 75);
  if (respDelta >= 3) {
    positives.push(`Respon tikungan & torsi bawah meningkat (+${respDelta}).`);
  } else if (respDelta <= -3) {
    warnings.push(`Respon keluar tikungan sedikit melambat (${respDelta}).`);
  }

  const straightEngDelta =
    (draftEval.engineTelemetry.straightSpeedScore ?? 75) -
    (currentEval.engineTelemetry.straightSpeedScore ?? 75);
  if (straightEngDelta >= 3) {
    positives.push(`Kemampuan trek lurus (top speed mesin) meningkat (+${straightEngDelta}).`);
  } else if (straightEngDelta <= -3) {
    warnings.push(`Tarikan trek lurus mesin berkurang (${straightEngDelta}).`);
  }

  if (sidepodChanged) {
    const sp = SIDEPOD_DESIGNS[draftEval.design.chassis.sidepodDesign];
    if (sp?.dragDelta < 0) positives.push(`Sidepod ${sp.label.split(' (')[0]} memangkas drag trek lurus.`);
    if (sp?.coolingDelta > 0) positives.push(`Sidepod ${sp.label.split(' (')[0]} menambah margin pendinginan.`);
  }
  if (airflowChanged) {
    const mode = AIRFLOW_MODES[draftEval.design.chassis.airflowMode];
    if (mode?.id === 'outwash') {
      positives.push('Airflow Outwash meningkatkan efisiensi downforce puncak sasis.');
    } else if (mode?.id === 'inwash') {
      positives.push('Airflow Inwash mengurangi dirty air & memperlonggar batas legalitas FIA (+2).');
    }
  }

  let newTechnicalPenalty = false;
  let newMildTradeoff = false;

  // Aero Balance Check
  const aeroPenaltyDelta = draftEval.aeroBalance.penalty - currentEval.aeroBalance.penalty;
  if (aeroPenaltyDelta > 0) {
    newTechnicalPenalty = true;
    const degDiff = (draftEval.aeroBalance.absDiff * 0.25).toFixed(2).replace(/\.00$/, '.0');
    warnings.push(
      `Memicu penalti Aero Balance (-${draftEval.aeroBalance.penalty} Aero) karena selisih sayap ${degDiff}° (${
        draftEval.aeroBalance.status === 'front_heavy' ? 'Front-Heavy' : 'Rear-Heavy'
      }).`
    );
    recommendations.push(
      draftEval.aeroBalance.status === 'front_heavy'
        ? 'Seimbangkan dengan menaikkan Sudut Sayap Belakang atau mengurangi Sayap Depan.'
        : 'Seimbangkan dengan menaikkan Sudut Sayap Depan atau mengurangi Sayap Belakang.'
    );
  } else if (aeroPenaltyDelta < 0) {
    positives.push('Mengurangi/memperbaiki ketidakseimbangan sayap depan-belakang.');
  }

  // Engine Thermal Check
  const tempRelDelta =
    draftEval.engineTelemetry.reliabilityTempDelta - currentEval.engineTelemetry.reliabilityTempDelta;
  const tempDiff = Number(
    (draftEval.engineTelemetry.operatingTempC - currentEval.engineTelemetry.operatingTempC).toFixed(1)
  );
  if (tempRelDelta < 0) {
    newTechnicalPenalty = true;
    warnings.push(
      `Suhu mesin naik menjadi ${draftEval.engineTelemetry.operatingTempC}°C sehingga Reliabilitas tertekan.`
    );
    recommendations.push(
      'Upgrade Header Exhaust atau Pendinginan & Ketahanan agar suhu kembali stabil.'
    );
  } else if (tempDiff >= 0.8 && draftEval.engineTelemetry.operatingTempC >= 105) {
    newMildTradeoff = true;
    warnings.push(`Suhu operasi mesin menghangat +${tempDiff}°C (${draftEval.engineTelemetry.operatingTempC}°C).`);
  }

  // Engine Weight -> Chassis Penalty Check
  const chassisWtDelta =
    draftEval.engineTelemetry.chassisWeightDelta - currentEval.engineTelemetry.chassisWeightDelta;
  if (chassisWtDelta < 0) {
    newTechnicalPenalty = true;
    warnings.push(
      `Tambahan bobot unit tenaga (${draftEval.engineTelemetry.engineWeightKg} kg) memberi penalti ke Sasis.`
    );
    recommendations.push('Kompensasi dengan Header Exhaust ringan atau upgrade komponen Sasis.');
  }

  // Porpoising & Venturi Risk Check
  const porpDelta = draftEval.handlingProfile.porpoisingRisk - currentEval.handlingProfile.porpoisingRisk;
  if (draftEval.aeroTelemetry?.venturiType !== currentEval.aeroTelemetry?.venturiType) {
    if (draftEval.aeroTelemetry?.venturiType === 'aggressive_venturi') {
      newMildTradeoff = true;
      positives.push('Terowongan Deep Venturi meningkatkan hisapan ground effect (+2 Aero) dengan drag minimal.');
      warnings.push(
        `Risiko porpoising & benturan lantai meningkat (${Math.round(
          draftEval.handlingProfile.porpoisingRisk * 100
        )}%) di trek bergelombang.`
      );
      recommendations.push('Waspadai sirkuit jalan raya/bergelombang — gunakan Ride Height Trim +1 di Setup Mobil.');
    } else if (draftEval.aeroTelemetry?.venturiType === 'high_clearance_floor') {
      positives.push('Lantai High-Clearance meredam porpoising secara drastis & aman melibas kerb tinggi.');
    }
  } else if (porpDelta >= 0.15 && draftEval.handlingProfile.porpoisingRisk >= 0.2) {
    newTechnicalPenalty = true;
    warnings.push(
      `Risiko porpoising naik menjadi ${Math.round(draftEval.handlingProfile.porpoisingRisk * 100)}%.`
    );
    recommendations.push('Pertimbangkan menaikkan Ride Height Trim di Setup Mobil pada trek bergelombang.');
  }

  // DRS / Active Aero Flap Check
  if (
    draftEval.aeroTelemetry?.activeAeroRegMode !== 'disabled' &&
    draftEval.aeroTelemetry?.activeAeroMode !== currentEval.aeroTelemetry?.activeAeroMode
  ) {
    if (draftEval.aeroTelemetry.activeAeroMode === 'macarena_wing') {
      newMildTradeoff = true;
      positives.push(
        `Mode ${draftEval.aeroTelemetry.activeAeroLabel} membalik flap 180° untuk memutus drag ekstrem (+4 Lurusan).`
      );
      warnings.push(
        `Pusaran vortex belakang sangat tinggi (${Math.round(
          draftEval.aeroTelemetry.vortexIntensity * 100
        )}%) dan beban aktuator ekstra menuntut pengereman presisi.`
      );
    } else if (draftEval.aeroTelemetry.activeAeroMode === 'aggressive_flap') {
      newMildTradeoff = true;
      positives.push(
        `Mode ${draftEval.aeroTelemetry.activeAeroLabel} mendongkrak top speed trek lurus (+3 Lurusan).`
      );
      warnings.push(
        `Pusaran vortex belakang tinggi (${Math.round(
          draftEval.aeroTelemetry.vortexIntensity * 100
        )}%) menuntut stabilitas pengereman lebih ekstra.`
      );
    } else if (draftEval.aeroTelemetry.activeAeroMode === 'conservative_flap') {
      positives.push(
        `Mode ${draftEval.aeroTelemetry.activeAeroLabel} menjaga aliran udara tetap menempel dan stabil saat mengerem.`
      );
    }
  }

  // Sidepod Cooling Margin Trade-off
  if (draftEval.handlingProfile.coolingMargin < currentEval.handlingProfile.coolingMargin) {
    newMildTradeoff = true;
    warnings.push(
      `Margin pendinginan sidepod menyempit (${draftEval.handlingProfile.coolingMargin}).`
    );
    if (statDeltas.reliability < 0) {
      recommendations.push('Tingkatkan Pendinginan & Ketahanan untuk menutup turunnya margin pendinginan.');
    }
  }

  // Grey Area Check
  const addedGreyExcess = Math.max(0, draftEval.totalExcess - currentEval.totalExcess);
  if (addedGreyExcess > 0) {
    warnings.push(
      `Melewati batas regulasi FIA (+${addedGreyExcess} pt excess), risiko razia menjadi ${Math.round(
        draftEval.estimatedDetectionProb * 100
      )}%.`
    );
    recommendations.push('Pastikan siap menghadapi pengawasan Steward atau sesuaikan ke batas legal.');
  }

  const hasPositiveStatDelta = Object.values(statDeltas).some((d) => d > 0) || systemDelta > 0;
  const hasNegativeStatDelta = Object.values(statDeltas).some((d) => d < 0) || systemDelta < 0;
  const effectiveCombinedDelta = netStatDelta + systemDelta;

  let verdict = 'optimal';
  let title = 'INOVASI OPTIMAL';
  let tone = 'success';
  let summary = 'Perubahan meningkatkan performa mobil secara bersih tanpa memicu bottleneck teknis baru.';

  if (!hasAnyChange) {
    verdict = 'unchanged';
    title = 'BELUM ADA PERUBAHAN';
    tone = 'neutral';
    summary = 'Geser slider sub-komponen atau ubah filosofi desain untuk melihat evaluasi Kepala Teknisi.';
  } else if (isDeliberateLowDragSpec && effectiveCombinedDelta >= -2 && addedGreyExcess === 0 && !newTechnicalPenalty) {
    verdict = 'tradeoff';
    title = 'TRADE-OFF STRATEGIS (LOW-DRAG SPEC)';
    tone = 'info';
    summary =
      'Sayap belakang dilandaikan secara sengaja untuk mengejar kecepatan puncak di sirkuit High Speed sambil menjaga keseimbangan aero.';
  } else if (effectiveCombinedDelta < 0 || (effectiveCombinedDelta === 0 && newTechnicalPenalty)) {
    verdict = 'bad';
    title = 'DESAIN BERMASALAH / TIDAK SEIMBANG';
    tone = 'danger';
    summary =
      effectiveCombinedDelta < 0
        ? `Net performa mobil turun (${effectiveCombinedDelta} poin total) atau memicu penalti teknis baru.`
        : 'Perubahan memicu penalti keseimbangan/suhu baru tanpa peningkatan net rating.';
  } else if (addedGreyExcess > 0) {
    verdict = 'risky_grey';
    title = 'INOVASI BERISIKO (GREY AREA FIA)';
    tone = 'warning';
    summary = `Performa naik (+${effectiveCombinedDelta} net poin), namun desain memasuki zona terlarang FIA (risiko razia ${Math.round(
      draftEval.estimatedDetectionProb * 100
    )}%).`;
  } else if ((hasPositiveStatDelta && hasNegativeStatDelta) || newMildTradeoff || newTechnicalPenalty) {
    verdict = 'tradeoff';
    title = 'TRADE-OFF STRATEGIS';
    tone = 'info';
    summary =
      'Inovasi meningkatkan area tertentu dengan pengorbanan terukur di sektor lain. Periksa catatan penyeimbang di bawah.';
  } else if (effectiveCombinedDelta === 0 && newlyUnlockedSynergies.length === 0) {
    summary = 'Penyesuaian halus tanpa penalti tambahan (dampak netral terhadap rating 4 departemen).';
  }

  return {
    verdict,
    title,
    summary,
    tone,
    hasAnyChange,
    statDeltas,
    systemDelta,
    netStatDelta,
    newlyUnlockedSynergies,
    positives,
    warnings,
    recommendations,
    currentEval,
    draftEval,
  };
}

/**
 * Derive 5 high-level car performance profile ratings (1..99) from an evaluated carDesign:
 * Main Straight, Fast Corner, Slow Corner, Overtake, and Reliability.
 */
export function computeCarTrackProfileRatings(evalRes) {
  if (!evalRes) {
    return [
      { id: 'mainStraight', label: 'Main Straight', value: 80, color: 'var(--clr-status-yellow)', textClass: 'rm-text-yellow' },
      { id: 'fastCorner', label: 'Fast Corner', value: 80, color: 'var(--clr-status-blue)', textClass: 'rm-text-blue' },
      { id: 'slowCorner', label: 'Slow Corner', value: 80, color: '#a855f7', textClass: 'rm-text-purple' },
      { id: 'overtake', label: 'Overtake', value: 80, color: 'var(--rm-red)', textClass: 'rm-text-red' },
      { id: 'reliability', label: 'Reliability', value: 80, color: 'var(--clr-status-green)', textClass: 'rm-text-green' },
    ];
  }
  const dom = evalRes.dominantStats || {};
  const engTel = evalRes.engineTelemetry || {};
  const aeroTel = evalRes.aeroTelemetry || {};
  const handling = evalRes.handlingProfile || {};
  const chTel = evalRes.chassisTelemetry || {};
  const synIdx = evalRes.synergyProfile?.indices || {};
  const phys = evalRes.physicsTelemetry || {};
  const design = evalRes.design || {};
  const aeroBalancePenalty = evalRes.aeroBalance?.penalty || 0;

  const powerToWeight = phys.powerToWeight ?? 1080;
  const downforceToWeight = phys.downforceToWeight ?? 2150;
  const downforceToDrag = phys.downforceToDrag ?? 3.6;
  const dragIndex = phys.dragIndex ?? 0;
  const relStat = dom.reliability ?? 80;

  const mainStraight = clampInt(
    80 +
      (powerToWeight - 1080) * 0.06 +
      (downforceToDrag - 3.6) * 1.8 -
      dragIndex * 0.45 +
      ((engTel.straightSpeedScore ?? 75) - 75) * 0.2 +
      (aeroTel.activeAeroMode === 'aggressive_flap'
        ? 2
        : aeroTel.activeAeroMode === 'conservative_flap'
        ? -1
        : 0),
    MIN_DESIGN_LEVEL,
    MAX_DOMINANT_STAT
  );

  const fastCorner = clampInt(
    80 +
      (downforceToWeight - 2150) * 0.022 +
      (downforceToDrag - 3.6) * 1.5 -
      aeroBalancePenalty * 1.4 +
      (design.aero?.venturiType === 'aggressive_venturi'
        ? 2
        : design.aero?.venturiType === 'high_clearance_floor'
        ? -1
        : 0) +
      (chTel.parts?.suspensionType === 'anti_dive' ? 1 : 0),
    MIN_DESIGN_LEVEL,
    MAX_DOMINANT_STAT
  );

  const slowCorner = clampInt(
    78 +
      (powerToWeight - 1080) * 0.035 +
      ((engTel.responseScore ?? 75) - 75) * 0.35 +
      (downforceToWeight - 2150) * 0.008 +
      (chTel.parts?.ballastType === 'front_biased' ? 1.5 : 0) +
      (chTel.parts?.brakeType === 'sprint_rotors' ? 1.5 : 0),
    MIN_DESIGN_LEVEL,
    MAX_DOMINANT_STAT
  );

  const dirtyAirBonus = (handling.dirtyAirFactor ?? 1) < 1 ? 8 : 3;
  const drsOvertakeBonus =
    aeroTel.activeAeroRegMode === 'active_aero'
      ? 3
      : aeroTel.activeAeroRegMode === 'drs'
      ? 1
      : -2;
  const overtake = clampInt(
    mainStraight * 0.55 +
      slowCorner * 0.22 +
      (synIdx.racecraft ?? 75) * 0.15 +
      dirtyAirBonus +
      drsOvertakeBonus,
    MIN_DESIGN_LEVEL,
    MAX_DOMINANT_STAT
  );

  const reliability = clampInt(relStat, MIN_DESIGN_LEVEL, MAX_DOMINANT_STAT);

  return [
    { id: 'mainStraight', label: 'Main Straight', value: mainStraight, color: 'var(--clr-status-yellow)', textClass: 'rm-text-yellow' },
    { id: 'fastCorner', label: 'Fast Corner', value: fastCorner, color: 'var(--clr-status-blue)', textClass: 'rm-text-blue' },
    { id: 'slowCorner', label: 'Slow Corner', value: slowCorner, color: '#a855f7', textClass: 'rm-text-purple' },
    { id: 'overtake', label: 'Overtake', value: overtake, color: 'var(--rm-red)', textClass: 'rm-text-red' },
    { id: 'reliability', label: 'Reliability', value: reliability, color: 'var(--clr-status-green)', textClass: 'rm-text-green' },
  ];
}
