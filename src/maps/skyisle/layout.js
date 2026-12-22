import { alongPath, clamp, fbm, lerp, noise, rng, smoothPath, ss } from '../../lib/util.js';

/** 구름바다의 높이. 섬 밖에서는 여기가 바닥이다 */
export const SEA = -92;
const TAU = Math.PI * 2;

/**
 * 떠 있는 섬 하나. 둘레는 각도의 함수 R(a) 이고, 가장자리 높이는 늘 h0 다.
 * h0 가 일정해야 옆에서 날아드는 사람을 벽으로 막을지 땅에 올릴지 높이 하나로 가를 수 있다.
 */
export class Isle {
  constructor({ id, x, z, r, h0 = 0, seed = 1, deep = r * 0.62, wob = 1, hills = null, stretch = [1, 1] }) {
    Object.assign(this, { id, x, z, r, h0, seed, deep, hills }); const q = rng(seed * 77 + 5);
    this.waves = [[2, 0.075], [3, 0.055], [5, 0.034], [7, 0.02], [11, 0.013], [17, 0.008], [29, 0.004]].map(([n, k]) => [n, k * wob * q.range(0.7, 1.2), q() * TAU]); this.stretch = stretch;
    const N = 1440; this.tab = new Float32Array(N + 1); for (let i = 0; i <= N; i++) { const a = (i / N) * TAU, c = Math.cos(a) / stretch[0], s = Math.sin(a) / stretch[1]; let k = 1; for (const [n, w, p] of this.waves) k += w * Math.sin(a * n + p); this.tab[i] = (r * k) / Math.hypot(c, s); }
    this.max = Math.max(...this.tab);
  }
  R(a) { const t = ((((a / TAU) % 1) + 1) % 1) * (this.tab.length - 1), i = Math.floor(t), f = t - i; return this.tab[i] * (1 - f) + this.tab[Math.min(i + 1, this.tab.length - 1)] * f; }
  /** 가장자리까지의 거리. 안쪽이 + */
  inset(x, z) { const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz); return d > this.max ? this.max - d - 1 : this.R(Math.atan2(dz, dx)) - d; }
  top(x, z) { const e = this.inset(x, z); return this.h0 + (this.hills ? this.hills(x, z, e) : ss(0, this.r * 0.6, e) * (this.r * 0.05 + 1.6 * fbm(x * 0.07 + this.seed, z * 0.07, 3)) * 1.1); }
  /** 섬 밑면의 높이. 거꾸로 매달린 산처럼 뾰족한 바위가 늘어진다 */
  under(x, z) {
    { const n = noise(x * 0.12 + this.seed, z * 0.12) - 0.5, m = noise(x * 0.12 - 7, z * 0.12 + this.seed) - 0.5, q = 0.22 * this.r * ss(0, this.r * 0.25, this.inset(x, z)); x += n * q; z += m * q; } // 매달린 바위의 자리를 일그러뜨려 톱니처럼 고르지 않게 한다
    const e = this.inset(x, z); if (e <= 0) return this.h0; const k = clamp(e / this.r), C = 5 + this.r * 0.2, u = (x - this.x) / C + this.seed, v = (z - this.z) / C - this.seed, iu = Math.floor(u), iv = Math.floor(v); let peak = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const h = (n) => { const q = Math.sin((iu + a) * 127.1 + (iv + b) * 311.7 + n * 74.7) * 43758.5453; return q - Math.floor(q); }, d = Math.hypot(u - iu - a - 0.15 - 0.7 * h(1), v - iv - b - 0.15 - 0.7 * h(2)) / (0.75 + 0.45 * h(3)); if (d < 1) peak = Math.max(peak, (0.12 + 0.95 * h(4) ** 1.6) * (1 - d) ** 1.5 * (1 + 0.07 * Math.sin(Math.atan2(v - iv - b - 0.5, u - iu - a - 0.5) * 7))); }
    const n = noise(x * 0.09 + this.seed * 9, z * 0.09); return this.h0 - ss(0, 0.05, k) * (2.2 + this.r * 0.05) - this.deep * (Math.pow(k, 0.62) * (0.34 + 0.24 * n) + peak * 0.78 * ss(0.02, 0.4, k)) - 1.4 * noise(x * 0.35, z * 0.35) * ss(0, 0.1, k);
  }
}

