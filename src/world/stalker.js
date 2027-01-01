// The beast that hunts on foot: lean, horned, and built to run. Same handles as a shade or a mage.
import * as THREE from 'three';
import { cel, glow, inked, outliner, part, present, put, rimmed, TEAM } from './look.js';
import { MAX_SPEED, strikeTime } from '../rules/sim.js';
import { createShell } from './shell.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FUR = '#4a4258',
  DARK = '#2a2436',
  BONE = '#e9dfc8',
  HORN = '#b8a888',
  TRIM = '#a994d6',
  NIGHT = '#15111c';
const SIZE = 1.15,
  HIP = -0.06, // how high the legs hang, and how long their two halves are
  THIGH = 0.43,
  SHIN = 0.43;

// A tapering tube through a line of points: [x, y, z, width, height].
function hide(points, seg = 14, rings = 22) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => V(...p))),
    at = (k, c) => {
      const f = k * (points.length - 1),
        i = Math.min(points.length - 2, Math.floor(f)),
        t = f - i,
        s = t * t * (3 - 2 * t);
      return points[i][c] + (points[i + 1][c] - points[i][c]) * s;
    };
  const pos = [],
    idx = [],
    side = V(1, 0, 0);
  for (let r = 0; r <= rings; r++) {
    const k = r / rings,
      c = curve.getPoint(k),
      up = curve.getTangent(k).cross(side).normalize();
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2,
        x = Math.cos(a) * at(k, 3),
        y = Math.sin(a) * at(k, 4);
      pos.push(c.x + x, c.y + up.y * y, c.z + up.z * y);
      if (r < rings) {
        const o = r * seg + i,
          n = r * seg + ((i + 1) % seg);
        idx.push(o, n, o + seg, n, n + seg, o + seg);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const spike = (r, h, x, y, z, rx, rz, color, seg = 5) => [
  put(new THREE.ConeGeometry(r, h, seg).translate(0, h / 2, 0), x, y, z, rx, 0, rz),
  color,
];

let shapes = null;
function build() {
  if (shapes) return shapes;
  // Deep chest, a tucked waist and high shoulders.
  const fore = [
    [
      hide([
        [0, 0.02, -0.12, 0.13, 0.15],
        [0, 0.02, 0.05, 0.19, 0.22],
        [0, 0.05, 0.3, 0.23, 0.28],
        [0, 0.12, 0.5, 0.17, 0.22],
        [0, 0.24, 0.68, 0.11, 0.14],
        [0, 0.27, 0.74, 0.02, 0.02],
      ]),
      FUR,
    ],
    [put(new THREE.SphereGeometry(0.17, 14, 10).scale(0.8, 1.2, 1), 0.17, 0.04, 0.34), FUR],
    [put(new THREE.SphereGeometry(0.17, 14, 10).scale(0.8, 1.2, 1), -0.17, 0.04, 0.34), FUR],
    // ribs showing through, and a collar with a broken chain
    ...[0, 1, 2, 3].flatMap((i) =>
      [-1, 1].map((s) => [
        put(
          new THREE.TorusGeometry(0.2 - i * 0.012, 0.014, 5, 12, 1.5).rotateY(Math.PI / 2),
          s * 0.085,
          -0.01,
          0.2 - i * 0.085,
          0,
          s * 0.2,
          0,
        ).scale(1, 1, 1),
        TRIM,
      ]),
    ),
    [put(new THREE.TorusGeometry(0.155, 0.026, 6, 22), 0, 0.17, 0.56, -0.5), '#c9a65a'],
    ...[0, 1, 2].map((i) => [
      put(new THREE.TorusGeometry(0.03, 0.01, 5, 10), 0, 0.0 - i * 0.05, 0.62 + i * 0.01, 0, (i % 2) * 1.57),
      '#c9a65a',
    ]),
    // a mane of hard quills down the neck and back
    ...Array.from({ length: 15 }, (_, i) => {
      const k = i / 14,
        s = ((i % 3) - 1) * 0.06;
      return spike(
        0.032 - k * 0.012,
        0.34 - k * 0.2,
        s,
        0.36 - k * 0.19 + (i % 3 === 1 ? 0.03 : 0),
        0.62 - k * 0.72,
        -0.95 - k * 0.25,
        -s * 4,
        i % 2 ? DARK : TRIM,
      );
    }),
  ];
  const hind = [
    [
      hide([
        [0, 0.02, 0.1, 0.13, 0.15],
        [0, 0.01, -0.06, 0.13, 0.15],
        [0, 0.02, -0.24, 0.17, 0.19],
        [0, 0.03, -0.4, 0.12, 0.14],
        [0, 0.04, -0.47, 0.02, 0.02],
      ]),
      FUR,
    ],
    ...[-1, 1].map((s) => [
      put(new THREE.SphereGeometry(0.16, 14, 10).scale(0.75, 1.25, 1.15), s * 0.12, 0, -0.24),
      FUR,
    ]),
  ];
  // A bare skull worn as a mask, jaw apart, with a stag's horns swept back.
  const skull = [
    [
      hide(
        [
          [0, 0.02, -0.12, 0.03, 0.03],
          [0, 0.04, -0.04, 0.115, 0.12],
          [0, 0.05, 0.08, 0.125, 0.115],
          [0, 0.015, 0.22, 0.075, 0.07],
          [0, -0.005, 0.38, 0.05, 0.045],
          [0, -0.01, 0.42, 0.01, 0.01],
        ],
        16,
        20,
      ),
      BONE,
    ],
    ...[-1, 1].flatMap((s) => [
      [put(new THREE.SphereGeometry(0.04, 10, 8).scale(0.7, 0.9, 1.2), s * 0.095, 0.055, 0.13), NIGHT],
      [put(new THREE.SphereGeometry(0.014, 6, 5), s * 0.022, 0.03, 0.395), NIGHT],
      ...[0.24, 0.29, 0.34].map((z) => spike(0.011, 0.05, s * 0.045, -0.035, z, Math.PI, 0, '#ffffff', 4)),
      [
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            V(s * 0.06, 0.12, 0.0),
            V(s * 0.16, 0.26, -0.08),
            V(s * 0.23, 0.36, -0.26),
            V(s * 0.19, 0.42, -0.46),
          ]),
          12,
          0.026,
          6,
        ),
        HORN,
      ],
      spike(0.022, 0.18, s * 0.17, 0.28, -0.1, 0.35, -s * 0.5, HORN),
      spike(0.018, 0.15, s * 0.225, 0.36, -0.26, 0.2, -s * 0.35, HORN),
      spike(0.03, 0.17, s * 0.1, 0.06, -0.05, -1.1, -s * 0.9, FUR),
    ]),
    [put(new THREE.OctahedronGeometry(0.026).scale(0.8, 0.6, 1.6), 0, 0.155, 0.1), '#c9a65a'],
  ];
  const jaw = [
    [
      hide(
        [
          [0, 0, 0, 0.06, 0.03],
          [0, -0.015, 0.14, 0.05, 0.022],
          [0, -0.005, 0.29, 0.032, 0.016],
          [0, 0, 0.31, 0.005, 0.005],
        ],
        10,
        10,
      ),
      BONE,
    ],
    ...[-1, 1].flatMap((s) => [0.16, 0.21, 0.26].map((z) => spike(0.009, 0.04, s * 0.032, 0.005, z, 0, 0, '#fff', 4))),
  ];
  const eyes = [-1, 1].map((s) => [
    put(new THREE.SphereGeometry(0.02, 8, 6).scale(0.7, 1, 1.3), s * 0.108, 0.058, 0.142),
    '#ffffff',
  ]);
  const thigh = (w) => [
    [
      hide(
        [
          [0, 0.05, 0, 0.05 * w, 0.07 * w],
          [0, -0.06, 0, 0.082 * w, 0.115 * w],
          [0, -0.26, 0, 0.056 * w, 0.07 * w],
          [0, -THIGH, 0, 0.045, 0.05],
        ],
        10,
        10,
      ),
      FUR,
    ],
    spike(0.03, 0.14, 0, -THIGH + 0.05, -0.03, -1.9, 0, DARK),
  ];
  const shin = [
    [
      hide(
        [
          [0, 0.03, 0, 0.042, 0.048],
          [0, -0.12, 0, 0.036, 0.044],
          [0, -SHIN + 0.08, 0, 0.03, 0.034],
          [0, -SHIN + 0.02, 0.01, 0.045, 0.05],
        ],
        10,
        10,
      ),
      DARK,
    ],
    [put(new THREE.SphereGeometry(0.07, 12, 8).scale(0.95, 0.55, 1.4), 0, -SHIN + 0.03, 0.05), DARK],
    ...[-1, 0, 1].map((s) => spike(0.016, 0.11, s * 0.035, -SHIN + 0.03, 0.12, 1.9, 0, BONE, 4)),
  ];
  const tail = [0, 1, 2].map((i) => [
    [
      hide(
        [
          [0, 0, 0, 0.055 - i * 0.014, 0.055 - i * 0.014],
          [0, 0, -0.3, 0.041 - i * 0.014, 0.041 - i * 0.014],
        ],
        8,
        4,
      ),
      i % 2 ? DARK : FUR,
    ],
    ...(i === 2 ? [-0.5, 0, 0.5].map((r) => spike(0.02, 0.2, 0, 0, -0.27, -1.57, r, TRIM)) : []),
    spike(0.02, 0.1, 0, 0.03, -0.15, -0.9, 0, DARK),
  ]);
  shapes = {
    fore: part(fore),
    hind: part(hind),
    skull: part(skull),
    jaw: part(jaw),
    eyes: part(eyes),
    thighs: [part(thigh(1)), part(thigh(1.25))],
    shin: part(shin),
    tail: tail.map((t) => part(t)),
    claw: part(
      [-1, 0, 1].map((s) => [
        put(
          new THREE.TorusGeometry(0.62, 0.03, 4, 22, 1.7).scale(1, 1, 0.5).rotateY(Math.PI / 2),
          s * 0.17,
          0,
          0.1,
          0,
          0,
          0,
        ),
        '#fff',
      ]),
    ),
  };
  return shapes;
}

