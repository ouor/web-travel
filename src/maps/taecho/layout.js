import { clamp, lerp, rng, ss } from '../../lib/util.js';

// x 동쪽, z 남쪽, 단위 미터. 남쪽의 큰 온천에서 북쪽 바다로 골짜기가 내려간다. 바다 높이는 0
export const BOUND = { x: 4, z: -62, rx: 122, rz: 132 };

// ── 빠른 노이즈. 땅을 만들 때 수백만 번 불리므로 표에서 읽는다
const tab = (() => { const r = rng(4242), t = new Float32Array(65536); for (let i = 0; i < 65536; i++) t[i] = r(); return t; })();
export function vn(x, y) {
  const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * f * (f * (f * 6 - 15) + 10); g = g * g * g * (g * (g * 6 - 15) + 10);
  const a = (j & 255) << 8, b = ((j + 1) & 255) << 8, c = i & 255, d = (i + 1) & 255, p = tab[a | c], q = tab[b | c]; return (p + (tab[a | d] - p) * f) * (1 - g) + (q + (tab[b | d] - q) * f) * g;
}
export function fb(x, y, o = 4) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y); n += a; const t = x * 1.62 - y * 1.21; y = x * 1.21 + y * 1.62 + 9.7; x = t + 17.1; a *= 0.5; } return s / n; }
/** 뾰족한 능선 모양 0~1 */
export const ridge = (x, y, o) => 1 - Math.abs(fb(x, y, o) * 2 - 1);

/** 남북 위치(z)에 따라 부드럽게 변하는 값. [z, 값] 을 북쪽부터 적는다 */
function along(knots) {
  const a = -300, n = 800, t = new Float32Array(n + 1), K = knots, P = (i) => K[clamp(i, 0, K.length - 1)];
  for (let i = 0, k = 0; i <= n; i++) { const z = a + i * 0.5; while (k < K.length - 2 && z > K[k + 1][0]) k++; const u = clamp((z - K[k][0]) / (K[k + 1][0] - K[k][0])), w = K[k + 1][0] - K[k][0], m0 = k ? ((P(k + 1)[1] - P(k - 1)[1]) / (P(k + 1)[0] - P(k - 1)[0])) * w : 0, m1 = k < K.length - 2 ? ((P(k + 2)[1] - P(k)[1]) / (P(k + 2)[0] - P(k)[0])) * w : 0, u2 = u * u, u3 = u2 * u; t[i] = (2 * u3 - 3 * u2 + 1) * K[k][1] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * K[k + 1][1] + (u3 - u2) * m1; }
  return (z) => { const q = clamp((z - a) * 2, 0, n - 0.001), i = q | 0; return t[i] + (t[i + 1] - t[i]) * (q - i); };
}
/** 골짜기 한가운데의 x. 초록 미생물 깔개가 이 선을 따라 굽이친다 */
export const mid = along([[-300, 21], [-150, 21], [-126, 15], [-105, 11], [-84, 5.5], [-62, 8], [-46, 4.2], [-32, 4.6], [-17, 2], [-4, 6], [12, 10], [40, 9]]);
const level = along([[-300, 0.12], [-150, 0.12], [-120, 1], [-90, 2.5], [-60, 4.3], [-30, 6], [0, 7.3], [20, 7.7], [60, 8]]);
const wLeft = along([[-300, 16], [-150, 15], [-124, 13], [-104, 14], [-84, 19], [-62, 16], [-46, 18.5], [-32, 23], [-17, 21], [-6, 25], [8, 38], [40, 34]]), wRight = along([[-300, 24], [-150, 22], [-124, 14], [-104, 15], [-84, 17], [-62, 15], [-46, 9], [-32, 9], [-17, 13], [0, 9], [12, 7], [40, 9]]);
const hLeft = along([[-300, 9], [-150, 9], [-120, 8], [-95, 10], [-60, 12.5], [-25, 12.5], [0, 9], [40, 8]]), hRight = along([[-300, 9], [-150, 7], [-120, 9], [-85, 12], [-45, 11.5], [-15, 9], [8, 6.5], [40, 7]]);
export const shore = (x) => -151 - 27 * ss(9, -3, x) - 32 * ss(41, 55, x) - 60 * ss(110, 420, Math.abs(x)) * (fb(x * 0.006, 3.3, 3) - 0.35) + (fb(x * 0.07, 8.1, 3) - 0.5) * 11;
export const edge = (x, z) => Math.hypot((x - BOUND.x) / BOUND.rx, (z - BOUND.z) / BOUND.rz);

