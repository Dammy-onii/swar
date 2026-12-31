// Every sound is synthesised here; there are no audio files.
import { settings, onSetting } from './settings.js';
let ctx,
  out,
  effects,
  songs,
  into,
  noise,
  muted = false; // `into` is the channel new sounds go to
const loud = () => (muted ? 0 : settings.master * 0.62);
onSetting(() => {
  if (!ctx) return;
  for (const [g, v] of [
    [out, loud()],
    [effects, settings.effects],
    [songs, settings.music],
  ])
    g.gain.setTargetAtTime(v, ctx.currentTime, 0.03);
});

// Browsers put sound to sleep on their own: after a phone call, a change of headphones, or a while in the background.
const wake = () => {
  if (ctx && ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
};
addEventListener('pointerdown', wake);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) ctx?.suspend().catch(() => {});
  else wake();
});

export function startAudio() {
  if (!window.AudioContext) return;
  if (ctx) {
    wake();
    return;
  }
  ctx = new AudioContext();
  out = ctx.createGain();
  out.gain.value = loud();
  effects = ctx.createGain();
  effects.gain.value = settings.effects;
  songs = ctx.createGain();
  songs.gain.value = settings.music;
  effects.connect(out);
  songs.connect(out);
  into = effects;
  const comp = ctx.createDynamicsCompressor();
  out.connect(comp).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  music();
  wind();
}
export function toggleMute() {
  muted = !muted;
  if (ctx) out.gain.setTargetAtTime(loud(), ctx.currentTime, 0.03);
  return muted;
}

function env(gain, attack, dur, pan = 0, when = 0) {
  const g = ctx.createGain(),
    p = ctx.createStereoPanner(),
    t = ctx.currentTime + when;
  p.pan.value = Math.max(-0.7, Math.min(0.7, pan));
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
  g.connect(p).connect(into);
  return g;
}
function tone(type, f0, f1, dur, gain, pan, when = 0, attack = 0.005) {
  const o = ctx.createOscillator(),
    t = ctx.currentTime + when;
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  o.connect(env(gain, attack, dur, pan, when));
  o.start(t);
  o.stop(t + dur + attack + 0.05);
}
function hiss(type, f0, f1, dur, gain, pan, q = 1, attack = 0.005) {
  const s = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    t = ctx.currentTime;
  s.buffer = noise;
  s.loop = true;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  s.connect(f).connect(env(gain, attack, dur, pan));
  s.start(t, Math.random());
  s.stop(t + dur + attack + 0.05);
}
let gust;
export function setWind(v) {
  if (gust) {
    gust.gain.gain.setTargetAtTime(0.03 + v * 0.13, ctx.currentTime, 0.12);
    gust.filter.frequency.setTargetAtTime(320 + v * 900, ctx.currentTime, 0.12);
  }
}
function wind() {
  const s = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain();
  s.buffer = noise;
  s.loop = true;
  filter.type = 'bandpass';
  filter.Q.value = 0.8;
  gain.gain.value = 0.03;
  s.connect(filter).connect(gain).connect(effects);
  s.start();
  gust = { filter, gain };
}
const RUNE = { fire: 392, frost: 587, storm: 494 };

