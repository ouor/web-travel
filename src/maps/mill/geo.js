import * as THREE from 'three';
import { M, V3 } from '../../lib/util.js';

/** 표면 종류. 재질 하나가 이 번호로 무늬를 고르므로 구역 하나가 그리기 한 번으로 끝난다 */
export const K = { plain: 0, brick: 1, block: 2, stone: 3, sett: 4, flag: 5, slate: 6, plank: 7, wood: 8, plaster: 9, pane: 10, rubble: 11, cloth: 12, glow: 13, belt: 14, sign: 15, far: 16, iron: 17, warp: 18, rope: 19 };
const _c = new THREE.Color(), lin = new Map();
const rgb = (hex) => { let a = lin.get(hex); if (!a) { _c.set(hex); lin.set(hex, (a = [_c.r, _c.g, _c.b])); } return a; };
/** 표면 = 종류·색·값 셋(p 거칠기 등, q, s) */
export const mat = (k, c, p = 0.8, q = 0, s = 0) => ({ k, c: rgb(c), p, q, s });
export const tint = (m, f) => ({ ...m, c: m.c.map((v) => v * f) });
export const seed = (m, s) => ({ ...m, s });

const ATTR = { position: 3, normal: 3, uv: 2, color: 3, aK: 4 };
const FACES = [[[0, 0, 1], [1, 0, 0]], [[0, 0, -1], [-1, 0, 0]], [[1, 0, 0], [0, 0, -1]], [[-1, 0, 0], [0, 0, 1]], [[0, 1, 0], [1, 0, 0]], [[0, -1, 0], [1, 0, 0]]];
/** 정점을 바로 쌓는 형상. 상자 수만 개를 합쳐도 느리지 않다. at 으로 놓을 자리를 정한다 */
export class Geo {
  constructor() { this.n = 0; this.ni = 0; this.cap = 1024; this.a = {}; for (const k in ATTR) this.a[k] = new Float32Array(this.cap * ATTR[k]); this.i = new Uint32Array(3072); this.e = null; this.aM = null; }
  at(m) { this.e = m ? m.elements : null; return this; }
  room(v, i) {
    if (this.n + v > this.cap) { while (this.n + v > this.cap) this.cap *= 2; for (const k in this.a) { const w = ATTR[k] ?? 4, b = new Float32Array(this.cap * w); b.set(this.a[k].subarray(0, this.n * w)); this.a[k] = b; } }
    if (this.ni + i > this.i.length) { let c = this.i.length; while (this.ni + i > c) c *= 2; const b = new Uint32Array(c); b.set(this.i.subarray(0, this.ni)); this.i = b; }
  }
  v(m, x, y, z, nx, ny, nz, u, w, f = 1) {
    const { a, e, n } = this; if (e) { const X = x, Y = y, Z = z, A = nx, B = ny, C = nz; x = e[0] * X + e[4] * Y + e[8] * Z + e[12]; y = e[1] * X + e[5] * Y + e[9] * Z + e[13]; z = e[2] * X + e[6] * Y + e[10] * Z + e[14]; nx = e[0] * A + e[4] * B + e[8] * C; ny = e[1] * A + e[5] * B + e[9] * C; nz = e[2] * A + e[6] * B + e[10] * C; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; }
    const p = n * 3, q = n * 2, r = n * 4; a.position[p] = x; a.position[p + 1] = y; a.position[p + 2] = z; a.normal[p] = nx; a.normal[p + 1] = ny; a.normal[p + 2] = nz; a.uv[q] = u; a.uv[q + 1] = w; a.color[p] = m.c[0] * f; a.color[p + 1] = m.c[1] * f; a.color[p + 2] = m.c[2] * f; a.aK[r] = m.k; a.aK[r + 1] = m.p; a.aK[r + 2] = m.q; a.aK[r + 3] = m.s;
    if (this.aM) a.aM.set(this.aM, r); return this.n++;
  }
  /** 이후에 쌓는 정점이 움직이는 방식(look.js 의 정점 셰이더 참고) */
  move(m) { if (!this.a.aM) { this.a.aM = new Float32Array(this.cap * 4); } this.aM = m ?? [0, 0, 0, 0]; return this; }
  f3(a, b, c) { this.i[this.ni++] = a; this.i[this.ni++] = b; this.i[this.ni++] = c; }
  /** a b c d: 바깥에서 볼 때 왼아래, 오른아래, 오른위, 왼위. fa: 아래·위 밝기 */
  quad(m, a, b, c, d, uv = null, lo = 1, hi = 1) {
    this.room(4, 6); let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; if (vx * vx + vy * vy + vz * vz < 1e-9) { vx = c[0] - b[0]; vy = c[1] - b[1]; vz = c[2] - b[2]; } if (ux * ux + uy * uy + uz * uz < 1e-9) { ux = c[0] - d[0]; uy = c[1] - d[1]; uz = c[2] - d[2]; } let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (!uv) { const W = Math.hypot(ux, uy, uz), H = Math.hypot(vx, vy, vz); uv = [0, 0, W, 0, W, H, 0, H]; }
    const i = this.v(m, a[0], a[1], a[2], nx, ny, nz, uv[0], uv[1], lo); this.v(m, b[0], b[1], b[2], nx, ny, nz, uv[2], uv[3], lo); this.v(m, c[0], c[1], c[2], nx, ny, nz, uv[4], uv[5], hi); this.v(m, d[0], d[1], d[2], nx, ny, nz, uv[6], uv[7], hi); this.f3(i, i + 1, i + 2); this.f3(i, i + 2, i + 3); return this;
  }
  tri(m, a, b, c, uv = null) {
    this.room(3, 3); const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; uv ??= [0, 0, Math.hypot(...u), 0, 0, Math.hypot(...w)];
    const i = this.v(m, ...a, n[0] / l, n[1] / l, n[2] / l, uv[0], uv[1]); this.v(m, ...b, n[0] / l, n[1] / l, n[2] / l, uv[2], uv[3]); this.v(m, ...c, n[0] / l, n[1] / l, n[2] / l, uv[4], uv[5]); this.f3(i, i + 1, i + 2); return this;
  }
  /** 상자. 바닥 가운데가 (x,y,z). 나뭇결은 긴 쪽을 따른다. base 가 false 면 밑면을 뺀다 */
  box(m, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0, base = true) {
    this.room(24, 36); const cy = Math.cos(ry), sy = Math.sin(ry), full = rx || rz, R = full ? M(0, 0, 0, rx, ry, rz).elements : null, hx = w / 2, hz = d / 2, grain = m.k === 8 || m.k === 7, H = [hx, h / 2, hz];
    for (let f = 0; f < (base ? 6 : 5); f++) {
      const [N, U] = FACES[f], Vx = N[1] * U[2] - N[2] * U[1], Vy = N[2] * U[0] - N[0] * U[2], Vz = N[0] * U[1] - N[1] * U[0], hu = Math.abs(U[0]) * H[0] + Math.abs(U[2]) * H[2], hv = Math.abs(Vx) * H[0] + Math.abs(Vy) * H[1] + Math.abs(Vz) * H[2], hn = Math.abs(N[0]) * H[0] + Math.abs(N[1]) * H[1] + Math.abs(N[2]) * H[2]; let i0 = 0;
      const swap = grain && hu > hv;
      for (let c = 0; c < 4; c++) {
        const s = c === 1 || c === 2 ? 1 : -1, t = c > 1 ? 1 : -1; let px = N[0] * hn + U[0] * hu * s + Vx * hv * t, py = N[1] * hn + Vy * hv * t + (full ? 0 : h / 2), pz = N[2] * hn + U[2] * hu * s + Vz * hv * t, nx = N[0], ny = N[1], nz = N[2];
        if (full) { const X = px, Y = py, Z = pz, A = nx, B = ny, C = nz; px = R[0] * X + R[4] * Y + R[8] * Z; py = R[1] * X + R[5] * Y + R[9] * Z + h / 2; pz = R[2] * X + R[6] * Y + R[10] * Z; nx = R[0] * A + R[4] * B + R[8] * C; ny = R[1] * A + R[5] * B + R[9] * C; nz = R[2] * A + R[6] * B + R[10] * C; }
        else if (ry) { const X = px, A = nx; px = X * cy + pz * sy; pz = -X * sy + pz * cy; nx = A * cy + nz * sy; nz = -A * sy + nz * cy; }
        const u = hu * (1 + s), v = hv * (1 + t), k = this.v(m, x + px, y + py, z + pz, nx, ny, nz, swap ? v : u, swap ? u : v); if (!c) i0 = k;
      }
      this.f3(i0, i0 + 1, i0 + 2); this.f3(i0, i0 + 2, i0 + 3);
    }
    return this;
  }
  /** 두 점을 잇는 각재. w 폭, h 높이 */
  beam(m, a, b, w, h = w) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz), H = Math.hypot(dx, dz); return this.box(m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - h / 2, (a[2] + b[2]) / 2, w, h, L, H < 1e-4 ? 0 : Math.atan2(dx, dz), -Math.atan2(dy, H)); }
  /** 다른 형상을 옮겨 담는다 */
  add(m, geo, mtx = null) {
    const g = geo.attributes, n = g.position.count, ix = geo.index, was = this.e; this.room(n, ix ? ix.count : n); if (mtx) this.e = was ? new THREE.Matrix4().fromArray(was).multiply(mtx).elements : mtx.elements; const b = this.n, us = m.us ?? 1;
    for (let i = 0; i < n; i++) this.v(m, g.position.getX(i), g.position.getY(i), g.position.getZ(i), g.normal.getX(i), g.normal.getY(i), g.normal.getZ(i), (g.uv ? g.uv.getX(i) : 0) * us, (g.uv ? g.uv.getY(i) : 0) * us);
    for (let i = 0, c = ix ? ix.count : n; i < c; i++) this.i[this.ni++] = b + (ix ? ix.getX(i) : i); this.e = was; return this;
  }
  /** 회전체. prof: [반지름, 높이][] 아래에서 위로. 축은 y */
  lathe(m, x, y, z, prof, seg = 12, { rx = 0, ry = 0, rz = 0, us = null, flat = false } = {}) {
    const was = this.e, T = M(x, y, z, rx, ry, rz); this.e = was ? new THREE.Matrix4().fromArray(was).multiply(T).elements : T.elements; let L = 0;
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], s = Math.hypot(r1 - r0, y1 - y0) || 1e-6, ny = (r0 - r1) / s, nr = (y1 - y0) / s, C = us ?? Math.max(r0, r1) * 6.283; this.room((seg + 1) * 4, seg * 6); const b = this.n;
      if (flat) { for (let i = 0; i < seg; i++) { const k = this.n; for (const [q, w] of [[i, 0], [i + 1, 0], [i + 1, 1], [i, 1]]) { const A = (q / seg) * Math.PI * 2, N = ((i + 0.5) / seg) * Math.PI * 2, r = w ? r1 : r0; this.v(m, Math.sin(A) * r, w ? y1 : y0, Math.cos(A) * r, Math.sin(N) * nr, ny, Math.cos(N) * nr, (q / seg) * C, L + w * s); } this.f3(k, k + 1, k + 2); this.f3(k, k + 2, k + 3); } }
      else { for (let i = 0; i <= seg; i++) { const A = (i / seg) * Math.PI * 2, c = Math.cos(A), q = Math.sin(A); this.v(m, q * r0, y0, c * r0, q * nr, ny, c * nr, (i / seg) * C, L); this.v(m, q * r1, y1, c * r1, q * nr, ny, c * nr, (i / seg) * C, L + s); } for (let i = 0; i < seg; i++) { const k = b + i * 2; this.f3(k, k + 2, k + 3); this.f3(k, k + 3, k + 1); } }
      L += s;
    }
    this.e = was; return this;
  }
  /** 뚜껑 있는 원기둥(바닥 가운데 기준). o.rx=π/2 면 +z 로 눕는다 */
  cyl(m, x, y, z, r0, r1, h, seg = 12, o) { return this.lathe(m, x, y, z, [[0, 0], [r0, 0], [r1, h], [0, h]], seg, o); }
  /** 두 점을 잇는 관 */
  rod(m, a, b, r, seg = 8) { const A = V3(...a), d = V3(...b).sub(A), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.divideScalar(L)), was = this.e, T = new THREE.Matrix4().compose(A, q, V3(1, 1, 1)); this.e = was ? new THREE.Matrix4().fromArray(was).multiply(T).elements : T.elements; this.cyl(m, 0, 0, 0, r, r, L, seg); this.e = was; return this; }
  geometry() {
    const g = new THREE.BufferGeometry(); for (const k in this.a) g.setAttribute(k, new THREE.BufferAttribute(this.a[k].slice(0, this.n * (ATTR[k] ?? 4)), ATTR[k] ?? 4));
    const ix = this.i.subarray(0, this.ni); g.setIndex(new THREE.BufferAttribute(this.n > 65535 ? ix.slice() : new Uint16Array(ix), 1)); return g;
  }
}

