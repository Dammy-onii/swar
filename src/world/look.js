// Shared colours, cel shading and ink.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const COLORS = { fire: '#ff5a14', frost: '#4fcaff', storm: '#a955ff' };
// Magic is coloured by side, so a glance says whose shot it is.
export const TEAM = [
  { glow: '#00e58a', core: '#e6fff4', dark: '#04130f' },
  { glow: '#ff1fc4', core: '#fff0fc', dark: '#170417' },
];

// Flat two-tone shading with one hard edge.
const steps = new THREE.DataTexture(new Uint8Array([118, 118, 255, 255]), 4, 1, THREE.RedFormat);
steps.minFilter = steps.magFilter = THREE.NearestFilter;
steps.needsUpdate = true;
export const cel = (color, extra) => new THREE.MeshToonMaterial({ color, gradientMap: steps, ...extra });
export const glow = (color, power = 1, extra) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), fog: false, ...extra });

// Ink line: the same shape pushed outward, with a width that holds up at a distance.
export const ink = new THREE.MeshBasicMaterial({ color: '#141512', side: THREE.BackSide });
ink.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace(
    '#include <begin_vertex>',
    'float far_ = -(modelViewMatrix * vec4(position, 1.)).z; vec3 transformed = position + normalize(normal) * clamp(far_ * .0021, .007, .05 * max(1., length(modelMatrix[0].xyz) * .5)) / length(modelMatrix[0].xyz);',
  );
};
export const inked = (geo, mat, parent, line = true) => {
  const m = new THREE.Mesh(geo, mat);
  if (line) m.add(new THREE.Mesh(geo, ink));
  parent?.add(m);
  return m;
};

// Share every corner that matches in place, facing and colour. Works on whole numbers rather than text, which makes loading several times quicker.
export function weld(geo) {
  const names = ['position', 'normal', 'color'].filter((k) => geo.attributes[k]),
    from = names.map((k) => geo.attributes[k].array),
    n = geo.attributes.position.count,
    w = names.length * 3;
  const keys = new Int32Array(n * w),
    size = 1 << (32 - Math.clz32(n * 2)),
    mask = size - 1,
    table = new Int32Array(size).fill(-1),
    first = new Uint32Array(n),
    index = n > 65535 ? new Uint32Array(n) : new Uint16Array(n);
  let kept = 0;
  for (let i = 0; i < n; i++) {
    const at = i * w;
    let h = 0;
    for (let a = 0; a < names.length; a++)
      for (let c = 0; c < 3; c++) {
        const v = Math.round(from[a][i * 3 + c] * 1e4);
        keys[at + a * 3 + c] = v;
        h = Math.imul(h ^ v, 0x5bd1e995);
        h ^= h >>> 15;
      }
    let slot = h & mask,
      hit = -1;
    while (table[slot] >= 0) {
      const o = first[table[slot]] * w;
      let same = true;
      for (let c = 0; c < w; c++)
        if (keys[o + c] !== keys[at + c]) {
          same = false;
          break;
        }
      if (same) {
        hit = table[slot];
        break;
      }
      slot = (slot + 1) & mask;
    }
    if (hit < 0) {
      hit = kept++;
      first[hit] = i;
      table[slot] = hit;
    }
    index[i] = hit;
  }
  const out = new THREE.BufferGeometry();
  names.forEach((k, a) => {
    const to = new Float32Array(kept * 3);
    for (let i = 0; i < kept; i++) {
      const f = first[i] * 3;
      to[i * 3] = from[a][f];
      to[i * 3 + 1] = from[a][f + 1];
      to[i * 3 + 2] = from[a][f + 2];
    }
    out.setAttribute(k, new THREE.BufferAttribute(to, 3));
  });
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}

// Set a shape in place before it is joined to others.
const spot = new THREE.Matrix4(),
  turn = new THREE.Quaternion(),
  bend = new THREE.Euler();
export const put = (geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) =>
  geo.applyMatrix4(
    spot.compose(new THREE.Vector3(x, y, z), turn.setFromEuler(bend.set(rx, ry, rz)), new THREE.Vector3(s, s, s)),
  );
// Join painted shapes into one, so a detailed model still costs a single draw. Corners are shared again
// afterwards, which saves most of the work of drawing it. Without a colour, a shape keeps the one it has.
export const part = (bits) =>
  weld(
    mergeGeometries(
      bits.map(([geo, color]) => {
        const g = geo.index ? geo.toNonIndexed() : geo.clone(),
          c = new THREE.Color(color),
          n = g.attributes.position.count,
          col = new Float32Array(n * 3);
        for (const k of Object.keys(g.attributes))
          if (k !== 'position' && k !== 'normal' && (color || k !== 'color')) g.deleteAttribute(k);
        if (!color) return g;
        for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        return g;
      }),
    ),
  );
// A soft edge of sky light round a figure, to lift it off the clouds.
export const rimmed = (mat) => {
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      'float rim_ = 1. - abs(dot(normalize(vViewPosition), normal)); outgoingLight += (diffuseColor.rgb * .5 + .05) * smoothstep(.62, .68, rim_) * smoothstep(-.25, .35, normal.y);\n#include <opaque_fragment>',
    );
  };
  mat.customProgramCacheKey = () => 'rim';
  return mat;
};
