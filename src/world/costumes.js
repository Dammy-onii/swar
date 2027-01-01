// Distinctive headwear and jewelry for the two additional mage costumes.
import * as THREE from 'three';
import { cel, glow, put, rimmed } from './look.js';

// An ear standing on y = 0: broad at the root, drawn out to a point, and curved a little.
const ear = (long, wide) => {
  const g = new THREE.SphereGeometry(1, 14, 12),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = (p.getY(i) + 1) / 2,
      w = Math.pow(1 - k, 0.75) * 1.25 + 0.03;
    p.setXYZ(i, p.getX(i) * wide * w + k * k * 0.012, k * long, p.getZ(i) * wide * 0.5 * w - k * k * 0.03);
  }
  g.computeVertexNormals();
  return g;
};

export function dressHead(name, head, joint, look) {
  if (name === 'verdant') {
    // A broad, asymmetric brim, tilted up on one side.
    const brim = new THREE.BufferGeometry();
    const pos = [],
      idx = [];
    for (let j = 0; j <= 5; j++) {
      const v = j / 5;
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const r = 0.12 + v * 0.19;
        pos.push(
          Math.sin(a) * r,
          0.29 + v * v * (0.035 * Math.cos(a * 2) + 0.055 * Math.sin(a)),
          Math.cos(a) * r * 0.93 - 0.018,
        );
      }
    }
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 48; i++) {
        const a = j * 48 + i,
          b = j * 48 + ((i + 1) % 48);
        idx.push(a, a + 48, b, b, a + 48, b + 48);
      }
    brim.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    brim.setIndex(idx);
    brim.computeVertexNormals();
    joint(
      [
        [brim, look.coat],
        [put(new THREE.CylinderGeometry(0.105, 0.16, 0.17, 20), 0, 0.365, -0.02, 0, 0, -0.12), look.coat],
        [put(new THREE.CylinderGeometry(0.148, 0.16, 0.028, 20), 0, 0.315, -0.02, 0, 0, -0.12), look.trim],
        [put(new THREE.OctahedronGeometry(0.032).scale(0.7, 1.3, 0.5), 0.13, 0.34, 0.035), look.tips],
      ],
      head,
    );
    // All anyone sees of the face: two eyes burning in the dark under the brim.
    const eyes = new THREE.Group();
    head.add(eyes);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10).scale(0.024, 0.0095, 0.008), glow(look.eye, 1.9));
      e.position.set(s * 0.047, 0.166, 0.118);
      e.rotation.set(0, s * 0.35, s * 0.24);
      eyes.add(e);
    }
    const plume = new THREE.Group();
    plume.position.set(0.12, 0.35, -0.035);
    head.add(plume);
    joint(
      [
        [put(new THREE.SphereGeometry(1, 10, 9).scale(0.034, 0.15, 0.018), 0.038, 0.115, 0, 0, 0, -0.4), look.tips],
        [put(new THREE.SphereGeometry(1, 10, 8).scale(0.026, 0.105, 0.015), 0.08, 0.13, 0, 0, 0, -0.8), look.trim],
      ],
      plume,
    );
    return (time, speed) => {
      const lid = (time * 0.31) % 1 < 0.02 ? 0.1 : 1;
      eyes.children.forEach((e) => e.scale.set(1, lid, 1));
      plume.rotation.z = Math.sin(time * 3.2) * (0.045 + speed * 0.09);
      plume.rotation.x = Math.sin(time * 2.1) * 0.035;
    };
  }
  if (name === 'moonvale') {
    // Long tapered ears and suspended gold earrings.
    const earrings = [];
    for (const s of [-1, 1]) {
      joint(
        [
          // long blades of ears, swept up and back, standing clear of the hair
          [put(ear(0.2, 0.034), s * 0.118, 0.14, -0.005, 0, s * 0.5, -s * 1.12), look.skin],
          [put(ear(0.14, 0.018), s * 0.13, 0.146, 0.008, 0, s * 0.5, -s * 1.12), '#bd817b'],
        ],
        head,
      );
      const lock = new THREE.SphereGeometry(1, 12, 14);
      const p = lock.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const taper = 0.25 + (0.75 * (p.getY(i) + 1)) / 2;
        p.setXYZ(i, p.getX(i) * taper, p.getY(i), p.getZ(i) * taper);
      }
      lock.computeVertexNormals();
      joint([[put(lock.scale(0.037, 0.27, 0.025), s * 0.12, -0.015, 0.095, 0, 0, s * 0.13), look.hair]], head);
      const e = new THREE.Group();
      e.position.set(s * 0.13, 0.13, -0.005);
      head.add(e);
      joint(
        [
          [put(new THREE.TorusGeometry(0.026, 0.005, 6, 16), 0, -0.025, 0), look.trim],
          [put(new THREE.OctahedronGeometry(0.018).scale(0.7, 1.5, 0.7), 0, -0.063, 0), look.tips],
        ],
        e,
      );
      earrings.push(e);
    }
    return (time, speed) =>
      earrings.forEach((e, i) => {
        e.rotation.z = Math.sin(time * 3 + i) * (0.06 + speed * 0.12);
        e.rotation.x = speed * 0.22;
      });
  }
  return () => {};
}

