// Achievements. Each looks at a plain tally of what has been done, so nothing here knows about the screen or the browser.
// `of` makes one that fills up over time; the rest are done in a single go.
export const DEEDS = [
  { id: 'first', name: 'First Blood', text: 'Bring down an enemy in Endless', when: (t) => t.kills, of: 1 },
  { id: 'kills100', name: 'Storm Cleaner', text: 'Bring down 100 enemies', when: (t) => t.kills, of: 100 },
  { id: 'kills1000', name: 'The Sky Empties', text: 'Bring down 1,000 enemies', when: (t) => t.kills, of: 1000 },
  { id: 'level3', name: 'Solid Ground', text: 'Reach level 3', when: (t) => t.level, of: 3 },
  { id: 'level5', name: 'Fifth Bell', text: 'Reach level 5', when: (t) => t.level, of: 5 },
  { id: 'level10', name: 'Deep Weather', text: 'Reach level 10', when: (t) => t.level, of: 10 },
  { id: 'level20', name: 'Beyond the Maps', text: 'Reach level 20', when: (t) => t.level, of: 20 },
  { id: 'score10', name: 'Counting Up', text: 'Score 10,000 in one run', when: (t) => t.score, of: 10000 },
  { id: 'score50', name: 'A Name in the Wind', text: 'Score 50,000 in one run', when: (t) => t.score, of: 50000 },
  { id: 'streak20', name: 'Never Let Up', text: 'Land 20 hits in a row', when: (t) => t.streak, of: 20 },
  { id: 'streak50', name: 'Unbroken', text: 'Land 50 hits in a row', when: (t) => t.streak, of: 50 },
  { id: 'crown', name: 'Off With the Crown', text: 'Beat a commander', when: (t) => t.commanders, of: 1 },
  { id: 'crowns', name: 'Kingbreaker', text: 'Beat 10 commanders', when: (t) => t.commanders, of: 10 },
  { id: 'untouched', name: 'Not a Scratch', text: 'Clear a level without being hurt', when: (t) => t.untouched, of: 1 },
  { id: 'perfect', name: 'Return to Sender', text: 'Make 10 perfect wards', when: (t) => t.perfects, of: 10 },
  { id: 'graze', name: 'Close Enough', text: 'Slip past 50 shots', when: (t) => t.grazes, of: 50 },
  { id: 'blade', name: 'Up Close', text: 'Land 25 finishers', when: (t) => t.finishers, of: 25 },
  { id: 'chemist', name: 'Chain Reaction', text: 'Set off 15 reactions', when: (t) => t.combos, of: 15 },
  {
    id: 'lands',
    name: 'Well Travelled',
    text: 'Clear a level in every kind of land',
    when: (t) => t.lands.length,
    of: 6,
  },
  {
    id: 'seasons',
    name: 'All Year Round',
    text: 'Clear a level in every season',
    when: (t) => t.seasons.length,
    of: 4,
  },
  { id: 'duels', name: 'The Sky Is Yours', text: 'Win all five duels', when: (t) => t.duels, of: 1 },
];
export const TALLY = {
  kills: 0,
  level: 0,
  score: 0,
  streak: 0,
  commanders: 0,
  untouched: 0,
  perfects: 0,
  grazes: 0,
  finishers: 0,
  combos: 0,
  duels: 0,
  lands: [],
  seasons: [],
  done: [],
};
export const freshTally = (kept = {}) => ({ ...structuredClone(TALLY), ...structuredClone(kept) });
// Count one tick of play.
export function count(t, events, me, w) {
  for (const e of events) {
    if (e.type === 'death' && e.id !== me.id) {
      t.kills++;
      if (w.mages.find((m) => m.id === e.id)?.aura) t.commanders++;
    } else if (e.type === 'perfect' && e.id === me.id) t.perfects++;
    else if (e.type === 'graze' && e.id === me.id) t.grazes++;
    else if (e.type === 'strikehit' && e.by === me.id && e.last) t.finishers++;
    else if (e.type === 'combo' && e.by === me.id) t.combos++;
  }
  t.streak = Math.max(t.streak, me.combo);
}
export function clearedLevel(t, plan, unhurt) {
  if (unhurt) t.untouched++;
  if (!t.lands.includes(plan.place)) t.lands.push(plan.place);
  if (plan.place !== 'sky' && !t.seasons.includes(plan.season)) t.seasons.push(plan.season);
}
export const progress = (t, d) => Math.min(d.of, d.when(t));
// Whatever has just been earned, each handed out once.
export function earned(t) {
  const fresh = DEEDS.filter((d) => !t.done.includes(d.id) && d.when(t) >= d.of);
  for (const d of fresh) t.done.push(d.id);
  return fresh;
}
