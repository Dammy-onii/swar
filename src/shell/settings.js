// What the player has chosen, and what they have done. Kept in the browser; everything still works where nothing can be kept.
import { freshTally } from '../rules/deeds.js';
const read = (key, or) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? or;
  } catch {
    return or;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode */
  }
};
const USUAL = {
  master: 0.8,
  effects: 1,
  music: 1,
  look: 1,
  invert: false,
  quality: 'auto',
  character: 'player',
  shake: 1,
  tips: true,
  spells: true,
  cues: true,
};
export const settings = { ...USUAL, ...read('swar.settings', {}) };
const watchers = [];
export const onSetting = (f) => {
  watchers.push(f);
  f();
};
export function setSetting(key, value) {
  settings[key] = value;
  write('swar.settings', settings);
  for (const f of watchers) f(key);
}
export function usualSettings() {
  Object.assign(settings, USUAL);
  write('swar.settings', settings);
  for (const f of watchers) f();
}

const EMPTY = { table: [], runs: 0, kills: 0, streak: 0, commanders: 0 };
export const records = { ...EMPTY, ...read('swar.endless', {}) };
export const saveRecords = () => write('swar.endless', records);
export const tally = freshTally(read('swar.deeds', {}));
export const saveTally = () => write('swar.deeds', tally);
export const flag = { get: (k) => !!read(`swar.${k}`, false), set: (k) => write(`swar.${k}`, 1) };
export const duelBest = { get: () => Number(read('swar.sky.best', 0)) || 0, set: (v) => write('swar.sky.best', v) };
export function forgetAll() {
  try {
    for (const k of Object.keys(localStorage))
      if (/^swar\.(endless|trained|lesson|sky\.best|deeds|knows\..+)$/.test(k)) localStorage.removeItem(k);
  } catch {
    /* nothing was kept */
  }
  Object.assign(records, EMPTY, { table: [] });
  Object.assign(tally, freshTally());
}
