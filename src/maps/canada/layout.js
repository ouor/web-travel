import { clamp, fbm, lerp, noise, smoothPath, ss } from '../../lib/util.js';

// x 동쪽, z 남쪽, 단위 미터. 남쪽 숲에서 출발해 강을 건너 북쪽 벼랑 전망대까지 오른다.
export const HALF = 128, GRID = 512, STEP = (HALF * 2) / GRID; // 촘촘한 지형의 반폭과 칸 수
export const BOUND = { x: 0, z: -2, rx: 100, rz: 104 };
export const LAKE = { x: -62, z: 22, rx: 42, rz: 34, y: 0 }, POND = { x: 64, z: 20, rx: 21, rz: 14, y: 3.2 }, BOG = { x: -32, z: 72, rx: 20, rz: 12, y: 0.62 };
export const CABIN = { x: -9.5, z: 27, y: 1.35 }, CAMP = { x: -15.2, z: 37.5 }, LOOKOUT = { x: -4, z: -97.5, y: 16.2 }, DAM = { x: 42.2, z: 18.5 };
export const HOLLOW = { x: 6.5, z: 54, rot: Math.atan2(2.5, -8) }; // 오솔길이 뚫고 지나가는 거목
export const DOCK = { x: -18.6, z: 30.5, len: 12.5, y: 0.52 };

const W = 0.95;
export const ROADS = [
  { w: W, main: true, pts: smoothPath([[13, 128], [11, 108], [8, 92], [4.2, 77], [4, 62], [6.5, 54], [9, 46], [8, 34], [9, 20], [11.6, 6], [10.4, -7], [6, -18], [-2, -32], [-8, -50], [-5, -66], [-9, -82], [-4, -97]]) },
  { w: 0.8, pts: smoothPath([[6, -18], [15, -25], [25, -34], [33, -44], [41, -51]]) },
  { w: 0.85, pts: smoothPath([[8, 36], [-1, 37], [-9, 37.5], [-15, 36], [-18, 31]]) },
  { w: 0.8, pts: smoothPath([[4, 65], [-3, 70], [-11, 73]]) },
  { w: 0.8, pts: smoothPath([[-51, 63], [-42, 57], [-32, 53], [-24, 46], [-16.5, 40]]) },
  { w: 0.8, pts: smoothPath([[8.4, 28], [20, 27], [31, 28], [40, 32], [49, 38]]) },
];
export const BOARDWALK = smoothPath([[-10, 72.8], [-15, 74], [-23, 74.5], [-33, 71], [-43, 69], [-52, 62.5]]);
export const RIVER = smoothPath([[230, -120], [170, -86], [110, -74], [76, -60], [56, -52], [50, -46], [42, -37], [34, -26], [24, -16], [11, -8.5], [-1, -3], [-13, 4], [-30, 13]]);
export const TRIB = smoothPath([[41, 18.4], [35, 11], [29, 0], [25, -13]]);

/** 1m 격자에 미리 구해 둔 꺾은선까지의 거리와 그 지점의 진행 거리. 수십만 번 물어보므로 표로 만든다 */
function field(pts) {
  const acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const exact = (x, z) => { let b = 1e9, s = 0; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2; if (d < b) { b = d; s = acc[i] + t * Math.sqrt(dx * dx + dz * dz); } } return [Math.sqrt(b), s]; };
  const S = HALF + 2, N = S * 2, D = new Float32Array((N + 1) ** 2), A = new Float32Array((N + 1) ** 2); for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++, k++) [D[k], A[k]] = exact(i - S, j - S);
  const get = (T, x, z) => { const u = x + S, v = z + S, i = Math.min(N - 1, u | 0), j = Math.min(N - 1, v | 0), f = u - i, g = v - j, k = j * (N + 1) + i; return (T[k] * (1 - f) + T[k + 1] * f) * (1 - g) + (T[k + N + 1] * (1 - f) + T[k + N + 2] * f) * g; };
  const inside = (x, z) => Math.abs(x) < S && Math.abs(z) < S;
  return { len: acc.at(-1), acc, d: (x, z) => (inside(x, z) ? get(D, x, z) : exact(x, z)[0]), s: (x, z) => (inside(x, z) ? get(A, x, z) : exact(x, z)[1]), exact };
}
let F = null; // 맵을 열 때 한 번만 계산
const fields = () => (F ??= { roads: ROADS.map((r) => field(r.pts)), river: field(RIVER), trib: field(TRIB), board: field(BOARDWALK), lip: field(RIVER).exact(54.5, -50.4)[1] });
export const roadD = (x, z) => { let d = 1e9; fields().roads.forEach((f, i) => { d = Math.min(d, f.d(x, z) - ROADS[i].w); }); return d; };
export const boardD = (x, z) => fields().board.d(x, z);
export const riverLip = () => fields().lip;

