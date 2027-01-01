// The card between places, and the building work it hides.
import { noteFor, placeLine } from '../rules/endless.js';
import { palette } from '../rules/seasons.js';
import { RADIUS } from '../rules/sim.js';
import { settings } from '../shell/settings.js';
import { hud } from '../ui/hud.js';
import { fightMode } from './arena.js';
import { capture } from './input.js';
import { dressed, travel } from './scenery.js';
import { game } from './state.js';

// The next land is laid out behind a card, a little each frame.
let trip = null;

export function go(then, plan = null) {
  const to = plan ?? { place: 'forest', season: 'summer', landSeed: 0 },
    look = palette(to.place, to.season);
  capture();
  hud.menu('');
  hud.hide();
  fightMode(false);
  if (!plan && dressed === `forest summer 0 ${RADIUS}`) {
    then();
    return;
  }
  const note = plan ? (plan.note ?? noteFor(plan, settings.tips)) : '';
  hud.travel({
    sky: look.sky,
    over: plan ? (plan.over ?? `Level ${plan.n}`) : 'Swar',
    name: plan ? plan.name : 'Mosswater Front',
    line: plan ? placeLine(plan) : 'Forest, summer',
    note,
    news: plan?.news,
    fresh: plan?.fresh,
  });
  game.state = 'travel';
  trip = {
    work: travel(to.place, to.season, to.landSeed, to.radius),
    then,
    t: 0,
    // long enough to read what is on the card; a key or a click goes on sooner
    least: plan ? (note ? 3 : 1.6) + (plan.news ? 2 : 0) + (plan.fresh?.length ? 3.5 : 0) : 0.8,
    k: 0,
  };
}

export const hurry = () => {
  if (trip && trip.t > 0.6) trip.least = 0;
};

// One frame of the journey. True on the frame it arrives.
export function onTheWay(real) {
  trip.t += real;
  const until = performance.now() + Math.min(120, Math.max(12, real * 700)); // slower screens do more in each frame
  while (!trip.over && performance.now() < until) {
    const { value, done } = trip.work.next();
    if (done) trip.over = true;
    else trip.k = value ?? trip.k;
  }
  hud.travelled(Math.min(trip.over ? 1 : trip.k, trip.t / (trip.least || 0.01)));
  if (trip.over && trip.t >= trip.least) {
    const { then } = trip;
    trip = null;
    then();
    return true;
  }
  return false;
}
