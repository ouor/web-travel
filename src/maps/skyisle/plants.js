import * as THREE from 'three';
import { M, V3, clamp, lerp, noise, rng, ss } from '../../lib/util.js';
import { KEEP, Mesher, mixc, mul, patch } from './gfx.js';
import { EAST, GH, GS, GW, GX, GZ, ISLETS, LOOK, MAIN, TREE, free, gy, heightGrid, roadDist, slope, streamAt } from './layout.js';

/** 굽이치며 뻗는 가지의 점들 */
export function grow(r, p, d, len, n, bend, up) { const pts = [p.clone()], q = p.clone(), dir = d.clone(); for (let i = 0; i < n; i++) { dir.add(V3(r.range(-bend, bend), r.range(-bend, bend) * 0.6 + up, r.range(-bend, bend))).normalize(); q.addScaledVector(dir, len / n); pts.push(q.clone()); } return pts; }
export const taper = (a, b, n, k = 1) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, Math.pow(i / n, k)));

/** 잎 덩어리 하나. 겉은 잎 카드, 속은 어두운 알맹이. pal: [그늘, 가운데, 볕] */
export function clump(L, core, r, c, R, crown, n, size, pal, { sq = 0.78, low = -0.9, core: K = 0.6, seg = 9 } = {}) {
  const sn = (x, y, z) => { let ax = (x - c.x) / R, ay = (y - c.y) / (R * sq), az = (z - c.z) / R; const l = Math.hypot(ax, ay, az) || 1, bx = x - crown.x, by = (y - crown.y) * 1.15, bz = z - crown.z, m = Math.hypot(bx, by, bz) || 1; ax = (ax / l) * 0.66 + (bx / m) * 0.34; ay = (ay / l) * 0.66 + (by / m) * 0.34 + 0.06; az = (az / l) * 0.66 + (bz / m) * 0.34; const q = Math.hypot(ax, ay, az) || 1; return [ax / q, ay / q, az / q]; };
  for (let i = 0; i < n; i++) {
    const u = lerp(low, 1, Math.pow(r(), 0.85)), a = r() * 6.283, h = Math.sqrt(1 - u * u), d = V3(Math.cos(a) * h, u, Math.sin(a) * h), q = r.range(0.74, 1.03) * (1 + 0.16 * (noise(d.x * 2.2 + c.x, d.z * 2.2 + c.z + d.y * 1.7) - 0.5) * 2), p = V3(c.x + d.x * R * q, c.y + d.y * R * sq * q, c.z + d.z * R * q);
    const cy = clamp((p.y - crown.y) / (crown.h || 6) * 0.5 + 0.5), t = clamp(0.5 + u * 0.42 + (q - 0.9) * 1.3 + r.range(-0.16, 0.16)) * lerp(0.62, 1, cy), col = t < 0.5 ? mixc(pal[0], pal[1], t * 2) : mixc(pal[1], pal[2], t * 2 - 1), v = V3(d.x + r.range(-0.55, 0.55), d.y * 0.7 + 0.25 + r.range(-0.5, 0.5), d.z + r.range(-0.55, 0.55));
    L.card(p, v, V3(r.range(-1, 1), r.range(-0.6, 0.6), r.range(-1, 1)), size * r.range(0.75, 1.2), sn, mul(col, r.range(0.92, 1.08)));
  }
  if (core) { const o = core.count; core.rings(seg, seg - 3, (i, j) => { const a = (i / seg) * 6.283, b = (j / (seg - 3)) * Math.PI; const q = R * K * (0.5 + 0.36 * noise(Math.cos(a) * 2.6 + c.x * 3, b * 2.4 + Math.sin(a) * 2.6 + c.z)); return [c.x + Math.cos(a) * Math.sin(b) * q, c.y + Math.cos(b) * q * sq, c.z + Math.sin(a) * Math.sin(b) * q]; }, { flip: false, col: (i, j) => mul(mixc(pal[0], pal[1], 0.12 + 0.3 * noise(i * 1.7 + c.x, j * 1.3)), 0.85) }); }
}
export const GREEN = [[0.035, 0.135, 0.085], [0.12, 0.31, 0.075], [0.37, 0.50, 0.11]], FRESH = [[0.055, 0.165, 0.07], [0.2, 0.38, 0.08], [0.50, 0.58, 0.14]], TEAL = [[0.025, 0.11, 0.095], [0.07, 0.24, 0.13], [0.22, 0.40, 0.16]], PINK = [[0.32, 0.12, 0.19], [0.66, 0.32, 0.36], [0.86, 0.62, 0.58]], CREAM = [[0.36, 0.28, 0.24], [0.68, 0.58, 0.44], [0.86, 0.80, 0.66]];

