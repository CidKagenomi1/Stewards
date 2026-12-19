import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DEFAULT_RD_CONFIG, RD_CAMERA_PRESETS } from './rdCarConfig.js';
import { applyRdConfig } from './applyRdConfig.js';
import { buildF1Car, setupStudioLighting } from './buildF1Car.js';

const LIVERY_COLORS = {
  red: 0xdc0000,
  silver: 0xc0c5ce,
  blue: 0x0600ef,
  papaya: 0xff8000,
  green: 0x006f62,
  default: 0x232d42,
};

export function mountF1Viewer(
  container,
  initialConfig = {},
  initialFocusKey = 'overview',
  initialForceXray = false
) {
  const scene = new THREE.Scene();

  const width = container.clientWidth || 640;
  const height = container.clientHeight || 360;

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
  const overview = RD_CAMERA_PRESETS[initialFocusKey] || RD_CAMERA_PRESETS.overview;
  camera.position.set(...overview.pos);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height);
  container.appendChild(renderer.domElement);

  const envTex = setupStudioLighting(scene, renderer);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.target.set(...overview.target);
  controls.update();

  const carRig = buildF1Car(scene);

  let prevConfig = {};
  let prevFocusKey = initialFocusKey;
  let currentDrsOpen = Boolean(initialConfig?.drsOpen);
  const camTargetPos = new THREE.Vector3(...overview.pos);
  const camTargetLook = new THREE.Vector3(...overview.target);
  let shouldLerpCam = false;
  const onControlsStart = () => {
    shouldLerpCam = false;
  };
  controls.addEventListener('start', onControlsStart);

  function applyConfig(cfg = {}, focusKeyArg, forceXrayArg) {
    if (!carRig || !cfg) return;

    const focusKey = focusKeyArg ?? cfg.focusKey ?? 'overview';
    const forceXray = forceXrayArg ?? cfg.forceXray ?? false;
    const mergedRdCfg = { ...DEFAULT_RD_CONFIG, ...cfg };
    applyRdConfig(carRig, mergedRdCfg, focusKey, Boolean(forceXray));

    const isFixedCam = cfg.fixedCamera !== undefined ? Boolean(cfg.fixedCamera) : true;
    const wasFixedCam = prevConfig.fixedCamera !== undefined ? Boolean(prevConfig.fixedCamera) : true;
    controls.enabled = !isFixedCam;

    if (!isFixedCam) {
      shouldLerpCam = false;
    }

    if (cfg.drsOpen !== undefined) {
      currentDrsOpen = Boolean(cfg.drsOpen);
    }

    if (cfg.hasHalo !== undefined && cfg.hasHalo !== prevConfig.hasHalo) {
      carRig.halo.visible = Boolean(cfg.hasHalo);
    }

    if (cfg.showStreamlines !== undefined && carRig.cfdAero) {
      carRig.cfdAero.group.visible = Boolean(cfg.showStreamlines);
    }

    if (cfg.wireframe !== undefined && cfg.wireframe !== prevConfig.wireframe) {
      carRig.setWireframe(Boolean(cfg.wireframe));
    }

    if (cfg.livery !== undefined && cfg.livery !== prevConfig.livery && carRig.accentMat) {
      if (typeof cfg.livery === 'string' && cfg.livery.startsWith('#')) {
        carRig.accentMat.color.set(cfg.livery);
      } else {
        const hex =
          typeof cfg.livery === 'number'
            ? cfg.livery
            : LIVERY_COLORS[cfg.livery] ?? 0xe11d48;
        carRig.accentMat.color.setHex(hex);
      }
    }

    if (isFixedCam && ((focusKey && focusKey !== prevFocusKey) || !wasFixedCam)) {
      const preset = RD_CAMERA_PRESETS[focusKey] || RD_CAMERA_PRESETS.overview;
      camTargetPos.set(...preset.pos);
      camTargetLook.set(...preset.target);
      shouldLerpCam = true;
      prevFocusKey = focusKey;
    } else if (focusKey) {
      prevFocusKey = focusKey;
    }

    prevConfig = { ...prevConfig, ...cfg };
  }

  applyConfig(initialConfig, initialFocusKey, initialForceXray);

  const ro = new ResizeObserver(() => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  ro.observe(container);

  const clock = new THREE.Clock();
  let rafId = 0;
  function animate() {
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    carRig.updateAnimation(dt, elapsed, currentDrsOpen);

    if (shouldLerpCam) {
      camera.position.lerp(camTargetPos, 0.1);
      controls.target.lerp(camTargetLook, 0.1);
      if (
        camera.position.distanceTo(camTargetPos) < 0.02 &&
        controls.target.distanceTo(camTargetLook) < 0.02
      ) {
        shouldLerpCam = false;
      }
    }
    controls.update();
    renderer.render(scene, camera);
  }
  animate();

  return {
    update(nextConfig, focusKey, forceXray) {
      applyConfig(nextConfig, focusKey, forceXray);
    },
    dispose() {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      carRig.disposeComponents?.();
      envTex?.dispose();
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            Object.values(m).forEach((val) => {
              if (val && val.isTexture) val.dispose();
            });
            m.dispose();
          });
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
