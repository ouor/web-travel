import * as THREE from 'three';
import { M, V3, clamp, fbm, lerp, noise, rng, ss } from '../../lib/util.js';
import { Mesher, mixc, rgb } from './gfx.js';
import { bogQ, dry, edge, free, height, lakeQ, pondQ, roadD, slope } from './layout.js';

const tangent = (a, b) => b.clone().sub(a).normalize();
/** 굽이치며 뻗는 가지의 점들 */
function grow(r, p, d, len, n, bend, up) { const pts = [p.clone()], q = p.clone(), dir = d.clone(); for (let i = 0; i < n; i++) { dir.add(V3(r.range(-bend, bend), r.range(-bend, bend) * 0.6 + up, r.range(-bend, bend))).normalize(); q.addScaledVector(dir, len / n); pts.push(q.clone()); } return pts; }
const taper = (a, b, n, k = 1) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, Math.pow(i / n, k)));
/** 밑동의 뿌리 부풂. y 는 땅에서의 높이 */
const flare = (R, y, a, seed, amt, lobes) => R * (1 + amt * Math.exp(-Math.max(0, y) / (R * 1.5 + 0.12)) * (0.25 + 0.95 * Math.pow(Math.abs(Math.cos(a * lobes * 0.5 + seed)), 1.6)) + 0.05 * Math.sin(a * 3 + y * 1.3 + seed) + 0.035 * Math.sin(a * 7 - y * 2.1));

/**
 * 활엽수. 큰 가지 → 잔가지 → 잎 카드를 차례로 붙인다. 법선은 수관 중심에서 바깥으로 부풀려 덩어리로 음영이 진다.
 * o: H 키, R 밑동 반지름, base 수관이 시작되는 높이(비율), spread 수관 반지름, limbs/subs/cards 갯수, size 잎 카드 크기, up 가지가 솟는 정도, tint 안쪽·바깥쪽 색 배율
 */
