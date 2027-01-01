import assert from 'node:assert/strict';
import test from 'node:test';
import { follow, next, pick } from '../src/rules/targeting.js';
import { BARRAGE, addMage, createWorld, openFire, step } from '../src/rules/sim.js';

const at = (x, z, more) => ({ x, y: 0, z, alive: true, ...more });
const view = (foes, more) => ({ foes, eye: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: 1 }, attacker: null, ...more });

test('locking on takes whoever you face, not whoever is nearest or first', () => {
  const behind = at(0, -5),
    side = at(30, 5),
    front = at(4, 60);
  assert.equal(pick(view([behind, side, front])), front);
});
test('with nobody in front it takes whoever is attacking you, then whoever is nearest', () => {
  const near = at(0, -8),
    attacker = at(-40, -40);
  assert.equal(pick(view([near, attacker], { attacker })), attacker);
  assert.equal(pick(view([attacker, near])), near);
  assert.equal(pick(view([])), null);
});
test('someone behind cover gives way to someone in plain sight', () => {
  const hidden = at(0, 30),
    plain = at(8, 40);
  assert.equal(pick(view([hidden, plain], { clear: (f) => f !== hidden })), plain);
});
test('after a kill the view never swings round to a stranger behind you', () => {
  const dead = at(0, 20, { alive: false }),
    behind = at(0, -30),
    front = at(5, 40);
  assert.equal(follow(view([dead, behind])), null);
  assert.equal(follow(view([dead, behind], { attacker: behind })), behind);
  assert.equal(follow(view([dead, behind, front])), front);
});
test('Tab goes to your attacker, then visits everyone once round', () => {
  const ring = [0, 1, 2, 3].map((i) => at(Math.sin(i * 1.5) * 30, Math.cos(i * 1.5) * 30));
  assert.equal(next(view(ring, { attacker: ring[2] }), ring[0]), ring[2]);
  const seen = new Set();
  let now = ring[0];
  for (let i = 0; i < 4; i++) seen.add((now = next(view(ring), now)));
  assert.equal(seen.size, 4);
  assert.equal(next(view([ring[1]]), ring[1]), ring[1]);
});
test('a shell is marked before it lands, hurts either side, and can be walked away from', () => {
  for (const stay of [true, false]) {
    const w = createWorld(3);
    w.bare = true;
    w.rocks = [];
    w.clouds = [];
    const all = [addMage(w, { team: 0 }), addMage(w, { team: 1, x: 4 })];
    openFire(w, 1, 10);
    while (!w.barrage.shells.length) step(w, {});
    const s = w.barrage.shells[0];
    w.barrage.next = 99;
    assert.ok(s.t > BARRAGE.warn - 0.1);
    for (const m of all) Object.assign(m, { x: s.x + (stay ? 0 : 40), y: s.y, z: s.z, hp: m.maxHp });
    for (let i = 0; i < 150; i++) {
      step(w, {});
      if (stay && s.t > 0.05) for (const m of all) Object.assign(m, { x: s.x, y: s.y, z: s.z });
    }
    for (const m of all) assert.equal(m.hp < m.maxHp, stay);
  }
});
