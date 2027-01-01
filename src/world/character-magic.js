// How the selectable fighters' own spells look.
import * as THREE from 'three';
import { glow } from './look.js';
import { clock } from './forms.js';

const rand = (a, b) => a + Math.random() * (b - a);
const TINT = {
  Windstep: '#b9f5d6',
  'Bullet Storm': '#ffcf8a',
  'Gale Break': '#d8f4e2',
  'Bloom Restoration': '#8ff0b4',
  Moonfall: '#cfe2ff',
  'Moonlight Blink': '#b9d2ff',
};
// Streaks of wind, or leaves, or splinters of light: one drawn shape, many places.
const MOST = 40;
const sliver = new THREE.OctahedronGeometry(1);
const columnMat = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { k: { value: 0 }, time: clock },
    vertexShader:
      'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float k,time; varying vec2 u;
      void main(){ float rays=.55+.45*sin(u.x*44.+sin(u.y*7.-time*9.)*1.4); float a=(.25+.75*rays)*smoothstep(1.,.35,u.y)*smoothstep(0.,.04,u.y);
      gl_FragColor=vec4(mix(vec3(.62,.78,1.),vec3(1.15),rays*.7),a*k); }`,
  });

export function createCharacterMagicFX(scene) {
  const active = [];
  const dummy = new THREE.Object3D();
  const veils = new Map(); // by mage id: mist that goes where they go
  const puff = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'),
      f = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    f.addColorStop(0, '#ffffffb0');
    f.addColorStop(0.5, '#ffffff55');
    f.addColorStop(1, '#ffffff00');
    g.fillStyle = f;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();

  // Slivers thrown out from a point. `way(i)` says where each starts and which way it goes.
  const burst = (at, color, n, life, size, way) => {
    const mat = glow(color, 1.25);
    mat.transparent = true;
    const mesh = new THREE.InstancedMesh(sliver, mat, Math.min(MOST, n));
    mesh.frustumCulled = false;
    mesh.position.set(at.x, at.y, at.z);
    scene.add(mesh);
    const bits = Array.from({ length: mesh.count }, (_, i) => way(i));
    active.push({
      life,
      t: 0,
      tick(k) {
        bits.forEach(({ from, to, thin = 1 }, i) => {
          const go = 1 - (1 - k) ** 2.4;
          dummy.position.set(from[0] + to[0] * go, from[1] + to[1] * go, from[2] + to[2] * go);
          dummy.up.set(0, 1, 0.01);
          dummy.lookAt(from[0] + to[0] * 2, from[1] + to[1] * 2, from[2] + to[2] * 2);
          dummy.scale.set(size * 0.16 * thin, size * 0.16 * thin, size).multiplyScalar(1 - k);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
        mat.opacity = Math.min(1, (1 - k) * 2);
      },
      end() {
        mesh.removeFromParent();
        mesh.dispose();
        mat.dispose();
      },
    });
  };

  const column = (at, life) => {
    const mat = columnMat(),
      g = new THREE.Group();
    for (const [r0, r1] of [
      [1.2, 1.7],
      [2.8, 3.4],
    ]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, 90, 30, 1, true).translate(0, 43, 0), mat);
      m.frustumCulled = false;
      m.renderOrder = 5;
      g.add(m);
    }
    scene.add(g);
    active.push({
      life,
      t: 0,
      tick(k) {
        // `at` may be a living rival: the light keeps on them until it lands
        if (k < 0.55) g.position.set(at.x, at.y, at.z);
        const thin = k < 0.5 ? 0.12 + k * 0.3 : 1 - (k - 0.5) * 0.9;
        g.scale.set(thin, 1, thin);
        mat.uniforms.k.value = k < 0.5 ? 0.25 + k * 0.7 : (1 - k) * 2;
      },
      end() {
        g.removeFromParent();
        g.children.forEach((m) => m.geometry.dispose());
        mat.dispose();
      },
    });
  };

  const veil = (id, follow) => {
    unveil(id);
    const g = new THREE.Group(),
      mat = new THREE.SpriteMaterial({ map: puff, color: '#d5e8df', transparent: true, depthWrite: false, opacity: 0 }),
      puffs = Array.from({ length: 16 }, (_, i) => {
        const s = new THREE.Sprite(mat);
        s.userData = { a: i * 2.4, r: rand(0.5, 1.5), y: rand(-1.1, 1.2), v: rand(0.5, 1.3) * (i % 2 ? 1 : -1) };
        s.scale.setScalar(rand(1.5, 2.6));
        g.add(s);
        return s;
      });
    scene.add(g);
    veils.set(id, { g, mat, puffs, follow, t: 0, out: 4 });
  };
  const unveil = (id) => {
    const v = veils.get(id);
    if (v) v.out = Math.min(v.out, v.t + 0.25);
  };

  return {
    unveil,
    // `follow` is where the caster is now, kept up to date by whoever draws them.
    play(e, follow = e) {
      const color = TINT[e.spell],
        len = (x, y, z) => Math.hypot(x, y, z) || 1;
      if (e.spell === 'Mist Veil') veil(e.id, follow);
      else if (e.spell === 'Windstep')
        burst(e, color, 26, 0.5, 2.4, () => {
          const a = rand(0, 6.28),
            r = rand(0.4, 1.5),
            from = [Math.cos(a) * r, rand(-1, 1), Math.sin(a) * r];
          return { from, to: from.map((v) => v * rand(1, 3)), thin: 0.45 };
        });
      else if (e.spell === 'Bullet Storm')
        burst(e, color, 30, 0.7, 1.1, (i) => {
          // cartridges of light flying in to circle the barrel
          const a = i * 0.7,
            r = 1.2 + (i % 3) * 0.5;
          return {
            from: [Math.cos(a) * r, -1 + i / 15, Math.sin(a) * r],
            to: [-Math.sin(a) * 2, 0.8, Math.cos(a) * 2],
            thin: 0.8,
          };
        });
      else if (e.spell === 'Gale Break')
        burst(e, color, 40, 0.6, 4.6, (i) => {
          const a = i * 2.4,
            y = 1 - (i / 40) * 2,
            r = Math.sqrt(1 - y * y),
            d = [Math.cos(a) * r, y * 0.7, Math.sin(a) * r];
          return { from: d.map((v) => v * 1.5), to: d.map((v) => v * rand(11, 16)), thin: 0.35 };
        });
      else if (e.spell === 'Bloom Restoration')
        burst(e, color, 26, 1.1, 0.3, (i) => {
          const a = i * 2.4;
          return {
            from: [Math.cos(a) * rand(0.5, 1), rand(-1.1, 0.2), Math.sin(a) * rand(0.5, 1)],
            to: [-Math.sin(a) * 0.6, rand(1.2, 2.6), Math.cos(a) * 0.6],
            thin: 2.2,
          };
        });
      else if (e.spell === 'Moonfall') column(e.at ?? e, 1.2);
      else if (e.spell === 'Moonlight Blink') {
        const d = [e.x - e.from.x, e.y - e.from.y, e.z - e.from.z],
          l = len(...d);
        // a line of splinters from where they were to where they are
        burst(e.from, color, 34, 0.45, 0.8, (i) => {
          const k = 0.12 + (i / 34) * 0.88; // none right in front of the camera
          return {
            from: d.map((v) => v * k + rand(-0.5, 0.5)),
            to: d.map((v) => (v / l) * 2.2 + rand(-0.5, 0.5)),
            thin: 0.4,
          };
        });
      }
    },
    update(dt) {
      for (let i = active.length - 1; i >= 0; i--) {
        const f = active[i];
        f.t += dt;
        const k = f.t / f.life;
        if (k < 1) f.tick(k);
        else {
          f.end();
          active.splice(i, 1);
        }
      }
      for (const [id, v] of veils) {
        v.t += dt;
        if (v.t >= v.out) {
          v.g.removeFromParent();
          v.mat.dispose();
          veils.delete(id);
          continue;
        }
        v.g.position.set(v.follow.x, v.follow.y, v.follow.z);
        v.mat.opacity = 0.5 * Math.min(1, v.t * 4, (v.out - v.t) * 4);
        for (const s of v.puffs) {
          const u = s.userData,
            a = u.a + v.t * u.v;
          s.position.set(Math.cos(a) * u.r, u.y + Math.sin(a * 1.3) * 0.2, Math.sin(a) * u.r);
        }
      }
    },
    reset() {
      for (const f of active) f.end();
      active.length = 0;
      for (const v of veils.values()) {
        v.g.removeFromParent();
        v.mat.dispose();
      }
      veils.clear();
    },
  };
}
