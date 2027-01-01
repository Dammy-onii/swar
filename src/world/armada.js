// The war in the sky: gunships of both sides trading broadsides along the storm wall. They keep outside the place where the
// fight is, so none of them can ever be mistaken for cover.
import * as THREE from 'three';
import { cel, dye, ink, part, put, rimmed } from './look.js';

const SIDES = [
  { cloth: '#33524f', dark: '#22383a', sash: '#8fb7a4' },
  { cloth: '#6a2a24', dark: '#451b19', sash: '#c9a25a' },
];
const WOOD = '#6b4a31',
  DECK = '#8a6a48',
  IRON = '#3a3d42',
  BRASS = '#b08d4c';
dye('wood', WOOD, DECK);
dye('metal', IRON, BRASS);
const PAIRS = 3,
  SHOTS = 14;

// A long gasbag over a ship's hull, 44 m from nose to tail, pointing along +z.
function ship({ cloth, dark, sash }) {
  const bits = [],
    along = (g) => g.rotateX(Math.PI / 2);
  const bag = (z) => 5.6 * Math.sqrt(Math.max(0, 1 - (z / 22) ** 2)) ** 0.8; // how fat it is at each point
  const rows = Array.from({ length: 19 }, (_, i) => {
    const z = -22 + (i / 18) * 44;
    return new THREE.Vector2(Math.max(0.01, bag(z)), z);
  });
  bits.push([put(along(new THREE.LatheGeometry(rows, 24)), 0, 7, 0), cloth]);
  for (const z of [-15, -9, -3, 3, 9, 15])
    bits.push([put(new THREE.TorusGeometry(bag(z) + 0.05, 0.16, 6, 28), 0, 7, z), Math.abs(z) === 3 ? sash : dark]);
  bits.push([put(along(new THREE.ConeGeometry(1.1, 3, 14)), 0, 7, 22.2), BRASS]);
  for (let i = 0; i < 4; i++)
    bits.push([
      put(new THREE.BoxGeometry(0.22, 5.4, 6).translate(0, 4.4, -18).rotateZ((i * Math.PI) / 2), 0, 7, 0),
      i % 2 ? sash : dark,
    ]);
  // hull, keel and decks
  const side = new THREE.Shape();
  side.moveTo(-13, 0.9);
  side.lineTo(-12, -2.2);
  side.quadraticCurveTo(0, -4.4, 10, -2.4);
  side.lineTo(15, 1.4);
  side.lineTo(9, 0.5);
  side.lineTo(-8, 0.5);
  side.lineTo(-9, 1.7);
  side.lineTo(-13, 1.7);
  const hull = new THREE.ExtrudeGeometry(side, {
    depth: 3.2,
    bevelEnabled: true,
    bevelThickness: 0.7,
    bevelSize: 0.5,
    bevelSegments: 2,
  });
  bits.push([hull.translate(0, 0, -1.6).rotateY(-Math.PI / 2), WOOD]);
  bits.push([put(new THREE.BoxGeometry(3.7, 0.14, 19), 0, 0.98, 0), DECK]);
  for (const s of [-1, 1]) {
    bits.push([put(new THREE.BoxGeometry(0.16, 0.24, 22), s * 2.36, -0.4, 0), sash]);
    for (let i = 0; i < 6; i++) {
      const z = -8 + i * 3.1;
      bits.push([put(new THREE.BoxGeometry(0.2, 0.9, 1), s * 2.34, -1.35, z), '#1b1815']);
      bits.push([put(new THREE.CylinderGeometry(0.24, 0.3, 1.9, 10).rotateZ(Math.PI / 2), s * 3.1, -1.35, z), IRON]);
      bits.push([put(new THREE.TorusGeometry(0.27, 0.07, 5, 12).rotateY(Math.PI / 2), s * 4, -1.35, z), BRASS]);
      bits.push([put(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 5).rotateZ(s * 0.24), s * 2.3, 2, z + 0.6), DECK]);
    }
    bits.push([put(along(new THREE.CapsuleGeometry(0.75, 2.6, 4, 12)), s * 4.3, 0.6, -10.5), IRON]);
    for (let b = 0; b < 3; b++)
      bits.push([put(new THREE.BoxGeometry(0.34, 4, 0.1).rotateZ(b * 1.047), s * 4.3, 0.6, -12.9), BRASS]);
  }
  for (const z of [-4, 5]) bits.push([put(new THREE.PlaneGeometry(2.2, 4.4).rotateY(Math.PI / 2), 0, -6, z), sash]);
  return part(bits);
}

