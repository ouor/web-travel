import * as THREE from 'three';
import { NOISE, U, WPOS_V } from '../../lib/materials.js';
import * as T from '../../lib/textures.js';
import { rng } from '../../lib/util.js';

/** 이 맵의 셰이더가 함께 쓰는 값. index.js 가 매 프레임 채운다: 햇살 세기, 밤 정도, 안개 정도, 카메라 가로축 */
export const V = { uSi: { value: 1 }, uNight: { value: 0 }, uMist: { value: 1 }, uShaft: { value: 1 } };

const JP = '"Yu Gothic","Meiryo","Hiragino Sans","Noto Sans JP","Noto Sans CJK JP",sans-serif', MIN = '"Yu Mincho","MS Mincho","Hiragino Mincho ProN","Noto Serif JP","Noto Serif CJK JP",serif';
export function paint(w, h, draw, { meters = 0, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (meters) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / (meters[0] ?? meters), 1 / (meters[1] ?? meters)); } return t;
}

/** 이끼·때가 끼는 재질. moss 이끼 양, lo~hi 이끼가 붙기 시작하는 기울기, grime 빗물 자국 */
export function aged(o, { moss = 0.7, lo = 0.45, hi = 0.95, grime = 0.5 } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, vertexColors: true, ...o }), uAge = { value: new THREE.Vector4(moss, lo, hi, grime) };
  m.onBeforeCompile = (s) => {
    s.uniforms.uAge = uAge;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', `#include <project_vertex>${WPOS_V}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;uniform vec4 uAge;${NOISE}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 wn=inverseTransformDirection(nonPerturbedNormal,viewMatrix); float a=n3(vWP*1.6)*.62+n3(vWP*6.3)*.38,b=n3(vWP*23.);
  float st=n2(vec2((vWP.x+vWP.z)*6.,vWP.y*.4)); diffuseColor.rgb*=1.-uAge.w*(.5*st*st+.35*(1.-a)*(.5+.5*b));
  float k=smoothstep(uAge.y,uAge.z,wn.y*.8+(a-.45)*1.5)*uAge.x; vec3 mc=mix(vec3(.035,.05,.012),vec3(.13,.165,.035),b*.6+a*.4);
  diffuseColor.rgb=mix(diffuseColor.rgb,mc,k*(.65+.35*b)); roughnessFactor=mix(roughnessFactor,1.,k); normal=normalize(mix(normal,nonPerturbedNormal,k*.6)); }`);
  };
  m.customProgramCacheKey = () => 'haison-aged'; return m;
}

/** 풀·잎 재질. 바람에 흔들리고 해를 등지면 빛이 비쳐 보인다. sway: 높이 1m 당 흔들림 */
export function foliage(o, { sway = 0.03, glow = 0.5 } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true, side: THREE.DoubleSide, ...(o.map ? { alphaTest: 0.42 } : {}), ...o }), uF = { value: new THREE.Vector2(sway, glow) };
  if (o.map) m.alphaToCoverage = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uF, uTime: U.uTime, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uSi: V.uSi });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;uniform float uTime;uniform vec2 uF;').replace('#include <project_vertex>', `{ vec3 w0=vec3(0.);
#ifdef USE_INSTANCING
 w0=instanceMatrix[3].xyz;
#endif
 // 카메라 바로 앞의 풀은 땅으로 접어 시야를 가리지 않게 한다
#ifdef USE_INSTANCING
 if(uF.x>.02) transformed*=smoothstep(.7,2.,distance(w0.xz,cameraPosition.xz));
#endif
 float g=.6+.4*sin(uTime*.35+w0.x*.06+w0.z*.05),k=uF.x*max(0.,transformed.y)*g; vec3 q=w0+transformed;
 transformed.x+=(sin(uTime*1.4+q.x*.7+q.z*.4)+.4*sin(uTime*3.7+q.x*2.+q.y))*k; transformed.z+=cos(uTime*1.1+q.z*.6+q.x*.3)*k*.7; }
