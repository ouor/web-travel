import * as THREE from 'three';
import { clamp } from '../../lib/util.js';
import { NOISE } from '../../lib/materials.js';
import { bar, K, M, mat, seed, tint, V3, wall, wheel } from './geo.js';
import { MILL, ROOMS } from './layout.js';
import { airUniforms, S } from './look.js';
import { len, sides } from './arch.js';
import { barrel, crate, sack } from './canal.js';
import { GAS, glow, m, paint } from './site.js';

const T = 0.42, FL = MILL.fl, SHAFT = 3.72, SPIN = 3.4; // 벽 두께, 층 높이, 천장 축의 높이, 엔진 한 바퀴에 축이 도는 수
const bays = (k) => { const L = len(sides(MILL.x0, MILL.x1, MILL.z0, MILL.z1)[k]), n = Math.max(1, Math.round((L - 1.2) / 3.15)); return { L, n, w: (L - 1.2) / n }; };
export const DOOR = { w: 2, h: 3.1, x: MILL.x0 + 0.6 + 14.5 * bays('s').w };
const win = { y: 1.05, w: 1.62, h: 2.67, arch: 0.2, d: T };
/** 1층의 뚫린 창과 문. 엔진집과 보일러집이 붙은 북쪽 칸은 막는다 */
export const ground = {
  s: (i) => (i === 14 ? { y: 0, w: DOOR.w, h: DOOR.h, arch: 0.35, d: T, sill: false } : { ...win }), w: () => ({ ...win }), e: () => null,
  n: (i, n, X) => { const x = MILL.x1 - X; return i === 1 ? { y: 0, w: DOOR.w, h: DOOR.h, arch: 0.35, d: T, sill: false } : x > -45.5 && x < -16.8 ? null : { ...win }; },
};
/** 유리 칸 살. 유리는 없고 살만 있어 햇빛이 칸칸이 바닥에 떨어진다 */
function bars(G, P, u, o) { const n = 4, r = 6, mt = paint(0x2a2723, 0.7, 0.5), w = o.w, h = o.h; for (let i = 0; i <= n; i++) { const x = u - w / 2 + (w * i) / n, e = i === 0 || i === n ? 0.05 : 0.026; bar(G, mt, P, x - e / 2, x + e / 2, o.y, o.y + h, -0.2, -0.24); } for (let j = 0; j <= r; j++) { const y = o.y + (h * j) / r, e = j === 0 || j === r ? 0.05 : 0.024; bar(G, mt, P, u - w / 2, u + w / 2, y - e / 2, y + e / 2, -0.2, -0.24); } }