// ── 큰 섬
export const TREE = { x: 6, z: -22, r: 5 }, POOL = { x: -1, z: -8.5, r: 3.4 }, PLAZA = { x: -7, z: 31, r: 6.5 }, MILL = { x: -55, z: 27 }, RUINS = { x: 55, z: -46, r: 11 }, LOOK = { x: -84, z: -18, y: 0.55 };
const FALLA = 0.86; // 물이 떨어지는 쪽의 각도
const hillsMain = (x, z, e) => {
  const rim = ss(0, 20, e), n = fbm(x * 0.022 + 3, z * 0.022 + 9, 3), bump = (a, b, r, h) => h * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (r * r));
  let y = 0.9 + n * 3.4 + bump(TREE.x, TREE.z, 26, 5.6) + bump(MILL.x, MILL.z, 17, 5.4) + bump(RUINS.x, RUINS.z, 20, 4.4) + bump(-46, -48, 24, 5) ;
  y *= rim; y += bump(-17.5, 65, 13.5, 4.6) * ss(0, 13, e) + (noise(x * 0.35, z * 0.35) - 0.5) * 0.16 * rim; // 마을과 나무가 내려다보이는 남쪽 언덕
  for (const p of PADS) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r + 5) y = lerp(y, p.y, 1 - ss(p.r, p.r + 5, d)); }
  const dr = roadDist(x, z); if (dr < 3) y -= 0.07 * (1 - ss(-0.4, 0.5, dr));
  const w = streamAt(x, z); if (w.d < 12) { y = lerp(y, Math.max(w.y + 0.34, 0) + Math.max(0, w.d - w.w) * 0.12, 1 - ss(w.w + 0.9, 12, w.d)); y = lerp(y, w.y - 0.42, 1 - ss(w.w * 0.45, w.w + 0.55, w.d)); }
  const pd = Math.hypot(x - POOL.x, z - POOL.z) + (noise(x * 0.7, z * 0.7) - 0.5) * 0.9; if (pd < POOL.r + 5) { y = lerp(y, STREAM_TOP + 0.3, 1 - ss(POOL.r + 0.3, POOL.r + 5, pd)); y = lerp(y, STREAM_TOP - 0.75, 1 - ss(POOL.r * 0.6, POOL.r + 0.5, pd)); }
  return y;
};
export const MAIN = new Isle({ id: 'main', x: 0, z: 0, r: 94, seed: 4, deep: 66, hills: hillsMain, stretch: [1.06, 0.95] });
{ const a = Math.atan2(-18, -84), q = MAIN.R(a) - 3.1; Object.assign(LOOK, { a, x: Math.cos(a) * q, z: Math.sin(a) * q }); }
// ── 다리 건너 작은 섬
export const OBS = { x: 138, z: 82, r: 3.6 };
export const EAST = new Isle({ id: 'east', x: 134, z: 76, r: 27, h0: 3, seed: 9, deep: 30, hills: (x, z, e) => { const rim = ss(0, 12, e); let y = rim * (0.7 + 2.2 * fbm(x * 0.05, z * 0.05 + 4, 3) + 2.4 * Math.exp(-((x - OBS.x) ** 2 + (z - OBS.z) ** 2) / 90)); const d = Math.hypot(x - OBS.x, z - OBS.z); y = lerp(y, 3, 1 - ss(5.6, 9.5, d)); const dr = roadDist(x, z); if (dr < 3) y -= 0.06 * (1 - ss(-0.4, 0.5, dr)); return y; } });

