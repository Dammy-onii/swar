// The three fighters: what sets them apart, and the spells only they know.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIGHTERS, bookAt, freshBuild, learntAt } from '../src/rules/fighters.js';
import { leadAim } from '../src/rules/ai.js';
import { GIFTS } from '../src/rules/endless.js';
import {
  DT,
  SPELLS,
  WARD_TIME,
  addMage,
  createWorld,
  dashCooldown,
  inCover,
  leadsTo,
  noInput,
  rollCooldown,
  spellCost,
  spellFor,
  step,
} from '../src/rules/sim.js';
import { WEAPONS } from '../src/rules/weapons.js';

const fight = (who, gap = 20, level = 99) => {
  const w = createWorld(5);
  Object.assign(w, { bare: true, still: true, clouds: [], rocks: [] });
  const a = addMage(w, { team: 0, weapon: FIGHTERS[who].weapon, book: bookAt(who, level), ...freshBuild(who, 200) }),
    b = addMage(w, { team: 1, z: gap, hp: 400 });
  a.mana = a.maxMana;
  const seen = [];
  const go = (input, seconds) => {
    for (let t = 0; t < seconds; t += DT) {
      step(w, { [a.id]: { ...noInput(), ...input } });
      seen.push(...w.events.splice(0));
      input = { ...input, runes: [], cast: false };
    }
    return seen;
  };
  const weave = (id) => ({ runes: SPELLS[id].runes, cast: true });
  return { w, a, b, go, weave, seen };
};

