import * as THREE from 'three';
import { V3, M, lerp, rng, noise, tube, Batch, Inst, alongPath, gridGeo, rockGeo } from '../lib/util.js';

/** 재귀 가지치기 나무. tips 에 가지 끝 위치를 돌려준다 */
function branchTree(seed, { len = 2.6, rad = 0.2, depth = 5, spread = 0.62, up = 0.12, kids = 2.4, bend = 0.35, first = 1 } = {}) {
  const r = rng(seed), geos = [], tips = []; let trunk = null;
  const grow = (p, d, L, R, k) => {
    const n = k === depth ? 5 : 3, pts = [p.clone()], rad2 = [k === depth ? R * 1.45 : R], q = p.clone(), dir = d.clone(), end = k ? R * 0.68 : 0.004;
    for (let i = 1; i <= n; i++) { dir.add(V3(r.range(-bend, bend), r.range(-bend, bend) * 0.5 + up, r.range(-bend, bend)).multiplyScalar(0.5)).normalize(); q.addScaledVector(dir, L / n); pts.push(q.clone()); rad2.push(lerp(R, end, i / n)); }
    trunk ??= [pts, rad2]; geos.push(tube(pts, rad2, k >= depth - 1 ? 9 : k > 1 ? 5 : 3)); if (!k) { tips.push(q.clone()); return; }
    const c = k === depth ? Math.round(3 * first) : Math.floor(kids + r()), off = r() * 6.28;
    for (let i = 0; i < c; i++) { const a = off + (i / c) * 6.283 + r.range(-0.4, 0.4), side = V3(Math.cos(a), 0, Math.sin(a)).addScaledVector(dir, -dir.x * Math.cos(a) - dir.z * Math.sin(a)).normalize(), nd = dir.clone().multiplyScalar(1).addScaledVector(side, spread * r.range(0.7, 1.4)).normalize(), at = i && k < depth ? pts[Math.max(1, n - Math.floor(r() * 2))] : q; grow(at, nd, L * r.range(0.66, 0.88), end * r.range(0.72, 0.95), k - 1); }
  };
  grow(V3(0, -0.3, 0), V3(r.range(-0.1, 0.1), 1, r.range(-0.1, 0.1)).normalize(), len, rad, depth);
  const B = new Batch(), key = {}; geos.forEach((g) => B.add(key, g)); return { geo: B.geometry(), tips, trunk };
}

/** 중심에서 부풀린 법선을 가진 솔잎 카드 묶음 */
function tuftPad(B, key, c, rx, ry, n, r, size = 0.95) {
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, q = Math.sqrt(r()), p = V3(Math.cos(a) * rx * q, ry * (1 - q * q) * r.range(0.2, 1), Math.sin(a) * rx * q), g = new THREE.PlaneGeometry(size, size); g.applyMatrix4(M(0, 0, 0, -Math.PI / 2 + r.range(-0.65, 0.65), r() * 6.28, r.range(-0.4, 0.4), r.range(0.75, 1.25)));
    const nn = g.attributes.normal, pp = g.attributes.position; for (let k = 0; k < 4; k++) { const v = V3(p.x / rx + pp.getX(k) * 0.4, 0.55 + p.y / ry * 0.6 + pp.getY(k) * 0.9, p.z / rx + pp.getZ(k) * 0.4).normalize(); nn.setXYZ(k, v.x, v.y, v.z); }
    g.translate(c.x + p.x, c.y + p.y, c.z + p.z); B.add(key, g);
  }
}
function redPine(seed) {
  const r = rng(seed), T = new Batch(), F = new Batch(), k = {}, pts = [V3(0, -0.3, 0)], rad = [0.3], d = V3(r.range(-0.25, 0.25), 1, r.range(-0.25, 0.25)); let p = pts[0].clone(); const H = r.range(7, 10), n = 11;
  for (let i = 1; i <= n; i++) { d.add(V3(r.range(-0.33, 0.33), 0.12, r.range(-0.33, 0.33))).normalize(); p = p.clone().addScaledVector(d, H / n); pts.push(p); rad.push(lerp(0.23, 0.05, i / n)); } T.add(k, tube(pts, rad, 9));
  for (let i = 5; i <= n; i++) for (let b = 0; b < (i === n ? 1 : 2); b++) { const a = r() * 6.28, L = lerp(2.7, 0.7, (i - 5) / 6) * r.range(0.8, 1.15), s = pts[i], m1 = s.clone().add(V3(Math.cos(a) * L * 0.5, r.range(0, 0.35), Math.sin(a) * L * 0.5)), e = s.clone().add(V3(Math.cos(a + 0.25) * L, r.range(0.1, 0.6), Math.sin(a + 0.25) * L)); T.add(k, tube([s, m1, e], [rad[i] * 0.6, rad[i] * 0.4, 0.02], 5)); tuftPad(F, k, e, r.range(0.95, 1.4), 0.5, 26, r); tuftPad(F, k, m1.clone().add(V3(0, 0.25, 0)), 0.8, 0.35, 10, r); }
  return [T.geometry(), F.geometry()];
}
function fir(seed) {
  const r = rng(seed), T = new Batch(), F = new Batch(), k = {}, H = r.range(8, 11); T.add(k, tube([V3(0, -0.4, 0), V3(0, H * 0.5, 0), V3(0, H, 0)], [0.2, 0.12, 0.02], 7));
  for (let y = 0.9, w = 0; y < H - 0.2; y += lerp(0.52, 0.34, y / H), w++) { const L = lerp(2.5, 0.35, (y / H) ** 0.85), n = Math.round(lerp(9, 5, y / H)); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + w * 0.9 + r.range(-0.2, 0.2), l = L * r.range(0.82, 1.12), dr = r.range(0.24, 0.42);
    const g = gridGeo(3, 2, (u, v) => { const s = v * 2 - 1; return [u * l, y - u * u * l * dr + u * 0.08 - Math.abs(s) * l * 0.1, s * l * 0.3]; }, { uv: (u, v) => [u, v] }); const nn = g.attributes.normal, pp = g.attributes.position; for (let q = 0; q < nn.count; q++) { const v = V3(0.55 * (pp.getX(q) / l), 0.95, pp.getZ(q)).normalize(); nn.setXYZ(q, v.x, v.y, v.z); } g.rotateY(a); F.add(k, g); } }
  return [T.geometry(), F.geometry()];
}
function farFir() { const B = new Batch(), k = {}, r = rng(4); for (let i = 0; i < 5; i++) { const g = new THREE.ConeGeometry(lerp(2.1, 0.7, i / 4), 2.9, 7), p = g.attributes.position, drop = Array.from({ length: 8 }, () => r.range(-0.35, 0.35)); for (let q = 0; q < p.count; q++) if (p.getY(q) < 0) p.setY(q, p.getY(q) + (Math.hypot(p.getX(q), p.getZ(q)) < 0.01 ? 0.5 : drop[Math.round((Math.atan2(p.getZ(q), p.getX(q)) / 6.2832 + 1) * 7) % 7])); B.add(k, g, M(0, 1.9 + i * 1.6, 0, 0, i)); } return B.geometry(); }

