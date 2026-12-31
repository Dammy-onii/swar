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
  },
  vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float dark,flash,rush,hurt,time,aspect; uniform vec3 tint; varying vec2 u;
    float h(float p){return fract(sin(p*127.1)*43758.5);}
    void main(){ vec3 c=pow(clamp(texture2D(tDiffuse,u).rgb,0.,1.),vec3(1./2.2)); vec2 p=(u-.5)*vec2(aspect,1.); float r=length(p)/length(vec2(aspect,1.)*.5);
      float l=dot(c,vec3(.3,.59,.11)); float sat=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
      float bright=max(smoothstep(.93,1.,l),smoothstep(.55,.8,sat)); c=mix(c,c*mix(vec3(.24),tint*.35+.12,.5),dark*(1.-bright));
      float a=atan(p.y,p.x)*26.; float cell=floor(a),n=h(cell+floor(time*16.)*13.); float line=step(.72,n)*smoothstep(.5,.12,abs(fract(a)-.5))*smoothstep(.45+n*.2,1.05,r); c=mix(c,vec3(.95,.96,.88),line*rush*.75);
      c=mix(c,vec3(.75,.05,.12),hurt*smoothstep(.55,1.15,r)*.7); c*=1.-.22*smoothstep(.6,1.15,r);
      c=mix(c,mix(tint,vec3(1.),1.-r*.75),flash); gl_FragColor=vec4(c,1.); }`,
};
