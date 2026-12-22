import * as THREE from 'three';
import { Batch, box, clamp, cyl, gridGeo, Inst, lerp, M, noise, V3 } from '../../lib/util.js';
import { flip } from '../../kit/houses.js';
import { height } from './layout.js';

export const KEN = 1.82;
/** 두 점을 잇는 각재 */
export function beam(a, b, w, h = w) { const d = b.clone().sub(a), L = d.length(), g = box(w, h, L, true), z = d.normalize(), x = Math.abs(z.y) > 0.98 ? V3(1, 0, 0) : V3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), c = a.clone().lerp(b, 0.5); g.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(c)); return g; }

/** 물건 하나를 짓는 자리. 좌표는 자리 기준이고 형상은 구역마다 따로 묶여, 화면 밖이면 통째로 건너뛴다 */
export function site(world, { x, z, rot = 0, y = height(x, z), tilt = null, B = new Batch() }) {
  const o = tilt ? M(x, y, z, tilt[0], rot, tilt[1]) : M(x, y, z, 0, rot), c = Math.cos(rot), s = Math.sin(rot), xz = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  return {
    o, y, xz, B, world, rot, P: (mat, geo, at = null, color = null) => B.add(mat, geo, at ? o.clone().multiply(at) : o, color),
    at: (lx, ly, lz) => V3(lx, ly, lz).applyMatrix4(o), dir: (lx, ly, lz) => V3(lx, ly, lz).transformDirection(o), gy: (lx, lz) => height(...xz(lx, lz)) - y,
    wall: (lx, lz, hx, hz, top, bottom) => world.addBox(...xz(lx, lz), hx, hz, rot, y + top, bottom === undefined ? undefined : y + bottom), post: (lx, lz, r, top) => world.addCyl(...xz(lx, lz), r, y + top),
    seat: (lx, ly, lz, yaw = 0) => { const [a, b] = xz(lx, lz); return world.addSeat({ x: a, z: b, y: y + ly, yaw: rot + yaw }); },
    cam: (lx, lz, hx, hz, y0, y1) => { const [a, b] = xz(lx, lz); world.camBox(a, 0, b, hx, hz, rot, y + y0, y + y1); }, lamp: (lx, ly, lz, l) => world.lights.push({ p: V3(lx, ly, lz).applyMatrix4(o), c: 0xffb878, i: 1, r: 0.5, ...l }), done: () => {
      if (!x && !z) return B.build(world.scene); // 마을 전체에 걸친 것은 따로 둔다
      const k = `${Math.round(x / 30)},${Math.round(z / 30)}`, to = ((world.zones ??= new Map()).get(k) ?? world.zones.set(k, new Batch()).get(k)).map; for (const [m, list] of B.map) to.has(m) ? to.get(m).push(...list) : to.set(m, list);
    },
  };
}
/** 가까운 자리끼리 재질별로 묶어 그리기 횟수를 줄인다 */
export const buildZones = (world) => world.zones.forEach((B) => B.build(world.scene));

/** 일본식 기와 한 장(산과 골이 이어진 물결꼴) */
export function makeTiles(L) {
  const g = new Batch(), k = {}, W = 0.3, D = 0.31, f = (u) => 0.03 * Math.sin((u - 0.12) * Math.PI * 2);
  g.add(k, gridGeo(7, 1, (u, v) => [(u - 0.5) * W, f(u) + (v - 0.5) * 0.022, (v - 0.5) * D])); g.add(k, gridGeo(7, 1, (u, v) => [(u - 0.5) * W, f(u) + 0.011 - v * 0.026, D / 2], { orient: () => [0, 0, -9] }));
  return new Inst(g.geometry(), L.tile, true, 24);
}
const TONES = [0xffffff, 0xd9dbdd, 0xb9bcc0, 0x9ea2a6, 0xcfc8bc, 0xe9e4da];

/**
 * 맞배지붕. hole(x,t,s) 는 상한 정도: 0.35 부터 기와가 없고 0.6 부터 널이 없고 0.9 부터 서까래까지 부러진다.
 * sag(x,t,s) 는 내려앉은 깊이(m). t 는 처마 0 → 마루 1, s 는 앞뒤(±1)
 */
