// The weapons themselves. Each points along +z from the hand that holds it, and is painted in its owner's colours.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { dye, glow, inked, part, put } from './look.js';

const WOOD = '#8a4f2a',
  STEEL = '#2c2f33',
  PALE = '#d5dadd';
dye('metal', STEEL, PALE, '#15171a');
dye('leather', WOOD, '#5d3a24', '#2b1d18', '#4f3a31');
const along = (g) => g.rotateX(Math.PI / 2);
const barrel = (r0, r1, long, y, z, color, seg = 12) => [
  put(along(new THREE.CylinderGeometry(r0, r1, long, seg)), 0, y, z),
  color,
];
const hoop = (r, thick, y, z, color) => [put(new THREE.TorusGeometry(r, thick, 6, 18), 0, y, z), color];
const block = (x, y, z, px, py, pz, color, rx = 0) => [put(new THREE.BoxGeometry(x, y, z), px, py, pz, rx), color];
const guard = (trim) => [put(new THREE.TorusGeometry(0.028, 0.007, 5, 14), 0, -0.052, 0.045, 0, Math.PI / 2), trim];

// A shoulder stock cut from one piece of wood. `reach` is how far forward it runs under the barrel.
function stock(reach) {
  const o = new THREE.Shape();
  o.moveTo(-0.34, 0.005);
  o.quadraticCurveTo(-0.18, 0.03, -0.07, 0.022);
  o.lineTo(0.06, 0.03);
  o.lineTo(reach, 0.024);
  o.quadraticCurveTo(reach + 0.045, 0.01, reach, -0.014);
  o.lineTo(reach * 0.7, -0.026);
  o.quadraticCurveTo(reach * 0.42, -0.056, 0.14, -0.036);
  o.lineTo(0.03, -0.034);
  o.quadraticCurveTo(-0.03, -0.03, -0.075, -0.075);
  o.quadraticCurveTo(-0.11, -0.085, -0.15, -0.075);
  o.quadraticCurveTo(-0.26, -0.12, -0.35, -0.155);
  o.quadraticCurveTo(-0.335, -0.07, -0.34, 0.005);
  const g = new THREE.ExtrudeGeometry(o, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.011,
    bevelSegments: 3,
    curveSegments: 7,
  })
    .translate(0, 0, -0.013)
    .rotateY(-Math.PI / 2);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const m = mergeVertices(g, 1e-3);
  m.computeVertexNormals();
  return m;
}

// solid: painted parts. lit: parts that shine. tip: where shots leave. hand: where the off hand holds on. edge: where the blade of light starts.
const MAKERS = {
  rifle: (trim) => ({
    solid: [
      [stock(0.72), WOOD],
      block(0.05, 0.158, 0.022, 0, -0.075, -0.352, trim, 0.04),
      [put(along(new THREE.CapsuleGeometry(0.034, 0.2, 4, 12)).scale(0.85, 1.15, 1), 0, 0.045, 0.11), STEEL],
      barrel(0.019, 0.024, 0.86, 0.037, 0.8, STEEL),
      barrel(0.03, 0.026, 0.1, 0.037, 1.2, STEEL),
      hoop(0.027, 0.008, 0.037, 1.16, trim),
      hoop(0.031, 0.008, 0.037, 1.25, trim),
      hoop(0.04, 0.012, 0.012, 0.56, trim),
      hoop(0.04, 0.012, 0.014, 0.7, trim),
      barrel(0.021, 0.021, 0.2, 0.118, 0.12, STEEL),
      barrel(0.03, 0.022, 0.05, 0.118, 0.235, STEEL),
      block(0.014, 0.05, 0.02, 0, 0.09, 0.07, trim),
      block(0.014, 0.05, 0.02, 0, 0.09, 0.18, trim),
      guard(trim),
      [put(new THREE.OctahedronGeometry(1).scale(0.011, 0.036, 0.2), 0, -0.006, 1.34), PALE], // bayonet
      block(0.02, 0.075, 0.018, 0, 0.012, 1.17, trim),
    ],
    lit: [
      put(new THREE.CircleGeometry(0.024, 14), 0, 0.118, 0.262),
      put(new THREE.OctahedronGeometry(0.045).scale(0.85, 0.85, 2), 0, 0.065, 0.39),
    ],
    tip: [0.035, 1.42],
    hand: 0.42,
    edge: 0.9,
  }),
};

