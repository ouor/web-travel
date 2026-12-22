import * as THREE from 'three';
import { M, clamp, noise, rng, ss } from '../../lib/util.js';
import { CHUNK, PAD, SEE, TUNNELS, bedL, bedR, ground, inTunnel, water, wood } from './layout.js';
import { Floats, Geo, MODELS, tint } from './models.js';
import { E } from './outside.js';

const _c = new THREE.Color(), CELL = 5, OCC = (x, s) => Math.floor((x + 2000) / CELL) * 8192 + Math.floor((s + PAD + 400) / CELL), HI = Math.PI / 2;
// 땅 격자의 옆 방향 눈금: 선로 곁은 촘촘하고 멀수록 성기다
const COLS = (() => { const a = [0, 3.4, 5.2, 7, 8.8, 10.8, 13, 15.5, 18, 21, 24.5, 28.5, 33, 38, 44, 51, 59, 68, 78, 90, 104, 120, 138, 158, 180, 205, 232, 262, 296, 334, 376]; for (let x = 424; x < 1320; x += 58) a.push(x); return [...a.slice(1).reverse().map((v) => -v), ...a]; })();
const PAINT = { grass: 0x858a45, dry: 0x9c9152, dirt: 0x94805c, gravel: 0x7c766c, pave: 0x86847e, sand: 0xb5a581, park: 0x74863e, mud: 0x6a6048 }; for (const k in PAINT) PAINT[k] = tint(PAINT[k]);

