import * as THREE from 'three';
import { Batch, V3, M, box, cyl, gridGeo, lerp, sph, ss, tube } from '../../lib/util.js';
import { place } from './place.js';
import { label, uvTo } from './mats.js';
import { BANKSTEP, BRIDGE, DECK, PLAZA, WATER, bankStepY, meander } from './layout.js';

const TAU = Math.PI * 2, VERM = 0xc93a1e, quad = (w, h) => new THREE.PlaneGeometry(w, h);
const signBoard = (A, w, h, draw) => A.add(w, h, draw);

/** 등을 매다는 장대 */
function pole(ctx, B, x, z, h, y) { const q = place(ctx.world, B, x, z, 0, y ?? ctx.world.height(x, z)); q.P(ctx.F.pale, cyl(0.045, 0.035, h + 0.3, 8), M(0, -0.3, 0), 0xd8c49a); q.post(0, 0, 0.07, h); return V3(x, q.y + h - 0.06, z); }

/** 참배길 위의 등 줄과 둑길의 등 */
export function laneLights(ctx) {
  const { world, L } = ctx, B = new Batch(); for (const s of [-1, 1]) {
    const row = []; for (let z = 53.5; z > 8; z -= 7.4) if (!(s > 0 && z < 30 && z > 25)) row.push(pole(ctx, B, s * 2.62, z, 3.5)); for (let i = 0; i + 1 < row.length; i++) L.string(B, row[i], row[i + 1], 7, s < 0 ? ['fest', 'red'] : ['red', 'fest'], { sag: 0.22, yaw: Math.PI / 2 * 0 });
    if (s < 0) { ctx.left = row; } else ctx.right = row;
  }
  // 들머리와 끝에만 길을 가로지르는 줄을 건다. 가운데는 하늘이 트여야 불꽃이 보인다
  L.string(B, ctx.left[0], ctx.right[0], 6, ['fest'], { sag: 0.3, yaw: 0 }); for (const s of [-1, 1]) { const x0 = s * 4, a = []; for (let i = 0; i < 6; i++) { const x = x0 + s * i * 7.2; if (x > 58) break; a.push(pole(ctx, B, x, meander(x) + 2.25, 2.7)); } for (let i = 0; i + 1 < a.length; i++) L.string(B, a[i], a[i + 1], 6, ['hana', 'fest', 'blue'], { sag: 0.25, light: 0.3, yaw: 0 }); }
  B.build(world.scene);
}

