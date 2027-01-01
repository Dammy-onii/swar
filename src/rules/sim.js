// Combat rules for mages in free flight. No rendering, no DOM: step(world, inputs)
// is all there is, so the same code can later run on a server for online duels.

import { groundAt, rooted, openGround, inBush, inLeaves, bushesNear, CANOPY, WATER } from './terrain.js';
import { LIGHT, WEAPONS } from './weapons.js';
import { TRICKS, haste, stepTricks, veiled } from './character-magic.js';

export const DT = 1 / 60;
export const SKY = { low: -100, high: 100, edge: 45 }; // a storm rings the sky at `world.radius`; `edge` is how far out from it you are warned
export const RADIUS = 300; // where the storm stands unless a level asks for more room
export const STAND = 1; // from the hips to the soles
export const FLING = 1.05; // seconds the storm has hold of you
const RUN = 0.74; // running pace, as a share of flying
export const ELEMENTS = ['fire', 'frost', 'storm'];

export const SPELLS = {
  beam: {
    name: 'Sunder Beam',
    runes: ['fire', 'fire'],
    mana: 42,
    windup: 0.85,
    text: 'Cuts through a whole line, and burns wards away',
  },
  burst: {
    name: 'Cloudburst',
    runes: ['fire', 'frost'],
    mana: 22,
    windup: 0.16,
    text: 'Throws everyone back and leaves you hidden in a cloud that refills your mana',
  },
  seekers: {
    name: 'Firefly Guard',
    runes: ['fire', 'storm'],
    mana: 28,
    windup: 0.24,
    text: 'Six sparks circle you. They eat shots, and leap at anyone who comes near',
  },
  lance: {
    name: 'Ice Lance',
    runes: ['frost', 'frost'],
    mana: 28,
    windup: 0.32,
    text: 'Long range. Goes straight through, freezing everyone in its path',
  },
  // What the gun and the staff reach across the sky with, as the Vanguard does with a lance.
  longshot: {
    name: 'Long Shot',
    runes: ['frost', 'frost'],
    mana: 26,
    windup: 0.3,
    text: 'Long range. One huge round, almost too fast to dodge, straight through everyone in line',
  },
  starspear: {
    name: 'Star Spear',
    runes: ['frost', 'frost'],
    mana: 24,
    windup: 0.4,
    text: 'Long range. Crosses the whole sky, bends after its target, and bursts',
  },
  airburst: {
    name: 'Rifle Grenade',
    runes: ['fire', 'fire'],
    mana: 26,
    windup: 0.22,
    text: 'Long range. Follows its target and goes off beside them, so a near miss still hurts',
  },
  salvo: {
    name: 'Hunting Rounds',
    runes: ['storm', 'storm'],
    mana: 30,
    windup: 0.3,
    text: 'Long range. Six rounds that each hunt down an enemy in sight',
  },
  blizzard: {
    name: 'Snow Globe',
    runes: ['frost', 'storm'],
    mana: 30,
    windup: 0.32,
    text: 'Catches shots inside it, then throws them all back',
  },
  lightning: {
    name: 'Chain Lightning',
    runes: ['storm', 'storm'],
    mana: 30,
    windup: 0.55,
    text: 'Jumps from the first enemy it hits to four more',
  },
  // A third rune turns a pair into something bigger, for about twice the mana.
  meteor: {
    name: 'Sunfall',
    runes: ['fire', 'fire', 'fire'],
    mana: 60,
    windup: 0.75,
    text: 'A falling sun that bursts wide',
  },
  phoenix: {
    name: 'Phoenix',
    runes: ['fire', 'fire', 'frost'],
    mana: 55,
    windup: 0.4,
    text: 'Heals you. Fall within ten seconds and you rise again',
  },
  swarm: {
    name: 'Comet Swarm',
    runes: ['fire', 'fire', 'storm'],
    mana: 52,
    windup: 0.4,
    text: 'Two comets for every enemy in sight',
  },
  nova: {
    name: 'Frost Nova',
    runes: ['fire', 'frost', 'frost'],
    mana: 46,
    windup: 0.28,
    text: 'Freezes everyone close. Shatter one and the shards cut the rest',
  },
  trinity: {
    name: 'Trinity',
    runes: ['fire', 'frost', 'storm'],
    mana: 62,
    windup: 0.55,
    text: 'One comet of each element',
  },
  blink: {
    name: 'Storm Step',
    runes: ['fire', 'storm', 'storm'],
    mana: 38,
    windup: 0.14,
    text: 'Flash to your rival, and leave a ghost for the others to chase',
  },
  volley: {
    name: 'Winter Volley',
    runes: ['frost', 'frost', 'frost'],
    mana: 56,
    windup: 0.5,
    text: 'Five lances side by side, each straight through',
  },
  hail: {
    name: 'Hailstorm',
    runes: ['frost', 'frost', 'storm'],
    mana: 44,
    windup: 0.25,
    text: 'A stream of slowing ice, fired on the move',
  },
  maelstrom: {
    name: 'Maelstrom',
    runes: ['frost', 'storm', 'storm'],
    mana: 58,
    windup: 0.4,
    text: 'Drags everyone into one place, then collapses',
  },
  thunder: {
    name: 'Thunderhead',
    runes: ['storm', 'storm', 'storm'],
    mana: 58,
    windup: 0.5,
    text: 'Lightning that hunts from above',
  },
  ...TRICKS,
};
// What anyone may weave. The tricks belong to the player's fighters, each of whom carries a book of their own instead.
const OWN = new Set(['longshot', 'starspear', 'airburst', 'salvo']);
export const COMMON = Object.keys(SPELLS).filter((id) => !SPELLS[id].trick && !OWN.has(id));

const count = (runes, e) => runes.filter((r) => r === e).length;
// Could these runes still become, or are they already, something in the book?
export const leadsTo = (runes, id) => ELEMENTS.every((e) => count(runes, e) <= count(SPELLS[id].runes, e));
export function spellFor(runes, book = COMMON) {
  if (runes.length < 2) return null; // two runes or three, in any order
  const key = [...runes].sort((a, b) => ELEMENTS.indexOf(a) - ELEMENTS.indexOf(b)).join();
  return book.find((id) => SPELLS[id].runes.join() === key) ?? null;
}
export const spellCost = (m, spell) => SPELLS[spell].mana * m.mods.cost * (m.surge ? 0.4 : 1);

export const MAX_SPEED = 31;
export const BEAM = { time: 0.75, range: 170, r: 1.9 };
export const BOLT_SPEED = WEAPONS.rifle.speed;
export const LANCE_SPEED = 150;
// How fast what a spell throws goes, for leading a moving target. 0 lands at once.
export const SPELL_SPEED = {
  lance: LANCE_SPEED,
  longshot: 320,
  starspear: 140,
  airburst: 120,
  meteor: 58,
  beam: 0,
  lightning: 0,
};
export const BURST_RADIUS = 12;
export const WARD_TIME = 2.6;
export const WARD_COOLDOWN = 6;
export const RISE_TIME = 10; // seconds a phoenix watches over you
const RISE = 0.4; // the health you come back with
const SPARKS = { n: 6, reach: 44, guard: 5.5, life: 11 }; // fireflies: how many, how far they leap, how close they let shots come
const HAZE = { r: 11, life: 5 }; // the cloud a Cloudburst leaves
export const GHOST = 3.5; // seconds a Storm Step's ghost lasts
export const LUNGE = 18; // how far away a strike can start
export const ROLL_TIME = 0.42;
const ROLL_COOLDOWN = 0.85;
export const SURGE_AT = 95; // mana needed to surge
export const dashCooldown = (m) => 1.15 * m.mods.dashCd;
export const rollCooldown = (m) => ROLL_COOLDOWN * m.mods.rollCd;
const LED = 0.65; // what gets through to someone fighting under a commander
const WIND = 0.2; // most a head or tail wind can take or give, as a share of speed
const DRAG = 4.5; // how fast speed above your limit bleeds off, so dives and dashes carry
const PUSH = 11; // how quickly flight picks up: lower is heavier
const BRAKE = 5.8; // how quickly it stops when you let go: lower drifts further
const DASH_TIME = 0.24;
const DASH_SPEED = 80;
const ROLL_SPEED = 46;
const GALE = { r: 17, force: 62 }; // how far a Gale Break reaches, and how hard it throws
const PIERCING = new Set(['lance', 'longshot']);
const BURSTS = {
  meteor: { r: 12, force: 40 },
  starspear: { r: 6, force: 16 },
  airburst: { r: 9, force: 24 },
}; // shots that go off where they land
// A shot fired with somebody in the sights bends after them, this many radians a second, and carries on for this many seconds.
// It is a help over distance and no more: up close there is next to none of it, and a roll or a dash at the right moment slips it.
const HOME = { seeker: 4.4, trinity: 2.4, meteor: 0.8, orb: 1.5, starspear: 0.9 }; // these look for somebody by themselves
const BEND = {
  bolt: [1.9, 2.6],
  ball: [1.2, 1.9],
  orb: [3, 3.8],
  lance: [1.7, 2.4],
  longshot: [0.6, 1.2],
  starspear: [1.8, 2.7],
  airburst: [1.4, 2.6],
  meteor: [1.4, 4],
};
const NIMBLE = 2; // seconds a gunner's rounds hit harder after a dodge
const SPIN = 1.4; // seconds of holding the trigger before a gunner's rifle is at full pace
const ECHO = 3; // staff bolts that carry the element of the last spell
const MOMENTUM = { time: 3, gain: 1.3 }; // for going from gun to blade to spell
const GUN = new Set(['bolt', 'ball', 'orb']);
const SHOWN = 1.6; // seconds a shot, a spell or a blow gives you away for, if you were hiding in a bush
const STEER = 17; // how quickly the body answers the stick: eases every start, turn and stop
const PERFECT = 0.32; // a ward raised this late is a perfect one
// The element a spell carries, which decides how it reacts with what is already on the target.
const ELEMENT_OF = {
  beam: 'fire',
  seeker: 'fire',
  airburst: 'fire',
  meteor: 'fire',
  phoenix: 'fire',
  lance: 'frost',
  starspear: 'frost',
  blizzard: 'frost',
  nova: 'frost',
  hail: 'frost',
  lightning: 'storm',
  thunder: 'storm',
  blink: 'storm',
  maelstrom: 'storm',
};
const PLAIN = new Set(['bolt', 'ball', 'orb', 'strike', 'quake', 'burn', 'barrage']); // not woven, so spell boons leave them alone

