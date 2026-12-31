// Magic and air: tracers, beams, smoke trails, sonic rings, impact shards.
import * as THREE from 'three';
import { TEAM, COLORS, cel, ink } from './look.js';
import { BEAM, MAX_SPEED, SPELLS } from '../rules/sim.js';

const soil = new THREE.Color('#7b6a48'),
  foam = new THREE.Color('#dfe9dc'),
  bark = new THREE.Color('#8a6643'),
  pale = new THREE.Color('#d8b47c');
const rand = (a, b) => a + Math.random() * (b - a);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Z = V(0, 0, 1);
const teamColor = TEAM.map((t) => new THREE.Color(t.glow)),
  coreColor = TEAM.map((t) => new THREE.Color(t.core));
const air = new THREE.Color('#e9ead8'),
  frost = new THREE.Color('#d6f4ff'),
  dusk = new THREE.Color('#5d6357'),
  stone = new THREE.Color('#8d8a76'),
  manaBlue = new THREE.Color('#6fb4ff');

// A blade of light: a strip from tail to head that always turns its face to the camera.
const strip = new THREE.PlaneGeometry(2, 1, 1, 24).translate(0, 0.5, 0);
const time = { value: 0 };
const blade = (color) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { color: { value: color }, k: { value: 1 }, time },
    vertexShader: `varying vec2 u; void main(){ u=vec2(position.x,position.y); vec4 a=modelMatrix*vec4(0.,0.,0.,1.); vec4 b=modelMatrix*vec4(0.,0.,1.,1.);
    vec3 p=mix(a.xyz,b.xyz,position.y); vec3 s=normalize(cross(b.xyz-a.xyz,cameraPosition-p)+1e-5)*length(modelMatrix[0].xyz); gl_Position=projectionMatrix*viewMatrix*vec4(p+s*position.x,1.); }`,
    fragmentShader: `uniform vec3 color; uniform float k; varying vec2 u;
    void main(){ float w=.42*smoothstep(0.,.55,u.y)*smoothstep(1.,.86,u.y)+.015; float d=abs(u.x)/w; vec3 c=mix(color*1.1,vec3(1.2),smoothstep(.62,.36,d));
    float a=d<1.?1.:exp(-(d-1.)*2.)*.6*smoothstep(1.,.6,abs(u.x))*smoothstep(0.,.3,u.y); gl_FragColor=vec4(c,a*k); }`,
  });
// Solid light, so it holds up from behind as well as from the side: a white core
// inside a coloured hull that only shows its far wall, which reads as a bright edge.
const tube = new THREE.CylinderGeometry(1, 1, 1, 20, 60, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
const spindle = new THREE.LatheGeometry(
  [
    [0, 0],
    [0.45, 0.3],
    [0.95, 0.68],
    [1, 0.8],
    [0.6, 0.93],
    [0, 1],
  ].map((p) => new THREE.Vector2(...p)),
  10,
).rotateX(Math.PI / 2);
const beamMat = (color, side, alpha) =>
  new THREE.ShaderMaterial({
    side,
    transparent: alpha < 1,
    depthWrite: alpha === 1,
    uniforms: { color: { value: color }, time },
    vertexShader:
      'uniform float time; void main(){ vec3 p=position; float d=p.z*170.; p.xy*=(1.+.07*sin(d*.5-time*46.)+.05*sin(d*1.3-time*71.))*smoothstep(-2.5,17.,d); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
    fragmentShader: `uniform vec3 color; void main(){ gl_FragColor=vec4(color,${alpha.toFixed(2)}); }`,
  });
const makeBeam = (color) => {
  // built once per side, then reused
  const g = new THREE.Group(),
    pale = color.clone().lerp(new THREE.Color('#fff'), 0.55);
  for (const [r, c, side, a] of [
    [1.75, color, THREE.BackSide, 0.28],
    [1.18, color, THREE.BackSide, 1],
    [1, pale, THREE.BackSide, 1],
    [0.66, new THREE.Color(1.25, 1.25, 1.25), THREE.FrontSide, 1],
  ]) {
    const m = new THREE.Mesh(tube, beamMat(c, side, a));
    m.scale.set(r, r, 1);
    m.frustumCulled = false;
    m.renderOrder = 6;
    g.add(m);
  }
  return g;
};
const whiteHot = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.2, 1.2), fog: false });
const hullMat = teamColor.map((color) => new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, fog: false }));
const bladeMat = teamColor.map((c) => blade(c)),
  iceMat = blade(new THREE.Color('#58d6ff')),
  flameMat = blade(new THREE.Color('#ff9a1f'));

const halo = (color) => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'),
    f = g.createRadialGradient(64, 64, 2, 64, 64, 64),
    h = `#${color.getHexString()}`;
  f.addColorStop(0, '#fff');
  f.addColorStop(0.24, '#fff');
  f.addColorStop(0.36, `${h}ee`);
  f.addColorStop(0.6, `${h}66`);
  f.addColorStop(1, `${h}00`);
  g.fillStyle = f;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map: t, depthWrite: false, fog: false });
};
const haloMat = teamColor.map(halo),
  flameHalo = halo(new THREE.Color('#ff8a1a'));
const elColor = Object.fromEntries(Object.entries(COLORS).map(([k, v]) => [k, new THREE.Color(v)]));
const elBlade = Object.fromEntries(Object.entries(elColor).map(([k, v]) => [k, blade(v)])),
  elHalo = Object.fromEntries(Object.entries(elColor).map(([k, v]) => [k, halo(v)]));