/** 둥근 수관의 나무. o: H 키, R 밑동, crown 수관 반지름, n 덩어리 수, cards 덩어리마다 잎 수 */
function roundTree(seed, { H = 7, R = 0.2, crown = 2.6, n = 9, cards = 60, size = 1.0, pal = GREEN, slim = 1, base = 0.42, lean = 0.1 }) {
  const r = rng(seed), T = new Mesher(), L = new Mesher(), K = new Mesher(), T2 = new Mesher(), L2 = new Mesher(), K2 = new Mesher(), bark = (i, j, p) => { const k = lerp(0.78, 1.1, clamp(p[1] / (H * 0.6))); return [0.36 * k, 0.265 * k, 0.215 * k]; };
  const sp = grow(r, V3(0, -0.4, 0), V3(r.range(-lean, lean), 1, r.range(-lean, lean)).normalize(), H * 0.78, 8, 0.1, 0.04), rr = taper(R, R * 0.3, 8, 0.8); T.tube(sp, (j, a) => rr[j] * (1 + (j < 2 ? (0.75 - j * 0.45) * (0.4 + 0.6 * Math.abs(Math.cos(a * 2.5 + seed))) : 0)), 9, { col: bark }); T2.tube([sp[0], sp[4], sp[8]], [R * 1.3, R * 0.8, R * 0.3], 5, { col: bark });
  const top = sp[8], cc = V3(top.x, lerp(H * base, H, 0.55), top.z), C = { x: cc.x, y: cc.y - crown * 0.25, z: cc.z, h: H * (1 - base) * 0.6 }, spots = [];
  for (let i = 0; i < n; i++) { const q = i / (n - 1), y = lerp(base + 0.1, 0.92, q ** 0.9), a = i * 2.4 + r.range(-0.3, 0.3), w = crown * Math.sqrt(Math.max(0.05, 1 - ((y - 0.62) / 0.46) ** 2)) * 0.62 * slim, k = i === n - 1 ? 0 : 1; spots.push([V3(cc.x + Math.cos(a) * w * k, H * y, cc.z + Math.sin(a) * w * k), crown * lerp(0.56, 0.44, q) * r.range(0.88, 1.12) * lerp(1, 0.86, 1 - slim)]); }
  for (const [c, q] of spots) { clump(L, K, r, c, q, C, cards, size, pal); clump(L2, K2, r, c, q * 1.04, C, 12, size * 2.1, pal, { core: 0.7, seg: 7 }); const s = sp[clamp(Math.round((c.y / H) * 8 - 1.6), 2, 6)]; T.tube([s, s.clone().lerp(c, 0.5).add(V3(0, -0.15, 0)), c], [R * 0.42, R * 0.26, R * 0.08], 5, { col: bark }); }
  return { near: [T, K, L], far: [T2, K2, L2], H };
}
/** 땅에 붙은 덤불. 둥근 덩어리 여럿이 서로 파고든다 */
function shrub(seed, pal, W = 1) {
  const r = rng(seed), g = () => new Mesher(), T = g(), K = g(), L = g(), T2 = g(), K2 = g(), L2 = g(), C = { x: 0, y: -0.1, z: 0, h: 1 }; for (const m of [T, T2]) m.tube([V3(0, -0.2, 0), V3(0, 0.3, 0)], 0.05, 4, { col: () => [0.3, 0.22, 0.18] });
  for (let i = 0; i < 8; i++) { const a = i * 2.4, d = i ? 0.62 * W * Math.sqrt(i / 8) : 0, R = lerp(0.62, 0.4, i / 8) * r.range(0.9, 1.1), c = V3(Math.cos(a) * d, R * lerp(0.75, 0.42, i / 8), Math.sin(a) * d); clump(L, K, r, c, R, C, 62, 0.42, pal, { core: 0.72, low: -0.35 }); clump(L2, K2, r, c, R, C, 13, 0.75, pal, { core: 0.76, low: -0.1, seg: 6 }); } return { near: [T, K, L], far: [T2, K2, L2] };
}
/** 키 크고 갸름한 나무 */
const spire = (seed, pal) => roundTree(seed, { H: 11, R: 0.2, crown: 1.55, n: 13, cards: 46, size: 0.85, pal, slim: 0.42, base: 0.12, lean: 0.03 });

/** 많은 인스턴스를 거리에 따라 자세한 모양과 간단한 모양으로 나눠 그린다 */
export class Herd {
  constructor(world) { this.world = world; this.types = []; this.dirs = [V3(), V3()]; }
  type(lods, { radius = 1, shadow = 40 } = {}) { const t = { lods, radius, shadow, items: [] }; this.types.push(t); return t; }
  put(t, m, color = [1, 1, 1], s = 1) { t.items.push({ m, c: color, x: m.elements[12], y: m.elements[13], z: m.elements[14], r: t.radius * s }); }
  build() { for (const t of this.types) { if (!t.items.length) { t.lods = []; continue; } for (const l of t.lods) l.meshes = l.parts.map(([g, m, cast = true, tint = true]) => { const im = new THREE.InstancedMesh(g, m, t.items.length); im.tint = tint; im.setColorAt(0, new THREE.Color(1, 1, 1)); im.instanceColor.array.fill(1); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.frustumCulled = false; im.castShadow = cast; im.receiveShadow = true; this.world.scene.add(im); return im; }); } }
  update(cam, focus) {
    const f = cam.getWorldDirection(V3()), e = cam.matrixWorld.elements, rx = V3(e[0], e[1], e[2]), hw = Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) + 0.04, [A, B] = this.dirs, P = cam.position; A.copy(rx).multiplyScalar(Math.cos(hw)).addScaledVector(f, Math.sin(hw)); B.copy(rx).multiplyScalar(-Math.cos(hw)).addScaledVector(f, Math.sin(hw));
    for (const t of this.types) {
      const L = t.lods, last = L.at(-1); if (!last) continue; for (const l of L) l.n = 0;
      for (const it of t.items) { const x = it.x - P.x, y = it.y - P.y, z = it.z - P.z, d = Math.hypot(x, y, z); if (d > last.max) continue; const seen = x * A.x + y * A.y + z * A.z > -it.r && x * B.x + y * B.y + z * B.z > -it.r; if (!seen && Math.hypot(it.x - focus.x, it.z - focus.z) > t.shadow) continue; let k = 0; while (k < L.length - 1 && d > L[k].max) k++; const l = L[k], n = l.n++; for (const m of l.meshes) { m.instanceMatrix.array.set(it.m.elements, n * 16); if (m.tint) m.instanceColor.array.set(it.c, n * 3); } }
      for (const l of L) for (const m of l.meshes) { m.count = l.n; m.visible = l.n > 0; if (!l.n) continue; for (const [a, s] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { if (a === m.instanceColor && !m.tint) continue; a.clearUpdateRanges(); a.addUpdateRange(0, l.n * s); a.needsUpdate = true; } }
    }
  }
}