const baseMods = () => ({
  damage: 1,
  power: 1,
  twin: false,
  regen: 1,
  dashCd: 1,
  rollCd: 1,
  wardTime: 1,
  speed: 1,
  freeze: 1,
  area: 1,
  leech: 0,
  cost: 1,
  strike: 1,
  boost: 1,
  maxMana: 100,
  gun: 1, // what plain shots do
  castTime: 1,
  gunner: false, // Verdant Warden: spins up, fires in the middle of a dash, and hits harder after a dodge
  echo: false, // Moonvale Scholar: casts at full speed, and each spell charges the next staff bolts
  momentum: false, // the Vanguard: changing between gun, blade and spell makes everything hit harder
});

export function random(w) {
  w.seed = (w.seed + 0x6d2b79f5) >>> 0;
  let t = w.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function createWorld(seed = 1, radius = RADIUS) {
  return {
    time: 0,
    radius,
    seed: seed >>> 0,
    sky: seed >>> 0,
    nextId: 1,
    mages: [],
    shots: [],
    haze: [], // clouds a Cloudburst left behind
    ghosts: [], // what a Storm Step leaves for others to chase
    clouds: null,
    rocks: ruins(seed >>> 0, radius),
    cells: new Map(),
    wear: new Map(),
    gone: new Set(),
    falls: [], // trees on their way down
    barrage: null,
    events: [],
  }; // wear and gone: what has been done to the trees, boulders and ruins
}
export const MOST_RUINS = 16;

// Floating ruins: solid ground in the air, for landmarks and for cover. They keep clear of where duels start.
function ruins(seed, radius) {
  const g = { seed: (seed ^ 0x51f15e) >>> 0 },
    rocks = [];
  const n = MOST_RUINS * Math.min(1, radius / 480);
  for (let i = 0; i < Math.round(n); i++) {
    const a = ((i + (random(g) - 0.5) * 0.6) / n) * Math.PI * 2,
      d = i % 2 ? 150 + random(g) * (radius - 215) : 62 + random(g) * 50;
    const k = {
      id: `ruin${i}`,
      ruin: true,
      stone: true,
      x: Math.cos(a) * d,
      y: -34 + random(g) * 92,
      z: Math.sin(a) * d,
      r: 8 + random(g) * 7,
      seed: Math.floor(random(g) * 1e6),
    };
    k.hp = 50 + k.r * 9;
    rocks.push(k);
  }
  return rocks;
}
// How far a line from a point runs before stone stops it. dx,dy,dz is a unit vector.
export function openLine(w, a, dx, dy, dz, len) {
  w.struck = 'stone';
  w.root = null;
  for (const k of w.rocks) {
    const x = k.x - a.x,
      y = k.y - a.y,
      z = k.z - a.z,
      t = x * dx + y * dy + z * dz,
      off = k.r * k.r - (x * x + y * y + z * z - t * t);
    if (off <= 0 || t <= 0) continue;
    const hit = Math.max(0, t - Math.sqrt(off));
    if (hit >= len) continue;
    len = hit;
    w.root = k;
  }
  if (w.bare) return len; // open sky all the way down, for tests
  const [far, what, root] = openGround(a, dx, dy, dz, len, w.gone);
  if (what) {
    w.struck = what;
    w.root = root;
  }
  return far;
}
export function inSight(w, a, b) {
  const x = b.x - a.x,
    y = b.y - a.y,
    z = b.z - a.z,
    d = Math.hypot(x, y, z) || 1;
  return openLine(w, a, x / d, y / d, z / d, d) >= d;
}
// Trees, boulders and ruins are cover, not walls: enough punishment brings them down.
function wreck(w, t, amount, x, y, z, dx, dz) {
  if (!t || w.gone.has(t.id)) return;
  const worn = (w.wear.get(t.id) ?? 0) + amount;
  w.wear.set(t.id, worn);
  const l = Math.hypot(dx, dz) || 1,
    data = { root: t.id, stone: !!t.stone, ruin: !!t.ruin, x, y, z, dx: dx / l, dz: dz / l };
  if (worn < t.hp) return emit(w, 'chip', { ...data, worn: worn / t.hp });
  w.gone.add(t.id);
  if (t.ruin) w.rocks = w.rocks.filter((k) => k !== t);
  else if (!t.stone && !t.hard) w.falls.push({ t, dx: data.dx, dz: data.dz, a: 0.03, v: 0.12, hit: [] });
  emit(w, 'fell', { ...data, x: t.x, y: t.y, z: t.z });
}
// A falling tree crushes whoever is under it, and knocks about what it lands on. It turns faster the further over it is.
export function topple(f, dt) {
  f.v += (0.5 + Math.sin(f.a) * 3.4) * dt;
  f.a += f.v * dt;
}
const TIMBER = 14;
function stepFalls(w, dt) {
  for (const f of w.falls) {
    topple(f, dt);
    const { t } = f,
      x = f.dx * Math.sin(f.a),
      y = Math.cos(f.a),
      z = f.dz * Math.sin(f.a);
    if (f.a > 0.3)
      for (const m of w.mages) {
        if (!m.alive || f.hit.includes(m.id)) continue;
        const along = Math.max(0, Math.min(t.h, (m.x - t.x) * x + (m.y - t.y) * y + (m.z - t.z) * z));
        if (Math.hypot(t.x + x * along - m.x, t.y + y * along - m.y, t.z + z * along - m.z) > t.r + m.size) continue;
        f.hit.push(m.id);
        if (hurt(w, m, TIMBER, null, 'timber')) push(m, f.dx, -0.2, f.dz, 20);
      }
    if (f.a < 1.4) continue;
    f.done = true;
    const end = { x: t.x + f.dx * t.h * 0.75, z: t.z + f.dz * t.h * 0.75 };
    wreckRound(w, { ...end, y: groundAt(end.x, end.z) + 1 }, 3, 18);
  }
  w.falls = w.falls.filter((f) => !f.done);
}
function wreckRound(w, at, r, amount) {
  for (const k of w.rocks) {
    const x = k.x - at.x,
      y = k.y - at.y,
      z = k.z - at.z,
      d = Math.hypot(x, y, z) || 1,
      n = k.r / d;
    if (d < r + k.r) wreck(w, k, amount, k.x - x * n, k.y - y * n, k.z - z * n, x, z);
  }
  if (w.bare || at.y - r > CANOPY) return;
  for (let i = -Math.ceil(r / 20); i <= Math.ceil(r / 20); i++)
    for (let j = -Math.ceil(r / 20); j <= Math.ceil(r / 20); j++) near.add(at.x + i * 20, at.z + j * 20, w.gone);
  for (const t of near.take()) {
    const y = Math.max(t.y, Math.min(t.top, at.y)),
      x = t.x - at.x,
      z = t.z - at.z,
      d = Math.hypot(x, y - at.y, z);
    if (d < r + t.r) wreck(w, t, amount * (1 - (0.5 * d) / (r + t.r)), t.x, y, t.z, x, z);
  }
  // Bushes have no strength at all: whatever goes off beside one flattens it.
  if (amount > 12)
    for (const b of bushesNear(at.x, at.z, w.gone))
      if (Math.hypot(b.x - at.x, b.y + 1 - at.y, b.z - at.z) < r * 0.8) {
        w.gone.add(b.id);
        emit(w, 'mown', { x: b.x, y: b.y + 1, z: b.z });
      }
}
const near = {
  set: new Set(),
  add(x, z, gone) {
    for (const t of rooted(x, z, gone)) this.set.add(t);
  },
  take() {
    const all = [...this.set];
    this.set.clear();
    return all;
  },
};
// Thrown, stunned or dashing into something breaks it. Merely brushing past does not.
const RAM = -28,
  ramming = (m) => m.stunT > 0 || m.flingT > 0 || m.dashT > 0;
// A dash covers more than the width of a trunk in one step, so stop it at the near side of the first thing in its way.
function sweep(w, m) {
  const dx = m.x - m.px,
    dz = m.z - m.pz,
    far = dx * dx + dz * dz;
  if (far < 0.8) return;
  let first = 1;
  for (const t of rooted(m.x, m.z, w.gone)) {
    const x = m.px - t.x,
      z = m.pz - t.z,
      r = t.r + 0.6 - 0.02, // a touch inside, so what follows feels the contact
      C = x * x + z * z - r * r,
      B = x * dx + z * dz,
      D = B * B - far * C;
    if (C < 0 || B >= 0 || D <= 0) continue;
    const k = (-B - Math.sqrt(D)) / far;
    if (k < first && m.py + (m.y - m.py) * k - STAND * 0.8 <= t.top) first = k;
  }
  if (first === 1) return;
  m.x = m.px + dx * first;
  m.y = m.py + (m.y - m.py) * first;
  m.z = m.pz + dz * first;
}
// Keep someone inside the storm and outside the stone.
function hold(w, m) {
  const d = Math.hypot(m.x, m.z);
  if (d > w.radius) {
    m.x *= w.radius / d;
    m.z *= w.radius / d;
  }
  for (const k of w.rocks) {
    const x = m.x - k.x,
      y = m.y - k.y,
      z = m.z - k.z,
      l = Math.hypot(x, y, z) || 1,
      gap = k.r + m.size - l;
    if (gap <= 0) continue;
    m.x += (x / l) * gap;
    m.y += (y / l) * gap;
    m.z += (z / l) * gap;
    const into = (m.vx * x + m.vy * y + m.vz * z) / l; // slide along the face, losing only what ran into it
    if (into < 0) {
      if (into < -26) emit(w, 'bump', { id: m.id, ...spot(m) });
      if (into < RAM && ramming(m)) wreck(w, k, -into * 0.5, m.x, m.y, m.z, -x, -z);
      m.vx -= (x / l) * into;
      m.vy -= (y / l) * into;
      m.vz -= (z / l) * into;
    }
  }
  if (w.bare || m.y > CANOPY) return;
  sweep(w, m);
  for (let again = 0; again < 3; again++)
    for (const t of rooted(m.x, m.z, w.gone)) {
      // trunks and boulders: round them, not through them
      const x = m.x - t.x,
        z = m.z - t.z,
        l = Math.hypot(x, z) || 1,
        gap = t.r + 0.6 - l;
      if (gap <= 0 || m.y - STAND * 0.8 > t.top) continue;
      m.x += (x / l) * gap;
      m.z += (z / l) * gap;
      const into = (m.vx * x + m.vz * z) / l;
      if (into < RAM && ramming(m)) wreck(w, t, -into * (m.dashT > 0 ? 0.3 : 0.6), m.x, m.y, m.z, -x, -z);
      if (into < 0) {
        if (into < -20 && m.bumpT <= 0) {
          m.bumpT = 0.5;
          emit(w, 'bump', { id: m.id, wood: !t.stone, ...spot(m) });
        }
        m.vx -= (x / l) * into;
        m.vz -= (z / l) * into;
      }
    }
}
// Hidden from anyone hunting: in cloud, up among the leaves, or down in a bush and keeping quiet.
export const inThicket = (w, m) => !w.bare && inBush(m, w.gone);
export const inCover = (w, m) =>
  veiled(m) || inCloud(w, m) || (!w.bare && (inLeaves(m, w.gone) || (m.shownT <= 0 && inBush(m, w.gone))));
// Nobody finds someone in cover without all but stepping on them, and a veil fools them even then.
const FOUND = 4.5;
export const hides = (w, m, from) => inCover(w, m) && (veiled(m) || gap(m, from) > FOUND);

// Cover is dealt out over a grid: the same square of sky always holds the same cloud.
export const CELL = 58;
export function cloudAt(w, i, j) {
  const key = `${i},${j}`;
  if (!w.cells.has(key)) {
    const g = { seed: (w.sky ^ Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0 };
    random(g);
    const c = {
      key,
      x: (i + (random(g) - 0.5) * 0.6) * CELL,
      y: -18 + random(g) * 98,
      z: (j + (random(g) - 0.5) * 0.6) * CELL,
      r: 8 + random(g) * 7,
      seed: g.seed,
    };
    w.cells.set(key, random(g) < 0.18 || Math.hypot(c.x, c.z) < 30 || Math.hypot(c.x, c.z) > w.radius - 10 ? null : c); // the odd gap, and clear air to start in
  }
  return w.cells.get(key);
}

// The wind veers slowly, gusts, and blows harder the higher you go. Returns x and z, length 0 to 1.
export function windAt(w, y) {
  if (w.still) return [0, 0];
  const a = (w.sky % 628) / 100 + w.time * 0.035,
    gust = 0.62 + 0.24 * Math.sin(w.time * 0.7) + 0.14 * Math.sin(w.time * 1.9 + 1);
  const s = (w.gale ?? 1) * gust * (0.45 + 0.55 * Math.max(0, Math.min(1, (y - SKY.low) / (SKY.high - SKY.low))));
  return [Math.cos(a) * s, Math.sin(a) * s];
}

export function addMage(
  w,
  {
    team,
    x = 0,
    y = 0,
    z = 0,
    hp = 100,
    element = 'fire',
    mods = {},
    size = 1,
    aura = 0,
    weapon = 'rifle',
    book = COMMON,
  },
) {
  const m = {
    id: w.nextId++,
    team,
    x,
    y,
    z,
    px: x,
    py: y,
    pz: z,
    vx: 0,
    vy: 0,
    vz: 0,
    ax: 0,
    ay: 0,
    az: z > 0 ? -1 : 1,
    hp,
    maxHp: hp,
    mana: (mods.maxMana ?? 100) * 0.6,
    maxMana: mods.maxMana ?? 100,
    element,
    runes: [],
    alive: true,
    casting: null,
    beam: null,
    boltCd: 0,
    volley: 0,
    volleyT: 0,
    dashT: 0,
    dashCd: 0,
    weapon,
    book,
    shownT: 0,
    spin: 0,
    nimbleT: 0,
    charge: null, // { el, n }: staff bolts still carrying the last spell
    momentumT: 0,
    last: '', // what last did harm: gun, blade or spell
    dashX: 0,
    dashY: 0,
    dashZ: 0,
    wardT: 0,
    wardCd: 0,
    slowT: 0,
    rootT: 0,
    warding: false,
    wardAge: 9,
    rollT: 0,
    rollCd: 0,
    rollX: 0,
    rollY: 0,
    rollZ: 0,
    stunT: 0,
    burnT: 0,
    burnBite: 0,
    burnBy: 0,
    size,
    aura,
    led: false,
    strike: null,
    strikeCd: 0,
    chain: 0,
    chainT: 0,
    stream: null,
    surge: false,
    boosting: false,
    gathering: false,
    cloudy: false,
    draft: false,
    headwind: 0,
    edge: 0,
    ground: false,
    wet: false,
    alt: 99,
    bumpT: 0,
    flingT: 0,
    steer: [0, 0, 0],
    riseT: 0,
    saves: mods.saves ?? 0,
    fx: 0,
    fy: 0,
    fz: 0,
    wx: 0,
    wz: 0,
    combo: 0,
    comboT: 0,
    mods: { ...baseMods(), ...mods },
  };
  w.mages.push(m);
  return m;
}

// roll is a direction [x,y,z] or null; boost and wardHold are held down, the rest are presses.
// mx,my,mz is the wished flight direction; ax,ay,az the direction of aim (unit).
export const noInput = () => ({
  mx: 0,
  my: 0,
  mz: 0,
  ax: 0,
  ay: 0,
  az: 1,
  mark: 0, // the id of whoever is in the sights
  bolt: false,
  cast: false,
  dash: false,
  boost: false,
  roll: null,
  ward: false,
  wardHold: false,
  strike: false,
  surge: false,
  runes: [],
});

const emit = (w, type, data) => w.events.push({ type, ...data });
const spot = (m) => ({ x: m.x, y: m.y, z: m.z });
const within = (c, m) => !!c && Math.hypot(m.x - c.x, m.y - c.y, m.z - c.z) < c.r;
export function inCloud(w, m) {
  if (w.clouds) return w.clouds.some((c) => within(c, m)); // a fixed set, for tests
  if (w.haze.some((c) => within(c, m))) return true;
  const i = Math.round(m.x / CELL),
    j = Math.round(m.z / CELL);
  for (let a = i - 1; a <= i + 1; a++)
    for (let b = j - 1; b <= j + 1; b++) if (within(cloudAt(w, a, b), m)) return true;
  return false;
}
const gain = (m, n) => {
  m.mana = Math.min(m.maxMana, m.mana + n);
};
const stun = (m, t) => {
  m.stunT = Math.max(m.stunT, t);
  m.casting = m.beam = m.stream = m.strike = null;
};

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// Distance from point o to the segment a + d * [0, len], d a unit vector.
function offLine(o, a, dx, dy, dz, len) {
  const ox = o.x - a.x,
    oy = o.y - a.y,
    oz = o.z - a.z;
  const t = Math.max(0, Math.min(len, ox * dx + oy * dy + oz * dz));
  return Math.hypot(ox - dx * t, oy - dy * t, oz - dz * t);
}

function hurt(w, m, amount, by, kind, el = ELEMENT_OF[kind], heavy = false) {
  if (!m.alive || m.dashT > 0) return false;
  const src = w.mages.find((o) => o.id === by);
  // Which way it came from, so whoever is hit can be seen to feel it.
  const fx = src ? src.x - m.x : 0,
    fy = src ? src.y - m.y : 0,
    fz = src ? src.z - m.z : 0,
    fl = Math.hypot(fx, fy, fz) || 1,
    from = { dx: fx / fl, dy: fy / fl, dz: fz / fl };
  if (m.wardT > 0 && kind === 'beam') {
    // A beam eats a ward away. Once it is through, it is through.
    m.wardT -= 0.07;
    if (m.wardT > 0) emit(w, 'block', { id: m.id, by, kind, ...spot(m), ...from });
    else {
      m.wardT = 0;
      m.warding = false;
      emit(w, 'wardbreak', { id: m.id, ...spot(m) });
    }
    return false;
  }
  if (m.wardT > 0) {
    if (kind !== 'burn') {
      push(m, -fx, -fy, -fz, kind === 'beam' ? 2.5 : 7);
      emit(w, 'block', { id: m.id, by, kind, ...spot(m), ...from });
    }
    return false;
  }
  if (kind !== 'burn') {
    // Elements react with what is already on the target.
    let reaction = null;
    if (m.rootT > 0 && (el === 'fire' || heavy)) {
      reaction = 'Shatter';
      amount = amount * 1.5 + 6;
      m.rootT = 0;
    } else if (m.burnT > 0 && el === 'storm') {
      reaction = 'Overload';
      amount += 10;
      m.burnT = 0;
    } else if (m.slowT > 0 && el === 'storm') {
      reaction = 'Conduct';
      stun(m, 0.6);
      m.slowT = 0;
    }
    if (reaction === 'Shatter') shards(w, m, by);
    if (reaction) emit(w, 'combo', { id: m.id, by, name: reaction, ...spot(m) });
    if (el === 'fire') {
      m.burnT = 2;
      m.burnBy = by;
      m.slowT = 0;
    }
    if (src) {
      src.combo++;
      src.comboT = 2.8;
      amount *= 1 + Math.min(0.4, (src.combo - 1) * 0.02);
    }
  }
  if (src?.mods.momentum && kind !== 'burn') {
    const now = GUN.has(kind) ? 'gun' : kind === 'strike' || kind === 'quake' ? 'blade' : 'spell';
    if (src.last && src.last !== now) {
      if (src.momentumT <= 0) emit(w, 'momentum', { id: src.id, ...spot(src) });
      src.momentumT = MOMENTUM.time;
    }
    src.last = now;
    if (src.momentumT > 0) amount *= MOMENTUM.gain;
  }
  if (src && GUN.has(kind)) amount *= src.mods.gun;
  if (src) amount *= src.mods.damage * (src.surge ? 1.25 : 1) * (PLAIN.has(kind) ? 1 : src.mods.power);
  if (m.led) amount *= LED;
  if (amount > 11) m.combo = 0; // a solid hit ends your own streak
  m.hp -= amount;
  emit(w, 'hurt', { id: m.id, by, kind, amount, ...spot(m), ...from });
  if (src?.alive && src.mods.leech && !PLAIN.has(kind)) src.hp = Math.min(src.maxHp, src.hp + amount * src.mods.leech);
  if (m.hp <= 0 && (m.riseT > 0 || m.saves > 0)) {
    rise(w, m);
    return true;
  }
  if (m.hp <= 0) {
    m.hp = 0;
    m.alive = false;
    m.casting = m.beam = m.stream = m.strike = null;
    m.surge = m.boosting = false;
    m.runes = [];
    emit(w, 'death', { id: m.id, by, ...spot(m) });
    if (m.aura) {
      emit(w, 'rout', { id: m.id, ...spot(m) });
      for (const o of w.mages)
        if (o !== m && o.alive && o.team === m.team && Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z) < m.aura) {
          o.led = false;
          stun(o, 1.8);
        }
    } // with the commander down, the rest falter
  }
  return true;
}

// What a shattered enemy does to the ones beside it.
function shards(w, m, by) {
  const src = w.mages.find((o) => o.id === by);
  if (!src) return;
  const near = w.mages.filter((o) => o !== m && o.alive && o.team === m.team && gap(o, m) < 11);
  emit(w, 'shards', { id: m.id, team: src.team, ...spot(m) });
  for (const o of near) if (hurt(w, o, 9, by, 'shards')) o.slowT = Math.max(o.slowT, 1.2);
}
// Back from the edge: a phoenix's gift, or a boon's.
function rise(w, m) {
  if (m.riseT > 0) m.riseT = 0;
  else m.saves--;
  m.hp = m.maxHp * RISE;
  m.burnT = m.slowT = m.rootT = m.stunT = 0;
  emit(w, 'rise', { id: m.id, ...spot(m) });
  blast(w, m.id, m.team, m, 12, 16, 'phoenix', 40);
}

function push(m, x, y, z, force) {
  const d = Math.hypot(x, y, z) || 1;
  m.vx += (x / d) * force;
  m.vy += (y / d) * force;
  m.vz += (z / d) * force;
}

// None within 30 m of whoever is in the sights, all of it from 65 m.
function farHelp(w, m) {
  const o = w.mages.find((e) => e.id === m.mark);
  return o ? Math.max(0, Math.min(1, (gap(o, m) - 30) / 35)) : 0;
}
function shoot(w, m, type, x, y, z, speed, extra) {
  const l = Math.hypot(x, y, z) || 1;
  x /= l;
  y /= l;
  z /= l;
  const sx = m.x + x * 1.8,
    sy = m.y + y * 1.8,
    sz = m.z + z * 1.8;
  w.shots.push({
    id: w.nextId++,
    type,
    owner: m.id,
    team: m.team,
    x: sx,
    y: sy,
    z: sz,
    px: sx,
    py: sy,
    pz: sz,
    vx: x * speed,
    vy: y * speed,
    vz: z * speed,
    r: 0.55,
    dmg: 5,
    life: 1.3,
    ...extra,
    ...(m.mark &&
      BEND[type] && {
        chase: m.mark,
        life: BEND[type][1],
        bend: Math.max(HOME[type] ?? 0, BEND[type][0] * farHelp(w, m)),
      }),
  });
}

// Everything hostile within r of a point.
function blast(w, by, team, at, r, dmg, kind, force, then) {
  emit(w, 'blast', { kind, team, r, x: at.x, y: at.y, z: at.z });
  wreckRound(w, at, r, dmg * 2.2);
  for (const o of w.mages) {
    const x = o.x - at.x,
      y = o.y - at.y,
      z = o.z - at.z;
    if (o.team === team || !o.alive || Math.hypot(x, y, z) > r + o.size || !hurt(w, o, dmg, by, kind)) continue;
    push(o, x, y, z, force);
    then?.(o);
  }
}
// Artillery: now and then a shell comes down near somebody, on either side. The place is marked before it lands, and it hurts
// whoever is still there. `w.barrage` is null where there are no guns.
export const BARRAGE = { warn: 2.1, r: 8.5 };
export const openFire = (w, every, dmg) => {
  w.barrage = { every, dmg, next: every * 1.4, shells: [] };
};
// Somebody has called for the guns: a handful of shells, close together, on one spot.
export function callShells(w, at, n = 3) {
  if (!w.barrage) return;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + random(w) * 2,
      d = i ? 5 + random(w) * 4 : 0,
      x = at.x + Math.cos(a) * d,
      z = at.z + Math.sin(a) * d,
      floor = w.bare ? -1e9 : groundAt(x, z),
      ground = at.y - floor < 16,
      s = { x, z, y: ground ? floor : at.y, ground, r: BARRAGE.r, t: BARRAGE.warn + i * 0.3 };
    w.barrage.shells.push(s);
    emit(w, 'incoming', { x, y: s.y, z, ground });
  }
}
function stepBarrage(w, dt) {
  const b = w.barrage;
  if (!b) return;
  if ((b.next -= dt) <= 0) {
    b.next = b.every * (0.7 + random(w) * 0.6);
    const up = w.mages.filter((m) => m.alive);
    if (up.length) {
      const m = up[Math.floor(random(w) * up.length)],
        a = random(w) * Math.PI * 2,
        d = 5 + random(w) * 12,
        x = m.x + Math.cos(a) * d,
        z = m.z + Math.sin(a) * d,
        floor = w.bare ? -1e9 : groundAt(x, z),
        ground = m.y - floor < 16,
        s = { x, z, y: ground ? floor : m.y + (random(w) - 0.5) * 8, ground, r: BARRAGE.r, t: BARRAGE.warn };
      b.shells.push(s);
      emit(w, 'incoming', { x, y: s.y, z, ground });
    }
  }
  for (const s of b.shells) if ((s.t -= dt) <= 0) blast(w, -1, -1, s, s.r, b.dmg, 'barrage', 20);
  b.shells = b.shells.filter((s) => s.t > 0);
}
// One pull of the trigger.
function fire(w, m) {
  const { weapon } = m,
    { reload, speed } = WEAPONS[weapon],
    h = Math.hypot(m.ax, m.az) || 1,
    aim = (side) => [m.ax - (m.az / h) * side, m.ay, m.az + (m.ax / h) * side];
  m.volley = m.volleyT > 0 ? (m.volley + 1) % 3 : 0;
  m.spin = m.volleyT > 0 ? Math.min(1, m.spin + reload / SPIN) : 0;
  m.volleyT = reload + 0.4;
  m.boltCd = (weapon === 'rifle' || !m.mods.twin ? reload : reload * 0.8) * (m.mods.gunner ? 1 - 0.4 * m.spin : 1);
  m.shownT = SHOWN;
  const nimble = m.nimbleT > 0,
    full = weapon === 'longrifle' && (m.volley === 2 || nimble), // every third round in a run carries a double charge
    { charge } = m;
  if (weapon === 'longrifle')
    for (const side of m.magic?.triple > 0 ? [-0.06, 0, 0.06] : [0])
      shoot(w, m, 'ball', ...aim(side + (random(w) - 0.5) * 0.012), speed, {
        dmg: (m.volley === 2 ? 6.4 : 3.2) * (nimble ? 1.5 : 1) * (m.magic?.triple > 0 ? 0.55 : 1),
        life: 0.9,
        r: 0.55,
        full,
        home: m.magic?.triple > 0 ? 1.6 : 0,
      });
  else if (weapon === 'staff') {
    shoot(w, m, 'orb', ...aim(0), speed, {
      dmg: charge ? 12 + 9 * m.mods.power : 12,
      life: 2.2,
      r: 0.8,
      el: charge?.el,
    });
    if (charge && --charge.n <= 0) m.charge = null;
  } else
    for (const s of m.mods.twin ? [-0.012, 0.012] : [0])
      shoot(w, m, 'bolt', ...aim(s), speed, { dmg: m.mods.twin ? 3.2 : 5 });
  emit(w, 'bolt', { id: m.id, weapon, full, ...spot(m), ax: m.ax, ay: m.ay, az: m.az });
}
const freeze = (w, o, t) => {
  o.rootT = t;
  o.casting = o.beam = o.stream = o.strike = null;
  emit(w, 'freeze', { id: o.id, ...spot(o) });
};
function nearest(w, m, reach, facing = -1) {
  let foe = null,
    best = reach;
  for (const o of w.mages) {
    const x = o.x - m.x,
      y = o.y - m.y,
      z = o.z - m.z,
      d = Math.hypot(x, y, z);
    if (o.alive && o.team !== m.team && d < best && (d < 6 || (x * m.ax + y * m.ay + z * m.az) / d > facing)) {
      foe = o;
      best = d;
    }
  }
  return foe;
}

