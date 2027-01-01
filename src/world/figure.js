// A mage's body, built from measures. Every shape is a table of cuts: a height above the sole, then how far it reaches to the side,
// to the front and to the back. Clothes are laid over the same tables, so they fit. The player's were read off design/player-views.png.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { part, put, tone } from './look.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

// Measures between the cuts of a table, on a curve that never swings past them.
function curve(rows) {
  const x = rows.map((r) => r[0]),
    n = rows.length,
    slopes = rows[0].slice(1).map((_, c) => {
      const d = x.slice(1).map((v, i) => (rows[i + 1][c + 1] - rows[i][c + 1]) / (v - x[i]));
      return x.map((_, i) => {
        if (i === 0) return d[0];
        if (i === n - 1) return d[n - 2];
        return d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
      });
    });
  return (at) => {
    const v = clamp(at, x[0], x[n - 1]);
    let i = 0;
    while (i < n - 2 && v > x[i + 1]) i++;
    const h = x[i + 1] - x[i],
      t = (v - x[i]) / h,
      u = t * t * (3 - 2 * t);
    return slopes.map(
      (m, c) =>
        mix(rows[i][c + 1], rows[i + 1][c + 1], u) + h * (t * (1 - t) * (1 - t) * m[i] - t * t * (1 - t) * m[i + 1]),
    );
  };
}

// --- The measures ------------------------------------------------------------
//  height, half width, front, back
const TORSO = curve([
  [0.9, 0.118, 0.055, 0.075],
  [0.94, 0.15, 0.076, 0.098],
  [0.99, 0.162, 0.08, 0.104],
  [1.05, 0.146, 0.08, 0.094],
  [1.11, 0.121, 0.075, 0.077],
  [1.17, 0.108, 0.071, 0.07],
  [1.24, 0.116, 0.079, 0.078],
  [1.31, 0.135, 0.1, 0.087],
  [1.355, 0.142, 0.11, 0.091],
  [1.41, 0.147, 0.1, 0.094],
  [1.46, 0.15, 0.078, 0.091],
  [1.5, 0.138, 0.056, 0.078],
  [1.525, 0.104, 0.046, 0.064],
  [1.55, 0.062, 0.042, 0.052],
  [1.58, 0.044, 0.038, 0.043],
  [1.7, 0.04, 0.036, 0.04],
]);
//  height, how far from the middle, half width, front, back
const LEG = curve([
  [0.08, 0.052, 0.026, 0.034, 0.042],
  [0.13, 0.052, 0.024, 0.03, 0.05],
  [0.2, 0.054, 0.029, 0.034, 0.056],
  [0.31, 0.06, 0.039, 0.044, 0.079],
  [0.38, 0.063, 0.04, 0.05, 0.078],
  [0.45, 0.064, 0.037, 0.055, 0.056],
  [0.5, 0.065, 0.039, 0.061, 0.047],
  [0.56, 0.067, 0.043, 0.06, 0.054],
  [0.66, 0.073, 0.051, 0.068, 0.07],
  [0.78, 0.08, 0.062, 0.081, 0.09],
  [0.88, 0.084, 0.07, 0.084, 0.101],
  [0.95, 0.085, 0.068, 0.072, 0.09],
  [0.99, 0.085, 0.03, 0.03, 0.04],
]);
//  distance from the shoulder, half width, half depth
const ARM = curve([
  [-0.056, 0.004, 0.004],
  [-0.045, 0.033, 0.033],
  [-0.015, 0.055, 0.056],
  [0.03, 0.059, 0.062],
  [0.1, 0.049, 0.054],
  [0.2, 0.042, 0.046],
  [0.285, 0.04, 0.042],
  [0.34, 0.043, 0.044],
  [0.44, 0.036, 0.036],
  [0.53, 0.027, 0.025],
  [0.57, 0.025, 0.021],
]);
//  height, half width, and where the front and the back of the head stand
const HEAD = curve([
  [1.652, 0.004, 0.066, 0.05],
  [1.656, 0.02, 0.084, 0.025],
  [1.665, 0.036, 0.093, 0.0],
  [1.69, 0.06, 0.098, -0.045],
  [1.725, 0.081, 0.101, -0.08],
  [1.76, 0.095, 0.103, -0.106],
  [1.8, 0.104, 0.103, -0.128],
  [1.85, 0.108, 0.104, -0.142],
  [1.9, 0.103, 0.096, -0.142],
  [1.95, 0.08, 0.07, -0.118],
  [1.98, 0.046, 0.032, -0.08],
  [1.99, 0.004, -0.02, -0.03],
]);
// The outside of the hair, which every lock lies along.
const HAIR = curve([
  [1.5, 0.14, 0.09, -0.15],
  [1.6, 0.158, 0.1, -0.168],
  [1.7, 0.174, 0.112, -0.184],
  [1.78, 0.179, 0.122, -0.186],
  [1.85, 0.174, 0.13, -0.178],
  [1.91, 0.156, 0.124, -0.16],
  [1.96, 0.124, 0.098, -0.128],
  [2.0, 0.08, 0.058, -0.088],
  [2.02, 0.04, 0.02, -0.052],
  [2.026, 0.004, -0.014, -0.02],
]);

// --- Surfaces ----------------------------------------------------------------
const SOLE = 1; // the hips are the origin, this far above the soles
export const HIP = V(0.085, 0.935 - SOLE, 0),
  THIGH = 0.435,
  SHIN = 0.41,
  CHEST = 0.1, // the waist, where the chest leans
  SHOULDER = V(0.163, 1.472 - SOLE, -0.004),
  ARM_LENGTH = 0.285, // upper and fore alike
  NECK = 1.655 - SOLE,
  MID = 1.82 - SOLE; // the middle of the head
