export const DEFAULT_RD_CONFIG = {
  // 1. AERO
  frontWingAngle: 70, // 40 - 105
  rearWingAngle: 72, // 40 - 105
  frontWingType: 'flow_optimization',
  rearWingType: 'flow_optimization',
  venturiType: 'balanced_venturi',
  activeAeroMode: 'balanced_flap',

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
export const RD_CAMERA_PRESETS = {
  overview: { pos: [4.1, 1.85, 3.85], target: [0.1, 0.35, 0] },
  frontWingAngle: { pos: [3.2, 0.85, 1.9], target: [1.9, 0.25, 0] },
  frontWingType: { pos: [3.2, 0.85, 1.9], target: [1.9, 0.25, 0] },
  rearWingAngle: { pos: [-3.4, 1.45, 1.9], target: [-1.8, 0.75, 0] },
  rearWingType: { pos: [-3.4, 1.45, 1.9], target: [-1.8, 0.75, 0] },
  activeAeroMode: { pos: [-3.1, 1.35, 1.6], target: [-1.85, 0.82, 0] },
  venturiType: { pos: [-2.35, 0.45, 2.45], target: [-0.25, 0.14, 0] },
  rideHeight: { pos: [0.3, 0.65, 4.3], target: [0, 0.28, 0] },
  chassisAirflow: { pos: [2.8, 2.4, 2.8], target: [0.4, 0.35, 0] },
  sidepod: { pos: [0.6, 2.9, 2.1], target: [0, 0.4, 0] },
  suspensionType: { pos: [2.4, 0.9, 2.1], target: [1.35, 0.35, 0.6] },
  brakeType: { pos: [1.95, 0.55, 1.6], target: [1.45, 0.34, 0.75] },
  ballastType: { pos: [0.2, 2.2, 2.8], target: [0, 0.3, 0] },
  bargeboardStage: { pos: [1.85, 0.82, 2.1], target: [0.95, 0.24, 0.56] },
  floorEdgeStage: { pos: [-0.35, 0.85, 2.05], target: [-0.22, 0.12, 0.72] },
  coolingDurability: { pos: [0.5, 1.65, 2.35], target: [0.0, 0.48, 0] },
  lubricationSystem: { pos: [-1.1, 1.45, 2.1], target: [-0.75, 0.45, 0] },
  internalForging: { pos: [-1.2, 1.4, 1.9], target: [-0.85, 0.48, 0] },
};
