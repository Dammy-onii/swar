import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createWorld,
  RADIUS,
  addMage,
  step,
  noInput,
  spellFor,
  SPELLS,
  COMMON,
  winner,
  SKY,
  inSight,
  windAt,
  MAX_SPEED,
  WARD_TIME,
} from '../src/rules/sim.js';
import { createBrain, think, leadAim } from '../src/rules/ai.js';
import { DUELS, PLAYER_HP, BOONS, mercy } from '../src/rules/campaign.js';
import { groundAt, trees, stones, riverAt, inLeaves, openGround, CANOPY, GLADE } from '../src/rules/terrain.js';
import { createLesson, LESSON } from '../src/rules/lesson.js';

const pair = (gap = 24) => {
  const w = createWorld(1);
  w.clouds = [];
  w.rocks = [];
  w.still = w.bare = true;
  const a = addMage(w, { team: 0, z: gap }),
    b = addMage(w, { team: 1, y: 3 });
  a.mana = b.mana = 100;
  return { w, a, b };
};
const at = (m, o, extra) => {
  const [ax, ay, az] = leadAim(m, o, 0);
  return { ...noInput(), ax, ay, az, ...extra };
};
const run = (w, inputs, secs) => {
  for (let i = 0; i < secs * 60; i++) step(w, inputs(i));
};
const cast = (id, i) => ({ runes: i === 0 ? SPELLS[id].runes : [], cast: i === 1 });

test('every pair and every trio of runes makes one spell, in any order', () => {
  const E = ['fire', 'frost', 'storm'],
    found = new Set();
  for (const x of E)
    for (const y of E) {
      assert.equal(spellFor([x, y]), spellFor([y, x]));
      found.add(spellFor([x, y]));
      for (const z of E) {
        assert.ok(spellFor([x, y, z]));
        assert.equal(spellFor([x, y, z]), spellFor([z, x, y]));
        found.add(spellFor([x, y, z]));
      }
    }
  assert.equal(found.size, COMMON.length);
});

for (const id of COMMON)
  test(`${id} hurts a hovering target`, () => {
    const { w, a, b } = pair(['burst', 'nova', 'phoenix'].includes(id) ? 7 : 24);
    run(w, (i) => ({ [a.id]: at(a, b, cast(id, i)) }), 4);
    assert.ok(b.hp < 100, `${id} dealt no damage`);
    assert.equal(a.hp, 100);
  });

test('fast shots never skip through a target', () => {
  for (let gap = 10; gap < 14; gap += 0.13) {
    const { w, a, b } = pair(gap);
    run(w, (i) => ({ [a.id]: at(a, b, { bolt: i === 0 }) }), 0.5);
    assert.ok(b.hp < 100, `missed at ${gap}`);
  }
});

test('ward throws a lance back at its caster', () => {
  const { w, a, b } = pair();
  run(w, (i) => ({ [a.id]: at(a, b, cast('lance', i)), [b.id]: at(b, a, { ward: i === 15 }) }), 2);
  assert.equal(b.hp, 100);
  assert.ok(a.hp < 100);
});

test('ward stops a beam, and dashing sideways slips out of one', () => {
  let { w, a, b } = pair();
  run(w, (i) => ({ [a.id]: at(a, b, cast('beam', i)), [b.id]: at(b, a, { ward: i === 48 }) }), 1.6);
  assert.equal(b.hp, 100);
  ({ w, a, b } = pair());
  run(
    w,
    (i) => ({ [a.id]: at(a, { x: 0, y: 3, z: 0 }, cast('beam', i)), [b.id]: at(b, a, { dash: i === 48, mx: 1 }) }),
    2,
  );
  assert.equal(b.hp, 100);
});

