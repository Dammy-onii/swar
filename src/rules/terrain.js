// The forest valley under the sky: its hills, river, trees and boulders. Plain numbers, no drawing,
// so the rules and the picture always agree on where the ground is. `setLand` swaps one land for another;
// the same kind and seed always give the same place.
// The same grid is stretched over wider lands, so a big one costs no more to draw than a small one.
const N = 169;
export const LAND = { n: N, step: 0, half: 0, radius: 0 }; // radius: where the storm stands
export const WATER = -100.4;
export const GLADE = 36; // the clearing in the middle, where duels begin
export const CANOPY = -37; // nothing in the forest stands taller than this

const hash = (i, j, k = 0) => {
  let t = (Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647 - 7919)) >>> 0;
  t = Math.imul(t ^ (t >>> 13), 1274126177) >>> 0;
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
};
export const grain = hash;
const ease = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export function noise(x, z, k = 0) {
  const i = Math.floor(x),
    j = Math.floor(z);
  let f = x - i,
    g = z - j;
  f = f * f * (3 - 2 * f);
  g = g * g * (3 - 2 * g);
  return (
    (hash(i, j, k) * (1 - f) + hash(i + 1, j, k) * f) * (1 - g) +
    (hash(i, j + 1, k) * (1 - f) + hash(i + 1, j + 1, k) * f) * g
  );
}
// The land underfoot now. Turning and shifting it by the seed makes new country out of the same few shapes.
export const land = { kind: '', seed: 0, cos: 1, sin: 0, shift: 0 };
const RIVERS = new Set(['forest', 'peaks', 'ash']),
  PATHS = new Set(['forest', 'lakes', 'peaks']);
// How far a spot is from the middle of the river, and of the footpath.
export const riverAt = (x0, z0) => {
  if (!RIVERS.has(land.kind)) return 999;
  const x = x0 * land.cos + z0 * land.sin,
    z = z0 * land.cos - x0 * land.sin,
    p = land.shift,
    c = -88 + 46 * Math.sin(x * 0.0135 + p) + 16 * Math.sin(x * 0.033 + 1 + p),
    slope = 46 * 0.0135 * Math.cos(x * 0.0135 + p) + 16 * 0.033 * Math.cos(x * 0.033 + 1 + p);
  return Math.abs(z - c) / Math.hypot(1, slope);
};
export const pathAt = (x0, z0) => {
  if (!PATHS.has(land.kind)) return 999;
  const x = x0 * land.cos + z0 * land.sin,
    z = z0 * land.cos - x0 * land.sin,
    p = land.shift,
    c = 34 * Math.sin(z * 0.017 + p) + 11 * Math.sin(z * 0.047 + 2),
    slope = 34 * 0.017 * Math.cos(z * 0.017 + p) + 11 * 0.047 * Math.cos(z * 0.047 + 2);
  return Math.abs(x - c * ease(0, 60, Math.abs(z))) / Math.hypot(1, slope);
};

// Each kind of land is a height for every spot, before the clearing, the rim and the river are cut into it.
const S = (x, z, size, k) => noise(x / size, z / size, k + land.seed * 7);
const SHAPES = {
  forest: (x, z) => {
    const h = -96 + (S(x, z, 74, 1) - 0.35) * 19 + (S(x, z, 27, 2) - 0.5) * 5;
    return -97.6 + Math.log(1 + Math.exp((h + 97.6) * 0.7)) / 0.7;
  }, // no hollow dips under the river
  mesa: (x, z) => {
    const t = S(x, z, 58, 1) * 0.68 + S(x, z, 23, 2) * 0.32;
    return -97.5 + S(x, z, 33, 3) * 3.5 + ease(0.53, 0.575, t) * 15 + ease(0.65, 0.685, t) * 12;
  }, // flat tops, sheer sides
  peaks: (x, z) => {
    const a = 1 - Math.abs(2 * S(x, z, 82, 1) - 1),
      b = 1 - Math.abs(2 * S(x, z, 36, 2) - 1);
    return Math.min(-61, -97.5 + a ** 2.4 * 27 + b ** 2 * a * 11);
  }, // ridges
  lakes: (x, z) => {
    const t = S(x, z, 47, 1) * 0.72 + S(x, z, 18, 2) * 0.28;
    return WATER - 3.4 + ease(0.36, 0.72, t) * 13;
  }, // islands in shallow water
  ash: (x, z) => {
    const t = S(x, z, 64, 1);
    return -97.4 + t * 9 + S(x, z, 21, 2) * 3 + ease(0.6, 0.66, t) * 7 - ease(0.72, 0.8, t) * 9;
  }, // low cones with the middles fallen in
};
function shape(x, z) {
  const d = Math.hypot(x, z);
  let h = SHAPES[land.kind](x, z);
  h += (-95.5 - h) * ease(72, 26, d); // level ground in the glade
  h += ease(LAND.radius - 64, LAND.radius + 45, d) * (land.kind === 'peaks' || land.kind === 'mesa' ? 6 : 20); // the rim
  const r = riverAt(x, z),
    bank = WATER + 1.5;
  h += (bank - h) * ease(38, 12, r) * 0.94;
  return h + (WATER - 2.6 - h) * ease(10.5, 5, r);
}
export const heights = new Float32Array(N * N);
// Read from the same triangles that are drawn, so feet meet the ground exactly.
export function groundAt(x, z) {
  const u = Math.max(0, Math.min(N - 1.001, (x + LAND.half) / LAND.step)),
    v = Math.max(0, Math.min(N - 1.001, (z + LAND.half) / LAND.step)),
    i = u | 0,
    j = v | 0,
    f = u - i,
    g = v - j,
    o = j * N + i;
  const a = heights[o],
    b = heights[o + 1],
    c = heights[o + N],
    d = heights[o + N + 1];
  return f + g < 1 ? a + (b - a) * f + (c - a) * g : d + (c - d) * (1 - f) + (b - d) * (1 - g);
}

