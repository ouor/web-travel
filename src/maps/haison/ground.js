import * as THREE from 'three';
import { NOISE, U, WPOS_V } from '../../lib/materials.js';
import { alongPath, gridGeo, noise, rng } from '../../lib/util.js';
import { creekDist, creekX, FIELD, grove, height, LANE_E, LANE_W, PLOT, ROAD, SHRINE, waterY, YARD } from './layout.js';
import { decal, paint } from './look.js';

const CZ = -15, HALF = 105, N = 2048;

/** 땅의 종류를 그린 지도. R 아스팔트, G 드러난 흙, B 숲 바닥(바늘잎·낙엽) */
function mask() {
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), r = rng(8), k = N / (HALF * 2);
  // 숲 바닥은 넓게 번지므로 작은 그림을 키워 쓴다
  const s = document.createElement('canvas'); s.width = s.height = 210; const y = s.getContext('2d'), d = y.createImageData(210, 210);
  for (let j = 0; j < 210; j++) for (let i = 0; i < 210; i++) { const o = (j * 210 + i) * 4; d.data[o + 2] = grove(i - HALF + 0.5, j - HALF + CZ + 0.5) * 255; d.data[o + 3] = 255; } y.putImageData(d, 0, 0); x.drawImage(s, 0, 0, N, N);
  x.setTransform(k, 0, 0, k, N / 2, N / 2 - CZ * k); x.globalCompositeOperation = 'lighter'; x.lineCap = x.lineJoin = 'round';
  const line = (pts, w, col, off = 0, wob = 0.3) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); alongPath(pts, 0.8).forEach((p, i) => { const o = off + (noise(p.x * 0.4 + off, p.z * 0.4) - 0.5) * wob; x[i ? 'lineTo' : 'moveTo'](p.x - p.dz * o, p.z + p.dx * o); }); x.stroke(); };
  for (let i = 0; i < 6; i++) line(ROAD, 4.7 - i * 0.22, 'rgb(43,0,0)', 0, 0.12);
  for (let i = 0; i < 5; i++) { line(LANE_E, 2.6 - i * 0.3, 'rgb(0,38,0)'); line(LANE_W, 1.5 - i * 0.22, 'rgb(0,36,0)'); }
  const blob = (px, pz, q, a) => { const g = x.createRadialGradient(px, pz, 0, px, pz, q); g.addColorStop(0, `rgba(0,255,0,${a})`); g.addColorStop(1, 'rgba(0,255,0,0)'); x.fillStyle = g; x.fillRect(px - q, pz - q, q * 2, q * 2); };
  for (let i = 0; i < 26; i++) blob(YARD.x + r.range(-7, 7), YARD.z + r.range(-10, 10), r.range(1.5, 4), 0.42);
  for (const p of Object.values(PLOT)) for (let i = 0; i < 10; i++) blob(p.x + r.range(-3, 3), p.z + r.range(-3, 3), r.range(1.5, 3), 0.4);
  for (let i = 0; i < 20; i++) blob(SHRINE.x + r.range(-2, 2), SHRINE.z + r.range(-6, 14), r.range(1.2, 2.6), 0.3);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; return t;
}