// ── 온천
const TAU = Math.PI * 2, A = 256;
/** 중심에서 본 테두리. 둥근 만과 뾰족한 곶이 섞인 모양 */
function outline(seed, amp) { const r = rng(seed), h = Array.from({ length: 7 }, (_, i) => [i + 2, r() * TAU, (amp * r.range(0.5, 1)) / (i + 1.6)]), t = new Float32Array(A + 1); for (let i = 0; i <= A; i++) { const a = (i / A) * TAU; let k = 1; for (const [n, p, m] of h) k += m * Math.sin(a * n + p); k += amp * 0.16 * (Math.abs(Math.sin(a * 6.5 + h[0][1])) - 0.6) * Math.sin(a * 0.5) ** 2; t[i] = k; } t[A] = t[0]; return t; }
const P = (x, z, rx, rz, y, o = {}) => { const p = { x, z, rx, rz, y, rot: 0, amp: 0.13, deep: 1, hot: 1, rim: 1, ...o }; p.c = Math.cos(p.rot); p.s = Math.sin(p.rot); p.t = outline(p.seed ?? Math.round(x * 7 + z * 13 + 900), p.amp); p.R = Math.max(rx, rz) * 1.35; return p; };
export const POOLS = [
  P(-9.6, 8.6, 14.8, 9.6, 8, { rot: 0.1, amp: 0.1, seed: 12, deep: 1.7, rim: 1.7 }), P(-9.2, -17, 7.4, 4.6, 6.9, { rot: -0.1 }), P(-6.4, -32, 5.5, 3.9, 6.15), P(-6.6, -46, 5.4, 3.3, 5.35), P(-1.8, -62.5, 5.6, 4.7, 4.6, { amp: 0.06, deep: 2.2, tint: 1, rim: 0.7 }),
  P(11, -16.4, 4.9, 3.8, 6.95, { rot: 0.3 }), P(6.2, -7.2, 1.9, 1.2, 7.12, { rim: 0.6 }), P(17.2, -58, 4.4, 3.3, 5, { rot: 0.3 }), P(-8.5, -84, 4.9, 3.5, 3.5), P(17, -87, 4, 2.9, 2.95), P(3, -104.5, 3.4, 2.4, 2.1), P(22, -111, 4.4, 2.8, 1.75), P(8.6, -125, 3, 2, 1.12, { rim: 0.7 }),
  P(1.1, -37.5, 0.95, 0.75, 5.75, { rim: 0.45, deep: 0.5 }), P(9.6, -40.8, 1.3, 0.9, 5.7, { rim: 0.5, deep: 0.6 }), P(12.4, -70.5, 1.5, 1.1, 3.95, { rim: 0.5, deep: 0.6 }), P(-0.4, -92, 1.4, 1, 2.75, { rim: 0.5, deep: 0.6 }), P(-15.4, -70, 2, 1.4, 5, { rim: 0.6 }),
];
export const [BIG, , , , PRISM] = POOLS;
/** 진흙이 끓는 구덩이 */
export const MUD = [P(-14.6, -96, 2.3, 1.7, 3.05, { mud: 1, deep: 0.35, amp: 0.1 }), P(-11.2, -99.6, 1.4, 1.1, 2.9, { mud: 1, deep: 0.3, amp: 0.1 }), P(-17.4, -100.4, 1.2, 0.9, 3.2, { mud: 1, deep: 0.3, amp: 0.1 })];
const WET = [...POOLS, ...MUD];
/** 테두리에서 1 이 되는 거리 비율 */
export function poolQ(p, x, z) {
  const dx = x - p.x, dz = z - p.z, u = (dx * p.c + dz * p.s) / p.rx, v = (dz * p.c - dx * p.s) / p.rz, r = Math.hypot(u, v); if (r > 5) return r; let a = Math.atan2(v, u); if (a < 0) a += TAU; const q = (a / TAU) * A, i = Math.min(A - 1, q | 0); return r / (p.t[i] + (p.t[i + 1] - p.t[i]) * (q - i));
}
/** 각도 a, 비율 k 의 점 */
export function poolPoint(p, a, k = 1) { a = ((a % TAU) + TAU) % TAU; const q = (a / TAU) * A, i = Math.min(A - 1, q | 0), t = (p.t[i] + (p.t[i + 1] - p.t[i]) * (q - i)) * k, u = Math.cos(a) * t * p.rx, v = Math.sin(a) * t * p.rz; return [p.x + u * p.c - v * p.s, p.z + u * p.s + v * p.c]; }
const poolSize = (p) => Math.sqrt(p.rx * p.rz);
/** 가장 가까운 온천의 물가까지 어림 거리(m). 안쪽이면 음수 */
export function poolD(x, z, list = POOLS) { let b = 1e9; for (const p of list) { const g = Math.hypot(x - p.x, z - p.z) - p.R; if (g > b || g > 14) continue; const d = (poolQ(p, x, z) - 1) * poolSize(p); if (d < b) b = d; } return b; }

