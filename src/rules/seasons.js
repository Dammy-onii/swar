// What each land looks like in each season. Only colours and amounts live here; forest.js, sky.js and weather.js do the drawing.
const LEAVES = {
  pine: ['#1c3a2c', '#2f5a3c', '#5c8a4c'],
  oak: ['#28482a', '#4a7537', '#86a84a'],
  birch: ['#4b6a2c', '#83a03c', '#c4c65a'],
  willow: ['#3c5a34', '#6f9347', '#b1c26a'],
  acacia: ['#4a5227', '#7d8136', '#b3a94c'],
  bush: ['#28482a', '#4a7537', '#86a84a'],
};
const YEAR = {
  spring: {
    leaf: {
      ...LEAVES,
      oak: ['#3f6a34', '#74a245', '#b7d06a'],
      birch: ['#a8607a', '#dd96aa', '#f7d3d6'],
      willow: ['#54803c', '#92b850', '#d2dc84'],
      bush: ['#3f6a34', '#74a245', '#e6a9b8'],
    },
    ground: { moss: ['#46692f', '#5b8038', '#7b9c48'], litter: '#8a9a55', path: '#8c7650', edge: '#6e7044' },
    turf: ['#477034', '#a9c85c'],
    plants: [0.3, 0.2, 0.32, 0.02, 0.1],
    snow: 0,
    bare: 0,
    sky: { low: '#5d7a78', mid: '#a9c0b0', high: '#f6eed6', gap: '#7fb8c0', rim: '#a9bfae' },
    sun: '#fff1da',
    clear: 0.8,
    air: { kind: 'petal', colors: ['#f6c9d2', '#fff0ea'], n: 170, fall: 0.9, size: 0.1 },
  },
  summer: {
    leaf: LEAVES,
    ground: { moss: ['#456130', '#577338', '#6e8540'], litter: '#615433', path: '#8c7552', edge: '#6b613d' },
    turf: ['#3b5e2c', '#8fae4e'],
    plants: [0.34, 0.27, 0.06, 0.05, 0.02],
    snow: 0,
    bare: 0,
    sky: { low: '#576658', mid: '#99a68c', high: '#e0e3c7', gap: '#80a38c', rim: '#94a187' },
    sun: '#fff3d2',
    clear: 0.5,
    air: null,
  },
  autumn: {
    leaf: {
      ...LEAVES,
      oak: ['#7a2f1a', '#bd5a22', '#eaa03c'],
      birch: ['#9a6a1c', '#dba02a', '#f6d560'],
      willow: ['#7c6a28', '#b9983a', '#e4cc6c'],
      bush: ['#6a2b1c', '#a94a24', '#d98a3a'],
    },
    ground: { moss: ['#5b5a2c', '#776b34', '#98803c'], litter: '#a5622c', path: '#8a6b48', edge: '#7c5a34' },
    turf: ['#6b5a2a', '#cfae58'],
    plants: [0.3, 0.14, 0.02, 0.12, 0.08],
    snow: 0,
    bare: 0.1,
    sky: { low: '#6e6152', mid: '#b59f80', high: '#f4e0b6', gap: '#8fa39a', rim: '#b8a07f' },
    sun: '#ffe2b0',
    clear: 0.35,
    air: { kind: 'leaf', colors: ['#d97a2a', '#e8b740'], n: 130, fall: 1.5, size: 0.13 },
  },
  winter: {
    leaf: {
      ...LEAVES,
      pine: ['#1e3a35', '#33594e', '#6d8f80'],
      oak: ['#4e4438', '#75685a', '#a3978a'],
      birch: ['#6a6458', '#948c7c', '#c6beae'],
      willow: ['#5c5a4a', '#8b8872', '#bdb9a4'],
      bush: ['#3c4a3c', '#66755f', '#a9b4a4'],
    },
    ground: { moss: ['#7f8a7c', '#a2aba0', '#c0c6bf'], litter: '#8b8470', path: '#b9bab0', edge: '#a3a69a' },
    turf: ['#87866c', '#d8d2b2'],
    plants: [0.16, 0, 0, 0, 0.05],
    snow: 1,
    bare: 0.4,
    sky: { low: '#66757f', mid: '#a5b4ba', high: '#eef2ee', gap: '#8bb0c4', rim: '#adbbbf' },
    sun: '#f1f5ff',
    clear: 0.25,
    air: { kind: 'snow', colors: ['#ffffff', '#e7f1f7'], n: 420, fall: 2.3, size: 0.075 },
  },
};
const WATERS = {
  live: { deep: '#1a3c42', shoal: '#2b5452', streak: '#548073', foam: '#d6dec7', flow: 1 },
  ice: { deep: '#6f98a8', shoal: '#a3bfc6', streak: '#c2d6da', foam: '#eef3f2', flow: 0 },
  lava: { deep: '#ff7a1c', shoal: '#d8390e', streak: '#ffc13a', foam: '#33201c', flow: 0.35 },
};
const STONE = {
  rock: ['#7f7d6b', '#6b6b5c'],
  shingle: ['#9e9473', '#8a8266'],
  boulder: ['#5c5d54', '#8f8c7c', '#6d8347'],
  bark: {},
};

