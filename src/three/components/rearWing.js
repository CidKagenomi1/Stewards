import * as THREE from 'three';
import { createWingElement, lerp, normLevel } from '../shared/geometryHelpers.js';

const DRS_OPEN_RAD = {
  conservative_flap: 0.22, // ~12.6° (grip bias, slot ringkas)
  balanced_flap: 0.48,     // ~27.5° (standar seimbang)
  aggressive_flap: 0.77,   // ~44.1° (extreme stall slot, top speed bias)
  macarena_wing: Math.PI,  // 180° (flip penuh memutus drag)
};

const MODE_INDICATOR_HEX = {
  conservative_flap: 0x38bdf8,
  balanced_flap: 0xf59e0b,
  aggressive_flap: 0xef4444,
  macarena_wing: 0xd946ef,
};

const UP_VEC = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const _tmpAnchor = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();

/**
 * Membuat elemen sayap dengan lengkungan "spoon" (bagian tengah lebih rendah & chord lebih lebar,
 * ujung naik & menyempit ke arah endplate).
 * Normal & urutan indeks identik dengan geometryHelpers.js (sumbu +X = Depan, +Y = Atas).
 */
function createSpoonWingElement({
  halfSpan,
  chordCenter,
  chordOuter,
  thickCenter,
  thickOuter,
  camberCenter,
  camberOuter,
  spoonDepth = 0.04,
  xOffsetCenter = 0,
  xOffsetOuter = 0,
  hingeAtRear = false, // true untuk DRS flap: sumbu engsel belakang (u=1) lurus sepanjang Z
  leSpoonDip = 0,      // turunkan leading edge tengah agar rapat menutup spoon mainplane
  profileSteps = 12,
  spanSegs = 18,
  material,
}) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const ringCount = profileSteps * 2;

  for (let i = 0; i <= spanSegs; i++) {
    const tSpan = i / spanSegs;
    const z = lerp(-halfSpan, halfSpan, tSpan);
    const s = Math.abs(z) / halfSpan; // 0 = tengah, 1 = ujung endplate
    const spoonFactor = Math.pow(s, 1.75);

    const chord = lerp(chordCenter, chordOuter, spoonFactor);
    const thick = lerp(thickCenter, thickOuter, spoonFactor);
    const camber = lerp(camberCenter, camberOuter, spoonFactor);
    const xOff = lerp(xOffsetCenter, xOffsetOuter, spoonFactor);
    const yDip = hingeAtRear ? 0 : lerp(-spoonDepth, 0, spoonFactor);
    const dipFront = hingeAtRear ? lerp(leSpoonDip, 0, spoonFactor) : 0;

    const pushPt = (px, py, j) => {
      positions.push(px + xOff, py + yDip, z);
      uvs.push(tSpan, j / ringCount);
    };

    let j = 0;
    // Permukaan atas: leading edge (u=0) -> trailing edge (u=1)
    for (let k = 0; k <= profileSteps; k++) {
      const u = k / profileSteps;
      const px = hingeAtRear ? (1 - u) * chord : -u * chord;
      const yc = hingeAtRear
        ? -camber * chord * Math.pow(1 - u, 1.8) - dipFront * (1 - u)
        : camber * chord * u * u;
      const yt = thick * Math.sin(Math.PI * Math.pow(u, 0.58)) * (1 - 0.16 * u);
      pushPt(px, yc + yt * 0.42, j++);
    }
    // Permukaan bawah: trailing edge -> leading edge
    for (let k = profileSteps - 1; k >= 1; k--) {
      const u = k / profileSteps;
      const px = hingeAtRear ? (1 - u) * chord : -u * chord;
      const yc = hingeAtRear
        ? -camber * chord * Math.pow(1 - u, 1.8) - dipFront * (1 - u)
        : camber * chord * u * u;
      const yt = thick * Math.sin(Math.PI * Math.pow(u, 0.58)) * (1 - 0.16 * u);
      pushPt(px, yc - yt * 0.58, j++);
    }
  }

  for (let i = 0; i < spanSegs; i++) {
    for (let j = 0; j < ringCount; j++) {
      const jNext = (j + 1) % ringCount;
      const a = i * ringCount + j;
      const b = (i + 1) * ringCount + j;
      const c = (i + 1) * ringCount + jNext;
      const d = i * ringCount + jNext;
      indices.push(a, d, b, d, c, b);
    }
  }

  // Tutup ujung -Z
  let cx0 = 0, cy0 = 0;
  for (let j = 0; j < ringCount; j++) {
    cx0 += positions[j * 3];
    cy0 += positions[j * 3 + 1];
  }
  const cap0 = positions.length / 3;
  positions.push(cx0 / ringCount, cy0 / ringCount, -halfSpan);
  uvs.push(0.5, 0.5);
  for (let j = 0; j < ringCount; j++) {
    indices.push(cap0, (j + 1) % ringCount, j);
  }

  // Tutup ujung +Z
  const off1 = spanSegs * ringCount;
  let cx1 = 0, cy1 = 0;
  for (let j = 0; j < ringCount; j++) {
    cx1 += positions[(off1 + j) * 3];
    cy1 += positions[(off1 + j) * 3 + 1];
  }
  const cap1 = positions.length / 3;
  positions.push(cx1 / ringCount, cy1 / ringCount, halfSpan);
  uvs.push(0.5, 0.5);
  for (let j = 0; j < ringCount; j++) {
    indices.push(cap1, off1 + j, off1 + ((j + 1) % ringCount));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return new THREE.Mesh(geo, material);
}

