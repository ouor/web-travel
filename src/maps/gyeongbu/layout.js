import { clamp, fbm, noise, ss } from '../../lib/util.js';

// 열차는 원점에 멈춰 있고 풍경이 움직인다. 부산 쪽이 -z, 진행 방향 왼쪽(동쪽)이 -x.
// 노선 위의 자리는 서울역에서 잰 거리 s(m)로 나타내고, 화면에서는 z = (지금 거리 - s) 에 놓인다.
export const LEN = 13800, PAD = 1600, CHUNK = 200, SEE = 1600;
export const RAIL = -1.2, BED = -1.75; // 객실 바닥이 0. 레일 윗면, 노반 윗면
export const TRACK2 = 4.2, PLAT = -0.62; // 옆 선로의 x, 승강장 높이

// ── 객차
export const CAR = { L: 20, gap: 0.9, W: 1.5, H: 2.36, vest: 1.9 };
export const CARS = [
  { n: '1호차', kind: 'seat', label: '일반실', z: -31.35, tint: 0 },
  { n: '2호차', kind: 'cafe', label: '카페 객차', z: -10.45, tint: 1 },
  { n: '3호차', kind: 'seat', label: '일반실', z: 10.45, tint: 0 },
  { n: '4호차', kind: 'view', label: '전망 객차', z: 31.35, tint: 2 },
];

// ── 노선
export const STOPS = [
  { n: '서울', en: 'Seoul', s: 0, wait: 40 }, { n: '수원', en: 'Suwon', s: 3000, wait: 20 }, { n: '대전', en: 'Daejeon', s: 5900, wait: 24 },
  { n: '동대구', en: 'Dongdaegu', s: 9500, wait: 24 }, { n: '부산', en: 'Busan', s: 13800, wait: 45 },
];
/** 서지 않고 지나가는 작은 역 */
export const HALTS = [{ n: '영등포', en: 'Yeongdeungpo', s: 1930 }, { n: '평택', en: 'Pyeongtaek', s: 3950 }, { n: '조치원', en: 'Jochiwon', s: 4860 }, { n: '추풍령', en: 'Chupungnyeong', s: 7380 }, { n: '구미', en: 'Gumi', s: 8220 }, { n: '밀양', en: 'Miryang', s: 10800 }, { n: '물금', en: 'Mulgeum', s: 12020 }, { n: '구포', en: 'Gupo', s: 12640 }];
/** 지나는 곳 이름. 전광판과 화면의 지명에 쓴다 */
export const AREAS = [
  [-9e9, '서울역'], [380, '용산'], [930, '한강철교'], [1530, '노량진'], [1800, '영등포'], [2250, '안양'], [2820, '수원역'], [3330, '평택평야'], [4250, '천안'], [4720, '조치원'], [5060, '금강'], [5320, '대전'], [5760, '대전역'], [6200, '옥천'],
  [6680, '영동 포도밭'], [7180, '추풍령'], [7700, '김천'], [8030, '구미'], [8540, '왜관철교'], [8900, '대구'], [9360, '동대구역'], [9760, '남성현 고개'], [10130, '청도 감나무 마을'], [10700, '밀양'], [11220, '삼랑진'], [11620, '물금 낙동강'], [12380, '구포'], [12860, '부산'], [13660, '부산역'],
];
export const areaAt = (s) => { let n = AREAS[0][1]; for (const [a, b] of AREAS) if (s >= a) n = b; return n; };
export const TUNNELS = [[6330, 6640], [7010, 7170], [9790, 10110], [12890, 13070]];
export const inTunnel = (s, pad = 0) => TUNNELS.some(([a, b]) => s > a - pad && s < b + pad);
/** 선로를 가로지르는 강: s 중심, h 물의 반폭, bank 둑의 폭, y 물 높이 */
export const CROSS = [
  { n: '한강', s: 1225, h: 240, bank: 26, y: -13.2, bend: 40, truss: 'side' }, { n: '진위천', s: 3680, h: 13, bank: 12, y: -6.4, bend: 26 }, { n: '금강', s: 5180, h: 62, bank: 24, y: -10.5, bend: 30, truss: 'girder' },
  { n: '초강', s: 7560, h: 17, bank: 13, y: -8.4, bend: 20, truss: 'girder' }, { n: '낙동강', s: 8710, h: 118, bank: 26, y: -11, bend: 34, truss: 'over' }, { n: '밀양강', s: 11010, h: 66, bank: 22, y: -9.5, bend: 26, truss: 'girder' },
];
export const BRIDGES = CROSS.map((r) => ({ ...r, a: r.s - r.h - r.bank - 4, b: r.s + r.h + r.bank + 4 }));

