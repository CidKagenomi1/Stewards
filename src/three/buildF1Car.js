import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createFrontWingComponent } from './components/frontWing.js';
import { createRearWingComponent } from './components/rearWing.js';
import { createSidepodsComponent } from './components/sidepods.js';
import { createBargeboardComponent } from './components/bargeboard.js';
import { createFloorAeroComponent } from './components/floorAero.js';
import { createCfdAeroComponent } from './components/cfdAero.js';

// Helper: buat tekstur serat karbon prosedural (tanpa file eksternal)
function createCarbonTexture() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#14171e';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      ctx.fillStyle = (x + y) % 16 === 0 ? '#1e232e' : '#0f1218';
      ctx.fillRect(x, y, 7, 4);
      ctx.fillStyle = (x + y) % 16 === 0 ? '#101319' : '#252c38';
      ctx.fillRect(x, y + 4, 7, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Helper: buat bayangan kontak lembut di bawah mobil (y = 0.002)
function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(128, 64, 18, 128, 64, 118);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  return new THREE.CanvasTexture(c);
}

// Helper: lofting penampang sepanjang sumbu X (belakang -> depan, normal menghadap keluar)
function createLoftedMesh(stations, material, radialSegs = 28) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    const yMid = (s.yTop + s.yBottom) * 0.5;
    const hy = (s.yTop - s.yBottom) * 0.5;
    const vPower = s.vPower ?? 0.78;
    const hPower = s.hPower ?? 0.78;
    const topScale = s.topScale ?? 1.0;
    const botScale = s.botScale ?? 1.0;
    const concaveTop = s.concaveTop ?? 0.0;
    const zCenter = s.zCenter ?? 0.0;
    const uCoord = i / (stations.length - 1);

    for (let j = 0; j <= radialSegs; j++) {
      const vCoord = j / radialSegs;
      const theta = vCoord * Math.PI * 2;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);

      const tTop = Math.max(0, st);
      const tBot = Math.max(0, -st);
      const taper = 1 - tTop * (1 - topScale) - tBot * (1 - botScale);

      const yDip = st > 0 ? concaveTop * st * st * (1 - Math.abs(ct)) : 0;
      const y = yMid + Math.sign(st) * Math.pow(Math.abs(st), vPower) * hy - yDip;
      const z = zCenter + Math.sign(ct) * Math.pow(Math.abs(ct), hPower) * s.halfW * taper;

      positions.push(s.x, y, z);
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
  positions.push(rear.x, (rear.yTop + rear.yBottom) * 0.5, rear.zCenter ?? 0);
  uvs.push(0.5, 0.5);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(rearCenterIdx, j, j + 1);
  }

  // Tutup depan (+X)
  const front = stations[stations.length - 1];
  const frontOffset = (stations.length - 1) * ring;
  const frontCenterIdx = positions.length / 3;
  positions.push(front.x, (front.yTop + front.yBottom) * 0.5, front.zCenter ?? 0);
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

// Helper: tabung / lengan suspensi di antara dua titik 3D
function createCylinderBetween(p1, p2, radius, material, radialSegs = 8) {
  const v1 = new THREE.Vector3(...p1);
  const v2 = new THREE.Vector3(...p2);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, radialSegs);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(v1).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

// Helper: pencahayaan studio PBR (wajib agar cat & karbon tidak terlihat rata)
export function setupStudioLighting(scene, renderer) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.9);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(5.5, 6.2, 4.5);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x93c5fd, 1.35);
  rim.position.set(-5.0, 3.2, -4.0);
  scene.add(rim);

  const fill = new THREE.DirectionalLight(0xfca5a5, 0.45);
  fill.position.set(-1.5, 1.5, 4.5);
  scene.add(fill);

  // Lantai grid telemetri & bayangan kontak halus
  const grid = new THREE.GridHelper(16, 32, 0x243b5a, 0x132238);
  grid.position.y = 0;
  scene.add(grid);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.92,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.5), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0.08, 0.002, 0);
  scene.add(shadowPlane);

  return envTex;
}

