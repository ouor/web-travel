import * as THREE from 'three';
import { U } from '../../lib/materials.js';
import { V3, clamp, lerp, rng } from '../../lib/util.js';
import { GH, GS, GW, GX, GZ } from './layout.js';

export const rgb = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const curve = (ps, n) => new THREE.CatmullRomCurve3(ps.map((q) => (q.isVector3 ? q : V3(...q)))).getPoints(n);

/** 정점을 직접 쌓는 메시 만들기. 닫힌 고리는 이음새 없는 법선을 갖는다 */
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
  /** 굵기가 변하는 관. rad(j, 각도) 도 된다 */
  tube(pts, rad, seg = 6, { col = null, cap = false } = {}) {
    const fr = [], len = [0]; let ref = null;
    pts.forEach((p, i) => { const t = pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(); ref ??= Math.abs(t.y) > 0.9 ? V3(1, 0, 0) : V3(0, 1, 0); const a = ref.clone().addScaledVector(t, -ref.dot(t)).normalize(); ref = a; fr.push([a, t.clone().cross(a)]); if (i) len.push(len[i - 1] + p.distanceTo(pts[i - 1])); });
    const R = typeof rad === 'function' ? rad : Array.isArray(rad) ? (j) => rad[j] : () => rad, turns = Math.max(1, Math.round(R(Math.floor(pts.length / 3), 0) * 6.283)), n = pts.length - 1, e = cap ? 1 : 0;
    const at = (i, j) => { const k = clamp(j - e, 0, n), a = (i / seg) * 6.28318, [A, B] = fr[k], r = j < e || j > n + e ? 0.001 : R(k, a), c = Math.cos(a) * r, s = Math.sin(a) * r, p = pts[k]; return [p.x + A.x * c + B.x * s, p.y + A.y * c + B.y * s, p.z + A.z * c + B.z * s]; };
    return this.rings(seg, n + e * 2, at, { uv: (i, j) => [(i / seg) * turns, len[clamp(j - e, 0, n)]], col: col && ((i, j, p) => col(i, clamp(j - e, 0, n), p)) });
  }
  /** 둥근 선반 깎기. prof: [[반지름, 높이]...] */
  lathe(prof, seg, m = null, col = [1, 1, 1], sq = null) {
    const n = prof.length - 1, tip = Math.min(prof[0][0], prof[n][0]) < 0.03; let S = prof[n][0] * prof[n][1] - prof[0][0] * prof[0][1]; for (let i = 0; i < n; i++) S += prof[i][0] * prof[i + 1][1] - prof[i + 1][0] * prof[i][1]; if (tip && S < 0) { prof = [...prof].reverse(); if (typeof col === 'function') { const f = col; col = (i, j, p) => f(i, n - j, p); } } // 속이 찬 물건은 어느 쪽부터 적어도 바깥이 겉이 되게
    const o = this.count; this.rings(seg, prof.length - 1, (i, j) => { const a = (i / seg) * 6.28318, r = prof[j][0]; return [Math.cos(a) * r * (sq ? sq[0] : 1), prof[j][1], Math.sin(a) * r * (sq ? sq[1] : 1)]; }, { flip: true, uv: (i, j) => [(i / seg) * Math.max(1, Math.round(prof[0][0] * 6.28)), prof[j][1]], col: typeof col === 'function' ? col : () => col }); if (m) this.warp(o, m); return this; }
  /** o 번째 정점부터 행렬을 곱한다 */
  warp(o, m) { const v = V3(), nm = new THREE.Matrix3().getNormalMatrix(m); for (let k = o; k < this.count; k++) { v.set(this.p[k * 3], this.p[k * 3 + 1], this.p[k * 3 + 2]).applyMatrix4(m); this.p[k * 3] = v.x; this.p[k * 3 + 1] = v.y; this.p[k * 3 + 2] = v.z; v.set(this.n[k * 3], this.n[k * 3 + 1], this.n[k * 3 + 2]).applyMatrix3(nm).normalize(); this.n[k * 3] = v.x; this.n[k * 3 + 1] = v.y; this.n[k * 3 + 2] = v.z; } return this; }
  /** 모서리를 살짝 굴린 상자. 가운데가 원점, 크기는 전체 폭. 면마다 색이 조금씩 다르다 */
  block(w, h, d, m, col = [1, 1, 1], bev = 0.03) {
    const o = this.count, b = Math.min(bev, w / 3, h / 3, d / 3), X = w / 2, Y = h / 2, Z = d / 2, q = [], f = (ax, s) => { // 면 여섯 장을 안쪽으로 줄여 놓고 사이를 비스듬한 띠로 잇는다
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const p = [0, 0, 0], H = [X, Y, Z], B = (ax + 1) % 3, C = (ax + 2) % 3; p[ax] = s * H[ax]; p[B] = u * s * (H[B] - b); p[C] = v * (H[C] - b); return p; }), n = [0, 0, 0]; n[ax] = s; const B = (ax + 1) % 3, C = (ax + 2) % 3, k = c.map((p) => { const nn = [0, 0, 0]; nn[ax] = s * 1; nn[B] = Math.sign(p[B]) * 0.32; nn[C] = Math.sign(p[C]) * 0.32; const l = Math.hypot(...nn); return this.vert(p, nn.map((v) => v / l), p[ax === 0 ? 2 : 0], p[ax === 1 ? 2 : 1], col); }); this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); q.push([ax, s, c, k]); };
    for (const ax of [0, 1, 2]) for (const s of [-1, 1]) f(ax, s);
    const find = (p) => { for (const [ax, s, c, k] of q) for (let i = 0; i < 4; i++) if (c[i] === p) return k[i]; return 0; }, near = (ax, s, sg) => { const e = q.find((v) => v[0] === ax && v[1] === s), i = e[2].findIndex((p) => [0, 1, 2].every((a) => a === ax || Math.sign(p[a]) === sg[a])); return e[3][i]; };
    for (const [a, b2, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const s of [-1, 1]) for (const t of [-1, 1]) { const g = (k, u) => { const sg = [0, 0, 0]; sg[a] = s; sg[b2] = t; sg[c] = u; return near(k, k === a ? s : t, sg); }, A = g(a, -1), B = g(a, 1), C = g(b2, 1), D = g(b2, -1); if (s * t > 0) this.i.push(A, D, C, A, C, B); else this.i.push(A, C, D, A, B, C); }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const sg = [x, y, z], A = near(0, x, sg), B = near(1, y, sg), C = near(2, z, sg); if (x * y * z > 0) this.i.push(A, B, C); else this.i.push(A, C, B); }
    if (m) this.warp(o, m); return this;
  }
  /** 가운데가 접힌 잎 카드. n: 면의 방향, up: 카드의 위쪽, sn(x,y,z): 음영에 쓸 법선 */
  card(c, n, up, size, sn, col, rect = [0, 0, 1, 1], fold = 0.18, asp = 1) {
    const N = n.clone().normalize(), X = V3().crossVectors(up, N).normalize(); if (!X.lengthSq()) X.set(1, 0, 0); const Y = V3().crossVectors(N, X), h = size / 2, o = this.count;
    for (const [a, b] of [[-1, -1], [0, -1], [1, -1], [-1, 1], [0, 1], [1, 1]]) { const f = a ? -fold : fold, p = [c.x + X.x * a * h * asp + Y.x * b * h + N.x * f * h, c.y + X.y * a * h * asp + Y.y * b * h + N.y * f * h, c.z + X.z * a * h * asp + Y.z * b * h + N.z * f * h]; this.vert(p, sn(p[0], p[1], p[2]), lerp(rect[0], rect[2], (a + 1) / 2), lerp(rect[1], rect[3], (b + 1) / 2), col); }
    this.i.push(o, o + 1, o + 3, o + 1, o + 4, o + 3, o + 1, o + 2, o + 4, o + 2, o + 5, o + 4);
  }
  add(geo, m = null, col = [1, 1, 1]) { const o = this.count, P = geo.attributes.position, N = geo.attributes.normal, T = geo.attributes.uv, C = geo.attributes.color; for (let k = 0; k < P.count; k++) this.vert([P.getX(k), P.getY(k), P.getZ(k)], [N.getX(k), N.getY(k), N.getZ(k)], T ? T.getX(k) : 0, T ? T.getY(k) : 0, C ? [C.getX(k) * col[0], C.getY(k) * col[1], C.getZ(k) * col[2]] : col); if (geo.index) for (let k = 0; k < geo.index.count; k++) this.i.push(geo.index.getX(k) + o); else for (let k = 0; k < P.count; k++) this.i.push(k + o); return m ? this.warp(o, m) : this; }
  /** 다른 Mesher 를 옮겨 붙인다 */
  join(M, m = null) { const o = this.count; for (const k of ['p', 'n', 'u', 'c']) for (const v of M[k]) this[k].push(v); for (const v of M.i) this.i.push(v + o); return m ? this.warp(o, m) : this; }
  geometry() {
    const N = this.n; for (let k = 0; k < N.length; k += 3) if (!(Math.abs(N[k]) + Math.abs(N[k + 1]) + Math.abs(N[k + 2]) > 1e-3)) { N[k] = N[k + 2] = 0; N[k + 1] = 1; } // 한 점으로 모인 고리의 법선은 0 이라 NaN 이 된다
    const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(this.i); return g;
  }
  mesh(parent, mat, { cast = true, receive = true } = {}) { if (!this.i.length) return null; const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = cast; m.receiveShadow = receive; m.matrixAutoUpdate = false; parent.add(m); return m; }
}

