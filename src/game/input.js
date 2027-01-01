// Keyboard and mouse: where the player looks, and what they ask their mage to do.
import { leadAim } from '../rules/ai.js';
import { LUNGE, SPELL_SPEED, inCloud, inSight, noInput, openLine, spellFor } from '../rules/sim.js';
import { GRUDGE, follow, next, pick } from '../rules/targeting.js';
import { WEAPONS } from '../rules/weapons.js';
import { play, toggleMute } from '../shell/audio.js';
import { settings } from '../shell/settings.js';
import { hud } from '../ui/hud.js';
import { aim, game, lens } from './state.js';
import { V } from './vectors.js';
import { camera, canvas } from './view.js';

const tmp = V(); // scratch space

// What the game does when these are pressed. Filled in by flow.js, so this file need not know about menus.
export const onInput = { pause() {}, skip() {}, help() {} };
const held = new Set();
const queue = {
  runes: [],
  cast: false,
  dash: false,
  ward: false,
  strike: false,
  surge: false,
  roll: null,
};
const tapped = {}; // when each key last went down, for double taps
let firing = false;
let warding = false;
let target = null; // whoever is nearest the reticle
let flip = 1; // rolling on the spot goes left, then right
let lookT = 0; // counts down since the mouse last moved the view
let lockAge = 0; // seconds since the view locked on
const nudge = { x: 0, y: 0 }; // how far the mouse has pulled the view off a locked rival
const spin = { x: 0, y: 0 }; // how fast the arrow keys or the window's edge are turning the view
export const fwd = V();
export const right = V();
const ray = V();
const toFoe = V();
const nowDir = V();

export const locked = () => document.pointerLockElement === canvas;
export const capture = () => {
  try {
    canvas.requestPointerLock()?.catch?.(() => {});
  } catch {
    /* the mouse still works uncaptured */
  }
};
const RUNE_KEYS = { KeyQ: 'fire', KeyE: 'frost', KeyR: 'storm' };
export const clearInput = () => {
  spin.x = spin.y = 0;
  held.clear();
  firing = warding = false;
  Object.assign(queue, {
    runes: [],
    cast: false,
    dash: false,
    ward: false,
    strike: false,
    surge: false,
    roll: null,
  });
};
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) {
    held.clear(); // a shortcut: a Mac never reports letting go of the other keys
    return;
  }
  if (e.code === 'KeyM' && !e.repeat) toggleMute();
  if (game.state === 'fight' && e.code === 'Escape' && !e.repeat) {
    onInput.pause();
    return;
  }
  if (game.state === 'travel' && !e.repeat && ['Enter', 'Space'].includes(e.code)) onInput.hurry();
  if (game.state !== 'fight') {
    hud.key(e);
    return;
  }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  held.add(e.code);
  if (e.repeat) return;
  if (RUNE_KEYS[e.code]) queue.runes.push(RUNE_KEYS[e.code]);
  if (e.code === 'Space') queue.dash = true;
  if (e.code === 'KeyV') queue.ward = true;
  if (e.code === 'KeyF') queue.strike = true;
  if (e.code === 'KeyG') queue.surge = true;
  if (e.code === 'KeyX') queue.roll = 'any';
  if (['KeyA', 'KeyD', 'KeyS'].includes(e.code)) {
    if (e.timeStamp - (tapped[e.code] ?? -999) < 260) {
      queue.roll = e.code;
      tapped[e.code] = -999;
    } else tapped[e.code] = e.timeStamp;
  }
  if (e.code === 'KeyT') lockTo(aim.lockFoe ? null : pick(seen()));
  if (e.code === 'Tab') lockTo(next(seen(), aim.lockFoe));
  if (e.code === 'Enter') onInput.skip();
  if (e.code === 'KeyH') onInput.help();
});
addEventListener('keyup', (e) => held.delete(e.code));