export function broadleaf(seed, o) {
  const { H, R, base, spread, limbs, subs = 5, cards = 5, size = 1.35, up = 0.75, lean = 0.05, amt = 0.7, inner = [1.02, 1.5, 0.9], outer = [1, 0.92, 0.9], stems = 1, seg = 16, droop = 0, hollow = null, lobes = 0 } = o;
  const r = rng(seed), T = new Mesher(), T2 = new Mesher(), F = new Mesher(), F2 = new Mesher(), cy = H * (base + 1) * 0.5, hy = H * (1 - base) * 0.56; let nCard = 0;
  const cards_ = []; const put = (p, k = 1) => cards_.push([p, k]);
  for (let st = 0; st < stems; st++) {
    const a0 = r() * 6.28, d0 = V3(Math.cos(a0) * (lean + (stems > 1 ? 0.16 : 0)), 1, Math.sin(a0) * (lean + (stems > 1 ? 0.16 : 0))).normalize(), o0 = stems > 1 ? V3(Math.cos(a0) * R * 1.15, -0.5, Math.sin(a0) * R * 1.15) : V3(0, -0.5, 0), hh = H * (stems > 1 ? r.range(0.82, 1) : 1);
    const spine = grow(r, o0, d0, hh * 0.95 + 0.5, 11, 0.075, 0.05), rr = taper(R, R * 0.13, 11, 0.85), lob = lobes || r.pick([5, 6, 7]), at = (t) => { const q = clamp(t) * 11, i = Math.min(10, Math.floor(q)); return [spine[i].clone().lerp(spine[i + 1], q - i), lerp(rr[i], rr[i + 1], q - i), tangent(spine[i], spine[i + 1])]; };
    // 밑동은 촘촘히: 뿌리가 부푼 모양을 살린다
    const low = [], ts = [0, 0.02, 0.035, 0.05, 0.07, 0.1, 0.14, 0.2, 0.28, 0.38, 0.5, 0.62, 0.75, 0.87, 1]; ts.forEach((t) => { if (!hollow || t * (hh * 0.95 + 0.5) - 0.5 > hollow.h) low.push(at(t)); }); if (hollow) { const k = (hollow.h + 0.5) / (hh * 0.95 + 0.5); low.unshift(at(k)); arch(T, at, k, (y, a) => flare(at((y + 0.5) / (hh * 0.95 + 0.5))[1], y, a, seed + st, amt, lob), hollow); } T.tube(low.map((q) => q[0]), (j, a) => flare(low[j][1], low[j][0].y, a, seed + st, amt, lob), seg); T2.tube([0, 0.1, 0.3, 0.6, 1].map((t) => at(t)[0]), [0, 0.1, 0.3, 0.6, 1].map((t) => at(t)[1] * (t ? 1 : 1.25)), 5);
    for (let i = 0; i < limbs; i++) {
      const t = lerp(base, 0.96, ((i + r() * 0.6) / limbs) ** 0.92), [p, rad] = at(t), q = (t - base) / (1 - base), az = i * 2.4 + r.range(-0.4, 0.4) + st * 2, L = spread * (0.45 + 0.75 * Math.sin(Math.PI * Math.pow(clamp(q * 0.86 + 0.14), 0.72))) * r.range(0.78, 1.16), el = lerp(up * 0.55, up * 1.7, q) + r.range(-0.12, 0.12);
      const d = V3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)), limb = grow(r, p, d, L, 6, 0.2, 0.06 - droop), lr = Math.min(rad * 0.62, 0.035 + L * 0.022); T.tube(limb, taper(lr, lr * 0.24, 6), 6); if (i % 2 === 0) T2.tube([limb[0], limb[3], limb[6]], [lr, lr * 0.6, lr * 0.2], 3);
      for (let s = 0; s < subs; s++) { const u = lerp(0.32, 1, (s + 0.5) / subs), k = Math.min(5, Math.floor(u * 6)), sp = limb[k].clone().lerp(limb[k + 1], u * 6 - k), sa = az + (s % 2 ? 1 : -1) * r.range(0.5, 1.25), sl = L * lerp(0.42, 0.24, u) * r.range(0.8, 1.25), sd = V3(Math.cos(sa), r.range(-0.05, 0.55) - droop * 2, Math.sin(sa)).normalize(), sub = grow(r, sp, sd, sl, 3, 0.28, 0.05 - droop); T.tube(sub, taper(lr * 0.36, 0.008, 3), 3);
        for (let c = 0; c < cards; c++) { const w = r.range(0.25, 1.08) * 3, m = Math.min(2, Math.floor(w)); put(sub[m].clone().lerp(sub[m + 1], w - m).add(V3(r.range(-0.42, 0.42), r.range(-0.28, 0.3), r.range(-0.42, 0.42)).multiplyScalar(size * 0.75))); } }
      put(limb[6].clone()); put(limb[5].clone().add(V3(0, 0.2, 0)));
    }
    for (let c = 0; c < 9; c++) put(at(r.range(0.88, 1))[0].add(V3(r.range(-0.7, 0.7), r.range(-0.2, 0.5), r.range(-0.7, 0.7)).multiplyScalar(size)), 0.9);
  }
  const sn = (x, y, z) => { const a = x / spread, b = (y - cy) / hy + 0.18, c = z / spread, l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
  for (const [p, k] of cards_) {
    const q = Math.hypot(p.x / spread, (p.y - cy) / hy, p.z / spread), out = clamp(q), ao = lerp(0.5, 1.06, ss(0.25, 0.95, out)) * lerp(0.82, 1.06, clamp((p.y - H * base) / (H * (1 - base)))), hue = clamp(ss(0.35, 1, out) * 0.7 + (noise(p.x * 0.55 + seed, p.y * 0.5 + p.z * 0.55) - 0.5) * 1.1 + 0.15), col = mixc(inner, outer, hue).map((v) => v * ao * r.range(0.86, 1.12));
    const s = sn(p.x, p.y, p.z), n = V3(s[0] * 0.7 + r.range(-0.7, 0.7), 0.55 + s[1] * 0.5 + r.range(-0.55, 0.55), s[2] * 0.7 + r.range(-0.7, 0.7)), sh = (x, y, z) => { const v = sn(x, y, z), w = V3(v[0], v[1] + 0.12, v[2]).addScaledVector(n, 0.22).normalize(); return [w.x, w.y, w.z]; };
    const dir = V3(r.range(-1, 1), r.range(-0.4, 0.4), r.range(-1, 1)); F.card(p, n, dir, size * k * r.range(0.8, 1.22), sh, col); if (nCard++ % 7 === 0) F2.card(p, V3(s[0], s[1] * 0.6 + 0.2, s[2]).addScaledVector(n, 0.4), dir, size * 2.5, sh, col);
  }
  return { near: [T.geometry(), F.geometry()], far: [T2.geometry(), F2.geometry()], top: H };
}

