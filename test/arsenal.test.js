// Weapons, the reworked spells, and how a group fights together.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, addMage, step, noInput, RADIUS, SPELLS } from '../src/rules/sim.js';
import { createBrain, leadAim, think } from '../src/rules/ai.js';
import { choose, createFormation } from '../src/rules/formation.js';
import { WEAPONS } from '../src/rules/weapons.js';
import { createDirector, KINDS, levelPlan } from '../src/rules/endless.js';
import { setLand, groundAt, land } from '../src/rules/terrain.js';

const DT = 1 / 60;
const open = (gap = 24, foes = 1) => {
  const w = createWorld(1);
  w.clouds = [];
  w.rocks = [];
  w.still = w.bare = true;
  const a = addMage(w, { team: 0, z: gap, hp: 400 });
  const them = Array.from({ length: foes }, (_, i) => addMage(w, { team: 1, x: i * 9, hp: 400 }));
  a.mana = 100;
  return { w, a, them, b: them[0] };
};
const aimed = (m, o, extra) => {
  const [ax, ay, az] = leadAim(m, o, WEAPONS[m.weapon].speed);
  return { ...noInput(), ax, ay, az, ...extra };
};
const run = (w, inputs, secs) => {
  const seen = [];
  for (let i = 0; i < secs * 60; i++) {
    step(w, inputs(i));
    seen.push(...w.events.splice(0));
  }
  return seen;
};
const cast = (id, i) => ({ runes: i === 0 ? SPELLS[id].runes : [], cast: i === 1 });

const thinkAll = (w, brains, foes) =>
  Object.fromEntries(foes.filter((f) => f.alive).map((f) => [f.id, think(w, brains[f.id], f, DT)]));

test('you can shoot, strike and cast from behind a ward, and it costs you some of it', () => {
  const behind = (extra) => {
    const { w, a, b } = open(12);
    const seen = run(w, (i) => ({ [a.id]: aimed(a, b, { ward: i === 0, ...extra(i) }) }), 1);
    return { seen, left: a.wardT, hurt: 400 - b.hp };
  };
  const idle = behind(() => ({})),
    firing = behind(() => ({ bolt: true }));
  assert.ok(firing.hurt > 0 && firing.left > 0, `hurt ${firing.hurt}, ward ${firing.left}`);
  assert.ok(firing.left < idle.left);
  assert.ok(behind((i) => ({ strike: i === 8 })).hurt > 0);
  assert.ok(behind((i) => cast('lance', i)).seen.some((e) => e.type === 'cast' || e.type === 'impact'));
});

test('each weapon hits what it is aimed at, in its own way', () => {
  const rate = (weapon) => {
    const { w, a, b } = open(25);
    a.weapon = weapon;
    const seen = run(w, () => ({ [a.id]: aimed(a, b, { bolt: true }) }), 6);
    return { harm: (400 - b.hp) / 6, shots: seen.filter((e) => e.type === 'bolt' && e.id === a.id).length };
  };
  const { rifle, longrifle, staff } = Object.fromEntries(Object.keys(WEAPONS).map((id) => [id, rate(id)]));
  assert.ok(longrifle.shots > rifle.shots * 1.4 && staff.shots < rifle.shots / 2);
  for (const r of [longrifle, staff]) assert.ok(r.harm > rifle.harm * 0.8 && r.harm < rifle.harm * 1.7, String(r.harm));
  assert.ok(longrifle.harm > rifle.harm);
});

test('lightning jumps along a line', () => {
  const { w, a, them, b } = open(20, 4);
  const seen = run(w, (i) => ({ [a.id]: aimed(a, b, cast('lightning', i)) }), 2);
  assert.ok(seen.filter((e) => e.type === 'chain').length >= 2 && them.filter((m) => m.hp < 400).length >= 3);
});

test('a snow globe keeps shots and gives them back', () => {
  const { w, a, b } = open(30);
  const seen = run(w, (i) => ({ [a.id]: aimed(a, b, cast('blizzard', i)), [b.id]: aimed(b, a, { bolt: i > 40 }) }), 9);
  assert.ok(seen.some((e) => e.type === 'caught'));
  assert.ok(b.hp < 400, 'they come back harder');
});

test('a phoenix lifts you once', () => {
  const { w, a, b } = open(30);
  run(w, (i) => ({ [a.id]: aimed(a, b, cast('phoenix', i)) }), 1.2);
  assert.ok(a.riseT > 0);
  const fall = () => {
    a.hp = 1;
    a.wardT = 0;
    return run(w, () => ({ [b.id]: aimed(b, a, { bolt: true }) }), 2).some((e) => e.type === 'rise');
  };
  assert.ok(fall() && a.alive);
  assert.ok(!fall() && !a.alive);
});

