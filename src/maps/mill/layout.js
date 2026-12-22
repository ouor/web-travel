import { clamp, lerp, ss } from '../../lib/util.js';

// x 동쪽, z 남쪽. 운하는 z=0 을 따라 동서로 흐르고, 동쪽 갑문에서 한 단 올라간다. 남쪽은 비탈에 노동자 주택이 층층이 선다

export const WL = -1.1, WH = 1.35, RISE = 2.4; // 아래 물, 위 물, 갑문이 올리는 땅 높이
export const LOCK = { x0: 50, x1: 70 };
export const BOUND = { x: -14, z: 21, rx: 92, rz: 87, rect: true }; // x -103..75, z -63..105
/** 운하의 반폭. 갑실에서 좁아진다 */
export const half = (x) => (x < 45 ? 5 : x < 49 ? lerp(5, 2.4, (x - 45) / 4) : x < 71 ? 2.4 : x < 75 ? lerp(2.4, 5, (x - 71) / 4) : 5);
export const hill = (z) => { const t = z - 48, n = -z - 70; return t > 0 ? (t < 8 ? 0.010625 * t * t : t < 80 ? 0.17 * (t - 4) : 12.92 + 0.09 * (t - 80)) : n > 0 ? 0.07 * n : 0; };
export const land = (x, z) => RISE * ss(42, 49.5, x) + hill(z);
/** 셰이더가 읽는 같은 땅 */
export const LAND = `float land(vec2 p){float t=p.y-48.,n=-p.y-70.;return ${RISE.toFixed(1)}*smoothstep(42.,49.5,p.x)+(t>0.?(t<8.?.010625*t*t:t<80.?.17*(t-4.):12.92+.09*(t-80.)):n>0.?.07*n:0.);}`;
export const height = (x, z) => (Math.abs(z) < half(x) ? (x < LOCK.x1 ? WL - 0.6 : WH - 0.6) : land(x, z));

/** 무쇠 다리. 양쪽 비탈까지 한 줄로 이어진다 */
export const BRIDGE = { x: 2, hw: 3.4, top: 4.2, reach: 28, open: 8.9 };
export const deck = (z) => { const t = clamp((Math.abs(z) - 4) / (BRIDGE.reach - 4)); return BRIDGE.top * (1 - lerp(t, t * t * (3 - 2 * t), 0.6)); };

export const MILL = { x0: -62, x1: -10, z0: -26.5, z1: -9.5, fl: 4.6, n: 5 }; // 1층은 들어갈 수 있는 직조실
export const TOWER = { x0: -10, x1: -3.4, z0: -17, z1: -9.2, h: 33 };
export const ENGINE = { x0: -44, x1: -30, z0: -40.5, z1: -26.52, h: 10.5 };
export const BOILER = { x0: -29.6, x1: -18, z0: -38, z1: -26.52, h: 6 };
export const FOUNDRY = { x0: 11, x1: 33, z0: -52, z1: -31, h: 9 };
export const STACK = { x: -20.5, z: -43.5, h: 50 };
export const YARD = { x0: -62, x1: -2, z0: -60, z1: -26.5, gate: -46 };
export const MARKET = { z0: 31, z1: 42 };
/** 비탈길 둘과 뒷골목. x 는 가운데 */
export const BROW = { x: -28, hw: 3.6 }, LANE = { x: -12, hw: 1.9 }, BOBBIN = { x: 4, hw: 3.6 };
export const VIA = { x: -114, hw: 4.4, top: 17, step: 16 }; // 고가 철길. 기둥은 z = 8 + 16k

/** 실내 셋. 하늘빛 대신 창과 등으로 밝힌다 */
export const ROOMS = [
  { ...MILL, y1: MILL.fl - 0.1 }, { ...ENGINE, y1: ENGINE.h }, { ...FOUNDRY, y1: FOUNDRY.h }, { ...BOILER, y1: BOILER.h },
];
export const roomAt = (x, z) => ROOMS.findIndex((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
export const inside = roomAt;