const TINTS = [0xffffff, 0xe0ecd8, 0xcfdcd2, 0xf4eedd], FAR_TINTS = [0xffffff, 0xd2ddd4, 0xe8e4d4, 0xb9c9c0];
/**
 * 소나무·전나무·활엽수. 같은 나무 몇 그루를 돌려 심으므로 수백 그루도 가볍다.
 * 다 심은 뒤 build() 를 한 번 불러야 한다.
 */
export class Woods {
  constructor(world) {
    const { m } = world, make = (seeds, fn, a, b) => seeds.map((s) => { const [g, h] = fn(s); return [new Inst(g, a), ...(h ? [new Inst(h, b)] : [])]; }); this.world = world;
    this.pine = make([11, 22, 33], redPine, m.pineBark, m.tuft); this.fir = make([7, 14, 21], fir, m.bark, m.fir);
    this.bare = make([19, 38, 57], (s) => [branchTree(s, { len: 2.3, rad: 0.17, depth: 5, spread: 0.6 }).geo], m.bark); this.far = [new Inst(farFir(), m.firFar, false, 90)];
  }
  put(list, x, z, s, color = 0xffffff, sink = 0) { const at = M(x, this.world.height(x, z) - sink, z, 0, this.world.r() * 6.28, 0, s); list.forEach((i) => i.add(at, color)); }
  /** kind: pine | fir | bare, variant: 0~2 */
  add(kind, x, z, { variant = 0, scale = 1 } = {}) { this.put(this[kind][variant], x, z, scale); this.world.addCyl(x, z, kind === 'bare' ? 0.28 : 0.32, this.world.height(x, z) + 6); }
  /** 걸어 들어갈 수 있는 숲. where(x,z) 가 참인 곳에만, mix = [소나무, 전나무] 비율(나머지는 활엽수) */
  forest({ area: [x0, x1, z0, z1], count, where, mix = [0.36, 0.46] }) {
    const { r, addCyl, height } = this.world;
    for (let i = 0, n = 0; i < count * 10 && n < count; i++) { const x = r.range(x0, x1), z = r.range(z0, z1); if (!where(x, z) || noise(x * 0.05, z * 0.05 + 9) < 0.38) continue; n++; const k = r(), s = r.range(0.75, 1.25); this.put(r.pick(k < mix[0] ? this.pine : k < mix[0] + mix[1] ? this.fir : this.bare), x, z, s, r.pick(TINTS)); addCyl(x, z, 0.32 * s, 9 + height(x, z)); }
  }
  /** 먼 산을 덮는 나무(충돌 없음). inner~inner+depth 거리에 뿌린다. line: 나무가 자라는 최고 높이 */
  horizon({ count = 4200, inner = 85, depth = 330, line = 95, where }) {
    const { r, height } = this.world;
    for (let i = 0, n = 0; i < count * 5 && n < count; i++) { const a = r() * 6.283, d = inner + depth * Math.sqrt(r()), x = Math.cos(a) * d, z = Math.sin(a) * d; if (!where(x, z)) continue; const y = height(x, z); if (y > line + r() * 30 || noise(x * 0.02 + 5, z * 0.02) < 0.36) continue; n++; this.put(this.far, x, z, r.range(0.7, 1.5), r.pick(FAR_TINTS), 0.5); }
  }
  build() { [...this.pine, ...this.fir, ...this.bare, this.far].flat().forEach((i) => i.build(this.world.scene)); }
}

