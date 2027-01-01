// Spells that move, hide, heal or shield the caster, and only the player's fighters know. They take effect at once.
// The rest of the spells are in sim.js; these are kept apart because they leave something running on the caster.
export const TRICKS = {
  windstep: {
    name: 'Windstep',
    runes: ['fire', 'storm'],
    mana: 16,
    text: 'A great leap the way you are flying, then two seconds of extra speed',
  },
  triple: {
    name: 'Bullet Storm',
    runes: ['frost', 'frost', 'storm'],
    mana: 40,
    text: 'For six seconds every shot is three, and they bend towards your enemies',
  },
  veil: {
    name: 'Mist Veil',
    runes: ['frost', 'storm'],
    mana: 14,
    text: 'Nobody can see you for four seconds, unless you attack',
  },
  gale: {
    name: 'Gale Break',
    runes: ['fire', 'frost'],
    mana: 20,
    text: 'Hurls everyone near you away and sweeps their shots out of the air',
  },
  bloom: {
    name: 'Bloom Restoration',
    runes: ['fire', 'storm'],
    mana: 45,
    text: 'Gives back 45 health',
  },
  moonfall: {
    name: 'Moonfall',
    runes: ['frost', 'storm'],
    mana: 26,
    text: 'A column of moonlight follows your target, then lands on everyone round it. A hit gives mana back',
  },
  moonblink: {
    name: 'Moonlight Blink',
    runes: ['fire', 'frost'],
    mana: 20,
    text: 'Teleport 30 m the way you are flying. They chase what you left behind',
  },
};
for (const t of Object.values(TRICKS)) Object.assign(t, { trick: true, windup: 0 });
const WINDSTEP = { time: 0.3, speed: 84, after: 2 };
const VEIL = 4;
const TRIPLE = 6;
const HEAL = 45;
export const MOONFALL = 0.6; // seconds between the call and the blow

export const veiled = (m) => m.magic?.veil > 0;
// How much faster than usual they fly just now.
export const haste = (m) => (m.magic?.haste > 0 ? 1.35 : 1);

// `id` is the trick being cast this tick, if any; whoever calls has already taken the mana.
// `act` is what one may do to the rest of the world: { gale, mark, moonfall, blink }, given by the rules of the fight.
export function stepTricks(w, m, id, input, dt, act = {}) {
  if (!id && !m.magic) return;
  const state = (m.magic ??= { well: 0, burst: 0, haste: 0, veil: 0, triple: 0, moon: null, dir: [0, 0, 1] });
  for (const k of ['well', 'burst', 'haste', 'veil', 'triple']) state[k] = Math.max(0, state[k] - dt);
  if (state.well > 0) m.mana = Math.min(m.maxMana, m.mana + 8 * dt);
  if (state.veil > 0 && (input.bolt || m.casting || m.beam || m.stream || m.strike)) {
    state.veil = 0;
    w.events.push({ type: 'unveiled', id: m.id, x: m.x, y: m.y, z: m.z });
  }
  if (state.moon && (state.moon.t -= dt) <= 0) {
    const { at } = state.moon;
    state.moon = null;
    if (act.moonfall?.(at)) state.well = 2;
  }
  if (id) {
    const from = { x: m.x, y: m.y, z: m.z },
      len = Math.hypot(input.mx, input.my, input.mz),
      way = len > 0.1 ? [input.mx / len, input.my / len, input.mz / len] : [m.ax, m.ay, m.az];
    let at;
    if (id === 'bloom') m.hp = Math.min(m.maxHp, m.hp + HEAL);
    else if (id === 'triple') state.triple = TRIPLE;
    else if (id === 'veil') {
      state.well = 2;
      state.veil = VEIL;
    } else if (id === 'windstep') {
      state.dir = way;
      state.burst = WINDSTEP.time;
      state.haste = WINDSTEP.time + WINDSTEP.after;
      m.slowT = 0;
      m.ground = false;
    } else if (id === 'gale') act.gale?.();
    else if (id === 'moonblink') {
      m.ground = false;
      act.blink?.(way);
    } else if (id === 'moonfall') {
      at = act.mark?.() ?? from;
      state.moon = { t: MOONFALL, at };
    }
    w.events.push({ type: 'trick', id: m.id, spell: TRICKS[id].name, x: m.x, y: m.y, z: m.z, from, at });
  }
  if (state.burst > 0) [m.vx, m.vy, m.vz] = state.dir.map((v) => v * WINDSTEP.speed);
}