/** 밑동이 뚫려 사람이 지나갈 수 있는 거목. 통로는 z 방향이고, 양쪽 반달 모양 기둥 두 개로 만든다 */
function arch(T, at, k, R, { w, h }) {
  const n = 10, nu = 14;
  for (const side of [0, Math.PI]) T.rings(nu * 2 + 2, n, (i, j) => {
    const y = lerp(-0.5, h, j / n), c = at(((y + 0.5) / (h + 0.5)) * k)[0], half = w * Math.sqrt(Math.max(0, 1 - (Math.max(0, y) / h) ** 2.4)), inn = i > nu, u = inn ? (nu * 2 + 1 - i) / nu : i / nu, r0 = R(y, side), op = Math.asin(clamp(half / r0, 0, 0.95)), a = side + lerp(-Math.PI / 2 + op, Math.PI / 2 - op, u), rad = inn ? Math.max(R(y, a) * 0.66, (half + 0.05) / Math.max(0.35, Math.cos(a - side + 0))) * 0.98 : R(y, a);
    const rr = inn ? Math.min(rad, R(y, a) - 0.12) : rad; return [c.x + Math.cos(a) * rr, y, c.z + Math.sin(a) * rr]; }, { flip: true, uv: (i, j) => [(i / nu) * 3, lerp(-0.5, h, j / n)], col: (i) => (i > nu ? [0.42, 0.36, 0.33] : [1, 1, 1]) });
  const c = at(k)[0]; T.rings(20, 1, (i, j) => { const a = (i / 20) * 6.283, q = j ? 0.01 : R(h, a) * 0.97; return [c.x + Math.cos(a) * q, h - 0.02 + (j ? 0.25 : 0), c.z + Math.sin(a) * q]; }, { col: () => [0.25, 0.21, 0.19], flip: true });
}

/** 침엽수. 돌려난 가지마다 납작한 가지 카드 두 장. o: width 아래 가지 길이, drop 처짐, gap 층 간격, base 가지가 시작되는 높이(m) */
export function conifer(seed, o) {
  const { H, R, width, drop = 0.3, gap = 0.5, base = 1.2, per = 7, amt = 0.5, taperK = 0.85, cw = 0.42, tipUp = 0.1, cols = [[0.42, 0.62, 0.5], [0.62, 0.8, 0.62]] } = o, r = rng(seed), T = new Mesher(), T2 = new Mesher(), F = new Mesher(), F2 = new Mesher();
  const spine = grow(r, V3(0, -0.5, 0), V3(r.range(-0.03, 0.03), 1, r.range(-0.03, 0.03)), H + 0.5, 12, 0.02, 0.04), rr = taper(R, 0.015, 12, 0.9), at = (y) => { const q = clamp((y + 0.5) / (H + 0.5)) * 12, i = Math.min(11, Math.floor(q)); return spine[i].clone().lerp(spine[i + 1], q - i); }; const ys = [-0.5, -0.1, 0.12, 0.35, 0.7, 1.3, 2.2, 4, H * 0.45, H * 0.7, H]; T.tube(ys.map(at), (j, a) => flare(lerp(R, 0.02, Math.pow(Math.max(0, ys[j]) / H, 0.9)), ys[j], a, seed, amt, 6), 12); T2.tube([-0.5, H * 0.4, H].map(at), [R, R * 0.6, 0.02], 5);
  for (let i = 0; i < 16; i++) { const y = r.range(0.8, base + 2), a = r() * 6.28, p = at(y), l = r.range(0.3, 1.1); T.tube([p, p.clone().add(V3(Math.cos(a) * l * 0.5, -0.02, Math.sin(a) * l * 0.5)), p.clone().add(V3(Math.cos(a) * l, r.range(-0.25, 0.1), Math.sin(a) * l))], [0.022, 0.014, 0.004], 3); } // 말라 죽은 아랫가지
  for (let y = base, w = 0; y < H - 0.15; y += lerp(gap, gap * 0.55, y / H), w++) {
    const q = (y - base) / (H - base), L = width * Math.pow(1 - q, taperK) + 0.22, n = Math.max(4, Math.round(per * lerp(1, 0.7, q))), low = ss(0, 0.12, q);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + w * 0.83 + r.range(-0.25, 0.25), l = L * r.range(0.72, 1.12) * lerp(0.65, 1, low), dr = drop * r.range(0.7, 1.3), p = at(y + r.range(-0.12, 0.12)), ca = Math.cos(a), sa = Math.sin(a), c0 = mixc(cols[0], cols[1], r()), rise = lerp(-0.05, 0.5, q);
      const put = (G, vert, wid, nu) => G.rings(nu, 1, (u, v) => { const t = u / nu, s = (v - 0.5) * 2 * wid * l, h = rise * l * t - dr * l * t * t + tipUp * l * t ** 4 + (vert ? s * 0.55 : -Math.abs(s) * 0.18), sx = vert ? 0 : s; return [p.x + ca * l * t - sa * sx, p.y + h, p.z + sa * l * t + ca * sx]; }, { wrap: false, uv: (u, v) => [u / nu, v], col: (u, v) => { const k = lerp(0.42, 1.08, u / nu) * lerp(0.8, 1.05, q); void v; return c0.map((c) => c * k); } });
      const s0 = F.count; put(F, false, cw, 3); put(F, true, cw * 0.62, 3); for (let k = s0; k < F.count; k++) { const x = F.p[k * 3], z = F.p[k * 3 + 2], v = V3(x, 0.75 * L, z).normalize(); F.n[k * 3] = v.x; F.n[k * 3 + 1] = v.y; F.n[k * 3 + 2] = v.z; }
      if (w % 3 === 0 && i % 2 === 0) { const s1 = F2.count; put(F2, false, cw * 1.6, 1); put(F2, true, cw * 1.5, 1); for (let k = s1; k < F2.count; k++) { const v = V3(F2.p[k * 3], 0.7 * L, F2.p[k * 3 + 2]).normalize(); F2.n[k * 3] = v.x; F2.n[k * 3 + 1] = v.y; F2.n[k * 3 + 2] = v.z; } }
    }
  }
  return { near: [T.geometry(), F.geometry()], far: [T2.geometry(), F2.geometry()], top: H };
}

