import * as THREE from 'three';
import { createWingElement, lerp } from '../shared/geometryHelpers.js';

const VALID_SIDEPODS = ['downwash', 'inwash_bathtub', 'zeropod', 'aggressive_undercut'];

const LOUVER_COUNTS = {
  compact: 3,
  balanced: 6,
  heavy_duty: 10,
};

/**
 * Helper lokal lofting sidepod asimetris:
 * - Sisi dalam (facing monocoque) tetap rata agar rapat menyatu ke fuselage tanpa celah.
 * - Sisi luar mendukung undercut bawah tajam, bahu atas tegas, dan cekungan bathtub di tengah dek.
 * Normal menghadap keluar (sumbu +X = Depan, +Y = Atas, Z = Kiri/Kanan).
 */
function createSidepodLoft(stations, side, material, radialSegs = 32) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    const yMid = (s.yTop + s.yBottom) * 0.5;
    const hy = Math.max(0.004, (s.yTop - s.yBottom) * 0.5);
    const vPower = s.vPower ?? 0.78;
    const hPower = s.hPower ?? 0.76;
    const topScale = s.topScale ?? 1.0;
    const botScale = s.botScale ?? 1.0;
    const undercut = s.undercut ?? 0.0;       // memotong sisi luar bawah ke dalam
    const bathtub = s.bathtub ?? 0.0;         // kedalaman cekungan atas (inwash_bathtub)
    const rimBoost = s.rimBoost ?? 0.0;       // bibir bahu luar sedikit terangkat
    const zCenter = side * s.zOff;
    const uCoord = i / (stations.length - 1);

    for (let j = 0; j <= radialSegs; j++) {
      const vCoord = j / radialSegs;
      const theta = vCoord * Math.PI * 2;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);

      // +1 = sisi luar (menghadap pinggir lantai), -1 = sisi dalam (masuk ke monocoque)
      const outward = ct * side;

      const tTop = Math.max(0, st);
      const tBot = Math.max(0, -st);
      const taper = 1 - tTop * (1 - topScale) - tBot * (1 - botScale);

      // Cekungan bathtub terkonsentrasi di tengah lebar dek atas, menyisakan bibir luar & dalam
      const gullyProfile = Math.exp(-Math.pow((ct - side * 0.05) / 0.48, 2));
      const yDip = st > 0 ? bathtub * Math.pow(st, 1.35) * gullyProfile : 0;

      // Bibir bahu luar sedikit naik untuk downwash / bathtub / aggressive undercut
      const rim = st > 0 && outward > 0 ? rimBoost * st * Math.sin(outward * Math.PI) : 0;

      const y = yMid + Math.sign(st) * Math.pow(Math.abs(st), vPower) * hy - yDip + rim;

      // Undercut hanya memahat sisi luar bagian bawah agar sisi dalam tetap menempel ke sasis
      let zLocal = Math.sign(ct) * Math.pow(Math.abs(ct), hPower) * s.halfW * taper;
      if (st < 0 && outward > 0 && undercut > 0) {
        zLocal -= side * undercut * Math.pow(-st, 0.85) * Math.pow(outward, 0.9);
      }

      positions.push(s.x, y, zCenter + zLocal);
      uvs.push(uCoord * 2, vCoord * 2);
    }
  }

  const ring = radialSegs + 1;
  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ring + j;
      const b = (i + 1) * ring + j;
      const c = (i + 1) * ring + (j + 1);
      const d = i * ring + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  // Tutup belakang (-X)
  const rear = stations[0];
  const rearCenterIdx = positions.length / 3;
  positions.push(rear.x, (rear.yTop + rear.yBottom) * 0.5, side * rear.zOff);
  uvs.push(0.5, 0.5);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(rearCenterIdx, j, j + 1);
  }

  // Tutup depan (+X)
  const front = stations[stations.length - 1];
  const frontOffset = (stations.length - 1) * ring;
  const frontCenterIdx = positions.length / 3;
  positions.push(front.x, (front.yTop + front.yBottom) * 0.5, side * front.zOff);
  uvs.push(0.5, 0.5);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(frontCenterIdx, frontOffset + j + 1, frontOffset + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return new THREE.Mesh(geo, material);
}

