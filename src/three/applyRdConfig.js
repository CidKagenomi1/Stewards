import { normLevel, XRAY_KEYS } from './rdCarConfig.js';

function toggleVariantGroup(groupMap, activeKey) {
  if (!groupMap) return;
  for (const [key, obj] of Object.entries(groupMap)) {
    if (obj) obj.visible = key === activeKey;
  }
}

function setBodyXray(carRig, enableXray) {
  if (carRig._isXrayActive === enableXray) return;
  carRig._isXrayActive = enableXray;

  const meshes = carRig.bodyworkMeshes || [];
  meshes.forEach((mesh) => {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((mat) => {
      if (!mat) return;
      if (!mat.userData._origState) {
        mat.userData._origState = {
          transparent: mat.transparent,
          opacity: mat.opacity,
          depthWrite: mat.depthWrite,
        };
      }
      if (enableXray) {
        mat.transparent = true;
        mat.opacity = 0.16;
        mat.depthWrite = false;
      } else {
        const orig = mat.userData._origState;
        mat.transparent = orig.transparent;
        mat.opacity = orig.opacity;
        mat.depthWrite = orig.depthWrite;
      }
      mat.needsUpdate = true;
    });
  });

  if (carRig.internalRoot) {
    carRig.internalRoot.visible = enableXray;
  }
}

export function applyRdConfig(carRig, rawCfg = {}, focusKey = 'overview', forceXray = false) {
  if (!carRig) return;

  // --- 1. SLIDERS & MODULAR COMPONENTS ---
  carRig.frontWing?.update(rawCfg);
  carRig.rearWing?.update(rawCfg, rawCfg.drsOpen);
  carRig.sidepods?.update(rawCfg);
  carRig.bargeboard?.update(rawCfg);
  carRig.floorAero?.update(rawCfg);
  carRig.cfdAero?.update(rawCfg);

  const rhT = normLevel(rawCfg.rideHeight);
  if (carRig.chassisRoot) {
    // Roda tetap di y = 0; hanya sasis yang naik-turun sekitar 0.00 -> 0.065 unit
    carRig.chassisRoot.position.y = rhT * 0.065;
    // Sedikit rake tambahan saat venturi agresif
    const rakeBonus = rawCfg.venturiType === 'aggressive_venturi' ? 0.012 : 0.004;
    carRig.chassisRoot.rotation.z = -(rakeBonus * (0.4 + rhT * 0.6));
  }

  // --- 2. AERO ENUMS ---
  // (Ditangani oleh frontWing, rearWing, dan floorAero)

  // --- 3. CHASSIS ENUMS ---

  // Suspensi (anti_dive vs compliant_grip)
  if (carRig.frontUpperWishbones) {
    const isAntiDive = rawCfg.suspensionType === 'anti_dive';
    carRig.frontUpperWishbones.forEach((arm) => {
      arm.rotation.z = isAntiDive ? -0.14 : -0.02;
    });
  }
  if (carRig.suspensionSpringMat) {
    carRig.suspensionSpringMat.color.setHex(
      rawCfg.suspensionType === 'anti_dive' ? 0xef4444 : 0x38bdf8
    );
  }

  // Rem (sprint_rotors vs high_thermal_discs)
  toggleVariantGroup(carRig.brakeVariants, rawCfg.brakeType);
  if (carRig.brakeDiscMat) {
    const isThermal = rawCfg.brakeType === 'high_thermal_discs';
    carRig.brakeDiscMat.emissive.setHex(isThermal ? 0xf97316 : 0x475569);
    carRig.brakeDiscMat.emissiveIntensity = isThermal ? 0.9 : 0.25;
  }

  // Ballast (front_biased vs rear_biased)
  if (carRig.ballastBlock) {
    const isFront = rawCfg.ballastType === 'front_biased';
    carRig.ballastBlock.position.x = isFront ? 0.95 : -0.65;
    if (carRig.cogMarker) {
      carRig.cogMarker.position.x = isFront ? 0.28 : -0.22;
    }
  }

  // --- 4. RELIABILITY (Internal Cutaway) ---
  const coolScaleMap = { compact: 0.72, balanced: 1.0, heavy_duty: 1.32 };
  const coolScale = coolScaleMap[rawCfg.coolingDurability] ?? 1.0;
  const radZ = rawCfg.sidepod === 'zeropod' ? 0.27 : 0.39;
  if (carRig.radiatorCores) {
    carRig.radiatorCores.forEach((rad, idx) => {
      const sign = idx % 2 === 0 ? -1 : 1;
      rad.position.z = sign * radZ;
      rad.scale.set(coolScale, 1, coolScale);
    });
  }

  toggleVariantGroup(carRig.lubricationVariants, rawCfg.lubricationSystem);
  toggleVariantGroup(carRig.forgingVariants, rawCfg.internalForging);

  // --- 5. MODE X-RAY OTOMATIS ---
  const autoXray = forceXray || XRAY_KEYS.has(focusKey);
  setBodyXray(carRig, autoXray);
}