// ── 개울: 큰 나무 밑 샘에서 마을을 지나 가장자리까지
const STREAM_TOP = 4.9; export const POOL_Y = STREAM_TOP;
{ const R = MAIN.R(FALLA); MAIN.fall = { x: Math.cos(FALLA) * R, z: Math.sin(FALLA) * R, a: FALLA }; }
export const FALL = MAIN.fall;
export const STREAM = smoothPath([[-1.4, -6.5], [-5.5, 2], [-3.5, 12], [4.5, 21], [9.5, 30], [17, 38], [27, 43], [36, 50], [46, 57.5], [FALL.x - Math.cos(FALLA) * 6, FALL.z - Math.sin(FALLA) * 6], [FALL.x + Math.cos(FALLA) * 0.6, FALL.z + Math.sin(FALLA) * 0.6]], 7);
const LEN = [0]; for (let i = 1; i < STREAM.length; i++) LEN.push(LEN[i - 1] + Math.hypot(STREAM[i][0] - STREAM[i - 1][0], STREAM[i][1] - STREAM[i - 1][1])); export const STREAM_L = LEN.at(-1);
/** 물이 흘러 내려간 거리 s 에서의 수면. 군데군데 작은 여울이 있다 */
const STEPS = [[13, 0.75], [33, 0.7], [62, 0.6]];
export const streamY = (s) => { const u = clamp(s / STREAM_L); let y = lerp(STREAM_TOP - 2.05, 0.02, u ** 0.85); for (const [p, h] of STEPS) y += h * (1 - ss(p - 0.5, p + 0.5, s)); return Math.max(y, -0.05); };
export const streamW = (s) => 0.85 + 0.75 * ss(0, 40, s) + 0.16 * Math.sin(s * 0.5) + 0.12 * Math.sin(s * 1.3 + 1);
/** 선분 묶음까지의 거리. 4 m 칸마다 가까울 수 있는 선분만 추려 두고 그 안에서 찾는다. 선분: [x, z, dx, dz, 뺄 폭, 번호] */
class Near {
  constructor(segs) { this.s = segs; this.cells = new Map(); this.i = 0; this.t = 0; }
  one(g, x, z) { const l = g[2] * g[2] + g[3] * g[3], t = l ? clamp(((x - g[0]) * g[2] + (z - g[1]) * g[3]) / l) : 0; this.u = t; return Math.hypot(x - g[0] - g[2] * t, z - g[1] - g[3] * t) - g[4]; }
  dist(x, z) { const a = Math.floor(x / 4), b = Math.floor(z / 4), k = a * 4096 + b; let c = this.cells.get(k); if (!c) { const d = this.s.map((g) => this.one(g, a * 4 + 2, b * 4 + 2)), m = Math.min(...d) + 5.7; c = this.s.filter((_, i) => d[i] <= m); this.cells.set(k, c); } let m = 1e9; for (const g of c) { const d = this.one(g, x, z); if (d < m) { m = d; this.i = g[5]; this.t = this.u; } } return m; }
}
const segsOf = (pts, w) => pts.slice(1).map((p, i) => [pts[i][0], pts[i][1], p[0] - pts[i][0], p[1] - pts[i][1], w, i]);
const streamNear = new Near(segsOf(STREAM, 0));
/** 개울까지의 거리 d, 그 자리의 수면 y, 반폭 w, 흘러온 거리 s */
export function streamAt(x, z) {
  if (x < -20 || x > 80 || z < -20 || z > 90) return { d: 99, y: 0, w: 1, s: 0 };
  const d = streamNear.dist(x, z), i = streamNear.i, s = LEN[i] + streamNear.t * (LEN[i + 1] - LEN[i]);
  return { d, y: streamY(s), w: streamW(s), s };
}

