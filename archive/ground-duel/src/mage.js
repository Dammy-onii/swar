// Mage models, built from code and posed from the simulation each frame.
import * as THREE from 'three';
import { toon, glow, COLORS, HOT, RUNE_SHAPES, PLAYER_RING, FOE_RING } from './look.js';

export const LOOKS = {
  player: { robe: '#1f6f78', trim: '#f1c56b', cape: '#c8453b', skin: '#e9b48c', hat: 'brim' },
  cinder: { robe: '#8f2f22', trim: '#ffb052', cape: '#3a1c1c', skin: '#c98a62', hat: 'horns' },
  rime: { robe: '#a9cfe0', trim: '#ffffff', cape: '#3b6d96', skin: '#dfe6ee', hat: 'crown' },
  volt: { robe: '#4b3a86', trim: '#ffe066', cape: '#2a2350', skin: '#a9764f', hat: 'spikes' },
  noctis: { robe: '#23202c', trim: '#e9e3d0', cape: '#6d1230', skin: '#b9b4c4', hat: 'halo' },
};

const ink = new THREE.MeshBasicMaterial({ color: '#0c1118', side: THREE.BackSide });
ink.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.028;');
};
const lathe = (pts, seg = 16) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg);
const HORN = new THREE.ConeGeometry(0.07, 0.42, 7).translate(0, 0.21, 0);

const wardMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { color: { value: new THREE.Color('#9ff5ff') }, k: { value: 0 }, time: { value: 0 } },
  vertexShader: `varying vec3 n; varying vec3 v; varying vec3 p;
    void main(){ p=position; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }`,
  fragmentShader: `uniform vec3 color; uniform float k,time; varying vec3 n; varying vec3 v; varying vec3 p;
    void main(){ float rim=pow(1.-abs(dot(n,v)),2.2); float band=smoothstep(.86,1.,sin(p.y*9.-time*9.)); gl_FragColor=vec4(color*(rim*1.8+band*.35+.06)*k,1.); }`,
});