test('three strikes chain, close the gap and fill mana', () => {
  const { w, a, b } = pair(14);
  a.mana = 0;
  const seen = [];
  run(
    w,
    (i) => {
      seen.push(...w.events.splice(0));
      return { [a.id]: at(a, b, { strike: i % 6 === 0 && i < 60 }) };
    },
    1.6,
  );
  assert.equal(seen.filter((e) => e.type === 'strikehit').length, 3);
  assert.ok(seen.some((e) => e.type === 'combo' && e.name === 'Cyclone'));
  assert.ok(b.hp < 68 && a.mana > 25, `${b.hp} ${a.mana}`);
});

test('climbing or diving picks the finisher', () => {
  for (const [my, sign] of [
    [1, 1],
    [-1, -1],
  ]) {
    const { w, a, b } = pair(8);
    run(w, (i) => ({ [a.id]: at(a, b, { my, strike: i < 50 }) }), 1);
    assert.ok(Math.sign(b.y - 3) === sign, `thrown to ${b.y}`);
  }
});

test('a finisher breaks a ward that would have stopped a beam', () => {
  const { w, a, b } = pair(8);
  const seen = [];
  run(
    w,
    (i) => {
      seen.push(...w.events.splice(0));
      return { [a.id]: at(a, b, { strike: i > 25 && i < 90 }), [b.id]: at(b, a, { ward: i === 0 }) };
    },
    2,
  );
  assert.ok(seen.some((e) => e.type === 'wardbreak'));
});

test('a ward lasts, and lasts longer while held on mana', () => {
  const lasted = (hold) => {
    const { w, a } = pair();
    let t = 0;
    run(
      w,
      (i) => {
        if (a.wardT > 0) t += 1 / 60;
        return { [a.id]: { ...noInput(), ward: i === 0, wardHold: hold } };
      },
      12,
    );
    return t;
  };
  const tap = lasted(false),
    held = lasted(true);
  assert.ok(Math.abs(tap - WARD_TIME) < 0.1, `tap ${tap}`);
  assert.ok(held > tap + 2 && held < 11, `held ${held}`);
});

test('rolling slips a shot and pays mana', () => {
  const { w, a, b } = pair();
  b.mana = 10;
  run(
    w,
    (i) => ({
      [a.id]: at(a, { x: 0, y: 3, z: 0 }, { bolt: i === 0 }),
      [b.id]: at(b, a, { roll: i === 9 ? [1, 0, 0] : null }),
    }),
    0.5,
  );
  assert.equal(b.hp, 100);
  assert.ok(b.mana > 17);
});

test('elements react: fire shatters ice, storm overloads fire', () => {
  for (const [state, spell, name] of [
    ['rootT', 'meteor', 'Shatter'],
    ['burnT', 'lightning', 'Overload'],
    ['slowT', 'lightning', 'Conduct'],
  ]) {
    const { w, a, b } = pair(16);
    const seen = [];
    b[state] = 3;
    run(
      w,
      (i) => {
        seen.push(...w.events.splice(0));
        return { [a.id]: at(a, b, cast(spell, i)) };
      },
      1.5,
    );
    assert.ok(
      seen.some((e) => e.name === name),
      name,
    );
  }
});

test('mana is earned: slow in the open, fast in cloud, spent by boosting and surging', () => {
  const after = (setup, input, secs = 2) => {
    const { w, a } = pair();
    a.mana = 30;
    setup(w, a);
    run(w, () => ({ [a.id]: { ...noInput(), ...input } }), secs);
    return a;
  };
  const open = after(() => {}, {}).mana,
    cloud = after((w, a) => {
      w.clouds = [{ x: a.x, y: a.y, z: a.z, r: 9 }];
    }, {}).mana;
  assert.ok(open < 45 && cloud > open + 25);
  assert.ok(after(() => {}, { boost: true, mx: 1 }).mana < 30);
  assert.ok(
    after(
      (w, a) => {
        a.mana = 100;
      },
      { surge: true },
    ).surge,
  );
  assert.ok(!after(() => {}, { surge: true }).surge, 'surge needs full mana');
});

