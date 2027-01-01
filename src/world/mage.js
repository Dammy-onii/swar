// Flying mages: dressing a figure from figure.js, and moving it.
import * as THREE from 'three';
import { createArms } from './arms.js';
import {
  ARM_LENGTH,
  BONES,
  CHEST,
  HIP,
  MID,
  NECK,
  POLE,
  SHIN,
  SHOULDER,
  SWING,
  THIGH,
  bodyOf,
  faceOf,
  hairOf,
  restOf,
  skullOf,
  torsoAt,
} from './figure.js';
import { createGear } from './gear.js';
import { cel, dye, glow, ink, inked, outliner, part, present, put, rimmed, tone, TEAM, COLORS } from './look.js';
import { createShell } from './shell.js';
import { dressHead, scholarRobe } from './costumes.js';
import { MAX_SPEED, ROLL_TIME, STAND, strikeTime } from '../rules/sim.js';
import { groundAt } from '../rules/terrain.js';

export const LOOKS = {
  verdant: {
    coat: '#174a40',
    dark: '#19302e',
    vest: '#5d4a33',
    cuff: '#e2ded1',
    trousers: '#243043',
    boots: '#292238',
    trim: '#d6b578',
    skin: '#241d30',
    hair: '#292235',
    tips: '#86d9b4',
    eye: '#86d9b4',
    scarf: '#28584b',
    hairStyle: 'short',
    veiled: true,
  },
  moonvale: {
    coat: '#31798a',
    dark: '#263c53',
    vest: '#2b3a5e',
    cuff: '#e6e9df',
    trousers: '#344659',
    boots: '#655044',
    trim: '#e8bc80',
    skin: '#b77d68',
    hair: '#c4e3db',
    tips: '#8accc4',
    eye: '#d7ae50',
    scarf: '#397e89',
    hairStyle: 'long',
  },
  player: {
    coat: '#2b7580',
    dark: '#1a4554',
    vest: '#7d2d25',
    cuff: '#efe7d4',
    boots: '#50332d',
    trousers: '#3b4250',
    trim: '#e0b65a',
    skin: '#f8d3b6',
    hair: '#f1ece0',
    brow: '#a79c9f',
    tips: '#4fc6a4', // the colour the ends are dipped in
    eye: '#0fae88',
    scarf: '#cf4231',
    hairStyle: 'short',
  },
  cinder: {
    vest: '#7a4a26',
    cuff: '#d9b98a',
    boots: '#2e1c1a',
    build: { wide: 1.2, deep: 1.1 },
    coat: '#8c3527',
    dark: '#40211d',
    trousers: '#54433a',
    trim: '#e3a04a',
    skin: '#d8a27c',
    hair: '#3b2420',
    eye: '#ff8a2a',
    scarf: '#e0a13c',
    hairStyle: 'wild',
  },
  rime: {
    vest: '#f2f6f8',
    boots: '#3c5268',
    coat: '#b9cad2',
    dark: '#5b7285',
    trousers: '#53677a',
    trim: '#f4f6f4',
    skin: '#efdcd2',
    hair: '#8fb4cf',
    eye: '#39b8ef',
    scarf: '#eef4f6',
    hairStyle: 'tail',
  },
  volt: {
    vest: '#d8cfe8',
    boots: '#231f38',
    build: { wide: 1.16, deep: 1.06 },
    coat: '#4c4377',
    dark: '#292544',
    trousers: '#3a3a55',
    trim: '#e9cf4e',
    skin: '#a8754f',
    hair: '#e2c544',
    eye: '#ffe23c',
    scarf: '#e9cf4e',
    hairStyle: 'wild',
  },
  marshal: {
    vest: '#2a1118',
    boots: '#1e0f14',
    cuff: '#f0c65a',
    build: { wide: 1.24, deep: 1.12 },
    coat: '#7a1f2c',
    dark: '#2a1118',
    trousers: '#33262b',
    trim: '#f0c65a',
    skin: '#c99a80',
    hair: '#2a1a1c',
    eye: '#ff4a6a',
    scarf: '#f0c65a',
    hairStyle: 'tail',
    size: 1.2,
    crown: true,
  },
  noctis: {
    vest: '#4a1026',
    boots: '#121018',
    cuff: '#4a1026',
    build: { wide: 1.14, deep: 1.05 },
    coat: '#2b2831',
    dark: '#17151d',
    trousers: '#2f2d37',
    trim: '#d9cfb4',
    skin: '#d9cdd0',
    hair: '#19161f',
    eye: '#ff2ad0',
    scarf: '#7a1634',
    hairStyle: 'tail',
  },
};

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
for (const l of Object.values(LOOKS)) {
  dye('metal', l.trim);
  dye('skin', l.skin);
  dye('hair', l.hair);
}
dye('leather', '#5b3a26', '#4a2f2b');
dye('metal', '#8d979d', '#6d777d', '#3b3644', '#3a3d40');

// A coat tail laid flat: a soldier's, with a broad stripe, three service chevrons and a sword worked in thread.
let tailcloth = null;
function tailOf(look) {
  if (tailcloth) return tailcloth;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = look.coat;
  g.fillRect(0, 0, 512, 512);
  const fold = g.createLinearGradient(0, 0, 0, 150);
  fold.addColorStop(0, look.dark);
  fold.addColorStop(1, look.coat);
  g.fillStyle = fold;
  g.fillRect(0, 0, 512, 150);
  // the weave of heavy wool
  g.globalAlpha = 0.07;
  g.fillStyle = '#000000';
  for (let y = 0; y < 512; y += 6) for (let x = (y / 6) % 2 ? 0 : 5; x < 512; x += 10) g.fillRect(x, y, 5, 3);
  g.globalAlpha = 1;
  const poly = (color, pts) => {
    g.fillStyle = color;
    g.beginPath();
    for (const [x, y] of pts) g.lineTo(x, y);
    g.fill();
  };
  // sword: blade, guard, grip, pommel
  poly(look.trim, [[244, 128], [256, 104], [268, 128], [266, 262], [246, 262]]); // prettier-ignore
  poly(look.dark, [[253, 132], [259, 132], [258, 246], [254, 246]]); // prettier-ignore
  poly(look.trim, [[206, 262], [306, 262], [300, 276], [212, 276]]); // prettier-ignore
  poly(look.trim, [[249, 276], [263, 276], [262, 312], [250, 312]]); // prettier-ignore
  g.beginPath();
  g.arc(256, 320, 12, 0, 7);
  g.fill();
  for (let i = 0; i < 3; i++) {
    const y = 352 + i * 34,
      at = (o) => [[60, y + 34 + o], [256, y + o], [452, y + 34 + o]]; // prettier-ignore
    poly(look.trim, [...at(0), ...at(17).reverse()]);
  }
  poly(look.scarf, [[0, 470], [512, 470], [512, 496], [0, 496]]); // prettier-ignore
  // a dark line and a gold one down each edge
  for (const [x, color, w] of [
    [0, '#16232c', 16],
    [512, '#16232c', 16],
    [17, look.trim, 7],
    [495, look.trim, 7],
  ]) {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 512);
    g.stroke();
  }
  tailcloth = new THREE.CanvasTexture(c);
  tailcloth.colorSpace = THREE.SRGBColorSpace;
  tailcloth.anisotropy = 8;
  return tailcloth;
}