// ── 집터. rot 은 문이 보는 방향(0 = 남쪽 +z)
export const HOUSES = [
  { x: -17.5, z: 24, rot: 1.25, a: 3.1, b: 2.5, wall: 2.2, roof: 4.3, tile: 'coral', seed: 1, home: true },
  { x: -17.8, z: 36.5, rot: 1.9, a: 2.6, b: 2.2, wall: 2.5, roof: 3.7, tile: 'teal', seed: 2 },
  { x: -6.5, z: 42.5, rot: 3.05, a: 2.9, b: 2.2, wall: 2.2, roof: 3.6, tile: 'ochre', seed: 3 },
  { x: -29, z: 17.5, rot: 0.9, a: 2.4, b: 2.3, wall: 2.1, roof: 4.2, tile: 'blue', seed: 4 },
  { x: -29.5, z: 45, rot: 2.3, a: 2.7, b: 2.2, wall: 2.1, roof: 3.6, tile: 'coral', seed: 5 },
  { x: 16.5, z: 21.5, rot: -0.75, a: 2.9, b: 2.3, wall: 2.4, roof: 4.0, tile: 'blue', seed: 6 },
  { x: 29.5, z: 31, rot: -0.35, a: 2.5, b: 2.3, wall: 2.2, roof: 4.3, tile: 'coral', seed: 7 },
  { x: 14.5, z: 51, rot: 2.65, a: 2.7, b: 2.3, wall: 2.2, roof: 3.9, tile: 'teal', seed: 8 },
  { x: 43, z: 38.5, rot: -0.3, a: 2.5, b: 2.1, wall: 2.1, roof: 3.6, tile: 'ochre', seed: 9 },
  { x: 2.5, z: 57.5, rot: 2.9, a: 2.3, b: 2.1, wall: 2.0, roof: 3.9, tile: 'coral', seed: 10 },
];
const PADS = [...HOUSES.map((h) => ({ x: h.x, z: h.z, r: h.a + 1.4 })), { ...PLAZA, r: PLAZA.r }, { ...RUINS, r: RUINS.r }, { ...MILL, r: 6 }, { ...LOOK, r: 3.6 }];

// 선돌 터에 고리로 깔린 돌: [반지름, 개수]. 군데군데 빠져 있다
export const SLABS = [[4.0, 22], [4.75, 26], [5.5, 30]], slabAt = (i, q) => noise(i * 0.55 + q, q) >= 0.36;
/** 깔린 돌의 가장자리까지의 거리. 돌 위에서 음수 */
export function slabDist(x, z) { const dx = x - RUINS.x, dz = z - RUINS.z, d = Math.hypot(dx, dz); let b = d - 3.15; if (d > 7) return 9; const a = (Math.atan2(dx, dz) + 6.283185) % 6.283185; for (const [q, n] of SLABS) { const i = Math.floor((a / 6.283185) * n) % n; b = Math.min(b, Math.abs(d - q) - 0.36 + (slabAt(i, q) ? 0 : 0.5)); } return b; }

