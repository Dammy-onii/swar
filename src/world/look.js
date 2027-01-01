// Shared colours, cel shading and ink.
import * as THREE from 'three';
import { by } from './detail.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const COLORS = { fire: '#ff5a14', frost: '#4fcaff', storm: '#a955ff' };
// Magic is coloured by side, so a glance says whose shot it is.
export const TEAM = [
  { glow: '#00e58a', core: '#e6fff4', dark: '#04130f' },
  { glow: '#ff1fc4', core: '#fff0fc', dark: '#170417' },
];

// How light falls off round a shape: a soft roll from shade into sun, with no hard edge.
const RAMP = 64,
  steps = new THREE.DataTexture(
    Uint8Array.from({ length: RAMP }, (_, i) => {
      const k = Math.max(0, Math.min(1, (i / (RAMP - 1) - 0.34) / 0.6));
      return 84 + 171 * k * k * (3 - 2 * k);
    }),
    RAMP,
    1,
    THREE.RedFormat,
  );
steps.minFilter = steps.magFilter = THREE.LinearFilter;
steps.needsUpdate = true;
export const cel = (color, extra) => new THREE.MeshToonMaterial({ color, gradientMap: steps, ...extra });
export const glow = (color, power = 1, extra) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), fog: false, ...extra });

// What a thing is made of decides the colour of its shadow: skin warms, pale cloth turns lavender, dark cloth blue, gold brown.
// Each is a tint for the lit colour. Cloth has one for pale and one for dark.
export const KIND = { cloth: 0, skin: 1, hair: 2, metal: 3, leather: 4, stone: 5, wood: 6 };
const SHADES = [
    null,
    [0.86, 0.58, 0.54],
    [0.6, 0.58, 0.78],
    [0.56, 0.38, 0.36],
    [0.5, 0.42, 0.56],
    [0.5, 0.52, 0.66],
    [0.5, 0.42, 0.46],
  ],
  PALE_CLOTH = [0.6, 0.57, 0.76],
  DARK_CLOTH = [0.46, 0.5, 0.72];
const known = new Map(); // colours that are always the same stuff
export const dye = (kind, ...colors) => colors.forEach((c) => known.set(new THREE.Color(c).getHex(), KIND[kind]));
dye('metal', '#d8cba8');
// Fills in `shade` from `color`: the colour in shadow, and which kind of stuff it is.
export function tone(geo, kind) {
  const c = geo.attributes.color.array,
    n = c.length / 3,
    out = new Float32Array(n * 4),
    k = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const r = c[i * 3],
      g = c[i * 3 + 1],
      b = c[i * 3 + 2],
      of = kind === undefined ? (known.get(k.setRGB(r, g, b).getHex()) ?? 0) : KIND[kind],
      pale = Math.min(1, (r * 0.21 + g * 0.72 + b * 0.07) * 2.2),
      tint = SHADES[of] ?? PALE_CLOTH.map((p, j) => DARK_CLOTH[j] + (p - DARK_CLOTH[j]) * pale);
    out.set([r * tint[0], g * tint[1], b * tint[2], of / 4], i * 4);
  }
  geo.setAttribute('shade', new THREE.BufferAttribute(out, 4));
  return geo;
}

// Ink line: the same shape pushed outward, with a width that holds up at a distance, in a dark tint of what it runs round.
export const ink = new THREE.MeshBasicMaterial({ color: '#141512', side: THREE.BackSide });
ink.onBeforeCompile = (s) => {
  s.fragmentShader = `varying vec3 vInk;\n${s.fragmentShader}`.replace(
    '#include <color_fragment>',
    'diffuseColor.rgb = diffuseColor.rgb * .75 + vInk;',
  );
  s.vertexShader = `attribute vec4 shade; varying vec3 vInk;\n${s.vertexShader}`.replace(
    '#include <project_vertex>',
    'vInk = shade.rgb * (abs(shade.a - .25) < .1 ? .24 : .13);\n#include <project_vertex>',
  );
  s.vertexShader = s.vertexShader.replace(
    '#include <begin_vertex>',
    'float far_ = -(modelViewMatrix * vec4(position, 1.)).z; vec3 transformed = position + normalize(normal) * (abs(shade.a - .56) < .02 ? .1 : 1.) * clamp(far_ * .0011, .0022, .03 * max(1., length(modelMatrix[0].xyz) * .5)) / length(modelMatrix[0].xyz);',
  );
};
// Puts a figure on the stage or takes it off. Those waiting in the wings are out of the scene altogether, so they cost nothing.
export const present = (root, scene, on) => {
  root.visible = on;
  if (on && root.parent !== scene) scene.add(root);
  else if (!on) root.removeFromParent();
};
// Ink is thinner than a pixel from far off, and is then not worth drawing twice for.
export function outliner(root) {
  let lines = null,
    shown = true;
  return (far) => {
    const on = far < by([110, 80, 55, 40]);
    if (on === shown) return;
    if (!lines) {
      lines = [];
      root.traverse((o) => o.material === ink && lines.push(o));
    }
    shown = on;
    for (const l of lines) l.visible = on;
  };
}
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
export const part = (bits) => tone(joined(bits), bits.kind);
const joined = (bits) =>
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
// Light thrown by magic: one flare at a time, the strongest, which everything near it is lit by.
export const flare = {
  flareAt: { value: new THREE.Vector4(0, -1e4, 0, 0) }, // where, and how strong
  flareHue: { value: new THREE.Color() },
};
export const FLARE = `uniform vec4 flareAt; uniform vec3 flareHue;
  vec3 flareOn(vec3 p, float reach) { float d = distance(p, flareAt.xyz) / reach; return flareHue * flareAt.w / (1. + d * d * 9.) * smoothstep(1.6, .2, d); }\n`;
