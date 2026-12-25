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

const BASE_VFOV = 40;
const REFERENCE_ASPECT = 1.65;
const MAX_VFOV = 62;

function computeResponsiveFov(aspect) {
  if (!aspect || aspect >= REFERENCE_ASPECT) return BASE_VFOV;
  const baseRad = THREE.MathUtils.degToRad(BASE_VFOV);
  const adjustedRad = 2 * Math.atan(Math.tan(baseRad / 2) * (REFERENCE_ASPECT / aspect));
  return Math.min(THREE.MathUtils.radToDeg(adjustedRad), MAX_VFOV);
}

export function mountF1Viewer(
  container,
  initialConfig = {},
  initialFocusKey = 'overview',
  initialForceXray = false
) {
  const scene = new THREE.Scene();

  const width = container.clientWidth || 640;
  const height = container.clientHeight || 360;

  const camera = new THREE.PerspectiveCamera(computeResponsiveFov(width / height), width / height, 0.1, 100);
  const overview = RD_CAMERA_PRESETS[initialFocusKey] || RD_CAMERA_PRESETS.overview;
  camera.position.set(...overview.pos);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.maxWidth = '100%';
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
  const CAM_TRANSITION_SEC = 0.42;
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const camTargetPos = new THREE.Vector3(...overview.pos);
  const camTargetLook = new THREE.Vector3(...overview.target);
  const camStartLook = new THREE.Vector3(...overview.target);
  const camStartSph = new THREE.Spherical();
  const camEndSph = new THREE.Spherical();
  const camCurSph = new THREE.Spherical();
  const _camVec = new THREE.Vector3();
  let camDeltaTheta = 0;
  let camTransElapsed = 0;
  let isTransitioningCam = false;

  const onControlsStart = () => {
    isTransitioningCam = false;
  };
  controls.addEventListener('start', onControlsStart);

  function startCamTransition(preset) {
    camTargetPos.set(...preset.pos);
    camTargetLook.set(...preset.target);

    if (prefersReducedMotion) {
      camera.position.copy(camTargetPos);
      controls.target.copy(camTargetLook);
      isTransitioningCam = false;
      return;
    }

    camStartLook.copy(controls.target);
    _camVec.subVectors(camera.position, controls.target);
    camStartSph.setFromVector3(_camVec);

    _camVec.subVectors(camTargetPos, camTargetLook);
    camEndSph.setFromVector3(_camVec);

    let dTheta = camEndSph.theta - camStartSph.theta;
    while (dTheta > Math.PI) dTheta -= Math.PI * 2;
    while (dTheta < -Math.PI) dTheta += Math.PI * 2;
    camDeltaTheta = dTheta;
    camTransElapsed = 0;
    isTransitioningCam = true;
  }

  function applyConfig(cfg = {}, focusKeyArg, forceXrayArg) {
    if (!carRig || !cfg) return;

    const focusKey = focusKeyArg ?? cfg.focusKey ?? 'overview';
    const forceXray = forceXrayArg ?? cfg.forceXray ?? false;
    const mergedRdCfg = { ...DEFAULT_RD_CONFIG, ...cfg };
    applyRdConfig(carRig, mergedRdCfg, focusKey, Boolean(forceXray));

    const isFixedCam = cfg.fixedCamera !== undefined ? Boolean(cfg.fixedCamera) : true;
    const wasFixedCam = prevConfig.fixedCamera !== undefined ? Boolean(prevConfig.fixedCamera) : true;
    controls.enabled = !isFixedCam;
    renderer.domElement.style.touchAction = isFixedCam ? 'pan-y' : 'none';

    if (!isFixedCam) {
      isTransitioningCam = false;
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
      startCamTransition(preset);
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
    camera.fov = computeResponsiveFov(w / h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  ro.observe(container);

  const timer = new THREE.Timer();
  timer.connect(document);
  let rafId = 0;
  function animate(timestamp) {
    rafId = requestAnimationFrame(animate);
    timer.update(timestamp);
    const dt = Math.max(0, Math.min(timer.getDelta(), 0.05));
    const elapsed = timer.getElapsed();

    carRig.updateAnimation(dt, elapsed, currentDrsOpen);

    if (isTransitioningCam) {
      camTransElapsed += dt;
      const t = Math.min(1, camTransElapsed / CAM_TRANSITION_SEC);
      const ease = 1 - Math.pow(1 - t, 3);

      controls.target.lerpVectors(camStartLook, camTargetLook, ease);
      camCurSph.radius = THREE.MathUtils.lerp(camStartSph.radius, camEndSph.radius, ease);
      camCurSph.phi = THREE.MathUtils.lerp(camStartSph.phi, camEndSph.phi, ease);
      camCurSph.theta = camStartSph.theta + camDeltaTheta * ease;

      _camVec.setFromSpherical(camCurSph);
      camera.position.copy(controls.target).add(_camVec);

      if (t >= 1) {
        camera.position.copy(camTargetPos);
        controls.target.copy(camTargetLook);
        isTransitioningCam = false;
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
      timer.dispose();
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
