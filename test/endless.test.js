import test from 'node:test';
import assert from 'node:assert/strict';
import { FIGHTERS, bookAt, fighter, freshBuild } from '../src/rules/fighters.js';
import { createWorld, addMage, step, noInput, RADIUS } from '../src/rules/sim.js';
import { createBrain, think } from '../src/rules/ai.js';
import {
  levelPlan,
  createDirector,
  createScore,
  multiplier,
  rank,
  KINDS,
  LANDS,
  SEASONS,
  LAND_FROM,
  COMMANDER_FROM,
} from '../src/rules/endless.js';
import { DEEDS, freshTally, count, clearedLevel, earned } from '../src/rules/deeds.js';
import {
  setLand,
  land,
  groundAt,
  trees,
  stones,
  heights,
  CANOPY,
  GLADE,
  WATER,
  MOST_TREES,
} from '../src/rules/terrain.js';

const DT = 1 / 60;
const PILOTS = {
  beginner: {
    marks: true,
    spells: ['seekers', 'lance'],
    react: 0.6,
    dodge: 0.15,
    aim: 0.1,
    pause: 6,
    fire: 0.45,
    melee: 0.1,
  },
  middling: {
    marks: true,
    spells: ['beam', 'lance', 'seekers', 'lightning', 'burst'],
    melee: 0.35,
    react: 0.32,
    dodge: 0.45,
    aim: 0.055,
    pause: 2.2,
    fire: 0.6,
  },
};

test('levels never run out, and each one is a level: a place, a season and someone to fight', () => {
  for (const n of [...Array(300).keys()].map((i) => i + 1).concat([1000, 12345, 1e6])) {
    const p = levelPlan(n, 42);
    assert.deepEqual(p, levelPlan(n, 42));
    assert.ok(
      p.queue.length >= 1 && p.queue.length <= 30 && p.queue.every((k) => KINDS[k] && n >= KINDS[k].from),
      `level ${n}`,
    );
    assert.ok(
      SEASONS.includes(p.season) && p.name && Number.isFinite(p.health + p.damage) && p.most <= 8 && p.attackers <= 3,
    );
  }
});

test('open sky first, then a new season every level and a new land every second one', () => {
  for (let seed = 1; seed < 40; seed++) {
    assert.equal(levelPlan(1, seed).place, 'sky');
    assert.equal(levelPlan(2, seed).place, 'sky');
    assert.notEqual(levelPlan(LAND_FROM, seed).place, 'sky');
    const seen = new Set();
    for (let n = LAND_FROM; n < LAND_FROM + 60; n += 2) {
      const a = levelPlan(n, seed),
        b = levelPlan(n + 1, seed),
        c = levelPlan(n + 2, seed);
      seen.add(a.place);
      assert.equal(a.place, b.place);
      assert.equal(a.landSeed, b.landSeed);
      assert.notEqual(b.place, c.place);
      if (a.place !== 'sky') assert.notEqual(a.season, b.season);
    }
    assert.ok(LANDS.every((l) => seen.has(l)));
  }
});

test('it starts small and keeps growing: more enemies, tougher ones, then commanders', () => {
  const p = (n) => levelPlan(n, 7);
  assert.equal(p(1).most, 1);
  assert.ok(p(1).queue.every((k) => k === 'shade') && p(1).total <= 2);
  for (const n of [2, 5, 10, 20, 40, 80]) {
    assert.ok(p(n * 2).health > p(n).health);
    assert.ok(p(n * 2).damage > p(n).damage);
    assert.ok(p(n * 2).most >= p(n).most);
  }
  for (let n = 1; n < COMMANDER_FROM; n++) assert.equal(p(n).commanders, 0);
  for (const n of [5, 10, 15, 100]) assert.ok(p(n).queue.includes('commander'));
  assert.ok(p(20).commanders >= 2);
  for (const [id, k] of Object.entries(KINDS))
    if (k.weight) assert.ok(p(k.from).queue.includes(id), `${id} is missing from the level that introduces it`);
});