const sounds = {
  bolt: (p) => {
    hiss('lowpass', 3800, 240, 0.16, 0.3, p);
    tone('square', 210, 60, 0.07, 0.13, p);
    tone('sine', 1500, 420, 0.16, 0.05, p);
  },
  impact: (p) => hiss('lowpass', 1800, 300, 0.12, 0.2, p),
  hurt: (p) => {
    tone('square', 190, 80, 0.13, 0.14, p);
    hiss('lowpass', 1400, 300, 0.12, 0.22, p);
  },
  rune: (p, e) => {
    const f = RUNE[e.element];
    tone('sine', f, f, 0.3, 0.13, p);
    tone('sine', f * 2.01, f * 2, 0.18, 0.05, p);
  },
  nomana: (p) => {
    tone('square', 150, 140, 0.08, 0.08, p);
    tone('square', 115, 110, 0.12, 0.08, p, 0.09);
  },
  dash: (p) => {
    tone('sine', 130, 38, 0.35, 0.55, p);
    hiss('bandpass', 2600, 380, 0.5, 0.5, p, 0.9);
  },
  ward: (p) => {
    tone('sine', 330, 660, 0.35, 0.14, p);
    tone('sine', 495, 990, 0.35, 0.08, p);
  },
  reflect: (p) => {
    tone('triangle', 1320, 1980, 0.3, 0.2, p);
    tone('sine', 2640, 2600, 0.4, 0.08, p);
  },
  beam: (p) => {
    tone('sine', 95, 30, 1.1, 0.95, p);
    tone('sawtooth', 220, 150, 0.8, 0.2, p);
    tone('sawtooth', 223, 148, 0.8, 0.2, p);
    hiss('bandpass', 1500, 500, 1, 0.75, p, 0.6);
  },
  gather: (p) => {
    tone('sine', 180, 1400, 0.85, 0.17, p, 0, 0.3);
    tone('sine', 90, 700, 0.85, 0.2, p, 0, 0.3);
  },
  burst: (p) => {
    hiss('highpass', 900, 3200, 0.45, 0.4, p);
    tone('sine', 150, 50, 0.3, 0.5, p);
  },
  seekers: (p) => {
    for (let i = 0; i < 3; i++) tone('sawtooth', 500 + i * 140, 1100 + i * 150, 0.13, 0.07, p, i * 0.05);
  },
  lance: (p) => {
    tone('triangle', 1900, 500, 0.22, 0.2, p);
    hiss('highpass', 5000, 2000, 0.2, 0.18, p);
  },
  blizzard: (p) => hiss('bandpass', 400, 1100, 1.8, 0.35, p, 2.5, 0.3),
  lightning: (p) => {
    hiss('highpass', 1200, 400, 0.32, 0.6, p);
    tone('sawtooth', 900, 60, 0.22, 0.3, p);
    tone('sine', 90, 35, 0.6, 0.5, p);
  },
  block: (p, e) => {
    const big = !['bolt', 'hail', 'beam'].includes(e?.kind);
    tone('triangle', big ? 760 : 1240, big ? 720 : 1200, big ? 0.55 : 0.2, big ? 0.24 : 0.12, p);
    tone('sine', big ? 1910 : 2480, big ? 1880 : 2440, 0.35, 0.07, p);
    if (big) {
      tone('sine', 150, 52, 0.28, 0.6, p);
      hiss('highpass', 3000, 1200, 0.16, 0.22, p);
    }
  },
  wardend: (p) => {
    tone('sine', 700, 210, 0.4, 0.12, p);
    hiss('highpass', 5200, 2400, 0.35, 0.1, p);
  },
  // My hits: a dry knock that climbs with the streak.
  tick: (p, e) => {
    const f = 760 * 2 ** (Math.min(14, e?.combo ?? 0) / 12);
    tone('square', f, f * 0.7, 0.045, 0.1, p);
    tone('sine', 170, 70, 0.1, 0.34, p);
  },
  whizz: (p) => {
    hiss('bandpass', 3400, 700, 0.2, 0.42, p, 3);
  },
  rush: (p) => {
    hiss('bandpass', 380, 1500, 0.5, 0.6, p, 0.9, 0.09);
    tone('sine', 95, 45, 0.4, 0.3, p);
  },
  boom: (p) => {
    tone('sine', 85, 30, 0.5, 0.6, p);
    hiss('lowpass', 1500, 160, 0.4, 0.4, p);
  },
  cloud: (p) => hiss('lowpass', 900, 260, 0.45, 0.4, p, 0.7, 0.07),
  birds: (p) => {
    for (let i = 0; i < 7; i++) {
      const f = 2100 + Math.random() * 1300;
      tone('sine', f, f * 0.72, 0.07, 0.035, p + (Math.random() - 0.5) * 0.4, i * 0.05 + Math.random() * 0.05);
    }
  },
  lock: (p) => {
    tone('triangle', 880, 880, 0.07, 0.12, p);
    tone('triangle', 1320, 1320, 0.12, 0.12, p, 0.07);
  },
  unlock: (p) => tone('triangle', 900, 560, 0.12, 0.09, p),
  bump: (p) => {
    tone('sine', 120, 45, 0.25, 0.6, p);
    hiss('lowpass', 1400, 300, 0.25, 0.4, p);
  },
  fling: (p) => {
    hiss('lowpass', 2600, 180, 1.1, 0.8, p);
    tone('sine', 140, 32, 0.9, 0.9, p);
    hiss('highpass', 1400, 500, 0.3, 0.45, p);
    hiss('bandpass', 500, 2200, 0.9, 0.4, p, 1, 0.1);
  },
  step: (p) => {
    hiss('lowpass', 900 + Math.random() * 500, 240, 0.07, 0.16, p);
    tone('sine', 110, 60, 0.06, 0.12, p);
  },
  splash: (p) => {
    hiss('bandpass', 1500, 600, 0.2, 0.24, p, 0.8);
    tone('sine', 420, 240, 0.1, 0.05, p);
  },
  touchdown: (p) => {
    tone('sine', 110, 42, 0.22, 0.5, p);
    hiss('lowpass', 1100, 220, 0.22, 0.3, p);
  },
  chop: (p) => {
    tone('triangle', 340, 150, 0.07, 0.24, p);
    hiss('bandpass', 1900, 900, 0.07, 0.24, p, 1.5);
  },
  chipstone: (p) => {
    tone('triangle', 1500, 700, 0.05, 0.12, p);
    hiss('highpass', 2600, 1400, 0.09, 0.2, p);
  },
  crack: (p) => {
    for (let i = 0; i < 4; i++) tone('sawtooth', 420 - i * 60, 90, 0.07, 0.2, p, i * 0.07 + Math.random() * 0.03);
    hiss('bandpass', 2400, 500, 0.5, 0.45, p, 1.2);
    hiss('bandpass', 260, 700, 1.3, 0.25, p, 3, 0.5);
  },
  timber: (p) => {
    tone('sine', 95, 30, 0.7, 0.9, p);
    hiss('lowpass', 1600, 140, 0.8, 0.6, p);
    hiss('highpass', 3000, 1400, 0.7, 0.16, p);
  },
  shatter: (p) => {
    tone('sine', 120, 38, 0.5, 0.7, p);
    hiss('lowpass', 2800, 300, 0.6, 0.55, p);
    for (let i = 0; i < 5; i++) tone('triangle', 900 - i * 90, 300, 0.05, 0.1, p, 0.08 + i * 0.06);
  },
  storm: (p) => {
    hiss('lowpass', 420, 60, 2.4, 0.5, p, 0.8, 0.05);
    tone('sine', 52, 30, 2, 0.4, p);
  },
  slash: (p, e) => {
    hiss('bandpass', e?.n === 2 ? 900 : 1500, e?.n === 2 ? 4200 : 5200, e?.n === 2 ? 0.34 : 0.17, 0.42, p, 1.4);
    tone('sine', 900 + (e?.n ?? 0) * 220, 300, 0.16, 0.07, p);
  },
  strikehit: (p, e) => {
    tone('sine', e?.last ? 170 : 230, 45, e?.last ? 0.36 : 0.16, e?.last ? 0.8 : 0.45, p);
    hiss('highpass', 3600, 900, e?.last ? 0.24 : 0.12, 0.32, p);
    tone('triangle', 1700, 900, 0.12, 0.1, p);
  },
  roll: (p) => hiss('bandpass', 700, 2600, 0.36, 0.34, p, 1.2, 0.05),
  graze: (p) => {
    tone('sine', 1180, 1770, 0.2, 0.12, p);
    tone('sine', 1770, 2360, 0.22, 0.07, p, 0.05);
  },
  perfect: (p) => {
    tone('triangle', 1046, 1046, 0.5, 0.2, p);
    tone('triangle', 1568, 1568, 0.6, 0.16, p, 0.05);
  },
  wardbreak: (p) => {
    hiss('highpass', 2400, 5200, 0.5, 0.45, p);
    for (let i = 0; i < 5; i++) tone('triangle', 2100 - i * 260, 1200 - i * 160, 0.24, 0.09, p, i * 0.035);
    tone('sine', 140, 40, 0.4, 0.7, p);
  },
  combo: (p) => {
    tone('triangle', 660, 660, 0.18, 0.12, p);
    tone('triangle', 990, 990, 0.26, 0.1, p, 0.06);
  },
  surge: (p) => {
    tone('sawtooth', 110, 440, 0.7, 0.16, p, 0, 0.1);
    tone('sine', 55, 110, 1, 0.6, p);
    hiss('bandpass', 500, 3800, 0.8, 0.4, p, 0.8, 0.1);
  },
  surgeend: (p) => tone('sine', 440, 110, 0.5, 0.14, p),
  blast: (p) => {
    tone('sine', 120, 28, 0.9, 0.9, p);
    hiss('lowpass', 2600, 120, 0.9, 0.6, p);
  },
  thunder: (p) => {
    hiss('highpass', 1500, 500, 0.26, 0.45, p);
    tone('sine', 100, 34, 0.45, 0.45, p);
  },
  blink: (p) => {
    tone('sawtooth', 1400, 90, 0.2, 0.18, p);
    hiss('highpass', 2000, 5000, 0.18, 0.3, p);
  },
  hail: (p) => {
    hiss('highpass', 5200, 2600, 0.07, 0.16, p);
    tone('triangle', 2300, 1500, 0.05, 0.05, p);
  },
  meteor: (p) => {
    tone('sine', 260, 50, 0.9, 0.6, p);
    hiss('lowpass', 1800, 300, 0.9, 0.4, p);
  },
  swarm: (p) => {
    for (let i = 0; i < 6; i++) tone('sawtooth', 460 + i * 90, 1000 + i * 120, 0.13, 0.055, p, i * 0.035);
  },
  volley: (p) => {
    for (let i = 0; i < 4; i++) tone('triangle', 2000 - i * 120, 520, 0.2, 0.1, p, i * 0.03);
    hiss('highpass', 5000, 2000, 0.26, 0.2, p);
  },
  trinity: (p) => Object.values(RUNE).forEach((f, i) => tone('triangle', f, f * 2, 0.36, 0.13, p, i * 0.04)),
  phoenix: (p) => [440, 554, 659, 880].forEach((f, i) => tone('triangle', f, f, 0.5, 0.1, p, i * 0.05)),
  maelstrom: (p) => {
    hiss('bandpass', 1100, 260, 2.2, 0.4, p, 2, 0.3);
    tone('sine', 60, 42, 2, 0.4, p);
  },
  charge: (p) => tone('sawtooth', 110, 660, 0.5, 0.09, p, 0, 0.1),
  freeze: (p) => {
    for (let i = 0; i < 4; i++) tone('sine', 1500 + i * 370, 1480 + i * 370, 0.4, 0.06, p, i * 0.03);
  },
  death: (p) => {
    tone('sine', 220, 40, 1.2, 0.6, p);
    hiss('lowpass', 3000, 100, 1.1, 0.5, p);
  },
  start: () => {
    tone('sine', 98, 96, 2.4, 0.55, 0);
    tone('triangle', 196, 195, 1.8, 0.12, 0);
    hiss('lowpass', 500, 100, 0.5, 0.25, 0);
  },
  click: () => tone('triangle', 660, 520, 0.06, 0.09, 0),
  arrive: (p) => {
    tone('sine', 70, 150, 0.7, 0.4, p, 0, 0.15);
    hiss('bandpass', 300, 1100, 0.7, 0.25, p, 1.5, 0.15);
  },
  horn: () => {
    for (const [f, t] of [
      [98, 0],
      [147, 0],
      [196, 0.38],
    ])
      tone('sawtooth', f, f * 1.01, 1.3, 0.13, 0, t, 0.08);
    tone('sine', 49, 48, 1.8, 0.5, 0);
  },
  rout: () => [392, 294, 196, 98].forEach((f, i) => tone('sawtooth', f, f * 0.94, 0.5, 0.1, 0, i * 0.12)),
  win: () => [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f, 0.9, 0.16, 0, i * 0.13)),
  lose: () => [330, 294, 220].forEach((f, i) => tone('triangle', f, f * 0.99, 1, 0.16, 0, i * 0.22)),
};
export function play(name, pan = 0, e) {
  if (ctx?.state === 'running' && !muted) sounds[name]?.(pan, e);
}