// The mouse always turns the view. Captured, it can turn for ever. Where the browser won't hand it over,
// moving still turns, and resting against an edge of the window (or beyond it) keeps turning.
const edge = { x: 0, y: 0 };
let lastX = null;
let lastY = null;

function turnView(dx, dy) {
  dx *= settings.look;
  dy *= settings.look * (settings.invert ? -1 : 1);
  aim.yaw += dx;
  aim.pitch = Math.max(-1.35, Math.min(1.35, aim.pitch + dy));
  lookT = 0.6;
  if (aim.lockFoe) {
    nudge.x += dx;
    nudge.y += dy;
    if (Math.hypot(nudge.x, nudge.y) > 1) lockTo(null);
  } // a firm pull breaks the lock
}

addEventListener('pointermove', (e) => {
  if (game.state !== 'fight') {
    lastX = null;
    return;
  }
  if (locked()) {
    // Chrome on Windows now and then reports one enormous jump. Nobody moves a mouse half a screen in a frame.
    if (Math.hypot(e.movementX, e.movementY) < innerWidth / 2) turnView(-e.movementX * 0.0022, -e.movementY * 0.0022);
    return;
  }
  if (lastX !== null) turnView(-(e.clientX - lastX) * 0.0042, -(e.clientY - lastY) * 0.0036);
  lastX = e.clientX;
  lastY = e.clientY;
  const push = (v, size) => {
    const m = Math.max(40, size * 0.1),
      k = v < m ? v / m - 1 : v > size - m ? 1 - (size - v) / m : 0;
    return Math.max(-1, Math.min(1, k));
  };
  edge.x = push(e.clientX, innerWidth);
  edge.y = push(e.clientY, innerHeight);
});
document.addEventListener('pointerleave', () => {
  lastX = null;
});
export const faceForward = () => {
  aim.yaw = Math.PI;
  aim.pitch = 0.2;
  aim.lockFoe = aim.attacker = null;
  aim.attackedAt = -99;
  nudge.x = nudge.y = 0;
};
export const noEdge = () => {
  edge.x = edge.y = 0;
  lastX = null;
};
const lockTo = (foe) => {
  if (foe === aim.lockFoe) return;
  aim.lockFoe = foe;
  lockAge = 0;
  nudge.x = nudge.y = 0;
  if (foe) game.world.events.push({ type: 'lock', id: game.me.id });
  else play('unlock');
};

// Everything the choice of who to lock on to depends on.
export const attacker = () =>
  game.world.time - aim.attackedAt < GRUDGE ? (game.foes.find((f) => f.id === aim.attacker && f.alive) ?? null) : null;
function seen() {
  lookVectors();
  return {
    foes: game.foes,
    eye: lens.at,
    dir: fwd,
    attacker: attacker(),
    clear: (f) => !inCloud(game.world, f) && inSight(game.world, game.me, f),
  };
}

addEventListener('pointerdown', () => {
  if (game.state === 'travel') onInput.hurry();
});
canvas.addEventListener('pointerdown', (e) => {
  if (game.state !== 'fight') return;
  if (!locked()) capture();
  if (e.button === 1) {
    e.preventDefault();
    lockTo(aim.lockFoe ? null : pick(seen()));
  }
  if (e.button === 0) {
    firing = true;
    queue.cast = true;
  }
  if (e.button === 2) queue.ward = warding = true;
});
addEventListener('pointerup', (e) => {
  if (e.button === 0) firing = false;
  if (e.button === 2) warding = false;
});