// Sampling linear properti permukaan atas & lebar dari station agar louver/spion selalu menempel pas
function sampleStations(stations, x) {
  if (x <= stations[0].x) return stations[0];
  if (x >= stations[stations.length - 1].x) return stations[stations.length - 1];
  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[i];
    const b = stations[i + 1];
    if (x >= a.x && x <= b.x) {
      const t = (x - a.x) / Math.max(0.0001, b.x - a.x);
      return {
        x,
        yTop: lerp(a.yTop, b.yTop, t),
        yBottom: lerp(a.yBottom, b.yBottom, t),
        zOff: lerp(a.zOff, b.zOff, t),
        halfW: lerp(a.halfW, b.halfW, t),
        bathtub: lerp(a.bathtub ?? 0, b.bathtub ?? 0, t),
        topScale: lerp(a.topScale ?? 1, b.topScale ?? 1, t),
      };
    }
  }
  return stations[0];
}

// Helper: bentuk rounded rectangle untuk shroud / mulut intake radiator (menghadap +X setelah rotateY)
function createRoundedBezelMesh(widthZ, heightY, depthX, radius, material, bevel = 0.008) {
  const hw = widthZ * 0.5;
  const hh = heightY * 0.5;
  const r = Math.min(radius, hw * 0.8, hh * 0.8);

  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: depthX,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateY(Math.PI / 2); // ekstrusi menjadi menghadap +X (depan)
  return new THREE.Mesh(geo, material);
}

// Helper: susunan bilah kisi intake + garis aksen di dalam mulut radiator
function createInletAssembly({ spec, side, materials, trackBody }) {
  const g = new THREE.Group();
  g.position.set(spec.inletX, spec.inletY, side * spec.inletZ);

  // Shroud / bingkai luar intake
  const frame = createRoundedBezelMesh(
    spec.inletW + 0.036,
    spec.inletH + 0.032,
    spec.inletDepth,
    spec.inletRadius,
    materials.carbonMat,
    0.007
  );
  g.add(frame);

  // Rongga radiator gelap (sedikit maju agar tajam di sudut 3/4 depan)
  const cavity = createRoundedBezelMesh(
    spec.inletW,
    spec.inletH,
    spec.inletDepth + 0.012,
    Math.max(0.012, spec.inletRadius - 0.01),
    materials.darkMetalMat,
    0
  );
  g.add(cavity);

  // Garis sirip horizontal tipis di dalam lubang pendingin
  const slatCount = spec.inletH > 0.14 ? 3 : 2;
  for (let i = 0; i < slatCount; i++) {
    const t = (i + 1) / (slatCount + 1) - 0.5;
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.006, spec.inletW * 0.9),
      materials.carbonMat
    );
    slat.position.set(spec.inletDepth + 0.012, t * spec.inletH, 0);
    g.add(slat);
  }

  // Overbite upper lip (maju di atas intake, menonjol pada aggressive_undercut & downwash)
  if (spec.overbiteLen > 0) {
    const lip = createWingElement({
      chordIn: spec.overbiteLen,
      chordOut: spec.overbiteLen * 0.88,
      thickIn: 0.016,
      thickOut: 0.012,
      camberIn: 0.04,
      camberOut: 0.03,
      zIn: -spec.inletW * 0.55,
      zOut: spec.inletW * 0.55,
      material: materials.bodyPaintMat,
    });
    lip.position.set(spec.inletDepth + spec.overbiteLen + 0.005, spec.inletH * 0.5 + 0.014, 0);
    trackBody(lip);
    g.add(lip);
  }

  return g;
}