/** 섬 한가운데의 아주 오래된 나무 */
export function greatTree(world, mats) {
  const r = rng(2024), X = TREE.x, Z = TREE.z, y0 = gy(X, Z), T = new Mesher(), L = new Mesher(), K = new Mesher(), F = new Mesher(), F2 = new Mesher(), face = Math.atan2(13.5, -7), H1 = 21; // face: 속 빈 구멍이 보는 쪽(샘)
  const spine = (y) => V3(X + 1.5 * Math.sin(y * 0.085) + y * 0.035, y0 + y, Z - 1.1 * Math.sin(y * 0.11 + 0.6) + 0.62), rad = (y, a) => { const t = clamp(y / H1), b = lerp(3.5, 2.35, t ** 0.7) * (1 + 0.95 * Math.exp(-Math.max(0, y + 0.3) / 1.7) * (0.35 + 0.65 * Math.abs(Math.cos(a * 4.5 + 0.7)) ** 1.4)); return b * (1 + 0.085 * Math.sin(a * 5 + y * 0.34) + 0.05 * Math.sin(a * 9 - y * 0.5) + 0.035 * Math.sin(a * 17 + y * 0.8)); };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), HOLE = { w: 1.25, h: 3.1 }, col = (i, j, p) => { const n = noise(p[0] * 0.9 + p[2] * 0.7, p[1] * 0.22), k = 0.78 + 0.5 * n; return [0.34 * k, 0.255 * k, 0.205 * k]; };
  const NS = 132, ys = [-1.4, -0.7, -0.2, 0.05, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8, 2.1, 2.35, 2.6, 2.75, 2.9, 3.05, 3.2, 3.35, 3.5, 3.75, 4.3, 5.2, 6.4, 8, 10, 12, 14, 16, 18, 20, H1];
  T.rings(NS, ys.length - 1, (i, j) => { const y = ys[j], a0 = (i / NS) * 6.283185, d0 = wrap(a0 - face), dd = Math.abs(d0) < 1 ? Math.sign(d0) * Math.pow(Math.abs(d0), 1.35) : d0, a = face + dd, R = rad(y, a), c = spine(y); let q = R; const lat = Math.abs(Math.sin(dd)) * R, e = Math.hypot(lat / HOLE.w, Math.max(0, y) / HOLE.h); if (Math.cos(dd) > 0 && e < 1.25) q = lerp(R * (1 + 0.05 * ss(1.25, 1.05, e)), 1.0, 1 - ss(0.7, 1.02, e)); return [c.x + Math.cos(a) * q, c.y, c.z + Math.sin(a) * q]; }, { flip: true, uv: (i, j) => [(i / NS) * 9, ys[j]], col: (i, j, p) => { const c = col(i, j, p), d = Math.hypot(p[0] - spine(ys[j]).x, p[2] - spine(ys[j]).z), k = d < 2.6 && ys[j] < 3.2 ? 0.5 : 1; return mul(c, k); } });
  // 뿌리: 땅을 타고 퍼지며 굽이친다. 두 가닥은 샘 위로 다리를 놓는다
  const roots = []; for (let i = 0; i < 13; i++) { const a = (i / 13) * 6.283 + r.range(-0.12, 0.12) + 0.2, off = Math.abs(wrap(a - face)); if (off < 0.66) continue; const n = 11, len = r.range(8.5, 15) * (off < 0.8 ? 0.92 : 1), bend = r.range(-0.5, 0.5), pts = [], w0 = r.range(0.72, 1.15); for (let k = 0; k <= n; k++) { const t = k / n, d = lerp(2.6, len, t), an = a + bend * t * t + 0.16 * Math.sin(t * 7 + i), x = X + Math.cos(an) * d, z = Z + 0.6 + Math.sin(an) * d, g = gy(x, z); pts.push(V3(x, Math.max(g, g) + lerp(2.1, -0.28, ss(0, 0.52, t)) * (1 - t * 0.3) + 0.24 * Math.sin(t * 9 + i * 2) * (1 - t), z)); } roots.push(pts); T.tube(pts, (j, an) => w0 * lerp(1, 0.14, (j / n) ** 0.8) * (1 + 0.14 * Math.sin(an * 3 + j)), 10, { col }); for (let k = 1; k < n - 3; k++) if (pts[k].y - gy(pts[k].x, pts[k].z) > -0.1) world.addCyl(pts[k].x, pts[k].z, w0 * lerp(0.9, 0.3, k / n), pts[k].y + w0 * lerp(0.9, 0.3, k / n) * 0.7); }
  // 큰 가지와 수관
  const crown = { x: X + 2.4, y: y0 + 33, z: Z - 1, h: 20 }, pal = [[0.03, 0.13, 0.085], [0.115, 0.32, 0.08], [0.44, 0.57, 0.13]], spots = [], limb = (a, el, len, R0, from, n = 8) => { const c = spine(from), p = grow(r, c, V3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), len, n, 0.17, 0.035); T.tube(p, taper(R0, R0 * 0.22, n, 0.8), 9, { col }); return p; };
  for (let i = 0; i < 9; i++) { const a = i * 0.698 * 2 + r.range(-0.2, 0.2), low = i % 3 === 0, el = low ? 0.28 : r.range(0.5, 0.85), len = low ? 30 : r.range(23, 28), p = limb(a, el, len, low ? 1.15 : 1.35, lerp(13, H1 - 0.5, i / 8), 9); spots.push([p[9], 7.2], [p[7], 7], [p[5].clone().add(V3(0, 2.6, 0)), 6]); for (const s of [-1, 1]) { const b = a + s * r.range(0.6, 1), d = V3(Math.cos(b) * 0.85, r.range(0.12, 0.5), Math.sin(b) * 0.85).normalize(), q = grow(r, p[4], d, r.range(9, 13), 5, 0.2, 0.04); T.tube(q, taper(0.55, 0.12, 5), 7, { col }); spots.push([q[5], r.range(5.4, 6.8)], [q[3], 4.8]); } }
  for (let i = 0; i < 16; i++) { const a = i * 2.4, w = 13.5 * Math.sqrt(i / 16), p = V3(crown.x + Math.cos(a) * w, y0 + 48.5 - w * w * 0.045 + r.range(-1.4, 1.4), crown.z + Math.sin(a) * w); spots.push([p, r.range(5.4, 6.8)]); if (i % 2 === 0) T.tube([spine(H1 - 1), spine(H1 - 1).lerp(p, 0.5).add(V3(0, -1, 0)), p], [1.3, 0.6, 0.15], 7, { col }); }
  spots.forEach(([c, R], i) => { clump(L, K, r, c, R, crown, 270, 2.5, pal, { sq: 0.7, low: -0.95, core: 0.62 }); // 볕 드는 겉쪽에 금빛 꽃
    const out = clamp(Math.hypot(c.x - crown.x, (c.y - crown.y) * 1.2, c.z - crown.z) / 22), n = Math.round(58 * out * (i % 2 ? 1 : 0.5)); for (let k = 0; k < n; k++) { const u = r.range(-0.4, 0.85), a = r() * 6.283, h = Math.sqrt(1 - u * u), d = V3(Math.cos(a) * h, u, Math.sin(a) * h), p = V3(c.x + d.x * R * 1.03, c.y + d.y * R * 0.73, c.z + d.z * R * 1.03), q = r.range(0.78, 1); F.card(p, d.clone().add(V3(r.range(-0.4, 0.4), 0.2, r.range(-0.4, 0.4))), V3(r.range(-1, 1), 1, r.range(-1, 1)), r.range(0.9, 1.7), () => [d.x, d.y, d.z], [0.95 * q, 0.80 * q, 0.44 * q]); } });
  // 가지에서 늘어진 덩굴꽃
  for (let i = 0; i < 46; i++) { const [c, R] = r.pick(spots.slice(0, 60)), a = r() * 6.283, q = R * r.range(0.2, 0.8), p = V3(c.x + Math.cos(a) * q, c.y - R * 0.5, c.z + Math.sin(a) * q), len = r.range(2.5, 7.5); if (p.y - len < y0 + 7) continue; F2.tube([p, p.clone().add(V3(r.range(-0.2, 0.2), -len / 2, r.range(-0.2, 0.2))), p.clone().add(V3(r.range(-0.3, 0.3), -len, r.range(-0.3, 0.3)))], [0.03, 0.022, 0.008], 3, { col: () => [0.1, 0.2, 0.08] }); for (let k = 0; k < len * 2.6; k++) { const t = k / (len * 2.6), w = V3(p.x, p.y - len * t, p.z), s = lerp(0.62, 0.26, t); F.card(w, V3(r.range(-1, 1), 0.2, r.range(-1, 1)), V3(0, 1, 0), s * 1.5, () => [0, 0.6, 0.8], mul([0.92, 0.77, 0.46], r.range(0.8, 1))); } }
  T.mesh(world.scene, mats.bark); K.mesh(world.scene, mats.inside, { cast: true }); const lm = L.mesh(world.scene, mats.leaf); lm.castShadow = false; F.mesh(world.scene, mats.bloom, { cast: false }); F2.mesh(world.scene, mats.solid, { cast: false });
  // 줄기 충돌: 구멍 안쪽은 비워 둔다
  const cx = X + 0.1, cz = Z + 0.9, hole = (p, R) => { const dx = p.x - cx, dz = p.z - cz, f = dx * Math.cos(face) + dz * Math.sin(face), l = -dx * Math.sin(face) + dz * Math.cos(face); return f > 0.9 && Math.abs(l) < HOLE.w + 0.3 ? [f, l, R] : null; };
  const shape = { top: y0 + H1, bottom: -1e9, inside: (x, z, pad) => { const d = Math.hypot(x - cx, z - cz); return d < 3.9 + pad && !(hole({ x, z }, 0) && true); }, push(p, R) { const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz) || 1e-4; if (d > 4.7 + R) return; const h = hole(p); if (h) { const f = Math.max(h[0], 1.35 + R), l = clamp(h[1], -(HOLE.w - 0.12 - R), HOLE.w - 0.12 - R); if (d < 4.7) { p.x = cx + f * Math.cos(face) - l * Math.sin(face); p.z = cz + f * Math.sin(face) + l * Math.cos(face); } return; } const q = 4.1 + R; if (d < q) { p.x = cx + (dx / d) * q; p.z = cz + (dz / d) * q; } } }; world.register(shape, cx, cz, 6);
  return { spots, crown, face, y0, hollow: V3(cx + Math.cos(face) * 1.9, y0, cz + Math.sin(face) * 1.9), shade: spots.map(([c, R]) => [c.x, c.z, c.y, R * 0.92, 0.55]) };
}

