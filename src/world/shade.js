// The storm's own: hooded figures that float rather than fly. Far lighter to draw than a mage, so a crowd of them is affordable.
// Same handles as mage.js, so nothing else needs to know which it is holding.
import * as THREE from 'three';
import { cel, glow, inked, part, put, rimmed, TEAM } from './look.js';
import { MAX_SPEED, ROLL_TIME, strikeTime } from '../rules/sim.js';
import { sigils } from './mage.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  UP = V(0, 1, 0);
export const SHADES = {
  shade: { robe: '#5a4d7a', deep: '#372f50', trim: '#a994d6', mask: '#efe6d2', metal: '#c9a65a', wide: 1, tall: 1 },
  warden: {
    robe: '#4b5b62',
    deep: '#2b363c',
    trim: '#c58a4a',
    mask: '#8f9a9c',
    metal: '#a9b3b2',
    wide: 1.18,
    tall: 0.94,
    size: 1.45,
    heavy: true,
  },
  oracle: {
    robe: '#d9d3c0',
    deep: '#8b8799',
    trim: '#d8b45a',
    mask: '#f6f1e4',
    metal: '#d8b45a',
    wide: 0.84,
    tall: 1.12,
    size: 1.1,
    seer: true,
  },
};
const lathe = (pts, seg = 24) =>
  new THREE.LatheGeometry(
    pts.map((p) => new THREE.Vector2(...p)),
    seg,
  );
// A skirt of cloth: folds that deepen on the way down, and a torn hem.
function skirt(top, bottom, long, folds, rag, seed) {
  const g = new THREE.CylinderGeometry(top, bottom, long, 40, 5, true).translate(0, -long / 2, 0),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)),
      k = -p.getY(i) / long,
      r = 1 + k * 0.13 * Math.sin(a * folds + seed) + k * 0.05 * Math.sin(a * folds * 2.6 + seed * 2);
    p.setXYZ(
      i,
      p.getX(i) * r,
      p.getY(i) - (k > 0.95 ? rag * (0.5 + 0.5 * Math.sin(a * folds * 1.5 + seed)) + rag * 0.4 * Math.sin(a * 17) : 0),
      p.getZ(i) * r,
    );
  }
  g.computeVertexNormals();
  return g;
}
const inside = (g) => {
  const h = g.clone();
  const n = h.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  const ix = h.index.array;
  for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  return h.scale(0.97, 1, 0.97);
};

