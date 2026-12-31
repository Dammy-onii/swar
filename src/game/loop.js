// The heartbeat. The rules run at a steady 60 a second; the picture is drawn as often as the screen allows.
import { leadAim, think } from '../rules/ai.js';
import { count } from '../rules/deeds.js';
import { DT, noInput, step } from '../rules/sim.js';
import { play, setFighting } from '../shell/audio.js';
import { ready } from '../shell/loader.js';
import { records, tally } from '../shell/settings.js';
import { hud } from '../ui/hud.js';
import * as pages from '../ui/menus.js';
import { passing, woods } from './air.js';
import { verdict } from './arena.js';
import { aimCamera, bump, pan, picture } from './camera.js';
import { handle } from './events.js';
import { arrive, endLesson, finish, leave, reward, title } from './flow.js';
import { fwd, playerInput, steer } from './input.js';
import { onTheWay } from './journey.js';
import { marks } from './marks.js';
import { birds, forest, fx, sky, weather, wind } from './scenery.js';
import { game } from './state.js';
import { V } from './vectors.js';
import { camera, composer, pace, renderer, scene } from './view.js';
import { warmUp } from './warmup.js';

const tmp = V(); // scratch space

const teaching = () => !!game.lesson && !game.lesson.done;
const aimedAtPlayer = (f) => {
  const [ax, ay, az] = leadAim(f, game.me, 0);
  return { ...noInput(), ax, ay, az };
};

// In an endless run, enemies come and go.
function direct() {
  const { director } = game.run;
  const lesson = teaching() ? game.lesson.steps[game.lesson.step] : null;
  const newcomer = lesson ? director.step(DT, lesson.foes, lesson.fight) : director.step(DT);
  if (newcomer) arrive(newcomer);
  for (const f of director.removed) leave(f);
}

// In training, a foe can offer itself up a sword's length away.
function comeClose(f) {
  const { me } = game;
  const x = me.x + fwd.x * 7 - f.x;
  const y = me.y + fwd.y * 7 - f.y;
  const z = me.z + fwd.z * 7 - f.z;
  const far = Math.max(4, Math.hypot(x, y, z));
  f.hp = f.maxHp;
  return { ...aimedAtPlayer(f), mx: x / far, my: y / far, mz: z / far };
}

function foeInput(f) {
  if (game.introT > 0) return { ...aimedAtPlayer(f), mx: 0.25 };
  // In the tutorial the rival only drifts about and lets you practise.
  if (teaching() && !game.run)
    return { ...aimedAtPlayer(f), mx: Math.sin(game.time * 0.5) * 0.5, my: Math.cos(game.time * 0.4) * 0.35 };
  if (teaching() && game.lesson.steps[game.lesson.step].near) return comeClose(f);
  return think(game.world, game.brains[f.id], f, DT);
}

function gatherInputs() {
  const { me } = game;
  const mine = game.autopilot ? think(game.world, game.autopilot, me, DT) : playerInput();
  // Before the fight opens you may look around, but not act.
  const inputs = { [me.id]: game.introT > 0 ? { ...noInput(), ax: mine.ax, ay: mine.ay, az: mine.az } : mine };
  for (const f of game.foes) if (f.alive) inputs[f.id] = foeInput(f);
  if (verdict() !== null) for (const input of Object.values(inputs)) input.bolt = input.cast = input.strike = false;
  return inputs;
}

// Watch the player practise. False once the last step is done.
function teach() {
  const { lesson, world } = game;
  const moved = lesson.watch(game.me, world.events, DT);
  for (const m of game.run ? [game.me] : world.mages) {
    m.hp = m.maxHp;
    m.mana = m.maxMana;
  }
  if (lesson.done) {
    world.events.length = 0;
    endLesson();
    return false;
  }
  hud.lesson(lesson.steps, lesson.step, lesson.progress);
  if (moved) play('reflect');
  return true;
}

// Points, achievements and the moment an old best is passed.
function keepScore() {
  const { run, world, me } = game;
  for (const p of run.score.watch(world.events, me, world)) hud.number(tmp.set(p.x, p.y + 3.4, p.z), p.text, 'points');
  if (game.piloted) return;
  count(tally, world.events, me, world);
  reward();
  if (run.best && !run.passed && run.score.score > run.best) {
    run.passed = true;
    hud.award({ over: 'High score', name: 'New best', text: `You have passed ${pages.number(run.best)}` });
    play('win');
  }
}

