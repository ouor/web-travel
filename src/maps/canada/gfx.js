import * as THREE from 'three';
import { NOISE, U, WPOS_V } from '../../lib/materials.js';
import { V3, clamp, lerp, rng } from '../../lib/util.js';
import { GRID, HALF, heights } from './layout.js';

/** 정점을 직접 쌓는 메시 만들기. 닫힌 관은 이음새 없는 법선을 갖는다 */
export class Mesher {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(p, n, u, v, c = [1, 1, 1]) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); return this.count - 1; }
  /** nu 칸으로 닫힌 고리 nv+1 개. P(i, j) => [x,y,z]. wrap: false 면 열린 판 */
  rings(nu, nv, P, { uv = (i, j) => [i / nu, j / nv], col = null, wrap = true, flip = false } = {}) {
    const g = []; for (let j = 0; j <= nv; j++) { const row = []; for (let i = 0; i <= nu; i++) row.push(wrap && i === nu ? row[0] : P(i, j)); g.push(row); }
    const o = this.count, at = (i, j) => g[clamp(j, 0, nv)][wrap ? (i + nu) % nu : clamp(i, 0, nu)];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = at(i + 1, j), b = at(i - 1, j), c = g[Math.min(nv, j + 1)][i], d = g[Math.max(0, j - 1)][i], ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = (flip ? -1 : 1) * (Math.hypot(nx, ny, nz) || 1), t = uv(i, j, g[j][i]); this.vert(g[j][i], [nx / l, ny / l, nz / l], t[0], t[1], col ? col(i, j, g[j][i]) : undefined);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (flip) this.i.push(a, c, b, b, c, d); else this.i.push(a, b, c, b, d, c); }
    return this;
  }
  /** 굵기가 변하는 관. rad(j, 각도) 도 된다. uv 는 미터 단위(둘레, 길이) */
  tube(pts, rad, seg = 6, { col = null, v0 = 0 } = {}) {
    const fr = []; let ref = null, len = [v0];
    pts.forEach((p, i) => { const t = pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(); ref ??= Math.abs(t.y) > 0.9 ? V3(1, 0, 0) : V3(0, 1, 0); const a = ref.clone().addScaledVector(t, -ref.dot(t)).normalize(); ref = a; fr.push([a, t.clone().cross(a)]); if (i) len.push(len[i - 1] + p.distanceTo(pts[i - 1])); });
    const R = typeof rad === 'function' ? rad : Array.isArray(rad) ? (j) => rad[j] : () => rad, turns = Math.max(1, Math.round(R(Math.floor(pts.length / 3), 0) * 6.283));
    return this.rings(seg, pts.length - 1, (i, j) => { const a = (i / seg) * 6.28318, [A, B] = fr[j], r = R(j, a), c = Math.cos(a) * r, s = Math.sin(a) * r, p = pts[j]; return [p.x + A.x * c + B.x * s, p.y + A.y * c + B.y * s, p.z + A.z * c + B.z * s]; }, { uv: (i, j) => [(i / seg) * turns, len[j]], col });
  }
  /** 가운데가 접힌 잎 카드. n: 면의 방향, up: 카드의 위쪽, sn(x,y,z): 음영에 쓸 법선 */
  card(c, n, up, size, sn, col, rect = [0, 0, 1, 1], fold = 0.18, asp = 1) {
    const N = n.clone().normalize(), X = V3().crossVectors(up, N).normalize(); if (!X.lengthSq()) X.set(1, 0, 0); const Y = V3().crossVectors(N, X), h = size / 2, o = this.count;
    for (const [a, b] of [[-1, -1], [0, -1], [1, -1], [-1, 1], [0, 1], [1, 1]]) { const f = a ? -fold : fold, p = [c.x + X.x * a * h * asp + Y.x * b * h + N.x * f * h, c.y + X.y * a * h * asp + Y.y * b * h + N.y * f * h, c.z + X.z * a * h * asp + Y.z * b * h + N.z * f * h]; this.vert(p, sn(p[0], p[1], p[2]), lerp(rect[0], rect[2], (a + 1) / 2), lerp(rect[1], rect[3], (b + 1) / 2), col); }
    this.i.push(o, o + 1, o + 3, o + 1, o + 4, o + 3, o + 1, o + 2, o + 4, o + 2, o + 5, o + 4);
  }
  add(geo, m = null, col = [1, 1, 1]) { const g = m ? geo.clone().applyMatrix4(m) : geo, o = this.count, P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, C = g.attributes.color; for (let k = 0; k < P.count; k++) this.vert([P.getX(k), P.getY(k), P.getZ(k)], [N.getX(k), N.getY(k), N.getZ(k)], T ? T.getX(k) : 0, T ? T.getY(k) : 0, C ? [C.getX(k) * col[0], C.getY(k) * col[1], C.getZ(k) * col[2]] : col); if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(g.index.getX(k) + o); else for (let k = 0; k < P.count; k++) this.i.push(k + o); return this; }
  geometry() {
    // 한 점으로 모인 고리는 법선이 0 이라 셰이더에서 NaN 이 된다. 위쪽을 보게 채운다
    const N = this.n; for (let k = 0; k < N.length; k += 3) if (!(Math.abs(N[k]) + Math.abs(N[k + 1]) + Math.abs(N[k + 2]) > 1e-3)) { N[k] = N[k + 2] = 0; N[k + 1] = 1; }
    const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(this.i); return g;
  }
}
export const rgb = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const curve = (ps, n) => new THREE.CatmullRomCurve3(ps.map((q) => (q.isVector3 ? q : V3(...q)))).getPoints(n);
export const radii = (rs, n) => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * (rs.length - 1), k = Math.min(rs.length - 2, Math.floor(t)); return lerp(rs[k], rs[k + 1], t - k); });

