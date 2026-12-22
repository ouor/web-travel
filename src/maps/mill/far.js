import { clamp, fbm } from '../../lib/util.js';
import { K, mat, seed, tint, V3, wall } from './geo.js';
import { land, VIA } from './layout.js';
import { gable, mill, sides, stack } from './arch.js';
import { m, pane } from './site.js';

const wallF = (s, w, h, c) => ({ ...mat(K.far, c, w, h, s.r()) }), COL = [0x7d4132, 0x9c4f38, 0x6e4238, 0x73695a, 0x8a5a44];
/** 가까이 갈 수 없는 도시. 창을 그려 넣은 상자와 맞배지붕으로 지평선까지 채운다 */
export function outskirts(s) {
  const r = s.r, H = (x, z) => { const d = Math.hypot(x + 14, z - 20), t = clamp((d - 110) / 80); return land(x, z) + t * t * (3 - 2 * t) * 5 * (fbm(x * 0.013 + 9, z * 0.013 + 4) - 0.5) - 0.5; }, free = (x, z) => !(x > -109 && x < 80 && z > -88 && z < 112) && Math.abs(x - VIA.x) > 13 && Math.abs(z) > 16 && !(x > 78 && x < 126 && z > -44 && z < 44);
  const block = (x, z, w, d, h, c, rise, ax, win) => { const G = s.zone(Math.round(x / 144) * 144, Math.round(z / 144) * 144, null).g.at(null), y = H(x, z), S = sides(x - w / 2, x + w / 2, z - d / 2, z + d / 2), f = wallF(s, ...win, c); for (const k of 'senw') { const [a, b] = S[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]); G.quad(f, [a[0], y - 3, a[1]], [b[0], y - 3, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], [0, -3, L, -3, L, h, 0, h]); } gable(G, seed(tint(r() < 0.5 ? m.slate : m.slateB, r.range(0.85, 1.1)), r()), x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + h, rise, ax, { wallM: mat(K.brick, c, 1, 0, r()), over: 0.2, end: 0.05, ridge: false }); return y; };
  // 집 줄: 등고선을 따라 나란히
  for (let z = -330; z < 330; z += 19) for (let x = -400; x < 330; x += 46) { const X = x + r.range(-5, 5) + (Math.round(z / 19) % 2) * 20, Z = z + r.range(-2, 2), d = Math.hypot(X + 14, Z - 20); if (d > 330 || !free(X - 18, Z) || !free(X + 18, Z) || !free(X, Z) || r() < 0.06 + d * 0.0009) continue; const c = r.pick(COL), n = 1 + Math.floor(r() * 2); for (let k = 0; k < n; k++) { const L = r.range(16, 20) * (n > 1 ? 1 : 1.9), x0 = X + (k - (n - 1) / 2) * 20.5; block(x0, Z, L, 7.4, 5.4, c, 1.9, 'x', [2.3, 2.7]); if (d < 240) { const G = s.zone(Math.round(x0 / 144) * 144, Math.round(Z / 144) * 144).g; for (let q = 0; q < L / 4.6; q++) { const cx = x0 - L / 2 + 2 + q * 4.6, y = H(x0, Z) + 7; G.box(m.brickD, cx, y - 0.8, Z, 1.3, 1.8, 0.65); if (d < 170) for (const e of [-0.3, 0.3]) G.cyl(m.brick, cx + e, y + 1, Z, 0.13, 0.1, 0.45, 6); if (r() < 0.16) s.smokes.push({ p: V3(cx, y + 1.5, Z), k: 0.55, d: 0.55 }); } } } }
  // 굴뚝 숲과 공장
  const spots = [[-150, -52], [-205, -24], [-168, 24], [-238, 26], [-292, 22], [-350, -20], [-176, 34], [-214, -34], [-262, 28], [-236, 74], [-196, -96], [-140, -120], [-300, -46], [-90, -128], [-46, -118], [6, -122], [58, -112], [108, -92], [150, -34], [146, 46], [196, 14], [122, 98], [-154, 92], [-330, 36], [-52, -172], [40, -176], [-250, -130], [110, -160], [210, -80]];
  for (const [x, z] of spots) { const w = r.range(26, 42), d = r.range(14, 18), h = r.range(4, 7) * 4 | 0, y = block(x, z, w, d, h, r.pick(COL), 3, 'x', [2.9, 4]); const X = x + r.range(-1, 1) * w * 0.35, Z = z - d / 2 - 5; stack(s, X, Z, r.range(34, 54), { r: r.range(1.7, 2.3), y: Math.min(y, land(X, Z)) - 1, base: 6, oct: r() < 0.6, m: r() < 0.5 ? m.brickD : m.brick, dark: r.range(0.75, 1), hit: false }); }
  // 교회 뾰족탑
  for (const [x, z, h] of [[-168, 128, 30], [92, 132, 34], [-128, -78, 26]]) { const G = s.zone(x, z).g.at(null), y = H(x, z); G.box(m.gritD, x, y - 3, z, 5, h * 0.55 + 3, 5); G.lathe(m.slateB, x, y + h * 0.55, z, [[3.3, 0], [0, h * 0.6]], 8, { flat: true }); G.box(m.gritD, x + 11, y - 3, z, 18, 10, 9); gable(G, m.slate, x + 2, x + 20, z - 4.5, z + 4.5, y + 7, 4.6, 'x', { wallM: m.gritD }); }
}
/** 동쪽 끝: 운하가 창고 밑으로 들어간다 */
export function eastEnd(s) {
  const x0 = 103, x1 = 122, y = 2.4, r = s.r; mill(s, { x0, x1, z0: -28, z1: -5.6, y, n: 5, fl: 4.1, mt: m.brickD, lit: 0.8, collide: false }); mill(s, { x0, x1, z0: 5.6, z1: 28, y, n: 5, fl: 4.1, mt: m.brickP, lit: 0.8, collide: false });
  const G = s.raw(104, 0), h = y + 17.5, win = (z, yy) => ({ x: z, y: yy, w: 1.5, h: 2.4, arch: 0.2, d: 0.2, pane: pane(0, 0.9, r()), nx: 4, ny: 6 }); wall(G, seed(m.brick, 6), [x0, -5.6], [x0, 5.6], -1.5, h, [{ x: 5.6, y: -1.4, w: 9.4, h: 7.2, arch: 2.6, d: 1.2, pane: m.black, sill: false }, ...[8.2, 12.3, 16].flatMap((q) => [2.2, 5.6, 9].map((z) => win(z, q)))], { stone: m.stone }); G.box(m.stone, x0, h - 0.4, 0, 0.6, 0.6, 11.2); G.quad(m.slateB, [x0, h, 5.6], [x1, h, 5.6], [x1, h, -5.6], [x0, h, -5.6]); s.light.solid(x0, x1, -28, 28, y + 20);
  mill(s, { x0: 80, x1: 98, z0: 15, z1: 36, y, n: 4, fl: 4, mt: m.brick, lit: 0.8, collide: false }); mill(s, { x0: 81, x1: 99, z0: -38, z1: -14, y, n: 5, fl: 4, mt: m.gritD, lit: 0.8, collide: false }); stack(s, 88, 43, 40, { y, r: 1.8, hit: false }); stack(s, 91, -44, 46, { y, r: 2, hit: false });
}
