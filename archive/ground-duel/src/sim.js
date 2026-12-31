// Combat rules. No rendering, no DOM: step(world, inputs) is all there is, so the
// same code can later run on a server for player-versus-player.

export const DT = 1 / 60;
export const ARENA = 16;
export const PILLARS = Array.from({ length: 6 }, (_, i) => {
  const a = (i / 6) * Math.PI * 2;
  return { x: Math.cos(a) * 9, z: Math.sin(a) * 9, r: 1.15 };
});

export const ELEMENTS = ['fire', 'frost', 'storm'];

export const SPELLS = {
  meteor: { name: 'Meteor', runes: ['fire', 'fire'], mana: 34, windup: 0.3, hint: 'Falls where you point' },
  steam: { name: 'Steam Burst', runes: ['fire', 'frost'], mana: 24, windup: 0.16, hint: 'Throws back anyone close' },
  sparks: { name: 'Seeker Sparks', runes: ['fire', 'storm'], mana: 26, windup: 0.22, hint: 'Three sparks that chase' },
  lance: { name: 'Ice Lance', runes: ['frost', 'frost'], mana: 28, windup: 0.32, hint: 'Freezes in place' },
  blizzard: { name: 'Blizzard', runes: ['frost', 'storm'], mana: 32, windup: 0.32, hint: 'Slow storm that drags foes in' },
  lightning: { name: 'Lightning', runes: ['storm', 'storm'], mana: 30, windup: 0.5, hint: 'Instant line, stopped by pillars' },
};

export function spellFor(runes) {
  if (runes.length < 2) return null;
  const key = [...runes].sort((a, b) => ELEMENTS.indexOf(a) - ELEMENTS.indexOf(b)).join();
  return Object.keys(SPELLS).find((id) => SPELLS[id].runes.join() === key);
}

const BODY = 0.55;
const SPEED = 6.4;
const DASH_TIME = 0.2;
const DASH_SPEED = 21;
const METEOR_DELAY = 0.95;
const STEAM_RADIUS = 4.6;

const baseMods = () => ({
  power: 1, bolt: 1, twin: false, regen: 1, dashCd: 1, wardTime: 1, speed: 1,
  freeze: 1, burn: 1, area: 1, leech: 0, cost: 1,
});

export function createWorld(seed = 1) {
  return { time: 0, seed: seed >>> 0, nextId: 1, mages: [], projectiles: [], zones: [], events: [] };
}

