import { CROSS, MAIN } from './layout.js';

/** 한 주기: 테헤란로 녹색 → 황색 → 전체 적색 → 교차로 녹색 → 황색 → 전체 적색 */
const G1 = 24, Y = 3, R = 2, G2 = 27, CYCLE = G1 + G2 + 2 * (Y + R);
/** main/cross: 차량 신호 g|y|r. walkX: 옆길을 건너는 보행 신호, walkZ: 테헤란로를 건너는 보행 신호 (남은 초, 0 이면 빨강) */
export function signalAt(c, t) {
  const p = (((t + c.off + 12) % CYCLE) + CYCLE) % CYCLE, q = p - G1 - Y - R;
  return { main: p < G1 ? 'g' : p < G1 + Y ? 'y' : 'r', cross: q < 0 ? 'r' : q < G2 ? 'g' : q < G2 + Y ? 'y' : 'r', walkX: p < G1 ? G1 - p : 0, walkZ: q >= 0 && q < G2 ? G2 - q : 0, t: p };
}
export const SIGNALS = CROSS.map((c) => signalAt(c, 0));
export const tickSignals = (t) => CROSS.forEach((c, i) => { SIGNALS[i] = signalAt(c, t); });
/** 건너는 데 걸리는 시간을 빼고도 남을 때만 발을 뗀다 */
export const canWalkZ = (i) => SIGNALS[i].walkZ > (2 * MAIN) / 1.55 - 1.5, canWalkX = (i) => SIGNALS[i].walkX + Y + R > (2 * CROSS[i].w) / 1.65 + 0.3;