/** 풀·이끼·낙엽·금 간 아스팔트가 섞인 땅 */
export function ground(world) {
  const S = 440, W = 100, f = (u) => W * u + 480 * Math.pow(u, 7), pos = new Float32Array((S + 1) ** 2 * 3), idx = new Uint32Array(S * S * 6); let p = 0, q = 0;
  for (let j = 0; j <= S; j++) for (let i = 0; i <= S; i++) { const x = f(i / S * 2 - 1), z = CZ + f(j / S * 2 - 1); pos[p++] = x; pos[p++] = height(x, z); pos[p++] = z; }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i, c = a + S + 1; idx.set([a, c, a + 1, a + 1, c, c + 1], q); q += 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  const map = world.own(mask()), mat = new THREE.MeshStandardMaterial({ roughness: 0.96 });
  mat.customProgramCacheKey = () => 'haison-ground';
  mat.onBeforeCompile = (s) => {
    s.uniforms.uMask = { value: map };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', `#include <project_vertex>${WPOS_V}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;uniform sampler2D uMask;${NOISE}
vec2 h22(vec2 p){return vec2(h12(p),h12(p+37.7));}
float crack(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);float d=length(g+h22(i+g)-f);if(d<a){b=a;a=d;}else b=min(b,d);}return b-a;}
float litter(vec2 p,out float id){vec2 i=floor(p),f=fract(p);float v=0.;id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 h=h22(i+g);vec2 d=g+h-f;float a=h.x*6.28;d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;float e=1.-smoothstep(.8,1.,length(d*vec2(1.9,4.4)));if(e>v){v=e;id=h.y;}}return v;}`)
      .replace('#include <normal_fragment_maps>', `
{ vec3 wn=inverseTransformDirection(normal,viewMatrix); vec2 P=vWP.xz; float dist=length(vViewPosition),near=1.-smoothstep(18.,60.,dist);
  vec4 mk=vec4(0.,0.,1.,1.); vec2 u=(P-vec2(0.,${CZ}.))/${HALF * 2}.+.5; if(max(abs(u.x-.5),abs(u.y-.5))<.497) mk=texture2D(uMask,u); else mk.b=.85;
  float a=fbm2(P*.31),b=fbm2(P*1.7+9.),c=n2(P*19.),d=n2(P*53.);
  float wood=smoothstep(.25,.7,mk.b+(a-.5)*.7), soil=smoothstep(.35,.75,mk.g+(b-.5)*.8);
  vec3 col=mix(vec3(.05,.066,.018),vec3(.115,.118,.04),smoothstep(.3,.7,a*.6+b*.4))*(.6+.8*c*(.6+.4*d));
  col=mix(col,mix(vec3(.12,.09,.055),vec3(.2,.155,.1),b)*(.7+.5*d),soil*.9);
  vec3 duff=mix(vec3(.055,.034,.018),vec3(.13,.078,.038),b)*(.6+.7*d); float moss=smoothstep(.46,.6,a*.55+b*.45+(c-.5)*.2);
  duff=mix(duff,mix(vec3(.04,.062,.012),vec3(.1,.135,.026),c*.6+d*.4),moss*.9); col=mix(col,duff,wood);
  float rough=1.; vec2 bump=vec2(0.); vec2 e=vec2(.02,0.);
  // 낙엽: 나무 가까이에 많다
  float id,lv=litter(P*7.,id)*step(id,.18+.42*mk.b)*near*(1.-soil*.5); vec3 lc=mix(vec3(.16,.075,.025),vec3(.3,.19,.065),fract(id*31.)); 
  // 아스팔트: 가장자리는 풀에 먹히고 잔금마다 이끼가 자란다
  float road=smoothstep(.42,.6,mk.r+(b-.5)*.75+(a-.5)*.45);
  if(road>.01){ float k1=crack(P*.62+vec2(b,a)*.9),k2=crack(P*2.3+b*.6); float deep=smoothstep(.075,.012,k1),fine=smoothstep(.07,.015,k2)*smoothstep(.45,.62,a); float worn=smoothstep(.55,.72,fbm2(P*.8+30.));
    vec3 as=mix(vec3(.085,.083,.078),vec3(.15,.145,.132),a*.5+b*.5)*(.72+.55*n2(P*95.)); as=mix(as,vec3(.05),smoothstep(.6,.7,fbm2(P*.45+70.))*.5);
    as=mix(as,mix(vec3(.05,.07,.016),vec3(.12,.15,.035),c),clamp(deep*1.1+fine*.75+worn*.55*step(.42,c),0.,1.)); col=mix(col,as,road);
    bump+=vec2(crack((P+e)*.62+vec2(b,a)*.9)-k1,crack((P+e.yx)*.62+vec2(b,a)*.9)-k1)*-.25*smoothstep(.12,.0,k1)*road/.02*.12; rough=mix(1.,.86,road); lv*=.75; }
  col=mix(col,lc*(.7+.5*d),lv*.92);
  float steep=smoothstep(.8,.62,wn.y+(n3(vWP*.6)-.5)*.25); vec3 rk=mix(vec3(.075,.068,.055),vec3(.2,.185,.16),n3(vWP*vec3(1.3,3.,1.3)))*(.7+.5*n3(vWP*11.)); rk=mix(rk,vec3(.055,.08,.02),smoothstep(.45,.6,n3(vWP*1.9+4.))*.8); col=mix(col,rk,steep*.85);
  bump+=vec2(n2(P*17.)-n2((P+e)*17.),n2(P*17.+40.)-n2((P+e.yx)*17.+40.))*2.2*(1.-road*.75);
  bump+=vec2(fbm2(P*2.6)-fbm2((P+e*3.)*2.6),fbm2(P*2.6)-fbm2((P+e.yx*3.)*2.6))*3.2*(1.-road*.7);
  wn=normalize(wn+vec3(bump.x,0.,bump.y)*near); diffuseColor.rgb=col*mix(.55,1.,.4+a*.9); roughnessFactor=rough; normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }`);
  };
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.frustumCulled = false; world.scene.add(mesh);
}

/** 지형을 따라 휘는 판(길바닥 글씨 따위) */
export function drape(world, map, { x, z, rot, w, d, lift = 0.02, opacity = 1 }) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const g = gridGeo(8, 14, (u, v) => { const a = (u - 0.5) * w, b = (v - 0.5) * d, X = x + a * c + b * s, Z = z - a * s + b * c; return [X, height(X, Z) + lift, Z]; }, { uv: (u, v) => [u, 1 - v] });
  const m = new THREE.Mesh(g, decal(world, map, { transparent: true, opacity, depthWrite: false })); m.receiveShadow = true; world.scene.add(m);
}
/** 닳아 희미해진 길바닥 글씨 止まれ */
export function roadPaint(world) {
  const t = paint(256, 768, (x, w, h) => { const r = rng(4); x.fillStyle = '#cfcabb'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 230px "Yu Gothic","Meiryo","Noto Sans JP",sans-serif'; [...'止まれ'].forEach((c, i) => x.fillText(c, w / 2, 130 + i * 235)); x.fillRect(4, h - 26, w - 8, 22); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(0,0,0,${r()})`; const q = r.range(1, 9); x.fillRect(r() * w, r() * h, q, q * r.range(0.4, 1.6)); } for (let i = 0; i < 26; i++) { x.fillStyle = 'rgba(0,0,0,.9)'; x.beginPath(); x.ellipse(r() * w, r() * h, r.range(4, 34), r.range(3, 16), r() * 3, 0, 7); x.fill(); } });
  drape(world, t, { x: 0.9, z: 17.4, rot: 0.38, w: 1.7, d: 4.6, opacity: 0.62 });
}

