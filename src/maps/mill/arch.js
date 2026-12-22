import { M, V3, bar, seed, tint, wall } from './geo.js';
import { GAS, glow, m, paint, pane } from './site.js';

/** 네 면의 벽 줄. 바깥에서 볼 때 왼쪽→오른쪽 */
export const sides = (x0, x1, z0, z1) => ({ s: [[x0, z1], [x1, z1]], e: [[x1, z1], [x1, z0]], n: [[x1, z0], [x0, z0]], w: [[x0, z0], [x0, z1]] });
export const len = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** 박공지붕. axis 'x' 면 용마루가 동서로 간다. 두께가 있어 밑에서 봐도 뚫려 보이지 않는다 */
export function gable(G, mt, x0, x1, z0, z1, y, rise, axis = 'x', { over = 0.3, end = 0.12, ridge = true, wallM = null, t = 0.14 } = {}) {
  const X = axis === 'x', a0 = (X ? x0 : z0) - end, a1 = (X ? x1 : z1) + end, b0 = X ? z0 : x0, b1 = X ? z1 : x1, c = (b0 + b1) / 2, hw = (b1 - b0) / 2, k = rise / hw, P = (a, b, h) => (X ? [a, h, b] : [b, h, a]), sl = Math.hypot(hw + over, (hw + over) * k), L = a1 - a0;
  for (const s of [-1, 1]) {
    const e = c + s * (hw + over), ye = y - over * k, f = (X ? s : -s) > 0, q = (M0, A, B, C, D, uv) => (f ? G.quad(M0, A, B, C, D, uv) : G.quad(M0, B, A, D, C, uv && [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]]));
    q(mt, P(a0, e, ye + t), P(a1, e, ye + t), P(a1, c, y + rise + t), P(a0, c, y + rise + t), [0, 0, L, 0, L, sl, 0, sl]); q(m.woodD, P(a0, c, y + rise), P(a1, c, y + rise), P(a1, e, ye), P(a0, e, ye)); q(m.woodD, P(a0, e, ye), P(a1, e, ye), P(a1, e, ye + t), P(a0, e, ye + t));
    for (const a of [a0, a1]) { const w = [P(a, e, ye), P(a, c, y + rise), P(a, c, y + rise + t), P(a, e, ye + t)]; G.quad(m.woodD, ...w); G.quad(m.woodD, w[1], w[0], w[3], w[2]); }
    if (wallM) for (const [a, d] of [[a0 + end, -1], [a1 - end, 1]]) { const p = P(a, b0, y), r = P(a, b1, y), o = P(a, c, y + rise), fl = X ? d < 0 : d > 0, g = fl ? [p, r, o] : [r, p, o]; if (s > 0) G.tri(wallM, ...g, [0, y, b1 - b0, y, hw, y + rise]); }
  }
  if (ridge) G.box(m.stoneD, ...P((a0 + a1) / 2, c, y + rise + t - 0.05), X ? L : 0.26, 0.14, X ? 0.26 : L);
}

/** 굴뚝 통(빨간 토관)이 늘어선 집 굴뚝 */
export function chimney(s, G, x, y, z, w, d, h, n = 3, { smoke = 0, at = null } = {}) {
  const r = s.r; G.box(m.brickD, x, y, z, w, h, d); G.box(m.brickD, x, y + h - 0.32, z, w + 0.12, 0.16, d + 0.12); G.box(m.stoneD, x, y + h, z, w + 0.06, 0.08, d + 0.06);
  for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) - 0.5 : 0, k = r.range(0.32, 0.62), px = d > w ? x : x + t * (w - 0.3), pz = d > w ? z + t * (d - 0.3) : z; G.lathe(tint(paint(0xa8583a, 0.85, 0.7), r.range(0.55, 1.1)), px, y + h + 0.06, pz, [[0.14, 0], [0.1, k * 0.8], [0.125, k * 0.86], [0.125, k], [0.075, k], [0.07, k * 0.5]], 9); }
  if (smoke && at) s.smokes.push({ p: V3(x, y + h + 0.6, z).applyMatrix4(at), k: 0.42, d: r.range(0.35, 0.6) });
}