// What grows, or stands, in a land. h: least height and how much more; r, crown: share of the height; low: where the crown starts.
export const SPECIES = [
  { id: 'pine', h: [17, 11], r: 0.031, crown: 0.19, low: 0.22 },
  { id: 'oak', h: [14, 8], r: 0.047, crown: 0.31, low: 0.36 },
  { id: 'birch', h: [11, 5], r: 0.026, crown: 0.2, low: 0.4 },
  { id: 'cactus', h: [5, 4], r: 0.075, crown: 0, low: 1 },
  { id: 'acacia', h: [9, 5], r: 0.039, crown: 0.42, low: 0.7 },
  { id: 'snag', h: [9, 8], r: 0.039, crown: 0, low: 1 },
  { id: 'willow', h: [11, 5], r: 0.047, crown: 0.36, low: 0.2 },
  { id: 'column', h: [8, 13], r: 0.1, crown: 0, low: 1, hard: true },
];
const [PINE, OAK, BIRCH, CACTUS, ACACIA, SNAG, WILLOW, COLUMN] = SPECIES.keys();
// For each land: how thickly it grows, then who grows where. s is a coin toss from 0 to 1, y the height of the ground.
const WOODS = {
  forest: [
    0.17,
    2.4,
    (thick, s, y) => (thick < 0.43 && s < 0.6 ? BIRCH : s < 0.32 + ease(-97, -86, y) * 0.5 ? PINE : OAK),
  ], // pines on the slopes, broad trees low down, birches where the wood thins
  mesa: [0.36, 0.95, (thick, s) => (s < 0.5 ? CACTUS : s < 0.72 ? ACACIA : s < 0.84 ? SNAG : COLUMN)],
  peaks: [0.24, 1.7, (thick, s, y) => (y > -78 ? (s < 0.6 ? null : COLUMN) : s < 0.88 ? PINE : SNAG)],
  lakes: [0.26, 2, (thick, s) => (s < 0.45 ? WILLOW : s < 0.75 ? BIRCH : OAK)],
  ash: [0.32, 1.15, (thick, s) => (s < 0.62 ? SNAG : COLUMN)],
};
// Never in the water, on the path or in the glade.
export const trees = [],
  stones = [],
  bushes = [], // soft: you walk into them, and nobody sees you there
  MOST_TREES = 4200;
const CELL = 10,
  cells = new Map(),
  key = (i, j) => (i + 500) * 1000 + j + 500;
