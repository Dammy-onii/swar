// What the fight does to the world around it: cloud torn and lit, birds scattered, leaves shaken loose, shots whistling past.
import * as THREE from 'three';
import { MAX_SPEED, inCloud } from '../rules/sim.js';
import { groundAt, rooted } from '../rules/terrain.js';
import { play } from '../shell/audio.js';
import { COLORS, TEAM } from '../world/look.js';
import { bump, knock, pan } from './camera.js';
import { birds, forest, fx, sky } from './scenery.js';
import { game } from './state.js';
import { camera } from './view.js';

const glow = Object.fromEntries(
  [...Object.entries(COLORS), ['mine', TEAM[0].glow], ['theirs', TEAM[1].glow]].map(([k, v]) => [
    k,
    new THREE.Color(v),
  ]),
);
const gold = new THREE.Color('#ffce5a');

// What the sky makes of it: cloud is shoved and lit, birds scatter.
export function stir(e) {
  const side = e.id !== undefined && game.models.get(e.id)?.team === 0 ? glow.mine : glow.theirs;
  if (e.type === 'dash') {
    for (let i = 0; i < 3; i++)
      sky.disturb(e.x + e.dx * i * 7, e.y + e.dy * i * 7, e.z + e.dz * i * 7, 7, 13, e.dx * 12, e.dy * 12, e.dz * 12);
    birds.scare(e.x, e.y, e.z, 26);
  } else if (e.type === 'roll') sky.disturb(e.x, e.y, e.z, 6, 9, e.dx * 6, e.dy * 6, e.dz * 6, 0.25);
  else if (e.type === 'slash')
    sky.disturb(
      e.x + e.ax * 3,
      e.y + e.ay * 3,
      e.z + e.az * 3,
      e.n === 2 ? 10 : 6,
      e.n === 2 ? 22 : 10,
      e.ax * 8,
      e.ay * 8,
      e.az * 8,
    );
  else if (e.type === 'blast') {
    sky.disturb(e.x, e.y, e.z, e.r * 1.7, 46, 0, 0, 0, 0.8);
    sky.light(e.x, e.y, e.z, e.r * 4, glow[{ meteor: 'fire', phoenix: 'fire', nova: 'frost' }[e.kind] ?? 'storm'], 0.9);
    birds.scare(e.x, e.y, e.z, 60);
  } else if (e.type === 'thunder') {
    sky.disturb(e.x, e.y, e.z, 8, 14);
    sky.light(e.x, e.y + 15, e.z, 55, glow.storm, 0.8);
    birds.scare(e.x, e.y, e.z, 40);
  } else if (e.type === 'impact') {
    sky.disturb(e.x, e.y, e.z, 5, e.kind === 'bolt' ? 5 : 15, 0, 0, 0, 0.2);
    sky.light(e.x, e.y, e.z, e.kind === 'bolt' ? 12 : 26, e.team ? glow.theirs : glow.mine, 0.4);
  } else if (e.type === 'reflect' || e.type === 'block' || e.type === 'wardbreak')
    sky.light(e.x, e.y, e.z, 22, side, 0.45);
  else if (e.type === 'surge' || e.type === 'death') {
    sky.disturb(e.x, e.y, e.z, 16, 32, 0, 0, 0, 0.7);
    sky.light(e.x, e.y, e.z, 45, side, 0.8);
    birds.scare(e.x, e.y, e.z, 55);
  } else if (e.type === 'cast') {
    if (e.spell === 'burst') {
      sky.disturb(e.x, e.y, e.z, 20, 42, 0, 0, 0, 0.8);
      birds.scare(e.x, e.y, e.z, 45);
    }
    if (e.spell === 'lightning')
      for (let i = 1; i < 6; i++) {
        sky.light(e.x + e.ax * i * 16, e.y + e.ay * i * 16, e.z + e.az * i * 16, 26, glow.storm, 0.7);
        sky.disturb(e.x + e.ax * i * 16, e.y + e.ay * i * 16, e.z + e.az * i * 16, 6, 16);
      }
  }
}

// Things going by: a shot past your ear, a rival rushing past, cloud tearing round anyone who flies through.
export const heard = new Set();
export const flown = new Map();

let passT = 0;

