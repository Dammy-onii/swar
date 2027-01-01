// Endless mode. A level is worked out from its number and the run's seed alone, so there is always a next one.
// No drawing in here: main.js shows it, and the tests play it without a screen.
import { RADIUS, SKY, addMage, callShells, hides, openFire, random } from './sim.js';
import { createBrain } from './ai.js';
import { createFormation } from './formation.js';
import { groundAt } from './terrain.js';

export const LANDS = ['forest', 'mesa', 'peaks', 'lakes', 'ash'];
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const LAND_FROM = 3; // open sky before this; from here the season turns every level and the land every second one
export const COMMANDER_FROM = 5;
const NAMES = {
  sky: ['The Burning Sky', 'The Broken Line', 'Smoke Over Hallow'],
  forest: ['Mosswater Front', 'The Splintered Wood', 'Hollow Oak Redoubt'],
  mesa: ['The Red Steps', 'Fort Sunbreak', 'The Long Siege'],
  peaks: ['The White Teeth', 'The Fall of Coldhorn', 'Widow Pass'],
  lakes: ['The Drowned Trenches', 'Reedmere Crossing', 'The Last Bridge'],
  ash: ['The Cinder Front', 'Siege of Emberfall', 'The Black Shore'],
};

const mix = (...n) => {
  let h = 2166136261;
  for (const v of n) {
    h = Math.imul(h ^ (v | 0), 16777619);
    h ^= h >>> 13;
    h = Math.imul(h, 1540483477);
    h ^= h >>> 15;
  }
  return h >>> 0;
};
const pickFrom = (g, list) => list[Math.floor(random(g) * list.length)];
const lerp = (a, b, k) => a + (b - a) * k;

