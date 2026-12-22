import * as THREE from 'three';
import { U, WPOS_V } from '../../lib/materials.js';
import { rng } from '../../lib/util.js';
import { height } from './layout.js';

// ── 이음매 없이 되풀이되는 노이즈 텍스처. 셰이더에서 매번 계산하는 대신 읽기만 한다
const N = 512;
function lattice(r, period, out, amp) {
  const g = new Float32Array(period * period); for (let i = 0; i < g.length; i++) g[i] = r(); const i0 = new Int32Array(N), i1 = new Int32Array(N), f = new Float32Array(N); for (let i = 0; i < N; i++) { const u = (i / N) * period, k = Math.floor(u), t = u - k; i0[i] = k % period; i1[i] = (k + 1) % period; f[i] = t * t * t * (t * (t * 6 - 15) + 10); }
  for (let j = 0, k = 0; j < N; j++) { const a = i0[j] * period, b = i1[j] * period, h = f[j]; for (let i = 0; i < N; i++, k++) { const p = g[a + i0[i]], q = g[b + i0[i]]; out[k] += amp * ((p + (g[a + i1[i]] - p) * f[i]) * (1 - h) + (q + (g[b + i1[i]] - q) * f[i]) * h); } }
}
const fbm = (seed, periods, gain = 0.5) => { const r = rng(seed), o = new Float32Array(N * N); let a = 1; for (const p of periods) { lattice(r, p, o, a); a *= gain; } return o; };
/** 알갱이가 다닥다닥 붙은 모양: 가까운 점까지의 거리 */
function cells(seed, n, out, amp) {
  const r = rng(seed), X = new Float32Array(n * n), Y = new Float32Array(n * n), S = n / N; for (let i = 0; i < n * n; i++) { X[i] = 0.1 + r() * 0.8; Y[i] = 0.1 + r() * 0.8; }
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) { const u = i * S, v = j * S, a = u | 0, b = v | 0; let d = 9; for (let q = b - 1; q <= b + 1; q++) for (let p = a - 1; p <= a + 1; p++) { const c = ((q + n) % n) * n + ((p + n) % n), x = p + X[c] - u, y = q + Y[c] - v, e = x * x + y * y; if (e < d) d = e; } out[k] += amp * Math.max(0, 1 - d * 1.25); }
}
const norm = (a) => { let m = 0, s = 0; for (const v of a) m += v; m /= a.length; for (const v of a) s += (v - m) ** 2; s = Math.sqrt(s / a.length); for (let i = 0; i < a.length; i++) a[i] = Math.min(1, Math.max(0, 0.5 + ((a[i] - m) / s) * 0.19)); return a; };
const pack = (chs) => { const d = new Uint8Array(N * N * 4); chs.forEach((c, o) => { for (let i = 0; i < c.length; i++) d[i * 4 + o] = c[i] * 255; }); const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; };
const slopes = (a, k) => { const x = new Float32Array(N * N), y = new Float32Array(N * N), M = N - 1; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N + i; x[q] = Math.min(1, Math.max(0, 0.5 + (a[j * N + ((i + 1) & M)] - a[j * N + ((i - 1) & M)]) * k)); y[q] = Math.min(1, Math.max(0, 0.5 + (a[((j + 1) & M) * N + i] - a[((j - 1) & M) * N + i]) * k)); } return [x, y]; };