/** 봉오도리 망루: 방사형 등 줄, 홍백 막, 큰북 */
export function yagura(ctx) {
  const { world, F, A, L, r } = ctx, B = new Batch(), q = place(world, B, PLAZA.x, PLAZA.z, 0), { P } = q, H = 2.7, h = 1.55;
  for (const a of [-1, 1]) for (const b of [-1, 1]) { P(F.wood, box(0.16, 5.5, 0.16), M(a * h, -0.1, b * h), 0xc39a68); P(F.stone, box(0.34, 0.2, 0.34), M(a * h, -0.06, b * h)); }
  for (const y of [1.2, H - 0.24, 5.15]) for (const s of [-1, 1]) { P(F.wood, box(3.5, 0.14, 0.12), M(0, y, s * h), 0xc39a68); P(F.wood, box(0.12, 0.14, 3.5), M(s * h, y, 0), 0xc39a68); }
  for (const s of [-1, 1]) for (const a of [0, 1]) for (const d of [-1, 1]) P(F.wood, box(0.09, 3.5, 0.06), M(0, 0.1, s * h, 0, 0, 0).multiply(M(d * 1.45, 0, 0, 0, 0, d * 0.98 * (a ? 1 : 1))).premultiply(M(0, 0, 0, 0, (a * Math.PI) / 2)), 0xb58a5a);
  for (let i = 0; i < 14; i++) P(F.pale, box(0.245, 0.06, 3.6), M(-1.63 + i * 0.25, H - 0.08, 0), r.pick([0xd9b98a, 0xc9a572, 0xb98f61]));
  // 홍백 막: 무대 아래와 난간
  const curtain = (y, hh, R) => { for (let f = 0; f < 4; f++) for (let i = 0; i < 12; i++) P(F.cloth, gridGeo(3, 4, (u, v) => { const a = (i + u) / 12; return [(a - 0.5) * R * 2, y - v * hh, R + 0.03 + Math.sin(a * 44) * 0.03 * v]; }, { orient: () => [0, y, 0] }), M(0, 0, 0, 0, (f * Math.PI) / 2), i % 2 ? 0xfdf6ea : 0xd0211c); }; curtain(H - 0.12, 0.85, h + 0.1); curtain(H + 0.85, 0.7, h + 0.06);
  for (let f = 0; f < 4; f++) { P(F.wood, box(3.3, 0.08, 0.09), M(0, H + 0.86, h, 0, 0).premultiply(M(0, 0, 0, 0, (f * Math.PI) / 2)), 0xc39a68); P(A.mat, uvTo(gridGeo(16, 1, (u, v) => [(u - 0.5) * 3.7, 4.72 + v * 0.62, 1.93 + Math.sin(u * 24) * 0.015 * (1 - v)], { orient: () => [0, 5, 0], uv: (u, v) => [u, v] }), ctx.sign.yagura[f % 2]), M(0, 0, 0, 0, (f * Math.PI) / 2)); P(F.cloth, gridGeo(16, 1, (u, v) => [(u - 0.5) * 3.7, 4.72 + v * 0.62, 1.92 + Math.sin(u * 24) * 0.015 * (1 - v)], { orient: () => [0, 5, 0] }), M(0, 0, 0, 0, (f * Math.PI) / 2), 0xfdf6ea); }
  // 지붕
  for (let f = 0; f < 4; f++) for (let k = 0; k < 8; k++) P(F.cloth, gridGeo(2, 6, (u, v) => { const w = 2.1 * (1 - v), a = -1 + ((k + u) / 8) * 2; return [a * w, 5.32 + v * 1.15 - Math.sin(v * Math.PI) * 0.12, w]; }), M(0, 0, 0, 0, (f * Math.PI) / 2), k % 2 ? 0xfdf6ea : 0xd0211c); P(F.gloss, sph(0.11, 12, 9), M(0, 6.55, 0), 0xf2c230);
  // 큰북
  const drum = new THREE.LatheGeometry([[0.4, -0.48], [0.5, -0.24], [0.53, 0], [0.5, 0.24], [0.4, 0.48]].map(([a, b]) => new THREE.Vector2(a, b)), 26); drum.rotateX(Math.PI / 2); P(F.gloss, drum, M(0, H + 0.95, 0), 0x7d2416); for (const s of [-1, 1]) { P(F.matte, new THREE.CircleGeometry(0.41, 26), M(0, H + 0.95, s * 0.482, 0, s > 0 ? 0 : Math.PI), 0xf1e3c4); for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; P(F.metal, sph(0.018, 6, 5), M(Math.cos(a) * 0.42, H + 0.95 + Math.sin(a) * 0.42, s * 0.455), 0x2a2622); } P(F.wood, box(0.1, 0.95, 0.12), M(0.3 * s, H, 0.24, 0, 0, -0.2 * s), 0x6d4628); P(F.wood, box(0.1, 0.95, 0.12), M(0.3 * s, H, -0.24, 0, 0, -0.2 * s), 0x6d4628); }
  for (let i = 0; i < 9; i++) P(F.pale, cyl(0.02, 0.02, 0.62, 6), M(-0.31, 0.2 + i * 0.29, 1.98 - i * 0.045, 0, 0, -Math.PI / 2), 0xd8c49a); for (const s of [-1, 1]) P(F.pale, box(0.06, 2.9, 0.06), M(s * 0.33, 0, 2.05, -0.155), 0xd8c49a);
  q.wall(0, 0, 1.7, 1.7, H); q.roof(0, 0, 2.1, 2.1, 5.2, 6.6); q.lamp(0, 4.6, 0, { i: 1.2, r: 0.5 }); for (const s of [-1, 1]) q.lamp(s * 2.4, 2.1, 0, { i: 0.6, r: 0.35 });
  // 장대로 퍼지는 등
  const kinds = [['fest', 'red'], ['hana', 'fest'], ['fest', 'blue'], ['red', 'hana']]; for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.31, R = PLAZA.r - 0.7, p = pole(ctx, B, PLAZA.x + Math.cos(a) * R, PLAZA.z + Math.sin(a) * R, 3.2); L.string(B, V3(PLAZA.x + Math.cos(a) * 1.75, q.y + 5.1, PLAZA.z + Math.sin(a) * 1.75), p, 9, kinds[i % 4], { sag: 0.45, light: 0.42 }); }
  for (let f = 0; f < 4; f++) for (let i = 0; i < 4; i++) { const t = -1.35 + i * 0.9, a = (f * Math.PI) / 2, x = t * Math.cos(a) + 1.98 * Math.sin(a), z = -t * Math.sin(a) + 1.98 * Math.cos(a); L.add(V3(PLAZA.x + x, q.y + 4.66, PLAZA.z + z), 'red', 0.9, 0.2, a); }
  B.build(world.scene); return { x: PLAZA.x, z: PLAZA.z, y: q.y + H, drum: q.y + H + 0.95 };
}

