// What each fighter carries on their back, and the three small blades that hang round them. Weave a rune and a blade catches light.
import * as THREE from 'three';
import { COLORS, glow, inked, part, put } from './look.js';

const STEEL = '#aeb6bb',
  DARK = '#3a3f45',
  WOOD = '#6b4226',
  LEATHER = '#4a2f22';
const rod = (r0, r1, long, seg = 10) => new THREE.CylinderGeometry(r0, r1, long, seg);
const ring = (r, thick, seg = 20) => new THREE.TorusGeometry(r, thick, 6, seg);

// A blade standing on y = 0: four faces meeting in a ridge, with a long taper to the point.
function blade(long, wide, thick, shoulder = 0.86) {
  const at = [0, shoulder, 1],
    pos = [],
    idx = [];
  at.forEach((k, j) => {
    const w = j === 2 ? 0.001 : wide * (1 - k * 0.22),
      t = j === 2 ? 0.001 : thick;
    pos.push(w, k * long, 0, 0, k * long, t, -w, k * long, 0, 0, k * long, -t);
  });
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 4; i++) {
      const a = j * 4 + i,
        b = j * 4 + ((i + 1) % 4);
      idx.push(a, a + 4, b, b, a + 4, b + 4);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const flat = g.toNonIndexed(); // hard edges, as steel has
  flat.computeVertexNormals();
  flat.setIndex([...Array(flat.attributes.position.count).keys()]);
  return flat;
}
// A sword hanging point down from its hilt at the origin.
const sword = ({ long, wide, trim, grip = LEATHER, steel = STEEL }) => [
  [blade(long, wide, wide * 0.24).rotateX(Math.PI), steel],
  [put(new THREE.BoxGeometry(wide * 0.3, long * 0.6, wide * 0.52), 0, -long * 0.32, 0), DARK], // the fuller
  [put(new THREE.CapsuleGeometry(0.014, wide * 5.5, 4, 8).rotateZ(Math.PI / 2), 0, 0.008, 0), trim],
  ...[-1, 1].map((s) => [put(new THREE.SphereGeometry(0.021, 10, 8), s * wide * 2.9, 0.008, 0), trim]),
  [put(rod(0.014, 0.016, 0.15), 0, 0.09, 0), grip],
  ...[0.05, 0.085, 0.12].map((y) => [put(ring(0.0165, 0.004, 10).rotateX(Math.PI / 2), 0, y, 0), trim]),
  [put(new THREE.SphereGeometry(0.026, 12, 9).scale(1, 1, 0.7), 0, 0.182, 0), trim],
];
const turned = (bits, x, y, z, rx = 0, ry = 0, rz = 0) => bits.map(([g, c]) => [put(g, x, y, z, rx, ry, rz), c]);