// ── 석회 계단. 산비탈에서 층층이 넘쳐 내린 그릇들
const T = (x, z, y, dx, dz, o) => { const l = Math.hypot(dx, dz); return { x, z, y, dx: dx / l, dz: dz / l, ...o }; };
export const TERRACES = [T(15.4, -21.4, 6.9, 0.78, -0.62, { n: 9, run: 1.65, h: 0.9, w: 7.8, seed: 5 }), T(-15.4, -47.5, 5.3, -0.93, -0.36, { n: 7, run: 1.9, h: 1.12, w: 8.2, seed: 9 }), T(25.5, -70, 5, 1, 0.12, { n: 6, run: 1.6, h: 0.95, w: 5.2, seed: 14 }), T(-19.6, -20, 7.1, -0.98, 0.2, { n: 3, run: 1.5, h: 0.62, w: 4.4, seed: 21 })];
/** 그릇의 테두리: 크고 작은 둥근 잎이 겹친 조개 모양. 잎은 볼록하고 사이는 안으로 접힌다 */
function scallop(r, R, base) { const w = []; let sum = 0; while (sum < TAU * R) { const v = r.range(0.55, 1.9) * Math.min(1, 0.4 + R * 0.35); w.push(v); sum += v; } const t = new Float32Array(A + 1); let j = 0, s = 0; for (let i = 0; i <= A; i++) { const q = (i / A) * sum; while (j < w.length - 1 && q > s + w[j]) s += w[j++]; t[i] = base[i] * (1 + (Math.sin(Math.PI * clamp((q - s) / w[j])) ** 0.6 - 0.6) * w[j] * 0.42 / R); } t[A] = t[0]; return t; }
/** 그릇 하나: 중심, 반지름, 윗면 높이. 물이 고이고 앞쪽으로 넘친다. 턱의 높이와 폭은 제각각이고, 층은 줄을 맞추지 않는다 */
export const BASINS = TERRACES.flatMap((t, k) => {
  const r = rng(t.seed), out = [], top = t.n * t.h, gr = t.run / t.h; let y = 0.34;
  const put = (u, v, R, yy) => { const p = P(t.x + t.dx * u - t.dz * v, t.z + t.dz * u + t.dx * v, R * r.range(1, 1.4), R, yy, { rot: Math.atan2(t.dx, -t.dz) + r.range(-0.7, 0.7), amp: 0.16, seed: 300 + k * 190 + out.length }); p.t = scallop(r, R, p.t); out.push({ ...p, k }); };
  while (y < top) {
    const q = y / top, W = t.w * (1 - q * 0.42) * r.range(0.82, 1.1), dy = (0.45 + 1.9 * r() ** 1.25) * Math.min(1, 0.3 + t.h * 0.7), wob = r() * 40; let v = -W + r() * 1.3;
    while (v < W) {
      const R = (r() < 0.38 ? r.range(2, 3.1) : r.range(0.85, 1.7)) * (1 - 0.2 * q), yy = t.y + y + ((vn(v * 0.28 + wob, k) - 0.5) * 2.1 + r.range(-0.35, 0.35)) * dy - Math.abs(v / t.w) * 0.55, u = (y - 0.25) * gr + (v / t.w) ** 2 * 2.6 + r.range(-1.9, 0.9) + R * 0.4; put(u, v, R, Math.max(yy, t.y + 0.3));
      for (let j = r() < 0.6 ? 1 + (r() < 0.35) : 0; j > 0; j--) { const c = r.range(0.32, 0.8); if (yy - t.y > 0.9) put(u - R * 0.85 - c * 0.2, v + r.range(-1, 1) * R * 0.85, c, yy - r.range(0.25, 0.9)); } // 벽에 매달린 작은 그릇
      v += R * r.range(1.05, 1.6);
    }
    y += dy;
  }
  return out;
});
const boxes = TERRACES.map((t, k) => { const b = BASINS.filter((q) => q.k === k); return [Math.min(...b.map((q) => q.x - q.R)) - 3, Math.max(...b.map((q) => q.x + q.R)) + 3, Math.min(...b.map((q) => q.z - q.R)) - 3, Math.max(...b.map((q) => q.z + q.R)) + 3, b]; });
/** 석회 계단 언저리인지(0~1) */
export function terraceK(x, z) { let k = 0; TERRACES.forEach((t, i) => { const b = boxes[i]; if (x < b[0] - 4 || x > b[1] + 4 || z < b[2] - 4 || z > b[3] + 4) return; const dx = x - t.x, dz = z - t.z, u = dx * t.dx + dz * t.dz, v = dz * t.dx - dx * t.dz; k = Math.max(k, (1 - ss(t.w * 0.75, t.w * 1.25, Math.abs(v))) * ss(-4.5, -1, u) * (1 - ss(t.n * t.run + 1, t.n * t.run + 5, u))); }); return k; }

