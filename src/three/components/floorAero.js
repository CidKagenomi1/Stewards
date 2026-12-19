import * as THREE from 'three';
import { lerp } from '../shared/geometryHelpers.js';

const VALID_VENTURI = ['high_clearance_floor', 'balanced_venturi', 'aggressive_venturi'];
const VALID_STAGES = ['stage1', 'stage2', 'stage3', 'stage4', 'stage5'];

// Profil lebar setengah lantai (memuat cekungan cutout halus di x = -0.45..0.10 untuk bilah louver)
function floorHalfWidthAtX(x) {
  if (x >= 0.08) {
    const t = Math.min(1, (x - 0.08) / 0.58);
    return lerp(0.735, 0.725, t);
  }
  if (x >= -0.46) {
    // Recess cutout di tengah agar scroll wing & twisted louvers bersarang rapi tanpa clipping
    const u = (x - -0.46) / 0.54;
    const dip = Math.sin(u * Math.PI);
    return 0.738 - dip * 0.044;
  }
  if (x >= -1.02) {
    const u = (x - -1.02) / 0.56;
    return lerp(0.742, 0.738, u);
  }
  if (x >= -1.18) {
    // Taper cepat menghindari roda belakang (tepi dalam roda di z = 0.59, muka depan x = -1.245)
    const u = (x - -1.18) / 0.16;
    return lerp(0.54, 0.742, u * u);
  }
  const u = Math.max(0, Math.min(1, (x - -1.56) / 0.38));
  return lerp(0.475, 0.54, u);
}

/**
 * Helper: membangun satu sisi dek lantai Venturi (watertight, normal dinding tajam terpisah).
 * zMin < zMax selalu dijaga agar winding normal identik untuk side = -1 maupun +1.
 */
