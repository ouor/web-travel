import * as THREE from 'three';
import { Batch, fbm, gridGeo, Inst, lerp, M, noise, rng, rockGeo, ss, tube, V3 } from '../../lib/util.js';
import { creekDist, creekX, grove, height, inField, inPlot, onStair, SHRINE, stairX, YARD } from './layout.js';

const K = {}, TAU = Math.PI * 2;
/** 잎 카드의 법선을 덩어리 중심에서 바깥으로 돌려 부드럽게 비추고, 안쪽은 어둡게 칠한다 */
function puff(g, c, lift = 0.5, dark = 0.45, R = 1) {
  const n = g.attributes.normal, p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const v = V3(p.getX(i) - c.x, p.getY(i) - c.y, p.getZ(i) - c.z), l = lerp(dark, 1, Math.min(1, v.length() / R)); v.normalize(); v.y += lift; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); col.fill(l, i * 3, i * 3 + 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
/** 풀잎 한 줄기. 밑은 어둡고 끝은 밝다 */
function blade(w, h, bend, dir, x = 0, z = 0, seg = 3, tip = 1.15) {
  const c = Math.cos(dir), s = Math.sin(dir), g = gridGeo(1, seg, (u, v) => { const q = (u - 0.5) * w * (1 - v * v * 0.92), b = bend * v * v * h; return [x + c * q + s * b, h * v * (1 - 0.32 * bend * v), z - s * q + c * b]; });
  const n = g.attributes.normal, p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const t = Math.min(1, p.getY(i) / h), l = lerp(0.3, tip, t); n.setXYZ(i, s * 0.35, 0.9, c * 0.35); col.set([l, l, l * lerp(1, 0.8, t)], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
const tuft = (seed, n, [w0, w1], [h0, h1], bend, R) => { const B = new Batch(), r = rng(seed); for (let i = 0; i < n; i++) { const a = r() * TAU, q = Math.sqrt(r()) * R; B.add(K, blade(r.range(w0, w1), r.range(h0, h1), r.range(bend * 0.4, bend), r() * TAU, Math.cos(a) * q, Math.sin(a) * q)); } return B.geometry(); };

/** 거리에 따라 심는 양을 줄이는 무리. 순서가 뒤섞여 있어 뒤에서부터 빼면 고르게 성겨진다 */
class Meadow {
  constructor(geo, mat, near = 22, far = 75, cell = 12) { Object.assign(this, { geo, mat, near, far, cell, map: new Map(), list: [] }); if (!geo.attributes.color) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3)); }
  add(m, c) { const e = m.elements, k = `${Math.floor(e[12] / this.cell)},${Math.floor(e[14] / this.cell)}`; if (!this.map.has(k)) this.map.set(k, []); this.map.get(k).push([m, c]); }
  build(scene) { const C = new THREE.Color(); for (const l of this.map.values()) { const m = new THREE.InstancedMesh(this.geo, this.mat, l.length); l.forEach(([a, c], i) => { m.setMatrixAt(i, a); m.setColorAt(i, C.set(c)); }); m.receiveShadow = true; m.computeBoundingSphere(); m.matrixAutoUpdate = false; scene.add(m); this.list.push([m, l.length, m.boundingSphere.center]); } this.map.clear(); }
  update(p) { for (const [m, n, c] of this.list) { const d = Math.hypot(c.x - p.x, c.z - p.z) - this.cell * 0.6, k = 1 - ss(this.near, this.far, d); m.count = Math.ceil(n * k * k); m.visible = m.count > 0 && k > 0.02; } }
}

export function cedarGeo(seed, H, R, big) {
  const r = rng(seed), T = new Batch(), F = new Batch(), lean = [r.range(-0.4, 0.4), r.range(-0.4, 0.4)], at = (y) => V3(lean[0] * (y / H) ** 2, y, lean[1] * (y / H) ** 2), rad = (y) => R * (1 - 0.86 * y / H) * (1 + 0.55 * Math.exp(-y / (R * 1.1)));
  const ys = [-0.6, 0, 0.3, 0.7, 1.4, 2.6, 5, 9, 14, 20, H].filter((y) => y <= H), seg = big ? 20 : 10;
  T.add(K, gridGeo(seg, ys.length - 1, (u, v) => { const y = ys[Math.round(v * (ys.length - 1))], a = u * TAU, c = at(Math.max(0, y)), root = Math.exp(-Math.max(0, y) / (R * 0.8)), q = rad(Math.max(0, y)) * (1 + root * 0.3 * Math.sin(a * 5 + seed) + 0.05 * Math.sin(a * 9 + y * 0.4 + seed)); return [c.x + Math.cos(a) * q, y, c.z + Math.sin(a) * q]; }, { orient: (v) => { const y = ys[Math.round(v * (ys.length - 1))]; return [0, y, 0]; }, uv: (u, v, p) => [u * Math.max(1, Math.round(R * 5)), p[1]] }));
  const y0 = H * (big ? 0.34 : 0.3); for (let i = 0; i < (big ? 9 : 5); i++) { const y = r.range(2.5, y0), a = r() * TAU, c = at(y), L = r.range(0.3, 1.1); T.add(K, tube([c, c.clone().add(V3(Math.cos(a) * (rad(y) + L), r.range(-0.2, 0.1), Math.sin(a) * (rad(y) + L)))], [0.05, 0.012], 4)); }
  const n = big ? 120 : 78; for (let i = 0; i < n; i++) { const t = (i + r()) / n, y = lerp(y0, H - 0.6, t ** 0.92), a = i * 2.4 + r.range(-0.3, 0.3), L = lerp(4.1, 0.9, t ** 1.3) * r.range(0.75, 1.15) * (H / 26) * (t < 0.12 ? 0.75 : 1), c = at(y), W = L * r.range(0.42, 0.6);
    const g = gridGeo(2, 1, (u, v) => [u * L + 0.1, y - u * u * L * r.range(0.3, 0.5) + 0.3 * u, (v - 0.5) * W * (1 - u * 0.2)], { uv: (u, v) => [u, v] }); g.rotateY(a); g.translate(c.x, 0, c.z); F.add(K, puff(g, V3(c.x, y - L * 0.3, c.z), 0.55, 0.4, L)); }
  return [T.geometry(), F.geometry()];
}
/** 잎이 넓은 나무. 굵은 가지 끝마다 잎 뭉치가 달린다 */
function broadGeo(seed, H, R) {
  const r = rng(seed), T = new Batch(), F = new Batch(), grow = (p, d, L, q, k) => {
    const pts = [p], rd = [q]; let e = p, v = d.clone(); for (let i = 1; i < 5; i++) { v.add(V3(r.range(-0.28, 0.28), r.range(-0.05, 0.2), r.range(-0.28, 0.28))).normalize(); e = e.clone().addScaledVector(v, L / 4); pts.push(e); rd.push(q * (1 - i * 0.12)); } T.add(K, tube(pts, rd, k > 1 ? 9 : 5));
    if (k) { const n = k > 1 ? 4 : 3, o = r() * 6; for (let i = 0; i < n; i++) { const a = o + (i / n) * TAU, w = V3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(r.range(0.6, 1.1)).add(v).normalize(); grow(pts[4 - (i % 2)], w, L * r.range(0.6, 0.85), q * 0.42, k - 1); } }
    if (k < 2) for (let i = 0; i < 9; i++) { const s = r.range(0.9, 1.5), g = new THREE.PlaneGeometry(s, s); g.applyMatrix4(M(0, 0, 0, r.range(-1.4, 0.3), r() * TAU, r() * 6)); const o = V3(r.range(-0.9, 0.9), r.range(-0.4, 0.6), r.range(-0.9, 0.9)); g.translate(e.x + o.x, e.y + o.y, e.z + o.z); F.add(K, puff(g, V3(p.x * 0.5, H * 0.55, p.z * 0.5), 0.5, 0.5, 2.6)); }
  };
  grow(V3(0, -0.3, 0), V3(r.range(-0.15, 0.15), 1, r.range(-0.15, 0.15)), H * 0.42, R, 2); return [T.geometry(), F.geometry()];
}
function lilyGeo() {
  const B = new Batch(), r = rng(3), G = 0x5f7d34, H = 0.46; B.add(K, tube([V3(0, -0.03, 0), V3(0.01, H * 0.5, 0), V3(0, H, 0.01)], 0.0055, 4), null, G);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, c = V3(Math.cos(a), 0, Math.sin(a)); for (let k = 0; k < 5; k++) { const b = a + (k / 5) * TAU, d = V3(Math.cos(b), 0, Math.sin(b)).multiplyScalar(0.7).add(c.clone().multiplyScalar(0.6)).normalize(), s = V3(-d.z, 0, d.x); B.add(K, gridGeo(1, 4, (u, v) => { const o = 0.075 * Math.sin(v * 2.6), y = 0.035 * v + 0.05 * Math.sin(v * 3.1) - (v > 0.7 ? (v - 0.7) * 0.03 : 0), w = 0.0085 * Math.sin(0.35 + v * 2.6) * (u * 2 - 1); return [c.x * 0.03 + d.x * o + s.x * w, H + y, c.z * 0.03 + d.z * o + s.z * w]; }), null, r.pick([0xc2160f, 0xd8261a, 0xa80f0c])); }
    for (let k = 0; k < 3; k++) { const b = a + r.range(-0.6, 0.6), L = r.range(0.09, 0.14); B.add(K, tube([V3(c.x * 0.02, H + 0.03, c.z * 0.02), V3(Math.cos(b) * L * 0.7, H + 0.05, Math.sin(b) * L * 0.7), V3(Math.cos(b) * L, H + 0.12, Math.sin(b) * L)], 0.0016, 3), null, 0xe0453a); } }
  return B.geometry();
}