/** 공장 굴뚝. 네모난 밑동 위로 가늘어지는 벽돌 기둥, 돌을 두른 머리 */
export function stack(s, x, z, h, { r = 2.1, base = 5, y, oct = true, dark = 1, m: mt = m.brickD, smoke = true, hit = true } = {}) {
  const G = s.put(x, z, 0, y), y0 = y ?? 0, sg = oct ? 8 : 16, t = r * 0.6, sd = seed(mt, s.r()); G.box(sd, 0, 0, 0, r * 2.7, base, r * 2.7); G.box(m.stone, 0, base, 0, r * 2.86, 0.35, r * 2.86); G.box(m.stone, 0, 0, 0, r * 2.86, 0.6, r * 2.86);
  const R = (k) => r + (t - r) * k, H = h - base, p = (k) => base + 0.35 + (H - 3.4) * k; G.lathe(sd, 0, 0, 0, Array.from({ length: 8 }, (_, i) => [R(i / 7), p(i / 7)]), sg, { flat: oct }); for (const k of [0.33, 0.66]) G.lathe(m.stoneD, 0, p(k), 0, [[R(k), 0], [R(k) + 0.14, 0.1], [R(k) + 0.14, 0.35], [R(k), 0.5]], sg, { flat: oct }); // 테
  const T = h - 3.1; G.lathe(sd, 0, T, 0, [[t, 0], [t + 0.42, 0.9], [t + 0.42, 1.7]], sg, { flat: oct }); G.lathe(m.stoneD, 0, T, 0, [[t + 0.4, 1.7], [t + 0.75, 2], [t + 0.75, 2.3], [t + 0.2, 2.55], [t + 0.1, 3.1], [t - 0.28, 3.1], [t - 0.3, 1]], sg, { flat: oct }); G.cyl(m.black, 0, T + 0.9, 0, t - 0.28, t - 0.28, 0.1, sg);
  for (let q = 3; q < h - 5; q += 1.6) { const a = Math.min(1, Math.max(0, (q - base) / H)); if (q > base + 1) G.box(m.ironR, 0, q, R(a) * 0.99, 0.42, 0.04, 0.24); }
  if (hit) s.mass(x - r * 1.4, x + r * 1.4, z - r * 1.4, z + r * 1.4, y0 + base + 1); if (hit) s.world.addCyl(x, z, r * 0.9, y0 + h); s.light.solid(x - r * 0.8, x + r * 0.8, z - r * 0.8, z + r * 0.8, y0 + h);
  if (smoke) s.smokes.push({ p: V3(x, y0 + h + 0.4, z), k: 1.5 + h * 0.022, d: dark });
}

/**
 * 여러 층 방적 공장. skip: 만들지 않을 면. lit(층) → 불 켜진 정도. doors: 층마다 짐 올리는 문이 있는 칸 { side, bay }
 */
