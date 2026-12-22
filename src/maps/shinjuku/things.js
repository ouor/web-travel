import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, M, box, cyl, sph, tube } from '../../lib/util.js';
import { S } from './look.js';
import { Y, RUN, DROP, stairDrop, escDrop } from './layout.js';

// 역에 놓는 물건들. 모두 fn(k, zone, { x, z, y, rot }) 꼴이고 rot 0 이면 앞이 남쪽(+z)을 본다. rot 은 90° 단위로만 쓴다.
// k = { world, look, art, S: 충돌, lm: 빛 지도 }

const rb = (w, h, d, r = 0.04, s = 2) => { const g = new RoundedBoxGeometry(w, h, d, s, r); g.translate(0, h / 2, 0); return g; };
/** 놓을 자리 기준 좌표계 */
export function at(k, Z, { x, y, z, rot = 0 }) {
  const o = M(x, y, z, 0, rot), c = Math.cos(rot), s = Math.sin(rot);
  const L = {
    o, box: (x0, x1, y0, y1, z0, z1, p) => { Z.geo(box(x1 - x0, y1 - y0, z1 - z0), o.clone().multiply(M((x0 + x1) / 2, y0, (z0 + z1) / 2)), p); return L; },
    geo: (g, m, p) => { Z.geo(g, m ? o.clone().multiply(m) : o, p); return L; }, rbox: (w, h, d, lx, ly, lz, p, r) => L.geo(rb(w, h, d, r), M(lx, ly, lz), p),
    art: (cell, lx, ly, lz, ry, w, h, p = {}) => { Z.art(cell, 0, 0, 0, 0, w, h, { ...p, m: o.clone().multiply(M(lx, ly, lz, p.rx ?? 0, ry)) }); return L; },
    /** 충돌과 바닥 그늘 */
    solid(x0, x1, z0, z1, top, dark = 0.5, y0 = -0.4) { const q = [[x0, z0], [x1, z1]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]), X = [q[0][0], q[1][0]].sort((a, b) => a - b), W = [q[0][1], q[1][1]].sort((a, b) => a - b); if (top) k.S.block(...X, ...W, y + y0, y + top); if (dark) k.lm.shade(y, ...X, ...W, dark, 0.22); return L; },
  }; return L;
}
/** 옆에서 본 볼록 다각형([x, y]…)을 z0~z1 두께로 뽑는다. 계단 옆판과 에스컬레이터 난간에 쓴다 */
export function prism(Z, pts, z0, z1, o = {}) {
  let area = 0; pts.forEach(([a, b], i) => { const [c, d] = pts[(i + 1) % pts.length]; area += a * d - c * b; }); const P = area > 0 ? pts : [...pts].reverse(), g = [], n = [], u = [], put = (a, nn, uv) => { g.push(...a); n.push(...nn); u.push(...uv); };
  for (let i = 1; i < P.length - 1; i++) { for (const j of [0, i, i + 1]) put([P[j][0], P[j][1], z1], [0, 0, 1], P[j]); for (const j of [0, i + 1, i]) put([P[j][0], P[j][1], z0], [0, 0, -1], P[j]); }
  if (!o.thin) P.forEach(([a, b], i) => { const [c, d] = P[(i + 1) % P.length], l = Math.hypot(c - a, d - b) || 1, nn = [(d - b) / l, -(c - a) / l, 0], q = [[a, b, z1], [a, b, z0], [c, d, z0], [c, d, z1]], uv = [[0, z1], [0, z0], [l, z0], [l, z1]]; for (const j of [0, 1, 2, 0, 2, 3]) put(q[j], nn, uv[j]); });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(g, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); Z.geo(G, null, o); return Z;
}

