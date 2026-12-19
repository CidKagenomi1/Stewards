import * as THREE from 'three';
import { createWingElement, normLevel } from '../shared/geometryHelpers.js';

// Endplate sculpted (bukan BoxGeometry datar) dengan lengkung depan & potongan belakang
function createEndplateMesh({ length = 0.44, height = 0.20, thickness = 0.014, archCut = 0.04, material }) {
  const s = new THREE.Shape();
  const xFront = length * 0.52;
  const xRear = -length * 0.48;
  const yBot = -0.025;
  const yTop = yBot + height;

  s.moveTo(xRear, yBot);
  s.lineTo(xFront - 0.06, yBot);
  // Hidung endplate melengkung naik halus
  s.quadraticCurveTo(xFront + 0.02, yBot + 0.01, xFront, yBot + height * 0.42);
  s.quadraticCurveTo(xFront - 0.03, yTop + 0.01, xFront - 0.14, yTop);
  // Punggung atas ke belakang dengan arch cut
  s.lineTo(xRear + 0.04, yTop - archCut * 0.35);
  s.quadraticCurveTo(xRear - 0.01, yTop - archCut, xRear, yBot + height * 0.52);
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

// Bangun satu set sayap depan lengkap untuk satu varian (low_drag / flow_optimization / high_downforce)
function buildVariantAssembly(type, materials, trackBody) {
  const variantGroup = new THREE.Group();
  const flapPivots = []; // { pivot, factor, baseAngle }

  const isLow = type === 'low_drag';
  const isOpt = type === 'flow_optimization';
  const isHigh = type === 'high_downforce';

  const outerZ = isLow ? 0.88 : isOpt ? 0.90 : 0.91;
  const epHeight = isLow ? 0.135 : isOpt ? 0.20 : 0.235;
  const epLength = isLow ? 0.39 : isOpt ? 0.45 : 0.48;
  const epFlare = isLow ? 0.025 : isOpt ? 0.115 : 0.075; // outwash angle

  // Mainplane dasar kiri & kanan (keluar dari neutral central plane |z|=0.25)
  const mainChordIn = isLow ? 0.21 : isOpt ? 0.24 : 0.27;
  const mainChordOut = isLow ? 0.18 : isOpt ? 0.22 : 0.26;
  const sweepBase = isLow ? 0.05 : isOpt ? 0.085 : 0.075;

  for (const side of [-1, 1]) {
    // 1. Mainplane elemen pertama
    const main = createWingElement({
      chordIn: mainChordIn,
      chordOut: mainChordOut,
      thickIn: 0.022,
      thickOut: 0.018,
      camberIn: isLow ? 0.045 : 0.07,
      camberOut: isLow ? 0.055 : 0.085,
      zIn: side * 0.25,
      zOut: side * (outerZ - 0.008),
      sweep: sweepBase,
      dihedral: isLow ? 0.012 : 0.022,
      twistIn: -0.02,
      twistOut: -0.05,
      material: materials.carbonMat,
    });
    main.position.set(0.18, 0.0, 0);
    variantGroup.add(main);

    // 2. Stack Upper Flaps (ber-pivot agar merespons slider frontWingAngle)
    const flapSpecs = isLow
      ? [
          { x: -0.01, y: 0.022, cIn: 0.11, cOut: 0.095, camb: 0.07, mat: materials.bodyPaintMat, factor: 0.50, base: -0.04 },
          { x: -0.10, y: 0.048, cIn: 0.10, cOut: 0.088, camb: 0.08, mat: materials.accentMat, factor: 1.00, base: -0.08 },
        ]
      : isOpt
      ? [
          { x: 0.01, y: 0.024, cIn: 0.12, cOut: 0.105, camb: 0.08, mat: materials.bodyPaintMat, factor: 0.42, base: -0.05 },
          { x: -0.07, y: 0.054, cIn: 0.115, cOut: 0.10, camb: 0.095, mat: materials.bodyPaintMat, factor: 0.72, base: -0.09 },
          { x: -0.145, y: 0.088, cIn: 0.105, cOut: 0.09, camb: 0.11, mat: materials.accentMat, factor: 1.00, base: -0.13 },
        ]
      : [
          { x: 0.02, y: 0.022, cIn: 0.125, cOut: 0.115, camb: 0.085, mat: materials.bodyPaintMat, factor: 0.35, base: -0.06 },
          { x: -0.055, y: 0.050, cIn: 0.12, cOut: 0.11, camb: 0.10, mat: materials.bodyPaintMat, factor: 0.60, base: -0.10 },
          { x: -0.125, y: 0.084, cIn: 0.115, cOut: 0.102, camb: 0.115, mat: materials.bodyPaintMat, factor: 0.85, base: -0.14 },
          { x: -0.19, y: 0.120, cIn: 0.105, cOut: 0.095, camb: 0.13, mat: materials.accentMat, factor: 1.05, base: -0.18 },
        ];

    flapSpecs.forEach((sp) => {
      const pivot = new THREE.Group();
      pivot.position.set(sp.x, sp.y, 0);

      const flapMesh = createWingElement({
        chordIn: sp.cIn,
        chordOut: sp.cOut,
        thickIn: 0.015,
        thickOut: 0.012,
        camberIn: sp.camb,
        camberOut: sp.camb + 0.02,
        zIn: side * 0.258,
        zOut: side * (outerZ - 0.01),
        sweep: sweepBase * 0.92,
        dihedral: isLow ? 0.014 : 0.026,
        twistIn: -0.03,
        twistOut: -0.06,
        spanSegs: 6,
        material: sp.mat,
      });

      if (sp.mat === materials.bodyPaintMat || sp.mat === materials.accentMat) {
        trackBody(flapMesh);
      }
      pivot.add(flapMesh);
      variantGroup.add(pivot);
      flapPivots.push({ pivot, factor: sp.factor, baseAngle: sp.base });
    });

    // 3. Tutup tip dalam (Y250 Vortex tip fence) pada batas neutral section
    if (!isLow) {
      const tipFence = new THREE.Mesh(
        new THREE.BoxGeometry(isHigh ? 0.28 : 0.22, isHigh ? 0.09 : 0.065, 0.01),
        materials.darkMetalMat
      );
      tipFence.position.set(0.0, isHigh ? 0.04 : 0.03, side * 0.255);
      variantGroup.add(tipFence);
    }

    // 4. Sculpted Endplate + Footplate
    const epPivot = new THREE.Group();
    epPivot.position.set(-0.04, 0, side * outerZ);
    epPivot.rotation.y = side * epFlare; // +rotY di sisi +Z mendorong trailing edge keluar (outwash)

    const epMesh = createEndplateMesh({
      length: epLength,
      height: epHeight,
      thickness: 0.014,
      archCut: isOpt ? 0.055 : 0.03,
      material: isLow ? materials.carbonMat : materials.accentMat,
    });
    if (!isLow) trackBody(epMesh);
    epPivot.add(epMesh);

    // Footplate melengkung di bawah endplate
    const footplate = new THREE.Mesh(
      new THREE.BoxGeometry(epLength * 0.96, 0.014, isOpt ? 0.08 : isHigh ? 0.075 : 0.045),
      materials.carbonMat
    );
    footplate.position.set(0.0, -0.02, side * (isOpt ? 0.032 : 0.025));
    epPivot.add(footplate);

    // Detail khusus Outwash (Flow-Optimization): outer turning vane / canard
    if (isOpt) {
      const canard = createWingElement({
        chordIn: 0.14,
        chordOut: 0.10,
        thickIn: 0.012,
        thickOut: 0.009,
        camberIn: 0.09,
        camberOut: 0.12,
        zIn: side * 0.008,
        zOut: side * 0.065,
        sweep: 0.03,
        dihedral: 0.02,
        material: materials.bodyPaintMat,
      });
      canard.position.set(0.08, 0.105, 0);
      canard.rotation.z = -0.18;
      trackBody(canard);
      epPivot.add(canard);
    }

    // Louver slot di bagian atas endplate High-Downforce
    if (isHigh) {
      for (let l = 0; l < 2; l++) {
        const slot = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.012, 0.024),
          materials.carbonMat
        );
        slot.position.set(-0.04 - l * 0.08, epHeight - 0.055 - l * 0.018, side * 0.008);
        slot.rotation.z = -0.25;
        epPivot.add(slot);
      }
    }

    variantGroup.add(epPivot);

    // 5. Detail khusus High-Downforce: Dual Cascade Winglets (di atas outer bay)
    if (isHigh) {
      const cascadeLow = createWingElement({
        chordIn: 0.15,
        chordOut: 0.13,
        thickIn: 0.013,
        thickOut: 0.010,
        camberIn: 0.14,
        camberOut: 0.16,
        zIn: side * 0.56,
        zOut: side * 0.85,
        sweep: 0.04,
        dihedral: 0.02,
        material: materials.bodyPaintMat,
      });
      cascadeLow.position.set(-0.03, 0.155, 0);
      cascadeLow.rotation.z = -0.22;
      trackBody(cascadeLow);
      variantGroup.add(cascadeLow);

      const cascadeHigh = createWingElement({
        chordIn: 0.10,
        chordOut: 0.085,
        thickIn: 0.01,
        thickOut: 0.008,
        camberIn: 0.16,
        camberOut: 0.18,
        zIn: side * 0.60,
        zOut: side * 0.80,
        sweep: 0.02,
        material: materials.accentMat,
      });
      cascadeHigh.position.set(-0.09, 0.21, 0);
      cascadeHigh.rotation.z = -0.28;
      trackBody(cascadeHigh);
      variantGroup.add(cascadeHigh);

      // Vertical mini pillar penopang cascade ke endplate/mainplane
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.10, 0.08, 0.01),
        materials.darkMetalMat
      );
      pillar.position.set(-0.08, 0.13, side * 0.58);
      variantGroup.add(pillar);
    }

    // 6. Under-wing vortex strakes (mengarahkan udara di bawah sayap)
    const strakeCount = isLow ? 0 : isOpt ? 2 : 3;
    for (let k = 0; k < strakeCount; k++) {
      const sz = side * (0.38 + k * 0.17);
      const strake = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.032, 0.009),
        materials.darkMetalMat
      );
      strake.position.set(0.06, -0.012, sz);
      strake.rotation.y = side * (0.14 + k * 0.06);
      variantGroup.add(strake);
    }
  }

  return { group: variantGroup, flapPivots };
}