const file = (o) => {
  const k = key(Math.floor(o.x / CELL), Math.floor(o.z / CELL));
  if (!cells.has(k)) cells.set(k, []);
  cells.get(k).push(o);
};
const thickets = new Map();
export const wooded = (x, z) => S(x, z, 46, 5) * 0.7 + S(x, z, 17, 6) * 0.3;
const GAP = 9;
function plant() {
  trees.length = stones.length = 0;
  cells.clear();
  thickets.clear();
  bushes.length = 0;
  const [bare, thickness, who] = WOODS[land.kind],
    roll = (i, j, k) => hash(i, j, k + land.seed * 7),
    far = LAND.radius + 38,
    wide = Math.ceil(far / GAP),
    keep = 300 / LAND.radius; // wider lands grow a little thinner
  for (let i = -wide; i <= wide; i++)
    for (let j = -wide; j <= wide; j++) {
      const x = (i + (roll(i, j, 11) - 0.5) * 0.6) * GAP,
        z = (j + (roll(i, j, 12) - 0.5) * 0.6) * GAP,
        d = Math.hypot(x, z),
        q = roll(i, j, 13);
      if (d > far || d < GLADE || (d > 150 && roll(i, j, 17) > keep) || riverAt(x, z) < 14.5 || pathAt(x, z) < 4.5)
        continue;
      const thick = wooded(x, z);
      if (q > (thick - bare) * thickness) continue;
      const y = groundAt(x, z),
        kind = y < WATER + 0.9 ? null : who(thick, roll(i, j, 14), y);
      if (kind === null) continue;
      const sp = SPECIES[kind],
        h = sp.h[0] + roll(i, j, 15) * sp.h[1],
        t = {
          kind,
          hard: !!sp.hard,
          x,
          y: y - 0.3,
          z,
          h,
          r: h * sp.r,
          crown: h * sp.crown,
          low: sp.low,
          turn: roll(i, j, 16) * 6.28,
        };
      t.top = t.y + h;
      if (t.top > CANOPY - 0.5 || trees.length >= MOST_TREES) continue;
      t.id = trees.length;
      t.hp = (sp.hard ? 40 : 22) + t.r * 28;
      trees.push(t);
      file(t);
    }
  for (let i = 0; i < LAND.radius / 2; i++) {
    const a = roll(i, 1, 21) * 6.28,
      d = 24 + Math.sqrt(roll(i, 2, 21)) * (LAND.radius - 10),
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      r = 0.9 + roll(i, 3, 21) ** 2.4 * 3;
    if (pathAt(x, z) < 3 + r || trees.some((t) => Math.hypot(t.x - x, t.z - z) < r + t.r + 1.5)) continue;
    const y = groundAt(x, z),
      s = { stone: true, x, y: y - r * 0.25, z, r: r * 0.9, h: r, top: y + r * 0.72, turn: roll(i, 4, 21) * 6.28 };
    s.id = trees.length + stones.length;
    s.hp = 26 + r * 20;
    stones.push(s);
    file(s);
  }
  // Bushes grow in clumps of two to four, the first few round the clearing so there is always one within reach.
  for (let i = 0; i < LAND.radius / 3; i++) {
    const a = roll(i, 1, 31) * 6.28,
      d = i < 7 ? 15 + roll(i, 2, 31) * 20 : 30 + Math.sqrt(roll(i, 2, 31)) * (LAND.radius - 45);
    for (let j = 0; j < 2 + Math.floor(roll(i, 3, 31) * 3); j++) {
      const b = roll(i, j, 32) * 6.28,
        x = Math.cos(a) * d + Math.cos(b) * j * 2.3,
        z = Math.sin(a) * d + Math.sin(b) * j * 2.3,
        y = groundAt(x, z),
        r = 1.9 + roll(i, j, 33) * 0.9;
      if (y < WATER + 0.6 || riverAt(x, z) < 13 || pathAt(x, z) < 2.5 + r) continue;
      if ([...rooted(x, z)].some((t) => Math.hypot(t.x - x, t.z - z) < t.r + (t.stone ? r : 1))) continue;
      const o = { id: `bush${bushes.length}`, x, y, z, r, h: r * 0.45 + 1.5, turn: roll(i, j, 34) * 6.28 },
        k = key(Math.floor(x / CELL), Math.floor(z / CELL));
      bushes.push(o);
      if (!thickets.has(k)) thickets.set(k, []);
      thickets.get(k).push(o);
    }
  }
}
export function setLand(kind = 'forest', seed = 0, radius = 300) {
  if (land.kind === kind && land.seed === seed && LAND.radius === radius) return false;
  const half = radius + 60;
  Object.assign(LAND, { radius, half, step: (half * 2) / (N - 1) });
  const turn = seed * 2.399;
  Object.assign(land, { kind, seed, cos: Math.cos(turn), sin: Math.sin(turn), shift: seed * 1.7 });
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) heights[j * N + i] = shape(i * LAND.step - half, j * LAND.step - half);
  plant();
  return true;
}
setLand();