function createSculptedFloorHalf({ side, spec, material, nx = 34, nz = 12 }) {
  const xMin = -1.56;
  const xMax = 0.66;
  const zInnerAbs = 0.155; // ruang untuk reference plank tengah (z = -0.155..+0.155)

  const positions = [];
  const uvs = [];
  const indices = [];

  function sampleHeights(x, sAbs) {
    const halfW = floorHalfWidthAtX(x);
    const zAbs = lerp(zInnerAbs, halfW, sAbs);

    // Profil tinggi lantai bawah (Venturi arch + diffuser kick-up)
    let yBot = 0.056;
    let yTop = 0.075;

    // 1. Terowongan Venturi depan -> throat -> ramp tengah
    if (x > -0.35) {
      const throatT = Math.exp(-Math.pow((x - 0.18) / 0.42, 2));
      const inletRamp = x > 0.32 ? Math.pow((x - 0.32) / 0.34, 1.55) : 0;
      const tunnelBand = Math.sin(Math.min(1, Math.max(0, (sAbs - 0.06) / 0.84)) * Math.PI);

      yBot += (spec.throatRise * throatT * 0.45 + spec.inletArch * inletRamp) * tunnelBand;
      yTop += (spec.inletArch * 0.62 * inletRamp + spec.throatRise * 0.25 * throatT) * tunnelBand;
    }

    // 2. Kontur kanal memanjang di permukaan atas (menyerupai sculpting floor pada referensi)
    const ridgeBand = Math.exp(-Math.pow((sAbs - 0.62) / 0.22, 2));
    const swaleLength = Math.sin(Math.max(0, Math.min(1, (x + 1.08) / 1.65)) * Math.PI);
    yTop += 0.022 * ridgeBand * swaleLength;

    // Lekukan downwash tipis tepat di sisi luar dekat cutout belakang
    if (x > -0.62 && x < 0.04 && sAbs > 0.72) {
      const notch = Math.exp(-Math.pow((x + 0.28) / 0.24, 2));
      yTop += 0.014 * notch * ((sAbs - 0.72) / 0.28);
    }

    // 3. Diffuser ramp di bagian belakang (x < -1.04)
    if (x < -1.04) {
      const dT = Math.min(1, (-1.04 - x) / 0.52);
      const diffMask = 1 - Math.pow(sAbs, 4) * 0.35;
      const lift = spec.diffuserLift * Math.pow(dT, 1.45) * diffMask;
      yBot += lift;
      yTop += lift * 0.92 + 0.008 * dT;
    }

    // Jaga ketebalan minimum agar tidak pernah tipis/tembus
    if (yTop - yBot < 0.016) yTop = yBot + 0.016;

    return { z: side * zAbs, yTop, yBot };
  }

  const stride = nz + 1;
  const topVerts = [];
  const botVerts = [];

  for (let i = 0; i <= nx; i++) {
    const u = i / nx;
    const x = lerp(xMin, xMax, u);
    const tRow = [];
    const bRow = [];
    for (let j = 0; j <= nz; j++) {
      // Pastikan urutan j selalu dari z paling kecil (-Z) ke paling besar (+Z)
      const sAbs = side > 0 ? j / nz : 1 - j / nz;
      const h = sampleHeights(x, sAbs);
      tRow.push([x, h.yTop, h.z, u, j / nz]);
      bRow.push([x, h.yBot, h.z, u, j / nz]);
    }
    topVerts.push(tRow);
    botVerts.push(bRow);
  }

  // Simpan vertex permukaan atas & bawah (indexed smooth)
  const topOffset = 0;
  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= nz; j++) {
      const v = topVerts[i][j];
      positions.push(v[0], v[1], v[2]);
      uvs.push(v[3] * 2, v[4] * 1.5);
    }
  }
  const botOffset = positions.length / 3;
  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= nz; j++) {
      const v = botVerts[i][j];
      positions.push(v[0], v[1], v[2]);
      uvs.push(v[3] * 2, v[4] * 1.5);
    }
  }

  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      // Top surface (+Y): (+Z) x (+X) = +Y -> (a, d, b), (d, c, b)
      const a = topOffset + i * stride + j;
      const b = topOffset + (i + 1) * stride + j;
      const c = topOffset + (i + 1) * stride + (j + 1);
      const d = topOffset + i * stride + (j + 1);
      indices.push(a, d, b, d, c, b);

      // Bottom surface (-Y): reverse winding
      const aB = botOffset + i * stride + j;
      const bB = botOffset + (i + 1) * stride + j;
      const cB = botOffset + (i + 1) * stride + (j + 1);
      const dB = botOffset + i * stride + (j + 1);
      indices.push(aB, bB, dB, dB, bB, cB);
    }
  }

  // Dinding samping memakai vertex terpisah agar tepi pantulan cahaya tajam (gaya CAD)
  function pushWallQuad(p0, p1, p2, p3, u0, u1) {
    const base = positions.length / 3;
    positions.push(
      p0[0], p0[1], p0[2],
      p1[0], p1[1], p1[2],
      p2[0], p2[1], p2[2],
      p3[0], p3[1], p3[2]
    );
    uvs.push(u0, 1, u0, 0, u1, 0, u1, 1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  // Dinding Z maksimal (normal +Z) & Z minimal (normal -Z)
  for (let i = 0; i < nx; i++) {
    const u0 = i / nx;
    const u1 = (i + 1) / nx;
    pushWallQuad(
      topVerts[i][nz], botVerts[i][nz], botVerts[i + 1][nz], topVerts[i + 1][nz], u0, u1
    );
    pushWallQuad(
      topVerts[i + 1][0], botVerts[i + 1][0], botVerts[i][0], topVerts[i][0], u1, u0
    );
  }

  // Dinding depan (i = nx, normal +X) & belakang (i = 0, normal -X)
  for (let j = 0; j < nz; j++) {
    const v0 = j / nz;
    const v1 = (j + 1) / nz;
    pushWallQuad(
      topVerts[nx][j], topVerts[nx][j + 1], botVerts[nx][j + 1], botVerts[nx][j], v0, v1
    );
    pushWallQuad(
      topVerts[0][j + 1], topVerts[0][j], botVerts[0][j], botVerts[0][j + 1], v1, v0
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return new THREE.Mesh(geo, material);
}

/**
 * Helper: membangun pita aero / scroll wing / bilah louver terpelintir sepanjang sumbu X
 * (station wajib urut dari belakang x kecil ke depan x besar agar normal konsisten keluar).
 * roll positif selalu mengangkat tepi LUAR (away from centerline) ke atas untuk kedua sisi!
 */
function createOrientedRibbon(stations, side, material, ringSegs = 14) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    const hw = s.width * 0.5;
    const rollAngle = side * (s.roll ?? 0);
    const cosR = Math.cos(rollAngle);
    const sinR = Math.sin(rollAngle);
    const cz = side * s.z;
    const uCoord = i / (stations.length - 1);

    for (let j = 0; j < ringSegs; j++) {
      const theta = (j / ringSegs) * Math.PI * 2;
      const uNorm = Math.cos(theta); // -1..+1 melintang lebar pita (+Z)
      const vSign = Math.sin(theta);

      const pf = (uNorm + 1) * 0.5;
      const thickHere = Math.max(0.0014, s.thick * Math.sin(Math.PI * Math.pow(pf, 0.85)));
      const camberY = (s.camber ?? 0) * (1 - uNorm * uNorm);

      const r = uNorm * hw;
      const up = camberY + vSign * (thickHere * 0.5);

      const rRot = r * cosR - up * sinR;
      const upRot = r * sinR + up * cosR;

      positions.push(s.x, s.y + upRot, cz + rRot);
      uvs.push(uCoord * 2, j / ringSegs);
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < ringSegs; j++) {
      const jNext = (j + 1) % ringSegs;
      const a = i * ringSegs + j;
      const b = (i + 1) * ringSegs + j;
      const c = (i + 1) * ringSegs + jNext;
      const d = i * ringSegs + jNext;
      // (+X) x (-Z) = +Y -> (a, b, d) & (b, c, d) selalu menghadap keluar
      indices.push(a, b, d, b, c, d);
    }
  }

  // Tutup belakang (-X)
  let cy0 = 0, cz0 = 0;
  for (let j = 0; j < ringSegs; j++) {
    cy0 += positions[j * 3 + 1];
    cz0 += positions[j * 3 + 2];
  }
  const cap0 = positions.length / 3;
  positions.push(stations[0].x, cy0 / ringSegs, cz0 / ringSegs);
  uvs.push(0.5, 0.5);
  for (let j = 0; j < ringSegs; j++) {
    indices.push(cap0, j, (j + 1) % ringSegs);
  }

  // Tutup depan (+X)
  const off1 = (stations.length - 1) * ringSegs;
  let cy1 = 0, cz1 = 0;
  for (let j = 0; j < ringSegs; j++) {
    cy1 += positions[(off1 + j) * 3 + 1];
    cz1 += positions[(off1 + j) * 3 + 2];
  }
  const cap1 = positions.length / 3;
  positions.push(stations[stations.length - 1].x, cy1 / ringSegs, cz1 / ringSegs);
  uvs.push(0.5, 0.5);
  for (let j = 0; j < ringSegs; j++) {
    indices.push(cap1, off1 + ((j + 1) % ringSegs), off1 + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return new THREE.Mesh(geo, material);
}

/**
 * Helper: membangun bilah vertikal solid melengkung (inlet fence Venturi, ice-skate blade, strake).
 */
function createVerticalCurveBlade({ pts, side, thickness = 0.009, subDivs = 12, material }) {
  const curve = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(p.x, p.yBot, side * p.z))
  );
  const sampled = [];
  for (let i = 0; i <= subDivs; i++) {
    const t = i / subDivs;
    const bp = curve.getPoint(t);
    const fIdx = t * (pts.length - 1);
    const i0 = Math.floor(fIdx);
    const i1 = Math.min(pts.length - 1, i0 + 1);
    const f = fIdx - i0;
    sampled.push({
      x: bp.x,
      z: bp.z,
      yBot: bp.y,
      yTop: lerp(pts[i0].yTop, pts[i1].yTop, f),
    });
  }

  const halfT = thickness * 0.5;
  const positions = [];
  const uvs = [];
  const indices = [];
  const n = sampled.length;

  for (let i = 0; i < n; i++) {
    const p = sampled[i];
    const prev = sampled[Math.max(0, i - 1)];
    const next = sampled[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    const nx = -tz;
    const nz = tx;

    positions.push(
      p.x + nx * halfT, p.yBot, p.z + nz * halfT,
      p.x + nx * halfT, p.yTop, p.z + nz * halfT,
      p.x - nx * halfT, p.yBot, p.z - nz * halfT,
      p.x - nx * halfT, p.yTop, p.z - nz * halfT
    );
    const u = i / (n - 1);
    uvs.push(u, 0, u, 1, u, 0, u, 1);
  }

  for (let i = 0; i < n - 1; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    indices.push(a, b, b + 1, a, b + 1, a + 1);
    indices.push(a + 2, b + 3, b + 2, a + 2, a + 3, b + 3);
    indices.push(a, a + 2, b + 2, a, b + 2, b);
    indices.push(a + 1, b + 1, b + 3, a + 1, b + 3, a + 3);
  }

  indices.push(0, 1, 3, 0, 3, 2);
  const last = (n - 1) * 4;
  indices.push(last, last + 2, last + 3, last, last + 3, last + 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return new THREE.Mesh(geo, material);
}

// Helper: penopang metal kecil penghubung detached scroll wing ke bibir lantai
function createStayBracket(x, yBot, yTop, zAbs, side, material) {
  const h = Math.max(0.01, yTop - yBot);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.016, h, 0.022), material);
  mesh.position.set(x, yBot + h * 0.5, side * zAbs);
  return mesh;
}

const VENTURI_SPECS = {
  high_clearance_floor: {
    throatRise: 0.032,
    inletArch: 0.048,
    diffuserLift: 0.088,
    fenceCount: 3,
    fenceBotY: 0.044,
    fenceLen: 0.34,
    diffStrakes: 2, // per sisi (+1 tengah = 5 total)
    hasSealGlow: false,
  },
  balanced_venturi: {
    throatRise: 0.056,
    inletArch: 0.082,
    diffuserLift: 0.125,
    fenceCount: 4,
    fenceBotY: 0.032,
    fenceLen: 0.44,
    diffStrakes: 3, // per sisi (7 total)
    hasSealGlow: false,
  },
  aggressive_venturi: {
    throatRise: 0.082,
    inletArch: 0.122,
    diffuserLift: 0.168,
    fenceCount: 4,
    fenceBotY: 0.024, // tetap aman di atas y = 0 saat rideHeight minimum
    fenceLen: 0.54,
    diffStrakes: 3,
    hasSealGlow: true,
  },
};

function buildVenturiAssembly(key, materials, venturiGlowMat, trackBody) {
  const spec = VENTURI_SPECS[key];
  const g = new THREE.Group();
  g.name = `Venturi_${key}`;
  const fencePivots = [];

  for (const side of [-1, 1]) {
    // 1. Dek lantai Venturi kiri & kanan (ditandai bodyworkMeshes agar tembus pandang saat X-Ray)
    const deck = createSculptedFloorHalf({
      side,
      spec,
      material: materials.carbonMat,
    });
    g.add(trackBody(deck));

    // 2. Venturi Inlet Fences melengkung keluar di pintu masuk lantai (x ≈ 0.20..0.70)
    for (let f = 0; f < spec.fenceCount; f++) {
      const fPivot = new THREE.Group();
      const baseZ = 0.25 + f * (0.37 / Math.max(1, spec.fenceCount - 1));
      const fXStart = 0.66 - f * 0.015;
      fPivot.position.set(fXStart, 0, side * baseZ);

      const topFront = 0.095 + spec.inletArch * (0.95 - f * 0.12);
      const blade = createVerticalCurveBlade({
        pts: [
          { x: -spec.fenceLen, z: side * (0.04 + f * 0.025), yBot: spec.fenceBotY + 0.01, yTop: 0.088 },
          { x: -spec.fenceLen * 0.45, z: side * (0.018 + f * 0.012), yBot: spec.fenceBotY, yTop: topFront * 0.88 },
          { x: 0.0, z: 0.0, yBot: spec.fenceBotY + 0.004, yTop: topFront },
        ],
        side,
        thickness: 0.010,
        subDivs: 12,
        material: f === spec.fenceCount - 1 && spec.hasSealGlow ? venturiGlowMat : materials.darkMetalMat,
      });
      fPivot.add(blade);
      g.add(fPivot);
      fencePivots.push({ pivot: fPivot, side, gain: 0.55 + f * 0.15 });
    }

    // 3. Rear Diffuser Strakes + Side Wall
    for (let s = 1; s <= spec.diffStrakes; s++) {
      const sz = (s / spec.diffStrakes) * 0.44;
      const strake = createVerticalCurveBlade({
        pts: [
          { x: -1.57, z: sz, yBot: 0.055, yTop: 0.085 + spec.diffuserLift * 0.88 },
          { x: -1.32, z: sz * 0.94, yBot: 0.048, yTop: 0.08 + spec.diffuserLift * 0.36 },
          { x: -1.08, z: sz * 0.86, yBot: 0.052, yTop: 0.072 },
        ],
        side,
        thickness: 0.010,
        subDivs: 10,
        material: materials.darkMetalMat,
      });
      g.add(strake);
    }

    // Lis gurney tipis di bibir atas exit diffuser (menyala cyan halus pada aggressive_venturi)
    const diffLip = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.014, 0.46),
      spec.hasSealGlow ? venturiGlowMat : materials.carbonMat
    );
    diffLip.position.set(-1.56, 0.078 + spec.diffuserLift, side * 0.24);
    g.add(diffLip);
  }

  // Strake tengah diffuser
  const centerStrake = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.065 + spec.diffuserLift * 0.65, 0.012),
    materials.darkMetalMat
  );
  centerStrake.position.set(-1.35, 0.065 + spec.diffuserLift * 0.35, 0);
  g.add(centerStrake);

  // Strip seal bawah cyan tipis pada varian aggressive_venturi
  if (spec.hasSealGlow) {
    for (const side of [-1, 1]) {
      const sealLine = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 0.010, 0.012),
        venturiGlowMat
      );
      sealLine.position.set(-0.26, 0.050, side * 0.725);
      g.add(sealLine);
    }
  }

  return { group: g, fencePivots };
}

