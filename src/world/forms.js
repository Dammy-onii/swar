// The shapes spells are made of. Fire comes as feathers, frost as crystals, storm as wires that shiver.
import * as THREE from 'three';
import { COLORS, TEAM, cel, glow, ink } from './look.js';

export const clock = { value: 0 };
const EL = { fire: 0, frost: 1, storm: 2 };
const colorOf = Object.fromEntries(Object.entries(COLORS).map(([k, v]) => [k, new THREE.Color(v)]));

// --- Seal: the sign a spell is written in before it is let go. One ring for every rune, each in its element's hand.
const sealGeo = new THREE.PlaneGeometry(2, 2);
export const createSeal = () =>
  new THREE.Mesh(
    sealGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        time: clock,
        k: { value: 0 }, // how much of it is written
        gone: { value: 0 }, // and then how far it has flown apart
        n: { value: 2 },
        el: { value: new THREE.Vector3() },
        c0: { value: new THREE.Color() },
        c1: { value: new THREE.Color() },
        c2: { value: new THREE.Color() },
      },
      vertexShader:
        'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float time,k,gone,n; uniform vec3 el,c0,c1,c2; varying vec2 p;
      float ln(float d,float w){ float f=fwidth(d); return smoothstep(w+f,w,abs(d)); }
      float motif(float e,float r,float a,float at){ float m=0.;
        if(e<.5){ float q=abs(fract(a*9./6.2832)-.5)*2.; m=ln(r-at-.085*pow(q,2.2),.009)+ln(r-at-.05*pow(q,2.2),.005); }
        else if(e<1.5){ float s=6.2832/12., b=mod(a,s)-s*.5; vec2 v=vec2(cos(b),sin(b))*r-vec2(at+.03,0.); m=ln(abs(v.x)*.55+abs(v.y)-.032,.007)+ln(b*r,.004)*step(at-.05,r)*step(r,at+.1); }
        else { float z=abs(fract(a*15./6.2832+time*.15)-.5)*2.; m=ln(r-at-.035-.03*(z*2.-1.),.008)+ln(r-at-.03-.028*sin(a*24.+time*17.),.005); }
        return m; }
      void main(){ float r=length(p), a=atan(p.y,p.x); if(r>1.) discard; vec3 c=vec3(0.); float s=0.;
        for(int i=0;i<3;i++){ float fi=float(i); if(fi>=n) break; float at=.84-fi*.25, way=mod(fi,2.)*2.-1., b=a+time*(.5+fi*.35)*way; float e=i==0?el.x:i==1?el.y:el.z; vec3 col=i==0?c0:i==1?c1:c2;
          float written=step(fract((a*way+3.1416)/6.2832),clamp(k*(n+.4)-fi*.8,0.,1.)*1.001); // two bands, and a row of spearheads pointing out
          float band=ln(r-at-.03,.006)+ln(r-at+.11,.004);
          float s8=6.2832/10., nb=(mod(b,s8)-s8*.5)*r, up=r-at+.1; float head=ln(abs(nb)*1.9+abs(up-.075)*.9-.05,.007)+ln(nb,.005)*step(.0,up)*step(up,.05);
          float m=(band+head+motif(e,r,b,at)*.5)*written; c+=col*m; s+=m; }
        float core=ln(r-.06,.01); s+=core; c+=vec3(1.)*core; s=clamp(s,0.,1.); if(s<.02) discard; gl_FragColor=vec4(mix(c/max(s,.6),vec3(1.1),.28*k),s*(1.-gone)); }`,
    }),
  );
export function writeSeal(mesh, runes, k, gone = 0) {
  const u = mesh.material.uniforms;
  u.gone.value = gone;
  u.k.value = k;
  u.n.value = runes.length;
  u.el.value.set(...[0, 1, 2].map((i) => EL[runes[i]] ?? 0));
  [u.c0, u.c1, u.c2].forEach((c, i) => c.value.copy(colorOf[runes[i]] ?? colorOf.fire));
}

// --- Orb: a skin of light seen mostly at its edge. Used for shock waves, the snow globe and the maelstrom's heart.
const orbGeo = new THREE.SphereGeometry(1, 36, 24);
export const createOrb = (color, { fill = 0.05, rim = 0.9, bands = 0 } = {}) => {
  const m = new THREE.Mesh(
    orbGeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        color: { value: new THREE.Color(color) },
        k: { value: 1 },
        time: clock,
        fill: { value: fill },
        rim: { value: rim },
        bands: { value: bands },
      },
      vertexShader:
        'varying vec3 n,v,q; void main(){ q=position; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
      fragmentShader: `uniform vec3 color; uniform float k,time,fill,rim,bands; varying vec3 n,v,q; void main(){ float f=1.-abs(dot(n,v)), e=smoothstep(.55,.97,f);
        float a=atan(q.z,q.x), w=bands>0.?smoothstep(.86,.97,sin(a*bands+q.y*7.+time*3.)):0.; w*=smoothstep(1.,.2,abs(q.y));
        gl_FragColor=vec4(mix(color,vec3(1.1),e*.55+w*.5),(fill+e*rim+w*.4)*k*(gl_FrontFacing?1.:.5)); }`,
    }),
  );
  m.renderOrder = 4;
  return m;
};

// --- Spiral: what the maelstrom drags down with it.
export const createSpiral = (color) =>
  new THREE.Mesh(
    new THREE.RingGeometry(0.16, 1, 64, 8).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { color: { value: new THREE.Color(color) }, time: clock },
      vertexShader:
        'varying vec3 p; void main(){ p=position; p.y-=.22*pow(1.-length(position.xz),2.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
      fragmentShader: `uniform vec3 color; uniform float time; varying vec3 p; void main(){ float r=length(p.xz), a=atan(p.z,p.x); float s=sin(a*5.+log(r)*9.+time*7.), t=sin(a*11.-log(r)*14.+time*11.);
        float l=smoothstep(.45,.9,s)+smoothstep(.8,.97,t)*.7; vec3 c=mix(vec3(.05,.02,.09),color,clamp(l,0.,1.)); c=mix(c,vec3(1.1),smoothstep(.3,.17,r)); gl_FragColor=vec4(c,(.5+l*.45)*smoothstep(1.,.8,r)); }`,
    }),
  );

// --- Strings: a braid wound round the beam, humming.
const cordGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 150, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
export const createBraid = (color, count = 4) => {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(
      cordGeo,
      new THREE.ShaderMaterial({
        transparent: true,
        uniforms: {
          color: { value: new THREE.Color(color).lerp(new THREE.Color('#fff'), i % 2 ? 0.75 : 0.2) },
          time: clock,
          turn: { value: (i / count) * Math.PI * 2 },
        },
        // x and y are in beam widths, z runs along it
        vertexShader: `uniform float time,turn; void main(){ float d=position.z*170., w=smoothstep(0.,9.,d)*(1.65+.35*sin(d*.11-time*9.)), a=turn+d*.24-time*13.+.22*sin(d*1.7+time*60.);
          vec3 p=vec3(position.xy*.11+vec2(cos(a),sin(a))*w,position.z); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
        fragmentShader: 'uniform vec3 color; void main(){ gl_FragColor=vec4(color,1.); }',
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 6;
    g.add(m);
  }
  return g;
};

