// Shared colours and small shapes.
import * as THREE from 'three';

export const COLORS = { fire: '#ff5a14', frost: '#4fcaff', storm: '#a955ff' };
export const HOT = { fire: '#ffb640', frost: '#c4f2ff', storm: '#e2b8ff' };
export const PLAYER_RING = '#25e6a4';
export const FOE_RING = '#ff2f45';

const steps = new THREE.DataTexture(new Uint8Array([90, 160, 225, 255]), 4, 1, THREE.RedFormat);
steps.minFilter = steps.magFilter = THREE.NearestFilter;
steps.needsUpdate = true;
export const toon = (color, extra) => new THREE.MeshToonMaterial({ color, gradientMap: steps, ...extra });
export const glow = (color, power = 2, extra) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), ...extra });

// One shape per element, so runes read without relying on colour.
const flame = new THREE.LatheGeometry([[0, -0.2], [0.15, -0.08], [0.13, 0.04], [0.05, 0.16], [0, 0.3]].map((p) => new THREE.Vector2(...p)), 6);
const crystal = new THREE.OctahedronGeometry(0.2).scale(0.75, 1.3, 0.75);
const bolt = (() => {
  const s = new THREE.Shape([[0.04, 0.3], [-0.16, -0.04], [-0.02, -0.04], [-0.06, -0.3], [0.16, 0.06], [0.02, 0.06]].map((p) => new THREE.Vector2(...p)));
  return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false }).translate(0, 0, -0.04);
})();
export const RUNE_SHAPES = { fire: flame, frost: crystal, storm: bolt };