// Helper: kaca spion & 2 tangkai aero (dalam ke monocoque, bawah ke dek sidepod)
function createMirrorAssembly({ stations, side, mirrorZ, materials, trackBody }) {
  const g = new THREE.Group();
  const mirrorX = 0.50;
  const mirrorY = 0.625;
  const st = sampleStations(stations, mirrorX);

  // Rumah spion sculpted
  const housing = createRoundedBezelMesh(0.11, 0.036, 0.062, 0.01, materials.accentMat, 0.004);
  housing.position.set(mirrorX - 0.03, mirrorY, side * mirrorZ);
  trackBody(housing);
  g.add(housing);

  // Kaca spion menghadap belakang (-X)
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(0.006, 0.024, 0.088),
    materials.silverMat || materials.darkMetalMat
  );
  glass.position.set(mirrorX - 0.034, mirrorY, side * mirrorZ);
  g.add(glass);

  // Tangkai horizontal dari dinding monocoque (|z| = 0.22)
  const spanIn = Math.max(0.08, mirrorZ - 0.22);
  const stalkHoriz = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, 0.009, spanIn),
    materials.carbonMat
  );
  stalkHoriz.position.set(mirrorX, mirrorY - 0.01, side * (0.22 + spanIn * 0.5));
  g.add(stalkHoriz);

  // Tangkai vertikal penyangga ke bahu sidepod (hanya jika sidepod berada di bawah spion)
  const podSurfaceZ = Math.min(mirrorZ - 0.01, st.zOff + st.halfW * 0.25);
  const podSurfaceY = st.yTop - st.bathtub * 0.25;
  const stalkH = Math.max(0.025, mirrorY - podSurfaceY);
  const stalkVert = new THREE.Mesh(
    new THREE.BoxGeometry(0.042, stalkH, 0.009),
    materials.carbonMat
  );
  stalkVert.position.set(mirrorX, podSurfaceY + stalkH * 0.5, side * podSurfaceZ);
  g.add(stalkVert);

  return g;
}

// Helper: garis aksen kontur tipis di sepanjang bahu luar sidepod
function createShoulderPinstripe(stations, side, yOffset, zFrac, material) {
  const pts = stations.map((s) => {
    const zOut = side * (s.zOff + s.halfW * (s.topScale ?? 1) * zFrac);
    return new THREE.Vector3(s.x, s.yTop + yOffset, zOut);
  });
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.007, 6, false), material);
}

// Helper: kisi louver pendingin yang menempel tepat pada permukaan atas sidepod aktif
function buildLouverSet(stations, side, count, xStart, xEnd, zOffsetFromCenter, materials, isBathtub) {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = lerp(xStart, xEnd, t);
    const st = sampleStations(stations, x);
    const stNext = sampleStations(stations, x - 0.04);

    // Hitung kemiringan dek lokal agar bilah louver sejajar dengan lekukan ramp
    const yHere = st.yTop - (isBathtub ? st.bathtub * 0.86 : st.bathtub * 0.2);
    const yNext = stNext.yTop - (isBathtub ? stNext.bathtub * 0.86 : stNext.bathtub * 0.2);
    const slopeZ = Math.atan2(yHere - yNext, 0.04);

    const w = lerp(isBathtub ? 0.13 : 0.105, isBathtub ? 0.08 : 0.068, t);
    const louver = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.011, w),
      materials.darkMetalMat
    );
    louver.position.set(x, yHere + 0.002, side * (st.zOff + zOffsetFromCenter));
    louver.rotation.z = slopeZ;
    louver.rotation.y = side * 0.22;
    g.add(louver);
  }
  return g;
}

