// The cast of characters.
import { createMage } from '../world/mage.js';
import { SHADES, createShade } from '../world/shade.js';
import { createStalker } from '../world/stalker.js';
import { game } from './state.js';
import { scene } from './view.js';

// Every mage is built once and kept, so starting a duel costs nothing.
export const roster = []; // every model made so far; those not in use wait here, hidden

const make = (look, team) =>
  look === 'stalker'
    ? createStalker(scene, team)
    : SHADES[look]
      ? createShade(scene, look, team)
      : createMage(scene, look, team);

export const cast = (look, team) => {
  const used = new Set(game.models.values());
  let m = roster.find((r) => r.lookName === look && r.team === team && !used.has(r));
  if (!m) roster.push((m = make(look, team)));
  m.reset();
  m.show(true);
  return m;
};