export function mill(s, { x0, x1, z0, z1, y = 0, n = 5, fl = 4.4, bay = 3.15, mt = m.brick, trim = m.stone, lit = 0.85, from = 0, skip = '', doors = [], ground = {}, roof = 'gable', plinth = m.gritD, collide = true, type = 0, tie = true, parapet = 1.1 }) {
  const r = s.r, G = s.raw((x0 + x1) / 2, (z0 + z1) / 2), S = sides(x0, x1, z0, z1), top = y + n * fl, sd = r(), on = Array.from({ length: n }, () => (r() < lit ? r.range(0.7, 1) : r.range(0, 0.25))), b = seed(mt, sd);
  for (const k of 'senw') {
    if (skip.includes(k)) continue; const [a, c] = S[k], L = len(S[k]), nb = Math.max(1, Math.round((L - 1.2) / bay)), w = (L - 1.2) / nb, open = [];
    for (let f = 0; f < n; f++) for (let i = 0; i < nb; i++) {
      const X = 0.6 + (i + 0.5) * w, own = f === 0 && ground[k]?.(i, nb, X); if (own === null) continue; if (own) { open.push({ x: X, ...own }); continue; } if (f < from) continue;
      if (doors.some((d) => d.side === k && d.bay === i)) { open.push({ x: X, y: y + f * fl + 0.45, w: 1.7, h: 2.6, arch: 0.24, d: 0.32, pane: { ...m.plankD, c: m.door.c, s: r() }, nx: 1.7, ny: 2.6 }); continue; }
      const l = on[f] * (r() < 0.93 ? r.range(0.8, 1.05) : 0); open.push({ x: X, y: y + f * fl + 1.05, w: Math.min(1.62, w * 0.56), h: fl * 0.58, arch: 0.2, d: 0.26, pane: pane(type, l, r()), nx: 5, ny: 7 });
    }
    wall(G, b, a, c, y, top, open, { stone: trim, u0: r() * 9 }); const dx = (c[0] - a[0]) / L, dz = (c[1] - a[1]) / L, P = (u, h, o = 0) => [a[0] + dx * u - dz * o, h, a[1] + dz * u + dx * o];
    bar(G, trim, P, -0.12, L + 0.12, top - 0.5, top - 0.1, 0.26); bar(G, trim, P, -0.05, L + 0.05, y + fl - 0.18, y + fl + 0.1, 0.1); if (plinth) { const cuts = open.filter((o) => o.y < y + 0.8).sort((p, q) => p.x - q.x); let u = -0.08; for (const o of [...cuts, null]) { const e = o ? o.x - o.w / 2 : L + 0.08; if (e > u) bar(G, plinth, P, u, e, y - 0.6, y + 0.75, 0.08); if (o) u = o.x + o.w / 2; } }
    for (let i = 0; i * 0.62 < L; i++) G.box(trim, ...P(Math.min(L - 0.1, i * 0.62 + 0.15), top - 0.72, 0.12), Math.abs(dx) > 0.5 ? 0.2 : 0.2, 0.24, 0.2); // 처마 밑 받침돌
    if (tie) for (let f = 1; f < n; f++) for (let i = 1; i < nb; i += 3) { const [px, py, pz] = P(0.6 + i * w, y + f * fl - 0.05, 0.04), ry = Math.atan2(-dz, dx); G.box(m.ironR, px, py - 0.35, pz, 0.09, 0.7, 0.05, ry, 0, 0.7); G.box(m.ironR, px, py - 0.35, pz, 0.09, 0.7, 0.05, ry, 0, -0.7); }
    for (const u of [0.35, L - 0.35]) { const [px, , pz] = P(u, 0, 0.12); G.rod(m.ironR, [px, y + 0.1, pz], [px, top - 0.5, pz], 0.065, 7); for (let h = y + 2; h < top; h += 2.4) G.box(m.ironR, px, h, pz, 0.2, 0.1, 0.2); }
  }
  doors.forEach((d) => { const [a, c] = S[d.side], L = len(S[d.side]), nb = Math.max(1, Math.round((L - 1.2) / bay)), w = (L - 1.2) / nb, u = 0.6 + (d.bay + 0.5) * w, dx = (c[0] - a[0]) / L, dz = (c[1] - a[1]) / L, P = (o, h, v = 0) => [a[0] + dx * (u + v) - dz * o, h, a[1] + dz * (u + v) + dx * o]; G.beam(m.woodD, P(-0.1, top + 0.2), P(1.9, top + 0.2), 0.24, 0.3); G.beam(m.woodD, P(0, top - 0.9), P(1.5, top + 0.1), 0.16); G.rod(m.ironR, P(1.7, top + 0.05), P(1.7, y + fl + 0.6), 0.022, 5); G.lathe(m.ironR, ...P(1.7, y + fl + 0.2), [[0.02, 0], [0.12, 0.1], [0.1, 0.3], [0.02, 0.45]], 8); for (let f = 1; f < n; f++) G.box(m.plankD, ...P(0.42, y + f * fl + 0.3), Math.abs(dx) > 0.5 ? 1.9 : 0.8, 0.1, Math.abs(dx) > 0.5 ? 0.8 : 1.9); });
  if (parapet) for (const k of 'senw') { const [a, c] = S[k], L = len(S[k]), h = top + parapet; wall(G, b, a, c, top - 0.1, h, [], { u0: r() * 5 }); const i = 0.34, dx = (c[0] - a[0]) / L, dz = (c[1] - a[1]) / L, q = (u, o) => [a[0] + dx * u + dz * o, a[1] + dz * u - dx * o]; wall(G, b, q(L, i), q(0, i), top - 0.3, h, []); G.box(m.cope, (a[0] + c[0]) / 2 + dz * i / 2, h, (a[1] + c[1]) / 2 - dx * i / 2, Math.abs(dx) > 0.5 ? L + 0.16 : 0.5, 0.16, Math.abs(dx) > 0.5 ? 0.5 : L + 0.16); }
  if (roof) { const X = x1 - x0 > z1 - z0, W = X ? z1 - z0 : x1 - x0, sp = 2, i = 0.36; for (let k = 0; k < sp; k++) { const p = (X ? z0 : x0) + i + ((W - 2 * i) / sp) * k, q = p + (W - 2 * i) / sp; if (X) gable(G, m.slateB, x0 + i, x1 - i, p, q, top, W * 0.15, 'x', { over: 0, end: 0, wallM: b }); else gable(G, m.slateB, p, q, z0 + i, z1 - i, top, W * 0.15, 'z', { over: 0, end: 0, wallM: b }); } }
  if (collide) s.mass(x0, x1, z0, z1, top + 1); else s.light.solid(x0, x1, z0, z1, top + 1); return { top, G };
}