/** 금줄 두른 보호수. 둘레에 돌로 쌓은 단이 있다(반지름 2.4m) */
export function guardianTree(world, { x, z }) {
  const { m, scene, height, addCyl, r } = world;
  const t = branchTree(77, { len: 4.1, rad: 0.62, depth: 6, spread: 0.72, kids: 2.2, up: 0.09, bend: 0.42, first: 1.7 }), g = new THREE.Mesh(t.geo, m.bark); g.position.set(x, height(x, z), z); g.castShadow = g.receiveShadow = true; scene.add(g); addCyl(x, z, 0.95, g.position.y + 20);
  for (let i = 0; i < 64; i++) { const a = (i / 32) * 6.283, row = i >= 32, R = 2.3; world.inst.rock.add(M(x + Math.cos(a + (row ? 0.1 : 0)) * R, g.position.y + (row ? 0.34 : 0.1), z + Math.sin(a + (row ? 0.1 : 0)) * R, 0, -a, 0, [0.2, 0.15, 0.25]), r.pick([0xb6b0a4, 0x9c978d, 0x8b877f])); }
  const mound = gridGeo(40, 6, (u, v) => { const a = u * 6.2832, q = (1 - v) * 2.42; return [x + Math.cos(a) * q, g.position.y + 0.38 + 0.2 * (1 - (q / 2.42) ** 3) + (noise(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + v * 3) - 0.5) * 0.06, z + Math.sin(a) * q]; }); const mm = new THREE.Mesh(mound, m.snow); mm.castShadow = mm.receiveShadow = true; scene.add(mm); addCyl(x, z, 2.4, g.position.y + 0.55);
  // 금줄과 오색천
  const [tp, tr] = t.trunk, ti = tp.findIndex((p) => p.y > 1.75), tk = (1.75 - tp[ti - 1].y) / (tp[ti].y - tp[ti - 1].y), tc = tp[ti - 1].clone().lerp(tp[ti], tk), R0 = lerp(tr[ti - 1], tr[ti], tk) + 0.05, cx = x + tc.x, cz = z + tc.z;
  const B = new Batch(), y = g.position.y + 1.75, ring = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * 6.2832; return V3(cx + Math.cos(a) * R0, y + Math.sin(a * 3) * 0.03, cz + Math.sin(a) * R0); }); B.add(m.straw, tube(ring, 0.05, 7)); [0xd0342c, 0x2f64b0, 0xf2c230, 0xf5f2ea, 0x2f8f5b].concat([0xd0342c, 0xf5f2ea, 0x2f64b0, 0xf2c230]).forEach((c, i) => { const a = i * 0.7; B.add(m.cloth, gridGeo(2, 6, (u, v) => [(u - 0.5) * 0.09, -v * 0.6, 0.03 + Math.sin(v * 5 + i) * 0.025]), M(cx + Math.cos(a) * (R0 + 0.04), y, cz + Math.sin(a) * (R0 + 0.04), 0, Math.PI / 2 - a), c); }); B.build(scene);
}
/** 까치밥이 남은 감나무. list: [x, z, 모양 번호][] */
export function persimmons(world, list) {
  const { m, scene, height, addCyl, r } = world;
  const fruit = new Inst(new THREE.SphereGeometry(0.075, 10, 7), m.persimmon), cap = new Inst(new THREE.SphereGeometry(0.066, 8, 5, 0, 7, 0, 1.5), m.snow, false);
  for (const [x, z, s] of list) { const t = branchTree(s * 31, { len: 1.7, rad: 0.15, depth: 5, spread: 0.72, up: 0.08, bend: 0.5 }), g = new THREE.Mesh(t.geo, m.bark), y = height(x, z); g.position.set(x, y, z); g.castShadow = g.receiveShadow = true; scene.add(g); addCyl(x, z, 0.24, y + 6); t.tips.forEach((p) => { if (r() < 0.13) { fruit.add(M(x + p.x, y + p.y - 0.07, z + p.z, 0, 0, 0, [1, 0.85, 1]), r.pick([0xffffff, 0xffd8b8])); cap.add(M(x + p.x, y + p.y - 0.045, z + p.z)); } }); }
  fruit.build(scene); cap.build(scene);
}

