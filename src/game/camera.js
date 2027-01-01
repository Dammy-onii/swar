// The camera behind the mage, and everything that shakes, tilts or colours the picture.
import { MAX_SPEED, ROLL_TIME } from '../rules/sim.js';
import { WATER, groundAt, rooted } from '../rules/terrain.js';
import { setWind } from '../shell/audio.js';
import { settings } from '../shell/settings.js';
import { fwd, lookVectors, right } from './input.js';
import { fx } from './scenery.js';
import { game, lens } from './state.js';
import { UP, V } from './vectors.js';
import { G, calm, camera, renderer, steadiness } from './view.js';

const tmp = V(); // scratch space

// Where a sound comes from: how far to one side, and how far off.
export const pan = (e) => {
  tmp.set(e.x ?? game.me.x, e.y ?? game.me.y, e.z ?? game.me.z).sub(camera.position);
  const far = tmp.length();
  return { pan: (tmp.dot(right) / (far || 1)) * 0.7, far };
};
export const bump = (v) => {
  if (v > lens.shake) lens.shake = v; // anything that is not a number is never greater, so it cannot get in
};

// The camera is pushed the way the blow was going, and swings back: a soft spring, so it never jumps.
const knock = V();
const shove = V();
const STIFF = 13;
export const jar = (e, f) => {
  if (!calm.matches && e.dx !== undefined)
    shove.addScaledVector(tmp.set(-e.dx, -e.dy, -e.dz), f * 9 * settings.shake).clampLength(0, 9);
};
// Two slow waves that never line up. Unlike a fresh random number every frame, this sways instead of buzzing.
const sway = (t, k) => Math.sin(t * 31 + k * 2.1) * 0.6 + Math.sin(t * 47 + k * 4.7) * 0.4;
let clock = 0;
let punch = 0; // lens.kick, eased in
let pull = 1; // how much of the way out to its place the camera is, when stone is in the way
let lift = 0; // how far the ground is holding it up
const aside = V(); // and how far a trunk is pushing it
const up2 = V();
const drift = V();
const eye = V();
const want = V();
const look = V();
const wantLook = V();

// A blink leaves the camera behind for a moment.
export function trail(x, y, z) {
  drift.add(look.set(x, y, z).clampLength(0, 11));
  lens.kick = 1;
}

// Never inside a floating ruin: the camera slides in along its own line until it is in front of the stone, and eases back out.
function clearOfStone(real) {
  const { me } = game,
    far = eye.length() || 1;
  let most = 1;
  for (const k of game.world.rocks) {
    const r = k.r + 0.7,
      x = me.sx - k.x,
      y = me.sy - k.y,
      z = me.sz - k.z,
      b = (x * eye.x + y * eye.y + z * eye.z) / far,
      c = x * x + y * y + z * z - r * r,
      d = b * b - c;
    if (d <= 0 || b >= 0) continue; // the line misses it, or leads away from it
    const at = -b - Math.sqrt(d);
    if (at < far) most = Math.min(most, Math.max(0.22, at / far));
  }
  pull += (most - pull) * (1 - Math.exp(-(most < pull ? 22 : 3.5) * real));
}
// Nor inside a trunk, nor under the ground.
function clearOfGround(real) {
  const at = camera.position;
  want.set(0, 0, 0);
  for (const t of rooted(at.x, at.z, game.world.gone)) {
    const x = at.x - t.x,
      z = at.z - t.z,
      l = Math.hypot(x, z) || 1,
      over = t.r + 0.5 - l;
    if (over > 0 && at.y < t.top) want.set((x / l) * over, 0, (z / l) * over);
  }
  aside.lerp(want, 1 - Math.exp(-14 * real));
  at.add(aside);
  const need = Math.max(0, Math.max(WATER, groundAt(at.x, at.z)) + 0.5 - at.y);
  lift += (need - lift) * (1 - Math.exp(-(need > lift ? 20 : 5) * real));
  at.y += Math.max(lift, need - 0.25);
}

