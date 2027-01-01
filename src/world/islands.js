// Floating ruins: a slab of broken ground with what is left of a watchtower on top.
import * as THREE from 'three';
import { MOST_RUINS } from '../rules/sim.js';
import { cel, dye, fractured, ink, part, put, rimmed } from './look.js';
import columnData from './ruin-column-data.js';

// Blender exports a unit-height column. Reuse its geometry across all ruins.
const columnGeometry = (data) => {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
  geo.setIndex(data.indices);
  geo.computeVertexNormals();
  return geo;
};
const columnShaft = columnGeometry(columnData.shaft);
const columnBands = columnGeometry(columnData.bands);
const columnAt = (geo, x, y, z, height) => geo.clone().scale(0.055, height, 0.055).translate(x, y, z);

const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const ROCK = '#7d7a68',
  DARK = '#5d5d51',
  GRASS = '#6a6244', // trodden to mud
  IRON = '#3a3d42',
  PALE = '#b5ae94',
  BARK = '#5a4636';
dye('stone', ROCK, DARK, GRASS, PALE);
dye('metal', IRON);
dye('wood', BARK, '#7a5a3a');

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
      [columnAt(columnShaft, x, 0.35, z, h), PALE],
      [columnAt(columnBands, x, 0.35, z, h), DARK],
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
  // Somebody's colours, still up in the middle of it.
  const cloth = new THREE.PlaneGeometry(0.15, 0.3, 3, 8).translate(0.085, 0.76, 0),
    cp = cloth.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i);
    cp.setZ(i, Math.sin(x * 26 + cp.getY(i) * 7) * 0.02);
    if (cp.getY(i) < 0.62) cp.setY(i, cp.getY(i) + Math.abs(x - 0.085) * 0.7);
  }
  cloth.computeVertexNormals();
  const back = cloth.clone(),
    order = back.index.array;
  for (let i = 0; i < order.length; i += 3) [order[i], order[i + 1]] = [order[i + 1], order[i]];
  back.translate(0, 0, -0.004).computeVertexNormals();
  bits.push(
    [put(new THREE.CylinderGeometry(0.008, 0.012, 0.56, 8), 0, 0.68, 0), BARK],
    [put(new THREE.OctahedronGeometry(0.02).scale(0.7, 1.8, 0.4), 0, 0.965, 0), PALE],
    [cloth, '#a8281c'],
    [back, '#8a2018'],
  );
  // Whoever holds it now has dug in: two cannon, sandbags round the edge, stakes below the lip, and shot to hand.
  for (const s of [0, 1]) {
    const q = turn + 2.1 + s * 2.2,
      gun = [
        [put(new THREE.CylinderGeometry(0.03, 0.045, 0.3, 14).rotateX(Math.PI / 2 - 0.16), 0, 0.085, 0.07), IRON],
        [put(new THREE.TorusGeometry(0.034, 0.01, 6, 14).rotateX(-0.16), 0, 0.108, 0.21), IRON],
        [put(new THREE.SphereGeometry(0.045, 12, 8), 0, 0.06, -0.085), IRON],
        [put(new THREE.BoxGeometry(0.06, 0.03, 0.26), 0, 0.035, -0.05, 0.12), BARK],
        ...[-1, 1].flatMap((w) => [
          [put(new THREE.TorusGeometry(0.066, 0.012, 6, 18).rotateY(Math.PI / 2), w * 0.06, 0.066, 0.02), BARK],
          ...[0, 1, 2].map((k) => [
            put(new THREE.BoxGeometry(0.008, 0.125, 0.012).rotateX(k * 1.047), w * 0.06, 0.066, 0.02),
            BARK,
          ]),
        ]),
      ];
    for (const [g, c] of gun)
      bits.push([g.rotateY(Math.PI / 2 - q).translate(Math.cos(q) * 0.62, 0.35, Math.sin(q) * 0.62), c]);
    for (let i = 0; i < 4; i++)
      bits.push([
        put(
          new THREE.SphereGeometry(0.022, 9, 7),
          Math.cos(q + 0.3) * 0.6 + (i % 2) * 0.04,
          0.365 + (i > 2) * 0.03,
          Math.sin(q + 0.3) * 0.6 + (i > 1) * 0.04,
        ),
        IRON,
      ]);
  }
  for (let i = 0; i < 22; i++) {
    const q = (i / 22) * 6.283;
    if (Math.sin(q * 2 + wob[3]) < -0.55) continue; // gaps where they have been blown away
    for (const up of i % 3 ? [0, 1] : [0])
      bits.push([
        put(
          new THREE.SphereGeometry(0.072, 9, 6).scale(1.55, 0.62, 0.85),
          Math.cos(q + up * 0.14) * 0.78,
          0.35 + up * 0.07,
          Math.sin(q + up * 0.14) * 0.78,
          0,
          Math.PI / 2 - q,
        ),
        (i + up) % 3 ? '#a59368' : '#8f7f59',
      ]);
  }
  for (let i = 0; i < 16; i++) {
    const q = (i / 16) * 6.283 + 0.1;
    bits.push([
      put(
        new THREE.CylinderGeometry(0.003, 0.016, 0.22, 7).translate(0, 0.11, 0).rotateZ(-1.1).rotateY(-q),
        Math.cos(q) * 0.76,
        0.14,
        Math.sin(q) * 0.76,
      ),
      BARK,
    ]);
  }
  for (let i = 0; i < 3; i++)
    bits.push([
      put(
        new THREE.BoxGeometry(0.09, 0.08, 0.09),
        Math.cos(turn + 5.6 + i * 0.16) * 0.6,
        0.38,
        Math.sin(turn + 5.6 + i * 0.16) * 0.6,
        0,
        i,
      ),
      '#7a5a3a',
    ]);
  return bits;
}