export function roof(S, L, tiles, { w, d, eave, H, over = 0.9, side = 0.75, hole = () => 0, sag = () => 0, cover = 'kawara', gable = L.wall, color = 0xffffff, curve = 0.12 }) {
  const { P, world: { r } } = S, X = w / 2 + side, D = d / 2 + over, y0 = eave - H * over / D, HH = H * (1 + over / (d / 2)), pt = (x, t, s, up = 0) => V3(x, y0 + HH * ((1 - curve) * t + curve * t * t) - sag(x, t, s) + up, s * D * (1 - t)), len = Math.hypot(D, HH), sev = (x, t, s) => hole(x, t, s) + (noise(x * 2.3 + s * 9, t * 9) - 0.5) * 0.3;
  for (const s of [1, -1]) {
    const nx = Math.round(X * 2 / 0.285), nt = Math.round(len / 0.255);
    if (cover === 'kawara') for (let j = 0; j < nt; j++) for (let i = 0; i < nx; i++) {
      const x = -X + (i + 0.5) * (X * 2 / nx), t = (j + 0.5) / nt; if (sev(x, t, s) > 0.35 || r() < 0.006) continue;
      const a = pt(x - 0.1, t, s), b = pt(x + 0.1, t, s), u = pt(x, Math.min(1, t + 0.04), s), v = pt(x, t - 0.04, s), ex = b.sub(a).normalize().multiplyScalar(s), ez = v.sub(u).normalize(), ey = ez.clone().cross(ex).normalize(), loose = sev(x, t, s) > 0.22 ? 3.2 : 1, m = new THREE.Matrix4().makeBasis(ex, ey, ez.clone()).setPosition(pt(x, t, s).addScaledVector(ey, 0.045));
      tiles.add(S.o.clone().multiply(m).multiply(M(r.range(-0.004, 0.004) * loose, 0, r.range(-0.01, 0.01) * loose, r.range(-0.02, 0.02) * loose, r.range(-0.02, 0.02) * loose, r.range(-0.02, 0.02) * loose)), r.pick(TONES));
    }
    else if (cover === 'shingle') { const rows = Math.round(len / 0.17); for (let j = 0; j < rows; j++) for (let x = -X - r() * 0.3; x < X; ) { const L1 = r.range(0.25, 0.6), a = Math.max(-X, x), b = Math.min(X, x + L1), t = j / rows; x += L1; if (b - a < 0.04 || sev((a + b) / 2, t, s) > 0.42 || r() < 0.012) continue; const p = pt((a + b) / 2, t, s, 0.05), q = pt((a + b) / 2, Math.min(1, t + 1.9 / rows), s, 0.035), g = beam(p, q, b - a - 0.008, r.range(0.018, 0.034)); P(L.board, g, null, r.pick([0x8a7c68, 0x73664f, 0x9c8e78, 0x5f5443])); } for (let i = 0; i < X * 2 / 0.4; i++) { const a = -X + i * 0.4; if (sev(a + 0.2, 0.01, s) < 0.42) P(L.board, beam(pt(a, 0.005, s, 0.005), pt(Math.min(X, a + 0.4), 0.005, s, 0.005), 0.1, 0.1), null, 0x6a5c48); } }
    else { const cw = 0.92, cl = len / 2, n = Math.ceil(X * 2 / cw); for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const x = -X + (i + 0.5) * (X * 2 / n), t0 = j / 2, t1 = Math.min(1, t0 + 0.53), k = sev(x, (t0 + t1) / 2, s); if (k > 0.42) continue; const curl = r() < 0.2 ? r.range(0.05, 0.22) : 0, tw = r.range(-0.02, 0.02); P(L.tin, gridGeo(8, 5, (u, v) => { const q = pt(x + (u - 0.5) * (X * 2 / n + 0.05) + tw * v, lerp(t0, t1, v), s, 0.045 + (1 - j) * 0.012 + Math.abs(Math.sin((x + (u - 0.5) * cw) * 9.67)) * 0.01 + curl * (1 - v) ** 3 * (u > 0.5 ? (u - 0.5) * 2 : 0)); return [q.x, q.y, q.z]; }, { uv: (u, v) => [x * 1 + u * cw, v * cl + j * 1.7 + i * 0.37] }), null, new THREE.Color(color).multiplyScalar(r.range(0.75, 1.15))); } }
    // 널
    const rows = Math.ceil(len / 0.3), L0 = 1.4, cols = Math.ceil(X * 2 / L0); for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const x0 = -X + i * (X * 2 / cols), x1 = x0 + X * 2 / cols, t = (j + 0.5) / rows, k = sev((x0 + x1) / 2, t, s); if (k > 0.6) { if (k < 0.8 && r() < 0.4) P(L.board, beam(pt(x0, t, s, 0.0), pt(lerp(x0, x1, r.range(0.3, 0.7)), t, s, -0.05), 0.22, 0.014), null, 0x8c8272); continue; } P(L.board, beam(pt(x0, t, s), pt(x1 - 0.01, t, s), len / rows - 0.012, 0.014), null, r.pick([0x8c7f6c, 0x776a58, 0x9c8f7c])); }
    // 서까래
    const nr = Math.round(X * 2 / 0.46); for (let i = 0; i <= nr; i++) { const x = -X + 0.04 + i * ((X * 2 - 0.08) / nr); for (let j = 0; j < 5; j++) { const a = j / 5, b = (j + 1) / 5; if (sev(x, (a + b) / 2, s) > 0.93) continue; P(L.woodIn, beam(pt(x, a, s, -0.055), pt(x, b, s, -0.055), 0.055, 0.08), null, 0x8a7a68); } }
    for (const t of [0.02, 0.36, 0.68]) for (let i = 0; i < 6; i++) { const a = -X + i * X / 3, b = a + X / 3; if (sev((a + b) / 2, t, s) < 1.15) P(L.woodIn, beam(pt(a, t, s, -0.15), pt(b, t, s, -0.15), t < 0.1 ? 0.03 : 0.13, t < 0.1 ? 0.13 : 0.13), null, 0x7c6c5a); }
    for (const e of [-1, 1]) for (let j = 0; j < 4; j++) if (sev(e * X, (j + 0.5) / 4, s) < 0.8) P(L.wood, beam(pt(e * X, j / 4, s, -0.04), pt(e * X, (j + 1) / 4, s, -0.04), 0.035, 0.2));
  }
  // 용마루
  const nk = Math.round(X * 2 / 0.31); for (let i = 0; i < nk; i++) { const a = -X + i * (X * 2 / nk), b = a + X * 2 / nk, k = sev((a + b) / 2, 1, 1); if (k > 0.85) continue; const p = pt(a, 1, 1), q = pt(b, 1, 1); P(L.woodIn, beam(pt(a, 1, 1, -0.12), pt(b, 1, 1, -0.12), 0.14, 0.18), null, 0x7c6c5a); if (k > 0.5 || r() < 0.03) continue; if (cover === 'kawara') { const j = r.range(-0.012, 0.012), c = new THREE.Color(r.pick(TONES)); for (let h = 0; h < 3; h++) P(L.tile, beam(p.clone().add(V3(0, 0.06 + h * 0.035, j)), q.clone().add(V3(-0.008, 0.06 + h * 0.035, j)), 0.27 - h * 0.025, 0.026), null, c); const g = new THREE.CylinderGeometry(0.085, 0.09, X * 2 / nk + 0.01, 9, 1, false, -Math.PI / 2, Math.PI); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / 2); P(L.tile, g, M((a + b) / 2, (p.y + q.y) / 2 + 0.17, j, 0, 0, Math.atan2(q.y - p.y, b - a)), c); } else P(L.tin, beam(p.clone().add(V3(0, 0.05, 0)), q.clone().add(V3(0, 0.05, 0)), 0.36, 0.05), null, color); }
  if (cover === 'kawara') for (const e of [-1, 1]) if (sev(e * X, 1, 1) < 0.5) { const p = pt(e * X, 1, 1); P(L.tile, box(0.09, 0.34, 0.42), M(p.x, p.y + 0.02, 0)); P(L.tile, cyl(0.13, 0.03, 0.22, 8), M(p.x, p.y + 0.34, 0)); P(L.tile, new THREE.SphereGeometry(0.09, 10, 8), M(p.x + e * 0.05, p.y + 0.2, 0)); }
  // 박공벽
  if (gable) for (const e of [-1, 1]) { const g = (o) => gridGeo(12, 4, (u, v) => { const z = (u * 2 - 1) * d / 2, t = clamp(1 - Math.abs(z) / D), s = z < 0 ? -1 : 1, top = pt(e * w / 2, t, s).y - 0.08; return [e * (w / 2 - o), lerp(eave - 0.18, Math.max(eave - 0.18, top), v), z]; }, { orient: () => [0, eave, 0], uv: (u, v, p) => [p[2], p[1]] }); P(gable, g(0)); P(gable, flip(g(0.03))); P(L.dark, box(0.03, 0.42, 0.6), M(e * (w / 2 + 0.008), eave + H * 0.42, 0)); for (let i = 0; i < 6; i++) P(L.wood, box(0.04, 0.46, 0.03), M(e * (w / 2 + 0.03), eave + H * 0.42 - 0.02, -0.25 + i * 0.1)); }
  return { pt, X, D, y0 };
}

