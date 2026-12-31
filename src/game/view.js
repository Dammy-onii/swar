// The canvas, and how sharply this machine can draw on it.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { onSetting, settings } from '../shell/settings.js';
import { hud } from '../ui/hud.js';
import { Grade } from '../world/grade.js';
import { game } from './state.js';

export const canvas = document.getElementById('view');

// How sharp a picture this machine can hold. 1 is one drawn pixel to each CSS pixel.
const BUDGET = 11; // milliseconds of drawing per frame: about two thirds of what 60 a second allows
const sharpest = () => Math.min(devicePixelRatio, 1.5);
let sharp = Math.min(1, sharpest());
let costPerMegapixel = 0;
let costPerFrame = 0;
export const cost = () => ({ sharp, costPerMegapixel, costPerFrame });

export const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1200);
export const composer = new EffectComposer(
  renderer,
  new THREE.WebGLRenderTarget(1, 1, { colorSpace: THREE.SRGBColorSpace, samples: devicePixelRatio > 1.4 ? 2 : 4 }),
);
const grade = new ShaderPass(Grade);
export const G = grade.uniforms;
composer.addPass(new RenderPass(scene, camera));
composer.addPass(grade);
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
      0.6,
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
  if (k === 'quality') resize();
  hud.spells(settings.spells);
});

// If the machine falls behind anyway (heat, other apps), give up a little sharpness. Judged over a second.
// Some browsers hold every page to 30 frames a second to save the battery; a blurrier picture won't help then.
let paced = 0;
let frames = 0;
let measured = 0;
let cuts = 0;
let fpsBefore = 0;
let held = false;

// Each fight starts from what the machine managed when it was first timed.
export function restoreSharpness() {
  cuts = 0;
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
  if (game.state === 'fight' && settings.quality === 'auto' && fps < 53 && sharp > 0.6 && costPerMegapixel && !held) {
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
}
