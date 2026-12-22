import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  return f;
}

const hash2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y); let xf = x - xi, yf = y - yi;
  xf = xf * xf * xf * (xf * (xf * 6 - 15) + 10); yf = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), xf), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), xf), yf);
}
export function fbm(x, y, o = 4) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= 0.5; } return s / n; }

const lines = new WeakMap(), RUN = 8;
/** 꺾인 선을 납작한 배열로 펴고, 몇 토막마다 감싸는 상자를 둔다 */
function flatten(pts) {
  const n = pts.length - 1, seg = new Float64Array(Math.max(n, 0) * 5), boxes = []; for (let i = 0; i < n; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az; seg.set([ax, az, dx, dz, dx * dx + dz * dz], i * 5); if (i % RUN === 0) boxes.push(1e9, 1e9, -1e9, -1e9); const k = boxes.length - 4; boxes[k] = Math.min(boxes[k], ax, bx); boxes[k + 1] = Math.min(boxes[k + 1], az, bz); boxes[k + 2] = Math.max(boxes[k + 2], ax, bx); boxes[k + 3] = Math.max(boxes[k + 3], az, bz); }
  const L = { n, seg, boxes: new Float64Array(boxes), size: pts.length }; lines.set(pts, L); return L;
}
/** 꺾인 선까지의 거리. 땅을 만들 때 수십만 번 불리니, 지금까지의 최단보다 먼 상자는 건너뛴다. pts 의 점은 만든 뒤 바꾸지 않는다 */
export function polyDist(pts, x, z) {
  let L = lines.get(pts); if (L === undefined || L.size !== pts.length) L = flatten(pts); const { n, seg, boxes } = L; let best = 1e18;
  for (let b = 0, i = 0; i < n; b += 4, i += RUN) {
    const ex = Math.max(boxes[b] - x, 0, x - boxes[b + 2]), ez = Math.max(boxes[b + 1] - z, 0, z - boxes[b + 3]); if (ex * ex + ez * ez >= best) continue;
    for (let j = i * 5, e = Math.min(i + RUN, n) * 5; j < e; j += 5) { const px = x - seg[j], pz = z - seg[j + 1], dx = seg[j + 2], dz = seg[j + 3]; let t = (px * dx + pz * dz) / seg[j + 4]; t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = px - dx * t, qz = pz - dz * t, d = qx * qx + qz * qz; if (d < best) best = d; }
  }
  return Math.sqrt(best);
}
/** Catmull-Rom 으로 꺾인 길을 부드럽게 */
export function smoothPath(pts, per = 6) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V3(p[0], 0, p[1])), false, 'centripetal');
  return c.getSpacedPoints((pts.length - 1) * per).map((p) => [p.x, p.z]);
}
/** 길을 따라 일정 간격의 점과 접선 */
export function alongPath(pts, step, start = 0) {
  const out = []; let need = start;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az);
    while (need <= L) { const t = need / L; out.push({ x: lerp(ax, bx, t), z: lerp(az, bz, t), dx: (bx - ax) / L, dz: (bz - az) / L }); need += step; }
    need -= L;
  }
  return out;
}

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
export const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => {
  _s.set(...(Array.isArray(s) ? s : [s, s, s]));
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s);
};

/** 파라메트릭 격자. fn(u,v)->[x,y,z]. orient: 'up' 또는 중심점 함수 */
export function gridGeo(nu, nv, fn, { orient = 'up', uv = null } = {}) {
  const pos = [], uvs = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const p = fn(i / nu, j / nv); pos.push(p[0], p[1], p[2]);
    const t = uv ? uv(i / nu, j / nv, p) : [i / nu, j / nv]; uvs.push(t[0], t[1]);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; let sum = 0;
  for (let k = 0; k < n.count; k++) {
    if (orient === 'up') sum += n.getY(k);
    else { const c = orient(Math.floor(k / (nu + 1)) / nv); sum += n.getX(k) * (pos[k * 3] - c[0]) + n.getY(k) * (pos[k * 3 + 1] - c[1]) + n.getZ(k) * (pos[k * 3 + 2] - c[2]); }
  }
  if (sum < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k]; idx[k] = idx[k + 1]; idx[k + 1] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}

/** 수평 경로를 따라 단면(profile: [옆, 위])을 쓸어 만든 형상 */
export function sweep(points, profile, jitter = null) {
  const n = points.length, cy = profile.reduce((a, p) => a + p[1], 0) / profile.length;
  const sides = points.map((p, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)]; const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; });
  return gridGeo(profile.length - 1, n - 1, (u, v) => {
    const i = Math.round(v * (n - 1)), k = Math.round(u * (profile.length - 1)), p = points[i], sd = sides[i];
    let [a, b] = profile[k]; if (jitter) [a, b] = jitter(a, b, i, k, n);
    return [p.x + sd[0] * a, p.y + b, p.z + sd[1] * a];
  }, { orient: (v) => { const p = points[Math.round(v * (n - 1))]; return [p.x, p.y + cy, p.z]; } });
}