// Each is worn against the back, its outer side facing +z. solid: painted parts. lit: parts that shine.
const WORN = {
  // A round shield over a slung sword.
  player: (look) => ({
    size: 1,
    solid: [
      ...turned(sword({ long: 0.62, wide: 0.03, trim: look.trim }), 0.2, 0.27, -0.03, 0, 0, -0.72),
      [put(new THREE.SphereGeometry(0.34, 32, 8, 0, 6.2832, 0, 0.68).rotateX(Math.PI / 2), 0, 0, -0.265), look.coat],
      [put(ring(0.212, 0.016, 36), 0, 0, 0.002), STEEL],
      [put(ring(0.128, 0.007, 30), 0, 0, 0.053), look.trim],
      [put(new THREE.SphereGeometry(0.048, 18, 10).scale(1, 1, 0.8), 0, 0, 0.07), STEEL],
      [put(ring(0.05, 0.008, 22), 0, 0, 0.07), look.trim],
      // four iron straps, and the rivets that hold them
      ...[0, 1, 2, 3].flatMap((i) => {
        const a = (i * Math.PI) / 2 + 0.785,
          x = Math.cos(a),
          y = Math.sin(a);
        return [
          [put(new THREE.BoxGeometry(0.15, 0.028, 0.012), x * 0.128, y * 0.128, 0.046, 0, 0, a), STEEL],
          [put(new THREE.SphereGeometry(0.01, 8, 6), x * 0.18, y * 0.18, 0.034), look.trim],
          [put(new THREE.SphereGeometry(0.01, 8, 6), x * 0.085, y * 0.085, 0.066), look.trim],
        ];
      }),
    ],
    lit: [put(new THREE.SphereGeometry(0.017, 10, 8), 0, 0, 0.106)],
  }),
  // A greatsword as long as its owner's back, barbed above the guard.
  noctis: (look) => ({
    size: 1.1,
    solid: [
      ...turned(
        [
          ...sword({ long: 0.92, wide: 0.055, trim: look.trim, grip: '#4a1026', steel: '#57525f' }),
          ...[-1, 1].flatMap((s) =>
            [0.1, 0.2, 0.32].map((y, i) => [
              put(new THREE.ConeGeometry(0.018, 0.1 - i * 0.02, 5), s * 0.07, -y, 0, 0, 0, -s * 1.9),
              look.trim,
            ]),
          ),
        ],
        0.2,
        0.36,
        0,
        0,
        0,
        -0.6,
      ),
    ],
    lit: [put(blade(0.5, 0.012, 0.02).rotateX(Math.PI), 0.2 - 0.07, 0.36 - 0.1, 0, 0, 0, -0.6)],
  }),
  // A mortar barrel slung crosswise over two powder kegs.
  cinder: (look) => ({
    size: 1,
    solid: [
      ...turned(
        [
          [rod(0.066, 0.056, 0.56, 20), DARK],
          [put(rod(0.052, 0.052, 0.02, 16), 0, 0.275, 0), '#120c0a'],
          [put(ring(0.07, 0.016).rotateX(Math.PI / 2), 0, 0.27, 0), look.trim],
          [put(ring(0.064, 0.01).rotateX(Math.PI / 2), 0, 0.09, 0), look.trim],
          [put(ring(0.062, 0.01).rotateX(Math.PI / 2), 0, -0.1, 0), look.trim],
          [put(new THREE.SphereGeometry(0.058, 16, 10), 0, -0.28, 0), DARK],
        ],
        0,
        0.1,
        0.03,
        0,
        0,
        -0.95,
      ),
      ...[-1, 1].flatMap((s) =>
        turned(
          [
            [new THREE.CapsuleGeometry(0.062, 0.1, 6, 16), WOOD],
            [put(ring(0.064, 0.007).rotateX(Math.PI / 2), 0, 0.045, 0), DARK],
            [put(ring(0.064, 0.007).rotateX(Math.PI / 2), 0, -0.045, 0), DARK],
          ],
          s * 0.1,
          -0.11,
          0.01,
          0,
          0,
          s * 0.12,
        ),
      ),
    ],
    lit: [put(new THREE.SphereGeometry(0.03, 10, 8), 0.235, 0.265, 0.03)],
  }),
  // Two ice axes, crossed.
  rime: (look) => ({
    size: 1,
    solid: [-1, 1].flatMap((s) =>
      turned(
        [
          [rod(0.013, 0.015, 0.74), '#4b5d6c'],
          [put(rod(0.019, 0.019, 0.12), 0, -0.28, 0), LEATHER],
          [put(blade(0.2, 0.04, 0.014).rotateZ(-1.75), 0, 0.3, 0), '#cfeaf6'],
          [put(blade(0.12, 0.022, 0.014).rotateZ(1.4), 0, 0.3, 0), '#a9d4ea'],
          [put(rod(0.024, 0.024, 0.07), 0, 0.3, 0), look.trim],
          [put(blade(0.09, 0.016, 0.01), 0, 0.36, 0), '#cfeaf6'],
        ],
        0,
        0.02,
        s * 0.016,
        0,
        0,
        s * 0.62,
      ),
    ),
    lit: [put(new THREE.OctahedronGeometry(0.028).scale(1, 1, 0.5), 0, 0.02, 0.04)],
  }),
  // A sheaf of storm javelins.
  volt: (look) => ({
    size: 1,
    solid: [
      ...[-1, 0, 1].flatMap((i) =>
        turned(
          [
            [rod(0.011, 0.011, 0.92), '#4a3a2c'],
            [put(blade(0.17, 0.03, 0.012), 0, 0.45, 0), STEEL],
            [put(rod(0.018, 0.018, 0.05), 0, 0.44, 0), look.trim],
            [put(rod(0.016, 0.004, 0.08), 0, -0.49, 0), DARK],
          ],
          i * 0.045,
          0.04 + (i ? 0 : 0.05),
          0.01 * Math.abs(i),
          0,
          0,
          -0.55 - i * 0.13,
        ),
      ),
      ...[-0.1, 0.1].map((d) => [
        put(
          ring(0.062, 0.013)
            .rotateX(Math.PI / 2)
            .scale(1.1, 1, 0.7),
          d * 0.52,
          0.03 + d * 0.85,
          0,
          0,
          0,
          -0.55,
        ),
        LEATHER,
      ]),
    ],
    lit: [-1, 0, 1].map((i) => {
      const a = -0.55 - i * 0.13,
        l = 0.54 + (i ? 0 : 0.03);
      return put(
        new THREE.OctahedronGeometry(0.02).scale(0.7, 2.2, 1),
        i * 0.045 - Math.sin(a) * l,
        0.04 + Math.cos(a) * l,
        0.012,
        0,
        0,
        a,
      );
    }),
  }),
  // A scout's pack: a bedroll strapped over it, a bandolier of cartridges, and a hunting knife.
  verdant: (look) => ({
    size: 1,
    solid: [
      [new THREE.BoxGeometry(0.25, 0.25, 0.11, 3, 3, 2), '#5f5a3c'],
      [put(new THREE.BoxGeometry(0.262, 0.1, 0.122), 0, 0.085, 0), '#4b4a30'],
      ...[-0.07, 0.07].flatMap((x) => [
        [put(new THREE.BoxGeometry(0.026, 0.27, 0.13), x, 0, 0), LEATHER],
        [put(new THREE.BoxGeometry(0.036, 0.03, 0.014), x, 0.02, 0.066), look.trim],
      ]),
      [put(rod(0.066, 0.066, 0.36, 18).rotateZ(Math.PI / 2), 0, 0.19, 0), look.scarf],
      ...[-1, 1].map((s) => [put(rod(0.04, 0.04, 0.01, 16).rotateZ(Math.PI / 2), s * 0.182, 0.19, 0), look.dark]),
      ...[-0.1, 0.1].map((x) => [put(ring(0.068, 0.009).rotateY(Math.PI / 2), x, 0.19, 0), LEATHER]),
      ...Array.from({ length: 7 }, (_, i) => [
        put(rod(0.011, 0.011, 0.07, 9), (i - 3) * 0.033, -0.06, 0.066),
        look.trim,
      ]),
      [put(new THREE.BoxGeometry(0.25, 0.026, 0.016), 0, -0.06, 0.07), LEATHER],
      ...turned(sword({ long: 0.2, wide: 0.02, trim: look.trim }), 0.16, -0.02, 0.02),
    ],
    lit: [put(new THREE.OctahedronGeometry(0.014), 0, 0.085, 0.066)],
  }),
  // A chained war book and two message tubes.
  moonvale: (look) => ({
    size: 1,
    solid: [
      ...turned(
        [
          [new THREE.BoxGeometry(0.25, 0.32, 0.075), '#efe6cf'],
          ...[-1, 1].map((s) => [put(new THREE.BoxGeometry(0.27, 0.34, 0.014), 0, 0, s * 0.042), look.dark]),
          [put(rod(0.045, 0.045, 0.34, 14).scale(0.45, 1, 1), -0.132, 0, 0), look.dark],
          ...[-1, 1].flatMap((x) =>
            [-1, 1].map((y) => [put(new THREE.BoxGeometry(0.05, 0.05, 0.02), x * 0.112, y * 0.147, 0.045), look.trim]),
          ),
          ...[-0.08, 0.08].map((y) => [put(new THREE.BoxGeometry(0.03, 0.03, 0.1), 0.135, y, 0), look.trim]),
          [put(ring(0.058, 0.007, 26), 0, 0, 0.052), look.trim],
        ],
        -0.01,
        0.02,
        0.02,
        0,
        0,
        -0.3,
      ),
      ...[-1, 1].flatMap((s) =>
        turned(
          [
            [rod(0.026, 0.026, 0.3, 14), LEATHER],
            [put(new THREE.SphereGeometry(0.027, 12, 8), 0, 0.15, 0), look.trim],
            [put(new THREE.SphereGeometry(0.027, 12, 8), 0, -0.15, 0), look.trim],
          ],
          s * 0.19,
          -0.03,
          0,
          0,
          0,
          -s * 0.16,
        ),
      ),
    ],
    // a crescent on the cover
    lit: [put(new THREE.TorusGeometry(0.03, 0.0085, 6, 18, 4.2), -0.01, 0.02, 0.078, 0, 0, 0.8)],
  }),
};