const SIDEPOD_SPECS = {
  downwash: {
    inletX: 0.60, inletY: 0.435, inletZ: 0.425, inletH: 0.118, inletW: 0.31,
    inletDepth: 0.045, inletRadius: 0.045, overbiteLen: 0.055,
    mirrorZ: 0.47, louverRange: [0.24, -0.44], louverZOffset: 0.01, isBathtub: false,
    vanePos: [0.66, 0.35, 0.62], vaneH: 0.19,
    exitRingRadius: 0.045, exitRingPos: [-1.14, 0.20, 0.23],
    stations: [
      { x: -1.20, yBottom: 0.125, yTop: 0.235, zOff: 0.22, halfW: 0.105, topScale: 0.62, botScale: 0.78, undercut: 0.02 },
      { x: -0.78, yBottom: 0.125, yTop: 0.335, zOff: 0.34, halfW: 0.195, topScale: 0.76, botScale: 0.72, undercut: 0.055 },
      { x: -0.32, yBottom: 0.140, yTop: 0.460, zOff: 0.42, halfW: 0.245, topScale: 0.86, botScale: 0.68, undercut: 0.085, rimBoost: 0.010 },
      { x:  0.14, yBottom: 0.165, yTop: 0.530, zOff: 0.44, halfW: 0.255, topScale: 0.90, botScale: 0.65, undercut: 0.095, rimBoost: 0.012 },
      { x:  0.46, yBottom: 0.215, yTop: 0.540, zOff: 0.44, halfW: 0.248, topScale: 0.92, botScale: 0.68, undercut: 0.085, rimBoost: 0.010 },
      { x:  0.62, yBottom: 0.275, yTop: 0.515, zOff: 0.42, halfW: 0.230, topScale: 0.93, botScale: 0.74, undercut: 0.055 },
    ],
  },

  inwash_bathtub: {
    inletX: 0.60, inletY: 0.43, inletZ: 0.455, inletH: 0.145, inletW: 0.36,
    inletDepth: 0.052, inletRadius: 0.062, overbiteLen: 0.025,
    mirrorZ: 0.49, louverRange: [0.22, -0.52], louverZOffset: 0.02, isBathtub: true,
    vanePos: [0.66, 0.34, 0.66], vaneH: 0.20,
    exitRingRadius: 0.058, exitRingPos: [-1.14, 0.22, 0.26],
    stations: [
      { x: -1.20, yBottom: 0.130, yTop: 0.265, zOff: 0.24, halfW: 0.125, topScale: 0.72, botScale: 0.84, undercut: 0.02, bathtub: 0.018 },
      { x: -0.78, yBottom: 0.130, yTop: 0.415, zOff: 0.39, halfW: 0.235, topScale: 0.90, botScale: 0.76, undercut: 0.045, bathtub: 0.068, rimBoost: 0.018 },
      { x: -0.32, yBottom: 0.140, yTop: 0.535, zOff: 0.46, halfW: 0.275, topScale: 0.95, botScale: 0.72, undercut: 0.060, bathtub: 0.095, rimBoost: 0.024 },
      { x:  0.14, yBottom: 0.165, yTop: 0.565, zOff: 0.47, halfW: 0.280, topScale: 0.96, botScale: 0.70, undercut: 0.060, bathtub: 0.088, rimBoost: 0.022 },
      { x:  0.46, yBottom: 0.205, yTop: 0.560, zOff: 0.465, halfW: 0.270, topScale: 0.95, botScale: 0.72, undercut: 0.050, bathtub: 0.048, rimBoost: 0.014 },
      { x:  0.62, yBottom: 0.250, yTop: 0.530, zOff: 0.450, halfW: 0.255, topScale: 0.94, botScale: 0.78, undercut: 0.030, bathtub: 0.012 },
    ],
  },

  zeropod: {
    inletX: 0.60, inletY: 0.375, inletZ: 0.315, inletH: 0.225, inletW: 0.088,
    inletDepth: 0.048, inletRadius: 0.036, overbiteLen: 0.0,
    mirrorZ: 0.48, louverRange: [0.24, -0.36], louverZOffset: -0.01, isBathtub: false,
    vanePos: [0.64, 0.34, 0.42], vaneH: 0.20,
    exitRingRadius: 0.034, exitRingPos: [-1.10, 0.22, 0.19],
    hasSisWinglet: true,
    stations: [
      { x: -1.16, yBottom: 0.130, yTop: 0.245, zOff: 0.19, halfW: 0.075, topScale: 0.62, botScale: 0.86, undercut: 0.01 },
      { x: -0.72, yBottom: 0.130, yTop: 0.365, zOff: 0.27, halfW: 0.115, topScale: 0.74, botScale: 0.78, undercut: 0.02 },
      { x: -0.22, yBottom: 0.145, yTop: 0.475, zOff: 0.30, halfW: 0.130, topScale: 0.78, botScale: 0.75, undercut: 0.025 },
      { x:  0.22, yBottom: 0.170, yTop: 0.515, zOff: 0.305, halfW: 0.132, topScale: 0.82, botScale: 0.75, undercut: 0.025 },
      { x:  0.48, yBottom: 0.210, yTop: 0.510, zOff: 0.30, halfW: 0.125, topScale: 0.84, botScale: 0.78, undercut: 0.020 },
      { x:  0.62, yBottom: 0.235, yTop: 0.495, zOff: 0.29, halfW: 0.118, topScale: 0.86, botScale: 0.82, undercut: 0.012 },
    ],
  },

  aggressive_undercut: {
    inletX: 0.61, inletY: 0.485, inletZ: 0.455, inletH: 0.092, inletW: 0.34,
    inletDepth: 0.056, inletRadius: 0.032, overbiteLen: 0.085,
    mirrorZ: 0.49, louverRange: [0.22, -0.46], louverZOffset: 0.02, isBathtub: false,
    vanePos: [0.68, 0.35, 0.65], vaneH: 0.21,
    exitRingRadius: 0.040, exitRingPos: [-1.14, 0.20, 0.22],
    stations: [
      { x: -1.20, yBottom: 0.125, yTop: 0.225, zOff: 0.21, halfW: 0.098, topScale: 0.58, botScale: 0.78, undercut: 0.025 },
      { x: -0.78, yBottom: 0.145, yTop: 0.355, zOff: 0.36, halfW: 0.205, topScale: 0.82, botScale: 0.52, undercut: 0.095 },
      { x: -0.32, yBottom: 0.195, yTop: 0.490, zOff: 0.435, halfW: 0.255, topScale: 0.90, botScale: 0.44, undercut: 0.135, rimBoost: 0.016 },
      { x:  0.14, yBottom: 0.260, yTop: 0.548, zOff: 0.455, halfW: 0.268, topScale: 0.94, botScale: 0.40, undercut: 0.145, rimBoost: 0.018 },
      { x:  0.46, yBottom: 0.335, yTop: 0.562, zOff: 0.455, halfW: 0.258, topScale: 0.96, botScale: 0.44, undercut: 0.135, rimBoost: 0.014 },
      { x:  0.63, yBottom: 0.385, yTop: 0.548, zOff: 0.440, halfW: 0.245, topScale: 0.96, botScale: 0.52, undercut: 0.095 },
    ],
  },
};

