// The world the fights happen in, and turning it into another one.
import { palette } from '../rules/seasons.js';
import { setLand } from '../rules/terrain.js';
import { createBirds } from '../world/birds.js';
import { createEffects, createWind } from '../world/effects.js';
import { createForest } from '../world/forest.js';
import { createIslands } from '../world/islands.js';
import { createSky } from '../world/sky.js';
import { createWeather } from '../world/weather.js';
import { renderer, scene } from './view.js';

export const sky = createSky(scene, renderer);
export const fx = createEffects(scene);
export const wind = createWind(scene);
export const birds = createBirds(scene);
export const islands = createIslands(scene);
export const forest = createForest(scene);
export const weather = createWeather(scene);
forest.bank = sky.bank;

// Everything about a place at once: its shape, its colours, its sky and what is in the air. Yields so it can be spread over frames.
export let dressed = '';
export let here = { place: 'forest', season: 'summer' };

export function* travel(place = 'forest', season = 'summer', seed = 0) {
  const key = `${place} ${season} ${seed}`;
  if (key === dressed) return;
  dressed = '';
  here = { place, season };
  if (place !== 'sky') {
    setLand(place, seed);
    yield 0.03;
  }
  yield* forest.dress(place, season);
  const p = palette(place, season);
  sky.mood(p);
  weather.set(p.air);
  dressed = key;
}