const square = (v, p) => Math.sign(v) * Math.abs(v) ** p;
// A spot on a cut: `a` runs round from the front, towards the left hand side of whoever looks at it.
const round = (a, w, f, b, p = 0.9) => [square(Math.sin(a), p) * w, square(Math.cos(a), p) * (Math.cos(a) > 0 ? f : b)];
export function torsoAt(a, h, grow = 0) {
  const [w, f, b] = TORSO(h),
    [x, z] = round(a, w + grow, f + grow, b + grow);
  return [x, h - SOLE, z];
}
function legAt(s, a, h, grow = 0) {
  const [c, w, f, b] = LEG(h),
    [x, z] = round(a, w + grow, f + grow, b + grow, 1);
  return [s * c + x, h - SOLE, z];
}

// A sheet bent through space. at(u, v) gives a spot for u and v from 0 to 1. `turned` faces it the other way.
function sheet(at, nu, nv, color, { kind, closed = false, turned = false, weigh } = {}) {
  const cols = closed ? nu : nu + 1,
    pos = [],
    col = [],
    idx = [],
    c = new THREE.Color();
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i < cols; i++) {
      const u = i / nu,
        v = j / nv,
        p = at(u, v);
      pos.push(...p);
      c.set(typeof color === 'function' ? color(u, v, p) : color);
      col.push(c.r, c.g, c.b);
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * cols + i,
        b = j * cols + ((i + 1) % cols),
        d = a + cols,
        e = b + cols;
      if (turned) idx.push(a, d, b, b, d, e);
      else idx.push(a, b, d, b, e, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  tone(g, kind);
  return weigh ? weight(g, weigh) : g;
}
// Cloth with two sides: the lining is a touch further in, and darker.
const lined = (at, nu, nv, color, lining, { thick = 0.008, ...o }) => [
  sheet((u, v) => at(u, v, 0), nu, nv, color, o),
  sheet((u, v) => at(u, v, -thick), nu, nv, lining, { ...o, turned: !o.turned }),
];

// --- Joints ------------------------------------------------------------------
export const BONES = ['body', 'chest'].concat(
  ...['L', 'R'].map((s) => ['hip', 'knee', 'foot'].map((n) => n + s)),
  ...['L', 'R'].map((s) => ['upper', 'fore', 'hand'].map((n) => n + s)),
);
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));
// Ties each corner to up to four joints. by(x, y, z) lists joint and share, one after the other.
function weight(geo, by) {
  const p = geo.attributes.position,
    at = new Uint16Array(p.count * 4),
    how = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++)
    by(p.getX(i), p.getY(i), p.getZ(i)).forEach((v, k) => {
      if (k % 2) how[i * 4 + (k >> 1)] = v;
      else at[i * 4 + (k >> 1)] = v;
    });
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(at, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(how, 4));
  return geo;
}
const stiff = (bits, bone, at) => {
  const g = part(bits);
  if (at) g.applyMatrix4(at);
  return weight(g, () => [B[bone], 1]);
};
const trunk = (x, y) => {
  const k = ease(0.06, 0.2, y);
  return [B.chest, k, B.body, 1 - k];
};
const limb = (s) => (x, y) => {
  const n = s > 0 ? 'R' : 'L',
    h = y + SOLE,
    hip = ease(0.97, 0.85, h),
    knee = ease(0.545, 0.455, h),
    foot = ease(0.125, 0.075, h);
  return [B.body, 1 - hip, B[`hip${n}`], hip * (1 - knee), B[`knee${n}`], knee * (1 - foot), B[`foot${n}`], foot];
};

// The way an arm is set: along `dir`, its elbow bending in the plane of `out`. Shared by the pose, so skin and joints agree.
const ax = V(),
  az = V();
export function limbFrame(out, dir, pole) {
  ax.crossVectors(dir, pole).normalize();
  az.crossVectors(ax, dir);
  return out.makeBasis(ax, dir, az);
}
export const POLE = (s) => V(s * 0.75, -0.8, -0.35).normalize();
const restArm = (s) => V(s * 0.42, -0.907, 0).normalize();
export function restOf(name) {
  const s = name.endsWith('R') ? 1 : -1,
    m = new THREE.Matrix4(),
    at = (x, y, z) => m.makeTranslation(x, y, z);
  if (name === 'body') return m;
  if (name === 'chest') return at(0, CHEST, 0);
  if (name.startsWith('hip')) return at(s * HIP.x, HIP.y, 0);
  if (name.startsWith('knee')) return at(s * HIP.x, HIP.y - THIGH, 0);
  if (name.startsWith('foot')) return at(s * HIP.x, HIP.y - THIGH - SHIN, 0);
  const far = name.startsWith('upper') ? 0 : name.startsWith('fore') ? ARM_LENGTH : ARM_LENGTH * 2,
    d = restArm(s),
    p = V(s * SHOULDER.x, SHOULDER.y, SHOULDER.z).addScaledVector(d, far);
  if (name.startsWith('hand')) return at(p.x, p.y, p.z);
  return limbFrame(m, d, POLE(s)).setPosition(p);
}

// --- Dressing ----------------------------------------------------------------
// How far round from the front the coat opens, at each height: crossed low on the chest, wide at neck and hem.
const OPENING = curve([
  [0.96, 1.25],
  [1.04, 0.86],
  [1.13, 0.5],
  [1.18, 0.4],
  [1.3, 0.36],
  [1.42, 0.42],
  [1.5, 0.62],
  [1.55, 0.8],
]);
// How far the coat stands off the body: close at the waist, flaring below it.
const LOOSE = curve([
  [0.96, 0.05],
  [1.04, 0.03],
  [1.14, 0.013],
  [1.4, 0.012],
  [1.55, 0.016],
]);