/** 카메라를 따라다니며 다시 놓이는 풀. 자리는 타일 안에서 정해져 있어 흔들리지 않고, 높이와 색은 땅의 텍스처를 읽는다 */
function grassMat(uni, S, far, kind) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), flower = kind === 'flower';
  return patch(m, uni, `grass-${kind}`, { more: { uS: { value: S }, uFarR: { value: far }, uCam: uni.uCam, uFwd: uni.uFwd }, norm: KEEP, vpre: `attribute vec4 aO;uniform float uS,uFarR;uniform vec3 uCam;uniform vec2 uFwd;varying float vK;vec3 gP;float gS;vec3 gC;`, pre: 'varying float vK;',
    nvert: `
{vec2 c=uCam.xz+uFwd*uFarR*.62,p=aO.xy*uS;p+=uS*floor((c-p)/uS+.5);vec2 u=mapUv(p);float d=distance(p,uCam.xz);float hy=landH(p);gS=0.;gP=vec3(p.x,hy,p.y);gC=vec3(0.);
 if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.&&hy>-50.){vec4 s=texture2D(uSplat,u);float hx=landH(p+vec2(.5,0.)),hz=landH(p+vec2(0.,.5));if(hx>-50.&&hz>-50.){objectNormal=normalize(vec3((hy-hx)*2.,1.,(hy-hz)*2.));float field;gC=meadow(p,field);
 float keep=(1.-smoothstep(.2,.36,s.r+(aO.z-.5)*.18))*(1.-smoothstep(.25,.5,s.b))*(1.-smoothstep(uFarR*.72,uFarR,d+aO.w*uFarR*.12));keep*=smoothstep(.55,.75,objectNormal.y);
 ${flower ? 'float f=smoothstep(.12+aO.w*.75,.3+aO.w*.75,field*(1.-s.a));gS=keep*f*(.75+.5*aO.z);' : 'gS=keep*(.62+.7*aO.z)*(.75+.5*texture2D(uBrush,p*.03).b)*(1.-.2*s.a);'}gC*=1.-.35*s.a;gS*=smoothstep(.45,1.3,distance(cameraPosition,gP+vec3(0.,.25,0.)));}}}`,
    vert: `
{float a=aO.w*6.283,cs=cos(a),sn=sin(a);vec3 q=position*vec3(gS,gS,gS);q.xz=mat2(cs,-sn,sn,cs)*q.xz;float h=position.y,g=gust(gP.xz),k=h*h*${flower ? '.35' : '.95'}*gS;vec2 w=vec2(.92,.38)*(g*.62+.1)+vec2(sin(uTime*2.1+gP.x*1.3+gP.z*.7),cos(uTime*1.7+gP.z*1.1))*(.05+.1*g);q.xz+=w*k;q.y-=dot(w,w)*k*.4;
 vec3 toP=gP+q-uPl;float pd=length(toP.xz);if(abs(toP.y)<1.2){float pu=(1.-smoothstep(.12,.62,pd))*h;q.xz+=normalize(toP.xz+1e-4)*pu*.34;q.y-=pu*.12;}
 transformed=gP+q-vec3(0.,.02,0.);vK=h;
 ${flower ? 'vec3 pick;float hu=texture2D(uBrush,gP.xz*.009+.7).b+(aO.z-.5)*.46;pick=hu<.4?vec3(.88,.84,.70):hu<.52?vec3(.88,.62,.16):hu<.64?vec3(.80,.24,.17):hu<.8?vec3(.34,.40,.80):vec3(.80,.50,.60);vColor.rgb=color.b<.5?mix(gC,vec3(.12,.26,.08),.4)*color.r:color.g<.5?vec3(.80,.50,.10)*color.r:pick*mix(vec3(.62,.52,.66),vec3(1.),smoothstep(.64,.98,color.r))*max(color.r,.86);' : 'vColor.rgb=mix(gC*.74,gC*vec3(1.5,1.36,1.1)+vec3(.025,.027,0.),h*h*.6+h*.4)*(1.+g*h*.42);'}}`,
    frag: 'gBr=(vK-.5)*.12;', extra: 'reflectedLight.directDiffuse+=directLight.color*pow(saturate(dot(-geometryViewDir,directLight.direction)),3.)*vK*.55*BRDF_Lambert(material.diffuseColor);' });
}
/** 풀과 꽃의 자리. 화면에 드는 포기만 골라 그린다. 셰이더와 같은 식으로 자리를 옮기므로 두 식을 함께 고쳐야 한다. geos: [그림, 여기까지의 거리] */
class Carpet {
  constructor(world, uni, kind, S, far, n, seed, geos) {
    const r = rng(seed), mat = world.own(grassMat(uni, S, far, kind)); Object.assign(this, { S, far, n, a: Float32Array.from({ length: n * 4 }, () => r()), splat: uni.uSplat.value.image.data });
    this.lods = geos.map(([geo, max]) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aO', at); g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; world.scene.add(m); return { g, at, max, k: 0 }; });
  }
  pick(P, f, A, B) {
    const { S, far, a, n, lods, splat } = this, cx = P.x + f.x * far * 0.62, cz = P.z + f.z * far * 0.62; for (const l of lods) l.k = 0;
    for (let i = 0; i < n * 4; i += 4) {
      let x = a[i] * S, z = a[i + 1] * S; x += S * Math.floor((cx - x) / S + 0.5); z += S * Math.floor((cz - z) / S + 0.5); const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz); if (d > far + 1) continue;
      const gi = Math.round((x - GX) / GS), gj = Math.round((z - GZ) / GS); if (gi < 0 || gj < 0 || gi >= GW || gj >= GH) continue; const c = gj * GW + gi, h = heightGrid[c]; if (h < -900 || splat[c * 4] > 150 || splat[c * 4 + 2] > 190) continue;
      const dy = h - P.y; if (dx * A.x + dy * A.y + dz * A.z < -1.2 || dx * B.x + dy * B.y + dz * B.z < -1.2) continue;
      let l = lods[0]; for (let k = 1; k < lods.length && d > l.max; k++) l = lods[k]; const o = l.k++ * 4, t = l.at.array; t[o] = a[i]; t[o + 1] = a[i + 1]; t[o + 2] = a[i + 2]; t[o + 3] = a[i + 3];
    }
    for (const l of lods) { l.g.instanceCount = l.k; l.at.clearUpdateRanges(); l.at.addUpdateRange(0, l.k * 4); l.at.needsUpdate = true; }
  }
}
/** 풀잎 한 포기: 넓고 끝이 뾰족한 잎 몇 장 */
function tuft(seed, n, [h0, h1], w, spread, lean) { const r = rng(seed), m = new Mesher(); for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * spread, x = Math.cos(a) * d, z = Math.sin(a) * d, H = r.range(h0, h1), f = r() * 6.283, L = lean * r.range(0.3, 1.2) * H, fx = Math.cos(f), fz = Math.sin(f), o = m.count, k = [[0, 0.7], [0.5, 1], [1, 0]]; for (const [t, ww] of k) for (const s of ww ? [-1, 1] : [0]) m.vert([x + fx * L * t * t - fz * s * w * ww, H * t * (1 - 0.12 * t), z + fz * L * t * t + fx * s * w * ww], [0, 1, 0], 0, t, [1, 1, 0]); m.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); } return m.geometry(); }
/** 꽃 다섯 송이. 가까운 것은 둥근 꽃잎과 꽃술과 잎이 있고, 먼 것은 같은 자리의 납작한 꽃이다. col: [밝기, 꽃술 0 / 꽃잎 1, 줄기 0 / 꽃 1] */
function bloomGeo(seed, fine) {
  const r = rng(seed), m = new Mesher(), UP = [0, 1, 0];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.7 + r(), d = r.range(0.05, 0.22), x = Math.cos(a) * d, z = Math.sin(a) * d, H = r.range(0.24, 0.46), tx = r.range(-0.05, 0.05), tz = r.range(-0.05, 0.05), R = r.range(0.036, 0.054), n = 5 + (i % 2), turn = r() * 6.283, X = x + tx, Z = z + tz, v = (px, py, pz, c, t = 0) => m.vert([px, py, pz], UP, 0, t, c), S = [0.8, 1, 0];
    const o = v(x - 0.007, 0, z, S), mid = v(x + tx * 0.4 - 0.006, H * 0.55, z + tz * 0.4, S, 0.4); v(x + 0.007, 0, z, S); v(x + tx * 0.4 + 0.006, H * 0.55, z + tz * 0.4, S, 0.4); const top = v(X, H, Z, S, 1); m.i.push(o, o + 2, mid, mid, o + 2, mid + 2, mid, mid + 2, top);
    const c = v(X, H + 0.004, Z, [0.72, 1, 1]);
    if (!fine) { for (let k = 0; k < n; k++) { const b = turn + (k / n) * 6.283, p = v(X + Math.cos(b - 0.4) * R, H + 0.012, Z + Math.sin(b - 0.4) * R, [1, 1, 1]); v(X + Math.cos(b + 0.4) * R, H + 0.012, Z + Math.sin(b + 0.4) * R, [1, 1, 1]); m.i.push(c, p + 1, p); } continue; }
    for (let k = 0; k < n; k++) { // 꽃잎: 밑이 좁고 끝이 둥글며 살짝 오목하다
      const b = turn + (k / n) * 6.283 + r.range(-0.06, 0.06), cs = Math.cos(b), sn = Math.sin(b), w = R * (n > 5 ? 0.44 : 0.54), p = (l, s, y, q) => v(X + cs * l * R - sn * s * w, H + y * R, Z + sn * l * R + cs * s * w, [q, 1, 1]), B = p(0.14, 0, 0.06, 0.66), ring = [p(0.52, -0.8, 0.26, 0.86), p(0.86, -0.86, 0.36, 0.97), p(1.08, -0.42, 0.33, 1.06), p(1.12, 0.12, 0.3, 1.08), p(1.05, 0.55, 0.34, 1.05), p(0.82, 0.9, 0.37, 0.96), p(0.5, 0.78, 0.26, 0.85)];
      for (let j = 0; j < 6; j++) m.i.push(B, ring[j + 1], ring[j]);
    }
    const y = v(X, H + R * 0.34, Z, [1.15, 0, 1]), q = []; for (let k = 0; k < 6; k++) q.push(v(X + Math.cos(k * 1.047) * R * 0.27, H + R * 0.1, Z + Math.sin(k * 1.047) * R * 0.27, [0.72, 0, 1])); for (let k = 0; k < 6; k++) m.i.push(y, q[(k + 1) % 6], q[k]);
    const g = r() * 6.283, L = v(x, H * 0.16, z, [0.8, 1, 0]), l2 = v(x + Math.cos(g) * 0.05 - Math.sin(g) * 0.016, H * 0.4, z + Math.sin(g) * 0.05 + Math.cos(g) * 0.016, [1.1, 1, 0]); v(x + Math.cos(g) * 0.05 + Math.sin(g) * 0.016, H * 0.38, z + Math.sin(g) * 0.05 - Math.cos(g) * 0.016, [1.1, 1, 0]); v(x + Math.cos(g) * 0.105, H * 0.45, z + Math.sin(g) * 0.105, [1.2, 1, 0]); m.i.push(L, l2, l2 + 1, l2, l2 + 2, l2 + 1);
  }
  return m.geometry();
}