// What a caster's staff keeps of the spell that has just left it.
const echo = (m, spell) => {
  if (m.mods.echo) m.charge = { el: SPELLS[spell].runes[0], n: ECHO };
};
// The way to whoever is in the sights, if they are still close to where the shot is pointing and nothing is in between.
function inSights(w, m) {
  const o = m.mark && w.mages.find((e) => e.id === m.mark && e.alive);
  if (!o || inCover(w, o) || !inSight(w, m, o)) return null;
  const d = gap(o, m) || 1,
    [ax, ay, az] = [(o.x - m.x) / d, (o.y - m.y) / d, (o.z - m.z) / d];
  return ax * m.ax + ay * m.ay + az * m.az > 0.94 ? { ax, ay, az } : null;
}
function release(w, m) {
  const { spell } = m.casting,
    sure = spell === 'lightning' && inSights(w, m);
  // Lightning picks its line early, so from far off it would strike where they were. With somebody in the sights it finds them.
  if (sure) Object.assign(m, sure);
  const { ax, ay, az } = m,
    h = Math.hypot(ax, az) || 1,
    rx = -az / h,
    rz = ax / h;
  m.casting = null;
  echo(m, spell);
  const len = openLine(w, m, ax, ay, az, m.mark ? 160 : 95);
  if (spell === 'lightning' && w.root) wreck(w, w.root, 46, m.x + ax * len, m.y + ay * len, m.z + az * len, ax, az);
  emit(w, 'cast', { id: m.id, spell, ...spot(m), ax, ay, az, len });
  if (spell === 'beam') m.beam = { t: BEAM.time, bite: 0, ax, ay, az };
  else if (spell === 'burst') {
    const r = BURST_RADIUS * m.mods.area;
    wreckRound(w, m, r, 34);
    for (const o of w.mages) {
      const d = Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z);
      if (o.team !== m.team && o.alive && d < r + o.size && hurt(w, o, 16, m.id, 'burst'))
        push(o, o.x - m.x, o.y - m.y, o.z - m.z, 48);
    }
    for (const s of w.shots) if (s.team !== m.team && !ZONES.has(s.type) && gap(s, m) < r) s.life = 0;
    w.haze.push({ ...spot(m), r: HAZE.r * m.mods.area, life: HAZE.life });
  } else if (spell === 'seekers')
    for (let i = 0; i < SPARKS.n; i++)
      shoot(w, m, 'seeker', ax, ay, az, 36, {
        dmg: 6,
        life: SPARKS.life,
        r: 0.7,
        orbit: { a: (i / SPARKS.n) * Math.PI * 2, wait: 0.3 + i * 0.16 },
      });
  else if (spell === 'swarm') {
    // Two for everyone in sight, twelve at most. They fan out around the aim, then curve in, each to its own mark.
    const marks = w.mages.filter(
      (o) => o.alive && o.team !== m.team && gap(o, m) < (m.mark ? 180 : 110) && !inCover(w, o),
    );
    const n = Math.max(6, Math.min(12, marks.length * 2));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.3,
        u = Math.cos(a) * 0.65,
        v = Math.sin(a) * 0.65,
        mark = marks[i % marks.length]?.id;
      shoot(w, m, 'seeker', ax + rx * u, ay + v, az + rz * u, 40, {
        dmg: 9,
        life: m.mark ? 5 : 3.4,
        wake: m.mark ? 4.4 : 2.8,
        r: 0.7,
        mark,
      });
    }
  } else if (spell === 'lance')
    shoot(w, m, 'lance', ax, ay, az, LANCE_SPEED, { dmg: 18, r: 0.9, root: 0.95, life: 2.4 });
  else if (spell === 'longshot')
    shoot(w, m, 'longshot', ax, ay, az, SPELL_SPEED.longshot, { dmg: 34, r: 1, life: 1.2 });
  else if (spell === 'starspear')
    shoot(w, m, 'starspear', ax, ay, az, SPELL_SPEED.starspear, { dmg: 22, r: 1, life: 2.7 });
  else if (spell === 'airburst')
    shoot(w, m, 'airburst', ax, ay, az, SPELL_SPEED.airburst, { dmg: 26, r: 3.4, life: 1.6, el: 'fire' });
  else if (spell === 'salvo') {
    // Shared out among everyone in sight, whoever is in the sights first.
    const marks = w.mages
      .filter((o) => o.alive && o.team !== m.team && gap(o, m) < 220 && !inCover(w, o) && inSight(w, m, o))
      .sort((a, b) => (b.id === m.mark) - (a.id === m.mark) || gap(a, m) - gap(b, m));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2,
        u = Math.cos(a) * 0.16,
        v = Math.sin(a) * 0.16,
        chase = marks[i % marks.length]?.id ?? 0;
      shoot(w, m, 'ball', ax + rx * u, ay + v, az + rz * u, 130, { dmg: 5.2, r: 0.8, full: true });
      Object.assign(w.shots.at(-1), { chase, bend: 3.4, life: 2.2 });
    }
  } else if (spell === 'volley')
    for (let i = -2; i <= 2; i++)
      shoot(w, m, 'lance', ax + rx * i * 0.07, ay, az + rz * i * 0.07, LANCE_SPEED, { dmg: 13, r: 0.9, root: 1.1 });
  else if (spell === 'trinity')
    ELEMENTS.forEach((el, i) =>
      shoot(w, m, 'trinity', ax + rx * (i - 1) * 0.3, ay + (i === 1 ? 0.25 : 0), az + rz * (i - 1) * 0.3, 80 - i * 14, {
        dmg: 13,
        r: 0.9,
        life: 2.6,
        el,
      }),
    );
  else if (spell === 'meteor') shoot(w, m, 'meteor', ax, ay, az, 58, { dmg: 36, r: 1.8, life: 2.4 });
  else if (spell === 'hail') m.stream = { t: 1.15, bite: 0 };
  else if (spell === 'nova')
    blast(w, m.id, m.team, m, 14 * m.mods.area, 14, 'nova', 6, (o) => freeze(w, o, 1.3 * m.mods.freeze));
  else if (spell === 'phoenix') {
    m.hp = Math.min(m.maxHp, m.hp + 40);
    m.riseT = RISE_TIME;
    blast(w, m.id, m.team, m, 11 * m.mods.area, 16, 'phoenix', 36);
  } else if (spell === 'maelstrom')
    shoot(w, m, 'maelstrom', ax, ay, az, 24, { dmg: 4, r: 12 * m.mods.area, life: 3.2, tick: 0.3 });
  else if (spell === 'thunder') {
    const o = nearest(w, m, 110);
    const at = o ?? { x: m.x + ax * 40, y: m.y + ay * 40, z: m.z + az * 40 };
    shoot(w, m, 'thunder', ax, ay, az, 1, { dmg: 9, r: 4, life: 3.1, tick: 0.45 });
    Object.assign(w.shots.at(-1), { x: at.x, y: at.y, z: at.z, px: at.x, py: at.y, pz: at.z });
  } else if (spell === 'blink') {
    const o = nearest(w, m, 80, 0.2),
      from = { ...spot(m), vx: 0, vy: 0, vz: 0 },
      d = o ? Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z) : 0,
      go = o ? Math.max(0, d - 3.2) : 26;
    const [x, y, z] = o ? [(o.x - m.x) / d, (o.y - m.y) / d, (o.z - m.z) / d] : [ax, ay, az];
    m.px = m.x += x * go;
    m.py = m.y = Math.min(SKY.high, m.y + y * go);
    m.pz = m.z += z * go;
    m.vx = m.vy = m.vz = 0;
    hold(w, m);
    m.px = m.x;
    m.py = m.y;
    m.pz = m.z;
    w.ghosts.push({ ...from, team: m.team, of: m.id, life: GHOST });
    emit(w, 'blink', { id: m.id, ...spot(m), from });
    blast(w, m.id, m.team, m, 6.5, 14, 'blink', 2, (e) => stun(e, 0.55));
  } else if (spell === 'blizzard')
    shoot(w, m, 'blizzard', ax, ay, az, 19, { dmg: 4, r: 9 * m.mods.area, life: 4.2, tick: 0.3 });
  else if (spell === 'lightning') {
    const struck = new Set();
    let from = null;
    for (const o of w.mages) {
      if (o.team === m.team || !o.alive || offLine(o, m, ax, ay, az, len) >= o.size + 0.9) continue;
      struck.add(o);
      if (!hurt(w, o, 23, m.id, 'lightning')) continue;
      push(o, ax, ay, az, 14);
      if (!from || gap(o, m) > gap(from, m)) from = o;
    }
    // From there it jumps, weaker each time.
    for (let i = 0, dmg = 17; from && i < 4; i++, dmg *= 0.82) {
      const next = w.mages
        .filter((o) => o.alive && o.team !== m.team && !struck.has(o) && gap(o, from) < 32)
        .sort((a, b) => gap(a, from) - gap(b, from))[0];
      if (!next) break;
      struck.add(next);
      emit(w, 'chain', { id: next.id, team: m.team, ...spot(next), from: spot(from) });
      hurt(w, next, dmg, m.id, 'lightning');
      from = next;
    }
  }
}