function buildSidepodVariant(key, materials, trackBody) {
  const spec = SIDEPOD_SPECS[key];
  const variantGroup = new THREE.Group();
  const louverGroups = {
    compact: new THREE.Group(),
    balanced: new THREE.Group(),
    heavy_duty: new THREE.Group(),
  };
  const airflowVanes = []; // { pivot, side }

  for (const side of [-1, 1]) {
    // 1. Bodywork Sidepod Utama (Lofted Asimetris)
    const podMesh = createSidepodLoft(spec.stations, side, materials.bodyPaintMat, 32);
    variantGroup.add(trackBody(podMesh));

    // 2. Inlet Radiator & Overbite Lip
    const inlet = createInletAssembly({ spec, side, materials, trackBody });
    variantGroup.add(inlet);

    // 3. Pinstripe aksen kontur di bahu luar
    const stripe = createShoulderPinstripe(spec.stations, side, -0.016, 0.72, materials.accentMat);
    variantGroup.add(trackBody(stripe));

    // 4. Wing Mirror & Twin Stalks
    const mirror = createMirrorAssembly({
      stations: spec.stations,
      side,
      mirrorZ: spec.mirrorZ,
      materials,
      trackBody,
    });
    variantGroup.add(mirror);

    // 5. Bilateral Leading-Edge Intake Vane (bereaksi pada chassisAirflow inwash/outwash)
    const vanePivot = new THREE.Group();
    vanePivot.position.set(spec.vanePos[0], spec.vanePos[1], side * spec.vanePos[2]);
    const vaneMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, spec.vaneH, 0.010),
      materials.carbonMat
    );
    vanePivot.add(vaneMesh);
    variantGroup.add(vanePivot);
    airflowVanes.push({ pivot: vanePivot, side });

    // 6. Ciri khas Zeropod: upper SIS aero winglet fairing di atas lantai terbuka
    if (spec.hasSisWinglet) {
      const sisFairing = createWingElement({
        chordIn: 0.14,
        chordOut: 0.085,
        thickIn: 0.036,
        thickOut: 0.018,
        camberIn: 0.06,
        camberOut: 0.04,
        zIn: side * 0.30,
        zOut: side * 0.64,
        sweep: 0.055,
        dihedral: 0.012,
        twistOut: -0.08,
        material: materials.bodyPaintMat,
      });
      sisFairing.position.set(0.49, 0.37, 0);
      variantGroup.add(trackBody(sisFairing));

      // Tiang tipis ujung luar winglet ke lantai
      const sisFence = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.28, 0.01),
        materials.carbonMat
      );
      sisFence.position.set(0.43, 0.225, side * 0.64);
      variantGroup.add(sisFence);
    }

    // 7. Kisi Pendingin per level coolingDurability (nempel langsung di kontur dek varian ini)
    Object.keys(LOUVER_COUNTS).forEach((coolKey) => {
      const set = buildLouverSet(
        spec.stations,
        side,
        LOUVER_COUNTS[coolKey],
        spec.louverRange[0],
        spec.louverRange[1],
        spec.louverZOffset,
        materials,
        spec.isBathtub
      );
      louverGroups[coolKey].add(set);
    });

    // 8. Rear Cooling Exit Cannon (terlihat lebih besar saat heavy_duty)
    const exitHeavy = new THREE.Mesh(
      new THREE.CylinderGeometry(spec.exitRingRadius * 1.25, spec.exitRingRadius * 1.1, 0.10, 14),
      materials.darkMetalMat
    );
    exitHeavy.rotation.z = Math.PI / 2;
    exitHeavy.position.set(spec.exitRingPos[0], spec.exitRingPos[1], side * spec.exitRingPos[2]);
    louverGroups.heavy_duty.add(exitHeavy);
  }

  Object.entries(louverGroups).forEach(([coolKey, lg]) => {
    lg.visible = coolKey === 'balanced';
    variantGroup.add(lg);
  });

  return { group: variantGroup, louverGroups, airflowVanes };
}