/** 강둑 계단, 돗자리와 먹을거리. 앉을 자리를 돌려준다 */
export function bank(ctx) {
  const { world, F, r, A } = ctx, B = new Batch(), seats = [], { w0, w1, hw } = BANKSTEP, n = 17, H = world.height;
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, w = lerp(w0, w1, t), y = bankStepY(lerp(w0, w1, (i + 1) / n)) + (DECK - 0.45) / n / 2; B.add(F.conc, box(hw * 2, 0.5, (w0 - w1) / n + 0.02), M(0, y - 0.5, w + meander(0)), r.pick([0xffffff, 0xeeece6, 0xe2dfd8])); } for (const s of [-1, 1]) B.add(F.conc, gridGeo(1, 12, (u, v) => { const w = lerp(w0, w1, v); return [s * (hw + 0.02 + u * 0.24), bankStepY(w) + 0.16, w + meander(0)]; }), null, 0xe8e5de);
  world.floors.push((x, z) => { const w = z - meander(x); return Math.abs(x) < hw + 0.2 && w < w0 + 0.05 && w > w1 - 0.1 ? bankStepY(w) + 0.02 : -1e9; });
  const COL = [0x2f6fc0, 0x3a86d0, 0xd9d2bd, 0xc9463c, 0x4f9e6a, 0xe0b13f], busy = [];
  const mat = (x, w, mw, md, people) => {
    const z0 = meander(x) + w, c = r.pick(COL), c2 = c === 0xd9d2bd ? 0xb9ad8c : 0xf4f4f0, rot = r.range(-0.12, 0.12), P2 = (u, v) => [x + (u - 0.5) * mw * Math.cos(rot) + (v - 0.5) * md * Math.sin(rot), z0 - (u - 0.5) * mw * Math.sin(rot) + (v - 0.5) * md * Math.cos(rot)]; busy.push([x, z0, Math.max(mw, md) / 2 + 0.2]);
    for (let i = 0; i < 6; i++) B.add(F.cloth, gridGeo(2, 6, (u, v) => { const [X, Z] = P2((i + u) / 6, v); return [X, H(X, Z) + 0.045, Z]; }), null, i % 2 ? c2 : c);
    for (let i = 0; i < people; i++) { const [X, Z] = P2((i + 0.5) / people, 0.42 + r.range(-0.12, 0.12)); seats.push({ x: X, z: Z, y: H(X, Z) + 0.04, yaw: Math.PI + r.range(-0.28, 0.28) - x * 0.0035 }); }
    // 도시락, 페트병, 부채, 신발
    for (let i = 0; i < people + 1; i++) { const [X, Z] = P2(r.range(0.1, 0.9), r.range(0.74, 0.92)), y = H(X, Z) + 0.05, k = i % 4; if (k === 0) { B.add(F.gloss, box(0.24, 0.05, 0.17), M(X, y, Z, 0.24, r()), 0x1d1613); for (let j = 0; j < 6; j++) B.add(F.matte, sph(0.026, 7, 5), M(X - 0.07 + (j % 3) * 0.07, y + 0.058, Z - 0.035 + Math.floor(j / 3) * 0.07), [0xf6f1e6, 0xf2b84a, 0xc8402c, 0x5d8f3a][j % 4]); } else if (k === 1) { B.add(F.gloss, cyl(0.032, 0.032, 0.17, 9), M(X, y, Z), 0x7fae52); B.add(F.paint, cyl(0.015, 0.015, 0.045, 7), M(X, y + 0.17, Z), 0xf6f6f2); } else if (k === 2) { B.add(F.metal, cyl(0.031, 0.031, 0.12, 10), M(X, y, Z), r.pick([0xf0c040, 0xd0d4d8, 0xc8402c])); } else { B.add(F.matte, new THREE.CircleGeometry(0.115, 16), M(X, y + 0.012, Z, -Math.PI / 2 + 0.24), r.pick([0xf04a6a, 0x3f8fe8, 0xffe08a])); B.add(F.pale, box(0.016, 0.008, 0.13), M(X, y, Z + 0.15), 0xd8c49a); } }
    const [sx, sz] = P2(r.range(0.2, 0.8), 1.1); for (let i = 0; i < people * 2; i++) B.add(F.wood, box(0.075, 0.05, 0.19), M(sx + i * 0.1 - people * 0.1, H(sx, sz) + 0.015, sz, 0.15, r.range(-0.2, 0.2)), 0x9a6f45);
  };
  for (const w of [-4.6, -7.3, -10.2]) for (let x = -34; x < 50; x += r.range(3.4, 5.2)) { if (Math.abs(x) < 3.6 || r() < 0.16) continue; mat(x, w + r.range(-0.3, 0.3), r.range(1.8, 2.6), 1.7, 1 + Math.floor(r() * 3.2)); }
  for (let x = -30; x < 48; x += r.range(6, 9)) if (Math.abs(x) > 5 && Math.abs(x + 40) > 4) mat(x, -15.4 + r.range(-0.6, 0.6), 2.4, 1.8, 2 + Math.floor(r() * 2.5));
  // 둑길 북쪽 가장자리의 안내판
  for (const [x, k, ry] of [[4.6, 0, Math.PI], [-5, 1, Math.PI], [-39.2, 2, Math.PI]]) { const q = place(world, B, x, meander(x) + (k === 2 ? -2 : 2.9) - (k === 2 ? 0 : 0), ry + Math.PI); for (const s of [-1, 1]) q.P(F.wood, box(0.07, 1.75, 0.07), M(s * 0.62, -0.1, 0), 0x8a6a4c); q.P(F.wood, box(1.5, 0.95, 0.05), M(0, 0.72, 0.0), 0xe8dcc0); q.P(A.mat, uvTo(quad(1.42, 0.88), ctx.sign.info[k]), M(0, 1.2, 0.03)); q.post(-0.62, 0, 0.08, 1.7); q.post(0.62, 0, 0.08, 1.7); }
  B.build(world.scene); ctx.busy = busy; return seats;
}

