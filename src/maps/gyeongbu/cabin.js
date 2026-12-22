import * as THREE from 'three';
import { U } from '../../lib/materials.js';
import { rng } from '../../lib/util.js';
import { CARS, LEN, STOPS } from './layout.js';
import { SANS, canvas } from './textures.js';

/** 객실 재질이 함께 쓰는 값. tun: 터널에 덮인 z 구간, off: 벽등 위상 */
export const C = { uLit: { value: 0.5 }, uDay: { value: new THREE.Color(1, 1, 1) }, uTun: { value: new THREE.Vector2(9e3, 9e3 + 1) }, uOff: { value: 0 }, uWarm: { value: new THREE.Color(1, 0.86, 0.68) }, uGlass: { value: 0.1 }, uFlash: { value: 0 } };
const LIGHTS = `uniform float uLit,uOff,uFlash;uniform vec3 uDay,uWarm;uniform vec2 uTun;
float openAt(float z){return 1.-smoothstep(uTun.x,uTun.x+9.,z)*(1.-smoothstep(uTun.y-9.,uTun.y,z));}
float line(vec3 p,vec3 n,vec2 at){vec2 l=at-p.xy;float d=length(l)+.12;return max(dot(n.xy,l/d)*.85+.15,0.)/(d+.25);}
vec3 cabinLight(vec3 p,vec3 n){float o=openAt(p.z);float lamp=line(p,n,vec2(-.46,2.3))+line(p,n,vec2(.46,2.3));float win=(p.x>-1.44?line(p,n,vec2(-1.62,1.25)):0.)+(p.x<1.44?line(p,n,vec2(1.62,1.25)):0.);
 float q=(.5-abs(fract((uOff-p.z)/20.)-.5))*20.;vec3 fl=vec3(1.,.62,.3)*exp(-q*q*.16)*(1.-o)*uFlash;
 return uWarm*uLit*(lamp*.8+.34)+(uDay*o+fl)*(win*.78+.38);}`;
export function cabin(mat, name, { env = 0 } = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, C, { uSkyHi: U.uSkyHi, uSkyLo: U.uSkyLo }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', `#include <project_vertex>
vec4 wp_=vec4(transformed,1.);
#ifdef USE_INSTANCING
wp_=instanceMatrix*wp_;
#endif
vWp=(modelMatrix*wp_).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;uniform vec3 uSkyHi,uSkyLo;${LIGHTS}`).replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
{vec3 wn=inverseTransformDirection(normal,viewMatrix);irradiance=irradiance*.12*openAt(vWp.z)+cabinLight(vWp,wn)*3.;{float up_=smoothstep(-.3,-.02,wn.y)*mix(.3,1.,openAt(vWp.z));reflectedLight.directDiffuse*=up_;reflectedLight.directSpecular*=up_;}
${env ? `vec3 rv=reflect(normalize(vWp-cameraPosition),wn);float up=smoothstep(.55,.95,rv.y);radiance+=${env.toFixed(2)}*(uWarm*uLit*(up*2.6+.25)+uDay*openAt(vWp.z)*smoothstep(.2,.9,abs(rv.x))*(.5+.5*smoothstep(-.4,.3,rv.y)));` : ''}}`);
  }; mat.customProgramCacheKey = () => `gyeongbu-cabin-${name}`; return mat;
}
const tex = (c, m) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (m) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / (m[0] ?? m), 1 / (m[1] ?? m)); } return t; };
const fabric = () => { const [c, x] = canvas(256, 256), r = rng(3); x.fillStyle = '#c9c9c9'; x.fillRect(0, 0, 256, 256); for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const v = 170 + ((i + j) % 2) * 34 + r.range(-16, 16) | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i * 4, j * 4, 4, 3); } for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const px = i * 64 + (j % 2) * 32 + 16, py = j * 64 + 32; x.fillStyle = 'rgba(255,244,214,.42)'; x.beginPath(); x.moveTo(px, py - 9); x.lineTo(px + 6, py); x.lineTo(px, py + 9); x.lineTo(px - 6, py); x.fill(); x.fillStyle = 'rgba(20,30,40,.3)'; x.fillRect(px + 30, py - 1, 4, 4); } return tex(c, 0.42); };
const vinyl = () => { const [c, x] = canvas(512, 512), r = rng(4); x.fillStyle = '#9a9892'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { const v = r.pick([70, 110, 190, 215, 150]); x.fillStyle = `rgba(${v},${v - 4},${v - 12},${r.range(0.15, 0.55)})`; const s = r.range(1, 3.4); x.fillRect(r() * 512, r() * 512, s, s); } for (let i = 0; i < 30; i++) { x.strokeStyle = 'rgba(50,48,46,.1)'; x.lineWidth = r.range(1, 3); const px = r() * 512, py = r() * 512; x.beginPath(); x.moveTo(px, py); x.lineTo(px + r.range(-60, 60), py + r.range(-20, 20)); x.stroke(); } return tex(c, 1.1); };
const veneer = () => { const [c, x] = canvas(512, 512), r = rng(6); x.fillStyle = '#c49a6c'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 700; i++) { const k = r.range(-30, 22) | 0; x.strokeStyle = `rgba(${190 + k},${146 + k},${98 + k},${r.range(0.15, 0.5)})`; x.lineWidth = r.range(0.6, 3); const y = r() * 512; x.beginPath(); x.moveTo(-5, y); x.bezierCurveTo(170, y + r.range(-6, 6), 340, y + r.range(-6, 6), 517, y); x.stroke(); } return tex(c, 1.3); };

