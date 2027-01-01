// The player's own shadow: her outline as the sun sees her, drawn small and laid over the ground and the grass.
import * as THREE from 'three';
import { by } from './detail.js';

const LAYER = 3, // what casts is drawn on this layer as well as its own
  SIDE = 2.6, // metres to each side of her that the picture covers
  SUN = new THREE.Vector3(-0.5, 1, 0.25).normalize();

// For any shader that has a point in the world to ask about.
export const shadowed = {
  outline: { value: null },
  sunlit: { value: new THREE.Matrix4() },
  dusk: { value: 0 },
};
export const SHADOWED = `uniform sampler2D outline; uniform mat4 sunlit; uniform float dusk;
  float shadowAt(vec3 p){ if(dusk<.01) return 1.; vec2 s=(sunlit*vec4(p,1.)).xy*.5+.5; if(s.x<0.||s.y<0.||s.x>1.||s.y>1.) return 1.;
    float a=texture2D(outline,s).r+texture2D(outline,s+vec2(.006,.002)).r+texture2D(outline,s+vec2(-.002,.006)).r+texture2D(outline,s-vec2(.005,.005)).r; return 1.-dusk*smoothstep(.1,.9,a*.25); }\n`;

export function createShadow(renderer, scene) {
  const picture = new THREE.WebGLRenderTarget(256, 256, { depthBuffer: false }),
    flat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, fog: false, depthTest: false }),
    sun = new THREE.OrthographicCamera(-SIDE, SIDE, SIDE, -SIDE, 0.1, 20),
    was = new THREE.Color();
  let turn = 0;
  sun.layers.set(LAYER);
  shadowed.outline.value = picture.texture;
  return {
    // Everything solid about a figure casts; its outline and its lights do not.
    casts(figure) {
      figure.traverse((o) => {
        if (o.isMesh && o.material.side !== THREE.BackSide && !o.material.transparent) o.layers.enable(LAYER);
      });
    },
    draw(figure, x, y, z, height) {
      const near = Math.max(0, 1 - height / 30);
      shadowed.dusk.value = near * 0.68;
      if (!near || !figure.visible) return;
      if (turn++ % by([2, 2, 3, 4])) return; // the outline may be a frame old: nobody can tell
      this.casts(figure);
      sun.position.set(x, y, z).addScaledVector(SUN, 10);
      sun.lookAt(x, y, z);
      sun.updateMatrixWorld();
      shadowed.sunlit.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse);
      const { background, overrideMaterial, matrixWorldAutoUpdate } = scene,
        alpha = renderer.getClearAlpha(),
        target = renderer.getRenderTarget();
      renderer.getClearColor(was);
      renderer.setClearColor('#000000', 1);
      scene.background = null;
      scene.overrideMaterial = flat;
      scene.matrixWorldAutoUpdate = false;
      renderer.setRenderTarget(picture);
      renderer.clear();
      renderer.render(scene, sun);
      renderer.setRenderTarget(target);
      renderer.setClearColor(was, alpha);
      Object.assign(scene, { background, overrideMaterial, matrixWorldAutoUpdate });
    },
  };
}
