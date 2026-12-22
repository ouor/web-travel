import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
/** HDR 렌더 → 반해상도 SSAO → 블룸 → 톤매핑/색보정 */
export class Post {
  constructor(renderer, camera) {
    this.r = renderer; this.cam = camera; const o = { type: THREE.HalfFloatType, samples: 4 }; this.main = new THREE.WebGLRenderTarget(4, 4, o); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.aoRT = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.comp = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.ao = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tD: { value: null }, iP: { value: camera.projectionMatrixInverse }, P: { value: camera.projectionMatrix }, px: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: `varying vec2 vUv;uniform sampler2D tD;uniform mat4 iP,P;uniform vec2 px;
vec3 vp(vec2 u){u=(floor(u/px+.02)+.5)*px;vec4 p=iP*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.);return p.xyz/p.w;}
void main(){vec3 p=vp(vUv);if(-p.z>70.){gl_FragColor=vec4(1.);return;}vec3 r=vp(vUv+vec2(px.x,0.))-p,l=p-vp(vUv-vec2(px.x,0.)),u=vp(vUv+vec2(0.,px.y))-p,d=p-vp(vUv-vec2(0.,px.y));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
float a0=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,occ=0.;float R=.65;float sr=min(R*P[1][1]/-p.z*.5,.22);
for(int i=0;i<12;i++){float k=(float(i)+.5)/12.;float a=a0+float(i)*2.4;vec2 o=vec2(cos(a),sin(a))*sr*k*vec2(P[0][0]/P[1][1],1.);vec3 v=vp(vUv+o)-p;float L=length(v);occ+=max(0.,dot(v/L,n)-.12)*smoothstep(R*1.6,R*.3,L);}
float ao=1.-occ/12.*2.1;gl_FragColor=vec4(mix(clamp(ao,0.,1.),1.,smoothstep(35.,70.,-p.z)));}` });
    this.mix = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tC: { value: null }, tA: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(0.1, 1500) } }, vertexShader: VS, fragmentShader: `varying vec2 vUv;uniform sampler2D tC,tA,tD;uniform vec2 px,nf;float z(vec2 u){float d=texture2D(tD,u).r;return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}
void main(){float c=z(vUv),s=0.,w=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 u=vUv+vec2(x,y)*px;float k=exp(-abs(z(u)-c)*9./(1.+c*.12));s+=texture2D(tA,u).r*k;w+=k;}float a=s/max(w,1e-4);vec4 t=texture2D(tC,vUv);if(any(isnan(t.rgb)))t.rgb=vec3(0.);gl_FragColor=vec4(min(t.rgb*mix(vec3(.10,.12,.2),vec3(1.),a),vec3(24.)),1.);}` });
    this.fin = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, ex: { value: 1 }, time: { value: 0 }, warm: { value: 0 } }, vertexShader: VS, fragmentShader: `varying vec2 vUv;uniform sampler2D t;uniform float ex,time,warm;
vec3 neutral(vec3 c){float s=.76,d=.15;float p=max(c.r,max(c.g,c.b));if(p<s)return c;float q=1.-s;float np=1.-q*q/(p+q-s);c*=np/p;float g=1.-1./(d*(p-np)+1.);return mix(c,vec3(np),g);}
void main(){vec3 c=texture2D(t,vUv).rgb*ex;c=neutral(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,.98);c=mix(c*vec3(.95,.985,1.06),c*vec3(1.035,1.,.965),smoothstep(.12,.75,l));c=max(c,0.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c=mix(c,c*c*(3.-2.*c),.1);vec2 q=vUv-.5;c*=1.-dot(q,q)*.42;c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5)-.5)/160.;gl_FragColor=vec4(c,1.);}` });
    this.q = new FullScreenQuad(); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.65, 0.92); this.useAO = true;
  }
  size(w, h) { this.main.setSize(w, h); this.comp.setSize(w, h); this.aoRT.setSize(w >> 1, h >> 1); this.bloom.setSize(w >> 1, h >> 1); this.ao.uniforms.px.value.set(1 / w, 1 / h); this.mix.uniforms.px.value.set(2 / w, 2 / h); }
  pass(m, rt) { this.q.material = m; this.r.setRenderTarget(rt); this.q.render(this.r); }
  render(scene, exposure, time) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, this.cam);
    this.ao.uniforms.tD.value = this.mix.uniforms.tD.value = this.main.depthTexture; if (this.useAO) this.pass(this.ao, this.aoRT); else { r.setRenderTarget(this.aoRT); r.setClearColor(0xffffff, 1); r.clear(); }
    this.mix.uniforms.nf.value.set(this.cam.near, this.cam.far); this.mix.uniforms.tC.value = this.main.texture; this.mix.uniforms.tA.value = this.aoRT.texture; this.pass(this.mix, this.comp);
    this.bloom.render(r, null, this.comp, 0, false); this.fin.uniforms.t.value = this.comp.texture; this.fin.uniforms.ex.value = exposure; this.fin.uniforms.time.value = time % 10; this.pass(this.fin, null);
  }
}