/** 객실 안내문·메뉴·좌석 번호를 모은 한 장. R.get(이름) = [u, v, w, h] */
export const R = new Map();
function prints() {
  const W = 2048, H = 2048, [c, x] = canvas(W, H); let px = 0, py = 0, rowH = 0; x.fillStyle = '#e9e6dd'; x.fillRect(0, 0, W, H);
  const cell = (key, w, h, fn) => { if (px + w > W) { px = 0; py += rowH; rowH = 0; } x.save(); x.translate(px, py); x.beginPath(); x.rect(0, 0, w, h); x.clip(); fn(w, h); x.restore(); R.set(key, [(px + 1) / W, 1 - (py + h - 1) / H, (w - 2) / W, (h - 2) / H]); px += w; rowH = Math.max(rowH, h); };
  const T = (t, a, b, s, col = '#26302f', w = 700, al = 'center') => { x.fillStyle = col; x.font = `${w} ${s}px ${SANS}`; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(t, a, b); }, bg = (col, w, h) => { x.fillStyle = col; x.fillRect(0, 0, w, h); };
  // 노선도
  cell('route', 1536, 256, (w, h) => { bg('#f4f1e8', w, h); T('경부선', 90, 40, 34, '#2f6f6a', 800); T('서울 ↔ 부산', 1440, 40, 24, '#59646a'); x.strokeStyle = '#2f6f6a'; x.lineWidth = 9; x.beginPath(); x.moveTo(60, 150); x.lineTo(w - 60, 150); x.stroke(); const X = (s) => 60 + (s / LEN) * (w - 120); for (const p of STOPS) { x.fillStyle = '#fff'; x.beginPath(); x.arc(X(p.s), 150, 16, 0, 7); x.fill(); x.lineWidth = 6; x.stroke(); T(p.n, Math.max(70, Math.min(w - 70, X(p.s))), 200, 34, '#1f2a30', 800); } for (const [s, n] of [[1225, '한강'], [3950, '평택'], [4860, '조치원'], [7380, '추풍령'], [8220, '구미'], [10350, '청도'], [10900, '밀양'], [12020, '물금'], [12750, '구포']]) { x.fillStyle = '#2f6f6a'; x.beginPath(); x.arc(X(s), 150, 7, 0, 7); x.fill(); T(n, X(s), 108, 23, '#59646a', 600); } });
  cell('menu', 512, 640, (w, h) => { bg('#23362f', w, h); x.strokeStyle = '#c9a86a'; x.lineWidth = 4; x.strokeRect(14, 14, w - 28, h - 28); T('기차 카페', w / 2, 66, 48, '#f3e3c0', 800); [['따뜻한 커피', '3,000'], ['보리차', '1,500'], ['식혜', '2,500'], ['구운 달걀', '1,500'], ['김밥', '4,000'], ['호두과자', '4,500'], ['도시락', '9,000'], ['귤 한 봉지', '3,000']].forEach(([a, b], i) => { T(a, 48, 142 + i * 58, 32, '#fbf6e8', 600, 'left'); T(b, w - 48, 142 + i * 58, 32, '#e8c88a', 600, 'right'); x.strokeStyle = 'rgba(243,227,192,.2)'; x.lineWidth = 1; x.beginPath(); x.moveTo(48, 170 + i * 58); x.lineTo(w - 48, 170 + i * 58); x.stroke(); }); });
  CARS.forEach((q) => cell(q.n, 512, 128, (w, h) => { bg('#2f6f6a', w, h); T(q.n, 130, h / 2 + 2, 62, '#fff', 800); T(q.label, 350, h / 2 + 2, 42, '#f3e3c0', 700); }));
  cell('운전실', 512, 192, (w, h) => { bg('#e9e6dd', w, h); T('운전실', w / 2, 68, 54, '#a83a2c', 800); T('관계자 외 출입금지', w / 2, 138, 32, '#3a4244'); });
  cell('망치', 256, 128, (w, h) => { bg('#c2382a', w, h); T('비상용 망치', w / 2, 44, 36, '#fff', 800); T('창을 깨고 탈출하세요', w / 2, 92, 20, '#ffe6da', 600); }); cell('소화기', 256, 128, (w, h) => { bg('#c2382a', w, h); T('소화기', w / 2, h / 2 + 2, 54, '#fff', 800); });
  cell('조용히', 512, 192, (w, h) => { bg('#f4f1e8', w, h); T('통화는 객실 밖 통로에서', w / 2, 66, 38, '#2f6f6a', 800); T('좌석은 진행 방향으로 돌아가요', w / 2, 132, 28, '#59646a', 600); }); cell('카페', 384, 128, (w, h) => { bg('#7a4a30', w, h); T('카페', w / 2, h / 2 + 2, 66, '#f8ead0', 800); }); cell('전망', 384, 128, (w, h) => { bg('#33507e', w, h); T('전망 라운지', w / 2, h / 2 + 2, 50, '#f4f6ee', 800); }); cell('문', 256, 64, (w, h) => { bg('#f4f1e8', w, h); T('자동문', w / 2, h / 2 + 1, 34, '#2f6f6a', 800); });
  for (let i = 1; i <= 16; i++) for (const s of ['AB', 'CD']) cell(`${i}${s}`, 128, 40, (w, h) => { bg('#eceae2', w, h); T(`${i}${s[0]}  ${i}${s[1]}`, w / 2, h / 2 + 1, 26, '#26302f', 800); });
  // 벽에 거는 그림: 들판, 강, 바다
  const pic = (key, title, sub, fn) => cell(key, 384, 512, (w, h) => { fn(w, h - 92); bg2(w, h); T(title, 24, h - 58, 38, '#26302f', 800, 'left'); T(sub, 24, h - 22, 20, '#6a7072', 600, 'left'); }), bg2 = (w, h) => { x.fillStyle = '#f4f1e8'; x.fillRect(0, h - 92, w, 92); }, hill = (w, y, a, col, f) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, 520); for (let i = 0; i <= w; i += 6) x.lineTo(i, y + Math.sin(i * f + y) * a + Math.sin(i * f * 2.7) * a * 0.4); x.lineTo(w, 520); x.fill(); };
  pic('그림1', '평택 들판', '벼가 익는 구월', (w, h) => { bg('#f2d9a8', w, h); x.fillStyle = '#f0944a'; x.beginPath(); x.arc(270, 120, 44, 0, 7); x.fill(); hill(w, 210, 26, '#8fa39a', 0.016); hill(w, 250, 16, '#6d8a6a', 0.024); x.fillStyle = '#d8a83c'; x.fillRect(0, 290, w, 200); for (let i = 0; i < 12; i++) { x.strokeStyle = 'rgba(140,96,28,.5)'; x.lineWidth = 3; x.beginPath(); x.moveTo(192 + (i - 6) * 8, 290); x.lineTo(192 + (i - 6) * 90, 430); x.stroke(); } });
  pic('그림2', '물금 낙동강', '노을이 머무는 곳', (w, h) => { bg('#e8a48a', w, h); x.fillStyle = '#ffd9a0'; x.beginPath(); x.arc(120, 190, 38, 0, 7); x.fill(); hill(w, 210, 40, '#6a5a78', 0.012); x.fillStyle = '#c98a86'; x.fillRect(0, 262, w, 200); x.fillStyle = 'rgba(255,226,176,.7)'; for (let i = 0; i < 16; i++) x.fillRect(120 - 30 + Math.sin(i * 2) * 14, 268 + i * 9, 60 - i * 2, 3); hill(w, 390, 10, '#3f3a4c', 0.05); });
  pic('그림3', '부산 앞바다', '기차의 마지막 역', (w, h) => { bg('#a8d0dc', w, h); x.fillStyle = '#3f7f96'; x.fillRect(0, 220, w, 260); x.strokeStyle = '#f4f1e8'; x.lineWidth = 7; x.beginPath(); x.moveTo(0, 196); x.lineTo(w, 196); x.stroke(); for (const p of [120, 270]) { x.lineWidth = 9; x.beginPath(); x.moveTo(p, 250); x.lineTo(p, 60); x.stroke(); x.lineWidth = 1.6; for (let i = 1; i < 8; i++) for (const s of [-1, 1]) { x.beginPath(); x.moveTo(p, 66 + i * 8); x.lineTo(p + s * i * 14, 196); x.stroke(); } } x.fillStyle = '#c2452f'; x.fillRect(150, 300, 90, 20); x.fillStyle = '#f4f1e8'; x.fillRect(170, 280, 30, 20); });
  const t = tex(c); t.generateMipmaps = true; return t;
}