export function createMage(lookName, element, isPlayer) {
  const look = LOOKS[lookName];
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const flash = [];
  const add = (geo, color, parent = body, outline = true, extra) => {
    const mat = toon(color, extra);
    flash.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    parent.add(mesh);
    if (outline) mesh.add(new THREE.Mesh(geo, ink));
    return mesh;
  };

  const skirt = add(lathe([[0.66, 0.02], [0.6, 0.16], [0.45, 0.6], [0.31, 1], [0.27, 1.12]]), look.robe);
  add(lathe([[0.675, 0.01], [0.625, 0.15]]), look.trim, skirt, false, { side: THREE.DoubleSide });
  add(new THREE.CylinderGeometry(0.295, 0.32, 0.12, 16).translate(0, 1.05, 0), look.trim, body, false);
  add(lathe([[0.27, 1.08], [0.35, 1.3], [0.27, 1.48], [0.1, 1.56]]), look.robe);
  const mantle = add(lathe([[0.5, 1.26], [0.4, 1.42], [0.16, 1.6]]), look.cape, body, true, { side: THREE.DoubleSide });
  add(lathe([[0.515, 1.25], [0.475, 1.31]]), look.trim, mantle, false, { side: THREE.DoubleSide });

  const head = new THREE.Group();
  head.position.y = 1.78;
  body.add(head);
  add(new THREE.SphereGeometry(0.235, 18, 14), look.skin, head);
  const eyeGeo = new THREE.BoxGeometry(0.045, 0.085, 0.03);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, lookName === 'player' ? new THREE.MeshBasicMaterial({ color: '#14202b' }) : glow(HOT[element], 1.6));
    eye.position.set(s * 0.085, 0.01, 0.222);
    head.add(eye);
  }

  const shiny = glow(COLORS[element], 1.5);
  let halo = null;
  if (look.hat === 'brim') {
    const hat = new THREE.Group();
    hat.position.y = 0.12; hat.rotation.x = -0.12;
    head.add(hat);
    add(lathe([[0.02, 0.03], [0.3, 0.02], [0.58, -0.05], [0.56, -0.01], [0.3, 0.07], [0.02, 0.08]], 20), look.robe, hat);
    add(new THREE.CylinderGeometry(0.255, 0.27, 0.09, 16).translate(0, 0.1, 0), look.trim, hat, false);
    const cone = lathe([[0.26, 0.06], [0.2, 0.28], [0.12, 0.5], [0.05, 0.7], [0, 0.78]], 14);
    const p = cone.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - Math.max(0, p.getY(i) - 0.25) ** 2 * 1.1);
    cone.computeVertexNormals();
    add(cone, look.robe, hat);
  } else {
    // Everyone else wears a hood; what sits on it tells them apart.
    const hood = add(new THREE.SphereGeometry(0.29, 18, 14, 0, Math.PI * 2, 0, 1.75), look.cape, head, true, { side: THREE.DoubleSide });
    hood.rotation.x = -0.62; hood.position.set(0, 0.02, -0.03);
    if (look.hat === 'horns') for (const s of [-1, 1]) {
      const h = add(HORN, look.trim, head); h.position.set(s * 0.18, 0.2, 0); h.rotation.set(-0.35, 0, -s * 0.55);
    }
    if (look.hat === 'crown') for (let i = 0; i < 7; i++) {
      const a = (i - 3) * 0.42, c = new THREE.Mesh(new THREE.OctahedronGeometry(0.075).scale(0.8, i % 2 ? 2 : 3.1, 0.8), shiny);
      c.position.set(Math.sin(a) * 0.25, 0.3, Math.cos(a) * 0.17 - 0.06); c.rotation.z = -a * 0.35; head.add(c);
    }
    if (look.hat === 'spikes') for (let i = 0; i < 6; i++) {
      const h = add(HORN, look.trim, head); h.scale.setScalar(1.15 - i * 0.1); h.position.set(0, 0.24 - i * 0.065, 0.12 - i * 0.08); h.rotation.x = -0.15 - i * 0.38;
    }
    if (look.hat === 'halo') {
      halo = new THREE.Group();
      halo.position.set(0, 0.14, -0.28);
      halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 6, 40), shiny));
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2, s = new THREE.Mesh(new THREE.OctahedronGeometry(0.06).scale(0.6, 2, 0.6), shiny);
        s.position.set(Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0); s.rotation.z = a - Math.PI / 2; halo.add(s);
      }
      head.add(halo);
    }
  }

  const arm = (side) => {
    const g = new THREE.Group();
    g.position.set(side * 0.33, 1.42, 0);
    body.add(g);
    add(lathe([[0.17, -0.56], [0.12, -0.3], [0.085, 0.02], [0, 0.06]], 12), look.robe, g, true, { side: THREE.DoubleSide });
    add(new THREE.SphereGeometry(0.075, 10, 8).translate(0, -0.6, 0), look.skin, g);
    return g;
  };
  const left = arm(-1), right = arm(1);
  const staff = new THREE.Group();
  staff.position.set(0, -0.6, 0);
  right.add(staff);
  add(new THREE.CylinderGeometry(0.03, 0.04, 1.75, 7).translate(0, 0.25, 0), '#5a3b28', staff);
  for (let i = 0; i < 3; i++) {
    const prong = add(HORN, look.trim, staff, false);
    prong.position.y = 1.08; prong.scale.set(0.55, 0.75, 0.55); prong.rotation.order = 'YXZ'; prong.rotation.set(0.5, i * 2.094, 0);
  }
  const orbMat = glow(COLORS[element], 2.4);
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.125, 1), orbMat);
  orb.position.y = 1.32;
  staff.add(orb);

  const capeGeo = new THREE.PlaneGeometry(0.85, 1.25, 6, 7).translate(0, -0.625, 0);
  const rest = capeGeo.attributes.position.array.slice();
  const cape = add(capeGeo, look.cape, body, false, { side: THREE.DoubleSide });
  cape.position.set(0, 1.46, -0.2);

  const ringColor = isPlayer ? PLAYER_RING : FOE_RING;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.78, 0.87, 40).rotateX(-Math.PI / 2), glow(ringColor, 1.3, { transparent: true, opacity: 0.85, depthWrite: false }));
  ring.position.y = 0.04;
  const nose = new THREE.Mesh(new THREE.CircleGeometry(0.17, 3).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2), ring.material);
  nose.position.set(0, 0.04, 1.06);
  root.add(ring, nose);

  const ward = new THREE.Mesh(new THREE.SphereGeometry(1.35, 32, 20), wardMaterial());
  ward.position.y = 1; ward.visible = false;
  root.add(ward);
  const ice = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0).scale(0.85, 1.3, 0.85), toon('#9fe9ff', { transparent: true, opacity: 0.5, emissive: '#2d8fb5', emissiveIntensity: 0.5 }));
  ice.position.y = 0.95; ice.visible = false;
  root.add(ice);

  // Woven runes circle overhead: the tell for what is coming.
  const runes = [0, 1].map(() => {
    const m = new THREE.Mesh(RUNE_SHAPES.fire, glow('#fff'));
    m.visible = false; root.add(m); return m;
  });

  let lean = 0, tilt = 0, raise = 0, hit = 0, swing = 0, fall = 0, phase = Math.random() * 9;
  const tipLocal = new THREE.Vector3();
  return {
    root, element,
    hit() { hit = 1; },
    swing() { swing = 1; },
    tip() { return orb.getWorldPosition(tipLocal); },
    update(m, x, z, time, dt) {
      const k = 1 - Math.exp(-12 * dt);
      root.position.x = x; root.position.z = z;
      root.rotation.y = m.facing;
      const s = Math.sin(m.facing), c = Math.cos(m.facing);
      const forward = (m.vx * s + m.vz * c) / 6.4, side = (m.vx * c - m.vz * s) / 6.4;
      const dashing = m.dashT > 0;
      lean += ((dashing ? 0.55 : forward * 0.2) - lean) * k;
      tilt += (-side * 0.2 - tilt) * k;
      raise += ((m.casting ? 1 : 0) - raise) * k;
      hit = Math.max(0, hit - dt * 6); swing = Math.max(0, swing - dt * 4.5);
      phase += dt * (3 + Math.hypot(m.vx, m.vz) * 1.7);
      if (m.alive) fall = 0; else fall = Math.min(1, fall + dt * 1.6);

      const e = fall * fall;
      body.rotation.set(lean - hit * 0.22 - e * 1.45, 0, tilt);
      body.position.y = 0.06 + Math.sin(phase) * 0.035 + raise * 0.14 + (1 - e) * 0.02;
      body.scale.setScalar(1);
      skirt.scale.set(1 + Math.sin(phase) * 0.03, 1, 1 + Math.cos(phase) * 0.03);
      right.rotation.set(-0.35 - raise * 1.5 - Math.sin(swing * Math.PI) * 0.9, 0, 0.3);
      staff.rotation.x = 0.35 + raise * 0.9 + Math.sin(swing * Math.PI) * 0.75;
      left.rotation.set(-0.15 - raise * 1.7 + Math.sin(phase) * 0.08, 0, -0.18 - raise * 0.35);
      head.rotation.x = -lean * 0.6;
      if (halo) halo.rotation.z = time * 0.5;
      orb.rotation.y = time * 2;
      orb.scale.setScalar(1 + raise * 0.9 + swing * 0.4);

      const p = capeGeo.attributes.position, sweep = Math.max(0, forward) * 0.55 + (dashing ? 0.6 : 0);
      for (let i = 0; i < p.count; i++) {
        const d = -rest[i * 3 + 1] / 1.25;
        p.setXYZ(i, rest[i * 3] * (0.72 + d * 0.42), rest[i * 3 + 1] * (1 - sweep * 0.2),
          -0.04 - d * (0.26 + sweep) - Math.sin(phase * 0.9 - d * 3 + rest[i * 3] * 3) * 0.055 * d + Math.abs(rest[i * 3]) * 0.25);
      }
      p.needsUpdate = true;
      capeGeo.computeVertexNormals();

      for (const mat of flash) { mat.emissive.setRGB(hit, hit * 0.75, hit * 0.6); }
      ring.visible = nose.visible = m.alive;
      ward.visible = m.wardT > 0;
      if (ward.visible) { ward.material.uniforms.k.value = Math.min(1, m.wardT * 6); ward.material.uniforms.time.value = time; ward.scale.setScalar(1 + Math.sin(time * 14) * 0.015); }
      ice.visible = m.alive && m.rootT > 0;
      runes.forEach((r, i) => {
        r.visible = m.alive && i < m.runes.length;
        if (!r.visible) return;
        const el = m.runes[i], a = time * 2.4 + i * Math.PI;
        r.geometry = RUNE_SHAPES[el];
        r.material.color.set(COLORS[el]).multiplyScalar(1.7);
        r.position.set(Math.cos(a) * 0.55, 2.95 + Math.sin(time * 3 + i) * 0.06, Math.sin(a) * 0.55);
        r.rotation.y = -m.facing;
        r.scale.setScalar(1.25);
      });
    },
    dispose() { root.removeFromParent(); root.traverse((o) => { if (o.isMesh && o.material !== ink) o.material.dispose(); }); },
  };
}