// ── 텍스처
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };
/** 잎의 오른쪽 윤곽(끝 → 잎자루). 왼쪽은 뒤집어 쓴다 */
const LEAF = {
  maple: [[0, 1], [0.12, 0.73], [0.25, 0.79], [0.2, 0.42], [0.42, 0.63], [0.47, 0.5], [0.7, 0.55], [0.61, 0.36], [0.72, 0.27], [0.4, 0.03], [0.44, -0.1], [0.04, -0.06]],
  birch: [[0, 1], [0.14, 0.72], [0.3, 0.45], [0.38, 0.2], [0.41, 0], [0.33, -0.2], [0.16, -0.33], [0.03, -0.36]],
  aspen: [[0, 0.72], [0.22, 0.55], [0.44, 0.35], [0.54, 0.08], [0.46, -0.18], [0.24, -0.32], [0.03, -0.34]],
  beech: [[0, 1], [0.12, 0.8], [0.27, 0.5], [0.32, 0.2], [0.29, -0.1], [0.16, -0.38], [0.03, -0.5]],
};
export function leaf(x, kind, px, py, s, a, fill, vein = 'rgba(70,30,10,.35)', flat = 1) {
  x.save(); x.translate(px, py); x.rotate(a); x.scale(s, -s * flat); const L = LEAF[kind]; x.beginPath(); L.forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v))); for (let i = L.length - 1; i >= 0; i--) x.lineTo(-L[i][0], L[i][1]); x.closePath(); x.fillStyle = fill; x.fill();
  if (vein) { x.strokeStyle = vein; x.lineWidth = 0.045; x.beginPath(); x.moveTo(0, -0.62); x.lineTo(0, 0.8); if (kind === 'maple') for (const q of [-1, 1]) { x.moveTo(0, -0.05); x.lineTo(q * 0.52, 0.42); x.moveTo(0, -0.05); x.lineTo(q * 0.55, 0.16); } else for (const v of [-0.1, 0.15, 0.4]) for (const q of [-1, 1]) { x.moveTo(0, v); x.lineTo(q * 0.26, v + 0.2); } x.stroke(); }
  x.restore();
}
/** 색과 투명도를 따로 그려, 투명한 곳에도 잎 색이 남게 한다(가장자리의 검은 테 방지) */
function cutout(w, h, bg, draw) {
  const c = canvas(w, h), a = canvas(w, h); c.fillStyle = bg; c.fillRect(0, 0, w, h); draw(c); draw(a); const C = c.getImageData(0, 0, w, h).data, A = a.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (y * w + x) * 4, d = ((h - 1 - y) * w + x) * 4; out[d] = C[s]; out[d + 1] = C[s + 1]; out[d + 2] = C[s + 2]; out[d + 3] = A[s + 3]; }
  const t = new THREE.DataTexture(out, w, h); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
