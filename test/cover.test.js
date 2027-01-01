// Trees, boulders and floating ruins: solid to everything, and breakable by everything.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SPELLS,
  addMage,
  callShells,
  createWorld,
  hides,
  inCover,
  inSight,
  noInput,
  openFire,
  openLine,
  step,
} from '../src/rules/sim.js';
import { createBrain, think } from '../src/rules/ai.js';
import { WATER, bushes, groundAt, openGround, pathAt, rooted, setLand, stones, trees } from '../src/rules/terrain.js';
import { WEAPONS } from '../src/rules/weapons.js';

setLand();
const alone = (t, r) => [...rooted(t.x, t.z)].every((o) => o === t || Math.hypot(o.x - t.x, o.z - t.z) > r);
const near = (o) => Math.hypot(o.x, o.z) < 220;
const world = () => Object.assign(createWorld(5), { clouds: [], still: true });
// Holds a mage at a spot, facing a point, and reports whether `id` broke in time.
function attack(w, from, to, id, { weapon = 'rifle', input }, secs = 12) {
  const a = addMage(w, { team: 0, weapon }),
    seen = [];
  for (let i = 0; i < secs * 60 && !w.gone.has(id); i++) {
    const d = [to.x - from.x, to.y - from.y, to.z - from.z],
      l = Math.hypot(...d);
    Object.assign(a, from, { vx: 0, vy: 0, vz: 0, mana: 100 });
    step(w, { [a.id]: { ...noInput(), ax: d[0] / l, ay: d[1] / l, az: d[2] / l, ...input(i) } });
    seen.push(...w.events.splice(0));
  }
  return { broke: w.gone.has(id), seen };
}
const shoot = (weapon) => ({ weapon, input: (i) => ({ bolt: i > 15 }) });
const weave = (spell) => ({
  input: (i) => ({ runes: i % 120 ? [] : SPELLS[spell].runes, cast: i % 120 === 1 }),
});
const HEAVY = ['beam', 'lance', 'meteor', 'lightning', 'hail'];

test('every weapon and heavy spell breaks a ruin, and it is gone for good', () => {
  for (const [name, input] of [...Object.keys(WEAPONS).map((a) => [a, shoot(a)]), ...HEAVY.map((s) => [s, weave(s)])]) {
    const w = world();
    w.bare = true;
    const k = w.rocks[0];
    w.rocks = [k];
    const { broke, seen } = attack(w, { x: k.x, y: k.y, z: k.z - k.r - 14 }, k, k.id, input, 20);
    assert.ok(broke, `${name} never broke it`);
    assert.ok(seen.filter((e) => e.type === 'fell' && e.ruin).length === 1, name);
    assert.ok(!w.rocks.includes(k));
    assert.equal(openLine(w, { x: k.x, y: k.y, z: k.z - 40 }, 0, 0, 1, 80), 80);
  }
});

test('a crown stops shots from outside and lets them out from inside', () => {
  const t = trees.find((o) => o.kind === 1 && near(o) && alone(o, 9)),
    y = t.y + (t.h * (1 + t.low)) / 2,
    w = world();
  w.rocks = [];
  const [far, what, root] = openGround({ x: t.x - 20, y, z: t.z }, 1, 0, 0, 40);
  assert.ok(what === 'leaves' && root === t && far < 20, `${what} at ${far}`);
  const inside = openGround({ x: t.x - t.crown * 0.6, y, z: t.z }, -1, 0, 0, 8);
  assert.notEqual(inside[2], t);
  const a = addMage(w, { team: 0, x: t.x - 20, y, z: t.z }),
    b = addMage(w, { team: 1, x: t.x + 12, y, z: t.z });
  assert.ok(!inSight(w, a, b));
  const up = { x: t.x - 16, y, z: t.z };
  assert.ok(attack(w, up, { x: t.x, y, z: t.z }, t.id, shoot('rifle')).broke, 'leaves took no harm');
});

test('a dash breaks into a trunk, and walking into it does not', () => {
  const t = trees.find((o) => near(o) && alone(o, 9) && groundAt(o.x - 8, o.z) > -99);
  for (const dash of [false, true]) {
    const w = world();
    w.rocks = [];
    const a = addMage(w, { team: 0, x: t.x - 7, y: groundAt(t.x - 7, t.z) + 1, z: t.z });
    for (let i = 0; i < 90; i++) step(w, { [a.id]: { ...noInput(), ax: 1, az: 0, mx: 1, dash: dash && i === 5 } });
    assert.equal((w.wear.get(t.id) ?? 0) > 10, dash);
  }
});

