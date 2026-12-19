import * as THREE from 'three';
import { createWingElement, lerp } from '../shared/geometryHelpers.js';

function stageToNumber(stageStr = 'stage1') {
  const parsed = Number(String(stageStr).replace('stage', ''));
  return Math.max(1, Math.min(5, Number.isNaN(parsed) ? 1 : parsed));
}

/**
 * Membuat bilah bargeboard vertikal melengkung (solid watertight, normal menghadap keluar)
 * mengikuti array titik kontrol [{ x, z, yBot, yTop, leanOut? }] sepanjang sumbu X/Z.
 * Sumbu: +X = Depan, +Y = Atas, Z = Kiri/Kanan.
 */
function createSweptBlade({
  controlPts,
  side = 1,
  thickness = 0.009,
  subDivs = 16,
  material,
}) {
  const curve = new THREE.CatmullRomCurve3(
    controlPts.map((p) => new THREE.Vector3(p.x, p.yBot, side * p.z))
  );
  const sampled = [];
  for (let i = 0; i <= subDivs; i++) {
    const t = i / subDivs;
    const basePt = curve.getPoint(t);

    // Interpolasi yTop & leanOut sesuai rasio t
    const fIdx = t * (controlPts.length - 1);
    const i0 = Math.floor(fIdx);
    const i1 = Math.min(controlPts.length - 1, i0 + 1);
    const f = fIdx - i0;

    sampled.push({
      x: basePt.x,
      z: basePt.z,
      yBot: basePt.y,
      yTop: lerp(controlPts[i0].yTop, controlPts[i1].yTop, f),
      leanOut: lerp(controlPts[i0].leanOut ?? 0, controlPts[i1].leanOut ?? 0, f),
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

    // Normal horizontal tegak lurus arah tangent: T x Up = (-tz, 0, tx)
    const nx = -tz;
    const nz = tx;
    const leanOff = p.leanOut * side;

    // 4 sudut per station: pBot (+N), pTop (+N), qBot (-N), qTop (-N)
    positions.push(
      p.x + nx * halfT, p.yBot, p.z + nz * halfT,
      p.x + nx * (halfT + leanOff), p.yTop, p.z + nz * (halfT + leanOff),
      p.x - nx * halfT, p.yBot, p.z - nz * halfT,
      p.x - nx * (halfT - leanOff), p.yTop, p.z - nz * (halfT - leanOff)
    );

    const u = i / (n - 1);
    uvs.push(u, 0, u, 1, u, 0, u, 1);
  }

  for (let i = 0; i < n - 1; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;

    // Sisi +N (p00=a+0, p01=a+1, p10=b+0, p11=b+1)
    indices.push(a + 0, b + 0, b + 1, a + 0, b + 1, a + 1);
    // Sisi -N (q00=a+2, q01=a+3, q10=b+2, q11=b+3)
    indices.push(a + 2, b + 3, b + 2, a + 2, a + 3, b + 3);
    // Tutup bawah (-Up)
    indices.push(a + 0, a + 2, b + 2, a + 0, b + 2, b + 0);
    // Tutup atas (+Up)
    indices.push(a + 1, b + 1, b + 3, a + 1, b + 3, a + 3);
  }

  // Tutup ujung awal (i = 0, menghadap -T)
  indices.push(0, 1, 3, 0, 3, 2);

  // Tutup ujung akhir (i = n-1, menghadap +T)
  const last = (n - 1) * 4;
  indices.push(last + 0, last + 2, last + 3, last + 0, last + 3, last + 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return new THREE.Mesh(geo, material);
}

// Helper: ekstrusi pelat datar horizontal (footplate / deck) yang sejajar lantai (y = 0.057..0.075)
function createHorizontalPlate(pointsXZ, side, thickness, topY, material) {
  const shape = new THREE.Shape();
  pointsXZ.forEach(([x, z], idx) => {
    if (idx === 0) shape.moveTo(x, side * z);
    else shape.lineTo(x, side * z);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  });
  geo.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.y = topY;
  return mesh;
}

// Helper: balok penyangga tipis di antara dua titik 3D
function createStrut(p1, p2, thickness, material) {
  const v1 = new THREE.Vector3(...p1);
  const v2 = new THREE.Vector3(...p2);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const len = Math.max(0.005, dir.length());
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(thickness, len, thickness), material);
  mesh.position.copy(v1).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

/**
 * Factory Komponen Bargeboard F1 (Stage 1..5 kumulatif).
 * @param {object} params
 * @param {object} params.materials - { bodyPaintMat, accentMat, carbonMat, darkMetalMat, silverMat? }
 */
export function createBargeboardComponent({ materials }) {
  const group = new THREE.Group();
  group.name = 'RD_Bargeboard';

  const metalMat = materials.silverMat || materials.darkMetalMat;
  const bodyworkMeshes = [];
  const trackBody = (mesh) => {
    bodyworkMeshes.push(mesh);
    return mesh;
  };

  // Menyimpan pivot bilah yang merespons chassisAirflow (inwash vs outwash)
  const airflowPivots = []; // { pivot, side, baseYaw, gain }

  const stageGroups = [];

  // =========================================================================
  // STAGE 1 — Basic Turning Vanes (Footplate dasar + deflector + under-nose)
  // =========================================================================
  const s1 = new THREE.Group();
  s1.name = 'Bargeboard_Stage1';

  for (const side of [-1, 1]) {
    // Footplate dasar menyambung rata ke tepi depan lantai (x = 0.65, y = 0.075)
    const basePlate = createHorizontalPlate(
      [
        [0.65, 0.25],
        [0.65, 0.66],
        [0.98, 0.61],
        [1.22, 0.42],
        [1.22, 0.25],
      ],
      side,
      0.016,
      0.075,
      materials.carbonMat
    );
    s1.add(basePlate);

    // Bilah deflector utama melengkung keluar dari hidung menuju sisi depan sidepod
    const mainPivot = new THREE.Group();
    mainPivot.position.set(1.20, 0, side * 0.30);
    const mainBlade = createSweptBlade({
      controlPts: [
        { x: -0.46, z: 0.26, yBot: 0.072, yTop: 0.24, leanOut: 0.012 },
        { x: -0.30, z: 0.20, yBot: 0.072, yTop: 0.28, leanOut: 0.018 },
        { x: -0.14, z: 0.09, yBot: 0.072, yTop: 0.22, leanOut: 0.008 },
        { x: 0.00, z: 0.0, yBot: 0.072, yTop: 0.14, leanOut: 0.0 },
      ],
      side,
      thickness: 0.011,
      subDivs: 16,
      material: materials.carbonMat,
    });
    mainPivot.add(mainBlade);
    s1.add(mainPivot);
    airflowPivots.push({ pivot: mainPivot, side, baseYaw: 0, gain: 0.85 });

    // Under-nose turning vanes (sepasang bilah tipis di belakang as roda depan x=1.32..1.10)
    const noseVaneGroup = new THREE.Group();
    for (let v = 0; v < 2; v++) {
      const zOff = 0.255 + v * 0.068;
      const pivot = new THREE.Group();
      pivot.position.set(1.31 - v * 0.04, 0, side * zOff);
      const blade = createSweptBlade({
        controlPts: [
          { x: -0.22, z: 0.08, yBot: 0.088, yTop: 0.215, leanOut: 0.010 },
          { x: -0.10, z: 0.03, yBot: 0.090, yTop: 0.205, leanOut: 0.006 },
          { x: 0.00, z: 0.0, yBot: 0.105, yTop: 0.190, leanOut: 0.0 },
        ],
        side,
        thickness: 0.008,
        subDivs: 10,
        material: v === 0 ? materials.darkMetalMat : materials.carbonMat,
      });
      pivot.add(blade);
      noseVaneGroup.add(pivot);
      airflowPivots.push({ pivot, side, baseYaw: 0, gain: 1.0 });
    }
    // Braket horizontal pengikat turning vane ke dinding bawah monocoque
    const stay = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.012, 0.14),
      materials.carbonMat
    );
    stay.position.set(1.22, 0.195, side * 0.24);
    noseVaneGroup.add(stay);
    s1.add(noseVaneGroup);
  }
  stageGroups.push(s1);
  group.add(s1);

  // =========================================================================
  // STAGE 2 — Multi-Slot Bargeboard (Splitter vertikal berjenjang + axe fins)
  // =========================================================================
  const s2 = new THREE.Group();
  s2.name = 'Bargeboard_Stage2';

  for (const side of [-1, 1]) {
    // Ekstensi footplate samping (bergaya sawtooth / gerigi)
    const extPlate = createHorizontalPlate(
      [
        [0.66, 0.63],
        [0.66, 0.74],
        [0.94, 0.72],
        [1.14, 0.56],
        [1.04, 0.52],
      ],
      side,
      0.014,
      0.074,
      materials.darkMetalMat
    );
    s2.add(extPlate);

    // 3 bilah slot vertikal bertingkat di luar bilah utama
    for (let i = 0; i < 3; i++) {
      const slotPivot = new THREE.Group();
      const px = 1.08 - i * 0.085;
      const pz = 0.44 + i * 0.068;
      slotPivot.position.set(px, 0, side * pz);

      const slotBlade = createSweptBlade({
        controlPts: [
          { x: -0.24 + i * 0.03, z: 0.075, yBot: 0.072, yTop: 0.26 - i * 0.015, leanOut: 0.014 },
          { x: -0.11 + i * 0.015, z: 0.035, yBot: 0.072, yTop: 0.27 - i * 0.015, leanOut: 0.010 },
          { x: 0.0, z: 0.0, yBot: 0.072, yTop: 0.17, leanOut: 0.0 },
        ],
        side,
        thickness: 0.008,
        subDivs: 12,
        material: i === 2 ? materials.bodyPaintMat : materials.carbonMat,
      });
      if (i === 2) trackBody(slotBlade);
      slotPivot.add(slotBlade);
      s2.add(slotPivot);
      airflowPivots.push({ pivot: slotPivot, side, baseYaw: 0, gain: 0.9 });
    }

    // 4 bilah vertikal pendek (axehead fins) di sepanjang bibir footplate luar
    for (let f = 0; f < 4; f++) {
      const fx = 1.05 - f * 0.095;
      const fz = 0.63 + f * 0.028;
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.068, 0.058, 0.008),
        materials.darkMetalMat
      );
      fin.position.set(fx, 0.101, side * fz);
      fin.rotation.y = side * (0.28 - f * 0.04);
      s2.add(fin);
    }
  }
  stageGroups.push(s2);
  group.add(s2);

  // =========================================================================
  // STAGE 3 — Outwash Vortex Generator (Pod sudut lantai + vertical fence tinggi)
  // =========================================================================
  const s3 = new THREE.Group();
  s3.name = 'Bargeboard_Stage3';

  for (const side of [-1, 1]) {
    // Outwash floor-corner pod (memperlebar jejak aero depan lantai hingga z = ±0.80)
    const cornerDeck = createHorizontalPlate(
      [
        [0.66, 0.72],
        [0.66, 0.80],
        [0.98, 0.785],
        [1.10, 0.66],
        [0.98, 0.66],
      ],
      side,
      0.014,
      0.073,
      materials.carbonMat
    );
    s3.add(cornerDeck);

    // 3 Vortex Generator (VG) strakes miring tajam ke arah luar pada dek lantai
    for (let k = 0; k < 3; k++) {
      const vg = new THREE.Mesh(
        new THREE.BoxGeometry(0.115, 0.044, 0.008),
        materials.accentMat
      );
      vg.position.set(0.95 - k * 0.105, 0.095, side * (0.715 + k * 0.028));
      vg.rotation.y = side * (0.36 + k * 0.04);
      trackBody(vg);
      s3.add(vg);
    }

    // Fence vertikal luar tinggi pengarah bangun pusaran roda depan
    const fence = createSweptBlade({
      controlPts: [
        { x: 0.74, z: 0.755, yBot: 0.070, yTop: 0.305, leanOut: 0.022 },
        { x: 0.90, z: 0.730, yBot: 0.070, yTop: 0.285, leanOut: 0.018 },
        { x: 1.06, z: 0.665, yBot: 0.070, yTop: 0.235, leanOut: 0.010 },
        { x: 1.15, z: 0.595, yBot: 0.070, yTop: 0.155, leanOut: 0.0 },
      ],
      side,
      thickness: 0.010,
      subDivs: 16,
      material: materials.bodyPaintMat,
    });
    trackBody(fence);
    s3.add(fence);

    // Pinstripe aksen tajam di tepi atas fence
    const capCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.74, 0.308, side * 0.775),
      new THREE.Vector3(0.90, 0.288, side * 0.746),
      new THREE.Vector3(1.06, 0.238, side * 0.675),
    ]);
    const fenceTrim = new THREE.Mesh(
      new THREE.TubeGeometry(capCurve, 14, 0.006, 6, false),
      materials.accentMat
    );
    trackBody(fenceTrim);
    s3.add(fenceTrim);
  }
  stageGroups.push(s3);
  group.add(s3);

  // =========================================================================
  // STAGE 4 — Cascaded Boomerang Vanes (Dual stacked curved wings + support struts)
  // =========================================================================
  const s4 = new THREE.Group();
  s4.name = 'Bargeboard_Stage4';

  for (const side of [-1, 1]) {
    // Lower Boomerang Wing (menghubungkan sisi monocoque ke atas vertical fence)
    const boomLow = createWingElement({
      chordIn: 0.135,
      chordOut: 0.092,
      thickIn: 0.014,
      thickOut: 0.010,
      camberIn: 0.07,
      camberOut: 0.10,
      zIn: side * 0.21,
      zOut: side * 0.745,
      sweep: 0.26,
      dihedral: -0.025,
      twistIn: -0.06,
      twistOut: -0.14,
      spanSegs: 10,
      material: materials.bodyPaintMat,
    });
    boomLow.position.set(1.12, 0.355, 0);
    trackBody(boomLow);
    s4.add(boomLow);

    // Upper Boomerang Wing (lebih ramping, tersapu lebih tajam di atas yang bawah)
    const boomHigh = createWingElement({
      chordIn: 0.095,
      chordOut: 0.068,
      thickIn: 0.011,
      thickOut: 0.008,
      camberIn: 0.09,
      camberOut: 0.13,
      zIn: side * 0.215,
      zOut: side * 0.695,
      sweep: 0.30,
      dihedral: -0.020,
      twistIn: -0.08,
      twistOut: -0.18,
      spanSegs: 10,
      material: materials.accentMat,
    });
    boomHigh.position.set(1.10, 0.435, 0);
    trackBody(boomHigh);
    s4.add(boomHigh);

    // Tiang vertikal pengikat outer tip lower boomerang -> footplate/fence & ke upper boomerang
    const outerStrut = createStrut(
      [0.80, 0.295, side * 0.745],
      [0.80, 0.335, side * 0.745],
      0.012,
      materials.carbonMat
    );
    const interStrut = createStrut(
      [0.86, 0.34, side * 0.64],
      [0.85, 0.415, side * 0.64],
      0.010,
      metalMat
    );
    const midStrut = createStrut(
      [0.98, 0.072, side * 0.48],
      [0.98, 0.345, side * 0.48],
      0.010,
      materials.carbonMat
    );
    s4.add(outerStrut, interStrut, midStrut);
  }
  stageGroups.push(s4);
  group.add(s4);

  // =========================================================================
  // STAGE 5 — Extreme Lattice Turning Vanes (Venetian blinds + brow + dagger)
  // =========================================================================
  const s5 = new THREE.Group();
  s5.name = 'Bargeboard_Stage5';

  for (const side of [-1, 1]) {
    // 5 bilah mikro kisi (lattice) vertikal-miring di jalur wake luar roda depan
    for (let i = 0; i < 5; i++) {
      const slatPivot = new THREE.Group();
      const sx = 1.24 - i * 0.072;
      const sz = 0.61 + i * 0.044;
      slatPivot.position.set(sx, 0, side * sz);

      const slat = createSweptBlade({
        controlPts: [
          { x: -0.10, z: 0.036, yBot: 0.125, yTop: 0.365 - i * 0.012, leanOut: 0.016 },
          { x: 0.00, z: 0.0, yBot: 0.125, yTop: 0.355 - i * 0.012, leanOut: 0.008 },
        ],
        side,
        thickness: 0.007,
        subDivs: 6,
        material: i % 2 === 0 ? metalMat : materials.carbonMat,
      });
      slatPivot.add(slat);
      s5.add(slatPivot);
      airflowPivots.push({ pivot: slatPivot, side, baseYaw: 0.12, gain: 0.7 });
    }

    // 2 tulang horizontal (bridge ribs) pengikat kisi agar solid & menyatu ke footplate/fence
    for (const ry of [0.165, 0.285]) {
      const ribPts = [
        new THREE.Vector3(1.24, ry, side * 0.605),
        new THREE.Vector3(1.09, ry, side * 0.700),
        new THREE.Vector3(0.92, ry, side * 0.785),
        new THREE.Vector3(0.76, ry, side * 0.760),
      ];
      const rib = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 14, 0.008, 6, false),
        materials.carbonMat
      );
      s5.add(rib);
    }

    // Kaki depan lattice turun ke forward splitter dagger di permukaan lantai
    const latticeFoot = createStrut(
      [1.21, 0.072, side * 0.59],
      [1.21, 0.175, side * 0.605],
      0.012,
      materials.carbonMat
    );
    const dagger = createSweptBlade({
      controlPts: [
        { x: 1.12, z: 0.49, yBot: 0.070, yTop: 0.155, leanOut: 0.008 },
        { x: 1.24, z: 0.56, yBot: 0.070, yTop: 0.130, leanOut: 0.006 },
        { x: 1.32, z: 0.58, yBot: 0.070, yTop: 0.095, leanOut: 0.0 },
      ],
      side,
      thickness: 0.009,
      subDivs: 10,
      material: materials.accentMat,
    });
    trackBody(dagger);
    s5.add(latticeFoot, dagger);

    // Upper chassis-side curved brow vane di bahu monocoque
    const brow = createWingElement({
      chordIn: 0.088,
      chordOut: 0.055,
      thickIn: 0.010,
      thickOut: 0.008,
      camberIn: 0.06,
      camberOut: 0.10,
      zIn: side * 0.215,
      zOut: side * 0.43,
      sweep: 0.20,
      dihedral: -0.045,
      twistIn: -0.08,
      twistOut: -0.14,
      spanSegs: 8,
      material: metalMat,
    });
    brow.position.set(1.06, 0.505, 0);
    s5.add(brow);
  }
  stageGroups.push(s5);
  group.add(s5);

  // Default: hanya stage 1 terlihat
  stageGroups.forEach((sg, idx) => {
    sg.visible = idx === 0;
  });

  function update(rdConfig = {}) {
    const maxStage = stageToNumber(rdConfig.bargeboardStage ?? 'stage1');
    stageGroups.forEach((sg, idx) => {
      sg.visible = idx + 1 <= maxStage;
    });

    // Sesuaikan sudut serang bilah pengarah berdasarkan chassisAirflow
    const isOutwash = rdConfig.chassisAirflow === 'outwash';
    const delta = isOutwash ? 0.11 : -0.08;
    airflowPivots.forEach(({ pivot, side, baseYaw, gain }) => {
      pivot.rotation.y = side * (baseYaw + delta * gain);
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