/**
 * Factory Komponen Sidepod F1 (terisolasi penuh dari struktur mobil lain).
 * @param {object} params
 * @param {object} params.materials - { bodyPaintMat, accentMat, carbonMat, darkMetalMat, silverMat? }
 */
export function createSidepodsComponent({ materials }) {
  const group = new THREE.Group();
  group.name = 'RD_Sidepods';

  const bodyworkMeshes = [];
  const trackBody = (mesh) => {
    bodyworkMeshes.push(mesh);
    return mesh;
  };

  const variants = {};
  VALID_SIDEPODS.forEach((key) => {
    const v = buildSidepodVariant(key, materials, trackBody);
    v.group.visible = key === 'downwash';
    variants[key] = v;
    group.add(v.group);
  });

  function update(rdConfig = {}) {
    const activePod = variants[rdConfig.sidepod] ? rdConfig.sidepod : 'downwash';
    const activeCool = LOUVER_COUNTS[rdConfig.coolingDurability]
      ? rdConfig.coolingDurability
      : 'balanced';
    const isOutwash = rdConfig.chassisAirflow === 'outwash';

    Object.entries(variants).forEach(([key, v]) => {
      v.group.visible = key === activePod;

      Object.entries(v.louverGroups).forEach(([coolKey, lg]) => {
        lg.visible = coolKey === activeCool;
      });

      // Bilah vane depan menekuk keluar (outwash) atau mengarah ke dalam (inwash)
      v.airflowVanes.forEach(({ pivot, side }) => {
        pivot.rotation.y = side * (isOutwash ? 0.34 : -0.22);
      });
    });
  }

  function dispose() {
    group.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        obj.geometry.dispose();
      }
    });
  }

  return { group, bodyworkMeshes, update, dispose };
}