export function cabinMats(world) {
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, ...o });
  return {
    paint: cabin(std({ roughness: 0.52 }), 'paint', { env: 0.35 }), cloth: cabin(std({ roughness: 1, side: THREE.DoubleSide }), 'cloth'), fabric: cabin(std({ map: fabric(), roughness: 1 }), 'fabric'), floor: cabin(std({ map: vinyl(), roughness: 0.42 }), 'floor', { env: 0.5 }), wood: cabin(std({ map: veneer(), roughness: 0.5 }), 'wood', { env: 0.4 }),
    metal: cabin(std({ roughness: 0.3, metalness: 0.85 }), 'metal', { env: 1.5 }), print: cabin(std({ map: prints(), roughness: 0.7 }), 'print'), glow: new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xffffff }), glass: glass(), screen: null, world,
  };
}
/** 유리: 밖은 그대로 비치고, 안쪽 모습이 어두울수록 또렷하게 되비친다 */
function glass() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide, uniforms: { ...C, uTime: U.uTime, uSkyLo: U.uSkyLo }, vertexShader: 'varying vec3 vP,vN;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 vP,vN;uniform float uGlass;uniform vec3 uSkyLo;${LIGHTS}
vec3 room(vec3 o,vec3 d){vec3 w=vec3(1.48,2.32,0.);float tx=(sign(d.x)*w.x-o.x)/(abs(d.x)<1e-4?1e-4:d.x),ty=((d.y>0.?w.y:0.)-o.y)/(abs(d.y)<1e-4?1e-4:d.y);float t=min(tx,ty);vec3 c=vec3(.5,.46,.4);
 float ts=(sign(d.x)*.42-o.x)/(abs(d.x)<1e-4?1e-4:d.x);if(ts>0.&&ts<t){vec3 q=o+d*ts;if(q.y<1.1&&abs(q.z)<200.){float m=fract(q.z/.98);return vec3(.07,.2,.21)*(.6+.8*smoothstep(.2,.9,q.y))*(m<.62?1.:.35);}}
 float tn=(-sign(d.x)*.42-o.x)/(abs(d.x)<1e-4?1e-4:d.x);if(tn>0.&&tn<t){vec3 q=o+d*tn;if(q.y<1.06){float m=fract(q.z/.98);return vec3(.07,.2,.21)*(.5+.7*smoothstep(.3,.9,q.y))*(m<.62?1.:.35);}}
 vec3 p=o+d*t;if(ty<tx){if(d.y>0.){float s=smoothstep(.09,.05,abs(abs(p.x)-.46));return mix(c,vec3(5.,4.2,3.3),s);}return vec3(.2,.19,.18);}
 float m=abs(fract((p.z+6.86)/1.96+.5)-.5)*1.96;float wi=smoothstep(.06,-.06,m-.8)*smoothstep(.66,.8,p.y)*smoothstep(1.74,1.62,p.y);c=mix(c*(p.y>1.75&&p.y<1.9?.4:1.),uSkyLo*.9*openAt(p.z)/max(uLit,.2),wi);return c;}