/** 벽이나 물건을 타고 오르는 덩굴. p(u,v) 는 표면 점, n 은 바깥 방향. 줄기를 뻗고 줄기를 따라 잎을 단다 */
export class Vines {
  constructor(L) { const g = new THREE.PlaneGeometry(1, 1, 2, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (0.25 - p.getX(i) ** 2 - p.getY(i) ** 2) * 0.24); g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); this.leaf = new Inst(g, L.ivy, true, 24); this.stem = new Batch(); this.L = L; this.o = new THREE.Object3D(); }
  put(p, n, s, r, c) { const o = this.o; o.position.copy(p).addScaledVector(n, 0.06 + r() * 0.07); o.lookAt(p.x + n.x * 2 + r.range(-0.35, 0.35), p.y + n.y * 2 + 0.4 + r.range(-0.2, 0.3), p.z + n.z * 2 + r.range(-0.35, 0.35)); o.rotateZ(r() * TAU); o.scale.setScalar(s); o.updateMatrix(); this.leaf.add(o.matrix.clone(), c ?? r.pick([0xffffff, 0xd9e6b8, 0xb8cc96, 0xf0e2a0, 0xa9bf8a])); }
  /** 사각 벽면: 왼쪽 아래 a 에서 가로 U, 세로 W(벡터)로 펼친 면. cover(u,v)→0~1 */
  sheet(a, U, W, n, count, r, cover = () => 1, s = [0.3, 0.55]) { for (let i = 0; i < count; i++) { const u = r(), v = r(); if (r() < cover(u, v)) this.put(a.clone().addScaledVector(U, u).addScaledVector(W, v), n, r.range(...s), r); } for (let i = 0; i < count / 60; i++) { let u = r(), v = 0; const pts = []; for (let k = 0; k < 16 && v <= 1; k++) { pts.push(a.clone().addScaledVector(U, u).addScaledVector(W, v).addScaledVector(n, 0.02)); u += r.range(-0.16, 0.16) / U.length(); v += r.range(0.04, 0.1); if (r() > cover(u, v) + 0.3) break; } if (pts.length > 2) this.stem.add(this.L.bark, tube(pts, 0.012, 4)); } }
  /** 지붕이나 둔덕 위: at(u,v) 는 점을 돌려준다 */
  over(at, n, count, r, cover = () => 1, s = [0.35, 0.65]) { for (let i = 0; i < count; i++) { const u = r(), v = r(); if (r() < cover(u, v)) this.put(at(u, v), n, r.range(...s), r); } }
  /** 늘어진 덩굴 */
  hang(p, len, r) { const q = [p]; for (let y = 0.25; y < len; y += 0.25) { const t = p.clone().add(V3(Math.sin(y * 2 + p.x) * 0.06, -y, Math.cos(y * 1.7 + p.z) * 0.06)); q.push(t); this.put(t, V3(r.range(-1, 1), 0.1, r.range(-1, 1)).normalize(), r.range(0.14, 0.3), r); } if (q.length > 1) this.stem.add(this.L.bark, tube(q, 0.008, 3)); }
  build(scene) { this.leaf.build(scene); this.stem.build(scene); }
}