export const vending = (k, Z, p) => { const c = [0xc21f28, 0x1a56a6, 0xe4e3dd][p.kind ?? 0], L = at(k, Z, p); L.box(-0.52, 0.52, 0.06, 1.86, -0.36, 0.36, { c, g: 0.5 }).box(-0.48, 0.48, 0, 0.06, -0.3, 0.3, { c: 0x222222 }).art(k.art.vend[p.kind ?? 0], 0, 0.96, 0.364, 0, 1.0, 1.78, { e: 0.85 }).solid(-0.52, 0.52, -0.36, 0.36, 1.9, 0.6); const q = V3(0, 1.1, 0.9).applyMatrix4(L.o); k.lm.spill(p.y, q.x, q.z, [0xffd8d0, 0xcfe4ff, 0xffffff][p.kind ?? 0], 0.38, 1.1); };
export const bin = (k, Z, p) => { const L = at(k, Z, p), C = [0x3a7bbf, 0xc9a23a, 0x5a5f66]; for (let i = 0; i < (p.n ?? 3); i++) { const x = (i - ((p.n ?? 3) - 1) / 2) * 0.46; L.rbox(0.43, 0.92, 0.42, x, 0, 0, { c: 0xcfd3d4, s: S.steel, g: 0.4 }).box(x - 0.2, x + 0.2, 0.7, 0.88, 0.205, 0.215, { c: C[i % 3] }); L.geo(cyl(0.075, 0.075, 0.012, 16), M(x, 0.79, 0.21, Math.PI / 2), { c: 0x111111 }); } L.solid(-0.23 * (p.n ?? 3), 0.23 * (p.n ?? 3), -0.21, 0.21, 0.95); };
export const bench = (k, Z, p) => { const L = at(k, Z, p), n = p.n ?? 4, w = n * 0.5; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.5; L.rbox(0.45, 0.05, 0.42, x, 0.41, 0, { c: p.c ?? 0x3f7fb5, g: 0.35 }, 0.02).geo(rb(0.45, 0.42, 0.04, 0.02), M(x, 0.47, -0.2, -0.16), { c: p.c ?? 0x3f7fb5, g: 0.35 }); } L.box(-w / 2, w / 2, 0.34, 0.4, -0.05, 0.05, { c: 0x6a7076, s: S.steel }); for (const s of [-1, 1]) L.box(s * w * 0.36 - 0.03, s * w * 0.36 + 0.03, 0, 0.36, -0.18, 0.18, { c: 0x6a7076, s: S.steel }); L.solid(-w / 2, w / 2, -0.24, 0.22, 0.6, 0.45); if (p.wall) L.solid(-w / 2, w / 2, -0.24 - p.wall, 0.22, 0.6, 0); /* 벽과의 틈에 끼지 않게 메운다 */ const yaw = p.rot ?? 0; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.5; k.world.addSeat({ x: p.x + Math.cos(yaw) * x, z: p.z - Math.sin(yaw) * x, y: p.y + 0.46, yaw }); } };
export const wetSign = (k, Z, p) => { const L = at(k, Z, p); for (const s of [1, -1]) L.art(k.art.wet, 0, 0.31, s * 0.09, s > 0 ? 0 : Math.PI, 0.34, 0.6, { rx: -0.22 }).geo(rb(0.35, 0.62, 0.015, 0.006), M(0, 0, s * 0.148, -0.22 * s), { c: 0xe9bd12 }); L.solid(-0.17, 0.17, -0.16, 0.16, 0.6, 0.35); };
export const extinguisher = (k, Z, p) => { const L = at(k, Z, p); L.box(-0.16, 0.16, 0.05, 0.75, -0.11, 0.11, { c: 0xc4211c, g: 0.4 }).box(-0.12, 0.12, 0.12, 0.62, 0.11, 0.115, { c: 0x39100e, g: 0.8 }).solid(-0.16, 0.16, -0.11, 0.11, 0.8, 0.3); };
export const plant = (k, Z, p) => { const L = at(k, Z, p), r = k.world.r; L.geo(cyl(0.17, 0.22, 0.42, 14), M(), { c: 0xe8e6df, g: 0.3 }); for (let i = 0; i < 16; i++) { const a = i * 2.4, t = 0.3 + r() * 0.5, h = 0.5 + r() * 0.6; L.geo(sph(1, 7, 5), M(Math.cos(a) * t * 0.35, 0.42 + h * 0.6, Math.sin(a) * t * 0.35, Math.sin(a) * t, 0, -Math.cos(a) * t, [0.035, 0.26, 0.08]), { c: r.pick([0x2f6b3a, 0x3f8248, 0x265a33]) }); } L.solid(-0.2, 0.2, -0.2, 0.2, 1, 0.45); };
/** 기둥을 감싼 디지털 광고. 네 면에서 그림이 돌아간다 */
export function adPillar(k, Z, { x, y, z, h = 2.9, w = 0.92, seed = 0, solid = true }) {
  const t = w / 2; Z.box(x - t, x + t, y, y + h, z - t, z + t, { c: 0x2a2d31, g: 0.6, f: 'xXzZ' }); [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([a, b], i) => Z.art(k.art.adTall, x + a * (t + 0.012), y + 1.42, z + b * (t + 0.012), Math.atan2(a, b), w * 0.9, w * 0.9 * 1.777, { s: S.ads, e: 1.05, seed: seed + i * 0.25 })); Z.box(x - t - 0.02, x + t + 0.02, y, y + 0.14, z - t - 0.02, z + t + 0.02, { c: 0x8c9196, s: S.steel });
  if (solid) k.S.block(x - t, x + t, z - t, z + t, y - 0.4, y + h); k.lm.shade(y, x - t, x + t, z - t, z + t, 0.6, 0.3); k.lm.spill(y, x, z, 0xbfd8ff, 0.42, 1.8);
}
export const poster = (k, Z, i, x, y, z, ry, o = {}) => { const h = o.h ?? 1.45, w = h * 0.708, c = Math.cos(ry), s = Math.sin(ry), e = o.lit ? 0.75 : 0.06; Z.geo(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.05), M(x, y, z, 0, ry), { c: o.lit ? 0x3a3d41 : 0xb9bec2, s: S.steel }); Z.art(k.art.posters[i % k.art.posters.length], x + s * 0.028, y, z + c * 0.028, ry, w, h, { e }); if (o.lit) k.lm.spill(o.floor ?? Y.hall, x + s * 0.7, z + c * 0.7, 0xfff2dc, 0.22, 1.1); };
/** 벽시계. 바늘은 매 프레임 돌린다 */
export function clock(k, Z, x, y, z, ry, r = 0.3, both = false) { for (const s of both ? [1, -1] : [1]) { const c = Math.cos(ry) * s, d = Math.sin(ry) * s, a = ry + (s > 0 ? 0 : Math.PI); Z.geo(new THREE.CylinderGeometry(r, r, 0.06, 28).rotateX(Math.PI / 2), M(x + d * 0.03, y, z + c * 0.03, 0, a), { c: 0x33363a }); const m = M(x + d * 0.064, y, z + c * 0.064, 0, a); Z.geo(new THREE.CircleGeometry(r * 0.94, 32), m, { c: 0xffffff, s: S.plain, e: 0.3 }); const g = new THREE.CircleGeometry(r * 0.93, 32), uv = g.attributes.uv, [u0, v0, u1, v1] = k.art.clock.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i)); Z.geo(g, m.clone().multiply(M(0, 0, 0.003)), { s: S.art, e: 0.45 }); k.clocks.push({ m: m.clone().multiply(M(0, 0, 0.008)), r }); } }

