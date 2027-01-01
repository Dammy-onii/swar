// The canvas, and how sharply this machine can draw on it.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { onSetting, settings } from '../shell/settings.js';
import { hud } from '../ui/hud.js';
import { LEAST, detail } from '../world/detail.js';
import { Grade, createBloom } from '../world/grade.js';
import { game } from './state.js';

export const canvas = document.getElementById('view');

// How sharp a picture this machine can hold. 1 is one drawn pixel to each CSS pixel.
const BUDGET = 13; // milliseconds of drawing per frame, out of the 16.7 that 60 a second allows
const HEAVY = 7; // milliseconds spent on a frame whatever its size, above which some detail has to go
const SOFTEST = 0.55;
const sharpest = () => Math.min(devicePixelRatio, 1.5);
let sharp = Math.min(1, sharpest());
let costPerMegapixel = 0;
let costPerFrame = 0;
export const cost = () => ({ sharp, costPerMegapixel, costPerFrame });

export const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1200);
const SMOOTH = devicePixelRatio > 1.4 ? 2 : 4; // samples to a pixel, for clean edges
export const composer = new EffectComposer(
  renderer,
  new THREE.WebGLRenderTarget(1, 1, { colorSpace: THREE.SRGBColorSpace, samples: SMOOTH }),
);
const grade = new ShaderPass(Grade);
export const G = grade.uniforms;
composer.addPass(new RenderPass(scene, camera));
const bloom = createBloom();
composer.addPass(bloom);
composer.addPass(grade);
// How much fine detail is drawn. Whatever the setting says; or, left to itself, what this machine turned out to manage.
const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
black.needsUpdate = true;
let usual = 0; // the level it settled on while loading
export function setDetail(level) {
  detail.level = Math.max(0, Math.min(LEAST, level));
  bloom.enabled = detail.level < LEAST;
  const samples = detail.level < LEAST ? SMOOTH : 0;
  for (const t of [composer.renderTarget1, composer.renderTarget2])
    if (t.samples !== samples) {
      t.samples = samples;
      t.dispose(); // made again, at the new setting, the next time it is drawn to
    }
  G.bloom.value = bloom.enabled ? bloom.texture : black;
}
setDetail(0);
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const steadiness = () => (calm.matches ? 0 : settings.shake);

function applySize(q) {
  renderer.setPixelRatio(q);
  renderer.setSize(innerWidth, innerHeight, false);
  composer.setPixelRatio(q);
  composer.setSize(innerWidth, innerHeight);
}

function resize() {
  const fixed = { low: 0.6, medium: 0.85, high: sharpest() }[settings.quality];
  if (fixed) sharp = Math.min(fixed, sharpest());
  else if (costPerMegapixel)
    sharp = Math.max(
      SOFTEST,
      Math.min(
        sharpest(),
        Math.sqrt(Math.max(2, BUDGET - costPerFrame) / costPerMegapixel / ((innerWidth * innerHeight) / 1e6)),
      ),
    );
  applySize(sharp);
  camera.aspect = innerWidth / innerHeight;
  G.aspect.value = camera.aspect;
  camera.updateProjectionMatrix();
}

addEventListener('resize', resize);
// Dragged to a screen with a different pixel density: not every browser calls that a resize.
(function watchDensity() {
  matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener(
    'change',
    () => {
      resize();
      watchDensity();
    },
    { once: true },
  );
})();
resize();

// Without a graphics card every pixel is worked out by the processor, and the game crawls. Worth telling the player.
export const softwareDrawn = (() => {
  const gl = renderer.getContext();
  const id = gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER;
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(id));
})();
export const onDisplayLost = (tell) =>
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    tell();
  });
onSetting((k) => {
  if (!k || k === 'quality') {
    resize();
    setDetail({ low: 2, medium: 1, high: 0 }[settings.quality] ?? usual);
  }
  hud.spells(settings.spells);
});

// If the machine falls behind anyway (heat, other apps), draw less. Fine detail goes first, a step a second, since it costs the
// processor as well as the graphics card; then some sharpness, which only helps the graphics card. Some browsers hold every page
// to 30 frames a second to save the battery; a blurrier picture won't help then, so it is given back.
let paced = 0;
let frames = 0;
let measured = 0;
let cuts = 0;
let fpsBefore = 0;
let held = false;

// A new fight gets one step of detail back, in case whatever was slowing things down has gone.
export function restoreSharpness() {
  cuts = 0;
  if (settings.quality === 'auto') setDetail(Math.max(usual, detail.level - 1));
  if (costPerMegapixel > measured) {
    costPerMegapixel = measured;
    resize();
  }
}

export function pace(real) {
  paced += real;
  frames++;
  if (paced < 1) return;
  const fps = frames / paced;
  paced = frames = 0;
  if (game.state !== 'fight' || settings.quality !== 'auto' || fps >= 53) return;
  if (detail.level < LEAST) setDetail(detail.level + (fps < 38 ? 2 : 1));
  else if (sharp > SOFTEST && costPerMegapixel && !held) {
    if (!cuts) fpsBefore = fps;
    held = cuts === 3 && fps < fpsBefore * 1.1;
    cuts++;
    costPerMegapixel = held ? measured : costPerMegapixel * 1.25;
    resize();
  }
}

// Time a few frames at two sizes, to tell the cost of each pixel from the cost that comes with every frame.
export function measure() {
  const gl = renderer.getContext(),
    px = new Uint8Array(4),
    draw = () => {
      composer.render();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    };
  const trial = (q) => {
    applySize(q);
    draw();
    draw();
    const took = Array.from({ length: 7 }, () => {
      const t = performance.now();
      draw();
      return performance.now() - t;
    }).sort((x, y) => x - y);
    // A typical frame: loading makes the odd one slow.
    return [took[2], (renderer.domElement.width * renderer.domElement.height) / 1e6];
  };
  for (let i = 0; i < 3; i++) draw();
  const [t0, p0] = trial(sharpest() * 0.4),
    [t1, p1] = trial(sharpest() * 0.8);
  costPerMegapixel = Math.max(1, (t1 - t0) / (p1 - p0));
  costPerFrame = Math.max(0, t0 - costPerMegapixel * p0);
  measured = costPerMegapixel;
  resize();
  // Too much before a single pixel is counted? Then say so, and whoever asked sets the stage again with less on it.
  if (settings.quality !== 'auto' || costPerFrame < HEAVY || usual > 1) return true;
  setDetail(++usual);
  return false;
}
