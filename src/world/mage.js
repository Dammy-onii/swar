// Flying mages: a jointed figure with a spell-rifle. Each joint is one painted, outlined mesh.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { cel, glow, ink, inked, part, put, rimmed, TEAM, COLORS } from './look.js';
import { MAX_SPEED, ROLL_TIME, strikeTime } from '../rules/sim.js';

export const LOOKS = {
  player: {
    coat: '#2f6a70',
    dark: '#1d3b45',
    trousers: '#46505a',
    trim: '#d8b468',
    skin: '#f0c4a0',
    hair: '#e8e4da',
    eye: '#00b98a',
    scarf: '#c23a30',
    hairStyle: 'short',
  },
  cinder: {
    coat: '#8c3527',
    dark: '#40211d',
    trousers: '#54433a',
    trim: '#e3a04a',
    skin: '#d8a27c',
    hair: '#3b2420',
    eye: '#ff8a2a',
    scarf: '#e0a13c',
    hairStyle: 'wild',
  },
  rime: {
    coat: '#b9cad2',
    dark: '#5b7285',
    trousers: '#53677a',
    trim: '#f4f6f4',
    skin: '#efdcd2',
    hair: '#8fb4cf',
    eye: '#39b8ef',
    scarf: '#eef4f6',
    hairStyle: 'tail',
  },
  volt: {
    coat: '#4c4377',
    dark: '#292544',
    trousers: '#3a3a55',
    trim: '#e9cf4e',
    skin: '#a8754f',
    hair: '#e2c544',
    eye: '#ffe23c',
    scarf: '#e9cf4e',
    hairStyle: 'wild',
  },
  marshal: {
    coat: '#7a1f2c',
    dark: '#2a1118',
    trousers: '#33262b',
    trim: '#f0c65a',
    skin: '#c99a80',
    hair: '#2a1a1c',
    eye: '#ff4a6a',
    scarf: '#f0c65a',
    hairStyle: 'tail',
    size: 1.2,
    crown: true,
  },
  noctis: {
    coat: '#2b2831',
    dark: '#17151d',
    trousers: '#2f2d37',
    trim: '#d9cfb4',
    skin: '#d9cdd0',
    hair: '#19161f',
    eye: '#ff2ad0',
    scarf: '#7a1634',
    hairStyle: 'tail',
  },
};

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lathe = (pts, seg = 14) =>
  new THREE.LatheGeometry(
    pts.map((p) => new THREE.Vector2(...p)),
    seg,
  );
const UP = V(0, 1, 0);