export function random(w) {
  w.seed = (w.seed + 0x6d2b79f5) >>> 0;
  let t = w.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function addMage(w, { team, x, z, hp = 100, element = 'fire', mods = {} }) {
  const m = {
    id: w.nextId++, team, x, z, px: x, pz: z, vx: 0, vz: 0, kx: 0, kz: 0,
    facing: Math.atan2(-x, -z), hp, maxHp: hp, mana: 100, maxMana: 100, element,
    runes: [], alive: true, casting: null, boltCd: 0,
    dashT: 0, dashCd: 0, dashX: 0, dashZ: 0, wardT: 0, wardCd: 0,
    burnT: 0, burnBy: null, slowT: 0, rootT: 0, tick: 0,
    mods: { ...baseMods(), ...mods },
  };
  w.mages.push(m);
  return m;
}

export const noInput = () => ({ mx: 0, mz: 0, ax: 0, az: 0, bolt: false, cast: false, dash: false, ward: false, runes: [] });
export const dashCooldown = (m) => 1.7 * m.mods.dashCd;
export const WARD_COOLDOWN = 4;

const emit = (w, type, data) => w.events.push({ type, ...data });
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function hurt(w, m, amount, by, kind) {
  if (!m.alive || m.dashT > 0) return false;
  if (m.wardT > 0) {
    if (kind !== 'burn') { emit(w, 'block', { id: m.id, x: m.x, z: m.z }); return false; }
  }
  const src = w.mages.find((o) => o.id === by);
  if (src) amount *= kind === 'bolt' ? src.mods.bolt : kind === 'burn' ? src.mods.burn : src.mods.power;
  m.hp -= amount;
  emit(w, 'hurt', { id: m.id, by, kind, amount, x: m.x, z: m.z });
  if (src?.alive && src.mods.leech && kind !== 'bolt' && kind !== 'burn') src.hp = Math.min(src.maxHp, src.hp + amount * src.mods.leech);
  if (m.hp <= 0) {
    m.hp = 0; m.alive = false; m.casting = null; m.runes = [];
    emit(w, 'death', { id: m.id, by, x: m.x, z: m.z });
  }
  return true;
}

function knock(m, dx, dz, force) {
  const d = Math.hypot(dx, dz) || 1;
  m.kx += (dx / d) * force; m.kz += (dz / d) * force;
}

function burn(m, by) { m.burnT = 2.4; m.burnBy = by; }

function shoot(w, m, type, angle, speed, extra) {
  const x = m.x + Math.sin(angle) * 0.8, z = m.z + Math.cos(angle) * 0.8;
  w.projectiles.push({
    id: w.nextId++, type, owner: m.id, team: m.team, element: m.element,
    x, z, px: x, pz: z, vx: Math.sin(angle) * speed, vz: Math.cos(angle) * speed,
    r: 0.22, dmg: 5, life: 1.7, hit: [], ...extra,
  });
}

function pillarDistance(x, z, dx, dz, max) {
  let best = max;
  for (const p of PILLARS) {
    const ox = p.x - x, oz = p.z - z, along = ox * dx + oz * dz;
    if (along < 0) continue;
    const off = ox * ox + oz * oz - along * along;
    if (off < p.r * p.r) best = Math.min(best, Math.max(0, along - Math.sqrt(p.r * p.r - off)));
  }
  return best;
}

export function lineClear(x, z, tx, tz) {
  const d = Math.hypot(tx - x, tz - z);
  return d < 0.01 || pillarDistance(x, z, (tx - x) / d, (tz - z) / d, d) >= d;
}

function release(w, m) {
  const { spell, ax, az } = m.casting;
  m.casting = null;
  const angle = Math.atan2(ax - m.x, az - m.z);
  emit(w, 'cast', { id: m.id, spell, x: m.x, z: m.z, angle });
  if (spell === 'meteor') {
    const d = Math.hypot(ax, az), k = d > ARENA ? ARENA / d : 1;
    w.zones.push({ id: w.nextId++, owner: m.id, team: m.team, x: ax * k, z: az * k, r: 3 * m.mods.area, t: METEOR_DELAY, total: METEOR_DELAY });
  } else if (spell === 'steam') {
    const r = STEAM_RADIUS * m.mods.area;
    for (const o of w.mages) {
      const d = Math.hypot(o.x - m.x, o.z - m.z);
      if (o.team !== m.team && o.alive && d < r + BODY && hurt(w, o, 15, m.id, 'steam')) knock(o, o.x - m.x, o.z - m.z, 24);
    }
    // The blast also clears hostile shots out of the air.
    for (const p of w.projectiles) if (p.team !== m.team && p.type !== 'blizzard' && Math.hypot(p.x - m.x, p.z - m.z) < r) p.life = 0;
    emit(w, 'steam', { x: m.x, z: m.z, r });
  } else if (spell === 'sparks') {
    for (const s of [-0.5, 0, 0.5]) shoot(w, m, 'spark', angle + s, 11.5, { dmg: 8.5, life: 2.4 });
  } else if (spell === 'lance') {
    shoot(w, m, 'lance', angle, 25, { dmg: 19, r: 0.34, life: 1.4 });
  } else if (spell === 'blizzard') {
    shoot(w, m, 'blizzard', angle, 5, { dmg: 4.5, r: 2.5 * m.mods.area, life: 3.4, tick: 0.3 });
  } else if (spell === 'lightning') {
    const dx = Math.sin(angle), dz = Math.cos(angle), len = pillarDistance(m.x, m.z, dx, dz, 30);
    emit(w, 'lightning', { x: m.x, z: m.z, tx: m.x + dx * len, tz: m.z + dz * len });
    for (const o of w.mages) {
      if (o.team === m.team || !o.alive) continue;
      const ox = o.x - m.x, oz = o.z - m.z, along = ox * dx + oz * dz;
      if (along > 0 && along < len + BODY && Math.abs(ox * dz - oz * dx) < BODY + 0.3 && hurt(w, o, 24, m.id, 'lightning')) knock(o, dx, dz, 8);
    }
  }
}

function stepMage(w, m, input, dt) {
  m.px = m.x; m.pz = m.z;
  if (!m.alive) return;
  for (const k of ['boltCd', 'dashCd', 'wardCd', 'wardT', 'dashT', 'slowT', 'rootT']) m[k] = Math.max(0, m[k] - dt);
  m.mana = Math.min(m.maxMana, m.mana + 9.5 * m.mods.regen * dt);
  if (m.burnT > 0) {
    m.burnT -= dt; m.tick += dt;
    if (m.tick > 0.6) { m.tick = 0; hurt(w, m, 1.6, m.burnBy, 'burn'); if (!m.alive) return; }
  }

  for (const e of input.runes) {
    m.runes.push(e);
    if (m.runes.length > 2) m.runes.shift();
    emit(w, 'rune', { id: m.id, element: e });
  }

  let mx = input.mx, mz = input.mz;
  const ml = Math.hypot(mx, mz);
  if (ml > 1) { mx /= ml; mz /= ml; }

  if (input.dash && m.dashCd <= 0 && m.rootT <= 0) {
    const moving = ml > 0.1;
    m.dashX = moving ? mx : Math.sin(m.facing); m.dashZ = moving ? mz : Math.cos(m.facing);
    const l = Math.hypot(m.dashX, m.dashZ) || 1; m.dashX /= l; m.dashZ /= l;
    m.dashT = DASH_TIME; m.dashCd = dashCooldown(m); m.casting = null; m.kx = m.kz = 0;
    emit(w, 'dash', { id: m.id, x: m.x, z: m.z });
  }
  if (input.ward && m.wardCd <= 0) {
    m.wardT = 0.75 * m.mods.wardTime; m.wardCd = WARD_COOLDOWN; m.casting = null;
    emit(w, 'ward', { id: m.id, x: m.x, z: m.z });
  }

  if (!m.casting) m.facing = Math.atan2(input.ax - m.x, input.az - m.z);
  if (input.cast && !m.casting && m.dashT <= 0) {
    const spell = spellFor(m.runes);
    if (spell) {
      const cost = SPELLS[spell].mana * m.mods.cost;
      if (m.mana >= cost) {
        m.mana -= cost; m.runes = [];
        m.casting = { spell, t: SPELLS[spell].windup, total: SPELLS[spell].windup, ax: input.ax, az: input.az };
        emit(w, 'windup', { id: m.id, spell });
      } else emit(w, 'nomana', { id: m.id });
    }
  }
  if (m.casting) {
    // Lightning locks its line when the cast starts, so it can be sidestepped.
    if (m.casting.spell !== 'lightning') { m.casting.ax = input.ax; m.casting.az = input.az; }
    m.facing = Math.atan2(m.casting.ax - m.x, m.casting.az - m.z);
    m.casting.t -= dt;
    if (m.casting.t <= 0) release(w, m);
  } else if (input.bolt && m.boltCd <= 0 && m.dashT <= 0 && m.wardT <= 0) {
    m.boltCd = 0.34;
    for (const s of m.mods.twin ? [-0.07, 0.07] : [0]) shoot(w, m, 'bolt', m.facing + s, 19, { dmg: m.mods.twin ? 3.2 : 5 });
    emit(w, 'bolt', { id: m.id, x: m.x, z: m.z });
  }

  let speed = SPEED * m.mods.speed * (m.slowT > 0 ? 0.55 : 1) * (m.casting ? (m.casting.spell === 'lightning' ? 0.12 : 0.5) : 1);
  if (m.rootT > 0) speed = 0;
  const ease = 1 - Math.exp(-16 * dt);
  m.vx += (mx * speed - m.vx) * ease; m.vz += (mz * speed - m.vz) * ease;
  const decay = Math.exp(-6 * dt);
  m.kx *= decay; m.kz *= decay;
  if (m.dashT > 0) { m.x += m.dashX * DASH_SPEED * dt; m.z += m.dashZ * DASH_SPEED * dt; }
  else { m.x += (m.vx + m.kx) * dt; m.z += (m.vz + m.kz) * dt; }
}

function confine(m) {
  for (const p of PILLARS) {
    const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz) || 0.001, min = p.r + BODY;
    if (d < min) { m.x = p.x + (dx / d) * min; m.z = p.z + (dz / d) * min; }
  }
  const d = Math.hypot(m.x, m.z), max = ARENA - BODY;
  if (d > max) { m.x *= max / d; m.z *= max / d; }
}