/** 붉은 아치 다리(나무 난간, 의보주 장식) */
export const bridgeY = (z) => { const u = ((z - BRIDGE.z1) / (BRIDGE.z0 - BRIDGE.z1)) * 2 - 1; return 0.42 + 2.0 * (1 - u * u); };
export function redBridge(ctx) {
  const { world, F, r, L } = ctx, B = new Batch(), { x, z0, z1, hw } = BRIDGE, len = z0 - z1, n = Math.round(len / 0.3);
  for (let i = 0; i < n; i++) { const z = z1 + (i + 0.5) * (len / n), a = Math.atan((bridgeY(z + 0.1) - bridgeY(z - 0.1)) / 0.2); B.add(F.wood, box(hw * 2 + 0.3, 0.09, len / n - 0.02), M(x, bridgeY(z) - 0.09, z, -a), r.pick([0xc9a572, 0xb98f61, 0xa98055])); }
  const run = (dx, dy, w, h, c) => B.add(F.paint, gridGeo(4, 44, (u, v) => { const k = [[-1, -1], [-1, 1], [1, 1], [1, -1], [-1, -1]][Math.round(u * 4)], z = lerp(z1 - 0.1, z0 + 0.1, v); return [x + dx + (k[0] * w) / 2, bridgeY(z) + dy + (k[1] * h) / 2, z]; }, { orient: (v) => { const z = lerp(z1, z0, v); return [x + dx, bridgeY(z) + dy, z]; } }), null, c);
  for (const s of [-1, 1]) { run(s * hw, 0.86, 0.13, 0.09, VERM); run(s * hw, 0.5, 0.07, 0.07, VERM); run(s * hw, 0.2, 0.07, 0.07, VERM); run(s * (hw + 0.02), -0.2, 0.18, 0.34, 0xa82c16);
    const m = 18; for (let i = 0; i <= m; i++) { const z = lerp(z1, z0, i / m), y = bridgeY(z), big = i % 6 === 0; B.add(F.paint, box(big ? 0.17 : 0.09, big ? 1.12 : 0.86, big ? 0.17 : 0.09), M(x + s * hw, y - 0.05, z), VERM); if (big) { const cap = new THREE.LatheGeometry([[0.1, 0], [0.105, 0.05], [0.07, 0.08], [0.09, 0.14], [0.085, 0.2], [0.03, 0.27], [0, 0.31]].map(([a, b]) => new THREE.Vector2(a, b)), 14); B.add(F.gloss, cap, M(x + s * hw, y + 1.07, z), 0xc9a13a); if (i === 0 || i === m || i === 6 || i === 12) L.add(V3(x + s * (hw + 0.02), y + 1.05, z + 0.16), 'red', 0.72, 0.3, 0); } }
    for (let i = 0; i < 12; i++) { const z = lerp(z1, z0, (i + 0.5) / 12); world.addBox(x + s * hw, z, 0.1, len / 24 + 0.02, 0, bridgeY(z) + 0.95, bridgeY(z) - 0.6); } }
  for (let i = 1; i < 6; i++) { const z = lerp(z1, z0, i / 6), y = bridgeY(z); for (const s of [-1, 1]) B.add(F.paint, cyl(0.15, 0.14, y + 1.35, 10), M(x + s * (hw - 0.2), -1.5, z), 0xa82c16); B.add(F.paint, box(hw * 2 + 0.5, 0.2, 0.2), M(x, y - 0.45, z), 0xa82c16); B.add(F.paint, box(hw * 2 + 0.1, 0.12, 0.12), M(x, 0.1, z), 0xa82c16); }
  world.floors.push((px, pz) => (Math.abs(px - x) < hw + 0.1 && pz < z0 + 0.4 && pz > z1 - 0.4 ? bridgeY(Math.min(z0, Math.max(z1, pz))) + 0.01 : -1e9)); B.build(world.scene);
}

