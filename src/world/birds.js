// A flock that shares the sky with you, and wants nothing to do with the fight.
import * as THREE from 'three';

const N = 34,
  rand = (a, b) => a + Math.random() * (b - a);
export function createBirds(scene) {
  const pos = new Float32Array(N * 63),
    geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#23281f', side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  const home = new THREE.Vector3(1e6, 0, 0),
    birds = Array.from({ length: N }, () => ({
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      a: rand(0, 6.28),
      r: rand(3, 13),
      h: rand(-3, 3),
      s: rand(0.8, 1.3),
      t: rand(0, 6),
      fear: 0,
    }));
  const settle = (eye) => {
    const a = rand(0, 6.28),
      d = rand(55, 95);
    home.set(eye.x + Math.cos(a) * d, Math.max(-30, Math.min(70, eye.y + rand(-10, 14))), eye.z + Math.sin(a) * d);
    for (const b of birds) {
      b.x = home.x + Math.cos(b.a) * b.r;
      b.y = home.y + b.h;
      b.z = home.z + Math.sin(b.a) * b.r;
      b.vx = b.vy = b.vz = 0;
      b.fear = 0;
    }
  };
  return {
    reset() {
      home.x = 1e6;
    },
    // Anything loud or fast sends the near ones off.
    scare(x, y, z, r) {
      let fresh = false;
      for (const b of birds) {
        const dx = b.x - x,
          dy = b.y - y,
          dz = b.z - z,
          d = Math.hypot(dx, dy, dz) || 1;
        if (d < r) {
          const f = 34 * (1.2 - d / r);
          b.vx += (dx / d) * f;
          b.vy += (dy / d) * f + 7;
          b.vz += (dz / d) * f;
          fresh ||= !b.fear;
          b.fear = 3.5;
        }
      }
      return fresh;
    },
    update(eye, dt) {
      if (Math.hypot(home.x - eye.x, home.z - eye.z) > 190) settle(eye);
      home.x += dt * 4;
      birds.forEach((b, i) => {
        b.a += dt * 0.5;
        b.fear = Math.max(0, b.fear - dt);
        b.t += dt * (b.fear ? 22 : 10);
        const calm = b.fear ? 0.15 : 1.1,
          max = b.fear ? 30 : 13;
        b.vx += (home.x + Math.cos(b.a) * b.r - b.x) * calm * dt;
        b.vy += (home.y + b.h - b.y) * calm * dt;
        b.vz += (home.z + Math.sin(b.a) * b.r - b.z) * calm * dt;
        const v = Math.hypot(b.vx, b.vy, b.vz) || 1,
          k = v > max ? 1 - Math.min(1, dt * 3) * (1 - max / v) : 1;
        b.vx *= k;
        b.vy *= k;
        b.vz *= k;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        const h = Math.hypot(b.vx, b.vz) || 1,
          fx = b.vx / h,
          fz = b.vz / h,
          s = b.s,
          w = Math.sin(b.t) * 0.55 * s;
        // A tapered body, a forked tail, and wings that bend at the wrist.
        const rx = -fz,
          rz = fx,
          tip = Math.sin(b.t - 0.9) * 0.6 * s,
          tri = [];
        const at = (f, side, up) =>
          tri.push(b.x + fx * f * s + rx * side * s, b.y + up * s, b.z + fz * f * s + rz * side * s);
        at(0.62, 0, 0.02);
        at(-0.35, 0.13, 0.03);
        at(-0.35, -0.13, 0.03);
        at(0.62, 0, 0.02);
        at(-0.35, 0, -0.14);
        at(0.1, 0, 0.1);
        at(-0.3, 0, 0.02);
        at(-0.78, 0.2, 0.02);
        at(-0.62, -0.02, 0.02);
        for (const q of [-1, 1]) {
          const u = w / s,
            v = u + tip / s;
          at(0.32, q * 0.06, 0.03);
          at(0.26, q * 0.62, u * 0.6);
          at(-0.2, q * 0.08, 0.03);
          at(0.26, q * 0.62, u * 0.6);
          at(-0.12, q * 1.35, v);
          at(-0.1, q * 0.55, u * 0.55);
        }
        pos.set(tri, i * 63);
      });
      geo.attributes.position.needsUpdate = true;
    },
  };
}
