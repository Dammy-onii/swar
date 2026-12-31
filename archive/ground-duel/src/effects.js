// Spells made visible: particles, projectiles, telegraphs, shockwaves, lightning.
import * as THREE from 'three';
import { COLORS, HOT, RUNE_SHAPES, glow, toon, FOE_RING, PLAYER_RING } from './look.js';

const MAX = 3600;
const rand = (a, b) => a + Math.random() * (b - a);
const tint = Object.fromEntries(['fire', 'frost', 'storm'].map((e) => [e, [new THREE.Color(COLORS[e]).multiplyScalar(1.5), new THREE.Color(HOT[e]).multiplyScalar(1.7)]]));
const smoke = new THREE.Color('#4a4550'), steam = new THREE.Color('#9fc7cc').multiplyScalar(0.55), wardC = new THREE.Color('#9ff5ff').multiplyScalar(1.5);

function createParticles(scene) {
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), size = new Float32Array(MAX);
  const vel = new Float32Array(MAX * 3), data = new Float32Array(MAX * 5); // life, total, size, drag, gravity
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { scale: { value: 500 } },
    vertexShader: 'attribute vec3 color; attribute float size; uniform float scale; varying vec3 c; void main(){ c=color; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=size*scale/-m.z; gl_Position=size>0.?projectionMatrix*m:vec4(2.,2.,2.,1.); }',
    fragmentShader: 'varying vec3 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.15,d); gl_FragColor=vec4(c*a,1.); }',
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  let next = 0;
  return {
    mat,
    emit(x, y, z, vx, vy, vz, life, s, color, drag = 2, gravity = 0) {
      const i = next; next = (next + 1) % MAX;
      pos.set([x, y, z], i * 3); vel.set([vx, vy, vz], i * 3); col.set([color.r, color.g, color.b], i * 3);
      data.set([life, life, s, drag, gravity], i * 5);
    },
    update(dt) {
      for (let i = 0; i < MAX; i++) {
        const d = i * 5, p = i * 3;
        if (data[d] <= 0) { size[i] = 0; continue; }
        data[d] -= dt;
        const k = Math.exp(-data[d + 3] * dt);
        vel[p] *= k; vel[p + 1] = vel[p + 1] * k - data[d + 4] * dt; vel[p + 2] *= k;
        pos[p] += vel[p] * dt; pos[p + 1] += vel[p + 1] * dt; pos[p + 2] += vel[p + 2] * dt;
        if (pos[p + 1] < 0.05 && Math.hypot(pos[p], pos[p + 2]) < 16.5) { pos[p + 1] = 0.05; vel[p + 1] *= -0.35; }
        size[i] = data[d + 2] * Math.max(0, Math.min(1, data[d] / data[d + 1] * 1.6));
      }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = geo.attributes.size.needsUpdate = true;
    },
    clear() { data.fill(0); },
  };
}