// Who you meet. `cost` is what one takes from a level's budget. Numbers in pairs run from a gentle version to a fierce one.
export const KINDS = {
  shade: {
    name: 'Shade',
    about: 'Light, quick, and gone in a few hits. They come in numbers.',
    look: 'shade',
    from: 1,
    cost: 1,
    weight: 5,
    points: 100,
    hp: 34,
    size: 0.95,
    mods: { speed: [0.5, 0.95] },
    skill: {
      react: [0.8, 0.35],
      dodge: [0.05, 0.4],
      aim: [0.12, 0.05],
      pause: [7, 3],
      fire: [0.25, 0.55],
      range: 22,
      rush: 0.15,
      lands: true,
      melee: [0, 0.25],
    },
    spells: [
      [1, []],
      [7, ['seekers']],
    ],
  },
  stalker: {
    name: 'Stalker',
    about: 'A beast that hunts on foot. It runs you down, leaps at anything within 18 m, and never leaves the ground.',
    look: 'stalker',
    from: 5,
    cost: 1.5,
    weight: 3,
    points: 150,
    hp: 58,
    size: 1.15,
    foot: true,
    mods: { speed: [0.85, 1.25] },
    skill: {
      react: [0.8, 0.35],
      dodge: [0.1, 0.45],
      aim: [0.13, 0.07],
      pause: 9,
      fire: [0.2, 0.4],
      range: 5,
      rush: 0.6,
      melee: [0.45, 0.85],
      crawler: true,
    },
    spells: [[1, []]],
  },
  warden: {
    name: 'Bulwark',
    about: 'Far more health than anything else, and a maul. Keep your distance or break it with spells.',
    look: 'warden',
    from: 3,
    cost: 2.5,
    weight: 2,
    points: 250,
    hp: 135,
    size: 1.45,
    mods: { speed: [0.45, 0.72], strike: 1.2 },
    skill: {
      react: [0.8, 0.4],
      dodge: [0.05, 0.25],
      aim: [0.12, 0.06],
      pause: [5, 2.6],
      fire: [0.2, 0.4],
      range: 12,
      rush: 0.45,
      lands: true,
      melee: [0.35, 0.7],
    },
    spells: [
      [1, ['burst']],
      [9, ['burst', 'nova']],
    ],
  },
  oracle: {
    name: 'Oracle',
    about: 'More mana than you have, and it spends all of it. Get close, or put something between you.',
    look: 'oracle',
    from: 4,
    cost: 2.5,
    weight: 2,
    points: 250,
    hp: 72,
    size: 1.1,
    mods: { speed: [0.45, 0.8], maxMana: 220, regen: 2.4 },
    skill: {
      react: [0.7, 0.35],
      dodge: [0.15, 0.5],
      aim: [0.1, 0.05],
      pause: [4, 1.6],
      fire: [0.12, 0.25],
      range: 40,
      rush: 0,
      melee: 0,
    },
    spells: [
      [1, ['seekers', 'lance']],
      [7, ['seekers', 'lance', 'blizzard', 'lightning']],
      [12, ['lance', 'blizzard', 'lightning', 'thunder', 'volley', 'swarm']],
    ],
  },
  duelist: {
    name: 'Duelist',
    about: 'A full mage with the same tricks as you.',
    looks: ['cinder', 'rime', 'volt'],
    from: 6,
    cost: 3,
    weight: 1.6,
    points: 350,
    hp: 105,
    size: 1,
    mods: { speed: [0.6, 1] },
    skill: {
      react: [0.45, 0.28],
      dodge: [0.3, 0.6],
      aim: [0.085, 0.045],
      pause: [3.2, 1.5],
      fire: [0.35, 0.55],
      range: 24,
      rush: 0.2,
      melee: [0.2, 0.45],
      lands: true,
    },
    spells: [
      [1, ['seekers', 'burst']],
      [10, ['seekers', 'lance', 'lightning', 'blink', 'beam']],
    ],
  },
  commander: {
    name: 'Commander',
    about:
      'It watches what you do and orders the others about. Everyone near it takes a third less damage. Bring it down and the rest falter.',
    look: 'marshal',
    from: COMMANDER_FROM,
    cost: 0,
    weight: 0,
    points: 1000,
    hp: [105, 260],
    size: 1.2,
    aura: 45,
    mods: { speed: [0.55, 0.9], maxMana: 170, regen: 1.5 },
    skill: {
      react: [0.5, 0.28],
      dodge: [0.25, 0.55],
      aim: [0.085, 0.045],
      pause: [3.4, 1.6],
      fire: [0.3, 0.5],
      range: 30,
      rush: 0.1,
      melee: [0.25, 0.45],
      surge: true,
    },
    spells: [
      [1, ['seekers', 'lance', 'burst']],
      [10, ['beam', 'lance', 'lightning', 'nova', 'swarm', 'blink']],
      [18, ['beam', 'meteor', 'lightning', 'thunder', 'maelstrom', 'swarm', 'blink']],
    ],
  },
};
const RIGS = new Set(['cinder', 'rime', 'volt', 'marshal']); // full mages are costly to draw, so only so many share the sky
const RIGS_MOST = 2;
const RADIUS_MOST = 480;

// Every land comes up once before any comes up again, in an order the seed decides. Later rounds slip open sky back in.
function placeOf(stage, seed) {
  if (stage === 0) return 'forest';
  let before = 'forest',
    from = 1,
    round = 0;
  for (;;) {
    const g = { seed: mix(seed, 91, round) },
      bag = round ? ['sky', ...LANDS] : LANDS.slice(1),
      order = [];
    while (bag.length) order.push(bag.splice(Math.floor(random(g) * bag.length), 1)[0]);
    if (order[0] === before) order.push(order.shift());
    if (stage < from + order.length) return order[stage - from];
    from += order.length;
    before = order.at(-1);
    round++;
  }
}