/** 계단과 에스컬레이터 한 벌 */
export function flight(k, Z, f, i, Zlow = Z) {
  const { lm, art } = k, { hole: h, dir, top } = f, bot = top - DROP, X = (u) => f.x + dir * u, street = i === 0, wall = street ? { c: 0xe9e6dc, s: S.tile } : { c: 0xe6e9e6, s: S.tile }, [s0, s1] = f.stair, low = street ? Y.hallTop : Y.platTop;
  // 디딤판과 챌면
  for (const [a, b] of [[0, 0], [6.6, 3]]) for (let n = 0; n < 18; n++) { const x0 = X(a + n * 0.3), x1 = X(a + (n + 1) * 0.3), y = top - b - (n + 1) / 6; Z.box(x0, x1, y - 0.17, y, s0, s1, { c: 0xcfccc2, s: S.granite, f: 'Y' + (dir > 0 ? 'X' : 'x') }); const e = X(a + n * 0.3 + 0.262); Z.box(Math.min(e, x1), Math.max(e, x1), y, y + 0.004, s0, s1, { c: n === 17 || n === 0 ? 0xe8b400 : 0x4a4a48, s: S.groove, f: 'Y', rot: 1 }); }
  Z.box(X(5.4), X(6.6), top - 3.2, top - 3, s0, s1, { c: 0xcfccc2, s: S.granite, f: 'Y' }); Z.box(X(5.7), X(6.0), top - 3, top - 2.994, s0 + 0.1, s1 - 0.1, { c: 0xe8b400, s: S.dots, f: 'Y' });
  for (const [u, y] of [[-0.42, top], [RUN + 0.12, bot]]) Z.box(X(u), X(u + 0.3), y, y + 0.006, s0 + 0.05, s1 - 0.05, { c: 0xe8b400, s: S.dots, f: 'Y' });
  // 계단 손잡이(두 줄)와 가운데 난간
  const rail = (z, y0, r = 0.022, c = 0xb9bec2) => { const p = [[-0.3, 0], [0, 0], [5.4, 3], [6.6, 3], [12, 6], [12.35, 6]].map(([u, d]) => V3(X(u), top - d + y0, z)); Z.geo(tube(p, r, 8), null, { c, g: 0.9 }); };
  for (const z of [s0 + 0.09, s1 - 0.2]) for (const y of [0.62, 0.84]) rail(z, y); if (s1 - s0 > 3) { for (const y of [0.62, 0.86]) rail((s0 + s1) / 2, y); for (let u = 0.2; u < 12; u += 1.6) Z.box(X(u) - 0.02, X(u) + 0.02, top - stairDrop(u) - 0.1, top - stairDrop(u) + 0.86, (s0 + s1) / 2 - 0.02, (s0 + s1) / 2 + 0.02, { c: 0xb9bec2, g: 0.8 }); k.S.block(h.x0, h.x1, (s0 + s1) / 2 - 0.03, (s0 + s1) / 2 + 0.03, bot - 0.5, top + 0.9); }
  // 옆벽: 위층 난간벽 + 층 사이 + 아래로 비스듬한 옆판
  for (const [z, o] of [[h.z0, -1], [h.z1, 1]]) {
    const a = z - 0.08, b = z + 0.08; Z.box(h.x0, h.x1, top, top + 1.02, a, b, wall); Z.box(h.x0, h.x1, top + 1.02, top + 1.08, a - 0.03, b + 0.03, { c: 0xaeb4b8, s: S.steel, g: 0.6 }); Zlow.box(h.x0, h.x1, low, top, a, b, wall);
    if (street) Zlow.box(h.x0, h.x1, bot, low, a, b, wall); else { Zlow.box(X(0), X(6.6), bot, low, a, b, wall); prism(Zlow, [[X(6.6), bot], [X(12), bot], [X(12), bot + 1.02], [X(6.6), top - 1.95]], a, b, wall); prism(Zlow, [[X(6.6), top - 1.95], [X(12), bot + 1.02], [X(12), bot + 1.08], [X(6.6), top - 1.89]], a - 0.03, b + 0.03, { c: 0xaeb4b8, s: S.steel }); }
    if (!street) { lm.shade(bot, h.x0, h.x1, z - 0.1, z + 0.1, 0.45, 0.4); lm.shade(top, h.x0, h.x1, a, b, 0.4, 0.3); } else lm.shade(top, h.x0, h.x1, a, b, 0.4, 0.3);
  }
  Z.box(X(RUN) - 0.08, X(RUN) + 0.08, low, top + 1.02, h.z0, h.z1, wall); Z.box(X(RUN) - 0.11, X(RUN) + 0.11, top + 1.02, top + 1.08, h.z0, h.z1, { c: 0xaeb4b8, s: S.steel }); // 구멍 맞은편 난간벽
  if (!street) Zlow.box(X(0) - 0.1, X(0) + 0.1, bot, top - 0.02, h.z0, h.z1, wall);
  // 에스컬레이터
  const line = (d, u0 = -0.6, u1 = 12.6) => [[u0, 0], [0.9, 0], [11.1, DROP], [u1, DROP]].map(([u, y]) => [X(u), top - y + d]), strip = (d0, d1, z0, z1, o, u0, u1) => { const a = line(d0, u0, u1), b = line(d1, u0, u1); for (let j = 0; j < 3; j++) prism(Z, [a[j], a[j + 1], b[j + 1], b[j]], z0, z1, o); };
  strip(-0.6, 0.2, s1 - 0.1, f.esc[0].z - 0.56, { c: 0xb4babd, s: S.steel }); strip(-0.6, 0.2, f.esc[1].z + 0.56, h.z1 - 0.06, { c: 0xb4babd, s: S.steel }); strip(-0.6, 0.2, f.esc[0].z + 0.56, f.esc[1].z - 0.56, { c: 0xb4babd, s: S.steel });
  for (const e of f.esc) {
    for (const s of [-1, 1]) {
      const z = e.z + s * 0.56; strip(-0.3, 0.14, z - 0.045, z + 0.045, { c: 0x8e9498, s: S.steel }); strip(0.14, 0.9, z - 0.008, z + 0.008, { c: 0xbcd6d6, glass: true, e: 0.16, thin: true }); strip(0.13, 0.17, z - 0.03, z + 0.03, { c: 0xe9fff2, e: 1.1 });
      const p = []; for (let a = 0; a <= 6; a++) p.push(V3(X(-0.6 - Math.sin((a / 6) * Math.PI) * 0.36), top + 0.2 + (1 - Math.cos((a / 6) * Math.PI)) * 0.36, z)); for (const [u, y] of [[0.9, 0], [1.3, 0.24], [10.7, 5.76], [11.1, 6]]) p.push(V3(X(u), top - y + 0.92, z)); for (let a = 6; a >= 0; a--) p.push(V3(X(12.6 + Math.sin((a / 6) * Math.PI) * 0.36), bot + 0.2 + (1 - Math.cos((a / 6) * Math.PI)) * 0.36, z)); Z.geo(tube(p, 0.04, 8), null, { c: 0x17181b, g: 0.35 });
      for (const [u, y] of [[-0.6, top], [12.6, bot]]) { Z.geo(new THREE.CylinderGeometry(0.36, 0.36, 0.016, 20).rotateX(Math.PI / 2), M(X(u), y + 0.55, z), { c: 0xbcd6d6, glass: true, e: 0.16 }); Z.box(X(u) - 0.36, X(u) + 0.36, y, y + 0.2, z - 0.05, z + 0.05, { c: 0x8e9498, s: S.steel }); }
    }
    for (const [u, y, v] of [[-0.95, top, 0.36], [11.64, bot, 12.95]]) { Z.box(X(u), X(v), y, y + 0.012, e.z - 0.52, e.z + 0.52, { c: 0xa5abae, s: S.groove, rot: 1 }); const q = u < 0 ? 0.3 : 11.64; Z.box(X(q), X(q + 0.06), y + 0.012, y + 0.016, e.z - 0.5, e.z + 0.5, { c: 0xe8b400, f: 'Y' }); }
    // 방향 표시등: 들어가는 쪽은 초록 화살표, 나오는 쪽은 빨강
    for (const [u, y, enter, ry] of [[-0.99, top, e.go > 0, -dir * Math.PI / 2], [12.99, bot, e.go < 0, dir * Math.PI / 2]]) Z.art(enter ? art.gateGo : art.gateNo, X(u), y + 0.55, e.z + 0.56, ry, 0.13, 0.13, { e: 1.6 });
    k.escalators.push({ f, e, X, top });
  }
  for (const [y, u] of [[top, -0.5], [bot, 12.5]]) for (const e of f.esc) lm.shade(y, Math.min(X(u - 0.4), X(u + 0.4)), Math.max(X(u - 0.4), X(u + 0.4)), e.z - 0.62, e.z + 0.62, 0.22, 0.25);
}