/** 집 문. 돌 문틀, 부채창, 닳은 계단 */
export function door(s, G, x, y, z, { w = 0.95, h = 2.05, c = 0x24382f, fan = true, step = 1, lit = 0.8 } = {}) {
  const p = paint(c, 0.42, 0.5); G.box(m.stone, x - w / 2 - 0.09, y, z + 0.02, 0.18, h + (fan ? 0.42 : 0.1), 0.12); G.box(m.stone, x + w / 2 + 0.09, y, z + 0.02, 0.18, h + (fan ? 0.42 : 0.1), 0.12); G.box(m.stone, x, y + h + (fan ? 0.42 : 0.1), z + 0.03, w + 0.44, 0.2, 0.16);
  G.box(p, x, y, z - 0.12, w, h, 0.06); for (const [a, b, q, e] of [[-0.23, 0.18, 0.32, 0.62], [0.23, 0.18, 0.32, 0.62], [-0.23, 1.0, 0.32, 0.85], [0.23, 1.0, 0.32, 0.85]]) { G.box(tint(p, 0.6), x + a * w, y + b, z - 0.088, q * w, e, 0.02); G.box(p, x + a * w, y + b + 0.05, z - 0.08, q * w - 0.09, e - 0.1, 0.02); }
  G.lathe(m.brass, x + w * 0.36, y + 0.98, z - 0.08, [[0.012, 0], [0.012, 0.03], [0.034, 0.05], [0.03, 0.08], [0, 0.09]], 8, { rx: Math.PI / 2 }); G.box(m.ironR, x, y + 1.42, z - 0.075, 0.05, 0.13, 0.03); if (fan) { G.box(m.woodD, x, y + h, z - 0.1, w, 0.06, 0.1); G.quad(pane(1, lit, s.r()), [x - w / 2, y + h + 0.06, z - 0.1], [x + w / 2, y + h + 0.06, z - 0.1], [x + w / 2, y + h + 0.42, z - 0.1], [x - w / 2, y + h + 0.42, z - 0.1], [0, 0, 3, 0, 3, 1, 0, 1]); }
  for (let i = 0; i < step; i++) G.box(m.cope, x, y - 0.17 * (i + 1), z + 0.16 + i * 0.14, w + 0.34, 0.17, 0.32 + i * 0.28);
}
const DOORS = [0x24382f, 0x4a1c18, 0x1d2836, 0x2f2a20, 0x3a2f1c, 0x27231f];