test('the air pushes back: wind, dives, climbs, cloud and slipstream all change your speed', () => {
  const pace = (input, setup = () => {}) => {
    const { w, a, b } = pair(60);
    setup(w, a, b);
    run(w, () => ({ [a.id]: { ...noInput(), ...input }, [b.id]: { ...noInput(), mz: -1 } }), 1);
    return Math.hypot(a.vx, a.vy, a.vz);
  };
  const level = pace({ mx: 1 });
  assert.ok(Math.abs(level - MAX_SPEED) < 0.5);
  assert.ok(pace({ my: -1 }) > level * 1.2 && pace({ my: 1 }) < level);
  assert.ok(
    pace({ mx: 1 }, (w, a) => {
      w.clouds = [{ x: a.x, y: a.y, z: a.z, r: 90 }];
    }) <
      level * 0.92,
  );
  assert.ok(
    pace({ mz: -1 }, (w, a, b) => {
      b.y = 0;
      b.z = a.z - 9;
    }) >
      level * 1.1,
  );
  const along = (sign) => {
    const { w, a } = pair();
    w.still = false;
    run(
      w,
      () => {
        const [x, z] = windAt(w, a.y),
          l = Math.hypot(x, z);
        return { [a.id]: { ...noInput(), mx: (x / l) * sign, mz: (z / l) * sign } };
      },
      1.5,
    );
    return Math.hypot(a.vx, a.vz);
  };
  assert.ok(along(1) > along(-1) * 1.1);
});

test('blows on a ward shove the one behind it, and say where they came from', () => {
  const { w, a, b } = pair();
  const seen = [];
  run(
    w,
    (i) => {
      seen.push(...w.events.splice(0));
      return { [a.id]: at(a, b, cast('lance', i)), [b.id]: { ...noInput(), ward: i === 5 } };
    },
    1,
  );
  const e = seen.find((x) => x.type === 'reflect');
  assert.ok(e && e.dz > 0.9, 'points back at the caster');
  assert.ok(b.z < -0.5, `only moved to ${b.z}`);
});

test('the storm flings back whoever touches it, from any height, however hard they push', () => {
  for (const y of [-90, 0, 90])
    for (const push of [{}, { boost: true, dash: true }, { roll: [1, 0, 0] }]) {
      const w = createWorld(5),
        a = addMage(w, { team: 0, x: 240, y });
      a.mods.boost = 0;
      w.rocks = [];
      let flings = 0,
        far = 0,
        near = 999;
      run(
        w,
        () => {
          flings += w.events.filter((e) => e.type === 'fling').length;
          w.events.length = 0;
          const d = Math.hypot(a.x, a.z);
          far = Math.max(far, d);
          if (flings) near = Math.min(near, d);
          return { [a.id]: { ...noInput(), mx: 1, my: y > 0 ? 0 : 0.36, ...push } };
        },
        8,
      );
      assert.ok(flings >= 1, 'never flung');
      assert.ok(far <= RADIUS + 0.01, `reached ${far}`);
      assert.ok(near < RADIUS - 55, `only thrown back to ${near}`);
    }
});

test('ruins are solid, stop shots and hide you, and leave the start clear', () => {
  for (let seed = 0; seed < 200; seed++)
    for (const k of createWorld(seed).rocks)
      assert.ok(Math.hypot(k.x, k.z) - k.r > 40 && Math.hypot(k.x, k.z) + k.r < RADIUS - SKY.edge);
  const { w, a, b } = pair(40);
  w.rocks = [{ id: 'ruin0', ruin: true, stone: true, x: 0, y: 0, z: 20, r: 8, seed: 1, hp: 1e9 }];
  b.y = 0;
  assert.ok(!inSight(w, a, b));
  run(w, (i) => ({ [a.id]: at(a, b, { bolt: true, ...cast('lightning', i) }) }), 2);
  assert.equal(b.hp, 100);
  run(
    w,
    () => {
      assert.ok(Math.hypot(a.x, a.y, a.z - 20) >= 8.99);
      return { [a.id]: { ...noInput(), mz: -1, mx: 0.1, boost: true } };
    },
    3,
  );
  assert.ok(a.z < 10, `stuck at ${a.z}`);
});