const CHUNKS = 48;

export function createIslands(scene) {
  const mat = rimmed(cel('#ffffff', { vertexColors: true })),
    stages = [mat, ...[0.35, 0.7, 1].map((worn) => fractured(rimmed(cel('#ffffff', { vertexColors: true })), worn))],
    group = new THREE.Group();
  scene.add(group);
  const shapes = [1, 2, 3, 4].map((s) => part(shape(s * 97)));
  const stones = Array.from({ length: MOST_RUINS }, (_, i) => {
    const m = new THREE.Mesh(shapes[i % 4], mat);
    m.add(new THREE.Mesh(shapes[i % 4], ink));
    group.add(m);
    return m;
  });
  // What a ruin comes apart into.
  const lump = new THREE.IcosahedronGeometry(1, 1),
    lp = lump.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const k = 0.82 + 0.3 * Math.abs(Math.sin(lp.getX(i) * 5 + lp.getY(i) * 9 + lp.getZ(i) * 4));
    lp.setXYZ(i, lp.getX(i) * k, lp.getY(i) * k * 0.8, lp.getZ(i) * k);
  }
  lump.computeVertexNormals();
  const pieces = new THREE.InstancedMesh(part([[lump, ROCK]]), mat, CHUNKS),
    flying = [],
    shaken = new Map(),
    mat4 = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    spin = new THREE.Quaternion(),
    size = new THREE.Vector3(),
    axis = new THREE.Vector3();
  pieces.frustumCulled = false;
  pieces.count = 0;
  group.add(pieces);
  const byId = new Map();
  return {
    // A ruin struck: it shakes and splits, and in the end comes apart. Returns it.
    event(e) {
      const found = byId.get(e.root),
        { k, m } = found;
      if (e.type === 'chip') {
        shaken.set(m, 0.5);
        m.material = stages[e.worn < 0.35 ? 1 : e.worn < 0.7 ? 2 : 3];
        return k;
      }
      m.visible = false;
      for (let i = 0; i < 16; i++) {
        const a = Math.random() * 6.28,
          d = Math.random() * 0.6 * k.r,
          s = k.r * (0.13 + Math.random() * 0.22);
        if (flying.length >= CHUNKS) flying.shift();
        flying.push({
          x: k.x + Math.cos(a) * d,
          y: k.y + (Math.random() - 0.6) * k.r,
          z: k.z + Math.sin(a) * d,
          vx: Math.cos(a) * (3 + Math.random() * 10) + e.dx * 6,
          vy: Math.random() * 9,
          vz: Math.sin(a) * (3 + Math.random() * 10) + e.dz * 6,
          s,
          turn: Math.random() * 6,
          rate: (Math.random() - 0.5) * 5,
          t: 0,
        });
      }
      return k;
    },
    update(dt, floor) {
      for (const [m, t] of shaken) {
        const { k } = m.userData;
        m.position.set(
          k.x + Math.sin(t * 70) * t * k.r * 0.05,
          k.y + Math.cos(t * 55) * t * k.r * 0.03,
          k.z + Math.sin(t * 61 + 1) * t * k.r * 0.05,
        );
        if (t <= 0) shaken.delete(m);
        else shaken.set(m, Math.max(0, t - dt));
      }
      if (!flying.length && !pieces.count) return;
      for (let i = flying.length - 1; i >= 0; i--) {
        const p = flying[i],
          low = floor(p.x, p.z) + p.s * 0.3;
        p.t += dt;
        p.vy -= 20 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.turn += p.rate * dt;
        if (p.y < low) {
          // it lands, rolls a little and lies still
          p.y = low;
          p.vy *= -0.2;
          p.vx *= 0.6;
          p.vz *= 0.6;
          p.rate *= 0.6;
        }
        if (p.t > 9) flying.splice(i, 1);
      }
      flying.forEach((p, i) =>
        pieces.setMatrixAt(
          i,
          mat4.compose(
            at.set(p.x, p.y, p.z),
            spin.setFromAxisAngle(axis.set(Math.sin(p.s * 9), 0.4, Math.cos(p.s * 9)).normalize(), p.turn),
            size.setScalar(p.s * Math.min(1, (9 - p.t) / 1.5)),
          ),
        ),
      );
      pieces.count = flying.length;
      pieces.instanceMatrix.needsUpdate = true;
    },
    build(rocks) {
      flying.length = 0;
      pieces.count = 0;
      shaken.clear();
      byId.clear();
      stones.forEach((m, i) => {
        const k = rocks[i];
        m.visible = !!k;
        m.material = mat;
        if (k) {
          m.userData.k = k;
          byId.set(k.id, { k, m });
          m.position.set(k.x, k.y, k.z);
          m.scale.setScalar(k.r);
          m.rotation.y = (k.seed % 628) / 100;
        }
      });
      group.updateMatrixWorld(true);
    },
  };
}