test('a commander shields their troops, and the troops falter when the commander falls', () => {
  const w = createWorld(1);
  w.bare = true;
  w.rocks = [];
  w.clouds = [];
  w.still = true;
  const a = addMage(w, { team: 0, z: 90 }),
    c = addMage(w, { team: 1, x: 20, aura: 45 }),
    t = addMage(w, { team: 1, hp: 500 });
  const shot = () => {
    const was = t.hp;
    for (let i = 0; i < 70; i++) {
      a.x = t.x = 0;
      a.z = 20;
      t.y = a.y = 0;
      t.z = 0;
      step(w, { [a.id]: { ...noInput(), az: -1, bolt: i === 0 } });
    }
    return was - t.hp;
  };
  const led = shot();
  c.x = 200;
  const alone = shot();
  assert.ok(led > 0 && led < alone * 0.8, `${led} against ${alone}`);
  c.x = 20;
  c.hp = 1;
  c.z = 20;
  w.events.length = 0;
  a.boltCd = 0;
  for (let i = 0; i < 60 && c.alive; i++) {
    c.x = 20;
    c.z = 20;
    c.y = a.y = 0;
    a.x = 0;
    a.z = 20;
    step(w, { [a.id]: { ...noInput(), ax: 1, az: 0, bolt: true } });
  }
  assert.ok(!c.alive && w.events.some((e) => e.type === 'rout') && t.stunT > 0);
});

test('score: streaks multiply, levels pay, and the best runs are kept in order', () => {
  const w = createWorld(1),
    me = addMage(w, { team: 0 }),
    f = addMage(w, { team: 1 }),
    s = createScore();
  f.points = 100;
  s.watch([{ type: 'death', id: f.id }], me, w);
  assert.equal(s.score, 100);
  assert.equal(s.kills, 1);
  me.combo = 12;
  s.watch([{ type: 'death', id: f.id }], me, w);
  assert.equal(s.score, 300);
  assert.equal(multiplier(1000), 5);
  assert.deepEqual(s.clear(3), { bonus: 600, unhurt: 400 });
  s.watch([{ type: 'hurt', id: me.id, amount: 9 }], me, w);
  assert.equal(s.clear(4).unhurt, 0);
  let table = [];
  for (const score of [50, 900, 300, 20, 700, 100]) table = rank(table, { score, level: 1 }).table;
  assert.deepEqual(
    table.map((r) => r.score),
    [900, 700, 300, 100, 50],
  );
  assert.equal(rank(table, { score: 1000, level: 9 }).record, true);
  assert.equal(rank(table, { score: 1, level: 1 }).place, null);
});

test('every land can be stood on, hides you, and leaves the glade clear', () => {
  for (const kind of LANDS)
    for (const seed of [0, 3, 811]) {
      setLand(kind, seed);
      assert.equal(land.kind, kind);
      assert.ok(
        trees.length > (kind === 'forest' ? 1200 : 150) && trees.length <= MOST_TREES,
        `${kind} ${seed}: ${trees.length} trees`,
      );
      assert.ok(stones.length > 25);
      for (const t of trees) {
        assert.ok(t.top < CANOPY && Math.hypot(t.x, t.z) >= GLADE && groundAt(t.x, t.z) > WATER);
      }
      let top = -999,
        low = 999;
      for (const h of heights) {
        assert.ok(Number.isFinite(h));
        top = Math.max(top, h);
        low = Math.min(low, h);
      }
      assert.ok(top < CANOPY - 12, `${kind} rises to ${top}`);
      for (let a = 0; a < 6; a += 0.5) assert.ok(groundAt(Math.cos(a) * 20, Math.sin(a) * 20) > WATER + 1);
      const w = createWorld(seed);
      w.rocks = [];
      w.clouds = [];
      const m = addMage(w, { team: 0, y: groundAt(0, 0) + 1 });
      m.ground = true;
      m.mods.boost = 0;
      for (let i = 0; i < 60 * 12; i++) {
        step(w, { [m.id]: { ...noInput(), mx: Math.cos(seed + i / 300), mz: Math.sin(seed + i / 300), boost: true } });
        assert.ok(m.y >= groundAt(m.x, m.z) + 0.99 && Math.hypot(m.x, m.z) <= RADIUS);
      }
      assert.ok(Math.hypot(m.x, m.z) > 15);
    }
  setLand('forest', 5);
  const a = trees.map((t) => t.x).join();
  setLand('mesa', 1);
  setLand('forest', 5);
  assert.equal(trees.map((t) => t.x).join(), a);
  setLand('forest', 6);
  assert.notEqual(trees.map((t) => t.x).join(), a);
  setLand();
});