let daggerGeo = null,
  edgeGeo = null;
const lights = {};
const shine = (el) => (lights[el] ??= glow(COLORS[el], 1.5));

export function createGear(chest, root, skin, name, look, color) {
  const make = WORN[name]?.(look),
    worn = make && new THREE.Group();
  if (worn) {
    inked(part(make.solid), skin, worn);
    worn.add(new THREE.Mesh(part(make.lit.map((g) => [g, '#ffffff'])), glow(color, 1.15)));
    worn.scale.setScalar(make.size);
    chest.add(worn);
  }
  daggerGeo ??= part(turned(sword({ long: 0.17, wide: 0.019, trim: '#c9a25a' }), 0, 0.05, 0));
  edgeGeo ??= part([[blade(0.2, 0.027, 0.012).rotateX(Math.PI).translate(0, 0.05, 0), '#ffffff']]);
  const blades = [0, 1, 2].map((i) => {
    const g = new THREE.Group(),
      lit = new THREE.Mesh(edgeGeo, shine('fire'));
    inked(daggerGeo, skin, g);
    g.add(lit);
    root.add(g);
    return { g, lit, k: 0, ring: 0, i };
  });
  let held = 0;
  return {
    update(m, time, dt, spread, side) {
      if (worn) {
        worn.position.set(0.015 + side * 0.02, 0.215 + Math.sin(time * 1.9) * 0.004, -0.2 - spread * 0.02);
        worn.rotation.set(0.06 + spread * 0.05, Math.PI, side * 0.1);
      }
      const n = m.runes.length;
      if (n > held) blades[n - 1].ring = 1;
      held = n;
      for (const c of blades) {
        c.ring = Math.max(0, c.ring - dt * 1.6);
        const on = c.i < n;
        c.k += ((on ? 1 : 0) - c.k) * (1 - Math.exp(-12 * dt));
        // Idle they trail behind the shoulder; lit, they come round to the front, point forward.
        const a = time * (0.7 + c.k * 1.5) + c.i * 2.094,
          r = 0.62 + c.k * 0.1;
        c.g.position.set(
          Math.sin(a) * r * (1 - c.k * 0.35) - c.k * 0.25,
          0.62 + c.i * 0.07 + Math.sin(time * 2 + c.i) * 0.04,
          Math.cos(a) * r * (1 - c.k * 0.35) - 0.28 + c.k * 0.5,
        );
        c.g.rotation.set(-c.k * 1.2, a * (1 - c.k), 0.2 + c.ring * 6);
        c.g.scale.setScalar(0.8 + c.k * 0.35 + c.ring * 0.4);
        c.g.visible = m.alive;
        c.lit.visible = on;
        if (on) c.lit.material = shine(m.runes[c.i]);
      }
    },
    reset() {
      held = 0;
      for (const c of blades) c.k = c.ring = 0;
    },
  };
}
