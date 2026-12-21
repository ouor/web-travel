import { smoothPath, ss, fbm } from '../../lib/util.js';
import { composeHeight, housePads, streamCut, terraces } from '../../kit/ground.js';

// 좌표: x 동쪽, z 남쪽, 단위 미터
export const ROADS = [
  { w: 2.5, main: true, pts: smoothPath([[16, 150], [13, 110], [12, 90], [9, 62], [7, 38], [3, 22], [-2, 8], [-4, -8], [0, -24], [7, -38], [9, -56], [3, -72], [1, -79]]) },
  { w: 1.6, pts: smoothPath([[-2, 7], [-18, 4], [-30, 1], [-37, -3]]) },
  { w: 1.6, pts: smoothPath([[-4, -8], [14, -10], [30, -11], [43, -10]]) },
  { w: 1.5, pts: smoothPath([[0, -24], [-16, -29], [-30, -33], [-37, -35]]) },
  { w: 1.5, pts: smoothPath([[1, 14], [10, 9], [20, 5], [26, 2]]) },
  { w: 1.4, pts: smoothPath([[12, 9], [18, 16], [23, 21]]) },
  { w: 1.4, pts: smoothPath([[8.5, -46], [13, -48], [16, -48]]) },
  { w: 1.4, pts: smoothPath([[-3, 14], [-9, 16], [-14, 17]]) },
  { w: 1.4, pts: smoothPath([[11, 79], [20, 80], [26, 80]]) },
];
export const STREAM = smoothPath([[-190, 18], [-130, 28], [-70, 36], [-40, 40], [-15, 37], [7, 38], [30, 41], [60, 37], [130, 44], [190, 40]]);
export const WATER_Y = -1.02;

// 집: 마당 중심, 마당 반폭, 향(local +z 가 대문 쪽)
const S = 0, E = Math.PI / 2, W = -Math.PI / 2;
export const HOUSES = [
  { name: '큰기와집', type: 'giwa', x: -20, z: -10, yw: 8.5, yd: 8, rot: S, bays: 5, seed: 1, gate: 'roof', gx: 1.5 },
  { name: '초가집', type: 'choga', x: -38, z: -15, yw: 7, yd: 7.2, rot: S, bays: 3, seed: 2, gate: 'twig', gx: 2 },
  { name: '윗기와집', type: 'giwa', x: -20, z: -41, yw: 7.5, yd: 6.8, rot: S, bays: 4, seed: 3, gate: 'open', gx: -2 },
  { name: '윗초가', type: 'choga', x: -39, z: -46, yw: 7, yd: 7, rot: S, bays: 3, seed: 4, gate: 'twig', gx: 2.5 },
  { name: '파란지붕집', type: 'modern', x: 21, z: -22, yw: 7.8, yd: 7.2, rot: S, seed: 5, roof: 0x2f5f93, wall: 0xe9e0cc, gate: 'open', gx: -2 },
  { name: '동쪽기와집', type: 'giwa', x: 42, z: -21, yw: 7.5, yd: 7, rot: S, bays: 4, seed: 6, gate: 'roof', gx: 0 },
  { name: '아랫초가', type: 'choga', x: -22, z: 17, yw: 7.2, yd: 7, rot: E, bays: 3, seed: 7, gate: 'twig', gx: 0 },
  { name: '주황지붕집', type: 'modern', x: 35, z: 1.5, yw: 7.2, yd: 7, rot: W, seed: 8, roof: 0xb4552f, wall: 0xdfe5df, gate: 'open', gx: 0 },
  { name: '마을회관', type: 'hall', x: 32, z: 22, yw: 7.5, yd: 7, rot: W, seed: 9, roof: 0x3f7a62, wall: 0xb9694a, gate: 'none', gx: 0, sign: ['눈골 마을회관', '경로당'] },
  { name: '윗마을 기와집', type: 'giwa', x: 24, z: -48, yw: 7.2, yd: 7, rot: W, bays: 4, seed: 10, gate: 'open', gx: 0 },
];
// 평평하게 다질 자리: hx,hz 반폭, f 는 주변 비탈로 이어지는 폭
const PADS = [
  ...housePads(HOUSES),
  { x: 13, z: 14, hx: 6, hz: 6, f: 6 },
  { x: 0, z: -84, hx: 5, hz: 5, f: 7 },
  { x: 34, z: 80, hx: 9, hz: 8, f: 5 },
  { x: 17.5, z: 69, hx: 3, hz: 3, f: 3 },
];
export const PADDIES = [];
for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) PADDIES.push({ x0: -52 + i * 17, x1: -35 + i * 17, z0: 48 + j * 13, z1: 61 + j * 13, y: -0.18 + (2 - i) * 0.35 });
for (let i = 0; i < 2; i++) PADDIES.push({ x0: 26 + i * 17, x1: 43 + i * 17, z0: 49, z1: 66, y: -0.1 + i * 0.3 });

export const PLACES = [
  { n: '눈골마을 어귀', x: 9, z: 52, r: 9 }, { n: '돌다리', x: 7, z: 38, r: 6 }, { n: '느티나무 쉼터', x: 13, z: 14, r: 10 },
  ...HOUSES.map((h) => ({ n: h.name, x: h.x, z: h.z, r: 8 })),
  { n: '솔바람 정자', x: 0, z: -84, r: 9 }, { n: '버스 정류장', x: 17, z: 69, r: 5 }, { n: '비닐하우스', x: 34, z: 80, r: 11 }, { n: '겨울 논', x: -26, z: 67, r: 20 },
];

function base(x, z) {
  let y = 7.5 * ss(34, -95, z);
  const r = Math.hypot(x, z > 0 ? z * 0.52 : (z + 2) * 0.86);
  const m = ss(60, 215, r);
  if (m > 0) {
    const n = fbm(x * 0.013 + 3, z * 0.013 + 8, 5), rg = 1 - Math.abs(fbm(x * 0.0065 - 4, z * 0.0065 + 2, 5) * 2 - 1);
    y += m * (12 + 58 * n) + ss(150, 430, r) * (30 + 150 * rg * rg);
  }
  return y;
}
export const height = composeHeight({ base, roads: ROADS, pads: PADS, layers: [terraces(PADDIES)], cuts: [streamCut(STREAM)] });
