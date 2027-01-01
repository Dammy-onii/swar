// The ward: a wall of shields that locks together round a fighter and turns to meet each blow.
// Also the ice a mage can be caught in.
import * as THREE from 'three';
import { cel } from './look.js';

const TIERS = [
  // how many petals, how high they stand, how far they lean in, how big, which way they drift
  { n: 6, y: -0.42, lean: 0.06, size: 1, way: 1 },
  { n: 5, y: 0.66, lean: 0.6, size: 0.84, way: -1 },
];
const COUNT = TIERS.reduce((s, t) => s + t.n, 0),
  REACH = 1.5;

// One shield: flat across the top, straight sides, drawn in to a point at the foot, and bent to the ring it stands in.
const petal = (() => {
  const g = new THREE.PlaneGeometry(1, 1, 8, 14),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2,
      v = p.getY(i) * 2,
      wide = 0.46 * (v > -0.1 ? 1 : Math.sqrt(Math.max(0, 1 - ((v + 0.1) / 0.9) ** 2))),
      a = (u * wide) / REACH;
    p.setXYZ(
      i,
      Math.sin(a) * REACH,
      v * 0.66 + (1 - Math.abs(u)) * Math.max(0, v) * 0.07,
      (Math.cos(a) - 1) * REACH - v * v * 0.1,
    );
  }
  g.computeVertexNormals();
  return g;
})();
const material = (color) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { color: { value: new THREE.Color(color) }, k: { value: 0 }, time: { value: 0 }, worn: { value: 0 } },
    vertexShader: `attribute float ring; varying vec2 u; varying float r,f,near; void main(){ u=uv*2.-1.; r=ring; vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.);
      f=1.-abs(dot(normalize(mat3(modelViewMatrix*instanceMatrix)*normal),normalize(m.xyz))); near=smoothstep(1.6,5.,-m.z); gl_Position=projectionMatrix*m; }`,
    // A bright rim, a second line inside it, a cross of straps with a boss where they meet, and rivets at the corners.
    fragmentShader: `uniform vec3 color; uniform float k,time,worn; varying vec2 u; varying float r,f,near;
      float line(float d,float w){ return smoothstep(w+fwidth(d),w,abs(d)); }
      void main(){ float e=max(abs(u.x),abs(u.y)), rim=smoothstep(.88,.93,e), inner=line(e-.78,.01);
      float s=(line(u.x,.035+.02*r)+line(u.y-.2,.03+.02*r))*step(e,.78); vec2 q=u-vec2(0.,.2); float boss=length(q*vec2(.8,1.));
      float eye=smoothstep(.17,.15,boss)*.55+line(boss-.2,.014)+smoothstep(.07,.05,length(abs(u-vec2(0.,.1))-vec2(.56,.5)));
      float chip=step(.62,worn)*step(.5,fract(sin(dot(floor(u*vec2(5.,8.)),vec2(12.99,78.23)))*437.5)+(1.-worn));
      vec3 c=mix(color,vec3(1.15),clamp(rim*.45+s*.5+inner*.4+r*.55+eye,0.,1.)); float a=.09+f*.14+rim*.75+inner*.4+s*.45+r*.35+eye; a*=.4+.6*near;
      if(worn>.62&&chip<.5&&rim<.5) a*=.35; gl_FragColor=vec4(c,min(a,.96)*k); }`,
  });

const frozen = (() => {
  // a cluster of crystals, rather than one lump
  const g = new THREE.Group(),
    geo = new THREE.OctahedronGeometry(0.5).scale(0.5, 1.5, 0.5);
  for (const [x, y, z, s, rx, rz] of [
    [0, 0, 0, 1.5, 0, 0.08],
    [0.42, -0.35, 0.12, 0.95, 0.2, -0.5],
    [-0.45, -0.3, 0, 1, -0.15, 0.48],
    [0.1, -0.42, 0.42, 0.8, 0.65, 0],
    [-0.1, -0.35, -0.42, 0.9, -0.55, 0.1],
    [0.22, 0.5, -0.1, 0.7, -0.1, -0.3],
  ])
    g.add(Object.assign(new THREE.Mesh(geo), { userData: { x, y, z, s, rx, rz } }));
  return g;
})();

const spot = new THREE.Vector3(),
  size = new THREE.Vector3(),
  turn = new THREE.Quaternion(),
  bend = new THREE.Euler(0, 0, 0, 'YXZ'),
  mat = new THREE.Matrix4();

