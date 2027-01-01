// The ladder of duels, and the boons offered between them.
export const DUELS = [
  {
    title: 'Cinder',
    lesson: true,
    line: 'A friendly sparring match. Mostly friendly.',
    foes: [
      {
        name: 'Cinder',
        look: 'cinder',
        element: 'fire',
        hp: 80,
        mods: { damage: 0.35, speed: 0.4 },
        skill: {
          ease: [8, 30],
          spells: ['seekers'],
          react: 0.8,
          dodge: 0.08,
          aim: 0.13,
          pause: 6,
          fire: 0.22,
          range: 20,
          rush: 0,
          melee: 0,
        },
      },
    ],
  },
  {
    title: 'Rime',
    line: 'She stops you dead, then lines up the next shot.',
    foes: [
      {
        name: 'Rime',
        look: 'rime',
        element: 'frost',
        hp: 120,
        mods: { damage: 0.55, speed: 0.55 },
        skill: {
          ease: [6, 28],
          spells: ['lance', 'blizzard'],
          react: 0.5,
          dodge: 0.25,
          aim: 0.09,
          pause: 3.6,
          fire: 0.35,
          range: 24,
          rush: 0.1,
          melee: 0.1,
        },
      },
    ],
  },
  {
    title: 'Volt',
    line: 'Fast. Lose him in the clouds before he loses you.',
    foes: [
      {
        name: 'Volt',
        look: 'volt',
        element: 'storm',
        hp: 130,
        mods: { damage: 0.52, speed: 0.75 },
        skill: {
          ease: [5, 26],
          spells: ['lightning', 'seekers', 'blizzard', 'blink'],
          melee: 0.2,
          react: 0.42,
          dodge: 0.38,
          aim: 0.075,
          pause: 2.6,
          fire: 0.45,
          range: 26,
        },
      },
    ],
  },
  {
    title: 'Ash and Sleet',
    line: 'One chases. The other waits for you to turn.',
    foes: [
      {
        name: 'Ash',
        look: 'cinder',
        element: 'fire',
        hp: 82,
        mods: { damage: 0.46, speed: 0.65 },
        skill: {
          ease: [4, 24],
          spells: ['beam', 'burst'],
          melee: 0.35,
          react: 0.4,
          dodge: 0.32,
          aim: 0.085,
          pause: 3.4,
          fire: 0.34,
          range: 20,
        },
      },
      {
        name: 'Sleet',
        look: 'rime',
        element: 'frost',
        hp: 82,
        mods: { damage: 0.46, speed: 0.65 },
        skill: {
          ease: [7, 24],
          spells: ['lance', 'blizzard'],
          melee: 0.05,
          react: 0.4,
          dodge: 0.32,
          aim: 0.085,
          pause: 3.6,
          fire: 0.3,
          range: 36,
        },
      },
    ],
  },
  {
    title: 'Noctis',
    line: 'When the sky goes dark, move.',
    foes: [
      {
        name: 'Noctis',
        look: 'noctis',
        element: 'storm',
        hp: 220,
        mods: { damage: 0.72, speed: 0.85 },
        skill: {
          ease: [4, 26],
          spells: ['beam', 'burst', 'lance', 'lightning', 'meteor', 'nova', 'thunder', 'maelstrom', 'blink', 'swarm'],
          melee: 0.4,
          surge: true,
          react: 0.3,
          dodge: 0.5,
          aim: 0.06,
          pause: 1.8,
          fire: 0.52,
          range: 28,
        },
      },
    ],
  },
];

export const PLAYER_HP = 200;

// Every loss to the same rival takes some of the sting out of the rematch.
export const mercy = (losses) => Math.max(0.5, 1 - losses * 0.15);

const more = (p, key, k) => {
  p.mods[key] = (p.mods[key] ?? 1) * k;
};
export const BOONS = [
  {
    id: 'heart',
    name: 'Second Heart',
    text: '+50 health',
    apply: (p) => {
      p.hp += 50;
    },
  },
  {
    id: 'well',
    name: 'Deep Well',
    text: 'Mana returns 40% faster, in and out of cloud',
    apply: (p) => {
      more(p, 'regen', 1.4);
    },
  },
  {
    id: 'twin',
    name: 'Twin Barrels',
    text: 'Your weapon puts out a quarter more fire',
    apply: (p) => {
      p.mods.twin = true;
    },
  },
  {
    id: 'step',
    name: 'Quick Burn',
    text: 'Dash comes back 40% sooner',
    apply: (p) => {
      more(p, 'dashCd', 0.6);
    },
  },
  {
    id: 'mirror',
    name: 'Long Mirror',
    text: 'Your ward lasts 70% longer',
    apply: (p) => {
      more(p, 'wardTime', 1.7);
    },
  },
  {
    id: 'power',
    name: 'Heavy Words',
    text: 'Woven spells deal 20% more damage',
    apply: (p) => {
      more(p, 'power', 1.2);
    },
  },
  {
    id: 'cold',
    name: 'Hard Winter',
    text: 'Everything you freeze stays frozen 60% longer',
    apply: (p) => {
      more(p, 'freeze', 1.6);
    },
  },
  {
    id: 'wide',
    name: 'Wide Sky',
    text: 'Bursts and storms reach 25% further',
    apply: (p) => {
      more(p, 'area', 1.25);
    },
  },
  {
    id: 'leech',
    name: 'Red Thread',
    text: 'Woven spells heal you for 20% of their damage',
    apply: (p) => {
      p.mods.leech = 0.2;
    },
  },
  {
    id: 'edge',
    name: 'Long Edge',
    text: 'Your blade cuts 35% deeper',
    apply: (p) => {
      more(p, 'strike', 1.35);
    },
  },
  {
    id: 'vessel',
    name: 'Second Vessel',
    text: 'Hold 40 more mana',
    apply: (p) => {
      p.mods.maxMana = (p.mods.maxMana ?? 100) + 40;
    },
  },
  {
    id: 'ember',
    name: 'Slow Ember',
    text: 'Boosting burns half the mana',
    apply: (p) => {
      more(p, 'boost', 0.5);
    },
  },
  {
    id: 'thrift',
    name: 'Few Words',
    text: 'Woven spells cost 20% less mana',
    apply: (p) => {
      more(p, 'cost', 0.8);
    },
  },
];