/** 바위·갈대·마른 풀·벼 그루터기. 다 놓은 뒤 build() 를 부른다 */
export class GroundCover {
  constructor(world) {
    const { m } = world, blade = new THREE.ConeGeometry(0.012, 1, 3, 1, true); blade.translate(0, 0.5, 0); this.world = world;
    const tuft = (n, lean, seed) => { const B = new Batch(), k = {}, q = rng(seed); for (let i = 0; i < n; i++) B.add(k, blade, M(q.range(-0.1, 0.1), 0, q.range(-0.1, 0.1), q.range(-lean, lean), q() * 6, q.range(-lean, lean), [1, q.range(0.5, 1), 1])); return B; };
    const reedB = tuft(13, 0.32, 3), k = reedB.map.keys().next().value, q = rng(6); for (let i = 0; i < 5; i++) reedB.add(k, new THREE.SphereGeometry(1, 5, 4), M(q.range(-0.22, 0.22), q.range(0.85, 1), q.range(-0.22, 0.22), 0.3, q() * 6, 0, [0.028, 0.14, 0.028]), 0xf6ead0);
    this.boulders = [5, 10, 15].map((s) => new Inst(rockGeo(s, 2, 0.5), m.stone)); this.reeds = new Inst(reedB.geometry(), m.grass); this.stub = new Inst(tuft(9, 0.18, 5).geometry(), m.grass, false, 20);
  }
  boulder(x, z, q, color = 0xffffff, floor = -1e9) { const { r, height } = this.world; r.pick(this.boulders).add(M(x, Math.max(height(x, z), floor) + q * 0.2, z, r() * 3, r() * 6, r() * 3, [q, q * 0.75, q * r.range(0.8, 1.3)]), color); }
  reed(x, z, s, color = 0xcdb583) { const { r, height } = this.world; this.reeds.add(M(x, height(x, z) - 0.05, z, 0, r() * 6, 0, s), color); }
  /** 물가를 따라 바위와 갈대. path 양쪽 near~far(m). y: 수면, clear(p): 참이면 갈대를 비운다 */
  banks({ path, y, rocks = [1.6, 4], reeds = [3, 5.4], sides = [-1, 1], limit = 85, clear = () => false }) {
    const { r } = this.world;
    for (const p of alongPath(path, 0.42)) { if (Math.abs(p.x) > limit) continue; for (const s of sides) {
      if (r() < 0.5) { const o = r.range(...rocks) * s; this.boulder(p.x - p.dz * o, p.z + p.dx * o, r.range(0.1, 0.42) * (r() < 0.1 ? 1.8 : 1), r.pick([0xffffff, 0xcfcac0, 0xa8a49b]), y - 0.15); }
      if (noise(p.x * 0.12 + s * 7, 3 + p.z * 0.05) > 0.5 && r() < 0.8 && !clear(p)) { const o = r.range(...reeds) * s; this.reed(p.x - p.dz * o, p.z + p.dx * o, r.range(0.9, 1.7), r.pick([0xcdb583, 0xb89d6a, 0xdcc89a])); }
    } }
  }
  /** 들판에 흩어진 바위와 마른 풀 */
  field({ area: [x0, x1, z0, z1], count, where }) {
    const { r } = this.world;
    for (let i = 0; i < count; i++) { const x = r.range(x0, x1), z = r.range(z0, z1); if (!where(x, z)) continue; if (r() < 0.35) this.boulder(x, z, r.range(0.2, 0.65), 0xc2beb4); else for (let k = 0; k < 4; k++) this.reed(x + r.range(-0.8, 0.8), z + r.range(-0.8, 0.8), r.range(0.35, 0.8), 0xc4ab78); }
  }
  /** 논에 남은 벼 그루터기 */
  stubble(paddies) {
    const { r, height } = this.world;
    for (const c of paddies) for (let x = c.x0 + 1.4; x < c.x1 - 1.2; x += 0.62) for (let z = c.z0 + 1.4; z < c.z1 - 1.2; z += 0.34) if (r() < 0.93) { const X = x + r.range(-0.05, 0.05), Z = z + r.range(-0.05, 0.05); this.stub.add(M(X, height(X, Z) - 0.03, Z, 0, r() * 6, 0, [1, r.range(0.12, 0.23), 1]), r.pick([0xc9ad72, 0xb39458, 0xdcc48e])); }
  }
  build() { [...this.boulders, this.reeds, this.stub].forEach((i) => i.build(this.world.scene)); }
}