test('no two spells in one book use the same runes, in whatever order they are pressed', () => {
  for (const [who, f] of Object.entries(FIGHTERS)) {
    const ids = f.book.map(([id]) => id);
    assert.equal(new Set(ids.map((id) => SPELLS[id].runes.join())).size, ids.length, who);
    for (const id of ids) {
      assert.equal(spellFor([...SPELLS[id].runes].reverse(), ids), id);
      assert.ok(SPELLS[id].text.length > 10);
    }
  }
});
test('spells come with the levels, and the later ones are bigger', () => {
  for (const [who, f] of Object.entries(FIGHTERS)) {
    assert.ok(bookAt(who, 1).length >= 2 && bookAt(who, 1).length <= 3);
    assert.deepEqual(bookAt(who, 99), f.book.map(([id]) => id)); // prettier-ignore
    let n = 0;
    for (let level = 1; level <= 20; level++)
      assert.equal(bookAt(who, level).length, (n += learntAt(who, level).length));
    const mana = f.book.map(([id]) => SPELLS[id].mana),
      half = Math.floor(mana.length / 2),
      mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
    assert.ok(mean(mana.slice(half)) > mean(mana.slice(0, half)), who);
  }
});
test('runes that lead nowhere start again, so nobody gets stuck', () => {
  const { a, go } = fight('verdant', 20, 1);
  go({ runes: ['fire', 'fire'] }, 0.05);
  assert.deepEqual(a.runes, ['fire']);
  go({ runes: ['storm'] }, 0.05);
  assert.ok(a.book.some((id) => leadsTo(a.runes, id)));
});
test('the gun is quick, the staff is mighty, and the other stands between', () => {
  const of = Object.fromEntries(Object.keys(FIGHTERS).map((who) => [who, fight(who).a]));
  const { player, verdant, moonvale } = of;
  const order = (f, ...who) => who.reduce((x, y) => (assert.ok(f(x) > f(y), String(f)), y));
  order((m) => m.mods.speed, verdant, player, moonvale);
  order((m) => m.maxMana, moonvale, player, verdant);
  order((m) => m.mods.power, moonvale, player, verdant);
  order((m) => m.mods.wardTime * WARD_TIME, moonvale, player, verdant);
  order((m) => -dashCooldown(m), verdant, player);
  order((m) => -rollCooldown(m), verdant, player);
  order((m) => m.book.length, moonvale, player, verdant);
  order((m) => m.mods.area, moonvale, player);
});
test('no gift ever makes a fighter worse', () => {
  const less = new Set(['dashCd', 'boost', 'cost', 'rollCd']);
  for (const who of Object.keys(FIGHTERS))
    for (const g of GIFTS) {
      const p = freshBuild(who, 200),
        was = structuredClone(p);
      g.apply(p);
      for (const [k, v] of Object.entries(was.mods))
        assert.ok(less.has(k) ? p.mods[k] <= v : p.mods[k] >= v, `${g.id} ${k}`);
    }
});
test('every trick works in a real fight, for its price', () => {
  for (const [who, f] of Object.entries(FIGHTERS))
    for (const [id] of f.book) {
      const { a, go, weave } = fight(who, 20),
        cost = spellCost(a, id),
        full = a.mana;
      const seen = go(weave(id), 0.02);
      assert.ok(
        seen.some((e) => e.type === (SPELLS[id].trick ? 'trick' : 'windup')),
        `${who} ${id}`,
      );
      assert.ok(Math.abs(full - cost - a.mana) < 1.5, `${id} ${a.mana}`);
      assert.deepEqual(a.runes, []);
    }
  const { a, go, weave } = fight('verdant');
  a.mana = 0;
  assert.ok(go(weave('windstep'), 0.02).some((e) => e.type === 'nomana'));
});
test('Bloom Restoration heals, but never past full', () => {
  const { a, go, weave } = fight('moonvale');
  a.hp = 100;
  go(weave('bloom'), 0.02);
  assert.equal(a.hp, 145);
  a.hp = a.maxHp - 5;
  a.mana = 100;
  go(weave('bloom'), 0.02);
  assert.equal(a.hp, a.maxHp);
});
test('Windstep and Moonlight Blink outrun plain flight', () => {
  const far = (who, id) => {
    const { a, go, weave } = fight(who, 400);
    go({ mz: 1, az: 1, ...(id ? weave(id) : {}) }, 0.5);
    return a.z;
  };
  assert.ok(far('verdant', 'windstep') > far('verdant') * 1.5);
  assert.ok(far('moonvale', 'moonblink') > far('moonvale') + 18);
});
test('a blink stops short of stone', () => {
  const { w, a, go, weave } = fight('moonvale', 400);
  w.rocks = [{ id: 'ruin0', ruin: true, stone: true, x: 0, y: 0, z: 20, r: 8, seed: 1, hp: 1e9 }];
  go({ az: 1, ...weave('moonblink') }, 0.05);
  assert.ok(a.z > 5 && a.z < 12.5, String(a.z));
});
test('Mist Veil hides you until you attack', () => {
  const { w, a, go, weave } = fight('verdant', 200);
  go(weave('veil'), 0.5);
  assert.ok(inCover(w, a));
  go({ bolt: true }, 0.1);
  assert.ok(!inCover(w, a));
});
test('Gale Break throws rivals back and clears their shots', () => {
  const { w, b, a, go, weave } = fight('verdant', 8);
  w.shots.push({ id: 900, type: 'bolt', owner: b.id, team: 1, x: 0, y: 6, z: 0, vx: 0, vy: 1, vz: 0, r: 0.5, dmg: 5, life: 5 }); // prettier-ignore
  go(weave('gale'), 0.4);
  assert.ok(b.z - a.z > 18, String(b.z));
  assert.ok(!w.shots.some((s) => s.id === 900));
  assert.ok(b.hp < b.maxHp);
});
test('Moonfall follows its mark, lands, and gives mana back; surging makes it cheaper', () => {
  const { a, b, go, weave } = fight('moonvale', 30);
  b.vx = 20;
  const full = spellCost(a, 'moonfall');
  go({ az: 1, ...weave('moonfall') }, 0.8);
  assert.ok(b.hp <= b.maxHp - 20, String(b.hp));
  assert.ok(a.magic.well > 0);
  a.surge = true;
  assert.ok(spellCost(a, 'moonfall') < full / 2);
});