// ── 텍스처
export const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };
const finish = (t, wrap = true, srgb = true) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
/** 어느 쪽으로든 이어지게 가장자리를 넘는 붓질을 반대편에도 그린다 */
export const tiled = (x, N, px, py, s, f) => { for (const a of [0, N, -N]) for (const b of [0, N, -N]) { if (px + a < -s || px + a > N + s || py + b < -s || py + b > N + s) continue; x.save(); x.translate(px + a, py + b); f(x); x.restore(); } };
/** 붓결. R 굵은 붓질, G 잔 붓질, B 부드러운 얼룩(이어지는 잡음) */
function brushTex() {
  const N = 512, r = rng(12), lay = (n, l, w, a) => { const x = canvas(N); x.fillStyle = '#808080'; x.fillRect(0, 0, N, N); x.lineCap = 'round'; for (let i = 0; i < n; i++) { const L = r.range(...l), W = r.range(...w), v = r() < 0.5 ? r.range(20, 100) : r.range(150, 240), an = r.range(-0.5, 0.5) + (r() < 0.25 ? 1.57 : 0), al = r.range(a * 0.4, a); tiled(x, N, r() * N, r() * N, L + W, (c) => { c.rotate(an); c.strokeStyle = `rgba(${v | 0},${v | 0},${v | 0},${al})`; c.lineWidth = W; c.beginPath(); c.moveTo(-L / 2, 0); c.quadraticCurveTo(0, L * 0.12, L / 2, 0); c.stroke(); }); } return x.getImageData(0, 0, N, N).data; };
  const A = lay(900, [40, 110], [14, 34], 0.5), B = lay(2600, [10, 46], [2, 7], 0.55), out = new Uint8Array(N * N * 4), lat = [4, 8, 16, 32].map((n) => ({ n, v: Float32Array.from({ length: n * n }, () => r()) })), H = new Float32Array(N * N); let lo = 9, hi = -9;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0, a = 0.55; for (const { n, v } of lat) { const u = (i / N) * n, w = (j / N) * n, x0 = Math.floor(u), y0 = Math.floor(w); let f = u - x0, g = w - y0; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const x1 = (x0 + 1) % n, y1 = (y0 + 1) % n; s += a * ((v[y0 * n + x0] * (1 - f) + v[y0 * n + x1] * f) * (1 - g) + (v[y1 * n + x0] * (1 - f) + v[y1 * n + x1] * f) * g); a *= 0.5; } H[j * N + i] = s; if (s < lo) lo = s; if (s > hi) hi = s; }
  for (let k = 0; k < N * N; k++) { out[k * 4] = A[k * 4]; out[k * 4 + 1] = B[k * 4]; out[k * 4 + 2] = ((H[k] - lo) / (hi - lo)) * 255; out[k * 4 + 3] = 255; } return finish(new THREE.DataTexture(out, N, N), true, false);
}
/** 색과 투명도를 따로 그려, 투명한 곳에도 잎 색이 남게 한다 */
export function cutout(w, h, bg, draw) {
  const c = canvas(w, h), a = canvas(w, h); c.fillStyle = bg; c.fillRect(0, 0, w, h); draw(c); draw(a); const C = c.getImageData(0, 0, w, h).data, A = a.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (y * w + x) * 4, d = ((h - 1 - y) * w + x) * 4; out[d] = C[s]; out[d + 1] = C[s + 1]; out[d + 2] = C[s + 2]; out[d + 3] = A[s + 3]; } return finish(new THREE.DataTexture(out, w, h), false);
}
const petal = (x, L, W) => { x.beginPath(); x.moveTo(0, L * 0.5); x.bezierCurveTo(W, L * 0.25, W * 0.8, -L * 0.42, 0, -L * 0.5); x.bezierCurveTo(-W * 0.8, -L * 0.42, -W, L * 0.25, 0, L * 0.5); x.fill(); };
/** 잎 뭉치. 물감으로 찍은 듯한 둥근 잎을 어두운 것부터 겹쳐 그린다 */
const leafTex = (seed, { n = 210, size = [26, 44], fat = 0.5 } = {}) => cutout(512, 512, '#8a9a80', (x) => {
  const r = rng(seed); for (let i = 0; i < n; i++) { const q = i / n, d = Math.sqrt(r()) * 196, a = r() * 6.283, px = 256 + Math.cos(a) * d, py = 256 + Math.sin(a) * d, s = r.range(...size), k = lerp(0.5, 1.02, q) * r.range(0.9, 1.08), w = r.range(-0.03, 0.05); x.save(); x.translate(px, py); x.rotate(Math.atan2(py - 256, px - 256) + 1.57 + r.range(-0.9, 0.9)); x.fillStyle = `rgb(${clamp(236 * (k + w), 0, 255) | 0},${clamp(246 * k, 0, 255) | 0},${clamp(222 * (k - w), 0, 255) | 0})`; petal(x, s, s * fat); if (q > 0.5) { x.strokeStyle = 'rgba(255,255,240,.32)'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, s * 0.36); x.lineTo(0, -s * 0.34); x.stroke(); } x.restore(); }
});
/** 다섯 장 꽃잎의 꽃이 모인 뭉치 */
const bloomTex = () => cutout(256, 256, '#e8dcb8', (x) => { const r = rng(77); for (let i = 0; i < 34; i++) { const d = Math.sqrt(r()) * 92, a = r() * 6.283, s = r.range(17, 27), k = lerp(0.74, 1.0, i / 34); x.save(); x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); x.rotate(r() * 6); x.scale(1, r.range(0.65, 1)); for (let p = 0; p < 5; p++) { x.save(); x.rotate((p / 5) * 6.283); x.translate(0, -s * 0.52); x.fillStyle = `rgb(${255 * k | 0},${246 * k | 0},${222 * k | 0})`; petal(x, s, s * 0.44); x.restore(); } x.fillStyle = `rgb(${250 * k | 0},${190 * k | 0},${90 * k | 0})`; x.beginPath(); x.arc(0, 0, s * 0.2, 0, 7); x.fill(); x.restore(); } });
/** 막돌 쌓은 벽과 길바닥 돌. 칠한 듯 윗부분은 밝고 아래는 어둡다. a: 돌 자리 */
function stoneTex(seed, { n = 60, gap = '#6f6a72', cols, round = 0.82, flat = false }) {
  const N = 512, x = canvas(N), r = rng(seed), pts = []; for (let t = 0; pts.length < n && t < 9000; t++) { const p = [r() * N, r() * N], m = (N / Math.sqrt(n)) * 0.78; if (pts.every((q) => { const dx = Math.abs(p[0] - q[0]), dy = Math.abs(p[1] - q[1]) * (flat ? 1 : 1.35); return Math.hypot(Math.min(dx, N - dx), Math.min(dy, N * (flat ? 1 : 1.35) - dy)) > m; })) pts.push(p); }
  const d = x.createImageData(N, N), D = d.data, g = rgb255(gap), info = pts.map(() => { const c = rgb255(r.pick(cols)), k = r.range(0.86, 1.12); return { c: c.map((v) => v * k), t: r.range(-0.4, 0.4) }; });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let a = 1e9, b = 1e9, A = 0, ax = 0, ay = 0; for (let k = 0; k < pts.length; k++) { let dx = i - pts[k][0], dy = j - pts[k][1]; dx -= Math.round(dx / N) * N; dy -= Math.round(dy / N) * N; const ey = dy * (flat ? 1 : 1.35), q = Math.sqrt(dx * dx + ey * ey); if (q < a) { b = a; a = q; A = k; ax = dx; ay = dy; } else if (q < b) b = q; } const e = b - a, s = clamp((e - 5) / 7), I = info[A], sh = flat ? 1 - 0.14 * clamp((14 - e) / 10) + 0.05 * Math.sin(ax * 0.08 + I.t * 9) : 1 + 0.2 * clamp(-ay / 34, -1, 1) - 0.22 * clamp((16 - e) / 12) * (ay > 0 ? 1.2 : 0.2) + 0.12 * clamp((18 - e) / 10) * (ay < 0 ? 1 : 0), o = (j * N + i) * 4; for (let k = 0; k < 3; k++) D[o + k] = lerp(g[k], I.c[k] * sh, s ** round); D[o + 3] = 255; }
  x.putImageData(d, 0, 0); x.lineCap = 'round'; for (let i = 0; i < 700; i++) { const v = r() < 0.5 ? '255,250,235' : '60,50,80'; tiled(x, N, r() * N, r() * N, 30, (c) => { c.rotate(r.range(-0.5, 0.5)); c.strokeStyle = `rgba(${v},${r.range(0.03, 0.13)})`; c.lineWidth = r.range(2, 7); c.beginPath(); c.moveTo(-r.range(4, 14), 0); c.lineTo(r.range(4, 14), 0); c.stroke(); }); } return finish(new THREE.CanvasTexture(x.canvas));
}
const rgb255 = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
/** 나무판. u 방향이 결을 가로지른다 */
function plankTex() { const N = 512, x = canvas(N), r = rng(6); x.fillStyle = '#c9b89e'; x.fillRect(0, 0, N, N); for (let i = 0; i < 420; i++) { const v = r() < 0.5 ? '255,240,214' : '86,62,58'; x.strokeStyle = `rgba(${v},${r.range(0.05, 0.22)})`; x.lineWidth = r.range(1, 6); const px = r() * N, w = r.range(-8, 8); for (const o of [0, N, -N]) { x.beginPath(); x.moveTo(px + o, -4); x.bezierCurveTo(px + o + w, N * 0.3, px + o - w, N * 0.7, px + o, N + 4); x.stroke(); } } return finish(new THREE.CanvasTexture(x.canvas)); }
/** 불 켜진 창. 둥근 창살과 커튼 */
function windowTex() { const x = canvas(256, 256), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#ffe6b0'); g.addColorStop(0.6, '#ffc878'); g.addColorStop(1, '#e89a58'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); const r = rng(3); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,${200 + r() * 50 | 0},${140 + r() * 60 | 0},.12)`; x.beginPath(); x.ellipse(r() * 256, r() * 256, 30, 14, 0.3, 0, 7); x.fill(); } for (const s of [0, 1]) { x.save(); if (s) { x.translate(256, 0); x.scale(-1, 1); } const c = x.createLinearGradient(0, 0, 74, 0); c.addColorStop(0, 'rgba(214,120,96,.95)'); c.addColorStop(0.7, 'rgba(232,150,116,.9)'); c.addColorStop(1, 'rgba(250,190,150,.85)'); x.fillStyle = c; x.beginPath(); x.moveTo(0, 0); x.lineTo(92, 0); x.quadraticCurveTo(70, 120, 26, 170); x.quadraticCurveTo(40, 210, 44, 256); x.lineTo(0, 256); x.fill(); x.strokeStyle = 'rgba(160,70,70,.35)'; x.lineWidth = 4; for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(i * 18, 0); x.quadraticCurveTo(i * 14, 120, i * 6, 168); x.stroke(); } x.restore(); } return finish(new THREE.CanvasTexture(x.canvas), false); }

// ── 셰이더
/** 맵 전체가 함께 쓰는 셰이더 값 */
export const makeUniforms = () => ({
  uTime: U.uTime, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uBrush: { value: null }, uHT: { value: null }, uSplat: { value: null }, uFar: { value: null }, uFar2: { value: null }, uFarK: { value: 0 }, uFocus: { value: new THREE.Vector2() },
  uPl: { value: V3(0, -999, 0) }, uCam: { value: V3() }, uFwd: { value: new THREE.Vector2(0, 1) }, uLamp: { value: 0 }, uGlowK: { value: 0 }, uShadeAmt: { value: 1 }, uRim: { value: new THREE.Color() }, uSkyHi: U.uSkyHi, uSkyLo: U.uSkyLo, uFogC: { value: new THREE.Color() }, uRoomA: { value: new THREE.Vector4() }, uRoomB: { value: new THREE.Vector4() }, uPix: { value: 900 },
});
export const COMMON = /* glsl */`
uniform sampler2D uBrush,uSplat,uFar,uFar2;uniform highp sampler2D uHT;uniform float uTime,uFarK,uShadeAmt,uLamp,uGlowK;uniform vec2 uFocus;uniform vec3 uSunDir,uSunCol,uRim,uPl;
vec2 mapUv(vec2 p){return ((p-vec2(${GX}.,${GZ}.))/${GS}+.5)/vec2(${GW}.,${GH}.);}
float landH(vec2 p){vec2 q=clamp((p-vec2(${GX}.,${GZ}.))/${GS},vec2(0.),vec2(${GW - 1}.99,${GH - 1}.99));ivec2 i=ivec2(q);vec2 f=fract(q);return mix(mix(texelFetch(uHT,i,0).r,texelFetch(uHT,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uHT,i+ivec2(0,1),0).r,texelFetch(uHT,i+ivec2(1,1),0).r,f.x),f.y);}
float gust(vec2 p){float a=texture2D(uBrush,p*.0085-uTime*vec2(.026,.011)).b,b=texture2D(uBrush,p*.024-uTime*vec2(.062,.018)+.4).b;return smoothstep(.4,.74,a*.62+b*.38);}
// 흘러가는 구름 그림자와, 진짜 그림자가 닿지 않는 먼 곳의 미리 구운 그림자
float sunShade(vec3 p){float n=texture2D(uBrush,p.xz*.0029-uTime*vec2(.0021,.0008)+.17).b,c=mix(1.,.46,smoothstep(.58,.72,n)*uShadeAmt);vec2 u=mapUv(p.xz);float far=1.;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec2 q=abs(p.xz-uFocus);far=mix(1.,mix(texture2D(uFar,u).r,texture2D(uFar2,u).r,uFarK),smoothstep(24.,36.,max(q.x,q.y)));}return c*far;}
// 땅과 풀이 함께 쓰는 색: 같은 함수를 써야 풀이 땅에서 자란 것처럼 이어진다
vec3 meadow(vec2 p,out float field){float a=texture2D(uBrush,p*.011+.3).b,b=texture2D(uBrush,p*.037).b,c=texture2D(uBrush,p*.16).r;
 vec3 g=mix(vec3(.105,.275,.075),vec3(.265,.425,.075),smoothstep(.3,.72,a*.7+b*.3));g=mix(g,vec3(.44,.47,.12),smoothstep(.6,.86,b*.6+a*.4)*.55);g=mix(g,vec3(.075,.235,.115),smoothstep(.45,.2,a)*.6);
 field=smoothstep(.44,.62,texture2D(uBrush,p*.0172+.61).b*.72+texture2D(uBrush,p*.051+.2).b*.28);field=max(field,max(smoothstep(11.,3.,distance(p,vec2(-23.,59.))),max(smoothstep(10.,3.,distance(p,vec2(-8.,63.))),max(smoothstep(8.,2.,distance(p,vec2(-18.,50.))),max(smoothstep(9.,3.,distance(p,vec2(122.,78.))),smoothstep(12.,4.,distance(p,vec2(134.,65.)))))))*smoothstep(.2,.4,b+c*.12));return g*(.86+.28*c);}`;
const dominant = `vec2 flatUv(vec3 p,vec3 n){vec3 a=abs(n);return a.y>.62?p.xz:a.x>a.z?p.zy:p.xy;}`;
const LIT = (extra = '') => `float gBr=0.;float gPt=1.;float gSun=0.;float gGloss=0.;vec3 gThru=vec3(0.);
void RE_Direct_Lambert(IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in LambertMaterial material,inout ReflectedLight reflectedLight){
 if(gSun<.5){directLight.color*=gPt;directLight.color/=1.+.4*max(directLight.color.r,max(directLight.color.g,directLight.color.b));} // 등불 바로 옆이 하얗게 타지 않게 누른다
 float nl=dot(geometryNormal,directLight.direction),f=smoothstep(-.06,.5,nl+gBr);reflectedLight.directDiffuse+=directLight.color*f*BRDF_Lambert(material.diffuseColor);${extra}
 if(gGloss>0.){vec3 h=normalize(directLight.direction+geometryViewDir);reflectedLight.directDiffuse+=directLight.color*f*gGloss*smoothstep(.55,.95,pow(saturate(dot(geometryNormal,h)),48.));}}`;
/** 두 단계로 나뉘는 부드러운 음영으로 바꾸고, 해에 구름 그림자를 곱한다 */
function relight(s, extra) {
  const src = THREE.ShaderChunk.lights_lambert_pars_fragment, a = src.indexOf('void RE_Direct_Lambert'), b = src.indexOf('}', a) + 1, L = THREE.ShaderChunk.lights_fragment_begin, key = 'getDirectionalLightInfo( directionalLight, directLight );'; if (a < 0 || !L.includes(key)) throw new Error('조명 셰이더 구조가 달라졌습니다.');
  s.fragmentShader = s.fragmentShader.replace('#include <lights_lambert_pars_fragment>', src.slice(0, a) + LIT(extra) + src.slice(b)).replace('#include <lights_fragment_begin>', L.replace(key, `${key} gSun=1.;directLight.color*=sunShade(vWP);`));
}
const VW = `\nvarying vec3 vWP;varying vec3 vWN;`, VWP = `
#ifdef USE_INSTANCING
 vWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal);
#else
 vWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(modelMatrix)*objectNormal);
#endif`;
/** 모든 재질의 바탕. frag: normal_fragment_maps 자리에 넣을 코드, vert: begin_vertex 뒤 */
export function patch(m, uni, key, { frag = '', vert = '', pre = '', vpre = '', norm = null, extra = '', more = {}, own = false, nvert = '' } = {}) {
  m.customProgramCacheKey = () => `isle:${key}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, more); relight(s, extra);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${VW}\n${own ? '' : COMMON}${vpre}`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${nvert}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`).replace('#include <project_vertex>', `#include <project_vertex>${VWP}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${VW}\n${COMMON}${dominant}${pre}`).replace('#include <normal_fragment_maps>', frag); if (norm) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', norm);
  };
  return m;
}
const KEEP = 'vec3 normal=normalize(vNormal+vec3(1e-5));vec3 nonPerturbedNormal=normal;';
/** 붓결을 입힌 단단한 물체. moss 위쪽에 끼는 이끼, br 붓결 세기, gloss 윤기 */
export function solid(uni, { map = null, side = THREE.FrontSide, moss = 0, br = 0.3, gloss = 0, scale = 0.45, emissive = 0, thru = 0, point = 1 } = {}) {
  const m = new THREE.MeshLambertMaterial({ map, side, vertexColors: true, emissive }), two = side === THREE.DoubleSide;
  return patch(m, uni, 'solid', { more: { uMoss: { value: moss }, uBr: { value: br }, uGl: { value: gloss }, uSc: { value: scale }, uTh: { value: thru }, uPt: { value: point } }, pre: 'uniform float uMoss,uBr,uGl,uSc,uTh,uPt;uniform vec4 uRoomA,uRoomB;float room(vec4 r){return (1.-smoothstep(r.w-.12,r.w,distance(vWP.xz,r.xy)))*(1.-smoothstep(r.z,r.z+.3,vWP.y));}', extra: 'if(uTh>0.)reflectedLight.directDiffuse+=directLight.color*saturate(-nl)*uTh*BRDF_Lambert(material.diffuseColor);', frag: `
{vec2 q=flatUv(vWP,vWN)*uSc;vec3 b=texture2D(uBrush,q).rgb*.55+texture2D(uBrush,q*2.7+.31).rgb*.45;float k=(b.r*.6+b.g*.4-.5)*uBr;diffuseColor.rgb*=1.+k*1.5;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.07,1.,.9),saturate(k*2.4));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.9,.95,1.1),saturate(-k*2.4));gBr=k*.45;
 // 방 안은 벽에 되비친 볕으로 따뜻하다
 float rm=max(room(uRoomA),room(uRoomB));totalEmissiveRadiance+=diffuseColor.rgb*vec3(.30,.19,.075)*rm*(1.-.75*uLamp);gPt=uPt*(1.-.35*rm);gGloss=uGl*(.6+b.g);
 if(uMoss>0.){float t=smoothstep(.42,.78,normalize(vWN).y+(b.b-.5)*.9+(b.g-.5)*.5)*uMoss*(1.-rm);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.10,.2,.06),vec3(.27,.38,.09),b.g),t);}}` });
}
/** 바위와 절벽. 층이 지고, 위를 보는 면에는 풀이 덮인다 */
export function rockMat(uni) {
  return patch(new THREE.MeshLambertMaterial({ vertexColors: true }), uni, 'rock', { frag: `
{vec3 n=normalize(vWN);vec2 q=flatUv(vWP,n);float dist=distance(vWP,cameraPosition),nr=1.-smoothstep(60.,220.,dist);if(abs(n.y)<=.62)q.y+=(texture2D(uBrush,q*vec2(.011,.017)).b-.5)*7.;
 // 옆으로 길게 그은 지층, 위아래로 갈라진 틈
 float la=texture2D(uBrush,vec2(q.x*.0052,q.y*.061)).r,lb=texture2D(uBrush,vec2(q.x*.017,q.y*.19)+.4).g,ck=texture2D(uBrush,vec2(q.x*.083,q.y*.021)+.3).r,big=texture2D(uBrush,q*.013+.1).b;vec3 b=texture2D(uBrush,q*.085).rgb,c=texture2D(uBrush,q*.4+.2).rgb;
 float t0=smoothstep(.3,.7,la*.7+(lb-.5)*.45*nr+.15);vec3 col=mix(vec3(.42,.355,.345),vec3(.66,.57,.46),t0);col=mix(col,vec3(.40,.37,.47),smoothstep(.5,.78,big)*.6);col*=1.+(c.g-.5)*.34*nr+(b.r-.5)*.3;
 col*=1.-.26*smoothstep(.42,.26,ck)*(.4+.6*nr);diffuseColor.rgb*=col;gBr=(ck-.5)*.5+(la-.5)*.35+(c.r-.5)*.25*nr;
 normal=normalize(normal+(viewMatrix*vec4(vec3(ck-.5,(la-.5)*1.2,b.g-.5)*.5,0.)).xyz);
 float t=smoothstep(.5,.8,n.y+(c.g-.5)*.7+(b.b-.5)*.5);float f;diffuseColor.rgb=mix(diffuseColor.rgb,meadow(vWP.xz,f)*.86,t*.92);}` });
}
/** 빨래와 깃발. uv.y 가 0 인 곳이 줄에 매여 있고 아래로 갈수록 크게 날린다 */
export function flagMat(uni) {
  return patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), uni, 'flag', { vert: '{float k=uv.y,g=.35+.9*gust(position.xz),t=uTime*2.6-k*3.+position.x*.8+position.z*.6;transformed.xz+=vec2(.92,.38)*k*(g*.34+.09*sin(t)*g)+vec2(-.38,.92)*sin(t*.7+uv.x*4.)*.05*k*g;transformed.y+=k*k*g*.1;}', extra: 'reflectedLight.directDiffuse+=directLight.color*saturate(-nl)*.45*BRDF_Lambert(material.diffuseColor);', frag: '{vec3 b=texture2D(uBrush,vWP.xy*.9+vWP.z*.7).rgb;diffuseColor.rgb*=.86+.28*b.g;gBr=(b.r-.5)*.3;}' });
}
/** 나무껍질. 결은 uv 를 따라 줄기 방향으로 길게 흐른다 */
export function barkMat(uni) {
  return patch(new THREE.MeshLambertMaterial({ vertexColors: true }), uni, 'bark', { vpre: 'varying vec2 vB;', pre: 'varying vec2 vB;', vert: 'vB=uv;', frag: `
{vec2 q=vB*vec2(.17,.045);q.x+=(texture2D(uBrush,vB*vec2(.05,.03)).b-.5)*.16;float r=texture2D(uBrush,q.yx).r,f=texture2D(uBrush,q.yx*vec2(1.7,2.9)+.3).g,n=texture2D(uBrush,vWP.xz*.11+vWP.y*.07).b,k=smoothstep(.36,.6,r*.65+f*.35);
 diffuseColor.rgb*=mix(vec3(.58,.54,.62),vec3(1.22,1.16,1.06),k)*(.86+.28*f);gBr=(k-.6)*.42;normal=normalize(normal+(viewMatrix*vec4(vec3(r-.5,(f-.5)*.4,.5-r)*.35,0.)).xyz);
 float t=smoothstep(.45,.8,normalize(vWN).y*.75+(n-.5)*.9+(f-.5)*.4);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.10,.2,.06),vec3(.27,.38,.09),f),t*.85);}` });
}
/** 바람에 흔들리는 잎 카드. 법선은 덩어리에서 부풀린 것을 그대로 쓴다. glow 는 밤에 스스로 내는 빛 */
export function leafMat(uni, map, { flutter = 0.05, sway = 0.0016, glow = 0, test = 0.42, thru = 1 } = {}) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: test }); m.alphaToCoverage = true;
  return patch(m, uni, 'leaf', { more: { uSway: { value: new THREE.Vector4(flutter, sway, glow, thru) } }, vpre: 'uniform vec4 uSway;', pre: 'uniform vec4 uSway;', norm: KEEP, vert: `
{vec3 w0=vec3(0.);
#ifdef USE_INSTANCING
 w0=instanceMatrix[3].xyz;
#endif
 vec3 q=position+w0;float g=.45+.9*gust(q.xz),h=max(0.,position.y);transformed.x+=(sin(uTime*1.1+w0.x*.4+w0.z*.3)*h*uSway.y+sin(uTime*2.6+dot(q,vec3(1.7,.9,1.3)))*uSway.x)*g;transformed.y+=sin(uTime*3.1+dot(q,vec3(1.1,2.3,1.9)))*uSway.x*.6*g;transformed.z+=(cos(uTime*.9+w0.z*.4)*h*uSway.y+cos(uTime*2.2+dot(q,vec3(1.3,1.1,1.7)))*uSway.x)*g;}`,
    extra: 'reflectedLight.directDiffuse+=directLight.color*(saturate(-nl)*.22+pow(saturate(dot(-geometryViewDir,directLight.direction)),4.)*.7)*uSway.w*BRDF_Lambert(pow(material.diffuseColor,vec3(1.2))*1.5);',
    frag: `
{vec2 px=vMapUv*vec2(textureSize(map,0));vec2 a=dFdx(px),b=dFdy(px);float lod=max(0.,.5*log2(max(dot(a,a),dot(b,b))));vec4 mt=texture2D(map,vMapUv);if(mt.a*(1.+min(lod,5.)*.3)*smoothstep(.35,1.3,distance(vWP,cameraPosition))<.42)discard;
 float rim=pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),2.5);diffuseColor.rgb*=1.+rim*.5*smoothstep(-.1,.7,dot(normalize(vWN),uSunDir));gBr=(texture2D(uBrush,vWP.xz*.3+vWP.y*.21).r-.5)*.5;totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.84,.5)*uSway.z*uGlowK;}` });
}

