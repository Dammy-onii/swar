// What is left of the battles that came before: standards still flying, stakes set against a charge, spears where they fell,
// and smoke going up in the distance. Nothing here stops a shot, so all of it is thin, and all of it goes down when struck.
import * as THREE from 'three';
import { WATER, groundAt } from '../rules/terrain.js';
import { clock } from './forms.js';
import { cel, dye, ink, part, put, rimmed, tone } from './look.js';

const RED = '#a8281c',
  POLE = '#5a4130',
  IRON = '#7f888d';
dye('wood', POLE, '#6e4e35', '#b89468');
dye('metal', IRON, '#c9a25a');
dye('stone', '#7d7a68');
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pole = (r0, r1, h, seg = 8) => new THREE.CylinderGeometry(r0, r1, h, seg).translate(0, h / 2, 0);
const spear = (h) => [
  [pole(0.022, 0.026, h), POLE],
  [put(new THREE.OctahedronGeometry(1).scale(0.06, 0.2, 0.018), 0, h + 0.14, 0), IRON],
  [put(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 8), 0, h - 0.02, 0), IRON],
];
const lean = (bits, x, z, rx, rz) => bits.map(([g, c]) => [put(g, x, -0.12, z, rx, 0, rz), c]);

// Each is one shape standing on y = 0.
const KINDS = {
  standard: () => [
    [pole(0.035, 0.055, 5.2, 10), POLE],
    [put(new THREE.CylinderGeometry(0.03, 0.03, 1.35, 8).rotateZ(Math.PI / 2), 0, 4.85, 0), POLE],
    ...[-1, 1].map((s) => [put(new THREE.SphereGeometry(0.06, 10, 8), s * 0.69, 4.85, 0), '#c9a25a']),
    [put(new THREE.OctahedronGeometry(1).scale(0.11, 0.32, 0.03), 0, 5.5, 0), IRON],
    ...Array.from({ length: 6 }, (_, i) => [
      put(new THREE.DodecahedronGeometry(0.17 + (i % 3) * 0.04), Math.cos(i) * 0.24, 0.05, Math.sin(i) * 0.24, i, i),
      '#7d7a68',
    ]),
  ],
  // sharpened stakes, lashed in a row
  stakes: () => [
    ...Array.from({ length: 6 }, (_, i) => {
      const x = (i - 2.5) * 0.52;
      return [
        [
          put(pole(0.055, 0.085, 1.75, 9), x, -0.1, 0.35 * (i % 2 ? 1 : -1), i % 2 ? -0.62 : 0.62),
          i % 3 ? '#6e4e35' : POLE,
        ],
        [
          put(
            new THREE.ConeGeometry(0.055, 0.28, 9).translate(0, 1.88, 0),
            x,
            -0.1,
            0.35 * (i % 2 ? 1 : -1),
            i % 2 ? -0.62 : 0.62,
          ),
          '#b89468',
        ],
      ];
    }).flat(),
    [put(new THREE.CylinderGeometry(0.065, 0.065, 3.3, 9).rotateZ(Math.PI / 2), 0, 0.42, 0), POLE],
    ...[-2, -1, 0, 1, 2].map((i) => [
      put(new THREE.TorusGeometry(0.085, 0.022, 6, 12).rotateY(Math.PI / 2), i * 0.52, 0.42, 0),
      '#a58a5f',
    ]),
  ],
  // spears, a sword and a shield where someone fell
  fallen: () => [
    ...lean(spear(1.9), 0, 0, 0.22, 0.16),
    ...lean(spear(1.7), 0.55, 0.3, -0.3, -0.34),
    [put(new THREE.SphereGeometry(0.85, 24, 6, 0, 6.2832, 0, 0.62), -0.5, -0.56, 0.35, 0.3, 0, 0.28), RED],
    [
      put(
        new THREE.TorusGeometry(0.49, 0.035, 6, 28).rotateX(Math.PI / 2),
        -0.5 - 0.19,
        0.12,
        0.35 + 0.19,
        0.3,
        0,
        0.28,
      ),
      IRON,
    ],
    [put(new THREE.SphereGeometry(0.1, 12, 8), -0.5 - 0.235, 0.26, 0.35 + 0.245), IRON],
    [put(new THREE.OctahedronGeometry(1).scale(0.045, 0.62, 0.014), 0.2, 0.42, -0.5, 0.2, 0, -0.18), IRON],
    [put(new THREE.BoxGeometry(0.34, 0.045, 0.05), 0.33, 1.04, -0.37, 0.2, 0, -0.18), '#c9a25a'],
    [put(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 8), 0.36, 1.17, -0.345, 0.2, 0, -0.18), POLE],
  ],
};
const CAMPS = 11;
const COUNT = { standard: CAMPS, stakes: CAMPS * 2, fallen: CAMPS * 2 };

