// Shells on their way in: a red ring where each will land that closes as it comes, and the shell itself dropping out of the smoke.
import * as THREE from 'three';
import { BARRAGE } from '../rules/sim.js';
import { groundAt } from '../rules/terrain.js';

const MOST = 6,
  Y = new THREE.Vector3(0, 1, 0),
  up = new THREE.Vector3();
export function createBarrage(scene) {
  const line = (inner) => new THREE.RingGeometry(inner, 1, 56).rotateX(-Math.PI / 2),
    wide = line(0.955),
    thin = line(0.93),
    shell = new THREE.IcosahedronGeometry(0.55, 1).scale(1, 7, 1);
  const red = new THREE.MeshBasicMaterial({
      color: '#ff4326',
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
    hot = new THREE.MeshBasicMaterial({ color: '#ffd9a0', fog: false });
  const marks = Array.from({ length: MOST }, () => {
    const g = new THREE.Group(),
      edge = new THREE.Mesh(wide, red),
      upright = new THREE.Mesh(wide, red),
      closing = new THREE.Mesh(thin, red),
      ball = new THREE.Mesh(shell, hot);
    g.add(edge, upright, closing, ball);
    g.visible = false;
    scene.add(g);
    return { g, edge, upright, closing, ball };
  });
  return {
    update(w, camera) {
      marks.forEach((m, i) => {
        const s = w.barrage?.shells[i];
        m.g.visible = !!s;
        if (!s) return;
        const k = Math.max(0, s.t / BARRAGE.warn);
        m.g.position.set(s.x, s.y + (s.ground ? 0.5 : 0), s.z);
        // lie along the slope
        up.set(0, 1, 0);
        if (s.ground)
          up.set(groundAt(s.x - 3, s.z) - groundAt(s.x + 3, s.z), 6, groundAt(s.x, s.z - 3) - groundAt(s.x, s.z + 3));
        m.edge.quaternion.setFromUnitVectors(Y, up.normalize());
        m.closing.quaternion.copy(m.edge.quaternion);
        m.edge.scale.setScalar(s.r);
        m.closing.scale.setScalar(Math.max(0.01, s.r * k));
        // in the air a second ring stands up and faces you, so the spot reads from any side
        m.upright.visible = !s.ground;
        m.upright.scale.setScalar(s.r);
        m.upright.rotation.set(Math.PI / 2, Math.atan2(camera.x - s.x, camera.z - s.z), 0, 'YXZ');
        m.ball.position.y = k * 130;
        m.ball.visible = k < 0.75;
      });
    },
  };
}