function face(look, evil) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  for (const s of [-1, 1]) {
    g.save();
    g.translate(256 + s * 88, 262);
    g.scale(s, 1);
    g.fillStyle = '#fbfaf5';
    g.beginPath();
    g.ellipse(0, 4, 46, evil ? 40 : 50, 0, 0, 7);
    g.fill();
    g.save();
    g.clip();
    const ir = g.createLinearGradient(0, -46, 0, 50);
    ir.addColorStop(0, '#12161a');
    ir.addColorStop(0.45, look.eye);
    ir.addColorStop(1, '#ffffff');
    g.fillStyle = ir;
    g.beginPath();
    g.ellipse(-4, 6, evil ? 22 : 31, evil ? 28 : 44, 0, 0, 7);
    g.fill();
    g.fillStyle = '#0d1114';
    g.beginPath();
    g.ellipse(-4, 4, 11, evil ? 13 : 19, 0, 0, 7);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(-4 + 13 * s, -14, 9, 11, 0, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(40,30,40,.28)';
    g.fillRect(-60, -60, 120, 26);
    g.restore();
    g.strokeStyle = '#17130f';
    g.lineCap = 'round';
    g.lineWidth = 15;
    g.beginPath();
    g.moveTo(-46, evil ? -18 : -26);
    g.quadraticCurveTo(0, evil ? -44 : -64, 52, evil ? -34 : -16);
    g.stroke();
    g.lineWidth = 9;
    g.strokeStyle = look.hairLine ?? '#2a211d';
    g.beginPath();
    g.moveTo(-48, evil ? -52 : -78);
    g.quadraticCurveTo(4, evil ? -88 : -98, 54, evil ? -96 : -82);
    g.stroke();
    g.restore();
  }
  for (const s of [-1, 1]) {
    // warmth in the cheeks, a crease over the lid, lashes at the corner
    const b = g.createRadialGradient(256 + s * 112, 338, 4, 256 + s * 112, 338, 46);
    b.addColorStop(0, 'rgba(214,92,72,.34)');
    b.addColorStop(1, 'rgba(214,92,72,0)');
    g.fillStyle = b;
    g.fillRect(256 + s * 112 - 50, 288, 100, 100);
    g.save();
    g.translate(256 + s * 88, 262);
    g.scale(s, 1);
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(70,36,28,.55)';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(-34, evil ? -44 : -58);
    g.quadraticCurveTo(6, evil ? -62 : -78, 44, evil ? -52 : -46);
    g.stroke();
    g.strokeStyle = '#17130f';
    g.lineWidth = 8;
    for (const [x, y] of [
      [66, -30],
      [68, -14],
    ]) {
      g.beginPath();
      g.moveTo(48, y + 12);
      g.lineTo(x, y);
      g.stroke();
    }
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(18, 52);
    g.quadraticCurveTo(38, 46, 46, 26);
    g.stroke();
    g.restore();
  }
  g.fillStyle = 'rgba(150,70,50,.30)';
  g.beginPath();
  g.ellipse(256, 346, 15, 6, 0, 0, 7);
  g.fill();
  g.strokeStyle = '#7a4030';
  g.lineWidth = 6;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(258, 330);
  g.lineTo(252, 340);
  g.stroke();
  g.strokeStyle = '#5a251f';
  g.lineWidth = 7;
  g.beginPath();
  if (evil) {
    g.moveTo(208, 380);
    g.quadraticCurveTo(262, 412, 314, 366);
  } else {
    g.moveTo(228, 388);
    g.quadraticCurveTo(262, 398, 292, 380);
  }
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// A strip of cloth or hair that trails behind in the wind.
function streamer(scene, color, n, length, width) {
  const pts = Array.from({ length: n }, () => V()),
    old = pts.map((p) => p.clone());
  const m = n * 2 - 1,
    fine = Array.from({ length: m }, () => V()),
    pos = new Float32Array(m * 6),
    idx = [];
  for (let i = 0; i < m - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, cel(color, { side: THREE.DoubleSide }));
  const lineGeo = new THREE.BufferGeometry(),
    linePos = new Float32Array(m * 6);
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
  lineGeo.setIndex(idx);
  const line = new THREE.Mesh(
    lineGeo,
    new THREE.MeshBasicMaterial({
      color: '#141512',
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 4,
      polygonOffsetUnits: 4,
    }),
  );
  mesh.frustumCulled = line.frustumCulled = false;
  scene.add(mesh, line);
  const seg = length / (n - 1),
    t = V(),
    side = V(),
    v = V();
  let fresh = true;
  return {
    mesh,
    line,
    // behind: the way the wearer's back faces. Cloth never blows across the head or up in front of it.
    simulate(anchor, wind, time, dt, behind, rise) {
      if (fresh || pts[0].distanceToSquared(anchor) > 100) {
        t.copy(wind).normalize();
        pts.forEach((p, i) => {
          p.copy(anchor).addScaledVector(t, i * seg);
          old[i].copy(p);
        });
        fresh = false;
      }
      pts[0].copy(anchor);
      for (let i = 1; i < n; i++) {
        const p = pts[i],
          o = old[i];
        v.copy(p).sub(o).multiplyScalar(0.9);
        o.copy(p);
        p.add(v).addScaledVector(wind, dt * 0.35);
        const f = time * 13 - i * 0.9;
        p.x += Math.sin(f) * 0.006 * i;
        p.y += Math.cos(f * 0.8) * 0.005 * i - dt * 0.75;
      }
      for (let k = 0; k < 3; k++)
        for (let i = 1; i < n; i++) {
          const p = pts[i],
            q = pts[i - 1];
          if (i > 1) {
            t.copy(q)
              .multiplyScalar(2)
              .sub(pts[i - 2]);
            p.lerp(t, 0.14);
          } // cloth resists a sharp fold
          const out = (p.x - anchor.x) * behind.x + (p.z - anchor.z) * behind.z,
            least = Math.min(0.3, i * 0.1);
          if (out < least) {
            p.x += behind.x * (least - out);
            p.z += behind.z * (least - out);
          }
          p.y = Math.min(p.y, anchor.y + rise * i * seg);
          t.copy(pts[i]).sub(pts[i - 1]);
          const l = t.length() || 1e-4;
          pts[i].copy(pts[i - 1]).addScaledVector(t, seg / l);
        }
    },
    draw(eye) {
      for (let i = 0; i < m; i++) {
        // a smooth curve through the points
        const g = i / 2,
          a = Math.floor(g),
          f = g - a,
          p0 = pts[Math.max(0, a - 1)],
          p1 = pts[a],
          p2 = pts[Math.min(n - 1, a + 1)],
          p3 = pts[Math.min(n - 1, a + 2)];
        if (f)
          fine[i]
            .set(0, 0, 0)
            .addScaledVector(p1, 0.5625)
            .addScaledVector(p2, 0.5625)
            .addScaledVector(p0, -0.0625)
            .addScaledVector(p3, -0.0625);
        else fine[i].copy(p1);
      }
      for (let i = 0; i < m; i++) {
        t.copy(fine[Math.min(m - 1, i + 1)]).sub(fine[Math.max(0, i - 1)]);
        side.copy(eye).sub(fine[i]).cross(t).normalize();
        const k = i / (m - 1),
          w = width * (0.62 + Math.sin(k * 2.6) * 0.42),
          far = eye.distanceTo(fine[i]) * 0.002 + 0.008,
          p = fine[i];
        for (const [arr, ww] of [
          [pos, w],
          [linePos, w + far],
        ])
          arr.set(
            [
              p.x + side.x * ww,
              p.y + side.y * ww,
              p.z + side.z * ww,
              p.x - side.x * ww,
              p.y - side.y * ww,
              p.z - side.z * ww,
            ],
            i * 6,
          );
      }
      geo.attributes.position.needsUpdate = lineGeo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
    },
    reset() {
      fresh = true;
    },
    dispose() {
      mesh.removeFromParent();
      line.removeFromParent();
      geo.dispose();
      lineGeo.dispose();
    },
  };
}

let seals = null; // the runes on a ward are drawn once and shared
export function sigils(color) {
  return shellOf((seals ??= sealPicture()), color);
}
function sealPicture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.strokeStyle = g.fillStyle = '#fff';
  g.lineCap = 'round';
  const seal = (x, y, s) => {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.lineWidth = 5;
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      g[i ? 'quadraticCurveTo' : 'moveTo'](
        ...(i ? [Math.cos(a - 0.785) * 34, Math.sin(a - 0.785) * 34] : []),
        Math.cos(a) * 78,
        Math.sin(a) * 78,
      );
    }
    g.quadraticCurveTo(Math.cos(-0.785) * 34, Math.sin(-0.785) * 34, 78, 0);
    g.stroke();
    g.lineWidth = 6;
    g.beginPath();
    g.arc(0, 0, 30, 0, 7);
    g.stroke();
    g.lineWidth = 4;
    g.beginPath();
    g.arc(0, 0, 17, 0, 7);
    g.stroke();
    for (let i = 0; i < 8; i++) {
      g.rotate(Math.PI / 4);
      g.beginPath();
      g.moveTo(20, 0);
      g.lineTo(28, 0);
      g.stroke();
    }
    g.restore();
  };
  const cross = (x, y) => {
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(x - 22, y);
    g.lineTo(x + 22, y);
    g.moveTo(x, y - 22);
    g.lineTo(x, y + 22);
    for (const a of [-22, 22]) {
      g.moveTo(x + a, y - 9);
      g.lineTo(x + a, y + 9);
      g.moveTo(x - 9, y + a);
      g.lineTo(x + 9, y + a);
    }
    g.stroke();
  };
  seal(128, 128, 1);
  seal(384, 384, 1);
  cross(384, 128);
  cross(128, 384);
  g.lineWidth = 6;
  for (const [x, y] of [
    [256, 0],
    [256, 256],
    [0, 256],
  ])
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * 20, y + Math.sin(a) * 20);
      g.lineTo(x + Math.cos(a) * 60, y + Math.sin(a) * 60);
      g.stroke();
    }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function shellOf(t, color) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      map: { value: t },
      color: { value: new THREE.Color(color) },
      k: { value: 0 },
      time: { value: 0 },
      worn: { value: 0 },
      hits: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 1, 0, 9)) },
    },
    vertexShader:
      'varying vec3 n,v,w; varying vec2 u; void main(){ u=uv; w=normalize(mat3(modelMatrix)*normal); vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
    fragmentShader: `uniform sampler2D map; uniform vec3 color; uniform float k,time,worn; uniform vec4 hits[4]; varying vec3 n,v,w; varying vec2 u;
      void main(){ float f=1.-abs(dot(n,v)); float rim=smoothstep(.55,1.,f); float s=texture2D(map,u*vec2(7.,3.5)+vec2(time*.05,0.)).a;
      vec3 c=mix(color*1.05+.42,vec3(1.),rim*.65); c=mix(c,color,s*.9); float a=(.34+rim*.5+s*.62)*k; if(!gl_FrontFacing) a*=.45;
      // Every blow leaves a bright dent and a ripple that runs round the shell.
      float r=0.; vec3 q=normalize(w); for(int i=0;i<4;i++){ float t=hits[i].w; if(t<1.){ float d=acos(clamp(dot(q,hits[i].xyz),-1.,1.)); r+=(smoothstep(.3,0.,abs(d-t*3.1))*.9+smoothstep(.75,0.,d)*(1.-smoothstep(0.,.35,t))*1.3)*(1.-t); } }
      // Worn thin, it cracks.
      float crack=0.; if(worn>.3){ vec2 g=u*vec2(13.,7.), id=floor(g), at=fract(g); float d1=9.,d2=9.,near=0.;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)), z=id+o; vec2 p=o+fract(sin(vec2(dot(z,vec2(127.1,311.7)),dot(z,vec2(269.5,183.3))))*43758.5)-at; float d=length(p); if(d<d1){ d2=d1; d1=d; near=fract(sin(dot(z,vec2(41.3,289.1)))*4375.5); } else if(d<d2) d2=d; }
        crack=smoothstep(.055,.015,d2-d1)*smoothstep(near*.7+.2,near*.7+.35,worn); }
      c=mix(c,vec3(1.15),clamp(r+crack,0.,1.)); a+=(r*.8+crack*.7)*k; gl_FragColor=vec4(c,min(a,.97)); }`,
  });
}

