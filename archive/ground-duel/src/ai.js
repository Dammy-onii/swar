// Computer mages. A brain only produces the same input object a player does.
import { noInput, spellFor, lineClear, random, SPELLS, ARENA } from './sim.js';

export function createBrain(skill) {
  return {
    // react: seconds before answering a threat. dodge: chance to answer at all.
    // aim: error in radians. pause: rest between spells. fire: share of time spent shooting.
    react: 0.3, dodge: 0.5, aim: 0.1, pause: 1.5, fire: 0.6, range: 8, spells: ['meteor'], ...skill,
    strafe: 1, strafeT: 0, burstT: 0, shooting: false, err: 0, errT: 0,
    plan: null, planT: 1.2, seen: new Set(), threat: null,
  };
}

function pick(w, b, m, foe, dist, clear) {
  const options = b.spells.filter((s) => {
    if (m.mana < SPELLS[s].mana * m.mods.cost) return false;
    if (s === 'steam') return dist < 4.4;
    if (s === 'lance' || s === 'lightning') return clear && dist < 15;
    if (s === 'sparks') return clear;
    return true;
  });
  if (!options.length) return null;
  if (options.includes('steam') && random(w) < 0.7) return 'steam';
  if (foe.rootT > 0.5 && options.includes('meteor')) return 'meteor';
  return options[Math.floor(random(w) * options.length)];
}

function findThreat(w, b, m) {
  const notice = (key, make) => {
    if (b.seen.has(key)) return;
    b.seen.add(key);
    if (random(w) < b.dodge) b.threat = { delay: b.react, ...make };
  };
  for (const p of w.projectiles) {
    if (p.team === m.team) continue;
    const dx = m.x - p.x, dz = m.z - p.z;
    if (p.type === 'blizzard') {
      if (Math.hypot(dx, dz) < p.r + 1.5) notice(`b${p.id}`, { x: dx, z: dz, hold: 1, heavy: false });
      continue;
    }
    const s2 = p.vx * p.vx + p.vz * p.vz, t = (dx * p.vx + dz * p.vz) / s2;
    if (t < 0 || t > 0.75) continue;
    const mx = dx - p.vx * t, mz = dz - p.vz * t;
    if (Math.hypot(mx, mz) > 1) continue;
    const side = mx * -p.vz + mz * p.vx >= 0 ? 1 : -1;
    notice(`p${p.id}`, { x: -p.vz * side, z: p.vx * side, hold: 0.3, heavy: p.type === 'lance' });
  }
  for (const z of w.zones) {
    const dx = m.x - z.x, dz = m.z - z.z;
    if (z.team !== m.team && Math.hypot(dx, dz) < z.r + 0.6) notice(`z${z.id}`, { x: dx, z: dz, hold: z.t, heavy: z.t < 0.5 });
  }
  for (const o of w.mages) {
    if (o.team === m.team || o.casting?.spell !== 'lightning') continue;
    const dx = o.casting.ax - o.x, dz = o.casting.az - o.z, side = random(w) < 0.5 ? 1 : -1;
    notice(`l${o.id}:${Math.round((w.time + o.casting.t) * 5)}`, { x: -dz * side, z: dx * side, hold: 0.5, heavy: true });
  }
  if (b.seen.size > 400) b.seen.clear();
}

export function think(w, b, m, dt) {
  const input = noInput();
  let foe = null, dist = Infinity;
  for (const o of w.mages) {
    const d = Math.hypot(o.x - m.x, o.z - m.z);
    if (o.alive && o.team !== m.team && d < dist) { foe = o; dist = d; }
  }
  if (!foe || !m.alive) { input.ax = m.x + Math.sin(m.facing); input.az = m.z + Math.cos(m.facing); return input; }
  const dx = (foe.x - m.x) / dist, dz = (foe.z - m.z) / dist;
  const clear = lineClear(m.x, m.z, foe.x, foe.z);

  // Aim ahead of a moving target, with an error that wanders.
  b.errT -= dt;
  if (b.errT <= 0) { b.errT = 0.35; b.err = (random(w) * 2 - 1) * b.aim; }
  const next = m.casting?.spell ?? b.plan?.spell;
  const flight = next === 'meteor' ? 0.8 : next === 'lightning' ? 0.1 : dist / (next === 'lance' ? 25 : 19);
  const lead = foe.rootT > 0 ? 0 : flight * 0.75;
  const tx = foe.x + foe.vx * lead - m.x, tz = foe.z + foe.vz * lead - m.z;
  const c = Math.cos(b.err), s = Math.sin(b.err);
  input.ax = m.x + tx * c + tz * s; input.az = m.z - tx * s + tz * c;

  // Circle at a preferred distance, change direction now and then, stay off the edge.
  b.strafeT -= dt;
  if (b.strafeT <= 0) { b.strafeT = 0.7 + random(w) * 1.6; if (random(w) < 0.55) b.strafe *= -1; }
  const push = Math.max(-1, Math.min(1, (dist - b.range) / 3)) + (clear ? 0 : 0.5);
  input.mx = dx * push - dz * b.strafe * 0.85; input.mz = dz * push + dx * b.strafe * 0.85;
  const edge = Math.hypot(m.x, m.z);
  if (edge > ARENA - 3) { const k = (edge - ARENA + 3) / 3; input.mx -= (m.x / edge) * k * 1.6; input.mz -= (m.z / edge) * k * 1.6; }

  findThreat(w, b, m);
  if (b.threat) {
    const t = b.threat;
    t.delay -= dt;
    if (t.delay <= 0) {
      const l = Math.hypot(t.x, t.z) || 1;
      input.mx = t.x / l; input.mz = t.z / l;
      if (t.heavy && !t.used) {
        t.used = true;
        if (m.dashCd <= 0) input.dash = true; else if (m.wardCd <= 0) input.ward = true;
      }
      t.hold -= dt;
      if (t.hold <= 0) b.threat = null;
    }
  }
  if (m.wardCd <= 0 && m.hp < m.maxHp * 0.6 && w.projectiles.some((p) => p.team !== m.team && p.type !== 'blizzard' && Math.hypot(p.x - m.x, p.z - m.z) < 2.6) && random(w) < b.dodge * 0.12) input.ward = true;

  b.burstT -= dt;
  if (b.burstT <= 0) { b.shooting = random(w) < b.fire; b.burstT = 0.5 + random(w) * 0.9; }
  input.bolt = b.shooting && clear && dist < 17;

  // Spells are woven one rune at a time, so an attentive player can read them coming.
  b.planT -= dt;
  if (b.planT <= 0) {
    if (!b.plan) {
      const spell = pick(w, b, m, foe, dist, clear);
      if (spell) b.plan = { spell, runes: [...SPELLS[spell].runes] };
      b.planT = 0.25;
    } else if (b.plan.runes.length) {
      input.runes.push(b.plan.runes.shift());
      b.planT = Math.min(0.4, b.pause * 0.3);
    } else {
      if (spellFor(m.runes) === b.plan.spell) input.cast = true;
      b.plan = null;
      b.planT = b.pause * (0.7 + random(w) * 0.6);
    }
  }
  return input;
}