// The cloth hangs from the yard, tears along the foot, and never stops moving.
function flagGeo() {
  const g = new THREE.PlaneGeometry(1.2, 2.3, 24, 46).translate(0, -1.15, 0),
    p = g.attributes.position,
    col = new Float32Array(p.count * 3),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / 0.6,
      y = -p.getY(i) / 2.3;
    if (y > 0.95) p.setY(i, p.getY(i) + 0.42 * (1 - Math.abs((Math.abs(x) % 0.5) / 0.25 - 1)));
    const chevron =
      [0.34, 0.48].some((at) => Math.abs(y - at - Math.abs(x) * 0.2) < 0.035 && Math.abs(x) < 0.68) ||
      Math.abs(x) > 0.9;
    c.set(chevron ? '#dcb968' : RED).toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return tone(g, 'cloth');
}
const smokeMat = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: clock },
    // a card that turns to face you about its own height
    vertexShader: `varying vec2 u; void main(){ u=uv; vec4 o=modelMatrix*vec4(0.,position.y,0.,1.); vec3 s=normalize(cross(vec3(0.,1.,0.),cameraPosition-o.xyz));
      gl_Position=projectionMatrix*viewMatrix*vec4(o.xyz+s*position.x*(.35+uv.y*1.1)+vec3(1.,0.,.4)*uv.y*uv.y*22.,1.); }`,
    fragmentShader: `uniform float time; varying vec2 u;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }
      void main(){ vec2 q=vec2(u.x*3.,u.y*7.-time*.22); float d=n(q)*.55+n(q*2.3+3.)*.3+n(q*5.)*.15; float edge=1.-abs(u.x-.5)*2.;
      float a=smoothstep(.16,.46,d*edge*1.6)*smoothstep(0.,.04,u.y)*smoothstep(1.,.4,u.y)*.85; if(a<.01) discard;
      vec3 c=mix(vec3(.045,.04,.04),vec3(.26,.24,.23),d*.8+u.y*.35); c+=vec3(.9,.3,.06)*smoothstep(.1,0.,u.y)*d; gl_FragColor=vec4(c,a); }`,
  });