export function createEffects(scene) {
  const P = createParticles(scene);
  const shots = new Map(), zones = new Map(), lines = new Map(), fading = [];
  // A fixed set of lights: adding lights mid-game would recompile every material.
  const lights = Array.from({ length: 4 }, () => { const l = new THREE.PointLight('#fff', 0, 13, 1.6); l.position.y = 2; scene.add(l); return l; });
  let nextLight = 0;
  const flash = (x, y, z, color, power) => { const l = lights[nextLight++ % lights.length]; l.color.set(color); l.position.set(x, y, z); l.intensity = power; };

  const burst = (x, y, z, el, n, speed, size = 0.35, life = 0.55, gravity = 6) => {
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.283), up = rand(-0.2, 1), s = speed * rand(0.35, 1);
      P.emit(x, y, z, Math.cos(a) * s * (1 - up * 0.5), up * s * 0.9, Math.sin(a) * s * (1 - up * 0.5), life * rand(0.5, 1.2), size * rand(0.5, 1.2), tint[el][i % 3 ? 0 : 1], 2.2, gravity);
    }
  };
  const fade = (mesh, life, tick) => { scene.add(mesh); fading.push({ mesh, life, total: life, tick }); };
  const ringGeo = new THREE.RingGeometry(0.82, 1, 56).rotateX(-Math.PI / 2);
  const shock = (x, z, r, color, life = 0.45) => {
    const m = new THREE.Mesh(ringGeo, glow(color, 1.9, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.set(x, 0.09, z);
    fade(m, life, (k) => { m.scale.setScalar(0.3 + r * (1 - (1 - k) ** 3)); m.material.opacity = (1 - k) ** 1.4; });
  };
  const thinRing = new THREE.RingGeometry(0.94, 1, 56).rotateX(-Math.PI / 2);
  const discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
  const scorch = (x, z, r, color) => {
    const m = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }));
    m.position.set(x, 0.02 + Math.random() * 0.005, z); m.scale.setScalar(r);
    fade(m, 5, (k) => { m.material.opacity = 0.42 * (1 - k); });
  };

  const jag = (a, b, width, spread) => {
    const n = Math.max(4, Math.round(a.distanceTo(b) * 1.5)), dir = b.clone().sub(a), sx = -dir.z, sz = dir.x, l = Math.hypot(sx, sz) || 1, v = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const p = a.clone().addScaledVector(dir, i / n), o = i && i < n ? rand(-spread, spread) : 0, w = width * rand(0.6, 1.3);
      p.x += sx / l * o; p.z += sz / l * o; p.y += o * 0.6;
      v.push(p.x + sx / l * w, p.y, p.z + sz / l * w, p.x - sx / l * w, p.y, p.z - sz / l * w);
      if (i < n) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx);
    return g;
  };

  const boltGeo = new THREE.SphereGeometry(0.2, 10, 8).scale(1, 1, 2);
  const lanceGeo = new THREE.OctahedronGeometry(0.3).scale(0.7, 0.7, 4.2);
  const makeShot = (p) => {
    const g = new THREE.Group();
    if (p.type === 'lance') g.add(new THREE.Mesh(lanceGeo, glow(COLORS.frost, 1.9)));
    else if (p.type === 'spark') { const m = new THREE.Mesh(RUNE_SHAPES.fire, glow('#ff9a4a', 2.3)); m.rotation.x = -Math.PI / 2; m.scale.setScalar(1.3); g.add(m); }
    else if (p.type === 'blizzard') {
      for (let i = 0; i < 9; i++) {
        const m = new THREE.Mesh(RUNE_SHAPES.frost, glow(i % 3 ? COLORS.frost : COLORS.storm, 1.5));
        m.userData = { a: i * 0.7, r: rand(0.35, 1) * p.r, y: rand(0.3, 2.4), s: rand(3, 6) }; g.add(m);
      }
      const edge = new THREE.Mesh(thinRing, glow(p.team === 0 ? PLAYER_RING : FOE_RING, 1, { transparent: true, opacity: 0.55, depthWrite: false }));
      edge.scale.setScalar(p.r); edge.position.y = -0.95; edge.userData.edge = true; g.add(edge);
    } else g.add(new THREE.Mesh(boltGeo, glow(COLORS[p.element], 2.2)));
    scene.add(g);
    return g;
  };
  const drop = (g) => { g.removeFromParent(); g.traverse((o) => o.material?.dispose()); };

  const rockGeo = new THREE.IcosahedronGeometry(1.05, 0);
  const makeZone = (z) => {
    const g = new THREE.Group(), color = z.team === 0 ? PLAYER_RING : FOE_RING;
    const ring = new THREE.Mesh(thinRing, glow(color, 1.5, { transparent: true, opacity: 0.8, depthWrite: false }));
    ring.scale.setScalar(z.r);
    const fill = new THREE.Mesh(discGeo, glow(color, 1, { transparent: true, opacity: 0.25, depthWrite: false }));
    fill.position.y = -0.01;
    const rock = new THREE.Mesh(rockGeo, toon('#5a2a1c', { emissive: '#ff3c08', emissiveIntensity: 0.75 }));
    g.add(ring, fill, rock); g.position.set(z.x, 0.07, z.z); g.userData = { fill, rock };
    scene.add(g);
    return g;
  };

  return {
    particles: P, burst, shock, flash,
    trail(p, element, dt) { // staff glow while a spell winds up
      if (Math.random() < dt * 70) { const a = rand(0, 6.28); P.emit(p.x + Math.cos(a) * 0.6, p.y + rand(-0.4, 0.4), p.z + Math.sin(a) * 0.6, -Math.cos(a) * 2.4, 0, -Math.sin(a) * 2.4, 0.25, 0.2, tint[element][0], 0); }
    },
    burning(x, z, dt) { if (Math.random() < dt * 30) P.emit(x + rand(-0.4, 0.4), rand(0.3, 1.5), z + rand(-0.4, 0.4), 0, rand(1.5, 3), 0, 0.45, 0.32, tint.fire[0], 1); },
    chill(x, z, dt) { if (Math.random() < dt * 14) P.emit(x + rand(-0.5, 0.5), rand(0.8, 2), z + rand(-0.5, 0.5), 0, -0.8, 0, 0.6, 0.15, tint.frost[1], 1); },
    dashTrail(x, z, element) { for (let i = 0; i < 3; i++) P.emit(x + rand(-0.3, 0.3), rand(0.2, 1.9), z + rand(-0.3, 0.3), 0, 0.3, 0, 0.4, 0.45, tint[element][0], 1); },

    event(e, at) {
      const { x, z } = e;
      if (e.type === 'impact') {
        const el = e.kind === 'spark' ? 'fire' : e.kind === 'lance' ? 'frost' : e.element, big = e.kind === 'lance';
        burst(x, 1, z, el, big ? 46 : 14, big ? 9 : 5, big ? 0.4 : 0.28); flash(x, 1.4, z, COLORS[el], big ? 60 : 16);
        if (big) shock(x, z, 1.8, COLORS.frost, 0.3);
      } else if (e.type === 'fizzle') burst(x, 1, z, e.kind === 'spark' ? 'fire' : e.element, 5, 2, 0.2, 0.3);
      else if (e.type === 'meteor') {
        burst(x, 0.4, z, 'fire', 130, 15, 0.7, 0.85, 14); shock(x, z, e.r * 1.35, COLORS.fire, 0.55); shock(x, z, e.r * 0.8, HOT.fire, 0.3);
        for (let i = 0; i < 26; i++) { const a = rand(0, 6.28); P.emit(x, 0.5, z, Math.cos(a) * rand(1, 6), rand(1, 4), Math.sin(a) * rand(1, 6), 1.3, 1.7, smoke, 2.2); }
        scorch(x, z, e.r * 0.8, '#1b1210'); flash(x, 2.4, z, COLORS.fire, 230);
      } else if (e.type === 'steam') {
        shock(x, z, e.r, '#e4ffff', 0.4); shock(x, z, e.r * 0.7, COLORS.fire, 0.3); flash(x, 2, z, '#dffcff', 100);
        for (let i = 0; i < 90; i++) { const a = rand(0, 6.28), s = rand(8, 19); P.emit(x, rand(0.2, 1.2), z, Math.cos(a) * s, rand(0, 2.5), Math.sin(a) * s, rand(0.4, 0.9), rand(0.6, 1.5), i % 5 ? steam : tint.fire[0], 4.2); }
      } else if (e.type === 'lightning') {
        const a = at ?? new THREE.Vector3(x, 1.4, z), b = new THREE.Vector3(e.tx, 1.1, e.tz);
        for (const [w, s, c, p] of [[0.13, 0.5, HOT.storm, 3], [0.06, 1, COLORS.storm, 2.4], [0.05, 1.3, COLORS.storm, 2]]) {
          const m = new THREE.Mesh(jag(a, b, w, s), glow(c, p, { transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
          m.userData.own = true; m.frustumCulled = false;
          fade(m, 0.34, (k) => { m.material.opacity = (1 - k) * (Math.random() < 0.25 ? 0.4 : 1); });
        }
        burst(b.x, 1.1, b.z, 'storm', 34, 9, 0.32, 0.4); flash((x + e.tx) / 2, 2.4, (z + e.tz) / 2, COLORS.storm, 170);
      } else if (e.type === 'block' || e.type === 'reflect') {
        for (let i = 0; i < 22; i++) { const a = rand(0, 6.28); P.emit(x, 1.1, z, Math.cos(a) * 8, rand(-1, 4), Math.sin(a) * 8, 0.35, 0.28, wardC, 3); }
        flash(x, 1.6, z, '#9ff5ff', 60);
      } else if (e.type === 'ward') shock(x, z, 1.8, '#9ff5ff', 0.3);
      else if (e.type === 'freeze') burst(x, 1, z, 'frost', 26, 4, 0.3, 0.8, 2);
      else if (e.type === 'death') { burst(x, 1.1, z, e.element ?? 'fire', 120, 11, 0.5, 1.2, 3); shock(x, z, 5, HOT[e.element ?? 'fire'], 0.8); flash(x, 2, z, COLORS[e.element ?? 'fire'], 200); }
    },

    sync(w, alpha, time, dt) {
      const live = new Set();
      for (const p of w.projectiles) {
        live.add(p.id);
        let g = shots.get(p.id);
        if (!g) shots.set(p.id, g = makeShot(p));
        const x = p.px + (p.x - p.px) * alpha, z = p.pz + (p.z - p.pz) * alpha;
        g.position.set(x, 1, z);
        if (p.type === 'blizzard') {
          for (const m of g.children) {
            const u = m.userData; if (u.edge) continue;
            m.position.set(Math.cos(u.a + time * u.s) * u.r, u.y - 1, Math.sin(u.a + time * u.s) * u.r); m.rotation.y = time * 5;
          }
          for (let i = 0; i < 3; i++) if (Math.random() < dt * 60) {
            const a = rand(0, 6.28), r = rand(0.3, 1) * p.r;
            P.emit(x + Math.cos(a) * r, rand(0.1, 2.4), z + Math.sin(a) * r, -Math.sin(a) * 7, 0.6, Math.cos(a) * 7, 0.45, rand(0.2, 0.45), tint[Math.random() < 0.25 ? 'storm' : 'frost'][0], 1);
          }
        } else {
          g.rotation.y = Math.atan2(p.vx, p.vz);
          const el = p.type === 'spark' ? 'fire' : p.type === 'lance' ? 'frost' : p.element;
          if (Math.random() < dt * (p.type === 'bolt' ? 45 : 90)) P.emit(x + rand(-0.1, 0.1), 1 + rand(-0.1, 0.1), z + rand(-0.1, 0.1), p.vx * 0.12, rand(0, 0.6), p.vz * 0.12, 0.32, p.type === 'bolt' ? 0.24 : 0.36, tint[el][0], 2);
        }
      }
      for (const [id, g] of shots) if (!live.has(id)) { drop(g); shots.delete(id); }

      live.clear();
      for (const z of w.zones) {
        live.add(z.id);
        let g = zones.get(z.id);
        if (!g) zones.set(z.id, g = makeZone(z));
        const k = 1 - z.t / z.total, { fill, rock } = g.userData, f = Math.max(0, (k - 0.35) / 0.65);
        fill.scale.setScalar(Math.max(0.01, z.r * k));
        rock.visible = f > 0; rock.position.set((1 - f) * 7, (1 - f) * 24 + 0.6, (1 - f) * -6); rock.rotation.set(time * 7, time * 5, 0);
        if (f > 0) for (let i = 0; i < 2; i++) P.emit(z.x + rock.position.x + rand(-0.5, 0.5), rock.position.y + rand(-0.3, 0.6), z.z + rock.position.z + rand(-0.5, 0.5), 2, 5, -2, 0.5, 0.9, tint.fire[i], 2);
      }
      for (const [id, g] of zones) if (!live.has(id)) { drop(g); zones.delete(id); }

      live.clear();
      for (const m of w.mages) {
        if (m.casting?.spell !== 'lightning') continue;
        live.add(m.id);
        let g = lines.get(m.id);
        if (!g) {
          g = new THREE.Mesh(new THREE.PlaneGeometry(1, 28).rotateX(-Math.PI / 2).translate(0, 0, 14), glow(m.team === 0 ? PLAYER_RING : FOE_RING, 1.3, { transparent: true, depthWrite: false }));
          scene.add(g); lines.set(m.id, g);
        }
        const k = 1 - m.casting.t / m.casting.total;
        g.position.set(m.x, 0.08, m.z); g.rotation.y = m.facing; g.scale.x = 1.1 - k * 0.85; g.material.opacity = 0.18 + k * 0.6;
      }
      for (const [id, g] of lines) if (!live.has(id)) { drop(g); g.geometry.dispose(); lines.delete(id); }
    },

    update(dt) {
      P.update(dt);
      for (const l of lights) l.intensity *= Math.exp(-9 * dt);
      for (let i = fading.length - 1; i >= 0; i--) {
        const f = fading[i]; f.life -= dt;
        if (f.life <= 0) { f.mesh.removeFromParent(); f.mesh.material.dispose(); if (f.mesh.userData.own) f.mesh.geometry.dispose(); fading.splice(i, 1); }
        else f.tick(1 - f.life / f.total);
      }
    },
  };
}