// ── 길
export const ENDS = (() => { const a = Math.atan2(EAST.z - 0, EAST.x), p = MAIN.R(a) - 1.2, q = EAST.R(a + Math.PI) - 1.2; return { a, ax: Math.cos(a) * p, az: Math.sin(a) * p, bx: EAST.x - Math.cos(a) * q, bz: EAST.z - Math.sin(a) * q }; })();
const path = (pts, w, main) => ({ pts: smoothPath(pts, 6), w, main });
export const FORD = { x: 7.6, z: 27, rot: 0 }; // 마을 돌다리
export const ROADS = [
  path([[-17.6, 66], [-15.6, 61.5], [-12.6, 56], [-14.2, 50.5], [-13, 45.5], [-9, 37]], 0.9, true), path([[-9, 27], [-12.5, 17], [-10.5, 7], [-6.5, -1], [-6, -6]], 0.85, true),
  path([[-1, 30], [4, 28.6], [12, 26.6], [22, 26.8], [33, 36.5], [46, 43.5], [62, 44], [ENDS.ax - 3, ENDS.az - 0.5], [ENDS.ax + 0.6, ENDS.az]], 0.9, true),
  path([[-13, 33.5], [-23, 30], [-36, 29], [-47, 31], [-51.4, 28.9]], 0.95), path([[-50, 20], [-62, 8], [-72, -8], [LOOK.x + 4.4, LOOK.z + 1.2]], 0.85), path([[-6.2, -7], [-10, -20], [-3, -34], [14, -40], [32, -44], [44, -45.5]], 0.85),
  path([[LOOK.x + 4.4, LOOK.z - 1], [-62, -34], [-38, -38], [-12, -31]], 0.75), path([[22, 27], [26, 14], [28, -4], [36, -24], [46, -38]], 0.75), path([[ENDS.bx - 0.6, ENDS.bz], [ENDS.bx + 4, ENDS.bz + 1.5], [125, 72.5], [131, 76.6], [134.6, 79.4]], 0.85), path([[143, 72.6], [137, 71.6], [131, 72.6], [125.5, 72.6]], 0.85), path([[6, 47], [9, 45.5], [12, 46.5]], 0.6), path([[-9, 37], [-4, 37.5], [3, 50], [4, 54]], 0.6),
];
// 집마다 문 앞에서 가까운 길까지 오솔길을 낸다
for (const h of HOUSES) { const x = h.x + Math.sin(h.rot) * (h.b + 0.7), z = h.z + Math.cos(h.rot) * (h.b + 0.7); let b = 1e9, q = null; for (const r of ROADS) for (const p of r.pts) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < b) { b = d; q = p; } } { const d = Math.hypot(PLAZA.x - x, PLAZA.z - z) - PLAZA.r; if (d < b) { b = d; q = [PLAZA.x + ((x - PLAZA.x) * PLAZA.r) / (d + PLAZA.r), PLAZA.z + ((z - PLAZA.z) * PLAZA.r) / (d + PLAZA.r)]; } } if (b > 1 && b < 13) ROADS.push(path([[x, z], [(x + q[0]) / 2 + Math.sin(h.rot) * 0.5, (z + q[1]) / 2 + Math.cos(h.rot) * 0.5], [q[0], q[1]]], 0.55)); }
const roadNear = new Near(ROADS.flatMap((r) => segsOf(r.pts, r.w)));
export function roadDist(x, z) { return Math.min(roadNear.dist(x, z), Math.hypot(x - PLAZA.x, z - PLAZA.z) - PLAZA.r, Math.hypot(x + 17.6, z - 66) - 2, Math.hypot(x - 142.6, z - 72.6) - 1.9); }
for (const p of PADS) p.y = 0;
// 집터의 높이는 집터가 없는 땅에서 잰다
{ const list = PADS.splice(0); const ys = list.map((p) => { const w = streamAt(p.x, p.z); return Math.max(MAIN.top(p.x, p.z), w.d < 12 ? w.y + 0.5 : 0); }); list.forEach((p, i) => { p.y = p.x === LOOK.x ? LOOK.y - 0.04 : ys[i]; }); PADS.push(...list); }

// ── 걸을 수 있거나 날아가 내릴 수 있는 둘레의 섬들
export const ISLETS = [
  { id: 'arch1', x: 146, z: -62, r: 21, h0: 15, seed: 21 }, { id: 'arch2', x: 189, z: -88, r: 13, h0: 13, seed: 22 }, { id: 'west', x: -168, z: 22, r: 23, h0: -9, seed: 23 }, { id: 'north', x: -92, z: -150, r: 25, h0: 24, seed: 24 },
  { id: 'high', x: 44, z: -176, r: 17, h0: 41, seed: 25 }, { id: 'south', x: -96, z: 142, r: 17, h0: -18, seed: 26 }, { id: 'bit1', x: 112, z: 6, r: 6.5, h0: -7, seed: 27 }, { id: 'bit2', x: -122, z: 74, r: 7.5, h0: 6, seed: 28 }, { id: 'bit3', x: 98, z: 118, r: 5, h0: -5, seed: 29 }, { id: 'bit4', x: 6, z: 132, r: 8, h0: -12, seed: 30 }, { id: 'bit5', x: -128, z: -72, r: 6, h0: 12, seed: 31 }, { id: 'bit6', x: 96, z: -112, r: 7, h0: 3, seed: 32 },
].map((o) => new Isle({ wob: 1.25, deep: o.r * 1.15, ...o }));
export const ISLES = [MAIN, EAST, ...ISLETS];
export const BOUND = { x: 0, z: 0, rx: 262, rz: 262 };