/** 벽 한 칸. 로컬 x 가 벽 방향, z 가 바깥. y0 문턱, y1 인방 높이 */
export function bay(S, L, kind, at, bw, y0, y1, { solid = true, dim = 1 } = {}) {
  const { world: { r } } = S, P = (m, g, a, c = 0xffffff) => S.P(m, g, at.clone().multiply(a ?? M()), new THREE.Color(c).multiplyScalar(dim)), h = y1 - y0, plank = (n, x0, x1, a, b, z, mat = L.wood, tone = [0x9a8f80, 0xb0a698, 0x857a6c]) => { for (let i = 0; i < n; i++) { const w = (x1 - x0) / n, cut = r() < 0.1 ? r.range(0.05, 0.5) * (b - a) : 0; P(mat, box(w - 0.012, b - a - cut, 0.022), M(x0 + (i + 0.5) * w, a + cut, z + r.range(-0.004, 0.004), r.range(-0.006, 0.006), 0, r.range(-0.012, 0.012)), r.pick(tone)); } };
  const f = bw / 2;
  if (kind === 'wall' || kind === 'boards' || kind === 'lattice') {
    P(L.wall, box(bw, h, 0.07), M(0, y0, 0)); plank(7, -f, f, y0, y0 + h * 0.36, 0.05); P(L.wood, box(bw, 0.05, 0.05), M(0, y0 + h * 0.36, 0.05), 0x9a8f80);
    if (kind !== 'wall') { const a = y0 + h * 0.42, b = y0 + h * 0.86; P(L.dark, box(bw * 0.66, b - a, 0.02), M(0, a, 0.036)); for (const q of [-1, 1]) P(L.wood, box(0.05, b - a + 0.1, 0.06), M(q * bw * 0.34, a - 0.05, 0.05)); for (const q of [a - 0.05, b]) P(L.wood, box(bw * 0.74, 0.05, 0.07), M(0, q, 0.05)); if (kind === 'lattice') for (let i = 0; i < 11; i++) { if (r() < 0.14) continue; P(L.wood, box(0.028, b - a, 0.028), M(-bw * 0.31 + i * bw * 0.062, a, 0.06, 0, 0, r() < 0.12 ? r.range(-0.16, 0.16) : 0)); } else for (let i = 0; i < 4; i++) P(L.board, box(bw * r.range(0.72, 0.9), 0.15, 0.022), M(r.range(-0.05, 0.05), a + 0.02 + i * (b - a) / 4, 0.09 + (i % 2) * 0.02, 0, 0, r.range(-0.18, 0.18)), r.pick([0xb8ad9c, 0x958a7a])); }
  } else if (kind === 'amado') { plank(9, -f, f, y0, y1, 0.02); for (const q of [0.16, 0.5, 0.84]) P(L.wood, box(bw, 0.045, 0.02), M(0, y0 + h * q, 0.042), 0x8c8172); }
  else if (kind === 'shoji' || kind === 'glass' || kind === 'half') {
    for (const q of kind === 'half' ? [-1] : [-1, 1]) { const pw = f - 0.01, lean = r() < 0.25 ? r.range(-0.045, 0.045) : 0, A = M(q * f / 2, y0, q * 0.022, r.range(-0.02, 0.02), 0, lean), Q = (m, g, a, c) => P(m, g, A.clone().multiply(a ?? M()), c), low = kind === 'glass' ? h * 0.3 : h * 0.18, c = kind === 'glass' ? 0x8d8274 : 0x9b8464, wm = kind === 'glass' ? L.wood : L.woodIn;
      for (const e of [-1, 1]) Q(wm, box(0.035, h, 0.03), M(e * (pw / 2 - 0.018), 0, 0), c); for (const y of [0, low, h - 0.04]) Q(wm, box(pw, 0.04, 0.03), M(0, y, 0), c); Q(wm, box(pw - 0.06, low, 0.012), M(0, 0, 0), c);
      const nx = kind === 'glass' ? 1 : 4, ny = kind === 'glass' ? 3 : 8; for (let i = 1; i < nx; i++) if (r() > 0.1) Q(L.woodIn, box(0.01, h - low, 0.014), M(-pw / 2 + i * pw / nx, low, 0), c); for (let j = 1; j < ny; j++) if (r() > 0.12) Q(L.woodIn, box(pw - 0.04, kind === 'glass' ? 0.025 : 0.01, 0.014), M(0, low + j * (h - low) / ny, 0), c);
      if (kind === 'glass') { for (let j = 0; j < 3; j++) if (r() > 0.35) Q(L.glass, new THREE.PlaneGeometry(pw - 0.06, (h - low) / 3 - 0.03), M(0, low + (j + 0.5) * (h - low) / 3, 0)); } else { const g = new THREE.PlaneGeometry(pw - 0.05, h - low - 0.04), uv = g.attributes.uv, o = [Math.floor(r() * 4) / 4, r() < 0.5]; for (let i = 0; i < 4; i++) uv.setXY(i, (o[1] ? 1 - uv.getX(i) : uv.getX(i)) + o[0], uv.getY(i)); L.shoji.map.wrapS = THREE.RepeatWrapping; Q(L.shoji, g, M(0, low + (h - low) / 2, -0.004), 0xffffff); } }
  }
  if (kind === 'school') {
    const a = y0 + 0.75, b = y1 - 0.12, W = bw - 0.42; const clap = (x0, x1, c, d) => { for (let y = c; y < d - 0.02; y += 0.17) P(L.wood, box(x1 - x0, Math.min(0.185, d - y + 0.01), 0.022), M((x0 + x1) / 2, y, 0.03 + r.range(-0.003, 0.003), -0.07, 0, r.range(-0.004, 0.004)), r.pick([0xa39482, 0x8f8272, 0xb3a593])); }; P(L.woodIn, box(bw, a - y0, 0.03), M(0, y0, -0.03), 0x9a8468); P(L.woodIn, box(bw, y1 - b, 0.03), M(0, b, -0.03), 0x9a8468); clap(-f, f, y0 - 0.35, a); clap(-f, f, b, y1); for (const e of [-1, 1]) { clap(e < 0 ? -f : W / 2, e < 0 ? -W / 2 : f, a, b); P(L.woodIn, box(0.21, b - a, 0.03), M(e * (f - 0.105), a, -0.03), 0x9a8468); }
    P(L.wood, box(W + 0.12, 0.05, 0.12), M(0, a - 0.02, 0.05), 0xc6bdae); P(L.wood, box(W + 0.12, 0.07, 0.07), M(0, b, 0.05), 0xc6bdae); for (const e of [-1, 0, 1]) P(L.wood, box(0.05, b - a, 0.05), M(e * W / 2, a, 0.02), 0xc6bdae);
    const boarded = r() < 0.22; for (const e of [-1, 1]) { for (let j = 1; j < 4; j++) P(L.wood, box(W / 2, 0.022, 0.025), M(e * W / 4, a + j * (b - a) / 4, 0.02), 0xc6bdae); P(L.wood, box(0.022, b - a, 0.025), M(e * W / 4, a, 0.02), 0xc6bdae); for (let j = 0; j < 4; j++) for (const i of [-1, 1]) if (r() > 0.34) P(L.glass, new THREE.PlaneGeometry(W / 4 - 0.02, (b - a) / 4 - 0.02), M(e * W / 4 + i * W / 8, a + (j + 0.5) * (b - a) / 4, 0.02)); } if (boarded) for (let i = 0; i < 3; i++) P(L.board, box(W * r.range(0.9, 1.1), 0.17, 0.022), M(0, a + 0.12 + i * 0.42, 0.1, 0, 0, r.range(-0.2, 0.2)), 0xb8ad9c);
  }
  if (kind !== 'open' && solid) { const n = Math.abs(at.elements[0]) > 0.5, o = V3(kind === 'half' ? -f / 2 : 0, 0, 0).applyMatrix4(at), hw = kind === 'half' ? f / 2 : f; S.wall(o.x, o.z, n ? hw : 0.08, n ? 0.08 : hw, 9); }
}