// Shapes are built once for each kind and shared by everyone who wears them.
const wardrobe = new Map();
function dressed(id) {
  if (wardrobe.has(id)) return wardrobe.get(id);
  const L = SHADES[id],
    w = L.wide,
    dark = '#17131f',
    s1 = skirt(0.2 * w, 0.34 * w, 0.42, 7, 0, 1),
    s2 = skirt(0.31 * w, 0.45 * w, 0.55, 7, L.heavy ? 0.03 : 0.13, 1),
    s0 = skirt(0.3 * w, 0.5 * w, 0.3, 9, L.heavy ? 0.02 : 0.07, 3);
  const chest = [
    [
      lathe([
        [0, -0.06],
        [0.2, -0.04],
        [0.215, 0.1],
        [0.25, 0.28],
        [0.235, 0.4],
        [0.13, 0.5],
        [0, 0.52],
      ]).scale(w, 1, w * 0.82),
      L.robe,
    ],
    [
      lathe([
        [0.205, -0.05],
        [0.226, -0.02],
        [0.222, 0.05],
        [0.205, 0.07],
      ]).scale(w, 1, w * 0.84),
      L.trim,
    ],
    [new THREE.OctahedronGeometry(0.05).scale(1, 1.25, 0.5).translate(0, 0.02, 0.2 * w), L.metal],
    [s0.clone().scale(1, 1, 0.86).translate(0, 0.52, 0), L.deep],
    [inside(s0).scale(1, 1, 0.86).translate(0, 0.52, 0), dark], // mantle over the shoulders
    [new THREE.TorusGeometry(0.17 * w, 0.028, 6, 24).rotateX(Math.PI / 2).translate(0, 0.5, 0), L.trim],
    [put(new THREE.BoxGeometry(0.075, 0.44, 0.012), 0, 0.2, 0.215 * w, -0.09), L.trim],
    [put(new THREE.BoxGeometry(0.045, 0.4, 0.014), 0, 0.2, 0.22 * w, -0.09), L.deep], // stole
  ];
  if (L.heavy)
    for (const s of [-1, 1]) {
      // plates on the shoulders, each with a spike
      chest.push(
        [
          put(
            new THREE.SphereGeometry(0.2, 16, 8, 0, 6.29, 0, 1.7).scale(1.15, 0.85, 1.1),
            s * 0.33,
            0.4,
            0,
            0,
            0,
            -s * 0.35,
          ),
          L.metal,
        ],
        [
          put(
            new THREE.TorusGeometry(0.205, 0.02, 6, 22).rotateX(Math.PI / 2).scale(1.15, 1, 1.1),
            s * 0.31,
            0.385,
            0,
            0,
            0,
            -s * 0.35,
          ),
          L.trim,
        ],
        [put(new THREE.ConeGeometry(0.045, 0.2, 7), s * 0.42, 0.6, 0, 0, 0, -s * 0.5), L.trim],
      );
    }
  if (L.heavy)
    chest.push(
      [
        lathe([
          [0, 0.02],
          [0.232, 0.04],
          [0.268, 0.2],
          [0.262, 0.34],
          [0.2, 0.44],
        ]).scale(w, 1, w * 0.86),
        L.metal,
      ],
      [put(new THREE.BoxGeometry(0.03, 0.34, 0.03), 0, 0.2, 0.262 * w), L.trim],
    );
  // Hood, shadow within it, and the mask.
  const hood = new THREE.SphereGeometry(0.2, 28, 14, Math.PI / 2 + 0.85, Math.PI * 2 - 1.7).scale(0.98, 1.16, 1.12),
    hp = hood.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const y = hp.getY(i),
      z = hp.getZ(i);
    if (y > 0.05) hp.setZ(i, z - (y - 0.05) * 0.5);
    if (y < -0.1) {
      hp.setX(i, hp.getX(i) * 1.12);
      hp.setZ(i, z * 1.08);
    }
  }
  hood.computeVertexNormals();
  const m = new THREE.SphereGeometry(0.128, 22, 16).scale(0.88, 1.18, 0.62),
    mp = m.attributes.position;
  for (let i = 0; i < mp.count; i++) {
    const y = mp.getY(i);
    if (y < 0) mp.setX(i, mp.getX(i) * (1 + y * 2.6));
    if (mp.getZ(i) > 0.05 && Math.abs(mp.getX(i)) < 0.02) mp.setZ(i, mp.getZ(i) + 0.012);
  }
  m.computeVertexNormals();
  const head = L.heavy
    ? [
        [
          lathe(
            [
              [0.1, -0.19],
              [0.165, -0.15],
              [0.18, -0.02],
              [0.165, 0.13],
              [0.09, 0.23],
              [0.001, 0.25],
            ],
            22,
          ),
          L.metal,
        ],
        [put(new THREE.BoxGeometry(0.03, 0.26, 0.05), 0, 0.03, 0.17), L.trim],
        [put(new THREE.BoxGeometry(0.25, 0.05, 0.05), 0, 0.02, 0.15), dark],
        [new THREE.TorusGeometry(0.178, 0.017, 6, 24).rotateX(Math.PI / 2).translate(0, 0.07, 0), L.trim],
        ...[-1, 1].flatMap((s) =>
          [0, 1, 2, 3].map((i) => [
            put(
              new THREE.CylinderGeometry(0.036 - i * 0.009, 0.045 - i * 0.009, 0.115, 8),
              s * (0.2 + i * 0.05 - i * i * 0.008),
              0.09 + i * 0.085,
              0.01 + i * 0.012,
              0,
              0,
              -s * (1.05 - i * 0.3),
            ),
            i % 2 ? '#d8cfb6' : '#c2b797',
          ]),
        ),
      ]
    : [
        [hood, L.robe],
        [inside(hood), dark],
        [new THREE.SphereGeometry(0.165, 14, 10).scale(1, 1.1, 0.85).translate(0, 0, -0.045), dark],
        [new THREE.TorusGeometry(0.163, 0.018, 6, 26).scale(0.84, 1.18, 1).translate(0, 0.004, 0.128), L.trim],
        [put(new THREE.ConeGeometry(0.085, 0.24, 12), 0, 0.19, -0.2, -1.0), L.robe],
        [put(new THREE.OctahedronGeometry(0.03).scale(1, 1.6, 1), 0, 0.235, -0.31), L.metal],
        [m.translate(0, -0.01, 0.09), L.mask],
        [put(new THREE.OctahedronGeometry(0.022).scale(0.8, 1.7, 0.5), 0, 0.09, 0.17), L.metal],
        ...(L.seer
          ? [[put(new THREE.BoxGeometry(0.23, 0.055, 0.03), 0, 0.022, 0.153), L.deep]]
          : [-1, 1].map((s) => [
              put(new THREE.OctahedronGeometry(0.036).scale(1.15, 0.7, 0.4), s * 0.05, 0.02, 0.163, 0, 0, s * 0.3),
              dark,
            ])),
      ];
  const lamps = L.heavy
    ? [-1, 1].map((s) => [
        put(new THREE.BoxGeometry(0.075, 0.02, 0.02), s * 0.065, 0.02, 0.177, 0, 0, s * 0.18),
        '#ffffff',
      ])
    : L.seer
      ? [[put(new THREE.OctahedronGeometry(0.05).scale(0.8, 1.2, 0.4), 0, 0.022, 0.172), '#ffffff']]
      : [-1, 1].map((s) => [
          put(new THREE.OctahedronGeometry(0.034).scale(1.3, 0.62, 0.5), s * 0.05, 0.02, 0.178, 0, 0, s * 0.3),
          '#ffffff',
        ]);
  // Long sleeves with nothing but a glove at the end.
  const sleeve = new THREE.CylinderGeometry(0.052 * w, 0.115 * w, 0.42, 14, 3, true).translate(0, -0.21, 0),
    arm = [
      [sleeve, L.robe],
      [inside(sleeve), dark],
      [new THREE.TorusGeometry(0.113 * w, 0.016, 5, 18).rotateX(Math.PI / 2).translate(0, -0.41, 0), L.trim],
    ];
  const big = L.heavy ? 1.7 : 1,
    glove = [
      [new THREE.SphereGeometry(0.05 * big, 12, 8).scale(0.85, 0.7, 1.1), L.heavy ? L.metal : L.mask],
      ...[-1, 0, 1].map((i) => [
        put(
          new THREE.CapsuleGeometry(0.014 * big, 0.05 * big, 2, 6),
          i * 0.026 * big,
          -0.005,
          0.06 * big,
          1.35 + Math.abs(i) * 0.1,
          0,
          i * -0.18,
        ),
        L.heavy ? L.metal : L.mask,
      ]),
      [
        put(new THREE.CapsuleGeometry(0.014 * big, 0.035 * big, 2, 6), 0.05 * big, 0, 0.02 * big, 0.7, 0, -0.9),
        L.heavy ? L.metal : L.mask,
      ],
    ];
  const holds = L.heavy
    ? [
        // a maul
        [new THREE.CylinderGeometry(0.022, 0.026, 1.05, 8).rotateX(Math.PI / 2).translate(0, 0, 0.26), '#5a4434'],
        [new THREE.CylinderGeometry(0.115, 0.115, 0.34, 8).rotateZ(Math.PI / 2).translate(0, 0, 0.78), L.metal],
        ...[-1, 1].map((s) => [
          new THREE.CylinderGeometry(0.135, 0.135, 0.05, 8).rotateZ(Math.PI / 2).translate(s * 0.15, 0, 0.78),
          L.trim,
        ]),
      ]
    : L.seer
      ? [
          // a staff with an open ring at its head
          [new THREE.CylinderGeometry(0.014, 0.018, 1.35, 8).rotateX(Math.PI / 2 - 0.0).translate(0, 0, 0.1), L.metal],
          [
            new THREE.TorusGeometry(0.105, 0.017, 6, 24, 5.2)
              .rotateZ(-1.05)
              .rotateX(Math.PI / 2)
              .translate(0, 0, 0.88),
            L.metal,
          ],
        ]
      : [
          // a short hooked wand
          [new THREE.CylinderGeometry(0.011, 0.019, 0.42, 7).rotateX(Math.PI / 2).translate(0, 0, 0.18), '#4b3a34'],
          ...[0, 1, 2].map((i) => [
            put(
              new THREE.ConeGeometry(0.014, 0.12, 5),
              Math.cos(i * 2.1) * 0.03,
              Math.sin(i * 2.1) * 0.03,
              0.41,
              1.57 - Math.sin(i * 2.1) * 0.35,
              0,
              -Math.cos(i * 2.1) * 0.35,
            ),
            L.metal,
          ]),
        ];
  const gem = L.heavy ? 0.8 : L.seer ? 0.88 : 0.45;
  const set = {
    L,
    gem,
    chest: part(chest),
    skirt1: part([
      [s1, L.robe],
      [inside(s1), dark],
      ...(L.heavy
        ? [0, 1, 2, 3, 4, 5].map((i) => [
            new THREE.BoxGeometry(0.21, 0.36, 0.035)
              .rotateX(-0.36)
              .translate(0, -0.2, 0.335)
              .rotateY(i * 1.047),
            i % 2 ? L.metal : L.trim,
          ])
        : []),
    ]),
    skirt2: part([
      [s2, L.deep],
      [inside(s2), dark],
    ]),
    head: part(head),
    lamps: part(lamps),
    arm: part(arm),
    glove: part(glove),
    holds: part([...glove, ...holds]),
    gemGeo: new THREE.OctahedronGeometry(L.heavy ? 0.075 : 0.055).scale(0.8, 1.5, 0.8),
    shard: part([[new THREE.OctahedronGeometry(0.075).scale(0.6, 1.9, 0.6), L.mask]]),
    ring: part([
      [new THREE.TorusGeometry(0.36, 0.016, 6, 44), L.metal],
      ...Array.from({ length: 8 }, (_, i) => [
        put(
          new THREE.ConeGeometry(0.022, 0.12, 5),
          Math.cos(i * 0.785) * 0.41,
          Math.sin(i * 0.785) * 0.41,
          0,
          0,
          0,
          i * 0.785 - 1.57,
        ),
        L.metal,
      ]),
    ]),
  };
  wardrobe.set(id, set);
  return set;
}
const iceGeo = new THREE.IcosahedronGeometry(1.05, 1),
  shellGeo = new THREE.SphereGeometry(1.75, 32, 20);