// ── 높이. 큰 섬들은 자주 찾으므로 격자로 재어 둔다
export const GX = -116, GZ = -112, GS = 0.5, GW = 584, GH = 452; // x -116..176, z -112..114
const grid = new Float32Array(GW * GH).fill(-999);
for (const isle of [MAIN, EAST]) for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = GX + i * GS, z = GZ + j * GS; if (isle.inset(x, z) > -1.6) grid[j * GW + i] = isle.top(x, z); }
export const heightGrid = grid;
function sample(x, z) { const u = (x - GX) / GS, v = (z - GZ) / GS, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = j * GW + i, a = grid[k], b = grid[k + 1], c = grid[k + GW], d = grid[k + GW + 1]; return Math.min(a, b, c, d) < -900 ? null : (a * (1 - f) + b * f) * (1 - g) + (c * (1 - f) + d * f) * g; }
export const isleAt = (x, z) => { for (const i of ISLES) { const dx = x - i.x, dz = z - i.z; if (dx * dx + dz * dz < i.max * i.max && i.inset(x, z) > 0) return i; } return null; };
export const topOf = (i, x, z) => (i === MAIN || i === EAST ? sample(x, z) ?? i.top(x, z) : i.top(x, z));
/** 섬 위의 땅 높이. 섬이 없으면 null */
export const land = (x, z) => { const i = isleAt(x, z); return i ? topOf(i, x, z) : null; };
/** 물건을 놓을 때 쓰는 높이 */
export const gy = (x, z) => land(x, z) ?? 0;

/** 지금 걷는 사람. 섬보다 아래로 내려가면 그 섬은 바닥이 아니라 머리 위의 바위가 된다 */
export const who = { pos: null };
export const STEP_UP = 1; // 가장자리보다 이만큼 낮은 데까지는 날아들면 땅에 올라선다
export function height(x, z) { const i = isleAt(x, z); return i && (!who.pos || who.pos.y >= i.h0 - STEP_UP || Math.abs(x - who.pos.x) + Math.abs(z - who.pos.z) > 40) ? topOf(i, x, z) : SEA; }

export const slope = (x, z) => Math.hypot(gy(x + 0.6, z) - gy(x - 0.6, z), gy(x, z + 0.6) - gy(x, z - 0.6)) / 1.2;
/** 풀이나 나무를 놓아도 되는 자리인지. pad 만큼 길·집·물에서 떨어진다 */
export function free(x, z, pad = 0.5) {
  const i = isleAt(x, z); if (!i || i.inset(x, z) < pad + 0.8) return false; if (i === MAIN) { const w = streamAt(x, z); if (w.d < w.w + pad) return false; if (Math.hypot(x - POOL.x, z - POOL.z) < POOL.r + pad + 0.6 || Math.hypot(x - TREE.x, z - TREE.z) < 8 + pad || Math.hypot(x - RUINS.x, z - RUINS.z) < RUINS.r + pad || Math.hypot(x - MILL.x, z - MILL.z) < 5.4 + pad || Math.hypot(x - LOOK.x, z - LOOK.z) < 6 + pad) return false; for (const h of HOUSES) if (Math.hypot(x - h.x, z - h.z) < Math.max(h.a, h.b) + 1.1 + pad) return false; }
  if (i === EAST && Math.hypot(x - OBS.x, z - OBS.z) < 6 + pad) return false; return roadDist(x, z) > pad;
}
export { alongPath };
