// Two sets of steps, each waiting until the player has done the thing: the full tutorial, and the short training that opens a first endless run.
// `shows` names what appears on screen from that step on, so there is less to take in at once.
export const LESSON = [
  {
    say: 'Take your time. Look with the mouse and run with',
    keys: ['W', 'A', 'S', 'D'],
    goal: 24,
    count: (s) => s.flown,
  },
  { say: 'Now take off. Hold', keys: ['Shift'], goal: 24, count: (s) => s.climbed },
  { say: 'And come back down to the forest floor. Hold', keys: ['C'], goal: 1, count: (s) => s.lands },
  {
    say: 'The view is yours. To keep a rival in sight, look their way and lock on. Press',
    keys: ['T'],
    shows: ['radar'],
    goal: 1,
    count: (s) => s.locks,
  },
  { say: 'Fire at Cinder when the ring turns green. Hold', keys: ['Left click'], goal: 5, count: (s) => s.hits },
  {
    say: 'Dash out of danger, then keep holding to boost on mana. Hold',
    keys: ['Space'],
    shows: ['dash'],
    goal: 22,
    count: (s) => s.boosted,
  },
  {
    say: 'Roll past a shot and you gain mana. Tap twice',
    keys: ['A', 'or', 'D'],
    shows: ['roll'],
    goal: 1,
    count: (s) => s.rolls,
  },
  {
    say: 'Fly close, within 18 m, and chain three strikes. Press',
    keys: ['F', 'F', 'F'],
    goal: 3,
    count: (s) => s.strikes,
  },
  {
    say: 'Raise your ward to throw shots back. Hold it to keep it up. Press',
    keys: ['Right click'],
    shows: ['ward'],
    fires: true,
    goal: 1,
    count: (s) => s.wards,
  },
  {
    weave: true,
    shows: ['book', 'runes'],
    goal: 1,
    count: (s) => s.casts,
  },
  {
    say: 'With your mana full you can surge: faster, stronger, cheaper spells. Press',
    keys: ['G'],
    shows: ['surge'],
    goal: 1,
    count: (s) => s.surges,
  },
];

// foes: how many shades to keep in the air. fight: whether they shoot back. near: they come in close and wait to be struck.
export const TRAINING = [
  { say: 'Look with the mouse and fly with', keys: ['W', 'A', 'S', 'D'], goal: 30, count: (s) => s.flown },
  { say: 'Climb, then dive. Hold', keys: ['Shift', 'then', 'C'], goal: 9, count: (s) => Math.min(s.climbed, s.sunk) },
  {
    say: 'A shade has found you. Look its way and lock on. Press',
    keys: ['T'],
    shows: ['radar'],
    foes: 1,
    goal: 1,
    count: (s) => s.locks,
  },
  {
    say: 'Bring it down while the ring is green. Hold',
    keys: ['Left click'],
    foes: 1,
    goal: 1,
    count: (s) => (s.kills ? 1 : Math.min(0.9, s.hits / 6)),
  },
  {
    say: 'Dash, then keep holding to boost on mana. Hold',
    keys: ['Space'],
    shows: ['dash'],
    goal: 22,
    count: (s) => s.boosted,
  },
  {
    say: 'This one shoots back. Roll past its shots. Tap twice',
    keys: ['A', 'or', 'D'],
    shows: ['roll'],
    foes: 1,
    fight: true,
    goal: 1,
    count: (s) => s.rolls,
  },
  {
    say: 'Raise your ward to send shots back. Hold',
    keys: ['Right click'],
    shows: ['ward'],
    foes: 1,
    fight: true,
    goal: 1,
    count: (s) => s.wards,
  },
  {
    say: 'Get within 18 m and strike three times. Press',
    keys: ['F', 'F', 'F'],
    foes: 1,
    near: true,
    goal: 3,
    count: (s) => s.strikes,
  },
  {
    weave: true,
    shows: ['book', 'runes'],
    foes: 1,
    goal: 1,
    count: (s) => s.casts,
  },
  {
    say: 'That is all you need. Finish these two however you like',
    keys: [],
    shows: ['surge'],
    foes: 2,
    fight: true,
    goal: 2,
    count: (s) => s.kills,
  },
];

// `spell` is the first one this fighter knows: { name, keys }.
export function createLesson(list = LESSON, spell = { name: 'Ice Lance', keys: ['E', 'E'] }) {
  const steps = list.map((s) =>
    s.weave ? { ...s, say: `Weave ${spell.name}, then click to cast it. Press`, keys: spell.keys } : s,
  );
  const zero = () => ({
    flown: 0,
    climbed: 0,
    sunk: 0,
    hits: 0,
    boosted: 0,
    rolls: 0,
    strikes: 0,
    wards: 0,
    casts: 0,
    surges: 0,
    locks: 0,
    lands: 0,
    kills: 0,
  });
  let step = 0,
    seen = zero(),
    rest = 0;
  return {
    steps,
    get done() {
      return step >= steps.length;
    },
    get step() {
      return step;
    },
    get progress() {
      return this.done ? 1 : Math.min(1, steps[step].count(seen) / steps[step].goal);
    },
    skip() {
      step = steps.length;
    },
    // One tick of play: the player before and after, and what happened. True when a step is finished.
    watch(me, events, dt) {
      if (this.done) return false;
      if (rest > 0) {
        rest -= dt;
        if (rest <= 0) {
          step++;
          seen = zero();
          return true;
        }
        return false;
      }
      const dy = me.y - me.py,
        far = Math.hypot(me.x - me.px, dy, me.z - me.pz);
      seen.flown += far;
      if (me.boosting) seen.boosted += far;
      if (dy > 0) seen.climbed += dy;
      else seen.sunk -= dy;
      for (const e of events) {
        if (e.type === 'hurt' && e.by === me.id) seen.hits++;
        if (e.type === 'death' && e.id !== me.id) seen.kills++;
        if (e.type === 'strikehit' && e.by === me.id) seen.strikes++;
        if (e.id !== me.id) continue;
        if (e.type === 'lock') seen.locks++;
        if (e.type === 'land') seen.lands++;
        if (e.type === 'roll') seen.rolls++;
        if (e.type === 'surge') seen.surges++;
        if (e.type === 'ward') seen.wards++;
        if (e.type === 'cast' || e.type === 'trick') seen.casts++;
      }
      if (steps[step].count(seen) >= steps[step].goal) rest = 0.7;
      return false;
    },
  };
}