/** 굵기가 변하는 관 (나뭇가지, 전선, 손잡이) */
export function tube(points, radii, seg = 6) {
  const n = points.length, frames = []; let ref = null;
  for (let i = 0; i < n; i++) {
    const t = points[Math.min(n - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize();
    if (!ref) ref = Math.abs(t.y) > 0.9 ? V3(1, 0, 0) : V3(0, 1, 0);
    const a = ref.clone().addScaledVector(t, -ref.dot(t)).normalize(); ref = a.clone(); frames.push([a, t.clone().cross(a)]);
  }
  const R = (i) => (typeof radii === 'number' ? radii : radii[i]);
  return gridGeo(seg, n - 1, (u, v) => {
    const i = Math.round(v * (n - 1)), a = u * Math.PI * 2, [A, B] = frames[i], r = R(i), c = Math.cos(a) * r, s = Math.sin(a) * r, p = points[i];
    return [p.x + A.x * c + B.x * s, p.y + A.y * c + B.y * s, p.z + A.z * c + B.z * s];
  }, { orient: (v) => { const p = points[Math.round(v * (n - 1))]; return [p.x, p.y, p.z]; } });
}

/** UV 가 미터 단위인 상자. 바닥면이 y=0 */
export function box(w, h, d, centered = false) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) uv.setXY(f * 4 + k, uv.getX(f * 4 + k) * dims[f][0], uv.getY(f * 4 + k) * dims[f][1]);
  if (!centered) g.translate(0, h / 2, 0);
  return g;
}
export const cyl = (r0, r1, h, seg = 10) => { const g = new THREE.CylinderGeometry(r1, r0, h, seg); g.translate(0, h / 2, 0); return g; };
export const sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
export function rockGeo(seed, detail = 1, rough = 0.28) {
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-3); const p = g.attributes.position, r = rng(seed), o = [r() * 50, r() * 50];
  for (let i = 0; i < p.count; i++) {
    const v = V3().fromBufferAttribute(p, i), k = 1 - rough / 2 + rough * (noise(v.x * 1.7 + o[0] + v.z, v.y * 1.7 + o[1] - v.z) * 1.6 - 0.3);
    v.multiplyScalar(k); v.x = Math.sign(v.x) * Math.pow(Math.abs(v.x), 0.8); v.y = Math.sign(v.y) * Math.pow(Math.abs(v.y), 0.8); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); const uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) + p.getZ(i) * 0.6; uv[i * 2 + 1] = p.getY(i) + p.getZ(i) * 0.4; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); return g;
}

const _c = new THREE.Color();
/** 재질별로 정적 형상을 모아 한 메시로 합친다 */
export class Batch {
  constructor() { this.map = new Map(); }
  add(mat, geo, mtx = null, color = null) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (mtx) g.applyMatrix4(mtx);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    const n = g.attributes.position.count;
    if (!g.attributes.color || color !== null) {
      const a = new Float32Array(n * 3); _c.set(color ?? 0xffffff);
      for (let i = 0; i < n; i++) a.set([_c.r, _c.g, _c.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    g.morphAttributes = {}; g.clearGroups();
    if (!this.map.has(mat)) this.map.set(mat, []);
    this.map.get(mat).push(g); return this;
  }
  geometry() { return mergeGeometries([...this.map.values()].flat()); }
  build(parent) {
    for (const [mat, list] of this.map) {
      const m = new THREE.Mesh(mergeGeometries(list), mat);
      m.castShadow = !mat.userData.noCast; m.receiveShadow = true; m.matrixAutoUpdate = false; parent.add(m);
      list.forEach((g) => g.dispose());
    }
    this.map.clear(); return parent;
  }
}
export class Inst {
  constructor(geo, mat, cast = true, cell = 40) { Object.assign(this, { geo, mat, cast, cell, list: [], cols: [] }); }
  add(mtx, color = 0xffffff) { this.list.push(mtx); this.cols.push(color); }
  build(parent) {
    if (!this.list.length) return null;
    // 보이지 않는 구역을 통째로 건너뛰도록 구역별로 나눈다
    const parts = new Map(), S = this.list.length > 150 ? this.cell : 1e9;
    this.list.forEach((x, i) => { const k = `${Math.floor(x.elements[12] / S)},${Math.floor(x.elements[14] / S)}`; if (!parts.has(k)) parts.set(k, []); parts.get(k).push(i); });
    if (!this.geo.attributes.color && this.mat.vertexColors) this.geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.geo.attributes.position.count * 3).fill(1), 3));
    for (const ids of parts.values()) {
      const m = new THREE.InstancedMesh(this.geo, this.mat, ids.length);
      ids.forEach((id, i) => { m.setMatrixAt(i, this.list[id]); m.setColorAt(i, _c.set(this.cols[id])); });
      m.castShadow = this.cast; m.receiveShadow = true; m.computeBoundingSphere(); parent.add(m);
    }
  }
}