/**
 * 많은 인스턴스를 거리에 따라 자세한 모양과 간단한 모양으로 나눠 그린다.
 * 매 프레임 보이는 것만 골라 올리므로, 종류마다 그리기 호출이 몇 번에 그친다.
 */
export class Herd {
  constructor(world) { this.world = world; this.types = []; this.dirs = [V3(), V3()]; }
  /** lods: [{ parts: [[형상, 재질, 그림자, 개체별 색]], max 거리 }] */
  type(lods, { radius = 1, shadow = 40, fade = 0 } = {}) { const t = { lods, radius, shadow, fade, items: [], cells: new Map() }; this.types.push(t); return t; }
  put(t, m, color = [1, 1, 1], s = 1) { t.items.push({ m, c: color, x: m.elements[12], y: m.elements[13], z: m.elements[14], r: t.radius * s, k: this.world.r() }); }
  build() {
    for (const t of this.types) {
      if (!t.items.length) { t.lods = []; continue; }
      for (const it of t.items) { const k = `${Math.floor(it.x / 20)},${Math.floor(it.z / 20)}`; let c = t.cells.get(k); if (!c) t.cells.set(k, (c = { x: (Math.floor(it.x / 20) + 0.5) * 20, z: (Math.floor(it.z / 20) + 0.5) * 20, list: [] })); c.list.push(it); }
      t.cells = [...t.cells.values()];
      for (const l of t.lods) l.meshes = l.parts.map(([g, m, cast = true, tint = true]) => { const im = new THREE.InstancedMesh(g, m, t.items.length); im.tint = tint; if (tint) im.setColorAt(0, new THREE.Color(1, 1, 1)); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor?.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.frustumCulled = false; im.castShadow = cast; im.receiveShadow = true; this.world.scene.add(im); return im; });
    }
  }
  update(cam, focus) {
    const f = cam.getWorldDirection(V3()), e = cam.matrixWorld.elements, rx = V3(e[0], e[1], e[2]), hw = Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) + 0.04, [A, B] = this.dirs, P = cam.position; A.copy(rx).multiplyScalar(Math.cos(hw)).addScaledVector(f, Math.sin(hw)); B.copy(rx).multiplyScalar(-Math.cos(hw)).addScaledVector(f, Math.sin(hw)); // 화면 왼쪽·오른쪽 면(안쪽이 +)
    for (const t of this.types) {
      const L = t.lods, last = L.at(-1); if (!last) continue; for (const l of L) l.n = 0;
      for (const c of t.cells) {
        const cx = c.x - P.x, cz = c.z - P.z, cd = Math.hypot(cx, cz); if (cd > last.max + 15) continue;
        for (const it of c.list) {
          const x = it.x - P.x, y = it.y - P.y, z = it.z - P.z, d = Math.hypot(x, z); if (d > last.max * (t.fade ? 1 - t.fade * it.k : 1)) continue;
          const seen = x * A.x + y * A.y + z * A.z > -it.r && x * B.x + y * B.y + z * B.z > -it.r; if (!seen && Math.hypot(it.x - focus.x, it.z - focus.z) > t.shadow) continue;
          let k = 0; while (k < L.length - 1 && d > L[k].max) k++; const l = L[k], n = l.n++; for (const m of l.meshes) { m.instanceMatrix.array.set(it.m.elements, n * 16); if (m.tint) m.instanceColor.array.set(it.c, n * 3); }
        }
      }
      for (const l of L) for (const m of l.meshes) { m.count = l.n; m.visible = l.n > 0; if (!l.n) continue; for (const [a, s] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { if (!a) continue; a.clearUpdateRanges(); a.addUpdateRange(0, l.n * s); a.needsUpdate = true; } }
    }
  }
}