export function createMage(scene, lookName, team) {
  const look = LOOKS[lookName],
    evil = team !== 0,
    magic = TEAM[team];
  const root = new THREE.Group(),
    body = new THREE.Group(),
    flash = [];
  scene.add(root);
  root.add(body);
  root.scale.setScalar(look.size ?? 1);
  const add = (geo, color, parent, line = true, extra) => {
    const mat = cel(color, extra);
    flash.push(mat);
    return inked(geo, mat, parent, line);
  };

  // One mesh for a joint: painted shapes joined together, inked as a whole.
  const joint = (bits, parent) => {
    const mat = rimmed(cel('#ffffff', { vertexColors: true }));
    flash.push(mat);
    return inked(part(bits), mat, parent);
  };
  const ringOf = (radius, tube, sx = 1, sz = 1) =>
    new THREE.TorusGeometry(radius, tube, 6, 26).rotateX(Math.PI / 2).scale(sx, 1, sz);
  const tubeOf = (pts, radius) =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), 12, radius, 5);
  const leather = '#5b3a26',
    night = '#16140f';

  // Hips are the origin of the body; the chest leans on its own.
  joint(
    [
      [
        lathe(
          [
            [0, -0.21],
            [0.12, -0.2],
            [0.185, -0.12],
            [0.205, 0],
            [0.185, 0.14],
            [0, 0.15],
          ],
          24,
        ).scale(1, 1, 0.82),
        look.trousers,
      ],
    ],
    body,
  );
  const chest = new THREE.Group();
  chest.position.y = 0.1;
  body.add(chest);
  const front = [
    [0, 0.02, 0.163],
    [0, 0.14, 0.15],
    [0, 0.27, 0.176],
    [0, 0.39, 0.186],
    [0, 0.5, 0.14],
  ];
  const torso = [
    [
      lathe(
        [
          [0, -0.07],
          [0.2, -0.06],
          [0.183, 0.07],
          [0.196, 0.17],
          [0.228, 0.29],
          [0.238, 0.39],
          [0.212, 0.48],
          [0.13, 0.55],
          [0, 0.57],
        ],
        28,
      ).scale(1, 1, 0.77),
      look.coat,
    ],
    [
      lathe(
        [
          [0.196, -0.075],
          [0.213, -0.06],
          [0.206, 0.005],
          [0.19, 0.012],
        ],
        28,
      ).scale(1, 1, 0.8),
      leather,
    ],
    [put(new THREE.BoxGeometry(0.085, 0.07, 0.022), 0, -0.03, 0.172), look.trim],
    [put(new THREE.BoxGeometry(0.045, 0.034, 0.03), 0, -0.03, 0.172), leather],
    [tubeOf(front, 0.011), look.trim],
    // Lapels folded back from the collar
    ...[-1, 1].map((q) => [
      tubeOf(
        [
          [q * 0.03, 0.28, 0.181],
          [q * 0.085, 0.38, 0.178],
          [q * 0.13, 0.48, 0.125],
          [q * 0.14, 0.54, 0.04],
        ],
        0.024,
      ),
      look.dark,
    ]),
    ...[0.1, 0.2].flatMap((y) =>
      [-1, 1].map((q) => [put(new THREE.SphereGeometry(0.014, 8, 6), q * 0.052, y, 0.155 + y * 0.03), look.trim]),
    ),
    // Harness
    ...[-1, 1].map((q) => [
      tubeOf(
        [
          [q * 0.12, 0.02, -0.14],
          [q * 0.13, 0.3, -0.18],
          [q * 0.14, 0.53, -0.04],
          [q * 0.145, 0.45, 0.13],
          [q * 0.15, 0.25, 0.155],
          [q * 0.17, 0.06, 0.1],
        ],
        0.017,
      ),
      leather,
    ]),
    [put(new THREE.CapsuleGeometry(0.034, 0.045, 3, 8), -0.185, -0.075, 0.075), leather],
    [put(new THREE.CapsuleGeometry(0.034, 0.045, 3, 8), 0.19, -0.075, 0.06), leather],
    // The pack that keeps them in the air: two pressure flasks either side of a caged core
    [put(new THREE.SphereGeometry(0.15, 18, 12).scale(0.85, 1.05, 0.5), 0, 0.29, -0.2), look.dark],
    [put(new THREE.TorusGeometry(0.088, 0.016, 6, 22), 0, 0.3, -0.272), look.trim],
    ...[-1, 1].flatMap((q) => [
      [put(new THREE.CapsuleGeometry(0.056, 0.2, 5, 12), q * 0.135, 0.28, -0.235, 0, 0, q * 0.1), look.dark],
      [put(ringOf(0.057, 0.011), q * 0.143, 0.35, -0.235, 0, 0, q * 0.1), look.trim],
      [put(ringOf(0.057, 0.011), q * 0.127, 0.2, -0.235, 0, 0, q * 0.1), look.trim],
      [put(new THREE.CylinderGeometry(0.022, 0.05, 0.09, 10), q * 0.116, 0.085, -0.235, 0, 0, q * 0.1), '#3a3d40'],
      [put(new THREE.BoxGeometry(0.012, 0.19, 0.12), q * 0.2, 0.27, -0.27, 0.5, q * 0.35, 0), look.trim],
    ]),
  ];
  const cap2 = (q, color, k = 1) => [
    put(
      new THREE.SphereGeometry(0.118 * k, 16, 9, 0, Math.PI * 2, 0, 1.75).scale(1.05, 0.85, 1.12),
      q * 0.262,
      0.475,
      0,
      0,
      0,
      -q * 0.42,
    ),
    color,
  ];
  const rimOf = (q, k = 1) => [
    put(ringOf(0.121 * k, 0.013, 1.04, 1.1), q * 0.254, 0.46, 0, 0, 0, -q * 0.42),
    look.trim,
  ];
  if (lookName === 'player')
    torso.push(cap2(-1, look.dark), rimOf(-1), [
      tubeOf(
        [
          [-0.2, 0.5, 0.07],
          [-0.05, 0.32, 0.19],
          [0.13, 0.1, 0.165],
          [0.2, -0.02, 0.07],
        ],
        0.02,
      ),
      leather,
    ]);
  if (lookName === 'cinder') {
    torso.push(cap2(1, look.dark, 1.1), rimOf(1, 1.1), [
      tubeOf(
        [
          [0.2, 0.5, 0.07],
          [0.05, 0.32, 0.195],
          [-0.13, 0.1, 0.17],
          [-0.2, -0.02, 0.07],
        ],
        0.024,
      ),
      leather,
    ]);
    for (let i = 0; i < 5; i++)
      torso.push([
        put(
          new THREE.CapsuleGeometry(0.015, 0.045, 3, 7),
          0.125 - i * 0.055,
          0.42 - i * 0.068,
          0.198 - Math.abs(i - 1.5) * 0.006,
          0,
          0,
          0.75,
        ),
        look.trim,
      ]);
  }
  if (lookName === 'rime')
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * Math.PI * 2;
      torso.push([
        put(
          new THREE.IcosahedronGeometry(0.066 + (i % 3) * 0.008, 1),
          Math.sin(a) * 0.2,
          0.505 + Math.cos(a) * -0.012,
          Math.cos(a) * 0.158,
        ),
        look.trim,
      ]);
    }
  if (lookName === 'volt')
    for (const q of [-1, 1])
      torso.push(
        cap2(q, look.dark),
        rimOf(q),
        ...[0, 1, 2].map((i) => [
          put(ringOf(0.034 - i * 0.006, 0.01), q * (0.29 + i * 0.016), 0.585 + i * 0.034, 0, 0, 0, -q * 0.42),
          look.trim,
        ]),
        [put(new THREE.ConeGeometry(0.016, 0.16, 7), q * 0.31, 0.65, 0, 0, 0, -q * 0.42), '#3a3d40'],
      );
  if (lookName === 'noctis')
    for (const q of [-1, 1]) {
      torso.push(cap2(q, '#3b3644', 1.18), rimOf(q, 1.18));
      for (let i = 0; i < 3; i++)
        torso.push([
          put(
            new THREE.ConeGeometry(0.03, 0.2 - i * 0.03, 6),
            q * (0.3 + i * 0.035),
            0.6 - i * 0.045,
            -0.03 + i * 0.035,
            0,
            0,
            -q * (0.45 + i * 0.35),
          ),
          look.trim,
        ]);
    }
  joint(torso, chest);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 10).scale(1, 1, 0.6), glow(magic.glow, 1.4));
  orb.position.set(0, 0.3, -0.27);
  chest.add(orb);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.045).scale(0.75, 1.1, 0.5), glow(magic.glow, 1.4));
  gem.position.set(0, 0.43, 0.19);
  chest.add(gem);
  // The scarf's wrap: two loose turns and the knot its tails hang from.
  joint(
    [
      [ringOf(0.13, 0.058, 1, 0.95), look.scarf],
      [put(ringOf(0.115, 0.05, 1.05, 0.95), 0, 0.055, 0.004, 0.14, 0, 0.08), look.scarf],
      [put(new THREE.SphereGeometry(0.052, 10, 8).scale(1.2, 0.9, 0.8), 0, 0.01, -0.155), look.scarf],
    ],
    chest,
  ).position.y = 0.565;

  // Coat skirts are cloth: open at the front, dragged back and set flapping by the air.
  const cloth = (panels, half, r0, y0, len, flare, parent, tint) => {
    // Doubled rows and columns give the hem and the inked edge a hard line.
    const us = [-1, -0.93, -0.93, -0.35, 0.35, 0.93, 0.93, 1],
      U = us.length,
      vs = [0, 0.14, 0.3, 0.46, 0.62, 0.78, 0.92, 0.92, 0.982, 0.982, 1],
      rest = [],
      col = [],
      idx = [],
      main = new THREE.Color(tint),
      trim = new THREE.Color(look.trim),
      line = new THREE.Color('#141512');
    for (let k = 0; k < panels; k++) {
      const mid = Math.PI + (k - (panels - 1) / 2) * half * 2,
        base = rest.length / 4;
      vs.forEach((v, row) => {
        us.forEach((u, i) => {
          rest.push(mid + u * half * 1.06, v, u, k);
          const c = i < 2 || i > 5 || row > 8 ? line : row > 6 ? trim : main;
          col.push(c.r, c.g, c.b);
        });
      });
      for (let row = 0; row < vs.length - 1; row++)
        if (row !== 6 && row !== 8)
          for (let i = 0; i < U - 1; i++)
            if (i !== 1 && i !== 5) {
              const a = base + row * U + i;
              idx.push(a, a + U, a + 1, a + 1, a + U, a + U + 1);
            }
    }
    const n = rest.length / 4,
      pos = new Float32Array(n * 3),
      geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
    geo.setIndex(idx);
    const mat = rimmed(cel('#ffffff', { vertexColors: true, side: THREE.DoubleSide }));
    flash.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    parent.add(mesh);
    mesh.frustumCulled = false;
    return (t, s, drag, sway) => {
      for (let i = 0; i < n; i++) {
        const a = rest[i * 4],
          v = rest[i * 4 + 1],
          u = rest[i * 4 + 2],
          k = rest[i * 4 + 3],
          bow = v * v,
          wave = Math.sin(t * (6 + s * 7) - v * 4.2 + k * 1.9 + u * 0.7) * (0.018 + s * 0.05) * v;
        const rr = r0 + flare * v + 0.018 * (1 - u * u) * v + wave;
        pos[i * 3] = Math.sin(a) * rr + sway * bow;
        pos[i * 3 + 1] = y0 - len * v * (1 - drag * 0.22 * v);
        pos[i * 3 + 2] = Math.cos(a) * rr * 0.82 - drag * bow * len * 0.62;
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
    };
  };
  const long = { player: 0.6, cinder: 0.44, rime: 0.78, volt: 0.5, noctis: 0.74, marshal: 0.7 }[lookName];
  const cloths = [cloth(5, 0.47, 0.19, 0.05, long, 0.13, body, look.coat)];
  if (lookName === 'noctis') cloths.push(cloth(3, 0.42, 0.25, 0.52, 1.12, 0.17, chest, '#4a1026'));

  const a0 = V(0, 0.62, 0.42),
    head = new THREE.Group();
  head.position.y = 0.78;
  chest.add(head);
  add(new THREE.CylinderGeometry(0.06, 0.07, 0.16, 8), look.skin, head, false).position.y = -0.17;
  const skull = new THREE.SphereGeometry(0.235, 24, 18),
    sp = skull.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const y = sp.getY(i);
    if (y < 0) {
      const k = 1 + y * 1.35;
      sp.setX(i, sp.getX(i) * k);
      sp.setZ(i, sp.getZ(i) * (1 + y * 0.6));
      sp.setY(i, y * 1.08);
    }
  }
  skull.computeVertexNormals();
  {
    const n = skull.attributes.normal,
      v = V();
    for (let i = 0; i < n.count; i++) {
      v.fromBufferAttribute(n, i);
      if (v.z > -0.2) v.multiplyScalar(0.5).add(a0).normalize();
      n.setXYZ(i, v.x, v.y, v.z);
    }
  }
  add(skull, look.skin, head);
  const maskGeo = skull.clone().scale(1.012, 1.012, 1.012),
    uv = maskGeo.attributes.uv,
    mp = maskGeo.attributes.position;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, mp.getZ(i) > 0.03 ? 0.5 + mp.getX(i) * 2.15 : 0, 0.55 + mp.getY(i) * 2.15);
  const mask = new THREE.Mesh(
    maskGeo,
    new THREE.MeshBasicMaterial({
      map: face(look, evil),
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  head.add(mask);
  for (const q of [-1, 1])
    add(
      put(new THREE.SphereGeometry(0.05, 10, 8).scale(0.45, 1, 0.75), q * 0.232, -0.015, -0.01, 0, 0, -q * 0.15),
      look.skin,
      head,
    );
  add(put(new THREE.SphereGeometry(0.017, 8, 6).scale(0.8, 1, 1), 0, -0.056, 0.232), look.skin, head, false);

  const hairMat = rimmed(cel(look.hair, { side: THREE.DoubleSide, vertexColors: true }));
  flash.push(hairMat);
  // Hair is darker at the root and brighter towards the tip, with a band of light round the crown.
  const strand = (geo, shade) => {
    const p = geo.attributes.position,
      c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) c.fill(shade(p.getX(i), p.getY(i), p.getZ(i)), i * 3, i * 3 + 3);
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return geo;
  };
  const cap = strand(new THREE.SphereGeometry(0.262, 32, 22, 0, Math.PI * 2, 0, 1.72), (x, y) =>
    y < 0.03 ? 0.84 : 1 + 0.3 * Math.exp(-(((y - 0.165) / 0.04) ** 2)),
  );
  const crown = [[put(cap, 0, 0, 0, -0.52)]]; // every lock that stays put is drawn as one
  const lock = (x, y, z, rx, ry, rz, len, wid = 0.085, order = '') => {
    // Full at the root, a curl and a sharp point at the tip.
    const geo = new THREE.CylinderGeometry(1, 1, len, 9, 7).translate(0, -len / 2, 0),
      p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = -p.getY(i) / len,
        q = wid * 1.32 * Math.sin(Math.PI * (0.045 + k * 0.955) ** 0.72) + 0.001;
      p.setXYZ(i, p.getX(i) * q, p.getY(i), p.getZ(i) * q * 0.45 - k * k * len * 0.2);
    }
    geo.computeVertexNormals();
    strand(geo, (x, y) => (-y / len < 0.25 ? 0.84 : -y / len > 0.62 ? 1.16 : 1));
    if (order !== 'free') {
      const e = new THREE.Euler(rx, ry, rz, order || 'XYZ');
      crown.push([
        geo.applyMatrix4(
          new THREE.Matrix4().compose(
            V(x * 0.88, y * 0.92, z * 0.88),
            new THREE.Quaternion().setFromEuler(e),
            V(1, 1, 1),
          ),
        ),
      ]);
      return null;
    }
    const m = inked(geo, hairMat, head);
    m.position.set(x * 0.88, y * 0.92, z * 0.88);
    m.rotation.set(rx, ry, rz);
    return m;
  };
  for (const [x, l, r] of [
    [-0.17, 0.25, 0.28],
    [-0.1, 0.2, 0.12],
    [-0.02, 0.22, -0.06],
    [0.07, 0.19, -0.16],
    [0.15, 0.24, -0.3],
  ])
    lock(x, 0.235 - Math.abs(x) * 0.4, 0.2 - Math.abs(x) * 0.3, -0.42, x * 1.6, r, l - 0.035, 0.05);
  for (const [x, l, r] of [
    [-0.13, 0.17, 0.34],
    [-0.06, 0.15, 0.1],
    [0.03, 0.16, -0.12],
    [0.11, 0.17, -0.34],
  ])
    lock(x, 0.278 - Math.abs(x) * 0.42, 0.188 - Math.abs(x) * 0.25, -0.5, x * 1.8, r, l, 0.046);
  for (const s of [-1, 1]) lock(s * 0.205, 0.13, 0.135, -0.12, s * 0.9, s * 0.1, 0.3, 0.036);
  for (const s of [-1, 1]) {
    lock(s * 0.225, 0.12, 0.07, 0, s * 1.2, s * 0.06, 0.36, 0.075);
    lock(s * 0.23, 0.08, -0.05, 0.2, s * 1.6, s * 0.18, 0.34, 0.09);
  }
  const backLocks = [];
  const wild = look.hairStyle === 'wild';
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i - 4) * 0.36,
      up = i % 2;
    backLocks.push(
      lock(
        Math.sin(a) * 0.2,
        up ? 0.1 : -0.03,
        Math.cos(a) * 0.2,
        wild ? 0.95 - up * 0.3 : 0.42,
        0,
        0,
        wild ? 0.38 : 0.34,
        0.1,
        'free',
      ),
    );
    const m = backLocks[i];
    m.rotation.order = 'YXZ';
    m.rotation.y = a + Math.PI;
    m.userData.x = m.rotation.x;
  }
  if (wild)
    for (let i = 0; i < 5; i++)
      lock((i - 2) * 0.08, 0.24, -0.02 - (i % 2) * 0.06, Math.PI - 0.75, 0, (i - 2) * 0.32, 0.27, 0.085, 'ZXY');
  inked(part(crown), hairMat, head);
  if (lookName === 'cinder' || lookName === 'volt') {
    // flight goggles pushed up on the brow
    const band = add(new THREE.TorusGeometry(0.262, 0.02, 5, 28).rotateX(Math.PI / 2 - 0.3), look.dark, head, false);
    band.position.y = 0.1;
    for (const s of [-1, 1]) {
      const g = joint(
        [
          [new THREE.CylinderGeometry(0.064, 0.072, 0.05, 18).rotateX(Math.PI / 2 - 0.35), look.trim],
          [
            put(new THREE.CylinderGeometry(0.048, 0.048, 0.012, 16).rotateX(Math.PI / 2 - 0.35), 0, 0.01, 0.026),
            '#26343a',
          ],
          [put(new THREE.SphereGeometry(0.012, 6, 5), -0.018, 0.03, 0.03), '#f4f7ee'],
        ],
        head,
      );
      g.position.set(s * 0.085, 0.185, 0.225);
    }
  }
  let halo = null;
  if (lookName === 'noctis') {
    halo = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.014, 6, 48), glow(magic.glow, 1.5));
    halo.position.set(0, 0.12, -0.3);
    head.add(halo);
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.035).scale(0.5, 2.6, 0.5), halo.material),
        a = (i / 6) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0);
      s.rotation.z = a - Math.PI / 2;
      halo.add(s);
    }
  }

  // Legs: thigh and shin on hinges, with flight boots.
  const leg = (s) => {
    const hip = new THREE.Group();
    hip.position.set(s * 0.105, -0.08, 0);
    body.add(hip);
    joint(
      [
        [
          lathe(
            [
              [0, -0.43],
              [0.07, -0.42],
              [0.086, -0.375],
              [0.1, -0.33],
              [0.092, -0.29],
              [0.11, -0.2],
              [0.122, -0.06],
              [0.1, 0.03],
              [0, 0.06],
            ],
            20,
          ),
          look.trousers,
        ],
        ...(s > 0
          ? [
              [put(ringOf(0.112, 0.014), 0, -0.2, 0), leather],
              [put(new THREE.BoxGeometry(0.05, 0.085, 0.045), 0.112, -0.2, 0), leather],
            ]
          : []),
      ],
      hip,
    );
    const knee = new THREE.Group();
    knee.position.y = -0.4;
    hip.add(knee);
    joint(
      [
        [
          lathe(
            [
              [0, -0.44],
              [0.055, -0.43],
              [0.058, -0.34],
              [0.082, -0.2],
              [0.09, -0.12],
              [0.086, -0.05],
              [0.104, 0.0],
              [0.108, 0.035],
              [0.085, 0.04],
              [0, 0.03],
            ],
            20,
          ),
          look.dark,
        ],
        [put(ringOf(0.106, 0.013), 0, 0.022, 0), look.trim],
        [put(new THREE.SphereGeometry(0.062, 12, 8).scale(1, 1.2, 0.55), 0, 0.005, 0.088), look.trim],
        [put(ringOf(0.066, 0.012), 0, -0.33, 0), leather],
      ],
      knee,
    );
    // A boot with a heel, a welted sole and a turned-up toe
    const foot = joint(
      [
        [put(new THREE.SphereGeometry(0.066, 14, 10).scale(1, 0.95, 1.1), 0, 0.012, -0.045), look.dark],
        [put(new THREE.SphereGeometry(0.066, 16, 10).scale(0.98, 0.74, 1.75), 0, -0.004, 0.055), look.dark],
        [put(new THREE.SphereGeometry(0.07, 16, 6).scale(1.02, 0.24, 1.72), 0, -0.043, 0.052), night],
        [put(new THREE.CylinderGeometry(0.05, 0.044, 0.05, 12), 0, -0.062, -0.058), night],
        [put(ringOf(0.05, 0.01, 1, 1.25), 0, 0.03, 0.05, 0.35), leather],
      ],
      knee,
    );
    foot.position.set(0, -0.445, 0.02);
    const jet = new THREE.Object3D();
    jet.position.set(0, -0.5, 0);
    knee.add(jet);
    return { hip, knee, foot, jet };
  };
  const legs = [leg(-1), leg(1)];

  // Rifle points along +z of `gun`; hands follow it with two-bone arms.
  const gun = new THREE.Group();
  root.add(gun);
  const wood = '#8a4f2a',
    steel = '#2c2f33';
  const outline = new THREE.Shape();
  outline.moveTo(-0.34, 0.005);
  outline.quadraticCurveTo(-0.18, 0.03, -0.07, 0.022);
  outline.lineTo(0.06, 0.03);
  outline.lineTo(0.72, 0.024);
  outline.quadraticCurveTo(0.765, 0.01, 0.72, -0.014);
  outline.lineTo(0.5, -0.026);
  outline.quadraticCurveTo(0.3, -0.056, 0.14, -0.036);
  outline.lineTo(0.03, -0.034);
  outline.quadraticCurveTo(-0.03, -0.03, -0.075, -0.075);
  outline.quadraticCurveTo(-0.11, -0.085, -0.15, -0.075);
  outline.quadraticCurveTo(-0.26, -0.12, -0.35, -0.155);
  outline.quadraticCurveTo(-0.335, -0.07, -0.34, 0.005);
  const stockGeo = new THREE.ExtrudeGeometry(outline, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.011,
    bevelSegments: 3,
    curveSegments: 7,
  })
    .translate(0, 0, -0.013)
    .rotateY(-Math.PI / 2);
  stockGeo.deleteAttribute('uv');
  stockGeo.deleteAttribute('normal');
  const stock = mergeVertices(stockGeo, 1e-3);
  stock.computeVertexNormals();
  const along = (g) => g.rotateX(Math.PI / 2),
    band = (r, z, y = 0.035) => [put(new THREE.TorusGeometry(r, 0.008, 6, 16), 0, y, z), look.trim];
  joint(
    [
      [stock, wood],
      [put(new THREE.BoxGeometry(0.05, 0.158, 0.022), 0, -0.075, -0.352, 0.04), look.trim],
      [put(along(new THREE.CapsuleGeometry(0.034, 0.2, 4, 12)).scale(0.85, 1.15, 1), 0, 0.045, 0.11), steel],
      [put(along(new THREE.CylinderGeometry(0.019, 0.024, 0.86, 12)), 0, 0.037, 0.8), steel],
      [put(along(new THREE.CylinderGeometry(0.03, 0.026, 0.1, 12)), 0, 0.037, 1.2), steel],
      band(0.027, 1.16, 0.037),
      band(0.031, 1.25, 0.037),
      [put(new THREE.TorusGeometry(0.04, 0.012, 6, 16).scale(1, 1.1, 1), 0, 0.012, 0.56), look.trim],
      [put(new THREE.TorusGeometry(0.04, 0.012, 6, 16).scale(1, 1.1, 1), 0, 0.014, 0.7), look.trim],
      [put(along(new THREE.CylinderGeometry(0.021, 0.021, 0.2, 12)), 0, 0.118, 0.12), steel],
      [put(along(new THREE.CylinderGeometry(0.03, 0.022, 0.05, 12)), 0, 0.118, 0.235), steel],
      [put(new THREE.BoxGeometry(0.014, 0.05, 0.02), 0, 0.09, 0.07), look.trim],
      [put(new THREE.BoxGeometry(0.014, 0.05, 0.02), 0, 0.09, 0.18), look.trim],
      [put(new THREE.TorusGeometry(0.028, 0.007, 5, 14), 0, -0.052, 0.045, 0, Math.PI / 2), look.trim],
      [put(along(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 6)), 0.045, 0.05, 0.03, 0, 0.5), look.trim],
      // A leaf-shaped bayonet under the muzzle
      [put(new THREE.OctahedronGeometry(1).scale(0.011, 0.036, 0.2), 0, -0.006, 1.34), '#d5dadd'],
      [put(new THREE.BoxGeometry(0.02, 0.075, 0.018), 0, 0.012, 1.17), look.trim],
    ],
    gun,
  );
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.024, 14), glow(magic.glow, 1.1));
  lens.position.set(0, 0.118, 0.262);
  gun.add(lens);
  const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.045).scale(0.85, 0.85, 2), glow(magic.glow, 1.4));
  mark.position.set(0, 0.065, 0.39);
  gun.add(mark);
  // The blade of light: only there while striking.
  const saber = new THREE.Group();
  saber.position.z = 0.9;
  saber.visible = false;
  gun.add(saber);
  const edgeGeo = new THREE.ConeGeometry(0.075, 1.75, 6).rotateX(Math.PI / 2).translate(0, 0, 0.88);
  const saberHull = new THREE.Mesh(edgeGeo, glow(magic.glow, 1.1)),
    saberCore = new THREE.Mesh(edgeGeo, glow('#ffffff', 1.2));
  saberCore.scale.set(0.5, 0.5, 1.02);
  saberHull.material.side = THREE.BackSide;
  saberHull.scale.set(1.5, 1.5, 1.05);
  saber.add(saberHull, saberCore);
  const own = new THREE.Color(magic.glow),
    tints = {
      fire: new THREE.Color(COLORS.fire),
      frost: new THREE.Color(COLORS.frost),
      storm: new THREE.Color(COLORS.storm),
    };
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.035, 1.42);
  gun.add(muzzle);

  const upperArm = () => [
    [
      lathe(
        [
          [0, 0],
          [0.08, 0.02],
          [0.09, 0.18],
          [0.082, 0.4],
          [0.087, 0.5],
          [0.074, 0.6],
          [0.084, 0.72],
          [0.07, 0.82],
          [0.078, 0.94],
          [0, 1.02],
        ],
        16,
      ),
      look.coat,
    ],
  ];
  const foreArm = () => [
    [
      lathe(
        [
          [0, 0],
          [0.074, 0.01],
          [0.064, 0.12],
          [0.076, 0.24],
          [0.066, 0.36],
          [0.078, 0.6],
          [0.088, 0.78],
          [0.05, 0.8],
        ],
        16,
      ),
      look.coat,
    ],
    [
      lathe(
        [
          [0.076, 0.68],
          [0.092, 0.7],
          [0.095, 0.8],
          [0.06, 0.82],
        ],
        16,
      ),
      look.trim,
    ],
    [
      lathe(
        [
          [0.052, 0.78],
          [0.046, 0.9],
          [0.044, 1.02],
          [0, 1.04],
        ],
        12,
      ),
      look.dark,
    ],
  ];
  // Gloved hands closed round the rifle: a palm, four curled fingers and a thumb.
  const handOf = (q) => [
    [put(new THREE.SphereGeometry(0.05, 12, 9).scale(0.62, 0.95, 1.12), q * 0.03, -0.008, 0), look.dark],
    ...[-0.042, -0.014, 0.014, 0.041].map((z, i) => [
      put(
        new THREE.TorusGeometry(0.04, 0.0145, 7, 12, 3.5),
        0,
        0.004,
        z,
        0,
        q > 0 ? Math.PI : 0,
        q > 0 ? 2.4 : 2.4,
        i === 3 ? 0.92 : 1,
      ),
      look.dark,
    ]),
    [put(new THREE.CapsuleGeometry(0.0155, 0.045, 3, 7), q * 0.03, 0.045, 0.024, 1.1, 0, q * 0.5), look.dark],
    [put(new THREE.SphereGeometry(0.02, 8, 6).scale(0.5, 1, 1), q * 0.062, 0.0, 0), look.trim],
  ];
  const arms = [-1, 1].map((s) => ({
    s,
    shoulder: V(s * 0.25, 0.47, 0),
    upper: joint(upperArm(), root),
    fore: joint(foreArm(), root),
    pad: add(new THREE.SphereGeometry(0.098, 16, 12), look.coat, root),
    elbow: add(new THREE.SphereGeometry(0.07, 12, 9), look.coat, root, false),
    hand: joint(handOf(s), root),
  }));

  if (look.crown) {
    // a commander is known at a glance: crown, great shoulders, a long cape and a standard at the back
    const gold = look.trim,
      points = Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * 6.283,
          h = i === 0 ? 0.2 : 0.13;
        return [
          [
            put(new THREE.ConeGeometry(0.03, h, 5), Math.sin(a) * 0.155, 0.235 + h / 2, Math.cos(a) * 0.155 - 0.01),
            gold,
          ],
          [put(new THREE.OctahedronGeometry(0.018), Math.sin(a) * 0.168, 0.235, Math.cos(a) * 0.168 - 0.01), '#e23a5a'],
        ];
      }).flat();
    joint(
      [
        [new THREE.CylinderGeometry(0.168, 0.158, 0.05, 24, 1, true).translate(0, 0.225, -0.01), gold],
        [new THREE.TorusGeometry(0.166, 0.012, 6, 28).rotateX(Math.PI / 2).translate(0, 0.25, -0.01), gold],
        [new THREE.TorusGeometry(0.158, 0.012, 6, 28).rotateX(Math.PI / 2).translate(0, 0.2, -0.01), gold],
        ...points,
      ],
      head,
    );
    joint(
      [-1, 1].flatMap((s) => [
        [
          put(
            new THREE.SphereGeometry(0.13, 16, 8, 0, 6.29, 0, 1.7).scale(1.25, 0.8, 1.15),
            s * 0.27,
            0.45,
            0,
            0,
            0,
            -s * 0.4,
          ),
          gold,
        ],
        [
          put(
            new THREE.SphereGeometry(0.155, 16, 6, 0, 6.29, 0.9, 0.75).scale(1.25, 0.9, 1.15),
            s * 0.27,
            0.43,
            0,
            0,
            0,
            -s * 0.4,
          ),
          look.dark,
        ],
        [put(new THREE.ConeGeometry(0.028, 0.14, 6), s * 0.36, 0.56, 0, 0, 0, -s * 0.55), gold],
      ]),
      chest,
    );
    const cape = new THREE.Group();
    cape.position.set(0, 0.5, -0.13);
    chest.add(cape);
    const g = new THREE.CylinderGeometry(0.24, 0.46, 1.15, 22, 6, true, Math.PI - 1.1, 2.2).translate(0, -0.575, 0.12),
      cp = g.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const k = -cp.getY(i) / 1.15,
        f = Math.sin(Math.atan2(cp.getX(i), -cp.getZ(i)) * 11) * 0.03 * k;
      cp.setZ(i, cp.getZ(i) + f - k * 0.05);
      if (k > 0.95) cp.setY(i, cp.getY(i) + Math.sin(cp.getX(i) * 40) * 0.03);
    }
    g.computeVertexNormals();
    const lining = g.clone(),
      li = lining.index.array;
    for (let i = 0; i < li.length; i += 3) [li[i], li[i + 1]] = [li[i + 1], li[i]];
    lining.translate(0, 0, 0.012);
    lining.computeVertexNormals();
    joint(
      [
        [g, look.coat],
        [lining, '#e0b04e'],
      ],
      cape,
    );
    cloths.push((t, s, drag, sway) => {
      cape.rotation.set(0.1 + drag * 0.9 + Math.sin(t * 5) * (0.02 + s * 0.05), 0, sway * 0.8);
    });
    const cloth = new THREE.PlaneGeometry(0.34, 0.62, 4, 8).translate(0, -0.31, 0),
      back2 = cloth.clone().rotateY(Math.PI),
      tail = (q) => {
        const p = q.attributes.position;
        for (let i = 0; i < p.count; i++)
          if (p.getY(i) < -0.6) p.setY(i, p.getY(i) + 0.13 - Math.abs(p.getX(i)) * 0.75);
        return q;
      };
    joint(
      [
        [new THREE.CylinderGeometry(0.013, 0.013, 1.35, 7).translate(0, 0.45, -0.24), '#5a4434'],
        [put(new THREE.OctahedronGeometry(0.05).scale(0.7, 1.7, 0.4), 0, 1.19, -0.24), gold],
        [new THREE.CylinderGeometry(0.011, 0.011, 0.42, 6).rotateZ(Math.PI / 2).translate(0, 1.06, -0.24), gold],
      ],
      chest,
    );
    const flag = new THREE.Group();
    flag.position.set(0, 1.05, -0.25);
    chest.add(flag);
    joint(
      [
        [tail(cloth), look.coat],
        [tail(back2), look.coat],
        [put(new THREE.OctahedronGeometry(0.085).scale(0.8, 1.3, 0.15), 0, -0.26, 0), gold],
      ],
      flag,
    );
    cloths.push((t, s, drag) => {
      flag.rotation.set(drag * 1.1 + Math.sin(t * 6) * 0.08, 0, Math.sin(t * 4.2) * 0.05);
    });
  }
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1.75, 48, 28), sigils(magic.glow));
  shell.renderOrder = 5;
  shell.visible = false;
  root.add(shell);
  const ice = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, 0).scale(0.75, 1.25, 0.75),
    cel('#bdeeff', { transparent: true, opacity: 0.55 }),
  );
  ice.visible = false;
  root.add(ice);

  const back = V(0, 0, -1),
    scarfs = [streamer(scene, look.scarf, 11, 1.45, 0.088), streamer(scene, look.scarf, 9, 1.05, 0.075)];
  if (look.hairStyle === 'tail') scarfs.push(streamer(scene, look.hair, 11, 0.95, 0.075));

  // --- posing -------------------------------------------------------------
  const pose = { ux: 0, uy: 1, uz: 0, aim: 0, recoil: 0, hit: 0, brace: 0, sprint: 0 };
  let turnHips = 0,
    squat = 0,
    stride = 0,
    footfall = false,
    foot = 0,
    sway = 0,
    yaw = null,
    phase = Math.random() * 9,
    shellK = 0,
    fallSpin = 0,
    blink = 0,
    dent = 0,
    wear = 0,
    hitNext = 0;
  const flinch = V(),
    shellHits = shell.material.uniforms.hits.value;
  const axis = V(),
    turnQ = new THREE.Quaternion(),
    ease = (x) => x * x * (3 - 2 * x);
  const a = V(),
    b = V(),
    c = V(),
    d = V(),
    q = new THREE.Quaternion(),
    look2 = new THREE.Quaternion(),
    gaze = new THREE.Euler(),
    wind = V(),
    anchor = V(),
    tip = V(),
    jetOut = [V(), V()];

  const place = (mesh, from, to) => {
    d.copy(to).sub(from);
    const l = d.length();
    mesh.position.copy(from);
    mesh.quaternion.setFromUnitVectors(UP, d.divideScalar(l || 1));
    mesh.scale.set(1, l, 1);
  };
  function reach(arm, target) {
    a.copy(arm.shoulder);
    chest.localToWorld(a);
    root.worldToLocal(a);
    const L = 0.33;
    d.copy(target).sub(a);
    let dist = d.length();
    if (dist > L * 1.98) {
      d.multiplyScalar((L * 1.98) / dist);
      dist = L * 1.98;
    }
    c.copy(a).add(d);
    b.copy(a).addScaledVector(d, 0.5);
    const bend = Math.sqrt(Math.max(0, L * L - (dist * dist) / 4)),
      out = V(arm.s * 0.75, -0.8, -0.1)
        .addScaledVector(d, -V(arm.s * 0.75, -0.8, -0.1).dot(d) / (dist * dist))
        .normalize();
    b.addScaledVector(out, bend);
    const e = b.clone(),
      h = c.clone(),
      s = a.clone();
    place(arm.upper, s, e);
    place(arm.fore, e, h);
    arm.pad.position.copy(s);
    arm.elbow.position.copy(e);
    arm.hand.position.copy(h);
    arm.hand.quaternion.copy(gun.quaternion);
  }

  return {
    root,
    team,
    look,
    lookName,
    muzzle: () => muzzle.getWorldPosition(tip),
    jets: () => legs.map((l, i) => l.jet.getWorldPosition(jetOut[i])),
    // Struck: a white blink and a jolt away from where it came from.
    hit(heavy, from) {
      pose.hit = heavy ? 1 : 0.6;
      blink = heavy ? 1 : 0.8;
      if (from) flinch.copy(from);
    },
    // Struck on the ward: the shell dents, rings and wears.
    ward(from, power) {
      shellHits[hitNext++ % 4].set(from.x, from.y, from.z, 0);
      dent = Math.max(dent, power);
      wear = Math.min(1, wear + power * 0.3);
      flinch.copy(from);
      pose.hit = Math.max(pose.hit, power * 0.35);
    },
    raise() {
      wear = 0;
      dent = -1;
    },
    land(hard) {
      squat = Math.min(1, 0.35 + hard / 45);
    },
    stepped() {
      const f = footfall;
      footfall = false;
      return f;
    },
    recoil(big) {
      pose.recoil = big ? 1 : 0.6;
    },
    update(m, x, y, z, time, dt, eye, still = false) {
      root.position.set(x, y, z);
      const aimYaw = Math.atan2(m.ax, m.az);
      if (yaw === null) yaw = aimYaw;
      yaw += Math.atan2(Math.sin(aimYaw - yaw), Math.cos(aimYaw - yaw)) * (1 - Math.exp(-14 * dt));
      phase += dt;
      const sy = Math.sin(yaw),
        cy = Math.cos(yaw);
      const fwd = (m.vx * sy + m.vz * cy) / MAX_SPEED,
        side = (m.vx * cy - m.vz * sy) / MAX_SPEED,
        rise = m.vy / MAX_SPEED;
      const k = 1 - Math.exp(-15 * dt),
        dashing = m.dashT > 0,
        busy = m.casting || m.beam;
      const speed = Math.min(1.3, Math.hypot(fwd, side, rise)),
        go = Math.min(1, speed) * (busy ? 0.6 : 1);
      // The head leads and the legs trail along the line of flight: level, climbing or diving head first.
      a.set(side, rise, fwd * (fwd < 0 ? 0.45 : 1) + Math.max(0, -rise) * 0.45).multiplyScalar(
        (1.35 * go) / Math.max(0.2, speed),
      );
      a.y += 1 - go * 0.8;
      a.z += 0.1;
      if (foot > 0.01) a.lerp(b.set(side * 0.16, 1, fwd * 0.42), foot);
      a.normalize();
      pose.ux += (a.x - pose.ux) * k;
      pose.uy += (a.y - pose.uy) * k;
      pose.uz += (a.z - pose.uz) * k;
      pose.sprint += ((dashing ? 1 : Math.min(1, Math.max(0, speed - 0.12) * 1.25)) - pose.sprint) * k;
      pose.brace += ((busy ? 1 : 0) - pose.brace) * k;
      pose.aim = Math.asin(Math.max(-1, Math.min(1, m.ay)));
      pose.recoil = Math.max(0, pose.recoil - dt * 5);
      pose.hit = Math.max(0, pose.hit - dt * 2.6);
      foot += ((m.ground && m.alive && !dashing && !(m.rollT > 0) ? 1 : 0) - foot) * (1 - Math.exp(-18 * dt));
      squat = Math.max(0, squat - dt * 2.6);
      const p = pose,
        t = phase,
        pace = Math.min(1, Math.hypot(fwd, side) * 1.7),
        was = Math.floor(stride / Math.PI);
      stride += Math.hypot(m.vx, m.vz) * dt * 1.15;
      if (m.ground && Math.floor(stride / Math.PI) !== was) footfall = true;
      // On the ground the hips face the way they run while the chest keeps facing the aim.
      let hips = pace > 0.08 ? Math.atan2(side, fwd) : 0;
      const backward = Math.abs(hips) > 1.75;
      if (backward) hips -= Math.sign(hips) * Math.PI;
      hips = Math.max(-1.1, Math.min(1.1, hips)) * foot;
      turnHips += (hips - turnHips) * k;

      root.rotation.set(0, yaw, 0);
      if (!m.alive) {
        fallSpin += dt * 5;
        root.rotation.set(fallSpin * 0.7, yaw, fallSpin);
      }
      const bob = still ? Math.sin(t * 1.6) * 0.05 : 0;
      body.position.y = bob;
      body.quaternion.setFromUnitVectors(UP, a.set(p.ux, p.uy, p.uz).normalize());
      body.rotateX(-p.brace * 0.3 - p.recoil * 0.18);
      if (p.hit > 0) {
        // thrown back along the line of the blow
        const fx = flinch.x * cy - flinch.z * sy,
          fz = flinch.x * sy + flinch.z * cy;
        body.quaternion.premultiply(
          turnQ.setFromAxisAngle(axis.set(-fz, 0, fx).normalize(), axis.lengthSq() ? p.hit * 0.75 : 0),
        );
        body.position.set(-fx * p.hit * 0.22, bob - flinch.y * p.hit * 0.22, -fz * p.hit * 0.22);
      } else body.position.set(0, bob, 0);
      const cyc = Math.sin(stride),
        sink =
          foot *
          (squat * 0.3 * Math.sin((Math.min(1, squat * 1.6) * Math.PI) / 2) +
            pace * 0.07 -
            pace * 0.09 * Math.abs(Math.cos(stride)) +
            0.015);
      body.position.y -= sink;
      // Bank into turns, corkscrew through a dash, tumble through a roll.
      const strike = m.strike?.phase === 'swing' ? m.strike : null,
        sw = strike ? Math.min(1, strike.t / strikeTime(strike)) : 0;
      if (m.alive && !still) {
        body.rotateY(-side * 0.55 * go * (1 - foot) + turnHips);
        if (m.flingT > 0)
          body.quaternion.premultiply(turnQ.setFromAxisAngle(axis.set(1, 0, 0.35).normalize(), -m.flingT * 9)); // tumbling, out of control
        if (dashing) body.rotateY((1 - m.dashT / 0.24) * Math.PI * 2);
        if (m.rollT > 0) {
          const lx = m.rollX * cy - m.rollZ * sy,
            lz = m.rollX * sy + m.rollZ * cy;
          axis.set(lz, Math.abs(m.rollY) * 0.6, -lx).normalize();
          body.quaternion.premultiply(turnQ.setFromAxisAngle(axis, ease(1 - m.rollT / ROLL_TIME) * Math.PI * 2));
        }
        if (strike?.kind === 'rise')
          body.quaternion.premultiply(turnQ.setFromAxisAngle(axis.set(1, 0, 0), -ease(sw) * Math.PI * 2));
        if (strike?.kind === 'slam')
          body.quaternion.premultiply(turnQ.setFromAxisAngle(axis.set(1, 0, 0), ease(sw) * Math.PI * 2));
        if (strike?.kind === 'spin')
          body.quaternion.premultiply(turnQ.setFromAxisAngle(axis.set(0, 1, 0), ease(sw) * Math.PI * 4));
        if (m.stunT > 0) body.rotateZ(Math.sin(time * 22) * 0.22);
      }
      chest.rotation.set(-p.recoil * 0.2 - Math.max(0, p.uz) * 0.3, 0.26 - turnHips + cyc * 0.12 * pace * foot, 0);
      // Whatever the body does, the eyes stay on the target.
      q.copy(body.quaternion)
        .multiply(chest.quaternion)
        .invert()
        .multiply(look2.setFromEuler(gaze.set(-p.aim, 0, 0)));
      head.quaternion.identity().slerp(q, 0.72);
      // One knee up when hovering or braced; legs stream straight back at speed.
      const s = p.sprint,
        tuck = 1 - s,
        kick = Math.sin(t * 7) * 0.06 * s;
      legs[0].hip.rotation.set(
        -0.85 * tuck - p.brace * 0.35 - p.recoil * 0.35 + 0.12 * s + kick - p.hit * 0.8,
        0,
        -0.05 - p.brace * 0.12,
      );
      legs[0].knee.rotation.x = 1.25 * tuck + 0.16 * s + p.brace * 0.25 + p.hit * 0.5;
      legs[1].hip.rotation.set(0.1 * tuck + 0.2 * s - kick - p.recoil * 0.2 - p.hit * 0.5, 0, 0.07 + p.brace * 0.16);
      legs[1].knee.rotation.x = 0.42 * tuck + 0.42 * s + p.hit * 0.4;
      for (const l of legs) l.foot.rotation.x = 0.5 + s * 0.75;
      if (foot > 0.01)
        legs.forEach((l, i) => {
          // a run: the swinging leg folds, the planted one drives; standing, one foot a little ahead
          const f = stride * (backward ? -1 : 1) + i * Math.PI,
            bend = squat * 0.9 * (1 - pace * 0.5),
            hip = -(Math.sin(f) * 0.85 + 0.16) * pace - (1 - pace) * (i ? -0.1 : 0.16) - bend * 0.75,
            knee = (0.22 + Math.max(0, Math.cos(f)) * 1.45) * pace + (1 - pace) * (i ? 0.06 : 0.2) + bend * 1.5;
          l.hip.rotation.x += (hip - l.hip.rotation.x) * foot;
          l.hip.rotation.z += ((i ? 0.09 : -0.09) * (1 - pace * 0.6) - l.hip.rotation.z) * foot;
          l.knee.rotation.x += (knee - l.knee.rotation.x) * foot;
          l.foot.rotation.x +=
            (Math.max(
              -0.5,
              Math.min(
                0.7,
                -hip - knee - Math.asin(Math.max(-1, Math.min(1, p.uz))) + Math.max(0, Math.cos(f)) * 0.5 * pace,
              ),
            ) -
              l.foot.rotation.x) *
            foot;
        });
      const drag = 0.16 + s * 0.42 + p.recoil * 0.25;
      sway += (Math.max(-1, Math.min(1, -side)) * 0.16 - sway) * k;
      for (const c of cloths) c(t, s, drag, sway);
      backLocks.forEach((l, i) => {
        l.rotation.x = l.userData.x + s * 0.55 + Math.sin(t * 11 + i) * (0.03 + s * 0.1);
      });
      if (halo) halo.rotation.z = time * 0.6;

      // Rifle at the shoulder when shooting, slung low across the body at rest.
      const ready = still ? 0 : 1;
      body.updateWorldMatrix(true, true);
      a.set(0.13, 0.43, 0.2);
      chest.localToWorld(a);
      root.worldToLocal(a);
      if (!m.alive) gun.visible = false;
      gun.position.copy(a);
      if (ready) {
        gun.rotation.set(-p.aim - p.recoil * 0.28, 0, 0);
        gun.position.z -= p.recoil * 0.13;
      } else {
        gun.position.y -= 0.2;
        gun.position.x -= 0.02;
        gun.rotation.set(0.5, -0.95, 0.15);
      }
      saber.visible = !!m.strike && m.alive;
      if (m.strike) {
        const lit = m.runes.length === 1 ? tints[m.runes[0]] : own;
        saberHull.material.color.copy(lit);
        const w = ease(Math.min(1, sw * 1.6)),
          dir = m.strike.n % 2 ? -1 : 1;
        gun.position.z += 0.12;
        if (m.strike.kind === 'slash') gun.rotation.set(-p.aim + dir * (0.7 - w * 1.4), dir * (1.7 - w * 3.3), 0);
        else if (m.strike.kind === 'spin') gun.rotation.set(0, 1.2 + ease(sw) * Math.PI * 4, 0);
        else gun.rotation.set(m.strike.kind === 'rise' ? 1.3 - w * 3 : -2 + w * 3.2, 0.15, 0);
      }
      gun.updateWorldMatrix(true, false);
      reach(arms[1], root.worldToLocal(gun.localToWorld(V(0, -0.05, 0.03))));
      reach(arms[0], root.worldToLocal(gun.localToWorld(V(0, -0.04, 0.42))));

      blink = Math.max(0, blink - dt * 7);
      for (const mat of flash) mat.emissive.setScalar(blink * 0.85);
      shellK = Math.max(
        m.wardT > 0 ? (m.wardT < 0.7 && !still ? 0.55 + 0.4 * Math.sin(time * 26) : 1) : 0,
        shellK - dt * 3.4,
      );
      shell.visible = shellK > 0.02 && m.alive;
      shell.material.uniforms.k.value = shellK;
      shell.material.uniforms.time.value = time;
      for (const h of shellHits) h.w = Math.min(9, h.w + dt * 2.1);
      dent += -dent * (1 - Math.exp(-9 * dt));
      shell.material.uniforms.worn.value = Math.max(wear, m.wardT > 0 ? Math.max(0, 0.8 - m.wardT) : 0);
      // Squeezed by a blow, springing open when raised, swelling as it bursts.
      shell.scale.setScalar(
        1 - dent * 0.16 * (dent > 0 ? Math.cos(time * 40) * 0.5 + 0.5 : 1) + (m.wardT > 0 ? 0 : (1 - shellK) * 0.35),
      );
      ice.visible = m.alive && m.rootT > 0;

      wind
        .set(-m.vx, -m.vy, -m.vz)
        .multiplyScalar(0.12)
        .add(V(-sy * 0.9 + (m.wx ?? 0) * 1.1, 0.1, -cy * 0.9 + (m.wz ?? 0) * 1.1));
      back.set(-sy, 0, -cy);
      chest.updateWorldMatrix(true, true);
      scarfs.forEach((f, i) => {
        anchor.set(i === 0 ? -0.03 : 0.03, i === 2 ? 0.92 : 0.575, i === 2 ? -0.24 : -0.17);
        chest.localToWorld(anchor);
        if (dt) f.simulate(anchor, wind, time + i, Math.min(dt, 1 / 30), back, 0.12 + Math.max(0, -m.vy) * 0.03);
        f.draw(eye);
      });
    },
    reset() {
      blink = dent = wear = 0;
      for (const h of shellHits) h.w = 9;
      yaw = null;
      squat = foot = turnHips = 0;
      fallSpin = 0;
      shellK = 0;
      Object.assign(pose, { ux: 0, uy: 1, uz: 0, recoil: 0, hit: 0, brace: 0, sprint: 0 });
      gun.visible = true;
      scarfs.forEach((f) => f.reset());
    },
    show(on) {
      root.visible = on;
      scarfs.forEach((f) => {
        f.mesh.visible = f.line.visible = on;
      });
    },
    dispose() {
      root.removeFromParent();
      scarfs.forEach((f) => f.dispose());
      root.traverse((o) => {
        if (o.isMesh && o.material !== ink) {
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
    },
  };
}
