// Everything the parts of the running game share. One place to look, and one place to change it from.
import { createWorld } from '../rules/sim.js';

export const game = {
  state: 'title', // title, travel, fight, paused or between
  world: createWorld(),
  me: null, // the player's mage
  foes: [],
  brains: {}, // by mage id
  models: new Map(), // by mage id
  time: 0, // seconds of play, for anything that sways or pulses

  // The fight in progress
  introT: 0, // seconds before anyone may act
  endT: 0, // seconds the last blow is held for
  slow: 1, // 1 is full speed
  hitch: 0, // a beat of slow motion after a heavy hit
  drums: false,

  // Duels
  duel: 0,
  boons: [],
  losses: 0,
  runTime: 0,

  run: null, // the endless run in progress; null in a duel
  tutorial: false,
  lesson: null,

  autopilot: null, // a brain flying for the player, when testing
  piloted: false, // true once that has happened: such a run earns nothing
};

// Where the player is looking and what they have in their sights.
export const aim = {
  yaw: 0,
  pitch: 0,
  lockFoe: null, // the rival the view follows, or null to look freely
  attacker: null, // whoever last struck or shot at you
  attackedAt: -99, // and when, by the world's clock
  onTarget: false,
  inReach: false, // close enough to strike
};

// What is happening to the camera.
export const lens = {
  cut: true, // jump to the next view instead of gliding there
  opening: 0,
  zoom: 1,
  shake: 0,
  kick: 0, // thrown back by a sudden burst of speed
  roll: 0,
  lean: 0,
  tilt: 0,
  swing: 0, // out to the side, to show your own beam
  brawl: 0, // 0 to 1: how much of a blade fight this is
  meleeT: 0,
  at: { x: 0, y: 0, z: 0 }, // where the camera stands before anything shakes it
};

// Remembers who is going for you, so that locking on can find them.
export function struckBy(id) {
  if (!game.foes.some((f) => f.id === id)) return;
  aim.attacker = id;
  aim.attackedAt = game.world.time;
}