/** 창밖 풍경 전체. 200m 구간마다 묶어 두고 열차가 간 만큼 뒤로 밀어 보인다 */
export class Scenery {
  constructor(world, mats) { Object.assign(this, { world, mats, r: rng(2024), occ: new Set(), chunks: new Map(), models: {}, zones: [], root: new THREE.Group(), glows: [], count: 0 }); this.root.name = '창밖'; world.scene.add(this.root); }
  chunk(s) { const i = Math.floor(s / CHUNK); if (!this.chunks.has(i)) this.chunks.set(i, { i, s0: i * CHUNK, inst: new Map(), solid: null, near: null, land: { p: new Floats(), n: new Floats(), u: new Floats(), c: new Floats(), g: new Floats() }, rails: null, wire: null, water: [], glow: [], extra: [] }); return this.chunks.get(i); }
  /** 구간 안의 형상 모음. near 면 가까이 왔을 때만 보인다 */
  geo(s, near = false) { const c = this.chunk(s), k = near ? 'near' : 'solid'; return (c[k] ??= new Geo()); }
  /** 노선 위의 자리를 구간 안 좌표의 행렬로 */
  at(s, x, y, rot = 0, k = 1, rx = 0, rz = 0) { return M(x, y, -(s - Math.floor(s / CHUNK) * CHUNK), rx, rot, rz, k); }
  mark(x, s, hx, hs) { for (let a = x - hx; a <= x + hx + CELL; a += CELL) for (let b = s - hs; b <= s + hs + CELL; b += CELL) this.occ.add(OCC(Math.min(a, x + hx), Math.min(b, s + hs))); }
  free(x, s, hx = 0, hs = 0) { for (let a = x - hx; a <= x + hx + CELL; a += CELL) for (let b = s - hs; b <= s + hs + CELL; b += CELL) if (this.occ.has(OCC(Math.min(a, x + hx), Math.min(b, s + hs)))) return false; return true; }
  h(x, s) { return ground(x, s, false); }
  /** 땅에 닿는 가장 낮은 높이. 비탈에서 건물이 뜨지 않게 한다 */
  low(x, s, hx, hs) { let y = 1e9, t = -1e9; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const h = this.h(x + a * hx, s + b * hs); y = Math.min(y, h); t = Math.max(t, h); } return [y, t - y]; }
  put(name, x, s, { y, rot = 0, k = 1, c = 0xffffff, move = null, near } = {}) {
    if (!this.models[name]) { const [mat, geo, nr] = MODELS[name](); this.models[name] = { mat, geo, near: nr }; } const md = this.models[name], ch = this.chunk(s), side = Math.abs(x) < 70 ? 0 : 1, nr = near ?? md.near, key = `${name}|${side}|${nr ? 1 : 0}|${move ? 1 : 0}`; if (!ch.inst.has(key)) ch.inst.set(key, []);
    ch.inst.get(key).push({ m: M(x, y ?? this.h(x, s) - 0.05, -(s - ch.s0), 0, rot, 0, k), c, move }); this.count++;
  }
  /** 자리가 비어 있고 너무 가파르지 않으면 건물을 세운다 */
  build(name, x, s, hx, hs, o = {}) { if (!this.free(x, s, hx, hs) || inTunnel(s, 12) || water(x, s)[0] > 0.05) return false; const [y, d] = this.low(x, s, hx, hs); if (d > (o.steep ?? 3.4)) return false; this.mark(x, s, hx + 1, hs + 1); this.put(name, x, s, { ...o, y: y - 0.1 + (o.up ?? 0) }); return true; }
  glow(x, y, s, size, color, blink = 1) { const ch = this.chunk(s); ch.glow.push({ m: M(x, y, -(s - ch.s0), 0, 0, 0, size), c: color, b: blink }); }
  /** 땅 위에 덧댄 네모 밭. k: 벼 결 */
  plot(x0, x1, s0, s1, h, color, rice = 1) {
    const { land: L, s0: o } = this.chunk((s0 + s1) / 2), y = Math.max(this.h(x0, s0), this.h(x1, s1), this.h(x0, s1), this.h(x1, s0)) + h, b = y - h - 0.5; _c.set(color); const z0 = -(s0 - o), z1 = -(s1 - o), k = 0.5;
    const Q = (a, n, dark) => { for (const i of [0, 1, 2, 0, 2, 3]) { const [x, yy, z] = a[i], d = dark && yy < y - 0.01 ? k * 0.7 : dark ? k * 1.5 : 1; L.p.push(x, yy, z); L.n.push(...n); L.u.push(x, -z); L.c.push(_c.r * d, _c.g * d, _c.b * d); L.g.push(0, rice, 0, 0); } };
    Q([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, 1, 0]); Q([[x0, b, z0], [x1, b, z0], [x1, y, z0], [x0, y, z0]], [0, 0.4, 0.9], true); Q([[x1, b, z1], [x0, b, z1], [x0, y, z1], [x1, y, z1]], [0, 0.4, -0.9], true); Q([[x1, b, z0], [x1, b, z1], [x1, y, z1], [x1, y, z0]], [0.9, 0.4, 0], true); Q([[x0, b, z1], [x0, b, z0], [x0, y, z0], [x0, y, z1]], [-0.9, 0.4, 0], true);
  }
  /** 길: 점 [x, s] 들을 잇는 띠. dy 만큼 땅에서 띄운다 */
  road(pts, w, { color = 0x5e5e60, dy = 0.1, y = null, line = true, walk = false } = {}) {
    for (let i = 0; i < pts.length - 1; i++) { const [ax, as] = pts[i], [bx, bs] = pts[i + 1], len = Math.hypot(bx - ax, bs - as), n = Math.max(1, Math.round(len / 10)); for (let j = 0; j < n; j++) { const x0 = ax + ((bx - ax) * j) / n, s0 = as + ((bs - as) * j) / n, x1 = ax + ((bx - ax) * (j + 1)) / n, s1 = as + ((bs - as) * (j + 1)) / n, px = (bs - as) / len, ps = -(bx - ax) / len, Y = (x, s) => (y ?? Math.max(this.h(x, s), this.h(x + px * w, s + ps * w), this.h(x - px * w, s - ps * w)) + dy), sm = (s0 + s1) / 2, G = this.geo(sm), o = this.chunk(sm).s0;
      const strip = (off, hw, c, up, g = 0) => { const p = [[x0 + px * (off - hw), s0 + ps * (off - hw), Y(x0, s0)], [x0 + px * (off + hw), s0 + ps * (off + hw), Y(x0, s0)], [x1 + px * (off + hw), s1 + ps * (off + hw), Y(x1, s1)], [x1 + px * (off - hw), s1 + ps * (off - hw), Y(x1, s1)]], V = p.map((q) => [q[0], q[2] + up, -(q[1] - o)]); G.quad(...V, c, g); };
      strip(0, w, color, 0); if (walk) { strip(w + 1, 1, 0xa8a49a, 0.08); strip(-w - 1, 1, 0xa8a49a, 0.08); } if (line && j % 2 === 0) strip(0, 0.08, 0xe2b740, 0.03); if (line && w > 5) { strip(w - 0.3, 0.07, 0xe8e6de, 0.03); strip(0.3 - w, 0.07, 0xe8e6de, 0.03); }
      this.mark(x0, s0, w + 1, w + 1); this.mark((x0 + x1) / 2, sm, w + 1, w + 1); } }
  }
  /** 길 위를 달리는 차. 방향 (dx, ds) 로 speed m/s, 거리 range 를 되풀이한다 */
  traffic(x, s, y, dx, ds, range, n, speed = 14, lane = 2) { const T = ['car', 'car', 'suv', 'car', 'truck', 'suv', 'car', 'bus'], C = [0xf2f2f0, 0x2a2c30, 0x9a9ea2, 0xd4d6d8, 0x3a4a66, 0x8c2f2a, 0xc9c2b2, 0x5a6a5c], l = Math.hypot(dx, ds); dx /= l; ds /= l; for (let i = 0; i < n; i++) for (const dir of [1, -1]) { const px = ds, ps = -dx, v = speed * this.r.range(0.94, 1.06); void v; this.put(this.r.pick(T), x + px * lane * dir, s + ps * lane * dir, { y, rot: Math.atan2(dx * dir, -ds * dir), c: this.r.pick(C), move: [dx * dir * speed, -ds * dir * speed, range, ((i + this.r.range(0.2, 0.7)) / n) * range] }); } }

  /** 구간 하나의 땅. 밭(따로 놓인 네모) 뒤에 격자를 잇고, 격자의 꼭짓점은 이웃 칸이 함께 쓴다 */
  terrain(ch) {
    const L = ch.land, rows = []; for (let k = 0; k <= CHUNK / 5; k++) { const s = ch.s0 + k * 5, t = TUNNELS.find(([a, b]) => s === a || s === b), inn = TUNNELS.some(([a, b]) => s > a && s < b); if (t && s === t[0]) rows.push([s, false], [s, true, true]); else if (t) rows.push([s, true], [s, false, true]); else rows.push([s, inn]); }
    const n = COLS.length, H = rows.map(([s, inn]) => COLS.map((x) => ground(x, s, inn))), Hs = rows.map(([s, inn], j) => COLS.map((x, i) => { const p = rows[j - 1] && !rows[j][2], q = rows[j + 1] && !rows[j + 1][2]; const a = p ? H[j - 1][i] : ground(x, s - 5, inn || inTunnel(s - 5, -0.1)), b = q ? H[j + 1][i] : ground(x, s + 5, inn || inTunnel(s + 5, -0.1)); return clamp((b - a) / 10, -3, 3); }));
    const plots = L.p.n / 3, P = L.p.grow(rows.length * n * 3), G = L.g.grow(rows.length * n * 4), U = L.u.grow(rows.length * n * 2); L.n.grow(rows.length * n * 3); L.c.grow(rows.length * n * 3); let q = P, u = U, w = G;
    rows.forEach(([s, inn], j) => COLS.forEach((x, i) => { const y = H[j][i], a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = (H[j][b] - H[j][a]) / (COLS[b] - COLS[a]), nx = -dx, nz = Hs[j][i], l = Math.sqrt(nx * nx + 1 + nz * nz), t = this.paint(x, s, y, 1 / l, inn), z = -(s - ch.s0);
      L.p.a[q] = x; L.p.a[q + 1] = y; L.p.a[q + 2] = z; L.n.a[q] = nx / l; L.n.a[q + 1] = 1 / l; L.n.a[q + 2] = nz / l; L.u.a[u] = x; L.u.a[u + 1] = -z; L.c.a[q] = _c.r; L.c.a[q + 1] = _c.g; L.c.a[q + 2] = _c.b; L.g.a[w] = t[0]; L.g.a[w + 2] = t[1]; q += 3; u += 2; w += 4; }));
    const id = new Uint32Array(plots + (rows.length - 1) * (n - 1) * 6); let k = 0; for (; k < plots; k++) id[k] = k; for (let j = 0; j < rows.length - 1; j++) { if (rows[j + 1][2]) continue; for (let i = 0; i < n - 1; i++) { const a = plots + j * n + i, b = a + 1, c = b + n, d = a + n; id[k++] = a; id[k++] = b; id[k++] = c; id[k++] = a; id[k++] = c; id[k++] = d; } } L.index = L.p.n / 3 > 65535 ? id.slice(0, k) : new Uint16Array(id.subarray(0, k));
    // 물
    let m = 0, wy = 0; for (let s = ch.s0; s <= ch.s0 + CHUNK; s += 20) for (const x of COLS) { const [k, y] = water(x, s); if (k > m) { m = k; wy = y; } } if (m > 0.2) ch.water.push(wy);
  }
  /** 땅의 색은 _c 에 남기고 [숲, 자갈] 을 돌려준다 */
  paint(x, s, y, up, inn) {
    const ax = Math.abs(x), bw = x < 0 ? bedL(s) : bedR(s), [wm, wy] = water(x, s), f = inn ? ss(2, 12, Math.max(ax - 6, 4)) : wood(x, s, y), n = noise(x * 0.03 + 9, s * 0.03), n2 = noise(x * 0.11, s * 0.11 + 40), z = this.zones.find((q) => s >= q.s0 && s < q.s1 && x >= q.x0 && x < q.x1); let g = 0; _c.copy(PAINT.grass).lerp(PAINT.dry, clamp(n * 1.5 - 0.3)); _c.lerp(PAINT.dirt, clamp((n2 - 0.55) * 1.6) * 0.5);
    if (z) { _c.lerp(z.c ? tint(z.c) : PAINT.pave, (z.k ?? 0.9) * (z.bare > 1 ? 1 : 1 - f)); } if (ax < bw + 1 && !inn) { const k = ss(bw + 1, bw - 0.6, ax); _c.lerp(PAINT.gravel, k); g = k; }
    if (y < wy + 1.6 && wm > 0) { _c.lerp(PAINT.sand, ss(wy + 1.6, wy + 0.3, y)); _c.lerp(PAINT.mud, ss(wy + 0.3, wy - 0.4, y)); } if (up < 0.62 && f < 0.5) _c.lerp(tint(0x8d8474), ss(0.62, 0.45, up)); return [clamp(f * (z?.bare > 1 ? 0.15 : 1)), g];
  }

  /** 모아 둔 것을 구간별 메시로 굽는다 */
  async finish(pause) {
    const { mats, root, models } = this, flat = new THREE.PlaneGeometry(2, 2); let k = 0; this.list = [];
    for (const ch of [...this.chunks.values()].sort((a, b) => a.i - b.i)) {
      this.terrain(ch); const g = new THREE.Group(), near = new THREE.Group(); g.add(near); root.add(g); const add = (o, par, cast, r = 0) => { o.castShadow = cast; o.receiveShadow = o.material !== mats.water; o.matrixAutoUpdate = false; if (!o.boundingSphere) { o.geometry.computeBoundingSphere(); o.boundingSphere = o.geometry.boundingSphere.clone(); } o.boundingSphere.radius += r; o.userData.cx = o.boundingSphere.center.x; o.userData.r = o.boundingSphere.radius; par.add(o); return o; };
      const attr = (geo, name, a, n) => geo.setAttribute(name, new THREE.BufferAttribute(a.done(), n)), L = ch.land, lg = new THREE.BufferGeometry(); attr(lg, 'position', L.p, 3); attr(lg, 'normal', L.n, 3); attr(lg, 'uv', L.u, 2); attr(lg, 'color', L.c, 3); attr(lg, 'aG', L.g, 4); lg.setIndex(new THREE.BufferAttribute(L.index, 1)); const land = add(new THREE.Mesh(lg, mats.land), g, true); land.name = '땅'; ch.land = null;
      for (const y of ch.water) { const w = new THREE.PlaneGeometry(2700, CHUNK, 24, 8); w.rotateX(-HI); w.translate(0, y, -CHUNK / 2); const p = w.attributes.position, uv = w.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), -p.getZ(i)); add(new THREE.Mesh(w, mats.water), g, false).name = '물'; }
      if (ch.solid) add(new THREE.Mesh(ch.solid.build(), mats.solid), g, true); if (ch.near) add(new THREE.Mesh(ch.near.build(), mats.solid), near, true); if (ch.rails) { const R = ch.rails, rg = new THREE.BufferGeometry(); attr(rg, 'position', R.p, 3); attr(rg, 'normal', R.n, 3); attr(rg, 'uv', R.u, 2); attr(rg, 'color', R.c, 3); add(new THREE.Mesh(rg, mats.rails), g, false); }
      if (ch.wire) { const W = ch.wire, wg = new THREE.BufferGeometry(); attr(wg, 'position', W.a, 3); attr(wg, 'aB', W.b, 3); attr(wg, 'aE', W.e, 2); wg.computeBoundingSphere(); wg.boundingSphere.radius += 60; const o = add(new THREE.Mesh(wg, mats.wire), g, false); o.renderOrder = 3; o.receiveShadow = false; ch.wire = o; }
      for (const o of ch.extra) add(o, g, false);
      for (const [key, items] of ch.inst) { const [name, side, nr, mv] = key.split('|'), md = models[name]; let geo = md.geo; if (+mv) { geo = new THREE.BufferGeometry(); for (const a in md.geo.attributes) geo.setAttribute(a, md.geo.attributes[a]); geo.boundingSphere = md.geo.boundingSphere; geo.setAttribute('aMove', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i.move)), 4)); }
        const im = new THREE.InstancedMesh(geo, mats[md.mat], items.length); items.forEach((it, i) => { im.setMatrixAt(i, it.m); im.setColorAt(i, tint(it.c)); }); im.computeBoundingSphere(); add(im, +nr ? near : g, side === '0', +mv ? Math.max(...items.map((i) => i.move[2])) / 2 : 0); im.name = name; }
      if (ch.glow.length) { const gg = new THREE.BufferGeometry(); gg.setAttribute('position', flat.attributes.position); gg.setIndex(flat.index); gg.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(ch.glow.flatMap((q) => { _c.set(q.c); return [_c.r, _c.g, _c.b, q.b]; })), 4)); const im = new THREE.InstancedMesh(gg, mats.glow, ch.glow.length); ch.glow.forEach((q, i) => im.setMatrixAt(i, q.m)); im.computeBoundingSphere(); add(im, g, false, 4).renderOrder = 4; im.receiveShadow = false; }
      ch.inst = ch.solid = ch.near = ch.rails = null; this.list.push({ s: ch.s0, g, near, kids: [...g.children, ...near.children].filter((o) => o.boundingSphere) }); if (++k % 6 === 0) await pause(k / this.chunks.size);
    } for (const [, md] of Object.entries(models)) this.world.own(md.geo);
  }
  /** 열차가 s 에 있을 때의 자리로 옮긴다. all 이면 숨기지 않는다(처음 한 번 GPU 에 올릴 때) */
  move(s, all) {
    const b = E.uBend.value; for (const c of this.list) { const z = s - c.s, vis = all || (z > -SEE && z - CHUNK < SEE); c.g.visible = vis; if (!vis) continue; c.g.position.z = z; c.near.visible = all || (z > -560 && z - CHUNK < 560);
      for (const o of c.kids) { const q = Math.max(0, Math.abs(z + o.boundingSphere.center.z) - 30); o.boundingSphere.center.x = o.userData.cx + b * q * q; o.boundingSphere.radius = o.userData.r + Math.abs(b) * q * 220; o.frustumCulled = !all; } }
  }
}