export function buildPlants(world, uni, mats, tree, FAR) {
  const r = rng(77), herd = new Herd(world), { scene } = world, type = (t, rad, leaf = mats.leaf, near = 48, far = 1100) => { const g = [...t.near, ...t.far].map((m) => m.geometry()); return herd.type([{ parts: [[g[0], mats.bark, true, false], [g[1], mats.inside, true, true], [g[2], leaf]], max: near }, { parts: [[g[3], mats.bark, false, false], [g[4], mats.inside, false, true], [g[5], leaf, false]], max: far }], { radius: rad, shadow: 34 }); };
  const T = { round: [1, 2, 3].map((s) => type(roundTree(s, { H: [7.2, 8.6, 6][s - 1], R: [0.2, 0.26, 0.17][s - 1], crown: [2.7, 3.3, 2.4][s - 1], n: [10, 12, 8][s - 1], cards: 62, size: 1.05, pal: [GREEN, FRESH, GREEN][s - 1] }), 7)), pink: [type(roundTree(11, { H: 5.8, R: 0.17, crown: 2.5, n: 9, cards: 60, size: 0.95, pal: PINK, lean: 0.22 }), 6, mats.blossom)], spire: [type(spire(21, TEAL), 8, mats.fine)], bush: [type(shrub(31, GREEN), 2, mats.fine, 34, 260), type(shrub(32, FRESH, 1.25), 2, mats.fine, 34, 260)] };
  const used = [], shade = [], put = (list, x, z, s, y = gy(x, z), hit = 0) => { const k = r.range(0.9, 1.12), q = r.range(0.94, 1.06); herd.put(r.pick(list), M(x, y - 0.05, z, r.range(-0.04, 0.04), r() * 6.28, r.range(-0.04, 0.04), [s, s * r.range(0.92, 1.1), s]), [k * q, k, k / q], s); used.push([x, z, s]); if (hit) world.addCyl(x, z, hit * s, y + 5 * s); }, clear = (x, z, d) => used.every((p) => Math.hypot(p[0] - x, p[1] - z) > d * (0.5 + p[2] * 0.5));
  const grove = (cx, cz, R, n, list, s = [0.8, 1.2], gap = 3.6) => { for (let t = 0, k = 0; t < n * 14 && k < n; t++) { const a = r() * 6.283, d = Math.sqrt(r()) * R, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (!free(x, z, 1.9) || !clear(x, z, gap)) continue; const q = r.range(...s); put(list, x, z, q, undefined, 0.3); shade.push([x, z, 5 * q, 2.6 * q, 0.7], [x, z, 1, 1.4 * q, 0.5]); k++; } };
  grove(-52, -52, 24, 26, T.round, [0.9, 1.4]); grove(-20, -66, 22, 16, T.round, [0.9, 1.3]); grove(34, -70, 16, 9, [...T.round, ...T.spire]); grove(72, -20, 14, 8, T.round); grove(-74, 38, 12, 6, T.round); grove(-46, 58, 12, 6, [...T.round, T.pink[0]]); grove(55, 20, 12, 5, T.round); grove(24, 66, 9, 4, [...T.round, T.pink[0]]); grove(-24, 4, 9, 4, T.round);
  for (const [x, z, s, k] of [[-24.5, 30, 0.95, 'pink'], [-1.5, 22.5, 0.85, 'pink'], [21.5, 34.5, 0.9, 'pink'], [36, 27.5, 1, 'round'], [-22.6, 56.2, 1.05, 'pink'], [-6.6, 57.2, 0.85, 'round'], [-30, 63, 1.1, 'round'], [9, 41.5, 0.8, 'round'], [-37, 22, 1, 'round'], [LOOK.x + 6.5, LOOK.z + 6, 1.15, 'round'], [LOOK.x + 5, LOOK.z - 7.5, 0.9, 'pink'], [42, -34, 1.05, 'spire'], [45, -58, 1.1, 'spire'], [67, -35, 0.95, 'spire'], [69, -52, 0.85, 'spire'], [40.5, -51, 0.8, 'spire'], [133.5, 53.5, 1, 'round'], [149, 63, 1.05, 'pink'], [150, 86, 0.95, 'round'], [122, 90, 0.9, 'spire'], [128, 95, 1.05, 'spire'], [119, 82, 0.8, 'pink']]) { put(T[k], x, z, s, undefined, 0.28); shade.push([x, z, 5 * s, 2.4 * s, 0.7]); }
  for (let i = 0, k = 0; i < 2400 && k < 150; i++) { const x = r.range(-100, 165), z = r.range(-95, 105); if (!free(x, z, 0.7) || !clear(x, z, 2) || noise(x * 0.06 + 7, z * 0.06) < 0.5 || slope(x, z) > 0.8 || (x > 108 && x < 143 && Math.abs((x - 142) * 0.57 - (z - 72.2) * 0.82) < 9)) continue; /* 첫 자리의 시야는 비운다 */ put(T.bush, x, z, r.range(0.6, 1.25)); k++; }
  for (const i of ISLETS) { const n = i.r > 10 ? Math.round(i.r * 0.75) : 3; for (let k = 0; k < n; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * i.r * 0.72, x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d; if (i.inset(x, z) < 2 || !clear(x, z, 3)) continue; put(i.id === 'arch1' || i.id === 'high' ? [...T.round, ...T.spire] : T.round, x, z, r.range(0.7, 1.35) * (i.r > 10 ? 1 : 0.75), i.top(x, z), 0.28); } for (let k = 0; k < n; k++) { const a = r() * 6.283, d = i.r * r.range(0.3, 0.92), x = i.x + Math.cos(a) * d, z = i.z + Math.sin(a) * d; if (i.inset(x, z) > 0.8) put(T.bush, x, z, r.range(0.7, 1.3), i.top(x, z)); } }
  for (const f of FAR) for (let k = 0; k < f.r * 0.85; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * f.r * 0.85, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; if (f.inset(x, z) > 1) put(r() < 0.75 ? T.round : T.spire, x, z, r.range(1, 1.9), f.top(x, z)); }
  herd.build();
  const carpets = [new Carpet(world, uni, 'near', 34, 17, 15000, 3, [[tuft(5, 11, [0.17, 0.4], 0.0085, 0.2, 0.6), 99]]), new Carpet(world, uni, 'wide', 124, 62, 25000, 4, [[tuft(6, 7, [0.24, 0.46], 0.024, 0.42, 0.5), 99]]), new Carpet(world, uni, 'flower', 84, 42, 13500, 5, [[bloomGeo(7, true), 9], [bloomGeo(7, false), 99]])];
  // 카메라가 조금 움직이거나 돌았을 때만 다시 고른다. 화각의 여유가 그 사이를 메운다
  const oP = V3(0, 1e9, 0), oF = V3(), fw = V3(), rx = V3(), A = V3(), B = V3(), lawn = (cam) => { const e = cam.matrixWorld.elements, P = cam.position; cam.getWorldDirection(fw); if (oP.distanceTo(P) < 0.4 && oF.dot(fw) > 0.9992) return; oP.copy(P); oF.copy(fw); const hw = Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) + 0.07; rx.set(e[0], e[1], e[2]); A.copy(rx).multiplyScalar(Math.cos(hw)).addScaledVector(fw, Math.sin(hw)); B.copy(rx).multiplyScalar(-Math.cos(hw)).addScaledVector(fw, Math.sin(hw)); for (const c of carpets) c.pick(P, fw, A, B); };
  // 절벽에 늘어진 덩굴과 뿌리
  const V = new Mesher(), W = new Mesher(); for (const i of [MAIN, EAST]) for (let a = 0; a < 6.283; a += 1.7 / i.r) { if (noise(a * 7 + i.seed, 9) < 0.44) continue; const R = i.R(a) + 0.15, x = i.x + Math.cos(a) * R, z = i.z + Math.sin(a) * R, len = r.range(1.2, 6.5), o = V3(x, i.h0 + 0.05, z), pts = [V3(i.x + Math.cos(a) * (R - 0.7), i.h0 + 0.08, i.z + Math.sin(a) * (R - 0.7)), o.clone().add(V3(Math.cos(a) * 0.45, -0.25, Math.sin(a) * 0.45)), o.clone().add(V3(Math.cos(a) * 0.62, -len * 0.5, Math.sin(a) * 0.62)), o.clone().add(V3(Math.cos(a) * 0.4 + r.range(-0.3, 0.3), -len, Math.sin(a) * 0.4 + r.range(-0.3, 0.3)))], leafy = r() < 0.72; W.tube(pts, [0.05, 0.05, 0.035, 0.008], 4, { col: () => (leafy ? [0.12, 0.2, 0.08] : [0.3, 0.23, 0.18]) }); if (!leafy) continue; for (let k = 0; k < len * 3.2; k++) { const t = r(), q = Math.min(2, Math.floor(t * 3)), p = pts[q].clone().lerp(pts[q + 1], t * 3 - q), n = V3(Math.cos(a), 0.35, Math.sin(a)); V.card(p.add(V3(r.range(-0.25, 0.25), 0, r.range(-0.25, 0.25))), n.clone().add(V3(r.range(-0.5, 0.5), r.range(-0.3, 0.5), r.range(-0.5, 0.5))), V3(0, -1, 0), r.range(0.4, 0.85), () => [n.x, n.y, n.z], mixc(GREEN[0], FRESH[1], r.range(0.4, 1))); } }
  V.mesh(scene, mats.fine, { cast: false }); W.mesh(scene, mats.solid, { cast: false });
  return { herd, lawn, shade, T, roadDist, streamAt, EAST };
}
