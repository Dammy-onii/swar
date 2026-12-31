// The ladder of duels, and the boons offered between them.
export const DUELS = [
  { title: 'Cinder', line: 'An apprentice who only knows how to burn things.', foes: [
    { name: 'Cinder', look: 'cinder', element: 'fire', hp: 150, skill: { spells: ['meteor', 'sparks'], react: 0.42, dodge: 0.3, aim: 0.2, pause: 2.3, fire: 0.4, range: 8 } }] },
  { title: 'Rime', line: 'She freezes you first. Then she takes her time.', foes: [
    { name: 'Rime', look: 'rime', element: 'frost', hp: 185, skill: { spells: ['lance', 'steam', 'blizzard'], react: 0.34, dodge: 0.42, aim: 0.15, pause: 1.9, fire: 0.48, range: 7 } }] },
  { title: 'Volt', line: 'Keep a pillar between you and the lightning.', foes: [
    { name: 'Volt', look: 'volt', element: 'storm', hp: 210, mods: { speed: 1.1 }, skill: { spells: ['lightning', 'sparks', 'blizzard'], react: 0.28, dodge: 0.52, aim: 0.12, pause: 1.6, fire: 0.55, range: 10 } }] },
  { title: 'Ash and Sleet', line: 'Two of them. They have practised this.', foes: [
    { name: 'Ash', look: 'cinder', element: 'fire', hp: 115, skill: { spells: ['meteor', 'steam'], react: 0.32, dodge: 0.4, aim: 0.15, pause: 2.4, fire: 0.36, range: 6 } },
    { name: 'Sleet', look: 'rime', element: 'frost', hp: 115, skill: { spells: ['lance', 'blizzard'], react: 0.32, dodge: 0.4, aim: 0.15, pause: 2.6, fire: 0.32, range: 11 } }] },
  { title: 'Noctis', line: 'The archmage knows every spell you do.', foes: [
    { name: 'Noctis', look: 'noctis', element: 'storm', hp: 250, skill: { spells: ['meteor', 'steam', 'sparks', 'lance', 'blizzard', 'lightning'], react: 0.22, dodge: 0.62, aim: 0.09, pause: 1.05, fire: 0.6, range: 8 } }] },
];

export const PLAYER_HP = 200;

export const BOONS = [
  { id: 'heart', name: 'Second Heart', text: '+50 health', apply: (p) => { p.hp += 50; } },
  { id: 'well', name: 'Deep Well', text: 'Mana returns 40% faster', apply: (p) => { p.mods.regen = 1.4; } },
  { id: 'twin', name: 'Twin Bolts', text: 'Your bolt splits in two, for more damage in total', apply: (p) => { p.mods.twin = true; } },
  { id: 'step', name: 'Quick Step', text: 'Dash comes back 40% sooner', apply: (p) => { p.mods.dashCd = 0.6; } },
  { id: 'mirror', name: 'Long Mirror', text: 'Your ward lasts 70% longer', apply: (p) => { p.mods.wardTime = 1.7; } },
  { id: 'power', name: 'Heavy Words', text: 'Woven spells deal 20% more damage', apply: (p) => { p.mods.power = 1.2; } },
  { id: 'cold', name: 'Hard Winter', text: 'Ice Lance freezes 60% longer', apply: (p) => { p.mods.freeze = 1.6; } },
  { id: 'wide', name: 'Wide Sky', text: 'Meteor, Steam Burst and Blizzard reach 25% further', apply: (p) => { p.mods.area = 1.25; } },
  { id: 'leech', name: 'Red Thread', text: 'Woven spells heal you for 20% of their damage', apply: (p) => { p.mods.leech = 0.2; } },
  { id: 'thrift', name: 'Few Words', text: 'Woven spells cost 20% less mana', apply: (p) => { p.mods.cost = 0.8; } },
];
