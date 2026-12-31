// Every sound is synthesised here; there are no audio files.
let ctx, out, noise, muted = false;

export function startAudio() {
  if (ctx) return ctx.resume();
  ctx = new AudioContext();
  out = ctx.createGain(); out.gain.value = muted ? 0 : 0.5;
  const comp = ctx.createDynamicsCompressor(); out.connect(comp).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  music();
}
export function toggleMute() { muted = !muted; if (ctx) out.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.03); return muted; }

function env(gain, attack, dur, pan = 0, when = 0) {
  const g = ctx.createGain(), p = ctx.createStereoPanner(), t = ctx.currentTime + when;
  p.pan.value = Math.max(-0.7, Math.min(0.7, pan));
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
  g.connect(p).connect(out);
  return g;
}
function tone(type, f0, f1, dur, gain, pan, when = 0, attack = 0.005) {
  const o = ctx.createOscillator(), t = ctx.currentTime + when;
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  o.connect(env(gain, attack, dur, pan, when)); o.start(t); o.stop(t + dur + attack + 0.05);
}
function hiss(type, f0, f1, dur, gain, pan, q = 1, attack = 0.005) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = ctx.currentTime;
  s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  s.connect(f).connect(env(gain, attack, dur, pan)); s.start(t, Math.random()); s.stop(t + dur + attack + 0.05);
}
const RUNE = { fire: 392, frost: 587, storm: 494 };

const sounds = {
  bolt: (p) => { tone('triangle', 720, 260, 0.1, 0.1, p); hiss('bandpass', 2400, 900, 0.08, 0.06, p); },
  impact: (p) => hiss('lowpass', 1800, 300, 0.12, 0.2, p),
  hurt: (p) => { tone('square', 190, 80, 0.13, 0.14, p); hiss('lowpass', 1400, 300, 0.12, 0.22, p); },
  rune: (p, e) => { const f = RUNE[e.element]; tone('sine', f, f, 0.3, 0.13, p); tone('sine', f * 2.01, f * 2, 0.18, 0.05, p); },
  nomana: (p) => { tone('square', 150, 140, 0.08, 0.08, p); tone('square', 115, 110, 0.12, 0.08, p, 0.09); },
  dash: (p) => hiss('bandpass', 500, 2600, 0.2, 0.3, p, 1.5, 0.03),
  ward: (p) => { tone('sine', 330, 660, 0.35, 0.14, p); tone('sine', 495, 990, 0.35, 0.08, p); },
  reflect: (p) => { tone('triangle', 1320, 1980, 0.3, 0.2, p); tone('sine', 2640, 2600, 0.4, 0.08, p); },
  meteor: (p) => { tone('sine', 120, 32, 0.75, 0.9, p); hiss('lowpass', 2200, 90, 0.8, 0.75, p); },
  steam: (p) => { hiss('highpass', 900, 3200, 0.45, 0.4, p); tone('sine', 150, 50, 0.3, 0.5, p); },
  sparks: (p) => { for (let i = 0; i < 3; i++) tone('sawtooth', 500 + i * 140, 1100 + i * 150, 0.13, 0.07, p, i * 0.05); },
  lance: (p) => { tone('triangle', 1900, 500, 0.22, 0.2, p); hiss('highpass', 5000, 2000, 0.2, 0.18, p); },
  blizzard: (p) => hiss('bandpass', 400, 1100, 1.8, 0.35, p, 2.5, 0.3),
  lightning: (p) => { hiss('highpass', 1200, 400, 0.32, 0.6, p); tone('sawtooth', 900, 60, 0.22, 0.3, p); tone('sine', 90, 35, 0.6, 0.5, p); },
  charge: (p) => tone('sawtooth', 110, 660, 0.5, 0.09, p, 0, 0.1),
  freeze: (p) => { for (let i = 0; i < 4; i++) tone('sine', 1500 + i * 370, 1480 + i * 370, 0.4, 0.06, p, i * 0.03); },
  death: (p) => { tone('sine', 220, 40, 1.2, 0.6, p); hiss('lowpass', 3000, 100, 1.1, 0.5, p); },
  start: () => { tone('sine', 98, 96, 2.4, 0.55, 0); tone('triangle', 196, 195, 1.8, 0.12, 0); hiss('lowpass', 500, 100, 0.5, 0.25, 0); },
  win: () => [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f, 0.9, 0.16, 0, i * 0.13)),
  lose: () => [330, 294, 220].forEach((f, i) => tone('triangle', f, f * 0.99, 1, 0.16, 0, i * 0.22)),
};
export function play(name, pan = 0, e) { if (ctx?.state === 'running' && !muted) sounds[name]?.(pan, e); }

// A low drum-and-drone bed; the drums only play during a duel.
let fighting = false;
export const setFighting = (v) => { fighting = v; };
function music() {
  const g = ctx.createGain(), f = ctx.createBiquadFilter(); g.gain.value = 0.05; f.type = 'lowpass'; f.frequency.value = 420; f.connect(g).connect(out);
  for (const h of [73.4, 73.9, 110, 146.6]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = h; o.connect(f); o.start(); }
  const beat = 60 / 104 / 2, pattern = [1, 0, 0, 0.5, 0, 0.7, 0, 0, 1, 0, 0.5, 0, 0.8, 0, 0.4, 0.4], line = [146.8, 0, 0, 174.6, 0, 0, 220, 0, 196, 0, 0, 174.6, 0, 0, 130.8, 0];
  let i = 0, next = ctx.currentTime + 0.1;
  setInterval(() => {
    if (ctx.state !== 'running') return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.25) {
      const when = next - ctx.currentTime, s = i % 16;
      if (fighting && !muted) {
        if (pattern[s]) tone('sine', 105, 46, 0.2, 0.34 * pattern[s], 0, when);
        if (line[s] && i % 64 >= 32) tone('triangle', line[s], line[s], 0.32, 0.055, 0.15, when);
      }
      i++; next += beat;
    }
  }, 80);
}
