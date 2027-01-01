// The three you can play as. Each has one weapon, its own strengths, and its own spells, which come with the levels.
// `mods` is where they start from: 1 is ordinary. `rate` is the same thing out of five, for the menus.
// `book` lists [spell, the level it is learnt at], weakest first, and no two in one book use the same runes.
export const FIGHTERS = {
  player: {
    name: 'The Vanguard',
    weapon: 'rifle',
    line: 'Balanced. Mix gun, blade and spells: each change makes you hit 30% harder for 3 seconds.',
    rate: { Speed: 3, 'Fire rate': 3, 'Spell power': 3, Ward: 3 },
    mods: { maxMana: 100, momentum: true, gun: 1.15, power: 1.15 },
    book: [
      ['lance', 1],
      ['burst', 1],
      ['seekers', 2],
      ['lightning', 4],
      ['beam', 6],
      ['nova', 8],
      ['swarm', 10],
      ['phoenix', 12],
    ],
  },
  verdant: {
    name: 'Verdant Warden',
    weapon: 'longrifle',
    line: 'The gun. Dodge, then shoot: rounds hit half as hard again for 2 seconds. Its spells are long shots.',
    rate: { Speed: 5, 'Fire rate': 5, 'Spell power': 1, Ward: 2 },
    mods: {
      gunner: true,
      gun: 1.24,
      speed: 1.16,
      dashCd: 0.6,
      rollCd: 0.6,
      boost: 0.7,
      maxMana: 80,
      regen: 0.8,
      power: 0.85,
      wardTime: 0.8,
    },
    book: [
      ['longshot', 1],
      ['windstep', 1],
      ['airburst', 2],
      ['gale', 3],
      ['salvo', 4],
      ['veil', 5],
      ['triple', 8],
    ],
  },
  moonvale: {
    name: 'Moonvale Scholar',
    weapon: 'staff',
    line: 'The mage. Fast casting, the most spells and mana, teleports and long wards. Weak without them.',
    rate: { Speed: 2, 'Fire rate': 1, 'Spell power': 5, Ward: 5 },
    mods: {
      echo: true,
      speed: 0.92,
      maxMana: 180,
      regen: 1.8,
      power: 1.4,
      cost: 0.8,
      area: 1.3,
      castTime: 0.6,
      wardTime: 1.6,
      strike: 0.75,
    },
    book: [
      ['starspear', 1],
      ['moonblink', 1],
      ['moonfall', 1],
      ['lightning', 2],
      ['nova', 3],
      ['bloom', 4],
      ['meteor', 5],
      ['beam', 6],
      ['maelstrom', 7],
      ['thunder', 8],
      ['volley', 9],
      ['trinity', 10],
    ],
  },
};
export const fighter = (id) => FIGHTERS[id] ?? FIGHTERS.player;
// What they can cast at a level, and what is new to them there.
export const bookAt = (id, level) =>
  fighter(id)
    .book.filter(([, from]) => from <= level)
    .map(([spell]) => spell);
export const learntAt = (id, level) =>
  fighter(id)
    .book.filter(([, from]) => from === level)
    .map(([spell]) => spell);
// A fighter as they are before any level has added to them.
export const freshBuild = (id, hp) => ({ hp, mods: { ...fighter(id).mods } });
// How far through their book each duel finds them.
export const DUEL_LEVEL = [1, 3, 5, 8, 11];