// What a fighter's own spells may do to everyone else.
const actsOf = (w, m) => ({
  gale() {
    for (const s of w.shots) if (s.team !== m.team && !ZONES.has(s.type) && gap(s, m) < GALE.r) s.life = 0;
    blast(w, m.id, m.team, m, GALE.r * m.mods.area, 9, 'gale', GALE.force, (o) => stun(o, 0.45));
  },
  // Moonlight follows whoever it was called down on until it lands.
  mark() {
    const o = nearest(w, m, 95, 0.35);
    if (o && inSight(w, m, o)) return o;
    const d = openLine(w, m, m.ax, m.ay, m.az, 40);
    return { x: m.x + m.ax * d, y: m.y + m.ay * d, z: m.z + m.az * d };
  },
  moonfall(at) {
    let hit = false;
    blast(w, m.id, m.team, spot(at), 6.5 * m.mods.area, 24, 'moonfall', 12, () => (hit = true));
    return hit;
  },
  blink([x, y, z]) {
    w.ghosts.push({ ...spot(m), vx: 0, vy: 0, vz: 0, team: m.team, of: m.id, life: GHOST });
    const go = Math.max(0, openLine(w, m, x, y, z, 30 + STAND) - STAND);
    m.x += x * go;
    m.y = Math.min(SKY.high, m.y + y * go);
    m.z += z * go;
    hold(w, m);
    Object.assign(m, { px: m.x, py: m.y, pz: m.z, vx: x * 20, vy: y * 20, vz: z * 20 });
  },
});

