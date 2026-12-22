import * as THREE from 'three';
import { M, V3, cyl, lerp, ss } from '../../lib/util.js';
import { BED, BRIDGES, LEN, PAD, PASSING, RAIL, STOPS, TRACK2, TUNNELS, ground, inTunnel } from './layout.js';
import { Floats, Geo, box } from './models.js';
import { TX } from './textures.js';

const HI = Math.PI / 2;
/** 선로 목록. from 에서 갈라져 x 로 나란히 가다가 다시 합친다 */
const yard = (s0, s1, xs) => xs.map(([x, from]) => ({ x, from, s0, s1 }));
export const TRACKS = [
  { x: 0, s0: -PAD, s1: LEN + PAD }, { x: TRACK2, s0: -PAD, s1: LEN + PAD },
  ...yard(-PAD, 780, [[-11.6, 0], [-15.8, 0], [-22, 0], [15.8, TRACK2], [20, TRACK2], [26, TRACK2]]), ...yard(1650, 2200, [[10.2, TRACK2]]), ...yard(2330, 2720, [[13, TRACK2], [17.4, TRACK2], [21.8, TRACK2], [26.2, TRACK2], [30.6, TRACK2], [35, TRACK2], [39.4, TRACK2], [43.8, TRACK2]]),
  ...yard(2760, 3260, [[-11.6, 0], [-15.8, 0], [15.8, TRACK2], [20, TRACK2]]), ...yard(5640, 6150, [[-11.6, 0], [-15.8, 0], [15.8, TRACK2], [20, TRACK2]]), ...yard(9250, 9740, [[-11.6, 0], [-15.8, 0], [15.8, TRACK2], [20, TRACK2]]), ...yard(13360, LEN + PAD, [[-11.6, 0], [-15.8, 0], [-22, 0], [15.8, TRACK2], [20, TRACK2], [26, TRACK2]]),
];
const trackX = (t, s) => (t.from === undefined ? t.x : lerp(t.from, t.x, (t.s0 < -1000 ? 1 : ss(t.s0, t.s0 + 130, s)) * (t.s1 > LEN + 100 ? 1 : 1 - ss(t.s1 - 130, t.s1, s))));