export function aimCamera(real) {
  const portrait = Math.max(0, 1 - camera.aspect);
  if (game.state === 'title' || game.state === 'between') {
    const hero = game.me.alive ? game.me : (game.foes.find((f) => f.alive) ?? game.me);
    const a = Math.atan2(hero.ax, hero.az) - 0.5 + Math.sin(game.time * 0.23) * 0.13,
      r = 2.9 + portrait * 2.6,
      off = camera.aspect < 1.1 ? 0 : 0.92;
    want.set(hero.sx + Math.sin(a) * r, hero.sy + 0.15, hero.sz + Math.cos(a) * r);
    wantLook.set(
      hero.sx - Math.cos(a) * off,
      hero.sy + 0.42 - Math.min(1, portrait * 2) * 0.86,
      hero.sz + Math.sin(a) * off,
    );
    const k = lens.cut ? 1 : 1 - Math.exp(-3 * real);
    eye.lerp(want, k);
    look.lerp(wantLook, k);
    lens.cut = false;
    if (!game.world.bare) eye.y = Math.max(eye.y, groundAt(eye.x, eye.z) + 0.4);
    camera.position.copy(eye);
    camera.up.copy(UP);
    camera.lookAt(look);
    camera.fov += (46 - camera.fov) * (game.state === 'title' ? 1 : k);
    camera.updateProjectionMatrix();
    return;
  }
  // Low behind the shoulder; the mage drifts in frame as they change speed, and the horizon rolls into turns.
  lookVectors();
  lens.zoom += (1 - lens.zoom) * (1 - Math.exp(-(lens.opening > 0 ? 1.5 : 3.2) * real));
  lens.opening = Math.max(0, lens.opening - real * 0.3);
  lens.kick = Math.max(0, lens.kick - real * 2.6);
  // Swing wide for your own beam, so it cuts across the picture instead of hiding behind you.
  lens.swing += ((game.me.beam || game.me.casting?.spell === 'beam' ? 1 : 0) - lens.swing) * (1 - Math.exp(-5 * real));
  const up = tmp.crossVectors(right, fwd),
    near = lens.meleeT > 0 || (game.me.strike && game.me.strike.foe) ? 1 : 0; // only for blades, so a fly-past doesn't pump the camera
  lens.meleeT -= real;
  lens.brawl += (near - lens.brawl) * (1 - Math.exp(-(near ? 11 : 2.5) * real)); // step back and aside in a blade fight, to see both
  punch += (lens.kick - punch) * (1 - Math.exp(-9 * real));
  const dist = (4.7 + lens.brawl * 2.4 + portrait * 2 + punch * 1.1 + lens.swing * 2.6) * lens.zoom;
  // Speed pushes the mage around the frame, most of all up and down: they rise in the picture as they climb.
  look.set(game.me.vx * 0.032, game.me.vy * 0.055, game.me.vz * 0.032);
  if (game.me.dashT > 0) look.multiplyScalar(0.6);
  look.clampLength(0, 1.35); // but never out of the picture, which is narrow on a tall screen
  look.addScaledVector(right, -look.dot(right) * Math.min(0.8, portrait * 1.4));
  if (lens.cut) drift.copy(look);
  if (lens.cut) {
    knock.set(0, 0, 0);
    shove.set(0, 0, 0);
    aside.set(0, 0, 0);
    punch = lift = lens.shake = 0;
    pull = 1;
  }
  lens.cut = false;
  drift.lerp(look, 1 - Math.exp(-7 * real));
  eye
    .set(0, 0, 0)
    .addScaledVector(fwd, -dist)
    .addScaledVector(right, (1.25 + lens.swing * 3.4 + lens.brawl * 1.9) * (1 - portrait * 0.6) * lens.zoom)
    .addScaledVector(up, 0.85 + lens.swing * 1.3 + lens.brawl * 0.7)
    .sub(drift);
  lens.tilt +=
    ((game.me.rollT > 0 ? Math.sin((1 - game.me.rollT / ROLL_TIME) * Math.PI) * 0.38 * lens.lean : 0) - lens.tilt) *
    (1 - Math.exp(-16 * real));
  const side = (game.me.vx * right.x + game.me.vz * right.z) / MAX_SPEED;
  lens.roll += (Math.max(-1, Math.min(1, side)) * -0.15 - lens.roll) * (1 - Math.exp(-7 * real));
  lens.shake = Math.max(0, Math.min(0.8, lens.shake) - real * 1.9);
  clock += real;
  for (let t = real; t > 0; t -= 1 / 60) {
    const h = Math.min(t, 1 / 60);
    shove.addScaledVector(knock, -STIFF * STIFF * h).multiplyScalar(Math.exp(-2 * STIFF * h));
    knock.addScaledVector(shove, h);
  }
  const s = steadiness() * lens.shake * lens.shake * 0.2,
    { me } = game;
  clearOfStone(real);
  camera.position.set(me.sx, me.sy, me.sz).addScaledVector(eye, pull);
  if (!game.world.bare) clearOfGround(real);
  Object.assign(lens.at, { x: camera.position.x, y: camera.position.y, z: camera.position.z });
  camera.position.add(knock);
  camera.position.x += sway(clock, 1) * s;
  camera.position.y += sway(clock, 2) * s;
  camera.position.z += sway(clock, 3) * s;
  camera.up.copy(UP);
  camera.lookAt(
    wantLook
      .copy(camera.position)
      .add(fwd)
      .addScaledVector(right, -0.34 * lens.brawl)
      .addScaledVector(up2.crossVectors(right, fwd), -0.1 * lens.brawl),
  );
  camera.rotateZ(calm.matches ? 0 : lens.roll + sway(clock, 4) * s * 0.1 - lens.tilt);
  const fov =
    60 +
    portrait * 14 +
    punch * 9 +
    (game.me.boosting ? 9 : 0) +
    Math.min(1, Math.hypot(game.me.vx, game.me.vy, game.me.vz) / MAX_SPEED) * 5;
  camera.fov += (fov - camera.fov) * (1 - Math.exp(-9 * real));
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

export function picture(real) {
  let dark = 0;
  if (game.state === 'fight')
    for (const m of game.world.mages) {
      if (m.beam) dark = 1;
      else if (m.casting?.spell === 'beam') dark = Math.max(dark, (1 - m.casting.t / m.casting.total) * 0.75);
    }
  G.dark.value += (dark - G.dark.value) * (1 - Math.exp(-(dark > G.dark.value ? 14 : 5) * real));
  G.flash.value *= Math.exp(-11 * real);
  if (G.flash.value < 0.004) G.flash.value = 0;
  G.hurt.value = Math.max(0, G.hurt.value - real * 2.2);
  const speed = game.state === 'fight' ? Math.hypot(game.me.vx, game.me.vy, game.me.vz) / MAX_SPEED : 0;
  G.rush.value = calm.matches ? 0 : Math.max(lens.kick * 0.9, Math.max(0, speed - 1.05) * 0.9);
  G.time.value = game.time;
  fx.particles.mat.uniforms.scale.value = renderer.domElement.height / 2 / Math.tan((camera.fov * Math.PI) / 360);
  setWind(
    game.state === 'fight'
      ? Math.min(1.8, Math.hypot(game.me.vx - game.me.wx * 13, game.me.vy, game.me.vz - game.me.wz * 13) / MAX_SPEED)
      : 0,
  );
}