// Blade work. Three strikes make a chain; the way you fly during the last one picks the finisher.
// One lone rune in hand is spent to light the blade.
const CUT = [9, 9, 17],
  FINISH = { rise: 'Rising Star', slam: 'Falling Star', spin: 'Cyclone' };
function startStrike(w, m, input) {
  const n = m.chainT > 0 ? m.chain : 0,
    near = nearest(w, m, LUNGE, 0.3),
    foe = near && inSight(w, m, near) ? near : null;
  m.strike = {
    n,
    kind: n < 2 ? 'slash' : input.my > 0.45 ? 'rise' : input.my < -0.45 ? 'slam' : 'spin',
    phase: 'lunge',
    t: 0,
    foe: foe?.id ?? 0,
    next: false,
    hit: false,
    cut: false,
  };
  m.boosting = false;
  m.shownT = SHOWN;
  if (foe) emit(w, 'lunge', { id: m.id, ...spot(m) });
}
function land(w, m, s) {
  const last = s.n === 2,
    reach = (s.kind === 'spin' ? 6.4 : 4.8) + m.size - 1,
    el = m.runes.length === 1 ? m.runes[0] : null;
  for (const o of w.mages) {
    if (o.team === m.team || !o.alive || Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z) > reach + o.size - 1) continue;
    if (o.dashT > 0 || o.rollT > 0) {
      gain(o, 8);
      emit(w, 'graze', { id: o.id, ...spot(o) });
      continue;
    }
    s.hit = true;
    if (o.wardT > 0) {
      // wards stop shots; blades wear them down, and a finisher breaks them
      if (o.wardAge < PERFECT) {
        gain(o, 15);
        stun(m, 0.7);
        emit(w, 'perfect', { id: o.id, ...spot(o) });
        return;
      }
      if (last) {
        o.wardT = 0;
        o.warding = false;
        stun(o, 0.9);
        gain(m, 10);
        emit(w, 'wardbreak', { id: o.id, ...spot(o) });
      } else {
        o.wardT = Math.max(0.5, o.wardT - 0.6);
        push(o, m.ax, m.ay, m.az, 12);
        emit(w, 'block', { id: o.id, by: m.id, kind: 'strike', ...spot(o), dx: -m.ax, dy: -m.ay, dz: -m.az });
      }
      continue;
    }
    const mana = [7, 7, 14][s.n];
    if (!hurt(w, o, CUT[s.n] * m.mods.strike + (el ? 5 : 0), m.id, 'strike', el, last)) continue;
    gain(m, mana + (el === 'storm' ? 12 : 0));
    emit(w, 'strikehit', { id: o.id, by: m.id, el, last, kind: last ? s.kind : 'slash', ...spot(o) });
    if (el)
      emit(w, 'combo', {
        id: o.id,
        by: m.id,
        name: { fire: 'Flame Strike', frost: 'Frost Strike', storm: 'Storm Strike' }[el],
        ...spot(o),
      });
    else if (last) emit(w, 'combo', { id: o.id, by: m.id, name: FINISH[s.kind], ...spot(o) });
    stun(o, last ? 0.65 : 0.34);
    if (el === 'frost') freeze(w, o, 0.9 * m.mods.freeze);
    if (!last) push(o, m.ax, m.ay, m.az, 5);
    else if (s.kind === 'rise') push(o, m.ax * 0.3, 1, m.az * 0.3, 44);
    else if (s.kind === 'slam') push(o, m.ax * 0.3, -1, m.az * 0.3, 60);
    else push(o, o.x - m.x, o.y - m.y, o.z - m.z, 46);
  }
  if (s.kind === 'slam' && !w.bare && m.alt < 5)
    blast(w, m.id, m.team, { x: m.x, y: m.y - m.alt, z: m.z }, 9 * m.mods.area, 12, 'quake', 34, (o) => stun(o, 0.5));
  if (s.hit && el) m.runes = [];
  wreckRound(w, { x: m.x + m.ax * 2, y: m.y, z: m.z + m.az * 2 }, last ? 3.4 : 2.2, last ? 40 : 16);
}
function stepStrike(w, m, input, dt) {
  const s = m.strike,
    foe = w.mages.find((o) => o.id === s.foe && o.alive);
  s.t += dt;
  if (input.strike && s.t > dt * 1.5) s.next = true;
  let d = 0;
  if (foe) {
    const x = foe.x - m.x,
      y = foe.y - m.y,
      z = foe.z - m.z;
    d = Math.hypot(x, y, z) || 1;
    m.ax = x / d;
    m.ay = y / d;
    m.az = z / d;
  }
  if (s.phase === 'lunge') {
    if (foe ? d > 2.8 && s.t < 0.34 : s.t < 0.1) {
      const v = foe ? Math.min(78, (d - 2.4) / dt) : 34;
      m.vx = m.ax * v;
      m.vy = m.ay * v;
      m.vz = m.az * v;
      return;
    }
    s.phase = 'swing';
    s.t = 0;
    m.vx *= 0.1;
    m.vy *= 0.1;
    m.vz *= 0.1; // pull up at arm's length
    emit(w, 'slash', {
      id: m.id,
      n: s.n,
      kind: s.kind,
      el: m.runes.length === 1 ? m.runes[0] : null,
      ...spot(m),
      ax: m.ax,
      ay: m.ay,
      az: m.az,
    });
  }
  const last = s.n === 2,
    at = last ? 0.12 : 0.06;
  const lift = s.kind === 'rise' ? 16 : s.kind === 'slam' ? -16 : 0,
    keep = Math.exp(-16 * dt);
  m.vx *= keep;
  m.vy = m.vy * keep + lift * (1 - keep);
  m.vz *= keep;
  if (!s.cut && s.t >= at) {
    s.cut = true;
    land(w, m, s);
    if (m.strike !== s) return;
  }
  if (s.t < strikeTime(s)) return;
  m.strike = null;
  if (last || !s.hit) {
    m.chain = 0;
    m.chainT = 0;
    m.strikeCd = last ? 0.35 : 0.22;
  } else {
    m.chain = s.n + 1;
    m.chainT = s.n ? 1.3 : 0.9; // longest before the finisher, which takes some choosing
    if (s.next) startStrike(w, m, input);
  }
}
export const strikeTime = (s) => (s.n === 2 ? 0.4 : 0.2);