export function levelPlan(n, seed) {
  const g = { seed: mix(seed, n) },
    stage = Math.floor((n - LAND_FROM) / 2),
    place = n < LAND_FROM ? 'sky' : placeOf(stage, seed);
  const landSeed = n < LAND_FROM ? 0 : mix(seed, 7, stage) % 9973,
    fierce = 1 - Math.exp(-(n - 1) / 11);
  let budget = Math.min(24, 2 + (n - 1) * 1.1);
  const queue = [];
  const commanders =
    n < COMMANDER_FROM ? 0 : n % 5 === 0 ? Math.min(4, 1 + Math.floor(n / 20)) : n > 10 && random(g) < 0.3 ? 1 : 0;
  if (commanders) budget = Math.max(2, budget - 2.5 * commanders);
  while (budget >= 1) {
    const open = Object.entries(KINDS).filter(
        ([, k]) => k.weight && n >= k.from && k.cost <= budget && !(k.foot && place === 'sky'),
      ),
      total = open.reduce((s, [, k]) => s + k.weight, 0);
    let at = random(g) * total;
    const [id, k] = open.find(([, o]) => (at -= o.weight) <= 0) ?? open[0];
    queue.push(id);
    budget -= k.cost;
  }
  // Whoever is new this level turns up in it, and the commander arrives once their troops are in the air.
  const fresh = Object.keys(KINDS).find((id) => KINDS[id].weight && KINDS[id].from === n);
  if (fresh && !queue.includes(fresh)) queue[queue.length - 1] = fresh;
  for (let i = 0; i < commanders; i++) queue.splice(Math.min(queue.length, 1 + i * 3), 0, 'commander');
  return {
    n,
    seed,
    place,
    landSeed,
    season: place === 'sky' ? 'summer' : SEASONS[(n - LAND_FROM) % 4],
    name: NAMES[place][mix(seed, stage, 3) % 3],
    gale: n > 5 && random(g) < 0.3 ? 2.2 : 1,
    queue,
    total: queue.length,
    radius: Math.min(RADIUS_MOST, RADIUS + 15 * (n - 1)), // more of them, more room: the storm stands further out
    commanders,
    guns: n < LAND_FROM ? 0 : lerp(11, 5, fierce), // seconds between shells; none until there is a front to shell
    most: Math.min(8, 1 + Math.floor((n + 1) / 3)), // in the air at once
    attackers: Math.min(3, 1 + Math.floor((n + 1) / 6)), // going for you at once; the rest watch, hold the line or move round you
    health: 1 + 0.07 * (n - 1),
    damage: 0.3 + 0.5 * (1 - Math.exp(-(n - 1) / 13)) + Math.max(0, n - 25) * 0.012,
    fierce,
  };
}

export function recruit(plan, id, g, taken = new Set()) {
  const k = KINDS[id],
    of = (v) => (Array.isArray(v) ? lerp(v[0], v[1], plan.fierce) : v),
    all = (o) => Object.fromEntries(Object.entries(o).map(([a, v]) => [a, of(v)]));
  const look = k.looks
    ? pickFrom(g, k.looks.filter((l) => !taken.has(l)).length ? k.looks.filter((l) => !taken.has(l)) : k.looks)
    : k.look;
  const spells = k.spells.filter(([from]) => plan.n >= from).at(-1)[1],
    element = { cinder: 'fire', rime: 'frost', volt: 'storm' }[look] ?? pickFrom(g, ['fire', 'frost', 'storm']);
  return {
    kind: id,
    look,
    name: k.looks ? { cinder: 'Ember Duelist', rime: 'Frost Duelist', volt: 'Storm Duelist' }[look] : k.name,
    element,
    hp: Math.round(of(k.hp) * plan.health),
    size: k.size,
    aura: k.aura ?? 0,
    points: k.points,
    mods: { ...all(k.mods), damage: plan.damage },
    skill: {
      ...all(k.skill),
      surge: !!k.skill.surge,
      lands: !!k.skill.lands,
      crawler: !!k.skill.crawler,
      spells,
      wits: plan.fierce,
      ease: [lerp(2.5, 0.8, plan.fierce), lerp(16, 5, plan.fierce)],
    },
  };
}

