// Handles for testing from the browser console. Left out of the built game.
import { createBrain } from '../rules/ai.js';
import { COMMON } from '../rules/sim.js';
import { startDuel, startEndless, startTutorial, skipLesson, jumpTo, title } from './flow.js';
import { locked } from './input.js';
import { advance } from './loop.js';
import { cast, roster } from './models.js';
import { detail } from '../world/detail.js';
import { birds, forest, islands, sky, travel } from './scenery.js';
import { aim, game } from './state.js';
import { camera, composer, cost, renderer, scene, setDetail } from './view.js';

const PILOT = { marks: true, spells: COMMON, melee: 0.5, surge: true, react: 0.2, dodge: 0.7, aim: 0.04, pause: 1.1 };

export const swar = {
  startDuel,
  startEndless,
  startTutorial,
  skipLesson,
  title,
  level: jumpTo,
  advance,
  render: () => composer.render(),
  // Lay out a land at once and say how many milliseconds it took.
  travel(...where) {
    const began = performance.now();
    for (const _ of travel(...where));
    forest.build(game.world);
    return Math.round(performance.now() - began);
  },
  // Let the computer fly for the player.
  autopilot(on = true) {
    game.piloted = true;
    game.autopilot = on ? createBrain(PILOT) : null;
  },
  get view() {
    return { ...aim, lockFoe: undefined, lockOn: !!aim.lockFoe, locked: locked(), ...cost() };
  },
  game,
  cast,
  roster,
  renderer,
  scene,
  composer,
  camera,
  detail,
  setDetail,
  sky,
  forest,
  birds,
  islands,
};
for (const key of ['run', 'world', 'me', 'foes', 'state', 'lesson', 'models'])
  Object.defineProperty(swar, key, { get: () => game[key] });
Object.defineProperty(swar, 'lockFoe', { get: () => aim.lockFoe });
