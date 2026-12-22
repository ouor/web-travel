import { CORNER, CROSS, hill, LANE, MAIN } from './layout.js';
import { SIGNALS, tickSignals } from './signal.js';

/**
 * 차의 흐름. 화면과 상관없이 숫자만 다룬다. 길마다 진행 거리 s 와 중앙선에서의 거리 b 로 자리를 나타내고,
 * 앞차와의 간격(IDM), 신호, 정류장, 차로 바꾸기, 우회전, 길 위의 플레이어를 보고 속도를 정한다.
 */
export const LONG = 545, SHORT = 285; // 길 끝까지의 거리. 끝의 40m 에서 서서히 사라진다(shade.js 의 cityMat)
const ARC = CORNER + LANE / 2, TURN = (ARC * Math.PI) / 2, SIDE_GAP = 0.25, SEE = 90;
const mid = (k) => 0.5 + LANE * (k + 0.5);

export function createFlow({ kinds, stops, r }) {
  const roads = [], cars = [], boxes = CROSS.map(() => ({ main: 0, cross: 0 })), exp = (m) => -Math.log(1 - r() * 0.98) * m;
  const road = (o) => { const q = { ...o, cars: [], out: [], ghosts: [], gate: r() * 56 }; roads.push(q); return q; };
  const east = road({ main: true, d: 1, n: 5, long: LONG }), west = road({ main: true, d: -1, n: 5, long: LONG }); for (const l of [east, west]) l.stops = CROSS.map((c, i) => ({ i, s: c.x * l.d - c.w - 11.6, len: 2 * c.w + 22 })).sort((a, b) => a.s - b.s);
  const side = CROSS.map((c, i) => [1, -1].map((d) => road({ main: false, d, n: c.n, long: SHORT, x: c.x, stops: [{ i, s: -MAIN - 11.6, len: 2 * MAIN + 22 }] })));

  /** 운전자마다 다른 버릇. 다시 들어올 때마다 새로 뽑는다 */
  const mood = (c, l) => { const big = c.kind === 'bus' || c.kind === 'truck'; Object.assign(c, { v0: (l.main ? r.range(11, 16.5) : r.range(9.5, 13.5)) * (big ? 0.82 : 1), T: r.range(0.8, 1.7), gap0: r.range(1.5, 3.8), acc: r.range(1.3, 2.3) * (big ? 0.7 : 1), wob: r.range(-0.24, 0.24) * (c.kind === 'bus' ? 0.4 : 1), turn: -1, asked: -1, lc: r() * 3, blink: 0, done: null, wait: 0, honk: 0, lv: 0, arc: null, brake: 0 }); };
  const lane = (c, k) => { c.k = k; c.bt = mid(k) + c.wob; }, lo = (c) => Math.min(c.b, c.bt) - c.w, hi = (c) => Math.max(c.b, c.bt) + c.w, hit = (o, a, b) => lo(o) < b + SIDE_GAP && hi(o) > a - SIDE_GAP;
  /** 앞(뒤)쪽에서 [a, b] 폭에 걸리는 가장 가까운 차 */
  function ahead(l, c, a, b) { let f = null; for (let i = l.cars.indexOf(c) + 1; i < l.cars.length; i++) { const o = l.cars[i]; if (o.s - c.s > SEE) break; if (hit(o, a, b)) { f = o; break; } } for (const g of l.ghosts) if (g.of !== c && g.s > c.s && (!f || g.s < f.s) && g.a < b && g.b > a) f = g; return f; }
  function behind(l, c, a, b) { for (let i = l.cars.indexOf(c) - 1; i >= 0; i--) { const o = l.cars[i]; if (c.s - o.s > SEE) break; if (hit(o, a, b)) return o; } return null; }

  // ── 채우기: 몰린 곳과 빈 곳이 섞이도록 아무 데나 놓는다
  const spawn = (l, kind, k) => { const K = kinds[kind], c = { kind, K, half: K.L / 2, w: K.w, v: 6, x: 0, y: 0, z: 0, hx: 1, hz: 0 }; mood(c, l); lane(c, k); c.b = c.bt; for (let t = 0; t < 60; t++) { c.s = r.range(-l.long, l.long); if (!l.stops.some((q) => c.s > q.s - c.half - 1 && c.s < q.s + q.len + c.half) && !l.cars.some((o) => Math.abs(o.s - c.s) < o.half + c.half + 5 && hit(o, lo(c), hi(c)))) { c.road = l; l.cars.push(c); cars.push(c); return; } } };
  const any = () => r.pick(['sedan', 'sedan', 'sedan', 'taxi', 'taxi', 'suv', 'suv', 'suv', 'van', 'truck']);
  for (const l of [east, west]) { [14, 16, 15, 12, 6].forEach((n, k) => { for (let i = 0; i < n; i++) spawn(l, any(), k); }); for (let i = 0; i < 6; i++) spawn(l, 'bus', 4); }
  for (const [a, b] of side) for (const l of [a, b]) for (let k = 0; k < l.n; k++) { const n = 4 + Math.floor(r() * 4); for (let i = 0; i < n; i++) spawn(l, k === l.n - 1 && i === 0 ? 'bus' : any(), k); }
  for (const l of roads) l.full = l.cars.length;

  const idm = (c, g, v) => { const s = c.gap0 + c.v * c.T + Math.max(0, (c.v * (c.v - v)) / 4.2); return c.acc * (1 - (c.v / c.v0) ** 4 - (s / Math.max(g, 0.3)) ** 2); };
  const follow = (c, f) => (f ? idm(c, f.s - c.s - c.half - f.half, f.v) : c.acc * (1 - (c.v / c.v0) ** 4));

  /** 우회전해 들어갈 길 */
  const exitOf = (l, i) => (l.main ? { l: side[i][l.d > 0 ? 0 : 1], s: MAIN + CORNER } : { l: l.d > 0 ? west : east, s: (l.d > 0 ? -1 : 1) * CROSS[i].x + CROSS[i].w + CORNER });
  const entry = (l, i) => (l.main ? CROSS[i].x * l.d - CROSS[i].w - CORNER : -MAIN - CORNER);
  const clear = (l, i) => { const e = exitOf(l, i), m = mid(e.l.n - 1); return !e.l.cars.some((o) => o.s > e.s - 30 && o.s < e.s + 12 && hit(o, m - 1, m + 1)); };

  function drive(l, c, dt, player, people, beep) {
    const f = ahead(l, c, lo(c), hi(c)), front = c.s + c.half, lead = f ? f.s - c.s - c.half - f.half : 1e9; let a = follow(c, f), near = 1e9;
    if (!c.arc) for (const st of l.stops) {
      const g = st.s - front; if (g < -0.6) { near = Math.min(near, front < st.s + st.len ? 0 : 1e9); continue; } if (g > 80) break; near = Math.min(near, g);
      if (c.k === l.n - 1 && c.kind !== 'bus' && c.asked !== st.i && g > 18 && g < 60) { c.asked = st.i; const e = exitOf(l, st.i); if (!people && r() < 0.42 && e.l.cars.length + e.l.out.length < e.l.full * 1.25) c.turn = st.i; }
      const S = SIGNALS[st.i], sig = l.main ? S.main : S.cross, brakes = (c.v * c.v) / 7 < g, turn = c.turn === st.i, stuck = !turn && f && f.v < 3 && lead < g + st.len + 3 && lead > g, busy = boxes[st.i][l.main ? 'cross' : 'main'] > 0;
      if (sig === 'r' || (sig === 'y' && brakes) || (busy && brakes && !turn) || (stuck && g < 14) || (turn && g < 25 && (people || !clear(l, st.i)) && brakes)) a = Math.min(a, idm(c, g + c.gap0 * 0.6, 0)); break;
    }
    if (c.turn >= 0) { const g = Math.max(0, entry(l, c.turn) - c.s), v = Math.sqrt(27 + 3.4 * g); if (c.v > v) a = Math.min(a, -2.4); if (!c.arc && g < 45) c.blink = 1; }
    if (c.arc && c.v > 5.2) a = Math.min(a, -1.5);
    if (c.kind === 'bus' && l.main) for (const b of stops) { if (b.s !== l.d) continue; const g = b.x * l.d + 2 - front; if (g > -1 && g < 45 && c.done !== b) { a = Math.min(a, idm(c, g + c.gap0 * 0.6, 0)); if (c.v < 0.25 && g < 4) { c.wait += dt; if (c.wait > 7) { c.done = b; c.wait = 0; } } } }
    if (player) { // 옆구리에 닿은 사람 때문에 서면 서로 막혀 움직이지 못하므로 앞만 본다
      const dx = player.x - c.x, dz = player.z - c.z, g = dx * c.hx + dz * c.hz - c.half; if (Math.abs(dx * c.hz - dz * c.hx) < c.w + 0.55 && g > -0.2 && g < 34) { a = Math.min(a, idm(c, g + 0.9, 0), g < (c.v * c.v) / 9 ? -9 : 9); if (c.v < 0.4 && g < 5 && (c.honk += dt) > 4 && beep()) c.honk = 0; }
    }
    // 차로 바꾸기: 옆 차로가 더 잘 빠지고 앞뒤로 자리가 있을 때만
    if ((c.lc -= dt) < 0) { c.lc = r.range(0.7, 2.2); if (!c.arc && c.turn < 0 && c.kind !== 'bus' && c.v > 2 && near > 24 && Math.abs(c.s) < l.long - 45 && Math.abs(c.bt - c.b) < 0.15) {
      const now = follow(c, f), whim = r() < 0.05; let best = 0, gain = 0; for (const q of [-1, 1]) { const k = c.k + q; if (k < 0 || k >= l.n) continue; const m = mid(k) + c.wob, A = ahead(l, c, m - c.w, m + c.w), B = behind(l, c, m - c.w, m + c.w); if (A && A.s - c.s - c.half - A.half < 2.5 + c.v * 0.55 + Math.max(0, c.v - A.v) * 1.8) continue; if (B && c.s - B.s - c.half - B.half < 2.5 + B.v * 0.7 + Math.max(0, B.v - c.v) * 2) continue; const w = follow(c, A) - now - (whim ? -0.3 : 0.3) - (l.main && k === l.n - 1 ? 0.7 : 0) + (l.main && c.k === l.n - 1 ? 0.5 : 0); if (w > gain) { gain = w; best = q; } }
      if (best) { lane(c, c.k + best); c.blink = best; } } }
    a = Math.max(-9, Math.min(2.4, a)); c.v = Math.max(0, c.v + a * dt); if (c.v < 0.02 && a < 0.05) c.v = 0; c.brake += ((a < -0.6 || c.v < 0.3 ? 1 : 0) - c.brake) * Math.min(1, dt * 9); c.s += c.v * dt;
    const off = c.bt - c.b, want = Math.max(-1, Math.min(1, off * 1.1)) * Math.min(1.35, c.v * 0.16); c.lv += (want - c.lv) * Math.min(1, dt * 3); if (c.v < 0.05) c.lv = 0; c.b += c.lv * dt; if (c.turn < 0 && !c.arc && Math.abs(off) < 0.35) c.blink = 0;
  }
  function place(c) {
    const l = c.road; if (c.arc) { const { d, main, i } = c.arc, C = CROSS[i], th = Math.min(1, Math.max(0, 1 - (c.arc.end - c.s) / TURN)) * (Math.PI / 2), R = ARC - (c.b - mid(l.n - 1)), S = Math.sin(th), Q = Math.cos(th), cx = C.x - d * (C.w + CORNER), cz = (main ? d : -d) * (MAIN + CORNER); if (main) { c.x = cx + R * d * S; c.z = cz - R * d * Q; c.hx = d * Q; c.hz = d * S; } else { c.x = cx + R * d * Q; c.z = cz + R * d * S; c.hx = -d * S; c.hz = d * Q; } }
    else { const t = c.v > 0.05 ? Math.max(-0.12, Math.min(0.12, c.lv / Math.max(c.v, 3))) : c.tilt ?? 0, Q = Math.cos(t), S = Math.sin(t); c.tilt = t; if (l.main) { c.x = c.s * l.d; c.z = l.d * c.b; c.hx = l.d * Q; c.hz = l.d * S; } else { c.x = l.x - l.d * c.b; c.z = c.s * l.d; c.hx = -l.d * S; c.hz = l.d * Q; } }
    c.y = hill(c.x); c.yaw = Math.atan2(c.hx, c.hz); c.pitch = -Math.atan((hill(c.x + c.hx * 1.5) - hill(c.x - c.hx * 1.5)) / 3);
  }
  function step(dt, t, player = null, people = false, beep = () => false) {
    boxes.forEach((b) => { b.main = b.cross = 0; });
    for (const l of roads) { l.cars.sort((a, b) => a.s - b.s); for (const c of l.cars) if (!c.arc) for (const st of l.stops) if (c.s > st.s + 3 && c.s < st.s + st.len - 10 + c.half) boxes[st.i][l.main ? 'main' : 'cross']++; }
    for (const l of roads) {
      for (const c of [...l.cars]) {
        drive(l, c, dt, player, people, beep);
        if (c.arc && c.s >= c.arc.end) { c.arc = null; c.turn = -1; c.blink = 0; c.asked = -1; }
        if (c.turn >= 0 && !c.arc && c.s >= entry(l, c.turn)) { const e = exitOf(l, c.turn), over = c.s - entry(l, c.turn), shift = c.b - mid(l.n - 1); l.cars.splice(l.cars.indexOf(c), 1); c.arc = { d: l.d, main: l.main, i: c.turn, end: e.s, from: l }; c.road = e.l; c.s = e.s - TURN + over; c.b = mid(e.l.n - 1) + shift; c.lv = 0; lane(c, e.l.n - 1); e.l.cars.push(c); e.l.cars.sort((a, b) => a.s - b.s); }
        else if (c.s > l.long) { l.cars.splice(l.cars.indexOf(c), 1); c.away = exp(6); c.s = -l.long - 60; l.out.push(c); }
      }
      // 들어오는 차: 지도 밖 신호등이 열릴 때 몰려 들어온다
      for (const c of l.out) c.away -= dt; const c = l.out.find((q) => q.away <= 0); if (c && (t + l.gate) % 56 < 30) { const k = c.kind === 'bus' ? l.n - 1 : Math.floor(r() * (l.main && r() < 0.6 ? l.n - 1 : l.n)); mood(c, l); lane(c, k); c.b = c.bt; c.s = -l.long; c.v = c.v0 * 0.75; if (l.cars.some((o) => o.s < -l.long + o.half + c.half + 8 + c.v * 1.2 && hit(o, lo(c), hi(c)))) { c.s = -l.long - 60; c.away = 0.5; } else { l.out.splice(l.out.indexOf(c), 1); c.road = l; l.cars.unshift(c); } }
    }
    for (const l of roads) l.ghosts.length = 0;
    for (const c of cars) { place(c); if (c.arc) { const { from: l, main, d } = c.arc, p = main ? Math.abs(c.hx) : Math.abs(c.hz); if (p > 0.36) { const b = mid(l.n - 1); l.ghosts.push({ of: c, s: (main ? c.x : c.z) * d, v: c.v * p, half: c.half, a: b - c.w - 0.2, b: b + c.w + 0.2 }); } } }
  }
  /** 신호에 맞춰 이미 한참 달린 모습에서 시작한다 */
  const warm = (time, sec = 75) => { for (let t = -sec; t < 0; t += 0.125) { tickSignals(time + t); step(0.125, time + t); } tickSignals(time); };
  return { cars, roads, step, warm };
}