// ── 김과 유황이 나오는 구멍 [x, z, 세기, 유황 번짐 반경]
export const VENTS = [[-14.4, -9.6, 1, 4.2], [9.2, 12.8, 0.9, 3.4], [21.2, -11.6, 0.8, 3], [-13, -58.6, 0.9, 3], [12, -49.6, 0.55, 2.6], [27, -45, 0.8, 4], [-24, -34, 1, 4.6], [23.6, -80.6, 0.8, 3.4], [-19, -104, 0.7, 3.6], [-31, 2, 0.8, 4.5], [31, -100, 0.7, 3.4], [-30, -72, 0.7, 4], [14.5, 4.5, 0.4, 2.4]];
/** 유황이 번진 정도. 가장자리가 갈라지고 안쪽도 군데군데 빈 부스러기 모양이라 매끈한 덩어리로 보이지 않는다 */
export const ventK = (x, z) => { let k = 0; for (const [a, b, , r] of VENTS) { const d = Math.hypot(x - a, z - b); if (d < r * 1.7) k = Math.max(k, 1 - ss(r * 0.15, r * 1.05, d * (0.45 + 1.15 * fb(x * 0.55 + a, z * 0.55, 3)))); } return k && k * ss(0.40, 0.62, fb(x * 0.8 + 7, z * 0.8, 3) + 0.12 * k); };
export const nearVent = (x, z, k = 1.15) => VENTS.some(([a, b, , r]) => Math.hypot(x - a, z - b) < r * k);
/** 가끔 솟구치는 간헐천의 낮은 흰 언덕 */
export const GEYSER = { x: 13.6, z: -97.5, r: 3.4, h: 0.85 };
export const KNOLL = { x: 1.6, z: 27 };

