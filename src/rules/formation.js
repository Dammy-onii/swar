// How a group fights as one. With a commander about, they look at what you are doing, give an order to suit it, and the
// rest carry it out. Without one the group still takes turns: a few go for you while the others stand off high up and watch.
import { random } from './sim.js';

// time: how long an order stands. warn: how long the line takes aim before it fires.
export const CALLS = {
  press: { time: 6.5 }, // a few go in while the line holds
  volley: { time: 3.2, warn: 1 }, // the whole line fires together
  pincer: { time: 6.5 }, // two swing wide and come in from the sides
  charge: { time: 5 }, // you are nearly done for: everyone in
  hold: { time: 3.5 }, // your ward is up, so nobody wastes a shot on it
  guard: { time: 5 }, // you are too close to the commander, or have hurt them
  search: { time: 30 }, // they have lost you, and spread out round where you were last seen
  shell: { time: 3.6 }, // you have stayed put too long, so the guns are turned on you
};
const WATCH = { r: 46, up: 17 }; // how far off, and how much higher, a watcher keeps
const flat = (x, z) => Math.hypot(x, z) || 1;

// The order that best answers what the player is doing. `s` is what the group knows: see `scene` in endless.js.
export function choose(s, { troops, near, hurt, last }) {
  if (s.hidden > 0.9) return s.hidden > 7 && s.guns && last !== 'shell' ? 'shell' : 'search';
  if ((near < 17 || hurt) && last !== 'guard') return 'guard';
  if (s.ward && last !== 'hold') return 'hold';
  if (s.hp < 0.35) return 'charge';
  if (last === 'hold') return 'volley'; // the ward is gone: now
  if (s.still > 3 && s.guns && last !== 'shell') return 'shell';
  if (troops > 2 && last !== 'pincer' && last !== 'volley') return 'pincer';
  return last === 'volley' || !troops ? 'press' : 'volley';
}