// Shapes and painted faces are made once for each look and shared.
const wardrobe = new Map();
function partsOf(name, evil) {
  if (!wardrobe.has(name)) {
    const look = LOOKS[name],
      face = (shut) => new THREE.MeshBasicMaterial({ map: faceOf(look, { evil, shut }), transparent: true });
    wardrobe.set(name, {
      body: bodyOf(look, look.build),
      skull: skullOf(look),
      hair: hairOf(look),
      open: face(0),
      shut: face(1),
    });
  }
  return wardrobe.get(name);
}

// A strip of cloth or hair that trails behind in the wind.
function streamer(scene, color, n, length, width) {
  const pts = Array.from({ length: n }, () => V()),
    old = pts.map((p) => p.clone());
  const m = n * 2 - 1,
    fine = Array.from({ length: m }, () => V()),
    pos = new Float32Array(m * 6),
    idx = [];
  for (let i = 0; i < m - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, rimmed(cel(color, { side: THREE.DoubleSide })));
  const ends = new Float32Array(m * 8),
    own = new THREE.Color(color);
  for (let i = 0; i < m * 2; i++) ends.set([own.r * 0.56, own.g * 0.42, own.b * 0.5, 0], i * 4);
  geo.setAttribute('shade', new THREE.BufferAttribute(ends, 4));
  const lineGeo = new THREE.BufferGeometry(),
    linePos = new Float32Array(m * 6);
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
  lineGeo.setIndex(idx);
  const line = new THREE.Mesh(
    lineGeo,
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(0.16),
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 4,
      polygonOffsetUnits: 4,
    }),
  );
  mesh.frustumCulled = line.frustumCulled = false;
  scene.add(mesh, line);
  const seg = length / (n - 1),
    t = V(),
    side = V(),
    v = V();
  let fresh = true;
  return {
    mesh,
    line,
    // behind: the way the wearer's back faces. Cloth never blows across the head or up in front of it.
    simulate(anchor, wind, time, dt, behind, rise) {
      if (fresh || pts[0].distanceToSquared(anchor) > 100) {
        t.copy(wind).normalize();
        pts.forEach((p, i) => {
          p.copy(anchor).addScaledVector(t, i * seg);
          old[i].copy(p);
        });
        fresh = false;
      }
      pts[0].copy(anchor);
      for (let i = 1; i < n; i++) {
        const p = pts[i],
          o = old[i];
        v.copy(p).sub(o).multiplyScalar(0.9);
        o.copy(p);
        p.add(v).addScaledVector(wind, dt * 0.35);
        const f = time * 13 - i * 0.9;
        p.x += Math.sin(f) * 0.006 * i;
        p.y += Math.cos(f * 0.8) * 0.005 * i - dt * 1.5;
      }
      for (let k = 0; k < 3; k++)
        for (let i = 1; i < n; i++) {
          const p = pts[i],
            q = pts[i - 1];
          if (i > 1) {
            t.copy(q)
              .multiplyScalar(2)
              .sub(pts[i - 2]);
            p.lerp(t, 0.14);
          } // cloth resists a sharp fold
          const out = (p.x - anchor.x) * behind.x + (p.z - anchor.z) * behind.z,
            least = Math.min(0.17, i * 0.08);
          if (out < least) {
            p.x += behind.x * (least - out);
            p.z += behind.z * (least - out);
          }
          p.y = Math.min(p.y, anchor.y + rise * i * seg);
          t.copy(pts[i]).sub(pts[i - 1]);
          const l = t.length() || 1e-4;
          pts[i].copy(pts[i - 1]).addScaledVector(t, seg / l);
        }
    },
    draw(eye) {
      for (let i = 0; i < m; i++) {
        // a smooth curve through the points
        const g = i / 2,
          a = Math.floor(g),
          f = g - a,
          p0 = pts[Math.max(0, a - 1)],
          p1 = pts[a],
          p2 = pts[Math.min(n - 1, a + 1)],
          p3 = pts[Math.min(n - 1, a + 2)];
        if (f)
          fine[i]
            .set(0, 0, 0)
            .addScaledVector(p1, 0.5625)
            .addScaledVector(p2, 0.5625)
            .addScaledVector(p0, -0.0625)
            .addScaledVector(p3, -0.0625);
        else fine[i].copy(p1);
      }
      for (let i = 0; i < m; i++) {
        t.copy(fine[Math.min(m - 1, i + 1)]).sub(fine[Math.max(0, i - 1)]);
        side.copy(eye).sub(fine[i]).cross(t).normalize();
        const k = i / (m - 1),
          w = width * (0.62 + Math.sin(k * 2.6) * 0.42),
          far = eye.distanceTo(fine[i]) * 0.002 + 0.008,
          p = fine[i];
        for (const [arr, ww] of [
          [pos, w],
          [linePos, w + far],
        ])
          arr.set(
            [
              p.x + side.x * ww,
              p.y + side.y * ww,
              p.z + side.z * ww,
              p.x - side.x * ww,
              p.y - side.y * ww,
              p.z - side.z * ww,
            ],
            i * 6,
          );
      }
      geo.attributes.position.needsUpdate = lineGeo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
    },
    reset() {
      fresh = true;
    },
    dispose() {
      mesh.removeFromParent();
      line.removeFromParent();
      geo.dispose();
      lineGeo.dispose();
    },
  };
}

const LEAN = [
  ['ux', 'x'],
  ['uy', 'y'],
  ['uz', 'z'],
];