const BLAST = { nova: 'frost', phoenix: 'fire', meteor: 'fire', blink: 'storm', maelstrom: 'storm' };
// A sweep of light: a crescent that wipes round and thins out.
const crescentGeo = new THREE.RingGeometry(0.45, 1, 48, 1, 0, Math.PI * 2);
const crescents = Array.from(
  { length: 10 },
  () =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { color: { value: new THREE.Color() }, k: { value: 0 }, span: { value: 1 } },
      vertexShader:
        'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 color; uniform float k,span; varying vec2 p;
    void main(){ float r=length(p), a=(atan(p.y,p.x)+3.1416)/6.2832/span; if(a>1.) discard; float head=min(1.,k*2.4); if(a>head) discard;
    float body=smoothstep(0.,.75,a/head)*smoothstep(1.,.97,a/head); float inner=1.-.5*body*(1.-k*.8); float e=smoothstep(inner,inner+.05,r)*smoothstep(1.,.96,r); if(e<.01) discard;
    vec3 c=mix(color,vec3(1.2),smoothstep(.72,.98,r)*(1.-k)); gl_FragColor=vec4(c,e*body*(1.-smoothstep(.55,1.,k))); }`,
    }),
);
let crescentNext = 0;

const MAX = 1800;
function createParticles(scene) {
  const pos = new Float32Array(MAX * 3),
    col = new Float32Array(MAX * 4),
    size = new Float32Array(MAX),
    vel = new Float32Array(MAX * 3),
    data = new Float32Array(MAX * 6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('tint', new THREE.BufferAttribute(col, 4));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { scale: { value: 500 } },
    vertexShader:
      'attribute vec4 tint; attribute float size; uniform float scale; varying vec4 c; void main(){ c=tint; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=min(size*scale/-m.z,420.); gl_Position=size>0.?projectionMatrix*m:vec4(2.,2.,2.,1.); }',
    fragmentShader:
      'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c.rgb,c.a*smoothstep(1.,.35,d)); }',
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 4;
  scene.add(points);
  let next = 0;
  return {
    mat,
    // grow > 0 makes smoke that swells; otherwise a spark that shrinks away. Below zero it is gravity.
    emit(x, y, z, vx, vy, vz, life, s, color, alpha = 1, drag = 2, grow = 0) {
      const i = next;
      next = (next + 1) % MAX;
      pos.set([x, y, z], i * 3);
      vel.set([vx, vy, vz], i * 3);
      col.set([color.r, color.g, color.b, alpha], i * 4);
      data.set([life, life, s, drag, grow, alpha], i * 6);
    },
    update(dt) {
      for (let i = 0; i < MAX; i++) {
        const d = i * 6,
          p = i * 3;
        if (data[d] <= 0) {
          size[i] = 0;
          continue;
        }
        data[d] -= dt;
        const k = Math.exp(-data[d + 3] * dt),
          t = Math.max(0, data[d] / data[d + 1]),
          grow = Math.max(0, data[d + 4]);
        if (data[d + 4] < 0) vel[p + 1] += data[d + 4] * dt;
        for (let j = 0; j < 3; j++) {
          vel[p + j] *= k;
          pos[p + j] += vel[p + j] * dt;
        }
        size[i] = data[d + 2] * (grow ? 1 + (1 - t) * grow : t);
        col[i * 4 + 3] = data[d + 5] * (grow ? t : Math.min(1, t * 2));
      }
      for (const n of ['position', 'tint', 'size']) geo.attributes[n].needsUpdate = true;
    },
  };
}

// Long curling smoke behind a flier's boots.
const TRAIL = 54;
const trailMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  vertexShader:
    'attribute float al,side; varying float a,s; void main(){ a=al; s=side; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader:
    'varying float a,s; void main(){ float e=1.-abs(s); gl_FragColor=vec4(pow(mix(vec3(.66,.69,.58),vec3(.93,.93,.84),smoothstep(.1,.8,e)),vec3(2.2)),a*smoothstep(0.,.5,e)); }',
});
function createTrail(scene) {
  const pts = [],
    pos = new Float32Array(TRAIL * 6),
    al = new Float32Array(TRAIL * 2),
    uv = new Float32Array(TRAIL * 2),
    idx = [];
  for (let i = 0; i < TRAIL; i++) {
    uv[i * 2] = -1;
    uv[i * 2 + 1] = 1;
    if (i < TRAIL - 1) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('al', new THREE.BufferAttribute(al, 1));
  geo.setAttribute('side', new THREE.BufferAttribute(uv, 1));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, trailMat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
  const t = V(),
    s = V();
  let since = 0;
  return {
    update(from, strength, dt, eye) {
      for (const p of pts) p.age += dt;
      while (pts.length && pts[pts.length - 1].age > 2.1) pts.pop();
      since += dt;
      if (since > 0.038 || !pts.length) {
        since = 0;
        pts.unshift({ p: from.clone(), age: 0, k: strength, j: rand(0.85, 1.15) });
        if (pts.length > TRAIL) pts.pop();
      } else {
        pts[0].p.copy(from);
        pts[0].k = strength;
      }
      const n = pts.length;
      if (!n) return;
      for (let i = 0; i < TRAIL; i++) {
        const q = pts[Math.min(i, n - 1)],
          a = pts[Math.max(0, Math.min(i, n - 1) - 1)].p,
          b = pts[Math.min(n - 1, i + 1)].p;
        t.copy(b).sub(a);
        s.copy(eye).sub(q.p).cross(t);
        const l = s.length();
        s.multiplyScalar(l > 1e-5 ? 1 / l : 0);
        const w = (0.05 + Math.min(1, q.age * 0.75) * 0.62) * q.j,
          f = Math.max(0, 1 - q.age / 2.1);
        pos.set(
          [q.p.x + s.x * w, q.p.y + s.y * w, q.p.z + s.z * w, q.p.x - s.x * w, q.p.y - s.y * w, q.p.z - s.z * w],
          i * 6,
        );
        al[i * 2] = al[i * 2 + 1] = i >= n ? 0 : Math.min(0.62, f * 0.8) * q.k * Math.min(1, eye.distanceTo(q.p) / 3);
      }
      geo.attributes.position.needsUpdate = geo.attributes.al.needsUpdate = true;
    },
    clear() {
      pts.length = 0;
      al.fill(0);
      geo.attributes.al.needsUpdate = true;
    },
  };
}

// Streaks of air that stream past, so every direction of flight can be seen, up and down included.
export function createWind(scene) {
  const N = 150,
    BOX = 34,
    at = Array.from({ length: N }, () => V(rand(0, BOX), rand(0, BOX), rand(0, BOX)));
  const pos = new Float32Array(N * 6),
    al = new Float32Array(N * 2),
    geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('al', new THREE.BufferAttribute(al, 1));
  const lines = new THREE.LineSegments(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        'attribute float al; varying float a; void main(){ a=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(.92,.93,.84,a); }',
    }),
  );
  lines.frustumCulled = false;
  lines.renderOrder = 3;
  scene.add(lines);
  const wrap = (v, c) => c + (((((v - c) / BOX + 0.5) % 1) + 1) % 1) * BOX - BOX / 2;
  return (eye, m, on) => {
    // What you feel is your own speed against the moving air, so a gust shows even while you hover.
    const ax = m.vx - (m.wx ?? 0) * 13,
      ay = m.vy,
      az = m.vz - (m.wz ?? 0) * 13;
    const speed = Math.hypot(ax, ay, az) / MAX_SPEED,
      k = on ? Math.max(0, Math.min(1, (speed - 0.1) * 1.2)) : 0;
    lines.visible = k > 0;
    if (!k) return;
    for (let i = 0; i < N; i++) {
      const x = wrap(at[i].x, eye.x),
        y = wrap(at[i].y, eye.y),
        z = wrap(at[i].z, eye.z),
        d = Math.hypot(x - eye.x, y - eye.y, z - eye.z),
        t = 0.055;
      pos.set([x, y, z, x + ax * t, y + ay * t, z + az * t], i * 6);
      al[i * 2] = 0;
      al[i * 2 + 1] = k * 0.75 * Math.min(1, Math.max(0, (d - 2.5) / 3)) * Math.max(0, 1 - d / (BOX * 0.55));
    }
    geo.attributes.position.needsUpdate = geo.attributes.al.needsUpdate = true;
  };
}

export function createEffects(scene) {
  const P = createParticles(scene),
    fading = [],
    shots = new Map(),
    beams = new Map(),
    charges = new Map(),
    trails = new Map();
  const later = [],
    trailPool = [];
  const fade = (mesh, life, tick) => {
    scene.add(mesh);
    mesh.renderOrder = 4;
    tick(0);
    fading.push({ mesh, life, total: life, tick });
  };
  const streak = (mat, from, dir, len, width) => {
    const m = new THREE.Mesh(strip, mat);
    m.frustumCulled = false;
    m.position.copy(from);
    m.quaternion.setFromUnitVectors(Z, dir);
    m.scale.set(width, width, len);
    return m;
  };
  const spin = () => {
    const a = rand(0, 6.283),
      y = rand(-1, 1),
      r = Math.sqrt(1 - y * y);
    return V(Math.cos(a) * r, y, Math.sin(a) * r);
  };

  // A star of thin shards, there for a few frames only.
  const shards = (at, mat, n, len, width, life = 0.2, bias) => {
    for (let i = 0; i < n; i++) {
      const d = spin();
      if (bias) d.addScaledVector(bias, 0.9).normalize();
      const l = len * rand(0.4, 1),
        m = streak(mat, at, d, 0.01, width * rand(0.6, 1.2));
      fade(m, life * rand(0.7, 1.2), (k) => {
        m.position.copy(at).addScaledVector(d, l * k * 0.9);
        m.scale.z = l * (1 - k * 0.8) + 0.01;
        m.scale.x = Math.max(0.001, width * (1 - k));
      });
    }
  };
  const ball = (at, mat, size, life) => {
    const s = new THREE.Sprite(mat);
    s.position.copy(at);
    fade(s, life, (k) => s.scale.setScalar(size * (1 - k) + 0.001));
  };

  // Air punched into a ragged ring by a burst of speed.
  const ringGeo = [1, 2, 3].map((seed) => {
    const g = new THREE.RingGeometry(0.86, 1, 72, 1),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getY(i), p.getX(i)),
        r = Math.hypot(p.getX(i), p.getY(i)),
        j =
          r < 0.95
            ? Math.sin(a * 5 + seed) * 0.05 + Math.sin(a * 13 + seed * 3) * 0.045
            : Math.sin(a * 7 + seed * 2) * 0.03;
      const q = (r + j) / r;
      p.setXY(i, p.getX(i) * q, p.getY(i) * q);
    }
    return g;
  });
  const ringMats = Array.from(
    { length: 24 },
    () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }),
  );
  let ringNext = 0;
  const ring = (at, dir, r, life, alpha = 0.75, color = '#eceddd') => {
    const mat = ringMats[ringNext++ % ringMats.length];
    mat.color.set(color);
    const m = new THREE.Mesh(ringGeo[Math.floor(Math.random() * 3)], mat);
    m.position.copy(at);
    m.quaternion.setFromUnitVectors(Z, dir);
    m.rotateZ(rand(0, 6));
    fade(m, life, (k) => {
      m.scale.setScalar(0.2 + r * (1 - (1 - k) ** 2.4));
      m.material.opacity = alpha * (1 - k) ** 1.2;
    });
  };
  const smoke = (at, n, speed, size, life, color = air, alpha = 0.5) => {
    for (let i = 0; i < n; i++) {
      const d = spin(),
        s = speed * rand(0.3, 1);
      P.emit(
        at.x,
        at.y,
        at.z,
        d.x * s,
        d.y * s,
        d.z * s,
        life * rand(0.6, 1.2),
        size * rand(0.6, 1.3),
        color,
        alpha,
        2.6,
        1.6,
      );
    }
  };
  const sparks = (at, n, speed, size, color, life = 0.5) => {
    for (let i = 0; i < n; i++) {
      const d = spin(),
        s = speed * rand(0.3, 1);
      P.emit(at.x, at.y, at.z, d.x * s, d.y * s, d.z * s, life * rand(0.5, 1.2), size * rand(0.5, 1.2), color, 1, 3);
    }
  };

  const bolt = (a, b, team, eye) => {
    const n = Math.round(a.distanceTo(b) / 3),
      dir = b.clone().sub(a),
      side = eye.clone().sub(a).cross(dir).normalize(),
      up = side.clone().cross(dir).normalize();
    for (const [w, spread, mat] of [
      [0.75, 1.1, bladeMat[team]],
      [0.35, 2.4, bladeMat[team]],
      [0.3, 3.2, bladeMat[team]],
    ]) {
      let p = a.clone();
      for (let i = 1; i <= n; i++) {
        const q = a.clone().addScaledVector(dir, i / n);
        if (i < n) q.addScaledVector(side, rand(-spread, spread)).addScaledVector(up, rand(-spread, spread) * 0.6);
        const d = q.clone().sub(p),
          l = d.length(),
          m = streak(mat, p.clone().addScaledVector(d, -0.12), d.clone().normalize(), l * 1.3, w);
        fade(m, 0.3, (k) => {
          m.scale.x = Math.max(0.001, w * (1 - k) * (Math.random() < 0.3 ? 0.3 : 1));
        });
        p = q;
      }
    }
  };

  const shardGeo = new THREE.OctahedronGeometry(0.3).scale(0.55, 1.7, 0.55);
  const iceShard = cel('#dff5ff', { emissive: '#4c8ba5', emissiveIntensity: 0.6 });
  const stormGeo = new THREE.SphereGeometry(1, 28, 18),
    stormMat = TEAM.map(
      (t) => new THREE.MeshBasicMaterial({ color: t.glow, transparent: true, opacity: 0.12, depthWrite: false }),
    );
  const beamPool = teamColor.map(() => []);
  const spindleBall = new THREE.SphereGeometry(1, 20, 14),
    sunMat = new THREE.MeshBasicMaterial({ color: '#ff6a14', side: THREE.BackSide, fog: false });
  const makeShot = (s) => {
    if (s.type === 'blizzard' || s.type === 'maelstrom') {
      const g = new THREE.Group();
      for (let i = 0; i < 26; i++) {
        const m = new THREE.Mesh(shardGeo, iceShard);
        m.add(new THREE.Mesh(shardGeo, ink));
        m.userData = { a: rand(0, 6.28), r: rand(0.25, 0.95) * s.r, y: rand(-0.75, 0.75) * s.r, s: rand(1.6, 3.4) };
        m.scale.setScalar(rand(0.6, 1.9));
        g.add(m);
      }
      const edge = new THREE.Mesh(stormGeo, stormMat[s.team]);
      edge.scale.setScalar(s.r);
      edge.userData.edge = true;
      g.add(edge);
      scene.add(g);
      return g;
    }
    if (s.type === 'thunder') {
      const g = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const m = new THREE.Mesh(ringGeo[i], stormMat[s.team]);
        m.rotation.x = Math.PI / 2;
        m.scale.setScalar(s.r * (1 - i * 0.28));
        g.add(m);
      }
      const sp = new THREE.Sprite(elHalo.storm);
      sp.position.y = 16;
      sp.scale.setScalar(5);
      g.add(sp);
      scene.add(g);
      return g;
    }
    if (s.type === 'meteor') {
      const g = new THREE.Group(),
        core = new THREE.Mesh(spindleBall, whiteHot),
        hull = new THREE.Mesh(spindleBall, sunMat),
        sp = new THREE.Sprite(flameHalo);
      core.scale.setScalar(1.25);
      hull.scale.setScalar(1.7);
      sp.scale.setScalar(8);
      g.add(sp, core, hull);
      scene.add(g);
      return g;
    }
    const [len, w] =
      s.type === 'trinity'
        ? [6, 0.9]
        : s.type === 'hail'
          ? [3.4, 0.34]
          : s.type === 'lance'
            ? [11, 1.05]
            : s.type === 'seeker'
              ? [2.6, 0.62]
              : [6.5, 0.5];
    const m = streak(s.type === 'hail' ? iceMat : s.el ? elBlade[s.el] : bladeMat[s.team], V(s.x, s.y, s.z), Z, len, w);
    m.userData = { len, w, from: V(s.x, s.y, s.z) };
    m.renderOrder = 4;
    const core = new THREE.Mesh(spindle, whiteHot),
      hull = new THREE.Mesh(spindle, hullMat[s.team]);
    core.scale.set(0.17, 0.17, 0.94);
    core.position.z = 0.03;
    hull.scale.set(0.3, 0.3, 1);
    core.frustumCulled = hull.frustumCulled = false;
    m.add(core, hull);
    if (s.type === 'lance') {
      const o = streak(iceMat, V(), Z, 1, 1);
      o.position.set(0, 0, 0);
      o.scale.set(0.55, 0.55, 1.05);
      m.add(o);
      o.renderOrder = 5;
    }
    scene.add(m);
    return m;
  };
  const sweep = (at, side, up, size, color, span, life, follow) => {
    const mat = crescents[crescentNext++ % crescents.length],
      m = new THREE.Mesh(crescentGeo, mat);
    mat.uniforms.color.value.copy(color);
    mat.uniforms.span.value = span;
    const n = side.clone().cross(up).normalize();
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, n));
    m.frustumCulled = false;
    m.scale.setScalar(size);
    fade(m, life, (k) => {
      m.position.copy(follow ? follow.position : at);
      mat.uniforms.k.value = k;
    });
  };
  const drop = (g) => {
    g.removeFromParent();
  };
  const d = V(),
    q = V();

  return {
    particles: P,
    // Cloud torn loose by something going through it.
    wisps(x, y, z, vx, vy, vz, n, size = 2.2) {
      for (let i = 0; i < n; i++) {
        const o = spin(),
          s = rand(0.5, 2.5);
        P.emit(
          x + o.x,
          y + o.y,
          z + o.z,
          vx * rand(0.1, 0.5) + o.x * s,
          vy * rand(0.1, 0.5) + o.y * s,
          vz * rand(0.1, 0.5) + o.z * s,
          rand(0.8, 1.7),
          size * rand(0.6, 1.3),
          air,
          0.32,
          1.2,
          1.5,
        );
      }
    },
    // Air cracking as someone breaks into real speed.
    boom(x, y, z, dx, dy, dz) {
      const p = V(x, y, z),
        n = V(dx, dy, dz);
      ring(p, n, 6.5, 0.5, 0.8);
      ring(p, n, 3.6, 0.35, 0.6);
    },
    // The forest: chips, falling trunks, footfalls, loose leaves.
    wreck(e, t, crown, leaf) {
      const p = V(e.x, e.y, e.z),
        out = V(-e.dx, 0.3, -e.dz),
        n = e.type === 'fell' ? 26 : 7;
      if (e.type === 'fell') p.y = t.y + 1.2;
      for (let i = 0; i < n; i++) {
        const o = spin(),
          v = rand(4, e.type === 'fell' ? 15 : 9);
        P.emit(
          p.x + o.x * t.r,
          p.y + o.y * (e.stone ? t.r : 0.4),
          p.z + o.z * t.r,
          (o.x * 0.7 + out.x) * v,
          (o.y * 0.6 + 0.7) * v,
          (o.z * 0.7 + out.z) * v,
          rand(0.4, 1),
          rand(0.14, e.stone && e.type === 'fell' ? 0.7 : 0.34),
          e.stone ? stone : i % 3 ? bark : pale,
          1,
          0.8,
          -20,
        );
      }
      if (e.stone)
        smoke(p, e.type === 'fell' ? 22 : 4, e.type === 'fell' ? 9 : 3, e.type === 'fell' ? 2.4 : 1, 1.4, stone, 0.6);
      else if (crown)
        for (let i = 0; i < (e.type === 'fell' ? 40 : 6); i++) {
          const o = spin();
          P.emit(
            crown.x + o.x * t.crown * 0.8,
            crown.y + o.y * t.h * 0.2,
            crown.z + o.z * t.crown * 0.8,
            o.x * 2,
            rand(-1, 1),
            o.z * 2,
            rand(1.6, 3.4),
            rand(0.16, 0.36),
            leaf,
            1,
            1.6,
            -4,
          );
        }
    },
    crash(t, x, y, z, leaf) {
      for (let i = 0; i < 5; i++) {
        const k = 0.25 + i * 0.2,
          p = V(t.x + (x - t.x) * k, y, t.z + (z - t.z) * k);
        smoke(p, 8, 8, 2.2, 1.6, soil, 0.5);
      }
      for (let i = 0; i < 60; i++) {
        const o = spin();
        P.emit(
          x + o.x * t.crown,
          y + Math.abs(o.y) * 2,
          z + o.z * t.crown,
          o.x * 7,
          rand(3, 11),
          o.z * 7,
          rand(1.4, 3),
          rand(0.16, 0.38),
          leaf,
          1,
          1.4,
          -8,
        );
      }
      ring(V(x, y, z), V(0, 1, 0), 9, 0.6, 0.4);
    },
    step(x, y, z, vx, vz, wet) {
      for (let i = 0; i < (wet ? 7 : 3); i++)
        P.emit(
          x + rand(-0.2, 0.2),
          y + 0.1,
          z + rand(-0.2, 0.2),
          -vx * rand(0, 0.2) + rand(-1, 1),
          wet ? rand(2, 6) : rand(0.6, 1.8),
          -vz * rand(0, 0.2) + rand(-1, 1),
          rand(0.35, 0.7),
          wet ? rand(0.1, 0.3) : rand(0.3, 0.7),
          wet ? foam : soil,
          wet ? 0.9 : 0.4,
          1.5,
          wet ? -18 : 0,
        );
    },
    leaf(x, y, z, wx, wz, color) {
      P.emit(
        x,
        y,
        z,
        wx * 2 + rand(-0.6, 0.6),
        -1.1,
        wz * 2 + rand(-0.6, 0.6),
        rand(4, 7),
        rand(0.13, 0.2),
        color,
        1,
        0.1,
        0,
      );
    },
    touchdown(e, wet) {
      const p = V(e.x, e.y - 0.9, e.z),
        k = Math.min(1, e.hard / 40);
      smoke(p, 6 + k * 16, 4 + k * 8, 1 + k, 1, wet ? foam : soil, 0.5);
      if (k > 0.4) ring(p, V(0, 1, 0), 2 + k * 5, 0.4, 0.6);
    },
    event(e, model, eye) {
      const at = V(e.x, e.y, e.z);
      if (e.type === 'slash') {
        const f = V(e.ax, e.ay, e.az),
          side = f
            .clone()
            .cross(V(0, 1, 0))
            .normalize();
        if (!side.lengthSq()) side.set(1, 0, 0);
        const up = side.clone().cross(f).normalize(),
          color = e.el ? elColor[e.el] : teamColor[model.team],
          back = f.clone().negate();
        // Slashes are half circles in front, tilted one way then the other; finishers go all the way round.
        if (e.kind === 'slash') {
          const t = (e.n ? -1 : 1) * 0.5,
            s2 = side
              .clone()
              .multiplyScalar(e.n ? -1 : 1)
              .applyAxisAngle(f, t);
          sweep(at, s2, back, 4.2, color, 0.5, 0.26, model.root);
        } else if (e.kind === 'spin') {
          sweep(at, side, f, 4.4, color, 1, 0.42, model.root);
          sweep(at, side.clone().negate(), back, 3.2, color, 1, 0.5, model.root);
        } else sweep(at, e.kind === 'rise' ? back : f, up.clone().negate(), 5.4, color, 0.9, 0.42, model.root);
      } else if (e.type === 'strikehit') {
        const mat = e.el ? elBlade[e.el] : bladeMat[1 - model.team],
          color = e.el ? elColor[e.el] : teamColor[1 - model.team];
        shards(at, mat, e.last ? 16 : 8, e.last ? 6.5 : 3.6, e.last ? 0.5 : 0.34, 0.24);
        ball(at, e.el ? elHalo[e.el] : haloMat[1 - model.team], e.last ? 6 : 3, 0.16);
        sparks(at, e.last ? 30 : 12, 20, 0.2, color);
        if (e.last) {
          ring(at, V(eye.x - e.x, eye.y - e.y, eye.z - e.z).normalize(), 7, 0.4, 0.9);
          smoke(at, 10, 9, 1.2, 0.8);
        }
      } else if (e.type === 'roll') {
        const dir = V(e.dx, e.dy, e.dz);
        ring(at, dir, 3.2, 0.4, 0.55);
        smoke(at, 6, 4, 0.9, 0.6);
      } else if (e.type === 'bump') {
        smoke(at, 10, 5, 1.2, 0.9, stone, 0.6);
        sparks(at, 8, 8, 0.3, stone, 0.8);
      } else if (e.type === 'lunge') ring(at, V(eye.x - e.x, eye.y - e.y, eye.z - e.z).normalize(), 2.6, 0.3, 0.4);
      else if (e.type === 'graze') {
        sparks(at, 14, 12, 0.18, coreColor[model.team], 0.6);
        ring(at, spin(), 3, 0.3, 0.7, TEAM[model.team].glow);
      } else if (e.type === 'perfect') {
        shards(at, bladeMat[model.team], 16, 6, 0.5, 0.3);
        ring(at, V(eye.x - e.x, eye.y - e.y, eye.z - e.z).normalize(), 7, 0.45, 1, TEAM[model.team].core);
      } else if (e.type === 'wardbreak') {
        shards(at, bladeMat[model.team], 24, 7, 0.55, 0.4);
        sparks(at, 50, 22, 0.3, teamColor[model.team], 0.9);
        for (let i = 0; i < 2; i++) ring(at, spin(), 6, 0.5, 0.9, TEAM[model.team].glow);
      } else if (e.type === 'combo') {
        if (e.name === 'Shatter') {
          shards(at, iceMat, 18, 6, 0.5, 0.35);
          sparks(at, 40, 20, 0.3, frost, 0.9);
        } else if (e.name === 'Overload') {
          ball(at, elHalo.storm, 7, 0.25);
          shards(at, elBlade.fire, 16, 6, 0.5, 0.3);
          smoke(at, 14, 10, 1.4, 0.9, dusk);
        } else if (e.name === 'Conduct') {
          shards(at, elBlade.storm, 18, 5, 0.3, 0.4);
        }
      } else if (e.type === 'surge') {
        ball(at, haloMat[model.team], 9, 0.35);
        for (let i = 0; i < 3; i++) ring(at, spin(), 8, 0.6, 0.9, TEAM[model.team].glow);
        sparks(at, 50, 18, 0.3, teamColor[model.team], 1);
      } else if (e.type === 'blast') {
        const el = BLAST[e.kind],
          c = elColor[el];
        ball(at, elHalo[el], e.r * 1.5, 0.3);
        shards(at, elBlade[el], 20, e.r, 0.7, 0.36);
        sparks(at, 46, e.r * 2.6, 0.34, c, 0.8);
        for (let i = 0; i < 2; i++) ring(at, spin(), e.r, 0.5, 0.85, COLORS[el]);
        smoke(at, el === 'fire' ? 26 : 14, e.r * 1.6, 2, 1.2, el === 'fire' ? dusk : el === 'frost' ? frost : air, 0.5);
      } else if (e.type === 'thunder') {
        bolt(at.clone().add(V(rand(-5, 5), 42, rand(-5, 5))), at, e.team, eye);
        ball(at, elHalo.storm, 7, 0.2);
        sparks(at, 18, 16, 0.24, elColor.storm);
      } else if (e.type === 'blink') {
        const from = V(e.from.x, e.from.y, e.from.z);
        if (from.distanceToSquared(at) > 1) bolt(from, at, model.team, eye);
        ball(from, elHalo.storm, 5, 0.25);
        smoke(from, 10, 5, 1.2, 0.7);
      } else if (e.type === 'bolt') {
        const m = model.muzzle().clone();
        ball(m, flameHalo, 1.5, 0.11);
        shards(m, flameMat, 5, 1.1, 0.13, 0.1, V(e.ax, e.ay, e.az));
      } else if (e.type === 'dash') {
        const dir = V(e.dx, e.dy, e.dz);
        ring(at, dir, 5.5, 0.55);
        ring(at.clone().addScaledVector(dir, 1.5), dir, 3, 0.4, 0.6);
        for (const [t, k] of [
          [0.07, 3.6],
          [0.15, 2.6],
        ])
          later.push({ t, run: () => ring(at.clone().addScaledVector(dir, t * 62), dir, k, 0.5, 0.6) });
        smoke(at, 9, 5, 1.3, 0.8);
      } else if (e.type === 'impact') {
        const t = e.team;
        shards(
          at,
          e.kind === 'lance' ? iceMat : bladeMat[t],
          e.kind === 'bolt' ? 7 : 13,
          e.kind === 'bolt' ? 2.6 : 4.6,
          e.kind === 'bolt' ? 0.3 : 0.5,
          0.24,
        );
        ball(at, haloMat[t], e.kind === 'bolt' ? 2 : 4.5, 0.16);
        sparks(at, e.kind === 'bolt' ? 8 : 26, 16, 0.2, teamColor[t]);
        if (e.kind !== 'bolt') smoke(at, 8, 5, 1.2, 0.9);
        if (e.on === 'water') {
          for (let i = 0; i < 16; i++)
            P.emit(
              at.x,
              at.y,
              at.z,
              rand(-3, 3),
              rand(5, 12),
              rand(-3, 3),
              rand(0.4, 0.8),
              rand(0.2, 0.5),
              foam,
              0.9,
              0.8,
              -22,
            );
        } else if (e.on === 'earth') {
          sparks(at, 8, 9, 0.3, soil, 0.9);
          smoke(at, 5, 3, 1.2, 0.9, soil, 0.5);
        } else if (e.on === 'stone') {
          sparks(at, 9, 9, 0.34, stone, 0.9);
          smoke(at, 4, 3, 1.1, 0.9, stone, 0.5);
        }
      } else if (e.type === 'reflect' || e.type === 'block') {
        // Contact is on the shell, facing the blow; sparks skate off along it.
        const n = V(e.dx, e.dy, e.dz),
          p = model.root.position.clone().addScaledVector(n, 1.75),
          big = !['bolt', 'hail', 'beam'].includes(e.kind);
        shards(p, bladeMat[model.team], big ? 12 : 5, big ? 4.2 : 2.2, big ? 0.42 : 0.26, 0.24, n);
        ball(p, haloMat[model.team], big ? 4 : 2, 0.16);
        ring(p, n, big ? 4.2 : 2, 0.3, 0.9, TEAM[model.team].core);
        for (let i = 0; i < (big ? 22 : 8); i++) {
          const o = spin();
          o.addScaledVector(n, -o.dot(n)).normalize();
          const s = rand(6, 20);
          P.emit(
            p.x,
            p.y,
            p.z,
            o.x * s + n.x * 4,
            o.y * s + n.y * 4,
            o.z * s + n.z * 4,
            rand(0.2, 0.5),
            rand(0.1, 0.22),
            coreColor[model.team],
            1,
            3,
          );
        }
      } else if (e.type === 'ward') {
        ring(at, V(0, 1, 0), 3.4, 0.35, 0.8, TEAM[model.team].glow);
        sparks(at, 14, 9, 0.18, teamColor[model.team], 0.5);
      } else if (e.type === 'wardend') {
        for (let i = 0; i < 26; i++) {
          const o = spin();
          P.emit(
            at.x + o.x * 1.75,
            at.y + o.y * 1.75,
            at.z + o.z * 1.75,
            o.x * 2,
            o.y * 2 - 1.5,
            o.z * 2,
            rand(0.4, 0.9),
            rand(0.12, 0.28),
            teamColor[model.team],
            0.9,
            1.5,
          );
        }
      } else if (e.type === 'cast' && e.spell === 'burst') {
        for (let i = 0; i < 3; i++) ring(at, spin(), 12, 0.55, 0.8);
        smoke(at, 70, 34, 2.6, 1.5, air, 0.6);
        shards(at, bladeMat[model.team], 18, 10, 0.5, 0.35);
      } else if (e.type === 'cast' && e.spell === 'lightning')
        bolt(model.muzzle().clone(), at.clone().add(V(e.ax, e.ay, e.az).multiplyScalar(e.len ?? 95)), model.team, eye);
      else if (e.type === 'cast' && ['nova', 'phoenix', 'blink'].includes(e.spell)) ring(at, spin(), 6, 0.35, 0.7);
      else if (e.type === 'cast') {
        const m = model.muzzle().clone(),
          a = V(e.ax, e.ay, e.az);
        ball(m, haloMat[model.team], e.spell === 'beam' ? 9 : 4, 0.25);
        shards(m, bladeMat[model.team], 12, e.spell === 'beam' ? 7 : 3, 0.35, 0.28);
        ring(m, a, e.spell === 'beam' ? 7 : 3, 0.45, 0.8, TEAM[model.team].core);
      } else if (e.type === 'freeze') {
        smoke(at, 14, 5, 0.9, 0.9, frost, 0.7);
        sparks(at, 24, 9, 0.22, frost, 0.8);
      } else if (e.type === 'death') {
        shards(at, bladeMat[1 - model.team], 26, 12, 0.6, 0.45);
        ball(at, haloMat[1 - model.team], 13, 0.4);
        for (let i = 0; i < 3; i++) ring(at, spin(), 11, 0.8, 0.7);
        smoke(at, 60, 17, 2.6, 2.2, dusk, 0.6);
        sparks(at, 70, 30, 0.3, teamColor[1 - model.team], 1);
      }
    },

    sync(w, models, alpha, now, dt, eye, still) {
      time.value = now;
      const live = new Set();
      for (const s of w.shots) {
        live.add(s.id);
        let g = shots.get(s.id);
        if (!g) shots.set(s.id, (g = makeShot(s)));
        g.position.set(s.px + (s.x - s.px) * alpha, s.py + (s.y - s.py) * alpha, s.pz + (s.z - s.pz) * alpha);
        if (s.type === 'thunder') {
          g.rotation.y = now * 3;
          continue;
        }
        if (s.type === 'meteor') {
          if (dt)
            for (let i = 0; i < 4; i++) {
              const o = spin().multiplyScalar(1.4);
              P.emit(
                g.position.x + o.x,
                g.position.y + o.y,
                g.position.z + o.z,
                o.x * 2,
                o.y * 2,
                o.z * 2,
                0.7,
                1.5,
                Math.random() < 0.5 ? elColor.fire : dusk,
                0.8,
                1,
                0.9,
              );
            }
          continue;
        }
        if (s.type === 'blizzard' || s.type === 'maelstrom') {
          for (const m of g.children) {
            const u = m.userData;
            if (u.edge) continue;
            const a = u.a + now * u.s * (s.type === 'maelstrom' ? 2 : 1);
            m.position.set(Math.cos(a) * u.r, u.y + Math.sin(a * 1.7) * 0.6, Math.sin(a) * u.r);
            m.rotation.set(a * 2, a, 0);
          }
          for (let i = 0; i < 3; i++)
            if (Math.random() < dt * 40) {
              const o = spin().multiplyScalar(s.r * rand(0.4, 1));
              P.emit(
                g.position.x + o.x,
                g.position.y + o.y,
                g.position.z + o.z,
                -o.z * 1.5,
                0,
                o.x * 1.5,
                0.9,
                2.4,
                frost,
                0.3,
                1,
                0.8,
              );
            }
          continue;
        }
        d.set(s.vx, s.vy, s.vz).normalize();
        g.quaternion.setFromUnitVectors(Z, d);
        // The blade's head sits on the shot; its tail never reaches back past the muzzle.
        const u = g.userData,
          len = Math.min(u.len, g.position.distanceTo(u.from) + 0.5);
        g.scale.set(u.w, u.w, Math.max(0.1, len));
        g.position.addScaledVector(d, -len);
        if (s.type === 'seeker' && dt)
          P.emit(
            g.position.x,
            g.position.y,
            g.position.z,
            rand(-0.3, 0.3),
            rand(-0.3, 0.3),
            rand(-0.3, 0.3),
            0.9,
            0.5,
            air,
            0.55,
            1,
            1.5,
          );
      }
      for (const [id, g] of shots)
        if (!live.has(id)) {
          drop(g);
          shots.delete(id);
        }

      for (const m of w.mages) {
        const model = models.get(m.id),
          muzzle = q.copy(model.muzzle());
        // Beam
        let b = beams.get(m.id);
        if (m.beam) {
          if (!b) {
            b = beamPool[m.team].pop() ?? makeBeam(teamColor[m.team]);
            b.userData.team = m.team;
            scene.add(b);
            beams.set(m.id, b);
          }
          const k = Math.min(1, (BEAM.time - m.beam.t) * 14) * Math.min(1, m.beam.t * 7);
          b.position.copy(muzzle);
          b.quaternion.setFromUnitVectors(Z, d.set(m.ax, m.ay, m.az));
          b.scale.set(BEAM.r * Math.max(0.01, k), BEAM.r * Math.max(0.01, k), Math.max(1, m.beam.len ?? BEAM.range));
          if (dt)
            for (let i = 0; i < 6; i++) {
              const t = rand(1, Math.min(70, m.beam.len ?? 70)),
                o = spin().multiplyScalar(BEAM.r * 1.2);
              P.emit(
                muzzle.x + m.ax * t + o.x,
                muzzle.y + m.ay * t + o.y,
                muzzle.z + m.az * t + o.z,
                o.x * 3 + m.ax * 12,
                o.y * 3 + m.ay * 12,
                o.z * 3 + m.az * 12,
                0.5,
                0.26,
                teamColor[m.team],
              );
            }
        } else if (b) {
          drop(b);
          beamPool[b.userData.team].push(b);
          beams.delete(m.id);
        }
        // Gathering light: petals curl in to the muzzle
        let c = charges.get(m.id);
        if (m.casting) {
          if (!c) {
            c = new THREE.Group();
            const s = new THREE.Sprite(haloMat[m.team]);
            c.add(s);
            c.userData.ball = s;
            for (let i = 0; i < 11; i++) {
              const p = new THREE.Mesh(strip, bladeMat[m.team]);
              p.frustumCulled = false;
              p.renderOrder = 6;
              c.add(p);
            }
            scene.add(c);
            charges.set(m.id, c);
          }
          const k = 1 - m.casting.t / m.casting.total,
            big =
              m.casting.spell === 'beam'
                ? 1
                : SPELLS[m.casting.spell].runes.length === 3
                  ? 0.75
                  : m.casting.spell === 'lightning'
                    ? 0.6
                    : 0.4;
          c.position.copy(muzzle);
          c.quaternion.setFromUnitVectors(Z, d.set(m.ax, m.ay, m.az));
          c.userData.ball.scale.setScalar((0.3 + k * 2.1 + Math.random() * 0.25) * big);
          c.children.forEach((p, i) => {
            if (!i) return;
            const a = (i / 11) * 6.283 + now * 5,
              r = (0.35 + k * 1.1) * big;
            p.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
            p.rotation.set(0, Math.PI / 2, 0);
            p.quaternion.setFromUnitVectors(Z, V(Math.cos(a + 1), Math.sin(a + 1), 0.35).normalize());
            p.scale.set(0.16 * big, 0.16 * big, (0.5 + k * 1.3) * big * (0.7 + (i % 3) * 0.3));
          });
          if (dt && Math.random() < 0.8) {
            const o = spin().multiplyScalar(3 * big + 0.8);
            P.emit(
              muzzle.x + o.x,
              muzzle.y + o.y,
              muzzle.z + o.z,
              -o.x * 3.4,
              -o.y * 3.4,
              -o.z * 3.4,
              0.3,
              0.16,
              teamColor[m.team],
              1,
              0,
            );
          }
        } else if (c) {
          drop(c);
          charges.delete(m.id);
        }
        // Smoke from the boots
        let t = trails.get(m.id);
        if (!t) trails.set(m.id, (t = trailPool.pop() ?? [createTrail(scene), createTrail(scene)]));
        const k =
          still || m.ground
            ? 0
            : m.dashT > 0 || m.boosting
              ? 1.5
              : Math.min(1, Math.hypot(m.vx, m.vy, m.vz) / MAX_SPEED) * 0.95;
        if (dt) model.jets().forEach((j, i) => t[i].update(j, k, dt, eye));
        if (dt && m.alive) {
          if (m.surge)
            for (let i = 0; i < 2; i++) {
              const o = spin().multiplyScalar(0.9);
              P.emit(
                m.x + o.x,
                m.y + o.y - 0.4,
                m.z + o.z,
                m.vx * 0.8,
                m.vy * 0.8 + 3,
                m.vz * 0.8,
                0.5,
                0.42,
                teamColor[m.team],
                0.9,
                1,
              );
            }
          if (m.burnT > 0 && Math.random() < 0.6)
            P.emit(
              m.x + rand(-0.4, 0.4),
              m.y + rand(-0.6, 0.6),
              m.z + rand(-0.4, 0.4),
              m.vx * 0.7,
              m.vy * 0.7 + 3,
              m.vz * 0.7,
              0.45,
              0.5,
              elColor.fire,
              0.9,
              1,
            );
          if (m.slowT > 0 && Math.random() < 0.4)
            P.emit(
              m.x + rand(-0.6, 0.6),
              m.y + rand(-0.8, 0.8),
              m.z + rand(-0.6, 0.6),
              m.vx * 0.5,
              m.vy * 0.5 - 1,
              m.vz * 0.5,
              0.7,
              0.24,
              frost,
              1,
              1,
            );
          // Mana streams in while you gather it from a cloud.
          if (m.gathering) {
            const o = spin().multiplyScalar(4);
            P.emit(
              m.x + o.x,
              m.y + o.y,
              m.z + o.z,
              m.vx - o.x * 3,
              m.vy - o.y * 3,
              m.vz - o.z * 3,
              0.33,
              0.26,
              manaBlue,
              1,
              0,
            );
          }
        }
        if (!m.alive && dt) P.emit(m.x, m.y, m.z, rand(-1, 1), rand(0, 2), rand(-1, 1), 1.6, 1.4, dusk, 0.6, 1, 1.6);
      }
    },

    update(dt) {
      P.update(dt);
      for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0) later.splice(i, 1)[0].run();
      for (let i = fading.length - 1; i >= 0; i--) {
        const f = fading[i];
        f.life -= dt;
        if (f.life <= 0) {
          f.mesh.removeFromParent();
          fading.splice(i, 1);
        } else f.tick(1 - f.life / f.total);
      }
    },
    // Someone has left the sky for good: hand back what followed them about.
    forget(id) {
      const b = beams.get(id),
        c = charges.get(id),
        t = trails.get(id);
      if (b) {
        drop(b);
        beamPool[b.userData.team].push(b);
        beams.delete(id);
      }
      if (c) {
        drop(c);
        charges.delete(id);
      }
      if (t) {
        t.forEach((x) => x.clear());
        trailPool.push(t);
        trails.delete(id);
      }
    },
    reset() {
      for (const b of beams.values()) beamPool[b.userData.team].push(b);
      for (const map of [shots, beams, charges]) {
        for (const g of map.values()) drop(g);
        map.clear();
      }
      for (const t of trails.values()) {
        t.forEach((x) => x.clear());
        trailPool.push(t);
      }
      trails.clear();
      later.length = 0;
      for (const f of fading) f.mesh.removeFromParent();
      fading.length = 0;
    },
  };
}