// With both buttons in play, the second press and first release arrive as moves.
addEventListener('mousedown', (e) => {
  if (game.state !== 'fight' || e.target !== canvas) return;
  if (e.button) e.preventDefault(); // no autoscroll on a middle click, no leaving the page on a thumb button
  if (e.button === 2 && !warding) queue.ward = warding = true;
  if (e.button === 0 && !firing) firing = queue.cast = true;
});
addEventListener('mouseup', (e) => {
  if (e.button > 2 && game.state === 'fight') e.preventDefault();
  if (e.button === 0) firing = false;
  if (e.button === 2) warding = false;
});
addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('pointerlockchange', () => {
  noEdge();
  if (!locked() && game.state === 'fight') onInput.pause();
});
addEventListener('blur', () => {
  clearInput();
  noEdge();
  if (game.state === 'fight') onInput.pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state === 'fight') onInput.pause();
});

export function lookVectors() {
  fwd.set(Math.sin(aim.yaw) * Math.cos(aim.pitch), Math.sin(aim.pitch), Math.cos(aim.yaw) * Math.cos(aim.pitch));
  right.set(-Math.cos(aim.yaw), 0, Math.sin(aim.yaw));
}

export function playerInput() {
  const on = (...k) => k.some((c) => held.has(c)),
    input = noInput();
  lookVectors();
  const f = on('KeyW') - on('KeyS'),
    s = on('KeyD') - on('KeyA'),
    u = on('ShiftLeft', 'ShiftRight') - on('KeyC');
  input.mx = fwd.x * f + right.x * s;
  input.my = fwd.y * f + u;
  input.mz = fwd.z * f + right.z * s;

  ray.set(0, 0, 0.5).unproject(camera).sub(camera.position).normalize();
  // The nearest foe to the reticle is the one being aimed at. Close enough, and the shot leads them.
  target = null;
  let best = 9,
    plain = null,
    open = 9;
  for (const o of game.foes) {
    if (!o.alive) continue;
    const a = ray.angleTo(toFoe.set(o.x, o.y, o.z).sub(camera.position));
    if (a < best) {
      best = a;
      target = o;
    }
    if (a < open && a < 0.15 && !inCloud(game.world, o) && inSight(game.world, game.me, o)) {
      open = a;
      plain = o;
    }
  }
  // Somebody in plain view is a better mark than somebody a hair closer who is behind a cloud.
  if (plain) {
    target = plain;
    best = open;
  }
  if (aim.lockFoe?.alive) {
    target = aim.lockFoe;
    best = ray.angleTo(toFoe.set(target.x, target.y, target.z).sub(camera.position));
  }
  const spell = game.me.casting?.spell ?? (game.me.beam ? 'beam' : null);
  aim.onTarget =
    !!target &&
    best < (aim.lockFoe ? 0.32 : 0.15) &&
    !inCloud(game.world, target) &&
    inSight(game.world, game.me, target);
  if (aim.onTarget)
    [input.ax, input.ay, input.az] = leadAim(game.me, target, SPELL_SPEED[spell] ?? WEAPONS[game.me.weapon].speed);
  else {
    // Meet the reticle at whatever it is touching: a trunk, a boulder, the ground, or open air as far off as the rival.
    const past = Math.max(0, tmp.copy(game.me).sub(camera.position).dot(ray)) + 0.6,
      far = target ? Math.max(20, tmp.set(target.x, target.y, target.z).distanceTo(camera.position)) : 70;
    const reach =
      past +
      openLine(
        game.world,
        tmp.copy(camera.position).addScaledVector(ray, past),
        ray.x,
        ray.y,
        ray.z,
        Math.max(1, far - past),
      );
    tmp.copy(camera.position).addScaledVector(ray, reach).sub(game.me).normalize();
    input.ax = tmp.x;
    input.ay = tmp.y;
    input.az = tmp.z;
  }
  input.mark = aim.onTarget ? target.id : 0;
  input.bolt = firing;
  const near = target ? Math.hypot(target.x - game.me.x, target.y - game.me.y, target.z - game.me.z) : 999;
  aim.inReach = near < LUNGE && best < 0.9;
  input.boost = on('Space') && game.me.dashT <= 0;
  input.wardHold = warding || on('KeyV');
  if (queue.roll) {
    // a double tap rolls that way; X rolls wherever you are heading
    const k = queue.roll,
      side = k === 'KeyA' ? -1 : k === 'KeyD' ? 1 : 0;
    if (side) input.roll = [right.x * side, 0.12, right.z * side];
    else if (k !== 'any') input.roll = [-fwd.x, 0.55, -fwd.z];
    else if (Math.hypot(input.mx, input.my, input.mz) > 0.1) input.roll = [input.mx, input.my, input.mz];
    else {
      flip *= -1;
      input.roll = [right.x * flip, 0, right.z * flip];
    }
  }
  // Holding fire swings the blade once you are close enough to touch.
  input.strike =
    queue.strike || (firing && near < 6 && best < 0.6 && !queue.cast && !spellFor(game.me.runes, game.me.book));
  Object.assign(input, {
    runes: queue.runes,
    cast: queue.cast,
    dash: queue.dash,
    ward: queue.ward,
    surge: queue.surge,
  });
  Object.assign(queue, {
    runes: [],
    cast: false,
    dash: false,
    ward: false,
    strike: false,
    surge: false,
    roll: null,
  });
  return input;
}