// Everything from the neck down, as one shape on one set of joints. `build` widens the shoulders and trunk.
export function bodyOf(look, { wide = 1, deep = 1 } = {}) {
  const bits = [],
    { coat, dark, trousers, trim } = look,
    vest = look.vest ?? '#efe7d4',
    boots = look.boots ?? '#4a2f2b',
    glove = look.glove ?? boots,
    sole = '#241a20',
    grown = (a, h, g) => {
      const p = torsoAt(a, h, g),
        k = ease(1.1, 1.45, h);
      return [p[0] * mix(1, wide, k), p[1], p[2] * mix(1, deep, k)];
    };
  // Trunk: trousers to the waist, then the waistcoat, then the neck.
  const trunkPiece = (low, high, color, kind, rows, grow = 0) =>
    sheet((u, v) => grown(u * Math.PI * 2, mix(low, high, v), grow), 40, rows, color, {
      kind,
      closed: true,
      weigh: trunk,
    });
  bits.push(
    trunkPiece(0.9, 1.1, trousers, 'cloth', 10),
    trunkPiece(1.06, 1.53, vest, 'cloth', 26, 0.004),
    trunkPiece(1.5, 1.7, look.skin, 'skin', 8),
  );
  // The coat, open down the front.
  const coatAt = (u, v, g) => {
    const h = mix(0.975, 1.555, v),
      open = OPENING(h)[0],
      a = open + u * (Math.PI * 2 - open * 2),
      tail = ease(1.1, 0.98, h) * 0.05 * Math.cos(a); // the front edges swing up to points
    return grown(a, h - tail * ease(0, 1, Math.cos(a)), LOOSE(h)[0] + g);
  };
  bits.push(...lined(coatAt, 52, 30, coat, dark, { kind: 'cloth', weigh: trunk }));
  // A short, pointed shoulder mantle gives the figure a distinct silhouette from behind.
  const mantle = (u, v, g = 0) => {
    const a = mix(0.82, Math.PI * 2 - 0.82, u),
      back = Math.max(0, -Math.cos(a)),
      hem = 1.39 - 0.22 * back ** 3,
      h = mix(hem, 1.552, v),
      lift = mix(0.052, 0.029, v) + Math.sin(v * Math.PI) * 0.009;
    return grown(a, h, lift + g);
  };
  bits.push(...lined(mantle, 44, 18, look.scarf ?? dark, dark, { kind: 'cloth', weigh: trunk }));
  // Gold woven edging follows the pointed hem.
  bits.push(
    sheet((u, v) => mantle(u, mix(0.025, 0.085, v), 0.0015), 44, 2, trim, { kind: 'metal', weigh: trunk }),
    sheet(
      (u, v) => {
        const width = (1 - Math.abs(v * 2 - 1)) * 0.045;
        return mantle(0.5 + (u * 2 - 1) * width, mix(0.2, 0.78, v), 0.0025);
      },
      4,
      12,
      trim,
      { kind: 'metal', weigh: trunk },
    ),
  );
  // Lapels, turned back over the chest to a point, and a gold edge along them.
  for (const s of [-1, 1]) {
    const lapel = (u, v, g) => {
      const h = mix(1.19, 1.535, v),
        open = OPENING(h)[0] - 0.05,
        wideness = Math.sin(Math.min(1, v * 1.22) * Math.PI * 0.62) * (v > 0.78 && v < 0.84 ? 0.34 : 0.52);
      return grown(s * (open + u * wideness), h, LOOSE(h)[0] + 0.009 + Math.sin(u * Math.PI) * 0.006 + g);
    };
    bits.push(...lined(lapel, 8, 26, dark, dark, { kind: 'cloth', turned: s < 0, weigh: trunk }));
    const edge = (u, v) => {
      const h = mix(0.985, 1.53, v),
        a = s * (OPENING(h)[0] - 0.012),
        p = grown(a, h - ease(1.1, 0.98, h) * 0.05 * Math.cos(a) ** 2, LOOSE(h)[0] + 0.003),
        q = u * Math.PI * 2;
      return [p[0] + Math.cos(q) * 0.0055, p[1], p[2] + Math.sin(q) * 0.0055];
    };
    bits.push(sheet(edge, 6, 30, trim, { kind: 'metal', closed: true, turned: true, weigh: trunk }));
  }
  // Belt, buckle, and a row of buttons.
  bits.push(
    sheet(
      (u, v) => grown(u * Math.PI * 2, mix(1.142, 1.186, v), 0.022 + Math.sin(v * Math.PI) * 0.004),
      40,
      4,
      look.leather ?? '#4a2f2b',
      { kind: 'leather', closed: true, weigh: trunk },
    ),
  );
  const buckle = grown(0, 1.164, 0.028);
  bits.push(
    weight(
      part([
        [put(new THREE.TorusGeometry(0.024, 0.0065, 5, 4).rotateZ(Math.PI / 4), ...buckle), trim],
        [put(new THREE.BoxGeometry(0.006, 0.034, 0.008), ...buckle), trim],
        ...[1.215, 1.255, 1.295, 1.335, 1.375].map((h) => [
          put(new THREE.SphereGeometry(0.0085, 8, 6).scale(1, 1, 0.6), ...grown(0, h, 0.006)),
          trim,
        ]),
      ]),
      trunk,
    ),
  );
  for (const s of [-1, 1]) {
    const n = s > 0 ? 'R' : 'L',
      by = limb(s);
    const leg = (low, high, grow, color, kind, rows) =>
      sheet(
        (u, v) => legAt(s, u * Math.PI * 2, mix(low, high, v), typeof grow === 'function' ? grow(v) : grow),
        24,
        rows,
        color,
        {
          kind,
          closed: true,
          weigh: by,
        },
      );
    bits.push(
      leg(0.56, 0.99, 0, trousers, 'cloth', 20),
      leg(0.075, 0.665, (v) => 0.009 + ease(0.82, 1, v) * 0.008, boots, 'leather', 34),
      // the boot's turned top, a band of trim on it, and a strap at the ankle
      leg(0.628, 0.676, (v) => 0.019 + Math.sin(v * Math.PI) * 0.004, trim, 'metal', 4),
      leg(0.15, 0.172, (v) => 0.013 + Math.sin(v * Math.PI) * 0.003, trim, 'metal', 3),
      // straps round the shin, and one round the thigh
      ...[0.235, 0.335].map((h) =>
        leg(h, h + 0.024, (v) => 0.011 + Math.sin(v * Math.PI) * 0.005, look.leather ?? '#4a2f2b', 'leather', 4),
      ),
      leg(0.73, 0.762, (v) => 0.006 + Math.sin(v * Math.PI) * 0.006, look.leather ?? '#4a2f2b', 'leather', 4),
    );
    // A plate over the knee, shaped like a plectrum.
    bits.push(
      sheet(
        (u, v) => {
          const h = mix(0.435, 0.575, v),
            half = Math.sin(Math.PI * v ** 0.8) * 0.72;
          return legAt(s, (u * 2 - 1) * half, h, 0.014 + Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.016);
        },
        8,
        10,
        trim,
        { kind: 'metal', weigh: () => [B[`knee${n}`], 0.55, B[`hip${n}`], 0.45] },
      ),
    );
    // The foot, cut from heel to toe: how wide, how high above, how high below.
    const FOOT = curve([
        [-0.064, 0.006, 0.07, 0.045],
        [-0.056, 0.024, 0.1, 0.022],
        [-0.03, 0.033, 0.13, 0.016],
        [0.0, 0.034, 0.134, 0.016],
        [0.035, 0.034, 0.108, 0.014],
        [0.075, 0.038, 0.074, 0.012],
        [0.115, 0.035, 0.054, 0.01],
        [0.145, 0.022, 0.04, 0.014],
        [0.16, 0.004, 0.028, 0.022],
      ]),
      cx = s * 0.055;
    const footAt = (u, v) => {
      const z = mix(-0.064, 0.16, v),
        [w, top, low] = FOOT(z),
        a = u * Math.PI * 2;
      return [
        cx + square(Math.sin(a), 0.8) * w + s * Math.max(0, z) * 0.1,
        mix(low, top, 0.5 + Math.cos(a) * 0.5) - SOLE,
        z,
      ];
    };
    bits.push(
      sheet(footAt, 18, 22, boots, { kind: 'leather', closed: true, turned: true, weigh: () => [B[`foot${n}`], 1] }),
    );
    const slab = new THREE.Shape();
    slab.moveTo(0, -0.066);
    for (const [x, z] of [
      [0.033, -0.045],
      [0.034, 0],
      [0.032, 0.03],
      [0.042, 0.085],
      [0.033, 0.14],
      [0, 0.168],
    ])
      slab.lineTo(x, z);
    for (const [x, z] of [
      [-0.03, 0.14],
      [-0.038, 0.085],
      [-0.03, 0.03],
      [-0.033, 0],
      [-0.033, -0.045],
    ])
      slab.lineTo(x, z);
    const cut = new THREE.ExtrudeGeometry(slab, { depth: 0.02, bevelEnabled: false }).rotateX(Math.PI / 2);
    cut.deleteAttribute('normal');
    cut.deleteAttribute('uv');
    const flat = mergeVertices(cut, 1e-4); // joined corners, so its outline does not come apart
    flat.computeVertexNormals();
    // Buckles on the straps, and a pouch on the belt.
    const on = (a, h, g) => legAt(s, a, h, g);
    for (const [h, bone] of [
      [0.247, 'knee'],
      [0.347, 'knee'],
      [0.746, 'hip'],
    ])
      bits.push(
        stiff(
          [[put(new THREE.TorusGeometry(0.0135, 0.0035, 6, 4).rotateZ(Math.PI / 4), ...on(s * 0.55, h, 0.019), 0, s * 0.55), trim]], // prettier-ignore
          `${bone}${n}`,
        ),
      );
    const pouch = grown(s * 1.28, 1.118, 0.044);
    bits.push(
      weight(
        part([
          [put(new THREE.CapsuleGeometry(0.026, 0.03, 4, 12).rotateZ(Math.PI / 2).scale(1, 1.25, 0.7), ...pouch, 0, s * 1.28), '#4a2f2b'], // prettier-ignore
          [put(new THREE.CapsuleGeometry(0.0275, 0.032, 4, 12).rotateZ(Math.PI / 2).scale(1, 0.6, 0.74), pouch[0], pouch[1] + 0.017, pouch[2], 0, s * 1.28), '#5b3a26'], // prettier-ignore
          [put(new THREE.SphereGeometry(0.006, 8, 6), ...grown(s * 1.28, 1.122, 0.065)), trim],
        ]),
        trunk,
      ),
    );
    bits.push(
      stiff(
        [
          [put(flat, cx + s * 0.003, 0.022 - SOLE, 0), sole],
          [put(new THREE.BoxGeometry(0.056, 0.026, 0.05), cx, 0.013 - SOLE, -0.036), sole],
        ],
        `foot${n}`,
      ),
    );

    // Arms: one sleeve from shoulder to wrist, a flared cuff, a glove.
    const frame = restOf(`upper${n}`),
      spot = V(),
      along = (a, t, grow = 0) => {
        const [w, d] = ARM(t);
        spot.set(Math.sin(a) * (w + grow), t, Math.cos(a) * (d + grow)).applyMatrix4(frame);
        return [spot.x, spot.y, spot.z];
      },
      back = frame.clone().invert(),
      sleeveBy = (x, y, z) => {
        const t = spot.set(x, y, z).applyMatrix4(back).y,
          chest = ease(0.035, -0.045, t) * 0.75,
          fore = ease(ARM_LENGTH - 0.045, ARM_LENGTH + 0.045, t);
        return [B.chest, chest, B[`upper${n}`], (1 - chest) * (1 - fore), B[`fore${n}`], fore];
      },
      sleeve = (t0, t1, grow, color, kind, rows) =>
        sheet(
          (u, v) => along(-u * Math.PI * 2, mix(t0, t1, v), typeof grow === 'function' ? grow(v) : grow),
          20,
          rows,
          color,
          {
            kind,
            closed: true,
            turned: true,
            weigh: sleeveBy,
          },
        );
    const puff = (v) => 0.006 + Math.exp(-(((v * 0.53 - 0.085) / 0.045) ** 2)) * 0.012 * (wide > 1 ? 1.5 : 1);
    bits.push(
      sleeve(-0.056, 0.47, puff, coat, 'cloth', 32),
      sleeve(0.43, 0.575, 0.003, glove, 'leather', 8),
      sleeve(0.112, 0.128, 0.016, trim, 'metal', 3),
      sleeve(0.398, 0.42, 0.016, trim, 'metal', 3),
      ...lined(
        (u, v, g) => along(-u * Math.PI * 2, mix(0.412, 0.53, v), 0.013 + v * 0.026 + g),
        20,
        6,
        look.cuff ?? vest,
        dark,
        { kind: 'cloth', closed: true, turned: true, weigh: sleeveBy },
      ),
    );
    bits.push(stiff(handOf(s, glove, trim), `hand${n}`, restOf(`hand${n}`)));
  }
  return mergeGeometries(bits);
}