/** 노동자 주택 한 채. 앞은 +z, 왼쪽 벽이 x=0. 땅이 비탈이면 옆집과 층이 진다. back: 뒤에 부엌채를 단다 */
export function house(s, G, at, x, w, { d = 7.2, y = 0, h = 5.3, mt = m.brick, lit = 0.6, flip = false, back = true, rise = 1.75, ends = [false, false], low = 1.4, roofM = m.slate, sill = m.stone } = {}) {
  const r = s.r, sd = r(), b = seed(tint(mt, r.range(0.8, 1.12)), sd), X = x + w, dx = flip ? x + w * 0.74 : x + w * 0.26, wx = flip ? x + w * 0.32 : x + w * 0.68, on = () => (r() < lit ? r.range(0.65, 1) : 0), win = (c, q, a, e, k = on()) => ({ x: c, y: q, w: a, h: e, d: 0.14, pane: pane(1, k, r(), r.pick([0xffa04a, 0xffb868, 0xff9440])), nx: 3, ny: 4, head: 0.22 });
  wall(G, b, [x, 0], [X, 0], y - low, y + h, [{ x: dx - x, y, w: 0.95, h: 2.47, d: 0.2, sill: false, pane: m.black }, win(wx - x, y + 0.95, 1.05, 1.35), win(dx - x, y + 3.2, 0.9, 1.25), win(wx - x, y + 3.2, 0.95, 1.25)], { stone: sill, u0: x });
  door(s, G, dx, y, 0, { c: r.pick(DOORS), lit: on() }); G.box(m.ironR, x + (flip ? 0.12 : w - 0.12), y - 0.1, 0.07, 0.09, h, 0.09); G.box(m.ironR, (x + X) / 2, y + h - 0.02, 0.26, w, 0.1, 0.13);
  if (r() < 0.5) G.box(m.ironR, dx + (flip ? -0.72 : 0.72), y + 0.02, 0.1, 0.24, 0.16, 0.05); // 신발 흙털이
  if (r() < 0.4) for (const q of [-0.7, 0.7]) G.box(paint(r.pick([0x2c4034, 0x463020, 0x2a3340]), 0.6, 0.6), wx + q * 1.12, y + 0.95, 0.05, 0.38, 1.35, 0.05);
  wall(G, b, [X, -d], [x, -d], y - low, y + h, [{ ...win(X - wx, y + 3.2, 0.9, 1.15) }, { ...win(X - dx, y + 3.2, 0.7, 1.0) }, { ...win(X - dx, y + 0.95, 0.8, 1.1) }], { stone: sill, u0: x });
  wall(G, b, [X, 0], [X, -d], y - low, y + h, []); wall(G, b, [x, -d], [x, 0], y - low, y + h, []);
  gable(G, seed(tint(roofM, r.range(0.8, 1.15)), sd), x, X, -d, 0, y + h, rise + r.range(-0.08, 0.08), 'x', { end: ends[0] || ends[1] ? 0.1 : 0.02, wallM: b });
  chimney(s, G, X - 0.1, y + h + rise - 0.55, -d / 2 + (r() - 0.5) * 0.4, 0.62, 1.35, r.range(1.35, 1.7), r.pick([3, 4, 4]), { smoke: r() < 0.55, at });
  if (back) { const k = flip ? x + 0.05 : X - 1.95, q = -d - 2.3; wall(G, b, [k + 1.9, q], [k, q], y - low, y + 2.1, [{ x: 0.95, y: y + 1.0, w: 0.6, h: 0.7, d: 0.1, pane: pane(1, on(), r()), nx: 2, ny: 2 }]); wall(G, b, [k + 1.9, -d], [k + 1.9, q], y - low, y + 3.2, []); wall(G, b, [k, q], [k, -d], y - low, y + 3.2, []); G.quad(seed(roofM, sd), [k + 2, y + 2.06, q - 0.15], [k - 0.1, y + 2.06, q - 0.15], [k - 0.1, y + 3.2, -d], [k + 2, y + 3.2, -d]); G.quad(m.woodD, [k - 0.1, y + 2.0, q - 0.15], [k + 2, y + 2.0, q - 0.15], [k + 2, y + 3.14, -d], [k - 0.1, y + 3.14, -d]); G.box(m.brickD, k + 0.95, y + 2.3, q + 0.4, 0.45, 1.5, 0.45); G.cyl(paint(0x9a5236, 0.9, 0.6), k + 0.95, y + 3.8, q + 0.4, 0.12, 0.09, 0.4, 8); }
}