function turn(o, x, y, z, max) {
  // rotate unit vector o.a* towards x,y,z by at most max radians
  const dot = Math.max(-1, Math.min(1, o.ax * x + o.ay * y + o.az * z)),
    angle = Math.acos(dot);
  const k = angle < 1e-4 ? 1 : Math.min(1, max / angle);
  o.ax += (x - o.ax) * k;
  o.ay += (y - o.ay) * k;
  o.az += (z - o.az) * k;
  const l = Math.hypot(o.ax, o.ay, o.az) || 1;
  o.ax /= l;
  o.ay /= l;
  o.az /= l;
}

const ZONES = new Set(['blizzard', 'maelstrom', 'thunder']);

// A dash can be bent a little on the way.
function turnDash(m, x, y, z, dt) {
  const a = { ax: m.dashX, ay: m.dashY, az: m.dashZ };
  turn(a, x, y, z, 2.4 * dt);
  [m.dashX, m.dashY, m.dashZ] = [a.ax, a.ay, a.az];
}

function stepMage(w, m, input, dt) {
  m.px = m.x;
  m.py = m.y;
  m.pz = m.z;
  if (!m.alive) {
    // the fallen drop out of the sky
    m.vy -= 16 * dt;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.z += m.vz * dt;
    const floor = groundAt(m.x, m.z) + 0.35;
    if (!w.bare && m.y < floor) {
      if (!m.ground) emit(w, 'land', { id: m.id, hard: 30, ...spot(m) });
      m.ground = true;
      m.y = floor;
      m.vx *= 0.9;
      m.vy = 0;
      m.vz *= 0.9;
    }
    return;
  }
  for (const k of [
    'boltCd',
    'volleyT',
    'dashCd',
    'wardCd',
    'wardT',
    'dashT',
    'slowT',
    'rootT',
    'rollT',
    'rollCd',
    'stunT',
    'burnT',
    'strikeCd',
    'chainT',
    'comboT',
    'flingT',
    'riseT',
    'bumpT',
    'shownT',
    'nimbleT',
    'momentumT',
  ])
    m[k] = Math.max(0, m[k] - dt);
  m.wardAge += dt;
  if (!m.comboT) m.combo = 0;
  if (m.burnT > 0 && (m.burnBite -= dt) <= 0) {
    m.burnBite = 0.5;
    hurt(w, m, 1.5, m.burnBy, 'burn');
    if (!m.alive) return;
  }

  // Mana trickles back in open sky and pours in inside cloud; the rest has to be earned by fighting.
  m.cloudy = inCloud(w, m);
  m.gathering = !m.surge && m.mana < m.maxMana && m.cloudy;
  if (m.surge) {
    m.mana -= 15 * dt;
    if (m.mana <= 0) {
      m.mana = 0;
      m.surge = false;
      emit(w, 'surgeend', { id: m.id, ...spot(m) });
    }
  } else gain(m, (m.gathering ? 24 : m.ground ? 9 : 5) * m.mods.regen * dt); // solid ground steadies you
  if (input.surge && !m.surge) {
    if (m.mana >= SURGE_AT) {
      m.surge = true;
      emit(w, 'surge', { id: m.id, ...spot(m) });
    } else emit(w, 'nomana', { id: m.id });
  }

  if (input.drop) m.runes = [];
  for (const e of input.runes) {
    m.runes.push(e);
    if (m.runes.length > 1 && !m.book.some((id) => leadsTo(m.runes, id))) m.runes = [e]; // no such spell: start again from here
    emit(w, 'rune', { id: m.id, element: e });
  }

  let { mx, my, mz } = input;
  let ml = Math.hypot(mx, my, mz);
  if (ml > 1) {
    mx /= ml;
    my /= ml;
    mz /= ml;
  }

  // Rolling slips shots and blades, and unlike a dash it doesn't drop the spell you are casting.
  if (input.roll && m.rollCd <= 0 && m.flingT <= 0 && m.rootT <= 0 && m.stunT <= 0 && m.dashT <= 0 && !m.beam) {
    const [x, y, z] = input.roll,
      l = Math.hypot(x, y, z) || 1;
    m.rollX = x / l;
    m.rollY = y / l;
    m.rollZ = z / l;
    m.rollT = ROLL_TIME;
    m.rollCd = rollCooldown(m);
    if (m.mods.gunner) m.nimbleT = NIMBLE;
    m.strike = null;
    emit(w, 'roll', { id: m.id, ...spot(m), dx: m.rollX, dy: m.rollY, dz: m.rollZ });
  }
  // A dash can break out of a stagger, for a price.
  m.mana = Math.max(0, m.mana);
  const free = m.stunT <= 0 || m.mana >= 15;
  if (input.dash && m.dashCd <= 0 && m.flingT <= 0 && m.rootT <= 0 && !m.beam && free) {
    if (m.stunT > 0) {
      m.mana -= 15;
      m.stunT = 0;
    }
    m.strike = m.stream = null;
    m.rollT = 0;
    const l = ml > 0.1 ? Math.hypot(mx, my, mz) : 1;
    [m.dashX, m.dashY, m.dashZ] = ml > 0.1 ? [mx / l, my / l, mz / l] : [m.ax, m.ay, m.az];
    m.dashT = DASH_TIME;
    m.dashCd = dashCooldown(m);
    if (m.mods.gunner) m.nimbleT = NIMBLE;
    m.casting = null;
    emit(w, 'dash', { id: m.id, ...spot(m), dx: m.dashX, dy: m.dashY, dz: m.dashZ });
  }
  if (input.ward && m.wardCd <= 0 && !m.beam && m.stunT <= 0) {
    m.wardT = WARD_TIME * m.mods.wardTime;
    m.wardCd = WARD_COOLDOWN;
    m.wardAge = 0;
    m.warding = true;
    m.burnT = 0;
    emit(w, 'ward', { id: m.id, ...spot(m) });
  }

  // You can fight from behind a ward, but everything you send out through it wears it thinner.
  const busy = m.casting || m.beam || m.stream || m.strike || input.bolt;
  if (m.wardT > 0 && busy) m.wardT = Math.max(0, m.wardT - 0.6 * dt);

  // Held past its time, a ward keeps burning on mana.
  if (m.warding && m.wardT < 0.06) {
    if (input.wardHold && m.mana > 1) {
      m.wardT = 0.06;
      m.mana -= (busy ? 30 : 22) * dt;
      m.wardCd = Math.max(m.wardCd, 3);
    } else if (m.wardT <= 0) {
      m.warding = false;
      emit(w, 'wardend', { id: m.id, ...spot(m) });
    }
  }

  m.mark = input.mark ?? 0;
  // Lightning locks its line when the cast starts, and a beam can only be dragged slowly.
  const swing = m.beam ? 0.55 : m.casting?.spell === 'lightning' && m.casting.t < 0.38 ? 0 : 30;
  turn(m, input.ax, input.ay, input.az, swing * dt);

  const able = m.flingT <= 0 && m.dashT <= 0 && m.rootT <= 0 && m.stunT <= 0;
  let trick = null;
  if (input.cast && !m.casting && !m.beam && !m.stream && !m.strike && able) {
    const spell = spellFor(m.runes, m.book);
    if (spell) {
      const cost = spellCost(m, spell);
      if (m.mana >= cost) {
        m.mana -= cost;
        m.runes = [];
        if (SPELLS[spell].trick) {
          trick = spell;
          echo(m, spell);
        } else {
          const t = SPELLS[spell].windup * m.mods.castTime;
          m.shownT = SHOWN + t;
          m.casting = { spell, t, total: t };
          emit(w, 'windup', { id: m.id, spell, ...spot(m) });
        }
      } else emit(w, 'nomana', { id: m.id });
    }
  }
  if (input.strike && !m.strike && !m.casting && !m.beam && !m.stream && able && m.rollT <= 0 && m.strikeCd <= 0) {
    startStrike(w, m, input);
  }
  if (m.strike) stepStrike(w, m, input, dt);
  else if (m.casting) {
    m.casting.t -= dt;
    if (m.casting.t <= 0) release(w, m);
  } else if (m.beam) {
    m.beam.t -= dt;
    m.beam.bite -= dt;
    m.beam.len = openLine(w, m, m.ax, m.ay, m.az, BEAM.range);
    push(m, -m.ax, -m.ay, -m.az, 16 * dt);
    if (m.beam.bite <= 0) {
      m.beam.bite = 0.08;
      if (m.beam.len < BEAM.range && w.root)
        wreck(w, w.root, 14, m.x + m.ax * m.beam.len, m.y + m.ay * m.beam.len, m.z + m.az * m.beam.len, m.ax, m.az);
      for (const o of w.mages)
        if (o.team !== m.team && o.alive && offLine(o, m, m.ax, m.ay, m.az, m.beam.len) < o.size + BEAM.r)
          hurt(w, o, 7, m.id, 'beam');
    }
    if (m.beam.t <= 0) m.beam = null;
  } else if (m.stream) {
    m.stream.t -= dt;
    m.stream.bite -= dt;
    if (m.stream.bite <= 0) {
      m.stream.bite = 0.075;
      const j = () => (random(w) - 0.5) * 0.07;
      shoot(w, m, 'hail', m.ax + j(), m.ay + j(), m.az + j(), BOLT_SPEED, { dmg: 3.4 });
      emit(w, 'hail', { id: m.id, ...spot(m) });
    }
    if (m.stream.t <= 0) m.stream = null;
  } else if (input.bolt && m.boltCd <= 0 && (able || (m.mods.gunner && m.dashT > 0))) fire(w, m);

  // From here on the body follows the stick a moment late, so it leans into a turn instead of snapping round.
  const follow = 1 - Math.exp(-STEER * dt);
  [mx, my, mz] = [mx, my, mz].map((v, i) => (m.steer[i] += (v - m.steer[i]) * follow));
  ml = Math.hypot(mx, my, mz);

  // Burning mana for speed.
  m.boosting = !!input.boost && ml > 0.1 && m.mana > 1 && able && !m.casting && !m.beam && !m.strike;
  if (m.boosting) m.mana -= 11 * m.mods.boost * dt;
  let speed =
    MAX_SPEED *
    m.mods.speed *
    (m.boosting ? 1.65 : 1) *
    (m.surge ? 1.2 : 1) *
    (m.led ? 1.12 : 1) *
    haste(m) *
    (m.slowT > 0 ? 0.6 : 1) *
    (m.beam ? 0.4 : m.casting && !m.mods.echo ? 0.7 : 1);
  // The air pushes back: wind helps or hinders, diving gathers speed, climbing costs it, cloud is thick,
  // and tucking in behind a fast rival gives you their slipstream.
  const [wx, wz] = windAt(w, m.y),
    n = ml > 0.1 ? Math.min(1, ml) : 1,
    slope = ml > 0.1 ? my / n : 0;
  m.wx = wx;
  m.wz = wz;
  m.headwind = ml > 0.1 ? (mx * wx + mz * wz) / n : 0;
  m.draft =
    ml > 0.1 &&
    w.mages.some((o) => {
      const v = Math.hypot(o.vx, o.vy, o.vz),
        x = o.x - m.x,
        y = o.y - m.y,
        z = o.z - m.z,
        d = Math.hypot(x, y, z);
      return (
        o !== m &&
        o.alive &&
        v > 12 &&
        d > 3 &&
        d < 17 &&
        (x * o.vx + y * o.vy + z * o.vz) / (d * v) > 0.85 &&
        (x * mx + y * my + z * mz) / (d * n) > 0.7
      );
    });
  speed *=
    (1 + WIND * m.headwind) * (1 - slope * (slope > 0 ? 0.07 : 0.3)) * (m.cloudy ? 0.88 : 1) * (m.draft ? 1.2 : 1);
  // On foot you run along the ground, wherever you look. Looking or steering up takes you off again.
  if (m.ground && my > 0.34) m.ground = false;
  if (m.ground) {
    const flat = Math.hypot(mx, mz);
    if (flat > 0.05) {
      mx *= n / flat;
      mz *= n / flat;
    }
    my = 0;
    speed *= RUN * (m.wet ? 0.7 : 1);
  }
  let grip = ml > 0.1 ? PUSH : BRAKE;
  if (m.stunT > 0) {
    speed = 0;
    grip = 2.6;
  } // knocked about
  if (m.rootT > 0) {
    speed = 0;
    grip = 5;
  }
  if (m.flingT > 0) {
    const v = 26 + (88 * m.flingT) / FLING;
    m.vx = m.fx * v;
    m.vy = m.fy * v;
    m.vz = m.fz * v;
  } else if (m.dashT > 0) {
    if (ml > 0.1) turnDash(m, mx / ml, my / ml, mz / ml, dt);
    m.vx = m.dashX * DASH_SPEED;
    m.vy = m.dashY * DASH_SPEED;
    m.vz = m.dashZ * DASH_SPEED;
  } else if (m.rollT > 0) {
    const v = ROLL_SPEED * (0.6 + (0.7 * m.rollT) / ROLL_TIME);
    m.vx = m.rollX * v;
    m.vy = m.rollY * v;
    m.vz = m.rollZ * v;
  } else if (m.strike) {
    /* the strike is steering */
  } else {
    const k = 1 - Math.exp(-grip * dt);
    const free = m.stunT <= 0 && m.rootT <= 0 && !m.ground,
      along = ml > 0.1 ? (m.vx * mx + m.vy * my + m.vz * mz) / n : 0;
    // Speed beyond the limit isn't snatched away; drag wears it down while you still steer sharply.
    const aim = free && along > speed * n ? along + (speed * n - along) * (1 - Math.exp(-DRAG * dt)) : 0;
    const carry = aim ? aim / n : speed,
      drift = free ? 0.6 : 0;
    if (aim) {
      // steer the sideways part away at full grip, keep the rest
      const tx = mx * carry,
        ty = my * carry,
        tz = mz * carry,
        ax = (mx / n) * along,
        ay = (my / n) * along,
        az = (mz / n) * along;
      m.vx = tx + (m.vx - ax) * (1 - k);
      m.vy = ty + (m.vy - ay) * (1 - k);
      m.vz = tz + (m.vz - az) * (1 - k);
    } else {
      m.vx += (mx * speed + wx * drift - m.vx) * k;
      m.vy += (my * speed - m.vy) * k;
      m.vz += (mz * speed + wz * drift - m.vz) * k;
    }
  }
  // The storm takes hold of anyone who touches it and hurls them back over the valley.
  const out = Math.hypot(m.x, m.z);
  m.edge = Math.max(0, Math.min(1, (out - w.radius) / SKY.edge + 1));
  if (out > w.radius - 6 && m.flingT <= 0) {
    const side = (random(w) - 0.5) * 0.5,
      ix = -m.x / out,
      iz = -m.z / out,
      x = ix - iz * side,
      z = iz + ix * side,
      y = m.y > SKY.high - 40 ? -0.12 : m.alt < 25 ? 0.42 : 0.16,
      l = Math.hypot(x, y, z);
    m.fx = x / l;
    m.fy = y / l;
    m.fz = z / l;
    m.flingT = FLING;
    m.ground = m.boosting = false;
    m.dashT = m.rollT = 0;
    m.casting = m.beam = m.stream = m.strike = null;
    m.vx = m.fx * 114;
    m.vy = m.fy * 114;
    m.vz = m.fz * 114;
    emit(w, 'fling', { id: m.id, ...spot(m), dx: m.fx, dy: m.fy, dz: m.fz });
  }
  stepTricks(w, m, trick, input, dt, actsOf(w, m));
  m.x += m.vx * dt;
  m.y += m.vy * dt;
  m.z += m.vz * dt;
  hold(w, m);

  if (w.bare) {
    m.alt = m.y - SKY.low + 20;
    if (m.y < SKY.low) {
      m.y = SKY.low;
      m.vy = Math.max(0, m.vy);
    }
  } else {
    // Cliffs are walls to anyone on foot or flying into them: only the part of the move along the face is kept.
    let soil = groundAt(m.x, m.z);
    if (m.y <= soil + STAND) {
      const gx = (groundAt(m.x + 1, m.z) - groundAt(m.x - 1, m.z)) / 2,
        gz = (groundAt(m.x, m.z + 1) - groundAt(m.x, m.z - 1)) / 2,
        steep = Math.hypot(gx, gz),
        up = (m.vx * gx + m.vz * gz) / (steep || 1);
      if (steep > 1.3 && up > 0 && soil + STAND - m.y > 0.35) {
        m.vx -= (gx / steep) * up;
        m.vz -= (gz / steep) * up;
        m.x = m.px + m.vx * dt;
        m.z = m.pz + m.vz * dt;
        soil = groundAt(m.x, m.z);
      }
    }
    if (w.frozen) soil = Math.max(soil, WATER);
    const floor = soil + STAND,
      was = m.ground,
      fall = -m.vy;
    m.wet = soil < WATER - 0.4;
    if (m.y <= floor || (m.ground && m.y < floor + 2 && m.dashT <= 0 && m.rollT <= 0 && !m.strike)) {
      m.y = floor;
      m.ground = true;
      m.vy = Math.max(0, m.vy);
      if (!was && fall > 5) emit(w, 'land', { id: m.id, hard: fall, wet: m.wet, ...spot(m) });
    } else m.ground = false;
    m.alt = m.y - floor;
    if (w.lava && m.ground && m.wet && m.dashT <= 0) {
      m.burnT = Math.max(m.burnT, 1.2);
      m.burnBy = 0;
    } // do not wade in that
  }
  if (m.y > SKY.high) {
    m.y = SKY.high;
    m.vy = Math.min(0, m.vy);
  }
}