function raw(x, z) {
  const d = x - mid(z), left = d < 0, sd = z - shore(x), eb = edge(x, z), n1 = fb(x * 0.045, z * 0.045 + 7, 3), n2 = vn(x * 0.11 + 31, z * 0.11), w = left ? wLeft(z) : wRight(z), e = Math.abs(d) - w + (n2 - 0.5) * 6 + (n1 - 0.5) * 5;
  let y = level(z) + (n2 - 0.5) * 0.36 + (vn(x * 0.42, z * 0.42) - 0.5) * 0.1;
  if (e > -1) { // 용암 비탈. 층진 턱과 바위 능선을 섞는다
    const k = ss(-1, 23, e), land = ss(0.5, 9, sd), rg = ridge(x * 0.075, z * 0.075, 4); let h = k * (left ? hLeft(z) : hRight(z)) * (0.66 + 0.7 * n1) + k * (1.4 - k) * (rg * rg - 0.35) * 6.4 + ss(16, 60, e) * (fb(x * 0.02, z * 0.02, 3) - 0.4) * 12;
    const s = h / 1.7 + n2 * 0.8, f = s - Math.floor(s); h += (ss(0.25, 0.75, f) - f) * 1.7 * (0.25 + 0.55 * n1) * ss(0.1, 0.5, k); // 바위 턱
    const lump = ss(0, 3, e); h += lump * ((1 - Math.abs(vn(x * 0.33, z * 0.33) * 2 - 1)) * 0.75 + (1 - Math.abs(vn(x * 0.9 + 5, z * 0.9) * 2 - 1)) * 0.34 - 0.45); y += h * land;
  }
  if (z > 14) y += ss(15, 58, z) * (15 + 6 * (n1 - 0.5)) * (0.7 + 0.5 * n2);
  const dk = Math.hypot(x - KNOLL.x, (z - KNOLL.z) * 1.1); if (dk < 13) y = lerp(y, 12.6 + (n2 - 0.5) * 0.5, 1 - ss(2.6, 12, dk));
  if (eb > 0.78) { const land = ss(1, 13, sd) * (0.34 + 0.66 * ss(22, 75, sd)); y += land * (19 * ss(0.79, 0.95, eb + (n1 - 0.5) * 0.07 + (n2 - 0.5) * 0.05 - ridge(x * 0.05, z * 0.05, 3) * 0.03 + 0.018) * (0.8 + 0.4 * n2)); if (eb > 0.95) { const m = ss(0.98, 4, eb), q = fb(x * 0.0046 + 3, z * 0.0046, 3) * 2 - 1, rg = 1 - Math.sqrt(q * q + 0.045); y += ss(0, 90, sd) * (m * (14 + 175 * rg * rg) + ss(0.95, 1.2, eb) * (fb(x * 0.03, z * 0.03, 4) - 0.5) * 14); } }
  if (sd < 6) { const o = Math.max(0, -sd); y = Math.min(y, 0.12 + Math.max(0, sd) * 1.6 + ss(0, 6, sd) * 30) - o * 0.045 - ss(16, 60, o) * 11 + (sd < 0 ? (n2 - 0.5) * 0.35 * ss(0, 6, o) : 0); }
  const gd = Math.hypot(x - GEYSER.x, z - GEYSER.z); if (gd < 8) y += GEYSER.h * Math.exp(-((gd / 2.1) ** 2)) - 0.35 * Math.exp(-((gd / 0.45) ** 2)) + 0.22 * (1 - ss(2.5, 6.5, gd));
  TERRACES.forEach((t, k) => { // 계단 밑의 비탈
    const b = boxes[k]; if (x < b[0] - 6 || x > b[1] + 6 || z < b[2] - 6 || z > b[3] + 6) return; const dx = x - t.x, dz = z - t.z, u = dx * t.dx + dz * t.dz, v = dz * t.dx - dx * t.dz, L = t.n * t.run, m = (1 - ss(t.w * 0.72, t.w * 1.3, Math.abs(v))) * ss(-3.5, 0.5, u) * (1 - ss(L + 1, L + 6, u));
    if (m > 0) y = lerp(y, t.y + clamp(u, 0, L + 2) * (t.h / t.run) - 0.55 - (v / t.w) ** 2 * 0.9, m);
  });
  for (const p of WET) {
    if (Math.abs(x - p.x) > p.R + 7 || Math.abs(z - p.z) > p.R + 7) continue; const q = poolQ(p, x, z), s = poolSize(p), o = (q - 1) * s; if (o > 7) continue;
    if (q < 1) { const i = -o; y = p.y + 0.07 - 0.34 * ss(0, Math.min(1.1, s * 0.3), i) - 1.25 * p.deep * ss(Math.min(1.4, s * 0.32), Math.min(5, s * 0.85), i); } // 얕은 턱을 지나 깊어진다
    else y = lerp(p.y + 0.07 - 0.1 * ss(0.2, 1.6, o), y, ss(0.25, 2.2 + Math.min(4.6, Math.abs(y - p.y) * 1.1), o));
  }
  for (const [x0, x1, z0, z1, list] of boxes) if (x > x0 && x < x1 && z > z0 && z < z1) for (const b of list) if (Math.abs(x - b.x) < b.R && Math.abs(z - b.z) < b.R && poolQ(b, x, z) < 0.94) y = Math.min(y, b.y - 0.34);
  return y;
}

