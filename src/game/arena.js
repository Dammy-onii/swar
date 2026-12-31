// Setting the scene for a fight: a fresh sky, the player, and in a duel their rivals.
import { createBrain } from '../rules/ai.js';
import { DUELS, PLAYER_HP, mercy } from '../rules/campaign.js';
import { addMage, createWorld, winner } from '../rules/sim.js';
import { groundAt } from '../rules/terrain.js';
import { setFighting } from '../shell/audio.js';
import { flown, heard } from './air.js';
import { faceForward, locked } from './input.js';
import { cast, roster } from './models.js';
import { birds, forest, fx, here, islands, sky } from './scenery.js';
import { game, lens } from './state.js';

// 0 when the player has won, 1 when they have fallen, null while it is still being decided.
export const verdict = () => (!game.run ? winner(game.world) : !game.me.alive ? 1 : game.run.director.done ? 0 : null);

// A fresh sky over whatever land is laid out now.
export function arena() {
  for (const m of roster) m.show(false);
  game.models = new Map();
  game.brains = {};
  game.foes = [];
  fx.reset();
  flown.clear();
  heard.clear();
  game.world = createWorld(Math.random() * 1e9);
  game.world.bare = here.place === 'sky';
  game.world.lava = here.place === 'ash';
  game.world.frozen = here.season === 'winter' && !game.world.bare && !game.world.lava;
  sky.build(game.world);
  birds.reset();
  islands.build(game.world.rocks);
  forest.build(game.world);
  faceForward();
  lens.cut = true;
}

export function enter(build) {
  game.me = addMage(game.world, {
    team: 0,
    z: 17,
    y: game.world.bare ? -20 : groundAt(0, 17) + 1,
    element: 'fire',
    ...build,
  });
  game.me.ground = !game.world.bare;
  game.me.alt = 0;
  game.models.set(game.me.id, cast('player', 0));
}

export function setup(index) {
  arena();
  const build = { hp: PLAYER_HP, mods: {} };
  for (const b of game.boons) b.apply(build);
  enter(build);
  game.foes = DUELS[index].foes.map((f, i, all) => {
    const mods = { ...f.mods, damage: (f.mods?.damage ?? 1) * mercy(game.losses) };
    const m = addMage(game.world, { ...f, mods, team: 1, x: (i - (all.length - 1) / 2) * 16, y: -66, z: -36 });
    m.name = f.name;
    game.brains[m.id] = createBrain(f.skill);
    game.models.set(m.id, cast(f.look, 1));
    return m;
  });
}

export const fightMode = (on) => {
  setFighting(on);
  document.body.classList.toggle('fighting', on);
};
export const releaseMouse = () => {
  if (locked()) document.exitPointerLock();
};