/** 잔가지에 달린 잎 뭉치. 밝은 색으로 그려 두고 나무마다 다른 색을 곱한다 */
export const foliageTex = (kind, seed, n = 58, size = [30, 44]) => cutout(512, 512, '#d9b48c', (x) => {
  const r = rng(seed); x.lineCap = 'round';
  const tw = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28 + r.range(-0.3, 0.3), L = r.range(120, 205), pts = []; for (let k = 0; k <= 5; k++) pts.push([256 + Math.cos(a + k * 0.05) * L * (k / 5), 256 + Math.sin(a + k * 0.05) * L * (k / 5)]); tw.push(pts); x.strokeStyle = '#6a5140'; x.lineWidth = 3.2; x.beginPath(); pts.forEach((p, k) => (k ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); }
  for (let i = 0; i < n * 2; i++) { const p = r.pick(tw)[Math.floor(1 + r() * 5)], s = r.range(...size), px = clamp(p[0] + r.range(-46, 46), s + 3, 509 - s), py = clamp(p[1] + r.range(-46, 46), s + 3, 509 - s), k = i < n ? r.range(0.55, 0.8) : r.range(0.82, 1.06), w = r(); // 뒤쪽 잎은 어둡게
    leaf(x, kind, px, py, s, Math.atan2(py - 256, px - 256) + 1.57 + r.range(-0.8, 0.8), `rgb(${Math.min(255, 250 * k)},${lerp(205, 246, w) * k | 0},${lerp(165, 215, w) * k | 0})`, 'rgba(120,60,30,.3)', r.range(0.6, 1)); }
});
/** 침엽수 가지: 왼쪽(줄기) → 오른쪽(끝) */
export const needleTex = (seed, { len = [16, 34], n = 1500, droop = 0.5 } = {}) => cutout(512, 256, '#56684a', (x) => {
  const r = rng(seed); x.lineCap = 'round'; const twigs = [[[0, 128], [500, 128]]]; for (let i = 0; i < 26; i++) { const u = r.range(0.04, 0.9), q = i % 2 ? 1 : -1, L = lerp(118, 26, u) * r.range(0.75, 1.05); twigs.push([[u * 490, 128], [Math.min(506, u * 490 + L * 0.95), 128 + q * L]]); }
  for (const [a, b] of twigs) { x.strokeStyle = '#54402e'; x.lineWidth = 3; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); }
  for (let i = 0; i < n * 2.6; i++) { const [a, b] = twigs[i % 3 ? 1 + Math.floor(r() * 26) : 0], t = r(), px = lerp(a[0], b[0], t), py = lerp(a[1], b[1], t), d = Math.atan2(b[1] - a[1], b[0] - a[0]) + (r() < 0.5 ? -1 : 1) * r.range(droop * 0.5, droop * 1.8), l = r.range(...len) * (1 - 0.4 * t), k = r.range(0.55, 1.2); x.strokeStyle = `rgb(${150 * k | 0},${172 * k | 0},${128 * k | 0})`; x.lineWidth = r.range(1.6, 3); x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(d) * l, py + Math.sin(d) * l); x.stroke(); }
});
/** 고사리 잎 한 장: 아래(뿌리) → 위(끝) */
export const fernTex = () => cutout(256, 512, '#b09058', (x) => {
  const r = rng(61); x.lineCap = 'round'; x.strokeStyle = '#8a6a3c'; x.lineWidth = 5; x.beginPath(); x.moveTo(128, 512); x.lineTo(128, 8); x.stroke();
  for (let i = 0; i < 30; i++) { const y = 440 - i * 14.6, L = 118 * Math.sin(Math.min(1, (i + 3) / 11) * 1.57) * (1 - (i / 31) ** 1.7) + 5; for (const s of [-1, 1]) for (let k = 0; k < 12; k++) { const u = (k + 0.4) / 12, px = 128 + s * L * u, py = y - L * u * 0.28, l = 11 * (1 - u * 0.75) + 2, c = r.range(0.72, 1.1); x.fillStyle = `rgb(${225 * c | 0},${205 * c | 0},${150 * c | 0})`; for (const q of [-1, 1]) { x.beginPath(); x.ellipse(px, py + q * l * 0.5, 3.6, l * 0.62, s * 0.35, 0, 7); x.fill(); } } }
});
/** 낱장 잎 네 가지를 모은 그림(2x2) */
export const leafAtlas = () => cutout(256, 256, '#c79a68', (x) => { [['maple', 32, 78], ['birch', 160, 74], ['aspen', 32, 198], ['beech', 160, 196]].forEach(([k, px, py]) => { leaf(x, k, px + 32, py, 52, 0, '#fff0d8', 'rgba(110,55,25,.55)'); x.strokeStyle = '#a8763e'; x.lineWidth = 3; x.beginPath(); x.moveTo(px + 32, py + 6); x.lineTo(px + 35, py + 46); x.stroke(); }); });