export function play(pilot, seed, most = 40) {
  const s = createScore();
  let n = 1,
    time = 0;
  for (; n <= most; n++) {
    const plan = levelPlan(n, seed),
      w = createWorld(seed * 31 + n, plan.radius);
    w.bare = plan.place === 'sky';
    w.gale = plan.gale;
    w.lava = plan.place === 'ash';
    w.frozen = plan.season === 'winter' && !w.lava;
    if (!w.bare) setLand(plan.place, plan.landSeed, plan.radius);
    const who = Object.keys(FIGHTERS)[seed % 3];
    const me = addMage(w, { team: 0, z: 17, y: -30, weapon: fighter(who).weapon, ...freshBuild(who, 200) });
    const mine = createBrain(PILOTS[pilot]),
      d = createDirector(w, me, plan);
    while (!d.done && me.alive && w.time < 300) {
      d.step(DT);
      const inputs = { [me.id]: think(w, mine, me, DT) };
      for (const f of d.foes) if (f.alive) inputs[f.id] = think(w, d.brains[f.id], f, DT);
      step(w, inputs);
      s.watch(w.events, me, w);
      w.events.length = 0;
      assert.ok(d.foes.filter((f) => f.alive).length <= plan.most && Number.isFinite(me.x + me.hp));
    }
    time += w.time;
    if (!me.alive) break;
    assert.ok(d.done, `level ${n} (${plan.place}) never ended: ${d.foes.filter((f) => f.alive).map((f) => f.kind)}`);
    s.clear(n);
  }
  return { level: n, time, score: s.score };
}
for (const pilot of Object.keys(PILOTS))
  for (const [part, seeds] of [
    ['one', [1, 2, 3, 4]],
    ['two', [5, 6, 7, 8]],
  ])
    test(`an endless run for a ${pilot} pilot, part ${part}`, (t) => {
      const runs = seeds.map((s) => play(pilot, s)),
        mid = (k) => runs.map((r) => r[k]).sort((a, b) => a - b)[2];
      setLand();
      t.diagnostic(
        `${pilot}: levels reached ${runs.map((r) => r.level).join(' ')}, middle score ${mid('score')}, middle time ${Math.round(mid('time'))}s`,
      );
      assert.ok(
        runs.every((r) => r.level >= 2),
        'nobody should fall on the first level',
      );
      assert.ok(
        runs.every((r) => r.level < 40),
        'it has to get the better of you in the end',
      );
    });

test('achievements: earned once, kept, and fed only by what the player did', () => {
  assert.equal(new Set(DEEDS.map((d) => d.id)).size, DEEDS.length);
  const w = createWorld(1),
    me = addMage(w, { team: 0 }),
    f = addMage(w, { team: 1, aura: 40 });
  let t = freshTally();
  assert.deepEqual(earned(t), []);
  count(
    t,
    [
      { type: 'perfect', id: f.id },
      { type: 'combo', by: f.id },
      { type: 'death', id: me.id },
    ],
    me,
    w,
  );
  assert.deepEqual(earned(t), []);
  count(t, [{ type: 'death', id: f.id }], me, w);
  assert.deepEqual(
    earned(t).map((d) => d.id),
    ['first', 'crown'],
  );
  assert.deepEqual(earned(t), []);
  t = freshTally(JSON.parse(JSON.stringify(t)));
  assert.deepEqual(earned(t), []);
  assert.deepEqual(freshTally().done, []);
  for (let n = 1; n < 40; n++) clearedLevel(t, levelPlan(n, 3), false);
  assert.equal(t.lands.length, 6);
  assert.equal(t.seasons.length, 4);
  assert.equal(t.untouched, 0);
  assert.deepEqual(
    earned(t).map((d) => d.id),
    ['lands', 'seasons'],
  );
});

test('every level leaves you with more health, more mana and something else', async () => {
  const { promote } = await import('../src/rules/endless.js');
  const build = { hp: 130, mods: {} },
    taken = [],
    g = { seed: 4 };
  for (let n = 0; n < 40; n++) {
    const { hp } = build,
      mana = build.mods.maxMana ?? 100;
    const gains = promote(build, taken, g);
    assert.ok(build.hp > hp && build.mods.maxMana > mana);
    assert.equal(gains.length, 4);
    for (const x of gains) assert.ok(x.name && x.text);
  }
  assert.equal(taken.length, 40);
  assert.ok(bookAt('moonvale', 41).length === FIGHTERS.moonvale.book.length);
});
