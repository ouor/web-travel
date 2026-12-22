import * as THREE from 'three';
import { NOISE } from '../../lib/materials.js';

const N = 256, HALF = 112;
/**
 * 축제 재질. 진짜 조명은 가까운 등불 7개뿐이라, 모든 등불이 바닥에 떨구는 빛을 텍스처 한 장에 미리 그려 두고
 * 재질마다 더해 준다. rgb 는 빛의 양, a 는 그 자리 등불의 평균 높이다.
 */
export class Festive {
  constructor(world) {
    const m = world.m; this.world = world; this.half = new Uint16Array(N * N * 4); this.extra = [];
    this.tex = world.own(new THREE.DataTexture(this.half, N, N, THREE.RGBAFormat, THREE.HalfFloatType)); this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter;
    this.u = { uLF: { value: this.tex }, uLamp: { value: 1 } };
    const std = (o) => this.patch(world.own(new THREE.MeshStandardMaterial({ roughness: 0.88, vertexColors: true, ...o }))), b = (q, s = 1.5) => ({ map: q.map, bumpMap: q.map, bumpScale: s }), D = THREE.DoubleSide;
    this.wood = std(b(m.woodIn)); this.pale = std({ ...b(m.paleIn), roughness: 0.75 }); this.plaster = std(b(m.plaster, 1)); this.stone = std(b(m.stoneIn, 2)); this.conc = std(b(m.concIn)); this.straw = std({ ...b(m.straw, 3), side: D });
    this.tile = std({ roughness: 0.55, side: D }); this.paint = std({ roughness: 0.45 }); this.gloss = std({ roughness: 0.16 }); this.metal = std({ color: 0x9aa0a6, roughness: 0.38, metalness: 0.3 }); this.matte = std({ roughness: 1 }); this.cloth = std({ roughness: 1, side: D });
    this.bark = std(b(m.bark, 3)); this.grass = std({ side: D, roughness: 0.95 });
    this.glassy = std({ roughness: 0.08, transparent: true, opacity: 0.42, side: D }); this.glassy.userData.noCast = true;
    this.shine = std({ roughness: 0.8, emissive: 0xffffff }); this.shine.userData.noCast = true; this.shine.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=vColor.rgb;'); }; this.shine.customProgramCacheKey = () => 'hanabiShine'; // 정점 색 그대로 빛나는 재질
  }
  /** 재질에 등불 지도를 덧댄다. 이미 패치된 재질(지형)에도 겹쳐 쓸 수 있다 */
  patch(mat, tag = '') {
    const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey.call(mat), u = this.u;
    mat.onBeforeCompile = (s, r) => {
      prev?.call(mat, s, r); Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFW;').replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
 vFW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
#else
 vFW=(modelMatrix*vec4(transformed,1.)).xyz;
#endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFW;uniform sampler2D uLF;uniform float uLamp;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ vec2 q=vFW.xz/${(HALF * 2).toFixed(1)}+.5; const vec2 e=vec2(${(1.2 / (HALF * 2)).toFixed(6)},0.); vec4 f=texture2D(uLF,q); float I=max(f.r,.02);
  vec3 L=normalize(vec3((texture2D(uLF,q+e.xy).r-texture2D(uLF,q-e.xy).r)/I*1.6,clamp((f.a-vFW.y)*.5,-.8,1.),(texture2D(uLF,q+e.yx).r-texture2D(uLF,q-e.yx).r)/I*1.6)+vec3(0.,.02,0.));
  float h=(vFW.y-f.a)/3.2; vec3 wn=inverseTransformDirection(normal,viewMatrix);
  reflectedLight.indirectDiffuse+=BRDF_Lambert(diffuseColor.rgb)*f.rgb*uLamp*(.38+.62*max(dot(wn,L),0.))/(1.+h*h); }`);
    };
    mat.customProgramCacheKey = () => `hanabi${tag}|${key}`; return mat;
  }
  /** 실제 등불로 쓰지 않는 빛(종이등 줄 등)도 지도에 넣는다 */
  light(p, i = 0.5, c = 0xffa95a, r = 4) { this.extra.push({ p, i, c, r }); }
  bake() {
    const acc = new Float32Array(N * N * 4), C = new THREE.Color(), px = (HALF * 2) / N;
    for (const l of [...this.world.lights.map((q) => ({ p: q.p, i: q.i * 1.5, c: q.c, r: 3 + q.r * 2.2 })), ...this.extra]) {
      C.set(l.c); const R = l.r * 2.4, k = 1 / (l.r * l.r), cx = (l.p.x + HALF) / px - 0.5, cz = (l.p.z + HALF) / px - 0.5, n = R / px;
      for (let j = Math.max(0, Math.ceil(cz - n)); j <= Math.min(N - 1, cz + n); j++) for (let i = Math.max(0, Math.ceil(cx - n)); i <= Math.min(N - 1, cx + n); i++) { const d2 = ((i - cx) ** 2 + (j - cz) ** 2) * px * px, v = l.i * Math.exp(-d2 * k), o = (j * N + i) * 4; acc[o] += v * C.r; acc[o + 1] += v * C.g; acc[o + 2] += v * C.b; acc[o + 3] += v * C.r * l.p.y; }
    }
    // 많이 겹친 곳이 하얗게 타지 않도록 눌러 담는다
    for (let o = 0; o < acc.length; o += 4) { const v = acc[o], y = v > 1e-4 ? acc[o + 3] / v : 0, k = 2.1 / (1 + v * 0.5); for (let c = 0; c < 3; c++) this.half[o + c] = THREE.DataUtils.toHalfFloat(acc[o + c] * k); this.half[o + 3] = THREE.DataUtils.toHalfFloat(y); }
    this.tex.needsUpdate = true;
  }
}

const FONT = '"HGSoeiKakupoptai","HGP創英角ﾎﾟｯﾌﾟ体","Yu Gothic","Meiryo","Hiragino Kaku Gothic ProN","Noto Sans CJK JP","Malgun Gothic",sans-serif', MINCHO = '"HGP行書体","Yu Mincho","Hiragino Mincho ProN","Noto Serif CJK JP","Batang",serif';
/** 간판·포렴·가면 그림을 한 장에 모은다. add 가 돌려준 칸을 uvTo 로 형상에 입힌다 */
export class Atlas {
  constructor(F, size = 2048) { this.S = size; this.c = document.createElement('canvas'); this.c.width = this.c.height = size; this.x = this.c.getContext('2d'); this.px = this.py = this.row = 0; this.x.fillStyle = '#888'; this.x.fillRect(0, 0, size, size);
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.mat = F.patch(F.world.own(new THREE.MeshStandardMaterial({ map: this.tex, emissiveMap: this.tex, emissive: 0xffd9a8, emissiveIntensity: 0.3, roughness: 0.95, vertexColors: true })), 'atlas'); this.vend = F.world.own(new THREE.MeshStandardMaterial({ map: this.tex, emissiveMap: this.tex, emissive: 0xffffff, emissiveIntensity: 0.34, vertexColors: true })); this.vend.userData.noCast = true; }
  add(w, h, draw) {
    const G = 6, { S, x } = this; if (this.px + w + G * 2 > S) { this.px = 0; this.py += this.row; this.row = 0; } if (this.py + h + G * 2 > S) { console.error('간판 그림판이 가득 찼어요'); return [0, 0, 1, 1]; }
    const X = this.px + G, Y = this.py + G; x.save(); x.beginPath(); x.rect(X - G, Y - G, w + G * 2, h + G * 2); x.clip(); x.translate(X, Y); draw(x, w, h); x.restore(); this.px += w + G * 2; this.row = Math.max(this.row, h + G * 2); return [X / S, 1 - (Y + h) / S, (X + w) / S, 1 - Y / S];
  }
}
export function uvTo(g, [a, b, c, d]) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, a + (c - a) * uv.getX(i), b + (d - b) * uv.getY(i)); return g; }
/** 붓글씨 느낌의 굵은 글자. 폭을 넘으면 줄여 쓴다 */
export function label(x, s, cx, cy, size, fill, { stroke = null, sw = size * 0.16, vertical = false, mincho = false, max = 1e9, gap = 1.04 } = {}) {
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; const font = (q) => { x.font = `900 ${q}px ${mincho ? MINCHO : FONT}`; }; font(size);
  if (vertical) { const c = [...s], q = Math.min(size, max / (c.length * gap)); font(q); c.forEach((ch, i) => { const y = cy + (i - (c.length - 1) / 2) * q * gap, bar = ch === 'ー'; x.save(); x.translate(cx, y); if (bar) x.rotate(Math.PI / 2); if (stroke) { x.strokeStyle = stroke; x.lineWidth = sw; x.strokeText(ch, 0, 0); } x.fillStyle = fill; x.fillText(ch, 0, 0); x.restore(); }); return; }
  const w = x.measureText(s).width; if (w > max) font((size * max) / w); if (stroke) { x.strokeStyle = stroke; x.lineWidth = sw; x.strokeText(s, cx, cy); } x.fillStyle = fill; x.fillText(s, cx, cy);
}
export { NOISE };