// What a cleared level adds to a fighter. `most` is how many times it can be given.
const times = (key, k, limit) => (p) => {
  const was = p.mods[key] ?? 1,
    v = was * k;
  // A fighter may start out past the limit, and keeps that.
  p.mods[key] = k > 1 ? Math.max(was, Math.min(limit, v)) : Math.min(was, Math.max(limit, v));
};
export const GIFTS = [
  {
    id: 'heart',
    name: 'Second Heart',
    text: '40 more health',
    apply: (p) => {
      p.hp += 40;
    },
  },
  {
    id: 'last',
    name: 'Last Light',
    text: 'Once in every level, rise again when you fall',
    most: 2,
    apply: (p) => {
      p.mods.saves = (p.mods.saves ?? 0) + 1;
    },
  },
  { id: 'well', name: 'Deep Well', text: 'Mana returns 25% faster', most: 5, apply: times('regen', 1.25, 3) },
  { id: 'round', name: 'Heavy Rounds', text: 'Everything you do hits 8% harder', apply: times('damage', 1.08, 99) },
  {
    id: 'twin',
    name: 'Twin Barrels',
    text: 'Your weapon puts out a quarter more fire',
    most: 1,
    apply: (p) => {
      p.mods.twin = true;
    },
  },
  { id: 'step', name: 'Quick Burn', text: 'Dash comes back 20% sooner', most: 4, apply: times('dashCd', 0.8, 0.4) },
  {
    id: 'mirror',
    name: 'Long Mirror',
    text: 'Your ward lasts 30% longer',
    most: 4,
    apply: times('wardTime', 1.3, 2.8),
  },
  { id: 'power', name: 'Heavy Words', text: 'Woven spells deal 15% more damage', apply: times('power', 1.15, 99) },
  { id: 'cold', name: 'Hard Winter', text: 'Freezing lasts 30% longer', most: 3, apply: times('freeze', 1.3, 2.2) },
  { id: 'wide', name: 'Wide Sky', text: 'Bursts and storms reach 15% further', most: 5, apply: times('area', 1.15, 2) },
  {
    id: 'leech',
    name: 'Red Thread',
    text: 'Woven spells heal you for another 10% of their damage',
    most: 4,
    apply: (p) => {
      p.mods.leech = (p.mods.leech ?? 0) + 0.1;
    },
  },
  { id: 'edge', name: 'Long Edge', text: 'Your blade cuts 18% deeper', apply: times('strike', 1.18, 99) },
  {
    id: 'vessel',
    name: 'Second Vessel',
    text: 'Hold 25 more mana',
    most: 6,
    apply: (p) => {
      p.mods.maxMana = (p.mods.maxMana ?? 100) + 25;
    },
  },
  {
    id: 'ember',
    name: 'Slow Ember',
    text: 'Boosting burns a third less mana',
    most: 3,
    apply: times('boost', 0.67, 0.3),
  },
  { id: 'thrift', name: 'Few Words', text: 'Woven spells cost 12% less', most: 5, apply: times('cost', 0.88, 0.5) },
  { id: 'swift', name: 'Light Boots', text: 'Fly and run 5% faster', most: 4, apply: times('speed', 1.05, 1.35) },
];
// Every cleared level makes a fighter tougher, and adds one thing from the list above. Returns what was given, to be shown.
const GROWTH = { hp: 12, mana: 6, damage: 1.03, regen: 1.04 };
const SAME = new Set(['heart', 'vessel', 'well', 'round']); // what growing already covers
export function promote(build, taken, g) {
  const { mods } = build;
  build.hp += GROWTH.hp;
  mods.maxMana = (mods.maxMana ?? 100) + GROWTH.mana;
  times('damage', GROWTH.damage, 99)(build);
  times('regen', GROWTH.regen, 3)(build);
  const held = (id) => taken.filter((t) => t === id).length,
    gift = pickFrom(
      g,
      GIFTS.filter((b) => !SAME.has(b.id) && held(b.id) < (b.most ?? 99)),
    );
  gift.apply(build);
  taken.push(gift.id);
  return [
    { name: `+${GROWTH.hp} health`, text: `${build.hp} in all` },
    { name: `+${GROWTH.mana} mana`, text: `${mods.maxMana} in all` },
    { name: '+3% damage', text: 'on everything you do' },
    { name: `${gift.name}${held(gift.id) > 1 ? ` ×${held(gift.id)}` : ''}`, text: gift.text, gift: true },
  ];
}
export const TIPS = [
  'A red ring means a shell is about to land there. Get out of it, or lead an enemy in.',
  'The sandbag forts are the best cover there is. They still break if you hit them enough.',
  'Clouds refill your mana fast, and nobody can see you inside.',
  'Raise your ward at the last moment and shots go back harder.',
  'Press one rune, then F: your blade takes fire, frost or storm with it.',
  'F three times is a chain. Hold Shift on the third for Rising Star, or C for Falling Star.',
  'Raise your ward just before a shot lands and it goes back to whoever fired it.',
  'Hit a frozen enemy with fire, or a finisher, to shatter it.',
  'A near miss gives you mana. Roll past shots, not away from them.',
  'Fly with the wind behind you when you need to get away.',
  'With full mana, press G to surge.',
  'You can shoot, strike and cast from behind your ward. It just wears out sooner.',
  'Take the commander first. Without one, the rest lose their shape.',
  'When the commander calls for guns, move. Shells are coming down where you stand.',
  'Falling Star close to the ground cracks it under everyone near you.',
  'Stand in a bush and they lose you. Firing gives you away, and so does letting one walk into you.',
  'The ones hanging back are learning how you fight. Shoot them too.',
  'Hold a ward up on mana when there are more shots than you can count.',
];
const LEVEL_TIPS = {
  1: 'Shades fall quickly. Keep hitting and your score climbs faster.',
  2: 'Your blade hits harder than your shots. Press F within 18 m, three times in a row.',
  3: 'There is ground from here on. Hold C to land. Stand in a bush and they lose sight of you, until you fire. Keep out of the red rings, where shells land.',
};
export function noteFor(plan, tips = true) {
  const fresh = Object.values(KINDS).find((k) => k.from === plan.n && plan.n > 1);
  if (fresh && plan.n !== 3) return `<b>${fresh.name}.</b> ${fresh.about}`;
  if (!tips) return '';
  const tip = LEVEL_TIPS[plan.n] ?? TIPS[mix(plan.seed, plan.n, 8) % TIPS.length];
  return fresh ? `${tip}<br><b>${fresh.name}.</b> ${fresh.about}` : tip;
}
const LAND_NAMES = {
  sky: 'Open sky',
  forest: 'Forest',
  mesa: 'Desert',
  peaks: 'Mountains',
  lakes: 'Lakeland',
  ash: 'Volcano',
};
export const placeLine = (p) =>
  `${LAND_NAMES[p.place]}${p.place === 'sky' ? '' : `, ${p.season}`}${p.gale > 1 ? ', strong wind' : ''}${p.commanders ? (p.commanders > 1 ? `, ${p.commanders} commanders` : ', a commander') : ''}`;

