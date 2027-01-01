// The war on the ground: lines of riflemen facing each other across the mud, firing by volley. Nobody here is part of the
// fight above them and none of them stops a shot, so all of them go down when one comes through.
import * as THREE from 'three';
import { WATER, groundAt, pathAt, rooted } from '../rules/terrain.js';
import { clock } from './forms.js';
import { cel, dye, part, put, rimmed } from './look.js';

const FRONTS = 4,
  FILES = 9,
  RANKS = 2,
  LINE = FILES * RANKS,
  FAR = 175;
const COATS = [
  { coat: '#3f6660', dark: '#2a4441', sash: '#b9cdb4' },
  { coat: '#7c2f28', dark: '#521f1c', sash: '#c9a25a' },
];
dye('skin', '#c99a78');
dye('leather', '#2b211b');
dye('wood', '#7a4a2a', '#4a3424');
dye('metal', '#2c2f33', '#cfd4d6');
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const between = (r, ax, ay, az, bx, by, bz, seg = 7) => {
  const a = new THREE.Vector3(ax, ay, az),
    d = new THREE.Vector3(bx, by, bz).sub(a),
    long = d.length();
  return new THREE.CapsuleGeometry(r, long, 2, seg)
    .translate(0, long / 2, 0)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()))
    .translate(a.x, a.y, a.z);
};
// One man, 1.8 m tall, rifle up at the shoulder, facing +z.
function soldier({ coat, dark, sash }, near = true) {
  if (!near)
    // from far off: the same shape from a tenth of the pieces
    return part([
      [between(0.085, -0.1, 0.08, -0.14, -0.08, 0.85, 0, 4), '#3d352b'],
      [between(0.085, 0.1, 0.08, 0.2, 0.08, 0.85, 0, 4), '#3d352b'],
      [put(new THREE.CylinderGeometry(0.17, 0.25, 0.85, 7).scale(1.1, 1, 0.8), 0, 1.03, 0), coat],
      [put(new THREE.BoxGeometry(0.28, 0.34, 0.14), 0, 1.24, -0.2), '#5f5a3c'],
      [put(new THREE.SphereGeometry(0.11, 6, 5), 0.02, 1.57, 0.05), '#c99a78'],
      [put(new THREE.ConeGeometry(0.18, 0.17, 8), 0.02, 1.69, 0.045), dark],
      [between(0.055, 0.2, 1.34, 0, 0.12, 1.4, 0.3, 4), coat],
      [between(0.055, -0.19, 1.34, 0.02, 0.06, 1.42, 0.58, 4), coat],
      [put(new THREE.BoxGeometry(0.045, 0.06, 1.5), 0.09, 1.47, 0.62), '#4a3424'],
      [put(new THREE.BoxGeometry(0.02, 0.03, 0.2), 0.09, 1.49, 1.42), sash],
    ]);
  const SKIN = '#c99a78',
    BOOT = '#2b211b',
    TROUSER = '#57503f',
    GUN = '#2c2f33';
  return part([
    [between(0.075, -0.1, 0.12, -0.16, -0.1, 0.5, -0.1), BOOT],
    [between(0.075, 0.1, 0.12, 0.2, 0.1, 0.5, 0.16), BOOT],
    [put(new THREE.BoxGeometry(0.11, 0.09, 0.26), -0.1, 0.045, -0.12), BOOT],
    [put(new THREE.BoxGeometry(0.11, 0.09, 0.26), 0.1, 0.045, 0.24), BOOT],
    [between(0.088, -0.1, 0.5, -0.1, -0.08, 0.9, -0.01), TROUSER],
    [between(0.088, 0.1, 0.5, 0.16, 0.08, 0.9, 0.01), TROUSER],
    [put(new THREE.CylinderGeometry(0.155, 0.26, 0.42, 10).scale(1, 1, 0.8), 0, 0.8, 0), dark], // the skirts of the coat
    [put(new THREE.CapsuleGeometry(0.17, 0.3, 3, 11).scale(1.1, 1, 0.78), 0, 1.17, 0.01), coat],
    [put(new THREE.TorusGeometry(0.165, 0.026, 5, 14).rotateX(Math.PI / 2).scale(1.1, 1, 0.82), 0, 0.98, 0), BOOT],
    [
      put(new THREE.TorusGeometry(0.19, 0.02, 4, 16).scale(0.9, 1.15, 1).rotateY(0.1).rotateZ(0.6), 0, 1.17, 0.02),
      sash,
    ],
    [put(new THREE.BoxGeometry(0.28, 0.28, 0.13), 0, 1.2, -0.2), '#5f5a3c'],
    [put(new THREE.CylinderGeometry(0.06, 0.06, 0.32, 9).rotateZ(Math.PI / 2), 0, 1.38, -0.2), '#8a8062'],
    [put(new THREE.SphereGeometry(0.108, 11, 9).scale(0.92, 1.1, 1), 0.02, 1.58, 0.05), SKIN],
    [put(new THREE.SphereGeometry(0.135, 12, 6, 0, 6.29, 0, 1.6), 0.02, 1.61, 0.04), dark], // helmet
    [put(new THREE.CylinderGeometry(0.15, 0.185, 0.03, 14), 0.02, 1.615, 0.045), dark],
    [put(new THREE.ConeGeometry(0.02, 0.09, 6), 0.02, 1.78, 0.04), sash],
    [between(0.055, 0.2, 1.36, 0.0, 0.25, 1.22, 0.22), coat], // arms: one at the trigger, one under the barrel
    [between(0.048, 0.25, 1.22, 0.22, 0.12, 1.4, 0.3), coat],
    [between(0.055, -0.2, 1.36, 0.02, -0.16, 1.27, 0.3), coat],
    [between(0.048, -0.16, 1.27, 0.3, 0.06, 1.42, 0.58), coat],
    [put(new THREE.SphereGeometry(0.045, 7, 6), 0.11, 1.41, 0.31), SKIN],
    [put(new THREE.SphereGeometry(0.045, 7, 6), 0.07, 1.42, 0.6), SKIN],
    [put(new THREE.BoxGeometry(0.045, 0.1, 0.42), 0.1, 1.44, 0.16, 0.08), '#7a4a2a'],
    [put(new THREE.BoxGeometry(0.04, 0.05, 0.6), 0.09, 1.465, 0.6), '#7a4a2a'],
    [put(new THREE.CylinderGeometry(0.014, 0.017, 0.8, 7).rotateX(Math.PI / 2), 0.09, 1.5, 0.84), GUN],
    [put(new THREE.OctahedronGeometry(1).scale(0.01, 0.026, 0.19), 0.09, 1.49, 1.4), '#cfd4d6'],
  ]);
}