// Fireflies keep station round whoever called them until something worth leaping at comes by.
function circle(w, s, dt) {
  const m = w.mages.find((o) => o.id === s.owner),
    { orbit } = s;
  if (!m?.alive) {
    s.life = 0;
    return;
  }
  orbit.a += 3.4 * dt;
  orbit.wait -= dt;
  const c = Math.cos(orbit.a) * 2.7,
    d = Math.sin(orbit.a) * 2.7;
  s.x = m.x + c;
  s.y = m.y + 0.2 + Math.sin(orbit.a * 2) * 0.7;
  s.z = m.z + d;
  const shot = w.shots.find(
    (o) => o.team !== s.team && o.life > 0 && !o.orbit && !ZONES.has(o.type) && gap(o, m) < SPARKS.guard,
  );
  if (shot && shot.type !== 'meteor') {
    shot.life = s.life = 0;
    emit(w, 'impact', { kind: 'seeker', team: s.team, ...spot(shot) });
    return;
  }
  const foe = orbit.wait <= 0 && nearest(w, m, SPARKS.reach);
  if (!foe || !inSight(w, m, foe)) return;
  s.orbit = null;
  s.mark = foe.id;
  s.life = 2.8;
  s.vx = c * 13;
  s.vy = 8;
  s.vz = d * 13;
}
// Held still inside a snow globe. When the globe goes, the shot goes back where it came from.
function caught(w, s, dt) {
  const globe = w.shots.find((o) => o.id === s.held && o.life > 0);
  if (globe) {
    s.x += globe.vx * dt;
    s.y += globe.vy * dt;
    s.z += globe.vz * dt;
    return true;
  }
  const foe = w.mages.find((m) => m.id === s.owner && m.alive),
    speed = Math.hypot(s.vx, s.vy, s.vz) || 1,
    d = foe ? gap(foe, s) || 1 : 0;
  [s.vx, s.vy, s.vz] = foe
    ? [((foe.x - s.x) / d) * speed, ((foe.y - s.y) / d) * speed, ((foe.z - s.z) / d) * speed]
    : [-s.vx, -s.vy, -s.vz];
  Object.assign(s, { owner: s.by, team: s.side, dmg: s.dmg * 1.3, life: 1.6, held: 0, mark: 0 });
  return false;
}

