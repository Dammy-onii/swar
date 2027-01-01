// Every sound is synthesised here; there are no audio files.
import { LIGHT } from '../rules/weapons.js';
import { settings, onSetting } from './settings.js';
let ctx,
  out,
  effects,
  songs,
  into,
  noise,
  hallIn, // what goes to the echo
  places = [], // near, middling and far
  muted = false; // `into` is the channel new sounds go to
const loud = () => (muted ? 0 : settings.master * 0.62);
onSetting(() => {
  if (!ctx) return;
  for (const [g, v] of [
    [out, loud()],
    [effects, settings.effects],
    [hallIn, settings.effects],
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
  hallIn = ctx.createGain();
  hallIn.gain.value = settings.effects;
  effects = ctx.createGain();
  effects.gain.value = settings.effects;
  songs = ctx.createGain();
  songs.gain.value = settings.music;
  effects.connect(out);
  songs.connect(out);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 5;
  comp.attack.value = 0.004;
  comp.release.value = 0.18;
  out.connect(comp).connect(ctx.destination);
  // One open valley for everything to ring in.
  const hall = ctx.createConvolver(),
    wet = ctx.createGain();
  hall.buffer = valley();
  wet.gain.value = 0.9;
  hall.connect(wet).connect(out);
  // Near, middling and far: the further off, the duller, quieter and wetter.
  places = [
    [1, 19000, 0.1],
    [0.62, 5200, 0.24],
    [0.3, 1700, 0.3],
  ].map(([gain, cut, echo]) => {
    const g = ctx.createGain(),
      f = ctx.createBiquadFilter(),
      send = ctx.createGain();
    g.gain.value = gain;
    f.type = 'lowpass';
    f.frequency.value = cut;
    send.gain.value = echo;
    g.connect(f).connect(effects);
    f.connect(send).connect(hallIn);
    return g;
  });
  hallIn.connect(hall);
  into = places[0];
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  music();
  wind();
}
// An echo with a few early slaps off the hillsides and a long soft tail.
function valley() {
  const long = 2.2,
    n = Math.floor(ctx.sampleRate * long),
    b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let soft = 0;
    for (let i = 0; i < n; i++) {
      const t = i / ctx.sampleRate,
        k = 0.12 + 0.5 * Math.exp(-t * 3); // the tail loses its top
      soft += (Math.random() * 2 - 1 - soft) * k;
      d[i] = soft * Math.exp(-t * 3.1) * 0.5;
    }
    for (const t of [0.031, 0.074, 0.137, 0.21])
      d[Math.floor((t + c * 0.009) * ctx.sampleRate)] += 0.55 * Math.exp(-t * 6);
  }
  return b;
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
function hiss(type, f0, f1, dur, gain, pan, q = 1, attack = 0.005, when = 0) {
  const s = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    t = ctx.currentTime + when;
  s.buffer = noise;
  s.loop = true;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  s.connect(f).connect(env(gain, attack, dur, pan, when));
  s.start(t, Math.random());
  s.stop(t + dur + attack + 0.05);
}
// No two are quite alike, or a rifle turns into a sewing machine.
const vary = (v, by = 0.06) => v * (1 + (Math.random() * 2 - 1) * by);
// Steel on steel. Mostly noise: a scrape and a crack, and under it a few short partials that agree on no note at all.
function clang(f, dur, gain, pan, when = 0) {
  hiss('highpass', 5200, 2600, 0.05, gain * 0.9, pan, 0.7, 0.001, when);
  hiss('bandpass', f * 7, f * 4.5, dur * 0.5, gain * 0.8, pan, 2.5, 0.001, when);
  [1, 2.32, 3.87, 5.13, 6.71].forEach((k, i) => {
    const at = vary(f * k, 0.03);
    tone(
      'sine',
      at,
      at * 0.985,
      (dur * 0.6) / (1 + i * 0.45),
      gain * [0.12, 0.2, 0.2, 0.13, 0.08][i],
      pan,
      when,
      0.001,
    );
  });
}
// A latch, a bolt, a buckle: small dry things.
const click = (f, gain, pan, when = 0) => hiss('bandpass', f, f * 0.6, 0.028, gain, pan, 3, 0.001, when);
// Ice or glass giving way.
function splinter(gain, dur, pan, when = 0) {
  hiss('highpass', 7200, 4200, dur, gain, pan, 1.2, 0.002, when);
  hiss('bandpass', 4300, 2600, dur * 0.4, gain * 0.7, pan, 5, 0.001, when);
}
// A war horn: low and breathy, slow to speak, with no shine on it.
function horn(f, dur, gain, pan, when = 0, bright = 700) {
  const t = ctx.currentTime + when,
    mouth = ctx.createBiquadFilter(),
    swell = Math.min(0.22, dur * 0.35);
  mouth.type = 'lowpass';
  mouth.Q.value = 0.6;
  mouth.frequency.setValueAtTime(f * 1.2, t);
  mouth.frequency.linearRampToValueAtTime(Math.min(bright, 900), t + swell);
  mouth.frequency.linearRampToValueAtTime(f * 1.4, t + dur);
  mouth.connect(env(gain, swell, dur, pan, when));
  for (const d of [0.5, 0.993, 1.007]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * d * 0.94, t);
    o.frequency.exponentialRampToValueAtTime(f * d, t + swell);
    o.connect(mouth);
    o.start(t);
    o.stop(t + dur + swell + 0.1);
  }
  hiss('bandpass', f * 3, f * 2, dur, gain * 0.22, pan, 1.2, swell, when);
}
// A great skin drum: the stick, the skin and the boom under it.
function drum(f, gain, pan, when = 0) {
  tone('sine', f * 2.4, f, 0.16, gain * 0.8, pan, when, 0.002);
  tone('sine', f * 1.05, f * 0.8, 0.5, gain * 0.7, pan, when, 0.003);
  hiss('lowpass', 900, 160, 0.11, gain * 0.55, pan, 0.7, 0.001, when);
}
// The weight under a blow, and the gravel on top of it.
const thump = (f, dur, gain, pan, when = 0) => tone('sine', vary(f), f * 0.28, dur, gain, pan, when, 0.002);
function crackle(n, over, lo, hi, gain, pan) {
  for (let i = 0; i < n; i++) {
    const f = lo + Math.random() * (hi - lo);
    tone('triangle', f, f * 0.5, 0.03, gain * (0.4 + Math.random() * 0.6), pan, Math.random() * over, 0.001);
  }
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

const sounds = {
  order: (p, e) => {
    const calls = {
      press: [147, 220],
      volley: [196, 196, 196],
      pincer: [147, 220, 147],
      charge: [147, 147, 220, 294],
      hold: [220, 165],
      guard: [220, 165, 110],
      search: [165, 196, 165],
      shell: [110, 110, 82],
    };
    (calls[e?.call] ?? calls.press).forEach((f, i) => horn(f, 0.3, 0.13, p, i * 0.2));
  },
  rise: (p) => {
    drum(58, 0.9, p);
    drum(58, 0.9, p, 0.3);
    horn(147, 0.9, 0.3, p, 0.15, 1600);
    horn(220, 1, 0.24, p, 0.4, 1900);
    hiss('lowpass', 300, 5200, 0.9, 0.5, p, 0.8, 0.2);
  },
  shards: (p) => {
    crackle(18, 0.22, 2200, 6200, 0.09, p);
    hiss('highpass', 6200, 3200, 0.22, 0.26, p);
    splinter(0.12, 0.3, p, 0.04);
  },
  chain: (p) => {
    hiss('highpass', 5200, 1500, 0.09, 0.3, p);
    crackle(6, 0.1, 1200, 4200, 0.1, p);
  },
  caught: (p) => click(vary(2600, 0.15), 0.14, p),
  switch: (p) => {
    click(1500, 0.3, p);
    click(2300, 0.34, p, 0.08);
    thump(140, 0.05, 0.16, p, 0.08);
    hiss('highpass', 3000, 4200, 0.04, 0.1, p);
  },
  longrifle: (p) => {
    // short and dry, since they come seven to the second
    hiss('highpass', vary(2600), 1100, 0.04, 0.3, p);
    hiss('lowpass', vary(2800), 300, 0.1, 0.32, p);
    thump(vary(150), 0.08, 0.42, p);
  },
  staff: (p) => {
    tone('sine', vary(300), 90, 0.22, 0.4, p, 0, 0.002);
    hiss('bandpass', 500, 1700, 0.24, 0.3, p, 1.2);
  },
  Windstep: (p) => {
    hiss('bandpass', 500, 4200, 0.4, 0.6, p, 0.8, 0.03);
    thump(120, 0.3, 0.6, p);
  },
  'Mist Veil': (p) => hiss('lowpass', 1400, 260, 1.1, 0.5, p, 0.7, 0.2),
  'Gale Break': (p) => {
    drum(50, 1, p);
    hiss('lowpass', 300, 3600, 0.25, 0.6, p);
    hiss('bandpass', 2600, 260, 0.9, 0.55, p, 0.7);
  },
  'Bloom Restoration': (p) => {
    drum(60, 0.5, p);
    drum(60, 0.4, p, 0.2);
    hiss('bandpass', 500, 2400, 0.7, 0.24, p, 1, 0.2);
  },
  Moonfall: (p) => {
    horn(82, 0.7, 0.3, p, 0, 700);
    hiss('highpass', 6000, 1600, 0.6, 0.16, p, 1, 0.3);
  },
  'Moonlight Blink': (p) => {
    hiss('bandpass', 5200, 500, 0.2, 0.5, p, 1.4);
    thump(140, 0.16, 0.6, p, 0.06);
  },
  bolt: (p) => {
    hiss('lowpass', vary(4600), 260, 0.13, 0.3, p);
    hiss('highpass', 3000, 6000, 0.03, 0.2, p);
    thump(190, 0.09, 0.3, p);
    tone('triangle', vary(1250), 380, 0.13, 0.06, p);
  },
  impact: (p) => {
    hiss('lowpass', vary(2400), 300, 0.1, 0.2, p);
    thump(160, 0.08, 0.14, p);
  },
  hurt: (p) => {
    thump(210, 0.14, 0.34, p);
    hiss('lowpass', vary(1900), 300, 0.11, 0.26, p);
    tone('square', 170, 85, 0.07, 0.06, p);
  },
  rune: (p, e) => {
    // a small blade drawn, each element in its own way
    hiss('bandpass', 2600, 6200, 0.12, 0.34, p, 3);
    hiss('bandpass', 5200, 7800, 0.16, 0.07, p, 6, 0.01, 0.03);
    if (e.element === 'fire') hiss('bandpass', 700, 1700, 0.26, 0.2, p);
    if (e.element === 'frost') crackle(5, 0.12, 3000, 6000, 0.07, p);
    if (e.element === 'storm') crackle(8, 0.14, 900, 3600, 0.08, p);
  },
  nomana: (p) => {
    thump(150, 0.1, 0.34, p);
    thump(115, 0.14, 0.34, p, 0.1);
  },
  dash: (p) => {
    thump(140, 0.3, 0.6, p);
    hiss('bandpass', 3200, 420, 0.42, 0.5, p, 0.9);
    hiss('lowpass', 500, 1600, 0.22, 0.25, p);
  },
  ward: (p) => {
    // shields locking together, one after another
    for (let i = 0; i < 4; i++) {
      thump(170 - i * 12, 0.12, 0.3, p, i * 0.035);
      clang(250 + i * 38, 0.34, 0.13, p, i * 0.035);
    }
    hiss('bandpass', 900, 2400, 0.2, 0.12, p, 1.5, 0.04);
  },
  reflect: (p) => {
    clang(620, 0.6, 0.26, p);
    hiss('bandpass', 2200, 6000, 0.22, 0.2, p, 2.5);
  },
  beam: (p) => {
    thump(95, 1.2, 1, p);
    for (const f of [146.8, 147.9, 220, 293]) tone('sawtooth', f, f * 0.94, 1, 0.12, p, 0, 0.02);
    hiss('bandpass', 1900, 500, 1.05, 0.75, p, 0.6);
    hiss('highpass', 5200, 2600, 0.9, 0.16, p);
    crackle(20, 1, 700, 2600, 0.05, p);
  },
  gather: (p) => {
    tone('sawtooth', 55, 220, 0.85, 0.15, p, 0, 0.3);
    tone('sine', 120, 700, 0.85, 0.12, p, 0, 0.3);
    for (let i = 0; i < 5; i++) drum(46 + i * 7, 0.22 + i * 0.07, p, i * 0.16);
  },
  burst: (p) => {
    thump(150, 0.4, 0.75, p);
    hiss('lowpass', 900, 5200, 0.16, 0.4, p);
    hiss('bandpass', 2600, 300, 0.9, 0.4, p, 0.7);
  },
  seekers: (p) => {
    for (let i = 0; i < 6; i++) hiss('bandpass', 900 + i * 180, 2800 + i * 200, 0.1, 0.16, p + (i - 2.5) * 0.08, 3);
    crackle(14, 0.34, 900, 3000, 0.07, p);
  },
  lance: (p) => {
    splinter(0.24, 0.45, p);
    tone('triangle', 2300, 420, 0.24, 0.17, p);
    hiss('highpass', 6500, 2400, 0.3, 0.2, p);
    crackle(8, 0.25, 2600, 5200, 0.05, p);
  },
  longshot: (p) => {
    hiss('highpass', 5200, 700, 0.12, 0.7, p);
    hiss('lowpass', 3200, 140, 0.8, 0.5, p);
    thump(70, 0.5, 0.95, p);
  },
  airburst: (p) => {
    thump(150, 0.16, 0.8, p);
    hiss('bandpass', 420, 1900, 0.45, 0.4, p, 1.4);
  },
  salvo: (p) => {
    for (let i = 0; i < 6; i++)
      hiss('highpass', 4800 - i * 260, 900, 0.09, 0.42, p + (i - 2.5) * 0.07, 1, 0.005, i * 0.045);
    thump(110, 0.3, 0.7, p);
  },
  starspear: (p) => {
    tone('sine', 900, 180, 0.5, 0.25, p);
    hiss('bandpass', 700, 4200, 0.5, 0.4, p, 1.2);
    thump(95, 0.35, 0.6, p);
  },
  'Bullet Storm': (p) => {
    for (let i = 0; i < 3; i++) clang(300 + i * 90, 0.18, 0.2, p, i * 0.08);
    drum(64, 0.6, p, 0.24);
  },
  blizzard: (p) => {
    hiss('bandpass', 400, 1300, 1.9, 0.34, p, 2.5, 0.3);
    for (let i = 0; i < 9; i++) splinter(0.05, 0.16, p + (Math.random() - 0.5) * 0.8, i * 0.17);
  },
  lightning: (p) => {
    hiss('highpass', 7000, 900, 0.1, 0.75, p);
    hiss('lowpass', 5200, 180, 0.7, 0.55, p);
    crackle(16, 0.3, 500, 3200, 0.12, p);
    thump(88, 0.75, 0.75, p);
  },
  block: (p, e) => {
    const big = !LIGHT.has(e?.kind) && e?.kind !== 'beam';
    clang(big ? 210 : vary(430, 0.14), big ? 0.7 : 0.22, big ? 0.42 : 0.2, p);
    if (big) {
      thump(120, 0.32, 0.8, p);
      hiss('highpass', 3000, 1200, 0.16, 0.24, p);
    }
  },
  wardend: (p) => {
    for (let i = 0; i < 3; i++) clang(330 - i * 50, 0.22, 0.08, p, i * 0.05);
    hiss('bandpass', 1600, 500, 0.24, 0.08, p);
  },
  // My hits: a dry knock that climbs with the streak.
  tick: (p, e) => {
    // the blow as you feel it: short and dull, a little harder as the combo grows
    const n = Math.min(14, e?.combo ?? 0);
    thump(165, 0.07, 0.34 + n * 0.012, p);
    click(1700 + n * 40, 0.3, p);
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
    click(2000, 0.22, p);
    click(2700, 0.24, p, 0.07);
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
  // artillery, a long way off
  guns: (p) => {
    for (let i = 0; i < 3; i++) {
      const t = i * (0.16 + Math.random() * 0.2);
      tone('sine', 62, 30, 0.9, 0.16, p, t, 0.02);
    }
    hiss('lowpass', 170, 60, 1.4, 0.2, p, 0.7, 0.05);
  },
  // a shell on its way down
  whistle: (p) => {
    tone('sine', vary(1500), 420, 1.9, 0.05, p, 0, 0.5);
    hiss('bandpass', 2400, 500, 1.9, 0.12, p, 3, 0.7);
  },
  // a line of rifles, each a moment behind the last
  musketry: (p) => {
    for (let i = 0; i < 7; i++) {
      const t = i * 0.07 + Math.random() * 0.09;
      hiss('lowpass', vary(2400), 260, 0.12, 0.16, p, 0.7, 0.002, t);
      thump(vary(150), 0.07, 0.12, p, t);
    }
  },
  storm: (p) => {
    hiss('lowpass', 420, 60, 2.4, 0.5, p, 0.8, 0.05);
    tone('sine', 52, 30, 2, 0.4, p);
  },
  slash: (p, e) => {
    const last = e?.n === 2;
    hiss('bandpass', last ? 700 : vary(1300), last ? 4600 : 5400, last ? 0.34 : 0.16, 0.46, p, 1.6);
    click(1500 + (e?.n ?? 0) * 300, 0.2, p);
  },
  strikehit: (p, e) => {
    thump(e?.last ? 150 : 210, e?.last ? 0.42 : 0.18, e?.last ? 0.95 : 0.5, p);
    hiss('highpass', 4200, 900, e?.last ? 0.24 : 0.11, 0.34, p);
    clang(e?.last ? 440 : 660, e?.last ? 0.6 : 0.25, 0.22, p);
    if (e?.last) crackle(10, 0.2, 400, 1800, 0.1, p);
  },
  roll: (p) => hiss('bandpass', 700, 2600, 0.36, 0.34, p, 1.2, 0.05),
  graze: (p) => {
    tone('sine', 1180, 1770, 0.2, 0.12, p);
    tone('sine', 1770, 2360, 0.22, 0.07, p, 0.05);
  },
  perfect: (p) => {
    clang(520, 1, 0.17, p);
    clang(784, 0.8, 0.09, p, 0.03);
    thump(110, 0.35, 0.7, p);
  },
  wardbreak: (p) => {
    for (let i = 0; i < 6; i++) clang(460 / (1 + i * 0.22), 0.3, 0.2, p + (Math.random() - 0.5) * 0.5, i * 0.03);
    hiss('highpass', 2400, 5200, 0.4, 0.4, p);
    crackle(14, 0.4, 400, 2200, 0.1, p);
    thump(95, 0.5, 0.95, p);
  },
  combo: (p) => {
    drum(74, 0.23, p);
    clang(392, 0.4, 0.08, p, 0.03);
  },
  surge: (p) => {
    drum(52, 0.68, p);
    drum(52, 0.54, p, 0.16);
    horn(110, 0.9, 0.2, p, 0.05, 1500);
    horn(165, 0.9, 0.18, p, 0.05, 1800);
    hiss('bandpass', 400, 4200, 0.85, 0.4, p, 0.8, 0.1);
  },
  surgeend: (p) => tone('sine', 440, 110, 0.5, 0.14, p),
  blast: (p) => {
    thump(115, 1.1, 1, p);
    thump(62, 1.3, 0.6, p, 0.03);
    hiss('lowpass', vary(3400), 90, 1, 0.65, p);
    hiss('highpass', 2600, 900, 0.1, 0.3, p);
    crackle(14, 0.7, 200, 1100, 0.1, p);
  },
  thunder: (p) => {
    hiss('highpass', 5200, 700, 0.12, 0.5, p);
    hiss('lowpass', 1500, 90, 0.9, 0.5, p);
    thump(92, 0.6, 0.6, p);
  },
  blink: (p) => {
    tone('sawtooth', 1600, 80, 0.16, 0.16, p);
    hiss('highpass', 2000, 7000, 0.16, 0.3, p);
    clang(620, 0.4, 0.14, p, 0.1);
  },
  hail: (p) => {
    hiss('highpass', 5200, 2600, 0.07, 0.16, p);
    tone('triangle', 2300, 1500, 0.05, 0.05, p);
  },
  meteor: (p) => {
    tone('sine', 300, 46, 1.2, 0.6, p);
    hiss('lowpass', 2400, 260, 1.3, 0.45, p);
    crackle(16, 1.1, 300, 1400, 0.07, p);
  },
  swarm: (p) => {
    for (let i = 0; i < 8; i++) hiss('bandpass', 700 + i * 150, 3400, 0.12, 0.14, p + (Math.random() - 0.5) * 0.6, 3);
    crackle(20, 0.4, 700, 3200, 0.08, p);
    thump(120, 0.25, 0.5, p);
  },
  volley: (p) => {
    for (let i = 0; i < 4; i++) tone('triangle', 2000 - i * 120, 520, 0.2, 0.1, p, i * 0.03);
    hiss('highpass', 5000, 2000, 0.26, 0.2, p);
  },
  trinity: (p) => {
    drum(60, 0.8, p);
    [0, 1, 2].forEach((i) => clang(260 + i * 110, 0.5, 0.16, p, i * 0.05));
    hiss('bandpass', 500, 3200, 0.5, 0.35, p);
  },
  phoenix: (p) => {
    horn(147, 1, 0.28, p, 0, 1700);
    horn(220, 1, 0.22, p, 0.12, 1900);
    drum(56, 0.9, p);
    hiss('lowpass', 400, 2600, 0.7, 0.45, p, 0.8, 0.15);
    crackle(16, 0.7, 300, 1600, 0.08, p);
  },
  maelstrom: (p) => {
    hiss('bandpass', 1300, 220, 2.6, 0.45, p, 2.4, 0.3);
    tone('sine', 66, 36, 2.6, 0.55, p, 0, 0.3);
    tone('sawtooth', 110, 55, 2.4, 0.07, p, 0, 0.5);
  },
  charge: (p) => tone('sawtooth', 110, 660, 0.5, 0.09, p, 0, 0.1),
  freeze: (p) => {
    crackle(12, 0.2, 2400, 5600, 0.07, p);
    splinter(0.3, 0.5, p);
  },
  death: (p) => {
    thump(150, 1.2, 0.85, p);
    hiss('lowpass', 3600, 90, 1.1, 0.5, p);
    clang(180, 0.8, 0.26, p, 0.05);
    drum(44, 0.8, p, 0.22);
    crackle(16, 0.9, 200, 1400, 0.1, p);
  },
  start: () => {
    drum(52, 0.6, 0);
    drum(52, 0.42, 0, 0.34);
    drum(52, 0.6, 0, 0.68);
    horn(98, 1.3, 0.17, 0, 0.68);
    horn(147, 1.3, 0.13, 0, 0.68);
  },
  click: () => thump(190, 0.06, 0.3, 0),
  arrive: (p) => {
    tone('sine', 70, 150, 0.7, 0.4, p, 0, 0.15);
    hiss('bandpass', 300, 1100, 0.7, 0.25, p, 1.5, 0.15);
  },
  horn: () => {
    horn(98, 1.1, 0.2, 0, 0, 900);
    horn(147, 1.5, 0.18, 0, 0.5, 1300);
    drum(44, 0.54, 0);
    drum(44, 0.54, 0, 0.5);
  },
  rout: () => [196, 165, 131, 98].forEach((f, i) => horn(f, 0.5, 0.24, 0, i * 0.2, 800)),
  win: () => {
    [147, 147, 220].forEach((f, i) => horn(f, i === 2 ? 1.3 : 0.22, 0.1, 0, [0, 0.24, 0.48][i], 1800));
    horn(294, 1.3, 0.06, 0, 0.48, 2200);
    [0, 0.24, 0.48].forEach((t) => drum(56, 0.29, 0, t));
  },
  lose: () => {
    horn(110, 1.4, 0.08, 0, 0, 600);
    horn(82, 1.9, 0.08, 0, 0.7, 500);
    drum(40, 0.25, 0, 0.7);
  },
};
// Where a sound is: a plain number is how far left or right; { pan, far } also says how many metres off.
const last = new Map();
export function play(name, at = 0, e) {
  if (ctx?.state !== 'running' || muted || !sounds[name]) return;
  const { pan, far } = typeof at === 'number' ? { pan: at, far: 0 } : at,
    now = ctx.currentTime,
    near = far < 22 ? 0 : far < 60 ? 1 : 2;
  // Several shots landing together are one sound, not several.
  if (now - (last.get(name) ?? -1) < (near ? 0.055 : 0.028) && name !== 'rune') return;
  last.set(name, now);
  into = places[near];
  sounds[name](pan, e);
  into = places[0];
}

// The score follows the fight: a low drone at rest, then war drums, and snares marching between them as more close in.
let fighting = false,
  heat = 0; // 0 calm, 1 as bad as it gets
export const setFighting = (v) => {
  fighting = v;
};
export const setHeat = (v) => {
  heat += (v - heat) * 0.02;
};
// Open fifths over a low root, two bars each: nothing sweet in them.
const CHORDS = [
  [73.4, 110, 110, 146.8],
  [73.4, 110, 116.5, 146.8],
  [65.4, 98, 98, 130.8],
  [55, 82.4, 110, 110],
];
function music() {
  const pads = [0, 1, 2, 3].map((i) => {
      const a = ctx.createOscillator(),
        b = ctx.createOscillator(),
        g = ctx.createGain();
      a.type = b.type = 'sawtooth';
      b.detune.value = 9;
      g.gain.value = 0.26;
      a.connect(g);
      b.connect(g);
      a.start();
      b.start();
      return { g, set: (f, t) => [a, b].forEach((o) => o.frequency.setTargetAtTime(f, t, 0.25)), i };
    }),
    warm = ctx.createBiquadFilter(),
    bed = ctx.createGain(),
    echo = ctx.createGain();
  warm.type = 'lowpass';
  warm.frequency.value = 380;
  bed.gain.value = 0.085;
  echo.gain.value = 0.35;
  for (const p of pads) {
    p.set(CHORDS[0][p.i], ctx.currentTime);
    p.g.connect(warm);
  }
  warm.connect(bed).connect(songs);
  songs.connect(echo).connect(hallIn);

  const beat = 60 / 112 / 4,
    // sixteen steps to a bar: the great drums, and the snares that march between them
    great = [1, 0, 0, 0, 0, 0, 0.7, 0, 1, 0, 0, 0.6, 0, 0, 0.8, 0],
    snare = [0, 0, 0.5, 0.3, 1, 0, 0.5, 0.3, 0, 0, 0.5, 0.3, 1, 0.4, 0.6, 0.8];
  let i = 0,
    next = ctx.currentTime + 0.1;
  setInterval(() => {
    if (ctx.state !== 'running') return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.25) {
      const when = next - ctx.currentTime,
        s = i % 16,
        bar = Math.floor(i / 16),
        chord = CHORDS[Math.floor(bar / 2) % 4];
      if (s === 0) {
        for (const p of pads) p.set(chord[p.i], next);
        warm.frequency.setTargetAtTime(fighting ? 420 + heat * 900 : 340, next, 0.6);
      }
      if (fighting && !muted) {
        into = songs;
        const force = 0.5 + heat * 0.5;
        if (great[s]) drum(s % 8 ? 62 : 50, 0.34 * great[s] * force, s % 8 ? 0.2 : -0.1, when);
        if (heat > 0.25 && snare[s])
          hiss('bandpass', vary(2300), 1300, 0.07, 0.13 * snare[s] * force, 0.3, 0.8, 0.001, when);
        // one long low horn far behind it all, every eighth bar once it is going badly
        if (heat > 0.45 && s === 0 && bar % 8 === 4) horn(chord[1], beat * 22, 0.08 + heat * 0.05, -0.3, when, 480);
        into = places[0];
      }
      i++;
      next += beat;
    }
  }, 80);
}