// The fallen drop out of sight before they are taken away.
function sweep(w, foes, brains, removed, dt) {
  removed.length = 0;
  for (let i = foes.length - 1; i >= 0; i--)
    if (!foes[i].alive && (foes[i].fallen += dt) > 3.5) {
      const [f] = foes.splice(i, 1);
      w.mages.splice(w.mages.indexOf(f), 1);
      delete brains[f.id];
      removed.push(f);
    }
}
// Training: keeps as many shades about as the step wants, and says whether they may shoot.
export function createDrill(w, me) {
  const plan = levelPlan(1, 1),
    g = { seed: 5 },
    foes = [],
    brains = {},
    removed = [];
  let rest = 0;
  return {
    plan,
    foes,
    brains,
    removed,
    left: null,
    done: false,
    step(dt, want = 0, fight = false) {
      sweep(w, foes, brains, removed, dt);
      const up = foes.filter((f) => f.alive);
      for (const f of up) brains[f.id].hush = !fight;
      rest -= dt;
      if (up.length >= want || rest > 0) return null;
      rest = 1;
      const r = recruit(plan, 'shade', g),
        a = Math.atan2(me.ax, me.az) + (up.length ? 0.5 : 0);
      const m = addMage(w, {
        team: 1,
        x: me.x + Math.sin(a) * 26,
        y: Math.max(-60, Math.min(60, me.y + 3)),
        z: me.z + Math.cos(a) * 26,
        ...r,
      });
      Object.assign(m, { name: r.name, look: r.look, kind: r.kind, points: 0, fallen: 0 });
      foes.push(m);
      brains[m.id] = createBrain({ ...r.skill, ease: [0, 6] });
      return m;
    },
  };
}