/** [s, 값...] 표를 부드럽게 잇는다. 땅은 같은 s 를 한 줄씩 물으므로 마지막 줄을 기억해 둔다 */
const table = (rows) => {
  const n = rows[0].length, v = new Float64Array(n); let at = NaN;
  return (s, k) => {
    if (s === at) return v[k]; at = s; let i = 0; while (i < rows.length && s >= rows[i][0]) i++; const a = rows[Math.max(0, i - 1)], b = rows[Math.min(i, rows.length - 1)], u = a === b ? 0 : ss(a[0], b[0], s);
    for (let j = 1; j < n; j++) v[j] = a[j] + (b[j] - a[j]) * u; return v[k];
  };
};
const last = (f) => { let at = NaN, v = 0; return (s) => { if (s !== at) { at = s; v = f(s); } return v; }; };
// 둑 높이 | 왼쪽: 언덕이 시작하는 거리, 언덕 높이, 먼 산 높이 | 오른쪽도 같음
const LAND = table([
  [-1600, 0.3, 300, 40, 190, 300, 30, 150], [0, 0.3, 190, 95, 120, 420, 14, 110], [650, 0.6, 330, 26, 120, 520, 10, 110], [900, 4.5, 700, 6, 130, 700, 6, 110], [1520, 4.2, 600, 8, 170, 700, 6, 100], [2000, 0.8, 330, 26, 190, 620, 10, 80], [2700, 0.8, 260, 34, 150, 520, 14, 90],
  [3000, 0.5, 170, 42, 110, 520, 14, 90], [3380, 2.4, 420, 14, 100, 560, 10, 90], [4100, 3.2, 480, 14, 120, 560, 12, 110], [4600, 2.6, 200, 30, 160, 260, 26, 150], [5050, 4.4, 170, 40, 190, 230, 36, 180], [5320, 3.5, 210, 40, 220, 240, 36, 200], [5650, 0.6, 330, 34, 260, 430, 26, 220], [6150, 0.7, 230, 44, 280, 260, 40, 240],
  [6300, 2, 26, 74, 300, 22, 84, 260], [6680, 2.6, 40, 60, 320, 110, 44, 280], [6960, 2.4, 24, 80, 330, 40, 70, 300], [7200, 2.4, 60, 60, 340, 150, 56, 300], [7480, 3.4, 120, 52, 330, 100, 50, 300], [7900, 2.6, 190, 40, 260, 330, 26, 220], [8250, 3.2, 260, 28, 300, 430, 20, 260], [8600, 5, 300, 30, 280, 360, 26, 220], [8900, 3.8, 320, 24, 240, 330, 24, 220],
  [9200, 0.8, 380, 22, 270, 460, 22, 240], [9650, 0.8, 260, 40, 280, 300, 40, 260], [9780, 2, 22, 88, 320, 20, 82, 300], [10130, 2.4, 70, 56, 320, 90, 50, 300], [10600, 2.6, 110, 46, 300, 150, 44, 290], [10900, 4.6, 190, 40, 280, 250, 30, 270], [11200, 4.6, 110, 60, 300, 330, 20, 260],
  [11500, 3.8, 15, 105, 330, 640, 40, 250], [12300, 3.8, 15, 100, 320, 640, 40, 250], [12520, 1.6, 110, 60, 280, 620, 30, 240], [12800, 1.4, 60, 70, 280, 40, 60, 260], [13090, 1, 60, 60, 260, 40, 66, 270], [13350, 0.6, 700, 5, 40, 74, 92, 270], [13900, 0.4, 700, 5, 40, 66, 100, 280], [15400, 0.4, 700, 5, 60, 66, 100, 280],
]);
const BEDW = table([[-1600, 26, 30], [500, 26, 30], [880, 3.6, 7.9], [1540, 3.6, 7.9], [1700, 9, 15], [2150, 9, 15], [2330, 4.5, 58], [2700, 4.5, 58], [2790, 18, 24], [3230, 18, 24], [3380, 3.6, 7.9], [5480, 3.6, 7.9], [5700, 18, 24], [6120, 18, 24], [6280, 3.6, 7.9], [9080, 3.6, 7.9], [9290, 18, 24], [9700, 18, 24], [9780, 3.6, 7.9], [13090, 3.6, 7.9], [13380, 27, 30], [15400, 27, 30]]);
export const bedL = last((s) => { let w = BEDW(s, 1); for (const h of HALTS) if (h.s > 2200) w = Math.max(w, 3.6 + 4.2 * ss(130, 100, Math.abs(s - h.s))); return w; });
export const bedR = last((s) => { let w = BEDW(s, 2); for (const h of HALTS) if (h.s > 2200) w = Math.max(w, 7.9 + 4 * ss(130, 100, Math.abs(s - h.s))); return w; });

