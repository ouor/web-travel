import { clamp, fbm, lerp, noise, smoothPath, ss } from '../../lib/util.js';
import { composeHeight } from '../../kit/ground.js';

// x 동쪽, z 남쪽. 남쪽 버스길로 들어와 마을을 지나고, 북쪽 끝에서 삼나무 숲 돌계단을 올라 신사에 닿는다.
export const E = Math.PI / 2;
export const BOUND = { x: 0, z: -15, rx: 57, rz: 93, rect: true };
export const ROAD = smoothPath([[16, 200], [10, 130], [3, 92], [0, 70], [1.5, 54], [4, 40], [3, 26], [-1, 12], [-2.5, 0], [-1, -12], [0, -24]]);
export const LANE_E = smoothPath([[-0.6, 9.6], [8, 10.4], [18, 9.4], [27, 9]]);
export const LANE_W = smoothPath([[-1.8, 5.8], [-10, 6.6], [-20, 5], [-28, 2], [-34, -3], [-40, -11], [-42, -16]]);
export const ROADS = [{ w: 2.1, main: true, pts: ROAD }, { w: 1.1, pts: LANE_E }, { w: 0.8, pts: LANE_W }];

// ── 돌계단: [시작 z, 끝 z, 단 수]. 층계참마다 도리이가 선다
export const RISE = 0.16, TREAD = 0.4, FOOT = 2, HALF = 1.7;
export const FLIGHTS = [[-24, -38, 35], [-43, -57, 35], [-62, -74, 30]];
export const TOP = FOOT + RISE * 100;
/** 계단 중심선. 살짝 휘어 있어 신사가 끝까지 보이지 않는다 */
export const stairX = (z) => 1.9 * Math.sin(Math.PI * clamp((-24 - z) / 50));
const climb = (z, f) => { let y = FOOT; for (const [a, b, n] of FLIGHTS) y += f(clamp((a - z) / TREAD, 0, n), z < a && z > b) * RISE; return y; };
export const rampY = (z) => climb(z, (k) => k);
/** 발이 닿는 높이(단마다 끊어진다) */
export const stepY = (z) => climb(z, (k, on) => (on ? Math.ceil(k) : k));
export const onStair = (x, z, pad = 0) => z < -23.8 && z > -74.2 && Math.abs(x - stairX(z)) < HALF + pad;

// ── 개울: 서쪽 산에서 내려와 밭과 마을 사이를 지난다
const CREEK = [[-140, -60], [-60, -44], [-36, -37], [-18, -33], [2, -28.5], [22, -24], [44, -22.5], [70, -27], [110, -33], [220, -40]];
export function creekX(z) { let i = 0; while (i < CREEK.length - 2 && z > CREEK[i + 1][0]) i++; const [a, x0] = CREEK[i], [b, x1] = CREEK[i + 1]; return lerp(x0, x1, ss(0, 1, (z - a) / (b - a))) + Math.sin(z * 0.23) * 0.7; }
export const creekDist = (x, z) => Math.abs(x - creekX(z));