export function buildRails(L) {
  // 자갈 도상과 침목은 한 장의 띠, 레일은 가는 상자
  for (const t of TRACKS) for (let s = t.s0; s < t.s1; s += 10) {
    const ch = L.chunk(s + 5), R = (ch.rails ??= { p: new Floats(), n: new Floats(), u: new Floats(), c: new Floats() }), z0 = -(s - ch.s0), z1 = z0 - 10, x0 = trackX(t, s), x1 = trackX(t, s + 10), q = (pts, n, uv, k) => { for (const i of [0, 1, 2, 0, 2, 3]) { R.p.push(...pts[i]); R.n.push(...n); R.u.push(...uv[i]); R.c.push(k, k, k); } }, v0 = s / 4.8 % 1, v1 = v0 + 10 / 4.8, top = RAIL - 0.17, bot = BED - 0.06;
    const P = (a, y0, b, y1, u0, u1, n, k = 1) => q([[x0 + a, y0, z0], [x0 + b, y1, z0], [x1 + b, y1, z1], [x1 + a, y0, z1]], n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], k); P(-1.55, top, 1.55, top, 0.14, 0.86, [0, 1, 0]); P(-2.35, bot, -1.55, top, 0, 0.14, [-0.6, 0.8, 0], 0.92); P(1.55, top, 2.35, bot, 0.86, 1, [0.6, 0.8, 0], 0.92);
    const G = L.geo(s + 5); for (const side of [-0.75, 0.75]) { const a = Math.atan2(x1 - x0, 10); const len = 10 / Math.cos(a) + 0.02; G.add(box(0.07, 0.03, len, true), M((x0 + x1) / 2 + side, RAIL - 0.015, (z0 + z1) / 2, 0, -a), 0xc9cdd0); G.add(box(0.045, 0.14, len, true), M((x0 + x1) / 2 + side, RAIL - 0.09, (z0 + z1) / 2, 0, -a), 0x6e4a36); }
  }
}
const wires = () => ({ a: new Floats(), b: new Floats(), e: new Floats() }), seg = (W, z, a, b, w) => { const A = [a[0], a[1], z(a[2])], B = [b[0], b[1], z(b[2])]; for (const [e, s] of [[-1, 1], [-1, -1], [1, 1], [-1, -1], [1, -1], [1, 1]]) { W.a.push(...A); W.b.push(...B); W.e.push(e, e * s * w * 1); } };
export function buildCatenary(L) {
  const wide = (s) => STOPS.some((p) => Math.abs(p.s - s) < 260) || s < 700 || (s > 2330 && s < 2700);
  for (let s = -PAD; s < LEN + PAD; s += 50) {
    const ch = L.chunk(s + 1), W = (ch.wire ??= wires()), z = (q) => -(q - ch.s0), tun = inTunnel(s, -2), tn = inTunnel(s + 50, -2) || tun, big = wide(s);
    if (!tun) { const br = BRIDGES.find((b) => s > b.a + 6 && s < b.b - 6); if (big && !(s < -200 && s > -420)) { L.put('gantry', -9.9, s, { y: BED }); L.put('gantry', 9.9 - 1, s, { y: BED }); const G = L.geo(s); for (const y of [7.5, 8.3]) G.add(box(19, 0.1, 0.1), L.at(s, -0.5, BED + y, 0), 0x8d9696); for (let i = 0; i < 16; i++) G.add(box(0.05, 1.42, 0.05, true), L.at(s, -9.4 + i * 1.19, BED + 7.95, 0, 1, 0, i % 2 ? 0.95 : -0.95), 0x8d9696); for (const x of [0, TRACK2]) G.add(box(0.06, 1.7, 0.06), L.at(s, x, BED + 5.9, 0), 0x9aa2a2); } else if (!br || br.truss !== 'over') { L.put('mast', -2.9, s, { y: BED - (br ? 0.6 : 0) }); L.put('mast', TRACK2 + 2.9, s, { y: BED - (br ? 0.6 : 0), rot: Math.PI }); } }
    for (const [x, sg] of [[0, 1], [TRACK2, -1]]) { const st = ((s / 50) & 1 ? 0.18 : -0.18) * sg, c = RAIL + 5.15; seg(W, z, [x + st, c, s], [x - st, c, s + 50], 0.013); if (tn) continue; const Y = (u) => c + 0.42 + 0.95 * (2 * u - 1) ** 2, X = (u) => x + lerp(st, -st, u); for (let i = 0; i < 8; i++) seg(W, z, [X(i / 8), Y(i / 8), s + i * 6.25], [X((i + 1) / 8), Y((i + 1) / 8), s + (i + 1) * 6.25], 0.012); for (let i = 1; i < 8; i++) seg(W, z, [X(i / 8), c, s + i * 6.25], [X(i / 8), Y(i / 8), s + i * 6.25], 0.006);
      if (!big) { const fx = x === 0 ? -4.1 : TRACK2 + 4.1, F = (u) => BED + 7.55 - 1.1 * (1 - (2 * u - 1) ** 2); for (let i = 0; i < 6; i++) seg(W, z, [fx, F(i / 6), s + (i * 50) / 6], [fx, F((i + 1) / 6), s + ((i + 1) * 50) / 6], 0.014); } }
  }
}
/** 전선이 늘어진 줄: 송전탑 사이나 전봇대 사이 */
export function cable(L, a, b, sag, w = 0.02, n = 8) { const ch = L.chunk((a[2] + b[2]) / 2), W = (ch.wire ??= wires()), z = (q) => -(q - ch.s0), P = (u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag * (1 - (2 * u - 1) ** 2), lerp(a[2], b[2], u)]; for (let i = 0; i < n; i++) seg(W, z, P(i / n), P((i + 1) / n), w); }