// One step of the game: 1/60 of a second.
function tick() {
  game.introT -= DT;
  const open = game.introT <= 0;
  if (game.run && open) direct();
  const undecided = verdict() === null;
  if (open && !teaching()) {
    if (!game.drums) setFighting((game.drums = true));
    if (undecided) {
      game.runTime += DT;
      if (game.run) game.run.score.time += DT;
    }
  }
  step(game.world, gatherInputs());
  if (teaching()) {
    if (open && !teach()) return;
  } else if (game.run) keepScore();
  for (const e of game.world.events) handle(e);
  passing(DT);
  game.world.events.length = 0;
  if (undecided && verdict() !== null) {
    game.endT = 2.3;
    game.slow = 0.22;
    bump(0.8);
  }
}

let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  if (game.state !== 'fight' && now - last < 30) return; // menus need less, which keeps laptops cooler
  const raw = (now - last) / 1000,
    real = Math.min(0.1, raw);
  last = now;
  if (game.state === 'travel') {
    if (onTheWay(Math.min(0.5, raw))) {
      advance(0);
      hud.travel(null);
    }
    return;
  } // nothing to draw behind the card
  advance(real);
  composer.render();
  if (raw < 0.3) pace(raw);
}

export function advance(real) {
  let dt = game.state === 'paused' ? 0 : real;
  game.time += dt;
  if (game.state === 'fight') {
    if (verdict() !== null) {
      game.endT -= real;
      game.slow = Math.min(1, game.slow + real * 0.35);
    }
    dt *= game.slow;
    if (game.hitch > 0) {
      game.hitch -= real;
      dt *= 0.3;
    }
    if (dt) steer(dt);
    acc += dt;
    while (acc >= DT && game.state === 'fight') {
      tick();
      acc -= DT;
    }
    if (game.state !== 'fight') return;
    hud.update(game.me, game.foes);
    if (game.run) {
      const s = game.run.score,
        b = game.foes.find((f) => f.aura && f.alive);
      hud.boss(b ?? null);
      hud.run(game.run.n, game.run.director.left, s.score, s.mult, records.table[0]?.score ?? 0);
    }
    if (verdict() !== null && game.endT <= 0) finish(verdict() === 0);
  } else if (game.state !== 'paused') acc = 0;
  const alpha = game.state === 'fight' || game.state === 'paused' ? acc / DT : 1,
    still = game.state === 'title' || game.state === 'between';

  for (const m of game.world.mages) {
    m.sx = m.px + (m.x - m.px) * alpha;
    m.sy = m.py + (m.y - m.py) * alpha;
    m.sz = m.pz + (m.z - m.pz) * alpha;
    if (still && m.alive) {
      m.vx *= 0.96;
      m.vy *= 0.96;
      m.vz *= 0.96;
      m.wardT = 0;
      m.casting = m.beam = null;
    }
    game.models.get(m.id).show(game.state !== 'title' || m === game.me);
    game.models.get(m.id).update(m, m.sx, m.sy, m.sz, game.time, dt, camera.position, still);
  }
  scene.updateMatrixWorld();
  fx.sync(game.world, game.models, alpha, game.time, dt, camera.position, still);
  fx.update(dt);
  aimCamera(real);
  wind(camera.position, game.me, game.state === 'fight' || game.state === 'paused');
  birds.update(camera.position, dt);
  forest.update(game.time, dt, camera, game.me);
  for (const [t, x, y, z] of forest.landed()) {
    fx.crash(t, x, y, z, forest.leaves(t.id));
    play('timber', pan({ x, y, z }));
    bump(Math.max(0, 0.7 - Math.hypot(x - game.me.x, z - game.me.z) / 60));
    birds.scare(x, y + 10, z, 50);
  }
  woods(dt);
  sky.update(game.time, camera, dt);
  weather.update(game.time, dt, camera, game.me.wx, game.me.wz, renderer.domElement.height);
  const rumble = sky.thunder;
  if (rumble > 0.15 && game.state === 'fight') play('storm', (Math.random() - 0.5) * 0.8);
  picture(real);
  if (game.state === 'fight') marks();
  hud.updateNumbers(dt, camera);
}

export async function start() {
  await warmUp();
  title();
  advance(0);
  composer.render();
  ready();
  last = performance.now();
  requestAnimationFrame(frame);
}