#include <project_vertex>${WPOS_V}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;uniform vec2 uF;uniform vec3 uSunDir,uSunCol;uniform float uSi;')
      // 양면 카드의 뒷면이 새까맣지 않도록 법선을 뒤집지 않는다
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal*=faceDirection;')
      .replace('#include <opaque_fragment>', `{ vec3 v=normalize(vWP-cameraPosition); float b=pow(max(dot(v,uSunDir),0.),3.)*.75+.12; outgoingLight+=diffuseColor.rgb*vec3(1.05,1.1,.6)*uSunCol*uSi*b*uF.y*(.35+.65*clamp(length(reflectedLight.directDiffuse)*4.,0.,1.)); }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `haison-leaf${o.map ? 1 : 0}`; return m;
}

/** 빛바랜 간판. draw 대신 글줄만 줘도 된다. rust: 녹 정도 */
export function jsign(lines, { w = 512, h = 256, bg = '#d9d2bd', fg = '#7a2a22', size = 96, vertical = false, serif = false, border = null, rust = 0.5, seed = 1, fade = 0.35, extra = null, weight = 700, rough = true } = {}) {
  const f = serif ? MIN : JP;
  return paint(w, h, (x) => {
    const r = rng(seed); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); } extra?.(x, w, h);
    if (border) { x.strokeStyle = border; x.lineWidth = Math.max(4, h * 0.03); x.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h - h * 0.08); }
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (vertical) lines.forEach((l, c) => { const s = [...l], z = c ? size * 0.6 : size; x.font = `${weight} ${z}px ${f}`; const px = lines.length > 1 ? w * (0.66 - c * 0.42) : w / 2; s.forEach((q, i) => x.fillText(q, px, h / 2 + (i - (s.length - 1) / 2) * z * 1.08)); });
    else lines.forEach((l, i) => { const z = i ? size * 0.42 : size; x.font = `${weight} ${z}px ${f}`; x.fillText(l, w / 2, h / 2 + (lines.length > 1 ? (i ? size * (0.3 + i * 0.44) : -size * 0.3) : 0)); });
    if (!rough) return;
    x.globalCompositeOperation = bg ? 'source-over' : 'destination-out';
    if (bg) { x.fillStyle = `rgba(200,192,170,${fade})`; x.fillRect(0, 0, w, h); }
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${bg ? (r() < 0.5 ? '70,52,38' : '210,202,180') : '0,0,0'},${r() * 0.35})`; x.fillRect(r() * w, r() * h, r.range(1, 5), r.range(1, 5)); }
    for (let i = 0; i < 34 * rust; i++) { const e = r() < 0.6, px = r() * w, py = e ? (r() < 0.5 ? r() * h * 0.12 : h - r() * h * 0.12) : r() * h, q = r.range(8, h * 0.17), g = x.createRadialGradient(px, py, 0, px, py, q); g.addColorStop(0, 'rgba(84,42,20,.95)'); g.addColorStop(0.6, 'rgba(110,58,28,.7)'); g.addColorStop(1, 'rgba(110,58,28,0)'); x.fillStyle = g; x.fillRect(px - q, py - q, q * 2, q * 2); if (bg) { x.fillStyle = `rgba(96,54,30,${r.range(0.1, 0.35)})`; x.fillRect(px - 2, py, r.range(2, 6), r.range(20, h * 0.5)); } }
  });
}

