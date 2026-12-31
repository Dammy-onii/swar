// Everything on screen that follows something in the sky: brackets, arrows, radar and height.
import { MAX_SPEED, SKY, inCover, inSight } from '../rules/sim.js';
import { hud } from '../ui/hud.js';
import { right } from './input.js';
import { aim, game } from './state.js';
import { V } from './vectors.js';
import { camera } from './view.js';

const tmp = V(); // scratch space

let hideT = 0;
let hidden = false;

export function marks() {
  const w = innerWidth / 2,
    h = innerHeight / 2;
  hud.aim(w, h, aim.onTarget, aim.inReach);
  hud.edge(game.me.flingT > 0 ? 0 : game.me.edge);
  if ((hideT -= 1) <= 0) {
    hideT = 8;
    hidden =
      game.me.alive &&
      game.foes.some((f) => f.alive) &&
      game.foes.every((f) => !f.alive || inCover(game.world, game.me) || !inSight(game.world, f, game.me));
  }
  hud.hidden(hidden);
  hud.radar(game.me, game.foes, game.world.rocks, SKY.radius, aim.yaw, aim.lockFoe);
  hud.wind(
    Math.atan2(
      game.me.wx * right.x + game.me.wz * right.z,
      game.me.wx * Math.sin(aim.yaw) + game.me.wz * Math.cos(aim.yaw),
    ),
    Math.hypot(game.me.wx, game.me.wz),
    game.me,
  );
  hud.altitude(game.me, game.foes, SKY, game.me.vy / MAX_SPEED);
  hud.spareMarks(game.foes.length);
  game.foes.forEach((f, i) => {
    if (f.sx === undefined) return;
    tmp.set(f.sx, f.sy + 0.1, f.sz);
    const d = tmp.distanceTo(camera.position);
    tmp.project(camera);
    let { x, y } = tmp;
    const behind = tmp.z > 1,
      visible = !behind && Math.abs(x) < 0.94 && Math.abs(y) < 0.88;
    if (behind) {
      x = -x;
      y = -y;
    }
    const a = Math.atan2(-y * h, x * w);
    if (!visible) {
      const k = Math.min(0.9 / Math.max(0.001, Math.abs(x)), 0.72 / Math.max(0.001, Math.abs(y)));
      x *= k;
      y *= k;
    }
    hud.mark(
      i,
      f,
      w + x * w,
      h - y * h,
      Math.max(34, (2.7 / d / Math.tan((camera.fov * Math.PI) / 360)) * h),
      d,
      visible,
      a,
      f.y - game.me.y,
      f === aim.lockFoe,
    );
  });
}
