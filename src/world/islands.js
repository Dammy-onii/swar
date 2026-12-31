// Floating ruins: a slab of broken ground with what is left of a watchtower on top.
import * as THREE from 'three';
import { cel, ink, part, put } from './look.js';

const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const ROCK = '#7d7a68',
  DARK = '#5d5d51',
  GRASS = '#6f8452',
  PALE = '#b5ae94',
  LEAF = '#5c7347',
  BARK = '#5a4636';

// Everything is built at radius 1 and fits inside the sphere the rules use.
function shape(seed) {
  const r = rng(seed + 11),
    bits = [];
  const wob = Array.from({ length: 5 }, () => r() * 6.28),
    rough = (a, y) =>
      1 +
      0.07 * Math.sin(a * 3 + wob[0] + y * 4) +
      0.055 * Math.sin(a * 7 + wob[1] - y * 6) +
      0.03 * Math.sin(a * 13 + wob[2]);
  const lump = (rows, color, seg = 26) => {
    const g = new THREE.LatheGeometry(
        rows.map((p) => new THREE.Vector2(...p)),
        seg,
      ),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        k = rough(Math.atan2(z, x), p.getY(i));
      p.setX(i, x * k);
      p.setZ(i, z * k);
    }
    g.computeVertexNormals();
    bits.push([g, color]);
  };
  // Layered rock narrowing to a root, a dark band of soil, and turf spilling over the lip.
  lump(
    [
      [0.001, -0.97],
      [0.13, -0.86],
      [0.2, -0.7],
      [0.36, -0.58],
      [0.42, -0.4],
      [0.6, -0.27],
      [0.66, -0.1],
      [0.78, 0.02],
      [0.8, 0.2],
    ],
    ROCK,
  );
  lump(
    [
      [0.44, -0.44],
      [0.47, -0.36],
      [0.45, -0.31],
    ],
    DARK,
  );
  lump(
    [
      [0.7, -0.1],
      [0.73, -0.03],
      [0.7, 0.02],
    ],
    DARK,
  );
  lump(
    [
      [0.79, 0.13],
      [0.87, 0.18],
      [0.86, 0.27],
      [0.76, 0.32],
      [0.4, 0.345],
      [0.001, 0.36],
    ],
    GRASS,
  );
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.28 + r(),
      h = 0.12 + r() * 0.2;
    bits.push([
      put(
        new THREE.ConeGeometry(0.05 + r() * 0.05, h, 6),
        Math.cos(a) * 0.72,
        0.1 - h / 2,
        Math.sin(a) * 0.72,
        Math.PI,
      ),
      GRASS,
    ]);
  }
  // The tower: a ring of columns, some snapped short, with stretches of lintel still up.
  const n = 7,
    ring = 0.44,
    turn = r() * 6.28,
    tall = [];
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * 6.28,
      h = i < 3 ? 0.42 : 0.1 + r() * 0.26,
      x = Math.cos(a) * ring,
      z = Math.sin(a) * ring;
    tall.push(h);
    bits.push(
      [put(new THREE.CylinderGeometry(0.047, 0.055, h, 10), x, 0.35 + h / 2, z), PALE],
      [put(new THREE.CylinderGeometry(0.075, 0.08, 0.045, 10), x, 0.365, z), DARK],
    );
    if (i < 3) bits.push([put(new THREE.CylinderGeometry(0.078, 0.055, 0.04, 10), x, 0.35 + h, z), DARK]);
  }
  for (let i = 0; i < 2; i++) {
    const a = turn + ((i + 0.5) / n) * 6.28;
    bits.push([
      put(new THREE.BoxGeometry(0.1, 0.065, 0.42), Math.cos(a) * ring * 0.9, 0.815, Math.sin(a) * ring * 0.9, 0, -a),
      PALE,
    ]);
  }
  bits.push(
    [put(new THREE.CylinderGeometry(0.56, 0.6, 0.05, 28), 0, 0.36, 0), DARK],
    [put(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 28), 0, 0.385, 0), PALE],
  );
  for (let i = 0; i < 4; i++) {
    const a = r() * 6.28,
      d = 0.12 + r() * 0.2;
    bits.push([
      put(new THREE.DodecahedronGeometry(0.04 + r() * 0.04), Math.cos(a) * d, 0.43, Math.sin(a) * d, r() * 3, r() * 3),
      PALE,
    ]);
  }
  // One wind-bent tree by the wall.
  const a = turn + Math.PI + 0.5,
    tx = Math.cos(a) * 0.6,
    tz = Math.sin(a) * 0.6;
  bits.push([put(new THREE.CylinderGeometry(0.018, 0.035, 0.26, 7), tx, 0.44, tz, 0, 0, 0.16), BARK]);
  for (const [x, y, z, s] of [
    [-0.03, 0.6, 0, 0.13],
    [-0.1, 0.55, 0.05, 0.09],
    [0.05, 0.56, -0.05, 0.09],
  ])
    bits.push([
      put(new THREE.IcosahedronGeometry(s, 1).scale(1.15, 0.75, 1.05), tx * 0.92 + x, y, tz * 0.92 + z),
      LEAF,
    ]);
  // Vines trailing from the lip, tufts along it, and a bush or two gone wild among the stones.
  for (let i = 0; i < 9; i++) {
    const q = (i / 9) * 6.28 + r() * 0.5,
      long = 3 + Math.floor(r() * 4);
    for (let k = 0; k < long; k++)
      bits.push([
        put(
          new THREE.OctahedronGeometry(0.036 - k * 0.003).scale(1, 1.5, 0.6),
          Math.cos(q + k * 0.02) * (0.84 - k * 0.022),
          0.13 - k * 0.075,
          Math.sin(q + k * 0.02) * (0.84 - k * 0.022),
          0,
          -q,
          k % 2 ? 0.4 : -0.4,
        ),
        k % 2 ? LEAF : '#7f9a52',
      ]);
  }
  for (let i = 0; i < 12; i++) {
    const q = r() * 6.28,
      d = 0.64 + r() * 0.16;
    for (const t of [-0.3, 0.05, 0.35])
      bits.push([
        put(new THREE.ConeGeometry(0.011, 0.1, 3), Math.cos(q) * d + t * 0.04, 0.35, Math.sin(q) * d, t * 0.6, 0, t),
        '#93ab5c',
      ]);
  }
  for (let i = 0; i < 3; i++) {
    const q = turn + 2 + i * 1.3,
      d = 0.66;
    bits.push(
      [put(new THREE.IcosahedronGeometry(0.075, 1).scale(1.2, 0.8, 1), Math.cos(q) * d, 0.36, Math.sin(q) * d), LEAF],
      [put(new THREE.IcosahedronGeometry(0.05, 1), Math.cos(q + 0.13) * d, 0.35, Math.sin(q + 0.13) * d), '#7f9a52'],
    );
  }
  return bits;
}

export function createIslands(scene) {
  const mat = cel('#ffffff', { vertexColors: true }),
    group = new THREE.Group();
  scene.add(group);
  const shapes = [1, 2, 3, 4].map((s) => part(shape(s * 97)));
  const stones = Array.from({ length: 10 }, (_, i) => {
    const m = new THREE.Mesh(shapes[i % 4], mat);
    m.add(new THREE.Mesh(shapes[i % 4], ink));
    group.add(m);
    return m;
  });
  return {
    build(rocks) {
      stones.forEach((m, i) => {
        const k = rocks[i];
        m.visible = !!k;
        if (k) {
          m.position.set(k.x, k.y, k.z);
          m.scale.setScalar(k.r);
          m.rotation.y = (k.seed % 628) / 100;
        }
      });
      group.updateMatrixWorld(true);
    },
  };
}
