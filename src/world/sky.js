// Painted sky: towers of cumulus, an overcast dome, and the storm that rings them.
import * as THREE from 'three';
import { CELL, RADIUS, SKY, cloudAt } from '../rules/sim.js';

const NOISE = `float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}`;

const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// Four painted puffs, lit from above. Red holds light, green holds shape.
function puffs() {
  const S = 256,
    data = new Uint8Array(S * 2 * S * 2 * 4),
    r = rng(91);
  const grid = Float32Array.from({ length: 4096 }, () => r());
  const at = (x, y) => grid[((y & 63) << 6) | (x & 63)];
  const noise = (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y);
    let f = x - i,
      g = y - j;
    f = f * f * (3 - 2 * f);
    g = g * g * (3 - 2 * g);
    return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
  };
  const fbm = (x, y) =>
    noise(x, y) * 0.5 +
    noise(x * 2.1, y * 2.1) * 0.27 +
    noise(x * 4.3, y * 4.3) * 0.15 +
    noise(x * 8.7, y * 8.7) * 0.08;
  for (let k = 0; k < 4; k++) {
    const lobes = Array.from({ length: 17 }, (_, i) => {
      const a = r() * 6.283,
        d = Math.sqrt(r()) * 0.5;
      return i < 3 ? [(i - 1) * 0.24, 0.06, 0.4] : [Math.cos(a) * d * 1.1, Math.sin(a) * d * 0.85, 0.12 + r() * 0.2];
    });
    const H = new Float32Array(S * S);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const wob = fbm(x / 27 + k * 13, y / 27) - 0.5,
          wob2 = fbm(x / 27 + 31, y / 27 + k * 9) - 0.5;
        const u = (x / S - 0.5) * 2 + wob * 0.34,
          v = (y / S - 0.5) * 2 + wob2 * 0.34;
        let h = 0;
        for (const [a, b, q] of lobes) {
          const t = 1 - ((u - a) ** 2 + (v - b) ** 2) / (q * q);
          if (t > 0) {
            const e = Math.sqrt(t) * q;
            h = Math.max(h, e) + Math.min(h, e) * 0.1;
          }
        }
        H[y * S + x] = h + (h > 0 ? (fbm(x / 13, y / 13 + k * 5) - 0.5) * 0.06 : 0);
      }
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const g = (i, j) => H[Math.min(S - 1, Math.max(0, y + j)) * S + Math.min(S - 1, Math.max(0, x + i))],
          h = g(0, 0);
        const dx = (g(-7, 0) - g(7, 0)) * 3.4,
          dy = (g(0, -7) - g(0, 7)) * 3.4,
          l = Math.hypot(dx, dy, 1);
        const light =
          0.5 + (0.34 * (dy * -0.85 + dx * -0.3)) / l + (0.5 - y / S) * 0.25 + (fbm(x / 18 + 7, y / 18) - 0.5) * 0.3;
        const o = (((1 - (k >> 1)) * S + (S - 1 - y)) * S * 2 + (k % 2) * S + x) * 4,
          edge = Math.min(x, y, S - 1 - x, S - 1 - y) / 11;
        data[o] = Math.max(0, Math.min(255, light * 255));
        data[o + 1] = Math.max(0, Math.min(1, h * 5.5)) * Math.min(1, edge) * 255;
        data[o + 3] = 255;
      }
  }
  const t = new THREE.DataTexture(data, S * 2, S * 2);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function createSky(scene, renderer) {
  const hemi = new THREE.HemisphereLight('#e6ead4', '#5c6a5c', 1.75);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3d2', 2.5);
  sun.position.set(-0.5, 1, 0.25);
  scene.add(sun);
  scene.fog = new THREE.Fog('#a5af9a', 60, 420);

  // The sky's five colours, and how far they pull the clouds away from their own.
  const C = Object.fromEntries(['low', 'mid', 'high', 'gap', 'rim'].map((k) => [k, { value: new THREE.Color() }])),
    tint = { value: new THREE.Color(1, 1, 1) };
  const uniforms = { time: { value: 0 }, clear: { value: 0 }, ...C };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(900, 40, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms,
      vertexShader:
        'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform float time,clear; uniform vec3 low,mid,high,gap,rim; ${NOISE}
      void main(){ vec3 v=normalize(d); vec2 q=v.xz/(abs(v.y)*.9+.28)*1.7+time*.004; float f=fbm(q+fbm(q*1.4)*.8);
      vec3 c=mix(low,mid,smoothstep(.3,.62,f)); c=mix(c,high,smoothstep(.6,.8,f));
      c=mix(c,gap,(1.-smoothstep(.2+.27*clear,.36+.24*clear,f))*(.6+.4*clear));
      c=mix(c,rim*1.08,(1.-smoothstep(.08,.42,v.y))*.5*clear);
      c=mix(c,rim,1.-smoothstep(-.02,.2,v.y));
      // Solar disc and atmospheric halo, aligned with the scene light.
      float angle=acos(clamp(dot(v,normalize(vec3(-.5,1.,.25))),-1.,1.));
      float halo=exp(-angle*5.)*.65;
      float ring=(1.-smoothstep(.004,.012,abs(angle-.19)))*.12;
      float disc=1.-smoothstep(.042,.047,angle);
      vec3 light=vec3(1.,.78,.43)*(halo+ring)+vec3(1.,.91,.68)*disc*1.7;
      gl_FragColor=vec4(pow(c,vec3(2.2))+light,1.); }`,
    }),
  );
  // Both the overcast and the fields are painted once, then reused as pictures.
  const cube = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType }),
    studio = new THREE.Scene();
  studio.add(dome);
  const eye = new THREE.CubeCamera(1, 2000, cube);
  scene.background = cube.texture;

  // The storm that rings the sky: a wall of dark cloud that turns slowly, drawn from two sliding layers of one small texture.
  const W = 256,
    H = 128,
    soft = new Uint8Array(W * H * 4),
    q = rng(5),
    cells = Float32Array.from({ length: 4096 }, () => q());
  const smooth = (x, y, px) => {
    const i = Math.floor(x),
      j = Math.floor(y);
    let f = x - i,
      g = y - j;
    f = f * f * (3 - 2 * f);
    g = g * g * (3 - 2 * g);
    const c = (a, b) => cells[((b & 63) << 6) | (((a % px) + px) % px)];
    return (c(i, j) * (1 - f) + c(i + 1, j) * f) * (1 - g) + (c(i, j + 1) * (1 - f) + c(i + 1, j + 1) * f) * g;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let v = 0;
      for (const [n, a, o] of [
        [8, 0.5, 0],
        [16, 0.27, 9],
        [32, 0.15, 23],
        [64, 0.08, 41],
      ])
        v += a * smooth((x / W) * n, (y / W) * n + o, n);
      soft.set([v * 255, v * 255, v * 255, 255], (y * W + x) * 4);
    }
  const bank = new THREE.DataTexture(soft, W, H);
  bank.wrapS = THREE.RepeatWrapping;
  bank.wrapT = THREE.MirroredRepeatWrapping;
  bank.magFilter = THREE.LinearFilter;
  bank.minFilter = THREE.LinearMipmapLinearFilter;
  bank.generateMipmaps = true;
  bank.needsUpdate = true;
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 330, 72, 1, true),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: {
        map: { value: bank },
        time: uniforms.time,
        bolt: { value: new THREE.Vector4(0, 0, 0, 0) },
        tint,
        rim: C.rim,
        clear: uniforms.clear,
      },
      vertexShader:
        'varying vec2 u; varying vec3 w; varying float far; void main(){ u=uv; w=(modelMatrix*vec4(position,1.)).xyz; vec4 m=modelViewMatrix*vec4(position,1.); far=-m.z; gl_Position=projectionMatrix*m; }',
      fragmentShader: `uniform sampler2D map; uniform float time,clear; uniform vec4 bolt; uniform vec3 tint,rim; varying vec2 u; varying vec3 w; varying float far;
      void main(){ float a=texture2D(map,vec2(u.x*8.+time*.006,u.y*2.4)).r, b=texture2D(map,vec2(u.x*19.+time*.014,u.y*5.6+a*.6)).r; float f=a*.62+b*.38;
      vec3 c=mix(vec3(.115,.145,.15),vec3(.235,.275,.265),smoothstep(.4,.5,f)); c=mix(c,vec3(.36,.40,.365),smoothstep(.56,.64,f)*u.y);
      c=mix(c*tint,rim*.87,smoothstep(60.,330.,far)*.8); float g=exp(-dot((w-bolt.xyz)*vec3(1.,.7,1.),(w-bolt.xyz)*vec3(1.,.7,1.))/3200.)*bolt.w; c+=vec3(.62,.6,.75)*g*(.4+f);
      gl_FragColor=vec4(pow(c,vec3(2.2)),smoothstep(.9-.24*clear,.56-.14*clear,u.y+(.5-f)*.9)); }`,
    }),
  );
  wall.position.y = 5;
  wall.renderOrder = 0;
  scene.add(wall);
  const bolt = wall.material.uniforms.bolt.value;
  let boltT = 3,
    thunder = 0;

  // With no ground below, a sea of cloud lies where the land would be.
  const sea = new THREE.Mesh(
    new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      fog: false,
      uniforms: { map: { value: bank }, ...uniforms },
      vertexShader:
        'varying vec3 w; varying float far; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; vec4 m=viewMatrix*vec4(w,1.); far=-m.z; gl_Position=projectionMatrix*m; }',
      fragmentShader: `uniform sampler2D map; uniform float time; uniform vec3 low,mid,high,rim; varying vec3 w; varying float far;
      void main(){ vec2 q=w.xz*.0042; float a=texture2D(map,q+time*.0012).r, b=texture2D(map,q*2.7+vec2(a*.35-time*.002,a*.2)).r, d=texture2D(map,q*7.3+b*.3).r, f=a*.5+b*.34+d*.16, g=texture2D(map,q+time*.0012+vec2(.02,-.02)).r*.5+texture2D(map,q*2.7+vec2(a*.35-time*.002+.03,a*.2-.03)).r*.34+d*.16;
      vec3 c=mix(mix(low,mid,.55),mid,smoothstep(.4,.5,f)); c=mix(c,high,smoothstep(.0,.05,f-g)*smoothstep(.36,.56,f)*.85); c=mix(c,rim,smoothstep(70.,380.,far)); gl_FragColor=vec4(pow(c,vec3(2.2)),1.); }`,
    }),
  );
  sea.position.y = SKY.low - 16;
  sea.visible = false;
  scene.add(sea);
  // The storm stands wherever the level puts it.
  let radius = 0;
  const ringAt = (r) => {
    radius = r;
    wall.scale.set(r + 42, 1, r + 42);
    sea.scale.set(r + 60, 1, r + 60);
  };
  ringAt(RADIUS);

  let owed = 0, // time passed since the clouds last moved
    rested = true;
  // Clouds are camera-facing puffs, sorted back to front.
  const MAX = 620,
    base = new THREE.PlaneGeometry(1, 1),
    geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.setAttribute('position', base.attributes.position);
  geo.setAttribute('uv', base.attributes.uv);
  const at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4),
    info = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  at.setUsage(THREE.DynamicDrawUsage);
  info.setUsage(THREE.DynamicDrawUsage);
  const lit = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  lit.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('at', at);
  geo.setAttribute('info', info);
  geo.setAttribute('lit', lit);
  const cloudMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { map: { value: puffs() }, tint, rim: C.rim },
    vertexShader: `attribute vec4 at; attribute vec3 info,lit; varying vec3 lamp; varying vec2 u; varying float lift,far,near;
      void main(){ lamp=lit; float k=info.x; u=(uv+vec2(mod(k,2.),floor(k/2.)))*.5; if(info.z<0.) u.x=(1.-uv.x+mod(k,2.))*.5; lift=info.y+(uv.y-.5)*.45;
      vec4 m=viewMatrix*vec4(at.xyz,1.); vec2 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xy+vec2(0.,.001)); vec2 q=position.xy*at.w; m.xy+=vec2(q.x*up.y+q.y*up.x,-q.x*up.x+q.y*up.y);
      far=smoothstep(70.,420.,-m.z); near=smoothstep(at.w*.3+1.,at.w*.85+5.,-m.z); gl_Position=near>.02?projectionMatrix*m:vec4(2.,2.,2.,1.); }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 tint,rim; varying vec3 lamp; varying vec2 u; varying float lift,far,near;
      void main(){ vec4 t=texture2D(map,u); float a=smoothstep(.04,.85,t.g)*near; if(a<.01) discard; float l=clamp(t.r*.85+lift*.62-.2,0.,1.);
      vec3 c=mix(vec3(.24,.29,.255),vec3(.42,.475,.40),smoothstep(.16,.4,l)); c=mix(c,vec3(.63,.665,.53),smoothstep(.38,.56,l)); c=mix(c,vec3(.88,.875,.74),smoothstep(.56,.8,l));
      c=mix(c*tint,rim*1.03,far*.7); c=max(c+lamp*(.35+l*.75),vec3(.05,.065,.07)); gl_FragColor=vec4(c*c*(.8+.2*c),a); }`,
  });
  const tower = (r, x, y, z, rad, count) =>
    Array.from({ length: count }, () => {
      const a = r() * Math.PI * 2,
        d = Math.sqrt(r()) * rad,
        h = (r() * 1.7 - 0.75) * rad * (1 - (d / rad) * 0.45);
      return {
        x: x + Math.cos(a) * d,
        y: y + h,
        z: z + Math.sin(a) * d,
        s: rad * (0.75 + r() * 0.75),
        ox: 0,
        oy: 0,
        oz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        thin: 0,
        cr: 0,
        cg: 0,
        cb: 0,
        k: Math.floor(r() * 4),
        l: 0.42 + (h / rad) * 0.45,
        f: r() < 0.5 ? -1 : 1,
      };
    });
  const mesh = new THREE.Mesh(geo, cloudMat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);
  let world = null,
    ring = [];
  const keys = [],
    towers = new Map(),
    REACH = 205;

  const active = new Set();
  const hex = (c) => {
    const v = parseInt(c.slice(1), 16);
    return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
  };
  return {
    bank,
    // Repaint the sky, its light and its haze.
    mood({ sky, sun: light, clear = 0 }) {
      uniforms.clear.value = clear;
      for (const k in C) C[k].value.setRGB(...hex(sky[k]), THREE.LinearSRGBColorSpace);
      const r = C.rim.value;
      tint.value.setRGB(
        ...[r.r / 0.58, r.g / 0.63, r.b / 0.53].map((v) => Math.max(0.55, Math.min(1.45, v))),
        THREE.LinearSRGBColorSpace,
      );
      scene.fog.color.setRGB(...hex(sky.rim).map((v) => Math.min(1, v * 1.09)), THREE.SRGBColorSpace);
      sun.color.set(light);
      hemi.color.set(sky.high).lerp(new THREE.Color('#ffffff'), 0.25);
      hemi.groundColor.set(sky.low);
      eye.update(renderer, studio);
    },
    // Shove the cloud near a point: outwards by `push`, and along with whatever went by.
    disturb(x, y, z, r, push, dx = 0, dy = 0, dz = 0, thin = 0.4) {
      for (const c of keys) {
        if (c.far) continue;
        const ax = c.x + c.ox - x,
          ay = c.y + c.oy - y,
          az = c.z + c.oz - z,
          reach = r + c.s * 0.55,
          d2 = ax * ax + ay * ay + az * az;
        if (d2 > reach * reach) continue;
        const d = Math.sqrt(d2) || 1,
          k = 1 - d / reach;
        c.vx += ((ax / d) * push + dx) * k;
        c.vy += ((ay / d) * push + dy) * k;
        c.vz += ((az / d) * push + dz) * k;
        c.thin = Math.min(0.75, c.thin + thin * k);
        active.add(c);
      }
    },
    // A burst of light catches the clouds around it.
    light(x, y, z, r, color, power = 1) {
      for (const c of keys) {
        const d = Math.hypot(c.wx - x, c.wy - y, c.wz - z);
        if (d > r + c.s * 0.5) continue;
        const k = power * (1 - d / (r + c.s * 0.5)) ** 1.5;
        c.cr = Math.max(c.cr, color.r * k);
        c.cg = Math.max(c.cg, color.g * k);
        c.cb = Math.max(c.cb, color.b * k);
        active.add(c);
      }
    },
    // True once for each flash close enough to be heard.
    get thunder() {
      const t = thunder;
      thunder = 0;
      return t;
    },
    // Cover comes from the rules. The storm's own towers stand along the rim and mark it.
    build(w) {
      world = w;
      ringAt(w.radius);
      sea.visible = !!w.bare;
      towers.clear();
      active.clear();
      keys.length = 0;
      ring = [];
      const r = rng(7 + (w.sky % 1e6));
      const n = Math.round((34 * radius) / RADIUS);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r() * 0.12,
          d = radius + 14 + r() * 16;
        for (const c of tower(r, Math.cos(a) * d, -70 + (i % 3) * 58 + r() * 30, Math.sin(a) * d, 26 + r() * 16, 6)) {
          c.dark = 0.2 + r() * 0.1;
          ring.push(c);
        }
      }
    },
    update(time, camera, step = 0) {
      // Clouds are slow: every other frame is plenty.
      owed += step;
      if (step && (rested = !rested)) return;
      const dt = owed;
      owed = 0;
      const { x, y, z } = camera.position,
        ci = Math.round(x / CELL),
        cj = Math.round(z / CELL),
        n = Math.ceil(REACH / CELL);
      keys.length = 0;
      // Torn cloud drifts on, slows, and closes up again over a few seconds.
      const slow = Math.exp(-1.5 * dt),
        dim = Math.exp(-6 * dt),
        heal = Math.exp(-0.45 * dt);
      if (dt)
        for (const c of active) {
          c.vx = (c.vx - c.ox * 0.55 * dt) * slow;
          c.vy = (c.vy - c.oy * 0.55 * dt) * slow;
          c.vz = (c.vz - c.oz * 0.55 * dt) * slow;
          c.ox += c.vx * dt;
          c.oy += c.vy * dt;
          c.oz += c.vz * dt;
          c.thin *= heal;
          c.cr *= dim;
          c.cg *= dim;
          c.cb *= dim;
          if (
            Math.abs(c.ox) +
              Math.abs(c.oy) +
              Math.abs(c.oz) +
              Math.abs(c.vx) +
              Math.abs(c.vy) +
              Math.abs(c.vz) +
              c.thin +
              c.cr +
              c.cg +
              c.cb <
            0.05
          ) {
            c.ox = c.oy = c.oz = c.vx = c.vy = c.vz = c.thin = c.cr = c.cg = c.cb = 0;
            active.delete(c);
          }
        }
      const add = (c, ox, oz, grow, far = false) => {
        c.far = far;
        c.wx = c.x + c.ox + ox;
        c.wy = c.y + c.oy;
        c.wz = c.z + c.oz + oz;
        c.g = grow * (1 - c.thin * 0.6);
        c.d = (c.wx - x) ** 2 + (c.wy - y) ** 2 + (c.wz - z) ** 2;
        keys.push(c);
      };
      uniforms.time.value = time;
      bolt.w *= Math.exp(-7 * dt);
      boltT -= dt;
      if (boltT <= 0) {
        // somewhere in the wall, a flash; often a second one right behind it
        const again = Math.random() < 0.45,
          a = Math.atan2(z, x) + (Math.random() - 0.5) * 3.2;
        boltT = again ? 0.13 : 1.6 + Math.random() * 4.5;
        if (bolt.w < 0.2)
          bolt.set(Math.cos(a) * (radius + 42), -40 + Math.random() * 110, Math.sin(a) * (radius + 42), 1);
        else bolt.w = 1;
        for (const c of ring) {
          const d = Math.hypot(c.x - bolt.x, c.y - bolt.y, c.z - bolt.z);
          if (d < 75) {
            c.cr = Math.max(c.cr, 0.5 * (1 - d / 75));
            c.cg = Math.max(c.cg, 0.48 * (1 - d / 75));
            c.cb = Math.max(c.cb, 0.62 * (1 - d / 75));
            active.add(c);
          }
        }
        thunder = Math.max(0, 1 - Math.hypot(bolt.x - x, bolt.z - z) / 420);
      }
      for (const c of ring) add(c, 0, 0, 1);
      for (let i = ci - n; i <= ci + n; i++)
        for (let j = cj - n; j <= cj + n; j++) {
          const key = `${i},${j}`;
          let t = towers.get(key);
          if (!t) {
            // cover
            const c = cloudAt(world, i, j),
              r = rng(1 + Math.abs((i * 7919 + j * 104729 + world.sky) % 2147480000));
            t = { x: i * CELL, z: j * CELL, puffs: [...(c ? tower(r, c.x, c.y, c.z, c.r * 1.05, 11) : [])] };
            towers.set(key, t);
          }
          // Clouds swell into being out in the haze instead of popping up.
          const grow = Math.min(1, (REACH - Math.hypot(t.x - x, t.z - z)) / 40);
          if (grow > 0) for (const c of t.puffs) add(c, 0, 0, grow);
        }
      if (towers.size > 600) towers.clear();
      keys.sort((p, q) => q.d - p.d); // the farthest are drawn first, and left out first
      if (keys.length > MAX) keys.splice(0, keys.length - MAX);
      keys.forEach((c, i) => {
        at.setXYZW(i, c.wx, c.wy, c.wz, c.s * 1.5 * c.g);
        const q = c.dark ?? 0;
        lit.setXYZ(i, c.cr - q, c.cg - q, c.cb - q * 0.8);
        info.setXYZ(i, c.k, c.l, c.f);
      });
      geo.instanceCount = keys.length;
      at.needsUpdate = info.needsUpdate = lit.needsUpdate = true;
    },
  };
}