// Smooth noise in space, for grain, folds and wear.
export const NOISE3 = `float h3_(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3_(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
    return mix(mix(mix(h3_(i),h3_(i+vec3(1,0,0)),f.x),mix(h3_(i+vec3(0,1,0)),h3_(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(h3_(i+vec3(0,0,1)),h3_(i+vec3(1,0,1)),f.x),mix(h3_(i+vec3(0,1,1)),h3_(i+1.),f.x),f.y),f.z); }\n`;
// How a figure is lit, by what each part is made of: wool creases and drinks the light, leather is grained and dully polished,
// metal is worn and mirrors the sky and the ground, hair shines in bands, and skin lets a little light through.
// Its shapes must carry `shade`; see tone.
export const rimmed = (mat) => {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, flare);
    s.vertexShader = `attribute vec4 shade; varying vec4 vTone; varying vec3 vOwn;\n${s.vertexShader}`.replace(
      '#include <project_vertex>',
      'vTone = shade; vOwn = position * (shade.a > 1.1 ? length(modelMatrix[0].xyz) : 1.);\n#include <project_vertex>',
    );
    s.fragmentShader = `varying vec4 vTone; varying vec3 vOwn; ${NOISE3} ${FLARE}\n${s.fragmentShader}`.replace(
      '#include <opaque_fragment>',
      `vec3 eye_ = normalize(vViewPosition), sun_ = directionalLights[0].direction, up_ = viewMatrix[1].xyz;
      float kind_ = floor(vTone.a * 4. + .5);
      float cloth_ = step(kind_, .5), skin_ = step(.5, kind_) * step(kind_, 1.5), hair_ = step(1.5, kind_) * step(kind_, 2.5);
      float metal_ = step(2.5, kind_) * step(kind_, 3.5), hide_ = step(3.5, kind_) * step(kind_, 4.5);
      float stone_k = step(4.5, kind_) * step(kind_, 5.5), wood_ = step(5.5, kind_), rough_ = stone_k + wood_;
      float near_ = smoothstep(mix(16., 90., rough_), mix(5., 12., rough_), vViewPosition.z);
      // Relief: creases in cloth, grain in hide, dents in metal, strands in hair.
      float relief_ = 0., grain_ = .5;
      if (near_ > 0.) {
        if (hair_ > .5) { grain_ = n3_(vOwn * vec3(150., 9., 150.)); relief_ = grain_ * .0016; }
        else if (rough_ > .5) { // rock lies in beds and is pitted; timber is split along its length
          float bed_ = n3_(vOwn * mix(vec3(1.1, 3.4, 1.1), vec3(16., 1.6, 16.), wood_)), pit_ = n3_(vOwn * mix(vec3(5.5), vec3(44., 3., 44.), wood_));
          grain_ = bed_ * .6 + pit_ * .4; relief_ = bed_ * mix(.16, .008, wood_) + pit_ * mix(.035, .003, wood_);
        }
        else if (skin_ < .5) {
          float big_ = n3_(vOwn * vec3(13., 7., 13.) + 3.), small_ = n3_(vOwn * mix(95., 60., hide_));
          grain_ = small_; relief_ = big_ * (cloth_ * .016 + hide_ * .007 + metal_ * .002) + small_ * (cloth_ * .0006 + hide_ * .0022 + metal_ * .0004);
        }
      }
      vec3 dx_ = dFdx(-vViewPosition), dy_ = dFdy(-vViewPosition), r1_ = cross(dy_, normal), r2_ = cross(normal, dx_);
      float det_ = dot(dx_, r1_);
      vec3 n_ = normalize(abs(det_) * normal - near_ * sign(det_) * (dFdx(relief_) * r1_ + dFdy(relief_) * r2_) + 1e-9 * normal);
      float turned_ = dot(n_, sun_), rim_ = 1. - clamp(dot(eye_, n_), 0., 1.), sky_ = dot(n_, up_) * .5 + .5;
      vec3 sunny_ = directionalLights[0].color * .318, air_ = mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, sky_) * .318;
      vec3 own_ = diffuseColor.rgb * (1. + (grain_ - .5) * near_ * (cloth_ * .16 + hide_ * .3 + hair_ * .5 + metal_ * .14 + stone_k * .75 + wood_ * .9));
      vec3 dark_ = vTone.rgb;
      #ifdef USE_MAP
        dark_ *= sampledDiffuseColor.rgb;
      #endif
      float wrap_ = .18 + skin_ * .2 + hair_ * .1, lit_ = clamp((turned_ + wrap_) / (1. + wrap_), 0., 1.);
      lit_ = mix(lit_, smoothstep(0., .8, lit_), .6);
      vec3 body_ = mix(dark_ * .78, own_, lit_) * (sunny_ * (.35 + .65 * lit_) + air_ * mix(.72, 1.12, sky_));
      body_ += own_ * vec3(.5, .12, .06) * skin_ * smoothstep(.0, .22, lit_) * smoothstep(.55, .22, lit_) * .5; // light through skin
      vec3 half_ = normalize(sun_ + eye_);
      float shine_ = max(0., dot(n_, half_));
      body_ += (own_ * .5 + .1) * hide_ * pow(shine_, 22.) * sunny_ * .55;
      body_ += own_ * cloth_ * pow(rim_, 2.6) * air_ * .55; // the nap of the wool
      if (hair_ > .5) { // two bands, one pale and one in the hair's own colour
        vec3 along_ = normalize(up_ - n_ * dot(up_, n_)); float t1_ = dot(along_, normalize(half_ + n_ * (grain_ - .5) * .28));
        float t2_ = dot(along_, normalize(half_ + n_ * (.16 + (grain_ - .5) * .3)));
        body_ += (vec3(.34) * pow(max(0., 1. - t1_ * t1_), 70.) + own_ * .5 * pow(max(0., 1. - t2_ * t2_), 24.)) * smoothstep(-.1, .5, turned_) * sunny_;
      }
      if (metal_ > .5) {
        float m_ = dot(reflect(-eye_, n_), up_), worn_ = near_ * smoothstep(.62, .8, n3_(vOwn * 21.));
        vec3 seen_ = mix(vec3(.16, .15, .13), vec3(.62, .68, .74), smoothstep(-.12, .3, m_)) + vec3(.55, .5, .4) * smoothstep(.45, .95, m_);
        body_ = own_ * (.24 + .3 * lit_) * (sunny_ + air_) * .7 + mix(own_, vec3(dot(own_, vec3(.33))), .18) * seen_ * 1.15;
        body_ += (own_ * .7 + .3) * pow(shine_, 90.) * sunny_ * 1.6; body_ *= 1. - worn_ * .34;
      }
      body_ += (own_ * .5 + .05) * (1. - skin_ * .7) * pow(rim_, 3.) * smoothstep(-.2, .5, dot(n_, up_)) * air_ * .6;
      vec3 toFlare_ = (viewMatrix * vec4(flareAt.xyz, 1.)).xyz + vViewPosition;
      float far_ = length(toFlare_) / 14.;
      body_ += (own_ + .06) * flareHue * flareAt.w * (.25 + .75 * max(0., dot(n_, normalize(toFlare_ + 1e-4)))) / (1. + far_ * far_ * 9.) * smoothstep(1.6, .2, far_);
      outgoingLight = body_ + totalEmissiveRadiance;
#include <opaque_fragment>`,
    );
  };
  mat.customProgramCacheKey = () => 'rim';
  return mat;
};