// ── 터
export const PLOT = {
  shop: { x: -4.4, z: 36, rot: E, w: 8.2, d: 6 }, home: { x: 14.6, z: 26, rot: -E, w: 10.92, d: 7.28 }, ruin: { x: -12.6, z: 17, rot: E, w: 10.92, d: 7.28 },
  thatch: { x: 11.5, z: -3, rot: -E, w: 10, d: 7 }, kura: { x: -11, z: -1.4, rot: E, w: 5, d: 4.2 }, school: { x: 44, z: 8, rot: -E, w: 21, d: 7.6 },
  stop: { x: 5.9, z: 52, rot: -E, w: 3.4, d: 2 }, grave: { x: -43, z: -17, rot: E, w: 11, d: 11 },
};
const swap = (p) => [Math.abs(p.rot) > 1 ? p.d / 2 : p.w / 2, Math.abs(p.rot) > 1 ? p.w / 2 : p.d / 2];
/** 어느 집터에서든 pad 안쪽이면 참 */
export const inPlot = (x, z, pad = 0) => Object.values(PLOT).some((p) => { const [a, b] = swap(p); return Math.abs(x - p.x) < a + pad && Math.abs(z - p.z) < b + pad; });
export const YARD = { x: 31, z: 9, hx: 9, hz: 13 }, SHRINE = { x: 0, z: -90, hx: 17, hz: 14.5 };
export const FIELD = { x0: -54, x1: -29.5, z0: 14, z1: 58 }, TIER = 8, RISE_F = 0.85;
/** 다랑밭 단 높이. 서쪽으로 갈수록 한 단씩 오른다 */
const tier = (x, z) => { const u = (FIELD.x1 - x + Math.sin(z * 0.16) * 1.1) / TIER, k = Math.floor(u); return Math.max(0, k + ss(0, 0.075, u - k)) * RISE_F; };
export const inField = (x, z, pad = 0) => x > FIELD.x0 - pad && x < FIELD.x1 + pad && z > FIELD.z0 - pad && z < FIELD.z1 + pad;

const valley = (z) => 1.2 - Math.max(z, -25) * 0.032;
function base(x, z) {
  const north = clamp((-24 - z) / 50), r = Math.hypot(x, z + 15), ridge = 1 - Math.abs(fbm(x * 0.008 + 5, z * 0.008 - 2, 5) * 2 - 1);
  const side = ss(x > 0 ? 50 : 54, 170, Math.abs(x)) * (14 + 62 * fbm(x * 0.013 + 3, z * 0.013, 4));
  const wild = ss(4, 30, Math.abs(x - stairX(z))) * north * (fbm(x * 0.03 + 8, z * 0.03, 3) - 0.42) * 11;
  return valley(z) + north * 16 + wild + side + ss(-103, -190, z) * (30 + 40 * fbm(x * 0.012, z * 0.012 + 7, 4)) + ss(130, 400, r) * (30 + 150 * ridge * ridge);
}
const bed = (z) => base(creekX(z), z) - 0.85;
/** 개울 수면 */
export const waterY = (z) => (bed(z - 2) + bed(z) * 2 + bed(z + 2)) / 4 + 0.25;
const pads = [
  ...Object.values(PLOT).map((p) => { const [hx, hz] = swap(p); return { x: p.x, z: p.z, hx: hx + 0.8, hz: hz + 0.8, f: 4 }; }),
  { ...YARD, f: 5, y: valley(8) }, { ...SHRINE, f: 8, y: TOP },
];
pads[5].y = valley(8); // 학교는 운동장과 같은 높이
export const height = composeHeight({
  base, roads: ROADS, pads, rough: 1.1,
  layers: [
    (s, x, z) => { if (inField(x, z, 4)) { const k = ss(-4, 0, Math.min(x - FIELD.x0, FIELD.x1 - x, z - FIELD.z0, FIELD.z1 - z)); s.y = lerp(s.y, valley(z) + tier(x, z) + 0.15, k); s.flat = Math.max(s.flat, k * 0.7); } },
    (s, x, z) => { if (z < -18 && z > -80) { const d = Math.abs(x - stairX(z)), k = (1 - ss(HALF + 0.3, HALF + 4.5, d)) * ss(-18, -24, z) * ss(-80, -74, z); s.y = lerp(s.y, rampY(z) - 0.14, k); s.flat = Math.max(s.flat, k); } },
  ],
  cuts: [(y, x, z) => { const d = creekDist(x, z); return d < 4.5 ? lerp(y, Math.min(y, waterY(z) - 0.4), 1 - ss(0.8 + noise(x * 0.5, z * 0.5) * 0.6, 3.4, d)) : y; }],
});
/** 삼나무 숲 바닥(0~1). 바늘잎과 이끼로 덮인다 */
export const grove = (x, z) => Math.max(ss(-14, -26, z + noise(x * 0.12, z * 0.12) * 8), ss(46, 58, Math.abs(x) + noise(x * 0.1, z * 0.1 + 4) * 8) * 0.9);
