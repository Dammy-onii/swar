// For someone new: watches the first fights and, when they seem not to know something, says it. Each thing is said
// until it has been done, and never again after that, in this run or any later one.
import { SPELLS, spellCost } from '../rules/sim.js';
import { flag } from '../shell/settings.js';
import { KEYS } from '../ui/hud.js';
import { aim, game } from './state.js';

const key = (...k) => k.map((x) => `<kbd>${x}</kbd>`).join('');
const near = () =>
  Math.min(
    ...game.foes.filter((f) => f.alive).map((f) => Math.hypot(f.x - game.me.x, f.y - game.me.y, f.z - game.me.z)),
  );
const first = () => game.me.book[0];

// wait: seconds of fighting without having done it before it is mentioned. when: whether it would help just now.
const THINGS = [
  {
    id: 'move',
    wait: 4,
    say: () => `<b>${key('W', 'A', 'S', 'D')} to fly</b><span>${key('Shift')} up, ${key('C')} down</span>`,
    did: (me) => Math.hypot(me.vx, me.vy, me.vz) > 12,
  },
  {
    id: 'lock',
    wait: 7,
    when: () => !aim.lockFoe && !aim.onTarget,
    say: () => `<b>${key('T')} turns you to an enemy and keeps them in view</b>`,
    did: () => !!aim.lockFoe,
  },
  {
    id: 'shoot',
    wait: 10,
    when: () => near() < 90,
    say: () => `<b>Hold ${key('Left click')} to fire</b><span>The ring turns green when you will hit</span>`,
    did: (me, events) => events.some((e) => e.type === 'hurt' && e.by === me.id),
  },
  {
    id: 'ward',
    wait: 0,
    when: (me) => me.hp < me.maxHp * 0.6 && me.wardCd <= 0,
    say: () => `<b>${key('Right click')} raises your ward</b><span>It sends their shots back</span>`,
    did: (me) => me.warding,
  },
  {
    id: 'spell',
    wait: 18,
    when: (me) => me.mana >= spellCost(me, first()) && near() < 70,
    say: () =>
      `<b>${key(...SPELLS[first()].runes.map((r) => KEYS[r]))} then click</b><span>casts ${SPELLS[first()].name}</span>`,
    did: (me, events) => events.some((e) => (e.type === 'cast' || e.type === 'trick') && e.id === me.id),
  },
  {
    id: 'strike',
    wait: 24,
    when: () => near() < 17,
    say: () => `<b>${key('F')} strikes with your blade</b><span>It jumps to anyone within 18 m</span>`,
    did: (me) => !!me.strike,
  },
  {
    id: 'dash',
    wait: 30,
    when: (me) => me.hp < me.maxHp * 0.8,
    say: () => `<b>${key('Space')} dashes out of trouble</b><span>Keep holding for more speed</span>`,
    did: (me) => me.dashT > 0,
  },
];
const known = new Set(THINGS.filter((t) => flag.get(`knows.${t.id}`)).map((t) => t.id));
let fought = 0;

// Called with every step of the rules, before its events are cleared.
export function learn(dt) {
  if (game.lesson || game.piloted || known.size === THINGS.length) return;
  fought += dt;
  for (const t of THINGS)
    if (!known.has(t.id) && t.did(game.me, game.world.events)) {
      known.add(t.id);
      flag.set(`knows.${t.id}`);
    }
}
export function advice() {
  if (game.piloted) return null;
  const foes = game.foes.some((f) => f.alive);
  const t = THINGS.find(
    (x) => !known.has(x.id) && fought > x.wait && (foes || x.id === 'move') && (!x.when || x.when(game.me)),
  );
  return t ? { id: t.id, html: t.say() } : null;
}