export function makeMats(world, uni) {
  uni.uBrush.value = world.own(brushTex()); const own = (t) => world.own(t);
  const T = { wall: own(stoneTex(4, { n: 52, gap: '#8d8078', cols: ['#b9ab97', '#a99a8c', '#c8bba2', '#9c9396', '#b6a58c'] })), pave: own(stoneTex(9, { n: 44, gap: '#8c8a5c', cols: ['#cbbfa8', '#bdb09c', '#d6cbb2', '#b3a89f', '#c9b795'], flat: true })), plank: own(plankTex()), leaf: own(leafTex(3)), fine: own(leafTex(8, { n: 330, size: [16, 30], fat: 0.42 })), bloom: own(bloomTex()), window: own(windowTex()) };
  const M = {
    solid: solid(uni), rough: solid(uni, { br: 0.5, moss: 0.55 }), wall: solid(uni, { map: T.wall, br: 0.22, moss: 0.5 }), wood: solid(uni, { map: T.plank, br: 0.3 }), roof: solid(uni, { br: 0.26, gloss: 0.12, scale: 0.8, point: 0.1, side: THREE.DoubleSide }), metal: solid(uni, { br: 0.3, gloss: 0.8 }), cloth: solid(uni, { br: 0.14, side: THREE.DoubleSide, thru: 0.55 }), flag: flagMat(uni), bark: barkMat(uni), rock: rockMat(uni), inside: solid(uni, { br: 0.22 }), pave: solid(uni, { map: T.pave, br: 0.25, moss: 0.35 }),
    leaf: leafMat(uni, T.leaf), fine: leafMat(uni, T.fine, { flutter: 0.035 }), bloom: leafMat(uni, T.bloom, { glow: 0.9, thru: 0.4 }), blossom: leafMat(uni, T.bloom, { glow: 0, thru: 0.6 }),
    window: new THREE.MeshLambertMaterial({ map: T.window, emissiveMap: T.window, emissive: 0xffc27a }), bulb: new THREE.MeshLambertMaterial({ color: 0xffe2b0, emissive: 0xffc070 }),
  };
  Object.values(M).forEach((m) => world.own(m)); M.T = T; return M;
}
export function heightTexture(grid) { const t = new THREE.DataTexture(grid, GW, GH, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; return t; }
export { KEEP, dominant };