function stepProjectile(w, p, dt) {
  p.px = p.x; p.pz = p.z;
  p.life -= dt;
  if (p.life <= 0) return emit(w, 'fizzle', { kind: p.type, x: p.x, z: p.z, element: p.element });

  if (p.type === 'spark') {
    let target = null, best = 14;
    for (const o of w.mages) {
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (o.alive && o.team !== p.team && d < best) { best = d; target = o; }
    }
    if (target) {
      const have = Math.atan2(p.vx, p.vz), want = Math.atan2(target.x - p.x, target.z - p.z);
      const diff = Math.atan2(Math.sin(want - have), Math.cos(want - have));
      const a = have + Math.max(-2.5 * dt, Math.min(2.5 * dt, diff)), s = Math.hypot(p.vx, p.vz);
      p.vx = Math.sin(a) * s; p.vz = Math.cos(a) * s;
    }
  }
  p.x += p.vx * dt; p.z += p.vz * dt;

  if (p.type === 'blizzard') {
    if (Math.hypot(p.x, p.z) > ARENA) p.vx = p.vz = 0;
    p.tick -= dt;
    const bite = p.tick <= 0;
    if (bite) p.tick = 0.4;
    for (const o of w.mages) {
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz);
      if (!o.alive || o.team === p.team || d > p.r + BODY || o.dashT > 0 || o.wardT > 0) continue;
      if (d > 0.1) { o.x += (dx / d) * 2.2 * dt; o.z += (dz / d) * 2.2 * dt; }
      o.slowT = Math.max(o.slowT, 0.3);
      if (bite) hurt(w, o, p.dmg, p.owner, 'blizzard');
    }
    return;
  }

  const end = (x = p.x, z = p.z) => { p.life = 0; emit(w, 'impact', { kind: p.type, x, z, element: p.element }); };
  if (Math.hypot(p.x, p.z) > ARENA + 4) { p.life = 0; return; }
  for (const q of PILLARS) if (Math.hypot(p.x - q.x, p.z - q.z) < q.r + p.r * 0.5) return end();

  for (const o of w.mages) {
    if (!o.alive || o.team === p.team || o.dashT > 0) continue;
    const reach = (o.wardT > 0 ? 1.15 : BODY) + p.r;
    if (Math.hypot(p.x - o.x, p.z - o.z) > reach) continue;
    if (o.wardT > 0) {
      // A ward sends the shot back at whoever threw it.
      const foe = w.mages.find((m) => m.id === p.owner);
      const s = Math.hypot(p.vx, p.vz) * 1.15;
      const a = foe ? Math.atan2(foe.x - p.x, foe.z - p.z) : Math.atan2(-p.vx, -p.vz);
      p.vx = Math.sin(a) * s; p.vz = Math.cos(a) * s;
      p.owner = o.id; p.team = o.team; p.dmg *= 1.25; p.life = 1.6;
      emit(w, 'reflect', { id: o.id, x: p.x, z: p.z });
      return;
    }
    if (hurt(w, o, p.dmg, p.owner, p.type)) {
      const src = w.mages.find((m) => m.id === p.owner);
      if (p.type === 'bolt') {
        if (src) src.mana = Math.min(src.maxMana, src.mana + (src.mods.twin ? 2.5 : 4));
        if (p.element === 'fire') burn(o, p.owner);
        if (p.element === 'frost') o.slowT = Math.max(o.slowT, 0.7);
      } else if (p.type === 'spark') burn(o, p.owner);
      else if (p.type === 'lance') {
        o.rootT = 1.05 * (src?.mods.freeze ?? 1); o.casting = null;
        emit(w, 'freeze', { id: o.id, x: o.x, z: o.z, time: o.rootT });
      }
      if (p.type !== 'lance') knock(o, p.vx, p.vz, 2);
    }
    return end();
  }
}

