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

export const pan = (e) =>
  tmp
    .set(e.x ?? game.me.x, e.y ?? game.me.y, e.z ?? game.me.z)
    .sub(camera.position)
    .normalize()
    .dot(right) * 0.7;
export const bump = (v) => {
  lens.shake = Math.max(lens.shake, v);
};

// The camera is knocked the way the blow was going.
export const knock = V();
export const jar = (e, f) => {
  if (!calm.matches && e.dx !== undefined) knock.set(-e.dx, -e.dy, -e.dz).multiplyScalar(f * settings.shake);
};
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
  const dist = (4.7 + lens.brawl * 2.4 + portrait * 2 + lens.kick * 1.6 + lens.swing * 2.6) * lens.zoom;
  // Speed pushes the mage around the frame, most of all up and down: they rise in the picture as they climb.
  look.set(game.me.vx * 0.032, game.me.vy * 0.055, game.me.vz * 0.032);
  if (game.me.dashT > 0) look.multiplyScalar(0.6);
  look.clampLength(0, 1.35); // but never out of the picture, which is narrow on a tall screen
  look.addScaledVector(right, -look.dot(right) * Math.min(0.8, portrait * 1.4));
  if (lens.cut) drift.copy(look);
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
  lens.shake = Math.max(0, lens.shake - real * 1.6);
  // Fast air buffets you.
  const air = Math.max(
    0,
    Math.hypot(game.me.vx - game.me.wx * 13, game.me.vy, game.me.vz - game.me.wz * 13) / MAX_SPEED - 1,
  );
  knock.multiplyScalar(Math.exp(-8 * real));
  const s = steadiness() * (lens.shake * lens.shake * 0.55 + Math.min(1, air) * 0.035),
    j = () => (Math.random() - 0.5) * s;
  camera.position.set(
    game.me.sx + eye.x + j() + knock.x,
    game.me.sy + eye.y + j() + knock.y,
    game.me.sz + eye.z + j() + knock.z,
  );
  for (const k of game.world.rocks) {
    // never inside the stone: slide in towards the mage until clear
    const r = k.r + 0.8;
    for (let i = 0; i < 12 && tmp.copy(camera.position).sub(k).length() < r; i++)
      camera.position.lerp(eye.set(game.me.sx, game.me.sy + 0.4, game.me.sz), 0.14);
  }
  if (!game.world.bare)
    for (const t of rooted(camera.position.x, camera.position.z, game.world.gone)) {
      // nor inside a trunk
      const x = camera.position.x - t.x,
        z = camera.position.z - t.z,
        l = Math.hypot(x, z) || 1,
        gap = t.r + 0.5 - l;
      if (gap > 0 && camera.position.y < t.top) {
        camera.position.x += (x / l) * gap;
        camera.position.z += (z / l) * gap;
      }
    }
  const floor = Math.max(WATER, groundAt(camera.position.x, camera.position.z)) + 0.45;
  if (!game.world.bare && camera.position.y < floor) camera.position.y = floor;
  camera.up.copy(UP);
  camera.lookAt(
    wantLook
      .copy(camera.position)
      .add(fwd)
      .addScaledVector(right, -0.34 * lens.brawl)
      .addScaledVector(up2.crossVectors(right, fwd), -0.1 * lens.brawl),
  );
  camera.rotateZ(calm.matches ? 0 : lens.roll + j() * 0.12 - lens.tilt);
  const fov =
    60 +
    portrait * 14 +
    lens.kick * 16 +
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