export function createWarfield(scene) {
  const group = new THREE.Group(),
    mat = rimmed(cel('#ffffff', { vertexColors: true })),
    sets = {};
  scene.add(group);
  const dummy = new THREE.Object3D(),
    sink = new THREE.Matrix4().makeScale(0, 0, 0);
  const batch = (geo, material, n, line) => {
    const m = new THREE.InstancedMesh(geo, material, n);
    m.frustumCulled = false;
    m.castShadow = false;
    const outline = line && new THREE.InstancedMesh(geo, ink, n);
    if (outline) {
      outline.frustumCulled = false;
      outline.instanceMatrix = m.instanceMatrix; // both follow the same places
      group.add(outline);
    }
    group.add(m);
    return m;
  };
  for (const [k, make] of Object.entries(KINDS)) sets[k] = batch(part(make()), mat, COUNT[k], false);
  const flagMat = rimmed(cel('#ffffff', { vertexColors: true, side: THREE.DoubleSide }));
  const compile = flagMat.onBeforeCompile;
  flagMat.onBeforeCompile = (s, r) => {
    compile?.call(flagMat, s, r);
    s.uniforms.beat = clock;
    s.vertexShader = `uniform float beat;\n${s.vertexShader}`.replace(
      '#include <begin_vertex>',
      `vec3 transformed = position; float hang = -position.y / 2.3, when = beat * 3.1 + instanceMatrix[3].x;
      transformed.z += hang * (.34 + .16 * sin(when + position.y * 2.6 + position.x) + .05 * sin(when * 2.7 - position.y * 5.));`,
    );
  };
  flagMat.customProgramCacheKey = () => 'warfield-flag';
  const flags = batch(flagGeo(), flagMat, CAMPS, false);
  const card = new THREE.PlaneGeometry(30, 96, 1, 12).translate(0, 48, 0),
    fumes = smokeMat(),
    columns = [0, 1, 2].map(() => {
      const m = new THREE.Mesh(card, fumes);
      m.frustumCulled = false;
      m.renderOrder = 2;
      group.add(m);
      return m;
    });
  let props = []; // { set, i, x, y, z, turn, tip, fall }

  const lay = (p) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.turn, 0, 'YXZ');
    dummy.rotateOnWorldAxis(p.axis, p.tip);
    dummy.scale.setScalar(p.size);
    dummy.updateMatrix();
    p.set.setMatrixAt(p.i, dummy.matrix);
    p.set.instanceMatrix.needsUpdate = true;
    if (p.flag) {
      dummy.translateY(4.85 * p.size);
      dummy.translateZ(0.05);
      dummy.updateMatrix();
      flags.setMatrixAt(p.i, p.tip > 1.2 ? sink : dummy.matrix); // fallen, the cloth lies under the pole
      flags.instanceMatrix.needsUpdate = true;
    }
  };
  return {
    build(w) {
      props = [];
      group.visible = !w.bare;
      if (w.bare) return;
      const r = rng((w.seed % 2147483000) + 17),
        used = { standard: 0, stakes: 0, fallen: 0 };
      const add = (kind, x, z, turn, size = 1) => {
        const y = groundAt(x, z),
          steep = Math.hypot(groundAt(x + 1, z) - y, groundAt(x, z + 1) - y);
        if (used[kind] >= COUNT[kind] || y < WATER + 0.3 || steep > 0.75) return;
        props.push({
          set: sets[kind],
          i: used[kind]++,
          x,
          y,
          z,
          turn,
          size,
          flag: kind === 'standard',
          tall: kind === 'standard' ? 5 : 1.6,
          tip: 0,
          v: 0,
          fall: false,
          axis: new THREE.Vector3(1, 0, 0),
        });
      };
      for (let c = 0; c < CAMPS; c++) {
        // the first few stand close enough to be seen at once
        const a = c * 2.4 + r() * 0.7,
          d = c < 4 ? 24 + c * 13 : 70 + r() * (w.radius * 0.72 - 70),
          x = Math.cos(a) * d,
          z = Math.sin(a) * d,
          face = Math.atan2(-x, -z) + (r() - 0.5) * 0.8;
        add('standard', x, z, face, 0.9 + r() * 0.25);
        for (const s of [-1, 1])
          add(
            'stakes',
            x + Math.cos(face) * s * 4 + Math.sin(face) * 2.5,
            z - Math.sin(face) * s * 4 + Math.cos(face) * 2.5,
            face + s * 0.25,
          );
        for (let i = 0; i < 2; i++) add('fallen', x + (r() - 0.5) * 13, z + (r() - 0.5) * 13, r() * 6.28);
      }
      for (const [k, m] of Object.entries(sets)) m.count = used[k];
      flags.count = used.standard;
      props.forEach(lay);
      columns.forEach((m, i) => {
        const a = i * 2.1 + r() * 1.2,
          d = w.radius * (0.55 + r() * 0.3),
          x = Math.cos(a) * d,
          z = Math.sin(a) * d;
        m.position.set(x, Math.max(WATER, groundAt(x, z)) - 1, z);
        m.updateMatrixWorld();
      });
    },
    // Something struck or burst at a point: whatever is thin enough goes over, away from the blow.
    hit(x, y, z, r) {
      for (const p of props)
        if (!p.fall && Math.hypot(p.x - x, p.z - z) < r && y > p.y - 1 && y < p.y + p.tall + r) {
          p.fall = true;
          p.axis.set(p.z - z, 0, x - p.x);
          if (p.axis.lengthSq() < 1e-4) p.axis.set(1, 0, 0);
          p.axis.normalize();
        }
    },
    update(dt) {
      for (const p of props)
        if (p.fall && p.tip < 1.5) {
          p.v += (1.2 + p.tip * 6) * dt;
          p.tip = Math.min(1.5, p.tip + p.v * dt);
          lay(p);
        }
    },
  };
}