// --- Crystals
export const crystalGeo = new THREE.OctahedronGeometry(1).scale(0.17, 1, 0.17).translate(0, 0.72, 0);
export const crystalMat = cel('#9fdcff', { emissive: '#1f7fc0', emissiveIntensity: 0.7 });
export const crystal = () => {
  const m = new THREE.Mesh(crystalGeo, crystalMat);
  m.add(new THREE.Mesh(crystalGeo, ink));
  return m;
};

// --- Ember moth: a firefly with paper wings
const wingGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0.05);
  s.quadraticCurveTo(0.3, 0.42, 0.62, 0.34);
  s.quadraticCurveTo(0.6, 0.06, 0.34, -0.02);
  s.quadraticCurveTo(0.46, -0.24, 0.24, -0.3);
  s.quadraticCurveTo(0.06, -0.2, 0, -0.05);
  return new THREE.ShapeGeometry(s, 6).rotateX(-Math.PI / 2);
})();
const mothMat = TEAM.map((t) => glow(t.glow, 1.15, { side: THREE.DoubleSide, transparent: true, opacity: 0.92 })),
  mothCore = glow('#fff6d8', 1.25),
  bodyGeo = new THREE.OctahedronGeometry(0.13).scale(0.6, 0.6, 2.1);
export const createMoth = (team) => {
  const g = new THREE.Group(),
    wings = [1, -1].map((s) => {
      const w = new THREE.Mesh(wingGeo, mothMat[team]);
      w.scale.x = s;
      g.add(w);
      return { w, s };
    });
  g.add(new THREE.Mesh(bodyGeo, mothCore));
  g.userData.flap = (t) => {
    for (const { w, s } of wings) w.rotation.z = s * (0.25 + Math.sin(t) * 0.85);
  };
  return g;
};

// --- Cracks in the ground under a heavy blow
const crackGeo = new THREE.PlaneGeometry(2, 2, 16, 16).rotateX(-Math.PI / 2);
// `lift(x, z)` says how high the land stands there, so the cracks lie along it.
export const createCracks = (color, lift) => {
  const geo = crackGeo.clone(),
    at = geo.attributes.position;
  for (let i = 0; i < at.count; i++) at.setY(i, lift(at.getX(i), at.getZ(i)));
  return new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      uniforms: { color: { value: new THREE.Color(color) }, k: { value: 0 }, seed: { value: Math.random() * 99 } },
      vertexShader:
        'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 color; uniform float k,seed; varying vec2 p; float h(float x){ return fract(sin(x*91.7+seed)*437.5); }
        void main(){ float r=length(p), a=atan(p.y,p.x)+sin(r*9.+seed)*.16+sin(r*23.)*.05, s=a/6.2832*13., i=floor(s), f=fract(s)-.5-(h(i)-.5)*.5; float len=.45+h(i+7.)*.5;
        float w=(.1*(1.-r/len)+.012); float c=step(r,len)*smoothstep(w,w*.6,abs(f)*r*.5*2.); float hot=smoothstep(.5,0.,k); gl_FragColor=vec4(mix(vec3(.05,.04,.035),color*1.2,hot),c*(1.-smoothstep(.6,1.,k))); }`,
    }),
  );
};