// Endplate terukir dengan lengkung atas, rear cutout bawah, & bevel rapi
function createRearEndplateMesh({ xFront, xRear, yBot, yTop, thickness = 0.016, rearCut = 0.14, material }) {
  const s = new THREE.Shape();
  s.moveTo(xRear + rearCut, yBot);
  s.lineTo(xFront - 0.06, yBot);
  s.quadraticCurveTo(xFront, yBot + 0.01, xFront, yBot + 0.10);
  s.lineTo(xFront - 0.01, yTop - 0.08);
  s.quadraticCurveTo(xFront - 0.02, yTop + 0.01, xFront - 0.10, yTop);
  s.lineTo(xRear + 0.03, yTop);
  s.quadraticCurveTo(xRear, yTop, xRear, yTop - 0.05);
  // Potongan diagonal khas F1 pada bagian bawah belakang endplate
  s.lineTo(xRear, yBot + 0.24);
  s.quadraticCurveTo(xRear + 0.01, yBot + 0.06, xRear + rearCut, yBot);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return new THREE.Mesh(geo, material);
}

function buildRearVariant(type, materials, modeIndicatorMat, trackBody) {
  const variantGroup = new THREE.Group();
  const metalMat = materials.silverMat || materials.darkMetalMat;

  const isLow = type === 'low_drag';
  const isOpt = type === 'flow_optimization';
  const isHigh = type === 'high_downforce';

  const spec = isLow
    ? {
        halfSpan: 0.475,
        epThick: 0.015,
        ep: { xFront: 0.18, xRear: -0.20, yBot: -0.42, yTop: 0.12, rearCut: 0.12 },
        louverCount: 1,
        strakeCount: 0,
        main: { x: 0.13, y: -0.005, chordC: 0.22, chordO: 0.16, thickC: 0.024, thickO: 0.018, camberC: 0.065, camberO: 0.05, spoonDepth: 0.048 },
        drs: { hingeX: -0.18, hingeY: 0.038, chordC: 0.125, chordO: 0.10, thickC: 0.014, thickO: 0.012, camberC: 0.075, camberO: 0.07, leSpoonDip: 0.045 },
        beam: [{ x: 0.16, y: -0.34, chordIn: 0.115, chordOut: 0.095, camber: 0.07, twist: -0.04 }],
        pod: { x: 0.05, y: 0.048, len: 0.16, r: 0.022 },
        aoaBase: -0.02,
        aoaRange: 0.17,
      }
    : isOpt
    ? {
        halfSpan: 0.485,
        epThick: 0.016,
        ep: { xFront: 0.21, xRear: -0.25, yBot: -0.45, yTop: 0.17, rearCut: 0.15 },
        louverCount: 3,
        strakeCount: 2,
        main: { x: 0.15, y: -0.010, chordC: 0.26, chordO: 0.21, thickC: 0.028, thickO: 0.022, camberC: 0.095, camberO: 0.08, spoonDepth: 0.040 },
        drs: { hingeX: -0.22, hingeY: 0.058, chordC: 0.15, chordO: 0.13, thickC: 0.016, thickO: 0.014, camberC: 0.11, camberO: 0.10, leSpoonDip: 0.040 },
        beam: [
          { x: 0.21, y: -0.36, chordIn: 0.125, chordOut: 0.105, camber: 0.085, twist: -0.06 },
          { x: 0.09, y: -0.30, chordIn: 0.105, chordOut: 0.090, camber: 0.11, twist: -0.14 },
        ],
        pod: { x: 0.06, y: 0.058, len: 0.18, r: 0.026 },
        aoaBase: -0.05,
        aoaRange: 0.21,
      }
    : {
        halfSpan: 0.495,
        epThick: 0.017,
        ep: { xFront: 0.24, xRear: -0.28, yBot: -0.47, yTop: 0.21, rearCut: 0.17 },
        louverCount: 5,
        strakeCount: 4,
        main: { x: 0.17, y: -0.015, chordC: 0.31, chordO: 0.26, thickC: 0.032, thickO: 0.025, camberC: 0.125, camberO: 0.11, spoonDepth: 0.060 },
        drs: { hingeX: -0.25, hingeY: 0.072, chordC: 0.165, chordO: 0.145, thickC: 0.018, thickO: 0.015, camberC: 0.14, camberO: 0.15, leSpoonDip: 0.058 },
        beam: [
          { x: 0.22, y: -0.38, chordIn: 0.155, chordOut: 0.13, camber: 0.11, twist: -0.08 },
          { x: 0.08, y: -0.30, chordIn: 0.135, chordOut: 0.11, camber: 0.135, twist: -0.18 },
        ],
        pod: { x: 0.07, y: 0.070, len: 0.20, r: 0.030 },
        aoaBase: -0.08,
        aoaRange: 0.24,
      };

  const innerSpan = spec.halfSpan - spec.epThick * 0.5 - 0.002;

  // 1. Pivot sudut sayap (mainplane + DRS flap + actuator pod berotasi bersama)
  const aoaPivot = new THREE.Group();
  aoaPivot.position.set(0.02, -0.01, 0);
  variantGroup.add(aoaPivot);

  const mainMesh = createSpoonWingElement({
    halfSpan: innerSpan,
    chordCenter: spec.main.chordC,
    chordOuter: spec.main.chordO,
    thickCenter: spec.main.thickC,
    thickOuter: spec.main.thickO,
    camberCenter: spec.main.camberC,
    camberOuter: spec.main.camberO,
    spoonDepth: spec.main.spoonDepth,
    material: materials.bodyPaintMat,
  });
  mainMesh.position.set(spec.main.x, spec.main.y, 0);
  trackBody(mainMesh);
  aoaPivot.add(mainMesh);

  // Dudukan clevis swan-neck di atas mainplane agar sambungan pilar selalu rapat
  for (const side of [-1, 1]) {
    const clevis = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.055, 0.024),
      materials.darkMetalMat
    );
    clevis.position.set(0.05, 0.025, side * 0.072);
    aoaPivot.add(clevis);
  }

  // 2. DRS Flap berengsel lurus di tepi belakang atas (geser ke mid-chord saat mode Macarena)
  const hingePos = { x: spec.drs.hingeX, y: spec.drs.hingeY };
  const midOffset = {
    x: spec.drs.chordC * 0.48,
    y: -spec.drs.camberC * spec.drs.chordC * 0.25,
  };
  const drsFlapPivot = new THREE.Group();
  drsFlapPivot.position.set(hingePos.x, hingePos.y, 0);
  aoaPivot.add(drsFlapPivot);

  const flapBodyGroup = new THREE.Group();
  drsFlapPivot.add(flapBodyGroup);

  const drsMesh = createSpoonWingElement({
    halfSpan: innerSpan,
    chordCenter: spec.drs.chordC,
    chordOuter: spec.drs.chordO,
    thickCenter: spec.drs.thickC,
    thickOuter: spec.drs.thickO,
    camberCenter: spec.drs.camberC,
    camberOuter: spec.drs.camberO,
    hingeAtRear: true,
    leSpoonDip: spec.drs.leSpoonDip,
    material: materials.accentMat,
  });
  trackBody(drsMesh);
  flapBodyGroup.add(drsMesh);

  // Gurney flap khusus varian high_downforce
  if (isHigh) {
    const gurney = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.022, innerSpan * 1.96),
      materials.carbonMat
    );
    gurney.position.set(0.0, 0.014, 0);
    flapBodyGroup.add(gurney);
  }

  // 3. Central DRS Actuator Pod + Piston Teleskopik + Indikator Active Aero
  const podGroup = new THREE.Group();
  podGroup.position.set(spec.pod.x, spec.pod.y, 0);
  const podBody = new THREE.Mesh(
    new THREE.CapsuleGeometry(spec.pod.r, spec.pod.len, 6, 14),
    materials.carbonMat
  );
  podBody.rotation.z = Math.PI / 2;
  podGroup.add(podBody);

  const statusLed = new THREE.Mesh(
    new THREE.BoxGeometry(spec.pod.len * 0.55, 0.010, spec.pod.r * 1.15),
    modeIndicatorMat
  );
  statusLed.position.set(0, spec.pod.r * 0.85, 0);
  podGroup.add(statusLed);
  aoaPivot.add(podGroup);

  const podRearPos = new THREE.Vector3(
    spec.pod.x - spec.pod.len * 0.52,
    spec.pod.y - 0.008,
    0
  );
  const pistonRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 1.0, 10),
    metalMat
  );
  aoaPivot.add(pistonRod);

  // 4. Sculpted Endplates + Louver Gills + Lower Outwash Strakes
  for (const side of [-1, 1]) {
    const epGroup = new THREE.Group();
    epGroup.position.set(0, 0, side * spec.halfSpan);

    const epMesh = createRearEndplateMesh({
      ...spec.ep,
      thickness: spec.epThick,
      material: isLow ? materials.carbonMat : materials.bodyPaintMat,
    });
    if (!isLow) trackBody(epMesh);
    epGroup.add(epMesh);

    // Strip aksen tipis di bibir atas endplate
    const topTrim = new THREE.Mesh(
      new THREE.BoxGeometry((spec.ep.xFront - spec.ep.xRear) * 0.82, 0.016, spec.epThick + 0.004),
      materials.accentMat
    );
    topTrim.position.set((spec.ep.xFront + spec.ep.xRear) * 0.5 - 0.01, spec.ep.yTop - 0.012, 0);
    epGroup.add(topTrim);

    // Louver gills bagian atas (pengurang tekanan vortex wingtip)
    for (let l = 0; l < spec.louverCount; l++) {
      const lx = spec.ep.xFront - 0.14 - l * 0.062;
      const ly = spec.ep.yTop - 0.095 - l * 0.016;
      const louver = new THREE.Mesh(
        new THREE.BoxGeometry(0.048, 0.010, spec.epThick + 0.008),
        materials.darkMetalMat
      );
      louver.position.set(lx, ly, 0);
      louver.rotation.z = -0.34;
      epGroup.add(louver);
    }

    // Outwash strakes bagian bawah luar
    for (let k = 0; k < spec.strakeCount; k++) {
      const sy = spec.ep.yBot + 0.065 + k * 0.052;
      const sx = spec.ep.xRear + spec.ep.rearCut - 0.015 - k * 0.012;
      const strake = new THREE.Mesh(
        new THREE.BoxGeometry(0.095, 0.010, 0.022),
        materials.carbonMat
      );
      strake.position.set(sx, sy, side * (spec.epThick * 0.5 + 0.006));
      strake.rotation.y = side * 0.18;
      strake.rotation.z = -0.18;
      epGroup.add(strake);
    }

    variantGroup.add(epGroup);
  }

  // 5. Beam Wing (terpasang rendah di atas diffuser exit, pakai createWingElement per sisi)
  spec.beam.forEach((bSpec) => {
    for (const side of [-1, 1]) {
      const bw = createWingElement({
        chordIn: bSpec.chordIn,
        chordOut: bSpec.chordOut,
        thickIn: 0.018,
        thickOut: 0.014,
        camberIn: bSpec.camber,
        camberOut: bSpec.camber * 0.88,
        zIn: 0,
        zOut: side * innerSpan,
        sweep: 0.018,
        dihedral: 0.012,
        twistIn: bSpec.twist,
        twistOut: bSpec.twist * 0.7,
        spanSegs: 6,
        material: materials.darkMetalMat,
      });
      bw.position.set(bSpec.x, bSpec.y, 0);
      variantGroup.add(bw);
    }
  });

  // Referensi koordinat anchor flap untuk pistonrod
  const flapLocalAnchor = new THREE.Vector3(
    spec.drs.chordC * 0.92,
    -spec.drs.camberC * spec.drs.chordC * 0.82 - spec.drs.leSpoonDip * 0.92,
    0
  );

  function syncPiston(angleRad) {
    _tmpAnchor.copy(flapLocalAnchor);
    _tmpAnchor.applyAxisAngle(Z_AXIS, angleRad);
    _tmpAnchor.add(drsFlapPivot.position);

    _tmpDir.subVectors(_tmpAnchor, podRearPos);
    const len = Math.max(0.01, _tmpDir.length());
    pistonRod.position.copy(podRearPos).addScaledVector(_tmpDir, 0.5);
    pistonRod.scale.set(1, len, 1);
    pistonRod.quaternion.setFromUnitVectors(UP_VEC, _tmpDir.normalize());
  }
  syncPiston(0);

  function setMacarenaMode(enabled) {
    if (enabled) {
      drsFlapPivot.position.set(hingePos.x + midOffset.x, hingePos.y + midOffset.y, 0);
      flapBodyGroup.position.set(-midOffset.x, -midOffset.y, 0);
      pistonRod.visible = false;
    } else {
      drsFlapPivot.position.set(hingePos.x, hingePos.y, 0);
      flapBodyGroup.position.set(0, 0, 0);
      pistonRod.visible = true;
    }
  }

  return {
    group: variantGroup,
    aoaPivot,
    drsFlapPivot,
    aoaBase: spec.aoaBase,
    aoaRange: spec.aoaRange,
    syncPiston,
    setMacarenaMode,
  };
}