const walker = (x, z, up = 20) => {
  const w = createWorld(3);
  w.rocks = [];
  w.clouds = [];
  w.still = true;
  const a = addMage(w, { team: 0, x, z, y: groundAt(x, z) + up });
  return { w, a };
};
test('you can land, run over hill and river, and take off again', () => {
  const { w, a } = walker(0, 20);
  run(w, () => ({ [a.id]: { ...noInput(), my: -1 } }), 1.5);
  const lands = w.events.filter((e) => e.type === 'land').length;
  assert.ok(a.ground && lands === 1);
  let wet = false,
    far = 0;
  run(
    w,
    () => {
      assert.ok(a.ground, 'left the ground');
      assert.ok(Math.abs(a.y - groundAt(a.x, a.z) - 1) < 0.01);
      wet ||= a.wet;
      far = Math.min(far, a.z);
      return { [a.id]: { ...noInput(), mz: -0.9, my: -0.4 } };
    },
    11,
  );
  assert.ok(wet, 'never crossed the river');
  assert.ok(far < -110, `ran only to ${far}`);
  run(w, () => ({ [a.id]: { ...noInput(), my: 1 } }), 1);
  assert.ok(!a.ground && a.alt > 15);
});

test('nothing gets under the ground or inside a trunk, at any speed', () => {
  for (let s = 0; s < 24; s++) {
    const { w, a } = walker(Math.cos(s) * 90, Math.sin(s) * 90, 24);
    a.mods.boost = 0;
    run(
      w,
      (i) => {
        assert.ok(a.y >= groundAt(a.x, a.z) + 0.99);
        for (const t of trees)
          if (!w.gone.has(t.id) && Math.abs(t.x - a.x) < 3 && Math.abs(t.z - a.z) < 3 && a.y < t.top)
            assert.ok(Math.hypot(t.x - a.x, t.z - a.z) > t.r + 0.35, 'inside a tree');
        return {
          [a.id]: {
            ...noInput(),
            mx: Math.cos(s * 2 + i / 90),
            mz: Math.sin(s * 2 + i / 90),
            my: Math.sin(i / 40) * 0.3 - 0.1,
            boost: true,
            dash: i % 80 === 0,
          },
        };
      },
      6,
    );
  }
});

test('the forest is a forest: thick enough to hide in, open where duels begin', () => {
  assert.ok(trees.length > 1200 && trees.length < 3200, `${trees.length} trees`);
  assert.equal(new Set(trees.map((t) => t.kind)).size, 3);
  assert.ok(stones.length > 40);
  for (const t of trees) {
    assert.ok(Math.hypot(t.x, t.z) >= GLADE && riverAt(t.x, t.z) > 14);
    assert.ok(t.top < CANOPY, `tree top at ${t.top}`);
    assert.ok(inLeaves({ x: t.x, y: t.y + t.h * 0.6, z: t.z }));
  }
  const t = trees.find(
      (o) =>
        o.r > 0.5 &&
        Math.abs(groundAt(o.x - 6, o.z) - groundAt(o.x, o.z)) < 0.5 &&
        trees.every((n) => n === o || Math.hypot(n.x - o.x, n.z - o.z) > n.crown + 7),
    ),
    a = { x: t.x - 6, y: groundAt(t.x - 6, t.z) + 1.5, z: t.z };
  const [len, what] = openGround(a, 1, 0, 0, 30);
  assert.ok(len < 6 && len > 4 && what === 'wood', `${what} at ${len}`);
  assert.equal(openGround({ x: 0, y: 0, z: 0 }, 0, -1, 0, 200)[1], 'earth');
});