/** 점들을 따라가는 관. uv 는 (둘레 0~1, 길이 m) */
export function tube(G, m, P, r, seg = 6) {
  const T = V3(), N = V3(), B = V3(), up = V3(0, 1, 0), n = P.length; G.room(n * (seg + 1), (n - 1) * seg * 6); let L = 0; const b = G.n;
  for (let i = 0; i < n; i++) { const p = P[i], a = P[Math.max(0, i - 1)], c = P[Math.min(n - 1, i + 1)]; if (i) L += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]); T.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize(); N.crossVectors(T, up).normalize(); B.crossVectors(N, T); for (let k = 0; k <= seg; k++) { const t = (k / seg) * 6.2832, x = Math.cos(t), y = Math.sin(t), nx = N.x * x + B.x * y, ny = N.y * x + B.y * y, nz = N.z * x + B.z * y; G.v(m, p[0] + nx * r, p[1] + ny * r, p[2] + nz * r, nx, ny, nz, k / seg, L); } }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = b + i * (seg + 1) + k, c = a + seg + 1; G.f3(a, a + 1, c); G.f3(a + 1, c + 1, c); } return G;
}

/** 같은 형상에 저마다 다른 자리에서 쌓는 손. 여럿이 한 구역에 번갈아 담아도 서로의 자리를 흐트러뜨리지 않는다 */
export class Hand { constructor(g) { this.g = g; this.e = null; } at(m) { this.e = m ? m.elements : null; return this; } get n() { return this.g.n; } get a() { return this.g.a; } get aM() { return this.g.aM; } set aM(v) { this.g.aM = v; } }
for (const k of ['room', 'v', 'move', 'f3', 'quad', 'tri', 'box', 'beam', 'add', 'lathe', 'cyl', 'rod']) Hand.prototype[k] = function (...a) { const { g } = this; g.e = this.e; const r = g[k](...a); return r === g ? this : r; };