/** 역직기 한 대. 천이 감기는 앞이 +z, 벨트 바퀴가 +x 쪽. 움직이는 부품은 정점 셰이더가 움직인다 */
function loomGeo(G) {
  const I = tint(m.ironG, 0.9), R = paint(0x2b2c2e, 0.4, 0.3), Y = 0.86, arc = (x) => { let p = [x, 0.98, -0.34]; for (let i = 1; i <= 7; i++) { const a = Math.PI * (1 - i / 7), q = [x, 0.98 + Math.sin(a) * 0.4, -0.06 + Math.cos(a) * 0.28]; G.beam(I, p, q, 0.05, 0.07); p = q; } };
  for (const x of [-0.86, 0.86]) { for (const z of [-0.5, 0.5]) { G.box(I, x, 0, z, 0.07, Y, 0.09); G.box(I, x, 0, z, 0.13, 0.05, 0.18); } for (const y of [0.18, 0.5, Y - 0.05]) G.box(I, x, y, 0, 0.055, 0.065, 1.0); G.beam(I, [x, 0.22, -0.46], [x, 0.78, 0.44], 0.045, 0.06); G.beam(I, [x, 0.22, 0.46], [x, 0.78, -0.44], 0.045, 0.06); G.box(I, x, Y, -0.34, 0.05, 0.14, 0.07); G.box(I, x, Y, 0.22, 0.05, 0.14, 0.07); arc(x); }
  G.box(I, 0, 1.34, -0.06, 1.78, 0.07, 0.08); G.box(m.wood, 0, Y, 0.53, 1.78, 0.07, 0.1); G.rod(R, [-0.9, 1.29, -0.12], [0.9, 1.29, -0.12], 0.035, 8);
  const wide = 1.34; // 날실 도투마리와 감긴 천
  G.cyl(m.cotton, -wide / 2, 0.36, -0.42, 0.2, 0.2, wide, 16, { rz: -Math.PI / 2 }); for (const x of [-wide / 2 - 0.02, wide / 2 - 0.02]) G.cyl(R, x, 0.36, -0.42, 0.27, 0.27, 0.035, 18, { rz: -Math.PI / 2 }); G.cyl(m.linen, -wide / 2, 0.42, 0.4, 0.13, 0.13, wide, 14, { rz: -Math.PI / 2 }); G.rod(R, [-0.86, 0.9, -0.52], [0.86, 0.9, -0.52], 0.035, 8);
  const W = wide / 2, sheet = (mt, y0, z0, y1, z1) => { G.quad(mt, [-W, y1, z1], [W, y1, z1], [W, y0, z0], [-W, y0, z0]); G.quad(mt, [W, y1, z1], [-W, y1, z1], [-W, y0, z0], [W, y0, z0]); };
  sheet(m.warp, 0.5, -0.6, 0.935, -0.55); sheet(m.warp, 0.935, -0.55, 0.97, -0.14); sheet(m.warp, 0.935, -0.55, 0.9, -0.14); sheet(m.warp, 0.97, -0.14, 0.935, 0.2); sheet(m.warp, 0.9, -0.14, 0.935, 0.2); sheet(m.linen, 0.935, 0.2, 0.935, 0.57); sheet(m.linen, 0.935, 0.57, 0.52, 0.53);
  for (const [i, z] of [[0, -0.17], [1, -0.1]]) { G.move([3, i * Math.PI, 0.045, 0]); for (const y of [0.74, 1.14]) G.box(m.woodP, 0, y, z, wide + 0.06, 0.035, 0.022); G.quad(mat(K.warp, 0xb9b09a, 0, 60), [-W, 0.77, z], [W, 0.77, z], [W, 1.15, z], [-W, 1.15, z]); for (const x of [-0.45, 0.45]) G.box(m.belt, x, 1.17, z, 0.03, 0.12, 0.006); }
  G.move([2, 0.1, 0.12, 0.16]); G.box(m.wood, 0, 0.82, 0.12, 1.86, 0.1, 0.13); G.box(m.woodP, 0, 0.92, 0.12, 1.86, 0.02, 0.12); G.box(m.woodP, 0, 1.1, 0.075, 1.4, 0.05, 0.05); G.quad(mat(K.warp, 0x8a7a5c, 0, 70), [-W, 0.92, 0.08], [W, 0.92, 0.08], [W, 1.12, 0.08], [-W, 1.12, 0.08]); for (const x of [-0.78, 0.78]) { G.box(I, x, 0.1, 0.12, 0.05, 0.75, 0.06); G.box(m.woodP, x * 1.06, 0.94, 0.17, 0.28, 0.07, 0.02); }
  G.move([4, 0.72, 0.1, 0.12]); G.lathe(m.woodP, -0.13, 0.965, 0.13, [[0, 0], [0.022, 0.05], [0.026, 0.13], [0.022, 0.21], [0, 0.26]], 8, { rz: -Math.PI / 2 });
  // 벨트 바퀴와 톱니바퀴
  G.move([1, 0.36, 0.02, SPIN * 1.7]); wheel(G, R, 0.96, 0.36, 0.02, 0.2, { spokes: 5, rim: 0.03, w: 0.1, hub: 0.045, sp: 0.03, seg: 18 }); G.rod(m.steel, [-0.92, 0.36, 0.02], [1.08, 0.36, 0.02], 0.022, 8); wheel(G, R, -0.93, 0.36, 0.02, 0.13, { spokes: 4, rim: 0.03, w: 0.045, hub: 0.035, sp: 0.025, seg: 16 });
  G.move([1, 0.36, -0.28, -SPIN * 0.85]); wheel(G, R, -0.93, 0.36, -0.28, 0.17, { spokes: 4, rim: 0.03, w: 0.045, hub: 0.035, sp: 0.025, seg: 20 }); G.move(null); G.aM = [0, 0, 0, 0];
  for (const x of [-0.5, 0.5]) { G.rod(m.ironR, [x, 0.36, -0.68], [x, 0.12, -0.68], 0.008, 4); G.cyl(m.ironR, x, 0.05, -0.68, 0.06, 0.06, 0.13, 8); } // 날실을 당기는 추
}
/** 천장 축에서 내려오는 벨트 한 고리. 위 바퀴는 축에 달려 함께 돈다. z1 은 아래 바퀴의 자리 */
function beltGeo(G, dz) {
  const r0 = 0.24, r1 = 0.2, y0 = SHAFT - 0.36, w = 0.045; for (const q of [-1, 1]) { const a = [q * r0, y0], b = [dz + q * r1, 0]; G.quad({ ...m.belt, q: 3.2 * q }, [-w, b[1], b[0]], [w, b[1], b[0]], [w, a[1], a[0]], [-w, a[1], a[0]]); G.quad({ ...m.belt, q: 3.2 * q }, [w, b[1], b[0]], [-w, b[1], b[0]], [-w, a[1], a[0]], [w, a[1], a[0]]); }
  G.move([1, y0, 0, SPIN]); wheel(G, m.ironR, -0.06, y0, 0, r0, { spokes: 5, rim: 0.025, w: 0.12, hub: 0.05, sp: 0.03, seg: 20 }); G.move(null); G.aM = [0, 0, 0, 0];
}
const lampGeo = (G) => { G.rod(m.ironR, [0, 0, 0], [0, 1.0, 0], 0.011, 6); G.rod(m.ironR, [-0.2, 0, 0], [0.2, 0, 0], 0.01, 6); for (const q of [-1, 1]) { G.cyl(m.brass, q * 0.2, 0, 0, 0.014, 0.01, 0.07, 7); G.lathe(glow(0xffd48a, 1.9, 0, q), q * 0.2, 0.07, 0, [[0.004, 0], [0.024, 0.03], [0.014, 0.075], [0, 0.1]], 6); } G.lathe(paint(0x4a4a44, 0.5, 0.6), 0, 0.24, 0, [[0.34, 0], [0.12, 0.12], [0.03, 0.17]], 14); G.lathe(glow(GAS, 0.22), 0, 0.232, 0, [[0.11, 0.12], [0.335, 0]], 14); };

