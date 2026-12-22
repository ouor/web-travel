import { clamp, ss } from '../../lib/util.js';

// 실제 3.5km 구간을 네 역 사이 175m 로 줄였다. x 동쪽(삼성), z 남쪽
export const LANE = 3.25, half = (n) => 0.5 + LANE * n; // 중앙선 폭 0.5m 를 뺀 차로
export const MAIN = half(5), LINE = 27, SIDE = 9; // 찻길 반폭, 건물선, 교차로 쪽 보도 폭
/** 역마다 하나씩인 큰 교차로. n: 한 방향 차로 수, off: 신호 시차(초) */
export const CROSS = [
  { x: -260, n: 6, name: '강남역', en: 'Gangnam', no: 222, road: '강남대로', off: 0 },
  { x: -85, n: 3, name: '역삼역', en: 'Yeoksam', no: 221, road: '언주로', off: 17 },
  { x: 90, n: 4, name: '선릉역', en: 'Seolleung', no: 220, road: '선릉로', off: 34 },
  { x: 265, n: 7, name: '삼성역', en: 'Samseong', no: 219, road: '영동대로', off: 8 },
].map((c) => ({ ...c, w: half(c.n) }));
export const END = 560, DEEP = 300, CORNER = 7, KERB = 0.15;
/** 교차로 사이의 땅. a~b 는 연석, xa~xb 는 건물선 */
export const BLOCKS = Array.from({ length: 5 }, (_, i) => {
  const l = CROSS[i - 1], r = CROSS[i], a = l ? l.x + l.w : -END, b = r ? r.x - r.w : END;
  return { i, a, b, xa: l ? a + SIDE : a, xb: r ? b - SIDE : b };
});

/** 역삼역에서 솟았다가 삼성역으로 내려가는 언덕 */
export const hill = (x) => 6 * Math.exp(-(((x + 70) / 95) ** 2)) - 2 * ss(140, 300, x);
export const HILL_GLSL = 'float hill(float x){float a=(x+70.)/95.;return 6.*exp(-a*a)-2.*smoothstep(140.,300.,x);}';

/** 연석까지의 거리. 양수면 보도 안쪽 */
export function kerb(x, z) {
  let dx = 1e9; for (const c of CROSS) dx = Math.min(dx, Math.abs(x - c.x) - c.w);
  const dz = Math.abs(z) - MAIN, R = CORNER; return dx < R && dz < R ? R - Math.hypot(R - dx, R - dz) : Math.min(dx, dz);
}
/** 횡단보도에 닿는 보도는 턱을 낮춘다 */
function ramp(x, z) {
  let k = 0; for (const c of CROSS) { const u = Math.abs(x - c.x) - c.w, v = Math.abs(z) - MAIN; if (u < 12 && v < 12) k = Math.max(k, ss(2, 3, u) * ss(10, 9, u), ss(2, 3, v) * ss(10, 9, v)); }
  return k;
}
export const walkTop = (x, z) => { const d = kerb(x, z); if (d <= 0) return 0; const r = ramp(x, z); return KERB * (1 - r + r * ss(0.05, 1.6, d)) * (d > 0 ? 1 : 0) + r * 0.02 * (1 - ss(0.05, 1.6, d)); };

// ── 지하철 출입구. 계단은 dir(±1, x 방향)으로 내려간다
export const PIT = { w: 1.55, run: 6.6, land: 2.6, deep: 3.6 };
export const EXITS = [
  { s: 0, no: 11, x: -224, z: -19.2, dir: 1 }, { s: 0, no: 1, x: -222, z: 19.2, dir: 1 }, { s: 0, no: 5, x: -297, z: 19.2, dir: -1 }, { s: 0, no: 10, x: -297, z: -19.2, dir: -1 },
  { s: 1, no: 3, x: -112, z: -19.2, dir: -1 }, { s: 1, no: 2, x: -58, z: 19.2, dir: 1 }, { s: 1, no: 8, x: -58, z: -19.2, dir: 1 },
  { s: 2, no: 10, x: 61, z: -19.2, dir: -1 }, { s: 2, no: 4, x: 121, z: 19.2, dir: 1 }, { s: 2, no: 1, x: 61, z: 19.2, dir: -1 },
  { s: 3, no: 5, x: 224, z: -19.2, dir: -1 }, { s: 3, no: 4, x: 224, z: 19.2, dir: -1 }, { s: 3, no: 1, x: 305, z: 19.2, dir: 1 },
];
const PL = PIT.run + PIT.land;
export const pitRect = (e) => [Math.min(e.x, e.x + e.dir * PL), Math.max(e.x, e.x + e.dir * PL), e.z - PIT.w, e.z + PIT.w];
function pit(x, z) {
  for (const e of EXITS) { const u = (x - e.x) * e.dir; if (u > 0 && u < PL && Math.abs(z - e.z) < PIT.w) return PIT.deep * clamp(u / PIT.run); }
  return 0;
}

// ── 특별한 땅
export const ALLEY = { x: -215, w: 3.5, z0: -27, z1: -88 }; // 강남역 뒤 먹자골목
export const PARK = { x0: 113, x1: 178, z0: -27, z1: -96, gate: 131, tomb: { x: 150, z: -72, r: 7.5, h: 4.2 } }; // 선정릉
export const PLAZA = { x0: 180, x1: 232.75, z0: -27, z1: -47 }; // 삼성역 앞 광장
export const inPark = (x, z, p = 0) => x > PARK.x0 - p && x < PARK.x1 + p && z < PARK.z0 + p && z > PARK.z1 - p;
/** 능이 앉은 언덕과 봉분 */
export function parkRise(x, z) {
  if (!inPark(x, z)) return 0; const t = PARK.tomb, d = Math.hypot(x - t.x, (z - t.z) * 1.05), e = ss(0, 9, Math.min(x - PARK.x0, PARK.x1 - x)) * ss(-31, -46, z);
  const k = Math.min(1, d / t.r); const p = 1 - ss(0, 4, Math.max(Math.abs(x - t.x) - 5.4, Math.abs(z + 50.6) - 4.4)), g = e * (1.1 * ss(-34, -60, z) + 3.4 * ss(23, 11, d)); return g + (1.35 - g) * p + (d < t.r ? t.h * Math.sqrt(1 - k * k) ** 0.9 : 0);
}
export const height = (x, z) => hill(x) + (kerb(x, z) > 0 ? walkTop(x, z) + parkRise(x, z) - pit(x, z) : 0);
/** 구멍과 언덕을 뺀 바닥. 건물과 소품은 이 위에 놓는다 */
export const ground = (x, z) => hill(x) + walkTop(x, z);