const steps = (t, s) => { if (s <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (s < t[i][0]) return lerp(t[i - 1][1], t[i][1], (s - t[i - 1][0]) / (t[i][0] - t[i - 1][0])); return t.at(-1)[1]; };
/** 폭포 턱(s=0)부터 잰 거리에 따른 강물 높이. 급한 구간이 여울이다 */
const LEVEL = [[-200, 12.4], [-1, 9.3], [0, 9.1], [1.1, 3.3], [12, 3.24], [22, 3.0], [31, 2.05], [45, 1.85], [53, 1.12], [70, 0.92], [80, 0.12], [90, 0]];
export const riverY = (s) => steps(LEVEL, s - riverLip());
export const riverW = (s) => { const q = s - riverLip(); return (3.1 + 2.6 * ss(-0.5, 3, q) * (1 - ss(8, 15, q)) + 1.8 * ss(76, 92, q)) * (0.86 + 0.28 * noise(s * 0.16, 3)); };
export const rapid = (s) => { const q = s - riverLip(); return ss(20, 24, q) * (1 - ss(30, 34, q)) + ss(43, 46, q) * (1 - ss(52, 56, q)) + ss(68, 71, q) * (1 - ss(79, 83, q)); };
export const tribY = (s) => steps([[0, 2.15], [12, 2.0], [22, 1.92], [34, 1.86]], s), tribW = (s) => 1.25 + 0.5 * noise(s * 0.3, 8);

const oval = (o, k, seed) => (x, z) => { const u = (x - o.x) / o.rx, v = (z - o.z) / o.rz, q = Math.hypot(u, v); return q > 2.4 ? q : q + (fbm(x * 0.055 + seed, z * 0.055, 3) - 0.5) * k; };
export const lakeQ = oval(LAKE, 0.34, 3), pondQ = oval(POND, 0.3, 40), bogQ = oval(BOG, 0.3, 80);
export const edge = (x, z) => Math.hypot((x - BOUND.x) / BOUND.rx, (z - BOUND.z) / BOUND.rz);
const smin = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k); return lerp(b, a, h) - k * h * (1 - h); };
const PADS = [{ ...CABIN, hx: 4, hz: 4.6, f: 5 }, { ...CAMP, y: 1.3, hx: 2, hz: 2, f: 5 }, { ...LOOKOUT, hx: 6, hz: 3.5, f: 9 }, { x: HOLLOW.x, z: HOLLOW.z, y: 3.7, hx: 1, hz: 1, f: 7 }];

/** 물길을 판다. 물가보다 낮은 땅은 올려서 물이 공중에 뜨지 않게 한다 */
function carve(y, d, lev, w, depth, inLake) {
  if (d > 22) return y;
  if (d < w) { const t = lev - depth + (depth + 0.1) * ss(0.3, 1, d / w); return inLake ? Math.min(y, t) : t; }
  if (inLake) return y; const o = d - w, u = smin(y, lev + 0.1 + o * 0.42 + o * o * 0.045, 1.4); return Math.max(u, lerp(lev + 0.1, u, ss(0, 5, o)));
}
function raw(x, z) {
  const e = edge(x, z), far = Math.abs(x) > HALF || Math.abs(z) > HALF, rd = far ? 20 : roadD(x, z), flat = 1 - ss(0, 5, rd), n = ss(-100, -118, z);
  let y = 3.5 + 12.7 * ss(-14, -92, z) + 1.4 * ss(20, 60, x) * ss(-30, 0, z) + 2.6 * ss(35, 80, x) * ss(-20, -48, z) + 2.2 * ss(52, 100, z);
  y += (fbm(x * 0.045 + 5, z * 0.045, 3) - 0.5) * 5.5 * (1 - flat * 0.7) + (fbm(x * 0.17, z * 0.17 + 9, 2) - 0.5) * 1.5 * (1 - flat * 0.85) + (noise(x * 0.8, z * 0.8) - 0.5) * 0.14 * (1 - flat * 0.6);
  const m = ss(0.98, 2.5, e) * (1 - n); if (m > 0) { const rg = 1 - Math.abs(fbm(x * 0.006 + 11, z * 0.006 - 3, 4) * 2 - 1); y += m * (12 + 46 * fbm(x * 0.011, z * 0.011 + 7, 4)) + ss(1.7, 5.5, e) * (1 - n) * 105 * rg * rg; }
  if (z < -98) { // 전망대 아래 골짜기와 건너편 산
    y -= 12.5 * ss(-101.6 - 2.5 * fbm(x * 0.12, 4, 3), -110, z); const rg = 1 - Math.abs(fbm(x * 0.0055 + 2, z * 0.0055 + 6, 5) * 2 - 1);
    y = lerp(y, -48 + 30 * fbm(x * 0.013 + 3, z * 0.013, 4) + 34 * ss(70, 330, Math.abs(x + 20)), ss(-108, -190, z)) + ss(-280, -620, z) * (30 + 190 * rg * rg);
  }
  const lq = lakeQ(x, z); if (lq < 1.8) y = lq < 1 ? 0.16 - 0.75 * ss(1, 0.9, lq) - 2.6 * ss(0.93, 0.55, lq) : lerp(0.16 + (lq - 1) * 2.4, y, ss(1.02, 1.8, lq));
  const pq = pondQ(x, z); if (pq < 1.6) y = pq < 1 ? POND.y + 0.2 - 0.8 * ss(1, 0.86, pq) - 0.9 * ss(0.9, 0.5, pq) : lerp(POND.y + 0.22 + (pq - 1) * 1.5, y, ss(1.02, 1.6, pq));
  const bq = bogQ(x, z); if (bq < 1.5) { const h = noise(x * 0.42, z * 0.42) * 0.55 + noise(x * 1.1, z * 1.1) * 0.28; y = lerp(BOG.y - 0.34 + h * 0.95, y, ss(0.82, 1.45, bq)); }
  for (const p of PADS) { const q = Math.hypot(Math.max(0, Math.abs(x - p.x) - p.hx), Math.max(0, Math.abs(z - p.z) - p.hz)); if (q < p.f) y = lerp(y, p.y, 1 - ss(0, p.f, q)); }
  if (rd < 0.6 && lq > 1) y -= 0.07 * (1 - ss(-0.7, 0.6, rd)); // 오래 밟혀 살짝 팬 오솔길
  if (!far || x > 0) { const { river, trib } = fields(), rdv = river.d(x, z); if (rdv < 24) { const s = river.s(x, z); y = carve(y, rdv, riverY(s), riverW(s), 0.62 + 0.9 * ss(0.8, 4, s - riverLip()) * (1 - ss(6, 11, s - riverLip())), lq < 1); }
    if (!far) { const td = trib.d(x, z), ts = trib.s(x, z); if (td < 14 && rdv > 3 && pq > 1.03) y = carve(y, td, tribY(ts), tribW(ts), 0.42, false); } }
  return y;
}