// 단풍 색: 나무마다 하나를 고르고 조금씩 흔든다
export const REDS = [0xc4301a, 0xb42a1c, 0xd2451c, 0xa32220, 0xd9561f].map(rgb), ORANGES = [0xe2711d, 0xdd6018, 0xe88a24, 0xd97a2a].map(rgb), GOLDS = [0xe6a826, 0xe2b534, 0xd99a22, 0xe9bf4a].map(rgb), LIME = [0xa8a233, 0xb9a93a, 0x8f9430].map(rgb);
const shake = (r, c, k = 0.14) => c.map((v) => v * r.range(1 - k, 1 + k));

export function buildTrees(world, mats, herd) {
  const { r } = world, near = 46, type = (g, bark, leaf, radius, far = 400, nr = near) => herd.type([{ parts: [[g.near[0], bark, true, false], [g.near[1], leaf]], max: nr }, { parts: [[g.far[0], bark, false, false], [g.far[1], leaf, false]], max: far }], { radius, shadow: 34 });
  const T = {
    maple: [11, 12, 13].map((s, i) => type(broadleaf(s, { H: [21, 24, 18][i], R: [0.42, 0.52, 0.36][i], base: [0.3, 0.36, 0.24][i], spread: [5.8, 6.4, 5.4][i], limbs: 13, subs: 6, cards: 7, size: 1.42 }), mats.bMaple, mats.maple, 13)),
    yellow: [21].map((s) => type(broadleaf(s, { H: 20, R: 0.4, base: 0.34, spread: 5, limbs: 12, subs: 5, cards: 6, size: 1.4, up: 0.9, inner: [1, 1.25, 0.8], outer: [1, 1.02, 0.95] }), mats.bYellow, mats.birch, 12)),
    birch: [31, 32].map((s, i) => type(broadleaf(s, { H: [15, 17][i], R: [0.13, 0.17][i], base: 0.36, spread: [2.7, 3][i], limbs: [7, 13][i], subs: 4, cards: 5, size: 1.1, up: 1.0, stems: [3, 1][i], amt: 0.35, droop: 0.05, lean: 0.07, seg: 11, inner: [0.96, 1.18, 0.8], outer: [1, 1.03, 0.95] }), mats.bBirch, mats.birch, 9)),
    aspen: [41].map((s) => type(broadleaf(s, { H: 19, R: 0.19, base: 0.5, spread: 2.7, limbs: 13, subs: 4, cards: 5, size: 1.1, up: 0.8, amt: 0.3, lean: 0.03, seg: 11, inner: [0.95, 1.15, 0.8], outer: [1.02, 1.04, 1] }), mats.bBirch, mats.birch, 10)),
    under: [51, 52].map((s, i) => type(broadleaf(s, { H: [5.6, 7.5][i], R: [0.055, 0.08][i], base: 0.2, spread: [2.3, 2.8][i], limbs: 10, subs: 4, cards: 4, size: 0.95, up: 0.45, amt: 0.3, lean: 0.16, seg: 8 }), mats.bMaple, mats.maple, 5, 130, 30)),
    sapling: [61, 62].map((s, i) => type(broadleaf(s, { H: [1.5, 2.6][i], R: [0.013, 0.022][i], base: 0.22, spread: [0.6, 1][i], limbs: 7, subs: 2, cards: 3, size: 0.5, up: 0.6, amt: 0.2, lean: 0.12, seg: 5 }), mats.bMaple, mats.maple, 2, 70, 24)),
    spruce: [71, 72].map((s, i) => type(conifer(s, { H: [19, 15][i], R: [0.3, 0.22][i], width: [3.1, 2.5][i], base: [2.6, 0.7][i], gap: 0.5, drop: 0.42, tipUp: 0.16 }), mats.bConifer, mats.needle, 10)),
    hemlock: [81].map((s) => type(conifer(s, { H: 22, R: 0.4, width: 4.1, base: 3.4, gap: 0.55, per: 7, drop: 0.36, taperK: 0.7, cw: 0.36, tipUp: -0.12, cols: [[0.44, 0.66, 0.42], [0.66, 0.84, 0.5]] }), mats.bConifer, mats.soft, 12)),
    cedar: [91].map((s) => type(conifer(s, { H: 11, R: 0.27, width: 2, base: 0.5, gap: 0.42, per: 7, drop: 0.3, taperK: 0.6, cw: 0.45, tipUp: 0.3, cols: [[0.6, 0.86, 0.4], [0.84, 1.02, 0.5]] }), mats.bCedar, mats.soft, 6)),
    tamarack: [95].map((s) => type(conifer(s, { H: 13, R: 0.16, width: 2, base: 1, gap: 0.62, per: 6, drop: 0.12, taperK: 0.8, cw: 0.42, cols: [[2.6, 1.6, 0.3], [3.2, 2.2, 0.5]] }), mats.bConifer, mats.soft, 7)),
  };
  T.giant = [101, 102].map((s, i) => type(broadleaf(s, { H: [30, 27][i], R: [0.98, 0.86][i], base: [0.36, 0.3][i], spread: [8.6, 7.6][i], limbs: 16, subs: 7, cards: 8, size: 1.5, amt: 0.95, seg: 30, lobes: 7 }), mats.bMaple, mats.maple, 18, 400, 60));
  T.gate = [type(broadleaf(111, { H: 27, R: 1.42, base: 0.34, spread: 8.2, limbs: 16, subs: 7, cards: 8, size: 1.5, amt: 0.55, lean: 0.01, seg: 30, lobes: 6, hollow: { w: 0.85, h: 2.7 } }), mats.bYellow, mats.birch, 17, 400, 70)];
  const put = (list, x, z, s, c, R, tilt = 0.03) => { const y = height(x, z); herd.put(r.pick(list), M(x, y - 0.06 - slope(x, z) * R * 0.6, z, r.range(-tilt, tilt), r() * 6.28, r.range(-tilt, tilt), s), c, s); if (R) world.addCyl(x, z, R * s, y + 7); };
  const taken = new Map(), cell = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`, crowd = (x, z, d) => { const a = Math.floor(x / 4), b = Math.floor(z / 4), n = Math.ceil(d / 4); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const p of taken.get(`${a + i},${b + j}`) ?? []) if (Math.hypot(p[0] - x, p[1] - z) < d + p[2]) return true; return false; }, mark = (x, z, R = 0) => { const k = cell(x, z); if (!taken.has(k)) taken.set(k, []); taken.get(k).push([x, z, R]); };
  const outer = (x, z) => edge(x, z) > 1.0, conf = (x, z) => fbm(x * 0.021 + 40, z * 0.021, 3), hue = (x, z) => fbm(x * 0.03 - 9, z * 0.03 + 50, 3);
  /** 큰 나무 한 그루. 종류는 자리(젖은 땅, 비탈, 군락)에 따라 고른다 */
  const canopy = (x, z) => {
    const c = conf(x, z), h = hue(x, z) + r.range(-0.13, 0.13), wet = dry(x, z), s = r.range(0.78, 1.22), open = roadD(x, z) > 3.9, q = r(); // 길가에는 가지가 낮은 침엽수를 심지 않는다(카메라가 파묻힌다)
    if (bogQ(x, z) < 1.25) { q < 0.7 ? put(T.tamarack, x, z, s * 0.8, shake(r, [1, 1, 1]), 0.18) : put(T.spruce, x, z, s * 0.55, shake(r, [0.9, 0.95, 1]), 0.2); return 1.6; }
    if (wet < 5 && q < 0.45) { q < 0.24 && open ? put(T.cedar, x, z, s, shake(r, [1, 1, 1]), 0.3, 0.08) : put(T.birch, x, z, s, shake(r, r.pick(GOLDS)), 0.22, 0.09); return 2; }
    if (open && z < -78 && q < 0.35) { put(T.spruce, x, z, s * 0.8, shake(r, [1, 1, 1]), 0.28); return 1.8; }
    if (open && c > 0.57 && q < 0.72) { q < 0.4 ? put(T.hemlock, x, z, s, shake(r, [1, 1, 1]), 0.42) : put(T.spruce, x, z, s, shake(r, [1, 1, 1]), 0.32); return 2.4; }
    if (c < 0.4 && q < 0.72) { q < 0.42 ? put(T.birch, x, z, s, shake(r, r.pick(GOLDS)), 0.2, 0.05) : put(T.aspen, x, z, s, shake(r, r.pick(GOLDS)), 0.22); return 1.5; }
    if (q > 0.88) { put(T.yellow, x, z, s, shake(r, r.pick(GOLDS)), 0.42); return 2.6; }
    put(T.maple, x, z, s, shake(r, r.pick(h < 0.44 ? GOLDS : h < 0.52 ? ORANGES : h < 0.64 ? REDS : r() < 0.5 ? LIME : ORANGES)), 0.45); return 3;
  };
  return { T, herd, put, canopy, mark, crowd, outer, shake,
    /** 걸어 다니는 숲과 그 둘레 */
    forest() {
      for (let i = 0, n = 0; i < 16000 && n < 640; i++) { const x = r.range(-104, 104), z = r.range(-104, 102), e = edge(x, z); if (e > 1.02 || (z < -93 && Math.abs(x + 4) < 12) || !free(x, z, 1.7) || (slope(x, z) > 0.95) || crowd(x, z, r.range(2.6, 5))) continue; if (bogQ(x, z) < 0.95 && r() < 0.8) continue; if (z > 24 && z < 74 && x > -48 && x < -22 && lakeQ(x, z) < 1.12) continue; mark(x, z, canopy(x, z) * 0.6); n++; }
      for (let i = 0, n = 0; i < 9000 && n < 1500; i++) { const a = r() * 6.283, d = 0.9 + 0.85 * r() ** 1.3, x = Math.cos(a) * BOUND_R[0] * d, z = -2 + Math.sin(a) * BOUND_R[1] * d; if (edge(x, z) < 1.02 || lakeQ(x, z) < 1.04 || pondQ(x, z) < 1.05 || dry(x, z) < 1 || roadD(x, z) < 2.4 || (z < -99 && Math.abs(x + 4) < 46 && (z > -132 || height(x, z) > -10)) || crowd(x, z, r.range(2.6, 4.6))) continue; const y = height(x, z); if (y < -60) continue; const s0 = world.addCyl; world.addCyl = () => {}; mark(x, z, canopy(x, z) * 0.6); world.addCyl = s0; n++; }
      // 눈높이를 채우는 어린 단풍나무와 덤불나무
      for (let i = 0, n = 0; i < 9000 && n < 520; i++) { const x = r.range(-102, 102), z = r.range(-104, 100); if (edge(x, z) > 1.08 || !free(x, z, 2.1) || (z < -95 && Math.abs(x + 4) < 13) || Math.hypot(x - 6.5, z - 57) < 8 || slope(x, z) > 0.9 || crowd(x, z, 1.1) || bogQ(x, z) < 1.1 || noise(x * 0.07 + 3, z * 0.07) < 0.33) continue; const h = hue(x, z) + r.range(-0.12, 0.12); put(T.under, x, z, r.range(0.6, 1.15), shake(r, r.pick(h < 0.42 ? GOLDS : h < 0.52 ? ORANGES : h < 0.63 ? REDS : GOLDS)), r() < 0.8 ? 0.1 : 0, 0.1); mark(x, z, 0.3); n++; }
      for (let i = 0, n = 0; i < 9000 && n < 900; i++) { const x = r.range(-102, 102), z = r.range(-104, 100); if (edge(x, z) > 1.03 || !free(x, z, 1) || (z < -95 && Math.abs(x + 4) < 13) || slope(x, z) > 0.9 || crowd(x, z, 0.6) || bogQ(x, z) < 1.05 || noise(x * 0.11 + 30, z * 0.11) < 0.42) continue; if (r() < 0.2) { put(T.cedar, x, z, r.range(0.12, 0.3), shake(r, [1, 1, 1]), 0); } else put(T.sapling, x, z, r.range(0.6, 1.25), shake(r, r.pick(r() < 0.45 ? GOLDS : r() < 0.6 ? ORANGES : REDS)), 0, 0.12); n++; }
    } };
}
const BOUND_R = [100, 104];

/** 먼 산을 덮은 숲. 울퉁불퉁한 덩어리와 뾰족한 침엽수를 구역별로 묶는다 */
export function buildHorizon(world, mats) {
  const { r, scene } = world, mat = world.own(new THREE.MeshLambertMaterial({ vertexColors: true })); mat.customProgramCacheKey = () => 'canadaHorizon';
  mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <project_vertex>', 'vOP=(instanceMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float v3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}')
    .replace('#include <normal_fragment_maps>', 'float cl=v3(vOP*1.5)*.6+v3(vOP*3.7)*.4;diffuseColor.rgb*=.5+1.0*cl;vec3 e=vec3(.25,0.,0.);normal=normalize(normal-(viewMatrix*vec4(v3((vOP+e.xyy)*1.5)-v3(vOP*1.5),v3((vOP+e.yxy)*1.5)-v3(vOP*1.5),v3((vOP+e.yyx)*1.5)-v3(vOP*1.5),0.)).xyz*2.2);'); };
  // 멀리서 보는 활엽수: 수관 둘레에 큰 잎 카드를 둘러 가장자리가 들쭉날쭉하게 보인다
  const crown = (seed) => { const q = rng(seed), m = new Mesher(), lobes = Array.from({ length: 5 }, (_, i) => { const a = i * 2.4 + q(); return [Math.cos(a) * 1.7 * (i ? 1 : 0), 8.2 + q.range(-1.6, 2.2) * (i ? 1 : 0) + (i ? 0 : 1.6), Math.sin(a) * 1.7 * (i ? 1 : 0), q.range(1.9, 2.7)]; }); for (let i = 0; i < 32; i++) { const L = lobes[i % 5], u = q.range(-0.55, 1), a = q() * 6.283, h = Math.sqrt(1 - u * u), n = V3(Math.cos(a) * h, u, Math.sin(a) * h), p = V3(L[0], L[1], L[2]).addScaledVector(n, L[3]), k = lerp(0.4, 1.12, ss(4.5, 11.5, p.y)) * q.range(0.78, 1.2), sn = (x, y, z) => { const v = V3(x * 0.8, y - 7, z * 0.8).normalize(); return [v.x, v.y, v.z]; }; m.card(p, n.clone().add(V3(q.range(-0.5, 0.5), q.range(-0.2, 0.7), q.range(-0.5, 0.5))), V3(q.range(-1, 1), q.range(-1, 1), q.range(-1, 1)), 4 * q.range(0.8, 1.2), sn, [k, k * q.range(0.85, 1.15), k], undefined, 0.1); } return m.geometry(); };
  const cone = () => { const m = new Mesher(), q = rng(3); for (let i = 0; i < 4; i++) { const y = 2 + i * 3, R = lerp(2.4, 0.9, i / 3), o = m.count, n = 7; for (let k = 0; k <= n; k++) { const a = (k / n) * 6.283; m.vert([Math.cos(a) * R * q.range(0.8, 1.1), y + q.range(-0.6, 0.3), Math.sin(a) * R], [Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8], 0, 0, [0.55, 0.55, 0.55]); } const t = m.vert([0, y + 4.6, 0], [0, 1, 0], 0, 0, [1.05, 1.05, 1.05]); for (let k = 0; k < n; k++) m.i.push(o + k + 1, o + k, t); } return m.geometry(); };
  const kinds = [crown(1), crown(2), cone()], S = 300, cells = new Map(), green = [0x33492f, 0x2b4130, 0x3f5434].map(rgb), warm = [...REDS, ...ORANGES, ...ORANGES, ...GOLDS, ...GOLDS, ...LIME];
  const add = (k, m, c) => { const key = `${k}|${Math.floor(m.elements[12] / S)},${Math.floor(m.elements[14] / S)}`; if (!cells.has(key)) cells.set(key, [k, []]); cells.get(key)[1].push([m, c]); };
  for (let i = 0, n = 0; i < 60000 && n < 15500; i++) {
    const north = r() < 0.56, a = r() * 6.283, d = 150 + 430 * Math.sqrt(r()); let x = Math.cos(a) * d, z = Math.sin(a) * d; if (north) { x = r.range(-330, 330); z = -106 - 470 * r() ** 1.35; }
    if (edge(x, z) < 1.55 && !(z < -112 && Math.abs(x) < 130) || (z > -132 && z < -98 && Math.abs(x + 4) < 24) || dry(x, z) < 4) continue; const y = height(x, z); if (y > 125 + r() * 40) continue; const c = fbm(x * 0.012 + 40, z * 0.012, 3) + r.range(-0.1, 0.1), s = r.range(0.75, 1.3) * (1 + Math.max(0, Math.hypot(x, z) - 250) / 700); n++;
    if (c > 0.55 || y > 95) add(2, M(x, y - 1, z, 0, r() * 6, 0, [s, s * r.range(0.9, 1.35), s]), shake(r, r.pick(green), 0.2)); else add(r() < 0.5 ? 0 : 1, M(x, y - 3 * s, z, r.range(-0.1, 0.1), r() * 6, 0, [s * r.range(1, 1.4), s * r.range(0.85, 1.25), s * r.range(1, 1.4)]), shake(r, r.pick(warm), 0.2));
  }
  const C = new THREE.Color(); for (const [k, list] of cells.values()) { const im = new THREE.InstancedMesh(kinds[k], k < 2 ? mats.maple : mat, list.length); list.forEach(([m, c], i) => { im.setMatrixAt(i, m); im.setColorAt(i, C.setRGB(...c)); }); im.computeBoundingSphere(); im.receiveShadow = false; scene.add(im); }
}
