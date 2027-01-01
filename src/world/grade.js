// Final picture: the sky darkens for a beam, flashes white-hot, and streaks at speed.
import * as THREE from 'three';
export const Grade = {
  uniforms: {
    tDiffuse: { value: null },
    dark: { value: 0 },
    flash: { value: 0 },
    rush: { value: 0 },
    hurt: { value: 0 },
    time: { value: 0 },
    aspect: { value: 1 },
    tint: { value: new THREE.Color('#ff1fc4') },
    bloom: { value: null },
    shine: { value: 1 },
  },
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse, bloom; uniform float shine; uniform float dark,flash,rush,hurt,time,aspect; uniform vec3 tint; varying vec2 u;
    float h(float p){return fract(sin(p*127.1)*43758.5);}
    void main(){ vec3 c=pow(clamp(texture2D(tDiffuse,u).rgb,0.,1.),vec3(1./2.2)); vec2 p=(u-.5)*vec2(aspect,1.); float r=length(p)/length(vec2(aspect,1.)*.5);
      float l=dot(c,vec3(.3,.59,.11)); float sat=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
      c=mix(c,mix(vec3(l)*vec3(1.02,1.,.98),c,.9),1.-smoothstep(.42,.66,sat)); // the land is kept quiet, so that magic is the brightest thing in it
      vec3 halo=texture2D(bloom,u).rgb*shine; c=1.-(1.-c)*(1.-min(vec3(.9),halo)); // light spills out of whatever shines
      c=mix(c,c*c*(3.-2.*c),.22); c*=mix(vec3(.93,.95,1.03),vec3(1.05,1.,.93),smoothstep(.15,.75,l)); c.g-=.02*(1.-smoothstep(.3,.6,sat))*smoothstep(.0,.3,c.g-max(c.r,c.b)+.1);
      float bright=max(smoothstep(.93,1.,l),smoothstep(.55,.8,sat)); c=mix(c,c*mix(vec3(.24),tint*.35+.12,.5),dark*(1.-bright));
      float a=atan(p.y,p.x)*26.; float cell=floor(a),n=h(cell+floor(time*16.)*13.); float line=step(.72,n)*smoothstep(.5,.12,abs(fract(a)-.5))*smoothstep(.45+n*.2,1.05,r); c=mix(c,vec3(.95,.96,.88),line*rush*.75);
      c=mix(c,vec3(.75,.05,.12),hurt*smoothstep(.55,1.15,r)*.7); c*=1.-.22*smoothstep(.6,1.15,r);
      c=mix(c,mix(tint,vec3(1.),1.-r*.75),flash); gl_FragColor=vec4(c,1.); }`,
};

// The glow round bright magic: what shines is picked out at a quarter of the size, spread, and given to the picture above.
export function createBloom() {
  const target = () => new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }),
    a = target(),
    b = target(),
    wide = target(),
    spare = target(),
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)),
    eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    vertexShader = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
  quad.frustumCulled = false;
  const pick = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { from: { value: null }, px: { value: new THREE.Vector2() } },
    vertexShader,
    fragmentShader: `uniform sampler2D from; uniform vec2 px; varying vec2 u;
      vec3 lit(vec2 o){ vec3 c=pow(clamp(texture2D(from,u+o*px).rgb,0.,1.),vec3(1./2.2)); float top=max(c.r,max(c.g,c.b)), sat=top-min(c.r,min(c.g,c.b));
        return c*max(smoothstep(.76,.95,sat)*smoothstep(.8,.95,top),smoothstep(.955,1.,min(c.r,min(c.g,c.b)))*.55); }
      void main(){ gl_FragColor=vec4((lit(vec2(-1.))+lit(vec2(1.))+lit(vec2(-1.,1.))+lit(vec2(1.,-1.)))*.25,1.); }`,
  });
  const spread = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { from: { value: null }, way: { value: new THREE.Vector2() } },
    vertexShader,
    fragmentShader: `uniform sampler2D from; uniform vec2 way; varying vec2 u;
      void main(){ vec3 c=texture2D(from,u).rgb*.227; c+=(texture2D(from,u+way*1.385).rgb+texture2D(from,u-way*1.385).rgb)*.316; c+=(texture2D(from,u+way*3.231).rgb+texture2D(from,u-way*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }`,
  });
  const join = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { one: { value: a.texture }, two: { value: wide.texture } },
    vertexShader,
    fragmentShader:
      'uniform sampler2D one, two; varying vec2 u; void main(){ gl_FragColor=vec4(texture2D(one,u).rgb*.6+texture2D(two,u).rgb*.95,1.); }',
  });
  const go = (gl, mat, to) => {
    quad.material = mat;
    gl.setRenderTarget(to);
    gl.render(quad, eye);
  };
  const blur = (gl, from, mid, to) => {
    spread.uniforms.from.value = from.texture;
    spread.uniforms.way.value.set(1 / from.width, 0);
    go(gl, spread, mid);
    spread.uniforms.from.value = mid.texture;
    spread.uniforms.way.value.set(0, 1 / mid.height);
    go(gl, spread, to);
  };
  const out = target();
  return {
    enabled: true,
    needsSwap: false,
    clear: false,
    renderToScreen: false,
    texture: out.texture,
    setSize(w, h) {
      const at = (k) => [Math.max(1, Math.ceil(w / k)), Math.max(1, Math.ceil(h / k))];
      for (const t of [a, b, out]) t.setSize(...at(4));
      for (const t of [wide, spare]) t.setSize(...at(12));
      pick.uniforms.px.value.set(1 / w, 1 / h);
    },
    render(gl, write, read) {
      pick.uniforms.from.value = read.texture;
      go(gl, pick, a);
      blur(gl, a, b, a);
      blur(gl, a, spare, wide);
      blur(gl, wide, spare, wide);
      go(gl, join, out);
    },
    dispose() {},
  };
}
