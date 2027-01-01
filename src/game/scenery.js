// The world the fights happen in, and turning it into another one.
import { palette } from '../rules/seasons.js';
import { RADIUS } from '../rules/sim.js';
import { setLand } from '../rules/terrain.js';
import { createArmada } from '../world/armada.js';
import { createArmy } from '../world/army.js';
import { createBarrage } from '../world/barrage.js';
import { createBirds } from '../world/birds.js';
import { createEffects, createWind } from '../world/effects.js';
import { createCharacterMagicFX } from '../world/character-magic.js';
import { createForest } from '../world/forest.js';
import { createIslands } from '../world/islands.js';
import { createShadow } from '../world/shadow.js';
import { createSky } from '../world/sky.js';
import { createWarfield } from '../world/warfield.js';
import { createWeather } from '../world/weather.js';
import { renderer, scene } from './view.js';

export const sky = createSky(scene, renderer);
export const fx = createEffects(scene);
export const characterFX = createCharacterMagicFX(scene);
export const wind = createWind(scene);
export const birds = createBirds(scene);
export const islands = createIslands(scene);
export const warfield = createWarfield(scene);
export const armada = createArmada(scene, fx.particles);
export const army = createArmy(scene, fx.particles);
export const barrage = createBarrage(scene);
export const forest = createForest(scene);
export const shadow = createShadow(renderer, scene);
export const weather = createWeather(scene);
forest.bank = sky.bank;

// Everything about a place at once: its shape, its colours, its sky and what is in the air. Yields so it can be spread over frames.
export let dressed = '';
export let here = { place: 'forest', season: 'summer', radius: RADIUS };

export function* travel(place = 'forest', season = 'summer', seed = 0, radius = RADIUS) {
  here = { place, season, radius };
  const key = `${place} ${season} ${seed} ${place === 'sky' ? '' : radius}`.trim();
  if (key === dressed) return;
  dressed = '';
  if (place !== 'sky') {
    setLand(place, seed, radius);
    yield 0.03;
  }
  yield* forest.dress(place, season);
  const p = palette(place, season);
  sky.mood(p);
  weather.set(p.air);
  dressed = key;
}
