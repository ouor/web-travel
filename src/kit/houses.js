import * as THREE from 'three';
import { V3, M, lerp, clamp, ss, rng, noise, gridGeo, sweep, tube, box, cyl, sph, Batch } from '../lib/util.js';
import * as T from '../lib/textures.js';

/** 면이 보는 쪽을 뒤집는다. 처마 밑이나 통 안쪽처럼 뒷면에서 보이는 자리에 쓴다 */
export function flip(g) {
  const x = g.index ?? (() => { const a = Array.from({ length: g.attributes.position.count }, (_, i) => i); g.setIndex(a); return g.index; })(), n = g.attributes.normal; for (let i = 0; i < x.count; i += 3) { const a = x.getX(i); x.setX(i, x.getX(i + 1)); x.setX(i + 1, a); }
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return g;
}
/** 두 점을 잇는, 양 끝이 막힌 둥근 막대 */
export function rod(a, b, r, seg = 6) { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())); const c = a.clone().lerp(b, 0.5); return g.translate(c.x, c.y, c.z); }
/** 지붕 눈의 처마 쪽 첫 줄을 지붕 면까지 내려, 밑에서 올려다봐도 속이 비치지 않게 한다 */
const lip = (n, v) => [v === 0, Math.max(0, (v * n - 1) / (n - 1))];
/** 양쪽에서 보이는 얇은 물건. 안쪽 색을 따로 줄 수 있다 */
export const twoSided = (add, mat, make, at, color = null, inner = color) => { add(mat, make(), at, color); add(mat, flip(make()), at, inner); };
/** 양 끝까지 막힌 쓸기 형상. 단면은 열린 채로 주면 아래를 이어 닫는다 */
export function solidSweep(points, profile, jitter = null) {
  const closed = [...profile, profile[0]], g = sweep(points, closed, jitter ? (a, b, i, k, n) => jitter(a, b, i, k % profile.length, n) : null), p = g.attributes.position, m = closed.length, n = points.length, pos = [...p.array], nor = [...g.attributes.normal.array], uv = [...g.attributes.uv.array], idx = [...g.index.array];
  for (const [row, a, b] of [[0, points[0], points[1]], [n - 1, points[n - 1], points[n - 2]]]) {
    const d = a.clone().sub(b).normalize(), at = pos.length / 3, c = V3(); for (let k = 0; k < m - 1; k++) c.add(V3().fromBufferAttribute(p, row * m + k)); c.divideScalar(m - 1); for (let k = 0; k < m; k++) { pos.push(p.getX(row * m + k), p.getY(row * m + k), p.getZ(row * m + k)); nor.push(d.x, d.y, d.z); uv.push(k / m, 0); } pos.push(c.x, c.y, c.z); nor.push(d.x, d.y, d.z); uv.push(0.5, 0.5);
    const v = (i) => V3(pos[(at + i) * 3], pos[(at + i) * 3 + 1], pos[(at + i) * 3 + 2]); for (let k = 0; k < m - 1; k++) { const out = v(k).sub(c).cross(v(k + 1).sub(c)).dot(d) > 0; idx.push(at + m, at + (out ? k : k + 1), at + (out ? k + 1 : k)); }
  }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); return q;
}

