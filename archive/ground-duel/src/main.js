import '@fontsource/grenze-gotisch/latin-600.css';
import '@fontsource/grenze/latin-400.css';
import '@fontsource/grenze/latin-500.css';
import '@fontsource/grenze/latin-600.css';
import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createWorld, addMage, step, winner, noInput, spellFor, DT, ARENA } from './sim.js';
import { createBrain, think } from './ai.js';
import { DUELS, BOONS, PLAYER_HP } from './campaign.js';
import { createArena } from './arena.js';
import { createMage } from './mage.js';
import { createEffects } from './effects.js';
import { hud, CONTROLS } from './hud.js';
import { startAudio, toggleMute, play, setFighting } from './audio.js';

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.95;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 900);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.5, 1));
composer.addPass(new OutputPass());
const arena = createArena(scene), fx = createEffects(scene);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  fx.particles.mat.uniforms.scale.value = renderer.domElement.height / 2 / Math.tan(camera.fov * Math.PI / 360);
}
addEventListener('resize', resize); resize();

// --- Input -----------------------------------------------------------------
const held = new Set(), queue = { runes: [], cast: false, dash: false, ward: false };
const mouse = new THREE.Vector2(0, 0.3), ray = new THREE.Raycaster(), hitPoint = new THREE.Vector3();
let firing = false;
const RUNE_KEYS = { KeyQ: 'fire', KeyE: 'frost', KeyR: 'storm', Digit1: 'fire', Digit2: 'frost', Digit3: 'storm' };
const clearInput = () => { held.clear(); firing = false; queue.runes = []; queue.cast = queue.dash = queue.ward = false; };
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'KeyM' && !e.repeat) toggleMute();
  if (e.code === 'Escape' && !e.repeat) { if (state === 'fight') pause(); else if (state === 'paused') resume(); }
  if (state !== 'fight') return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  held.add(e.code);
  if (e.repeat) return;
  if (RUNE_KEYS[e.code]) queue.runes.push(RUNE_KEYS[e.code]);
  if (e.code === 'Space') queue.dash = true;
  if (e.code === 'ShiftLeft') queue.ward = true;
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('pointermove', (e) => mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2));
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (state !== 'fight') return;
  mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
  if (e.button === 0) { firing = true; queue.cast = true; }
  if (e.button === 2) queue.ward = true;
});
addEventListener('pointerup', (e) => { if (e.button === 0) firing = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('blur', () => { clearInput(); if (state === 'fight') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'fight') pause(); });

function playerInput() {
  const on = (...k) => k.some((c) => held.has(c)), input = noInput();
  input.mx = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'); input.mz = on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp');
  // Shots fly at chest height, meteors land on the ground, so each aims at its own plane.
  const spell = me.casting?.spell ?? spellFor(me.runes), y = spell === 'meteor' ? 0 : 1;
  ray.setFromCamera(mouse, camera);
  const t = (y - ray.ray.origin.y) / ray.ray.direction.y;
  if (t > 0) ray.ray.at(t, hitPoint);
  input.ax = hitPoint.x; input.az = hitPoint.z;
  input.bolt = firing;
  Object.assign(input, { runes: queue.runes, cast: queue.cast, dash: queue.dash, ward: queue.ward });
  queue.runes = []; queue.cast = queue.dash = queue.ward = false;
  return input;
}

// --- Game flow -------------------------------------------------------------
let state = 'title', world = createWorld(), me = null, foes = [], models = new Map(), brains = {};
let duel = 0, boons = [], runTime = 0, endT = 0, introT = 0, shake = 0, freeze = 0, slow = 1, autopilot = null;
const look = new THREE.Vector3(0, 1, 0), eye = new THREE.Vector3(), wantLook = new THREE.Vector3(), wantEye = new THREE.Vector3(), tmp = new THREE.Vector3();
const best = () => { try { return Number(localStorage.getItem('swar.best')) || 0; } catch { return 0; } };
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function setup(index) {
  for (const m of models.values()) m.dispose();
  models = new Map(); brains = {};
  world = createWorld(Math.random() * 1e9);
  const build = { hp: PLAYER_HP, mods: {} };
  for (const b of boons) b.apply(build);
  me = addMage(world, { team: 0, x: 0, z: 7.5, element: 'fire', ...build });
  models.set(me.id, createMage('player', 'fire', true));
  foes = DUELS[index].foes.map((f, i, all) => {
    const m = addMage(world, { ...f, team: 1, x: (i - (all.length - 1) / 2) * 5, z: -6.5 });
    m.name = f.name; brains[m.id] = createBrain(f.skill); models.set(m.id, createMage(f.look, f.element, false));
    return m;
  });
  for (const m of models.values()) scene.add(m.root);
}

