// Doing all the slow things while the loading screen is still up.
import { palette } from '../rules/seasons.js';
import { addMage, createWorld } from '../rules/sim.js';
import { groundAt } from '../rules/terrain.js';
import { WEAPONS } from '../rules/weapons.js';
import { stage } from '../shell/loader.js';
import { setup } from './arena.js';
import { cast, roster } from './models.js';
import { birds, forest, fx, sky, travel, weather, wind } from './scenery.js';
import { game } from './state.js';
import { camera, composer, measure, renderer, scene } from './view.js';

const ALL = Object.keys(WEAPONS);

// Draw every mage and every spell once behind the menu, so nothing has to be prepared mid-fight,
// then time a few frames to choose a sharpness this machine can hold.
export async function warmUp() {
  await stage('Raising the land', 0.52);
  let shown = performance.now();
  for (const k of travel())
    if (performance.now() - shown > 250) {
      await stage('', 0.52 + (k ?? 0) * 0.2);
      shown = performance.now();
    }
  await stage('Waking the mages', 0.74);
  setup(0);
  const w = createWorld(3),
    rigs = new Map(),
    at = { x: 0, y: 0, z: 0 };
  game.models = new Map();
  const everyone = [
    'player',
    'cinder',
    'rime',
    'volt',
    'noctis',
    'marshal',
    'verdant',
    'moonvale',
    'shade',
    'shade',
    'warden',
    'oracle',
    'stalker',
  ];
  for (const [i, n] of everyone.entries()) {
    const m = addMage(w, { team: i ? 1 : 0, x: i * 2 - 9, z: 8 }),
      rig = cast(n, i ? 1 : 0);
    rigs.set(m.id, rig);
    game.models.set(m.id, rig);
    if (performance.now() - shown > 250) {
      await stage('', 0.74 + i * 0.012);
      shown = performance.now();
    }
    Object.assign(m, {
      wardT: 1,
      rootT: 1,
      surge: true,
      riseT: 1,
      weapon: ALL[i % ALL.length],
      burnT: 1,
      slowT: 1,
      gathering: true,
      strike: { n: 0, kind: 'slash', phase: 'swing', t: 0.1 },
      vx: 9,
      vy: 9,
      beam: i % 2 ? { t: 0.4 } : null,
      casting: i % 2 ? null : { spell: 'beam', t: 0.4, total: 0.85 },
    });
  }
  w.haze.push({ ...at, r: 4, life: 4 });
  w.ghosts.push({ ...at, team: 0, of: w.mages[0].id, life: 3 });
  let id = 900;
  for (const team of [0, 1])
    for (const type of [
      'bolt',
      'seeker',
      'lance',
      'blizzard',
      'meteor',
      'hail',
      'thunder',
      'maelstrom',
      'trinity',
      'ball',
      'longshot',
      'starspear',
      'airburst',
      'orb',
    ])
      w.shots.push({
        id: id++,
        type,
        team,
        el: ['trinity', 'airburst'].includes(type) ? 'fire' : undefined,
        x: team,
        y: 2,
        z: 4,
        px: team,
        py: 2,
        pz: 4,
        vx: 0,
        vy: 0,
        vz: 30,
        r: 3,
      });
  camera.position.set(0, groundAt(0, 18) + 3, 18);
  camera.lookAt(0, -90, -40);
  camera.updateMatrixWorld();
  for (const m of w.mages) rigs.get(m.id).update(m, m.x, m.y, m.z, 1, 1 / 60, camera.position);
  scene.updateMatrixWorld();
  for (const m of w.mages.slice(0, 2))
    for (const e of [
      ...['fire', 'frost', 'storm'].flatMap((el) => [
        { type: 'slash', n: 0, kind: 'spin', el },
        { type: 'strikehit', el, last: true },
      ]),
      ...['nova', 'meteor', 'blink'].map((kind) => ({ type: 'blast', kind, r: 6 })),
      { type: 'surge' },
      { type: 'wardbreak' },
      { type: 'thunder' },
      { type: 'combo', name: 'Overload' },
      ...ALL.map((weapon) => ({ type: 'bolt', weapon })),
      { type: 'blast', kind: 'quake', r: 6 },
      { type: 'chain', from: { x: 3, y: 4, z: 0 } },
      { type: 'shards' },
      { type: 'rise' },
      { type: 'caught' },
      { type: 'order' },
      { type: 'dash', dx: 0, dy: 0, dz: 1 },
      { type: 'impact', kind: 'lance' },
      { type: 'impact', kind: 'bolt' },
      { type: 'block' },
      { type: 'freeze' },
      { type: 'death' },
      { type: 'land', hard: 20 },
      { type: 'cast', spell: 'burst' },
      { type: 'cast', spell: 'lightning' },
      { type: 'cast', spell: 'beam' },
    ])
      fx.event({ ...at, ax: 0, ay: 0, az: 1, team: m.team, ...e }, rigs.get(m.id), camera.position);
  birds.update(camera.position, 1 / 60);
  fx.sync(w, rigs, 1, 1, 1 / 60, camera.position, false);
  fx.update(1 / 60);
  wind(camera.position, { vx: 30, vy: 0, vz: 0 }, true);
  sky.update(1, camera);
  forest.update(1, 1 / 60, camera, game.me);
  weather.set(palette('forest', 'winter').air);
  game.world.gone.add(1).add(2010);
  await stage('Mixing the paint', 0.84);
  renderer.setRenderTarget(composer.renderTarget1);
  const mixed = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  await Promise.race([mixed, new Promise((go) => setTimeout(go, 9000))]); // every material at once, off the main thread where the browser can
  composer.render();
  game.world.gone.clear();
  weather.set(null);
  game.world.bare = true;
  sky.build(game.world);
  sky.update(1, camera);
  composer.render(); // the cloud sea
  for (const m of roster) m.show(false);
  fx.reset();
  await stage('Testing your computer', 0.92);

  setup(0);
  camera.position.set(0, -62, 60);
  camera.lookAt(0, -80, -60);
  camera.updateMatrixWorld();
  do {
    sky.update(1, camera);
    forest.update(1, 1 / 60, camera, game.me);
  } while (!measure());
}