function buildFloorEdgeVariant(stageKey, materials, markerMat) {
  const g = new THREE.Group();
  g.name = `FloorEdge_${stageKey}`;
  const metalMat = materials.silverMat || materials.darkMetalMat;

  for (const side of [-1, 1]) {
    if (stageKey === 'stage1') {
      // Stage 1 — Straight Edge Strip (rapi menutup sepanjang sisi lantai)
      const strip = createOrientedRibbon(
        [
          { x: -1.02, y: 0.066, z: 0.752, width: 0.056, thick: 0.012, camber: 0.002, roll: 0.04 },
          { x: -0.46, y: 0.066, z: 0.752, width: 0.062, thick: 0.012, camber: 0.002, roll: 0.04 },
          { x: 0.08, y: 0.066, z: 0.750, width: 0.060, thick: 0.012, camber: 0.002, roll: 0.04 },
          { x: 0.54, y: 0.068, z: 0.742, width: 0.050, thick: 0.011, camber: 0.001, roll: 0.02 },
        ],
        side,
        materials.carbonMat
      );
      g.add(strip);
      continue;
    }

    // Parameter evolusi sesuai referensi Early 2024 -> End 2024 -> Old 2025 -> New 2025
    const cfg =
      stageKey === 'stage2'
        ? { scrollZ: 0.775, scrollCurl: 0.28, louverCount: 2, louverStick: 0.055, hasMarker: true, hasIceSkate: false, doubleEdge: false, accentEdge: false }
        : stageKey === 'stage3'
        ? { scrollZ: 0.790, scrollCurl: 0.40, louverCount: 3, louverStick: 0.075, hasMarker: true, hasIceSkate: false, doubleEdge: false, accentEdge: false }
        : stageKey === 'stage4'
        ? { scrollZ: 0.805, scrollCurl: 0.50, louverCount: 4, louverStick: 0.092, hasMarker: true, hasIceSkate: true, doubleEdge: false, accentEdge: true }
        : { scrollZ: 0.822, scrollCurl: 0.62, louverCount: 5, louverStick: 0.108, hasMarker: true, hasIceSkate: true, doubleEdge: true, accentEdge: true };

    // 1. Detached Curled Scroll Wing (sayap depan melengkung keluar di x = 0.02..0.56)
    const scroll = createOrientedRibbon(
      [
        { x: -0.02, y: 0.072, z: cfg.scrollZ - 0.022, width: 0.074, thick: 0.012, camber: 0.008, roll: cfg.scrollCurl * 0.95 },
        { x: 0.14, y: 0.076, z: cfg.scrollZ, width: 0.082, thick: 0.013, camber: 0.010, roll: cfg.scrollCurl },
        { x: 0.34, y: 0.074, z: cfg.scrollZ - 0.006, width: 0.076, thick: 0.012, camber: 0.008, roll: cfg.scrollCurl * 0.72 },
        { x: 0.54, y: 0.072, z: 0.752, width: 0.052, thick: 0.011, camber: 0.004, roll: cfg.scrollCurl * 0.25 },
      ],
      side,
      cfg.accentEdge ? materials.bodyPaintMat : materials.carbonMat
    );
    g.add(scroll);

    // Bracket stays metal penghubung scroll wing ke tepi dek lantai
    const stayCount = stageKey === 'stage2' ? 2 : 3;
    for (let st = 0; st < stayCount; st++) {
      const sx = lerp(0.06, 0.42, st / Math.max(1, stayCount - 1));
      g.add(createStayBracket(sx, 0.060, 0.078, 0.736, side, metalMat));
    }

    // 2. Bibir belakang bertingkat (stepped notch shelf x = -0.96..-0.38)
    const rearEdge = createOrientedRibbon(
      [
        { x: -1.04, y: 0.072, z: 0.742, width: 0.052, thick: 0.012, camber: 0.003, roll: 0.14 },
        { x: -0.78, y: 0.076, z: 0.768, width: 0.068, thick: 0.013, camber: 0.006, roll: 0.26 },
        { x: -0.52, y: 0.080, z: 0.782, width: 0.074, thick: 0.014, camber: 0.008, roll: 0.34 },
        { x: -0.38, y: 0.076, z: 0.762, width: 0.058, thick: 0.012, camber: 0.005, roll: 0.22 },
      ],
      side,
      materials.carbonMat
    );
    g.add(rearEdge);

    // Penanda oranye khas stepped cutout (seperti foto referensi)
    if (cfg.hasMarker) {
      const marker = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, 0.018, 0.068),
        markerMat
      );
      marker.position.set(-0.56, 0.088, side * 0.778);
      marker.rotation.x = side * 0.32;
      g.add(marker);
    }

    // 3. Deretan bilah louver heliks terpelintir (twisted gills) menonjol di mid-cutout
    for (let l = 0; l < cfg.louverCount; l++) {
      const lt = cfg.louverCount === 1 ? 0.5 : l / (cfg.louverCount - 1);
      const xIn = lerp(-0.32, -0.03, lt);
      const xOut = xIn - 0.115; // menyapu ke belakang & keluar
      const zBase = floorHalfWidthAtX((xIn + xOut) * 0.5);
      const zOut = zBase + cfg.louverStick;
      const rollTip = 0.62 + lt * 0.14;

      const vane = createOrientedRibbon(
        [
          { x: xOut, y: 0.084 + lt * 0.008, z: zOut, width: 0.034, thick: 0.008, camber: 0.006, roll: rollTip },
          { x: (xIn + xOut) * 0.5, y: 0.076, z: lerp(zBase - 0.01, zOut, 0.52), width: 0.044, thick: 0.009, camber: 0.005, roll: 0.42 },
          { x: xIn, y: 0.068, z: zBase - 0.025, width: 0.038, thick: 0.008, camber: 0.002, roll: 0.14 },
        ],
        side,
        l % 2 === 0 ? metalMat : materials.darkMetalMat,
        12
      );
      g.add(vane);
    }

    // 4. Ice-Skate Blade memanjang di depan ban belakang (Stage 4 & 5)
    if (cfg.hasIceSkate) {
      const skate = createVerticalCurveBlade({
        pts: [
          { x: -1.10, z: 0.720, yBot: 0.052, yTop: 0.112 },
          { x: -0.92, z: 0.768, yBot: 0.050, yTop: 0.132 },
          { x: -0.70, z: 0.778, yBot: 0.052, yTop: 0.116 },
          { x: -0.56, z: 0.762, yBot: 0.058, yTop: 0.095 },
        ],
        side,
        thickness: 0.010,
        subDivs: 14,
        material: metalMat,
      });
      g.add(skate);
    }

    // 5. Detail khusus Stage 5 — Upper seal lip beraksen + double rear tire-squirt flap
    if (cfg.doubleEdge) {
      const upperSealLip = createOrientedRibbon(
        [
          { x: -0.96, y: 0.088, z: 0.790, width: 0.032, thick: 0.008, camber: 0.005, roll: 0.78 },
          { x: -0.45, y: 0.092, z: 0.808, width: 0.034, thick: 0.008, camber: 0.005, roll: 0.82 },
          { x: 0.14, y: 0.094, z: 0.848, width: 0.036, thick: 0.009, camber: 0.006, roll: 0.76 },
          { x: 0.50, y: 0.084, z: 0.782, width: 0.028, thick: 0.008, camber: 0.004, roll: 0.48 },
        ],
        side,
        materials.accentMat
      );
      g.add(upperSealLip);

      const squirtFlap = createVerticalCurveBlade({
        pts: [
          { x: -1.18, z: 0.565, yBot: 0.068, yTop: 0.148 },
          { x: -1.10, z: 0.655, yBot: 0.068, yTop: 0.136 },
          { x: -1.00, z: 0.735, yBot: 0.068, yTop: 0.118 },
        ],
        side,
        thickness: 0.009,
        subDivs: 10,
        material: materials.accentMat,
      });
      g.add(squirtFlap);

      // Mini bracket tipis pengikat upper lip ke bibir bawah
      for (const bx of [-0.72, -0.48, 0.24]) {
        g.add(createStayBracket(bx, 0.072, 0.090, bx > 0 ? 0.82 : 0.78, side, materials.carbonMat));
      }
    }
  }

  return g;
}