/** 터널: 말굽 모양 안벽과 돌로 쌓은 입구 */
export function buildTunnels(L) {
  const cx = TRACK2 / 2, R = 5.6, prof = (() => { const p = [[-R, BED]]; for (let i = 0; i <= 18; i++) { const a = Math.PI - (i / 18) * Math.PI; p.push([Math.cos(a) * R, 1.9 + Math.sin(a) * 4.9]); } p.push([R, BED]); return p; })();
  for (const [a, b] of TUNNELS) {
    for (let s = a; s < b; s += 100) { const e = Math.min(b, s + 100), ch = L.chunk(s + 1), n = Math.ceil((e - s) / 10), pos = [], uv = [], nor = []; let run = 0; for (let i = 0; i < prof.length - 1; i++) { const p = prof[i], q = prof[i + 1], len = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let j = 0; j < n; j++) { const s0 = s + ((e - s) * j) / n, s1 = s + ((e - s) * (j + 1)) / n, V = [[p, s0, run], [q, s0, run + len], [q, s1, run + len], [p, s0, run], [q, s1, run + len], [p, s1, run]]; for (const [k, ss_, u] of V) { pos.push(cx + k[0], k[1], -(ss_ - ch.s0)); uv.push(u, ss_ - a); nor.push(-k[0], 1, 0); } } run += len; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const o = new THREE.Mesh(g, L.mats.tube); ch.extra.push(o);
      const G = L.geo(s + 1); for (let q = s; q < e; q += 20) if (q > a) for (const x of [-R + 0.12, R - 0.12]) { G.add(box(0.16, 0.2, 1.1, true), L.at(q, cx + x, 1.95), 0xffc27a, { g: 2.9 }); G.add(box(0.1, 0.1, 19), L.at(q, cx + x, 0.9, 0), 0x3a3a3a); G.add(box(0.1, 0.1, 19), L.at(q, cx + x, 0.65, 0), 0x4a4238); }
      for (const x of [-R + 0.5, R - 0.5]) G.add(box(1, 0.7, e - s), L.at(s, cx + x, BED, 0).multiply(M(0, 0, -(e - s) / 2)), 0x4a4742); }
    for (const [s, d] of [[a, 1], [b, -1]]) { // 입구 벽
      const sh = new THREE.Shape(), W = 13.5, top = 9.8; sh.moveTo(-W, BED - 2); sh.lineTo(W, BED - 2); sh.lineTo(W, top - 2.2); sh.lineTo(7.2, top - 0.6); sh.lineTo(-7.2, top - 0.6); sh.lineTo(-W, top - 2.2); sh.closePath(); const h = new THREE.Path(prof.map((p) => new THREE.Vector2(...p))); sh.holes.push(h); const g = new THREE.ExtrudeGeometry(sh, { depth: 1.4, bevelEnabled: false }), G = L.geo(s + d); G.add(g, L.at(s, cx, 0, 0).multiply(M(0, 0, d > 0 ? -0.6 : -0.8)), 0x9a948a);
      const ring = []; for (let i = 0; i <= 18; i++) { const an = Math.PI - (i / 18) * Math.PI; ring.push(an); } for (let i = 0; i < 18; i++) { const an = (ring[i] + ring[i + 1]) / 2; G.add(box(0.95, 0.75, 0.3, true), L.at(s, cx + Math.cos(an) * (R + 0.42), 1.9 + Math.sin(an) * 5.3).multiply(M(0, 0, d > 0 ? 0.92 : -0.92, 0, 0, an - HI)), i % 2 ? 0xb8b1a4 : 0x8a8378); }
      G.add(box(15.4, 0.6, 2), L.at(s, cx, top - 0.7), 0xb0a99c); G.add(box(3.4, 0.9, 0.2, true), L.at(s, cx, top - 1.6).multiply(M(0, 0, d > 0 ? 1 : -1)), 0x3c4a44); for (let i = 0; i < 9; i++) for (const sd of [-1, 1]) G.add(box(5.2, 0.05, 0.05, true), L.at(s, cx + sd * 10.2, i * 1.0 - 0.5).multiply(M(0, 0, d > 0 ? 0.83 : -0.83)), 0x6f6a61); }
  }
}
/** 다리: 교각·거더·난간, 그리고 트러스 */
export function buildBridges(L) {
  const cx = TRACK2 / 2; for (const b of BRIDGES) {
    const len = b.b - b.a, span = b.h > 200 ? 38 : b.h > 50 ? 30 : 17, n = Math.max(1, Math.round(len / span)), d = len / n, steel = b.n === '낙동강' ? 0x4f7a74 : b.n === '금강' ? 0x7a8f98 : 0x6d8391;
    for (let i = 0; i <= n; i++) { const s = b.a + i * d, G = L.geo(s); if (i && i < n) { const y0 = Math.min(b.y - 4, ground(cx, s) - 1), h = BED - 1.9 - y0; for (const x of [-2.4, 6.6]) G.add(cyl(1.15, 1.15, h, 14), L.at(s, x, y0), 0xb2aca0); G.add(box(12.4, 1.5, 2.6), L.at(s, cx, BED - 3.3), 0xbab4a8); G.add(box(11, 2.4, 4.2), L.at(s, cx, b.y - 1.4), 0xa09a8e); } else G.add(box(13, 9, 5), L.at(s, cx, BED - 9.02), 0xaaa497); if (i === n) break;
      for (let j = 0; j < 2; j++) { const m = s + (j + 0.5) * (d / 2), H = L.geo(m), at = (x, y) => L.at(m, x, y).multiply(M(0, 0, 0)); H.add(box(11.4, 0.5, d / 2 + 0.02), at(cx, BED - 0.62), 0xa29c90); for (const x of [-1.7, 1.7, TRACK2 - 1.7, TRACK2 + 1.7]) H.add(box(0.5, 1.5, d / 2 + 0.02), at(x, BED - 1.98), steel); for (const x of [-3.5, 7.7]) { H.add(box(0.06, 0.06, d / 2), at(x, BED + 0.55), 0x9fb0b4); H.add(box(0.06, 0.06, d / 2), at(x, BED + 1.0), 0x9fb0b4); for (let k = 0; k < 6; k++) H.add(box(0.06, 1.1, 0.06), L.at(s + j * (d / 2) + ((k + 0.5) * d) / 12, x, BED - 0.1), 0x9fb0b4); } } }
    if (b.truss === 'over' || b.truss === 'side') { // 트러스: 창밖으로 굵은 사재가 스친다
      const s0 = b.a + d * (b.truss === 'side' ? 3 : 1), s1 = b.b - d * (b.truss === 'side' ? 3 : 1), bay = d / 4, rows = b.truss === 'over' ? [-4.1, TRACK2 + 4.1] : [-6.2], H = 8.6, y0 = BED - 0.5, beam = (s, x, yA, sB, yB, w, c = steel) => { const A = V3(x, yA, 0), l = Math.hypot(sB - s, yB - yA), a = Math.atan2(sB - s, yB - yA); void A; L.geo(s + 0.1).add(box(w, l, w), L.at(s, x, yA, 0).multiply(M(0, 0, 0, -a)), c); };
      for (let i = 0, s = s0; s < s1 - 1; i++, s += bay) for (const x of rows) { const pos = i % 4, up = pos % 2 === 0; if (pos === 0) beam(s, x, y0, s + bay, y0 + H, 0.52); else if (pos === 1) beam(s, x, y0 + H, s + bay, y0, 0.34); else if (pos === 2) beam(s, x, y0, s + bay, y0 + H, 0.34); else beam(s, x, y0 + H, s + bay, y0, 0.52); void up; if (pos) beam(s, x, y0, s, y0 + (pos % 2 ? H : H), 0.26); L.geo(s + 0.1).add(box(0.5, 0.55, bay + 0.02), L.at(s, x, y0 - 0.3).multiply(M(0, 0, -bay / 2)), steel); if (pos === 1 || pos === 2) { L.geo(s + 0.1).add(box(0.55, 0.5, bay + 0.02), L.at(s, x, y0 + H).multiply(M(0, 0, -bay / 2)), steel); } if (b.truss === 'over' && x < 0 && pos) { L.geo(s + 0.1).add(box(12.4, 0.36, 0.3), L.at(s, cx, y0 + H), steel); L.geo(s + 0.1).add(box(0.2, 0.2, Math.hypot(12.4, bay)), L.at(s, cx, y0 + H + 0.05).multiply(M(0, 0, -bay / 2, 0, (i % 2 ? 1 : -1) * Math.atan2(12.4, bay))), steel); } }
      if (b.truss === 'side') { for (let s = s0; s < s1; s += d) L.geo(s + 1).add(box(3.6, 0.6, d), L.at(s, -8, y0 - 0.4).multiply(M(0, 0, -d / 2)), 0x7a7f80); for (let s = s0; s < s1 - 1; s += bay * 2) beam(s, -10, y0, s + bay, y0 + H, 0.34), beam(s + bay, -10, y0 + H, s + 2 * bay, y0, 0.34); for (let s = s0; s <= s1; s += d) { const y1 = b.y - 4; L.geo(s + 0.1).add(box(6, BED - 1 - y1, 2), L.at(s, -8, y1), 0xb0a48f); } }
    }
  }
}