// Closed round whatever is held, which runs along z: a palm, four tapering fingers, a thumb laid over them.
const handOf = (q, glove, trim) => [
  [put(new THREE.SphereGeometry(0.04, 12, 9).scale(0.6, 1, 1.02), q * 0.022, -0.008, -0.002), glove],
  ...[-0.031, -0.0105, 0.0105, 0.031].map((z, i) => [
    put(
      new THREE.TorusGeometry(0.03, 0.0112 - Math.abs(i - 1.4) * 0.0007, 6, 11, 3.6),
      0,
      0.002,
      z,
      0,
      q > 0 ? Math.PI : 0,
      2.4,
    ),
    glove,
  ]),
  [put(new THREE.CapsuleGeometry(0.0118, 0.036, 3, 7), q * 0.02, 0.033, 0.02, 1.15, 0, q * 0.5), glove],
  [put(new THREE.OctahedronGeometry(0.013).scale(0.4, 1, 1), q * 0.047, 0, -0.002), trim],
];

// --- The head ----------------------------------------------------------------
// The head turns about the top of the neck. Everything here is measured from there.
const headAt = (a, h, grow = 0) => {
  const [w, f, b] = HEAD(h),
    mid = Math.min(f, mix(b, f, 0.52)),
    front = Math.cos(a) > 0;
  // Nearly flat across the eyes, turning away sharply at the temples.
  const s = Math.sin(a),
    c = Math.cos(a),
    x = square(s, front ? 0.82 : 0.95) * (w + grow),
    z = mid + (front ? square(c, 0.62) * (f - mid + grow) : c * (mid - b + grow));
  const nose = front
      ? Math.exp(-((x / 0.0105) ** 2)) *
        (h > 1.744 ? Math.exp(-(((h - 1.744) / 0.03) ** 2)) : Math.exp(-(((h - 1.744) / 0.009) ** 2)))
      : 0,
    lips = front ? Math.exp(-((x / 0.016) ** 2)) * Math.exp(-(((h - 1.702) / 0.011) ** 2)) : 0,
    chin = front ? Math.exp(-((x / 0.02) ** 2)) * Math.exp(-(((h - 1.668) / 0.012) ** 2)) : 0;
  return [x, h - SOLE - NECK, z + nose * 0.02 + lips * 0.005 + chin * 0.004];
};
const FACE = { size: 0.25, low: 1.64 }; // the square the face is painted on, seen from straight ahead
export function skullOf(look) {
  const spread = (v) => mix(1.652, 1.99, v < 0.5 ? v * (0.55 + v * 0.9) : 1 - (1 - v) * (0.55 + (1 - v) * 0.9)),
    at = (u, v) => headAt(u * Math.PI * 2, spread(v));
  const skull = sheet(at, 64, 56, look.skin, { kind: 'skin', closed: true });
  // Light falls on the face as on a smooth egg, so it never finds the hollows.
  const n = skull.attributes.normal,
    p = skull.attributes.position,
    v = V(),
    egg = V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(n, i);
    egg.set(p.getX(i) * 0.7, (p.getY(i) - 0.15) * 0.55 + 0.1, p.getZ(i) + 0.05).normalize();
    const k = ease(-0.02, 0.05, p.getZ(i)) * 0.9;
    v.lerp(egg, k).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  const ears = tone(
    part(
      [-1, 1].map((s) => [
        put(
          new THREE.SphereGeometry(0.03, 10, 8).scale(0.4, 1, 0.66),
          s * 0.106,
          1.785 - SOLE - NECK,
          -0.018,
          0,
          0,
          -s * 0.16,
        ),
        look.skin,
      ]),
    ),
    'skin',
  );
  const solid = mergeGeometries([skull, ears]);
  // The painted face is the front of the same skull, a hair's breadth out.
  const mask = sheet((u, v) => headAt((u - 0.5) * 2.7, mix(1.655, 1.945, v), 0.0006), 44, 52, '#ffffff', {}),
    m = mask.attributes.position,
    uv = new Float32Array(m.count * 2);
  for (let i = 0; i < m.count; i++)
    uv.set([0.5 + m.getX(i) / FACE.size, (m.getY(i) + SOLE + NECK - FACE.low) / FACE.size], i * 2);
  mask.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return { solid, mask };
}

