import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, addMage, step, noInput, spellFor, SPELLS, winner, ARENA, PILLARS, lineClear } from '../src/sim.js';
import { createBrain, think } from '../src/ai.js';
import { DUELS, PLAYER_HP, BOONS } from '../src/campaign.js';

const pair = () => {
  const w = createWorld(1);
  return { w, a: addMage(w, { team: 0, x: 0, z: 5 }), b: addMage(w, { team: 1, x: 0, z: -3 }) };
};
const run = (w, inputs, secs) => { for (let i = 0; i < secs * 60; i++) step(w, inputs(i)); };
const at = (m, extra) => ({ ...noInput(), ax: m.x, az: m.z, ...extra });

test('every rune pair makes one spell, in either order', () => {
  const found = new Set();
  for (const x of ['fire', 'frost', 'storm']) for (const y of ['fire', 'frost', 'storm']) {
    assert.equal(spellFor([x, y]), spellFor([y, x]));
    found.add(spellFor([x, y]));
  }
  assert.equal(found.size, Object.keys(SPELLS).length);
  assert.equal(spellFor(['fire']), null);
});

for (const id of Object.keys(SPELLS)) test(`${id} hurts a still target and spends mana`, () => {
  const { w, a, b } = pair();
  if (id === 'steam') b.z = 2;
  run(w, (i) => ({ [a.id]: at(b, { runes: i === 0 ? SPELLS[id].runes : [], cast: i === 1 }) }), 3);
  assert.ok(b.hp < 100, `${id} dealt no damage`);
  assert.equal(a.hp, 100);
});

test('ward throws a lance back at its caster', () => {
  const { w, a, b } = pair();
  run(w, (i) => ({ [a.id]: at(b, { runes: i === 0 ? ['frost', 'frost'] : [], cast: i === 1 }), [b.id]: at(a, { ward: i === 22 }) }), 2);
  assert.equal(b.hp, 100);
  assert.ok(a.hp < 100);
});

test('dash passes through a bolt', () => {
  const { w, a, b } = pair();
  b.z = 2;
  run(w, (i) => ({ [a.id]: at(b, { bolt: i === 0 }), [b.id]: at(a, { dash: i === 2, mz: 1 }) }), 0.5);
  assert.equal(b.hp, 100);
});

test('pillars stop lightning', () => {
  const { w, a, b } = pair();
  const p = PILLARS[0];
  a.x = p.x - 4; a.z = p.z; b.x = p.x + 4; b.z = p.z;
  assert.ok(!lineClear(a.x, a.z, b.x, b.z));
  run(w, (i) => ({ [a.id]: at(b, { runes: i === 0 ? ['storm', 'storm'] : [], cast: i === 1 }) }), 1);
  assert.equal(b.hp, 100);
});

test('no spell without the mana for it', () => {
  const { w, a, b } = pair();
  a.mana = 5;
  step(w, { [a.id]: at(b, { runes: ['fire', 'fire'], cast: true }) });
  assert.equal(a.casting, null);
  assert.equal(a.runes.length, 2);
});

test('boons all apply', () => {
  for (const b of BOONS) { const p = { hp: 100, mods: {} }; b.apply(p); assert.ok(p.hp > 100 || Object.keys(p.mods).length); }
});

// A middling computer stand-in plays the ladder: duels must end, stay inside the arena, and get harder.
export function ladder(games, log) {
  return DUELS.map((duel, d) => {
    let wins = 0, time = 0, late = 0;
    for (let s = 0; s < games; s++) {
      const w = createWorld(s * 77 + d);
      const me = addMage(w, { team: 0, x: 0, z: 9, hp: PLAYER_HP, element: 'fire' });
      const brains = { [me.id]: createBrain({ spells: Object.keys(SPELLS), react: 0.3, dodge: 0.5, aim: 0.12, pause: 1.4, fire: 0.6 }) };
      duel.foes.forEach((f, i) => { const m = addMage(w, { ...f, team: 1, x: (i - (duel.foes.length - 1) / 2) * 5, z: -9 }); brains[m.id] = createBrain(f.skill); });
      while (winner(w) === null && w.time < 180) {
        step(w, Object.fromEntries(w.mages.map((m) => [m.id, think(w, brains[m.id], m, 1 / 60)])));
        w.events.length = 0;
        for (const m of w.mages) assert.ok(Math.hypot(m.x, m.z) <= ARENA && Number.isFinite(m.hp));
      }
      if (winner(w) === null) late++;
      if (winner(w) === 0) wins++;
      time += w.time;
    }
    log?.(`${duel.title}: wins ${Math.round(wins / games * 100)}%, ${Math.round(time / games)}s, unfinished ${late}`);
    return { wins: wins / games, late };
  });
}

test('the ladder finishes and gets harder', (t) => {
  const r = ladder(60, (s) => t.diagnostic(s));
  assert.ok(r.every((d) => d.late === 0));
  assert.ok(r[0].wins > r[4].wins + 0.3);
});
