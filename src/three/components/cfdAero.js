import * as THREE from 'three';
import { lerp, normLevel } from '../shared/geometryHelpers.js';

const UP_REF = new THREE.Vector3(0, 1, 0);
const RIGHT_REF = new THREE.Vector3(0, 0, 1);

function stageToNum(str = 'stage1') {
  const n = Number(String(str).replace('stage', ''));
  return Math.max(1, Math.min(5, Number.isNaN(n) ? 1 : n));
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// ============================================================================
// INLINE TUBE BUILDER (Parallel-Transport Frame + Merge = 1 Draw Call)
// ============================================================================
function buildMergedTubes(tubeSpecs, radialSegs = 5) {
  const allPos = [];
  const allNorm = [];
  const allUv = [];
  const allArcT = [];
  const allSpeed = [];
  const allSeed = [];
  const allDrsDelta = [];
  const allIdx = [];

  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const prevTangent = new THREE.Vector3();
  const rotAxis = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const p = new THREE.Vector3();

  let vertOffset = 0;

  for (let s = 0; s < tubeSpecs.length; s++) {
    const spec = tubeSpecs[s];
    const pts = spec.points; // array of { x, y, z, speed, drsDx, drsDy, drsDz, radius }
    const count = pts.length;
    if (count < 2) continue;

    const ring = radialSegs + 1;

    for (let i = 0; i < count; i++) {
      const curr = pts[i];
      const pPrev = pts[Math.max(0, i - 1)];
      const pNext = pts[Math.min(count - 1, i + 1)];

      tangent.set(pNext.x - pPrev.x, pNext.y - pPrev.y, pNext.z - pPrev.z);
      if (tangent.lengthSq() < 1e-8) tangent.set(-1, 0, 0);
      else tangent.normalize();

      // Parallel-transport frame agar vortex spiral tidak pernah pinch/terpelintir
      if (i === 0) {
        const ref = Math.abs(tangent.dot(UP_REF)) > 0.9 ? RIGHT_REF : UP_REF;
        normal.crossVectors(tangent, ref).normalize();
        binormal.crossVectors(tangent, normal).normalize();
      } else {
        const dot = clamp(prevTangent.dot(tangent), -1, 1);
        if (dot < 0.99999) {
          rotAxis.crossVectors(prevTangent, tangent);
          if (rotAxis.lengthSq() > 1e-8) {
            rotAxis.normalize();
            quat.setFromAxisAngle(rotAxis, Math.acos(dot));
            normal.applyQuaternion(quat).normalize();
          }
        }
        binormal.crossVectors(tangent, normal).normalize();
        normal.crossVectors(binormal, tangent).normalize();
      }
      prevTangent.copy(tangent);

      const u = i / (count - 1);
      const radius = curr.radius ?? spec.radius ?? 0.011;

      for (let j = 0; j <= radialSegs; j++) {
        const v = j / radialSegs;
        const theta = v * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        // N = cos(theta)*normal + sin(theta)*binormal (outward winding terverifikasi)
        const nx = cosT * normal.x + sinT * binormal.x;
        const ny = cosT * normal.y + sinT * binormal.y;
        const nz = cosT * normal.z + sinT * binormal.z;

        p.set(curr.x + nx * radius, curr.y + ny * radius, curr.z + nz * radius);
        allPos.push(p.x, p.y, p.z);
        allNorm.push(nx, ny, nz);
        allUv.push(u, v);
        allArcT.push(u);
        allSpeed.push(clamp(curr.speed ?? 0.45, 0, 1));
        allSeed.push(spec.seed ?? 0);
        allDrsDelta.push(curr.drsDx ?? 0, curr.drsDy ?? 0, curr.drsDz ?? 0);
      }
    }

    for (let i = 0; i < count - 1; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = vertOffset + i * ring + j;
        const b = vertOffset + (i + 1) * ring + j;
        const c = vertOffset + (i + 1) * ring + (j + 1);
        const d = vertOffset + i * ring + (j + 1);
        allIdx.push(a, d, b, d, c, b);
      }
    }

    vertOffset += count * ring;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(allPos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(allNorm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(allUv, 2));
  geo.setAttribute('aArcT', new THREE.Float32BufferAttribute(allArcT, 1));
  geo.setAttribute('aSpeed', new THREE.Float32BufferAttribute(allSpeed, 1));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(allSeed, 1));
  geo.setAttribute('aDrsDelta', new THREE.Float32BufferAttribute(allDrsDelta, 3));
  geo.setIndex(new THREE.Uint32BufferAttribute(allIdx, 1));
  geo.computeBoundingSphere();
  return geo;
}

// ============================================================================
// GLSL SHADERS (Bebas inverted smoothstep agar aman di driver Linux/Mesa/ANGLE)
// ============================================================================
const STREAM_VERT = /* glsl */ `
  attribute float aArcT;
  attribute float aSpeed;
  attribute float aSeed;
  attribute vec3 aDrsDelta;

  uniform float uDrsMix;

  varying float vArcT;
  varying float vSpeed;
  varying float vSeed;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    vec3 displaced = position + aDrsDelta * uDrsMix;
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vArcT = aArcT;
    vSpeed = aSpeed;
    vSeed = aSeed;
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STREAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uFlowSpeed;
  uniform float uPulseFreq;
  uniform float uBaseOpacity;
  uniform float uPulseOpacity;
  uniform float uStyleMix; // 0.0 = CFD Colormap, 1.0 = Wind-Tunnel Smoke
  uniform float uDrsMix;

  varying float vArcT;
  varying float vSpeed;
  varying float vSeed;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  // Classic Ansys / OpenFOAM velocity-pressure spectrum
  vec3 cfdColormap(float t) {
    vec3 c0 = vec3(0.11, 0.31, 0.85); // Deep Blue (stagnation / high pressure)
    vec3 c1 = vec3(0.04, 0.72, 0.86); // Cyan (freestream)
    vec3 c2 = vec3(0.13, 0.80, 0.42); // Emerald Green (mild accel)
    vec3 c3 = vec3(0.98, 0.80, 0.12); // Amber Yellow (high speed)
    vec3 c4 = vec3(0.96, 0.25, 0.20); // Red-Orange (peak suction)

    if (t < 0.26) return mix(c0, c1, t / 0.26);
    if (t < 0.52) return mix(c1, c2, (t - 0.26) / 0.26);
    if (t < 0.76) return mix(c2, c3, (t - 0.52) / 0.24);
    return mix(c3, c4, (t - 0.76) / 0.24);
  }

  void main() {
    float speedBoost = clamp(vSpeed + uDrsMix * 0.10 * smoothstep(0.55, 0.78, vArcT), 0.0, 1.0);
    float localVel = 0.70 + 0.60 * speedBoost;

    // Dua lapis paket asap yang meluncur halus dari depan (+X, aArcT=0) ke belakang (-X, aArcT=1)
    float p1 = fract(vArcT * uPulseFreq - uTime * uFlowSpeed * localVel + vSeed);
    float head1 = 1.0 - smoothstep(0.82, 0.96, p1);
    float tail1 = pow(smoothstep(0.08, 0.82, p1), 1.75);
    float pulse1 = head1 * tail1;

    float p2 = fract(vArcT * (uPulseFreq * 0.62) - uTime * uFlowSpeed * 0.78 * localVel + vSeed * 1.73 + 0.37);
    float head2 = 1.0 - smoothstep(0.76, 0.92, p2);
    float tail2 = pow(smoothstep(0.18, 0.76, p2), 2.0);
    float pulse2 = head2 * tail2 * 0.45;

    float pulse = min(1.0, pulse1 + pulse2);

    // Core tabung terang, tepi lembut memudar (cylindrical Fresnel smoke look)
    float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
    float softCore = pow(clamp(ndv, 0.0, 1.0), 1.35);

    // Fade halus di ujung masuk & ujung wake jauh
    float endFade = smoothstep(0.0, 0.09, vArcT) * (1.0 - smoothstep(0.80, 1.0, vArcT));

    vec3 cfdCol = cfdColormap(speedBoost);
    vec3 smokeCol = mix(vec3(0.62, 0.82, 0.98), vec3(0.95, 0.98, 1.0), pulse);
    vec3 col = mix(cfdCol, smokeCol, uStyleMix);

    // Sedikit highlight putih pada kepala paket asap
    col = mix(col, vec3(1.0), pulse1 * 0.24 * softCore);

    float alpha = (uBaseOpacity + uPulseOpacity * pulse) * softCore * endFade;
    if (alpha < 0.004) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

const FLOOR_CP_VERT = /* glsl */ `
  varying vec2 vWorldXZ;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldXZ = wp.xz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

// Heatmap tekanan permukaan kolong Venturi (biru/cyan/merah lembut di atas grid lantai)
const FLOOR_CP_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uVenturiPower; // 0.35..1.0 (venturiType + rideHeight)
  uniform float uPodHalfW;     // lebar efektif sidepod
  uniform float uOutwash;      // 0 = inwash, 1 = outwash
  uniform float uEdgeStage;    // 0..1 (floorEdgeStage)
  uniform float uOpacity;

  varying vec2 vWorldXZ;

  vec3 cpColor(float s) {
    vec3 low = vec3(0.04, 0.30, 0.78);
    vec3 mid = vec3(0.05, 0.78, 0.92);
    vec3 hot = vec3(0.98, 0.38, 0.16);
    if (s < 0.55) return mix(low, mid, s / 0.55);
    return mix(mid, hot, (s - 0.55) / 0.45);
  }

  void main() {
    float x = vWorldXZ.x;
    float az = abs(vWorldXZ.y);

    // Dua inti terowongan Venturi kiri-kanan (bergeser lebar sesuai sidepod/floor)
    float tunnelCenterZ = mix(0.36, 0.52, clamp((uPodHalfW - 0.34) / 0.38, 0.0, 1.0));
    float throat = exp(-pow((x - 0.12) / 0.62, 2.0)) * exp(-pow((az - tunnelCenterZ) / 0.24, 2.0));

    // Area ekspansi diffuser belakang
    float diff = exp(-pow((x + 1.28) / 0.44, 2.0)) * exp(-pow(az / 0.42, 2.0)) * 0.72;

    // Vortex seal di tepi lantai luar (lebih tegas saat floorEdgeStage tinggi)
    float sealZ = 0.74 + uOutwash * 0.05;
    float seal = exp(-pow((x + 0.18) / 0.78, 2.0)) * exp(-pow((az - sealZ) / 0.09, 2.0)) * (0.28 + 0.55 * uEdgeStage);

    // Tekstur aliran lembut bergerak ke belakang (-X)
    float wave = 0.88 + 0.12 * sin(x * 7.0 + uTime * 7.5 + sin(az * 9.0) * 1.4);

    float suction = clamp((throat + diff + seal) * uVenturiPower * wave, 0.0, 1.0);

    // Fade tepi elips halus agar tidak ada batas kotak plane
    float edgeMask = (1.0 - smoothstep(1.35, 2.05, abs(x + 0.10))) * (1.0 - smoothstep(0.72, 1.06, az));
    float alpha = suction * edgeMask * uOpacity;
    if (alpha < 0.008) discard;

    gl_FragColor = vec4(cpColor(suction), alpha);
  }
`;

// ============================================================================
// MODEL FISIKA POTENTIAL-FLOW & PARAMETER MOBIL
// ============================================================================
function extractAeroParams(rdCfg = {}) {
  const fwAngleT = normLevel(rdCfg.frontWingAngle ?? 70);
  const rwAngleT = normLevel(rdCfg.rearWingAngle ?? 72);
  const rideT = normLevel(rdCfg.rideHeight ?? 65);

  const fwTypeMult =
    rdCfg.frontWingType === 'high_downforce' ? 1.28 :
    rdCfg.frontWingType === 'low_drag' ? 0.72 : 1.0;

  const rwTypeMult =
    rdCfg.rearWingType === 'high_downforce' ? 1.30 :
    rdCfg.rearWingType === 'low_drag' ? 0.70 : 1.0;

  const venturiMult =
    rdCfg.venturiType === 'aggressive_venturi' ? 1.32 :
    rdCfg.venturiType === 'high_clearance_floor' ? 0.62 : 1.0;

  const drsDropMult =
    rdCfg.activeAeroMode === 'macarena_wing' ? 1.15 :
    rdCfg.activeAeroMode === 'aggressive_flap' ? 1.0 :
    rdCfg.activeAeroMode === 'conservative_flap' ? 0.45 : 0.74;

  const sidepodSpec =
    rdCfg.sidepod === 'inwash_bathtub' ? { halfW: 0.72, topY: 0.59, cokePull: 0.72 } :
    rdCfg.sidepod === 'zeropod' ? { halfW: 0.43, topY: 0.51, cokePull: 1.08 } :
    rdCfg.sidepod === 'aggressive_undercut' ? { halfW: 0.69, topY: 0.56, cokePull: 1.02 } :
    { halfW: 0.66, topY: 0.55, cokePull: 0.88 };

  const isOutwash = rdCfg.chassisAirflow === 'outwash';
  const bargeLv = stageToNum(rdCfg.bargeboardStage);
  const edgeLv = stageToNum(rdCfg.floorEdgeStage);

  return {
    fwLift: (0.62 + fwAngleT * 0.72) * fwTypeMult,
    rwLift: (0.60 + rwAngleT * 0.78) * rwTypeMult,
    rideLift: rideT * 0.065,
    venturiPower: clamp(venturiMult * (1.12 - rideT * 0.36), 0.35, 1.05),
    drsDropMult,
    sidepod: sidepodSpec,
    isOutwash,
    bargeNorm: (bargeLv - 1) / 4,
    edgeNorm: (edgeLv - 1) / 4,
    mode: rdCfg.cfdVisualMode === 'smoke' ? 1.0 : 0.0,
  };
}

// Dorong titik keluar dari amplop fisik mobil secara halus (mencegah clipping)
function applyBodyClearance(x, y, z, p) {
  const az = Math.abs(z);
  const sgnZ = z >= 0 ? 1 : -1;
  let ny = y;
  let nz = z;
  let bodySpeed = 0;

  // 1. Nosecone & Monocoque / Airbox spine (x = -1.35..2.68)
  if (x > -1.45 && x < 2.82) {
    let topSpine = 0.24;
    let spineW = 0.14;
    if (x >= 1.50) {
      const t = clamp((2.72 - x) / 1.22, 0, 1);
      topSpine = lerp(0.24, 0.53, t) + p.rideLift;
      spineW = lerp(0.11, 0.22, t);
    } else if (x >= 0.10) {
      topSpine = 0.64 + p.rideLift + Math.exp(-Math.pow((x - 0.42) / 0.38, 2)) * 0.16; // Halo
      spineW = 0.25;
    } else if (x >= -0.95) {
      const t = clamp((x - -0.95) / 1.05, 0, 1);
      topSpine = lerp(0.56, 1.03, Math.pow(t, 0.68)) + p.rideLift; // Airbox + T-Cam
      spineW = lerp(0.15, 0.22, t);
    } else {
      topSpine = 0.48 + p.rideLift;
      spineW = 0.15;
    }

    const lateralFalloff = Math.exp(-Math.pow(az / (spineW + 0.10), 2));
    const minY = topSpine + 0.032;
    if (az < spineW + 0.14 && ny > 0.12 && ny < minY + 0.10) {
      const push = (minY - ny) * lateralFalloff;
      if (push > 0) {
        ny += push * 0.92;
        bodySpeed += push * 1.45;
      }
    }
  }

  // 2. Sidepod bulge (x = -1.25..0.68)
  if (x > -1.28 && x < 0.78) {
    const podEnv = Math.sin(clamp((x + 1.28) / 2.06, 0, 1) * Math.PI);
    const podTop = p.sidepod.topY + p.rideLift + 0.035;
    const podOuter = p.sidepod.halfW * (0.58 + 0.42 * podEnv) + 0.03;

    if (ny > 0.14 && ny < podTop + 0.05 && az < podOuter + 0.06) {
      if (ny > podTop * 0.72) {
        const up = Math.max(0, podTop - ny);
        ny += up * 0.85;
        bodySpeed += 0.24 * podEnv;
      } else {
        const out = Math.max(0, podOuter - az);
        nz += sgnZ * out * 0.85;
        bodySpeed += 0.20 * podEnv;
      }
    }
  }

  // 3. Empat Roda (front 1.72, ±0.83; rear -1.58, ±0.79; radius 0.335)
  const wheels = [
    { wx: 1.72, wz: 0.83, hw: 0.175 },
    { wx: -1.58, wz: 0.79, hw: 0.22 },
  ];
  for (const w of wheels) {
    const dx = x - w.wx;
    const dz = az - w.wz;
    if (Math.abs(dx) < 0.44 && Math.abs(dz) < w.hw + 0.13) {
      const wheelTop = 0.71;
      if (ny > 0.30 && ny < wheelTop + 0.05) {
        const dome = Math.sqrt(Math.max(0, 0.44 * 0.44 - dx * dx));
        const pushY = (0.34 + dome * 0.86) - ny;
        if (pushY > 0) ny += pushY * 0.78;
        bodySpeed += 0.14;
      } else if (ny >= 0.05 && ny <= 0.34 && az > w.wz - w.hw - 0.06) {
        const out = Math.max(0, w.wz + w.hw + 0.075 - az);
        nz += sgnZ * out * 0.6;
      }
    }
  }

  ny = Math.max(0.032, ny);
  return { y: ny, z: nz, bodySpeed };
}

// Helper lokal smoothstep murni JS (bebas NaN)
function smoothstepJS(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Integrasikan satu garis streamline dari depan (+3.35) ke wake belakang (-4.35)
function traceStreamline(y0, z0, p, seed, kind = 'freestream') {
  const xStart = 3.35;
  const xEnd = -4.35;
  const steps = 68;
  const dx = (xEnd - xStart) / steps; // negatif (front -> rear)

  let y = y0;
  let z = z0;
  const pts = [];

  const absZ0 = Math.abs(z0);
  const sgnZ0 = z0 >= 0 ? 1 : -1;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = xStart + i * dx;
    let speed = 0.38; // baseline cyan freestream

    let vy = 0;
    let vz = 0;

    // A. Stagnation di depan hidung / bibir intake (biru tua = kecepatan turun)
    const noseStag = Math.exp(-Math.pow((x - 2.75) / 0.35, 2)) * Math.exp(-Math.pow(absZ0 / 0.28, 2)) * Math.exp(-Math.pow((y - 0.26) / 0.24, 2));
    speed -= noseStag * 0.32;

    const fwStag = Math.exp(-Math.pow((x - 2.58) / 0.22, 2)) * (absZ0 < 0.92 ? 1 : 0) * Math.exp(-Math.pow((y - 0.14) / 0.14, 2));
    speed -= fwStag * 0.26;

    // B. Front Wing Upwash & Accelerating Upper Flow
    if (absZ0 < 1.02 && y < 0.65) {
      const spanW = 1.0 - smoothstepJS(0.76, 1.04, absZ0);
      const yW = Math.exp(-Math.pow((y - 0.24) / 0.34, 2));
      const beforeDip = -Math.exp(-Math.pow((x - 2.58) / 0.32, 2)) * 0.04;
      const afterUp = Math.exp(-Math.pow((x - 1.98) / 0.56, 2)) * 0.16 * p.fwLift;
      vy += (beforeDip + afterUp) * spanW * yW;
      speed += Math.exp(-Math.pow((x - 2.25) / 0.36, 2)) * 0.24 * p.fwLift * spanW * yW;
    }

    // C. Inwash vs Outwash di koridor bargeboard & roda depan
    const corrEnv = Math.exp(-Math.pow((x - 0.85) / 1.15, 2));
    if (absZ0 > 0.16 && absZ0 < 1.15 && y < 0.82) {
      const sideMask = Math.sin(clamp((absZ0 - 0.16) / 0.98, 0, 1) * Math.PI);
      if (p.isOutwash) {
        vz += sgnZ0 * (0.28 + 0.16 * p.bargeNorm) * corrEnv * sideMask;
      } else {
        const pull = (x > -0.2 ? -0.10 : -0.16 * p.sidepod.cokePull);
        vz += sgnZ0 * pull * corrEnv * sideMask;
      }
      speed += 0.10 * corrEnv * sideMask;
    }

    // D. Sidepod Coke-Bottle Inward Pinch + Downwash ke arah beam wing & diffuser
    if (x < 0.45 && x > -1.75 && absZ0 > 0.12 && absZ0 < 0.96) {
      const rampEnv = Math.exp(-Math.pow((x + 0.55) / 0.72, 2));
      const heightW = Math.exp(-Math.pow((y - 0.52) / 0.34, 2));
      if (y > 0.30) {
        vy -= 0.13 * rampEnv * heightW;
      }
      if (x < 0.15) {
        vz -= sgnZ0 * 0.14 * p.sidepod.cokePull * rampEnv * Math.min(1, absZ0 / 0.45);
      }
      speed += 0.18 * rampEnv * heightW;
    }

    // E. Underfloor Venturi Acceleration + Diffuser Expansion
    if (kind === 'underfloor' || (y0 < 0.20 && absZ0 < 0.70)) {
      const floorEnv = Math.exp(-Math.pow((x + 0.12) / 0.85, 2));
      speed += 0.56 * p.venturiPower * floorEnv;
      if (x < 0.55 && x > -1.02) {
        vy -= 0.04 * p.venturiPower * floorEnv;
      }
      if (x <= -1.05) {
        vy += Math.exp(-Math.pow((x + 1.55) / 0.62, 2)) * (0.24 + 0.18 * p.venturiPower);
      }
    }

    // F. Rear Wing Upwash + Data Delta untuk DRS Open
    const drsDx = 0;
    let drsDy = 0;
    let drsDz = 0;
    if (absZ0 < 0.82) {
      const rwSpan = 1.0 - smoothstepJS(0.45, 0.82, absZ0);
      const rwY = Math.exp(-Math.pow((y - 0.76) / 0.46, 2));
      const rwUp = Math.exp(-Math.pow((x + 2.08) / 0.56, 2)) * 0.28 * p.rwLift;
      vy += rwUp * rwSpan * rwY;
      speed += Math.exp(-Math.pow((x + 1.98) / 0.42, 2)) * 0.34 * p.rwLift * rwSpan * rwY;

      if (x < -1.80) {
        const wakeT = smoothstepJS(-1.80, -3.55, x);
        drsDy = -wakeT * (0.22 + 0.16 * p.rwLift) * p.drsDropMult * rwSpan * Math.max(0.25, rwY);
        drsDz = -sgnZ0 * wakeT * 0.04 * p.drsDropMult * rwSpan;
      }
    }

    // G. Karman Wake Turbulence di belakang mobil (x < -1.75)
    if (x < -1.70) {
      const wT = smoothstepJS(-1.70, -4.10, x);
      const wakeBand = Math.exp(-Math.pow(absZ0 / 1.05, 2));
      const dragAmp = (0.045 + 0.042 * p.rwLift + (p.isOutwash ? 0.025 : 0)) * wT * wakeBand;
      vy += Math.sin(x * 3.1 + seed * 14.0) * dragAmp;
      vz += Math.cos(x * 2.5 + seed * 19.0) * dragAmp * 0.85;
      speed -= 0.10 * wT * wakeBand;
    }

    const stepScale = Math.abs(dx);
    y += vy * stepScale * 1.4;
    z += vz * stepScale * 1.4;

    const clr = applyBodyClearance(x, y, z, p);
    y = clr.y;
    z = clr.z;
    speed = clamp(speed + clr.bodySpeed * 0.55, 0.06, 1.0);

    const rad = (kind === 'underfloor' ? 0.011 : 0.0125) * (0.85 + 0.35 * Math.sin(t * Math.PI));
    pts.push({ x, y, z, speed, drsDx, drsDy, drsDz, radius: rad });
  }

  return pts;
}

// Membangun satu pita Vortex Helix 3D yang menempel di ujung sayap / Y250 / floor edge
function traceVortexHelix({
  xStart,
  xEnd,
  yStart,
  zStartAbs,
  side,
  baseRadius,
  endRadius,
  turns,
  driftY,
  driftZ,
  speedBase,
  drsShrink = 0,
  drsDrop = 0,
  seed = 0,
}) {
  const steps = 84;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = lerp(xStart, xEnd, t);
    const theta = side * t * turns * Math.PI * 2 + seed * 4.0;

    const r = lerp(baseRadius, endRadius, Math.pow(t, 0.72));
    const cy = yStart + driftY * Math.pow(t, 0.85);
    const cz = side * (zStartAbs + driftZ * Math.pow(t, 0.90));

    const offY = Math.sin(theta) * r;
    const offZ = Math.cos(theta) * r;

    const drsDy = -offY * drsShrink - drsDrop * Math.pow(t, 1.0);
    const drsDz = -offZ * drsShrink;

    const speed = clamp(speedBase - t * 0.30, 0.25, 0.98);
    const tubeR = lerp(0.0085, 0.0135, Math.sin(t * Math.PI));

    pts.push({
      x,
      y: Math.max(0.035, cy + offY),
      z: cz + offZ,
      speed,
      drsDx: 0,
      drsDy,
      drsDz,
      radius: tubeR,
    });
  }
  return pts;
}

// Merakit seluruh set garis streamlines & vortex dari config R&D
function buildFlowGeometries(rdCfg) {
  const p = extractAeroParams(rdCfg);
  const streamSpecs = [];

  // 1. Centerline & Canopy Stack
  const centerYs = [0.22, 0.42, 0.64, 0.86, 1.06];
  centerYs.forEach((y0, idx) => {
    streamSpecs.push({
      seed: idx * 0.19,
      points: traceStreamline(y0, (idx % 2 === 0 ? 1 : -1) * 0.02, p, idx * 0.19, 'freestream'),
    });
  });

  // 2. Sidepod & Over-Wing Ribbons
  const zBands = [0.24, 0.48, 0.72, 0.96];
  const yBands = [0.30, 0.56, 0.82];
  let seedCounter = 1.0;

  for (const side of [-1, 1]) {
    for (const zAbs of zBands) {
      for (const y0 of yBands) {
        if (zAbs > 0.85 && y0 > 0.70) continue;
        const seed = (seedCounter++ * 0.29) % 1.0;
        streamSpecs.push({
          seed,
          points: traceStreamline(y0, side * zAbs, p, seed, 'freestream'),
        });
      }
    }

    // 3. Underfloor Venturi Ribbons
    for (const zAbs of [0.22, 0.46]) {
      const seed = (seedCounter++ * 0.37) % 1.0;
      streamSpecs.push({
        seed,
        points: traceStreamline(0.11 + p.rideLift * 0.5, side * zAbs, p, seed, 'underfloor'),
      });
    }
  }

  // 4. 8 Pita Vortex Helices
  const vortexSpecs = [];
  for (const side of [-1, 1]) {
    vortexSpecs.push({
      seed: side > 0 ? 0.12 : 0.62,
      points: traceVortexHelix({
        xStart: 2.16,
        xEnd: -1.95,
        yStart: 0.19 + p.rideLift,
        zStartAbs: 0.26,
        side,
        baseRadius: 0.018,
        endRadius: 0.068 + 0.045 * p.bargeNorm,
        turns: 3.6 + p.bargeNorm * 1.4,
        driftY: 0.09,
        driftZ: p.isOutwash ? 0.22 : 0.05,
        speedBase: 0.86,
        seed: 0.1,
      }),
    });

    vortexSpecs.push({
      seed: side > 0 ? 0.31 : 0.81,
      points: traceVortexHelix({
        xStart: 2.14,
        xEnd: -2.90,
        yStart: 0.17 + p.rideLift,
        zStartAbs: 0.90,
        side,
        baseRadius: 0.022,
        endRadius: 0.115 * (0.78 + 0.32 * p.fwLift),
        turns: 4.2,
        driftY: 0.16,
        driftZ: p.isOutwash ? 0.36 : -0.10,
        speedBase: 0.78,
        seed: 0.4,
      }),
    });

    vortexSpecs.push({
      seed: side > 0 ? 0.45 : 0.95,
      points: traceVortexHelix({
        xStart: -2.18,
        xEnd: -4.45,
        yStart: 0.84 + p.rideLift,
        zStartAbs: 0.485,
        side,
        baseRadius: 0.020,
        endRadius: 0.145 * (0.75 + 0.40 * p.rwLift),
        turns: 3.4,
        driftY: 0.20,
        driftZ: -0.06,
        speedBase: 0.92,
        drsShrink: 0.76 * p.drsDropMult,
        drsDrop: 0.24 * p.drsDropMult,
        seed: 0.7,
      }),
    });

    vortexSpecs.push({
      seed: side > 0 ? 0.22 : 0.72,
      points: traceVortexHelix({
        xStart: -0.32,
        xEnd: -3.20,
        yStart: 0.11 + p.rideLift,
        zStartAbs: 0.75,
        side,
        baseRadius: 0.014,
        endRadius: 0.048 + 0.065 * p.edgeNorm,
        turns: 3.0 + p.edgeNorm * 2.2,
        driftY: 0.12,
        driftZ: p.isOutwash ? 0.18 : 0.04,
        speedBase: 0.84 + 0.10 * p.edgeNorm,
        seed: 0.9,
      }),
    });
  }

  return {
    streamGeo: buildMergedTubes(streamSpecs, 5),
    vortexGeo: buildMergedTubes(vortexSpecs, 5),
    params: p,
  };
}

// ============================================================================
// FACTORY KOMPONEN CFD (Kontrak sama dengan komponen F1 lainnya)
// ============================================================================
export function createCfdAeroComponent() {
  const group = new THREE.Group();
  group.name = 'RD_CfdAero';

  const streamMat = new THREE.ShaderMaterial({
    vertexShader: STREAM_VERT,
    fragmentShader: STREAM_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uFlowSpeed: { value: 0.56 },
      uPulseFreq: { value: 2.35 },
      uBaseOpacity: { value: 0.12 },
      uPulseOpacity: { value: 0.82 },
      uStyleMix: { value: 0.0 },
      uDrsMix: { value: 0.0 },
    },
  });

  const vortexMat = new THREE.ShaderMaterial({
    vertexShader: STREAM_VERT,
    fragmentShader: STREAM_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uFlowSpeed: { value: 0.74 },
      uPulseFreq: { value: 3.10 },
      uBaseOpacity: { value: 0.16 },
      uPulseOpacity: { value: 0.88 },
      uStyleMix: { value: 0.0 },
      uDrsMix: { value: 0.0 },
    },
  });

  const floorCpMat = new THREE.ShaderMaterial({
    vertexShader: FLOOR_CP_VERT,
    fragmentShader: FLOOR_CP_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uVenturiPower: { value: 0.78 },
      uPodHalfW: { value: 0.66 },
      uOutwash: { value: 0.0 },
      uEdgeStage: { value: 0.0 },
      uOpacity: { value: 0.52 },
    },
  });

  const floorPlaneGeo = new THREE.PlaneGeometry(4.4, 2.25, 1, 1);
  floorPlaneGeo.rotateX(-Math.PI / 2);
  const floorCpMesh = new THREE.Mesh(floorPlaneGeo, floorCpMat);
  floorCpMesh.position.set(-0.10, 0.014, 0);
  group.add(floorCpMesh);

  let streamMesh = null;
  let vortexMesh = null;
  let lastSig = '';
  let currentDrsMix = 0;

  function rebuildIfNeeded(rdCfg) {
    const sig = [
      rdCfg.frontWingAngle ?? 70,
      rdCfg.rearWingAngle ?? 72,
      rdCfg.frontWingType ?? 'flow_optimization',
      rdCfg.rearWingType ?? 'flow_optimization',
      rdCfg.venturiType ?? 'balanced_venturi',
      rdCfg.activeAeroMode ?? 'balanced_flap',
      rdCfg.rideHeight ?? 65,
      rdCfg.chassisAirflow ?? 'inwash',
      rdCfg.sidepod ?? 'downwash',
      rdCfg.bargeboardStage ?? 'stage1',
      rdCfg.floorEdgeStage ?? 'stage1',
    ].join('|');

    if (sig === lastSig) return;
    lastSig = sig;

    const { streamGeo, vortexGeo, params } = buildFlowGeometries(rdCfg);

    if (streamMesh) {
      streamMesh.geometry.dispose();
      streamMesh.geometry = streamGeo;
    } else {
      streamMesh = new THREE.Mesh(streamGeo, streamMat);
      streamMesh.frustumCulled = false;
      group.add(streamMesh);
    }

    if (vortexMesh) {
      vortexMesh.geometry.dispose();
      vortexMesh.geometry = vortexGeo;
    } else {
      vortexMesh = new THREE.Mesh(vortexGeo, vortexMat);
      vortexMesh.frustumCulled = false;
      group.add(vortexMesh);
    }

    floorCpMat.uniforms.uVenturiPower.value = params.venturiPower;
    floorCpMat.uniforms.uPodHalfW.value = params.sidepod.halfW;
    floorCpMat.uniforms.uOutwash.value = params.isOutwash ? 1.0 : 0.0;
    floorCpMat.uniforms.uEdgeStage.value = params.edgeNorm;
  }

  rebuildIfNeeded({});

  function update(rdCfg = {}) {
    if (rdCfg.showStreamlines !== undefined) {
      group.visible = Boolean(rdCfg.showStreamlines);
    }
    const styleMix = rdCfg.cfdVisualMode === 'smoke' ? 1.0 : 0.0;
    streamMat.uniforms.uStyleMix.value = styleMix;
    vortexMat.uniforms.uStyleMix.value = styleMix * 0.7;

    rebuildIfNeeded(rdCfg);
  }

  function updateAnimation(dt, elapsed, drsOpen = false) {
    if (!group.visible) return;

    const targetDrs = drsOpen ? 1.0 : 0.0;
    currentDrsMix += (targetDrs - currentDrsMix) * Math.min(1, dt * 8);

    const flowRate = 1.0 + currentDrsMix * 0.22;
    streamMat.uniforms.uTime.value = elapsed;
    streamMat.uniforms.uFlowSpeed.value = 0.56 * flowRate;
    streamMat.uniforms.uDrsMix.value = currentDrsMix;

    vortexMat.uniforms.uTime.value = elapsed;
    vortexMat.uniforms.uFlowSpeed.value = 0.74 * flowRate;
    vortexMat.uniforms.uDrsMix.value = currentDrsMix;

    floorCpMat.uniforms.uTime.value = elapsed;
  }

  function dispose() {
    if (streamMesh) streamMesh.geometry.dispose();
    if (vortexMesh) vortexMesh.geometry.dispose();
    floorPlaneGeo.dispose();
    streamMat.dispose();
    vortexMat.dispose();
    floorCpMat.dispose();
  }

  return { group, update, updateAnimation, dispose };
}
