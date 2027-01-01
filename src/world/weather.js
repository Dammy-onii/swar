// What the air carries: petals, leaves, snow, embers or dust. A fixed box of specks that travels with the camera.
import * as THREE from 'three';
const MOST = 420,
  BOX = 38,
  KINDS = { petal: 1, leaf: 3, snow: 4, ember: 2, dust: 0 };
export function createWeather(scene) {
  const g = new THREE.BufferGeometry(),
    at = new Float32Array(MOST * 3),
    kind = new Float32Array(MOST);
  for (let i = 0; i < MOST; i++) {
    at.set([Math.random() * BOX, Math.random() * BOX, Math.random() * BOX], i * 3);
    kind[i] = Math.random();
  }
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  g.setAttribute('kind', new THREE.BufferAttribute(kind, 1));
  const u = {
    time: { value: 0 },
    eye: { value: new THREE.Vector3() },
    moved: { value: new THREE.Vector3() },
    size: { value: 0.1 },
    scale: { value: 1 },
    shape: { value: 0 },
    one: { value: new THREE.Color() },
    two: { value: new THREE.Color() },
  };
  const mesh = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: u,
      vertexShader: `attribute float kind; uniform float time,size,scale; uniform vec3 eye,moved; varying float k,fade; void main(){ k=kind;
      vec3 p=position+moved*(.75+kind*.5)+vec3(sin(time*.9+kind*40.),0.,cos(time*.7+kind*61.))*.7; p=mod(p-eye,${BOX}.)-${BOX / 2}.; vec4 m=viewMatrix*vec4(p+eye,1.);
      fade=(1.-smoothstep(${BOX / 2 - 6}.,${BOX / 2}.,length(p)))*smoothstep(.8,2.4,-m.z); gl_Position=projectionMatrix*m; gl_PointSize=size*(.7+kind*.7)*scale/max(.5,-m.z)*2.; }`,
      fragmentShader: `uniform float time,shape; uniform vec3 one,two; varying float k,fade; void main(){
      vec2 q=gl_PointCoord*2.-1.; float edge=length(q), shine=1.;
      if(shape==1. || shape==3.){
        float turn=time*(.7+k*1.8)+k*30.;
        q=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*q;
        q.y*=1.25+1.6*abs(sin(time*1.7+k*20.));
        edge=length(q*vec2(.9,1.))+.22*abs(q.x*q.y);
        shine=1.+.16*(1.-smoothstep(.015,.09,abs(q.y)))*(1.-smoothstep(.4,.9,abs(q.x)));
      } else if(shape==4.){
        float hex=max(abs(q.x)*.866+abs(q.y)*.5,abs(q.y));
        edge=mix(length(q),hex*1.08,.6);
        shine=1.+.12*sin(time*2.+k*35.);
      }
      float a=(1.-smoothstep(.7,1.,edge))*fade;
      if(a<.02) discard;
      float flick=shape==2. ? .6+.6*sin(time*9.+k*50.) : 1.;
      gl_FragColor=vec4(mix(one,two,step(.5,k))*max(.3,flick)*shine,a); }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.visible = false;
  scene.add(mesh);
  let air = null;
  return {
    set(a) {
      air = a;
      mesh.visible = !!a;
      if (!a) return;
      g.setDrawRange(0, Math.min(MOST, a.n));
      u.size.value = a.size;
      u.shape.value = KINDS[a.kind];
      u.one.value.set(a.colors[0]);
      u.two.value.set(a.colors[1]);
    },
    update(time, dt, camera, wx, wz, height) {
      if (!air) return;
      mesh.visible = camera.position.y < 40;
      u.time.value = time;
      u.eye.value.copy(camera.position);
      u.scale.value = height / 2 / Math.tan((camera.fov * Math.PI) / 360);
      u.moved.value.x += wx * 3 * dt;
      u.moved.value.y -= air.fall * dt;
      u.moved.value.z += wz * 3 * dt;
    },
  };
}
