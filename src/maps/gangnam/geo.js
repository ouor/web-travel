import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { box, cyl, M, sph, tube, V3 } from '../../lib/util.js';
import * as K from './shade.js';

export { box, cyl, M, sph, tube, V3 };
export const rbox = (w, h, d, r = 0.05, s = 2) => { const g = new RoundedBoxGeometry(w, h, d, s, r); g.translate(0, h / 2, 0); return g; };
const _c = new THREE.Color();
/** 형상에 색과 (거칠기, 발광)을 새긴다 → cityMat 이 읽는다 */
export function dye(geo, mtx, color = 0xffffff, rough = 0.6, glow = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (mtx) g.applyMatrix4(mtx); const n = g.attributes.position.count, c = new Float32Array(n * 3), u = new Float32Array(n * 2); _c.set(color);
  for (let i = 0; i < n; i++) { c[i * 3] = _c.r; c[i * 3 + 1] = _c.g; c[i * 3 + 2] = _c.b; u[i * 2] = rough; u[i * 2 + 1] = glow; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); g.clearGroups(); g.morphAttributes = {}; return g;
}
/** 여러 조각을 한 형상으로. parts: [형상, 행렬, 색, 거칠기, 발광][] */
export const fuse = (parts) => mergeGeometries(parts.map((p) => dye(...p)));

/** 거울 화면에만 나오는 짝. 형상과 놓인 자리를 함께 쓴다 */
export const twin = (o, mat) => { const p = new THREE.InstancedMesh(o.geometry, mat, 0); p.instanceMatrix = o.instanceMatrix; p.instanceColor = o.instanceColor; p.count = o.count; p.boundingSphere = o.boundingSphere; p.frustumCulled = o.frustumCulled; p.layers.set(1); return p; };

/** 정점 자료를 직접 쌓는 버퍼. extra: { 이름: 성분 수 } */
export class Buf {
  constructor(extra) { this.extra = extra; this.a = { position: [], normal: [], uv: [] }; for (const k in extra) this.a[k] = []; this.idx = []; this.n = 0; }
  vert(p, n, uv, ex) { const a = this.a; a.position.push(...p); a.normal.push(...n); a.uv.push(...uv); for (const k in this.extra) a[k].push(...ex[k]); return this.n++; }
  /** a b c d: 바깥에서 볼 때 왼아래, 오른아래, 오른위, 왼위 */
  quad(P, n, uv, ex) { const i = P.map((p, k) => this.vert(p, n, uv[k], ex)); this.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]); }
  geometry() { const g = new THREE.BufferGeometry(), S = { position: 3, normal: 3, uv: 2, ...this.extra }; for (const k in S) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(this.a[k]), S[k])); g.setIndex(this.n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.idx), 1) : this.idx); return g; }
}

const Z = 70;
/**
 * 구역(동서 70m)마다 재질별로 모으는 묶음. 보이지 않는 구역은 통째로 건너뛴다.
 * city: 소품, facade: 외벽, shop: 가게 유리, sign: 간판, screen: 전광판
 */