// 선로를 따라 흐르는 낙동강(오른쪽)과 부산 앞바다(왼쪽): [s, 가까운 물가, 먼 물가]
const ALONG = table([[7860, 436, 436], [8080, 230, 430], [8400, 90, 330], [8640, 20, 300], [8720, 9, 200], [8800, 500, 500]]), ALONG2 = table([[11180, 440, 440], [11380, 90, 430], [11560, 19, 520], [12330, 19, 560], [12520, 70, 600], [12740, 470, 640], [12880, 640, 640]]);
export const NAK = -9.6, SEA = -4.6;
const band = (a, b, w, v) => ss(a - w, a, v) * (1 - ss(b, b + w, v));
/** 물이 있는 정도와 높이: [0~1, y] */
export function water(x, s) {
  let m = 0, y = -20;
  for (const r of CROSS) { if (Math.abs(s - r.s) > r.h + r.bank + r.bend) continue; const d = Math.abs(s - r.s - Math.sin(x * 0.006 + r.s) * r.bend * ss(20, 260, Math.abs(x)) * Math.sign(x)); const k = 1 - ss(r.h, r.h + r.bank, d); if (k > m) { m = k; y = r.y; } }
  if (x > 0) { if (s > 7860 && s < 8800) { const k = band(ALONG(s, 1), ALONG(s, 2), 22, x) * (ALONG(s, 2) - ALONG(s, 1) > 5 ? 1 : 0); if (k > m) { m = k; y = -11; } } if (s > 11180 && s < 12900) { const a = ALONG2(s, 1), b = ALONG2(s, 2), k = b - a > 5 ? band(a, b, a < 40 ? 9 : 24, x) : 0; if (k > m) { m = k; y = NAK; } } }
  else if (s > 13160) { const e = 150 - 34 * ss(13300, 13500, s), k = ss(13160, 13330, s) * ss(e - 3, e, -x); if (k > m) { m = k; y = SEA; } }
  return [m, y];
}
const ridge = (x, y) => 1 - Math.abs(fbm(x, y, 5) * 2 - 1);
/** 강가의 너른 들: 물에서 멀어져야 산이 솟는다 0~1 */
function valley(x, s) {
  let v = 1; for (const r of CROSS) { const w = r.h > 60 ? 620 : 190; if (Math.abs(s - r.s) > r.h + r.bank + r.bend + w) continue; const d = Math.abs(s - r.s - Math.sin(x * 0.006 + r.s) * r.bend * ss(20, 260, Math.abs(x)) * Math.sign(x)) - r.h - r.bank; if (d < w) v = Math.min(v, ss(0, w, d)); }
  if (x > 0) for (const [T, p, q, u, w] of [[ALONG, 7480, 7840, 8800, 8801], [ALONG2, 10900, 11200, 12880, 13180]]) {
    if (s < p || s > w) continue; const a = T(s, 1), b = T(s, 2), k = ss(p, q, s) * (1 - ss(u, w, s)) * ss(a - 260, a - 60, x); v = Math.min(v, 1 - k * (1 - ss(b + 15, b + 440, x)));
  } return v;
}
const ISLE = [[-980, 14250, 330, 150], [-1050, 13250, 260, 90]]; // 영도와 먼 섬
/** 땅의 높이. inside: 터널 구간에서 선로 위를 덮는 산 */
export function ground(x, s, inside = false) {
  const L = x < 0, ax = Math.abs(x), k = L ? 2 : 5, bw = L ? bedL(s) : bedR(s), [wm, wy] = water(x, s), over = wm > 0.02 && !inside && BRIDGES.some((r) => s > r.a && s < r.b); if (!inside && !over && ax <= bw) return BED;
  const emb = LAND(s, 1), hd = LAND(s, k), hn = LAND(s, k + 1), mt = LAND(s, k + 2), low = BED - 0.1 - emb;
  const rough = clamp(1 - Math.min(ax, 400) / 400) * 0.9 + 1.4, near = ss(hd, hd + 40 + hn * 1.7, ax), far = ss(330, 1100, ax), hill = near > 0 || far > 0, n1 = hill || inside || wm > 0 || s > 13200 ? fbm(x * 0.0062 + 31, s * 0.0062 + 7, 5) : 0, n2 = far > 0 ? ridge(x * 0.0017 + 5, s * 0.0017 - 3) : 0;
  let y = hill ? low + (near * hn * (0.35 + 1.1 * n1) + far * mt * (0.3 + 0.95 * n2 * n2 * (0.6 + 0.8 * n1)) + (near > 0 ? near * noise(x * 0.09, s * 0.09) * rough : 0)) * valley(x, s) : low;
  if (s > 13200 && L) for (const [ix, is, r, h] of ISLE) { const d = Math.hypot(x - ix, s - is) / r; if (d < 1) y = Math.max(y, SEA + h * (1 - ss(0, 1, d)) * (0.6 + 0.7 * n1)); }
  let isle = 0; if (s > 13200 && L && y > SEA + 2) isle = 1;
  if (wm > 0 && !isle) y = y + (Math.min(y, wy - 2.6 - 2 * n1) - y) * wm;
  if (inside) { const [a, b] = TUNNELS.find(([p, q]) => s > p - 12 && s < q + 12), d = Math.min(s - a, b - s), top = BED + 9.6 + 26 * ss(0, 90, d) * (0.6 + 0.6 * n1); return Math.max(y, top + (y - top) * ss(9, 40, x < 0 ? ax : ax - 4)); }
  // 노반: 폭 안쪽은 평평하고, 바깥은 둑이나 깎은 비탈로 이어진다
  if (over) return Math.min(y, BED - 0.5); const e = ax - bw, slope = y < BED ? 1.7 : 1.05; return y < BED ? Math.max(y, BED - e / slope) : Math.min(y, BED + Math.max(0, e - 0.8) / slope);
}
/** 숲이 우거진 정도 0~1 */
export function wood(x, s, y) { const L = x < 0, ax = Math.abs(x), k = L ? 2 : 5, hd = LAND(s, k), a = ss(hd + 6, hd + 34, ax); return a && a * ss(1.5, 6, y - (BED - LAND(s, 1))) * (1 - water(x, s)[0]); }
export const lowland = (s) => BED - 0.1 - LAND(s, 1);