/** 가스등. 세로 홈 난 기둥, 사다리 받침, 네 면 유리 등집 */
export function gasLamp(s, x, z, y, { bracket = 0, h = 3.1, i = 0.5 } = {}) {
  const put = s.many('lamp', (G) => { G.lathe(m.ironG, 0, 0, 0, [[0.19, 0], [0.19, 0.12], [0.13, 0.2], [0.14, 0.55], [0.085, 0.7], [0.06, 0.8], [0.045, 2.5], [0.075, 2.56], [0.05, 2.64], [0.04, 2.9]], 10); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283; G.rod(m.ironG, [Math.cos(a) * 0.075, 0.75, Math.sin(a) * 0.075], [Math.cos(a) * 0.05, 2.5, Math.sin(a) * 0.05], 0.014, 4); } G.rod(m.ironG, [-0.34, 2.62, 0], [0.34, 2.62, 0], 0.016, 6); lantern(G, 2.88); }, { cell: 60 }), put2 = s.many('lampwall', (G) => { G.box(m.ironR, 0, -0.35, 0.02, 0.14, 0.5, 0.04); G.rod(m.ironG, [0, 0, 0], [0, 0, 0.62], 0.022, 6); G.rod(m.ironG, [0, -0.28, 0.02], [0, -0.02, 0.45], 0.016, 6); const e = M(0, 0, 0.62); const was = G.e; G.e = e.elements; lantern(G, 0.02); G.e = was; }, { cell: 60 });
  if (bracket !== 0 && bracket !== false) { const ry = bracket === true ? 0 : bracket; put2(M(x, y + h, z, 0, ry)); s.lamp(x + Math.sin(ry) * 0.62, y + h + 0.24, z + Math.cos(ry) * 0.62, { i, r: 0.7, floor: 0.4, R: 4.6 }); }
  else { put(M(x, y, z)); s.world.addCyl(x, z, 0.16, y + 3); s.lamp(x, y + 3.12, z, { i, r: 0.75 }); }
}
function lantern(G, y) {
  const a = 0.115, b = 0.19, h = 0.42; G.box(m.ironG, 0, y, 0, 0.25, 0.03, 0.25); for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) G.beam(m.ironG, [i * a, y + 0.02, k * a], [i * b, y + h, k * b], 0.018); G.box(m.ironG, 0, y + h, 0, 0.42, 0.025, 0.42); G.lathe(m.ironG, 0, y + h + 0.02, 0, [[0.29, 0], [0.1, 0.17], [0.09, 0.2], [0.11, 0.24], [0.05, 0.29], [0.03, 0.36], [0, 0.38]], 4, { ry: Math.PI / 4, flat: true });
  for (const [nx, nz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const p = (u, w, q) => [nx * w + nz * u, q, nz * w - nx * u]; G.quad(glow(GAS, 0.36, 0, 0.3), p(-a + 0.01, a - 0.004, y + 0.03), p(a - 0.01, a - 0.004, y + 0.03), p(b - 0.01, b - 0.004, y + h), p(-b + 0.01, b - 0.004, y + h)); }
  G.lathe(glow(0xffe0a0, 2.4), 0, y + 0.12, 0, [[0, 0], [0.028, 0.05], [0.02, 0.13], [0, 0.19]], 7);
}