/** 맵 전체가 함께 쓰는 셰이더 값 */
export function makeLook(world) {
  const a = norm(fbm(3, [4, 8, 16, 32, 64, 128, 256])), b = norm(fbm(17, [9, 18, 36, 72, 144, 256], 0.62)), w = new Float32Array(N * N); cells(5, 14, w, 1); cells(6, 34, w, 0.5); cells(8, 80, w, 0.25); norm(w); const f = norm(fbm(29, [40, 80, 160, 256], 0.8));
  const S = 1, x0 = -66, z0 = -178, nx = 142, nz = 228, hd = new Uint16Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) hd[j * nx + i] = THREE.DataUtils.toHalfFloat(Math.max(0, height(x0 + i * S, z0 + j * S))); const ht = new THREE.DataTexture(hd, nx, nz, THREE.RedFormat, THREE.HalfFloatType); ht.minFilter = ht.magFilter = THREE.LinearFilter; ht.needsUpdate = true;
  const u = { uN: { value: pack([a, b, w, f]) }, uG: { value: pack([...slopes(b, 1.5), ...slopes(w, 2.2)]) }, uH: { value: ht }, uHB: { value: new THREE.Vector4(x0 - 0.5 * S, z0 - 0.5 * S, 1 / (nx * S), 1 / (nz * S)) }, uTime: U.uTime, gSD: U.uSunDir, gSunC: { value: new THREE.Color() }, gHi: { value: new THREE.Color() }, gLo: { value: new THREE.Color() }, gGlow: { value: new THREE.Color() }, gFog: { value: new THREE.Color() }, gAmb: { value: new THREE.Color() }, gCS: { value: new THREE.Color() }, gCL: { value: new THREE.Color() }, gK: { value: new THREE.Vector4() }, gFd: { value: 0.001 }, uMD: { value: new THREE.Vector4(0, 1, 0, 0) }, uMe: { value: new THREE.Vector4(0, 1, 0, 0) }, uMv: { value: new THREE.Vector3(1, 0, 0) }, uVo: { value: new THREE.Vector2(0, 0) } };
  for (const k of ['uN', 'uG', 'uH']) world.own(u[k].value); return u;
}

