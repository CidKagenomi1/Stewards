import * as THREE from 'three';

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Normalisasi slider R&D Steward (40..105) -> 0..1
export function normLevel(value, min = 40, max = 105) {
  const num = Number(value);
  if (Number.isNaN(num)) return 0.5;
  return Math.max(0, Math.min(1, (num - min) / (max - min)));
}

/**
 * Membuat elemen sayap airfoil terbalik (downforce) yang tersapu (sweep),
 * melengkung halus (dihedral), tirus (taper), & ber-twist sepanjang sumbu Z.
 * Sumbu lokal: +X = Depan, +Y = Atas, Z = Rentang kiri/kanan.
 * Aman untuk kedua sisi (zIn/zOut positif maupun negatif) tanpa normal terbalik.
 */
export function createWingElement({
  chordIn,
  chordOut,
  thickIn,
  thickOut,
  camberIn,
  camberOut,
  zIn,
  zOut,
  sweep = 0,
  dihedral = 0,
  twistIn = 0, // radian negatif = trailing edge naik (downforce lebih besar)
  twistOut = 0,
  profileSteps = 12,
  spanSegs = 6,
  material,
}) {
  const zMin = Math.min(zIn, zOut);
  const zMax = Math.max(zIn, zOut);
  const absIn = Math.abs(zIn);
  const absOut = Math.abs(zOut);
  const absSpan = Math.max(0.0001, Math.abs(absOut - absIn));

  const positions = [];
  const uvs = [];
  const indices = [];

  // Jumlah titik dalam satu irisan airfoil (tanpa duplikasi di leading/trailing edge)
  const ringCount = profileSteps * 2;

  for (let i = 0; i <= spanSegs; i++) {
    const z = lerp(zMin, zMax, i / spanSegs);
    const t = Math.max(0, Math.min(1, (Math.abs(z) - absIn) / absSpan));

    const chord = lerp(chordIn, chordOut, t);
    const thick = lerp(thickIn, thickOut, t);
    const camber = lerp(camberIn, camberOut, t);
    const twist = lerp(twistIn, twistOut, t);
    const xOff = -sweep * t;
    const yOff = dihedral * t * t;
    const cosT = Math.cos(twist);
    const sinT = Math.sin(twist);

    const pushPt = (px, py, j) => {
      const rx = px * cosT - py * sinT;
      const ry = px * sinT + py * cosT;
      positions.push(rx + xOff, ry + yOff, z);
      uvs.push(i / spanSegs, j / ringCount);
    };

    let j = 0;
    // Permukaan atas: leading edge (u=0) -> trailing edge (u=1)
    for (let k = 0; k <= profileSteps; k++) {
      const u = k / profileSteps;
      const px = -u * chord;
      const yc = camber * chord * u * u;
      const yt = thick * Math.sin(Math.PI * Math.pow(u, 0.58)) * (1 - 0.16 * u);
      pushPt(px, yc + yt * 0.42, j++);
    }
    // Permukaan bawah: trailing edge -> leading edge
    for (let k = profileSteps - 1; k >= 1; k--) {
      const u = k / profileSteps;
      const px = -u * chord;
      const yc = camber * chord * u * u;
      const yt = thick * Math.sin(Math.PI * Math.pow(u, 0.58)) * (1 - 0.16 * u);
      pushPt(px, yc - yt * 0.58, j++);
    }
  }

  // Sambungkan antar irisan (normal menghadap keluar)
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

  // Tutup ujung zMin (-Z)
  let cx0 = 0;
  let cy0 = 0;
  for (let j = 0; j < ringCount; j++) {
    cx0 += positions[j * 3];
    cy0 += positions[j * 3 + 1];
  }
  const cap0 = positions.length / 3;
  positions.push(cx0 / ringCount, cy0 / ringCount, zMin);
  uvs.push(0.5, 0.5);
  for (let j = 0; j < ringCount; j++) {
    indices.push(cap0, (j + 1) % ringCount, j);
  }

  // Tutup ujung zMax (+Z)
  const off1 = spanSegs * ringCount;
  let cx1 = 0;
  let cy1 = 0;
  for (let j = 0; j < ringCount; j++) {
    cx1 += positions[(off1 + j) * 3];
    cy1 += positions[(off1 + j) * 3 + 1];
  }
  const cap1 = positions.length / 3;
  positions.push(cx1 / ringCount, cy1 / ringCount, zMax);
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