const leaf = (x, px, py, a, l, w, col, vein = null) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = col; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(l * 0.25, -w, l * 0.75, -w * 0.8, l, 0); x.bezierCurveTo(l * 0.75, w * 0.8, l * 0.25, w, 0, 0); x.fill(); if (vein) { x.strokeStyle = vein; x.lineWidth = Math.max(1, w * 0.12); x.beginPath(); x.moveTo(0, 0); x.lineTo(l * 0.92, 0); x.stroke(); } x.restore(); };
const rgb = (c, k) => `rgb(${c.map((v) => Math.min(255, v * k) | 0)})`;
const TEX = {
  /** 고사리 잎: 왼쪽 밑동 → 오른쪽 끝 */
  fern: () => paint(512, 256, (x) => { const r = rng(3); x.strokeStyle = '#4b5a22'; x.lineWidth = 6; x.beginPath(); x.moveTo(0, 128); x.lineTo(500, 128); x.stroke(); for (let i = 0; i < 34; i++) { const u = i / 34, px = 14 + u * 488, l = 118 * Math.sin(Math.PI * Math.min(1, (u + 0.12) * 0.92)) ** 0.8; for (const s of [-1, 1]) { const a = s * (1.25 - u * 0.5), n = 11, k = r.range(0.8, 1.2); for (let j = 0; j < n; j++) { const t = j / n, bx = px + Math.cos(a) * l * t, by = 128 + Math.sin(a) * l * t, q = (1 - t * 0.85) * l * 0.17 + 3; for (const e of [-1, 1]) leaf(x, bx, by, a + e * 1.0, q, q * 0.36, rgb([84, 116, 40], k * (0.85 + t * 0.35))); } } } }),
  /** 삼나무 가지: 처진 바늘잎 다발 */
  cedar: () => paint(512, 256, (x) => { const r = rng(5); x.lineCap = 'round'; x.strokeStyle = '#4a3526'; x.lineWidth = 7; x.beginPath(); x.moveTo(0, 90); x.quadraticCurveTo(250, 84, 490, 150); x.stroke(); for (let i = 0; i < 420; i++) { const u = r() ** 0.9, px = u * 470, py = 90 + u * u * 55, l = r.range(40, 105) * (1 - u * 0.45), a = r.range(-0.9, 2.2), k = r.range(0.5, 1.25); for (let j = 0; j < 9; j++) { const t = j / 9, bx = px + Math.cos(a) * l * t, by = py + Math.sin(a) * l * t * 0.8 + t * t * 24; x.strokeStyle = rgb([52, 82, 40], k * (0.8 + t * 0.4)); x.lineWidth = 3.2; for (const e of [-1, 1]) { x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + Math.cos(a + e * 0.7) * 13, by + Math.sin(a + e * 0.7) * 13); x.stroke(); } } } }),
  /** 칡·담쟁이 잎 무더기 */
  ivy: () => paint(256, 256, (x) => { const r = rng(7); for (let i = 0; i < 74; i++) { const a = r() * 6.28, q = r() ** 0.72 * 92, px = 128 + Math.cos(a) * q, py = 128 + Math.sin(a) * q, l = r.range(26, 44), k = r.range(0.6, 1.25), d = r.range(0.9, 2.2); for (const e of [-0.95, 0, 0.95]) leaf(x, px, py, d + e, l * (e ? 0.8 : 1), l * 0.34, rgb([82, 108, 38], k), rgb([120, 142, 70], k * 0.9)); } }),
  /** 넓은잎 가지 */
  bush: () => paint(256, 256, (x) => { const r = rng(9); x.strokeStyle = '#4b3b28'; x.lineWidth = 3; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(128, 150); x.lineTo(r.range(40, 216), r.range(30, 220)); x.stroke(); } for (let i = 0; i < 130; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * 104; leaf(x, 128 + Math.cos(a) * q, 128 + Math.sin(a) * q, r() * 6.28, r.range(16, 27), r.range(5, 8), rgb([78, 100, 40], r.range(0.55, 1.3)), 'rgba(150,165,90,.35)'); } }),
  /** 대나무 잎 다발(아래로 처진다) */
  bamboo: () => paint(256, 256, (x) => { const r = rng(11); for (let i = 0; i < 66; i++) { const px = r.range(20, 236), py = r.range(4, 160); leaf(x, px, py, 1.57 + r.range(-0.95, 0.95), r.range(46, 86), r.range(4, 7), rgb([104, 126, 48], r.range(0.6, 1.3))); } }),
  /** 멀리 보이는 삼나무 한 그루 */
  far: () => paint(256, 512, (x) => { const r = rng(13); x.fillStyle = '#3c2e22'; x.fillRect(123, 300, 10, 212); for (let i = 0; i < 5200; i++) { const u = r(), py = 8 + u * 470, q = r.range(-1, 1), w = 4 + 104 * u ** 1.05 * (0.62 + 0.38 * ((u * 13 + (q > 0 ? 0.4 : 0) + 0.2 * Math.sin(u * 60)) % 1)) * (u > 0.88 ? 1 - (u - 0.88) * 3 : 1), px = 128 + q * w, k = r.range(0.45, 1.2) * (1 - Math.abs(q) * 0.15); x.strokeStyle = rgb([50, 74, 44], k); x.lineWidth = r.range(2, 4.5); x.beginPath(); x.moveTo(px, py); x.lineTo(px + q * 13, py + r.range(6, 17)); x.stroke(); } }),
  /** 낙엽 한 장 */
  dead: () => paint(64, 64, (x) => leaf(x, 4, 32, 0, 56, 19, '#ffffff', '#b8a892')),
  /** 찢어진 창호지. 살은 형상으로 만든다 */
  shoji: () => paint(256, 512, (x) => { const r = rng(17); for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const k = r(); if (k < 0.24) continue; const q = r.range(0.82, 1); x.fillStyle = `rgb(${205 * q | 0},${190 * q | 0},${155 * q | 0})`; const X = i * 64, Y = j * 64; if (k < 0.6) { x.beginPath(); const c = [r.range(8, 56), r.range(10, 56)]; x.moveTo(X, Y); x.lineTo(X + 64, Y); if (r() < 0.5) { x.lineTo(X + 64, Y + 64); x.lineTo(X + c[0], Y + c[1]); x.lineTo(X + c[0] * 0.5, Y + c[1] * 0.4); x.lineTo(X, Y + 64); } else { x.lineTo(X + 64, Y + c[1]); x.lineTo(X + c[0], Y + c[1] * 0.6); x.lineTo(X, Y + 64); } x.fill(); } else x.fillRect(X, Y, 64, 64); } for (let i = 0; i < 60; i++) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(120,88,48,${r() * 0.16})`; x.beginPath(); x.arc(r() * 256, r() * 512, r.range(6, 46), 0, 7); x.fill(); } }),
  tatami: () => paint(256, 512, (x, w, h) => { const r = rng(19); x.fillStyle = '#a3935f'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '70,56,28' : '196,180,126'},${r() * 0.28})`; x.fillRect(r() * w, Math.floor(r() * h / 3) * 3, r.range(8, 50), 2); } for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(52,44,24,.2)'; x.beginPath(); x.ellipse(r() * w, r() * h, r.range(12, 60), r.range(12, 50), 0, 0, 7); x.fill(); } x.fillStyle = '#2c2f22'; x.fillRect(0, 0, 11, h); x.fillRect(w - 11, 0, 11, h); }),
  /** 녹슨 골함석 */
  tin: () => paint(512, 512, (x, w, h) => { const r = rng(23); x.fillStyle = '#a7a298'; x.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const px = r() * w, py = r() * h, q = r.range(20, 110), g = x.createRadialGradient(px, py, 0, px, py, q); const c = r() < 0.6 ? '112,56,28' : '74,40,26'; g.addColorStop(0, `rgba(${c},.75)`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; for (const o of [0, w, -w]) { x.setTransform(1, 0, 0, 1, o, 0); x.fillRect(px - q, py - q, q * 2, q * 2); } x.setTransform(1, 0, 0, 1, 0, 0); } for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(82,42,22,${r() * 0.4})`; x.fillRect(r() * w, r() * h, r.range(1, 5), r.range(30, 200)); } for (let i = 0; i < w; i += 32) { const g = x.createLinearGradient(i, 0, i + 32, 0); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(0.5, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,.42)'); x.fillStyle = g; x.fillRect(i, 0, 32, h); } }, { meters: 1.3 }),
  /** 벗겨진 흙벽. 군데군데 외대가 드러난다 */
  wall: () => paint(1024, 1024, (x, w, h) => { const r = rng(29); x.fillStyle = '#7b6246'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(48,32,20,.75)'; x.lineWidth = 7; for (let i = 10; i < w; i += 34) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 6, h); x.stroke(); x.beginPath(); x.moveTo(0, i + 9); x.lineTo(w, i + 5); x.stroke(); }
    const lay = (col, n, hole) => { const c = document.createElement('canvas'); c.width = c.height = w; const y = c.getContext('2d'); y.fillStyle = col; y.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { y.fillStyle = `rgba(${r() < 0.5 ? '60,46,30' : '236,226,204'},${r() * 0.12})`; y.fillRect(r() * w, r() * h, r.range(1, 5), r.range(1, 9)); } y.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { const px = r() * w, py = r() * h, q = r.range(20, hole); y.beginPath(); for (let a = 0; a < 6.28; a += 0.32) y.lineTo(px + Math.cos(a) * q * r.range(0.6, 1.1), py + Math.sin(a) * q * r.range(0.6, 1.1)); y.fill(); } x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 10; x.shadowOffsetY = 4; x.drawImage(c, 0, 0); x.shadowColor = 'transparent'; };
    lay('#a68a62', 9, 95); lay('#cfc5ae', 17, 130); for (let i = 0; i < 70; i++) { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(60,50,36,.22)'); g.addColorStop(1, 'rgba(60,50,36,0)'); x.fillStyle = g; x.fillRect(r() * w, 0, r.range(4, 26), h); } }, { meters: 3.4 }),
};

/** 맵에서 쓰는 재질 한 벌. world.m 의 텍스처는 빌려 쓰기만 한다(맵을 떠나도 남는다) */
export function makeLook(world) {
  const { m } = world, bump = (map, s = 1.5) => ({ map, bumpMap: map, bumpScale: s }), t = Object.fromEntries(Object.entries(TEX).map(([k, f]) => [k, world.own(f())]));
  const grey = world.own(T.wood(5, [132, 121, 107])), bark = world.own(T.bark(8, [112, 82, 62])); bark.repeat.set(1.4, 0.16);
  const L = {
    t, wood: aged(bump(grey), { moss: 0.35, lo: 0.75, hi: 1.25, grime: 0.6 }), woodIn: aged(bump(m.wood.map), { moss: 0, grime: 0.5 }), dark: m.dark, board: aged(bump(grey), { moss: 0.85, lo: 0.5, hi: 0.95, grime: 0.55 }),
    tile: aged({ color: 0x5d6063, roughness: 0.7, side: THREE.DoubleSide }, { moss: 0.95, lo: 0.62, hi: 1.05, grime: 0.55 }), tin: aged({ ...bump(t.tin, 1), side: THREE.DoubleSide, roughness: 0.75 }, { moss: 0.7, lo: 0.8, hi: 1.25, grime: 0.4 }),
    wall: aged(bump(t.wall, 3), { moss: 0.35, lo: 0.25, hi: 0.75, grime: 0.5 }), stone: aged(bump(m.stone.map, 2.5), { moss: 0.95, lo: 0.3, hi: 0.85, grime: 0.45 }), stoneDry: aged(bump(m.stone.map, 2), { moss: 0.4, lo: 0.5, hi: 1.1, grime: 0.5 }),
    conc: aged(bump(m.conc.map), { moss: 0.6, lo: 0.4, hi: 0.95, grime: 0.6 }), paint: aged({ roughness: 0.6 }, { moss: 0.35, lo: 0.7, hi: 1.2, grime: 0.75 }), torii: aged({ ...bump(grey, 1.2), roughness: 0.8 }, { moss: 0.5, lo: 0.55, hi: 1.1, grime: 0.85 }),
    thatch: aged({ ...bump(m.straw.map, 3), side: THREE.DoubleSide }, { moss: 0.95, lo: 0.32, hi: 0.72, grime: 0.6 }), straw: aged({ ...bump(m.straw.map, 3), side: THREE.DoubleSide }, { moss: 0.1, grime: 0.4 }),
    cloth: aged({ roughness: 1, side: THREE.DoubleSide }, { moss: 0.15, lo: 0.6, hi: 1.2, grime: 0.7 }), tatami: aged({ map: t.tatami }, { moss: 0.25, lo: 1, hi: 1.5, grime: 0.5 }), metal: aged({ roughness: 0.55, metalness: 0.35 }, { moss: 0.1, grime: 0.7 }),
    bark: aged(bump(bark, 4), { moss: 0.75, lo: 0.32, hi: 0.95, grime: 0.55 }), glass: new THREE.MeshStandardMaterial({ color: 0x53626a, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.42, depthWrite: false }),
    shoji: new THREE.MeshStandardMaterial({ map: t.shoji, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1, vertexColors: true }), black: new THREE.MeshBasicMaterial({ color: 0x060504 }),
    blade: foliage({}, { sway: 0.07 }), fern: foliage({ map: t.fern }, { sway: 0.04 }), cedar: foliage({ map: t.cedar }, { sway: 0.004, glow: 0.35 }), ivy: foliage({ map: t.ivy }, { sway: 0.006 }), bush: foliage({ map: t.bush }, { sway: 0.012 }), bamboo: foliage({ map: t.bamboo }, { sway: 0.012 }), far: foliage({ map: t.far, alphaTest: 0.5 }, { sway: 0, glow: 0.25 }), dead: foliage({ map: t.dead }, { sway: 0, glow: 0.2 }),
    spirit: new THREE.MeshStandardMaterial({ color: 0x9aa4a8, emissive: 0x5fa0ff, emissiveIntensity: 0, roughness: 0.6 }),
    stalk: foliage({ roughness: 0.55 }, { sway: 0.012, glow: 0.1 }),
  };
  // 전선·못·집 안 가구처럼 그림자가 거의 보이지 않는 것은 그림자 단계에서 뺀다
  L.metal.userData.noCast = L.woodIn.userData.noCast = L.glass.userData.noCast = L.spirit.userData.noCast = true; Object.values(L).forEach((q) => { if (q.isMaterial && q !== m.dark) world.own(q); }); return L;
}
/** 글씨나 그림이 붙는 판 재질 */
export const decal = (world, map, o = {}) => { const m = new THREE.MeshStandardMaterial({ map, roughness: 0.8, ...o }); if (o.transparent) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.userData.noCast = true; } world.own(map); return world.own(m); };