export const VOLCANO = { x: 258, z: -850, r: 235, h: 84 };
/** 하늘과 공기. gK = (구름 양, 별, 달밤, 해의 세기). 물에 비치는 하늘도 같은 식으로 그려서 어긋나지 않는다 */
export const SKY = /* glsl */`
uniform sampler2D uN,uG,uH;uniform vec4 uHB,gK,uMD,uMe;uniform vec3 gSD,gSunC,gHi,gLo,gGlow,gFog,gAmb,gCS,gCL,uMv;uniform float uTime,gFd;uniform vec2 uVo;
float hh(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float landH(vec2 p){return texture2D(uH,(p-uHB.xy)*uHB.zw).r;}
vec3 air(vec3 r){float s=max(dot(normalize(vec3(r.x,r.y*.5+gSD.y*.5,r.z)),gSD),0.);return mix(gFog,gGlow,(pow(s,4.)*.34+pow(s,24.)*.3)*(1.-gK.z*.9));}
vec3 haze(vec3 c,vec3 w){vec3 v=w-cameraPosition;float d=length(v),f=1.-exp(-pow(d*gFd,1.35));return mix(c,air(v/d),f);}
float cloudD(vec2 q){vec4 a=texture2D(uN,q*.019+vec2(uTime*.0005,0.));vec4 b=texture2D(uN,q*.071+a.ga*.05-vec2(uTime*.0009,uTime*.0003));return a.r*.56+b.r*.29+texture2D(uN,q*.23+b.rg*.06).g*.15;}
vec3 sky(vec3 r){
 float y=max(r.y,0.),s=max(dot(r,gSD),0.),day=1.-gK.z;vec3 A=air(r);
 vec3 c=mix(gLo,gHi,pow(smoothstep(0.,.72,y),.7));c+=gGlow*(pow(s,5.)*.20+pow(s,34.)*.30+pow(s,220.)*.5)*day;
 vec2 q=r.xz/(y+.085);float d=cloudD(q),k=smoothstep(1.-gK.x-.03,1.-gK.x+.075,d)*smoothstep(.0,.07,y)*(1.-.8*pow(s,90.)*day),thick=smoothstep(1.-gK.x+.02,1.-gK.x+.30,d);
 if(gK.y>.01){vec3 p=r*190.,c0=floor(p);float h=hh(c0);c+=step(.9965,h)*smoothstep(.5,.06,length(fract(p)-.5))*gK.y*(.45+1.1*fract(h*917.))*(.65+.35*sin(uTime*2.+h*900.))*vec3(.92,.96,1.15)*(1.-k)*smoothstep(.02,.22,y);
  float mw=1.-abs(dot(r,normalize(vec3(.75,.35,.55))));c+=vec3(.10,.11,.17)*pow(mw,7.)*texture2D(uN,r.xz*.9+r.y).r*gK.y*(1.-k)*smoothstep(.05,.3,y);}
 float mc=dot(r,uMD.xyz);if(uMD.w>0.){vec3 a=normalize(cross(uMD.xyz,vec3(0.,1.,0.))),b=cross(a,uMD.xyz);vec2 m=vec2(dot(r,a),dot(r,b))/.098;float l=length(m);if(mc>0.&&l<1.02){float z=sqrt(max(0.,1.-l*l));vec3 n=vec3(m,z);vec4 t=texture2D(uN,m*.21+.3),t2=texture2D(uN,m*.55+.1);float lit=smoothstep(-.06,.5,dot(n,normalize(vec3(-.62,.28,.62)))+(t2.b-.5)*.24);float al=.55+.55*smoothstep(.35,.7,t.r)-.25*smoothstep(.62,.8,t2.b);c=mix(c,mix(c,vec3(1.,.95,.86)*al*lit*1.05+c*.35*(1.-lit),uMD.w),smoothstep(1.01,.985,l)*(1.-k*.72)*smoothstep(.0,.1,y));}c+=vec3(.30,.33,.42)*pow(max(mc,0.),90.)*.35*uMD.w*gK.z;}
 if(uMe.w>0.){vec3 o=r-uMe.xyz;float t=clamp(dot(o,-uMv),0.,.16);float e=length(o+uMv*t);c+=vec3(1.5,1.35,1.05)*smoothstep(.0022*(1.-t*4.5),.0,e)*exp(-t*16.)*uMe.w*(1.-k);}
 c+=gGlow*smoothstep(.99955,.99985,s)*5.*day*(1.-k*.55);
 vec2 g=normalize(gSD.xz+1e-4)*.55;float d2=cloudD(q+g),li=clamp(.42+(d-d2)*6.5,0.,1.);
 vec3 cc=mix(gCS,gCL,li*(1.-thick*.55));cc+=gGlow*pow(s,6.)*(1.-thick)*.55*day;cc=mix(cc,A,smoothstep(.22,.0,y)*.5);
 c=mix(c,cc,k*.9);
 float v=1.-smoothstep(.0,.5,length((r.xz/max(length(r.xz),.01)-normalize(vec2(${VOLCANO.x}.,${VOLCANO.z}.))))*2.2);c+=vec3(.55,.13,.03)*uVo.x*v*v*(exp(-abs(y-.13)*13.)*(.55+.9*k)+.25*exp(-y*9.));c+=vec3(.5,.55,.8)*uVo.y*v*exp(-abs(y-.17)*14.);
 return mix(A,c,smoothstep(-.01,.11,r.y));}`;