// Draws a face, in units of the sheet: x from the middle of the face, h above the sole. shut: 0 open, 1 closed.
export function faceOf(look, { evil = false, shut = 0 } = {}) {
  const N = 1024,
    c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d'),
    k = N / FACE.size;
  if (look.veiled) {
    g.fillStyle = look.skin;
    g.fillRect(0, 0, N, N);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  g.setTransform(k, 0, 0, -k, N / 2, N + FACE.low * k);
  g.lineCap = g.lineJoin = 'round';
  const shape = (pts, fill) => {
      g.beginPath();
      pts(g);
      g.fillStyle = fill;
      g.fill();
    },
    line = (w, color, pts) => {
      g.beginPath();
      pts(g);
      g.lineWidth = w;
      g.strokeStyle = color;
      g.stroke();
    };
  const skin = new THREE.Color(look.skin),
    deep = `#${skin
      .clone()
      .multiply(new THREE.Color().setRGB(0.84, 0.56, 0.52))
      .getHexString()}`,
    lash = look.lash ?? '#20171f',
    iris = new THREE.Color(look.eye),
    css = (k_, l = 0) => `#${iris.clone().multiplyScalar(k_).lerp(new THREE.Color('#ffffff'), l).getHexString()}`;
  // The fringe's shadow on the brow, with a clean edge.
  shape((q) => {
    q.moveTo(-0.13, 1.96);
    q.lineTo(-0.13, 1.815);
    q.quadraticCurveTo(-0.085, 1.862, -0.05, 1.846);
    q.quadraticCurveTo(-0.02, 1.868, 0.01, 1.852);
    q.quadraticCurveTo(0.05, 1.874, 0.082, 1.852);
    q.lineTo(0.13, 1.815);
    q.lineTo(0.13, 1.96);
  }, deep);
  const wide = 0.0285,
    top = evil ? 0.019 : 0.0265,
    low = evil ? 0.017 : 0.0245;
  for (const s of [-1, 1]) {
    g.save();
    g.translate(s * 0.051, 1.783);
    g.scale(s, 1);
    const tilt = evil ? 0.009 : 0.004,
      seam = -0.012;
    const upper = (q, lift = 0, first = true) => {
      const t = mix(top, seam * 0.6, shut) + lift;
      if (first) q.moveTo(-wide, -0.004 * (1 - shut) + seam * shut * 0.4 + lift * 0.4);
      q.bezierCurveTo(-wide * 0.62, t * 1.22, wide * 0.42, t * 1.28 + tilt, wide * 1.04, tilt + lift * 0.5 + 0.001);
    };
    const opening = (q) => {
      upper(q);
      q.bezierCurveTo(wide * 0.8, -low * 0.95, -wide * 0.4, -low * 1.3, -wide, -0.004);
    };
    if (shut < 0.95) {
      g.save();
      g.beginPath();
      opening(g);
      g.clip();
      g.fillStyle = '#fbfbfd';
      g.fillRect(-0.05, -0.05, 0.1, 0.1);
      // iris: dark under the lid, pale at the foot, a dark rim, a soft pupil
      const rx = evil ? 0.0125 : 0.0172,
        ry = evil ? 0.0165 : 0.0238,
        x = -0.0015,
        y = -0.0005;
      const grad = g.createLinearGradient(0, ry, 0, -ry);
      grad.addColorStop(0, css(0.2));
      grad.addColorStop(0.42, css(0.72));
      grad.addColorStop(0.72, css(1.1, 0.12));
      grad.addColorStop(1, css(1.2, 0.55));
      shape((q) => q.ellipse(x, y, rx, ry, 0, 0, 7), css(0.16));
      shape((q) => q.ellipse(x, y, rx * 0.9, ry * 0.92, 0, 0, 7), grad);
      shape((q) => q.ellipse(x, y - ry * 0.42, rx * 0.62, ry * 0.36, 0, 0, 7), css(1.25, 0.42));
      shape((q) => q.ellipse(x, y + ry * 0.06, rx * 0.42, ry * 0.42, 0, 0, 7), css(0.1));
      // the lid's own shadow over white and iris alike
      g.fillStyle = 'rgba(70,62,104,.36)';
      g.beginPath();
      upper(g, 0.01);
      g.lineTo(wide * 1.1, 0.004);
      g.bezierCurveTo(wide * 0.5, top * 0.78, -wide * 0.5, top * 0.74, -wide, -0.008);
      g.fill();
      // lights, both on the same side of the face
      shape((q) => q.ellipse(x - s * 0.0068, y + ry * 0.42, 0.0052, 0.0066, 0, 0, 7), '#ffffff');
      shape((q) => q.ellipse(x + s * 0.0072, y - ry * 0.5, 0.0024, 0.003, 0, 0, 7), 'rgba(255,255,255,.9)');
      g.restore();
    }
    // upper lashes: one bold shape, thickest outside, ending in points
    shape((q) => {
      upper(q);
      q.lineTo(wide * 1.42, tilt + 0.0105);
      q.lineTo(wide * 1.16, tilt + 0.0075);
      q.lineTo(wide * 1.3, tilt + 0.0155);
      const t = mix(top, seam * 0.6, shut) + 0.0058;
      q.bezierCurveTo(wide * 0.5, t * 1.3 + tilt, -wide * 0.55, t * 1.2, -wide * 1.06, -0.005 * (1 - shut));
    }, lash);
    if (shut < 0.95) {
      line(0.0016, `${deep}`, (q) => {
        q.moveTo(-wide * 0.5, -low * 0.94);
        q.quadraticCurveTo(wide * 0.2, -low * 1.08, wide * 0.86, -low * 0.36);
      });
      line(0.0021, lash, (q) => {
        q.moveTo(wide * 0.45, -low * 0.84);
        q.quadraticCurveTo(wide * 0.8, -low * 0.56, wide * 0.98, -low * 0.06);
      });
    }
    line(0.0016, deep, (q) => {
      q.moveTo(-wide * 0.6, top + 0.0075);
      q.quadraticCurveTo(wide * 0.3, top + 0.0155, wide * 1.05, top * 0.52 + 0.0085);
    });
    line(0.0042, look.brow ?? look.hair, (q) => {
      const y = evil ? 0.034 : 0.046;
      q.moveTo(-wide * 0.9, y - (evil ? 0.008 : 0) - shut * 0.002);
      q.quadraticCurveTo(wide * 0.2, y + 0.008, wide * 1.12, y + (evil ? 0.006 : -0.002));
    });
    // warmth in the cheek, and two short strokes
    const blush = g.createRadialGradient(0.012, -0.041, 0, 0.012, -0.041, 0.021);
    blush.addColorStop(0, 'rgba(232,112,92,.34)');
    blush.addColorStop(1, 'rgba(232,112,92,0)');
    g.fillStyle = blush;
    g.fillRect(-0.012, -0.065, 0.05, 0.05);
    g.restore();
  }
  // nose: a small leaf of shadow and a stroke under it; mouth
  shape((q) => {
    q.moveTo(0.001, 1.751);
    q.quadraticCurveTo(0.0085, 1.744, 0.0055, 1.738);
    q.quadraticCurveTo(0.001, 1.736, 0.001, 1.751);
  }, deep);
  line(0.0019, '#8f4638', (q) => {
    q.moveTo(-0.0035, 1.7385);
    q.quadraticCurveTo(0, 1.7365, 0.0035, 1.7385);
  });
  line(0.0026, '#7c2f2c', (q) => {
    if (evil) {
      q.moveTo(-0.02, 1.7);
      q.quadraticCurveTo(0.004, 1.692, 0.023, 1.707);
    } else {
      q.moveTo(-0.0135, 1.7035);
      q.quadraticCurveTo(0, 1.6985, 0.0135, 1.704);
    }
  });
  line(0.0018, deep, (q) => {
    q.moveTo(-0.006, 1.691);
    q.quadraticCurveTo(0, 1.6895, 0.006, 1.691);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// --- Hair --------------------------------------------------------------------
const hairAt = (a, h, lift = 0) => {
  const [w, f, b] = HAIR(h),
    mid = (f + b) / 2,
    c = Math.cos(a);
  return V(Math.sin(a) * (w + lift), h - SOLE - NECK, mid + c * ((f - b) / 2 + lift));
};
// One lock: it leaves the crown at `a`, lies along the outside of the hair and ends in a point at height `end`.
// wide: half width. turn: how far it wanders round. lift: how far it stands off. flick: how far the tip curls out.
function lock(look, { a, from = 1.99, end, wide, turn = 0, lift = 0, flick = 0, thick = 0.34, lean = 0, shade = 1 }) {
  const steps = 16,
    sides = 8,
    path = Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps,
        h = mix(from, end, t),
        q = a + turn * t * t;
      const p = hairAt(q, h, lift * Math.sin(Math.min(1, t * 1.3) * 1.57) + flick * Math.max(0, t - 0.55) ** 2 * 4);
      p.x += lean * t * t;
      return p;
    });
  const root = new THREE.Color(look.hair),
    shadow = root.clone().multiply(new THREE.Color().setRGB(0.66, 0.63, 0.78)),
    light = root.clone().lerp(new THREE.Color('#ffffff'), 0.5),
    tip = look.tips && end < 1.73 && new THREE.Color(look.tips),
    c = new THREE.Color();
  const along = V(),
    out = V(),
    side = V();
  const geo = sheet(
    (u, v) => {
      const i = Math.round(v * steps),
        p = path[i],
        w = wide * Math.max(0.012, Math.sin(Math.PI * (0.14 + 0.86 * v ** 0.82)) ** 0.8);
      along
        .copy(path[Math.min(steps, i + 1)])
        .sub(path[Math.max(0, i - 1)])
        .normalize();
      out.set(p.x, 0.02, p.z + 0.03).normalize();
      side.crossVectors(along, out).normalize();
      out.crossVectors(side, along);
      const q = u * Math.PI * 2,
        // a ridge down the middle of the outer face, so it reads as a lock and not as a tube
        r = Math.cos(q) * w,
        o = Math.sin(q) * w * thick * (Math.sin(q) > 0 ? 1 + 0.25 * Math.cos(q * 2 + Math.PI) : 0.6);
      return [p.x + side.x * r + out.x * o, p.y + side.y * r + out.y * o, p.z + side.z * r + out.z * o];
    },
    sides * 2,
    steps,
    (u, v, p) => {
      const h = p[1] + SOLE + NECK,
        edge = Math.abs(Math.cos(u * Math.PI * 2));
      c.copy(root).multiplyScalar(shade);
      if ((v < 0.1 && from < 2) || (edge > 0.88 && v < 0.9)) c.copy(shadow).multiplyScalar(shade);
      // the band of light that runs round the head, ragged from lock to lock
      const band = 1.905 + Math.sin(a * 13) * 0.008;
      if (h > band - 0.02 * (1 - edge) && h < band + 0.014 && edge < 0.75) c.copy(light);
      if (tip && v > 0.8 + 0.05 * edge) c.copy(tip);
      return c;
    },
    { kind: 'hair', closed: true },
  );
  // Tips that lie on other hair go without an outline; see ink.
  if (end >= 1.73) {
    const tone_ = geo.attributes.shade;
    for (let i = 0; i < tone_.count; i++) if (i >= (steps - 5) * sides * 2) tone_.setW(i, 0.56);
  }
  return geo;
}
// Under the locks: a close cap, so no scalp ever shows.
const capOf = (look, low) =>
  sheet(
    (u, v) => {
      const a = u * Math.PI * 2,
        front = ease(0.35, 0.8, Math.cos(a)),
        h = mix(mix(low, 1.895, front), 2.02, v ** 0.8),
        p = hairAt(a, h, -0.016 - 0.004 * Math.abs(Math.sin(a * 11)));
      return [p.x, p.y, p.z];
    },
    44,
    16,
    new THREE.Color(look.hair).multiply(new THREE.Color().setRGB(0.8, 0.79, 0.88)),
    { kind: 'hair', closed: true },
  );

// What stays put, and what swings: three parts of the back hair, each from its own root.
export const SWING = [-0.62, 0, 0.62].map((a) => ({ a: Math.PI + a, h: 1.87 }));
export function hairOf(look) {
  const still = [],
    swing = SWING.map(() => []),
    { hairStyle: style } = look,
    wild = style === 'wild',
    tail = style === 'tail' || style === 'long',
    add = (o) => still.push(lock(look, o));
  still.push(capOf(look, tail ? 1.72 : 1.66));
  // Fringe: five of uneven width, parted to one side, two thin ones over them.
  for (const [a, end, wide, turn, lean] of [
    [-0.78, 1.765, 0.036, -0.1, -0.006],
    [-0.42, 1.8, 0.04, 0.05, 0.006],
    [-0.06, 1.792, 0.042, 0.1, 0.008],
    [0.3, 1.812, 0.038, 0.12, 0.008],
    [0.64, 1.785, 0.038, 0.14, 0.004],
  ])
    add({ a, from: 2.0, end, wide, turn, lean, lift: wild ? 0.016 : 0.004, flick: wild ? 0.05 : 0.008 });
  for (const [a, end, wide, turn] of [
    [-0.24, 1.83, 0.02, 0.12],
    [0.46, 1.84, 0.019, 0.2],
  ])
    add({ a, from: 2.005, end, wide, turn, lift: 0.014, flick: 0.02 });
  // Beside the face: a long lock on one side, short on the other.
  add({ a: -1.16, from: 1.985, end: wild ? 1.68 : 1.515, wide: 0.036, lift: 0.004, turn: 0.16 });
  add({ a: 1.14, from: 1.985, end: wild ? 1.7 : 1.625, wide: 0.036, lift: 0.004, turn: -0.12 });
  add({ a: -1.5, from: 1.99, end: 1.68, wide: 0.046, lift: 0.002 });
  add({ a: 1.5, from: 1.99, end: 1.67, wide: 0.046, lift: 0.002 });
  // The crown: broad locks falling from a whorl.
  for (let i = 0; i < 9; i++) {
    const a = 1.3 + ((i + 0.5) / 9) * (Math.PI * 2 - 2.6);
    add({
      a,
      from: 2.018,
      end: (wild ? 1.84 : 1.78) + ((i * 5) % 4) * 0.018,
      wide: 0.05 + (i % 3) * 0.005,
      turn: (i % 2 ? 1 : -1) * 0.1,
      lift: wild ? 0.035 + (i % 2) * 0.02 : 0.008,
      flick: wild ? 0.12 : 0.02,
    });
  }
  if (wild)
    for (let i = 0; i < 7; i++)
      add({
        a: (i / 7) * 6.28 + 0.3,
        from: 2.02,
        end: 1.94,
        wide: 0.04,
        lift: 0.07 + (i % 3) * 0.015,
        flick: 0.16,
        turn: 0.3,
      });
  // Behind: two layers, long ones between short ones.
  for (let i = 0; i < 12; i++) {
    const a = 1.62 + ((i + 0.5) / 12) * (Math.PI * 2 - 3.24),
      outer = i % 2,
      to = swing[a < Math.PI - 0.52 ? 0 : a > Math.PI + 0.52 ? 2 : 1];
    to.push(
      lock(look, {
        a,
        from: 1.955,
        end: (style === 'long' ? 1.28 : tail ? 1.66 : wild ? 1.64 : 1.575) + (outer ? 0.03 : 0) + ((i * 7) % 5) * 0.012,
        wide: outer ? 0.044 : 0.05,
        turn: ((i % 3) - 1) * 0.06,
        lift: (outer ? 0.006 : -0.004) + (wild ? 0.02 : 0),
        flick: wild ? 0.14 : outer ? 0.03 : 0.006,
        shade: outer ? 1 : 0.94,
      }),
    );
  }
  return {
    still: mergeGeometries(still),
    swing: swing.map((s, i) => {
      const root = hairAt(SWING[i].a, SWING[i].h);
      return { root, geo: mergeGeometries(s).translate(-root.x, -root.y, -root.z) };
    }),
  };
}