/** 바퀴. 축은 x. 테, 살, 통 */
export function wheel(G, m, x, y, z, r, { spokes = 6, rim = 0.05, w = 0.06, hub = 0.07, sp = 0.02, seg = 24, rimM = m } = {}) {
  G.lathe(rimM, x + w / 2, y, z, [[r - rim, 0], [r, 0], [r, 0], [r, w], [r, w], [r - rim, w], [r - rim, w], [r - rim, 0]], seg, { rz: Math.PI / 2 }); G.cyl(m, x + w * 0.8, y, z, hub, hub, w * 1.6, 10, { rz: Math.PI / 2 });
  for (let i = 0; i < spokes; i++) { const a = (i / spokes) * Math.PI * 2; G.beam(m, [x, y + Math.sin(a) * hub * 0.6, z + Math.cos(a) * hub * 0.6], [x, y + Math.sin(a) * (r - rim * 0.6), z + Math.cos(a) * (r - rim * 0.6)], sp, sp * 1.6); }
}

/**
 * 창과 문이 뚫린 벽. a→b 는 바깥에서 볼 때 왼쪽에서 오른쪽. open: { x 가운데, y 아래, w, h, arch 아치 높이, pane 창 표면(비우면 뚫린 구멍), nx·ny 유리 칸 수, d 깊이, sill, head, ring }
 * 창 아래 벽돌은 빗물이 흘러 검게 물든다
 */