test('a falling tree crushes whoever is under it, once', () => {
  const t = trees.find((o) => o.h > 15 && near(o) && alone(o, 9)),
    w = world(),
    d = t.h * 0.5;
  w.rocks = [];
  const a = addMage(w, { team: 0, x: t.x - 14, z: t.z }),
    b = addMage(w, { team: 1, x: t.x + d, z: t.z });
  a.y = groundAt(a.x, a.z) + 3;
  w.wear.set(t.id, t.hp - 1);
  const home = { x: b.x, y: groundAt(b.x, b.z) + 1, z: b.z };
  let hurt = 0;
  for (let i = 0; i < 240; i++) {
    Object.assign(a, { x: t.x - 14, z: t.z, vx: 0, vz: 0 });
    if (!hurt) Object.assign(b, home, { vx: 0, vy: 0, vz: 0 });
    const dy = t.y + 3 - a.y;
    step(w, {
      [a.id]: { ...noInput(), ax: 14 / Math.hypot(14, dy), ay: dy / Math.hypot(14, dy), az: 0, bolt: i < 20 },
    });
    hurt += w.events.splice(0).filter((e) => e.type === 'hurt' && e.kind === 'timber' && e.id === b.id).length;
  }
  assert.ok(w.gone.has(t.id), 'it never fell');
  assert.equal(hurt, 1);
  assert.equal(w.falls.length, 0);
});

test('a boulder stands as tall as the shape that stops shots', () => {
  const tall = stones.filter((s) => s.top - groundAt(s.x, s.z) > 1.6).length;
  assert.ok(tall > stones.length / 8, `${tall} of ${stones.length} are worth hiding behind`);
});

// --- Bushes
const quiet = (w, m, secs, input = {}) => {
  for (let i = 0; i < secs * 60; i++) step(w, { [m.id]: { ...noInput(), ...input } });
};
const inABush = (w, b = bushes[0]) => {
  w.rocks = [];
  const m = addMage(w, { team: 0, x: b.x, y: b.y + 1, z: b.z });
  quiet(w, m, 0.3);
  return m;
};
test('a bush hides whoever stands in it, until they attack or are all but stepped on', () => {
  const b = bushes[0],
    w = world(),
    m = inABush(w);
  const far = { x: b.x + 20, y: b.y + 5, z: b.z },
    near = { x: b.x + 2, y: b.y + 1, z: b.z };
  assert.ok(hides(w, m, far) && !hides(w, m, near));
  quiet(w, m, 0.1, { bolt: true });
  assert.ok(!inCover(w, m), 'a shot gives you away');
  quiet(w, m, 2);
  assert.ok(inCover(w, m), 'and lying low hides you again');
  m.y += 6;
  assert.ok(!inCover(w, m), 'above it you are in plain view');
});
test('every land has bushes near the start, and none in the water or on the path', () => {
  for (const kind of ['forest', 'mesa', 'peaks', 'lakes', 'ash'])
    for (const seed of [1, 2, 3]) {
      setLand(kind, seed, 330);
      assert.ok(bushes.filter((b) => Math.hypot(b.x, b.z) < 42).length >= 2, `${kind} ${seed}`);
      assert.ok(bushes.length > 40 && bushes.length <= 440, `${kind} ${bushes.length}`);
      for (const b of bushes) assert.ok(b.y > WATER && pathAt(b.x, b.z) > 2.5);
    }
  setLand();
});
test('whoever is hunting loses you in a bush, does not fire at you there, and looks elsewhere in time', () => {
  const w = world(),
    m = inABush(w),
    b = bushes[0];
  const f = addMage(w, { team: 1, x: b.x + 30, y: b.y + 20, z: b.z }),
    brain = createBrain({ spells: ['lance'], fire: 1 });
  let shots = 0;
  for (let i = 0; i < 60 * 6; i++) {
    const input = think(w, brain, f, 1 / 60);
    if (i > 90 && hides(w, m, f) && (input.bolt || input.cast)) shots++;
    step(w, { [f.id]: input });
  }
  assert.equal(shots, 0);
});
test('a blast flattens a bush, and then it hides nobody', () => {
  const w = world(),
    b = bushes[0],
    m = inABush(w);
  openFire(w, 999, 12);
  callShells(w, { x: b.x, y: b.y + 1, z: b.z });
  quiet(w, m, 4);
  assert.ok(w.gone.has(b.id) && !inCover(w, m));
});