const repeat = (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const blot = (x, w, h, r, n, col, a, s0, s1, sy = 1) => { for (let i = 0; i < n; i++) { const px = r() * w, py = r() * h, s = r.range(s0, s1); for (const ox of [0, w, -w]) for (const oy of [0, h, -h]) { x.save(); x.translate(px + ox, py + oy); x.scale(1, sy); const q = x.createRadialGradient(0, 0, 0, 0, 0, s); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); x.fillStyle = q; x.fillRect(-s, -s, s * 2, s * 2); x.restore(); } } };
/** 나무껍질. uv 1 = 약 1m */
export function barkTex(kind) {
  const w = 512, h = 512, x = canvas(w, h), r = rng(kind.length * 7 + kind.charCodeAt(0)); const base = { maple: [122, 113, 102], birch: [226, 219, 206], yellow: [176, 140, 92], conifer: [104, 84, 70], cedar: [128, 104, 84] }[kind]; x.fillStyle = `rgb(${base})`; x.fillRect(0, 0, w, h);
  const wrapX = (f) => { for (const o of [0, w, -w]) for (const q of [0, h, -h]) { x.save(); x.translate(o, q); f(); x.restore(); } };
  if (kind === 'birch' || kind === 'yellow') {
    blot(x, w, h, r, 26, kind === 'birch' ? '196,176,150' : '122,86,48', 0.3, 30, 120, 0.45); blot(x, w, h, r, 20, kind === 'birch' ? '250,246,238' : '226,190,132', 0.45, 30, 110, 0.4);
    for (let i = 0; i < 190; i++) { const px = r() * w, py = r() * h, l = r.range(8, 62), t = r.range(1, 3.4), a = r.range(0.35, 0.9); wrapX(() => { x.fillStyle = `rgba(${kind === 'birch' ? '58,46,40' : '70,42,22'},${a})`; x.beginPath(); x.ellipse(px, py, l / 2, t, 0, 0, 7); x.fill(); }); } // 가로로 난 숨구멍
    for (let i = 0; i < 22; i++) { const px = r() * w, py = r() * h, l = r.range(40, 150), d = r.range(8, 24); wrapX(() => { x.fillStyle = kind === 'birch' ? 'rgba(206,158,118,.75)' : 'rgba(214,168,104,.7)'; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + l / 2, py + d * 1.7, px + l, py); x.quadraticCurveTo(px + l / 2, py + d * 0.5, px, py); x.fill(); x.strokeStyle = 'rgba(60,40,28,.6)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(px, py + 1); x.quadraticCurveTo(px + l / 2, py + d * 1.75, px + l, py + 1); x.stroke(); }); } // 벗겨진 껍질
    if (kind === 'birch') for (let i = 0; i < 5; i++) { const px = r() * w, py = r() * h, s = r.range(14, 34); wrapX(() => { x.fillStyle = 'rgba(38,30,27,.88)'; x.beginPath(); x.moveTo(px - s * 1.5, py + s * 0.7); x.quadraticCurveTo(px, py - s * 0.9, px + s * 1.5, py + s * 0.7); x.quadraticCurveTo(px, py + s * 0.1, px - s * 1.5, py + s * 0.7); x.fill(); }); }
  } else {
    blot(x, w, h, r, 24, '60,52,44', 0.25, 30, 110, 2); blot(x, w, h, r, 16, '176,168,150', 0.22, 20, 80, 2);
    const plates = kind === 'conifer' ? 520 : kind === 'cedar' ? 260 : 300; for (let i = 0; i < plates; i++) { const px = r() * w, py = r() * h, W = kind === 'conifer' ? r.range(12, 30) : r.range(10, 26), H = kind === 'conifer' ? r.range(12, 34) : r.range(60, 210), k = r.range(0.7, 1.28), e = r.range(-7, 7); wrapX(() => { x.fillStyle = `rgba(${base.map((c) => c * k | 0)},.85)`; x.strokeStyle = 'rgba(28,20,15,.62)'; x.lineWidth = r.range(1.5, 1.6); x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + W * 0.7 + e, py + H * 0.2, px + W * 0.5, py + H); x.quadraticCurveTo(px - W * 0.6 + e, py + H * 0.7, px, py); x.fill(); x.stroke(); }); }
    if (kind === 'maple') for (let i = 0; i < 60; i++) { const px = r() * w, py = r() * h, s = r.range(5, 20); wrapX(() => { x.fillStyle = `rgba(${r.pick(['168,176,150', '140,152,120', '190,190,176'])},.4)`; x.beginPath(); x.ellipse(px, py, s, s * 0.8, 0, 0, 7); x.fill(); }); } // 지의류
  }
  const t = new THREE.CanvasTexture(x.canvas); t.colorSpace = THREE.SRGBColorSpace; return repeat(t);
}
/** 낙엽이 겹겹이 깔린 바닥(색 + 법선). 한 장이 3.2m */
export function litterTex() {
  const N = 1024, x = canvas(N, N), h = canvas(N, N), r = rng(5); x.fillStyle = '#2e2016'; x.fillRect(0, 0, N, N); h.fillStyle = '#202020'; h.fillRect(0, 0, N, N);
  const old = ['#6b4528', '#553621', '#7f5733', '#8d6a42', '#4a2f1e', '#79502f', '#9a784e'], fresh = ['#b8421c', '#c9651f', '#d08a2c', '#a5301c', '#c79a3a', '#b9562a', '#8f2a1c'], n = 5200;
  for (let i = 0; i < n; i++) { const q = i / n, kind = r.pick(['maple', 'maple', 'maple', 'birch', 'aspen', 'beech']), s = r.range(15, 25) * (kind === 'maple' ? 1.05 : 0.7), px = r() * N, py = r() * N, a = r() * 6.283, fl = r.range(0.6, 1), c = new THREE.Color(r() < 0.12 + 0.42 * q ? r.pick(fresh) : r.pick(old)); c.multiplyScalar(lerp(0.4, 1, q) * r.range(0.8, 1.12)); const g = Math.floor(40 + q * 150 + r() * 50);
    for (const ox of [0, N, -N]) for (const oy of [0, N, -N]) { if (px + ox < -30 || px + ox > N + 30 || py + oy < -30 || py + oy > N + 30) continue; leaf(x, kind, px + ox + 2.5, py + oy + 3, s, a, 'rgba(14,8,4,.5)', null, fl); leaf(x, kind, px + ox, py + oy, s, a, `#${c.getHexString()}`, 'rgba(40,18,6,.4)', fl); leaf(h, kind, px + ox, py + oy, s, a, `rgb(${g},${g},${g})`, `rgba(0,0,0,.35)`, fl); } }
  const H = h.getImageData(0, 0, N, N).data, out = new Uint8Array(N * N * 4), at = (i, j) => H[(((j + N) % N) * N + ((i + N) % N)) * 4]; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (j * N + i) * 4, dx = at(i - 1, j) - at(i + 1, j), dy = at(i, j - 1) - at(i, j + 1); out[k] = clamp(128 + dx * 0.9, 0, 255); out[k + 1] = clamp(128 + dy * 0.9, 0, 255); out[k + 2] = H[k]; out[k + 3] = 255; }
  const map = new THREE.CanvasTexture(x.canvas); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; const nor = new THREE.DataTexture(out, N, N); nor.generateMipmaps = true; nor.minFilter = THREE.LinearMipmapLinearFilter; nor.magFilter = THREE.LinearFilter; nor.needsUpdate = true; return [repeat(map), repeat(nor)];
}