/** 움직이는 디딤판. 모든 에스컬레이터를 인스턴스 하나로 그리고, 올라탄 캐릭터를 실어 나른다 */
export function runEscalators(k) {
  const { world, look, escalators: list } = k, step = 0.4, n = Math.ceil(11.6 / step), Z = k.zone(); Z.box(-step / 2, step / 2, -0.25, 0, -0.5, 0.5, { c: 0x9da3a7, s: S.groove, rot: 1 }); for (const s of [-1, 1]) Z.box(-step / 2, step / 2, 0.001, 0.003, s * 0.47 - 0.025, s * 0.47 + 0.025, { c: 0xe8b400, f: 'Y' }); Z.box(-step / 2, -step / 2 + 0.03, 0.001, 0.003, -0.5, 0.5, { c: 0xe8b400, f: 'Y' });
  const mesh = new THREE.InstancedMesh(Z.geometry(), look.solid, n * list.length); mesh.frustumCulled = false; world.scene.add(mesh); const m = new THREE.Matrix4(), speed = 0.48;
  world.onUpdate(({ dt, time, player }) => {
    const t = (time * speed) % step; let i = 0;
    for (const { f, e, X, top } of list) {
      for (let j = 0; j < n; j++) { const u = 0.2 + j * step + (e.go > 0 ? t : step - t); mesh.setMatrixAt(i++, m.makeTranslation(X(u), top - escDrop(u), e.z)); }
      const p = player.pos, u = (p.x - f.x) * f.dir; if (player.grounded && u > 0.3 && u < 11.75 && Math.abs(p.z - e.z) < 0.62 && Math.abs(p.y - (top - escDrop(u))) < 0.4) p.x += f.dir * e.go * speed * dt;
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
}
/** 천장 줄등. xs 간격으로 막대등을 놓고 하나 걸러 하나는 막차 때 꺼지는 묶음(B)이 된다 */
export function tubes(k, Z, room, y, rows, { x0 = room.x0 + 0.6, x1 = room.x1 - 0.6, len = 2.4, gap = 0.35, i = 0.62, spread = 1.9, e = 2.1, w = 0.2, skip = () => false, floor, odd = 0 } = {}) {
  const n = Math.floor((x1 - x0 + gap) / (len + gap)), d = (x1 - x0 - n * len) / Math.max(1, n - 1); let c = odd;
  for (const z of rows) { for (let q = 0; q < n; q++) { const a = x0 + q * (len + d), b = a + len; if (skip(a, b, z)) continue; const B = (q + c) % 2; Z.box(a - 0.03, b + 0.03, y - 0.05, y, z - w / 2 - 0.03, z + w / 2 + 0.03, { c: 0xdadcd8, f: 'xXzZy' }); Z.box(a, b, y - 0.062, y - 0.05, z - w / 2, z + w / 2, { c: 0xffffff, s: B ? S.lightB : S.lightA, e, f: 'yxXzZ' }); k.lm.strip(floor, a, b, z - w / 2, z + w / 2, i, B, room, spread); if (!B && q % 4 === (c % 2 ? 1 : 2)) k.world.lights.push({ p: V3((a + b) / 2, y - 0.35, z), c: 0xfff6e6, i: 0.55, r: 0 }); } c++; }
}