export function weaving(s) {
  const { x0, x1, z0, z1 } = MILL, G = s.raw(-36, -18), S0 = sides(x0, x1, z0, z1), r = s.r;
  // 안벽: 흰 회칠. 창 자리는 바깥벽과 같다
  const inn = { s: [[x1 - T, z1 - T], [x0 + T, z1 - T]], n: [[x0 + T, z0 + T], [x1 - T, z0 + T]], w: [[x0 + T, z1 - T], [x0 + T, z0 + T]], e: [[x1 - T, z0 + T], [x1 - T, z1 - T]] };
  for (const k of 'snwe') { const { L, n, w } = bays(k), open = []; for (let i = 0; i < n; i++) { const X = 0.6 + (i + 0.5) * w, o = ground[k](i, n, X); if (o) open.push({ x: L - T - X, ...o }); } const [a, b] = inn[k]; wall(G, seed(m.whiteIn, 1), a, b, 0, FL, open, { inner: true }); const LL = Math.hypot(b[0] - a[0], b[1] - a[1]), P = (u, y, o = 0) => { const dx = (b[0] - a[0]) / LL, dz = (b[1] - a[1]) / LL; return [a[0] + dx * u - dz * o, y, a[1] + dz * u + dx * o]; }; let u = 0; for (const o of [...open.filter((q) => q.y < 0.5), null]) { const e = o ? o.x - o.w / 2 : LL; G.quad(mat(K.plaster, 0x3a3d33, 0.3, 0.1), P(u, 0, 0.012), P(e, 0, 0.012), P(e, 1.02, 0.012), P(u, 1.02, 0.012)); if (o) u = o.x + o.w / 2; } }
  for (const k of 'snw') { const { L, n, w } = bays(k), [a, b] = S0[k], dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, P = (u, y, o = 0) => [a[0] + dx * u - dz * o, y, a[1] + dz * u + dx * o]; for (let i = 0; i < n; i++) { const X = 0.6 + (i + 0.5) * w, o = ground[k](i, n, X); if (!o) continue; if (o.y > 0.5) bars(G, P, X, o); else for (const q of [-1, 1]) { const [px, , pz] = P(X + q * (o.w / 2 + 0.42), 0, 0.08); G.box(m.plank, px, 0.02, pz, 0.98, 2.72, 0.07); for (const h of [0.35, 1.3, 2.3]) G.box(m.ironR, px, h, pz + (k === 's' ? 0.05 : -0.05), 0.9, 0.07, 0.03); } } }
  // 바닥 돌, 천장 널과 보, 무쇠 기둥
  G.quad(tint(m.flag, 1.05), [x0 + T, 0.03, z1 - T], [x1 - T, 0.03, z1 - T], [x1 - T, 0.03, z0 + T], [x0 + T, 0.03, z0 + T], [x0, -z1, x1, -z1, x1, -z0, x0, -z0]); for (const z of [z0 + T / 2, z1 - T / 2]) G.quad(m.cope, [DOOR.x - 1, 0.03, z + T / 2], [DOOR.x + 1, 0.03, z + T / 2], [DOOR.x + 1, 0.03, z - T / 2], [DOOR.x - 1, 0.03, z - T / 2]);
  G.quad(tint(m.floor, 0.55), [x0, FL - 0.06, z0], [x1, FL - 0.06, z0], [x1, FL - 0.06, z1], [x0, FL - 0.06, z1]); G.quad(m.plankD, [x0 + 0.3, FL, z1 - 0.3], [x1 - 0.3, FL, z1 - 0.3], [x1 - 0.3, FL, z0 + 0.3], [x0 + 0.3, FL, z0 + 0.3]);
  const { w } = bays('s'), rows = [-20.53, -15.47], col = s.many('col', (g) => { g.lathe(m.ironG, 0, 0, 0, [[0.17, 0], [0.17, 0.08], [0.11, 0.16], [0.092, 0.4], [0.082, 3.6], [0.11, 3.66], [0.13, 3.72], [0.2, 3.92], [0.2, 4]], 14); g.box(m.ironG, 0, 3.98, 0, 0.5, 0.07, 0.34); });
  for (let i = 0; i <= 16; i++) { const x = x0 + 0.6 + i * w; if (x > x1 - 0.7) break; G.box(m.wood, x, 4.05, (z0 + z1) / 2, 0.3, 0.44, z1 - z0 - 0.7); if (i > 0) for (const z of rows) { col(M(x, 0.03, z)); s.world.addCyl(x, z, 0.12, 4.4); } }
  // 베틀 여섯 줄, 천장의 축과 벨트
  const loom = s.many('loom', loomGeo, { grp: 'mill', cell: 18 }), up = s.many('belt+', (g) => beltGeo(g, 0.9), { grp: 'mill', cast: false }), dn = s.many('belt-', (g) => beltGeo(g, -0.9), { grp: 'mill', cast: false });
  const L = [[-23.95, 0], [-21.25, Math.PI], [-19.8, 0], [-16.2, Math.PI], [-14.75, 0], [-12.05, Math.PI]]; // 줄의 z, 앞이 보는 쪽. 등을 맞댄 두 줄과 직공이 서는 골목이 번갈아 온다
  for (const [z, ry] of L) for (let i = 0; i < 17; i++) { const x = -59.6 + i * 2.56 + (i > 5 ? 0.5 : 0) + (i > 11 ? 0.5 : 0); if (x > -17.4) break; loom(M(x, 0.03, z, 0, ry), new THREE.Color().setHSL(0.1, 0.05, 0.9 + r() * 0.1)); s.world.addBox(x, z, 0.98, 0.62, 0, 1.1); const e = x + (ry ? -1.0 : 1.0); (ry ? up : dn)(M(e, 0.39, z + (ry ? -0.9 : 0.9) - (ry ? 0.02 : -0.02))); }
  for (const z of [...new Set(L.map(([a, ry]) => a + (ry ? -0.92 : 0.92)))]) { G.move([1, SHAFT + 0.03, z, SPIN]); G.rod(m.steel, [x0 + 0.5, SHAFT + 0.03, z], [x1 - 0.8, SHAFT + 0.03, z], 0.038, 9); for (let x = x0 + 4; x < x1 - 2; x += 6.4) { G.cyl(m.ironR, x, SHAFT + 0.03, z, 0.1, 0.1, 0.16, 6, { rz: Math.PI / 2 }); G.box(m.ironR, x + 0.5, SHAFT + 0.03 + 0.035, z, 0.05, 0.05, 0.05); } G.aM = [0, 0, 0, 0]; for (let i = 1; i < 16; i += 2) { const x = x0 + 0.6 + i * w + 0.24; G.box(m.ironG, x, SHAFT, z, 0.06, 0.36, 0.06); G.box(m.ironG, x, SHAFT - 0.06, z, 0.09, 0.17, 0.17); } }
  // 엔진집에서 벽을 뚫고 들어오는 큰 축과 바퀴
  const zc = -36.4, yc = SHAFT - 0.3; for (const z of [-25.6, -20.5, -15.5, -10.7]) { G.box(m.ironG, zc + 0.24, yc - 0.1, z, 0.1, 0.72, 0.1); G.box(m.ironG, zc, yc - 0.13, z, 0.5, 0.1, 0.14); } G.move([5, zc, yc, SPIN]); G.rod(m.steel, [zc, yc, z0 - 2.2], [zc, yc, z1 - 1.2], 0.055, 10);
  for (const z of [...new Set(L.map(([a, ry]) => a + (ry ? -0.92 : 0.92)))]) { G.move([5, zc, yc, SPIN]); G.lathe(m.iron, zc, yc, z + 0.12, [[0.05, 0], [0.24, 0], [0.31, 0.09], [0.05, 0.09]], 22, { rx: Math.PI / 2 }); G.move([1, SHAFT + 0.03, z, SPIN]); G.lathe(m.iron, zc + 0.2, SHAFT + 0.03, z, [[0.05, 0], [0.31, 0], [0.24, 0.09], [0.05, 0.09]], 22, { rz: Math.PI / 2 }); } G.move(null);
  // 가스등과 바닥에 번진 빛
  const lamp = s.many('gas', lampGeo); for (const z of [-22.6, -18, -13.4]) for (let i = 0; i < 8; i++) { const x = -58 + i * 6.35; lamp(M(x, 3.02, z)); s.light.glow(x, z, GAS, 0.42, 3.3); if (z === -18) s.world.lights.push({ p: V3(x, 2.95, z), i: 0.32, r: 0.35, c: GAS }); }
  // 살림: 북 바구니, 감은 천, 규칙판, 물통
  const skip = (x, z, ry) => { const g = s.put(x, z, ry, 0.03); for (const q of [-1, 1]) { g.box(m.hess, 0, 0.06, q * 0.3, 1, 0.55, 0.04); g.box(m.hess, q * 0.5, 0.06, 0, 0.04, 0.55, 0.6); } g.box(m.woodD, 0, 0.02, 0, 1.02, 0.05, 0.62); for (let i = 0; i < 60; i++) { const a = r() * 6.28; g.lathe(r() < 0.7 ? m.cotton : tint(m.cotton, 0.75), r.range(-0.42, 0.36), 0.42 + r() * 0.17, r.range(-0.24, 0.24), [[0.012, 0], [0.035, 0.03], [0.018, 0.17], [0.01, 0.21]], 6, { rx: 1.35, ry: a }); } s.world.addBox(x, z, 0.52, 0.33, ry, 0.72); };
  skip(-13.2, -23.4, 0.2); skip(-13.1, -24.9, 1.4); skip(-59.9, -17.4, 1.57); skip(-46.2 + 1.4, -18.7, 0.05);
  const g = s.put(-12.4, -20.6, 0, 0.03); for (let i = 0; i < 9; i++) { const lv = i < 4 ? 0 : i < 7 ? 1 : 2; g.cyl(tint(m.linen, r.range(0.8, 1.1)), -0.7, 0.16 + lv * 0.27, -0.45 + (i - [0, 4, 7][lv]) * 0.31 + lv * 0.155, 0.155, 0.155, 1.4, 14, { rz: -Math.PI / 2 }); } s.world.addBox(-12.4, -20.6, 0.75, 0.68, 0, 0.9);
  crate(s, s.put(0, 0, 0, 0), -11.4, 0.03, -14.4, 0.8, 0.5, 0.6, 0.1); crate(s, s.put(0, 0, 0, 0), -11.3, 0.53, -14.35, 0.6, 0.4, 0.5, -0.2); barrel(s, s.put(0, 0, 0, 0), -11.2, 0.03, -13.2, 0.95); s.world.addBox(-11.35, -13.9, 0.45, 1.1, 0, 1); for (let i = 0; i < 4; i++) sack(s, s.put(0, 0, 0, 0), -11.0 - (i % 2) * 0.5, 0.03, -24.4 + i * 0.5, i, 0xb5a27c); s.world.addBox(-11.2, -23.7, 0.5, 1.0, 0, 0.8);
  for (const [x, z, yaw] of [[-15.6, -18.9, Math.PI / 2 * -1], [-16, -11.0, Math.PI], [-45.6, -11.0, Math.PI]]) stool(s, x, z, yaw, 0.03);
  s.sign('hands', 0.62, 0.9, M(x1 - T - 0.02, 1.9, -19.6, 0, -Math.PI / 2), { lit: 0.2 }); s.sign('meet', 0.62, 0.9, M(x1 - T - 0.02, 1.85, -18.7, 0, -Math.PI / 2), { lit: 0.2 }); const c = s.raw(-11, -18); c.cyl(m.wood, x1 - T, 3.1, -17.4, 0.44, 0.42, 0.1, 24, { rz: Math.PI / 2 }); s.sign('clock', 0.7, 0.7, M(x1 - T - 0.11, 3.1, -17.4, 0, -Math.PI / 2), { lit: 0.3, wear: 0 });
  // 막기: 벽은 얇게, 위층은 통째로
  const door = (z) => { s.block(x0, DOOR.x - 1, z - T / 2, z + T / 2, 25); s.block(DOOR.x + 1, x1, z - T / 2, z + T / 2, 25); s.block(DOOR.x - 1, DOOR.x + 1, z - T / 2, z + T / 2, 25, DOOR.h - 0.15); }; door(z1 - T / 2); door(z0 + T / 2); s.block(x0, x0 + T, z0, z1, 25); s.block(x1 - T, x1, z0, z1, 25); s.cam(x0, x1, z0, z1, 3.62, 24); s.block(x0, x1, z0, z1, 25, 4.3); s.floor(x0, x1, z0, z1, 0.03); s.light.solid(x0, x1, z0, z1, 25);
}
/** 세 발 걸상 */
export function stool(s, x, z, yaw, y) { const G = s.put(x, z, yaw, y); G.cyl(m.wood, 0, 0.4, 0, 0.17, 0.17, 0.035, 14); for (let i = 0; i < 3; i++) { const a = i * 2.094; G.rod(m.woodD, [Math.sin(a) * 0.1, 0.4, Math.cos(a) * 0.1], [Math.sin(a) * 0.17, 0, Math.cos(a) * 0.17], 0.016, 6); } s.world.addCyl(x, z, 0.15, y + 0.4); s.seat(x, y + 0.435, z, yaw); }