/**
 * Factory Komponen Lantai Venturi + Diffuser + Floor Edge Wing (Stage 1..5).
 * @param {object} params
 * @param {object} params.materials - { bodyPaintMat, accentMat, carbonMat, darkMetalMat, silverMat? }
 */
export function createFloorAeroComponent({ materials }) {
  const group = new THREE.Group();
  group.name = 'RD_FloorAero';

  const bodyworkMeshes = [];
  const trackBody = (mesh) => {
    bodyworkMeshes.push(mesh);
    return mesh;
  };

  // Material lokal kecil (di-dispose saat cleanup)
  const markerMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    metalness: 0.2,
  });

  const venturiGlowMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
    metalness: 0.45,
    roughness: 0.3,
  });

  // --- Bagian Statis Bersama: Reference Plank / T-Tray & Titanium Skid ---
  const centerPlank = new THREE.Mesh(
    new THREE.BoxGeometry(2.24, 0.020, 0.31),
    materials.darkMetalMat
  );
  centerPlank.position.set(-0.44, 0.064, 0);
  group.add(centerPlank);

  const tTrayBib = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.016, 0.24),
    materials.silverMat || materials.darkMetalMat
  );
  tTrayBib.position.set(0.72, 0.060, 0);
  tTrayBib.rotation.z = -0.06;
  group.add(tTrayBib);

  // --- 3 Varian Venturi / Ground Effect ---
  const venturiVariants = {};
  const allFencePivots = [];
  VALID_VENTURI.forEach((key) => {
    const v = buildVenturiAssembly(key, materials, venturiGlowMat, trackBody);
    v.group.visible = key === 'balanced_venturi';
    venturiVariants[key] = v;
    allFencePivots.push(...v.fencePivots);
    group.add(v.group);
  });

  // --- 5 Varian Floor Edge Wing (eksklusif per stage agar cutout tidak tumpang-tindih) ---
  const edgeVariants = {};
  VALID_STAGES.forEach((key) => {
    const eg = buildFloorEdgeVariant(key, materials, markerMat);
    eg.visible = key === 'stage1';
    edgeVariants[key] = eg;
    group.add(eg);
  });

  function update(rdConfig = {}) {
    const activeVenturi = venturiVariants[rdConfig.venturiType]
      ? rdConfig.venturiType
      : 'balanced_venturi';
    const activeStage = edgeVariants[rdConfig.floorEdgeStage]
      ? rdConfig.floorEdgeStage
      : 'stage1';

    Object.entries(venturiVariants).forEach(([k, v]) => {
      v.group.visible = k === activeVenturi;
    });
    Object.entries(edgeVariants).forEach(([k, eg]) => {
      eg.visible = k === activeStage;
    });

    // Respons halus sudut Venturi inlet fence terhadap Inwash / Outwash
    const isOutwash = rdConfig.chassisAirflow === 'outwash';
    const yawDelta = isOutwash ? 0.09 : -0.05;
    allFencePivots.forEach(({ pivot, side, gain }) => {
      pivot.rotation.y = side * yawDelta * gain;
    });
  }

  function dispose() {
    group.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        obj.geometry.dispose();
      }
    });
    markerMat.dispose();
    venturiGlowMat.dispose();
  }

  return { group, bodyworkMeshes, update, dispose };
}