test('a trunk is cover until it is shot down, and stays down', () => {
  const t = trees.find((o) => o.r > 0.4 && Math.hypot(o.x, o.z) < 200),
    w = createWorld(3);
  w.rocks = [];
  w.clouds = [];
  w.still = true;
  const y = groundAt(t.x, t.z) + 2.5,
    a = addMage(w, { team: 0, x: t.x - 7, y, z: t.z }),
    b = addMage(w, { team: 1, x: t.x + 3, y, z: t.z });
  assert.ok(!inSight(w, a, b));
  const seen = [];
  let firstHit = 0;
  run(
    w,
    () => {
      seen.push(...w.events.splice(0));
      if (!firstHit && b.hp < b.maxHp) firstHit = w.time;
      b.x = t.x + 3;
      b.y = a.y = y;
      a.x = t.x - 7;
      a.z = b.z = t.z;
      for (const m of [a, b]) m.vx = m.vy = m.vz = 0;
      return { [a.id]: { ...noInput(), ax: 1, az: 0, bolt: true }, [b.id]: { ...noInput(), ax: -1, az: 0 } };
    },
    6,
  );
  assert.ok(seen.filter((e) => e.type === 'chip').length >= 4, 'fell too easily');
  assert.equal(seen.filter((e) => e.type === 'fell').length, 1);
  assert.ok(w.gone.has(t.id) && inSight(w, a, b) && firstHit > 1.2, `first hit at ${firstHit}`);
  assert.ok(!inLeaves({ x: t.x, y: t.y + t.h * 0.6, z: t.z }, w.gone));
  assert.equal(createWorld(3).gone.size, 0);
});

test('a blast clears the trees round it and breaks boulders', () => {
  const s = stones.find((o) => o.r > 0.9 && Math.hypot(o.x, o.z) < 200),
    w = createWorld(3);
  w.rocks = [];
  w.clouds = [];
  w.still = true;
  const a = addMage(w, { team: 0, x: s.x, y: s.y + 14, z: s.z });
  a.runes = ['fire', 'fire', 'fire'];
  a.mana = a.maxMana = 200;
  for (let n = 0; n < 4 && !w.gone.has(s.id); n++) {
    a.mana = 200;
    a.runes = [...SPELLS.meteor.runes];
    a.x = s.x;
    a.y = s.y + 14;
    a.z = s.z;
    run(w, (i) => ({ [a.id]: { ...noInput(), ay: -1, az: 0, cast: i === 0 } }), 2.5);
  }
  assert.ok(w.gone.has(s.id));
});

test('clouds break seeker locks', () => {
  const { w, a, b } = pair();
  w.clouds = [{ x: b.x, y: b.y, z: b.z, r: 6 }];
  run(w, (i) => ({ [a.id]: at(a, b, cast('seekers', i)) }), 4);
  assert.equal(b.hp, 100);
});

test('no spell without the mana for it', () => {
  const { w, a, b } = pair();
  a.mana = 5;
  step(w, { [a.id]: at(a, b, { runes: ['fire', 'fire'], cast: true }) });
  assert.equal(a.casting, null);
  assert.equal(a.runes.length, 2);
});

test('boons all apply', () => {
  for (const b of BOONS) {
    const p = { hp: 100, mods: {} };
    b.apply(p);
    assert.ok(p.hp > 100 || Object.keys(p.mods).length);
  }
});

test('flight answers at once and stops when let go', () => {
  const { w, a } = pair();
  run(w, () => ({ [a.id]: { ...noInput(), my: 1 } }), 0.25);
  assert.ok(a.vy > 24, `only ${a.vy.toFixed(1)} after a quarter second`);
  run(w, () => ({}), 0.5);
  assert.ok(a.vy < 3, `still drifting at ${a.vy.toFixed(1)}`);
});

test('the lesson can be finished by doing what it says', () => {
  const { w, a, b } = pair();
  const lesson = createLesson(),
    doing = [
      { mx: 1 },
      { my: 1 },
      { my: -1 },
      {},
      { bolt: true },
      { dash: true, boost: true, mx: 1 },
      { roll: [1, 0, 0] },
      { strike: true },
      { ward: true },
      {},
      { surge: true },
    ];
  let t = 0,
    woven = false;
  while (!lesson.done && t < 60) {
    const i = lesson.step,
      last = i === LESSON.length - 2;
    w.events.length = 0;
    if (i === 8) w.events.push({ type: 'reflect', id: a.id });
    if (i === 3) w.events.push({ type: 'lock', id: a.id });
    if (i === 2) w.events.push({ type: 'land', id: a.id });
    step(w, {
      [a.id]: at(a, b, { ...doing[i], ...(last ? { runes: woven ? [] : ['frost', 'frost'], cast: woven } : {}) }),
    });
    if (last) woven = true;
    lesson.watch(a, w.events, 1 / 60);
    b.hp = b.maxHp;
    a.mana = a.maxMana;
    t += 1 / 60;
  }
  assert.ok(lesson.done, `stuck on step ${lesson.step + 1}`);
});