/** 한옥 지붕. t0=0 맞배, 0<t0<1 팔작, t0=1 우진각. 원점은 처마 높이 */
export function hanokRoof(B, m, { W, D, H, t0 = 0.45, Wg = W * 0.72, lift = 0.45, seed = 1, wallX = Wg - 0.25, wallMat, tiles = true, snowT = 0.2, eave = 0.95 }, at = M()) {
  if (t0 === 0) Wg = W;
  const xE = (t) => (t < t0 ? lerp(W, Wg, t / t0) : Wg), prof = (t) => H * (0.66 * t + 0.34 * t * t);
  const lf = (s, t) => lift * Math.pow(Math.abs(s), 3.5) * (1 - t) ** 2;
  const F = (x, t, sg) => [x, prof(t) + lf(x / xE(t), t), sg * D * (1 - t)];
  const S = (z, t, sg) => { const zz = D * (1 - t) || 1e-3; return [sg * xE(t), prof(t) + lf(z / zz, t), z]; };
  const add = (mat, g, c = null) => B.add(mat, g, at, c);
  const thick = (x, z, t, edge) => { const n = noise(x * 1.1 + seed * 13, z * 1.1 + 40) * 0.7 + noise(x * 3.1, z * 3.1 + seed) * 0.3; return lerp(-0.09, snowT, ss(-0.05, 0.3, t + (n - 0.62) * 0.55)) * (0.8 + 0.4 * n) * edge - 0.02 * (1 - edge); };
  for (const sg of [1, -1]) {
    const nx = Math.ceil(W * 5);
    const surf = (dy, sh = 1) => gridGeo(nx, 14, (u, v) => { const p = F((u * 2 - 1) * xE(v) * sh, v, sg); p[1] += dy; return p; });
    add(m.tile, surf(0)); add(m.paleIn, flip(surf(-0.13)), 0xb9a88c);
    add(m.snow, gridGeo(nx * 2, 27, (u, v) => { const [low, t] = lip(27, v), s = u * 2 - 1, p = F(s * xE(t), t, sg); p[1] += low ? 0 : thick(p[0], p[2], t, 1 - ss(0.955, 1, Math.abs(s))) + 0.02; return p; }));
    if (tiles) for (let x = -W + 0.12; x <= W - 0.1; x += 0.27) {
      const tm = Math.abs(x) <= Wg ? 1 : t0 * (W - Math.abs(x)) / (W - Wg); if (tm < 0.05) continue;
      add(m.tile, gridGeo(4, 7, (u, v) => { const p = F(x, v * tm, sg), a = u * Math.PI; return [p[0] + Math.cos(a) * 0.075, p[1] + Math.sin(a) * 0.085, p[2]]; }));
      const e = F(x, 0, sg); add(m.tile, new THREE.CircleGeometry(0.08, 8).applyMatrix4(M(e[0], e[1] + 0.015, e[2] + sg * 0.005, 0, sg > 0 ? 0 : Math.PI))); 
    }
    for (let x = -W + 0.25; x <= W - 0.2; x += 0.36) { const a = F(x, 0.015, sg), b = F(x * 0.96, Math.min(0.5, eave / D), sg); add(m.woodIn, rod(V3(a[0], a[1] - 0.16, a[2]), V3(b[0], b[1] - 0.2, b[2]), 0.05), 0xa98a68); }
    add(m.woodIn, gridGeo(nx, 1, (u, v) => { const p = F((u * 2 - 1) * W, 0, sg); return [p[0], p[1] - v * 0.13, p[2]]; }, { orient: () => [0, 0, 0] }));
    if (t0 > 0) {
      const nz = Math.ceil(D * 5), zE = (t) => D * (1 - t);
      const sf = (dy) => gridGeo(nz, 10, (u, v) => { const t = v * t0, p = S((u * 2 - 1) * zE(t), t, sg); p[1] += dy; return p; });
      add(m.tile, sf(0)); add(m.paleIn, flip(sf(-0.13)), 0xb9a88c);
      add(m.snow, gridGeo(nz * 2, 17, (u, v) => { const [low, q] = lip(17, v), t = q * t0, s = u * 2 - 1, p = S(s * zE(t), t, sg); p[1] += low ? 0 : thick(p[0] + 9, p[2], t, 1 - ss(0.955, 1, Math.abs(s))) + 0.02; return p; }));
      if (tiles) for (let z = -D + 0.12; z <= D - 0.1; z += 0.27) { const tm = Math.min(t0, 1 - Math.abs(z) / D); if (tm < 0.05) continue; add(m.tile, gridGeo(4, 5, (u, v) => { const p = S(z, v * tm, sg), a = u * Math.PI; return [p[0], p[1] + Math.sin(a) * 0.085, p[2] + Math.cos(a) * 0.075]; })); }
      add(m.woodIn, gridGeo(nz, 1, (u, v) => { const p = S((u * 2 - 1) * D, 0, sg); return [p[0], p[1] - v * 0.13, p[2]]; }, { orient: () => [0, 0, 0] }));
      for (let z = -D + 0.25; z <= D - 0.2; z += 0.36) { const a = S(z, 0.015, sg), t = Math.min(t0, 0.35), b = S(z * (1 - t), t, sg); add(m.woodIn, rod(V3(a[0], a[1] - 0.16, a[2]), V3(b[0], b[1] - 0.2, b[2]), 0.05), 0xa98a68); }
      for (const q of [1, -1]) { // 추녀마루
        const pts = Array.from({ length: 9 }, (_, i) => { const t = i / 8 * t0, p = S(q * zE(t), t, sg); return V3(p[0], p[1] + 0.05 + (i === 0 ? 0.06 : 0), p[2]); });
        add(m.tile, sweep(pts, [[-0.11, 0], [-0.1, 0.17], [0, 0.23], [0.1, 0.17], [0.11, 0]])); add(m.snow, sweep(pts.slice(1), [[-0.12, 0.13], [-0.1, 0.27], [0, 0.34], [0.1, 0.27], [0.12, 0.13]]));
      }
    }
    // 박공
    const zg = t0 > 0 ? D * (1 - t0) : D - 0.1, y0 = t0 > 0 ? prof(t0) - 0.12 : prof(1 - (D - eave) / D) - 0.3, zw = t0 > 0 ? zg : D - eave, X = t0 > 0 ? Wg - 0.3 : wallX;
    add(wallMat || m.plaster, gridGeo(16, 4, (u, v) => { const z = (u * 2 - 1) * zw; return [sg * X, lerp(y0, Math.max(y0, prof(1 - Math.abs(z) / D) - 0.1), v), z]; }, { orient: () => [0, y0, 0], uv: (u, v, p) => [p[2], p[1]] }));
    for (const q of [1, -1]) { // 박공널과 내림마루
      const pts = Array.from({ length: 10 }, (_, i) => { const t = lerp(t0, 1, i / 9), p = F(sg * Wg, t, q); return V3(p[0], p[1], p[2]); });
      add(m.wood, sweep(pts.map((p) => p.clone().add(V3(-sg * 0.02, -0.26, 0))), [[-0.035, 0], [-0.035, 0.26], [0.035, 0.26], [0.035, 0], [-0.035, 0]]));
      const r2 = pts.map((p) => p.clone().add(V3(-sg * 0.14, 0.04, 0))); add(m.tile, sweep(r2, [[-0.11, -0.05], [-0.1, 0.13], [0, 0.18], [0.1, 0.13], [0.11, -0.05]])); add(m.snow, sweep(r2, [[-0.13, 0.08], [-0.1, 0.22], [0, 0.28], [0.1, 0.22], [0.13, 0.08]]));
    }
  }
  const ridge = Array.from({ length: 17 }, (_, i) => { const s = i / 8 - 1; return V3(s * (Wg + 0.02), H + 0.02 + 0.22 * Math.pow(Math.abs(s), 3), 0); });
  add(m.tile, sweep(ridge, [[-0.17, -0.12], [-0.14, 0.24], [0, 0.31], [0.14, 0.24], [0.17, -0.12]]));
  add(m.snow, sweep(ridge, [[-0.19, 0.16], [-0.17, 0.36], [0, 0.5], [0.17, 0.36], [0.19, 0.16]], (a, b, i, k) => [a, b + (k > 0 && k < 4 ? (noise(i * 0.6, seed) - 0.5) * 0.12 : 0)]));
  for (const s of [1, -1]) add(m.tile, box(0.1, 0.5, 0.42).applyMatrix4(M(s * (Wg + 0.05), H + 0.08, 0)));
  return { prof, yAt: (z) => prof(1 - Math.abs(z) / D) };
}

function icicles(m, inst, G, W, D, y, r, dens = 5, skip = () => false) {
  for (const sg of [1, -1]) for (let i = 0; i < W * dens; i++) if (r() < 0.6) { const l = 0.1 + r() ** 3 * 0.55, w = 0.014 + l * 0.045, x = r.range(-W, W) * 0.93; if (skip(x, sg)) continue; inst.icicle.add(G.clone().multiply(M(x, y(x) - 0.1, sg * D, 0, 0, 0, [w, l, w]))); }
}

/** 띠살문 한 짝 */
function latticeDoor(B, m, x, y, z, w, h, ry = 0, lit = true) {
  const at = M(x, y, z, 0, ry), P = (g, a, mat = m.woodIn, c = 0x8a6a4c) => B.add(mat, g, at.clone().multiply(a), c), f = 0.055;
  B.add(lit ? m.glow : m.paleIn, new THREE.PlaneGeometry(w - 0.04, h - 0.04), at.clone().multiply(M(0, h / 2, 0.01)));
  P(box(f, h, 0.06), M(-w / 2 + f / 2, 0, 0.03)); P(box(f, h, 0.06), M(w / 2 - f / 2, 0, 0.03)); P(box(w, f, 0.06), M(0, 0, 0.03)); P(box(w, f, 0.06), M(0, h - f, 0.03)); P(box(w, h * 0.17, 0.045), M(0, 0.02, 0.025));
  const n = Math.max(3, Math.round(w / 0.1)); for (let i = 1; i < n; i++) P(box(0.014, h * 0.82, 0.03), M(-w / 2 + (w * i) / n, h * 0.17, 0.035));
  for (const c of [0.24, 0.55, 0.88]) for (let k = -2; k <= 2; k++) P(box(w - f, 0.013, 0.032), M(0, h * c + k * 0.042, 0.037));
  P(new THREE.TorusGeometry(0.035, 0.007, 5, 12), M(w / 2 - 0.09, h * 0.45, 0.075), m.metal, 0x777777);
}

