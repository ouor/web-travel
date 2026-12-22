import { clamp, fbm, lerp, noise, polyDist, ss } from '../../lib/util.js';

// x 동쪽, z 남쪽. 남쪽 산자락의 신사 → 참배길(노점) → 둑 → 강 → 북쪽 들판의 발사장이 한 줄로 이어진다.
// w 는 강둑에서 잰 남북 거리다(강이 휘어도 단면은 같다). w=0 이 둑 위, 음수가 강 쪽.
export const meander = (x) => 10 * Math.sin((x - 10) * 0.016) ** 2;
export const WATER = -0.62, DECK = 3, LANE = 0.5; // 수면, 둑 위, 축제 터의 높이
const PROF = [[-1e4, 0.2], [-77, 0.2], [-70, 2.5], [-66, 2.5], [-59, 0.4], [-52, 0.28], [-47.5, -1], [-25, -1.02], [-20.6, 0.24], [-12.6, 0.45], [-2.8, DECK], [2.8, DECK], [11, LANE], [1e4, LANE]];
const prof = (w) => { let i = 1; while (w > PROF[i][0]) i++; const [a, p] = PROF[i - 1], [b, q] = PROF[i], t = (w - a) / (b - a); return lerp(p, q, t * 0.5 + t * t * (3 - 2 * t) * 0.5); };

export const RAIL = { x: 66, y: 3.55, z0: -262, z1: 104 };
export const STAIR = { x: 0, z0: 62, z1: 82, y0: LANE, y1: 12, hw: 2 }; // 신사로 오르는 돌계단. 가운데에 참이 있다
export const SHRINE = { x: 0, z: 94, hx: 15, hz: 13, y: 12 };
export const PLAZA = { x: 27, z: 28, r: 12.5 };
export const BRIDGE = { x: -42, z0: -12.5, z1: -47.5, hw: 1.35 }; // z 는 아래에서 강의 휨만큼 옮긴다
{ const m = meander(BRIDGE.x); BRIDGE.z0 = -19.6 + m; BRIDGE.z1 = -53 + m; }
export const LAUNCH = { x: 8, z: -128 };
export const BANKSTEP = { x: 0, w0: -2.7, w1: -12.8, hw: 1.6 }; // 둑에서 강가로 내려가는 콘크리트 계단
export const PADDIES = [];
for (const [x0, x1, rows] of [[-77, -58, [[26, 38.5], [39.5, 52]]], [-57, -38, [[21, 30.5], [31.5, 41.5], [42.5, 52]]], [-37, -19.5, [[17.5, 28], [29, 40], [41, 52]]]]) for (const [z0, z1] of rows) PADDIES.push({ x0, x1, z0, z1, y: 0.06 });
export const HOUSES = [
  { name: '이엉지붕 농가', x: -40, z: 65.5, rot: Math.PI, thatch: true, seed: 3 }, { name: '기와지붕 농가', x: -62, z: 65, rot: Math.PI, seed: 5 }, { name: '담배 가게', x: 36, z: 57.5, rot: Math.PI, shop: true, seed: 9 },
];
export const SUNFLOWERS = { x0: 44, x1: 56.5, z0: 14, z1: 27 };

const curve = (x0, x1, off = 0) => Array.from({ length: 25 }, (_, i) => { const x = lerp(x0, x1, i / 24); return [x, meander(x) + off]; });
export const ROADS = [
  { w: 2.9, pts: [[0, 60], [0, 40], [0, 20], [0, 9], [0, 1]] },
  { w: 1.9, pts: curve(-98, 98) },
  { w: 1.7, pts: [[0, 55.5], [-20, 55.6], [-46, 56.4], [-78, 56]] },
  { w: 1.7, pts: [[0, 50.5], [18, 49.5], [40, 47], [51, 41], [54.5, 33]] },
  { w: 2.3, pts: [[0, 28], [16, 28]] },
  { w: 1.2, pts: [[-42, meander(-42) - 1], [-42, meander(-42) - 21]] },
  { w: 1.2, pts: [[-42, meander(-42) - 52], [-41, meander(-41) - 62], [-36, meander(-36) - 68]] },
  { w: 1.5, pts: curve(-96, 54, -68) },
];
export const BOUND = { x: -8, z: 9, rx: 74.4, rz: 101, rect: true };
export const wOf = (x, z) => z - meander(x);
/** 돌계단 표면 */
export const stairY = (z) => { const { z0, z1, y0, y1 } = STAIR, t = clamp((z - z0) / (z1 - z0)); return y0 + (y1 - y0) * (t < 0.45 ? t / 0.9 : t < 0.55 ? 0.5 : (t - 0.1) / 0.9); };
export const bankStepY = (w) => lerp(DECK, 0.45, clamp((BANKSTEP.w0 - w) / (BANKSTEP.w0 - BANKSTEP.w1)));

