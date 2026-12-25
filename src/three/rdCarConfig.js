export const DEFAULT_RD_CONFIG = {
  // 1. AERO
  frontWingAngle: 70, // 40 - 105
  rearWingAngle: 72, // 40 - 105
  frontWingType: 'flow_optimization',
  rearWingType: 'flow_optimization',
  venturiType: 'balanced_venturi',
  activeAeroMode: 'balanced_flap',
  macarenaRotationDir: 'cw',

  // 2. CHASSIS
  rideHeight: 65, // 40 - 105
  chassisAirflow: 'inwash',
  sidepod: 'downwash',
  suspensionType: 'anti_dive',
  brakeType: 'sprint_rotors',
  ballastType: 'front_biased',
  bargeboardStage: 'stage1',
  floorEdgeStage: 'stage1',

  // 3. RELIABILITY
  coolingDurability: 'balanced',
  lubricationSystem: 'standard_scavenge',
  internalForging: 'lightweight_race',
};

// Ubah slider 40..105 menjadi rasio 0..1 yang aman
export function normLevel(value, min = 40, max = 105) {
  const num = Number(value);
  if (Number.isNaN(num)) return 0.5;
  return Math.max(0, Math.min(1, (num - min) / (max - min)));
}

export function stageToNumber(stageStr = 'stage1') {
  const parsed = Number(String(stageStr).replace('stage', ''));
  return Math.max(1, Math.min(5, Number.isNaN(parsed) ? 1 : parsed));
}

// Komponen yang otomatis membuat bodi transparan agar isi dalam terlihat
export const XRAY_KEYS = new Set([
  'coolingDurability',
  'lubricationSystem',
  'internalForging',
  'ballastType',
  'brakeType',
  'venturiType',
]);

// Preset kamera fokus [pos, target] — sumbu panjang mobil: +X (depan) ke -X (belakang)
// Diseragamkan di sisi -Z agar transisi antar-part mengalir satu arah tanpa flip 180°
const FRONT_WING_CAM = { pos: [4.1, 0.8, 0], target: [1.85, 0.32, 0] };
const REAR_WING_CAM = { pos: [-2.0, 0.78, -2.35], target: [-1.75, 0.55, 0] };
const TOP_DOWN_FULL_CAM = { pos: [0.15, 5.0, 0.08], target: [0.15, 0.2, 0] };

export const RD_CAMERA_PRESETS = {
  overview: { pos: [0.15, 1.0, -5.0], target: [0.15, 0.35, 0] },
  frontWingAngle: FRONT_WING_CAM,
  frontWingType: FRONT_WING_CAM,
  rearWingAngle: REAR_WING_CAM,
  rearWingType: REAR_WING_CAM,
  activeAeroMode: REAR_WING_CAM,
  venturiType: TOP_DOWN_FULL_CAM,
  rideHeight: { pos: [0.15, 0.55, -4.4], target: [0.15, 0.28, 0] },
  chassisAirflow: TOP_DOWN_FULL_CAM,
  sidepod: { pos: [1.55, 1.25, 1.85], target: [0.0, 0.42, 0.18] },
  sidepodLevel: { pos: [0.05, 3.0, 0.06], target: [0.05, 0.35, 0] },
  suspensionType: { pos: [2.7, 1.35, -0.48], target: [1.42, 0.36, 0.2] },
  brakeType: { pos: [2.05, 0.55, -1.65], target: [1.55, 0.34, -0.7] },
  ballastType: { pos: [0.15, 2.2, -2.85], target: [0.15, 0.3, 0] },
  bargeboardStage: TOP_DOWN_FULL_CAM,
  floorEdgeStage: TOP_DOWN_FULL_CAM,
  coolingDurability: { pos: [0.5, 1.65, -2.35], target: [0.0, 0.48, 0] },
  lubricationSystem: { pos: [-1.1, 1.45, -2.1], target: [-0.75, 0.45, 0] },
  internalForging: { pos: [-1.2, 1.4, -1.9], target: [-0.85, 0.48, 0] },
};