export function createArmy(scene, particles) {
  const group = new THREE.Group(),
    mat = rimmed(cel('#ffffff', { vertexColors: true }));
  scene.add(group);
  // Nobody stands quite still: they breathe, and rock back when they fire.
  const plain = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    plain?.call(mat, s, r);
    s.uniforms.beat = clock;
    s.vertexShader = `uniform float beat;\n${s.vertexShader}`.replace(
      '#include <begin_vertex>',
      `vec3 transformed = position; float who = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 1.7, high = smoothstep(.3, 1.7, position.y);
      transformed.x += sin(beat * 1.3 + who) * .018 * high; transformed.y += sin(beat * 2.1 + who) * .008 * high;
      transformed.z -= pow(max(0., sin(beat * .9 + who)), 24.) * .05 * high;`,
    );
  };
  mat.customProgramCacheKey = () => 'army';
  const shapes = COATS.map((c) => [soldier(c), soldier(c, false)]);
  const lines = Array.from({ length: FRONTS * 2 }, (_, i) => {
    const m = new THREE.InstancedMesh(shapes[i % 2][0], mat, LINE);
    m.frustumCulled = true;
    m.boundingSphere = new THREE.Sphere();
    group.add(m);
    return { m, side: i % 2, men: [], x: 0, y: 0, z: 0, wait: 0, fire: 0 };
  });
  const dummy = new THREE.Object3D(),
    flash = new THREE.Color('#ffd08a'),
    powder = new THREE.Color('#a39a8d'),
    axis = new THREE.Vector3();
  const lay = (l, i) => {
    const p = l.men[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.turn, 0);
    if (p.tip) dummy.rotateOnWorldAxis(axis.set(p.dz, 0, -p.dx), p.tip);
    dummy.scale.setScalar(p.size);
    dummy.updateMatrix();
    l.m.setMatrixAt(i, dummy.matrix);
    l.m.instanceMatrix.needsUpdate = true;
  };
  const drop = (p, dx, dz) => {
    const long = Math.hypot(dx, dz) || 1;
    Object.assign(p, { down: true, dx: dx / long, dz: dz / long, v: 0.8 });
  };
  const open = (x, z) => {
    const y = groundAt(x, z);
    return y > WATER + 0.4 && Math.hypot(groundAt(x + 1, z) - y, groundAt(x, z + 1) - y) < 0.6;
  };
  const clear = (x, z) => {
    for (const t of rooted(x, z)) if (Math.hypot(t.x - x, t.z - z) < t.r + 0.5) return false;
    return open(x, z);
  };
  // Out from under the trees, where they can be seen from above.
  const airy = (x, z) => {
    for (const t of rooted(x, z)) if (!t.stone && Math.hypot(t.x - x, t.z - z) < 4) return false;
    return open(x, z);
  };
  // Draws one line up with its middle front at a spot.
  const muster = (l, x, z, turn, r) => {
    l.men = [];
    l.x = x;
    l.z = z;
    l.y = groundAt(l.x, l.z);
    l.wait = 2 + r() * 6;
    l.fire = 0;
    for (let i = 0; i < LINE; i++) {
      const across = ((i % FILES) - (FILES - 1) / 2) * 1.35 + (r() - 0.5) * 0.3,
        rank = Math.floor(i / FILES) * 1.5 + (r() - 0.5) * 0.25,
        mx = l.x + Math.cos(turn) * across - Math.sin(turn) * rank,
        mz = l.z - Math.sin(turn) * across - Math.cos(turn) * rank;
      if (!clear(mx, mz)) continue;
      const size = 0.96 + r() * 0.1;
      l.men.push({
        x: mx,
        z: mz,
        y: groundAt(mx, mz),
        turn: turn + (r() - 0.5) * 0.16,
        size,
        tip: 0,
        v: 0,
        down: r() < 0.06,
        dx: r() - 0.5,
        dz: r() - 0.5,
      });
    }
    l.m.count = l.men.length;
    l.men.forEach((p, i) => {
      if (p.down) p.tip = 1.5;
      lay(l, i);
    });
    l.m.boundingSphere.center.set(l.x, l.y + 1, l.z);
    l.m.boundingSphere.radius = 11;
  };
  return {
    // Troops standing behind the hero on the front page.
    parade(x, z, turn) {
      group.visible = true;
      const r = rng(77);
      muster(lines[0], x, z, turn, r);
      for (const p of lines[0].men) Object.assign(p, { down: false, tip: 0 });
      lines[0].men.forEach((p, i) => lay(lines[0], i));
    },
    build(w) {
      group.visible = !w.bare;
      if (w.bare) return;
      const r = rng((w.seed % 2147483000) + 91);
      for (let f = 0; f < FRONTS; f++) {
        // Somewhere open, the first of them close enough to see from the start.
        let x = 0,
          z = 0,
          best = -1;
        for (let go = 0; go < 60; go++) {
          const a = f * 1.9 + r() * 1.5,
            d = f ? 60 + r() * (w.radius * 0.66 - 60) : 34 + r() * 34,
            px = Math.cos(a) * d,
            pz = Math.sin(a) * d;
          let room = pathAt(px, pz) < 6 ? 2 : 0;
          for (let k = 0; k < 12; k++)
            if (airy(px + Math.cos(k * 2.4) * (3 + k), pz + Math.sin(k * 2.4) * (3 + k))) room++;
          if (room > best) {
            best = room;
            x = px;
            z = pz;
          }
        }
        const face = Math.atan2(-x, -z) + Math.PI / 2 + (r() - 0.5); // seen from the side, both lines at once
        for (const side of [0, 1]) {
          const l = lines[f * 2 + side],
            turn = face + side * Math.PI,
            back = 11;
          muster(l, x - Math.sin(turn) * back, z - Math.cos(turn) * back, turn, r);
        }
      }
    },
    // Something burst here: everyone near it goes down, away from it.
    hit(x, y, z, r) {
      for (const l of lines) {
        if (Math.hypot(l.x - x, l.z - z) > 11 + r) continue;
        for (const p of l.men)
          if (!p.down && Math.hypot(p.x - x, p.z - z) < r && y > p.y - 1 && y < p.y + 2 + r) drop(p, p.x - x, p.z - z);
      }
    },
    // `volley(place)` is called as a line opens fire near enough to hear.
    update(dt, w, camera, volley) {
      if (!group.visible) return;
      for (const l of lines) {
        const far = Math.hypot(l.x - camera.x, l.y - camera.y, l.z - camera.z);
        l.m.visible = far < FAR;
        if (!l.m.visible) continue;
        l.m.geometry = shapes[l.side][far < 55 ? 0 : 1];
        for (const s of w.shots) {
          if (Math.hypot(s.x - l.x, s.z - l.z) > 13 || s.y > l.y + 8) continue;
          for (const p of l.men)
            if (!p.down && s.y > p.y - 0.3 && s.y < p.y + 2.2 && Math.hypot(s.x - p.x, s.z - p.z) < 1.1)
              drop(p, s.vx, s.vz);
        }
        for (const m of w.mages) {
          if (!m.alive || Math.hypot(m.x - l.x, m.z - l.z) > 13 || m.y > l.y + 6 || Math.hypot(m.vx, m.vz) < 6)
            continue;
          for (const p of l.men)
            if (!p.down && m.y < p.y + 2.6 && Math.hypot(m.x - p.x, m.z - p.z) < 1) drop(p, m.vx, m.vz);
        }
        l.men.forEach((p, i) => {
          if (!p.down || p.tip >= 1.5) return;
          p.v += (2 + p.tip * 7) * dt;
          p.tip = Math.min(1.5, p.tip + p.v * dt);
          lay(l, i);
        });
        if ((l.wait -= dt) > 0) continue;
        if (l.fire === 0) volley?.(l, far);
        const p = l.men[l.fire++];
        if (p && !p.down) {
          const x = p.x + Math.sin(p.turn) * 1.6 + Math.cos(p.turn) * 0.09,
            z = p.z + Math.cos(p.turn) * 1.6 - Math.sin(p.turn) * 0.09;
          particles.emit(x, p.y + 1.5, z, 0, 0, 0, 0.09, 0.7, flash, 1, 1);
          for (let k = 0; k < (far < 80 ? 2 : 1); k++)
            particles.emit(
              x,
              p.y + 1.5,
              z,
              Math.sin(p.turn) * (3 + k),
              0.5,
              Math.cos(p.turn) * (3 + k),
              1.9,
              0.5,
              powder,
              0.5,
              2.2,
              1.1,
            );
        }
        l.wait = l.fire < l.men.length ? 0.02 + Math.random() * 0.07 : 6 + Math.random() * 7;
        if (l.fire >= l.men.length) {
          l.fire = 0;
          // and now and then one of the other side is hit
          const other = lines[lines.indexOf(l) ^ 1],
            up = other.men.filter((q) => !q.down);
          if (up.length > LINE * 0.55)
            drop(
              up[Math.floor(Math.random() * up.length)],
              Math.sin(l.men[0]?.turn ?? 0),
              Math.cos(l.men[0]?.turn ?? 0),
            );
        }
      }
    },
  };
}