export function createShell(root, color) {
  const geo = petal.clone(),
    lit = new THREE.InstancedBufferAttribute(new Float32Array(COUNT), 1);
  geo.setAttribute('ring', lit);
  const shell = new THREE.InstancedMesh(geo, material(color), COUNT),
    u = shell.material.uniforms,
    petals = TIERS.flatMap((t) =>
      Array.from({ length: t.n }, (_, i) => ({ t, i, a: (i / t.n) * Math.PI * 2, glow: 0, push: 0 })),
    );
  shell.frustumCulled = false;
  shell.renderOrder = 5;
  root.add(shell);
  const ice = new THREE.Group(),
    iceMat = cel('#bdeeff', { transparent: true, opacity: 0.6 });
  for (const c of frozen.children) {
    const m = new THREE.Mesh(c.geometry, iceMat),
      d = c.userData;
    m.position.set(d.x, d.y, d.z);
    m.rotation.set(d.rx, 0, d.rz);
    m.userData.s = d.s;
    ice.add(m);
  }
  root.add(ice);
  let open = 0,
    k = 0,
    wear = 0,
    age = 9,
    grown = 0;
  return {
    // `from` is where the blow came from, out in the world.
    struck(from, power) {
      const a = Math.atan2(from.x, from.z) - root.rotation.y;
      for (const p of petals) {
        const near = Math.max(0, Math.cos(p.at - a)) ** 2;
        p.glow = Math.min(1.3, p.glow + near * (0.6 + power));
        p.push = Math.max(p.push, near * power);
      }
      wear = Math.min(1, wear + power * 0.3);
    },
    raise() {
      wear = 0;
      age = 0;
      open = 0;
    },
    update(m, time, dt, still) {
      const up = m.wardT > 0 && m.alive;
      age += dt;
      open += ((up ? 1 : 0) - open) * (1 - Math.exp(-(up ? 13 : 9) * dt));
      const ending = up && m.wardT < 0.7 && !still;
      k = up ? (ending ? 0.6 + 0.35 * Math.sin(time * 26) : 1) : Math.max(0, k - dt * 4);
      shell.visible = k > 0.02 && m.alive;
      if (shell.visible) {
        u.k.value = k;
        u.time.value = time;
        u.worn.value = Math.max(wear, up ? Math.max(0, 0.8 - m.wardT) : 0);
        petals.forEach((p, n) => {
          const { t } = p;
          p.at = p.a + time * 0.55 * t.way + (1 - open) * 2.2 * t.way;
          p.glow = Math.max(0, p.glow - dt * 1.9);
          p.push *= Math.exp(-7 * dt);
          // They unfold one after another, and fly apart when the ward ends.
          const mine = up ? Math.max(0.001, Math.min(1, age * 5.5 - p.i * 0.14)) : 1,
            out = REACH * (up ? 0.35 + 0.65 * mine : 1 + (1 - k) * 0.9) * (1 - t.lean * 0.26) - p.push * 0.34;
          spot.set(Math.sin(p.at) * out, t.y + Math.sin(time * 2 + p.i * 1.7) * 0.05, Math.cos(p.at) * out);
          bend.set(
            -t.lean - (1 - mine) * 1.1,
            p.at,
            Math.sin(time * 1.3 + p.i) * 0.06 + p.glow * Math.sin(time * 50) * 0.05,
          );
          mat.compose(spot, turn.setFromEuler(bend), size.setScalar(t.size * mine * (1 + p.glow * 0.08)));
          shell.setMatrixAt(n, mat);
          lit.setX(n, Math.min(1, p.glow + (age < 0.3 ? 1 - age / 0.3 : 0)));
        });
        shell.instanceMatrix.needsUpdate = lit.needsUpdate = true;
      }
      const held = m.alive && m.rootT > 0;
      grown = held ? Math.min(1, grown + dt * 7) : 0;
      ice.visible = held;
      if (held) for (const c of ice.children) c.scale.setScalar(c.userData.s * grown);
    },
    reset() {
      k = wear = open = grown = 0;
      age = 9;
      for (const p of petals) p.glow = p.push = 0;
    },
    dispose() {
      geo.dispose();
      shell.dispose();
      shell.material.dispose();
      iceMat.dispose();
    },
  };
}
