// Computer mages. A brain only produces the same input object a player does.
import { groundAt, rooted, CANOPY } from './terrain.js';
import { WEAPONS } from './weapons.js';
import {
  noInput,
  spellFor,
  hides,
  inSight,
  random,
  spellCost,
  SPELLS,
  SKY,
  SURGE_AT,
  LANCE_SPEED,
  SPELL_SPEED,
} from './sim.js';

export function createBrain(skill) {
  return {
    // react: seconds before answering a threat. dodge: chance to answer at all.
    // aim: error in radians. pause: rest between spells. fire: share of time spent shooting.
    react: 0.3,
    dodge: 0.5,
    aim: 0.05,
    pause: 1.6,
    fire: 0.6,
    range: 28,
    rush: 0.2,
    // melee: how readily it draws the blade. surge: whether it knows how.
    melee: 0.25,
    // lands: comes down to fight a rival who is on the ground. crawler: never leaves it.
    lands: false,
    crawler: false,
    surge: false,
    // wits: how often it has the sense not to shoot at a raised ward.
    wits: 0,
    // marks: has the help with long shots that a person gets. For whoever is flying in the player's place.
    marks: false,
    spells: ['seekers'],
    ...skill,
    mode: 'orbit',
    modeT: 0,
    side: 1,
    lift: 0,
    burstT: 0,
    shooting: false,
    ex: 0,
    ey: 0,
    errT: 0,
    // ease: seconds before it attacks at all, then seconds to work up to its full self.
    ease: [0, 0],
    age: 0,
    swings: 0,
    swingT: 1,
    plan: null,
    planT: 1.5,
    seen: new Set(),
    threat: null,
    last: null, // where the rival was last seen, and when
    hunt: null, // where it is looking now
    wary: null, // whether it has made up its mind about the ward in front of it
  };
}