/** 창으로 드는 햇살 기둥과 그 안의 솜먼지. 해의 방향을 따라 셰이더가 늘인다 */
export function dustLight(world) {
  const P = [], E = [], N = [], I = [], add = (p, r, n) => { const b = P.length / 3; for (const e of [0, 1]) for (const [a, h] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(p[0] + r[0] * a, p[1] + h * 2.45, p[2] + r[1] * a); E.push(e, a, h); N.push(...n); } for (let k = 0; k < 4; k++) { const a = b + k, c = b + ((k + 1) % 4); I.push(a, c, a + 4, c, c + 4, a + 4); } };
  for (const k of 'sw') { const { L, n, w } = bays(k); for (let i = 0; i < n; i++) { const X = 0.6 + (i + 0.5) * w; if (k === 's') { if (i !== 14) add([MILL.x0 + X, 1.1, MILL.z1 - T], [0.74, 0], [0, 1]); } else add([MILL.x0 + T, 1.1, MILL.z0 + X], [0, 0.74], [-1, 0]); void L; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(N, 2)); g.setIndex(I);
  const common = 'float open(vec2 n){float f=dot(uSunDir.xz,n);return smoothstep(.12,.5,f)*uSi*(1.-uMoon)*.24;}', o = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
  const shaft = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...o, uniforms: airUniforms(), vertexShader: `attribute vec3 aE;attribute vec2 aN;uniform vec3 uSunDir;uniform float uSi,uMoon;varying vec3 vW,vE;varying float vO;${common}void main(){vE=aE;vO=open(aN);vec3 p=position-uSunDir*aE.x*9.;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: `uniform float uTime;uniform vec3 uSunCol;varying vec3 vW,vE;varying float vO;${NOISE}void main(){if(vW.y<.03)discard;float n=n3(vW*vec3(1.1,1.4,1.1)+vec3(uTime*.05,-uTime*.03,0.))*.7+n3(vW*4.-uTime*.08)*.5;gl_FragColor=vec4(uSunCol*vO*n*(1.-vE.x*.75)*.2,1.);}` })); shaft.frustumCulled = false; shaft.renderOrder = 6;
  const n = 1500, q = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) q[i] = world.r(); const d = new THREE.BufferGeometry(); d.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); d.setAttribute('aR', new THREE.BufferAttribute(q, 4));
  const dust = new THREE.Points(d, new THREE.ShaderMaterial({ ...o, uniforms: airUniforms({ uPx: { value: 700 } }), vertexShader: `attribute vec4 aR;uniform float uTime,uPx,uLamp,uSi,uMoon;uniform vec3 uSunCol;varying vec3 vC;void main(){vec3 B=vec3(16.,3.6,16.);vec3 p=aR.xyz*B+vec3(sin(uTime*.13+aR.w*40.)*.8+uTime*.05,-uTime*.045*(.4+aR.w),cos(uTime*.11+aR.x*30.)*.8);p=mod(p-cameraPosition+B*.5,B)-B*.5+cameraPosition;p.y=mod(p.y,4.2);float in_=step(${(MILL.x0 + 0.5).toFixed(1)},p.x)*step(p.x,${(MILL.x1 - 0.5).toFixed(1)})*step(${(MILL.z0 + 0.5).toFixed(1)},p.z)*step(p.z,${(MILL.z1 - 0.5).toFixed(1)});vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp((.006+.012*aR.w*aR.w)*uPx/max(.4,-v.z),1.,9.)*in_;vC=(vec3(1.,.76,.46)*uLamp*.34+uSunCol*uSi*.035*(1.-uMoon))*in_*smoothstep(8.,3.,-v.z)*smoothstep(.2,.7,-v.z);}`, fragmentShader: 'varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*smoothstep(1.,.2,d),1.);}' })); dust.frustumCulled = false; dust.renderOrder = 7; dust.onBeforeRender = (gl) => { dust.material.uniforms.uPx.value = gl.domElement.height * 1.12; };
  world.scene.add(shaft, dust); return (p) => { const o = p.x > MILL.x0 - 8 && p.x < MILL.x1 + 6 && p.z > MILL.z0 - 6 && p.z < MILL.z1 + 12 && p.y < 7; shaft.visible = o; dust.visible = o && p.z < MILL.z1 && p.z > MILL.z0 && p.y < FL; };
}
export const inMill = (p) => p.x > ROOMS[0].x0 && p.x < ROOMS[0].x1 && p.z > ROOMS[0].z0 && p.z < ROOMS[0].z1 && p.y < 4;
export const loomNear = (p) => clamp(1 - Math.hypot(Math.max(0, MILL.x0 - p.x, p.x - MILL.x1), Math.max(0, MILL.z0 - p.z, p.z - MILL.z1), Math.max(0, p.y - 4)) / 34);
void S;