const air2 = '#ifdef USE_FOG\n gl_FragColor.rgb=haze(gl_FragColor.rgb,vWP);\n#endif';
/** 표준 재질에 세상 좌표와 공용 함수를 붙인다. vert 는 정점, body 는 색·법선, out 은 빛을 더한 뒤 */
export function patched(world, uni, key, opt, { vcommon = '', vert = '', common = '', body = '', out = '' }) {
  const m = world.own(new THREE.MeshStandardMaterial({ roughness: 0.92, ...opt })); m.customProgramCacheKey = () => `taecho-${key}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;${vcommon}`).replace('#include <project_vertex>', `${vert}\n#include <project_vertex>${WPOS_V}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;${SKY}${TRI}${common}`).replace('#include <color_fragment>', '').replace('#include <normal_fragment_maps>', body).replace('#include <opaque_fragment>', `${out}\n#include <opaque_fragment>`).replace('#include <fog_fragment>', air2);
  };
  return m;
}
/** 세 방향에서 투영한 무늬. 가파른 면에서도 늘어나지 않는다 */
const TRI = /* glsl */`
vec3 triW(vec3 n){vec3 w=abs(n);w=w*w;w*=w;return w/(w.x+w.y+w.z);}
vec4 tri(vec3 p,vec3 w){return texture2D(uN,p.xz)*w.y+texture2D(uN,p.zy)*w.x+texture2D(uN,p.xy)*w.z;}
vec3 triN(vec3 p,vec3 w,float cell){vec4 a=texture2D(uG,p.xz)-.5,b=texture2D(uG,p.zy)-.5,c=texture2D(uG,p.xy)-.5;vec2 A=mix(a.xy,a.zw,cell),B=mix(b.xy,b.zw,cell),C=mix(c.xy,c.zw,cell);return vec3(A.x,0.,A.y)*w.y+vec3(0.,B.y,B.x)*w.x+vec3(C.x,C.y,0.)*w.z;}
float cut(float a,float n,float w){return smoothstep(.5-w,.5+w,a+(n-.5)*.95);}
vec3 toWorld(vec3 n){return normalize((vec4(n,0.)*viewMatrix).xyz);}`;
/** 용암·녹·유황·석회·미생물 깔개를 섞는 땅의 색. z = (깔개, 석회, 녹, 유황), q = (용암, 물기, 열) */
export const SOIL = /* glsl */`
void soil(vec3 P,vec4 z,vec3 q,float far,out vec3 col,out float rough,out vec3 bump,out float wetK,vec3 W){
 vec4 a=tri(P*.043,W),b=tri(P*.21,W),c=tri(P*.93,W);vec4 e=tri(P*.0117+.31,W);b=mix(b,b*.35+e.gbra*.65,far);float n=a.r*.45+b.g*.35+c.g*.2,fine=mix(c.a,.5,far*.6);
 vec3 g1=triN(P*.93,W,0.),g2=triN(P*.27,W,.5),g3=triN(P*2.7,W,.35);
 col=mix(vec3(.085,.066,.052),vec3(.20,.155,.115),b.r*.5+fine*.5);col=mix(col,vec3(.25,.15,.075),cut(.32,a.g,.2)*.55);rough=.95;bump=g1*.9+g3*.5;
 float lv=cut(q.x,n*.6+b.b*.4,.10);vec3 lc=mix(vec3(.022,.021,.024),vec3(.088,.074,.070),c.g*.6+fine*.4);lc=mix(lc,vec3(.15,.075,.042),smoothstep(.56,.86,b.r*.6+a.g*.4)*.75);lc*=.55+.75*smoothstep(.2,.7,c.b);col=mix(col,lc,lv);bump=mix(bump,g1*1.9+g2*1.5+g3*.9,lv);rough=mix(rough,.8,lv);
 float ru=cut(z.z,b.r*.5+a.g*.3+c.g*.2,.14);vec3 rc=mix(vec3(.098,.029,.017),vec3(.215,.076,.034),c.r*.5+fine*.5);rc=mix(rc,vec3(.29,.185,.080),smoothstep(.52,.72,a.r*.4+b.g*.6)*.75);col=mix(col,rc*(.6+.6*smoothstep(.25,.65,c.b)),ru*.93);
 float s=cut(z.y,b.g*.5+c.b*.5,.16);vec3 sc=mix(vec3(.37,.345,.32),vec3(.60,.565,.515),smoothstep(.25,.75,c.b*.6+fine*.4));sc=mix(sc,vec3(.44,.29,.18),smoothstep(.52,.78,b.r*.6+c.r*.4)*.5);col=mix(col,sc,s);bump=mix(bump,triN(P*.62,W,1.)*1.6+g3*.6,s);rough=mix(rough,.72,s);
 float su=cut(z.w,b.b*.45+c.b*.35+fine*.2,.13);vec3 yc=mix(vec3(.46,.30,.075),vec3(.66,.57,.20),smoothstep(.2,.7,c.b*.55+c.a*.45));yc=mix(yc,vec3(.70,.66,.42),smoothstep(.52,.8,b.g*.6+c.r*.4)*.75);yc=mix(yc,vec3(.42,.21,.06),smoothstep(.60,.8,a.g*.5+b.r*.5)*.55);col=mix(col,yc,su*.95);bump=mix(bump,triN(P*2.7,W,.8)*.9+g1*.4,su);rough=mix(rough,1.,su);
 float m=cut(z.x,b.g*.45+c.r*.35+a.g*.2,.17)*W.y;vec3 mc=mix(vec3(.048,.052,.012),vec3(.172,.168,.030),b.r*.45+c.g*.35+fine*.2);mc=mix(mc,vec3(.23,.225,.042),smoothstep(.56,.8,a.r*.55+b.b*.45)*.85);mc=mix(mc,vec3(.095,.066,.024),smoothstep(.60,.80,b.g*.6+a.g*.4)*.7);
 float h=q.z+(b.r-.5)*.34+(c.g-.5)*.14;mc=mix(mc,vec3(.30,.205,.03),smoothstep(.22,.42,h));mc=mix(mc,vec3(.36,.125,.022),smoothstep(.45,.62,h));mc=mix(mc,vec3(.175,.055,.036),smoothstep(.80,.97,h));
 float curl=smoothstep(.44,.5,c.b)*smoothstep(.60,.5,c.b);mc*=.78+.42*smoothstep(.3,.7,c.b)-.22*curl;col=mix(col,mc,m);bump=mix(bump,triN(P*.62,W,1.)*.75+g3*.28+g2*.4,m);rough=mix(rough,.66,m);
 float D=length(P-cameraPosition);if(D<20.){float nr=1.-smoothstep(6.,20.,D),ea=(1.-m)*(1.-s*.75)*(1.-su*.6)*nr;vec4 h=tri(P*2.9,W),k=tri(P*7.7,W);float pb=smoothstep(.60,.70,h.b),gap=smoothstep(.40,.58,h.b)*(1.-pb);
 col*=mix(1.,.58+.84*k.a,nr*(.35+.5*ea));vec3 pc=mix(vec3(.050,.045,.046),vec3(.24,.17,.12),smoothstep(.35,.7,h.r));pc=mix(pc,vec3(.40,.36,.31),smoothstep(.66,.74,h.g));col=mix(col*(1.-.42*gap*ea),pc*(.7+.6*k.r),pb*ea*smoothstep(.36,.56,b.g+.25*lv)*.85);bump+=triN(P*2.9,W,1.)*(.35+1.6*pb)*ea+triN(P*7.7,W,.6)*.8*nr*(1.-.7*m);
 float salt=smoothstep(.60,.70,b.b*.45+h.b*.25+a.g*.35);col=mix(col,vec3(.42,.385,.335)*(.75+.5*k.a),salt*ea*(1.-pb)*.6);col*=1.-.5*smoothstep(.27,.15,c.b)*ea;}
 wetK=clamp(q.y*1.35-.1+(b.g-.5)*.55,0.,1.)*W.y;col*=1.-.38*wetK*(1.-s*.5);rough=mix(rough,.7,wetK);bump*=1.-.5*wetK;}`;

/** 시간대마다 다른 구름빛과 달. 엔진의 시간대 값에 없는 것만 따로 섞는다 */
export const MORE = {
  dusk: { cs: 0x6b595c, cl: 0xffdcae, m: [70, 27, 0.2], vo: 0.1 }, day: { cs: 0xb39a86, cl: 0xffeed6, m: [120, 30, 0.14], vo: 0 }, night: { cs: 0x1a2036, cl: 0x59688f, m: [0, 0, 1], vo: 1 },
};