// ── 격자. 골짜기는 촘촘하고 멀어질수록 성기다. 땅 메시와 발밑 높이가 같은 표를 쓴다
const FINE = 0.42;
function axis(a, b, far0, far1) { const out = []; const n = Math.round((b - a) / FINE); for (let i = 0; i <= n; i++) out.push(lerp(a, b, i / n)); const grow = (v, dir, lim) => { let s = FINE; while (dir * v < lim) { s = Math.min(s * 1.055, Math.abs(v - (dir > 0 ? b : a)) < 95 ? 2.1 : 90); v += dir * s; dir > 0 ? out.push(v) : out.unshift(v); } }; grow(b, 1, far1); grow(a, -1, far0); return Float32Array.from(out); }
export const XS = axis(-32, 36, 1150, 1150), ZS = axis(-160, 33, 330, 1100), NX = XS.length, NZ = ZS.length;
let H = null;
export function heights() { if (H) return H; H = new Float32Array(NX * NZ); for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) H[k] = raw(XS[i], ZS[j]); return H; }
const cell = (a, v) => { let l = 0, r = a.length - 2; if (v <= a[0]) return 0; while (l < r) { const m = (l + r + 1) >> 1; if (a[m] <= v) l = m; else r = m - 1; } return l; };
export function height(x, z) {
  const g = heights(), i = cell(XS, x), j = cell(ZS, z), f = clamp((x - XS[i]) / (XS[i + 1] - XS[i])), h = clamp((z - ZS[j]) / (ZS[j + 1] - ZS[j])), k = j * NX + i, a = g[k], b = g[k + 1], c = g[k + NX], d = g[k + NX + 1];
  return f + h < 1 ? a + (b - a) * f + (c - a) * h : d + (c - d) * (1 - f) + (b - d) * (1 - h);
}
export const grad = (x, z, e = 0.8) => [(height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e)];
export const slope = (x, z) => Math.hypot(...grad(x, z));
/** 그 자리의 물 높이. 없으면 -1e9 */
export function waterY(x, z) { for (const p of WET) if (Math.abs(x - p.x) < p.R && Math.abs(z - p.z) < p.R && poolQ(p, x, z) < 1) return p.y; return z < shore(x) + 12 && height(x, z) < 0 ? 0 : -1e9; }
/** 미생물 깔개가 덮인 정도 0~1 */
export function matK(x, z) { const d = x - mid(z), w = lerp(wLeft(z), wRight(z), ss(-5, 5, d)), n = fb(x * 0.16 + 3, z * 0.16, 3), core = 1 - ss(2.6, 6.2, Math.abs(d) + (n - 0.5) * 7); return clamp(Math.max(core, (1 - ss(0.5, 0.95, Math.abs(d) / w + (n - 0.5) * 0.9)) * 0.92)) * (1 - ss(2, 12, z)) * ss(0.02, 0.35, height(x, z)); }
/** 바위를 놓아도 되는 자리인지 */
export const open = (x, z, pad = 0.4) => poolD(x, z, WET) > pad && Math.abs(x - mid(z)) > 1.5 && terraceK(x, z) < 0.35 && Math.hypot(x - GEYSER.x, z - GEYSER.z) > 3;