// `wits` runs from 0 to 1: how often a commander finds the right order, and how soon.
export function createFormation({ attackers, wits = 1 }) {
  let call = null,
    age = 0,
    turn = 0, // without a commander: seconds until others take over
    spin = 0,
    dir = null, // from the player out to the leader, turning slowly so the line doesn't spin
    sent = []; // who is out of the line just now
  const fewest = (brains) => (a, b) =>
    (a.kind === 'warden') - (b.kind === 'warden') || (brains[a.id].turns ?? 0) - (brains[b.id].turns ?? 0);
  const weak = (f) => wits > 0.3 && f.hp < f.maxHp * 0.3;
  const pickOut = (from, n, brains) => {
    sent = [...from].sort((a, b) => weak(a) - weak(b) || fewest(brains)(a, b)).slice(0, n);
    for (const f of sent) brains[f.id].turns = (brains[f.id].turns ?? 0) + 1;
  };
  const order = (f, s, brain, role, post, hush, volley = false) =>
    Object.assign(brain, {
      role,
      post,
      volley,
      // Nobody just waits to be cut down.
      hush: hush && Math.hypot(f.x - s.at.x, f.y - s.at.y, f.z - s.at.z) > 13,
    });
  // High up, well away, and drifting round: they have a good view and do not shoot.
  const perch = (s, i, n, floorAt) => {
    const a = spin * 0.14 + (i / Math.max(1, n)) * Math.PI * 2,
      r = WATCH.r + (i % 2) * 7,
      x = s.at.x + Math.cos(a) * r,
      z = s.at.z + Math.sin(a) * r;
    return { x, y: Math.min(82, Math.max(floorAt(x, z) + 14, s.at.y + WATCH.up)), z, low: false };
  };
  const flank = (s, side) => ({
    x: s.at.x - dir.z * side * 30,
    y: s.at.y + 4,
    z: s.at.z + dir.x * side * 30,
    low: s.low,
  });
  // Spread round where you were last seen, in a ring that widens the longer it takes, and low enough to look under things.
  const sweepAt = (s, i, n, floorAt) => {
    const a = spin * 0.45 + (i / n) * Math.PI * 2,
      r = (6 + Math.min(26, s.hidden * 2.2)) * (i % 2 ? 0.55 : 1),
      x = s.at.x + Math.cos(a) * r,
      z = s.at.z + Math.sin(a) * r;
    return { x, y: s.low ? floorAt(x, z) - 5 : s.at.y + Math.sin(a * 2) * 6, z, low: s.low };
  };

  function pack(s, up, brains, floorAt, dt) {
    turn -= dt;
    sent = sent.filter((f) => f.alive && up.includes(f));
    if (turn <= 0 || !sent.length || (sent.length < up.length && sent.some(weak) && turn < 3)) {
      turn = 6.5 - 2 * wits;
      age = 0;
      pickOut(up, attackers, brains);
    }
    age += dt;
    const idle = up.filter((f) => !sent.includes(f));
    for (const [i, f] of up.entries()) {
      const b = brains[f.id],
        n = sent.indexOf(f);
      if (s.hidden > 0.9) order(f, s, b, 'search', sweepAt(s, i, up.length, floorAt), true);
      // Once they know what they are doing, a second attacker comes at you from the other side.
      else if (n === 1 && wits > 0.25 && age < 2.4) order(f, s, b, 'flank', flank(s, -1), true);
      else if (n >= 0) order(f, s, b, 'press', null, false);
      else if (b.crawler) order(f, s, b, 'watch', { ...flank(s, i % 2 ? 1 : -1), low: true }, true);
      else order(f, s, b, 'watch', perch(s, idle.indexOf(f), idle.length, floorAt), true);
    }
  }

  return {
    // Gives every brain its part. Returns the name of an order the moment it is given, `null` between orders,
    // and false when nobody is there to give any.
    step(s, up, brains, floorAt, w, dt) {
      const leader = up.find((f) => f.aura);
      const face = leader ?? up[0];
      spin += dt;
      if (!face) return false;

      // Which way the line faces. Near the storm it works round to the open side.
      const lx = face.x - s.at.x,
        lz = face.z - s.at.z,
        out = Math.hypot(s.at.x, s.at.z),
        pull = Math.max(0, (out - w.radius + 160) / 60);
      let x = lx / flat(lx, lz) - (s.at.x / flat(s.at.x, s.at.z)) * pull,
        z = lz / flat(lx, lz) - (s.at.z / flat(s.at.x, s.at.z)) * pull;
      if (dir) {
        const k = 1 - Math.exp(-0.9 * dt);
        x = dir.x + (x - dir.x) * k;
        z = dir.z + (z - dir.z) * k;
      }
      const l = flat(x, z);
      dir = { x: x / l, z: z / l };
      if (!leader) {
        call = null;
        pack(s, up, brains, floorAt, dt);
        return false;
      }

      const rest = up.filter((f) => f !== leader),
        near = Math.hypot(leader.x - s.at.x, leader.y - s.at.y, leader.z - s.at.z),
        hurt = leader.hp < leader.maxHp * 0.35;
      age += dt;
      // Some things will not wait for the last order to run out, though a green commander is slower to see them.
      const lag = 1.7 - 1.2 * wits,
        sharp = brains[leader.id].sharp ?? true;
      const urgent =
        age > lag &&
        ((s.hidden > 0.9 && call !== 'search' && call !== 'shell') ||
          (s.hidden === 0 && call === 'search') ||
          (sharp && s.ward && ['volley', 'press', 'charge'].includes(call)) ||
          (sharp && call === 'hold' && !s.ward) ||
          (sharp && s.hp < 0.35 && ['press', 'pincer'].includes(call)));
      const fresh = !call || age > CALLS[call].time || urgent || (call === 'search' && s.hidden > 7 && age > 7);
      if (fresh) {
        const wise = random(w) < 0.45 + 0.55 * wits;
        brains[leader.id].sharp = wise;
        const best = choose(s, { troops: rest.length, near, hurt, last: call });
        call = wise || best === 'search' ? best : call === 'press' && rest.length ? 'volley' : 'press';
        age = 0;
        const going = {
          press: Math.max(1, attackers - 1),
          pincer: 2,
          charge: attackers + 1,
          guard: Math.max(1, attackers - 1),
          shell: 1,
        };
        pickOut(
          rest.filter((f) => f.kind !== 'oracle' && !(call === 'guard' && f.kind === 'warden')),
          going[call] ?? 0,
          brains,
        );
      }

      const off = { charge: 27, hold: 46, guard: 50 }[call] ?? 40;
      // ahead: towards the player from the leader. side: along the line.
      const place = (ahead, side, rise = 0, foot = s.low) => {
        const px = s.at.x + dir.x * (off - ahead) - dir.z * side,
          pz = s.at.z + dir.z * (off - ahead) + dir.x * side;
        return {
          x: px,
          y: foot ? floorAt(px, pz) - 8 : Math.min(82, Math.max(floorAt(px, pz), s.at.y + 5 + rise)),
          z: pz,
          low: foot,
        };
      };
      const firing = call === 'volley' && age > CALLS.volley.warn;
      const quiet = call === 'hold' || call === 'search' || (call === 'volley' && !firing);
      order(leader, s, brains[leader.id], 'lead', place(0, 0, 0, false), quiet, firing);
      const held = { guard: 0, back: 0, line: 0 };
      const nth = (role, step) => {
        const i = held[role]++;
        return (i % 2 ? -1 : 1) * (Math.floor(i / 2) + 1) * step;
      };
      const spare = rest.filter((f) => !sent.includes(f) && f.kind !== 'warden' && f.kind !== 'oracle' && !f.foot),
        eyes = spare.slice(0, Math.floor((spare.length + 1) / 3));
      for (const [i, f] of rest.entries()) {
        const b = brains[f.id],
          n = sent.indexOf(f);
        if (call === 'search') order(f, s, b, 'search', sweepAt(s, i, rest.length, floorAt), true);
        else if (n >= 0 && call === 'pincer' && age < 2.6) order(f, s, b, 'flank', flank(s, n ? -1 : 1), true);
        else if (n >= 0) order(f, s, b, 'press', null, false);
        else if (call === 'guard') order(f, s, b, 'guard', place(9 + (i % 2) * 4, nth('guard', 5)), false);
        else if (f.kind === 'warden') order(f, s, b, 'guard', place(11, nth('guard', 5)), true, firing);
        else if (f.kind === 'oracle')
          order(f, s, b, 'back', place(-9, nth('back', 8), 7, false), quiet || age % 3 > 1.4, firing);
        else if (eyes.includes(f)) order(f, s, b, 'watch', perch(s, eyes.indexOf(f), eyes.length, floorAt), true);
        else {
          const side = nth('line', 9);
          order(f, s, b, 'line', place(3 + Math.abs(side) * 0.3, side, held.line % 2 ? 2 : -2), true, firing);
        }
      }
      return fresh ? call : null;
    },
  };
}