export const STALKER = { id: 'stalker', size: SIZE };

export function createStalker(scene, team) {
  const S = build(),
    magic = TEAM[team],
    root = new THREE.Group(),
    body = new THREE.Group(),
    skin = rimmed(cel('#ffffff', { vertexColors: true })),
    light = glow(magic.glow, 1.5);
  scene.add(root);
  root.add(body);
  root.scale.setScalar(SIZE);
  const group = (parent, x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    },
    joint = (geo, parent) => inked(geo, skin, parent);
  const fore = group(body, 0, 0, 0),
    hind = group(body, 0, 0, -0.1);
  joint(S.fore, fore);
  joint(S.hind, hind);
  const neck = group(fore, 0, 0.26, 0.68),
    jaw = group(neck, 0, -0.04, 0.05);
  joint(S.skull, neck);
  neck.add(new THREE.Mesh(S.eyes, light));
  joint(S.jaw, jaw);
  const legs = [
    [fore, 0.17, 0.34, 0, 0],
    [fore, -0.17, 0.34, 0, 0.35],
    [hind, 0.13, -0.24, 1, 2.9],
    [hind, -0.13, -0.24, 1, 3.3],
  ].map(([parent, x, z, back, lag]) => {
    const hip = group(parent, x, HIP, z),
      knee = group(hip, 0, -THIGH, 0);
    joint(S.thighs[back], hip);
    joint(S.shin, knee);
    return { hip, knee, back, lag };
  });
  const tail = [];
  for (const [i, g] of S.tail.entries()) {
    const t = group(i ? tail[i - 1] : hind, 0, i ? 0 : 0.05, i ? -0.29 : -0.42);
    joint(g, t);
    tail.push(t);
  }
  const claw = new THREE.Mesh(S.claw, light);
  claw.visible = false;
  claw.position.set(0, 0.05, 0.75);
  root.add(claw);
  const shell = createShell(root, magic.glow),
    mouth = group(neck, 0, -0.02, 0.45);

  let yaw = null,
    phase = Math.random() * 9,
    run = 0,
    pace = 0,
    air = 0,
    recoil = 0,
    hurt = 0,
    blink = 0,
    fall = 0,
    sink = 0,
    turning = 0,
    pitch = 0,
    bound = false;
  const flinch = V(),
    a = V(),
    q = new THREE.Quaternion(),
    tip = V(),
    heels = [V(), V()],
    ease = (x) => x * x * (3 - 2 * x),
    wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const outline = outliner(root);
  return {
    root,
    team,
    look: STALKER,
    lookName: 'stalker',
    muzzle: () => mouth.getWorldPosition(tip),
    jets: () => heels.map((v, i) => hind.localToWorld(v.set(i ? 0.13 : -0.13, -0.8, -0.3))),
    hit(heavy, from) {
      hurt = heavy ? 1 : 0.6;
      blink = heavy ? 1 : 0.8;
      if (from) flinch.copy(from);
    },
    ward(from, power) {
      shell.struck(from, power);
      hurt = Math.max(hurt, power * 0.35);
    },
    raise: () => shell.raise(),
    land() {
      sink = 1;
    },
    stepped() {
      const b = bound;
      bound = false;
      return b;
    },
    recoil(big) {
      recoil = big ? 1 : 0.7;
    },
    update(m, x, y, z, time, dt, eye, still = false) {
      root.position.set(x, y, z);
      outline(eye ? eye.distanceTo(root.position) : 0);
      const speed = Math.hypot(m.vx, m.vz),
        k = 1 - Math.exp(-9 * dt);
      // It faces the way it runs, and only its head stays on you; standing or leaping, all of it turns.
      const aim = Math.atan2(m.ax, m.az),
        want = speed > 5 && !m.strike ? Math.atan2(m.vx, m.vz) : aim;
      if (yaw === null) yaw = aim;
      const off = wrap(want - yaw),
        turned = off * (1 - Math.exp(-8 * dt));
      yaw += turned;
      turning += (Math.max(-1, Math.min(1, dt ? turned / dt / 5 : 0)) - turning) * k;
      phase += dt;
      pace += (Math.min(1, speed / (MAX_SPEED * 0.6)) - pace) * k;
      air += ((m.ground ? 0 : 1) - air) * (1 - Math.exp(-11 * dt));
      recoil = Math.max(0, recoil - dt * 4.5);
      hurt = Math.max(0, hurt - dt * 2.4);
      sink = Math.max(0, sink - dt * 3);
      const was = run;
      run += (speed * 0.42 + 0.01) * dt * (1 - air * 0.8);
      if (m.ground && Math.floor(run / Math.PI) !== Math.floor(was / Math.PI) && pace > 0.2) bound = true;
      root.rotation.set(0, yaw, 0);
      if (!m.alive) {
        fall += dt * 4;
        root.rotation.set(fall * 0.5, yaw, fall);
      }
      const climb = Math.max(-0.9, Math.min(0.9, Math.atan2(m.vy, Math.max(6, speed))));
      pitch += (climb * air - pitch) * k;
      // A gallop: the back bows and stretches while the whole body rocks between its two pairs of legs.
      const cyc = run * 2,
        rock = Math.sin(cyc) * 0.17 * pace * (1 - air),
        bow = Math.sin(cyc + 1.1) * 0.2 * pace * (1 - air),
        breath = Math.sin(phase * 2.2) * 0.012;
      body.rotation.set(-rock - pitch - recoil * 0.1, 0, -turning * 0.38 * pace);
      body.position.set(0, Math.abs(Math.cos(cyc * 0.5)) * 0.14 * pace * (1 - air) - 0.08 * sink + breath - 0.02, 0);
      fore.rotation.set(bow * 0.6 - air * 0.12, turning * 0.25, 0);
      hind.rotation.set(-bow + air * 0.25, -turning * 0.3, 0);
      if (hurt > 0) {
        const sy = Math.sin(yaw),
          cy = Math.cos(yaw),
          fx = flinch.x * cy - flinch.z * sy,
          fz = flinch.x * sy + flinch.z * cy;
        body.quaternion.premultiply(q.setFromAxisAngle(a.set(-fz, 0, fx).normalize(), hurt * 0.4));
        body.position.addScaledVector(a.set(-fx, 0, -fz), hurt * 0.2);
      }
      if (m.stunT > 0) body.rotateZ(Math.sin(time * 20) * 0.2);
      if (m.rollT > 0) body.rotateZ(ease(1 - Math.min(1, m.rollT / 0.45)) * Math.PI * 2);
      const swing = m.strike?.phase === 'swing' ? Math.min(1, m.strike.t / strikeTime(m.strike)) : 0;
      const swipe = m.strike ? Math.sin(Math.min(1, swing * 1.4) * Math.PI) : 0;
      legs.forEach((l, i) => {
        // on the ground each leg reaches, plants and drives; in the air the front ones stretch out to take hold
        const f = cyc + l.lag,
          stand = l.back ? 0.35 : -0.12,
          hip = stand * (1 - pace) + (-Math.sin(f) * 0.95 - 0.05) * pace,
          bend = l.back ? -1 : 1,
          knee = (l.back ? -0.62 : 0.2) * (1 - pace) + bend * (0.3 + Math.max(0, Math.cos(f)) * 1.25) * pace;
        let h = hip + (l.back ? 1.0 : -1.25) * air - hip * air,
          n = knee + (l.back ? -0.5 : 0.35) * air - knee * air;
        h -= sink * (l.back ? -0.2 : 0.3);
        n += sink * bend * 0.5;
        if (!l.back && m.strike && (m.strike.n % 2 ? i === 1 : i === 0)) h -= swipe * 1.1;
        l.hip.rotation.x = h;
        l.knee.rotation.x = n;
      });
      const look = wrap(aim - yaw),
        up = Math.asin(Math.max(-1, Math.min(1, m.ay)));
      neck.rotation.set(
        0.2 - up * 0.8 + pitch * 0.6 + rock * 0.7 - recoil * 0.3 - swipe * 0.35,
        Math.max(-1.1, Math.min(1.1, look)) * 0.8,
        turning * 0.2,
      );
      jaw.rotation.x = 0.12 + breath * 3 + recoil * 0.6 + swipe * 0.7 + (m.casting ? 0.5 : 0);
      tail.forEach((t, i) =>
        t.rotation.set(
          0.35 - i * 0.2 - pace * 0.35 - air * 0.2 + Math.sin(phase * 3 - i) * 0.08,
          Math.sin(phase * (2 + pace * 5) - i * 0.9) * (0.28 - pace * 0.1) - turning * 0.4,
          0,
        ),
      );
      claw.visible = m.alive && swing > 0.05 && swing < 0.75;
      if (claw.visible) {
        claw.rotation.set(1.2 - swing * 2.6, 0, (m.strike.n % 2 ? -1 : 1) * 0.5);
        claw.scale.setScalar(0.9 + swing * 0.5);
      }
      blink = Math.max(0, blink - dt * 7);
      skin.emissive.setScalar(blink * 0.85);
      shell.update(m, time, dt, still);
    },
    reset() {
      yaw = null;
      recoil = hurt = blink = fall = sink = air = pace = turning = pitch = 0;
      shell.reset();
    },
    show(on) {
      present(root, scene, on);
    },
    dispose() {
      root.removeFromParent();
      shell.dispose();
      skin.dispose();
    },
  };
}
