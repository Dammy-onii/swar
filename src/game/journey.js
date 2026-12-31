// The card between places, and the building work it hides.
import { noteFor, placeLine } from '../rules/endless.js';
import { palette } from '../rules/seasons.js';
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
  if (!plan && dressed === 'forest summer 0') {
    then();
    return;
  }
  const note = plan ? (plan.note ?? noteFor(plan, settings.tips)) : '';
  hud.travel({
    sky: look.sky,
    over: plan ? (plan.over ?? `Level ${plan.n}`) : 'Swar',
    name: plan ? plan.name : 'Mosswater Valley',
    line: plan ? placeLine(plan) : 'Forest, summer',
    note,
  });
  game.state = 'travel';
  trip = { work: travel(to.place, to.season, to.landSeed), then, t: 0, least: plan ? (note ? 3 : 1.6) : 0.8, k: 0 };
}

// One frame of the journey. True on the frame it arrives.
export function onTheWay(real) {
  trip.t += real;
  const until = performance.now() + Math.min(120, Math.max(12, real * 700)); // slower screens do more in each frame
  while (!trip.over && performance.now() < until) {
    const { value, done } = trip.work.next();
    if (done) trip.over = true;
    else trip.k = value ?? trip.k;
  }
  hud.travelled(Math.min(trip.over ? 1 : trip.k, trip.t / trip.least));
  if (trip.over && trip.t >= trip.least) {
    const { then } = trip;
    trip = null;
    then();
    return true;
  }
  return false;
}