/** 마주 오는 열차. 칸 하나의 형상을 함께 쓰고 자리만 바꾼다 */
export class Passing {
  constructor(world, root, mats) {
    this.kinds = [0, 1, 2, 3].map((k) => { const G = new Geo(), L = k === 3 ? 13 : 20, H = k === 3 ? 2.7 : 2.95; const v = 0.75 - k * 0.25; G.hull(L, H, 2.9, 0, -0.95, 0, TX.coach, L, H * 4, 0xffffff, { side: -1, sideColor: [0xd8d4c8, 0xe4e4e0, 0xccd4dc, 0x4a4e4c][k], v0: v }); // 지붕과 아래쪽 기계
      if (k < 3) { const r = new THREE.CylinderGeometry(1.47, 1.47, L - 0.1, 20, 1, false, 0, Math.PI); r.rotateZ(HI); r.rotateY(0); r.scale(1, 0.34, 1); G.add(r, M(0, H - 0.97, 0, 0, 0, 0), 0xa9afb0); for (const x of [-6, 5]) G.add(box(3.4, 0.32, 1.5), M(x, H - 0.55, 0), 0x8d9495); } else G.add(box(L, 0.1, 2.9), M(0, H - 0.95, 0), 0x55504a); G.add(box(L - 6, 0.4, 2.3), M(0, -1.02 - 0.3, 0), 0x2f3233); for (const x of [-L / 2 + 2.6, L / 2 - 2.6]) { G.add(box(3, 0.4, 2.2), M(x, -1.12, 0), 0x26282a); for (const dx of [-1, 1]) for (const z of [-0.78, 0.78]) { const w = cyl(0.42, 0.42, 0.14, 14); w.rotateX(HI); G.add(w, M(x + dx, -0.8 - 0.02 + 0.02 - 0.0, z - 0.07), 0x55504a); } } const g = G.build(); g.rotateY(HI); return g; });
    const nose = new Geo(); nose.add(new THREE.SphereGeometry(1, 18, 12, 0, Math.PI), M(0, 0.45, 0, 0, 0, 0, [1.44, 1.5, 1.7]), 0xe9e6dc); nose.add(box(2.2, 0.8, 0.3, true), M(0, 1.05, 1.35, -0.55), 0x1a242c); for (const x of [-0.85, 0.85]) nose.add(box(0.4, 0.16, 0.2, true), M(x, 0.05, 1.42), 0xfff6e0, { g: 2.9 }); this.nose = nose.build(); this.kinds.forEach((g) => world.own(g)); world.own(this.nose);
    this.list = PASSING.map((p) => { const g = new THREE.Group(), L = p.kind === 3 ? 13.8 : 20.8, m = new THREE.InstancedMesh(this.kinds[p.kind], mats.solid, p.n); for (let i = 0; i < p.n; i++) m.setMatrixAt(i, M(TRACK2, 0, -i * L)); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; g.add(m); if (p.kind < 3) { const a = new THREE.Mesh(this.nose, mats.solid), b = new THREE.Mesh(this.nose, mats.solid); a.position.set(TRACK2, 0, L / 2 - 0.4); b.position.set(TRACK2, 0, -(p.n - 1) * L - L / 2 + 0.4); b.rotation.y = Math.PI; for (const o of [a, b]) { o.castShadow = true; o.frustumCulled = false; g.add(o); } } root.add(g); return { ...p, g, len: p.n * L, L }; }); this.near = 0;
  }
  /** 우리 자리만으로 정해지므로 되돌려도 어긋나지 않는다. 앞머리가 z=0 을 지날 때 s = at */
  move(s, all) { this.near = 0; this.x0 = 1e9; for (const p of this.list) { const z = (s - p.at) * (1 + p.k), vis = all || (z > -1300 && z - p.len < 1300); p.g.visible = vis; if (!vis) continue; p.g.position.z = z - p.L / 2; if (z > -45 && z - p.len < 45) { this.near = Math.min(1, Math.min(z + 45, 45 + p.len - z) / 20); this.rel = 1 + p.k; } } }
}