// Runs one level: sends enemies in as room opens up, and decides whose turn it is to attack.
export function createDirector(w, me, plan) {
  const g = { seed: mix(plan.seed, plan.n, 55) },
    queue = [...plan.queue],
    brains = {},
    foes = [],
    removed = [],
    base = {}, // how each was before it learnt anything about you
    formation = createFormation({ attackers: plan.attackers, wits: plan.fierce });
  if (plan.guns) openFire(w, plan.guns, 8 + Math.min(14, plan.n * 0.6));
  let sendT = 1.2;
  // What the enemy knows: where you were last seen, how long ago, and what you have been doing.
  const seen = { at: { x: me.x, y: me.y, z: me.z }, low: false, hidden: 0, hp: 1, ward: false, still: 0, guns: false };
  const habit = { ward: 0, blade: 0 },
    was = { ward: false, blade: false };
  function look(up, dt) {
    const found = !up.length || up.some((f) => !hides(w, me, f));
    if (found) {
      if (seen.hidden > 2 && up.length) w.events.push({ type: 'spotted', id: me.id, x: me.x, y: me.y, z: me.z });
      seen.hidden = 0;
      Object.assign(seen.at, { x: me.x, y: me.y, z: me.z });
      seen.low = me.alt < 7 && !w.bare;
    } else seen.hidden += dt;
    for (const f of up) if (found) brains[f.id].last = { ...seen.at, alt: me.alt, t: w.time };
    seen.hp = me.hp / me.maxHp;
    seen.ward = found && me.wardT > 0.3;
    seen.still = Math.hypot(me.vx, me.vy, me.vz) < 6 ? seen.still + dt : 0;
    seen.guns = !!w.barrage;
  }
  // Whoever hangs back and watches learns how you fight, and the rest are told: a favourite blade is kept at arm's length,
  // and someone always behind a ward gets the blade themselves, since that breaks it.
  function study(up, dt) {
    const fade = Math.exp(-dt / 45),
      watched = up.some((f) => brains[f.id].role === 'watch'),
      now = { ward: me.warding, blade: !!me.strike };
    for (const k of ['ward', 'blade']) {
      habit[k] *= fade;
      if (watched && now[k] && !was[k]) habit[k] = Math.min(1, habit[k] + (k === 'ward' ? 0.25 : 0.12));
      was[k] = now[k];
    }
    for (const f of up) {
      const b = brains[f.id],
        o = base[f.id];
      b.range = o.range + habit.blade * plan.fierce * 14;
      b.melee = o.melee * (1 + habit.ward * plan.fierce * 1.5);
    }
  }
  function send() {
    const rigs = foes.filter((f) => RIGS.has(f.look)),
      taken = new Set(rigs.map((f) => f.look));
    const next = queue.findIndex(
      (id) =>
        !(KINDS[id].looks || RIGS.has(KINDS[id].look)) ||
        (rigs.length < RIGS_MOST && !(KINDS[id].look && taken.has(KINDS[id].look))),
    );
    if (next < 0) return null;
    const r = recruit(plan, queue.splice(next, 1)[0], g, taken);
    // In from ahead of the player, far enough off to be seen coming.
    const a = Math.atan2(me.ax, me.az) + (random(g) - 0.5) * 2,
      d = 50 + random(g) * 14;
    let x = me.x + Math.sin(a) * d,
      z = me.z + Math.cos(a) * d;
    const out = Math.hypot(x, z);
    const room = w.radius - 65;
    if (out > room) {
      x *= room / out;
      z *= room / out;
    }
    const high = Math.min(80, Math.max(w.bare ? -70 : groundAt(x, z) + 36, me.y + 4 + random(g) * 14)),
      y = r.skill.crawler ? groundAt(x, z) + 1 : high,
      m = addMage(w, { team: 1, x, y, z, ...r });
    Object.assign(m, { name: r.name, look: r.look, kind: r.kind, points: r.points, fallen: 0 });
    foes.push(m);
    m.foot = !!KINDS[r.kind].foot;
    brains[m.id] = createBrain(r.skill);
    base[m.id] = { range: brains[m.id].range, melee: brains[m.id].melee };
    return m;
  }
  return {
    plan,
    foes,
    brains,
    get left() {
      return queue.length + foes.filter((f) => f.alive).length;
    },
    get done() {
      return this.left === 0;
    },
    // Returns whoever has just arrived, or null. `removed` lists the fallen once they have dropped out of sight.
    step(dt) {
      sweep(w, foes, brains, removed, dt);
      sendT -= dt;
      const up = foes.filter((f) => f.alive);
      look(up, dt);
      const call = formation.step(seen, up, brains, (x, z) => (w.bare ? SKY.low + 12 : groundAt(x, z) + 9), w, dt);
      study(up, dt);
      for (const f of up) f.role = brains[f.id].role;
      if (call) {
        const by = up.find((f) => f.aura);
        w.events.push({ type: 'order', id: by.id, call, x: by.x, y: by.y, z: by.z });
        if (call === 'shell') callShells(w, seen.at, 3);
      }
      if (sendT > 0 || !queue.length || up.length >= plan.most) return null;
      sendT = lerp(3, 1.4, plan.fierce);
      return send();
    },
    removed,
  };
}