export function wall(G, m, a, b, y0, y1, open = [], { stone, u0 = 0, inner = false, soot = 0.55 } = {}) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), X = dx / L, Z = dz / L, nx = -Z, nz = X, P = (u, y, o = 0) => [a[0] + X * u + nx * o, y, a[1] + Z * u + nz * o];
  const rect = (u, v, s, t, lo = 1, hi = 1) => { if (v - u > 1e-4 && t - s > 1e-4) G.quad(m, P(u, s), P(v, s), P(v, t), P(u, t), [u0 + u, s, u0 + v, s, u0 + v, t, u0 + u, t], lo, hi); };
  const ys = [...new Set([y0, y1, ...open.flatMap((o) => [o.y, o.y + o.h])])].filter((y) => y >= y0 && y <= y1).sort((p, q) => p - q), by = [...open].sort((p, q) => p.x - q.x);
  for (let k = 0; k < ys.length - 1; k++) { const s = ys[k], t = ys[k + 1]; let u = 0; for (const o of by) { const l = o.x - o.w / 2, r = o.x + o.w / 2; if (o.y <= s && o.y + o.h >= t) { rect(u, l, s, t); u = r; } else if (o.y === t && o.sill !== false && !inner) { if (l > u) { rect(u, l, s, t); rect(l, r, s, t, 1, soot); u = r; } } } rect(u, L, s, t); }
  if (inner) return;
  for (const o of open) {
    const l = o.x - o.w / 2, r = o.x + o.w / 2, d = -(o.d ?? 0.28), top = o.y + o.h, A = o.arch ?? 0, sp = top - A, n = A ? 6 : 1, cv = Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * 2 - 1; return [o.x + (t * o.w) / 2, A ? sp + A * (1 - t * t) : top]; }), rv = tint(m, 0.8);
    G.quad(rv, P(l, o.y), P(l, o.y, d), P(l, sp, d), P(l, sp)); G.quad(rv, P(r, o.y, d), P(r, o.y), P(r, sp), P(r, sp, d)); if (o.y > y0 + 0.02 || o.floor) G.quad(stone ?? rv, P(l, o.y), P(r, o.y), P(r, o.y, d), P(l, o.y, d));
    for (let i = 0; i < n; i++) { const [p, py] = cv[i], [q, qy] = cv[i + 1]; if (A) G.quad(m, P(p, py), P(q, qy), P(q, top), P(p, top), [u0 + p, py, u0 + q, qy, u0 + q, top, u0 + p, top]); G.quad(rv, P(p, py, d), P(q, qy, d), P(q, qy), P(p, py)); if (A && o.ring !== false) { const g = 0.012, h = 0.23; G.quad(tint(m, 0.86), P(p, py, g), P(q, qy, g), P(q + (q - o.x) * 0.1, qy + h, g), P(p + (p - o.x) * 0.1, py + h, g), [0, u0 + p, 0, u0 + q, h, u0 + q, h, u0 + p]); } }
    if (o.pane) { const N = o.nx ?? 4, Y = o.ny ?? 6; G.quad(o.pane, P(l, o.y, d + 0.02), P(r, o.y, d + 0.02), P(r, top, d + 0.02), P(l, top, d + 0.02), [0, 0, N, 0, N, Y, 0, Y]); }
    if (stone && o.sill !== false) bar(G, stone, P, l - 0.1, r + 0.1, o.y - 0.13, o.y, 0.09, d); if (stone && o.head) bar(G, stone, P, l - 0.16, r + 0.16, top, top + o.head, 0.025, -0.02);
  }
}
/** 벽에 붙은 돌띠. u~v, 아래~위, 튀어나온 정도 */
export function bar(G, m, P, u, v, s, t, o, d = -0.02) { const q = (a, b, c, e) => G.quad(m, a, b, c, e); q(P(u, s, o), P(v, s, o), P(v, t, o), P(u, t, o)); q(P(u, t, o), P(v, t, o), P(v, t, d), P(u, t, d)); q(P(u, s, d), P(v, s, d), P(v, s, o), P(u, s, o)); q(P(u, s, d), P(u, s, o), P(u, t, o), P(u, t, d)); q(P(v, s, o), P(v, s, d), P(v, t, d), P(v, t, o)); }
export { M, V3 };
