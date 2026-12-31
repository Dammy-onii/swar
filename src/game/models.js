// The cast of characters.
import { createMage } from '../world/mage.js';
import { SHADES, createShade } from '../world/shade.js';
import { game } from './state.js';
import { scene } from './view.js';

// Every mage is built once and kept, so starting a duel costs nothing.
export const roster = []; // every model made so far; those not in use wait here, hidden

export const cast = (look, team) => {
  const used = new Set(game.models.values());
  let m = roster.find((r) => r.lookName === look && r.team === team && !used.has(r));
  if (!m) roster.push((m = SHADES[look] ? createShade(scene, look, team) : createMage(scene, look, team)));
  m.reset();
  m.show(true);
  return m;
};