export function createShade(scene, id, team) {
  const W = dressed(id),
    { L } = W,
    magic = TEAM[team],
    root = new THREE.Group(),
    body = new THREE.Group(),
    flash = [];
  scene.add(root);
  root.add(body);
  root.scale.setScalar(L.size ?? 1);
  body.scale.set(1, L.tall, 1);
  const skin = rimmed(cel('#ffffff', { vertexColors: true }));
  flash.push(skin);
  const light = glow(magic.glow, 1.4),
    hot = glow(magic.core, 1.2);
  const joint = (geo, parent) => inked(geo, skin, parent),
    group = (parent, x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      parent.add(g);
      return g;
    };
  joint(W.chest, body);
  const hem = group(body, 0, -0.02, 0);
  joint(W.skirt1, hem);
  const tail = group(hem, 0, -0.38, 0);
  joint(W.skirt2, tail);
  const head = group(body, 0, 0.66, 0.02);
  joint(W.head, head);
  head.add(new THREE.Mesh(W.lamps, light));
  const arms = [-1, 1].map((s) => {
    const shoulder = group(body, s * 0.24 * L.wide, 0.4, 0.02),
      sleeve = group(shoulder, 0, 0, 0);
    joint(W.arm, sleeve);
    const hand = group(root, 0, 0, 0);
    joint(s < 0 ? W.glove : W.holds, hand);
    return { s, shoulder, sleeve, hand, at: V(s * 0.4, 0, 0.3) };
  });
  const gem = new THREE.Mesh(W.gemGeo, hot);
  gem.rotation.x = Math.PI / 2;
  gem.position.z = W.gem;
  arms[1].hand.add(gem);
  const edge = new THREE.Mesh(new THREE.OctahedronGeometry(1).scale(0.05, 0.16, 0.85), light);
  edge.position.z = W.gem + 0.75;
  edge.visible = false;
  arms[1].hand.add(edge); // the blade it strikes with
  let ring = null;
  const shards = [];
  if (L.seer) {
    ring = group(body, 0, 0.7, -0.2);
    joint(W.ring, ring);
    for (let i = 0; i < 5; i++) {
      const g = group(root, 0, 0, 0);
      joint(W.shard, g);
      shards.push(g);
    }
  }
  const shell = new THREE.Mesh(shellGeo, sigils(magic.glow));
  shell.renderOrder = 5;
  root.add(shell);
  const hits = shell.material.uniforms.hits.value;
  const ice = new THREE.Mesh(
    iceGeo,
    new THREE.MeshToonMaterial({ color: '#bfeeff', transparent: true, opacity: 0.55, depthWrite: false }),
  );
  ice.scale.set(0.8, 1.25, 0.8);
  root.add(ice);

  let yaw = null,
    phase = Math.random() * 9,
    recoil = 0,
    hurt = 0,
    blink = 0,
    shellK = 0,
    dent = 0,
    wear = 0,
    next = 0,
    fall = 0,
    ready = 0,
    sink = 0;
  const flinch = V(),
    lean = V(0, 1, 0),
    a = V(),
    b = V(),
    d = V(),
    q = new THREE.Quaternion(),
    tip = V(),
    jet = [V(), V()],
    drag = { x: 0, z: 0 },
    late = { x: 0, z: 0 },
    ease = (x) => x * x * (3 - 2 * x);
  return {
    root,
    team,
    look: L,
    lookName: id,
    muzzle: () => gem.getWorldPosition(tip),
    jets: () => jet.map((v, i) => tail.localToWorld(v.set(i ? 0.18 : -0.18, -0.4, -0.1))),
    hit(heavy, from) {
      hurt = heavy ? 1 : 0.6;
      blink = heavy ? 1 : 0.8;
      if (from) flinch.copy(from);
    },
    ward(from, power) {
      hits[next++ % 4].set(from.x, from.y, from.z, 0);
      dent = Math.max(dent, power);
      wear = Math.min(1, wear + power * 0.3);
      flinch.copy(from);
      hurt = Math.max(hurt, power * 0.35);
    },
    raise() {
      wear = 0;
      dent = -1;
    },
    land() {
      sink = 1;
    },
    stepped: () => false,
    recoil(big) {
      recoil = big ? 1 : 0.6;
    },
    update(m, x, y, z, time, dt, eye, still = false) {
      root.position.set(x, y, z);
      const aimYaw = Math.atan2(m.ax, m.az);
      if (yaw === null) yaw = aimYaw;
      yaw += Math.atan2(Math.sin(aimYaw - yaw), Math.cos(aimYaw - yaw)) * (1 - Math.exp(-9 * dt));
      phase += dt;
      const sy = Math.sin(yaw),
        cy = Math.cos(yaw),
        fwd = (m.vx * sy + m.vz * cy) / MAX_SPEED,
        side = (m.vx * cy - m.vz * sy) / MAX_SPEED,
        rise = m.vy / MAX_SPEED,
        k = 1 - Math.exp(-9 * dt),
        t = phase;
      const busy = !!(m.casting || m.beam),
        swing = m.strike?.phase === 'swing' ? Math.min(1, m.strike.t / strikeTime(m.strike)) : 0;
      ready += ((busy || m.runes.length ? 1 : 0.35) - ready) * k;
      recoil = Math.max(0, recoil - dt * 4.5);
      hurt = Math.max(0, hurt - dt * 2.4);
      sink = Math.max(0, sink - dt * 2);
      root.rotation.set(0, yaw, 0);
      if (!m.alive) {
        fall += dt * 4;
        root.rotation.set(fall * 0.6, yaw, fall);
      }
      lean.lerp(a.set(side * 0.7, 1, fwd * 0.75 + Math.max(0, -rise) * 0.3), k);
      body.quaternion.setFromUnitVectors(UP, a.copy(lean).normalize());
      const bob = Math.sin(t * 1.7) * 0.05 - sink * 0.15;
      body.position.set(0, bob, 0);
      if (hurt > 0) {
        const fx = flinch.x * cy - flinch.z * sy,
          fz = flinch.x * sy + flinch.z * cy;
        body.quaternion.premultiply(q.setFromAxisAngle(a.set(-fz, 0, fx).normalize(), hurt * 0.6));
        body.position.set(-fx * hurt * 0.25, bob, -fz * hurt * 0.25);
      }
      if (m.alive && !still) {
        if (m.rollT > 0)
          body.quaternion.premultiply(
            q.setFromAxisAngle(
              a.set(m.rollZ * cy + m.rollX * sy, 0.3, m.rollZ * sy - m.rollX * cy).normalize(),
              ease(1 - m.rollT / ROLL_TIME) * Math.PI * 2,
            ),
          );
        if (m.dashT > 0) body.rotateY((1 - m.dashT / 0.24) * Math.PI * 2);
        if (m.strike?.kind === 'spin') body.rotateY(ease(swing) * Math.PI * 4);
        if (m.stunT > 0) body.rotateZ(Math.sin(time * 20) * 0.25);
        if (m.flingT > 0) body.rotateX(-m.flingT * 9);
      }
      // Cloth follows late: the first skirt behind the body, the second behind the first.
      drag.x += (fwd * 0.75 + rise * -0.1 + recoil * 0.2 - drag.x) * k;
      drag.z += (-side * 0.7 - drag.z) * k;
      late.x += (drag.x * 1.1 - late.x) * k * 0.6;
      late.z += (drag.z * 1.1 - late.z) * k * 0.6;
      hem.rotation.set(drag.x + Math.sin(t * 2.1) * 0.05, 0, drag.z + Math.cos(t * 1.8) * 0.04);
      tail.rotation.set(late.x + Math.sin(t * 2.1 - 1) * 0.1, 0, late.z + Math.cos(t * 1.8 - 1) * 0.08);
      const billow = 1 + Math.max(0, -rise) * 0.25;
      tail.scale.set(billow, 1, billow);
      const pitch = Math.asin(Math.max(-1, Math.min(1, m.ay)));
      head.rotation.set(-pitch * 0.8 - lean.z * 0.45 + (m.stunT > 0 ? 0.5 : 0), 0, Math.sin(t * 0.9) * 0.05);
      if (ring) {
        ring.rotation.z = time * 0.5;
        ring.scale.setScalar(1 + ready * 0.12);
      }
      shards.forEach((g, i) => {
        const w = time * (0.9 + ready * 1.6) + (i / 5) * 6.283,
          r = 0.78 + Math.sin(time * 1.3 + i) * 0.05;
        g.position.set(Math.cos(w) * r, 0.35 + Math.sin(w * 2 + i) * 0.12, Math.sin(w) * r);
        g.rotation.set(0.2, w, 0.25);
      });
      body.updateWorldMatrix(true, true);
      for (const arm of arms) {
        // hands hang low at rest and come up to cast; the off hand spreads for balance
        const right = arm.s > 0;
        a.copy(arm.shoulder.position);
        body.localToWorld(a);
        root.worldToLocal(a);
        b.set(
          arm.s * (0.34 - ready * 0.1) * L.wide,
          0.02 + ready * 0.36 + Math.sin(t * 1.7 + arm.s) * 0.03,
          0.26 + ready * 0.2 - recoil * 0.22,
        );
        b.y += Math.sin(pitch) * 0.3 * ready;
        if (busy) {
          b.x *= 0.7;
          b.z += 0.06;
        }
        let turnX = -pitch - recoil * 0.5 + (1 - ready) * 0.25,
          turnY = 0;
        if (right && m.strike) {
          const w = ease(swing),
            way = m.strike.n % 2 ? -1 : 1;
          if (L.heavy || m.strike.kind === 'slam') {
            turnX = -1.9 + w * 3.1;
            b.y = 0.75 - w * 0.7;
            b.z = 0.25 + w * 0.2;
          } else {
            turnY = way * (1.6 - w * 3.2);
            b.set(way * (0.45 - w * 0.6), 0.32, 0.42);
          }
        }
        arm.at.lerp(b, 1 - Math.exp(-16 * dt));
        d.copy(arm.at).sub(a);
        const reach = d.length() || 1;
        if (reach > 0.62) {
          d.multiplyScalar(0.62 / reach);
          arm.at.copy(a).add(d);
        }
        arm.hand.position.copy(arm.at);
        arm.hand.rotation.set(turnX, turnY, right ? 0 : 0.3);
        arm.hand.scale.set(right ? 1 : -1, 1, 1);
        // The sleeve points from shoulder to hand.
        b.copy(arm.at);
        root.localToWorld(b);
        arm.shoulder.worldToLocal(b);
        const l = b.length() || 1;
        arm.sleeve.quaternion.setFromUnitVectors(d.set(0, -1, 0), b.divideScalar(l));
        arm.sleeve.scale.set(1, l / 0.42, 1);
      }
      edge.visible = !!m.strike && m.alive && !L.heavy;
      gem.scale.setScalar(1 + ready * 0.4 + (busy ? 0.5 + 0.25 * Math.sin(time * 30) : 0));
      gem.visible = m.alive;
      blink = Math.max(0, blink - dt * 7);
      for (const f of flash) f.emissive.setScalar(blink * 0.85);
      shellK = Math.max(
        m.wardT > 0 ? (m.wardT < 0.7 && !still ? 0.55 + 0.4 * Math.sin(time * 26) : 1) : 0,
        shellK - dt * 3.4,
      );
      shell.visible = shellK > 0.02 && m.alive;
      const u = shell.material.uniforms;
      u.k.value = shellK;
      u.time.value = time;
      for (const h of hits) h.w = Math.min(9, h.w + dt * 2.1);
      dent += -dent * (1 - Math.exp(-9 * dt));
      u.worn.value = Math.max(wear, m.wardT > 0 ? Math.max(0, 0.8 - m.wardT) : 0);
      shell.scale.setScalar(1 - dent * 0.16);
      ice.visible = m.alive && m.rootT > 0;
    },
    reset() {
      yaw = null;
      recoil = hurt = blink = shellK = dent = wear = fall = sink = 0;
      lean.set(0, 1, 0);
      drag.x = drag.z = late.x = late.z = 0;
      for (const h of hits) h.w = 9;
    },
    show(on) {
      root.visible = on;
    },
    dispose() {
      root.removeFromParent();
      shell.material.dispose();
      skin.dispose();
    },
  };
}