function title() {
  state = 'title'; boons = []; duel = 0; runTime = 0; setup(0); hud.hide(); setFighting(false);
  document.body.classList.remove('fighting');
  const b = best();
  hud.menu(`<h1>Swar</h1><p>Five mages stand between you and the top of the tower. Weave two runes, and make it count.${b ? ` Your best climb took ${clock(b)}.` : ''}</p>
    <div class="row"><button class="main" data-do="go">Begin the duels</button></div>${CONTROLS}`, { go: () => { startAudio(); startDuel(0); } });
}
function startDuel(i) {
  duel = i; setup(i); clearInput(); hud.menu(''); hud.begin(DUELS[i].foes);
  state = 'fight'; introT = 1.5; slow = 1; setFighting(true); document.body.classList.add('fighting');
  document.activeElement?.blur();
  hud.callout(DUELS[i].title, DUELS[i].line); play('start');
}
function pause() {
  state = 'paused'; hud.hide(); clearInput(); setFighting(false); document.body.classList.remove('fighting');
  hud.menu(`<h2>Paused</h2><p>Duel ${duel + 1} of ${DUELS.length}, against ${DUELS[duel].title}.</p><div class="row"><button class="main" data-do="go">Resume</button><button data-do="quit">Leave the climb</button></div>${CONTROLS}`, { go: resume, quit: title });
}
function resume() { hud.menu(''); hud.show(); state = 'fight'; setFighting(true); document.body.classList.add('fighting'); document.activeElement?.blur(); }

function finish(won) {
  setFighting(false); document.body.classList.remove('fighting'); clearInput();
  state = 'between'; hud.hide();
  if (!won) {
    play('lose');
    hud.menu(`<h2>You fell to ${DUELS[duel].title}</h2><p>${DUELS[duel].line} Your boons stay with you.</p><div class="row"><button class="main" data-do="again">Try again</button><button data-do="quit">Leave the climb</button></div>`, { again: () => startDuel(duel), quit: title });
  } else if (duel === DUELS.length - 1) {
    play('win');
    const b = best(), record = !b || runTime < b;
    if (record) try { localStorage.setItem('swar.best', runTime); } catch { /* private mode */ }
    hud.menu(`<h2>The tower is yours</h2><p>Noctis is beaten. The climb took ${clock(runTime)}${record ? ', your fastest yet.' : `. Your best is ${clock(b)}.`}</p><div class="row"><button class="main" data-do="go">Climb again</button></div>`, { go: title });
  } else {
    play('win');
    const pool = BOONS.filter((b) => !boons.includes(b)).sort(() => Math.random() - 0.5).slice(0, 3);
    hud.menu(`<h2>${DUELS[duel].title} ${DUELS[duel].foes.length > 1 ? 'are' : 'is'} beaten</h2><p>Take one boon with you. Next: ${DUELS[duel + 1].title}.</p>
      <div class="boons">${pool.map((b) => `<button data-do="take" data-id="${b.id}"><b>${b.name}</b><span>${b.text}</span></button>`).join('')}</div>`,
      { take: (el) => { boons.push(BOONS.find((b) => b.id === el.dataset.id)); startDuel(duel + 1); } });
  }
}

const pan = (x) => x / ARENA * 0.7;
function handle(e) {
  const model = models.get(e.id), mine = e.id === me.id;
  if (e.type === 'death') e.element = model.element;
  fx.event(e, e.type === 'lightning' ? caster?.tip().clone() : undefined);
  if (e.type === 'hurt') {
    const heavy = e.amount > 11;
    model.hit(); hud.number(tmp.set(e.x, 2.3, e.z), Math.max(1, Math.round(e.amount)), `${mine ? 'me' : ''} ${heavy ? 'big' : ''}`);
    if (e.kind !== 'burn') play('hurt', pan(e.x));
    if (heavy) { freeze = Math.max(freeze, 0.05); shake = Math.max(shake, mine ? 0.55 : 0.3); } else if (mine && e.kind !== 'burn') shake = Math.max(shake, 0.16);
  } else if (e.type === 'cast') { caster = model; model.swing(); if (e.spell !== 'meteor' && e.spell !== 'steam' && e.spell !== 'lightning') play(e.spell, pan(e.x)); }
  else if (e.type === 'windup' && e.spell === 'lightning') play('charge');
  else if (e.type === 'bolt') { model.swing(); play('bolt', pan(e.x)); }
  else if (e.type === 'rune') { if (mine) play('rune', 0, e); }
  else if (e.type === 'nomana') { if (mine) { hud.noMana(); play('nomana'); } }
  else if (e.type === 'reflect' || e.type === 'block') { play('reflect', pan(e.x)); hud.number(tmp.set(e.x, 2.6, e.z), e.type === 'reflect' ? 'Returned' : 'Blocked', 'word'); }
  else if (e.type === 'meteor' || e.type === 'lightning' || e.type === 'steam') { play(e.type, pan(e.x)); shake = Math.max(shake, e.type === 'meteor' ? 0.5 : 0.22); }
  else play(e.type, pan(e.x ?? 0));
}
let caster = null;