// Builder Utama Mobil F1 Prosedural (Sumbu +X = Depan, +Y = Atas, Z = Kiri/Kanan)
export function buildF1Car(scene) {
  const root = new THREE.Group();
  scene.add(root);

  const chassisRoot = new THREE.Group(); // Bagian di atas suspensi (naik-turun sesuai rideHeight)
  root.add(chassisRoot);

  const wheelsRoot = new THREE.Group(); // Roda selalu menempel di y = 0
  root.add(wheelsRoot);

  const internalRoot = new THREE.Group(); // Komponen internal (terlihat saat X-Ray)
  internalRoot.visible = false;
  chassisRoot.add(internalRoot);

  // --- MATERIALS ---
  const carbonTex = createCarbonTexture();
  const bodyPaintMat = new THREE.MeshPhysicalMaterial({
    map: carbonTex, // Serat karbon exposed dengan lapisan clearcoat
    color: 0x363d4d,
    metalness: 0.32,
    roughness: 0.36,
    clearcoat: 0.9,
    clearcoatRoughness: 0.16,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: 0xe11d48, // Aksen merah balap Steward
    metalness: 0.35,
    roughness: 0.26,
    clearcoat: 0.95,
    clearcoatRoughness: 0.12,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.85,
    roughness: 0.22,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    map: carbonTex,
    color: 0x3b4252,
    metalness: 0.28,
    roughness: 0.52,
    side: THREE.DoubleSide,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x181c24,
    metalness: 0.65,
    roughness: 0.42,
    side: THREE.DoubleSide,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x17191f,
    metalness: 0.08,
    roughness: 0.86,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.88,
    roughness: 0.28,
  });
  const suspensionSpringMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    metalness: 0.55,
    roughness: 0.32,
  });
  const brakeDiscMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.72,
    roughness: 0.38,
    emissive: 0x475569,
    emissiveIntensity: 0.25,
  });
  const rainLightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xff1111,
    emissiveIntensity: 2.0,
  });

  const bodyworkMeshes = [];
  const trackBody = (mesh) => {
    bodyworkMeshes.push(mesh);
    return mesh;
  };

  // --- 1. MONOCOQUE & HIDUNG (Lofted Smooth Taper) ---
  const fuselage = createLoftedMesh(
    [
      { x: -1.56, yBottom: 0.22, yTop: 0.37, halfW: 0.085, topScale: 0.6, botScale: 0.8 },
      { x: -1.15, yBottom: 0.13, yTop: 0.50, halfW: 0.16, topScale: 0.45, botScale: 0.88 },
      { x: -0.60, yBottom: 0.09, yTop: 0.58, halfW: 0.22, topScale: 0.65, botScale: 0.94 },
      { x: -0.05, yBottom: 0.08, yTop: 0.60, halfW: 0.24, topScale: 0.72, botScale: 0.98 },
      { x: 0.78, yBottom: 0.09, yTop: 0.59, halfW: 0.225, topScale: 0.74, botScale: 0.96 },
      { x: 1.48, yBottom: 0.18, yTop: 0.50, halfW: 0.185, topScale: 0.68, botScale: 0.90 },
      { x: 2.08, yBottom: 0.21, yTop: 0.37, halfW: 0.14, topScale: 0.65, botScale: 0.85 },
      { x: 2.48, yBottom: 0.19, yTop: 0.28, halfW: 0.11, topScale: 0.70, botScale: 0.86 },
      { x: 2.66, yBottom: 0.185, yTop: 0.23, halfW: 0.058, topScale: 0.75, botScale: 0.88 },
    ],
    bodyPaintMat,
    28
  );
  chassisRoot.add(trackBody(fuselage));

  // Aksen stripe merah di hidung
  const noseStripe = createLoftedMesh(
    [
      { x: 0.92, yBottom: 0.56, yTop: 0.592, halfW: 0.048, topScale: 0.85 },
      { x: 1.55, yBottom: 0.46, yTop: 0.502, halfW: 0.042, topScale: 0.85 },
      { x: 2.42, yBottom: 0.26, yTop: 0.292, halfW: 0.032, topScale: 0.85 },
      { x: 2.63, yBottom: 0.215, yTop: 0.236, halfW: 0.022, topScale: 0.85 },
    ],
    accentMat,
    14
  );
  chassisRoot.add(trackBody(noseStripe));

  // --- 2. AIRBOX & ENGINE COVER (Lofted Dorsal Spine) ---
  const engineCover = createLoftedMesh(
    [
      { x: -1.36, yBottom: 0.29, yTop: 0.44, halfW: 0.04, topScale: 0.2 },
      { x: -0.95, yBottom: 0.36, yTop: 0.70, halfW: 0.115, topScale: 0.16 },
      { x: -0.45, yBottom: 0.44, yTop: 0.89, halfW: 0.175, topScale: 0.24 },
      { x: -0.02, yBottom: 0.52, yTop: 0.96, halfW: 0.185, topScale: 0.42 },
      { x: 0.09, yBottom: 0.55, yTop: 0.93, halfW: 0.155, topScale: 0.48 },
    ],
    bodyPaintMat,
    24
  );
  chassisRoot.add(trackBody(engineCover));

  // Mulut intake airbox + T-Cam
  const airboxIntake = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.072, 0.06, 16),
    darkMetalMat
  );
  airboxIntake.rotation.z = Math.PI / 2;
  airboxIntake.scale.set(1.25, 1, 0.9);
  airboxIntake.position.set(0.085, 0.80, 0);
  chassisRoot.add(airboxIntake);

  const tCamStem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.018), darkMetalMat);
  tCamStem.position.set(-0.02, 0.985, 0);
  const tCamBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.018, 0.16), accentMat);
  tCamBar.position.set(-0.02, 1.015, 0);
  chassisRoot.add(tCamStem, tCamBar);

  // --- 3. KOKPIT, HEADREST & HALO TITANIUM ---
  const cockpitRecess = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.10, 0.30), darkMetalMat);
  cockpitRecess.position.set(0.40, 0.56, 0);
  chassisRoot.add(cockpitRecess);

  const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.34), accentMat);
  headrest.position.set(0.14, 0.62, 0);
  chassisRoot.add(headrest);

  const halo = new THREE.Group();
  const haloCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, 0.62, -0.22),
    new THREE.Vector3(0.24, 0.72, -0.24),
    new THREE.Vector3(0.56, 0.72, -0.19),
    new THREE.Vector3(0.76, 0.69, 0.0),
    new THREE.Vector3(0.56, 0.72, 0.19),
    new THREE.Vector3(0.24, 0.72, 0.24),
    new THREE.Vector3(0.02, 0.62, 0.22),
  ]);
  const haloMain = new THREE.Mesh(new THREE.TubeGeometry(haloCurve, 36, 0.024, 12, false), silverMat);
  const haloStrut = createCylinderBetween([0.76, 0.69, 0], [0.90, 0.52, 0], 0.02, silverMat, 12);
  halo.add(haloMain, haloStrut);
  chassisRoot.add(halo);

  // --- 4. LANTAI VENTURI, DIFFUSER & FLOOR EDGE (Modular: 3 Venturi + 5 Floor Edge) ---
  const floorAero = createFloorAeroComponent({
    materials: { bodyPaintMat, accentMat, carbonMat, darkMetalMat, silverMat },
  });
  chassisRoot.add(floorAero.group);
  bodyworkMeshes.push(...floorAero.bodyworkMeshes);

  // --- 5. SIDEPODS (Modular: 4 Varian + Louver Pendingin + Airflow Vanes) ---
  const sidepods = createSidepodsComponent({
    materials: { bodyPaintMat, accentMat, carbonMat, darkMetalMat, silverMat },
  });
  chassisRoot.add(sidepods.group);
  bodyworkMeshes.push(...sidepods.bodyworkMeshes);

  // --- 6. FRONT WING (Modular: 3 Varian + Pivot Angle) ---
  const frontWing = createFrontWingComponent({
    materials: { bodyPaintMat, accentMat, carbonMat, darkMetalMat },
    mountPos: [2.38, 0.115, 0],
  });
  chassisRoot.add(frontWing.group);
  bodyworkMeshes.push(...frontWing.bodyworkMeshes);

  // --- 7. REAR WING (Modular: Spoon Mainplane + DRS + Beam Wing + 3 Varian) ---
  const rearWing = createRearWingComponent({
    materials: { bodyPaintMat, accentMat, carbonMat, darkMetalMat, silverMat },
    mountPos: [-1.98, 0.72, 0],
  });
  chassisRoot.add(rearWing.group);
  bodyworkMeshes.push(...rearWing.bodyworkMeshes);

  // Knalpot + Rain Light
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.22, 16), silverMat);
  exhaust.rotation.z = Math.PI / 2;
  exhaust.position.set(-1.58, 0.30, 0);
  const rainLight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.045), rainLightMat);
  rainLight.position.set(-1.60, 0.20, 0);
  chassisRoot.add(exhaust, rainLight);

  // --- 8. BARGEBOARD (Modular: Stage 1..5 kumulatif) & FLOOR EDGE (stage1..stage5) ---
  const bargeboard = createBargeboardComponent({
    materials: { bodyPaintMat, accentMat, carbonMat, darkMetalMat, silverMat },
  });
  chassisRoot.add(bargeboard.group);
  bodyworkMeshes.push(...bargeboard.bodyworkMeshes);

  // --- 9. RODA PIRELLI 13" (LatheGeometry Bulat + Multi-Spoke + Brakes) ---
  function createWheel(x, z, width, isFront) {
    const g = new THREE.Group();
    g.position.set(x, 0.335, z); // Persis menyentuh y = 0

    const spinGroup = new THREE.Group();
    g.add(spinGroup);

    const hw = width * 0.5;
    const pts = [
      new THREE.Vector2(0.165, -hw),
      new THREE.Vector2(0.312, -hw + 0.008),
      new THREE.Vector2(0.330, -hw + 0.025),
      new THREE.Vector2(0.335, -hw * 0.58),
      new THREE.Vector2(0.335, hw * 0.58),
      new THREE.Vector2(0.330, hw - 0.025),
      new THREE.Vector2(0.312, hw - 0.008),
      new THREE.Vector2(0.165, hw),
    ];
    const tireGeo = new THREE.LatheGeometry(pts, 36);
    tireGeo.rotateX(Math.PI / 2);
    spinGroup.add(new THREE.Mesh(tireGeo, tireMat));

    // Lis merah ban Pirelli
    const ringGeo = new THREE.RingGeometry(0.242, 0.262, 36);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide });
    const ringOut = new THREE.Mesh(ringGeo, ringMat);
    ringOut.position.z = Math.sign(z) * (hw + 0.002);
    const ringIn = ringOut.clone();
    ringIn.position.z = -Math.sign(z) * (hw + 0.002);
    spinGroup.add(ringOut, ringIn);

    // Velg + 10 jari-jari + centerlock
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.172, width * 0.86, 20), rimMat);
    barrel.rotation.x = Math.PI / 2;
    spinGroup.add(barrel);

    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.165, 0.025), silverMat);
      const a = (i / 10) * Math.PI * 2;
      sp.position.set(Math.cos(a) * 0.085, Math.sin(a) * 0.085, Math.sign(z) * (hw * 0.72));
      sp.rotation.z = a + Math.PI / 2;
      spinGroup.add(sp);
    }
    const nut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.04, 12),
      new THREE.MeshStandardMaterial({ color: z > 0 ? 0xef4444 : 0x3b82f6, metalness: 0.7, roughness: 0.25 })
    );
    nut.rotation.x = Math.PI / 2;
    nut.position.z = Math.sign(z) * (hw * 0.84);
    spinGroup.add(nut);

    // Brake disc & duct
    const discZ = -Math.sign(z) * (hw * 0.42);
    const sprintDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.022, 24), brakeDiscMat);
    sprintDisc.rotation.x = Math.PI / 2;
    sprintDisc.position.z = discZ;
    const thermalDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.042, 24), brakeDiscMat);
    thermalDisc.rotation.x = Math.PI / 2;
    thermalDisc.position.z = discZ;
    g.add(sprintDisc, thermalDisc);

    return { group: g, spinGroup, sprintDisc, thermalDisc, isFront };
  }

  const wheels = [
    createWheel(1.72, 0.83, 0.31, true),
    createWheel(1.72, -0.83, 0.31, true),
    createWheel(-1.58, 0.79, 0.40, false),
    createWheel(-1.58, -0.79, 0.40, false),
  ];
  wheels.forEach((w) => wheelsRoot.add(w.group));

  const sprintGroup = new THREE.Group();
  const thermalGroup = new THREE.Group();
  wheels.forEach((w) => {
    w.sprintDisc.position.set(w.group.position.x, w.group.position.y, w.group.position.z + w.sprintDisc.position.z);
    w.thermalDisc.position.set(w.group.position.x, w.group.position.y, w.group.position.z + w.thermalDisc.position.z);
    sprintGroup.add(w.sprintDisc);
    thermalGroup.add(w.thermalDisc);
  });
  wheelsRoot.add(sprintGroup, thermalGroup);
  const brakeVariants = {
    sprint_rotors: sprintGroup,
    high_thermal_discs: thermalGroup,
  };
  thermalGroup.visible = false;

  // --- 10. SUSPENSI DOUBLE-WISHBONE & PUSHROD ---
  const frontUpperWishbones = [];
  for (const side of [-1, 1]) {
    // Depan
    chassisRoot.add(createCylinderBetween([1.84, 0.24, side * 0.16], [1.72, 0.24, side * 0.69], 0.012, carbonMat));
    chassisRoot.add(createCylinderBetween([1.48, 0.24, side * 0.16], [1.72, 0.24, side * 0.69], 0.012, carbonMat));
    chassisRoot.add(createCylinderBetween([1.56, 0.44, side * 0.16], [1.72, 0.28, side * 0.69], 0.013, suspensionSpringMat));

    const upperPivot = new THREE.Group();
    upperPivot.position.set(1.72, 0.41, side * 0.69);
    upperPivot.add(createCylinderBetween([0, 0, 0], [0.10, 0.02, -side * 0.51], 0.012, carbonMat));
    upperPivot.add(createCylinderBetween([0, 0, 0], [-0.24, 0.02, -side * 0.51], 0.012, carbonMat));
    chassisRoot.add(upperPivot);
    frontUpperWishbones.push(upperPivot);

    // Belakang
    chassisRoot.add(createCylinderBetween([-1.32, 0.20, side * 0.16], [-1.58, 0.24, side * 0.62], 0.014, carbonMat));
    chassisRoot.add(createCylinderBetween([-1.58, 0.36, side * 0.14], [-1.58, 0.42, side * 0.62], 0.013, carbonMat));
    chassisRoot.add(createCylinderBetween([-1.36, 0.38, side * 0.16], [-1.58, 0.26, side * 0.62], 0.012, suspensionSpringMat));
  }

  // --- 11. INTERNAL CUTAWAY (X-RAY: Radiator, Oli, Forging, Ballast, CoG) ---
  const radMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.78, roughness: 0.25 });
  const radiatorCores = [];
  for (const side of [-1, 1]) {
    const rad = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.16), radMat);
    rad.position.set(0.06, 0.35, side * 0.39);
    rad.rotation.x = side * 0.32;
    internalRoot.add(rad);
    radiatorCores.push(rad);
  }

  const lubricationVariants = {
    low_drag: new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.24, 14), new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.8, roughness: 0.25 })),
    standard_scavenge: new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.30, 14), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.25 })),
    high_pressure: new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 14), new THREE.MeshStandardMaterial({ color: 0x22c55e, metalness: 0.8, roughness: 0.25 })),
  };
  Object.entries(lubricationVariants).forEach(([k, m]) => {
    m.position.set(-0.28, 0.42, 0);
    m.visible = k === 'standard_scavenge';
    internalRoot.add(m);
  });

  const forgingVariants = {
    lightweight_race: new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.24), silverMat),
    reinforced_endurance: new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.33, 0.30),
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.82, roughness: 0.28 })
    ),
  };
  Object.entries(forgingVariants).forEach(([k, m]) => {
    m.position.set(-0.76, 0.38, 0);
    m.visible = k === 'lightweight_race';
    internalRoot.add(m);
  });

  const ballastBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.08, 0.22),
    new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x7e22ce, emissiveIntensity: 0.7 })
  );
  ballastBlock.position.set(0.95, 0.16, 0);
  const cogMarker = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee })
  );
  cogMarker.position.set(0.28, 0.20, 0);
  internalRoot.add(ballastBlock, cogMarker);

  // --- 12. CFD STREAMLINES, VORTEX HELICES & FLOOR PRESSURE MAP (Shader) ---
  const cfdAero = createCfdAeroComponent();
  root.add(cfdAero.group);

  function updateAnimation(dt, elapsed, drsOpen = false) {
    // Roda berputar maju
    const speed = drsOpen ? 22 : 16;
    wheels.forEach((w) => {
      w.spinGroup.rotation.z -= speed * dt;
    });

    // DRS flap & piston teleskopik membuka/menutup halus
    rearWing.updateAnimation(dt, drsOpen);

    // Animasi CFD shader & uDrsMix
    cfdAero.updateAnimation(dt, elapsed, drsOpen);

    // Kedipan lampu hujan belakang
    rainLightMat.emissiveIntensity = Math.sin(elapsed * 14) > 0 ? 2.4 : 0.25;
  }

  return {
    root,
    chassisRoot,
    wheelsRoot,
    internalRoot,
    bodyworkMeshes,
    halo,
    wheels,
    frontWing,
    rearWing,
    sidepods,
    frontUpperWishbones,
    suspensionSpringMat,
    brakeVariants,
    brakeDiscMat,
    ballastBlock,
    cogMarker,
    bargeboard,
    floorAero,
    radiatorCores,
    lubricationVariants,
    forgingVariants,
    cfdAero,
    bodyPaintMat,
    accentMat,
    setWireframe(enabled) {
      [bodyPaintMat, accentMat, carbonMat, silverMat].forEach((m) => {
        m.wireframe = enabled;
      });
    },
    disposeComponents() {
      frontWing.dispose();
      rearWing.dispose();
      sidepods.dispose();
      bargeboard.dispose();
      floorAero.dispose();
      cfdAero.dispose();
    },
    updateAnimation,
  };
}
