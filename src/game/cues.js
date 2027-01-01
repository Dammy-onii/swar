// Says, at the moment it matters, which move is open to you: the finisher, the lit blade, and sending a shot back.
import { LIGHT } from '../rules/weapons.js';
import { settings } from '../shell/settings.js';
import { hud } from '../ui/hud.js';
import { advice } from './coach.js';
import { aim, game } from './state.js';

const LIT = {
  fire: 'Fire blade: sets them burning',
  frost: 'Frost blade: freezes them',
  storm: 'Storm blade: fills your mana',
};
let now = null,
  stay = 0;

// Is anything worth sending back about to reach you? Small shots count only if there is nothing bigger.
function incoming(me) {
  let found = false;
  for (const s of game.world.shots) {
    if (s.team === me.team || s.held || s.orbit || s.r > 4) continue;
    const x = me.x - s.x,
      y = me.y - s.y,
      z = me.z - s.z,
      v = Math.hypot(s.vx, s.vy, s.vz) || 1,
      along = (x * s.vx + y * s.vy + z * s.vz) / v,
      t = along / v;
    if (t < 0.02 || t > 0.5 || Math.hypot(x, y, z) ** 2 - along ** 2 > 6) continue;
    if (!LIGHT.has(s.type) || t < 0.3) found = true;
  }
  return found;
}

function best(me) {
  const swing = me.strike?.n ?? (me.chainT > 0 ? me.chain - 1 : -1);
  if (swing === 1)
    return {
      id: 'star',
      html: '<b><kbd>F</kbd> once more</b><span><kbd>Shift</kbd> held: Rising Star</span><span><kbd>C</kbd> held: Falling Star</span>',
    };
  if (me.runes.length === 1 && aim.inReach && !me.strike)
    return { id: me.runes[0], html: `<b><kbd>F</kbd> ${LIT[me.runes[0]]}</b>` };
  if (me.wardCd <= 0 && me.wardT <= 0 && incoming(me))
    return { id: 'ward', html: '<b><kbd>Right click</kbd> now to send it back</b>' };
  return null;
}

// A piece of advice stays up long enough to read, then leaves you alone for a while before it comes again.
const SHOWN = 7,
  QUIET = 20;
let tipT = 0,
  last = null;
function tip(dt) {
  const t = tipT > -0.01 ? advice() : null;
  if (!t) {
    if (tipT < 0) tipT = Math.min(0, tipT + dt);
    return null;
  }
  if (t.id !== last) tipT = 0;
  last = t.id;
  tipT = tipT + dt > SHOWN ? -QUIET : Math.max(0, tipT) + dt;
  return t;
}

export function cues(dt) {
  const { me } = game;
  stay -= dt;
  const next = settings.cues && me.alive && !game.lesson && game.introT <= 0 ? (best(me) ?? tip(dt)) : null;
  if (!next && stay > 0 && now === 'ward' && me.wardT <= 0) return; // long enough to be read
  if (next) stay = 0.5;
  if ((next?.id ?? null) === now) return;
  now = next?.id ?? null;
  hud.cue(next?.html ?? null);
}