// A low drum-and-drone bed; the drums only play during a duel.
let fighting = false;
export const setFighting = (v) => {
  fighting = v;
};
function music() {
  const g = ctx.createGain(),
    f = ctx.createBiquadFilter();
  g.gain.value = 0.05;
  f.type = 'lowpass';
  f.frequency.value = 420;
  f.connect(g).connect(songs);
  for (const h of [73.4, 73.9, 110, 146.6]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = h;
    o.connect(f);
    o.start();
  }
  const beat = 60 / 104 / 2,
    pattern = [1, 0, 0, 0.5, 0, 0.7, 0, 0, 1, 0, 0.5, 0, 0.8, 0, 0.4, 0.4],
    line = [146.8, 0, 0, 174.6, 0, 0, 220, 0, 196, 0, 0, 174.6, 0, 0, 130.8, 0];
  let i = 0,
    next = ctx.currentTime + 0.1;
  setInterval(() => {
    if (ctx.state !== 'running') return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.25) {
      const when = next - ctx.currentTime,
        s = i % 16;
      if (fighting && !muted) {
        into = songs;
        if (pattern[s]) tone('sine', 105, 46, 0.2, 0.34 * pattern[s], 0, when);
        if (line[s] && i % 64 >= 32) tone('triangle', line[s], line[s], 0.32, 0.055, 0.15, when);
        into = effects;
      }
      i++;
      next += beat;
    }
  }, 80);
}