export function jangdok(B, m, x, y, z, s, r) {
  const pts = [[0.0, 0], [0.24, 0], [0.33, 0.13], [0.39, 0.34], [0.36, 0.56], [0.27, 0.7], [0.3, 0.74], [0.3, 0.77], [0.25, 0.78]].map(([a, b]) => new THREE.Vector2(a * s, b * s)), c = [0xffffff, 0xd8b8a0, 0xb99a88][Math.floor(r() * 3)];
  B.add(m.onggi, new THREE.LatheGeometry(pts, 20), M(x, y, z), c);
  B.add(m.onggi, new THREE.LatheGeometry([[0, 0.17], [0.06, 0.16], [0.08, 0.1], [0.32, 0.06], [0.34, 0]].map(([a, b]) => new THREE.Vector2(a * s, b * s)), 20), M(x, y + 0.77 * s, z), c);
  B.add(m.snow, new THREE.SphereGeometry(0.335 * s, 16, 8, 0, 7, 0, Math.PI / 2), M(x, y + 0.8 * s, z, 0, r() * 6, 0, [1, r.range(0.5, 0.85), 1]));
}
export function firewood(B, m, x, y, z, w, h, ry, r) {
  const at = M(x, y, z, 0, ry); let row = 0;
  for (let yy = 0.09; yy < h; yy += 0.155, row++) for (let xx = -w / 2 + (row % 2) * 0.09; xx < w / 2; xx += 0.18) {
    const q = r.range(0.07, 0.098), g = new THREE.CylinderGeometry(q, q, r.range(0.5, 0.62), 7); g.rotateX(Math.PI / 2);
    B.add(m.woodIn, g, at.clone().multiply(M(xx, yy, r.range(-0.04, 0.04))), 0x8f6f55);
    for (const s of [1, -1]) B.add(m.paleIn, new THREE.CircleGeometry(q * 0.86, 7), at.clone().multiply(M(xx, yy, s * 0.315, 0, s > 0 ? 0 : Math.PI)), 0xe3c69a);
  }
  B.add(m.snow, gridGeo(20, 8, (u, v) => { const a = (u - 0.5) * (w + 0.15), b = (v - 0.5) * 0.78, e = Math.min(1, Math.min(u, 1 - u) * 14, Math.min(v, 1 - v) * 5); return [a, h - 0.03 + (0.14 + 0.07 * noise(a * 3, b * 3 + x)) * Math.sqrt(e), b]; }), at);
}
const snowSlab = (B, m, at, w, d, h = 0.12) => B.add(m.snow, gridGeo(Math.ceil(w * 6), Math.ceil(d * 6), (u, v) => { const a = (u - 0.5) * w, b = (v - 0.5) * d, e = Math.min((w / 2 - Math.abs(a)) / 0.09, (d / 2 - Math.abs(b)) / 0.09, 1); return [a, (h + 0.05 * (noise(a * 2.5 + w, b * 2.5) - 0.5)) * Math.sqrt(Math.max(0, e)) - 0.01, b]; }), at);
export { snowSlab };

/**
 * 마당·담장·살림까지 갖춘 집 한 채.
 * type: giwa(기와집) | choga(초가집) | modern(양철지붕집) | hall(마을회관, sign 필요)
 * x,z 마당 중심 / yw,yd 마당 반폭 / rot 대문이 보는 방향 / gate: roof | twig | open | none / gx 대문 위치 / seed 변화
 */