export class Site {
  constructor(world, book, mats) { Object.assign(this, { world, book, mats }); this.zones = new Map(); this.splats = []; this.inst = new Map(); }
  zone(x, z) { const k = `${Math.floor((x + 595) / Z)}|${Math.abs(z) > 125 ? Math.sign(z) * 2 : Math.sign(z)}`; if (!this.zones.has(k)) this.zones.set(k, { city: [], facade: new Buf({ aA: 4, aB: 4, aC: 2 }), shop: new Buf({ aA: 4 }), sign: [], screen: new Buf({ aS: 4 }) }); return this.zones.get(k); }
  add(geo, mtx, color, rough, glow) { const g = dye(geo, mtx, color, rough, glow), p = g.attributes.position; this.zone(p.getX(0), p.getZ(0)).city.push(g); }
  /** 바닥에 번지는 빛. 빛 지도에 구워진다. r 은 반경(m) */
  glow(x, z, color, i = 1, r = 6) { _c.set(color); this.splats.push([x, z, _c.r * i, _c.g * i, _c.b * i, r]); }
  /** 간판 한 장. at: 가운데가 원점이고 +z 를 보는 판의 행렬. k: 밝기 */
  sign(r, w, h, at, k = 1.2) {
    const z = this.zone(at.elements[12], at.elements[14]); z.sign[r.page] ??= new Buf({ color: 3 }); const q = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([a, b]) => V3(a, b, 0).applyMatrix4(at).toArray()), n = V3(0, 0, 1).transformDirection(at).toArray();
    z.sign[r.page].quad(q, n, [[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]], { color: [k, k, k] });
  }
  /** 전광판. id 는 screens.js 의 그림 번호 */
  screen(id, w, h, at, seed = this.world.r()) {
    const q = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([a, b]) => V3(a, b, 0).applyMatrix4(at).toArray());
    this.zone(at.elements[12], at.elements[14]).screen.quad(q, V3(0, 0, 1).transformDirection(at).toArray(), [[0, 0], [1, 0], [1, 1], [0, 1]], { aS: [id, w, h, seed] });
  }
  /** 같은 모양을 여러 번. geo 는 fuse 로 만든 형상 */
  many(name, make) { if (!this.inst.has(name)) this.inst.set(name, { geo: make(), list: [] }); const i = this.inst.get(name); return (mtx, color = 0xffffff) => i.list.push([mtx, color]); }
  build() {
    const { scene } = this.world, { mats } = this, mesh = (g, m, cast, layer) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = !layer; o.matrixAutoUpdate = false; if (layer) o.layers.set(layer); scene.add(o); return o; };
    const signs = this.book.pages.map((p) => [K.signMat(p.tex), K.signProxy(p.tex)]);
    for (const [k, z] of this.zones) {
      const far = k.endsWith('2');
      if (z.city.length) { const g = mergeGeometries(z.city); mesh(g, mats.city, !far); if (!far) mesh(g, mats.cityP, false, 1); z.city.forEach((q) => q.dispose()); }
      if (z.facade.n) { const g = z.facade.geometry(); mesh(g, mats.facade, !far); mesh(g, mats.facadeP, false, 1); }
      if (z.shop.n) { const g = z.shop.geometry(); mesh(g, mats.shop, false); mesh(g, mats.shopP, false, 1); }
      z.sign.forEach((b, i) => { if (!b) return; const g = b.geometry(); mesh(g, signs[i][0], false); mesh(g, signs[i][1], false, 1); });
      if (z.screen.n) mesh(z.screen.geometry(), mats.screen, false).layers.enable(1);
    }
    for (const { geo, list } of this.inst.values()) { // 네 덩이로 나눠 담아 먼 곳은 건너뛴다
      const by = new Map(); list.forEach((q) => { const k = Math.floor((q[0].elements[12] + 600) / 300); if (!by.has(k)) by.set(k, []); by.get(k).push(q); });
      for (const l of by.values()) { const o = new THREE.InstancedMesh(geo, mats.city, l.length); l.forEach(([m, c], i) => { o.setMatrixAt(i, m); o.setColorAt(i, _c.set(c)); }); o.castShadow = o.receiveShadow = true; o.computeBoundingSphere(); scene.add(o, twin(o, mats.cityP)); }
    }
  }
  /** 모은 빛을 1m 격자 한 장으로 굽는다 */
  bakeLight() {
    const x0 = -600, z0 = -210, W = 1200, H = 420, a = new Float32Array(W * H * 3);
    for (const [x, z, r, g, b, R] of this.splats) { const L = R * 3; for (let j = Math.max(0, Math.floor(z - L - z0)); j < Math.min(H, z + L - z0); j++) for (let i = Math.max(0, Math.floor(x - L - x0)); i < Math.min(W, x + L - x0); i++) { const d = ((i + 0.5 + x0 - x) ** 2 + (j + 0.5 + z0 - z) ** 2) / (R * R); if (d > 9) continue; const k = (1 / (1 + d) ** 2) * (1 - d / 9), q = (j * W + i) * 3; a[q] += r * k; a[q + 1] += g * k; a[q + 2] += b * k; } }
    const h = new Uint16Array(W * H * 4), one = THREE.DataUtils.toHalfFloat(1); for (let i = 0; i < W * H; i++) { for (let k = 0; k < 3; k++) h[i * 4 + k] = THREE.DataUtils.toHalfFloat(a[i * 3 + k]); h[i * 4 + 3] = one; }
    const t = new THREE.DataTexture(h, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.world.own(t);
    K.S.uLM.value = t; K.S.uLMr.value.set(x0, z0, 1 / W, 1 / H);
  }
}

/**
 * 외벽 한 채를 세운다. outline: 위에서 볼 때 남→동→북→서 순서의 점 [x,z][] (중심 기준), smooth 면 둥글게 이어 붙인다.
 * levels: [높이, 크기, 비틀림, dx, dz][] (아래에서 위로)
 */