// --- Score --------------------------------------------------------------------
export const POINTS = { perfect: 60, graze: 15, combo: 50, finisher: 40, wardbreak: 60, level: 200, unhurt: 400 };
export const multiplier = (combo) => Math.min(5, 1 + Math.floor(combo / 6) * 0.5);
export function createScore() {
  const s = { score: 0, level: 1, kills: 0, streak: 0, commanders: 0, time: 0, hurt: 0, mult: 1 };
  const add = (n, plain = false) => {
    const got = Math.round(n * (plain ? 1 : s.mult));
    s.score += got;
    return got;
  };
  return Object.assign(s, {
    // Feeds on what happened this tick. Returns the big moments worth naming on screen.
    watch(events, me, w) {
      s.streak = Math.max(s.streak, me.combo);
      s.mult = multiplier(me.combo);
      const said = [];
      for (const e of events) {
        if (e.type === 'hurt') {
          if (e.id === me.id) s.hurt += e.amount;
          else if (e.by === me.id) add(e.amount);
        } else if (e.type === 'death' && e.id !== me.id) {
          const f = w.mages.find((m) => m.id === e.id);
          s.kills++;
          if (f?.aura) s.commanders++;
          said.push({ text: `+${add(f?.points ?? 100)}`, x: e.x, y: e.y, z: e.z });
        } else if (e.type === 'perfect' && e.id === me.id) add(POINTS.perfect);
        else if (e.type === 'graze' && e.id === me.id) add(POINTS.graze);
        else if (e.type === 'combo' && e.by === me.id) add(POINTS.combo);
        else if (e.type === 'strikehit' && e.by === me.id && e.last) add(POINTS.finisher);
        else if (e.type === 'wardbreak' && e.id !== me.id) add(POINTS.wardbreak);
      }
      return said;
    },
    clear(n) {
      const bonus = add(POINTS.level * n, true),
        unhurt = s.hurt < 1 ? add(POINTS.unhurt, true) : 0;
      s.hurt = 0;
      s.level = n + 1;
      return { bonus, unhurt };
    },
  });
}
// The best runs, highest first. Pure, so saving is somebody else's job.
export const KEEP = 5;
export function rank(table, run) {
  const list = [...table, run].sort((a, b) => b.score - a.score || b.level - a.level).slice(0, KEEP),
    place = list.indexOf(run);
  return { table: list, place: place < 0 ? null : place + 1, record: place === 0 && run.score > 0 };
}