export function step(w, inputs, dt = DT) {
  w.time += dt;
  for (const m of w.mages) stepMage(w, m, inputs[m.id] ?? noInput(), dt);
  const alive = w.mages.filter((m) => m.alive);
  for (let i = 0; i < alive.length; i++) for (let j = i + 1; j < alive.length; j++) {
    const a = alive[i], b = alive[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, o = BODY * 2 - d;
    if (o > 0) { a.x -= (dx / d) * o / 2; a.z -= (dz / d) * o / 2; b.x += (dx / d) * o / 2; b.z += (dz / d) * o / 2; }
  }
  for (const p of w.projectiles) stepProjectile(w, p, dt);
  for (const z of w.zones) {
    z.t -= dt;
    if (z.t > 0) continue;
    emit(w, 'meteor', { x: z.x, z: z.z, r: z.r });
    for (const o of w.mages) {
      const d = Math.hypot(o.x - z.x, o.z - z.z);
      if (o.team === z.team || !o.alive || d > z.r + BODY * 0.5) continue;
      if (hurt(w, o, 31 - 11 * clamp01(d / z.r), z.owner, 'meteor')) { knock(o, o.x - z.x, o.z - z.z, 13); burn(o, z.owner); }
    }
  }
  for (const m of w.mages) confine(m);
  w.projectiles = w.projectiles.filter((p) => p.life > 0);
  w.zones = w.zones.filter((z) => z.t > 0);
}

export function winner(w) {
  const teams = new Set(w.mages.filter((m) => m.alive).map((m) => m.team));
  if (teams.size > 1) return null;
  return teams.size ? [...teams][0] : -1;
}