// Computer stand-ins of different skill fly the ladder. Duels must end, stay in the sky and get harder,
// and somebody new to the game has to be able to win the first one.
const PILOTS = {
  beginner: {
    marks: true,
    spells: ['lance', 'seekers'],
    react: 0.75,
    dodge: 0.1,
    aim: 0.16,
    pause: 7,
    fire: 0.3,
    rush: 0.1,
  },
  middling: { marks: true, spells: COMMON, react: 0.35, dodge: 0.4, aim: 0.07, pause: 2, fire: 0.5 },
};
function fly(duel, d, pilot, games, losses = 0, low = false) {
  let wins = 0,
    time = 0,
    late = 0,
    left = 0;
  for (let s = 0; s < games; s++) {
    const w = createWorld(s * 77 + d);
    const me = addMage(w, { team: 0, z: 18, hp: PLAYER_HP });
    const brains = { [me.id]: createBrain(PILOTS[pilot]) };
    duel.foes.forEach((f, i) => {
      const m = addMage(w, {
        ...f,
        mods: { ...f.mods, damage: (f.mods?.damage ?? 1) * mercy(losses) },
        team: 1,
        x: (i - (duel.foes.length - 1) / 2) * 12,
        z: -16,
      });
      brains[m.id] = createBrain(f.skill);
    });
    if (low)
      for (const m of w.mages) {
        m.z += 60 * m.team + 70;
        m.y = groundAt(m.x, m.z) + 4;
      }
    while (winner(w) === null && w.time < 240) {
      step(w, Object.fromEntries(w.mages.map((m) => [m.id, think(w, brains[m.id], m, 1 / 60)])));
      w.events.length = 0;
      for (const m of w.mages)
        assert.ok(
          !m.alive ||
            (m.y >= groundAt(m.x, m.z) &&
              m.y <= SKY.high &&
              Math.hypot(m.x, m.z) <= RADIUS + 0.01 &&
              Number.isFinite(m.hp + m.x + m.z)),
        );
    }
    if (winner(w) === null) late++;
    if (winner(w) === 0) {
      wins++;
      left += me.hp / me.maxHp;
    }
    time += w.time;
  }
  return { wins: wins / games, late, time: time / games, left: left / Math.max(1, wins) };
}
// One test to a duel, so that they can be run side by side.
for (const pilot of Object.keys(PILOTS))
  DUELS.forEach((duel, d) =>
    test(`the ladder for a ${pilot} pilot, duel ${d + 1}`, (t) => {
      const r = fly(duel, d, pilot, 50);
      t.diagnostic(
        `${pilot} v ${duel.title}: wins ${Math.round(r.wins * 100)}%, ${Math.round(r.time)}s, health left ${Math.round(r.left * 100)}%`,
      );
      assert.ok(r.late <= 1);
      if (d === 0) assert.ok(r.wins >= 0.98);
      if (d === DUELS.length - 1) assert.ok(r.wins < 0.98, 'the last rival has to win now and then');
    }),
  );

test('duels that start among the trees still get fought out', (t) => {
  for (const d of [0, 2, 4]) {
    const r = fly(DUELS[d], d, 'middling', 12, 0, true);
    t.diagnostic(
      `in the forest v ${DUELS[d].title}: wins ${Math.round(r.wins * 100)}%, ${Math.round(r.time)}s, unfinished ${r.late}`,
    );
    assert.ok(r.late <= 1);
  }
});