// Each of them alone against a target that stands still, holding down the trigger.
const plainFire = (who, before = {}) => {
  const { b, go } = fight(who, 40);
  b.hp = b.maxHp = 9000;
  go({ bolt: true, ...before }, 6);
  return 9000 - b.hp;
};
test('everyone has a spell that reaches right across the sky, from the very first level', () => {
  for (const who of Object.keys(FIGHTERS)) {
    const [id] = bookAt(who, 1);
    assert.deepEqual(SPELLS[id].runes, ['frost', 'frost']); // the same two keys whoever you are
    const { b, go, weave } = fight(who, 230);
    go(weave(id), 2.6);
    assert.ok(b.hp < b.maxHp - 12, `${who} ${b.hp}`);
  }
});
test('with somebody in the sights, every gun and staff lands at least half its shots from far off', () => {
  for (const who of Object.keys(FIGHTERS)) {
    const { w, a, b } = fight(who, 140);
    b.hp = b.maxHp = 1e5;
    let shots = 0,
      hits = 0;
    for (let i = 0; i < 420; i++) {
      // the target weaves from side to side, so where it was when the shot left is never where it ends up
      const side = Math.floor(i / 50) % 2 ? 1 : -1;
      const [ax, ay, az] = leadAim(a, b, WEAPONS[a.weapon].speed);
      step(w, {
        [a.id]: { ...noInput(), ax, ay, az, mark: b.id, bolt: i < 240 },
        [b.id]: { ...noInput(), mx: side },
      });
      for (const e of w.events.splice(0))
        if (e.type === 'bolt') shots++;
        else if (e.type === 'hurt' && e.by === a.id) hits++;
    }
    assert.ok(hits >= shots * 0.5, `${who} ${hits} of ${shots}`);
  }
});
test('a well timed roll still slips a shot that follows', () => {
  const { w, a, b } = fight('verdant', 30);
  a.mark = b.id;
  step(w, { [a.id]: { ...noInput(), az: 1, mark: b.id, bolt: true }, [b.id]: { ...noInput(), roll: [1, 0, 0] } });
  for (let i = 0; i < 20; i++) step(w, { [a.id]: noInput(), [b.id]: noInput() });
  assert.equal(b.hp, b.maxHp);
});
test('the gun has three spells that reach across the sky', () => {
  for (const id of ['longshot', 'airburst', 'salvo']) {
    const { a, b, w } = fight('verdant', 150, 20);
    a.runes = [...SPELLS[id].runes];
    for (let i = 0; i < 180; i++)
      step(w, { [a.id]: { ...noInput(), az: 1, mark: b.id, cast: i === 0 }, [b.id]: { ...noInput(), mx: 1 } });
    assert.ok(b.hp < b.maxHp - 10, `${id} ${b.hp}`);
  }
});
test('the gun out-shoots the others, and the mage is the weakest without spells', () => {
  const [gun, both, mage] = ['verdant', 'player', 'moonvale'].map((who) => plainFire(who));
  assert.ok(gun > both * 1.5, `${gun} ${both}`);
  assert.ok(both > mage * 1.1, `${both} ${mage}`);
});
test('the mage out-casts the others with the same minute of mana', () => {
  const cast = (who) => {
    const { w, a, b } = fight(who, 35, 5),
      ids = a.book.filter((id) => !SPELLS[id].trick || id === 'moonfall').filter((id) => id !== 'nova');
    b.hp = b.maxHp = 9e5;
    let n = 0,
      harm = 0;
    for (let t = 0; t < 60; t += DT) {
      Object.assign(a, { x: 0, y: 0, z: 0 });
      Object.assign(b, { x: 0, y: 0, z: 35 });
      const id = ids[n % ids.length],
        go = !a.casting && a.mana >= spellCost(a, id);
      step(w, { [a.id]: { ...noInput(), bolt: true, ...(go && (n++, { runes: SPELLS[id].runes, cast: true })) } });
      for (const e of w.events.splice(0))
        if (e.type === 'hurt' && e.by === a.id && !['bolt', 'ball', 'orb', 'burn'].includes(e.kind)) harm += e.amount;
    }
    return harm;
  };
  const [gun, both, mage] = ['verdant', 'player', 'moonvale'].map(cast);
  assert.ok(mage > both * 1.3, `${mage} ${both}`);
  assert.ok(both > gun * 1.3, `${both} ${gun}`);
});
test('the gun hits harder after a dodge, and fires in the middle of a dash', () => {
  const { w, a, go } = fight('verdant', 200);
  go({ dash: true, bolt: true }, 0.1);
  assert.ok(a.dashT > 0 && w.shots.some((s) => s.type === 'ball' && s.dmg > 4.5));
  const other = fight('player', 200);
  other.go({ dash: true, bolt: true }, 0.1);
  assert.ok(!other.w.shots.length);
});
test('Bullet Storm turns each shot into three', () => {
  const { w, go, weave } = fight('verdant', 200);
  go(weave('triple'), 0.02);
  go({ bolt: true }, 0.02);
  assert.equal(w.shots.filter((s) => s.type === 'ball').length, 3);
});
test('a spell charges the next three staff bolts with its element', () => {
  const { w, a, go, weave } = fight('moonvale', 300);
  go(weave('moonfall'), 0.02);
  assert.deepEqual(a.charge, { el: 'frost', n: 3 });
  go({ bolt: true }, 3);
  assert.equal(a.charge, null);
  assert.ok(w.shots.length);
});
test('the Vanguard hits harder for changing between gun and spells', () => {
  const { a, go, weave, seen } = fight('player', 30);
  go({ bolt: true }, 1);
  assert.equal(a.momentumT, 0);
  go(weave('lance'), 1);
  assert.ok(a.momentumT > 0 && seen.some((e) => e.type === 'momentum'));
});