// Everything rooted near a spot and still standing. `gone` holds the ids of what has been destroyed.
export function* rooted(x, z, gone) {
  const i = Math.floor(x / CELL),
    j = Math.floor(z / CELL);
  for (let a = i - 1; a <= i + 1; a++)
    for (let b = j - 1; b <= j + 1; b++) {
      const c = cells.get(key(a, b));
      if (c) for (const t of c) if (!gone?.has(t.id)) yield t;
    }
}
export function* bushesNear(x, z, gone) {
  const i = Math.floor(x / CELL),
    j = Math.floor(z / CELL);
  for (let a = i - 1; a <= i + 1; a++)
    for (let b = j - 1; b <= j + 1; b++) for (const o of thickets.get(key(a, b)) ?? []) if (!gone?.has(o.id)) yield o;
}
export function inBush(m, gone) {
  for (const b of bushesNear(m.x, m.z, gone))
    if (m.y < b.y + b.h && Math.hypot(m.x - b.x, m.z - b.z) < b.r) return true;
  return false;
}
export function inLeaves(m, gone) {
  if (m.y > CANOPY) return false;
  for (const t of rooted(m.x, m.z, gone))
    if (
      !t.stone &&
      m.y > t.y + t.h * t.low &&
      m.y < t.top &&
      Math.hypot(m.x - t.x, m.z - t.z) < t.crown * (t.kind === 0 ? (1.25 * (t.top - m.y)) / (t.h * (1 - t.low)) : 1)
    )
      return true;
  return false;
}
// Where a line first enters a crown: a cone for a pine, a rounded mass for the rest. Nothing if it begins among the leaves,
// so whoever hides there can still shoot out.
function enterLeaves(t, a, dx, dy, dz) {
  const low = t.y + t.h * t.low,
    high = t.top,
    x = a.x - t.x,
    z = a.z - t.z;
  let A, B, C;
  if (t.kind === PINE) {
    const k = (t.crown * 1.1) / (high - low),
      y = high - a.y;
    A = dx * dx + dz * dz - k * k * dy * dy;
    B = x * dx + z * dz + k * k * y * dy;
    C = x * x + z * z - k * k * y * y;
  } else {
    const r = t.crown * 0.9,
      k = (r * 2) / (high - low),
      y = (a.y - (low + high) / 2) * k,
      v = dy * k;
    A = dx * dx + dz * dz + v * v;
    B = x * dx + z * dz + y * v;
    C = x * x + z * z + y * y - r * r;
  }
  if (C < 0 && a.y > low && a.y < high) return Infinity;
  const D = B * B - A * C;
  let best = Infinity;
  if (D > 0 && Math.abs(A) > 1e-9)
    for (const q of [(-B - Math.sqrt(D)) / A, (-B + Math.sqrt(D)) / A]) {
      const y = a.y + dy * q;
      if (q > 0 && q < best && y >= low && y <= high) best = q;
    }
  if (t.kind === PINE && dy > 0 && a.y < low) {
    // up through the flat underside of the cone
    const q = (low - a.y) / dy;
    if (q < best && Math.hypot(x + dx * q, z + dz * q) < t.crown * 1.1) best = q;
  }
  return best;
}
// How far a line runs before a trunk, a crown, a boulder, the water or the ground stops it, and which it was.
export function openGround(a, dx, dy, dz, len, gone) {
  if (a.y > CANOPY && a.y + dy * len > CANOPY) return [len, null, null];
  let what = null,
    root = null;
  const flat = dx * dx + dz * dz,
    from = a.y > CANOPY ? (CANOPY - a.y) / dy : 0,
    to = dy > 0 ? Math.min(len, (CANOPY - a.y) / dy) : len;
  for (let s = from, was = from; ; s = Math.min(s + 6, to)) {
    const x = a.x + dx * s,
      y = a.y + dy * s,
      z = a.z + dz * s;
    for (const t of rooted(x, z, gone)) {
      if (t.crown) {
        const q = enterLeaves(t, a, dx, dy, dz);
        if (q < len) {
          len = q;
          what = 'leaves';
          root = t;
        }
      }
      if (flat < 1e-6) continue;
      const ox = t.x - a.x,
        oz = t.z - a.z,
        near = (ox * dx + oz * dz) / flat,
        off = ox * ox + oz * oz - near * near * flat;
      if (near <= 0 || off > t.r * t.r) continue;
      const hit = near - Math.sqrt((t.r * t.r - off) / flat),
        h = a.y + dy * hit;
      if (hit > 0 && hit < len && h < t.top && h > t.y) {
        len = hit;
        what = t.stone ? 'stone' : 'wood';
        root = t;
      }
    }
    if (s > len) break;
    const floor = Math.max(WATER, groundAt(x, z));
    if (y < floor) {
      // step back to where it went in
      let lo = was,
        hi = s;
      for (let i = 0; i < 6; i++) {
        const q = (lo + hi) / 2;
        if (a.y + dy * q < Math.max(WATER, groundAt(a.x + dx * q, a.z + dz * q))) hi = q;
        else lo = q;
      }
      if (lo < len) {
        len = lo;
        what = groundAt(a.x + dx * lo, a.z + dz * lo) < WATER ? 'water' : 'earth';
        root = null;
      }
      break;
    }
    if (s >= to) break;
    was = s;
  }
  return [len, what, root];
}