let G = null;
/** 격자 점의 높이. 지형 메시·셰이더·발밑 높이가 모두 이 표를 함께 쓰므로 어긋나지 않는다 */
export function heights() {
  if (G) return G; G = new Float32Array((GRID + 1) ** 2);
  for (let j = 0, k = 0; j <= GRID; j++) for (let i = 0; i <= GRID; i++, k++) G[k] = raw(i * STEP - HALF, j * STEP - HALF);
  return G;
}
export function height(x, z) {
  const u = (x + HALF) / STEP, v = (z + HALF) / STEP; if (!(u >= 0 && v >= 0 && u < GRID && v < GRID)) return raw(x, z);
  const g = heights(), i = u | 0, j = v | 0, f = u - i, h = v - j, k = j * (GRID + 1) + i, a = g[k], b = g[k + 1], c = g[k + GRID + 1], d = g[k + GRID + 2];
  return f + h < 1 ? a + (b - a) * f + (c - a) * h : d + (c - d) * (1 - f) + (b - d) * (1 - h);
}
export const slope = (x, z) => Math.hypot(height(x + 0.6, z) - height(x - 0.6, z), height(x, z + 0.6) - height(x, z - 0.6)) / 1.2;

/** 그 자리의 수면 높이. 물이 없으면 -1e9 */
export function waterY(x, z) {
  const { river, trib } = fields(); if (lakeQ(x, z) < 1.03) return LAKE.y; if (pondQ(x, z) < 1.03) return POND.y;
  const d = river.d(x, z); if (d < 9) { const s = river.s(x, z); if (d < riverW(s) + 0.6) return riverY(s); }
  if (trib.d(x, z) < 2) return tribY(trib.s(x, z)); if (bogQ(x, z) < 1) return BOG.y - 0.12; return -1e9;
}
export const waterDist = (x, z) => { const { river, trib } = fields(); return Math.min(Math.max(0, river.d(x, z) - 3), trib.d(x, z) + 6); };
export const riverD = (x, z) => fields().river.d(x, z) - riverW(fields().river.s(x, z)), tribD = (x, z) => fields().trib.d(x, z) - 1.6;
/** 물에서 떨어진 정도(m 어림). 0 보다 작으면 물속 */
export const dry = (x, z) => Math.min(riverD(x, z), tribD(x, z), (lakeQ(x, z) - 1) * 36, (pondQ(x, z) - 1) * 17);
const near = (p, x, z, d) => Math.hypot(x - p.x, z - p.z) < d;
/** 나무나 덤불을 심어도 되는 자리인지. pad: 길에서 떨어질 거리 */
export const free = (x, z, pad = 1) => roadD(x, z) > pad && dry(x, z) > pad * 0.5 && !(boardD(x, z) < pad + 0.8) && !(Math.abs(x - CABIN.x) < 5 + pad && Math.abs(z - CABIN.z) < 5.4 + pad) && !(x < CABIN.x && x > -24 && z > 21 && z < 35) && !near(CAMP, x, z, 3.6 + pad) && !near(HOLLOW, x, z, 2.6 + pad) && !(Math.abs(x - LOOKOUT.x) < 6 + pad && z < -93) && !near(DAM, x, z, 8);