void main(){vec3 vd=normalize(vP-cameraPosition),n=normalize(vN);if(dot(n,vd)>0.)n=-n;vec3 r=reflect(vd,n);float f=.045+.8*pow(1.-max(dot(-vd,n),0.),4.);
 vec3 ro=vP+n*.01;vec3 c=room(ro,r)*uWarm*(uLit*1.05+.1*uDay*openAt(vP.z));
 float smear=.012+.02*smoothstep(1.,.74,vP.y);gl_FragColor=vec4(c*f*uGlass+uDay*openAt(vP.z)*smear*.5,clamp(f*.75+.03+smear,0.,.9));}` });
}

/** 문 위 전광판. 글이 바뀔 때만 다시 그린다 */
export class Display {
  constructor(world) { const [c, x] = canvas(1024, 128); this.x = x; this.t = new THREE.CanvasTexture(c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 8; this.last = ''; this.m = world.own(new THREE.MeshBasicMaterial({ map: this.t, toneMapped: false })); world.own(this.t); const g = document.createElement('canvas'); g.width = g.height = 4; const y = g.getContext('2d'); y.fillStyle = 'rgba(0,0,0,.55)'; y.fillRect(0, 0, 4, 1); y.fillRect(0, 0, 1, 4); this.grid = x.createPattern(g, 'repeat'); this.set('경부선 열차', ''); }
  set(a, b, hot = false) { const k = `${a}|${b}`; if (k === this.last) return false; this.last = k; const { x } = this; x.fillStyle = '#0c0d0c'; x.fillRect(0, 0, 1024, 128); x.textBaseline = 'middle'; x.font = `800 72px ${SANS}`; const wa = x.measureText(a).width; x.font = `700 50px ${SANS}`; const wb = b ? x.measureText(b).width + 40 : 0, k2 = Math.min(1, 960 / (wa + wb)); let px = 512 - ((wa + wb) * k2) / 2; x.textAlign = 'left'; x.save(); x.translate(px, 68); x.scale(k2, 1); x.fillStyle = hot ? '#ffce5a' : '#ffab42'; x.font = `800 72px ${SANS}`; x.fillText(a, 0, 0); if (b) { x.fillStyle = '#8fe08a'; x.font = `700 50px ${SANS}`; x.fillText(b, wa + 40, 4); } x.restore(); x.fillStyle = this.grid; x.fillRect(0, 0, 1024, 128); this.t.needsUpdate = true; return true; }
}