function tick() {
  const inputs = {};
  introT -= DT;
  if (introT <= 0) {
    inputs[me.id] = autopilot ? think(world, autopilot, me, DT) : playerInput();
    for (const f of foes) inputs[f.id] = think(world, brains[f.id], f, DT);
    if (winner(world) === null) runTime += DT;
  } else {
    const p = playerInput(); inputs[me.id] = { ...noInput(), ax: p.ax, az: p.az };
    for (const f of foes) inputs[f.id] = { ...noInput(), ax: me.x, az: me.z };
  }
  const over = winner(world) !== null;
  if (over) for (const id in inputs) Object.assign(inputs[id], { bolt: false, cast: false });
  step(world, inputs);
  for (const e of world.events) handle(e);
  world.events.length = 0;
  if (!over && winner(world) !== null) { endT = 1.6; slow = 0.3; shake = 0.7; }
}

let last = performance.now(), acc = 0, time = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min(0.1, (now - last) / 1000); last = now;
  advance(real);
  composer.render();
}

function advance(real) {
  let dt = state === 'paused' ? 0 : real;
  time += dt;
  if (state === 'fight') {
    if (winner(world) !== null) { endT -= real; slow = Math.min(1, slow + real * 0.5); }
    if (freeze > 0) { freeze -= real; dt = 0; }
    dt *= slow;
    acc += dt;
    while (acc >= DT) { tick(); acc -= DT; }
    hud.update(me, foes);
    if (winner(world) !== null && endT <= 0) finish(winner(world) === 0);
  } else if (state !== 'paused') acc = 0;
  const alpha = state === 'fight' || state === 'paused' ? acc / DT : 1;

  for (const m of world.mages) {
    const model = models.get(m.id), x = m.px + (m.x - m.px) * alpha, z = m.pz + (m.z - m.pz) * alpha;
    model.update(m, x, z, time, dt);
    if (!dt || !m.alive) continue;
    if (m.casting) fx.trail(model.tip(), m.element, dt);
    if (m.burnT > 0) fx.burning(x, z, dt);
    if (m.slowT > 0) fx.chill(x, z, dt);
    if (m.dashT > 0) fx.dashTrail(x, z, m.element);
  }
  fx.sync(world, alpha, time, dt);
  fx.update(dt);
  arena.update(time);
  aimCamera(real);
  hud.updateNumbers(dt, camera);
}

function aimCamera(dt) {
  if (state === 'title' || state === 'between') {
    const hero = state === 'between' && !me.alive ? foes.find((f) => f.alive) ?? me : me;
    const a = 0.32 + Math.sin(time * 0.17) * 0.16 + (hero === me ? 0 : Math.PI);
    // Look past the hero so they stand on the right, clear of the menu text.
    const dx = -Math.cos(a), dz = Math.sin(a), narrow = camera.aspect < 1.2 ? 0 : 1.45;
    wantEye.set(hero.x + Math.sin(a) * -5.2, 1.9, hero.z + Math.cos(a) * -5.2);
    wantLook.set(hero.x - dx * narrow, 1.75, hero.z - dz * narrow);
  } else {
    // Lean towards the nearest living foe and pull back as they separate.
    let foe = null, d = Infinity;
    for (const f of foes) { const q = Math.hypot(f.x - me.x, f.z - me.z); if (f.alive && q < d) { d = q; foe = f; } }
    const fx0 = foe?.x ?? me.x, fz0 = foe?.z ?? me.z, wide = Math.max(1, 1.35 / camera.aspect);
    wantLook.set(me.x + (fx0 - me.x) * 0.36, 0.6, me.z + (fz0 - me.z) * 0.36);
    const back = (17.5 + Math.min(16, foe ? d : 0) * 0.42) * wide;
    wantEye.set(wantLook.x, wantLook.y + back * 0.8, wantLook.z + back * 0.62);
  }
  const k = 1 - Math.exp(-(state === 'fight' ? 5 : 2.5) * dt);
  look.lerp(wantLook, k); eye.lerp(wantEye, k);
  shake = Math.max(0, shake - dt * 1.5);
  const s = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : shake * shake * 1.5;
  camera.position.set(eye.x + (Math.random() - 0.5) * s, eye.y + (Math.random() - 0.5) * s, eye.z + (Math.random() - 0.5) * s);
  camera.lookAt(look);
}

title();
aimCamera(10);
requestAnimationFrame(frame);

if (import.meta.env.DEV) window.swar = {
  startDuel, advance, title, render: () => composer.render(), get world() { return world; }, get me() { return me; }, get foes() { return foes; }, get state() { return state; }, renderer,
  autopilot: (on = true) => { autopilot = on ? createBrain({ spells: ['meteor', 'steam', 'sparks', 'lance', 'blizzard', 'lightning'], react: 0.2, dodge: 0.7, aim: 0.08, pause: 1 }) : null; },
};