// Free by default: the view goes where the mouse sends it and nowhere else. Locked on, it follows the rival and the mouse leans it.
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function steer(dt) {
  if (game.autopilot) {
    aim.yaw += wrap(Math.atan2(game.me.ax, game.me.az) - aim.yaw) * (1 - Math.exp(-6 * dt));
    aim.pitch += (Math.asin(game.me.ay) * 0.9 - aim.pitch) * (1 - Math.exp(-6 * dt));
    return;
  }
  lookT = Math.max(0, lookT - dt);
  const on = (k) => held.has(k),
    ax = on('ArrowRight') - on('ArrowLeft') || Math.sign(edge.x) * edge.x ** 2,
    ay = on('ArrowUp') - on('ArrowDown') || -Math.sign(edge.y) * edge.y ** 2;
  spin.x += (ax * 2.7 - spin.x) * (1 - Math.exp(-12 * dt));
  spin.y += (ay * 1.7 - spin.y) * (1 - Math.exp(-12 * dt));
  if (Math.abs(spin.x) + Math.abs(spin.y) > 0.01) turnView(-spin.x * dt, spin.y * dt);
  if (aim.lockFoe && !aim.lockFoe.alive) lockTo(follow(seen()));
  // A strike in free flight brings the view gently round to its target, unless the mouse is busy.
  const foe =
    aim.lockFoe ??
    (lookT <= 0 && game.me.strike ? game.foes.find((f) => f.id === game.me.strike.foe && f.alive) : null);
  if (foe) {
    // Up close, look along the line between the two of you: the camera itself may be beside or past them.
    nowDir.set(foe.x, foe.y, foe.z).sub(tmp.copy(lens.at).lerp(game.me, lens.brawl));
    if (nowDir.lengthSq() < 1) nowDir.copy(fwd);
    nowDir.normalize();
    const gap = Math.hypot(foe.x - game.me.x, foe.y - game.me.y, foe.z - game.me.z);
    const k = 1 - Math.exp(-(gap < 7 || !aim.lockFoe ? 4.5 : 10) * dt),
      fade = Math.exp(-1.8 * dt);
    nudge.x *= fade;
    nudge.y *= fade;
    // Swing round to a new lock; don't snap.
    lockAge += dt;
    const most = Math.min(5.5, 1 + lockAge * 16) * dt,
      cap = (v) => Math.max(-most, Math.min(most, v));
    aim.yaw += cap(wrap(Math.atan2(nowDir.x, nowDir.z) + nudge.x - aim.yaw) * k);
    aim.pitch += cap((Math.asin(nowDir.y) + nudge.y - aim.pitch) * k);
  } else lockAge = 0;
  aim.pitch = Math.max(-1.35, Math.min(1.35, aim.pitch));
}