export function createMage(scene, lookName, team) {
  const look = LOOKS[lookName],
    evil = team !== 0,
    magic = TEAM[team];
  const root = new THREE.Group(),
    body = new THREE.Group(),
    flash = [];
  scene.add(root);
  root.add(body);
  root.scale.setScalar(look.size ?? 1);
  const skin = rimmed(cel('#ffffff', { vertexColors: true }));
  flash.push(skin);
  // Painted shapes joined together and inked as a whole.
  const joint = (bits, parent) => inked(part(bits), skin, parent);
  const ringOf = (radius, tube, sx = 1, sz = 1) =>
    new THREE.TorusGeometry(radius, tube, 6, 26).rotateX(Math.PI / 2).scale(sx, 1, sz);
  const tubeOf = (pts, radius) =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), 12, radius, 5);
  const leather = '#5b3a26';

  // The joints, and one skin over all of them from the neck down.
  const group = (parent, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const chest = group(body, 0, CHEST);
  const made = partsOf(lookName, evil);
  const legs = [-1, 1].map((s) => {
    const hip = group(body, s * HIP.x, HIP.y),
      knee = group(hip, 0, -THIGH),
      foot = group(knee, 0, -SHIN);
    return { s, hip, knee, foot, jet: group(foot, 0, -0.07, -0.03) };
  });
  const arms = [-1, 1].map((s) => ({
    s,
    shoulder: V(s * SHOULDER.x, SHOULDER.y - CHEST, SHOULDER.z),
    pole: POLE(s),
    upper: group(root),
    fore: group(root),
    hand: group(root),
  }));
  const joints = { body, chest };
  ['L', 'R'].forEach((n, i) => {
    for (const k of ['hip', 'knee', 'foot']) joints[k + n] = legs[i][k];
    for (const k of ['upper', 'fore', 'hand']) joints[k + n] = arms[i][k];
  });
  const skeleton = new THREE.Skeleton(
    BONES.map((n) => joints[n]),
    BONES.map((n) => restOf(n).invert()),
  );
  for (const mat of [skin, ink]) {
    const m = new THREE.SkinnedMesh(made.body, mat);
    m.bind(skeleton, new THREE.Matrix4());
    m.frustumCulled = false;
    root.add(m);
  }

  // What the others carry on chest and shoulders, drawn up at an older size and fitted to the body here.
  const { wide = 1, deep = 1 } = look.build ?? {};
  const gear = group(chest, 0, 0.005);
  gear.scale.set(0.66 * wide, 0.82, 0.66 * deep);
  const torso = [];
  const cap2 = (q, color, k = 1) => [
    put(
      new THREE.SphereGeometry(0.118 * k, 16, 9, 0, Math.PI * 2, 0, 1.75).scale(1.05, 0.85, 1.12),
      q * 0.262,
      0.475,
      0,
      0,
      0,
      -q * 0.42,
    ),
    color,
  ];
  const rimOf = (q, k = 1) => [
    put(ringOf(0.121 * k, 0.013, 1.04, 1.1), q * 0.254, 0.46, 0, 0, 0, -q * 0.42),
    look.trim,
  ];
  if (lookName === 'cinder') {
    torso.push(cap2(1, look.dark, 1.1), rimOf(1, 1.1), [
      tubeOf(
        [
          [0.2, 0.5, 0.07],
          [0.05, 0.32, 0.195],
          [-0.13, 0.1, 0.17],
          [-0.2, -0.02, 0.07],
        ],
        0.024,
      ),
      leather,
    ]);
    for (let i = 0; i < 5; i++)
      torso.push([
        put(
          new THREE.CapsuleGeometry(0.015, 0.045, 3, 7),
          0.125 - i * 0.055,
          0.42 - i * 0.068,
          0.198 - Math.abs(i - 1.5) * 0.006,
          0,
          0,
          0.75,
        ),
        look.trim,
      ]);
  }
  if (lookName === 'rime')
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * Math.PI * 2;
      torso.push([
        put(
          new THREE.IcosahedronGeometry(0.066 + (i % 3) * 0.008, 1),
          Math.sin(a) * 0.2,
          0.505 + Math.cos(a) * -0.012,
          Math.cos(a) * 0.158,
        ),
        look.trim,
      ]);
    }
  if (lookName === 'volt')
    for (const q of [-1, 1])
      torso.push(
        cap2(q, look.dark),
        rimOf(q),
        ...[0, 1, 2].map((i) => [
          put(ringOf(0.034 - i * 0.006, 0.01), q * (0.29 + i * 0.016), 0.585 + i * 0.034, 0, 0, 0, -q * 0.42),
          look.trim,
        ]),
        [put(new THREE.ConeGeometry(0.016, 0.16, 7), q * 0.31, 0.65, 0, 0, 0, -q * 0.42), '#3a3d40'],
      );
  if (lookName === 'noctis')
    for (const q of [-1, 1]) {
      torso.push(cap2(q, '#3b3644', 1.18), rimOf(q, 1.18));
      for (let i = 0; i < 3; i++)
        torso.push([
          put(
            new THREE.ConeGeometry(0.03, 0.2 - i * 0.03, 6),
            q * (0.3 + i * 0.035),
            0.6 - i * 0.045,
            -0.03 + i * 0.035,
            0,
            0,
            -q * (0.45 + i * 0.35),
          ),
          look.trim,
        ]);
    }
  if (lookName === 'player')
    // steel on the shoulder that faces the enemy
    joint(
      [
        cap2(-1, '#8d979d', 1.06),
        rimOf(-1, 1.06),
        [
          put(
            new THREE.SphereGeometry(0.136, 16, 6, 0, 6.2832, 1.05, 0.6).scale(1.05, 0.95, 1.12),
            -0.275,
            0.44,
            0,
            0,
            0,
            0.5,
          ),
          '#6d777d',
        ],
      ],
      gear,
    );
  if (lookName !== 'player') {
    // A caged core and two flasks: what keeps them in the air.
    torso.push(
      [put(new THREE.SphereGeometry(0.15, 18, 12).scale(0.85, 1.05, 0.5), 0, 0.29, -0.2), look.dark],
      [put(new THREE.TorusGeometry(0.088, 0.016, 6, 22), 0, 0.3, -0.272), look.trim],
      ...[-1, 1].flatMap((q) => [
        [put(new THREE.CapsuleGeometry(0.056, 0.2, 5, 12), q * 0.135, 0.28, -0.235, 0, 0, q * 0.1), look.dark],
        [put(ringOf(0.057, 0.011), q * 0.143, 0.35, -0.235, 0, 0, q * 0.1), look.trim],
        [put(ringOf(0.057, 0.011), q * 0.127, 0.2, -0.235, 0, 0, q * 0.1), look.trim],
      ]),
    );
    joint(torso, gear);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 10).scale(1, 1, 0.6), glow(magic.glow, 1.4));
    orb.position.set(0, 0.3, -0.27);
    gear.add(orb);
  }
  const [, gy, gz] = torsoAt(0, 1.43, 0.02);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.024).scale(0.75, 1.15, 0.5), glow(magic.glow, 1.4));
  gem.position.set(0, gy - CHEST, gz);
  chest.add(gem);
  // The scarf's wrap: two loose turns and the knot its tails hang from.
  joint(
    [
      [ringOf(0.076, 0.036, 1.08, 1), look.scarf],
      [put(ringOf(0.066, 0.031, 1.1, 1), 0, 0.034, 0.003, 0.16, 0, 0.1), look.scarf],
      [put(new THREE.SphereGeometry(0.034, 10, 8).scale(1.2, 0.9, 0.8), 0, 0.004, -0.092), look.scarf],
    ],
    chest,
  ).position.y = 0.455;

  // Coat skirts are cloth: open at the front, dragged back and set flapping by the air.
  const cloth = (panels, half, r0, y0, len, flare, parent, tint) => {
    // Doubled rows and columns give the hem and the inked edge a hard line.
    const us = [-1, -0.93, -0.93, -0.35, 0.35, 0.93, 0.93, 1],
      U = us.length,
      vs = [0, 0.14, 0.3, 0.46, 0.62, 0.78, 0.92, 0.92, 0.982, 0.982, 1],
      rest = [],
      col = [],
      idx = [],
      main = new THREE.Color(tint),
      trim = new THREE.Color(look.trim),
      line = new THREE.Color('#141512');
    for (let k = 0; k < panels; k++) {
      const mid = Math.PI + (k - (panels - 1) / 2) * half * 2,
        base = rest.length / 4;
      vs.forEach((v, row) => {
        us.forEach((u, i) => {
          rest.push(mid + u * half * 1.06, v, u, k);
          const c = i < 2 || i > 5 || row > 8 ? line : row > 6 ? trim : main;
          col.push(c.r, c.g, c.b);
        });
      });
      for (let row = 0; row < vs.length - 1; row++)
        if (row !== 6 && row !== 8)
          for (let i = 0; i < U - 1; i++)
            if (i !== 1 && i !== 5) {
              const a = base + row * U + i;
              idx.push(a, a + U, a + 1, a + 1, a + U, a + U + 1);
            }
    }
    const n = rest.length / 4,
      pos = new Float32Array(n * 3),
      geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
    geo.setIndex(idx);
    tone(geo, 'cloth');
    const mat = rimmed(cel('#ffffff', { vertexColors: true, side: THREE.DoubleSide }));
    flash.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    parent.add(mesh);
    mesh.frustumCulled = false;
    return (t, s, drag, sway) => {
      for (let i = 0; i < n; i++) {
        const a = rest[i * 4],
          v = rest[i * 4 + 1],
          u = rest[i * 4 + 2],
          k = rest[i * 4 + 3],
          bow = v * v,
          wave = Math.sin(t * (6 + s * 7) - v * 4.2 + k * 1.9 + u * 0.7) * (0.018 + s * 0.05) * v;
        const rr = r0 + flare * v + 0.018 * (1 - u * u) * v + wave;
        pos[i * 3] = Math.sin(a) * rr + sway * bow;
        pos[i * 3 + 1] = y0 - len * v * (1 - drag * 0.22 * v);
        pos[i * 3 + 2] = Math.cos(a) * rr * 0.7 - drag * bow * len * 0.62;
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
    };
  };
  // Her coat falls in two long tails, with service stripes above the hem.
  const tails = () => {
    const nu = 9,
      nv = 14,
      rest = [],
      uv = [],
      idx = [];
    for (const s of [-1, 1])
      for (let j = 0; j <= nv; j++)
        for (let i = 0; i <= nu; i++) {
          const u = i / nu,
            v = j / nv,
            long = 0.66 - 0.3 * Math.abs(u - 0.5) ** 1.3,
            o = rest.length / 4;
          rest.push(Math.PI + s * (0.03 + u * 1.12), v, long, s);
          uv.push(s > 0 ? u : 1 - u, 1 - (v * long) / 0.66);
          if (i < nu && j < nv) idx.push(o, o + 1, o + nu + 1, o + 1, o + nu + 2, o + nu + 1);
        }
    const n = rest.length / 4,
      pos = new Float32Array(n * 3),
      geo = new THREE.BufferGeometry(),
      shade = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) shade.set([0.48, 0.52, 0.72, 0], i * 4);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('shade', new THREE.BufferAttribute(shade, 4));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const mat = rimmed(cel('#ffffff', { map: tailOf(look), side: THREE.DoubleSide }));
    flash.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    body.add(mesh);
    return (t, s, drag, sway) => {
      for (let i = 0; i < n; i++) {
        const a = rest[i * 4],
          v = rest[i * 4 + 1],
          long = rest[i * 4 + 2],
          half = rest[i * 4 + 3],
          [x, , z] = torsoAt(a, 1.09 - Math.min(0.1, v * 0.3), 0.022 + 0.03 * Math.min(1, v * 3)),
          wave = Math.sin(t * (5 + s * 7) - v * 4 + half * 1.3 + a * 2) * (0.012 + s * 0.045) * v,
          out = 1 + v * 0.55 + wave;
        pos[i * 3] = x * out + sway * v * v + half * v * 0.02;
        pos[i * 3 + 1] = 0.09 - long * v * (1 - drag * 0.25 * v);
        pos[i * 3 + 2] = z * out - drag * v * v * long * 0.75 - wave * 0.4;
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
    };
  };
  const long = { cinder: 0.42, rime: 0.72, volt: 0.46, noctis: 0.68, marshal: 0.64 }[lookName];
  const robe = lookName === 'moonvale' ? scholarRobe(body, look) : null;
  if (robe) flash.push(robe.material);
  const cloths = [robe ? robe.move : long ? cloth(5, 0.47, 0.19, 0.06, long, 0.12, body, look.coat) : tails()];
  if (lookName === 'verdant') cloths.push(cloth(5, 0.46, 0.17, 0.43, 0.94, 0.23, chest, look.dark));
  if (lookName === 'noctis') cloths.push(cloth(3, 0.42, 0.17, 0.43, 0.98, 0.17, chest, '#4a1026'));

  // The head turns on the top of the neck.
  const head = group(chest, 0, NECK - CHEST);
  const costumeMotion = dressHead(lookName, head, joint, look);
  const { still, swing } = made.hair;
  inked(made.skull.solid, skin, head);
  const mask = new THREE.Mesh(made.skull.mask, made.open);
  mask.renderOrder = 1;
  head.add(mask);
  const hairMat = rimmed(cel('#ffffff', { vertexColors: true, side: THREE.DoubleSide }));
  flash.push(hairMat);
  inked(still, hairMat, head);
  const backLocks = swing.map(({ root: at, geo }, i) => {
    const g = group(head, at.x, at.y, at.z);
    g.rotation.order = 'YXZ';
    g.userData.way = SWING[i].a + Math.PI;
    inked(geo, hairMat, g);
    return g;
  });
  if (lookName === 'player') {
    // A thrusting dagger for a hairpin, and a ring on the long lock.
    const pin = joint(
      [
        [put(new THREE.ConeGeometry(0.011, 0.26, 4).rotateX(Math.PI), 0, -0.07, 0), '#aeb6bb'],
        [put(new THREE.CapsuleGeometry(0.007, 0.07, 3, 8).rotateZ(Math.PI / 2), 0, 0.066, 0), look.trim],
        [put(new THREE.CylinderGeometry(0.0085, 0.0085, 0.075, 8), 0, 0.105, 0), '#4a2f22'],
        [put(new THREE.SphereGeometry(0.015, 10, 8), 0, 0.15, 0), look.trim],
      ],
      head,
    );
    pin.position.set(0.055, 0.26, -0.165);
    pin.rotation.set(-0.3, 0, -0.85);
    joint([[put(ringOf(0.03, 0.007, 1, 0.6), -0.148, -0.03, 0.03, 0, 0.9, 0), look.trim]], head);
  }
  const top = group(head, 0, MID - NECK, -0.02);
  top.scale.setScalar(0.72); // hats and goggles
  if (lookName === 'cinder' || lookName === 'volt') {
    // flight goggles pushed up on the brow
    joint(
      [[put(new THREE.TorusGeometry(0.25, 0.018, 5, 28).rotateX(Math.PI / 2 - 0.16), 0, 0.075, -0.02), look.dark]],
      top,
    );
    for (const s of [-1, 1]) {
      const g = joint(
        [
          [new THREE.CylinderGeometry(0.064, 0.072, 0.05, 18).rotateX(Math.PI / 2 - 0.35), look.trim],
          [
            put(new THREE.CylinderGeometry(0.048, 0.048, 0.012, 16).rotateX(Math.PI / 2 - 0.35), 0, 0.01, 0.026),
            '#26343a',
          ],
          [put(new THREE.SphereGeometry(0.012, 6, 5), -0.018, 0.03, 0.03), '#f4f7ee'],
        ],
        top,
      );
      g.position.set(s * 0.085, 0.135, 0.212);
    }
  }
  let halo = null;
  if (lookName === 'noctis') {
    halo = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.014, 6, 48), glow(magic.glow, 1.5));
    halo.position.set(0, 0.12, -0.3);
    top.add(halo);
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.035).scale(0.5, 2.6, 0.5), halo.material),
        a = (i / 6) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0);
      s.rotation.z = a - Math.PI / 2;
      halo.add(s);
    }
  }

  // Rifle points along +z of `gun`; hands follow it with two-bone arms.
  const gun = new THREE.Group();
  root.add(gun);
  gun.scale.setScalar(0.84);
  const held = createArms(gun, skin, look.trim, magic.glow);
  held.show('rifle');
  // The blade of light: only there while striking.
  const saber = new THREE.Group();
  saber.position.z = 0.9;
  saber.visible = false;
  gun.add(saber);
  const edgeGeo = new THREE.ConeGeometry(0.075, 1.75, 6).rotateX(Math.PI / 2).translate(0, 0, 0.88);
  const saberHull = new THREE.Mesh(edgeGeo, glow(magic.glow, 1.1)),
    saberCore = new THREE.Mesh(edgeGeo, glow('#ffffff', 1.2));
  saberCore.scale.set(0.5, 0.5, 1.02);
  saberHull.material.side = THREE.BackSide;
  saberHull.scale.set(1.5, 1.5, 1.05);
  saber.add(saberHull, saberCore);
  const own = new THREE.Color(magic.glow),
    tints = {
      fire: new THREE.Color(COLORS.fire),
      frost: new THREE.Color(COLORS.frost),
      storm: new THREE.Color(COLORS.storm),
    };
  const { muzzle } = held;

  if (look.crown) {
    // a commander is known at a glance: crown, great shoulders, a long cape and a standard at the back
    const gold = look.trim,
      points = Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * 6.283,
          h = i === 0 ? 0.2 : 0.13;
        return [
          [
            put(new THREE.ConeGeometry(0.03, h, 5), Math.sin(a) * 0.155, 0.235 + h / 2, Math.cos(a) * 0.155 - 0.01),
            gold,
          ],
          [put(new THREE.OctahedronGeometry(0.018), Math.sin(a) * 0.168, 0.235, Math.cos(a) * 0.168 - 0.01), '#e23a5a'],
        ];
      }).flat();
    joint(
      [
        [new THREE.CylinderGeometry(0.168, 0.158, 0.05, 24, 1, true).translate(0, 0.225, -0.01), gold],
        [new THREE.TorusGeometry(0.166, 0.012, 6, 28).rotateX(Math.PI / 2).translate(0, 0.25, -0.01), gold],
        [new THREE.TorusGeometry(0.158, 0.012, 6, 28).rotateX(Math.PI / 2).translate(0, 0.2, -0.01), gold],
        ...points,
      ],
      top,
    );
    joint(
      [-1, 1].flatMap((s) => [
        [
          put(
            new THREE.SphereGeometry(0.13, 16, 8, 0, 6.29, 0, 1.7).scale(1.25, 0.8, 1.15),
            s * 0.27,
            0.45,
            0,
            0,
            0,
            -s * 0.4,
          ),
          gold,
        ],
        [
          put(
            new THREE.SphereGeometry(0.155, 16, 6, 0, 6.29, 0.9, 0.75).scale(1.25, 0.9, 1.15),
            s * 0.27,
            0.43,
            0,
            0,
            0,
            -s * 0.4,
          ),
          look.dark,
        ],
        [put(new THREE.ConeGeometry(0.028, 0.14, 6), s * 0.36, 0.56, 0, 0, 0, -s * 0.55), gold],
      ]),
      gear,
    );
    const cape = new THREE.Group();
    cape.position.set(0, 0.5, -0.13);
    gear.add(cape);
    const g = new THREE.CylinderGeometry(0.24, 0.46, 1.15, 22, 6, true, Math.PI - 1.1, 2.2).translate(0, -0.575, 0.12),
      cp = g.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const k = -cp.getY(i) / 1.15,
        f = Math.sin(Math.atan2(cp.getX(i), -cp.getZ(i)) * 11) * 0.03 * k;
      cp.setZ(i, cp.getZ(i) + f - k * 0.05);
      if (k > 0.95) cp.setY(i, cp.getY(i) + Math.sin(cp.getX(i) * 40) * 0.03);
    }
    g.computeVertexNormals();
    const lining = g.clone(),
      li = lining.index.array;
    for (let i = 0; i < li.length; i += 3) [li[i], li[i + 1]] = [li[i + 1], li[i]];
    lining.translate(0, 0, 0.012);
    lining.computeVertexNormals();
    joint(
      [
        [g, look.coat],
        [lining, '#e0b04e'],
      ],
      cape,
    );
    cloths.push((t, s, drag, sway) => {
      cape.rotation.set(0.1 + drag * 0.9 + Math.sin(t * 5) * (0.02 + s * 0.05), 0, sway * 0.8);
    });
    const cloth = new THREE.PlaneGeometry(0.34, 0.62, 4, 8).translate(0, -0.31, 0),
      back2 = cloth.clone().rotateY(Math.PI),
      tail = (q) => {
        const p = q.attributes.position;
        for (let i = 0; i < p.count; i++)
          if (p.getY(i) < -0.6) p.setY(i, p.getY(i) + 0.13 - Math.abs(p.getX(i)) * 0.75);
        return q;
      };
    joint(
      [
        [new THREE.CylinderGeometry(0.013, 0.013, 1.35, 7).translate(0, 0.45, -0.24), '#5a4434'],
        [put(new THREE.OctahedronGeometry(0.05).scale(0.7, 1.7, 0.4), 0, 1.19, -0.24), gold],
        [new THREE.CylinderGeometry(0.011, 0.011, 0.42, 6).rotateZ(Math.PI / 2).translate(0, 1.06, -0.24), gold],
      ],
      chest,
    );
    const flag = new THREE.Group();
    flag.position.set(0, 1.05, -0.25);
    chest.add(flag);
    joint(
      [
        [tail(cloth), look.coat],
        [tail(back2), look.coat],
        [put(new THREE.OctahedronGeometry(0.085).scale(0.8, 1.3, 0.15), 0, -0.26, 0), gold],
      ],
      flag,
    );
    cloths.push((t, s, drag) => {
      flag.rotation.set(drag * 1.1 + Math.sin(t * 6) * 0.08, 0, Math.sin(t * 4.2) * 0.05);
    });
  }
  const shell = createShell(root, magic.glow),
    carried = createGear(chest, root, skin, lookName, look, magic.glow);

  const back = V(0, 0, -1),
    scarfs = [streamer(scene, look.scarf, 11, 1.1, 0.058), streamer(scene, look.scarf, 9, 0.75, 0.05)];
  if (look.hairStyle === 'tail') scarfs.push(streamer(scene, look.hair, 11, 0.9, 0.055));

  // --- posing -------------------------------------------------------------
  const spring = { ux: 0, uy: 0, uz: 0 }, // how fast the lean is changing
    limbs = Array.from({ length: 6 }, () => 0), // where the legs were, so one move melts into the next
    gunAt = new THREE.Quaternion(0, 0, 0, 0),
    gunWant = new THREE.Quaternion(),
    drift = V(), // change of speed, which everything loose trails behind
    oldSpeed = V();
  const outline = outliner(root);
  // Cloth is worked out every frame up close, now and then from further off, and hardly ever from across the sky.
  let beats = Math.floor(Math.random() * 30);
  const beat = (far) => beats++ % (far < 40 ? 1 : far < 90 ? 3 : 30) === 0;
  const pose = { ux: 0, uy: 1, uz: 0, aim: 0, recoil: 0, hit: 0, brace: 0, sprint: 0 };
  let turnHips = 0,
    squat = 0,
    stride = 0,
    footfall = false,
    foot = 0,
    sway = 0,
    yaw = null,
    phase = Math.random() * 9,
    fallSpin = 0,
    blink = 0,
    lids = 1 + Math.random() * 3, // until the next blink
    spinLag = 0,
    turnRate = 0;
  const flinch = V();
  const axis = V(),
    turnQ = new THREE.Quaternion(),
    ease = (x) => x * x * (3 - 2 * x);
  const a = V(),
    b = V(),
    c = V(),
    d = V(),
    q = new THREE.Quaternion(),
    look2 = new THREE.Quaternion(),
    gaze = new THREE.Euler(),
    wind = V(),
    anchor = V(),
    tip = V(),
    jetOut = [V(), V()];

  const hinge = V(),
    across = V(),
    basis = new THREE.Matrix4();
  // Sets one length of an arm from a point along a direction, hinged square to the plane the elbow bends in.
  const aimBone = (bone, from, dir) => {
    bone.position.copy(from);
    bone.quaternion.setFromRotationMatrix(basis.makeBasis(hinge, dir, across.crossVectors(hinge, dir)));
  };
  function reach(arm, target) {
    a.copy(arm.shoulder);
    chest.localToWorld(a);
    root.worldToLocal(a);
    const L = ARM_LENGTH;
    d.copy(target).sub(a);
    const far = Math.min(d.length(), L * 1.985);
    d.normalize();
    hinge.crossVectors(d, arm.pole).normalize();
    const bend = Math.sqrt(Math.max(0, 1 - (far / (2 * L)) ** 2));
    // out: square to the arm, on the side the elbow points
    b.crossVectors(hinge, d);
    c.copy(d)
      .multiplyScalar(far / (2 * L))
      .addScaledVector(b, bend);
    aimBone(arm.upper, a, c);
    a.addScaledVector(c, L);
    c.copy(d)
      .multiplyScalar(far / (2 * L))
      .addScaledVector(b, -bend);
    aimBone(arm.fore, a, c);
    arm.hand.position.copy(a).addScaledVector(c, L);
    arm.hand.quaternion.copy(gun.quaternion);
  }

  // --- On foot: a planted foot stays where it came down and the body passes over it; then it is picked up and carried forward.
  const step = { x: 0, z: 1, cycle: 2, reach: 0.4 }, // which way, how much ground one cycle covers, how far a foot goes fore and aft
    upright = new THREE.Quaternion();
  function walk(l, i, m, pace, sy, cy) {
    const at = (stride / (Math.PI * 2) + i * 0.5) % 1,
      share = (step.reach * 2) / step.cycle, // of the cycle, how long a foot is down
      moving = Math.min(1, pace * 2.5);
    let along, lift, pitch;
    if (at < share) {
      along = step.reach * (1 - (2 * at) / share);
      lift = 0;
      pitch = at < share * 0.25 ? -0.22 * (1 - at / (share * 0.25)) : Math.max(0, at / share - 0.62) * 1.5;
    } else {
      // carried forward: heel up behind first, then the knee comes through
      const t = (at - share) / (1 - share),
        k = t * t * (3 - 2 * t);
      along = -step.reach * 1.08 + step.reach * 2.08 * k + Math.sin(t * Math.PI * 2) * -0.06 * pace;
      lift = Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.8 * (0.1 + 0.34 * pace) * (1 - t * 0.25);
      pitch = 0.57 * (1 - t) ** 2 + 0.9 * pace * Math.sin(Math.min(1, t * 1.6) * Math.PI) * (1 - t) - 0.22 * t * t;
    }
    // Standing, the feet are apart and one is a little ahead.
    const ready = 0.1 * (i ? -1 : 1) + 0.02,
      cross = Math.cos(turnHips),
      slip = Math.sin(turnHips),
      wide = l.s * (0.1 - 0.03 * pace);
    a.set(step.x * along * moving + wide * cross, 0, step.z * along * moving - wide * slip);
    a.x += ready * slip * (1 - moving);
    a.z += ready * cross * (1 - moving);
    // the ground under that foot, which may be higher or lower than under the hips
    const size = root.scale.x,
      fx = m.x + (a.x * cy + a.z * sy) * size,
      fz = m.z + (-a.x * sy + a.z * cy) * size,
      rise = clamp((groundAt(fx, fz) - (root.position.y - STAND)) / size, -0.22, 0.3);
    a.y = -1 + 0.09 + rise * foot + lift * moving;
    // heel or toe pivots on the sole, so the ankle rises with it
    a.y += Math.max(0, pitch) * 0.1 * moving;
    a.sub(body.position).applyQuaternion(upright.copy(body.quaternion).invert());
    a.sub(l.hip.position);
    const far = clamp(a.length(), 0.3, (THIGH + SHIN) * 0.995);
    a.normalize();
    const bend = Math.PI - Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - far * far) / (2 * THIGH * SHIN), -1, 1)),
      back = Math.acos(clamp((THIGH * THIGH + far * far - SHIN * SHIN) / (2 * THIGH * far), -1, 1)),
      hip = Math.atan2(-a.z, -a.y) - back;
    l.hip.rotation.x += (hip - l.hip.rotation.x) * foot;
    l.hip.rotation.z += (Math.asin(clamp(a.x, -0.9, 0.9)) - l.hip.rotation.z) * foot;
    l.knee.rotation.x += (bend - l.knee.rotation.x) * foot;
    const tilt = Math.asin(clamp(pose.uz, -1, 1)) - pose.brace * 0.3 - pose.recoil * 0.18;
    l.foot.rotation.x += (clamp(pitch * moving - hip - bend - tilt, -0.7, 0.9) - l.foot.rotation.x) * foot;
  }

  return {
    root,
    team,
    look,
    lookName,
    muzzle: () => muzzle.getWorldPosition(tip),
    jets: () => legs.map((l, i) => l.jet.getWorldPosition(jetOut[i])),
    // Struck: a white blink and a jolt away from where it came from.
    hit(heavy, from) {
      pose.hit = heavy ? 1 : 0.6;
      blink = heavy ? 1 : 0.8;
      if (from) flinch.copy(from);
    },
    // Struck on the ward: the shell dents, rings and wears.
    ward(from, power) {
      shell.struck(from, power);
      flinch.copy(from);
      pose.hit = Math.max(pose.hit, power * 0.35);
    },
    raise: () => shell.raise(),
    land(hard) {
      squat = Math.min(1, 0.35 + hard / 45);
    },
    stepped() {
      const f = footfall;
      footfall = false;
      return f;
    },
    recoil(big) {
      pose.recoil = big ? 1 : 0.6;
    },
    update(m, x, y, z, time, dt, eye, still = false) {
      root.position.set(x, y, z);
      const far = eye ? eye.distanceTo(root.position) : 0;
      outline(far);
      const aimYaw = Math.atan2(m.ax, m.az);
      if (yaw === null) yaw = aimYaw;
      const turned = Math.atan2(Math.sin(aimYaw - yaw), Math.cos(aimYaw - yaw)) * (1 - Math.exp(-14 * dt));
      yaw += turned;
      if (dt) {
        // The hips come round after the shoulders, and a hard turn banks the whole body.
        turnRate += (Math.max(-1, Math.min(1, turned / dt / 6)) - turnRate) * (1 - Math.exp(-9 * dt));
        spinLag += turned * 0.9;
        spinLag *= Math.exp(-9 * dt);
        drift.lerp(
          a
            .set(m.vx - oldSpeed.x, m.vy - oldSpeed.y, m.vz - oldSpeed.z)
            .multiplyScalar(1 / (dt * 260))
            .clampLength(0, 1),
          1 - Math.exp(-8 * dt),
        );
        oldSpeed.set(m.vx, m.vy, m.vz);
      }
      phase += dt;
      const sy = Math.sin(yaw),
        cy = Math.cos(yaw);
      const fwd = (m.vx * sy + m.vz * cy) / MAX_SPEED,
        side = (m.vx * cy - m.vz * sy) / MAX_SPEED,
        rise = m.vy / MAX_SPEED;
      const k = 1 - Math.exp(-15 * dt),
        dashing = m.dashT > 0,
        busy = m.casting || m.beam;
      const speed = Math.min(1.3, Math.hypot(fwd, side, rise)),
        go = Math.min(1, speed) * (busy ? 0.6 : 1);
      // The head leads and the legs trail along the line of flight: level, climbing or diving head first.
      a.set(side, rise, fwd * (fwd < 0 ? 0.45 : 1) + Math.max(0, -rise) * 0.45).multiplyScalar(
        (1.35 * go) / Math.max(0.2, speed),
      );
      a.y += 1 - go * 0.8;
      a.z += 0.1;
      if (foot > 0.01) a.lerp(b.set(side * 0.16, 1, fwd * 0.42), foot);
      a.normalize();
      // Sprung rather than eased: the body swings a touch past its new line and comes back to it.
      for (const [u, c] of LEAN) {
        const step = Math.min(dt, 1 / 30);
        spring[u] += ((a[c] - pose[u]) * 210 - spring[u] * 21) * step;
        pose[u] += spring[u] * step;
      }
      pose.sprint += ((dashing ? 1 : Math.min(1, Math.max(0, speed - 0.12) * 1.25)) - pose.sprint) * k;
      pose.brace += ((busy ? 1 : 0) - pose.brace) * k;
      pose.aim = Math.asin(Math.max(-1, Math.min(1, m.ay)));
      pose.recoil = Math.max(0, pose.recoil - dt * 5);
      pose.hit = Math.max(0, pose.hit - dt * 2.6);
      foot += ((m.ground && m.alive && !dashing && !(m.rollT > 0) ? 1 : 0) - foot) * (1 - Math.exp(-18 * dt));
      squat = Math.max(0, squat - dt * 2.6);
      const p = pose,
        t = phase,
        pace = Math.min(1, Math.hypot(fwd, side) * 1.7),
        was = Math.floor(stride / Math.PI);
      {
        // Longer strides the faster the run; the legs turn over at just the rate the ground goes by.
        const v = Math.hypot(m.vx, m.vz) / root.scale.x,
          flat = Math.hypot(fwd, side) || 1;
        step.cycle += (clamp(1 + v * 0.2, 1.1, 5.4) - step.cycle) * (1 - Math.exp(-6 * dt));
        step.reach = Math.min(0.5, step.cycle * 0.29);
        if (pace > 0.05) {
          const turn = 1 - Math.exp(-14 * dt);
          step.x += (side / flat - step.x) * turn;
          step.z += (fwd / flat - step.z) * turn;
        }
        stride += ((v * dt) / step.cycle) * Math.PI * 2;
      }
      if (m.ground && Math.floor(stride / Math.PI) !== was) footfall = true;
      // On the ground the hips face the way they run while the chest keeps facing the aim.
      let hips = pace > 0.08 ? Math.atan2(side, fwd) : 0;
      const backward = Math.abs(hips) > 1.75;
      if (backward) hips -= Math.sign(hips) * Math.PI;
      hips = Math.max(-1.1, Math.min(1.1, hips)) * foot;
      turnHips += (hips - turnHips) * k;

      root.rotation.set(0, yaw, 0);
      if (!m.alive) {
        fallSpin += dt * 5;
        root.rotation.set(fallSpin * 0.7, yaw, fallSpin);
      }
      const bob = still ? Math.sin(t * 1.6) * 0.05 : 0;
      body.position.y = bob;
      body.quaternion.setFromUnitVectors(UP, a.set(p.ux, p.uy, p.uz).normalize());
      body.rotateX(-p.brace * 0.3 - p.recoil * 0.18);
      if (p.hit > 0) {
        // thrown back along the line of the blow
        const fx = flinch.x * cy - flinch.z * sy,
          fz = flinch.x * sy + flinch.z * cy;
        body.quaternion.premultiply(
          turnQ.setFromAxisAngle(axis.set(-fz, 0, fx).normalize(), axis.lengthSq() ? p.hit * 0.75 : 0),
        );
        body.position.set(-fx * p.hit * 0.22, bob - flinch.y * p.hit * 0.22, -fz * p.hit * 0.22);
      } else body.position.set(0, bob, 0);
      const cyc = Math.sin(stride),
        sink =
          foot *
          (squat * 0.3 * Math.sin((Math.min(1, squat * 1.6) * Math.PI) / 2) +
            pace * (0.1 - 0.05 * Math.cos(stride * 2)) +
            0.02);
      body.position.y -= sink;
      // Bank into turns, corkscrew through a dash, tumble through a roll.
      const strike = m.strike?.phase === 'swing' ? m.strike : null,
        sw = strike ? Math.min(1, strike.t / strikeTime(strike)) : 0;
      if (m.alive && !still) {
        body.rotateY(-side * 0.55 * go * (1 - foot) + turnHips - Math.max(-0.7, Math.min(0.7, spinLag)) * 0.6);
        body.rotateZ(-turnRate * 0.3 * (0.35 + go * 0.65) * (1 - foot * 0.6));
        if (m.flingT > 0)
          body.quaternion.premultiply(turnQ.setFromAxisAngle(axis.set(1, 0, 0.35).normalize(), -m.flingT * 9)); // tumbling, out of control
        if (dashing) body.rotateY((1 - m.dashT / 0.24) * Math.PI * 2);
        if (m.rollT > 0) {
          const lx = m.rollX * cy - m.rollZ * sy,
            lz = m.rollX * sy + m.rollZ * cy;
          axis.set(lz, Math.abs(m.rollY) * 0.6, -lx).normalize();
          body.quaternion.premultiply(turnQ.setFromAxisAngle(axis, ease(1 - m.rollT / ROLL_TIME) * Math.PI * 2));
        }
        if (strike?.kind === 'rise')
          body.quaternion.premultiply(turnQ.setFromAxisAngle(axis.set(1, 0, 0), -ease(sw) * Math.PI * 2));
        if (strike?.kind === 'slam')
          body.quaternion.premultiply(turnQ.setFromAxisAngle(axis.set(1, 0, 0), ease(sw) * Math.PI * 2));
        if (strike?.kind === 'spin')
          body.quaternion.premultiply(turnQ.setFromAxisAngle(axis.set(0, 1, 0), ease(sw) * Math.PI * 4));
        if (m.stunT > 0) body.rotateZ(Math.sin(time * 22) * 0.22);
      }
      const jolt = Math.sin(Math.min(1, (1 - p.hit) * 1.7) * Math.PI) * (p.hit > 0 ? 0.3 : 0); // a blow runs up the back: hips, then chest, then head
      chest.rotation.set(
        -p.recoil * 0.2 - Math.max(0, p.uz) * 0.3 - jolt + Math.sin(t * 1.9) * 0.012,
        0.26 - turnHips - cyc * 0.16 * pace * foot + Math.max(-0.7, Math.min(0.7, spinLag)) * 0.6,
        0,
      );
      // Whatever the body does, the eyes stay on the target.
      q.copy(body.quaternion)
        .multiply(chest.quaternion)
        .invert()
        .multiply(look2.setFromEuler(gaze.set(-p.aim, 0, 0)));
      head.quaternion.identity().slerp(q, 0.72);
      if (jolt) head.rotateX(-jolt * 0.8);
      // One knee up when hovering or braced; legs stream straight back at speed.
      const s = p.sprint,
        tuck = 1 - s,
        kick = Math.sin(t * 7) * 0.06 * s;
      legs[0].hip.rotation.set(
        -0.85 * tuck - p.brace * 0.35 - p.recoil * 0.35 + 0.12 * s + kick - p.hit * 0.8,
        0,
        -0.05 - p.brace * 0.12,
      );
      legs[0].knee.rotation.x = 1.25 * tuck + 0.16 * s + p.brace * 0.25 + p.hit * 0.5;
      legs[1].hip.rotation.set(0.1 * tuck + 0.2 * s - kick - p.recoil * 0.2 - p.hit * 0.5, 0, 0.07 + p.brace * 0.16);
      legs[1].knee.rotation.x = 0.42 * tuck + 0.42 * s + p.hit * 0.4;
      // Loose legs: they swing behind every change of speed, and trail out of a turn.
      if (m.alive && foot < 0.9) {
        const pull = (drift.x * sy + drift.z * cy) * 0.75,
          lift = drift.y * 0.5,
          free = 1 - foot;
        legs.forEach((l, i) => {
          l.hip.rotation.x += (pull + lift * 0.6) * free * (i ? 1 : 0.7);
          l.hip.rotation.z += (turnRate * 0.35 + (drift.x * cy - drift.z * sy) * 0.4) * free;
          l.knee.rotation.x = Math.max(0.05, l.knee.rotation.x + Math.max(0, -lift - pull * 0.4) * free);
        });
        if (m.rollT > 0)
          for (const l of legs) {
            l.hip.rotation.x -= Math.sin((1 - m.rollT / ROLL_TIME) * Math.PI) * 1.3;
            l.knee.rotation.x += Math.sin((1 - m.rollT / ROLL_TIME) * Math.PI) * 1.5;
          }
        if (m.strike) {
          // a lunge: one knee driven through, the other leg long behind
          legs[0].hip.rotation.x -= 0.5;
          legs[1].hip.rotation.x += 0.55;
          legs[1].knee.rotation.x *= 0.5;
        }
      }
      for (const l of legs) l.foot.rotation.x = 0.5 + s * 0.75;
      // Whatever was asked for, the legs take a moment to get there. On the ground they answer at once: a foot that is down stays put.
      const melt = 1 - Math.exp(-17 * dt) * (1 - foot * foot);
      legs.forEach((l, i) => {
        if (foot > 0.01) walk(l, i, m, pace, sy, cy);
        for (const [n, r, c] of [
          [0, l.hip.rotation, 'x'],
          [1, l.hip.rotation, 'z'],
          [2, l.knee.rotation, 'x'],
        ])
          r[c] = limbs[i * 3 + n] += (r[c] - limbs[i * 3 + n]) * melt;
      });
      carried.update(m, time, dt, still ? 0.15 : s, side);
      const drag = 0.16 + s * 0.42 + p.recoil * 0.25;
      sway += (Math.max(-1, Math.min(1, -side)) * 0.16 - sway) * k;
      if (still || beat(far)) for (const c of cloths) c(t, s, drag, sway);
      costumeMotion(t, s);
      // Hair lifts with speed and arrives late after every turn.
      backLocks.forEach((l, i) => {
        l.rotation.x = s * 0.5 + Math.max(0, -rise) * 0.5 + Math.sin(t * 9 + i) * (0.015 + s * 0.07);
        l.rotation.y = 0;
        l.rotation.z = clamp(-spinLag * 0.5 - side * 0.15, -0.3, 0.3) + Math.sin(t * 2.1 + i * 2) * 0.02;
      });
      lids = m.alive ? lids - dt : 0;
      if (lids < -0.11) lids = Math.random() < 0.15 ? 0.16 : 2 + Math.random() * 3;
      mask.material = lids < 0 || p.hit > 0.55 || !m.alive ? made.shut : made.open;
      if (halo) halo.rotation.z = time * 0.6;

      // Rifle at the shoulder when shooting, slung low across the body at rest.
      const ready = still ? 0 : 1;
      body.updateWorldMatrix(true, true);
      a.set(0.1, 0.345, 0.15);
      chest.localToWorld(a);
      root.worldToLocal(a);
      if (!m.alive) gun.visible = false;
      gun.position.copy(a);
      if (ready) {
        gun.rotation.set(-p.aim - p.recoil * 0.28, 0, 0);
        gun.position.z -= p.recoil * 0.13;
      } else {
        gun.position.y -= 0.17;
        gun.position.x -= 0.02;
        gun.rotation.set(0.5, -0.95, 0.15);
      }
      saber.position.z = held.show(m.weapon).edge;
      saber.visible = !!m.strike && m.alive;
      if (m.strike) {
        const lit = m.runes.length === 1 ? tints[m.runes[0]] : own;
        saberHull.material.color.copy(lit);
        const w = ease(Math.min(1, sw * 1.6)),
          dir = m.strike.n % 2 ? -1 : 1;
        gun.position.z += 0.12;
        if (m.strike.kind === 'slash') gun.rotation.set(-p.aim + dir * (0.7 - w * 1.4), dir * (1.7 - w * 3.3), 0);
        else if (m.strike.kind === 'spin') gun.rotation.set(0, 1.2 + ease(sw) * Math.PI * 4, 0);
        else gun.rotation.set(m.strike.kind === 'rise' ? 1.3 - w * 3 : -2 + w * 3.2, 0.15, 0);
      }
      // Snappy with a blade, easy the rest of the time.
      gunWant.copy(gun.quaternion);
      if (!gunAt.lengthSq() || !dt) gunAt.copy(gunWant);
      else gunAt.slerp(gunWant, 1 - Math.exp(-(m.strike ? 48 : 20) * dt));
      gun.quaternion.copy(gunAt);
      gun.updateWorldMatrix(true, false);
      reach(arms[1], root.worldToLocal(gun.localToWorld(V(0, -0.05, 0.03))));
      reach(arms[0], root.worldToLocal(gun.localToWorld(V(0, -0.04, held.held.hand * 0.92))));

      blink = Math.max(0, blink - dt * 7);
      for (const mat of flash) mat.emissive.setScalar(blink * 0.85);
      shell.update(m, time, dt, still);

      back.set(-sy * 0.7 + cy, 0, -cy * 0.7 - sy).normalize(); // over one shoulder, clear of what is on the back
      wind
        .set(-m.vx, -m.vy, -m.vz)
        .multiplyScalar(0.12)
        .addScaledVector(back, 0.28)
        .add(V((m.wx ?? 0) * 0.7, 0, (m.wz ?? 0) * 0.7));
      chest.updateWorldMatrix(true, true);
      scarfs.forEach((f, i) => {
        anchor.set(i === 2 ? 0 : 0.055 + i * 0.02, i === 2 ? 0.8 : 0.47, i === 2 ? -0.17 : -0.07);
        chest.localToWorld(anchor);
        if (dt) f.simulate(anchor, wind, time + i, Math.min(dt, 1 / 30), back, 0.12 + Math.max(0, -m.vy) * 0.03);
        f.draw(eye);
      });
    },
    reset() {
      blink = spinLag = turnRate = 0;
      shell.reset();
      carried.reset();
      gunAt.w = 0;
      yaw = null;
      squat = foot = turnHips = 0;
      fallSpin = 0;
      Object.assign(pose, { ux: 0, uy: 1, uz: 0, recoil: 0, hit: 0, brace: 0, sprint: 0 });
      gun.visible = true;
      scarfs.forEach((f) => f.reset());
    },
    show(on) {
      present(root, scene, on);
      scarfs.forEach((f) => {
        f.mesh.visible = f.line.visible = on;
      });
    },
    dispose() {
      root.removeFromParent();
      scarfs.forEach((f) => f.dispose());
      root.traverse((o) => {
        if (o.isMesh && o.material !== ink && o !== mask) o.material.dispose();
      });
    },
  };
}