// One panel of the scholar's robe: a field of wool bordered in gold thread, with the phases of the moon over a row of blades.
let robecloth = null;
function robeOf(look) {
  if (robecloth) return robecloth;
  const W = 512,
    H = 1024,
    c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d'),
    fall = g.createLinearGradient(0, 0, 0, H);
  fall.addColorStop(0, look.dark);
  fall.addColorStop(0.3, look.coat);
  fall.addColorStop(0.72, look.coat);
  fall.addColorStop(1, look.dark);
  g.fillStyle = fall;
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.1;
  g.fillStyle = '#000';
  for (let y = 0; y < H; y += 5) for (let x = (y / 5) % 2 ? 0 : 4; x < W; x += 8) g.fillRect(x, y, 4, 2);
  g.globalAlpha = 1;
  g.fillStyle = g.strokeStyle = look.trim;
  const line = (y, w) => g.fillRect(0, y, W, w);
  // edges, hem, and the band the moons stand in
  for (const x of [0, W - 13]) g.fillRect(x, 0, 13, H);
  for (const x of [24, W - 28]) g.fillRect(x, 0, 4, H);
  line(H - 26, 26);
  line(H - 44, 6);
  line(H - 250, 7);
  line(H - 236, 3);
  for (let i = 0; i < 5; i++) {
    const x = 76 + i * 90,
      y = H - 176,
      bite = (i - 2) * 15;
    g.beginPath();
    g.arc(x, y, 27, 0, 7);
    g.fill();
    if (i === 2) continue;
    g.fillStyle = look.dark;
    g.beginPath();
    g.arc(x + bite, y, 27, 0, 7);
    g.fill();
    g.fillStyle = look.trim;
  }
  for (let i = 0; i < 12; i++) {
    const x = 42 + i * 39;
    g.beginPath();
    g.moveTo(x - 11, H - 58);
    g.lineTo(x, H - 128);
    g.lineTo(x + 11, H - 58);
    g.fill();
  }
  // a spear worked up the middle
  g.fillRect(W / 2 - 3, 330, 6, H - 620);
  g.beginPath();
  g.moveTo(W / 2, 230);
  g.lineTo(W / 2 + 21, 322);
  g.lineTo(W / 2, 352);
  g.lineTo(W / 2 - 21, 322);
  g.fill();
  robecloth = new THREE.CanvasTexture(c);
  robecloth.colorSpace = THREE.SRGBColorSpace;
  robecloth.anisotropy = 8;
  return robecloth;
}

// A full, animated skirt for the scholar, split into panels so it can fan out in flight.
export function scholarRobe(body, look) {
  const panels = [],
    material = rimmed(cel('#ffffff', { map: robeOf(look), side: THREE.DoubleSide }));
  const U = 14,
    V = 20,
    count = (U + 1) * (V + 1);
  for (let panel = 0; panel < 8; panel++) {
    const positions = new Float32Array(count * 3);
    const shade = new Float32Array(count * 4),
      uv = [];
    const indices = [];
    for (let j = 0; j <= V; j++)
      for (let i = 0; i <= U; i++) {
        const n = j * (U + 1) + i;
        const u = i / U,
          v = j / V;
        shade.set([0.48, 0.52, 0.72, 0], n * 4);
        uv.push(u, 1 - v);
        if (i < U && j < V) indices.push(n, n + U + 1, n + 1, n + 1, n + U + 1, n + U + 2);
      }
    const geo = new THREE.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('shade', new THREE.BufferAttribute(shade, 4));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const mesh = new THREE.Mesh(geo, material);
    mesh.frustumCulled = false;
    body.add(mesh);
    panels.push(geo);
  }
  const move = (time, speed, drag, sway) => {
    panels.forEach((geo, panel) => {
      const p = geo.attributes.position;
      for (let j = 0; j <= V; j++)
        for (let i = 0; i <= U; i++) {
          const v = j / V,
            u = i / U;
          const gap = 0.045 + v * v * 0.14;
          const a = gap + ((panel + u * 0.99) / 8) * (Math.PI * 2 - gap * 2);
          const fold = 1 + Math.sin(u * Math.PI * 2) * 0.055 * v;
          const wave = Math.sin(time * (4 + speed * 5) - v * 4 + panel) * v * v * (0.012 + speed * 0.04);
          const x = Math.sin(a) * (0.14 + v * 0.39) * fold + sway * v * v * 0.5;
          const z = Math.cos(a) * (0.105 + v * 0.32) * fold - drag * v * v * 0.22 + wave;
          p.setXYZ(j * (U + 1) + i, x, 0.16 - v * (1.04 - 0.035 * Math.cos(a * 3)), z);
        }
      p.needsUpdate = true;
      geo.computeVertexNormals();
    });
  };
  return { move, material };
}