// ── 셰이더 공용
/** 지형 높이표를 읽는 GLSL. 메시와 같은 삼각형으로 보간한다 */
export const TERRAIN_GLSL = `uniform highp sampler2D uHT;uniform sampler2D uSplat;
float terrainH(vec2 p){vec2 q=clamp((p+${HALF}.)*${(GRID / HALF / 2).toFixed(1)},0.,${GRID - 1}.999);ivec2 i=ivec2(q);vec2 f=fract(q);float a=texelFetch(uHT,i,0).r,b=texelFetch(uHT,i+ivec2(1,0),0).r,c=texelFetch(uHT,i+ivec2(0,1),0).r,d=texelFetch(uHT,i+ivec2(1,1),0).r;return f.x+f.y<1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}
vec4 splat(vec2 p){return texture2D(uSplat,(p+${HALF}.)/${HALF * 2}.*${(GRID / (GRID + 1)).toFixed(6)}+${(0.5 / (GRID + 1)).toFixed(6)});}`;
export function heightTexture() { const t = new THREE.DataTexture(heights(), GRID + 1, GRID + 1, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; return t; }
/** 맵 전체가 함께 쓰는 셰이더 값 */
export const makeUniforms = () => ({ uTime: U.uTime, uWind: { value: 1 }, uPl: { value: V3(0, -99, 0) }, uCam: { value: V3() }, uFwd: { value: new THREE.Vector2(0, 1) }, uHT: { value: null }, uSplat: { value: null }, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uSkyHi: U.uSkyHi, uSkyLo: U.uSkyLo, uSi: { value: 1 }, uAmb: { value: new THREE.Color() } });

const LAMBERT = () => THREE.ShaderChunk.lights_lambert_pars_fragment;
/** 잎이 빛을 통과시키는 램버트 조명: 해를 마주 보면 잎이 속에서부터 빛난다 */
export function translucent(s, k = 1) {
  const src = LAMBERT(), from = src.indexOf('void RE_Direct_Lambert'), to = src.indexOf('}', from) + 1; if (from < 0) throw new Error('램버트 셰이더 구조가 달라졌습니다.');
  s.fragmentShader = s.fragmentShader.replace('#include <lights_lambert_pars_fragment>', `${src.slice(0, from)}void RE_Direct_Lambert(const in IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in LambertMaterial material,inout ReflectedLight reflectedLight){
 float nl=dot(geometryNormal,directLight.direction),front=saturate(nl*.7+.3),thru=saturate(-nl)*.35+pow(saturate(dot(-geometryViewDir,directLight.direction)),3.)*${(1.15 * k).toFixed(3)}; vec3 dc=max(material.diffuseColor,vec3(0.));
 reflectedLight.directDiffuse+=directLight.color*(front*BRDF_Lambert(dc)+thru*BRDF_Lambert(pow(dc,vec3(1.25))*1.5));}${src.slice(to)}`);
}
const WORLD0 = `vec3 w0=vec3(0.);
#ifdef USE_INSTANCING
 w0=instanceMatrix[3].xyz;
#endif
`;
/** 바람에 흔들리는 잎 카드 재질. flutter: 잎 떨림, sway: 나무 전체의 흔들림, glow: 비쳐 드는 빛 */
export function leafMaterial(uni, map, { flutter = 0.05, sway = 0.0016, glow = 1, test = 0.42 } = {}) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: test }); m.alphaToCoverage = true; m.customProgramCacheKey = () => `canadaLeaf${flutter}|${sway}|${glow}`;
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = uni.uTime; s.uniforms.uWind = uni.uWind; translucent(s, glow);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime,uWind;varying vec3 vWP;').replace('#include <begin_vertex>', `#include <begin_vertex>
{${WORLD0} float g=.6+.4*sin(uTime*.5+w0.x*.05+w0.z*.04);float h=max(0.,position.y);vec3 q=position+w0;
 transformed.x+=(sin(uTime*1.1+w0.x*.4+w0.z*.3)*h*${sway.toFixed(4)}+sin(uTime*2.7+dot(q,vec3(1.7,.9,1.3)))*${flutter.toFixed(3)}*g)*uWind;transformed.y+=sin(uTime*3.3+dot(q,vec3(1.1,2.3,1.9)))*${(flutter * 0.6).toFixed(3)}*g*uWind;transformed.z+=(cos(uTime*.9+w0.z*.4)*h*${sway.toFixed(4)}+cos(uTime*2.3+dot(q,vec3(1.3,1.1,1.7)))*${flutter.toFixed(3)}*g)*uWind;}`).replace('#include <project_vertex>', `#include <project_vertex>${WPOS_V}`);
    // 멀어질수록 밉맵 때문에 잎이 성겨지는 것을 보정하고, 카메라에 닿을 만큼 가까운 잎은 지운다
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <map_fragment>', `#include <map_fragment>
{vec2 px=vMapUv*vec2(textureSize(map,0));vec2 a=dFdx(px),b=dFdy(px);float lod=max(0.,.5*log2(max(dot(a,a),dot(b,b))));diffuseColor.a*=1.+min(lod,5.)*.28;float cd=distance(vWP,cameraPosition);diffuseColor.a*=smoothstep(.35,1.3,cd);}`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal+vec3(1e-5));vec3 nonPerturbedNormal=normal;'); // 양면 카드라도 바깥으로 부푼 법선을 그대로 쓴다
  };
  return m;
}
/** 위쪽 면과 밑동에 이끼가 끼는 재질 패치 */
export function mossy(m, { moss = 1, foot = 0, lo = 0.35, hi = 0.8, rock = false } = {}) {
  m.customProgramCacheKey = () => `canadaMoss${moss}|${foot}|${lo}|${hi}|${rock}`;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying float vLY;').replace('#include <project_vertex>', `vLY=position.y;\n#include <project_vertex>${WPOS_V}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying float vLY;${NOISE}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 wn=inverseTransformDirection(nonPerturbedNormal,viewMatrix); float a=n3(vWP*1.7),b=n3(vWP*7.),c=n3(vWP*38.); float nz=a*.6+b*.4;