function hills(x, z, w) {
  const far = ss(16, 75, Math.abs(w + 36)); // 강이 지나는 골짜기는 비워 둔다
  const N = ss(225, 420, -z), S = ss(104, 270, z), W = ss(112, 300, -x) * far, E = ss(104, 290, x) * far, sum = N + S + W + E; if (sum <= 0) return 0;
  const f = fbm(x * 0.0105 + 3, z * 0.0105 - 5, 4), g = fbm(x * 0.03, z * 0.03 + 7, 3);
  return N * (10 + 74 * f * f + 14 * g) + S * (18 + 70 * f) + (W + E) * (8 + 66 * f + 8 * g);
}
export function height(x, z) {
  const w = wOf(x, z), ax = Math.abs(x); let y = prof(w), rough = ss(3, 9, Math.abs(w)) * (w > -20 ? 1 : 0.5);
  if (z > 58) { const k = ss(60, 83, z) * (1 - ss(17, 34, ax)) + ss(74, 100, z) * ss(17, 34, ax) * 0.8; y += k * 11.5; rough += k; }
  y += hills(x, z, w);
  for (const c of PADDIES) { if (x < c.x0 - 1 || x > c.x1 + 1 || z < c.z0 - 1 || z > c.z1 + 1) continue; const e = Math.min(x - c.x0, c.x1 - x, z - c.z0, c.z1 - z), k = ss(-1, -0.3, e); y = lerp(y, e < 0 ? 0.68 : lerp(0.68, c.y, ss(0, 0.7, e)), k); rough *= 1 - k; }
  { const q = Math.hypot(Math.max(0, ax - SHRINE.hx), Math.max(0, Math.abs(z - SHRINE.z) - SHRINE.hz)); if (q < 6) { const k = 1 - ss(0, 6, q); y = lerp(y, SHRINE.y, k); rough *= 1 - k; } }
  if (z > 60 && z < 84 && ax < 7) { const k = 1 - ss(2.5, 6.5, ax), t = stairY(z) - (z < 81.9 && z > 62 && ax < 2.6 ? 0.4 : 0.05); y = lerp(y, t, k); rough *= 1 - k; }
  if (ax < 2.4 && w < -2.4 && w > -13) y = Math.min(y, bankStepY(w) - 0.14 * ss(-2.4, -3.2, w));
  const r = Math.abs(x - RAIL.x); if (r < 9.5 && z < RAIL.z1 + 2 && z > RAIL.z0) { const k = (1 - ss(2.3, 9, r)) * ss(14.6, 17.5, Math.abs(w + 36)); y = lerp(y, RAIL.y, k); rough *= 1 - k; }
  return y + rough * ((noise(x * 0.5, z * 0.5) - 0.5) * 0.14 + (noise(x * 0.13 + 9, z * 0.13) - 0.5) * 0.3);
}
export const roadDist = (x, z) => { let d = 1e9; for (const r of ROADS) d = Math.min(d, polyDist(r.pts, x, z) - r.w); return d; };
export const inPaddy = (x, z, pad = 0) => PADDIES.some((c) => x > c.x0 - pad && x < c.x1 + pad && z > c.z0 - pad && z < c.z1 + pad);
export function surface(x, z, y) {
  const w = wOf(x, z);
  if (y < WATER + 0.1 && w < -18 && w > -54) return 'water';
  if (PADDIES.some((c) => x > c.x0 + 0.7 && x < c.x1 - 0.7 && z > c.z0 + 0.7 && z < c.z1 - 0.7)) return 'water';
  if (Math.abs(x - BRIDGE.x) < BRIDGE.hw + 0.3 && z < BRIDGE.z0 && z > BRIDGE.z1) return 'wood';
  if (y - height(x, z) > 0.12) return 'hard';
  if (roadDist(x, z) < 0.2 || Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r || (Math.abs(x) < 12 && z > 82)) return 'dirt';
  return z > 62 ? 'leaves' : 'grass';
}