/** 선로가 휘는 정도(1/반지름). 역·터널·다리에서는 곧다 */
export function curve(s) {
  let k = Math.sin(s * 0.0041) * 0.62 + Math.sin(s * 0.0017 + 1.3) * 0.5; for (const p of STOPS) k *= ss(130, 620, Math.abs(s - p.s)); for (const [a, b] of [...TUNNELS, ...BRIDGES.filter((r) => r.h > 40).map((r) => [r.a, r.b])]) k *= ss(20, 260, Math.max(a - s, s - b)); return k / 1500;
}

// ── 운행: 가감속을 미리 계산해 두고 시각으로 자리를 찾는다. 어느 순간으로든 바로 갈 수 있다
const DT = 0.25, limit = (s) => (s < 700 ? 19 : s < 900 ? 22 : s < 1560 ? 21 : s < 2200 ? 28 : s < 2700 ? 33 : s < 5600 ? 38 : s < 6250 ? 30 : s < 8480 ? 37 : s < 8980 ? 27 : s < 9700 ? 31 : s < 11450 ? 37 : s < 12450 ? 30 : s < 13200 ? 30 : 23);
function plan(flip) {
  const at = (d) => (flip ? LEN - d : d), pts = STOPS.map((p) => ({ ...p, d: at(p.s) })).sort((a, b) => a.d - b.d), S = [0], V = [0], legs = []; let d = 0, v = 0, a = 0;
  for (let i = 0; i < pts.length; i++) {
    legs.push({ stop: pts[i], t: (S.length - 1) * DT }); if (i === pts.length - 1) break; if (i) for (let k = 0; k < pts[i].wait / DT; k++) { S.push(at(d)); V.push(0); }
    const end = pts[i + 1].d; v = a = 0;
    for (let g = 0; g < 9000 && end - d > 0.02; g++) {
      const lim = Math.min(limit(at(d)), limit(at(Math.min(end, d + 90)))), stopV = Math.sqrt(2 * 0.62 * Math.max(0, end - d)), want = Math.min(lim, stopV), acc = clamp((want - v) * 0.6, -0.8, 0.72 - v * 0.007);
      a += clamp(acc - a, -0.45 * DT, 0.45 * DT); if (want === stopV) a = Math.min(a, (stopV - v) / DT); v = Math.max(0.12, v + a * DT); d = Math.min(end, d + v * DT); S.push(at(d)); V.push(v);
    }
    d = end; S[S.length - 1] = at(d); V[V.length - 1] = 0;
  }
  return { S, V, legs, T: (S.length - 1) * DT };
}
export const DOWN = plan(false), UP = plan(true);
DOWN.S[0] = 0; UP.S[0] = LEN;
const WA = STOPS[0].wait, WB = STOPS.at(-1).wait;
export const CYCLE = WA + DOWN.T + WB + UP.T;
/** 시각 t(초) → { s, v, dir, dwell: 서 있는 역, next: 다음 역, left: 출발까지 남은 초 } */
export function state(t, out = {}) {
  t = ((t % CYCLE) + CYCLE) % CYCLE; let P = DOWN, u = t - WA; out.dir = 1; if (u >= DOWN.T + WB) { P = UP; u -= DOWN.T + WB; out.dir = -1; } else if (u >= DOWN.T) { out.s = LEN; out.v = 0; out.dwell = STOPS.at(-1); out.next = STOPS.at(-2); out.left = DOWN.T + WB - u; out.since = WB - out.left; out.dir = -1; out.turn = clamp((out.since - 9) / 12); return out; }
  out.turn = out.dir > 0 ? 0 : 1; if (u < 0) { out.s = 0; out.v = 0; out.dwell = STOPS[0]; out.next = STOPS[1]; out.left = -u; out.since = WA + u; out.turn = 1 - clamp((out.since - 9) / 12); return out; }
  const f = u / DT, i = Math.min(P.S.length - 2, Math.floor(f)), q = f - i; out.s = P.S[i] + (P.S[i + 1] - P.S[i]) * q; out.v = P.V[i] + (P.V[i + 1] - P.V[i]) * q; out.dwell = null; out.left = out.since = 0;
  for (let k = 0; k < P.legs.length; k++) { const l = P.legs[k]; if (u < l.t) { out.next = l.stop; break; } if (k && u < l.t + l.stop.wait) { out.dwell = l.stop; out.next = P.legs[k + 1].stop; out.left = l.t + l.stop.wait - u; out.since = u - l.t; break; } out.next = l.stop; }
  return out;
}
/** 하행(또는 상행)에서 s 를 지나는 시각 */
export function timeAt(s, up = false) { const P = up ? UP : DOWN; let lo = 0, hi = P.S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (up ? P.S[m] > s : P.S[m] < s) lo = m; else hi = m; } const g = P.S[hi] - P.S[lo]; return (lo + (g ? clamp((s - P.S[lo]) / g) : 0)) * DT + WA + (up ? DOWN.T + WB : 0); }