export function buildHouse(world, h) {
  const { m, height, inst, lights, smokes, addBox, camBox } = world, r = rng(h.seed * 97 + 5), G = new THREE.Group(); G.position.set(h.x, height(h.x, h.z), h.z); G.rotation.y = h.rot; G.updateMatrixWorld(true);
  const B = new Batch(), Gm = G.matrixWorld.clone(), y0 = G.position.y, toW = (x, y, z) => V3(x, y, z).applyMatrix4(Gm);
  const col = (x, z, hx, hz, top, bottom = 0) => { const p = toW(x, 0, z); addBox(p.x, p.z, hx, hz, h.rot, y0 + top, y0 + bottom); };
  const lamp = (x, y, z, i = 1, c = 0xffc288) => { const p = toW(x, y, z); lights.push({ p, i, c, r: 0.5 }); };
  const seat = (x, y, z) => { const p = toW(x, y, z); world.addSeat({ x: p.x, z: p.z, y: p.y, yaw: h.rot }); };
  let bw, bd, zc = -h.yd + 4.2;

  if (h.type === 'giwa') {
    const bay = 1.95; bw = (h.bays * bay) / 2; bd = 1.75; const fy = 0.55, wh = 2.55, eave = 1.15, D = bd + eave, W = bw + eave, H = 2.1;
    const at = M(0, 0, zc), add = (mat, g, a = M(), c = null) => B.add(mat, g, at.clone().multiply(a), c);
    add(m.stoneIn, box(bw * 2 + 1.1, 0.42, bd * 2 + 2.1), M(0, -0.05, 0.5)); for (let i = 0; i < bw * 4; i++) add(m.stone, box(0.46, 0.13, 0.4), M(-bw - 0.28 + i * 0.53, 0.3, bd + 1.4, 0, r.range(-0.04, 0.04)), r.pick([0xffffff, 0xdedad2, 0xc9c5bd]));
    snowSlab(B, m, at.clone().multiply(M(0, 0.4, bd + 1.42)), bw * 2 + 1, 0.42, 0.05);
    col(0, zc + 0.5, bw + 0.55, bd + 1.1, 0.4); col(0, zc, bw, bd, 6.2); camBox(...Object.values(toW(0, 0, zc)), W, D, h.rot, y0 + fy + wh - 0.4, y0 + fy + wh + H);
    const under = fy + wh, eY = under - (0.66 * (eave / D) + 0.34 * (eave / D) ** 2) * H + 0.12;
    for (let i = 0; i <= h.bays; i++) for (const s of [1, -1]) { add(m.stoneIn, box(0.36, 0.17, 0.36), M(-bw + i * bay, 0.36, s * bd)); add(m.woodIn, box(0.21, wh, 0.21), M(-bw + i * bay, fy - 0.03, s * bd), 0xb08a68); }
    for (const s of [1, -1]) { add(m.woodIn, box(bw * 2 + 0.5, 0.24, 0.17), M(0, under - 0.24, s * bd), 0xa07c5c); add(m.woodIn, box(bw * 2, 0.17, 0.16), M(0, fy, s * bd), 0x957252); add(m.woodIn, box(0.17, 0.24, bd * 2 + 0.4), M(s * bw, under - 0.24, 0), 0xa07c5c); }
    const wall = (x, z, w, ry, y = fy, hh = wh - 0.2) => { add(m.plaster, box(w, hh, 0.11), M(x, y, z, 0, ry)); add(m.woodIn, box(w, 0.1, 0.15), M(x, y + 0.82, z, 0, ry), 0x957252); add(m.woodIn, box(w, 0.1, 0.15), M(x, y + hh - 0.42, z, 0, ry), 0x957252); };
    const open = Math.floor(h.bays / 2);
    for (let i = 0; i < h.bays; i++) {
      const x = -bw + bay * (i + 0.5), w = bay - 0.2; wall(x, -bd, w, 0);
      if (i === open) { // 대청마루
        add(m.paleIn, box(w + 0.1, 0.08, bd * 1.7), M(x, fy + 0.18, bd * 0.12), 0xc79c6b); add(m.plaster, box(w, wh - 0.2, 0.08), M(x, fy, -bd * 0.72)); for (const s of [-1, 1]) add(m.plaster, box(0.08, wh, bd * 1.7), M(x + s * w * 0.53, fy, 0.1));
        for (const s of [-1, 1]) latticeDoor(B, m, x + s * 0.4, fy + 0.35, zc - bd * 0.72 + 0.06, 0.76, 1.75);
        add(m.paleIn, box(1.0, 0.3, 0.5), M(x, fy + 0.26, -bd * 0.35), 0x8a4d2c); for (let k = 0; k < 2; k++) add(m.paint, cyl(0.05, 0.06, 0.07, 10), M(x - 0.2 + k * 0.35, fy + 0.56, -bd * 0.35), 0xd9ddd6); lamp(x, fy + 1.9, zc + 0.2, 1.1);
      } else if ((i + h.seed) % 3 === 1 && h.bays > 3) { wall(x, bd, w, 0); latticeDoor(B, m, x, fy + 0.93, zc + bd + 0.05, 0.95, 0.92); }
      else { add(m.plaster, box(w, 0.55, 0.12), M(x, fy + 1.95, bd)); add(m.plaster, box((w - 1.36) / 2, 1.9, 0.12), M(x - w / 2 + (w - 1.36) / 4, fy + 0.1, bd)); add(m.plaster, box((w - 1.36) / 2, 1.9, 0.12), M(x + w / 2 - (w - 1.36) / 4, fy + 0.1, bd)); add(m.woodIn, box(1.46, 0.1, 0.17), M(x, fy + 1.98, bd)); for (const s of [-1, 1]) latticeDoor(B, m, x + s * 0.34, fy + 0.22, zc + bd + 0.03, 0.67, 1.78); add(m.dark, box(w, wh - 0.4, 0.02), M(x, fy + 0.1, bd - 0.1)); }
    }
    for (const s of [1, -1]) { wall(s * bw, -bd / 2, bd - 0.2, Math.PI / 2); wall(s * bw, bd / 2, bd - 0.2, Math.PI / 2); add(m.woodIn, box(0.2, wh, 0.2), M(s * bw, fy, 0), 0xb08a68); }
    latticeDoor(B, m, bw + 0.07, fy + 0.95, zc + bd / 2, 0.8, 0.85, Math.PI / 2);
    // 툇마루, 댓돌, 고무신
    for (let i = 0; i < bw * 8; i++) add(m.paleIn, box(0.235, 0.055, 0.86), M(-bw + 0.13 + i * 0.25, fy + 0.2, bd + 0.55), r.pick([0xd3aa7a, 0xc69c6c, 0xb98f61])); add(m.woodIn, box(bw * 2, 0.14, 0.09), M(0, fy + 0.08, bd + 0.95));
    for (let i = 0; i <= h.bays; i++) add(m.woodIn, box(0.12, 0.42, 0.12), M(clamp(-bw + i * bay, -bw + 0.1, bw - 0.1), 0.36, bd + 0.9)); col(0, zc + bd + 0.5, bw, 0.5, fy + 0.25); for (let i = 1; i < h.bays; i++) for (const s of [-1, 1]) seat(-bw + i * bay + s * 0.34, fy + 0.255, zc + bd + 0.74);
    for (const i of [open, 0]) { const x = -bw + bay * (i + 0.5); add(m.stoneIn, box(0.95, 0.2, 0.38), M(x, 0.36, bd + 1.22)); for (let k = 0; k < 4; k++) if (i === open || k < 2) { add(m.paintIn, new THREE.SphereGeometry(1, 10, 6, 0, 7, 0, 1.75), M(x - 0.27 + k * 0.1 + (k > 1 ? 0.14 : 0), 0.59, bd + 1.2, 0, 0, 0, [0.045, 0.055, 0.125]), k > 1 ? 0xf0eee8 : 0x2b2c30); add(m.dark, new THREE.SphereGeometry(1, 8, 5), M(x - 0.27 + k * 0.1 + (k > 1 ? 0.14 : 0), 0.622, bd + 1.17, 0, 0, 0, [0.028, 0.022, 0.06])); } }
    const roof = hanokRoof(B, m, { W, D, H, t0: 0.46, Wg: bw - 0.05, seed: h.seed, eave }, M(0, eY, zc));
    icicles(m, inst, Gm.clone().multiply(M(0, 0, zc)), W, D, (x) => eY + 0.45 * Math.abs(x / W) ** 3.5, r);
    lamp(-bw + bay * 0.5, 2.45, zc + bd + 0.45, 0.8); lamp(bw - bay * 0.5, 2.45, zc + bd + 0.45, 0.8);
    // 굴뚝
    const cx = bw + 0.9, cz = zc - bd * 0.6; B.add(m.stoneIn, box(0.62, 2.7, 0.62), M(cx, 0, cz), 0xc7a58c); for (let i = 0; i < 9; i++) B.add(m.tile, box(0.7, 0.05, 0.7), M(cx, 0.25 + i * 0.29, cz)); B.add(m.stone, box(0.84, 0.12, 0.84), M(cx, 2.7, cz)); B.add(m.dark, box(0.36, 0.2, 0.36), M(cx, 2.8, cz)); snowSlab(B, m, M(cx, 2.82, cz), 0.8, 0.8, 0.1); col(cx, cz, 0.36, 0.36, 3); smokes.push(toW(cx, 3.05, cz));
    void roof;
  } else if (h.type === 'choga') {
    bw = 3.4; bd = 1.65; const fy = 0.32, wh = 2.15, at = M(0, 0, zc), add = (mat, g, a = M(), c = null) => B.add(mat, g, at.clone().multiply(a), c), W = bw + 0.95, D = bd + 0.95, H = 1.75, eY = fy + wh - 0.28;
    add(m.stoneIn, box(bw * 2 + 0.9, 0.36, bd * 2 + 1.4), M(0, -0.03, 0.3), 0xc9b79c); col(0, zc + 0.3, bw + 0.45, bd + 0.7, 0.33); col(0, zc, bw, bd, 4.4); camBox(...Object.values(toW(0, 0, zc)), W, D, h.rot, y0 + eY - 0.3, y0 + eY + H);
    add(m.mud, box(bw * 2, wh, 0.2), M(0, fy, -bd)); for (const s of [1, -1]) add(m.mud, box(0.2, wh + 0.35, bd * 2 + 0.22), M(s * bw, fy, 0));
    const bay = (bw * 2) / 3; for (let i = 0; i <= 3; i++) add(m.woodIn, cyl(0.105, 0.09, wh, 9), M(-bw + i * bay, fy, bd + 0.02), 0xa58362); add(m.woodIn, box(bw * 2 + 0.3, 0.17, 0.17), M(0, fy + wh - 0.17, bd), 0xa58362); add(m.woodIn, box(bw * 2, 0.12, 0.16), M(0, fy, bd));
    for (let i = 0; i < 3; i++) { const x = -bw + bay * (i + 0.5); add(m.mud, box(bay, wh, 0.12), M(x, fy, bd - 0.08)); if (i === 2) { for (let k = 0; k < 6; k++) add(m.woodIn, box(0.2, 1.75, 0.05), M(x - 0.52 + k * 0.21, fy + 0.1, bd + 0.03), r.pick([0x9a7a5c, 0x83654a])); for (const q of [0.4, 1.4]) add(m.woodIn, box(1.25, 0.09, 0.06), M(x, fy + q, bd + 0.07), 0x6d523b); }
      else { for (const s of i ? [-1, 1] : [0]) latticeDoor(B, m, x + s * 0.34, fy + 0.18, zc + bd + 0.02, 0.68, 1.55); add(m.paleIn, box(bay - 0.3, 0.07, 0.6), M(x, fy + 0.22, bd + 0.4), 0xb98f61); add(m.woodIn, box(0.1, 0.25, 0.1), M(x - 0.8, fy, bd + 0.6)); add(m.woodIn, box(0.1, 0.25, 0.1), M(x + 0.8, fy, bd + 0.6)); for (const s of [-1, 1]) seat(x + s * 0.36, fy + 0.29, zc + bd + 0.48); } }
    latticeDoor(B, m, bw + 0.11, fy + 0.8, zc, 0.6, 0.6, Math.PI / 2);
    for (let i = 0; i < 9; i++) { const g = tube([V3(0, 0, 0), V3(0.02, -0.25, 0.01), V3(-0.01, -0.55, 0)], 0.03, 5); add(m.straw, g, M(-bw + 0.5 + i * 0.13, fy + wh - 0.25, bd + 0.16)); } // 시래기
    for (let i = 0; i < 5; i++) add(m.paintIn, sph(0.045, 7, 5), M(-bw + 1.95 + (i % 2) * 0.05, fy + wh - 0.4 - i * 0.12, bd + 0.16), 0xa8231a);
    // 초가지붕: 둥근 이엉
    const P = (a, q, dy = 0, grow = 0) => { const c = Math.cos(a), s = Math.sin(a), e = 0.62, x = Math.sign(c) * Math.abs(c) ** e * (W + grow), z = Math.sign(s) * Math.abs(s) ** e * (D + grow); const rr = q; const wob = (noise(x * rr * 0.9 + h.seed * 7, z * rr * 0.9) - 0.5) * 0.16; return [x * rr, eY + 0.34 + H * (1 - rr ** 2.1) * (1 + 0.05 * Math.cos(a * 2)) + wob + dy, z * rr]; };
    add(m.straw, gridGeo(72, 12, (u, v) => P(u * 6.2832, 1 - v * 0.999)), M(), 0xdac49c);
    add(m.straw, gridGeo(96, 3, (u, v) => { const p = P(u * 6.2832, 1); const t = v; return [p[0] * (1 - 0.03 * t), p[1] - t * 0.42 + noise(u * 200, t * 3) * 0.05 * t, p[2] * (1 - 0.03 * t)]; }, { orient: () => [0, eY + 0.1, 0], uv: (u, v) => [u * 18, v * 0.42] }), M(), 0xe2c998);
    add(m.straw, gridGeo(72, 3, (u, v) => { const p = P(u * 6.2832, 1 - v * 0.55); return [p[0] * 0.97, eY - 0.08 + v * 0.35, p[2] * 0.97]; }), M(), 0x9a835c);
    for (let i = 0; i < 520; i++) { const a = r() * 6.2832, p = P(a, 0.985); inst.straw.add(Gm.clone().multiply(M(p[0], p[1] - 0.33 + r() * 0.12, p[2] + zc, r.range(-0.3, 0.3), r() * 6, Math.PI + r.range(-0.3, 0.3), [1, r.range(0.12, 0.28), 1])), r.pick([0xc9ab74, 0xa88b58, 0xe0c690])); }
    add(m.snow, gridGeo(110, 18, (u, v) => { const a = u * 6.2832, q = 0.985 - v * 0.985, n = noise(Math.cos(a) * 5 * q + h.seed, Math.sin(a) * 5 * q), e = ss(0, 0.13 + 0.12 * n, v); return P(a, q, lerp(-0.05, 0.25 + 0.06 * n, Math.sqrt(e))); }), M());
    for (let i = -4; i <= 4; i++) { const x = i * W * 0.21; for (const s of [1, -1]) { const zz = D * (1 - Math.abs(x / W) ** 3.2) ** 0.31; add(m.straw, tube([V3(x, eY + 0.5, s * (zz - 0.1)), V3(x, eY + 0.28, s * (zz + 0.03)), V3(x, eY - 0.1, s * (zz + 0.02))], 0.018, 5), M(), 0x8f7446); add(m.stoneIn, sph(0.07, 7, 5), M(x, eY - 0.15, s * (zz + 0.02))); } }
    icicles(m, inst, Gm.clone().multiply(M(0, 0, zc)), W * 0.75, D + 0.02, () => eY - 0.02, r, 3); lamp(-bw + bay * 0.5, 2.1, zc + bd + 0.35, 0.8); lamp(0, 2.1, zc + bd + 0.35, 0.7);
    const cx = -bw - 0.6, cz = zc - 0.8; B.add(m.mud, cyl(0.3, 0.24, 2.2, 12), M(cx, 0, cz)); for (let i = 0; i < 16; i++) inst.rock.add(Gm.clone().multiply(M(cx + Math.cos(i * 2.4) * 0.27, 0.15 + i * 0.12, cz + Math.sin(i * 2.4) * 0.27, 0, i, 0, 0.11)), 0xa9a49a); B.add(m.onggi, cyl(0.19, 0.17, 0.5, 12), M(cx, 2.15, cz)); col(cx, cz, 0.3, 0.3, 2.6); smokes.push(toW(cx, 2.8, cz));
  } else modern();

  function modern() {
    const hall = h.type === 'hall'; bw = hall ? 4.6 : 4; bd = hall ? 2.8 : 2.5; zc = -h.yd + 3.6; const fy = 0.35, wh = hall ? 2.9 : 2.6, ev = 0.6, D = bd + ev, W = bw + 0.45, H = hall ? 1.35 : 1.5, at = M(0, 0, zc), add = (mat, g, a = M(), c = null) => B.add(mat, g, at.clone().multiply(a), c), wm = hall ? m.brick : m.plaster, wc = hall ? null : h.wall, eY = fy + wh - H * (ev / D) + 0.05, Y = (z) => eY + H * (1 - Math.abs(z) / D);
    add(m.conc, box(bw * 2 + 0.4, 0.38, bd * 2 + 2), M(0, -0.03, 0.8)); col(0, zc + 0.8, bw + 0.2, bd + 1, 0.35); col(0, zc, bw, bd, 5); camBox(...Object.values(toW(0, 0, zc)), W, D, h.rot, y0 + eY - 0.2, y0 + eY + H);
    for (const s of [1, -1]) { add(wm, box(bw * 2, wh, 0.18), M(0, fy, s * (bd - 0.09)), wc); add(wm, box(0.18, wh, bd * 2 - 0.36), M(s * (bw - 0.09), fy, 0), wc); add(wm, gridGeo(8, 2, (u, v) => { const z = (u * 2 - 1) * bd; return [s * bw, lerp(fy + wh - 0.05, Y(z) - 0.05, v), z]; }, { orient: () => [0, 0, 0], uv: (u, v, p) => [p[2], p[1]] }), M(), wc); }
    if (!hall) add(m.concIn, box(bw * 2 + 0.03, 0.6, bd * 2 + 0.03), M(0, fy, 0), 0xb9b4a8);
    for (const sg of [1, -1]) {
      add(m.paint, gridGeo(2, 2, (u, v) => [(u * 2 - 1) * W, eY + H * v, sg * D * (1 - v)]), M(), h.roof); add(m.concIn, flip(gridGeo(2, 2, (u, v) => [(u * 2 - 1) * W, eY + H * v - 0.09, sg * D * (1 - v)])), M(), 0xc9c6bd);
      const a = Math.atan2(H, D), L = Math.hypot(H, D); for (const q of [-1, 1]) add(m.paint, box(0.05, 0.17, L + 0.05), M(q * (W + 0.005), eY + H / 2 - 0.13, sg * D / 2, sg * a, 0, 0), h.roof); for (let x = -W + 0.06; x <= W; x += 0.24) add(m.paint, box(0.045, 0.05, L), M(x, eY + H / 2 - 0.02, sg * D / 2, sg * a, 0, 0), h.roof);
      add(m.paint, box(W * 2, 0.16, 0.05), M(0, eY - 0.13, sg * D), h.roof); add(m.metal, box(W * 2 + 0.02, 0.1, 0.13), M(0, eY - 0.142, sg * (D + 0.091)), 0xe6e6e0);
      add(m.snow, gridGeo(90, 25, (u, q) => { const [low, v] = lip(25, q), x = (u * 2 - 1) * W, z = D * (1 - v), n = noise(x * 1.1 + h.seed * 9, z * 1.1) * 0.7 + noise(x * 3, z * 3) * 0.3; return [x, eY + H * v + (low ? -0.04 : lerp(-0.06, 0.24, ss(-0.02, 0.2, v + (n - 0.62) * 0.7)) * (1 - ss(0.965, 1, Math.abs(u * 2 - 1)) * 1.1)), sg * z]; }));
    }
    add(m.paint, sweep([V3(-W, eY + H, 0), V3(0, eY + H, 0), V3(W, eY + H, 0)], [[-0.16, -0.05], [-0.1, 0.07], [0.1, 0.07], [0.16, -0.05]]), M(), h.roof);
    const win = (x, y, z, w, hh, ry = 0) => { const q = M(x, y, z, 0, ry), p = (g, a, mat = m.paintIn, c = 0xe9ebe9) => add(mat, g, q.clone().multiply(a), c); B.add(m.window, new THREE.PlaneGeometry(w, hh), at.clone().multiply(q).multiply(M(0, hh / 2, 0.02))); for (const s of [-1, 0, 1]) p(box(0.06, hh, 0.08), M(s * (w / 2 - 0.03), 0, 0.03)); for (const t of [0, hh - 0.06]) p(box(w, 0.06, 0.08), M(0, t, 0.03)); p(box(w + 0.2, 0.07, 0.2), M(0, -0.08, 0.08), m.conc, 0xffffff); snowSlab(B, m, at.clone().multiply(q).multiply(M(0, -0.01, 0.1)), w + 0.16, 0.16, 0.06); };
    win(-bw * 0.55, fy + 0.85, bd, 1.9, 1.25); win(bw * 0.62, fy + 0.95, bd, 1.3, 1.1); win(bw, fy + 1, 0.4, 1.2, 1, Math.PI / 2); win(-bw, fy + 1, -0.4, 1.2, 1, -Math.PI / 2);
    // 현관
    add(m.paintIn, box(1.0, 2.1, 0.08), M(0.25, fy, bd + 0.03), hall ? 0x3a4a52 : 0x6d4028); add(m.window, new THREE.PlaneGeometry(0.42, 1.1), M(0.25, fy + 1.25, bd + 0.075)); add(m.metal, sph(0.04, 8, 6), M(0.62, fy + 1, bd + 0.12)); add(m.conc, box(1.9, 0.1, 1.3), M(0.25, fy + 2.1, bd + 0.6)); snowSlab(B, m, at.clone().multiply(M(0.25, fy + 2.2, bd + 1.01)), 1.88, 0.46, 0.12); for (const s of [-1, 1]) add(m.metal, cyl(0.035, 0.035, 2.1, 8), M(0.25 + s * 0.85, fy, bd + 1.12)); lamp(0.25, fy + 1.98, zc + bd + 0.6, 1.1, 0xffc288); lamp(-bw * 0.55, 1.7, zc + bd + 0.6, 0.8, 0xffc288);
    // LPG 통, 보일러 연통, 위성 안테나
    for (let i = 0; i < 2; i++) { add(m.paint, new THREE.CapsuleGeometry(0.17, 0.75, 5, 14), M(bw + 0.28, fy + 0.25, -bd + 0.4 + i * 0.4), 0x8d9299); add(m.metal, cyl(0.07, 0.07, 0.12, 8), M(bw + 0.28, fy + 0.78, -bd + 0.4 + i * 0.4)); }
    add(m.metal, tube([V3(-bw, fy + 1.9, -1.4), V3(-bw - 0.4, fy + 1.9, -1.4), V3(-bw - 0.45, fy + 2.1, -1.4), V3(-bw - 0.45, fy + 3.3, -1.4)], 0.07, 9)); add(m.metal, cyl(0.12, 0.02, 0.12, 10), M(-bw - 0.45, fy + 3.36, -1.4)); smokes.push(toW(-bw - 0.45, fy + 3.5, zc - 1.4));
    twoSided(add, m.metal, () => new THREE.SphereGeometry(0.42, 20, 6, 0, 6.2832, 0, 0.75), M(bw - 0.3, eY + 0.75, bd - 0.2, -2.1, 0.5, 0), 0xe8e8e8, 0xc2c6ca); add(m.metal, cyl(0.025, 0.025, 0.6, 6), M(bw - 0.3, eY + 0.2, bd - 0.15));
    add(m.paint, box(0.8, 0.55, 0.3), M(-bw * 0.55, fy, bd + 0.35), 0xe4e6e4); add(m.dark, new THREE.CircleGeometry(0.2, 16), M(-bw * 0.55 - 0.12, fy + 0.28, bd + 0.505)); icicles(m, inst, Gm.clone().multiply(M(0, 0, zc)), W, D + 0.1, () => eY - 0.05, r, 5, (x, s) => s > 0 && Math.abs(x - 0.25) < 1.05);
    if (hall) {
      const t = new THREE.MeshStandardMaterial({ map: T.sign(h.sign ?? ['마을회관'], { w: 1024, h: 256, size: 118, bg: '#f4f0e4', fg: '#2c4636', border: '#3f7a62' }), roughness: 0.7 }); B.add(t, box(3.4, 0.85, 0.08), M(0.25, fy + 2.26, zc + bd + 1.2)); const uv = B.map.get(t)[0].attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3.4, uv.getY(i) / 0.85);
      const fx = -bw + 0.1, fz = zc + bd + 2.6; B.add(m.metal, cyl(0.045, 0.035, 6.5, 8), M(fx, 0, fz), 0xffffff); B.add(m.metal, sph(0.09), M(fx, 6.55, fz), 0xd8b04a); B.add(m.cloth, gridGeo(14, 6, (u, v) => [fx + 0.05 + u * 1.15, 6.3 - v * 0.75 - u * u * 0.28, fz + Math.sin(u * 7) * 0.09 * u], { orient: () => [fx, 0, 0] }), null, 0x2f8f5b); col(fx, fz, 0.08, 0.08, 6);
      for (let i = 0; i < 3; i++) { B.add(m.pale, box(1.5, 0.06, 0.105), M(2.9, 0.79, zc + bd + 1.035 + i * 0.115)); } B.add(m.stone, box(0.12, 0.44, 0.3), M(2.3, 0.35, zc + bd + 1.15)); B.add(m.stone, box(0.12, 0.44, 0.3), M(3.5, 0.35, zc + bd + 1.15)); snowSlab(B, m, M(2.9, 0.85, zc + bd + 1.15), 1.46, 0.32, 0.1); col(2.9, zc + bd + 1.15, 0.75, 0.18, 0.92); for (const s of [-1, 1]) seat(2.9 + s * 0.36, 0.91, zc + bd + 1.15);
    }
  }

  // ── 마당 살림
  const { yw, yd } = h;
  if (h.type !== 'hall') {
    const jx = yw - 2, jz = yd - 1.9 - (h.rot ? 0 : 0.2); B.add(m.stone, box(2.7, 0.2, 1.7), M(jx, 0, jz)); snowSlab(B, m, M(jx, 0.2, jz), 2.65, 1.65, 0.05); for (let j = 0; j < 2; j++) for (let i = 0; i < 4 - j; i++) if (r() < 0.93) jangdok(B, m, jx - 0.95 + i * 0.64 + j * 0.2, 0.2, jz + (j - 0.5) * -0.75, j ? r.range(0.75, 0.95) : r.range(0.5, 0.72), r); col(jx, jz, 1.35, 0.85, 1.1);
    firewood(B, m, -yw + 1.0, 0, zc + 0.6, 2.2, 1.15, Math.PI / 2, r); col(-yw + 1.0, zc + 0.6, 0.38, 1.15, 1.3);
    if (h.type !== 'modern') { const px = -yw * 0.42, pz = yd - 2.4; for (let i = 0; i < 9; i++) B.add(m.pale, box(0.2, 0.05, 1.4), M(px - 0.88 + i * 0.22, 0.42, pz)); for (const a of [-1, 1]) for (const b of [-1, 1]) B.add(m.wood, box(0.1, 0.42, 0.1), M(px + a * 0.85, 0, pz + b * 0.55)); B.add(m.wood, box(1.95, 0.1, 0.07), M(px, 0.32, pz + 0.6)); snowSlab(B, m, M(px, 0.47, pz), 1.96, 1.38, 0.12); col(px, pz, 1, 0.7, 0.56); for (const s of [-1, 1]) seat(px + s * 0.42, 0.56, pz + 0.44); }
    const bx = 1.2, bz = zc + bd + 1.9; for (let i = 0; i < 14; i++) B.add(m.straw, tube([V3(bx, 0.95, bz + 0.4), V3(bx + r.range(-0.16, 0.16), 0.02, bz + 0.3 + r.range(-0.1, 0.1))], 0.012, 4)); 
  } else for (const [x, z] of [[4.5, 4.5]]) { void x; void z; }

  // ── 담장
  if (h.gate !== 'none') {
    const gw = h.gate === 'roof' ? 1.45 : 1.3, gx = h.gx, roofed = h.type === 'giwa', wallH = roofed ? 1.45 : h.type === 'modern' ? 1.15 : 1.2, hw = 0.24;
    const segs = [[[-yw, -yd], [yw, -yd]], [[yw, -yd], [yw, yd]], [[yw, yd], [gx + gw, yd]], [[gx - gw, yd], [-yw, yd]], [[-yw, yd], [-yw, -yd]]];
    for (const [[ax, az], [bx, bz]] of segs) {
      const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 0.5), dx = (bx - ax) / L, dz = (bz - az) / L, ang = Math.atan2(dx, dz); col((ax + bx) / 2, (az + bz) / 2, Math.abs(bx - ax) / 2 + hw, Math.abs(bz - az) / 2 + hw, wallH + 0.25);
      const top = Array.from({ length: n + 1 }, (_, i) => V3(ax + (dx * L * i) / n, wallH + (noise(i * 0.7 + ax, az) - 0.5) * 0.07, az + (dz * L * i) / n)), low = top.map((p) => V3(p.x, 0, p.z));
      B.add(m.mud, solidSweep(low, [[-hw * 0.72, -0.3], [-hw * 0.72, wallH - 0.05], [hw * 0.72, wallH - 0.05], [hw * 0.72, -0.3]]), null, 0xb9a68c);
      for (let y = 0.1, row = 0; y < wallH - 0.08; y += 0.225, row++) for (let d = (row % 2) * 0.16 + 0.1; d < L; ) { const w = r.range(0.24, 0.44); for (const s of [1, -1]) { const X = ax + dx * (d + w / 2) - dz * s * hw * 0.62, Z = az + dz * (d + w / 2) + dx * s * hw * 0.62; inst.rock.add(Gm.clone().multiply(M(X, y + r.range(-0.02, 0.02), Z, r.range(-0.12, 0.12), ang + r.range(-0.12, 0.12), r.range(-0.1, 0.1), [r.range(0.12, 0.16), r.range(0.135, 0.16), w * 0.62])), r.pick([0xb6b0a4, 0x9c978d, 0x8b877f, 0xc4bba9, 0xa59a88])); } d += w; }
      if (roofed) { B.add(m.tile, solidSweep(top, [[-0.42, 0.02], [0, 0.24], [0.42, 0.02], [0.4, -0.04], [-0.4, -0.04]])); for (const s of [1, -1]) { for (let d = 0.1; d < L; d += 0.24) { const X = ax + dx * d, Z = az + dz * d; B.add(m.tile, tube([V3(X, wallH + 0.26, Z), V3(X - dz * s * 0.43, wallH + 0.035, Z + dx * s * 0.43)], 0.05, 6)); } } }
      const w0 = roofed ? 0.36 : hw + 0.05, b0 = roofed ? 0.08 : 0.0, h1 = roofed ? 0.4 : 0.24;
      B.add(m.snow, solidSweep(top, [[-w0, b0 - 0.06], [-w0 * 0.96, b0 + 0.07], [-w0 * 0.55, h1 * 0.9], [0, h1 + 0.03], [w0 * 0.55, h1 * 0.9], [w0 * 0.96, b0 + 0.07], [w0, b0 - 0.06]], (a, b, i, k, nn) => { const e = i === 0 || i === nn - 1 ? 0.75 : 1; const q = noise(i * 0.55 + ax * 3, k * 0.6 + az); return [a * (0.85 + 0.3 * q) * e, k === 0 || k === 6 ? b : b * e + (q - 0.5) * 0.1]; }));
    }
    // 모서리: 두 담이 만나는 틈을 돌과 눈으로 메운다
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const X = a * yw, Z = b * yd; for (let y = 0.1; y < wallH - 0.05; y += 0.225) inst.rock.add(Gm.clone().multiply(M(X + a * 0.09, y + r.range(-0.02, 0.02), Z + b * 0.09, r.range(-0.1, 0.1), r() * 6, r.range(-0.1, 0.1), [r.range(0.19, 0.22), 0.15, r.range(0.19, 0.22)])), r.pick([0xb6b0a4, 0x9c978d, 0x8b877f, 0xa59a88]));
      const w = roofed ? 0.45 : 0.33, sy = wallH + (roofed ? 0.04 : -0.05); if (roofed) B.add(m.tile, box(0.84, 0.08, 0.84), M(X, wallH - 0.03, Z)); B.add(m.snow, new THREE.SphereGeometry(1, 20, 8, 0, 7, 0, Math.PI / 2), M(X, sy, Z, 0, 0, 0, [w, roofed ? 0.41 : 0.33, w])); B.add(m.snow, flip(new THREE.CircleGeometry(w, 20)), M(X, sy, Z, -Math.PI / 2));
    }
    if (h.gate === 'roof') { for (const s of [-1, 1]) { B.add(m.woodIn, box(0.24, 2.5, 0.24), M(gx + s * 1.2, 0, yd), 0xa07c5c); col(gx + s * 1.25, yd, 0.2, 0.25, 3); B.add(m.woodIn, box(1.02, 1.95, 0.07), M(gx + s * 1.14, 0.16, yd - 0.62, 0, s * 1.35), 0x9a7450); for (const q of [0.45, 1.1, 1.75]) B.add(m.metal, box(0.95, 0.05, 0.1), M(gx + s * 1.14, q, yd - 0.62, 0, s * 1.35), 0x55504a); } B.add(m.woodIn, box(2.7, 0.24, 0.26), M(gx, 2.35, yd)); B.add(m.woodIn, box(2.4, 0.12, 0.2), M(gx, 0, yd)); hanokRoof(B, m, { W: 2.0, D: 1.05, H: 0.85, t0: 0, lift: 0.14, seed: h.seed + 20, wallX: 1.25, eave: 0.8, snowT: 0.17 }, M(gx, 2.42, yd)); camBox(...Object.values(toW(gx, 0, yd)), 2, 1.05, h.rot, y0 + 2.4, y0 + 3.4); lamp(gx, 2.15, yd + 0.5, 0.8); }
    else if (h.gate === 'twig') for (const s of [-1, 1]) { B.add(m.wood, cyl(0.09, 0.07, 1.75, 8), M(gx + s * 1.25, 0, yd)); col(gx + s * 1.3, yd, 0.12, 0.15, 1.8); if (s > 0) { for (let i = 0; i < 15; i++) B.add(m.wood, tube([V3(0, r.range(0, 0.1), 0), V3(r.range(-0.03, 0.03), 0.7, 0.02), V3(r.range(-0.04, 0.04), r.range(1.25, 1.55), 0)], 0.018, 5), M(gx + 1.2, 0, yd - 0.12 - i * 0.085)); for (const q of [0.35, 1.05]) B.add(m.wood, box(0.05, 0.05, 1.35), M(gx + 1.17, q, yd - 0.72)); } }
    else for (const s of [-1, 1]) { B.add(h.type === 'modern' ? m.brick : m.stone, box(0.5, 1.7, 0.5), M(gx + s * 1.4, -0.1, yd)); B.add(m.conc, box(0.6, 0.1, 0.6), M(gx + s * 1.4, 1.6, yd)); snowSlab(B, m, M(gx + s * 1.4, 1.7, yd), 0.6, 0.6, 0.2); col(gx + s * 1.4, yd, 0.27, 0.27, 1.9); }
  }
  B.build(G); world.scene.add(G); return G;
}