/** 얕은 개울. 비탈진 곳에서는 물살이 희게 부서진다 */
export function creek(world) {
  const n = 220, zs = (v) => -104 + v * 230, HW = 1.75;
  const g = gridGeo(6, n, (u, v) => { const z = zs(v), a = (u - 0.5) * 2 * HW; return [creekX(z) + a, waterY(z), z]; }, { uv: (u, v) => [(u - 0.5) * 2, v * 230] }), mat = new THREE.MeshStandardMaterial({ roughness: 0.1, transparent: true });
  mat.customProgramCacheKey = () => 'haison-water'; mat.userData.noCast = true;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: U.uTime, uSkyHi: U.uSkyHi, uSkyLo: U.uSkyLo });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec2 vS;').replace('#include <project_vertex>', `vS=uv;\n#include <project_vertex>${WPOS_V}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec2 vS;uniform float uTime;uniform vec3 uSkyHi,uSkyLo;vec3 gN;${NOISE}`)
      .replace('#include <normal_fragment_maps>', `{ vec3 w0=inverseTransformDirection(normal,viewMatrix); float fall=smoothstep(.985,.93,w0.y); vec2 q=vec2(vS.x*3.2,vS.y*1.5-uTime*mix(.7,2.4,fall)); vec2 e=vec2(.07,0.); float a=fbm2(q)+.4*n2(q*3.1+uTime*.6); vec2 g2=vec2(fbm2(q+e)+.4*n2((q+e)*3.1+uTime*.6)-a,fbm2(q+e.yx)+.4*n2((q+e.yx)*3.1+uTime*.6)-a)/.07; gN=normalize(w0+vec3(g2.x,0.,g2.y)*mix(.1,.3,fall));
  float foam=smoothstep(.72,.95,a+fall*.42); diffuseColor.rgb=mix(vec3(.02,.032,.022),vec3(.5,.55,.54),foam*.8); diffuseColor.a=mix(.62,.9,foam)*smoothstep(1.,.86,abs(vS.x)); roughnessFactor=mix(.07,.7,foam); normal=normalize((viewMatrix*vec4(gN,0.)).xyz); }`)
      .replace('#include <opaque_fragment>', '{vec3 v=normalize(vWP-cameraPosition),R=reflect(v,gN);float fr=.05+.8*pow(1.-max(dot(-v,gN),0.),4.);outgoingLight+=mix(uSkyLo,uSkyHi,clamp(R.y*1.4,0.,1.))*fr*.75;}\n#include <opaque_fragment>');
  };
  const w = new THREE.Mesh(g, mat); w.receiveShadow = true; world.scene.add(w);
  world.waters.push((p) => creekDist(p.x, p.z) + 3);
}

/** 다랑밭 돌축대 */
export function fieldWalls(world, put) {
  const r = rng(61);
  for (let k = 0; k < 3; k++) for (let z = FIELD.z0 + 0.6; z < FIELD.z1; z += 0.42) { const x = FIELD.x1 + Math.sin(z * 0.16) * 1.1 - k * 8; if (noise(z * 0.2 + k * 9, 3) < 0.3) continue; const lo = height(x + 0.5, z), hi = height(x - 0.9, z); for (let h = lo + 0.05, j = 0; h < hi + 0.05; h += 0.26, j++) put(x - 0.12 * j + 0.12 + r.range(-0.04, 0.04), h, z + (j % 2) * 0.2 + r.range(-0.05, 0.05), [0.24, 0.17, 0.27], r); }
}