// Some shots burst wherever they end up, hardest on a clean hit.
function goOff(w, s, share = 1) {
  const b = BURSTS[s.type];
  if (!b) return false;
  const area = w.mages.find((m) => m.id === s.owner)?.mods.area ?? 1;
  blast(w, s.owner, s.team, s, s.type === 'meteor' ? b.r : b.r * area, s.dmg * share, s.type, b.force);
  return true;
}
// Bends a shot towards where its target will be when it gets there.
function chase(w, s, speed, dt) {
  const o = w.mages.find((m) => m.id === s.chase);
  if (!o?.alive || o.team === s.team) return void (s.chase = 0);
  if (o.dashT > 0 || o.rollT > 0 || inCover(w, o)) return;
  const t = gap(o, s) / speed,
    x = o.x + o.vx * t - s.x,
    y = o.y + o.vy * t - s.y,
    z = o.z + o.vz * t - s.z,
    d = Math.hypot(x, y, z) || 1,
    a = { ax: s.vx / speed, ay: s.vy / speed, az: s.vz / speed };
  if ((a.ax * x + a.ay * y + a.az * z) / d < 0.6) return void (s.chase = 0); // gone by: it does not come round again
  turn(a, x / d, y / d, z / d, s.bend * dt);
  s.vx = a.ax * speed;
  s.vy = a.ay * speed;
  s.vz = a.az * speed;
}
function stepShot(w, s, dt) {
  s.px = s.x;
  s.py = s.y;
  s.pz = s.z;
  if (s.held && caught(w, s, dt)) return;
  s.life -= dt;
  if (s.orbit && s.life > 0) {
    circle(w, s, dt);
    return;
  }
  if (s.life <= 0) {
    goOff(w, s, 0.6);
    if (s.type === 'maelstrom') blast(w, s.owner, s.team, s, s.r, 15, 'maelstrom', 30);
    return;
  }
  const speed = Math.hypot(s.vx, s.vy, s.vz);

  if (s.type === 'thunder') {
    // a storm that hunts, and strikes wherever it has got to
    const o = nearest(w, { ...s, ax: 0, ay: 0, az: 0 }, 140);
    if (o) {
      const x = o.x - s.x,
        y = o.y - s.y,
        z = o.z - s.z,
        d = Math.hypot(x, y, z),
        k = Math.min(1, (27 * dt) / (d || 1));
      s.x += x * k;
      s.y += y * k;
      s.z += z * k;
    }
    if ((s.tick -= dt) <= 0) {
      s.tick = 0.42;
      wreckRound(w, s, s.r, 14);
      emit(w, 'thunder', { team: s.team, x: s.x, y: s.y, z: s.z });
      for (const e of w.mages)
        if (e.alive && e.team !== s.team && Math.hypot(e.x - s.x, e.y - s.y, e.z - s.z) < s.r + e.size)
          hurt(w, e, s.dmg, s.owner, 'thunder');
    }
    return;
  }
  const homing = s.home || HOME[s.type];
  if (s.chase && s.bend) chase(w, s, speed, dt);
  else if (homing) {
    let target = null,
      best = 75;
    for (const o of w.mages) {
      const d = Math.hypot(o.x - s.x, o.y - s.y, o.z - s.z);
      if (o.alive && o.team !== s.team && d < best && !inCover(w, o)) {
        best = d;
        target = o;
      }
    }
    const mark = s.mark && w.mages.find((o) => o.id === s.mark && o.alive && !inCover(w, o));
    if (mark) {
      target = mark;
      best = gap(mark, s) || 1;
    }
    if (target && (s.type !== 'seeker' || s.life < (s.wake ?? 2.8))) {
      const a = { ax: s.vx / speed, ay: s.vy / speed, az: s.vz / speed };
      turn(a, (target.x - s.x) / best, (target.y - s.y) / best, (target.z - s.z) / best, homing * dt);
      s.vx = a.ax * speed;
      s.vy = a.ay * speed;
      s.vz = a.az * speed;
    }
  }
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.z += s.vz * dt;

  if (s.type === 'blizzard' || s.type === 'maelstrom') {
    s.tick -= dt;
    const bite = s.tick <= 0;
    if (bite) {
      s.tick = 0.4;
      wreckRound(w, s, s.r, s.type === 'maelstrom' ? 9 : 4);
    }
    for (const o of w.mages) {
      const dx = s.x - o.x,
        dy = s.y - o.y,
        dz = s.z - o.z,
        d = Math.hypot(dx, dy, dz);
      if (!o.alive || o.team === s.team || d > s.r + o.size || o.dashT > 0 || o.wardT > 0) continue;
      push(o, dx, dy, dz, (s.type === 'maelstrom' ? 95 : 14) * dt);
      o.slowT = Math.max(o.slowT, 0.3);
      if (bite) hurt(w, o, s.dmg, s.owner, s.type);
    }
    if (s.type === 'blizzard') {
      // It drifts out, settles, and every hostile shot that enters it stops dead.
      const keep = Math.exp(-0.9 * dt);
      s.vx *= keep;
      s.vy *= keep;
      s.vz *= keep;
      for (const o of w.shots)
        if (o.team !== s.team && !o.held && !o.orbit && o.life > 0 && !ZONES.has(o.type) && gap(o, s) < s.r) {
          Object.assign(o, { held: s.id, by: s.owner, side: s.team });
          emit(w, 'caught', { team: s.team, ...spot(o) });
        }
    }
    return;
  }

  const dx = s.vx / speed,
    dy = s.vy / speed,
    dz = s.vz / speed;
  // Stone stops shots, but not before they reach anyone standing in front of it.
  const from = { x: s.px, y: s.py, z: s.pz },
    far = speed * dt,
    open = openLine(w, from, dx, dy, dz, far); // read w.root before anything else looks along a line
  for (const o of w.mages) {
    if (!o.alive || o.team === s.team || s.through?.includes(o.id)) continue;
    const slip = o.dashT > 0 || o.rollT > 0,
      reach = (o.wardT > 0 || slip ? 2.6 : o.size) + s.r;
    if (offLine(o, from, dx, dy, dz, open) > reach) continue;
    if (slip) {
      // letting a shot go by at arm's length pays in mana
      if (s.grazed !== o.id) {
        s.grazed = o.id;
        gain(o, 8);
        emit(w, 'graze', { id: o.id, ...spot(o) });
      }
      continue;
    }
    if (o.wardT > 0) {
      // A ward sends the shot back at whoever fired it.
      const foe = w.mages.find((m) => m.id === s.owner);
      s.x = o.x - dx * 2.8;
      s.y = o.y - dy * 2.8;
      s.z = o.z - dz * 2.8;
      const bx = foe ? foe.x - s.x : -dx,
        by = foe ? foe.y - s.y : -dy,
        bz = foe ? foe.z - s.z : -dz,
        l = Math.hypot(bx, by, bz) || 1;
      s.vx = (bx / l) * speed;
      s.vy = (by / l) * speed;
      s.vz = (bz / l) * speed;
      s.owner = o.id;
      s.team = o.team;
      s.chase = 0;
      s.dmg *= 1.25;
      s.life = 1.5;
      if (o.wardAge < PERFECT) {
        s.dmg *= 1.4;
        gain(o, 15);
        emit(w, 'perfect', { id: o.id, ...spot(o) });
      }
      push(o, dx, dy, dz, LIGHT.has(s.type) ? 3 : 11);
      emit(w, 'reflect', { id: o.id, by: foe?.id, kind: s.type, x: s.x, y: s.y, z: s.z, dx: -dx, dy: -dy, dz: -dz });
      return;
    }
    if (PIERCING.has(s.type))
      (s.through ??= []).push(o.id); // and on to the next
    else s.life = 0;
    if (goOff(w, s)) return;
    const hit = { kind: s.type, el: s.el, team: s.team, x: o.x - dx * 0.8, y: o.y - dy * 0.8, z: o.z - dz * 0.8 };
    if (hurt(w, o, s.dmg, s.owner, s.type, s.el)) {
      const src = w.mages.find((m) => m.id === s.owner);
      if (src)
        gain(
          src,
          {
            bolt: src.mods.twin ? 1.6 : 4,
            ball: 0.5,
            orb: 10,
          }[s.type] ?? 0,
        );
      if (s.type === 'hail' || s.el === 'frost') o.slowT = Math.max(o.slowT, 1.2);
      if (s.type === 'lance') {
        freeze(w, o, s.root * (src?.mods.freeze ?? 1));
      } else push(o, dx, dy, dz, { seeker: 6, ball: 2.5, orb: 8 }[s.type] ?? 4.5);
    }
    emit(w, 'impact', hit);
    if (s.life <= 0) return;
  }
  if (open < far) {
    const root = w.root,
      struck = w.struck;
    s.life = 0;
    s.x = s.px + dx * open;
    s.y = s.py + dy * open;
    s.z = s.pz + dz * open;
    if (!goOff(w, s, 0.6) && root)
      wreck(w, root, s.dmg * (['bolt', 'hail', 'ball'].includes(s.type) ? 1 : 1.8), s.x, s.y, s.z, dx, dz);
    emit(w, 'impact', { kind: s.type, el: s.el, team: s.team, on: struck, x: s.x, y: s.y, z: s.z });
  }
}

export function step(w, inputs, dt = DT) {
  w.time += dt;
  for (const m of w.mages)
    m.led =
      m.alive &&
      !m.aura &&
      w.mages.some(
        (o) => o.aura && o.alive && o.team === m.team && Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z) < o.aura,
      );
  for (const m of w.mages) stepMage(w, m, inputs[m.id] ?? { ...noInput(), ax: m.ax, ay: m.ay, az: m.az }, dt);
  for (const s of w.shots) stepShot(w, s, dt);
  stepFalls(w, dt);
  stepBarrage(w, dt);
  w.shots = w.shots.filter((s) => s.life > 0);
  for (const list of [w.haze, w.ghosts]) {
    for (const o of list) o.life -= dt;
    while (list[0]?.life <= 0) list.shift();
  }
}

export function winner(w) {
  const teams = new Set(w.mages.filter((m) => m.alive).map((m) => m.team));
  if (teams.size > 1) return null;
  return teams.size ? [...teams][0] : -1;
}
