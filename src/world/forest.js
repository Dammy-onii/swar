// The land, drawn: painted ground, water, trees in three levels of detail, boulders and undergrowth.
// Where everything stands comes from terrain.js, which the rules use too; its colours come from seasons.js.
import * as THREE from 'three';
import { cel, part, put } from './look.js';
import {
  LAND,
  WATER,
  heights,
  groundAt,
  noise,
  grain,
  riverAt,
  pathAt,
  wooded,
  trees,
  stones,
  CANOPY,
  MOST_TREES,
  SPECIES,
} from '../rules/terrain.js';
import { palette } from '../rules/seasons.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  UP = V(0, 1, 0);
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const NEAR = 40,
  MID = 115,
  UNDER = 34; // metres: inked trees, plainer trees, and how far undergrowth reaches
const shared = {
  time: { value: 0 },
  hero: { value: V() },
  wind: { value: new THREE.Vector2() },
  leafage: { value: null },
  snow: { value: 0 },
  bare: { value: 0 },
};
// Overlapping leaves, light on dark, for crowns to be painted and ragged with.
function leafage() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'),
    r = rng(31);
  g.fillStyle = '#3c3c3c';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 620; i++) {
    const x = r() * 256,
      y = r() * 256,
      a = r() * 6.28,
      s = 7 + r() * 8,
      v = Math.round(70 + (i / 620) * 120 + r() * 60);
    g.fillStyle = `rgb(${v},${v},${v})`;
    for (const ox of [-256, 0, 256])
      for (const oy of [-256, 0, 256]) {
        g.save();
        g.translate(x + ox, y + oy);
        g.rotate(a);
        g.beginPath();
        g.moveTo(-s, 0);
        g.quadraticCurveTo(0, -s * 0.62, s, 0);
        g.quadraticCurveTo(0, s * 0.62, -s, 0);
        g.fill();
        g.restore();
      }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// --- Materials ---------------------------------------------------------------
const COMMON =
  'uniform sampler2D leafage; uniform float time; uniform vec3 hero; uniform vec2 wind; uniform float snow, bare; varying vec3 vW; varying float vLeaf;\n';
// Crowns lean and shiver in the wind, no two trees are quite the same green, and whatever stands
// between the camera and the player thins out so they are never lost behind it.
function leafy(mat, { line = false, cut = false, key }) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader =
      COMMON +
      s.vertexShader
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed = position; vec4 at_ = instanceMatrix[3]; float size_ = length(instanceMatrix[1].xyz);
        float h_ = position.y * position.y, t_ = time * 1.5 + at_.x * .13 + at_.z * .09;
        transformed.xz += (vec2(sin(t_), cos(t_ * .83)) * .006 + .012 * length(wind) + vec2(sin(t_ * 3.1 + position.x * 30.), cos(t_ * 2.7 + position.z * 30.)) * .0016) * h_;
        ${line ? 'float far_ = -(modelViewMatrix * instanceMatrix * vec4(position, 1.)).z; transformed += normalize(normal) * clamp(far_ * .0021, .008, .07) / size_;' : ''}
        vW = (instanceMatrix * vec4(transformed, 1.)).xyz;`,
        )
        .replace(
          '#include <color_vertex>',
          '#include <color_vertex>\n#ifdef USE_COLOR\n vLeaf = step(1.5, color.r) + step(3.5, color.r); vColor.rgb -= 2. * vLeaf;\n float q_ = fract(sin(dot(floor(instanceMatrix[3].xz * 4.), vec2(12.9, 78.2))) * 43758.5); vColor.rgb *= mix(vec3(.84, .9, .82), vec3(1.14, 1.05, .9), q_);\n#endif',
        );
    s.fragmentShader =
      COMMON +
      s.fragmentShader.replace(
        'void main() {',
        `void main() {
      ${cut ? 'vec3 look_ = hero - cameraPosition; float len_ = length(look_); look_ /= len_; vec3 to_ = vW - cameraPosition; float on_ = dot(to_, look_), off_ = length(to_ - look_ * on_); float thin_ = on_ < len_ - .7 ? smoothstep(2.6, 1.2, off_) : 0.; thin_ = max(thin_, smoothstep(2.6, 1.2, length(to_))); if (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) < thin_ * .93) discard;' : ''}`,
      );
    if (line)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        'if (vLeaf > 1.5 && bare > .05) discard;\n#include <opaque_fragment>',
      ); // a thin crown has no outline to show through its gaps
    else
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float leafy_ = .5, e_ = 1. - abs(dot(normalize(vViewPosition), normal)); float leaf_ = step(.5, vLeaf), way_ = smoothstep(170., 40., vViewPosition.z);
      if (leaf_ > .5) { vec3 b_ = abs(normal) + .001; float l_ = mix(texture2D(leafage, vW.xy * .21 + vW.z * .05).r, texture2D(leafage, vW.zy * .21 + vW.x * .05).r, smoothstep(.35, .65, b_.x / (b_.x + b_.z)));
        leafy_ = l_; if ((vLeaf > 1.5 && l_ < bare) || (e_ > .55 && l_ < (e_ - .5) * 1.05 * way_)) discard; outgoingLight *= mix(1., .5 + l_ * .98, way_); }
      outgoingLight *= mix(1., .62, smoothstep(.74, .82, e_) * (1. - leaf_ * way_ * .7));
      if (snow > .01) { float up_ = dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz), lit_ = clamp(dot(outgoingLight, vec3(.33)) / max(.02, dot(diffuseColor.rgb, vec3(.33))), .45, 1.05); outgoingLight = mix(outgoingLight, vec3(.74, .80, .84) * lit_, smoothstep(0., .07, up_ + (leafy_ - .5) * 1.1 * leaf_ - 1.02 + .4 * snow)); } // it settles on whatever faces up
#include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
const solid = (cut) => leafy(cel('#ffffff', { vertexColors: true }), { cut, key: `leafy${cut}` });
const inkLine = leafy(new THREE.MeshBasicMaterial({ color: '#141512', side: THREE.BackSide, vertexColors: true }), {
  line: true,
  cut: true,
  key: 'leafyink',
});

// --- Trees, built one unit tall ---------------------------------------------
const paint = (geo, shade) => {
  const p = geo.attributes.position,
    c = new Float32Array(p.count * 3),
    k = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    shade(k, p.getX(i), p.getY(i), p.getZ(i));
    c.set([k.r, k.g, k.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return [geo];
};
const LIFT = 2,
  leafed = ([geo], sheds = false) => {
    const c = geo.attributes.color;
    for (let i = 0; i < c.array.length; i++) c.array[i] += LIFT * (sheds ? 2 : 1);
    return [geo];
  }; // marks a shape as leaves for the shader, and whether they thin out in the cold
const mix = (k, a, b, t) => k.set(a).lerp(tmpC.set(b), Math.max(0, Math.min(1, t))),
  tmpC = new THREE.Color();
function trunk(r, top, base, seg, [dark, pale], roots) {
  const g = new THREE.CylinderGeometry(1, 1, top, seg, roots ? 5 : 1, true).translate(0, top / 2, 0),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / top,
      a = Math.atan2(p.getZ(i), p.getX(i)),
      flare = roots ? Math.max(0, 1 - y * 9) ** 2 * (0.7 + 0.8 * Math.max(0, Math.sin(a * 5 + base))) : 0;
    const q = r * (1 - y * 0.72) * (1 + flare) * (1 + (roots ? 0.07 * Math.sin(a * 6 + y * 9) : 0)),
      bend = Math.sin(y * 3 + base) * r * 0.5 * y;
    p.setXYZ(i, Math.cos(a) * q + bend, p.getY(i), Math.sin(a) * q);
  }
  g.computeVertexNormals();
  return paint(g, (k, x, y, z) =>
    mix(k, dark, pale, (Math.sin(Math.atan2(z, x) * 5 + y * 26) > 0.35 ? 0.9 : 0.15) + y * 0.2),
  );
}
// A clump of leaves: lumpy, lit as part of the whole crown, darker underneath.
function clump(x, y, z, s, detail, heart, [deep, mid, tip], seed, flat = 0.82) {
  const g = new THREE.IcosahedronGeometry(1, detail),
    p = g.attributes.position,
    n = g.attributes.normal,
    v = V(),
    w = V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const k = detail
      ? 1 +
        0.2 * Math.sin(v.x * 5 + seed) * Math.sin(v.y * 6 + seed * 2) * Math.cos(v.z * 5 - seed) +
        0.09 * Math.sin(v.x * 11 + v.y * 9 + seed)
      : 1.06;
    p.setXYZ(i, x + v.x * s * k, y + v.y * s * k * flat, z + v.z * s * k);
    w.set(x + v.x * s, y + v.y * s - heart, z + v.z * s).normalize();
    w.lerp(v, 0.55).normalize();
    n.setXYZ(i, w.x, w.y, w.z);
  }
  return leafed(
    paint(g, (k, a, b) => {
      const t = ((b - y) / (s * flat)) * 0.5 + 0.5;
      if (t < 0.5) mix(k, deep, mid, t * 2);
      else mix(k, mid, tip, (t - 0.5) * 2);
    }),
    true,
  );
}
// One drooping, ragged tier of a pine.
function tier(y, r, h, seg, [deep, mid, tip], seed) {
  const g = new THREE.ConeGeometry(1, h, seg, 2, true),
    p = g.attributes.position,
    n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const v = Math.max(0, 0.5 - p.getY(i) / h),
      a = Math.atan2(p.getZ(i), p.getX(i)),
      rag = 1 + (v > 0.9 ? 0.2 * Math.cos(a * seg * 0.5) + 0.07 * Math.sin(a * 3 + seed) : 0),
      q = r * v ** 0.86 * rag;
    p.setXYZ(
      i,
      Math.cos(a) * q,
      y + h * (1 - v) - (v > 0.9 ? 0.03 * (1 + Math.cos(a * seg * 0.5)) : 0),
      Math.sin(a) * q,
    );
    const l = Math.hypot(Math.cos(a), 0.75, Math.sin(a));
    n.setXYZ(i, Math.cos(a) / l, 0.75 / l, Math.sin(a) / l);
  }
  return leafed(
    paint(g, (k, x, b) => {
      const t = (b - y) / h;
      if (t < 0.25) mix(k, tip, mid, t * 4);
      else mix(k, mid, deep, (t - 0.25) * 1.6);
    }),
  );
}
const BARK = {
  pine: ['#3d2c22', '#6b4c36'],
  oak: ['#42342a', '#7a6047'],
  birch: ['#5d5a50', '#e2dccb'],
  acacia: ['#4a3526', '#856042'],
  willow: ['#3f3a2c', '#746a4c'],
};
let P = palette('forest', 'summer'),
  LEAF = P.leaf; // the colours in force while shapes are being built
const pine = (lod) => {
  const n = [6, 4, 3][lod],
    seg = [14, 10, 7][lod],
    bits = [trunk(0.024, 0.9, 1, [10, 6, 4][lod], BARK.pine, lod === 0)];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1),
      y = 0.2 + t * 0.56;
    const r = 0.2 * (1 - t * 0.72);
    bits.push(tier(y, r, 0.3 - t * 0.06, seg, LEAF.pine, i * 2));
    if (lod < 2)
      bits.push(
        leafed(
          paint(
            new THREE.ConeGeometry(r * 1.13, 0.05, seg, 1, true).rotateX(Math.PI).translate(0, y - 0.034, 0),
            (k, x, b, z) => mix(k, LEAF.pine[0], LEAF.pine[1], (Math.hypot(x, z) / r) * 0.8),
          ),
        ),
      );
  } // boughs seen from below
  return bits;
};
const crown =
  (blobs, bark, r, top, name, heart, limbs, flat = 0.82) =>
  (lod) => {
    const leaf = LEAF[name],
      bits = [trunk(r, top, 2, [10, 6, 4][lod], bark, lod === 0)],
      pick =
        lod === 2
          ? [
              [blobs.big * 0.2, heart + 0.08, 0, blobs.big * 0.78],
              [-blobs.big * 0.42, heart - 0.04, blobs.big * 0.3, blobs.big * 0.66],
              [blobs.big * 0.3, heart - 0.06, -blobs.big * 0.42, blobs.big * 0.62],
            ]
          : blobs.list.slice(0, lod ? 4 : 99);
    if (!lod)
      for (const [x, y, z, x1, y1, z1] of limbs) {
        const a = V(x, y, z),
          d = V(x1, y1, z1).sub(a),
          l = d.length(),
          g = new THREE.CylinderGeometry(r * 0.28, r * 0.5, l, 6, 1, true)
            .translate(0, l / 2, 0)
            .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()))
            .translate(x, y, z);
        bits.push(paint(g, (k) => k.set(bark[0])));
      }
    pick.forEach(([x, y, z, s], i) =>
      bits.push(
        clump(
          x,
          y,
          z,
          s * (lod === 1 ? 1.16 : 1),
          [2, 1, 0][lod],
          heart,
          leaf,
          i * 1.7,
          lod === 2 ? Math.min(0.9, flat * 1.1) : flat,
        ),
      ),
    );
    return bits;
  };
const oak = crown(
  {
    big: 0.3,
    list: [
      [0, 0.8, 0, 0.2],
      [0.17, 0.66, 0.05, 0.17],
      [-0.15, 0.68, 0.1, 0.17],
      [-0.03, 0.64, -0.17, 0.17],
      [0.06, 0.6, 0.18, 0.13],
      [-0.19, 0.57, -0.07, 0.12],
      [0.17, 0.56, -0.13, 0.12],
    ],
  },
  BARK.oak,
  0.036,
  0.66,
  'oak',
  0.67,
  [
    [0, 0.32, 0, 0.17, 0.58, 0.05],
    [0, 0.36, 0, -0.16, 0.6, 0.08],
    [0, 0.4, 0, -0.02, 0.6, -0.16],
  ],
);
const birch = crown(
  {
    big: 0.21,
    list: [
      [0, 0.84, 0, 0.13],
      [0.09, 0.7, 0.04, 0.12],
      [-0.08, 0.66, -0.05, 0.13],
      [0.01, 0.56, 0.08, 0.11],
      [0.05, 0.52, -0.09, 0.09],
      [-0.09, 0.79, 0.05, 0.09],
    ],
  },
  BARK.birch,
  0.02,
  0.8,
  'birch',
  0.69,
  [
    [0, 0.42, 0, 0.09, 0.62, 0.04],
    [0, 0.4, 0, -0.08, 0.58, -0.05],
  ],
);
const acacia = crown(
  {
    big: 0.34,
    list: [
      [0, 0.9, 0, 0.27],
      [0.24, 0.86, 0.08, 0.2],
      [-0.23, 0.87, 0.1, 0.21],
      [0.03, 0.85, -0.25, 0.2],
      [0.12, 0.84, 0.24, 0.16],
      [-0.2, 0.83, -0.18, 0.15],
    ],
  },
  BARK.acacia,
  0.03,
  0.82,
  'acacia',
  0.78,
  [
    [0, 0.42, 0, 0.22, 0.82, 0.07],
    [0, 0.46, 0, -0.21, 0.83, 0.09],
    [0, 0.5, 0, 0.03, 0.81, -0.23],
  ],
  0.32,
);
const willowTop = crown(
  {
    big: 0.3,
    list: [
      [0, 0.82, 0, 0.22],
      [0.16, 0.72, 0.06, 0.18],
      [-0.15, 0.73, 0.09, 0.18],
      [0, 0.7, -0.17, 0.18],
    ],
  },
  BARK.willow,
  0.036,
  0.7,
  'willow',
  0.66,
  [
    [0, 0.36, 0, 0.15, 0.66, 0.05],
    [0, 0.38, 0, -0.14, 0.66, 0.08],
  ],
);
const willow = (lod) => {
  // long strands hang from the crown almost to the ground
  const bits = willowTop(lod),
    n = [22, 12, 6][lod],
    r = rng(8);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + r() * 0.2,
      d = 0.2 + r() * 0.13,
      long = 0.3 + r() * 0.26,
      g = new THREE.ConeGeometry(lod === 2 ? 0.1 : 0.052, long, lod ? 4 : 6, 2, true)
        .rotateX(Math.PI)
        .translate(Math.cos(a) * d, 0.74 - long / 2, Math.sin(a) * d);
    bits.push(
      leafed(
        paint(g, (k, x, y) => {
          const t = (0.74 - y) / long;
          mix(k, LEAF.willow[2], LEAF.willow[0], t);
        }),
        true,
      ),
    );
  }
  return bits;
};
const cactus = (lod) => {
  const seg = [14, 10, 6][lod],
    bits = [],
    C = P.season === 'spring' ? ['#3d6b45', '#7fae6a'] : ['#3a5c40', '#7a9a62'],
    shade = (k, x, y, z) => mix(k, C[0], C[1], Math.sin(Math.atan2(z, x) * 7) * 0.5 + 0.3 + y * 0.3);
  const limb = (x, z, y, r, h) => {
    const g = new THREE.CapsuleGeometry(r, h - r * 2, lod ? 2 : 5, seg, 1).translate(0, y + h / 2, 0),
      p = g.attributes.position;
    if (!lod)
      for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getZ(i), p.getX(i)),
          k = 1 + 0.09 * Math.cos(a * 7);
        p.setX(i, p.getX(i) * k);
        p.setZ(i, p.getZ(i) * k);
      }
    g.computeVertexNormals();
    const c = paint(g, shade);
    g.translate(x, 0, z);
    bits.push(c);
  };
  limb(0, 0, -0.06, 0.075, 1.06);
  for (const [a, y, h] of [
    [0.4, 0.46, 0.38],
    [3.3, 0.34, 0.42],
    [5, 0.58, 0.24],
  ].slice(0, lod === 2 ? 2 : 3)) {
    const x = Math.cos(a) * 0.19,
      z = Math.sin(a) * 0.19;
    limb(x, z, y, 0.045, h);
    bits.push(
      paint(
        new THREE.CapsuleGeometry(0.042, 0.13, 2, seg)
          .rotateZ(Math.PI / 2)
          .translate(0.12, 0, 0)
          .rotateY(-a)
          .translate(0, y + 0.05, 0),
        (k) => k.set(C[0]),
      ),
    );
    if (P.season === 'spring' && !lod)
      bits.push([put(new THREE.OctahedronGeometry(0.035), x, y + h + 0.01, z), '#f08aa8']);
  }
  return bits;
};
const snag = (lod) => {
  // a dead trunk, snapped at the top
  const C = P.hot ? ['#151214', '#4a4042'] : ['#4c4338', '#a3957f'],
    bits = [trunk(0.03, 0.94, 3, [9, 6, 4][lod], C, lod === 0)];
  for (const [a, y, l, up] of [
    [0.3, 0.42, 0.24, 0.7],
    [2.4, 0.56, 0.3, 0.5],
    [4.2, 0.68, 0.2, 0.9],
    [5.4, 0.35, 0.16, 0.4],
    [1.4, 0.78, 0.17, 1],
  ].slice(0, [5, 4, 2][lod]))
    bits.push(
      paint(
        new THREE.ConeGeometry(0.013, l, 4)
          .translate(0, l / 2, 0)
          .rotateZ(-1.57 + up * 0.7)
          .rotateY(-a)
          .translate(0, y, 0),
        (k) => k.set(C[0]),
      ),
    );
  if (P.hot && !lod)
    for (let i = 0; i < 5; i++)
      bits.push([
        put(
          new THREE.OctahedronGeometry(0.012).scale(0.6, 2.2, 0.6),
          Math.cos(i * 2.2) * 0.022,
          0.16 + i * 0.1,
          Math.sin(i * 2.2) * 0.022,
        ),
        '#ff7a2a',
      ]); // still alight inside
  return bits;
};
const column = (lod) => {
  // a bundle of six-sided rock
  const [low, high] = P.boulder,
    bits = [];
  for (const [x, z, h, w] of [
    [0, 0, 1, 0.058],
    [0.082, 0.02, 0.82, 0.05],
    [-0.06, 0.062, 0.9, 0.052],
    [-0.045, -0.072, 0.7, 0.05],
    [0.05, -0.078, 0.56, 0.046],
    [0.03, 0.09, 0.62, 0.046],
  ].slice(0, [6, 5, 3][lod])) {
    const g = new THREE.CylinderGeometry(w * 0.94, w, h, 6, lod ? 1 : 4).toNonIndexed().translate(x, h / 2, z);
    g.computeVertexNormals();
    bits.push(
      paint(g, (k, a, y) => {
        mix(k, low, high, (y / h) * 0.75 + (Math.floor(y * 9) % 2) * 0.12);
        if (y > h - 0.001) k.set(high);
      }),
    );
  }
  return bits;
};
const boulder = (seed, detail) => {
  const g = new THREE.IcosahedronGeometry(1, detail),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = V().fromBufferAttribute(p, i).normalize(),
      k = 0.9 + 0.13 * Math.sin(v.x * 3 + seed) * Math.cos(v.z * 4 + seed) + 0.07 * Math.sin(v.y * 7 + v.x * 5 + seed);
    for (const a of ['x', 'y', 'z']) v[a] = Math.max(-0.86, Math.min(0.86, v[a] * k));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return [
    paint(g, (k, x, y, z) => {
      const [a, b, moss] = P.boulder;
      mix(k, a, b, y * 0.6 + 0.5);
      if (P.strata) k.lerp(tmpC.set(P.strata[Math.floor(y * 5 + 9) % 4]), 0.5);
      if (y > 0.42 + 0.2 * Math.sin(x * 6 + z * 4)) k.set(moss);
    }),
  ];
};
const stump = () => [
  trunk(0.052, 0.05, 2, 11, BARK.oak, true),
  [put(new THREE.CylinderGeometry(0.024, 0.034, 0.02, 11), 0, 0.048, 0), '#c9a26d'],
  ...[0, 1, 2, 3].map((i) => [
    put(
      new THREE.ConeGeometry(0.008, 0.03 + i * 0.008, 4),
      Math.cos(i * 1.7) * 0.02,
      0.065,
      Math.sin(i * 1.7) * 0.02,
      0.2,
      0,
      0.15,
    ),
    '#a87f4f',
  ]),
];
const rubble = () => {
  const r = rng(77);
  return Array.from({ length: 9 }, () => {
    const a = r() * 6.28,
      d = 0.25 + r() * 0.8,
      s = 0.12 + r() * 0.2;
    return [
      put(new THREE.DodecahedronGeometry(s), Math.cos(a) * d, s * 0.3, Math.sin(a) * d, r() * 3, r() * 3),
      r() < 0.4 ? P.boulder[0] : P.boulder[1],
    ];
  });
};

// --- Ground ------------------------------------------------------------------
const SIZE = 1024,
  shade = new Uint8Array(SIZE * SIZE);
const rgb = (hex) => {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
};
// Painted a few rows at a time, so the screen in front of it keeps moving. Yields how far along it is.
function* groundPicture(data) {
  const S = SIZE,
    size = LAND.half * 2,
    c = new THREE.Color(),
    G = P.ground,
    moss = G.moss.map(rgb),
    litter = rgb(G.litter),
    track = rgb(G.path),
    verge = rgb(G.edge),
    shingle = P.shingle.map(rgb),
    rock = P.rock.map(rgb),
    strata = P.strata?.map(rgb),
    white = [0.86, 0.9, 0.93];
  shade.fill(0);
  // Each tree's shadow falls away from the sun.
  for (const t of [...trees, ...stones]) {
    const r = ((t.stone ? t.r * 1.2 : t.crown * 1.05) / size) * S,
      lean = ((t.stone ? t.h * 0.3 : t.h * 0.34) / size) * S,
      cx = ((t.x + LAND.half) / size) * S + lean,
      cy = ((t.z + LAND.half) / size) * S - lean * 0.5;
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(S - 1, cy + r); y++)
      for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(S - 1, cx + r); x++) {
        const d = Math.hypot(x - cx, y - cy) / r + (grain(x >> 1, y >> 1, 3) - 0.5) * 0.35;
        if (d < 1) shade[y * S + x] = Math.max(shade[y * S + x], d < 0.75 ? 255 : 120);
      }
  }
  yield 0.05;
  for (let j = 0; j < S; j++) {
    if (j % 16 === 15) yield 0.05 + (0.95 * j) / S;
    for (let i = 0; i < S; i++) {
      const x = ((i + 0.5) / S) * size - LAND.half,
        z = ((j + 0.5) / S) * size - LAND.half,
        h = groundAt(x, z),
        dx = groundAt(x + 1.5, z) - h,
        dz = groundAt(x, z + 1.5) - h,
        steep = Math.hypot(dx, dz) / 1.5;
      const a = noise(x / 9, z / 9, 31),
        b = noise(x / 2.6, z / 2.6, 32),
        n = a * 0.65 + b * 0.35,
        thick = wooded(x, z);
      c.setRGB(...moss[n < 0.4 ? 0 : n < 0.6 ? 1 : 2]);
      if (thick > 0.5 && b > 0.52) c.setRGB(...litter); // needles and fallen leaves under the thick of it
      const path = pathAt(x, z) + (n - 0.5) * 2.4,
        water = WATER - h,
        r = riverAt(x, z);
      if (path < 1.7) c.setRGB(...track);
      else if (path < 2.3) c.setRGB(...verge);
      if ((r < 13.5 + (n - 0.5) * 5 && water > -1.3) || water > -0.5 - n * 0.8) c.setRGB(...shingle[b > 0.55 ? 0 : 1]);
      // Snow lies on the flat, more of it the higher you go, and thins out under the trees.
      const deep = P.snow + (P.snowline ? smooth(P.snowline, P.snowline + 12, h) * (1 - P.snow * 0.5) : 0);
      if (deep > 0 && water < -0.2 && n * 0.7 + (thick > 0.55 ? 0.16 : 0) + steep * 0.35 < deep * 0.72)
        c.setRGB(...white);
      if (steep > 0.62 + (n - 0.5) * 0.3)
        c.setRGB(...(strata ? strata[Math.floor(h * 0.55 + n * 0.8 + 90) % 4] : rock[b > 0.5 ? 0 : 1]));
      if (water > 0) c.multiplyScalar(0.72);
      const lit =
        Math.max(0.74, Math.min(1.14, 1 + (dx * -0.5 + dz * 0.25) * -0.35)) * (1 - (shade[j * S + i] / 255) * 0.36);
      data.set(
        [
          Math.min(255, c.r * lit * 255),
          Math.min(255, c.g * lit * 255),
          Math.min(255, c.b * lit * 255),
          Math.max(0, Math.min(1, (water / 2.6) * 0.8 + 0.2)) * 255,
        ],
        (j * S + i) * 4,
      );
    }
  }
}
function groundTexture(data) {
  const t = new THREE.DataTexture(data, SIZE, SIZE);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
// Short brush strokes that repeat, so the ground still looks painted from a metre away.
function strokes() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'),
    r = rng(12);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 256, 256);
  g.lineCap = 'round';
  for (let i = 0; i < 520; i++) {
    const x = r() * 256,
      y = r() * 256,
      l = 5 + r() * 12,
      w = (r() - 0.5) * 7;
    g.strokeStyle = r() < 0.5 ? 'rgba(178,178,178,.8)' : 'rgba(84,84,84,.7)';
    g.lineWidth = 1.5 + r() * 2.4;
    for (const ox of [-256, 0, 256])
      for (const oy of [-256, 0, 256]) {
        g.beginPath();
        g.moveTo(x + ox, y + oy);
        g.quadraticCurveTo(x + ox + w, y + oy - l * 0.6, x + ox + w * 2, y + oy - l);
        g.stroke();
      }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

export function createForest(scene) {
  const root = new THREE.Group();
  scene.add(root);
  shared.leafage.value = leafage();
  const painted = new Uint8Array(SIZE * SIZE * 4),
    hidden = { on: false };
  const fog = { near: { value: scene.fog.near }, far: { value: scene.fog.far }, haze: { value: scene.fog.color } },
    picture = groundTexture(painted);
  const FOG = 'uniform vec3 haze; uniform float near, far; varying vec3 w; varying float away;',
    VERT =
      'varying vec3 w; varying float away; void main(){ w=position; vec4 m=viewMatrix*vec4(position,1.); away=-m.z; gl_Position=projectionMatrix*m; }',
    LAY = `vec2 u=(w.xz+${LAND.half.toFixed(1)})/${(LAND.half * 2).toFixed(1)};`;
  const land = new THREE.BufferGeometry(),
    pos = new Float32Array(LAND.n * LAND.n * 3),
    idx = [];
  for (let j = 0; j < LAND.n; j++)
    for (let i = 0; i < LAND.n; i++) {
      const o = j * LAND.n + i,
        x = i * LAND.step - LAND.half,
        z = j * LAND.step - LAND.half;
      pos.set([x, 0, z], o * 3);
      if (i === LAND.n - 1 || j === LAND.n - 1 || Math.hypot(x, z) > 372) continue;
      idx.push(o, o + LAND.n, o + 1, o + 1, o + LAND.n, o + LAND.n + 1);
    }
  land.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  land.setIndex(idx);
  const ground = new THREE.Mesh(
    land,
    new THREE.ShaderMaterial({
      fog: false,
      uniforms: { map: { value: picture }, brush: { value: strokes() }, ...fog },
      vertexShader: VERT,
      fragmentShader: `${FOG} uniform sampler2D map, brush; void main(){ ${LAY} vec3 c=texture2D(map,u).rgb;
      float d=texture2D(brush,w.xz*.16).r*.6+texture2D(brush,w.zx*.043+.3).r*.4; c*=mix(1.,.55+d*.95,smoothstep(150.,20.,away));
      c=mix(c*1.22,haze,smoothstep(near,far,away)); gl_FragColor=vec4(c,1.); }`,
    }),
  );
  ground.frustumCulled = false;
  root.add(ground);
  const river = new THREE.BufferGeometry(),
    tint = {
      deep: { value: new THREE.Color() },
      shoal: { value: new THREE.Color() },
      streak: { value: new THREE.Color() },
      foamy: { value: new THREE.Color() },
      flow: { value: 1 },
    };
  function relief() {
    // the shape of the ground, and water wherever it dips low enough
    const wet = [];
    for (let j = 0; j < LAND.n; j++)
      for (let i = 0; i < LAND.n; i++) {
        const o = j * LAND.n + i,
          x = i * LAND.step - LAND.half,
          z = j * LAND.step - LAND.half;
        pos[o * 3 + 1] = heights[o];
        if (i === LAND.n - 1 || j === LAND.n - 1 || Math.hypot(x, z) > 372) continue;
        if (Math.min(heights[o], heights[o + 1], heights[o + LAND.n], heights[o + LAND.n + 1]) < WATER)
          for (const [a, b] of [
            [0, 0],
            [0, 1],
            [1, 0],
            [1, 0],
            [0, 1],
            [1, 1],
          ])
            wet.push(x + a * LAND.step, WATER, z + b * LAND.step);
      }
    land.attributes.position.needsUpdate = true;
    river.dispose();
    river.setAttribute('position', new THREE.BufferAttribute(new Float32Array(wet), 3));
    river.setDrawRange(0, wet.length / 3);
    for (const [k, c] of [
      ['deep', 'deep'],
      ['shoal', 'shoal'],
      ['streak', 'streak'],
      ['foamy', 'foam'],
    ])
      tint[k].value.set(...rgb(P.water[c]));
    tint.flow.value = P.water.flow;
  }
  const water = new THREE.Mesh(
    river,
    new THREE.ShaderMaterial({
      fog: false,
      uniforms: {
        map: { value: picture },
        bank: { value: null },
        time: shared.time,
        hero: shared.hero,
        ...tint,
        ...fog,
      },
      vertexShader: VERT,
      fragmentShader: `${FOG} uniform sampler2D map, bank; uniform float time, flow; uniform vec3 hero, deep, shoal, streak, foamy; void main(){ ${LAY} float d=texture2D(map,u).a;
      float a=texture2D(bank,w.xz*vec2(.018,.04)+vec2(-time*flow*.03,0.)).r, b=texture2D(bank,w.xz*vec2(.045,.09)+vec2(-time*flow*.055,a*.35)).r, f=a*.5+b*.5;
      vec3 c=mix(shoal,deep,smoothstep(.45,.9,d)); c=mix(c,streak,smoothstep(.52,.56,f)*.55); c=mix(c,foamy,smoothstep(.635,.65,f));
      float foam=smoothstep(.33,.3,d+(f-.5)*.35); c=mix(c,foamy,foam*.85);
      float r=length(w.xz-hero.xz); if(hero.y<w.y+2.2&&r<5.&&flow>0.) c=mix(c,vec3(.88,.92,.84),smoothstep(.75,.95,sin(r*4.5-time*9.))*smoothstep(5.,.6,r)*.8);
      c=pow(c,vec3(2.2)); c=mix(c,haze,smoothstep(near,far,away)); gl_FragColor=vec4(c,1.); }`,
    }),
  );
  water.frustumCulled = false;
  root.add(water);

  // Every kind of thing is one batch per level of detail, refilled each frame with what is in view.
  const batch = (make, mat, cap, ink = false) => {
    const geo = part(make()),
      m = new THREE.InstancedMesh(geo, mat, cap);
    m.frustumCulled = false;
    m.count = 0;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(m);
    let line = null;
    if (ink) {
      line = new THREE.InstancedMesh(geo, inkLine, 1);
      line.instanceMatrix = m.instanceMatrix;
      line.frustumCulled = false;
      root.add(line);
    }
    let n = 0;
    return {
      cap,
      reshape() {
        const g = part(make());
        m.geometry.dispose();
        m.geometry = g;
        if (line) line.geometry = g;
      },
      start() {
        n = 0;
      },
      add(a) {
        if (n < cap) m.instanceMatrix.array.set(a, n++ * 16);
      },
      end() {
        m.count = n;
        m.visible = n > 0;
        if (line) {
          line.count = n;
          line.visible = n > 0;
        }
        if (n) {
          m.instanceMatrix.clearUpdateRanges();
          m.instanceMatrix.addUpdateRange(0, n * 16);
          m.instanceMatrix.needsUpdate = true;
        }
      },
    };
  };
  const close = solid(true),
    distant = solid(false),
    makers = { pine, oak, birch, cactus, acacia, snag, willow, column },
    kinds = SPECIES.map((s) => makers[s.id]);
  const lods = kinds.map((k) => [
    batch(() => k(0), close, 130, true),
    batch(() => k(1), distant, 420),
    batch(() => k(2), distant, MOST_TREES),
  ]);
  const rocks = [batch(() => boulder(3, 3), close, 60, true), batch(() => boulder(3, 1), distant, 150)],
    stumps = batch(stump, close, 220),
    rubbles = batch(rubble, close, 90);
  const every = [...lods.flat(), ...rocks, stumps, rubbles];
  const mat = new THREE.Matrix4(),
    quat = new THREE.Quaternion(),
    tilt = new THREE.Quaternion(),
    axis = V(),
    at = V(),
    size = V();
  const place = (t) => {
    mat.compose(
      at.set(t.x, t.y, t.z),
      quat.setFromAxisAngle(UP, t.turn),
      t.stone ? size.set(t.r * 1.1, t.r * 0.8, t.r * 1.1) : size.set(t.h, t.h, t.h),
    );
    return new Float32Array(mat.elements);
  };
  let all = [],
    home = [];

  // Undergrowth, only round the camera and only when it is low enough to see it.
  const blade = (x, z, h, lean, turn, w, [a, b]) => {
    const g = new THREE.BufferGeometry(),
      c = Math.cos(turn),
      s = Math.sin(turn),
      p = [
        -w,
        0,
        0,
        w,
        0,
        0,
        w * 0.7,
        h * 0.55,
        lean * 0.35,
        -w,
        0,
        0,
        w * 0.7,
        h * 0.55,
        lean * 0.35,
        -w * 0.7,
        h * 0.55,
        lean * 0.35,
        -w * 0.7,
        h * 0.55,
        lean * 0.35,
        w * 0.7,
        h * 0.55,
        lean * 0.35,
        0,
        h,
        lean,
      ];
    const q = [];
    for (let i = 0; i < 27; i += 3) q.push(x + p[i] * c + p[i + 2] * s, p[i + 1], z - p[i] * s + p[i + 2] * c);
    g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
    g.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(Array.from({ length: 9 }, () => [0.1, 0.99, 0]).flat(), 3),
    );
    return paint(g, (k, i, y) => mix(k, a, b, y / h));
  };
  const tuft = (n, h, spread, w, cols, seed) => {
    const r = rng(seed);
    return Array.from({ length: n }, (_, i) =>
      blade(
        (r() - 0.5) * spread,
        (r() - 0.5) * spread,
        h * (0.65 + r() * 0.5),
        h * (0.25 + r() * 0.5),
        (i / n) * 6.28 + r(),
        w,
        cols,
      ),
    );
  };
  const fern = () => {
    const bits = [];
    for (let i = 0; i < 7; i++) {
      const turn = (i / 7) * 6.28;
      for (let k = 0; k < 4; k++) {
        const d = 0.12 + k * 0.17,
          y = 0.2 + Math.sin(k * 0.62) * 0.26,
          s = 0.2 - k * 0.035,
          g = new THREE.BufferGeometry(),
          v = [
            0,
            y,
            d - 0.07,
            -s,
            y - 0.05,
            d + 0.1,
            0,
            y + 0.02,
            d + 0.13,
            0,
            y,
            d - 0.07,
            0,
            y + 0.02,
            d + 0.13,
            s,
            y - 0.05,
            d + 0.1,
          ];
        g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
        g.setAttribute(
          'normal',
          new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [0, 1, 0.1]).flat(), 3),
        );
        g.rotateY(turn);
        bits.push([g, ['#3d6a34', '#4a7a3a', '#5c8c40', '#74a04a'][k]]);
      }
    }
    return bits;
  };
  const flower = () => [
    ...tuft(4, 0.34, 0.3, 0.018, ['#3f6a34', '#6f9a48'], 5),
    ...[
      [0, 0.36, 0.03],
      [0.13, 0.28, -0.08],
      [-0.12, 0.31, -0.05],
    ].flatMap(([x, y, z], i) => [
      [put(new THREE.OctahedronGeometry(0.06).scale(1, 0.45, 1), x, y, z), ['#f2ead0', '#e9c34e', '#d98aa0'][i]],
      [put(new THREE.OctahedronGeometry(0.024), x, y + 0.02, z), '#b9702a'],
    ]),
  ];
  const shroom = () =>
    [
      [0, 0, 0.17, 0.1],
      [0.14, 0.06, 0.11, 0.07],
      [-0.1, 0.1, 0.09, 0.06],
    ].flatMap(([x, z, h, r]) => [
      [put(new THREE.CylinderGeometry(r * 0.25, r * 0.35, h, 6), x, h / 2, z), '#e6dcc2'],
      [put(new THREE.SphereGeometry(r, 9, 5, 0, 6.3, 0, 1.6).scale(1, 0.75, 1), x, h - 0.01, z), '#b5482e'],
    ]);
  const bush = () => [
    clump(0, 0.3, 0, 0.42, 1, 0.1, LEAF.bush, 1),
    clump(0.36, 0.2, 0.1, 0.3, 1, 0.1, LEAF.bush, 3),
    clump(-0.3, 0.2, -0.16, 0.32, 1, 0.1, LEAF.bush, 5),
  ];
  const unleaf = ([g]) => {
    for (let i = 0; i < g.attributes.color.array.length; i++) g.attributes.color.array[i] -= LIFT * 2;
    return [g];
  }; // bushes are drawn by the plain material
  const grow = new THREE.MeshToonMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    gradientMap: close.gradientMap,
  });
  grow.onBeforeCompile = (s) => {
    // grass bows to the wind and parts round your feet, and grows in at the edge of sight
    Object.assign(s.uniforms, shared);
    s.vertexShader =
      COMMON +
      s.vertexShader
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed = position; vec4 at_ = instanceMatrix[3]; float t_ = time * 2.2 + at_.x * .5 + at_.z * .37;
      transformed *= smoothstep(${UNDER.toFixed(1)}, ${(UNDER * 0.7).toFixed(1)}, distance(at_.xyz, cameraPosition)); transformed.x += sin(t_) * .1 * position.y;`,
        )
        .replace(
          '#include <project_vertex>',
          `vec4 g_ = instanceMatrix * vec4(transformed, 1.); vec2 away_ = g_.xz - hero.xz; float by_ = length(away_) + .01; g_.xz += wind * position.y * .25 + away_ / by_ * smoothstep(1.7, .2, by_) * step(abs(hero.y - 1. - at_.y), 2.) * position.y * .9; vec4 mvPosition = viewMatrix * g_; gl_Position = projectionMatrix * mvPosition;`,
        );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;',
    );
  };
  const plants = [
    batch(() => tuft(9, 0.5, 0.5, 0.035, P.turf, 3), grow, 900),
    batch(fern, grow, 260),
    batch(flower, grow, 420),
    batch(shroom, grow, 80),
    batch(() => bush().map(unleaf), grow, 160),
    batch(() => tuft(8, 1.3, 0.6, 0.03, [P.turf[0], P.turf[1]], 9), grow, 140),
  ];
  const CELL = 1.55;
  let cellX = 1e9,
    cellZ = 1e9;
  function sow(cx, cz) {
    for (const p of plants) p.start();
    const i0 = Math.round(cx / CELL),
      j0 = Math.round(cz / CELL),
      n = Math.ceil(UNDER / CELL);
    for (let i = i0 - n; i <= i0 + n; i++)
      for (let j = j0 - n; j <= j0 + n; j++) {
        const q = grain(i, j, 41);
        if (q > 0.62) continue;
        const x = (i + grain(i, j, 42) - 0.5) * CELL,
          z = (j + grain(i, j, 43) - 0.5) * CELL;
        if ((x - cx) ** 2 + (z - cz) ** 2 > UNDER * UNDER || pathAt(x, z) < 2.2) continue;
        const y = groundAt(x, z),
          r = riverAt(x, z);
        if (y < WATER - 0.7) continue;
        // Shares of grass, fern, flowers, mushrooms and bushes, in that order; ferns keep to the shade and flowers to the light.
        let pick = grain(i, j, 44),
          k = -1;
        const thick = wooded(x, z),
          [grass, ferns, blooms, caps, bushes] = P.plants,
          shady = thick > 0.42;
        if (y < WATER + 0.9 && r < 15) {
          if (pick > 0.55 || P.hot) continue;
          k = 5;
        } else
          for (const [n, share] of [
            [3, caps],
            [1, shady ? ferns : ferns * 0.3],
            [2, shady ? blooms * 0.25 : blooms],
            [4, bushes * 0.4],
            [0, thick > 0.55 ? grass * 0.7 : grass * 2],
          ])
            if ((pick -= share) < 0) {
              k = n;
              break;
            }
        if (k < 0 || (y < WATER + 0.1 && k !== 5)) continue;
        const s = 0.75 + grain(i, j, 45) * 0.7;
        mat.compose(at.set(x, y - 0.04, z), quat.setFromAxisAngle(UP, grain(i, j, 46) * 6.28), size.set(s, s, s));
        plants[k].add(mat.elements);
      }
    for (const p of plants) p.end();
  }

  // A soft shadow straight below each flier, so height over the ground is plain to see.
  const spots = Array.from({ length: 8 }, () => {
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        uniforms: { k: { value: 0 } },
        vertexShader:
          'varying vec2 u; void main(){ u=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader:
          'uniform float k; varying vec2 u; void main(){ gl_FragColor=vec4(.02,.035,.025,k*smoothstep(1.,.55,length(u))); }',
      }),
    );
    m.renderOrder = 1;
    root.add(m);
    return m;
  });
  // --- Damage: trees that shiver, crack and come down ----------------------------
  const shaken = new Map(),
    falling = [];
  let world = null;
  const thuds = [];
  const frustum = new THREE.Frustum(),
    view = new THREE.Matrix4(),
    ball = new THREE.Sphere();
  let leaves = [];
  const used = () => new Set(trees.map((t) => t.kind));
  function* dress(place_, season) {
    P = palette(place_, season);
    LEAF = P.leaf;
    hidden.on = place_ === 'sky';
    root.visible = !hidden.on;
    if (hidden.on) return;
    shared.snow.value = P.snow;
    shared.bare.value = P.bare;
    relief();
    all = [...trees, ...stones];
    home = all.map(place);
    cellX = 1e9;
    yield 0.06;
    leaves = SPECIES.map((s) => new THREE.Color(P.leaf[s.id]?.[1] ?? (s.id === 'cactus' ? '#6d9058' : P.boulder[1])));
    for (const k of used())
      for (const l of lods[k]) {
        l.reshape();
        yield 0.1;
      }
    for (const b of [...rocks, stumps, rubbles, ...plants]) b.reshape();
    yield 0.2;
    for (const k of groundPicture(painted)) yield 0.2 + k * 0.8;
    picture.needsUpdate = true;
  }
  return {
    // Repaints everything for the land terrain.js now holds. Step through it to spread the work out, or drain it to do it at once.
    dress,
    get palette() {
      return P;
    },
    leaves: (id) => leaves[trees[id]?.kind ?? 0],
    crown: (id, out) => {
      const t = trees[id];
      return t ? out.set(t.x, t.y + t.h * 0.62, t.z) : null;
    },
    root: (id) => all[id],
    // What came to earth since this was last asked: [tree, where its crown landed].
    landed: () => thuds.splice(0),
    build(w) {
      world = w;
      shaken.clear();
      falling.length = 0;
      thuds.length = 0;
      cellX = 1e9;
    },
    event(e) {
      if (e.type === 'chip') shaken.set(e.root, { t: 0, dx: e.dx, dz: e.dz, k: 0.02 + e.worn * 0.04 });
      else if (e.type === 'fell' && !e.stone) {
        shaken.delete(e.root);
        falling.push({ tree: trees[e.root], dx: e.dx, dz: e.dz, a: 0.03, v: 0.12, rest: 0 });
      }
    },
    update(now, dt, camera, hero) {
      if (hidden.on) return;
      shared.time.value = now;
      shared.hero.value.set(hero.sx ?? hero.x, hero.sy ?? hero.y, hero.sz ?? hero.z);
      shared.wind.value.set(hero.wx ?? 0, hero.wz ?? 0);
      for (const b of every) b.start();
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const { x: cx, y: cy, z: cz } = camera.position,
        gone = world?.gone;
      for (let i = 0; i < all.length; i++) {
        const t = all[i],
          lost = gone?.has(i);
        ball.center.set(t.x, t.y + t.h * 0.5, t.z);
        ball.radius = t.stone ? t.r * 1.4 : t.h * 0.62;
        if (!frustum.intersectsSphere(ball)) continue;
        const d = Math.hypot(t.x - cx, ball.center.y - cy, t.z - cz) - ball.radius * 0.5;
        if (lost) {
          if (d < MID) (t.stone ? rubbles : stumps).add(home[i]);
          continue;
        }
        let m = home[i];
        const s = shaken.get(i);
        if (s) {
          s.t += dt;
          const a = Math.sin(s.t * 26) * Math.exp(-s.t * 5) * s.k;
          if (s.t > 1.2) shaken.delete(i);
          mat.compose(
            at.set(t.x, t.y, t.z),
            tilt.setFromAxisAngle(axis.set(s.dz, 0, -s.dx), a).multiply(quat.setFromAxisAngle(UP, t.turn)),
            t.stone ? size.set(t.r * 1.1, t.r * 0.8, t.r * 1.1) : size.setScalar(t.h),
          );
          m = mat.elements;
        }
        if (t.stone) rocks[d < NEAR ? 0 : 1].add(m);
        else lods[t.kind][d < NEAR ? 0 : d < MID ? 1 : 2].add(m);
      }
      for (let i = falling.length - 1; i >= 0; i--) {
        // topples, bounces once, lies a while, then sinks into the moss
        const f = falling[i],
          t = f.tree;
        f.v += (0.5 + Math.sin(f.a) * 3.4) * dt * (f.rest ? 0 : 1);
        f.a += f.v * dt;
        const tx = t.x + f.dx * t.h * 0.7,
          tz = t.z + f.dz * t.h * 0.7,
          slope = Math.atan2(groundAt(tx, tz) - t.y, t.h * 0.7),
          flat = Math.PI / 2 - slope - 0.1;
        if (!f.rest && f.a > flat) {
          f.a = flat;
          if (f.v > 0.9) {
            if (!f.hit) thuds.push([t, tx, groundAt(tx, tz) + 1, tz]);
            f.hit = true;
            f.v *= -0.2;
          } else {
            f.v = 0;
            f.rest = 0.001;
          }
        }
        if (f.rest) f.rest += dt;
        if (f.rest > 14) {
          falling.splice(i, 1);
          continue;
        }
        const sink = (Math.max(0, f.rest - 9) / 5) * t.crown * 1.6;
        axis.set(f.dz, 0, -f.dx);
        mat.compose(
          at.set(t.x, t.y + t.h * 0.04 - sink, t.z),
          tilt.setFromAxisAngle(axis, f.a).multiply(quat.setFromAxisAngle(UP, t.turn)),
          size.setScalar(t.h),
        );
        lods[t.kind][Math.hypot(t.x - cx, t.y - cy, t.z - cz) < NEAR * 1.6 ? 0 : 1].add(mat.elements);
      }
      for (const b of every) b.end();
      spots.forEach((s, i) => {
        const m = world?.mages[i],
          y = m ? Math.max(WATER, groundAt(m.sx ?? m.x, m.sz ?? m.z)) : 0,
          up = m?.alive !== false && m ? (m.sy ?? m.y) - y : 99;
        s.visible = !!m && up < 60;
        if (!s.visible) return;
        const x = m.sx ?? m.x,
          z = m.sz ?? m.z,
          n = axis
            .set(groundAt(x - 0.8, z) - groundAt(x + 0.8, z), 1.6, groundAt(x, z - 0.8) - groundAt(x, z + 0.8))
            .normalize();
        s.position.set(x, y + 0.06, z).addScaledVector(n, 0.02);
        s.quaternion.setFromUnitVectors(UP, n);
        s.scale.setScalar(0.62 + up * 0.035);
        s.material.uniforms.k.value = 0.62 * Math.max(0.12, 1 - up / 60);
        s.updateMatrixWorld();
      });
      const low = cy < CANOPY + 12;
      for (const p of plants)
        if (!low) {
          p.start();
          p.end();
        }
      if (!low) cellX = 1e9;
      else {
        const i = Math.round(cx / 4),
          j = Math.round(cz / 4);
        if (i !== cellX || j !== cellZ) {
          cellX = i;
          cellZ = j;
          sow(i * 4, j * 4);
        }
      }
    },
    set bank(t) {
      water.material.uniforms.bank.value = t;
    },
  };
}
