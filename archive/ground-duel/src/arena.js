// The floating duelling ground, the sky and the sea of cloud below it.
import * as THREE from 'three';
import { ARENA, PILLARS } from './sim.js';
import { toon, glow } from './look.js';

const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function floorTexture() {
  const S = 2048, c = document.createElement('canvas'), r = rng(41);
  c.width = c.height = S;
  const g = c.getContext('2d'), u = S / 2 / (ARENA + 0.6);
  g.fillStyle = '#5b5148'; g.fillRect(0, 0, S, S); g.translate(S / 2, S / 2);
  const rings = [0, 2.3, 4.4, 6.4, 7.2, 9.2, 11.2, 12, 14.2, ARENA + 0.6];
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1] * u, b = rings[i] * u, band = i === 4 || i === 7;
    const n = i === 1 ? 1 : band ? 48 : 6 * Math.round(rings[i] * 0.55 + 2);
    for (let k = 0; k < n; k++) {
      const off = (i % 2) * Math.PI / n, t0 = (k / n) * Math.PI * 2 + off, t1 = ((k + 1) / n) * Math.PI * 2 + off, gap = 3;
      const l = band ? 33 + r() * 4 : 58 + r() * 11;
      g.fillStyle = `hsl(${band ? 196 : 32 + r() * 8} ${band ? 24 : 21 + r() * 9}% ${l}%)`;
      g.beginPath();
      if (i === 1) g.arc(0, 0, b - gap, 0, 7);
      else { g.arc(0, 0, b - gap, t0 + gap / b, t1 - gap / b); g.arc(0, 0, a + gap, t1 - gap / a, t0 + gap / a, true); }
      g.closePath(); g.fill();
      if (!band && r() < 0.3) {
        const t = (t0 + t1) / 2, d = (a + b) / 2;
        g.strokeStyle = 'rgba(70,55,45,.4)'; g.lineWidth = 3; g.beginPath(); g.moveTo(Math.cos(t) * d, Math.sin(t) * d);
        let x = Math.cos(t) * d, y = Math.sin(t) * d;
        for (let q = 0; q < 4; q++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; g.lineTo(x, y); }
        g.stroke();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function rock(radius, height, seed) {
  const r = rng(seed), geo = new THREE.CylinderGeometry(radius, radius * 0.12, height, 26, 6), p = geo.attributes.position;
  const bump = Array.from({ length: 7 * 26 }, () => 0.8 + r() * 0.42);
  for (let i = 0; i < p.count; i++) {
    const down = 0.5 - p.getY(i) / height;
    if (down < 0.01) continue;
    const ring = Math.round(down * 6), seg = Math.round(((Math.atan2(p.getX(i), p.getZ(i)) / Math.PI / 2 + 1) % 1) * 26) % 26;
    const k = bump[ring * 26 + seg] * (1 + Math.sin(down * Math.PI) * 0.25);
    p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
  }
  const flat = geo.toNonIndexed(); flat.computeVertexNormals();
  return flat;
}

const NOISE = `float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}`;

export function createArena(scene) {
  const group = new THREE.Group();
  scene.add(group);
  scene.fog = new THREE.Fog('#2c5a68', 55, 190);

  scene.add(new THREE.HemisphereLight('#a8dfe6', '#54303a', 1.25));
  const sun = new THREE.DirectionalLight('#ffcf9c', 2.6);
  sun.position.set(-14, 20, -9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 2, far: 55 });
  sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.09;
  scene.add(sun);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(ARENA + 0.6, 96).rotateX(-Math.PI / 2), toon('#b9b6b8', { map: floorTexture() }));
  floor.receiveShadow = true;
  group.add(floor);
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(ARENA + 0.6, ARENA + 0.2, 1, 96, 1, true).translate(0, -0.5, 0), toon('#6f6156'));
  const under = new THREE.Mesh(rock(ARENA + 0.1, 17, 9).translate(0, -9.4, 0), toon('#4d4a55'));
  group.add(lip, under);

  const lines = glow('#35d6bd', 0.95, { transparent: true, opacity: 0.8 });
  for (const r of [6.8, 11.6]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.045, r + 0.045, 120).rotateX(-Math.PI / 2), lines);
    ring.position.y = 0.012; group.add(ring);
  }

  // Broken teeth of stone round the rim.
  const r = rng(77), blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), toon('#a08e79'), 58), o = new THREE.Object3D();
  for (let i = 0; i < 58; i++) {
    const a = (i / 58) * Math.PI * 2, tall = 0.25 + r() * r() * 1.05;
    o.position.set(Math.cos(a) * (ARENA + 0.3), tall / 2 - 0.05, Math.sin(a) * (ARENA + 0.3));
    o.rotation.set((r() - 0.5) * 0.12, -a + (r() - 0.5) * 0.12, (r() - 0.5) * 0.12);
    o.scale.set(0.75, tall, 1.35 + r() * 0.3); o.updateMatrix(); blocks.setMatrixAt(i, o.matrix);
  }
  blocks.castShadow = blocks.receiveShadow = true;
  group.add(blocks);

  const crystals = [];
  PILLARS.forEach((p, i) => {
    const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = i * 1.7;
    const put = (geo, color, y, shadow = true) => { const m = new THREE.Mesh(geo, toon(color)); m.position.y = y; m.castShadow = m.receiveShadow = shadow; g.add(m); return m; };
    const h = 1.5 + (i % 3) * 0.35;
    put(new THREE.CylinderGeometry(1.2, 1.32, 0.35, 8), '#7d6d61', 0.17);
    put(new THREE.CylinderGeometry(0.88, 0.98, h, 8), '#b5a28a', 0.35 + h / 2);
    put(new THREE.CylinderGeometry(1.08, 0.92, 0.26, 8), '#7d6d61', 0.48 + h);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.34).scale(0.8, 1.5, 0.8), glow('#35d6bd', 1.25));
    crystal.position.y = h + 1.45; g.add(crystal); crystals.push(crystal);
    group.add(g);
  });

  const isles = [];
  for (let i = 0; i < 11; i++) {
    const a = r() * Math.PI * 2, d = 38 + r() * 65, size = 2.5 + r() * 5.5, g = new THREE.Group();
    const stone = new THREE.Mesh(rock(size, size * 1.6, 100 + i * 7).translate(0, -size * 0.8, 0), toon('#5d5464'));
    const top = new THREE.Mesh(new THREE.CylinderGeometry(size * 1.02, size * 0.96, 0.6, 18), toon('#7f9a72'));
    g.add(stone, top);
    for (let k = 0; k < 3; k++) {
      const th = 1.5 + r() * size, tower = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, th, 7), toon('#b5a28a'));
      tower.position.set((r() - 0.5) * size, th / 2, (r() - 0.5) * size); g.add(tower);
    }
    g.position.set(Math.cos(a) * d, -10 + r() * 17, Math.sin(a) * d);
    g.userData.y = g.position.y; isles.push(g); scene.add(g);
  }

  const uniforms = { time: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform float time; ${NOISE}
      void main(){ vec3 v=normalize(d); float y=v.y;
      vec3 c=mix(vec3(.5,.16,.055),vec3(.035,.115,.16),smoothstep(-.02,.24,y)); c=mix(c,vec3(.004,.016,.035),smoothstep(.16,.7,y));
      vec2 q=v.xz/(abs(y)+.22); float cl=smoothstep(.5,.82,fbm(q*1.5+time*.008)); c=mix(c,c*1.35+vec3(.05,.025,.012),cl*.55*smoothstep(0.,.2,y));
      vec2 sp=v.xz/(1.+abs(y))*150.; float s=h(floor(sp)); c+=step(.9965,s)*smoothstep(.5,.0,length(fract(sp)-.5))*smoothstep(.15,.5,y)*1.3;
      vec3 md=normalize(vec3(.02,.37,.93)); float m=dot(v,md); c+=smoothstep(.9925,.9932,m)*vec3(1.05,.93,.72)*(.72+.28*fbm(v.xy*26.)); c+=pow(max(m,0.),70.)*vec3(.3,.2,.1);
      gl_FragColor=vec4(c,1.);
      }`,
  }));
  scene.add(sky);
  const sea = new THREE.Mesh(new THREE.CircleGeometry(390, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    fog: false, uniforms,
    vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; uniform float time; ${NOISE}
      void main(){ vec2 q=p.xz*.035; float f=fbm(q+fbm(q*1.6+time*.02)*1.3+time*.012); float e=fbm(q+fbm(q*1.6+time*.02)*1.3+time*.012+vec2(.05,.04));
      vec3 c=mix(vec3(.01,.04,.06),vec3(.05,.15,.18),smoothstep(.25,.75,f)); c+=vec3(.4,.16,.06)*clamp((f-e)*3.5,0.,1.);
      c=mix(c,vec3(.5,.16,.055),smoothstep(90.,360.,length(p.xz))); gl_FragColor=vec4(c,1.);
      }`,
  }));
  sea.position.y = -24;
  scene.add(sea);

  return {
    update(time) {
      uniforms.time.value = time;
      crystals.forEach((c, i) => { c.rotation.y = time * 0.7 + i; c.position.y += Math.sin(time * 1.4 + i) * 0.0012; });
      isles.forEach((g, i) => { g.position.y = g.userData.y + Math.sin(time * 0.25 + i * 2) * 0.7; });
    },
  };
}