/** 기둥과 네 벽. front/back/left/right 는 칸 종류 목록 */
export function frame(S, L, { w, d, y0, y1, front, back, left, right, dim = 1, sill = true, dy = {} }) {
  const { P } = S, sides = [[front, w, (u) => M(u, 0, d / 2)], [back, w, (u) => M(-u, 0, -d / 2, 0, Math.PI)], [left, d, (u) => M(-w / 2, 0, u, 0, -Math.PI / 2)], [right, d, (u) => M(w / 2, 0, -u, 0, Math.PI / 2)]];
  sides.forEach(([list, W], k) => { const bw = W / list.length; list.forEach((q, i) => bay(S, L, q, sides[k][2]((i + 0.5) * bw - W / 2), bw, dy[`${k}${i}`] ?? y0, y1, { dim })); for (let i = 0; i <= list.length; i++) P(L.wood, box(0.13, y1 + 0.35, 0.13), sides[k][2](i * bw - W / 2).multiply(M(0, 0, 0)), 0x8a7f70); P(L.wood, box(W + 0.1, 0.16, 0.12), sides[k][2](0).multiply(M(0, y1, 0)), 0x84796a); P(L.wall, box(W, 0.26, 0.05), sides[k][2](0).multiply(M(0, y1 + 0.14, 0))); if (sill) P(L.dark, box(W - 0.1, y0, 0.03), sides[k][2](0).multiply(M(0, 0, -0.06))); });
}
/** 툇마루. x0~x1 구간, 바닥 높이 y */
export function engawa(S, L, { x0, x1, z0, depth = 0.92, y, droop = () => 0, gap = () => false }) {
  const { P, world: { r } } = S, n = 5; for (let j = 0; j < n; j++) for (let x = x0; x < x1 - 0.1; x += 1.82) { const b = Math.min(x1, x + 1.82), z = z0 + (j + 0.5) * depth / n; if (gap((x + b) / 2, j)) continue; P(L.wood, beam(V3(x, y - 0.02 - droop(x), z), V3(b - 0.01, y - 0.02 - droop(b), z), depth / n - 0.012, 0.035), null, r.pick([0xa89d8c, 0x91867a, 0xbcb2a2])); }
  for (let x = x0; x <= x1 + 0.01; x += 1.82) { P(L.wood, box(0.09, y - 0.03 - droop(x), 0.09), M(x + (x === x0 ? 0.06 : -0.06), 0, z0 + depth - 0.08), 0x8a7f70); P(L.stone, cyl(0.17, 0.15, 0.1, 9), M(x + (x === x0 ? 0.06 : -0.06), -0.04, z0 + depth - 0.08)); } S.wall((x0 + x1) / 2, z0 + depth / 2, (x1 - x0) / 2, depth / 2, y, -1);
}
/** 바닥에 흩어진 기와·널 조각 */
export function rubble(S, L, tiles, cx, cz, R, n, floor = null) {
  const { P, world: { r } } = S; for (let i = 0; i < n; i++) { const a = r() * 6.283, q = R * Math.sqrt(r()), x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q, y = floor ?? S.gy(x, z); if (r() < 0.72) tiles.add(S.o.clone().multiply(M(x, y + 0.03 + r() * 0.05, z, r.range(-0.5, 0.5), r() * 6, r.range(-0.5, 0.5))), r.pick(TONES)); else P(L.board, box(0.16, 0.02, r.range(0.5, 1.6)), M(x, y + 0.05 + r() * 0.08, z, r.range(-0.14, 0.14), r() * 6, r.range(-0.1, 0.1)), r.pick([0x8c7f6c, 0x9c8f7c])); }
}
export const rope = (a, b, sag, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, q = a.clone().lerp(b, t); q.y -= sag * 4 * t * (1 - t); return q; });