${rock ? `  float g1=n3(vWP*vec3(26.,30.,26.)),band=n3(vWP*vec3(.9,2.6,.9)+4.); diffuseColor.rgb*=mix(vec3(.72,.70,.70),vec3(1.12,1.02,.95),band)*(.7+.5*g1); // 분홍빛 도는 화강암과 지의류
  float l1=smoothstep(.62,.7,n3(vWP*3.1+9.)+(c-.5)*.16),l2=smoothstep(.66,.72,n3(vWP*4.3+31.)+(c-.5)*.14); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.47,.36)*(.7+.5*c),l1*.75); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.32,.08)*(.7+.5*c),l2*.6);` : ''}
  float k=smoothstep(${lo.toFixed(2)},${hi.toFixed(2)},wn.y+(nz-.5)*1.1)*${moss.toFixed(2)};${foot ? ` k=max(k,smoothstep(.25,.8,(1.-smoothstep(.0,${foot.toFixed(2)},vLY))+(nz-.62)*1.2)*.95);` : ''}
  vec3 mc=mix(vec3(.030,.052,.008),vec3(.135,.17,.028),c*.75+b*.25)*(.75+.6*a); diffuseColor.rgb=mix(diffuseColor.rgb,mc,k); roughnessFactor=mix(roughnessFactor,1.,k);
  vec3 e=vec3(.012,0.,0.),p=vWP*30.; vec3 gr=vec3(n3((vWP+e.xyy)*38.)-c,n3((vWP+e.yxy)*38.)-c,n3((vWP+e.yyx)*38.)-c); normal=normalize(mix(normal,normalize(nonPerturbedNormal-(viewMatrix*vec4(gr,0.)).xyz*1.1),k*.8)); }`);
  };
  return m;
}
export function makeMats(world, uni) {
  const bark = (k, foot = 1.5) => { const map = barkTex(k); return mossy(new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: k === 'birch' ? 1.2 : 3.5, roughness: 0.94, vertexColors: true }), { moss: 0.55, foot, lo: 0.5, hi: 0.95 }); };
  const wood = world.m.wood, clone = (src, o) => { const c = new THREE.MeshStandardMaterial({ map: src.map, bumpMap: src.bumpMap, bumpScale: 1.5, roughness: 0.9, vertexColors: true }); return mossy(c, o); };
  const maple = foliageTex('maple', 3), birch = foliageTex('birch', 9, 105, [17, 27]), needle = needleTex(4), soft = needleTex(8, { len: [9, 20], n: 2300, droop: 0.9 });
  const M = {
    maple: leafMaterial(uni, maple), birch: leafMaterial(uni, birch, { flutter: 0.07 }), needle: leafMaterial(uni, needle, { flutter: 0.02, sway: 0.0012, glow: 0.35 }), soft: leafMaterial(uni, soft, { flutter: 0.03, sway: 0.0014, glow: 0.6 }), fern: leafMaterial(uni, fernTex(), { flutter: 0.018, sway: 0.03, glow: 0.8 }),
    bMaple: bark('maple', 2.4), bBirch: bark('birch', 0.9), bYellow: bark('yellow', 1.8), bConifer: bark('conifer', 1.8), bCedar: bark('cedar', 2),
    log: bark('maple', 0), rock: mossy(new THREE.MeshStandardMaterial({ color: 0x8f8580, roughness: 0.92, vertexColors: true }), { rock: true, lo: 0.55, hi: 1.05 }), stem: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    plank: clone(wood, { moss: 0.3, lo: 0.75, hi: 1.3 }), skin: new THREE.MeshStandardMaterial({ roughness: 0.62, vertexColors: true, side: THREE.DoubleSide }), fur: new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true }),
  };
  mossy(M.log, { moss: 1, lo: 0.1, hi: 0.75 }); Object.values(M).forEach((m) => world.own(m)); for (const m of Object.values(M)) if (m.map && m.map !== wood.map) world.own(m.map); return M;
}