// A long marksman's rifle: a slim stock bound in cloth, a great length of barrel on two legs, and a tall leaf sight.
MAKERS.longrifle = (trim) => ({
  solid: [
    [stock(0.86), '#5d3a24'],
    block(0.05, 0.158, 0.022, 0, -0.075, -0.352, STEEL, 0.04),
    block(0.034, 0.05, 0.2, 0, 0.038, -0.23, '#2b1d18'), // cheek rest
    [put(along(new THREE.CapsuleGeometry(0.029, 0.24, 4, 14)).scale(0.9, 1.1, 1), 0, 0.043, 0.1), STEEL],
    [put(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 8).rotateZ(1.1), 0.05, 0.035, 0.02), PALE], // the bolt
    [put(new THREE.SphereGeometry(0.016, 12, 8), 0.095, 0.012, 0.02), PALE],
    barrel(0.0145, 0.021, 1.3, 0.04, 0.95, STEEL, 16),
    barrel(0.024, 0.024, 0.13, 0.04, 1.62, STEEL, 16),
    ...[1.585, 1.62, 1.655].map((z) => hoop(0.024, 0.005, 0.04, z, '#15171a')),
    ...[0.46, 0.66, 0.86].map((z) => hoop(0.035, 0.009, 0.018, z, trim)),
    // strips of cloth wound round the wood
    ...Array.from({ length: 5 }, (_, i) => [
      put(new THREE.TorusGeometry(0.036, 0.011, 7, 18).rotateX(i % 2 ? 0.22 : -0.16), 0, 0.006, 0.5 + i * 0.024),
      i % 2 ? '#5f7247' : '#77885a',
    ]),
    // the legs, folded back under the barrel
    ...[-1, 1].flatMap((s) => [
      [put(along(new THREE.CylinderGeometry(0.0065, 0.0085, 0.4, 8)).rotateY(s * 0.05), s * 0.024, 0.008, 1.02), STEEL],
      [put(new THREE.SphereGeometry(0.012, 10, 8), s * 0.034, 0.008, 0.82), '#15171a'],
    ]),
    block(0.05, 0.022, 0.03, 0, 0.02, 1.22, trim),
    // sights, front and back
    ...[-1, 1].map((s) => block(0.006, 0.07, 0.012, s * 0.016, 0.1, 0.26, trim)),
    block(0.038, 0.006, 0.012, 0, 0.134, 0.26, trim),
    block(0.005, 0.034, 0.02, 0, 0.078, 1.53, trim),
    block(0.022, 0.075, 0.07, 0, -0.045, 0.16, STEEL, -0.12), // magazine
    guard(trim),
  ],
  lit: [put(new THREE.OctahedronGeometry(0.013), 0, 0.1, 0.26)],
  tip: [0.04, 1.7],
  hand: 0.52,
  edge: 1.1,
});
// An iron-shod staff with a crescent of steel round a captive moon.
MAKERS.staff = (trim) => ({
  solid: [
    barrel(0.019, 0.023, 1.5, 0, 0.36, '#4f3a31', 12),
    barrel(0.028, 0.012, 0.12, 0, -0.42, STEEL),
    ...[-0.2, 0.02, 0.08, 0.3, 0.52, 0.58, 0.9].map((z) => hoop(0.024, 0.007, 0, z, trim)),
    barrel(0.03, 0.03, 0.2, 0, 0.42, '#263c53'),
    barrel(0.05, 0.024, 0.14, 0, 1.13, trim, 14),
    [
      put(new THREE.TorusGeometry(0.155, 0.02, 8, 34, 4.5).rotateZ(-2.25 + 3.1416).rotateY(-Math.PI / 2), 0, 0, 1.33),
      PALE,
    ],
    ...[-1, 1].map((s) => [
      put(new THREE.ConeGeometry(0.02, 0.13, 6).rotateX(0.95 * s + (s > 0 ? 0 : Math.PI)), 0, s * 0.125, 1.475),
      PALE,
    ]),
    [put(new THREE.TorusGeometry(0.082, 0.006, 6, 24).rotateY(0.6), 0, 0, 1.34), trim],
  ],
  lit: [put(new THREE.SphereGeometry(0.06, 18, 12), 0, 0, 1.34)],
  tip: [0, 1.52],
  hand: 0.42,
  edge: 1.1,
});

// Everything a mage may be holding, built the first time it is drawn.
export function createArms(parent, skin, trim, color) {
  const made = {},
    light = glow(color, 1.3),
    muzzle = new THREE.Object3D();
  parent.add(muzzle);
  let now = null;
  return {
    muzzle,
    get held() {
      return now;
    },
    show(id) {
      if (now?.id === id) return now;
      if (now) now.group.visible = false;
      if (!made[id]) {
        const { solid, lit, tip, hand, edge } = MAKERS[id](trim),
          group = new THREE.Group();
        inked(part(solid), skin, group);
        group.add(new THREE.Mesh(part(lit.map((g) => [g, '#ffffff'])), light));
        parent.add(group);
        made[id] = { id, group, tip, hand, edge };
      }
      now = made[id];
      now.group.visible = true;
      muzzle.position.set(0, ...now.tip);
      return now;
    },
  };
}