/**
 * Factory Komponen Sayap Depan F1.
 * @param {object} params
 * @param {object} params.materials - { bodyPaintMat, accentMat, carbonMat, darkMetalMat }
 * @param {[number, number, number]} [params.mountPos] - Titik pasang relatif ke chassisRoot
 */
export function createFrontWingComponent({ materials, mountPos = [2.38, 0.115, 0] }) {
  const group = new THREE.Group();
  group.name = 'RD_FrontWing';
  group.position.set(...mountPos);

  const bodyworkMeshes = [];
  const trackBody = (mesh) => {
    bodyworkMeshes.push(mesh);
    return mesh;
  };

  // --- Bagian Statis Bersama (terpasang di semua varian) ---
  // Neutral central plane (500 mm lebar: z = -0.25..+0.25)
  const centerPlane = createWingElement({
    chordIn: 0.25,
    chordOut: 0.25,
    thickIn: 0.024,
    thickOut: 0.024,
    camberIn: 0.015,
    camberOut: 0.015,
    zIn: -0.255,
    zOut: 0.255,
    material: materials.carbonMat,
  });
  centerPlane.position.set(0.18, 0, 0);
  group.add(centerPlane);

  // Sepasang Pylon pengikat ke bagian bawah hidung monocoque
  for (const side of [-1, 1]) {
    const pylonShape = new THREE.Shape();
    pylonShape.moveTo(-0.18, 0.008);
    pylonShape.lineTo(0.08, 0.008);
    pylonShape.lineTo(0.02, 0.125);
    pylonShape.lineTo(-0.16, 0.125);
    pylonShape.closePath();

    const pylonGeo = new THREE.ExtrudeGeometry(pylonShape, {
      depth: 0.014,
      bevelEnabled: false,
    });
    pylonGeo.translate(0, 0, -0.007);

    const pylon = new THREE.Mesh(pylonGeo, materials.carbonMat);
    pylon.position.set(0, 0, side * 0.085);
    group.add(pylon);
  }

  // --- 3 Varian sesuai enum Steward ---
  const variants = {
    low_drag: buildVariantAssembly('low_drag', materials, trackBody),
    flow_optimization: buildVariantAssembly('flow_optimization', materials, trackBody),
    high_downforce: buildVariantAssembly('high_downforce', materials, trackBody),
  };

  Object.entries(variants).forEach(([key, v]) => {
    v.group.visible = key === 'flow_optimization';
    group.add(v.group);
  });

  // Update instan tanpa rebuild geometri
  function update(rdConfig = {}) {
    const activeType = variants[rdConfig.frontWingType]
      ? rdConfig.frontWingType
      : 'flow_optimization';

    Object.entries(variants).forEach(([key, v]) => {
      v.group.visible = key === activeType;
    });

    // Rotasi sudut flap berdasarkan slider frontWingAngle (40..105)
    const t = normLevel(rdConfig.frontWingAngle ?? 70);
    const maxPitchRad = 0.28; // tambahan ~16 deg pada slider 105

    variants[activeType].flapPivots.forEach(({ pivot, factor, baseAngle }) => {
      pivot.rotation.z = baseAngle - t * maxPitchRad * factor;
    });
  }

  // Bersihkan hanya geometri milik sayap depan (jangan dispose shared materials)
  function dispose() {
    group.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        obj.geometry.dispose();
      }
    });
  }

  return { group, bodyworkMeshes, update, dispose };
}