const calm = { at: { x: 0, y: 0, z: 60 }, low: false, hidden: 0, hp: 1, ward: false, still: 0, guns: true };
const company = (kinds) => {
  const w = createWorld(3);
  w.bare = true;
  const up = kinds.map((kind, i) =>
    Object.assign(addMage(w, { team: 1, x: i * 6, aura: kind === 'commander' ? 45 : 0 }), { kind }),
  );
  return { w, up, brains: Object.fromEntries(up.map((f) => [f.id, createBrain({ spells: ['lance'] })])) };
};
test('a commander picks the order that answers what you are doing', () => {
  const about = { troops: 5, near: 40, hurt: false, last: 'press' };
  const say = (s, a) => choose({ ...calm, ...s }, { ...about, ...a });
  assert.equal(say({ hidden: 2 }), 'search');
  assert.equal(say({ hidden: 9 }), 'shell');
  assert.equal(say({ ward: true }), 'hold');
  assert.equal(say({}, { last: 'hold' }), 'volley');
  assert.equal(say({ hp: 0.2 }), 'charge');
  assert.equal(say({}, { near: 10 }), 'guard');
  assert.equal(say({ still: 5 }), 'shell');
  assert.equal(say({}), 'pincer');
  assert.equal(say({}, { last: 'volley' }), 'press');
});
test('the troops do as they are told, and a few always hang back', () => {
  const { w, up, brains } = company(['commander', 'shade', 'shade', 'shade', 'warden', 'shade', 'shade']);
  const f = createFormation({ attackers: 3, wits: 1 }),
    roles = () => up.map((m) => brains[m.id].role);
  const go = (s, secs) => {
    const calls = [];
    for (let i = 0; i < secs * 60; i++) {
      const c = f.step({ ...calm, ...s }, up, brains, () => -1e9, { ...w, radius: RADIUS }, DT);
      if (c) calls.push(c);
      assert.equal(roles()[0], 'lead');
      assert.ok(roles().filter((r) => r === 'press' || r === 'flank').length <= 4);
    }
    return calls;
  };
  const calls = go({}, 30);
  assert.ok(new Set(calls).size >= 3, calls.join());
  assert.ok(roles().includes('watch') || roles().includes('guard'), roles().join());
  assert.ok(go({ ward: true }, 2).includes('hold'));
  assert.ok(
    up.slice(1).every((m) => brains[m.id].hush),
    'nobody fires at a raised ward',
  );
  assert.ok(go({ hidden: 2 }, 2).includes('search'));
  assert.ok(
    roles()
      .slice(1)
      .every((r) => r === 'search'),
  );
});
test('with no commander only a few attack while the rest watch from above, and they take turns', () => {
  const { w, up, brains } = company(['shade', 'shade', 'shade', 'shade']);
  const f = createFormation({ attackers: 1, wits: 0.2 }),
    went = new Set();
  for (let i = 0; i < 60 * 40; i++) {
    assert.equal(
      f.step(calm, up, brains, () => -1e9, { ...w, radius: RADIUS }, DT),
      false,
    );
    const at = up.filter((m) => brains[m.id].role === 'press');
    assert.equal(at.length, 1);
    went.add(at[0].id);
    for (const m of up) if (brains[m.id].role === 'watch') assert.ok(brains[m.id].post.y > 10);
  }
  assert.equal(went.size, 4);
});

test('beasts run along the ground and bite whoever is standing on it', () => {
  setLand('forest', 7, 330);
  const w = createWorld(5, 330);
  const me = addMage(w, { team: 0, z: 30, hp: 4000 });
  me.y = me.py = groundAt(0, 30) + 1;
  const plan = { ...levelPlan(6, 9), queue: ['stalker', 'stalker'], most: 2 };
  const director = createDirector(w, me, plan),
    { foes, brains } = director;
  assert.ok(KINDS.stalker.foot && director.left > 0);
  const was = me.hp;
  for (let i = 0; i < 60 * 25; i++) {
    director.step(DT);
    step(w, { [me.id]: { ...noInput(), my: -1 }, ...thinkAll(w, brains, foes) });
    w.events.length = 0;
  }
  assert.ok(foes.length && foes.every((f) => f.alt < 14), foes.map((f) => f.alt.toFixed(1)).join());
  assert.ok(me.hp < was, 'they never reached the player');
  setLand('forest', 1);
});

test('the sky gets wider every level, and the land with it', () => {
  let last = 0;
  for (let n = 1; n <= 13; n++) {
    const { radius } = levelPlan(n, 4);
    assert.ok(radius > last, `level ${n}`);
    last = radius;
    setLand('mesa', n, radius);
    assert.ok(land.radius === undefined || land.radius === radius);
  }
  const edge = (radius) => {
    const w = createWorld(2, radius);
    w.bare = w.still = true;
    w.rocks = [];
    const m = addMage(w, { team: 0 });
    let far = 0;
    for (let i = 0; i < 60 * 30; i++) {
      step(w, { [m.id]: { ...noInput(), mx: 1, ax: 1, az: 0, boost: true } });
      far = Math.max(far, Math.hypot(m.x, m.z));
      if (w.events.splice(0).some((e) => e.type === 'fling')) break;
    }
    return far;
  };
  assert.ok(edge(480) - edge(300) > 150);
  setLand('forest', 1);
});