export function createArmada(scene, particles) {
  const group = new THREE.Group(),
    mat = rimmed(cel('#ffffff', { vertexColors: true, side: THREE.DoubleSide }));
  scene.add(group);
  const ships = [];
  const fleets = SIDES.map((s) => ship(s));
  for (let i = 0; i < PAIRS * 2; i++) {
    const m = new THREE.Mesh(fleets[i % 2], mat);
    m.add(new THREE.Mesh(fleets[i % 2], ink));
    group.add(m);
    ships.push({ m, side: i % 2, a: 0, y: 0, wait: 0, left: 0 });
  }
  // Balls of fire on their way across.
  const ball = new THREE.IcosahedronGeometry(0.7, 1).scale(1, 1, 5),
    balls = new THREE.InstancedMesh(ball, new THREE.MeshBasicMaterial({ color: '#ffcf8a' }), SHOTS),
    dummy = new THREE.Object3D(),
    flying = [],
    fire = new THREE.Color('#ffb35a'),
    soot = new THREE.Color('#3a3532'),
    from = new THREE.Vector3(),
    to = new THREE.Vector3();
  balls.frustumCulled = false;
  group.add(balls);
  let radius = 300;
  const place = (s, t) => {
    const r = radius + 20;
    s.m.position.set(Math.cos(s.a) * r, s.y + Math.sin(t * 0.4 + s.a * 5) * 1.6, Math.sin(s.a) * r);
    s.m.rotation.set(Math.sin(t * 0.3 + s.a) * 0.02, -s.a, Math.sin(t * 0.37 + s.a * 3) * 0.04);
  };
  const puff = (p, n, k) => {
    for (let i = 0; i < n; i++)
      particles.emit(
        p.x,
        p.y,
        p.z,
        (Math.random() - 0.5) * 9 * k,
        (Math.random() - 0.3) * 6 * k,
        (Math.random() - 0.5) * 9 * k,
        i % 3 ? 2.2 : 0.35,
        (i % 3 ? 3.4 : 5.5) * k,
        i % 3 ? soot : fire,
        i % 3 ? 0.5 : 1,
        1.6,
        i % 3 ? 2 : 0,
      );
  };
  return {
    build(w) {
      radius = w.radius;
      flying.length = 0;
      const turn = (w.seed % 628) / 100,
        pairs = w.bare ? PAIRS : 1;
      ships.forEach((s, i) => {
        const pair = Math.floor(i / 2);
        s.m.visible = pair < pairs;
        // the two of a pair hang 90 m or so apart, broadside on
        s.a = turn + (pair / pairs) * Math.PI * 2 + (i % 2) * (95 / radius);
        s.y = (w.bare ? [18, -22, 52][pair] : 34) + (i % 2) * 6;
        s.wait = 1 + Math.random() * 4;
        s.left = 0;
      });
    },
    // Calls `boom` with the place whenever a broadside starts.
    update(t, dt, boom) {
      for (const [i, s] of ships.entries()) {
        if (!s.m.visible) continue;
        s.a += dt * 0.0035;
        place(s, t);
        const foe = ships[i ^ 1];
        if ((s.wait -= dt) > 0) continue;
        if (s.left <= 0) {
          s.left = 3 + Math.floor(Math.random() * 4);
          boom?.(s.m.position);
        }
        s.left--;
        s.wait = s.left > 0 ? 0.14 + Math.random() * 0.14 : 5 + Math.random() * 7;
        if (flying.length >= SHOTS) continue;
        from.copy(s.m.position);
        from.y -= 1.3;
        to.copy(foe.m.position).sub(from);
        from.addScaledVector(to, 6 / (to.length() || 1));
        puff(from, 4, 0.8);
        const miss = () => (Math.random() - 0.5) * 9;
        flying.push({
          a: from.clone(),
          b: foe.m.position.clone().add(to.set(miss(), miss() + 2, miss())),
          t: 0,
          long: 1.1 + Math.random() * 0.3,
        });
      }
      for (let i = flying.length - 1; i >= 0; i--) {
        const f = flying[i];
        f.t += dt / f.long;
        if (f.t < 1) continue;
        puff(f.b, 6, 1);
        flying.splice(i, 1);
      }
      flying.forEach((f, i) => {
        dummy.position.lerpVectors(f.a, f.b, f.t);
        dummy.position.y += Math.sin(f.t * Math.PI) * 5;
        dummy.lookAt(f.b);
        dummy.updateMatrix();
        balls.setMatrixAt(i, dummy.matrix);
      });
      balls.count = flying.length;
      balls.instanceMatrix.needsUpdate = true;
    },
  };
}