/** 놀잇배(야카타부네). 등을 줄지어 달고 강에 떠 있다 */
export function boat(ctx, { x, w, rot, len = 9 }) {
  const { world, F, L, r } = ctx, B = new Batch(), z = meander(x) + w, q = place(world, B, x, z, rot, WATER), { P } = q, hl = len / 2;
  P(F.wood, gridGeo(24, 10, (u, v) => { const t = u * 2 - 1, k = 1 - Math.abs(t) ** 3.2, a = (v - 0.5) * Math.PI, wide = 1.15 * (0.3 + 0.7 * k); return [t * hl * (1 + 0.05 * Math.abs(Math.sin(a))), -0.25 + 0.75 * Math.abs(Math.sin(a)) ** 1.4 + 0.5 * Math.abs(t) ** 4, Math.sin(a) * wide]; }), null, 0x7d5636); P(F.wood, box(len * 0.82, 0.05, 1.8), M(0, 0.24, 0), 0xb98f61);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) P(F.wood, box(0.08, 1.55, 0.08), M(-hl * 0.62 + (i * hl * 1.24) / 5, 0.25, s * 0.85), 0x8a5a34); P(F.tile, gridGeo(20, 8, (u, v) => { const a = (v - 0.5) * 2; return [(u - 0.5) * hl * 1.5, 1.98 - 0.35 * a * a, a * 1.18]; }), null, 0x4a3a30); for (const s of [-1, 1]) { P(F.wood, box(hl * 1.4, 0.12, 0.05), M(0, 0.72, s * 0.86), 0xc93a1e); for (let i = 0; i < 9; i++) L.add(q.at(-hl * 0.66 + (i * hl * 1.32) / 8, 1.72, s * 1.12), i % 2 ? 'fest' : 'red', 0.8, 0.16, rot); }
  P(F.wood, box(hl * 1.1, 0.06, 0.6), M(0, 0.62, 0), 0xa8794a); for (let i = 0; i < 10; i++) P(F.gloss, i % 2 ? cyl(0.05, 0.07, 0.05, 10) : cyl(0.03, 0.03, 0.13, 9), M(-hl * 0.48 + i * hl * 0.105, 0.68, r.range(-0.18, 0.18)), r.pick([0xffffff, 0x3f6fb0, 0xc8402c, 0x7fae52])); q.wall(0, 0, hl, 1.1, 2.2, -1); q.lamp(0, 1.6, 0, { i: 0.8, r: 0.4 }); B.build(world.scene);
  return [-0.36, -0.12, 0.14, 0.38].map((t, i) => { const [a, b] = q.xz(t * hl, i % 2 ? 0.5 : -0.5); return { x: a, z: b, y: WATER + 0.29, yaw: rot + (i % 2 ? Math.PI : 0) }; });
}