export function loft(site, { x, z, y0, base = y0 - 2.5, outline, levels, smooth = false, style, seed, bay = 1.5, floor = 3.8, wall = 0x888888, lit = 0.5, accent = 0, cap = true }) {
  const f = site.zone(x, z).facade, top = levels.at(-1)[0]; _c.set(wall); const ex = { aA: [style, seed, bay, floor], aB: [_c.r, _c.g, _c.b, lit], aC: [top, accent] };
  const at = ([px, pz], [h, s, tw = 0, dx = 0, dz = 0]) => { const c = Math.cos(tw) * s, q = Math.sin(tw) * s; return [x + dx + px * c + pz * q, y0 + h, z + dz - px * q + pz * c]; };
  const n = outline.length, u = [0]; for (let i = 0; i < n; i++) { const a = outline[i], b = outline[(i + 1) % n]; u.push(u[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const k = Math.max(1, Math.round(u[n] / bay)); // 칸이 모서리에서 잘리지 않도록 변마다 맞춘다
  const lv = [[base - y0, levels[0][1], levels[0][2] ?? 0, levels[0][3] ?? 0, levels[0][4] ?? 0], ...levels];
  for (let j = 0; j < lv.length - 1; j++) for (let i = 0; i < n; i++) {
    const a = outline[i], b = outline[(i + 1) % n], P = [at(a, lv[j]), at(b, lv[j]), at(b, lv[j + 1]), at(a, lv[j + 1])], len = u[i + 1] - u[i];
    const s = smooth ? u[n] / (k * bay) : len / (Math.max(1, Math.round(len / bay)) * bay), U0 = smooth ? u[i] / s : i * 300, U1 = U0 + len / s;
    const nor = (q) => { const e = outline[(q - 1 + n) % n], g = outline[(q + 1) % n], d = V3(g[0] - e[0], 0, g[1] - e[1]); return V3(-d.z, 0, d.x); }, tw = lv[j][2] ?? 0;
    const flat = V3(P[1][0] - P[0][0], 0, P[1][2] - P[0][2]).cross(V3(P[3][0] - P[0][0], P[3][1] - P[0][1], P[3][2] - P[0][2])).normalize();
    const uv = [[U0, lv[j][0]], [U1, lv[j][0]], [U1, lv[j + 1][0]], [U0, lv[j + 1][0]]];
    if (!smooth) { f.quad(P, flat.toArray(), uv, ex); continue; }
    const rot = (v) => v.applyAxisAngle(V3(0, 1, 0), tw).normalize(), fix = (v) => (v.dot(flat) < 0 ? v.negate() : v), na = fix(rot(nor(i))).toArray(), nb = fix(rot(nor((i + 1) % n))).toArray(), id = P.map((p, q) => f.vert(p, q === 1 || q === 2 ? nb : na, uv[q], ex)); f.idx.push(id[0], id[1], id[2], id[0], id[2], id[3]);
  }
  if (cap) { const L = levels.at(-1), c = f.vert(at([0, 0], L), [0, 1, 0], [0, top], ex), r = outline.map((p) => f.vert(at(p, L), [0, 1, 0], [p[0], top], ex)); r.forEach((v, i) => f.idx.push(c, v, r[(i + 1) % n])); }
}
/** 남서→남동→북동→북서 */
export const rect = (w, d) => [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]];
export const rounded = (w, d, r, seg = 6) => { const o = [], c = [[w / 2 - r, d / 2 - r, Math.PI / 2, 0], [w / 2 - r, -d / 2 + r, 0, -Math.PI / 2], [-w / 2 + r, -d / 2 + r, -Math.PI / 2, -Math.PI], [-w / 2 + r, d / 2 - r, Math.PI, Math.PI / 2]]; for (const [x, z, a, b] of c) for (let i = 0; i <= seg; i++) { const t = a + ((b - a) * i) / seg; o.push([x + Math.cos(t) * r, z + Math.sin(t) * r]); } return o; };
export const oval = (w, d, n = 40, p = 1) => Array.from({ length: n }, (_, i) => { const a = Math.PI / 2 - (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** p * w / 2, Math.sign(s) * Math.abs(s) ** p * d / 2]; });

/**
 * 움직이는 무리. 가까운 것부터 담아 보이는 것만 그리고, 그림자는 앞의 몇십만 드리운다.
 * proxy: 거울 화면용 재질. 110m 안쪽만 비친다. list 의 항목은 x,y,z 를 갖고, attrs 는 { 속성 이름: 항목 => [값…] }
 */
export class Herd {
  constructor(scene, geo, mat, list, attrs, { far = 300, shadow = 55, close = 0, proxy = null } = {}) {
    Object.assign(this, { list, far, shadow, close, attrs: Object.entries(attrs) }); this.near = 0; this.buf = this.attrs.map(([k, fn]) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(list.length * fn(list[0]).length), fn(list[0]).length); b.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, b); return b; });
    const m = (this.mesh = new THREE.InstancedMesh(geo, mat, list.length)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; scene.add(m); if (proxy) scene.add((this.twin = twin(m, proxy))); let n = 0; m.onBeforeShadow = () => { n = m.count; m.count = this.near; }; m.onAfterShadow = () => { m.count = n; };
  }
  /** pose(항목): 놓을 행렬 */
  update(camera, pose) {
    const c = camera.position, d = camera.getWorldDirection(_v), { mesh: m, buf } = this, show = [];
    for (const p of this.list) { const x = p.x - c.x, z = p.z - c.z, D = Math.hypot(x, z); if (D < this.far && D > this.close && (D < 30 || x * d.x + z * d.z > 0)) { p.D = D; show.push(p); } } show.sort((a, b) => a.D - b.D); this.near = 0;
    let seen = 0; show.forEach((p, i) => { if (p.D < 110) seen++; m.setMatrixAt(i, pose(p)); this.attrs.forEach(([, fn], k) => buf[k].set(fn(p), i * buf[k].itemSize)); if (p.D < this.shadow) this.near++; });
    m.count = show.length; if (this.twin) this.twin.count = seen; m.instanceMatrix.needsUpdate = true; buf.forEach((b) => { b.needsUpdate = true; });
  }
}
const _v = new THREE.Vector3();