const LANDS = {
  forest: {},
  lakes: { ground: { path: '#a08c62' } },
  peaks: {
    boulder: ['#5b6166', '#949a9c', '#7c8a6c'],
    rock: ['#878c8e', '#6b7175'],
    shingle: ['#8f9390', '#7a7f7e'],
    snowline: -84,
  },
  mesa: {
    boulder: ['#7c3f2a', '#c07a4c', '#d39a63'],
    rock: ['#b4603a', '#8d4329'],
    shingle: ['#c79a68', '#b18355'],
    strata: ['#c8794a', '#9d4c2e', '#d99c66', '#ad5a38'],
    dry: true,
    ground: { moss: ['#a8703f', '#c08a50', '#d3a468'], litter: '#9a7a44', path: '#dcb57a', edge: '#c99a62' },
    turf: ['#7c6a32', '#d9bb66'],
    plants: [0.12, 0, 0.03, 0, 0.04],
    tint: '#ffd9ae',
  },
  ash: {
    boulder: ['#26242a', '#55505a', '#3d3a40'],
    rock: ['#4a454c', '#322e35'],
    shingle: ['#3a3438', '#2a2529'],
    hot: true,
    ground: { moss: ['#39353a', '#494349', '#5d545a'], litter: '#5a4038', path: '#6a5d5a', edge: '#554a4a' },
    turf: ['#3a2f2c', '#8d7360'],
    plants: [0.06, 0, 0, 0.01, 0],
    tint: '#d78a6c',
    sky: { low: '#3d3134', mid: '#7c5f58', high: '#e6a878', gap: '#c0603a', rim: '#8c6a60' },
    sun: '#ffc79a',
    clear: 0.3,
    air: { kind: 'ember', colors: ['#ff9a3c', '#ff5a1c'], n: 200, fall: -1.3, size: 0.07 },
  },
};
const blend = (a, b, k) => {
  const p = parseInt(a.slice(1), 16),
    q = parseInt(b.slice(1), 16);
  return `#${[16, 8, 0]
    .map((s) =>
      Math.round(((p >> s) & 255) * (1 - k) + ((q >> s) & 255) * k)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
};

// An army has been through: the green is trodden to mud, the leaves are dusty, half the sky is smoke and ash comes down.
function ravage(p, l, season) {
  const white = season === 'winter' && !l.hot && !l.dry,
    k = l.hot ? 0 : white ? 0.14 : 0.56,
    mud = l.dry ? '#8a5e3c' : '#5f5138';
  const over = (o, to, by) => Object.fromEntries(Object.entries(o).map(([id, c]) => [id, blend(c, to, by)]));
  p.ground = {
    ...over({ ...p.ground, moss: '#000000' }, mud, k * 0.8),
    moss: p.ground.moss.map((c) => blend(c, mud, k)),
  };
  p.turf = p.turf.map((c, i) => blend(c, i ? '#a8925c' : '#54482e', k));
  p.leaf = Object.fromEntries(
    Object.entries(p.leaf).map(([id, list]) => [
      id,
      list.map((c, i) => blend(c, ['#3a3526', '#6f6440', '#a8925c'][i], k * 0.8)),
    ]),
  );
  if (!white) p.leaf.birch = p.leaf.birch.map((c, j) => blend(c, ['#57482c', '#8d7740', '#bda866'][j], 0.8)); // no blossom here
  p.plants = p.plants.map((n, i) => (i === 2 ? n * 0.25 : n)); // few flowers live through it
  if (!l.hot) p.bare = Math.max(p.bare, 0.3);
  p.burnt = l.hot ? 0.3 : white ? 0.5 : 0.75; // how dark the shell holes are
  if (!l.hot) {
    const dusk = { low: '#463f40', mid: '#8d7464', high: '#f0c48e', gap: '#62707a', rim: '#9a8370' };
    p.sky = Object.fromEntries(Object.entries(p.sky).map(([id, c]) => [id, blend(c, dusk[id], white ? 0.45 : 0.68)]));
    p.sun = blend(p.sun, '#ffc98a', white ? 0.3 : 0.65);
    p.clear = Math.min(p.clear, 0.35);
    if (season !== 'winter' && !l.dry)
      p.air = { kind: 'ember', colors: ['#ff8a34', '#9a9087'], n: 190, fall: 0.35, size: 0.06 };
  }
}

export function palette(place, season) {
  const y = YEAR[season],
    l = LANDS[place] ?? {},
    p = { place, season, ...STONE, ...y, ...l, ground: { ...y.ground, ...l.ground }, leaf: { ...y.leaf } };
  if (place === 'sky') {
    // burning country somewhere below, and its smoke all the way up here
    p.sky = { low: '#3a3c46', mid: '#84706a', high: '#f0c594', gap: '#56697a', rim: '#a08577' };
    p.sun = '#ffd6a0';
    p.clear = 0.55;
    p.air = { kind: 'ember', colors: ['#ff9a3c', '#8d837c'], n: 110, fall: 0.5, size: 0.055 };
  }
  p.water = l.hot ? WATERS.lava : season === 'winter' ? WATERS.ice : WATERS.live;
  if (l.hot) {
    p.snow = 0;
    p.season = season;
    if (season === 'winter') p.air = { kind: 'snow', colors: ['#8c8488', '#b5aaa8'], n: 300, fall: 1.4, size: 0.08 };
  } // ash falls instead of snow
  if (l.dry) {
    p.snow = season === 'winter' ? 0.45 : 0;
    if (season === 'spring') {
      p.plants = [0.2, 0, 0.22, 0, 0.06];
      p.turf = ['#7a7a38', '#c9c86c'];
    }
    p.leaf.acacia = {
      spring: ['#5a6a2c', '#94a040', '#d6c85a'],
      summer: LEAVES.acacia,
      autumn: ['#7c5a24', '#b98a34', '#e2bf5c'],
      winter: ['#5c5638', '#8c8460', '#b8b08c'],
    }[season];
    p.bare = season === 'winter' ? 0.25 : 0;
    p.air =
      season === 'winter'
        ? { ...p.air, n: 160 }
        : { kind: 'dust', colors: ['#e9c08a', '#f6dcb0'], n: 120, fall: 0.15, size: 0.05 };
  }
  if (p.snowline && season !== 'winter') p.snow = 0.12;
  // A tint pulls a season's sky towards the land beneath it.
  if (l.tint && !l.sky)
    p.sky = Object.fromEntries(
      Object.entries(p.sky).map(([k, c]) => [k, blend(c, k === 'gap' ? '#7fb0b0' : l.tint, k === 'gap' ? 0.35 : 0.3)]),
    );
  if (place !== 'sky') ravage(p, l, season);
  return p;
}