/** 모든 식물을 심는다. keep(x,z,pad) 이 거짓인 곳(길·집·물건)은 비운다 */
export function plant(world, L) {
  const { r, scene, addCyl, edge, roadDist } = world, y = height, clear = (x, z, pad) => !inPlot(x, z, pad) && !onStair(x, z, pad + 0.15), fields = [];
  const A = (geo, mat, near, far, cell) => { const q = new Meadow(geo, mat, near, far, cell); fields.push(q); return q; };
  const greens = [0x6f8436, 0x5b7430, 0x83913f, 0x97954b, 0x4d692e], dry = [0xa89a58, 0x8f8a4a, 0xb8a869];

  // ── 삼나무
  const big = [31, 32, 33].map((s, i) => cedarGeo(s, 30 + i * 3, 0.62 + i * 0.12, true)), small = [41, 42, 43].map((s, i) => cedarGeo(s, 22 + i * 3, 0.27 + i * 0.05, false)), pair = ([a, b]) => [new Inst(a, L.bark, true, 48), new Inst(b, L.cedar, true, 48)], bigI = big.map(pair), smallI = small.map(pair), trees = [];
  const cedar = (x, z, set, k) => { const i = Math.floor(r() * 3), at = M(x, y(x, z) - 0.15, z, 0, r() * TAU, 0, k); set[i].forEach((q, j) => q.add(at, j ? r.pick([0xffffff, 0xd8e4c4, 0xbccbb0, 0xe8dfb8]) : 0xffffff)); const R = (set === bigI ? 0.72 + i * 0.13 : 0.34 + i * 0.05) * k; addCyl(x, z, R, y(x, z) + 12); trees.push([x, z, R]); };
  const roomy = (x, z, d) => trees.every((t) => Math.hypot(t[0] - x, t[1] - z) > d + t[2]);
  for (let z = -25; z > -76; z -= 5.6) for (const s of [-1, 1]) { const out = r.range(3.1, 4.2), Z = Math.max(-72.8, z + r.range(-1.2, 1.2)), rest = (Z < -37.4 && Z > -45) || (Z < -56.6 && Z > -63); cedar(stairX(z) + s * (rest ? out + 1.9 : out), Z, bigI, r.range(0.9, 1.2)); } // 층계참에서는 등롱과 여우상을 비켜 선다
  for (const [x, z] of [[-15.5, -77], [15.8, -80], [-16, -100], [15, -101.5], [-5, -103.5], [6.5, -104]]) cedar(x, z, bigI, 1.1);
  for (let i = 0, n = 0; i < 5000 && n < 420; i++) { const x = r.range(-96, 96), z = r.range(-135, 100), g = grove(x, z); if (r() > g || !clear(x, z, 3) || roadDist(x, z) < 3 || Math.abs(x - stairX(z)) < 5 && z < -20 && z > -78 || Math.abs(x - SHRINE.x) < 18 && Math.abs(z - SHRINE.z) < 15 || creekDist(x, z) < 2.4 || inField(x, z, 2) || Math.hypot(x + 43, z + 17) < 9 || !roomy(x, z, edge(x, z) > 1 ? 2.2 : 3)) continue; n++; r() < 0.22 ? cedar(x, z, bigI, r.range(0.75, 1.05)) : cedar(x, z, smallI, r.range(0.75, 1.3)); }
  [...bigI, ...smallI].flat().forEach((q) => q.build(scene));
  // 멀리 산을 덮는 숲
  { const B = new Batch(); for (let i = 0; i < 3; i++) { const g = new THREE.PlaneGeometry(6.6, 14, 1, 3); g.translate(0, 6.6, 0); g.rotateY(i * Math.PI / 3); B.add(K, puff(g, V3(0, 3, 0), 0.5, 0.45, 7)); } const F = new Inst(B.geometry(), L.far, false, 120); for (let i = 0, n = 0; i < 26000 && n < 5200; i++) { const a = r() * TAU, d = 74 + 380 * r() ** 0.8, x = Math.cos(a) * d, z = -15 + Math.sin(a) * d; if (edge(x, z) < 1.25 || roadDist(x, z) < 6 || r() > 0.4 + noise(x * 0.03, z * 0.03)) continue; n++; F.add(M(x, y(x, z) - 0.6, z, 0, r() * 3, 0, r.range(1.1, 2.1) * (d > 200 ? 1.4 : 1)), r.pick([0xffffff, 0xcfdcc0, 0xe6dca8, 0xa9bba4])); } F.build(scene); }

  // ── 마을의 넓은잎나무
  const broad = [51, 52, 53].map((s, i) => pair(broadGeo(s, 7 + i, 0.2 + i * 0.03))).map(([a, b], i) => { b.mat = L.bush; return [a, b]; });
  const tree = (x, z, i, k = 1, c = null) => { const at = M(x, y(x, z), z, 0, r() * TAU, 0, k); broad[i][0].add(at, 0xcfc6b8); broad[i][1].add(at, c ?? r.pick([0xffffff, 0xe6dc9a, 0xd0dcb0])); addCyl(x, z, 0.24 * k, y(x, z) + 5); };
  for (const [x, z, i, k, c] of [[-10.5, 27.5, 0, 1.1], [18.5, 36, 1, 1.05, 0xf0c070], [22.4, 21.4, 2, 1], [-19, 27, 1, 0.9], [-20.5, 12, 2, 0.95], [16, 5.2, 0, 0.85, 0xf2b45e], [-6.4, -8, 1, 0.9, 0xe8d080], [34, 24.8, 2, 1.25, 0xf4cf6a], [27, -7.5, 1, 1.1], [-8.5, 47, 2, 1.1], [13, 47, 0, 1.15], [9, 62, 1, 1.2], [-7, 62, 0, 1.2], [-14, 40, 1, 1], [50, 25, 0, 1.2], [-33, 8, 0, 1], [-50, -6, 1, 1], [-20, -9, 1, 1.1, 0xf0c070], [22, 45, 2, 1.2], [30, 34, 1, 1.2], [40, 30, 0, 1.2]]) tree(x, z, i, k, c);
  for (let i = 0, n = 0; i < 900 && n < 70; i++) { const x = r.range(-70, 70), z = r.range(-20, 96); if (edge(x, z) < 0.72 && !(x > 20 && z > 28) || !clear(x, z, 4) || inField(x, z, 1) || roadDist(x, z) < 4 || creekDist(x, z) < 2.5 || !roomy(x, z, 3)) continue; n++; tree(x, z, n % 3, r.range(0.9, 1.4)); }
  broad.flat().forEach((q) => q.build(scene));

  // ── 대숲
  { const B = new Batch(), F = new Batch(), q = rng(5), H = 11, bend = (h) => 0.9 * (h / H) ** 3; for (let i = 0; i < 24; i++) { const a = (i / 24) * H, b = ((i + 1) / 24) * H, R = lerp(0.052, 0.012, i / 24); B.add(K, tube([V3(bend(a), a - 0.2, 0), V3(bend(b), b - 0.2, 0)], [R * 0.96, R], 7), null, 0xffffff); B.add(K, tube([V3(bend(b), b - 0.222, 0), V3(bend(b), b - 0.2, 0)], R * 1.16, 7), null, 0xe8e2c0); if (i > 9) for (let k = 0; k < 3; k++) { const g = new THREE.PlaneGeometry(1.35, 1.2), an = q() * TAU; g.translate(0.5, -0.35, 0); g.applyMatrix4(M(bend(b), b, 0, q.range(-0.4, 0.4), an, q.range(-0.4, 0.2))); F.add(K, puff(g, V3(bend(b), b - 0.8, 0), 0.6, 0.55, 1.2)); } }
    const S = new Inst(B.geometry(), L.stalk, true, 30), P = new Inst(F.geometry(), L.bamboo, true, 30); let n = 0; for (let i = 0; i < 4000 && n < 330; i++) { const x = r.range(8, 40), z = r.range(-40, -12), k = Math.hypot((x - 23) / 15, (z + 25) / 12); if (k > 1 + (noise(x * 0.3, z * 0.3) - 0.5) * 0.5 || !clear(x, z, 1.6) || roadDist(x, z) < 1 || !roomy(x, z, 0.5)) continue; n++; const at = M(x, y(x, z), z, r.range(-0.07, 0.07), r() * TAU, r.range(-0.07, 0.07), r.range(0.75, 1.15)); S.add(at, r.pick([0x8a9c4e, 0x9fae5c, 0x73893f, 0xb8b36a])); P.add(at, r.pick([0xffffff, 0xe6e0a8, 0xcadba0])); addCyl(x, z, 0.07, y(x, z) + 9); } S.build(scene); P.build(scene); }

  // ── 풀
  const low = A(tuft(1, 16, [0.012, 0.024], [0.12, 0.34], 0.9, 0.24), L.blade, 14, 52, 16), tall = A(tuft(2, 22, [0.014, 0.026], [0.5, 1.15], 0.75, 0.2), L.blade, 26, 90, 22), moss = A(tuft(4, 22, [0.007, 0.012], [0.03, 0.09], 0.7, 0.2), L.blade, 7, 24, 12);
  const plume = A((() => { const B = new Batch(), q = rng(9); for (let i = 0; i < 7; i++) { const d = q() * TAU, h = q.range(1.3, 1.85), g = blade(0.012, h, 0.3, d, q.range(-0.1, 0.1), q.range(-0.1, 0.1), 3, 0.9); B.add(K, g, null, 0xb9a86c); for (let k = 0; k < 7; k++) { const b = blade(0.02, q.range(0.2, 0.34), 1.1, d + q.range(-0.7, 0.7), 0, 0, 2, 1); b.translate(Math.sin(d) * 0.3 * h * 0.85, h * 0.86, Math.cos(d) * 0.3 * h * 0.85); B.add(K, b, null, 0xe8dcc0); } } return B.geometry(); })(), L.blade, 30, 90, 22);
  const fern = A((() => { const B = new Batch(), q = rng(4); for (let i = 0; i < 9; i++) { const l = q.range(0.55, 0.85), g = gridGeo(3, 2, (u, v) => { const s = v * 2 - 1; return [u * l, 0.02 + Math.sin(u * 1.9) * l * 0.55 - Math.abs(s) * 0.03, s * l * 0.24]; }, { uv: (u, v) => [u, v] }); g.rotateY((i / 9) * TAU + q.range(-0.2, 0.2)); B.add(K, puff(g, V3(0, -0.2, 0), 0.7, 0.35, 0.75)); } return B.geometry(); })(), L.fern, 24, 64, 22);
  const herb = A((() => { const B = new Batch(), q = rng(6); for (let i = 0; i < 6; i++) { const g = new THREE.PlaneGeometry(0.5, 0.5); g.applyMatrix4(M(q.range(-0.15, 0.15), q.range(0.12, 0.42), q.range(-0.15, 0.15), -1.1 + q.range(-0.5, 0.5), q() * TAU, q())); B.add(K, puff(g, V3(0, 0, 0), 0.7, 0.4, 0.5)); } return B.geometry(); })(), L.ivy, 24, 66, 22), shrub = A((() => { const B = new Batch(), q = rng(8); for (let i = 0; i < 30; i++) { const a = q() * TAU, e = Math.acos(q.range(-0.1, 1)), R = 0.7, g = new THREE.PlaneGeometry(0.75, 0.75); g.applyMatrix4(M(Math.cos(a) * Math.sin(e) * R, 0.35 + Math.cos(e) * R * 0.85, Math.sin(a) * Math.sin(e) * R, -0.9 + q.range(-0.8, 0.8), q() * TAU, q() * 6)); B.add(K, puff(g, V3(0, 0.1, 0), 0.45, 0.35, 1)); } return B.geometry(); })(), L.bush, 40, 110, 38);
  const lily = A(lilyGeo(), L.blade, 26, 60, 22), put = (q, x, z, s, c, sink = 0.02, tilt = 0) => q.add(M(x, y(x, z) - sink, z, r.range(-tilt, tilt), r() * TAU, r.range(-tilt, tilt), s), c);
  const wet = (x, z) => creekDist(x, z) < 1.3, inside = (x, z) => Math.abs(x) < 62 && z > -112 && z < 92;
  for (let i = 0; i < 74000; i++) {
    const x = r.range(-62, 62), z = r.range(-111, 90); if (!inside(x, z) || !clear(x, z, 0.12) || wet(x, z)) continue;
    const g = grove(x, z), d = roadDist(x, z), n = fbm(x * 0.13, z * 0.13, 3), f = inField(x, z), yard = Math.abs(x - YARD.x) < YARD.hx && Math.abs(z - YARD.z) < YARD.hz, sh = Math.abs(x - SHRINE.x) < 9 && z < -75 && z > -95;
    if (d < 0) { if (noise(x * 2.1, z * 2.1) > (d < -1 ? 0.7 : 0.5) && r() < 0.8) put(low, x, z, r.range(0.4, 0.85), r.pick(greens)); continue; }
    if (sh && Math.abs(x) < 1.6) continue;
    const t = r();
    if (g > 0.55 && r() < g) { if (t < 0.13 * (n > 0.45 ? 1.8 : 0.6)) put(fern, x, z, r.range(0.6, 1.3), r.pick([0xffffff, 0xd8e4b0, 0xb6cc92]), 0.03, 0.15); else if (t < 0.3) put(low, x, z, r.range(0.5, 1), r.pick(greens)); else if (t < 0.34) put(herb, x, z, r.range(0.5, 1), r.pick([0xffffff, 0xcfdcae])); continue; }
    if (f || n > 0.56 && d > 0.7 && !yard) { if (t < 0.36) put(tall, x, z, r.range(0.7, 1.25), r.pick(r() < 0.3 ? dry : greens)); else if (t < 0.43) put(plume, x, z, r.range(0.75, 1.1), 0xffffff); else if (t < 0.5) put(herb, x, z, r.range(0.8, 1.5), r.pick([0xffffff, 0xe4dfa0])); else put(low, x, z, r.range(0.9, 1.6), r.pick(greens)); continue; }
    if (t < (yard ? 0.34 : 0.74)) put(low, x, z, r.range(0.7, 1.5) * (d < 0.5 ? 0.8 : 1), r.pick(r() < 0.12 ? dry : greens)); else if (t < 0.8 && !yard) put(herb, x, z, r.range(0.5, 1.1), r.pick([0xffffff, 0xd8e0a8])); else if (t < 0.835) put(fern, x, z, r.range(0.5, 0.9), 0xffffff, 0.03, 0.1);
  }
  // 이끼 털: 계단과 신사 둘레
  for (let i = 0; i < 9000; i++) { const z = r.range(-108, -20), x = stairX(z) + r.range(-9, 9); if (clear(x, z, 0.1) && noise(x * 0.5, z * 0.5) > 0.42) put(moss, x, z, r.range(0.8, 1.7), r.pick([0x86a03a, 0x6d8a30, 0x9db04c])); }
  for (let i = 0, n = 0; i < 2600 && n < 330; i++) { const x = r.range(-60, 60), z = r.range(-108, 88), h = noise(x * 0.09 + 3, z * 0.09); if (h < 0.5 || !clear(x, z, 1.1) || roadDist(x, z) < 1.3 || Math.abs(x - stairX(z)) < 3 && z < -20 || wet(x, z) || Math.abs(x - YARD.x) < YARD.hx + 0.5 && Math.abs(z - YARD.z) < YARD.hz || Math.abs(x) < 10 && z < -74) continue; n++; put(shrub, x, z, r.range(0.6, 1.5), r.pick([0xffffff, 0xd4dfb4, 0xe6dc9c, 0xb4c69c]), 0.1); }
  // 피안화: 길섶, 지장보살 둘레, 밭두렁, 묘지, 돌계단 어귀에 무리 지어 핀다
  const clump = (cx, cz, R, n) => { for (let i = 0; i < n; i++) { const a = r() * TAU, q = R * Math.sqrt(r()), x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; if (clear(x, z, 0.05) && roadDist(x, z) > 0.1 && !wet(x, z)) put(lily, x, z, r.range(0.75, 1.15), r.pick([0xffffff, 0xffe0d8]), 0.01, 0.14); } };
  for (const c of [[-4.6, -14, 1.9, 60], [-3.5, -20, 1.8, 46], [3.4, -21, 1.6, 40], [-3.4, 47, 1.6, 34], [5.7, 44.2, 1.5, 36], [6.2, 16, 1.4, 34], [-6.2, 8.6, 1.3, 26], [-38, -10, 2.2, 60], [-46, -9, 1.8, 34], [-26.5, 6.4, 1.6, 34], [-27.4, 27, 1.5, 34], [-26.6, 40, 1.6, 34], [3.4, 1.2, 1.3, 26], [22, -3, 1.6, 26], [4.6, -40.5, 1.1, 20], [-2.4, -59.5, 1, 18], [-8, -78, 1.8, 36], [9.6, -98, 1.8, 30], [4.2, 60.4, 1.3, 26], [-3.3, 64, 1.4, 26]]) clump(...c);

  // ── 버섯, 낙엽, 돌
  { const g = new Batch(); g.add(K, tube([V3(0, -0.02, 0), V3(0.004, 0.05, 0)], [0.012, 0.009], 6), null, 0xe6dcc4); g.add(K, new THREE.SphereGeometry(0.036, 10, 5, 0, TAU, 0, 1.45), M(0.004, 0.036, 0, 0, 0, 0, [1, 0.72, 1]), 0xffffff); const q = new Inst(g.geometry(), L.stalk, false, 30); trees.forEach(([x, z, R]) => { if (edge(x, z) > 1 || r() > 0.4) return; const a0 = r() * TAU, c = r.pick([0x9a5a30, 0xcfae7c, 0xa83a22, 0xe2d6bc]); for (let i = 0; i < 7; i++) { const a = a0 + r.range(-0.7, 0.7), d = R * 1.35 + r.range(0.03, 0.4), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; q.add(M(X, y(X, Z), Z, r.range(-0.25, 0.25), r() * 6, 0, r.range(0.7, 2.1)), c); } }); q.build(scene); }
  { const g = new THREE.PlaneGeometry(0.13, 0.13); g.rotateX(-Math.PI / 2); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(1), 3)); const q = A(g, L.dead, 14, 40, 19); for (let i = 0; i < 15000; i++) { const x = r() < 0.4 ? r.range(-12, 12) : r.range(-50, 50), z = r.range(-106, 74); if (inPlot(x, z, 0) || wet(x, z) || onStair(x, z, 0.1) || r() > 0.25 + grove(x, z) * 0.75) continue; q.add(M(x, y(x, z) + 0.022 + r() * 0.015, z, r.range(-0.3, 0.3), r() * TAU, r.range(-0.3, 0.3), r.range(0.6, 1.2)), r.pick([0x7a4a22, 0xa06a2a, 0x5c3a20, 0xb8873a, 0x8f5a28])); } }
  const rocks = [5, 10, 15].map((s) => new Inst(rockGeo(s, 2, 0.45), L.stone, true, 40)), rock = (x, z, s, up = 0.15) => r.pick(rocks).add(M(x, y(x, z) + s * up, z, r() * 3, r() * 6, r() * 3, [s, s * 0.75, s * r.range(0.8, 1.3)]), r.pick([0xb8b4a8, 0x8f8c82, 0xa8a294]));
  for (let z = -100; z < 78; z += 0.36) for (const s of [-1, 1]) { const o = r.range(0.9, 2.7) * s, x = creekX(z) + o; if (Math.abs(z - 2) < 1.4 && Math.abs(o) > 1.6) continue; rock(x, z, r.range(0.12, 0.4) * (r() < 0.12 ? 1.9 : 1)); if (r() < 0.16) rock(creekX(z) + r.range(-0.8, 0.8), z, r.range(0.14, 0.3), 0.6); }
  for (let i = 0, n = 0; i < 900 && n < 130; i++) { const x = r.range(-56, 56), z = r.range(-108, -20), s = r.range(0.2, 0.9); if (!clear(x, z, s + 0.4) || Math.abs(x) < 12 && z < -74 || roadDist(x, z) < 1 || !roomy(x, z, s)) continue; n++; rock(x, z, s, 0.05); if (s > 0.5) addCyl(x, z, s * 0.8, y(x, z) + s * 0.6); }
  rocks.forEach((q) => q.build(scene));
  fields.forEach((q) => q.build(scene)); let t = 0; world.onUpdate(({ dt, camera }) => { if ((t -= dt) > 0) return; t = 0.2; fields.forEach((q) => q.update(camera.position)); });
  return { trees };
}