// Direction that hits a target moving at a steady speed.
export function leadAim(m, foe, speed) {
  let x = foe.x - m.x,
    y = foe.y - m.y,
    z = foe.z - m.z;
  if (speed) {
    const t = Math.hypot(x, y, z) / speed;
    x += foe.vx * t;
    y += foe.vy * t;
    z += foe.vz * t;
  }
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

const NEAR = { burst: 11, nova: 12, blink: 60, hail: 45, maelstrom: 40 };
function pick(w, b, m, foe, dist) {
  const options = b.spells.filter(
    (s) =>
      m.mana >= spellCost(m, s) &&
      (NEAR[s] ?? 200) > dist &&
      (s !== 'phoenix' || m.hp < m.maxHp * 0.6) &&
      (s !== 'blink' || dist > 10),
  );
  if (!options.length) return null;
  if (options.includes('burst') && random(w) < 0.75) return 'burst';
  if (options.includes('phoenix')) return 'phoenix';
  if (foe.rootT > 0.3 && options.includes('beam')) return 'beam';
  return options[Math.floor(random(w) * options.length)];
}

function findThreat(w, b, m) {
  const notice = (key, make) => {
    if (b.seen.has(key)) return;
    b.seen.add(key);
    if (random(w) < b.dodge) b.threat = { delay: b.react * (0.7 + random(w) * 0.6), ...make };
  };
  const aside = (x, y, z) => {
    // any direction square to the line of fire
    const a = random(w) * Math.PI * 2,
      h = Math.hypot(x, z) || 1,
      rx = -z / h,
      rz = x / h;
    return { x: rx * Math.cos(a), y: Math.sin(a) * 0.8, z: rz * Math.cos(a) };
  };
  for (const s of w.shots) {
    if (s.team === m.team || s.orbit || s.held) continue;
    const dx = m.x - s.x,
      dy = m.y - s.y,
      dz = m.z - s.z,
      d = Math.hypot(dx, dy, dz);
    if (s.type === 'thunder') {
      if (d < 9) notice(`t${s.id}:${Math.round(w.time)}`, { ...aside(dx, dy, dz), hold: 0.8, heavy: d < 5 });
      continue;
    }
    if (s.type === 'blizzard' || s.type === 'maelstrom') {
      if (d < s.r + 5) notice(`b${s.id}`, { x: dx, y: dy, z: dz, hold: 1, heavy: d < s.r });
      continue;
    }
    if (s.type === 'seeker') {
      if (d < 13)
        notice(`s${s.owner}:${Math.round(w.time)}`, { ...aside(s.vx, s.vy, s.vz), hold: 0.4, heavy: true, delay: 0 });
      continue;
    }
    if (s.type === 'lance' || s.type === 'starspear' || s.type === 'meteor' || s.type === 'trinity')
      notice(`p${s.id}`, { ...aside(s.vx, s.vy, s.vz), hold: 0.3, heavy: true, delay: b.react * 0.4 });
    else if (d < 30) notice(`v${Math.round(w.time * 1.2)}`, { ...aside(s.vx, s.vy, s.vz), hold: 0.5, heavy: false });
  }
  for (const o of w.mages) {
    if (o.team !== m.team && o.strike?.phase === 'lunge' && o.strike.foe === m.id)
      notice(`k${o.id}:${Math.round(w.time * 1.5)}`, {
        ...aside(o.ax, o.ay, o.az),
        hold: 0.3,
        heavy: true,
        delay: b.react * 0.25,
      });
    if (
      o.team === m.team ||
      !(o.beam || (o.casting && (o.casting.spell === 'beam' || o.casting.spell === 'lightning') && o.casting.t < 0.42))
    )
      continue;
    notice(`l${o.id}:${Math.round(w.time)}`, { ...aside(o.ax, o.ay, o.az), hold: 0.8, heavy: true });
  }
  if (b.seen.size > 500) b.seen.clear();
}

export function think(w, b, m, dt) {
  const input = noInput();
  input.ax = m.ax;
  input.ay = m.ay;
  input.az = m.az;
  let foe = null,
    dist = Infinity;
  for (const o of w.mages) {
    const d = Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z);
    if (o.alive && o.team !== m.team && d < dist) {
      foe = o;
      dist = d;
    }
  }
  // A Storm Step leaves a ghost behind, and it looks real enough to whoever was not right beside it.
  const ghost = dist > 7 && foe && w.ghosts.find((g) => g.of === foe.id);
  if (ghost) {
    foe = { ...foe, ...ghost };
    dist = Math.hypot(foe.x - m.x, foe.y - m.y, foe.z - m.z) || 1;
  }
  if (!foe || !m.alive) return input;
  // Whoever is in cover is gone from sight. For a moment it goes on as if they were still there; then it starts to look.
  const covered = !ghost && hides(w, foe, m);
  if (!covered) {
    b.last = { x: foe.x, y: foe.y, z: foe.z, alt: foe.alt, t: w.time };
    b.hunt = null;
  } else b.last ??= { x: foe.x, y: foe.y, z: foe.z, alt: foe.alt, t: w.time };
  const lostFor = w.time - b.last.t,
    lost = lostFor > 0.7;
  if (covered) {
    const { x, y, z, alt } = b.last;
    foe = { ...foe, x, y, z, alt, vx: 0, vy: 0, vz: 0, wardT: 0, rootT: 0 };
    dist = Math.hypot(x - m.x, y - m.y, z - m.z) || 1;
  }
  if (lost && !b.post && (!b.hunt || b.hunt.t < w.time || Math.hypot(b.hunt.x - m.x, b.hunt.z - m.z) < 3)) {
    const a = random(w) * Math.PI * 2,
      r = 3 + random(w) * Math.min(45, 5 + lostFor * 2.5),
      x = foe.x + Math.cos(a) * r,
      z = foe.z + Math.sin(a) * r,
      floor = w.bare ? SKY.low + 14 : groundAt(x, z) + 3.5;
    b.hunt = { x, y: Math.max(floor, foe.y + (random(w) - 0.5) * r * 0.6), z, low: foe.alt < 7, t: w.time + 3 };
  }
  const post = b.post ?? (lost ? b.hunt : null);
  const dx = (foe.x - m.x) / dist,
    dy = (foe.y - m.y) / dist,
    dz = (foe.z - m.z) / dist;
  const hidden = covered || !inSight(w, m, foe),
    behind = !covered && hidden && !!w.root && !w.root.ruin; // behind: only a tree or a boulder in the way, and those soon break

  // Aim ahead, with an error that wanders and grows when the target is in cloud.
  b.errT -= dt;
  if (b.errT <= 0) {
    const e = b.aim * (hidden ? 5 : 1);
    b.errT = 0.3;
    b.ex = (random(w) * 2 - 1) * e;
    b.ey = (random(w) * 2 - 1) * e;
  }
  const spell = m.casting?.spell ?? b.plan?.spell;
  const speed =
    spell === 'lance' ? LANCE_SPEED : spell === 'beam' || spell === 'lightning' ? 0 : WEAPONS[m.weapon].speed;
  if (b.marks && !hidden) input.mark = foe.id;
  const [lx, ly, lz] = leadAim(m, foe, b.marks ? (SPELL_SPEED[spell] ?? speed) : speed),
    h = Math.hypot(lx, lz) || 1;
  const ax = lx - (lz / h) * b.ex,
    ay = ly + b.ey,
    az = lz + (lx / h) * b.ex,
    al = Math.hypot(ax, ay, az);
  input.ax = ax / al;
  input.ay = ay / al;
  input.az = az / al;

  b.age += dt;
  const hot = Math.max(0, Math.min(1, b.ease[1] ? (b.age - b.ease[0]) / b.ease[1] : 1)),
    wait = b.age < b.ease[0] || !!b.hush || lost; // how warmed up it is
  // Shooting at a raised ward only gets the shot sent back. The brighter ones wait for it to drop, or use the blade.
  if (foe.wardT > 0.1) b.wary ??= random(w) < b.wits;
  else b.wary = null;

  // Dogfight: circle, climb or dive, and now and then rush straight past.
  b.modeT -= dt;
  if (b.modeT <= 0) {
    const r = random(w);
    b.mode = r < b.rush ? 'rush' : r < b.rush + 0.12 ? 'flee' : 'orbit';
    b.modeT = b.mode === 'orbit' ? 1.2 + random(w) * 2 : 0.9 + random(w) * 0.6;
    if (random(w) < 0.5) b.side *= -1;
    b.lift = random(w) * 2 - 1;
    if (b.mode === 'rush' && random(w) < 0.6) input.dash = true;
  }
  const flat = Math.hypot(dx, dz) || 1,
    tx = (-dz / flat) * b.side,
    tz = (dx / flat) * b.side;
  const close = b.mode === 'rush' ? 1.4 : b.mode === 'flee' ? -1 : Math.max(-1, Math.min(1, (dist - b.range) / 9));
  const around = b.mode === 'rush' ? 0.45 : 1;
  input.mx = dx * close + tx * around;
  input.mz = dz * close + tz * around;
  input.my = dy * close * 0.8 + b.lift * 0.75;

  if (dist > 60) {
    input.boost = true;
    input.mx = dx;
    input.my = dy;
    input.mz = dz;
  } // nobody gets left behind
  // Under orders: hold your place in the line, keeping up as it moves.
  if (post) {
    const x = post.x - m.x,
      y = post.y - m.y,
      z = post.z - m.z,
      d = Math.hypot(x, y, z) || 1,
      k = Math.min(1, d / 6) / d;
    input.mx = x * k;
    input.my = y * k;
    input.mz = z * k;
    input.dash = false;
    input.boost = d > 22;
  }
  // On foot. Crawlers always are; others land when their rival does and it is their turn to go in.
  const afoot = !w.bare && (b.crawler || (b.lands && foe.alt < 7 && (post ? post.low : b.mode !== 'flee')));
  if (afoot) {
    input.my = m.alt > 0.3 ? -0.9 : 0;
    if (!post) {
      input.boost = dist > 24;
      if (b.crawler && dist > 9) {
        // weaving as it runs, so it is not simply shot on the way in
        const weave = Math.sin(b.age * 2.6) * 0.75;
        input.mx = dx + tx * weave;
        input.mz = dz + tz * weave;
      }
    }
  }
  // Keep off the stone and out of the storm.
  for (const k of w.rocks) {
    const x = m.x - k.x,
      y = m.y - k.y,
      z = m.z - k.z,
      d = Math.hypot(x, y, z),
      near = 1 - (d - k.r) / 13;
    if (near > 0) {
      const side = 1.6 * near;
      input.mx += ((x - dz * k.r * 0.6 * b.side) / d) * side;
      input.my += (y / d + 0.35) * side;
      input.mz += ((z + dx * k.r * 0.6 * b.side) / d) * side;
    }
  }
  const out = Math.hypot(m.x, m.z),
    rim = (out - (w.radius - SKY.edge * 1.6)) / (SKY.edge * 0.8);
  if (rim > 0) {
    input.mx -= (m.x / out) * rim * 1.5;
    input.mz -= (m.z / out) * rim * 1.5;
  }
  if (m.y > SKY.high - 12) input.my -= 1.2;
  // Stay over the trees, unless the rival has gone down among them.
  if (!w.bare) {
    const floor = groundAt(m.x, m.z),
      low = foe.y < floor + 28,
      room = m.y - floor - (low ? 5 : 32);
    if (room < 8 && !afoot) input.my += (8 - room) * 0.22;
    if (m.y < CANOPY)
      for (const t of rooted(m.x + m.vx * 0.3, m.z + m.vz * 0.3, w.gone)) {
        const x = m.x + m.vx * 0.22 - t.x,
          z = m.z + m.vz * 0.22 - t.z,
          d = Math.hypot(x, z) || 1,
          near = 1 - (d - t.r) / 6;
        if (near > 0 && m.y < t.top) {
          input.mx += ((x - z * 0.7 * b.side) / d) * near * 2;
          input.mz += ((z + x * 0.7 * b.side) / d) * near * 2;
        }
      }
  } else if (m.y < SKY.low + 12) input.my += 1.2;

  findThreat(w, b, m);
  if (b.threat) {
    const t = b.threat;
    if (afoot) t.y = 0; // sideways, not up
    t.delay -= dt;
    if (t.delay <= 0) {
      const l = Math.hypot(t.x, t.y, t.z) || 1;
      input.mx = t.x / l;
      input.my = t.y / l;
      input.mz = t.z / l;
      if (t.heavy && !t.used) {
        t.used = true;
        const r = random(w),
          roll = [t.x / l, t.y / l, t.z / l];
        if (r < 0.35 && m.rollCd <= 0) input.roll = roll;
        else if (m.dashCd <= 0) input.dash = true;
        else if (m.wardCd <= 0) input.ward = true;
        else input.roll = roll;
      } else if (!t.heavy && !t.used) {
        t.used = true;
        if (random(w) < 0.3) input.roll = [t.x / l, t.y / l, t.z / l];
      }
      t.hold -= dt;
      if (t.hold <= 0) b.threat = null;
    }
  }

  b.burstT -= dt;
  if (b.burstT <= 0) {
    b.shooting = !wait && random(w) < b.fire * (0.35 + 0.65 * hot);
    b.burstT = 0.5 + random(w) * 0.9;
  }
  input.bolt =
    !lost &&
    !b.wary &&
    (b.volley || b.shooting) &&
    dist < (b.volley ? 95 : 70) &&
    (!hidden || behind || random(w) < 0.3);

  // Now and then, draw the blade: sooner if the rival is hiding behind a ward.
  b.swingT -= dt;
  if (b.swingT <= 0) {
    b.swingT = 0.7 + random(w) * 0.6;
    if (dist < 15 && !hidden && !wait && random(w) < b.melee * hot * (foe.wardT > 0.6 ? 2 + b.wits : 1))
      b.swings = 1 + Math.floor(random(w) * 3);
  }
  if (b.swings > 0 && !m.strike && !m.casting && !lost) {
    input.strike = true;
    b.swings--;
    input.my += [0, 1, -1][Math.floor(random(w) * 3)];
    if (m.strikeCd > 0 || dist > 16) b.swings = 0;
  }
  if (b.crawler) input.my = Math.min(0.3, input.my);
  if (b.surge && !m.surge && m.mana >= SURGE_AT && dist < 50) input.surge = true;

  // Spells are woven one rune at a time, so an attentive player can read them coming.
  b.planT -= dt;
  if (b.planT <= 0) {
    if (!b.plan) {
      const s = hidden || wait || b.wary ? null : pick(w, b, m, foe, dist);
      if (s) {
        b.plan = { spell: s, runes: [...SPELLS[s].runes] };
        input.drop = m.runes.length > 0;
      }
      b.planT = 0.25;
    } else if (b.plan.runes.length) {
      input.runes.push(b.plan.runes.shift());
      b.planT = Math.min(0.4, b.pause * 0.3);
    } else {
      if (!lost && spellFor(m.runes, m.book) === b.plan.spell) input.cast = true;
      b.plan = null;
      b.planT = b.pause * (0.7 + random(w) * 0.6) * (1.8 - 0.8 * hot);
    }
  }
  return input;
}
