// Turns what the rules say happened into what the player sees, hears and feels.
import { SPELLS } from '../rules/sim.js';
import { play } from '../shell/audio.js';
import { hud } from '../ui/hud.js';
import { TEAM } from '../world/look.js';
import { stir } from './air.js';
import { bump, jar, pan, trail } from './camera.js';
import { fwd, right } from './input.js';
import { birds, forest, fx } from './scenery.js';
import { game, lens } from './state.js';
import { V } from './vectors.js';
import { G, calm, camera } from './view.js';

const tmp = V(); // scratch space

const say = (e, text, cls = 'word') => hud.number(tmp.set(e.x, e.y + 3, e.z), text, cls);
const from = V();
const bearing = (e) =>
  Math.atan2(e.dx * right.x + e.dz * right.z, (e.dx * fwd.x + e.dz * fwd.z) / Math.max(0.2, Math.hypot(fwd.x, fwd.z)));

export function handle(e) {
  stir(e);
  forest.event(e);
  if (e.root !== undefined) {
    const t = forest.root(e.root);
    if (t.hard) e.stone = true;
    fx.wreck(e, t, forest.crown(e.root, from), forest.leaves(e.root));
    play(e.type === 'fell' ? (e.stone ? 'shatter' : 'crack') : e.stone ? 'chipstone' : 'chop', pan(e));
    if (e.type === 'fell') {
      bump(Math.max(0, 0.5 - Math.hypot(e.x - game.me.x, e.z - game.me.z) / 80));
      birds.scare(e.x, e.y + 10, e.z, 45);
    }
    return;
  }
  const model = game.models.get(e.id),
    mine = e.id === game.me.id;
  fx.event(e, model, camera.position);
  if (e.type === 'hurt' && e.kind === 'burn') {
    if (!mine) hud.number(tmp.set(e.x, e.y + 1.2, e.z), '1', 'burn');
  } else if (e.type === 'hurt') {
    const heavy = e.amount > 11 || e.kind === 'beam';
    model.hit(heavy, from.set(e.dx, e.dy, e.dz));
    if (e.by === game.me.id && !mine) {
      hud.hit(heavy ? 'heavy' : 'plain');
      hud.jolt(game.foes.findIndex((f) => f.id === e.id));
      play('tick', pan(e), game.me);
    }
    if (mine) {
      hud.from(bearing(e));
      hud.jolt(-1);
      jar(e, heavy ? 0.9 : 0.4);
    }
    if (!mine) hud.number(tmp.set(e.x, e.y + 1.6, e.z), Math.max(1, Math.round(e.amount)), heavy ? 'big' : '');
    play('hurt', pan(e));
    if (heavy) bump(mine ? 0.45 : 0.25);
    if (mine) {
      G.hurt.value = 1;
      bump(0.22);
    }
  } else if (e.type === 'cast') {
    model.recoil(true);
    play(e.spell, pan(e));
    if (e.spell === 'beam') {
      G.tint.value.set(TEAM[model.team].glow);
      G.flash.value = calm.matches ? 0.25 : 0.85;
      bump(0.8);
    }
    if (e.spell === 'lightning' || e.spell === 'burst') bump(0.35);
    if (SPELLS[e.spell].runes.length === 3) bump(mine ? 0.5 : 0.25);
  } else if (e.type === 'windup') {
    if (e.spell === 'beam') {
      G.tint.value.set(TEAM[model.team].glow);
      play('gather', pan(e));
    }
    if (e.spell === 'lightning') play('charge', pan(e));
  } else if (e.type === 'bolt') {
    model.recoil(false);
    play('bolt', pan(e));
    if (mine) bump(0.12);
  } else if (e.type === 'dash') {
    play('dash', pan(e));
    if (mine) {
      lens.kick = 1;
      bump(0.25);
    }
  } else if (e.type === 'rune') {
    if (mine) play('rune', 0, e);
  } else if (e.type === 'nomana') {
    if (mine) {
      hud.noMana();
      say(e.x === undefined ? game.me : e, 'Not enough mana');
      play('nomana');
    }
  } else if (e.type === 'ward') {
    model.raise();
    play('ward', pan(e));
    if (mine) bump(0.12);
  } else if (e.type === 'reflect' || e.type === 'block') {
    const big = !['bolt', 'hail', 'beam'].includes(e.kind);
    model.ward(from.set(e.dx, e.dy, e.dz), big ? 1 : 0.45);
    play('block', pan(e), e);
    if (e.type === 'reflect' && big) play('reflect', pan(e));
    if (mine) {
      hud.from(bearing(e), true);
      jar(e, big ? 0.7 : 0.25);
      bump(big ? 0.4 : 0.18);
    } else if (e.by === game.me.id) hud.hit('ward');
    if (e.kind !== 'beam')
      if (!mine || e.type === 'reflect')
        hud.number(tmp.set(e.x, e.y + 2, e.z), e.type === 'reflect' ? 'Returned' : 'Blocked', 'word');
  } else if (e.type === 'slash') {
    play('slash', pan(e), e);
    if (mine) lens.kick = Math.max(lens.kick, e.n === 2 ? 0.5 : 0.25);
  } else if (e.type === 'strikehit') {
    if (mine || e.by === game.me.id) lens.meleeT = 0.9;
    play('strikehit', pan(e), e);
    bump(e.last ? 0.6 : 0.35);
    // Finishers land with a beat of slow motion.
    if (e.last && (e.by === game.me.id || mine) && !calm.matches) game.hitch = 0.13;
  } else if (e.type === 'combo') {
    say(e, e.name, e.by === game.me.id ? 'combo' : 'word');
    play('combo', pan(e));
    if (e.by === game.me.id && e.name === 'Shatter' && !calm.matches) game.hitch = 0.1;
  } else if (e.type === 'graze') {
    if (mine) {
      say(e, '+8 mana', 'mana');
      play('graze');
    }
  } else if (e.type === 'perfect') {
    say(e, 'Perfect ward', mine ? 'combo' : 'word');
    play('perfect', pan(e));
    bump(0.3);
  } else if (e.type === 'wardbreak') {
    say(e, 'Ward broken', 'combo');
    play('wardbreak', pan(e));
    bump(0.6);
  } else if (e.type === 'fling') {
    play('fling', pan(e));
    model.hit(true, from.set(-e.dx, -e.dy, -e.dz));
    if (mine) {
      hud.callout('Thrown back', 'The storm lets nobody through.');
      lens.kick = 1;
      bump(0.9);
      G.flash.value = calm.matches ? 0 : 0.35;
      G.tint.value.set('#cfd6ff');
    }
  } else if (e.type === 'land') {
    model.land(e.hard);
    fx.touchdown(e, e.wet);
    play(e.wet ? 'splash' : 'touchdown', pan(e));
    if (mine) bump(Math.min(0.5, e.hard / 90));
  } else if (e.type === 'surge') {
    play('surge', pan(e));
    if (mine) {
      lens.kick = 1;
      bump(0.5);
      G.tint.value.set(TEAM[0].glow);
      G.flash.value = 0.3;
    } else say(e, 'Surging');
  } else if (e.type === 'blast') {
    const d = tmp.set(e.x, e.y, e.z).distanceTo(camera.position);
    bump(Math.max(0.15, 0.8 - d / 70));
    play('blast', pan(e));
  } else if (e.type === 'blink') {
    play('blink', pan(e));
    if (mine) {
      trail(e.x - e.from.x, e.y - e.from.y, e.z - e.from.z);
    }
  } else if (e.type === 'roll') {
    play('roll', pan(e));
    if (mine) lens.lean = Math.sign(e.dx * right.x + e.dz * right.z) || 0;
  } else if (e.type === 'death') {
    play('death', pan(e));
    bump(0.7);
  } else if (e.type === 'rout') {
    play('rout');
    hud.callout('The commander has fallen', 'Their troops falter. Press on.');
  } else play(e.type, pan(e));
}