/** 마주 오는 열차: 우리가 at 을 지날 때 스쳐 간다. k 는 상대 속도 비 */
export const PASSING = [{ at: 720, k: 0.7, n: 6, kind: 0 }, { at: 2520, k: 0.9, n: 8, kind: 1 }, { at: 4420, k: 1, n: 7, kind: 2 }, { at: 6860, k: 0.9, n: 6, kind: 0 }, { at: 8420, k: 0.8, n: 14, kind: 3 }, { at: 10420, k: 1, n: 8, kind: 1 }, { at: 11800, k: 0.9, n: 7, kind: 2 }, { at: 13220, k: 0.7, n: 6, kind: 0 }];

// ── 빛: 터널에서 바꿔야 하는 값은 모두 여기 적어 둔다
export const LIGHT = {
  day: { label: '한낮', az: 62, el: 33, si: 3.9, sun: 0xffedcf, hs: 0xa9c8ee, hg: 0xb9b48f, hi: 1.3, fog: 0xbcd0e6, fd: 0.0011, hi_: 0x3f7cc4, lo: 0xcfe0ee, glow: 0xfff2d6, lamp: 0.12, exp: 1.02, cloud: 0.5, toon: 0.5, snow: 0, star: 0, moon: 0 },
  dusk: { label: '해질녘', az: 74, el: 9, si: 4.2, sun: 0xffa562, hs: 0x93a6d6, hg: 0x9a8a86, hi: 1.05, fog: 0xb898a6, fd: 0.00135, hi_: 0x35508f, lo: 0xf0b08c, glow: 0xffa45c, lamp: 0.7, exp: 1.02, cloud: 0.58, toon: 0.38, snow: 0, star: 0.1, moon: 0 },
  night: { label: '밤', az: 66, el: 30, si: 0.8, sun: 0x9db8ff, hs: 0x4c64a4, hg: 0x2c3558, hi: 0.62, fog: 0x141d38, fd: 0.0016, hi_: 0x060b1e, lo: 0x22315a, glow: 0x6f86c8, lamp: 1, exp: 1.2, cloud: 0.36, toon: 0.56, snow: 0, star: 1, moon: 1 },
};