/** 강 건너 발사장: 박격포 통, 천막, 트럭 자리, 줄로 막은 출입금지선, 나이아가라 장대 */
export function launchSite(ctx) {
  const { world, F, A, r } = ctx, B = new Batch(), H = world.height; const rack = (x, z, n, R, h, c) => { const y = H(x, z); for (let i = 0; i < n; i++) B.add(F.paint, new THREE.CylinderGeometry(R, R, h, 12, 1, true), M(x + (i - n / 2) * R * 2.5, y + h / 2, z, 0, 0, r.range(-0.05, 0.05)), c); for (const k of [0.3, 0.75]) for (const s of [-1, 1]) B.add(F.wood, box(n * R * 2.6, 0.07, 0.05), M(x, y + h * k, z + s * (R + 0.03)), 0xb98f61); };
  for (let i = 0; i < 9; i++) rack(-32 + i * 10 + r.range(-1, 1), -127 + r.range(-3, 3), 6, 0.12, 0.95, r.pick([0x2f5f9e, 0x6a7076, 0x3d4a3a])); for (let i = 0; i < 6; i++) rack(-20 + i * 11, -139, 3, 0.26, 1.5, 0x5a6066);
  for (let i = 0; i < 7; i++) rack(-33 + i * 11, meander(-33 + i * 11) - 55.8, 3, 0.09, 0.5, 0xc8402c);
  for (const [x, z] of [[-26, -112], [34, -113]]) { const q = place(world, B, x, z, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) q.P(F.metal, cyl(0.03, 0.03, 2.3, 7), M(a * 2.6, 0, b * 1.7)); q.P(F.cloth, gridGeo(12, 8, (u, v) => { const b = v * 2 - 1; return [(u - 0.5) * 5.5, 2.95 - 0.68 * Math.abs(b), b * 1.85]; }), null, 0xf4f4f0); q.P(F.cloth, gridGeo(8, 1, (u, v) => [(u - 0.5) * 5.5, 2 + v * 0.28, 1.86], { orient: () => [0, 2, 0] }), null, 0x2f6fc0); q.P(F.pale, box(3.6, 0.05, 0.7), M(0, 0.72, 0), 0xd9b98a); for (let i = 0; i < 6; i++) q.P(F.pale, box(0.5, 0.35, 0.4), M(-1.8 + i * 0.7, 0, -0.9), 0xc99a64); q.lamp(0, 2.2, 0, { i: 1.2, r: 1 }); }
  // 출입 금지선
  for (let i = 0; i < 26; i++) { const x = -76 + i * 5.2, z = meander(x) - 78.5 - Math.abs(Math.sin(i)) * 0.4, y = H(x, z); if (z < -88) continue; B.add(F.paint, cyl(0.03, 0.03, 1.05, 8), M(x, y, z), i % 2 ? 0xf2c230 : 0xe0301f); const x2 = x + 5.2, z2 = meander(x2) - 78.5 - Math.abs(Math.sin(i + 1)) * 0.4; for (const h of [0.92, 0.55]) B.add(F.paint, tube([V3(x, y + h, z), V3((x + x2) / 2, H((x + x2) / 2, (z + z2) / 2) + h - 0.09, (z + z2) / 2), V3(x2, H(x2, z2) + h, z2)], 0.012, 4), null, 0xf2c230); world.addBox((x + x2) / 2, (z + z2) / 2, 2.6, 0.12, Math.atan2(z - z2, x2 - x), y + 1.3); if (i % 4 === 1) { B.add(F.paint, box(0.98, 0.52, 0.02), M(x + 2.6, y + 0.38, (z + z2) / 2 + 0.06), 0xffffff); B.add(A.mat, uvTo(quad(0.94, 0.48), ctx.sign.keep), M(x + 2.6, y + 0.64, (z + z2) / 2 + 0.075)); } }
  // 나이아가라 줄
  for (const x of [-37, 0, 37]) { const z = meander(x) - 55, y = H(x, z); B.add(F.metal, cyl(0.09, 0.05, 9.7 - y, 9), M(x, y, z), 0x8f979d); for (const s of [-1, 1]) B.add(F.metal, tube([V3(x, 8.6, z), V3(x + s * 3, H(x + s * 3, z - 2), z - 2)], 0.012, 4), null, 0x8f979d); world.addCyl(x, z, 0.14, 12); }
  B.add(F.metal, tube(Array.from({ length: 41 }, (_, i) => { const x = -37 + (i / 40) * 74; return V3(x, 9.45 - Math.sin((i / 40) * Math.PI * 4) ** 2 * 0.5, meander(x) - 55); }), 0.016, 4), null, 0x8f979d);
  B.build(world.scene);
}
export function paintSigns(A) {
  const paper = (x, w, h, c) => { x.fillStyle = c; x.fillRect(-9, -9, w + 18, h + 18); };
  return {
    info: [signBoard(A, 420, 260, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d1440'); g.addColorStop(1, '#3a2a6a'); paper(x, w, h, g); for (const [cx, cy, R, c] of [[330, 80, 62, '#ffce5a'], [250, 150, 34, '#ff6a8a'], [380, 170, 30, '#7fd8ff']]) { x.strokeStyle = c; x.lineWidth = 3; for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; x.beginPath(); x.moveTo(cx + Math.cos(a) * R * 0.25, cy + Math.sin(a) * R * 0.25); x.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); x.stroke(); } } label(x, '花火大会', 128, 74, 60, '#fff3cf', { stroke: '#c8201c', sw: 8, max: 230 }); label(x, '八月十五日', 118, 138, 34, '#ffffff'); label(x, '夜七時より', 118, 184, 34, '#ffe08a'); label(x, '川原にて', 118, 226, 28, '#ffffff'); }),
      signBoard(A, 420, 260, (x, w, h) => { paper(x, w, h, '#fbf6e6'); label(x, '本日の番付', w / 2, 34, 36, '#c8201c'); ['一 菊・牡丹', '二 速射連発', '三 型物いろいろ', '四 しだれ柳', '五 大ナイアガラ'].forEach((s, i) => label(x, s, w / 2, 82 + i * 38, 31, '#2a1a12')); }),
      signBoard(A, 420, 260, (x, w, h) => { paper(x, w, h, '#fbf6e6'); label(x, 'あかばし', w / 2, 70, 58, '#c8201c'); label(x, '対岸観覧席 →', w / 2, 146, 42, '#2a1a12'); label(x, '足もと注意', w / 2, 210, 36, '#2a1a12'); })],
    keep: signBoard(A, 230, 118, (x, w, h) => { paper(x, w, h, '#ffffff'); x.fillStyle = '#d8281f'; x.fillRect(-9, -9, w + 18, 26); label(x, '立入禁止', w / 2, 62, 50, '#d8281f'); label(x, '花火打上場所', w / 2, 100, 22, '#222'); }),
    yagura: [signBoard(A, 470, 80, (x, w, h) => { paper(x, w, h, '#1f3f8a'); label(x, '納涼 盆おどり', w / 2, h / 2 + 2, 58, '#ffffff', { max: w - 40 }); }), signBoard(A, 470, 80, (x, w, h) => { paper(x, w, h, '#c8201c'); label(x, '花川村 夏祭り', w / 2, h / 2 + 2, 58, '#fff3cf', { max: w - 40 }); })],
    torii: signBoard(A, 110, 170, (x, w, h) => { paper(x, w, h, '#1d2a4a'); x.strokeStyle = '#d9b54a'; x.lineWidth = 7; x.strokeRect(6, 6, w - 12, h - 12); label(x, '花川宮', w / 2, h / 2, 46, '#f0d070', { vertical: true, mincho: true }); }),
    station: signBoard(A, 420, 170, (x, w, h) => { paper(x, w, h, '#ffffff'); x.fillStyle = '#2f8f6a'; x.fillRect(-9, 104, w + 18, 26); label(x, 'はなかわ', w / 2, 46, 54, '#1c1c1c'); label(x, '花 川', w / 2, 88, 22, '#1c1c1c'); label(x, 'さとやま', 80, 150, 24, '#1c1c1c'); label(x, 'ほたるだに', 330, 150, 24, '#1c1c1c'); }),
    shop: signBoard(A, 470, 86, (x, w, h) => { paper(x, w, h, '#e8d6ab'); label(x, '駄菓子 まるや商店', w / 2, h / 2 + 2, 48, '#5a1f12', { max: w - 40 }); }), tobacco: signBoard(A, 92, 210, (x, w, h) => { paper(x, w, h, '#c8201c'); label(x, 'たばこ', w / 2, h / 2, 60, '#ffffff', { vertical: true }); }), ice: signBoard(A, 170, 110, (x, w, h) => { paper(x, w, h, '#bfe6fb'); label(x, 'アイス', w / 2, h / 2, 48, '#1f62b5', { stroke: '#fff', sw: 8 }); }),
    vend: signBoard(A, 200, 230, (x, w, h) => { paper(x, w, h, '#f4f8fb'); for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const c = ['#d8281f', '#2f6fc0', '#2fae4a', '#f2b51d', '#7a3a1c', '#8a3fb4'][(i * 2 + j) % 6]; x.fillStyle = c; x.fillRect(12 + i * 30, 14 + j * 72, 20, 44); x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(15 + i * 30, 26 + j * 72, 14, 12); x.fillStyle = '#e04b3a'; x.fillRect(14 + i * 30, 64 + j * 72, 16, 8); } }),
    ema: signBoard(A, 110, 76, (x, w, h) => { paper(x, w, h, '#e6c48c'); label(x, '祈願', w / 2, 26, 24, '#5a1f12'); x.strokeStyle = '#3a2a1a'; x.lineWidth = 2; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(16, 44 + i * 10); x.lineTo(w - 20 - i * 12, 45 + i * 10); x.stroke(); } }), hono: signBoard(A, 84, 230, (x, w, h) => { paper(x, w, h, '#c8201c'); label(x, '奉納花川宮', w / 2, h / 2, 40, '#fff', { vertical: true }); }),
    crossing: signBoard(A, 150, 60, (x, w, h) => { paper(x, w, h, '#f2c230'); label(x, '踏切注意', w / 2, h / 2, 34, '#1c1c1c'); }), wc: signBoard(A, 200, 90, (x, w, h) => { paper(x, w, h, '#2a5f9e'); label(x, '神社 →', w / 2, h / 2, 46, '#fff'); }),
  };
}
void ss;