// Stone that has been struck: splits run through it and pieces are broken out, more of both the more `worn` it is, from 0 to 1.
// Drawn from the shape's own coordinates, so nothing swims as it moves.
const SPLITS = `
vec3 cell_(vec3 p){ p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453); }
vec2 splits_(vec3 p){ p+=.16*sin(p.yzx*5.+1.3); vec3 i=floor(p), f=fract(p); float a=9., b=9., id=0.;
  for(int x=-1;x<2;x++) for(int y=-1;y<2;y++) for(int z=-1;z<2;z++){ vec3 g=vec3(x,y,z), h=cell_(i+g), r=g+h-f; float d=dot(r,r); if(d<a){ b=a; a=d; id=h.x; } else if(d<b) b=d; }
  return vec2(sqrt(b)-sqrt(a), id); }
`;
export const fractured = (mat, worn) => {
  const was = mat.onBeforeCompile,
    key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (s, r) => {
    was(s, r);
    s.uniforms.worn = { value: worn };
    s.vertexShader = `varying vec3 stone_;\n${s.vertexShader}`.replace(
      '#include <project_vertex>',
      'stone_ = position;\n#include <project_vertex>',
    );
    s.fragmentShader = `uniform float worn; varying vec3 stone_; ${SPLITS}\n${s.fragmentShader}`.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec2 s_ = splits_(stone_ * 2.1 + 3.); float w_ = .035 + worn * .055;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.25 + .05, step(s_.y, worn * .38) * step(w_, s_.x));
      diffuseColor.rgb *= mix(1., .16, step(s_.x, w_) * step(s_.y, .25 + worn * .8));`,
    );
  };
  mat.customProgramCacheKey = () => `${key} fractured${worn}`;
  return mat;
};