/**
 * Factory Komponen Sayap Belakang F1 (terisolasi dari struktur mobil lain).
 * @param {object} params
 * @param {object} params.materials - { bodyPaintMat, accentMat, carbonMat, darkMetalMat, silverMat? }
 * @param {[number, number, number]} [params.mountPos] - Titik pasang relatif ke chassisRoot
 */
export function createRearWingComponent({ materials, mountPos = [-1.98, 0.72, 0] }) {
  const group = new THREE.Group();
  group.name = 'RD_RearWing';
  group.position.set(...mountPos);

  const bodyworkMeshes = [];
  const trackBody = (mesh) => {
    bodyworkMeshes.push(mesh);
    return mesh;
  };

  // Material lokal khusus indikator mode activeAeroMode (di-dispose saat cleanup)
  const modeIndicatorMat = new THREE.MeshStandardMaterial({
    color: MODE_INDICATOR_HEX.balanced_flap,
    emissive: MODE_INDICATOR_HEX.balanced_flap,
    emissiveIntensity: 0.9,
    roughness: 0.3,
    metalness: 0.2,
  });

  // --- Bagian Statis Bersama: Twin Swan-Neck Pillars ---
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.48, -0.39, side * 0.068),
      new THREE.Vector3(0.36, -0.10, side * 0.070),
      new THREE.Vector3(0.20, 0.16, side * 0.072),
      new THREE.Vector3(0.06, 0.04, side * 0.072),
    ]);
    const pillar = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 22, 0.015, 10, false),
      materials.carbonMat
    );
    group.add(pillar);
  }

  // --- 3 Varian sesuai enum Steward ---
  const variants = {
    low_drag: buildRearVariant('low_drag', materials, modeIndicatorMat, trackBody),
    flow_optimization: buildRearVariant('flow_optimization', materials, modeIndicatorMat, trackBody),
    high_downforce: buildRearVariant('high_downforce', materials, modeIndicatorMat, trackBody),
  };

  Object.entries(variants).forEach(([key, v]) => {
    v.group.visible = key === 'flow_optimization';
    group.add(v.group);
  });

  let activeType = 'flow_optimization';
  let activeMode = 'balanced_flap';
  let macarenaDir = 'cw';
  let drsOpenState = false;
  let currentDrsRad = 0;

  function update(rdConfig = {}, drsOpen) {
    const prevMode = activeMode;
    if (variants[rdConfig.rearWingType]) {
      activeType = rdConfig.rearWingType;
    }
    if (DRS_OPEN_RAD[rdConfig.activeAeroMode] !== undefined) {
      activeMode = rdConfig.activeAeroMode;
    }
    macarenaDir = rdConfig.macarenaRotationDir === 'ccw' ? 'ccw' : 'cw';
    if (typeof drsOpen === 'boolean') {
      drsOpenState = drsOpen;
    } else if (typeof rdConfig.drsOpen === 'boolean') {
      drsOpenState = rdConfig.drsOpen;
    }

    const isMacarena = activeMode === 'macarena_wing';
    if (prevMode === 'macarena_wing' && !isMacarena && Math.abs(currentDrsRad) > 1.0) {
      currentDrsRad = 0;
    }

    Object.entries(variants).forEach(([key, v]) => {
      v.group.visible = key === activeType;
      v.setMacarenaMode(isMacarena);
    });

    // Update sudut mainplane + DRS flap berdasarkan slider rearWingAngle (40..105)
    const t = normLevel(rdConfig.rearWingAngle ?? 72);
    const activeVariant = variants[activeType];
    activeVariant.aoaPivot.rotation.z = activeVariant.aoaBase - t * activeVariant.aoaRange;

    // Update warna lampu indikator Active Aero pada pod tengah
    const hex = MODE_INDICATOR_HEX[activeMode] ?? MODE_INDICATOR_HEX.balanced_flap;
    modeIndicatorMat.color.setHex(hex);
    modeIndicatorMat.emissive.setHex(hex);
    modeIndicatorMat.emissiveIntensity = drsOpenState ? 2.2 : 0.85;
  }

  // Dipanggil setiap frame untuk membuka/menutup DRS + menggerakkan piston secara mulus
  function updateAnimation(dt, drsOpen) {
    if (typeof drsOpen === 'boolean') {
      drsOpenState = drsOpen;
      modeIndicatorMat.emissiveIntensity = drsOpenState ? 2.2 : 0.85;
    }

    const activeVariant = variants[activeType];
    const isMacarena = activeMode === 'macarena_wing';
    const targetOpen = drsOpenState
      ? isMacarena
        ? (macarenaDir === 'ccw' ? -1 : 1) * Math.PI
        : (DRS_OPEN_RAD[activeMode] ?? DRS_OPEN_RAD.balanced_flap)
      : 0;
    const step = Math.min(1, dt * (isMacarena ? 5.5 : 10));

    currentDrsRad += (targetOpen - currentDrsRad) * step;
    activeVariant.drsFlapPivot.rotation.z = currentDrsRad;
    if (!isMacarena) {
      activeVariant.syncPiston(currentDrsRad);
    }
  }

  function dispose() {
    group.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        obj.geometry.dispose();
      }
    });
    modeIndicatorMat.dispose();
  }

  return { group, bodyworkMeshes, update, updateAnimation, dispose };
}