export function passing(dt) {
  passT -= dt;
  for (const s of game.world.shots) {
    if (s.type === 'thunder') continue;
    const d = Math.hypot(s.x - game.me.x, s.y - game.me.y, s.z - game.me.z);
    if (s.team !== game.me.team && d < 6 && !heard.has(s.id)) {
      heard.add(s.id);
      play('whizz', pan(s));
      bump(0.16);
    }
    const big = s.type === 'blizzard' || s.type === 'maelstrom',
      key = `s${s.id}`;
    if (big || s.type === 'meteor') {
      sky.disturb(s.x, s.y, s.z, big ? s.r : 9, 40 * dt, s.vx * dt, s.vy * dt, s.vz * dt, 1.4 * dt);
      if (s.type === 'meteor') {
        sky.light(s.x, s.y, s.z, 34, glow.fire, 0.6);
        birds.scare(s.x, s.y, s.z, 22);
      }
    } else if (inCloud(game.world, s) !== !!flown.get(key)) {
      // punching in or bursting out
      flown.set(key, !flown.get(key));
      fx.wisps(s.x, s.y, s.z, s.vx * 0.2, s.vy * 0.2, s.vz * 0.2, 5, 1.7);
      sky.disturb(s.x, s.y, s.z, 4, 8, s.vx * 0.06, s.vy * 0.06, s.vz * 0.06, 0.25);
    }
  }
  if (heard.size > 300) heard.clear();
  if (flown.size > 400) flown.clear();
  for (const m of game.world.mages) {
    if ((m.led || m.aura) && m.alive && Math.random() < dt * (m.aura ? 26 : 12)) {
      const a = Math.random() * 6.28,
        d = m.aura ? 1.7 : 1.1;
      fx.particles.emit(
        m.x + Math.cos(a) * d,
        m.y - 0.9,
        m.z + Math.sin(a) * d,
        m.vx * 0.9,
        m.vy * 0.9 + 2.6,
        m.vz * 0.9,
        0.7,
        0.13,
        gold,
        1,
        0.5,
      );
    }
    const v = Math.hypot(m.vx, m.vy, m.vz),
      was = flown.get(m.id) ?? { cloudy: false, fast: false };
    sky.disturb(
      m.x,
      m.y,
      m.z,
      5,
      v * 0.55 * dt,
      m.vx * 1.1 * dt,
      m.vy * 1.1 * dt,
      m.vz * 1.1 * dt,
      (v / MAX_SPEED) * 1.5 * dt,
    );
    if (v > 14 && birds.scare(m.x, m.y, m.z, 9) && m === game.me) play('birds');
    if (m.cloudy && v > 6 && Math.random() < dt * 34) fx.wisps(m.x, m.y, m.z, m.vx, m.vy, m.vz, 1);
    if (m.cloudy !== was.cloudy && v > 9) {
      fx.wisps(m.x, m.y, m.z, m.vx, m.vy, m.vz, 12, 2.6);
      if (m === game.me) {
        play('cloud');
        bump(0.14);
      }
    }
    const fast = v > MAX_SPEED * 1.42;
    if (fast && !was.fast && m.dashT <= 0) {
      fx.boom(m.x, m.y, m.z, m.vx / v, m.vy / v, m.vz / v);
      play('boom', pan(m));
    }
    flown.set(m.id, { cloudy: m.cloudy, fast: fast || (was.fast && v > MAX_SPEED * 1.2) });
    if (m.beam)
      for (let i = 1; i < 8; i++) {
        const x = m.x + m.ax * i * 13,
          y = m.y + m.ay * i * 13,
          z = m.z + m.az * i * 13;
        sky.disturb(x, y, z, 6, 90 * dt, 0, 0, 0, 3 * dt);
        sky.light(x, y, z, 24, m.team ? glow.theirs : glow.mine, 0.55);
        if (i % 3 === 0) birds.scare(x, y, z, 24);
      }
    if (m !== game.me && m.alive && passT <= 0) {
      const d = Math.hypot(m.x - game.me.x, m.y - game.me.y, m.z - game.me.z),
        rel = Math.hypot(m.vx - game.me.vx, m.vy - game.me.vy, m.vz - game.me.vz);
      if (d < 7 && rel > 30 && !game.me.strike && !m.strike) {
        passT = 0.9;
        play('rush', pan(m));
        bump(0.3);
        knock.set(m.vx, m.vy, m.vz).multiplyScalar(0.012);
      }
    }
  }
}

// Down among the trees: footsteps, spray, and leaves coming loose.
let leafT = 0;

export function woods(dt) {
  if (!dt || game.world.bare) return;
  for (const m of game.world.mages) {
    const v = Math.hypot(m.vx, m.vz),
      model = game.models.get(m.id);
    if (!m.alive || !m.ground || v < 3) continue;
    if (model.stepped()) {
      fx.step(m.sx, m.sy - 1, m.sz, m.vx, m.vz, m.wet);
      if (m === game.me || Math.hypot(m.x - game.me.x, m.z - game.me.z) < 25) play(m.wet ? 'splash' : 'step', pan(m));
    }
  }
  if (camera.position.y < -45 && (leafT -= dt) <= 0) {
    leafT = 0.22;
    const a = Math.random() * 6.28,
      d = 3 + Math.random() * 16,
      x = game.me.x + Math.cos(a) * d,
      z = game.me.z + Math.sin(a) * d,
      id = [...rooted(x, z, game.world.gone)].find((t) => !t.stone)?.id;
    if (id !== undefined)
      fx.leaf(x, Math.max(game.me.y + 3, groundAt(x, z) + 7), z, game.me.wx, game.me.wz, forest.leaves(id));
  }
}
