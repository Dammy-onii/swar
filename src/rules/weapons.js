// What fighters shoot with. Everybody keeps the one they started with; enemies all carry a rifle.
export const WEAPONS = {
  rifle: {
    name: 'Rifle',
    reload: 0.24,
    speed: 115,
    text: 'Steady at any range. Rounds bend after whoever is in your sights',
  },
  longrifle: {
    name: 'Long Rifle',
    reload: 0.15,
    speed: 170,
    text: 'The longest reach. Hold fire and it speeds up. It even shoots in the middle of a dash',
  },
  staff: {
    name: 'Battle Staff',
    reload: 0.68,
    speed: 68,
    text: 'Weak on its own. After a spell, its next three bolts hit far harder',
  },
};
// Shots too light to shake anything.
export const LIGHT = new Set(['bolt', 'hail', 'ball', 'orb']);
