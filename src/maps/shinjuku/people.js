import * as THREE from 'three';
import { V3, M, box, cyl, sph, gridGeo, tube, clamp, rng } from '../../lib/util.js';
import { Zone } from './look.js';
import { Y, CAR, DOORS, RUN, escDrop, gateZ, GATE } from './layout.js';

// 역을 오가는 사람들. 여덟 가지 몸을 인스턴스로 그리고, 걸음은 정점 셰이더(look.js)에서 만든다.
// 승객은 지상 → 개찰구 → 승강장 줄 → 전동차 → (한 바퀴) → 지상으로 이어지는 한 줄기 흐름을 돈다.

const E = Math.PI / 2, SKIN = 0xf1c8a6, SHOE = 0x1d1a19;
/** 타원 단면을 쌓은 몸통. ring: [y, 반지름x, 반지름z, 중심x, 중심z] */
const loft = (rings, seg = 12) => gridGeo(seg, rings.length - 1, (u, v) => { const [y, a, b, cx = 0, cz = 0] = rings[Math.round(v * (rings.length - 1))], t = u * Math.PI * 2; return [cx + Math.cos(t) * a, y, cz + Math.sin(t) * b]; }, { orient: (v) => { const r = rings[Math.round(v * (rings.length - 1))]; return [r[3] ?? 0, r[0], r[4] ?? 0]; } });

/** 한 사람의 형상. 뼈 번호와 색 자리(1 윗옷, 2 아래옷, 3 머리카락, 0 고정색)를 정점에 적어 둔다 */
function bodyGeometry(look, o) {
  const Z = new Zone(look), B = [], put = (g, m, bone, slot, c = 0xffffff, p = {}) => { const n = Z.sol.p.length / 3; Z.geo(g, m, { c, ...p }); for (let i = n; i < Z.sol.p.length / 3; i++) B.push(bone, slot); };
  const F = o.female, w = F ? 0.92 : 1, skirt = o.skirt, coat = o.coat, H = 5;
  for (const s of [-1, 1]) { // 다리와 신발
    const x = s * 0.088 * w, r = skirt ? [0.075, 0.066, 0.045, 0.05, 0.034] : [0.086, 0.076, 0.062, 0.06, 0.056], b = s < 0 ? 1 : 2;
    put(loft([[0.94, r[0] * 0.8, r[0], x], [0.86, r[0], r[0] * 1.08, x], [0.7, r[1], r[1] * 1.08, x], [0.52, r[2], r[2] * 1.05, x], [0.44, r[2], r[2], x, -0.004], [0.32, r[3], r[3] * 1.08, x, -0.012], [0.09, r[4], r[4], x, -0.012], [0.07, 0.01, 0.01, x, -0.012]], 10), null, b, skirt ? 0 : 2, skirt ? (o.socks ?? 0x2a2a30) : 0xffffff);
    put(sph(1, 12, 8), M(x, 0.045, 0.045, 0, 0, 0, [0.05 * w, 0.05, 0.135]), b, 0, o.shoe ?? SHOE); put(box(0.085 * w, 0.02, 0.24), M(x, 0, 0.04), b, 0, 0x0e0d0d);
    const ax = s * 0.2 * w, a = s < 0 ? 3 : 4, t = o.puffy ? 1.32 : 1; // 팔과 손
    put(loft([[1.425, 0.02, 0.03, ax * 0.8], [1.405, 0.055 * t, 0.06 * t, ax * 0.93], [1.35, 0.058 * t, 0.062 * t, ax], [1.22, 0.05 * t, 0.055 * t, ax * 1.05], [1.12, 0.045 * t, 0.05 * t, ax * 1.08], [0.98, 0.043 * t, 0.046 * t, ax * 1.12], [0.87, 0.04 * t, 0.042 * t, ax * 1.13], [0.862, 0.02, 0.02, ax * 1.13]], 9), null, a, 1); put(sph(1, 9, 7), M(ax * 1.13, 0.815, 0.008, 0, 0, 0, [0.028, 0.058, 0.036]), a, 0, o.glove ? 0xf4f4f2 : SKIN);
  }
  const hem = coat ? 0.8 : o.puffy ? 0.84 : 0.82, t = o.puffy ? 1.14 : 1, ch = F ? 0.155 : 0.178;
  put(loft([[hem - 0.01, 0.02, 0.02], [hem, 0.165 * t * w, 0.118 * t], [0.94, 0.162 * t * w, 0.118 * t], [1.06, (F ? 0.132 : 0.155) * t, 0.102 * t], [1.2, ch * 0.97 * t, 0.112 * t, 0, 0.006], [1.31, ch * t, 0.114 * t, 0, 0.004], [1.385, ch * 0.93 * t, 0.088 * t], [1.425, 0.095, 0.066, 0, -0.004], [1.445, 0.056, 0.055, 0, -0.004]], 16), null, 0, 1);
  put(loft([[1.42, 0.05, 0.05, 0, -0.004], [1.5, 0.045, 0.047], [1.52, 0.02, 0.02]], 9), null, 0, 0, SKIN);
  if (skirt) put(loft([[0.98, 0.13 * w, 0.1], [0.9, 0.17 * w, 0.125], [0.72, 0.2, 0.16], [skirt, 0.225, 0.185], [skirt + 0.01, 0.2, 0.16], [0.7, 0.1, 0.1]], 18), null, 6, 2);
  if (coat) put(loft([[0.96, 0.158 * w, 0.115], [0.84, 0.176 * w, 0.132], [0.66, 0.192 * w, 0.15], [coat, 0.206 * w, 0.165], [coat + 0.01, 0.18 * w, 0.14], [0.66, 0.1, 0.1]], 18), null, 6, 1);
  // 셔츠와 옷깃, 넥타이, 리본, 단추, 목도리
  if (o.shirt) { put(loft([[1.2, 0.012, 0.006, 0, 0.116], [1.3, 0.036, 0.008, 0, 0.114], [1.4, 0.05, 0.012, 0, 0.082], [1.44, 0.058, 0.05, 0, 0.004]], 10), null, 0, 0, 0xf7f6f2); if (o.tie) put(loft([[1.2, 0.012, 0.005, 0, 0.123], [1.3, 0.017, 0.006, 0, 0.123], [1.4, 0.011, 0.007, 0, 0.094], [1.425, 0.018, 0.01, 0, 0.068]], 6), null, 0, 0, o.tie); for (const s of [-1, 1]) put(tube([V3(s * 0.052, 1.43, 0.048), V3(s * 0.058, 1.36, 0.103), V3(s * 0.012, 1.2, 0.121)], [0.012, 0.016, 0.007], 5), null, 0, 1, 0xd8d8d8); }
  if (o.ribbon) for (const s of [-1, 1]) put(sph(1, 8, 6), M(s * 0.032, 1.395, 0.098, 0, 0, s * 0.35, [0.035, 0.018, 0.012]), 0, 0, o.ribbon); if (o.buttons) for (let i = 0; i < 5; i++) put(sph(0.009, 7, 5), M(0, 1.36 - i * 0.085, i > 1 ? 0.106 : 0.114), 0, 0, 0xd9b24a);
  if (coat || o.zip) put(box(0.006, 0.52, 0.004), M(0, 0.86, 0.12 * t - 0.002), 0, 0, 0x2a2724); if (o.scarf) { put(new THREE.TorusGeometry(0.075, 0.034, 8, 16), M(0, 1.445, 0.004, E), 0, 0, o.scarf); put(box(0.07, 0.24, 0.03), M(0.045, 1.2, 0.105, -0.08), 0, 0, o.scarf); }
  // 머리: 얼굴은 점과 선 정도로만
  const hy = 1.6, face = new THREE.SphereGeometry(1, 18, 14), p = face.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i), k = y < 0 ? 1 - 0.26 * y * y : 1; p.setXYZ(i, p.getX(i) * 0.097 * k, y * 0.122, z * 0.104 * (y < 0 && z < 0 ? 0.88 : 1) * (y < 0 ? 1 - 0.08 * y * y : 1)); } face.computeVertexNormals(); put(face, M(0, hy, 0.004), H, 0, SKIN);
  for (const s of [-1, 1]) { put(sph(1, 8, 6), M(s * 0.037, hy - 0.012, 0.096, 0, s * 0.3, 0, [0.0125, F ? 0.019 : 0.0145, 0.008]), H, 0, 0x2a1d18); put(box(0.032, 0.0055, 0.006), M(s * 0.038, hy + 0.024, 0.098, 0, s * 0.32, -s * 0.08), H, 3, 0x8a8a8a); put(sph(0.02, 7, 5), M(s * 0.097, hy - 0.012, 0, 0, 0, 0, [0.5, 1.1, 0.8]), H, 0, SKIN); if (F) put(sph(1, 7, 5), M(s * 0.052, hy - 0.042, 0.088, 0, s * 0.5, 0, [0.015, 0.008, 0.004]), H, 0, 0xf0a08e); if (o.glasses) put(new THREE.TorusGeometry(0.023, 0.0028, 5, 14), M(s * 0.036, hy - 0.012, 0.108, 0, s * 0.22), H, 0, 0x1a1a1c); }
  put(sph(1, 7, 5), M(0, hy - 0.034, 0.106, 0, 0, 0, [0.009, 0.011, 0.01]), H, 0, 0xe9b793); put(box(0.026, 0.004, 0.006), M(0, hy - 0.067, 0.093), H, 0, 0xb5604f);
  const hair = new THREE.SphereGeometry(1, 20, 16), q = hair.attributes.position, short = o.hair === 'short', fringe = short ? 0.4 : 0.26; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), n = 1 + 0.025 * Math.sin(Math.atan2(z, x) * 11), front = z > 0.12 && y < fringe + 0.08 * Math.sin(x * 14) && !(!short && Math.abs(x) > 0.86), k = front || y < (short ? -0.35 : -0.75) ? 0.8 : 1; q.setXYZ(i, x * 0.11 * n * k, y * 0.136 * k * (y > 0 ? 1.03 : 1), z * 0.12 * n * k); } hair.computeVertexNormals(); put(hair, M(0, hy + 0.012, -0.004), H, 3);
  if (o.hair === 'long') put(loft([[1.66, 0.06, 0.03, 0, -0.07], [1.6, 0.105, 0.06, 0, -0.055], [1.46, 0.11, 0.055, 0, -0.068], [1.3, 0.1, 0.035, 0, -0.105], [1.2, 0.05, 0.02, 0, -0.112]], 12), null, H, 3); if (o.hair === 'bob') put(loft([[1.66, 0.09, 0.05, 0, -0.05], [1.58, 0.118, 0.085, 0, -0.03], [1.49, 0.112, 0.08, 0, -0.03], [1.475, 0.06, 0.04, 0, -0.03]], 14), null, H, 3); if (o.hair === 'bun') put(sph(0.052, 12, 9), M(0, 1.7, -0.09), H, 3);
  if (o.cap) { put(cyl(0.118, 0.13, 0.06, 20), M(0, 1.665, -0.004, -0.06), H, 0, o.cap); put(cyl(0.12, 0.119, 0.03, 20), M(0, 1.645, -0.002, -0.06), H, 0, 0xb8322a); put(cyl(0.1, 0.1, 0.008, 18), M(0, 1.646, 0.055, 0.22, 0, 0, [1, 1, 0.95]), H, 0, 0x141518); }
  // 가방과 전화
  if (o.bag === 'brief') { put(box(0.09, 0.27, 0.38), M(-0.235, 0.5, 0.01), 3, 0, o.bagColor ?? 0x2a211c, { g: 0.3 }); put(tube([V3(-0.235, 0.77, -0.06), V3(-0.235, 0.81, 0), V3(-0.235, 0.77, 0.07)], 0.009, 5), null, 3, 0, 0x191512); }
  if (o.bag === 'back') { put(sph(1, 12, 10), M(0, 1.16, -0.185, 0, 0, 0, [0.145, 0.215, 0.095]), 0, 0, o.bagColor ?? 0x2c3a55); put(sph(1, 10, 8), M(0, 1.07, -0.255, 0, 0, 0, [0.1, 0.1, 0.045]), 0, 0, o.bagColor ?? 0x2c3a55); for (const s of [-1, 1]) put(tube([V3(s * 0.1, 1.38, -0.09), V3(s * 0.115, 1.43, 0), V3(s * 0.115, 1.3, 0.12), V3(s * 0.13, 1.08, 0.08)], 0.016, 5), null, 0, 0, 0x1e2230); }
  if (o.bag === 'shoulder') { put(box(0.09, 0.2, 0.29), M(-0.245, 0.83, -0.02), 0, 0, o.bagColor ?? 0x8a5a3a, { g: 0.3 }); put(tube([V3(-0.245, 1.02, -0.12), V3(-0.18, 1.41, -0.03), V3(-0.13, 1.435, 0.0), V3(-0.18, 1.4, 0.05), V3(-0.245, 1.02, 0.1)], 0.01, 5), null, 0, 0, 0x4a3022); }
  put(box(0.072, 0.145, 0.009, true), M(0.226, 0.79, 0.045, 0.1), 7, 0, 0x101216); put(box(0.064, 0.134, 0.002, true), M(0.226, 0.79, 0.0405, 0.1), 7, 0, 0xcfe6ff, { e: 1.2 });
  const g = Z.geometry(); g.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(B), 2)); return g;
}
const DARK = [0x23262e, 0x2b2f3d, 0x1f2430, 0x34343a, 0x3a3530], HAIR = [0x1a1412, 0x241a15, 0x2e2019, 0x15110f, 0x4a3020];
/** 옷차림. w: 섞이는 비율(0 이면 직원) */
const KIND = [
  { shirt: 1, tie: 0x7a2430, hair: 'short', bag: 'brief', top: DARK, bottom: 'top', w: 5 },
  { puffy: 1, zip: 1, hair: 'short', bag: 'back', top: [0x2f4a6b, 0x5a6b3a, 0x8c3b2e, 0x2a2a2c, 0xc9a24a, 0x7a8790], bottom: [0x2b3448, 0x3b3a38, 0x6b6152], shoe: 0xdedbd4, w: 3 },
  { female: 1, coat: 0.46, hair: 'long', bag: 'shoulder', top: [0xb9946a, 0xd9c7ab, 0x7a2f38, 0x3a3f4c, 0x8f9aa3, 0xcfa3a0], bottom: DARK, hairs: [0x3a241a, 0x5a3824, 0x1f1613], w: 4 },
  { female: 1, skirt: 0.53, shirt: 1, ribbon: 0xb52a35, hair: 'bob', bag: 'shoulder', bagColor: 0x1f2a44, top: [0x24304f, 0x2a2d38, 0x5a4a3a], bottom: [0x5a6478, 0x7a3a3a, 0x3d4a3a], w: 3 },
  { buttons: 1, hair: 'short', bag: 'shoulder', bagColor: 0x1c2233, top: [0x17181d], bottom: [0x17181d], w: 2 },
  { female: 1, skirt: 0.47, hair: 'bun', bag: 'shoulder', bagColor: 0xc9b08a, socks: 0x3a3230, top: [0xe6dccb, 0xc77d7a, 0x7f9bb0, 0xf0ece4, 0x9a8bb0], bottom: [0x3b3a44, 0x6a5444, 0x2c3a4a], hairs: [0x4a2f20, 0x2a1b14], w: 3 },
  { coat: 0.5, shirt: 1, tie: 0x2a4a6a, scarf: 0x7a2f2a, glasses: 1, hair: 'short', bag: 'brief', bagColor: 0x4a3222, top: [0x3a3c42, 0x5a4a3a, 0x2a2f3a, 0x77705f], bottom: DARK, hairs: [0x6a6866, 0x2a2523, 0x8a8886], w: 3 },
  { shirt: 1, tie: 0x9a7a2a, cap: 0x202a44, glove: 1, hair: 'short', top: [0x26324f], bottom: [0x26324f], w: 0 },
];

export function buildPeople(k) {
  const { world, look } = k, r = rng(77), all = [], rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)], bag = KIND.flatMap((q, i) => Array(q.w).fill(i)), HY = Y.hall, PY = Y.plat;
  const add = (o) => { const kind = o.kind ?? bag[Math.floor(r() * bag.length)], q = KIND[kind], top = r.pick(q.top), p = { x: 0, y: 0, z: 0, yaw: 0, v: 0, gait: 0, amp: 0, ph: r() * 6, tel: 0, sit: 0, fade: 1, alive: true, rank: r(), size: r.range(0.94, 1.06) * (q.female ? 0.95 : 1.01), pace: r.range(1.05, 1.5), look: r(), path: [], stuck: 0, lost: 0, wait: 0, mode: 'walk', cols: [top, q.bottom === 'top' ? top : r.pick(q.bottom), r.pick(q.hairs ?? HAIR)], ...o, kind }; all.push(p); return p; };
  const place = (p, x, z, y) => { p.x = x; p.z = z; p.y = y; };

  // ── 길 조각. 왼쪽 통행이라 동쪽으로 갈 때는 북쪽 개찰구를, 나올 때는 남쪽을 쓴다
  const toHall = () => { const l = Math.random() < 0.55 ? 1.45 : rnd(-3.2, -2.1); return [[-124, rnd(-6, 4)], [-108.2, l], [-93, l], [-88, rnd(-2.6, -0.6)], [-68, rnd(-3, -0.8)]]; }, toStreet = () => { const l = Math.random() < 0.55 ? 2.95 : rnd(-0.9, 0.2); return [[-68, rnd(0.8, 3)], [-90, rnd(0.8, 2.6)], [-92.8, l], [-108.4, l], [-122, rnd(-4, 6)]]; };
  const out = () => pick([[-135, -9], [-135, 9.2], [-133.5, -8.6]]), enter = () => { const g = gateZ(Math.floor(rnd(0, 6))); return [[-52, rnd(-3.6, 3.4)], [-31.5, g], [-25.4, g]]; }, leave = () => { const g = gateZ(Math.floor(rnd(6, 12))); return [[-24.8, g], [-31.2, g], [-50, rnd(-2, 4)]]; };
  const stair = (down, B) => { const f = k.flights[B ? 2 : 1], e = f.esc.find((q) => q.go === (down ? 1 : -1)), l = Math.random() < 0.5 ? e.z : down === !B ? rnd(-2.2, -1.75) : rnd(-1.3, -0.95), a = [f.x - f.dir * 1.5, l], b = [f.x + f.dir * (RUN + 1.1), l]; return down ? [a, b] : [b, a]; };
  const paidIn = (B) => (B ? [[-19, rnd(-5.2, -3.9)], [10, rnd(-5.2, -3.9)], [25.8, rnd(-4.6, -3.6)]] : [[-22.8, rnd(-3, 1)]]), paidOut = (B) => (B ? [[25.8, rnd(3.6, 4.6)], [9, rnd(3.9, 5.2)], [-20, rnd(3.9, 5.2)]] : [[-22.8, rnd(1, 4)]]);
  /** 가게나 발매기 앞에 잠깐 들른다. 셋째 값은 머무는 시간 */
  const stopBy = () => { const a = Math.random(), i = Math.floor(rnd(0, 9)); return [a < 0.3 ? [-44.2 + (i === 4 ? 5 : i) * 1.25, 13.55, rnd(7, 14)] : a < 0.5 ? [rnd(-59, -52), -13.9, rnd(4, 9)] : a < 0.62 ? [rnd(-67, -62), -14.1, rnd(4, 9)] : a < 0.72 ? [rnd(-58, -54), 14.1, rnd(5, 9)] : a < 0.8 ? [-66, 13.6, rnd(6, 10)] : [-52, rnd(-4, 4)]]; };
  const WESTWARD = [[-38, -10], [-33.5, -14], [-33.5, -22]];

  // ── 승강장 줄
  const queue = new Map(), slot = (t, d) => { const key = t * 100 + d; if (!queue.has(key)) queue.set(key, []); return queue.get(key); }, drop = (p) => { if (p.t === undefined) return; const l = slot(p.t, p.d), i = l.indexOf(p); if (i >= 0) l.splice(i, 1); };
  const busy = DOORS.map((x, i) => i).filter((i) => Math.abs(DOORS[i] - 2) < 38), narrow = (x) => (x > -20.5 && x < -7.5) || (x > 11.5 && x < 24.5), spotOf = (p, i) => [DOORS[p.d] + (i % 2 ? 0.5 : -0.5) + p.look * 0.12, k.trains[p.t].s * (3.84 - (i >> 1) * 0.72)];
  const goPlatform = (p, from) => { // 자리가 있는 문을 골라 그 줄로 간다
    for (let n = 0; n < 14; n++) { p.t = Math.random() < 0.5 ? 0 : 1; p.d = pick(busy); if (slot(p.t, p.d).length < (narrow(DOORS[p.d]) ? 3 : 6)) break; } slot(p.t, p.d).push(p);
    const x = DOORS[p.d], B = x > 6, s = k.trains[p.t].s; p.path = [...from, ...paidIn(B), ...stair(true, B), [B ? 9.6 : -5.9, s * rnd(2.6, 3.1)], ...(Math.abs(x) > 24 || narrow(x) ? [[x + rnd(-1, 1), s * 3.35]] : [])]; p.mode = 'walk'; p.then = 'queue'; p.tel = 0;
  };
  const goOut = (p) => { const s = k.trains[p.t].s, B = p.x > 2, to = Math.random(); p.path = [[p.x + rnd(-0.6, 0.6), s * 3.3], [B ? 10 : -6.4, s * rnd(2, 3)], ...stair(false, B)]; if (to < 0.18 && B) p.path.push([27, 3.9], [38, 0.5], [51, rnd(-1.5, 1.5)]); else p.path.push(...paidOut(B), ...leave(), ...(to < 0.4 ? WESTWARD : [...toStreet(), out()])); p.mode = 'walk'; p.then = 'gone'; p.tel = 0; };
  const reborn = (p) => { // 화면에 잘 보이지 않는 통로 끝에서 다시 들어온다
    p.fade = 0; p.stuck = p.lost = p.wait = 0; const a = Math.random();
    if (p.role === 'rider') { if (a < 0.62) { place(p, ...out(), 0); goPlatform(p, [...toHall(), ...enter()]); } else { place(p, -33.5, -22, HY); goPlatform(p, [[-33.5, -13], [-38, -8], ...enter().slice(1)]); } return; }
    if (a < 0.3) { place(p, ...out(), 0); p.path = [...toHall(), ...stopBy(), ...WESTWARD]; } else if (a < 0.6) { place(p, -33.5, -22, HY); p.path = [[-33.5, -13], [-39, -8.6], ...stopBy(), ...toStreet(), out()]; } else if (a < 0.8) { place(p, 51, rnd(-1.5, 1.5), HY); p.path = [[38, 0.8], [27, 4.4], [9, 4.8], ...(Math.random() < 0.5 ? [[rnd(-2, 4), 12.2, 5]] : []), [-20, 4.9], ...leave(), ...toStreet(), out()]; } else { place(p, ...out(), 0); p.path = [...toHall(), ...enter(), [-19, -4.6], [10, -4.6], [27, -3.6], [38, -0.6], [51, rnd(-1.5, 1.5)]]; }
    p.mode = 'walk'; p.then = 'gone'; p.tel = 0;
  };

  for (let i = 0; i < 84; i++) add({ role: 'rider' }); for (let i = 0; i < 52; i++) add({ role: 'walker' });
  // 제자리에 있는 사람들: 직원, 점원, 전화를 보며 기다리는 사람, 의자에 앉은 사람. keep 은 막차 때도 남는다
  const still = (x, z, y, yaw, o = {}) => { const p = add({ role: 'still', mode: 'still', tel: r() < 0.6 ? 1 : 0, yaw, ...o }); place(p, x, z, y); }, keep = { rank: 0, tel: 0 };
  for (const [x, z, a, kind, o] of [[-31.6, 9.2, -E, 7, keep], [-25.9, 8.6, -E, 7, keep], [-51.6, -17.2, 0, 5, keep], [-45.4, -16.8, 0, 0, keep], [-43.2, -17.0, 0.4, 1, { tel: 0 }], [-62.6, -17.4, 0, 5, { tel: 0 }], [1.2, 14.7, Math.PI, 5, keep]]) still(x, z, HY, a, { kind, ...o });
  for (const x of [-47.6, -46.3, -44.3]) still(x, -14.95, HY, Math.PI, { tel: 0 }); for (const [x, z, a] of [[-55.2, 5.0, -E], [-63, -4.2, E], [-47.2, -5.2, -E], [-24.2, 7.6, 0], [-13.2, 7.4, 0.4], [16.3, -7.5, Math.PI], [26.3, 7.5, 0.3], [-51.2, 1.0, 2.4]]) still(x, z, HY, a); for (const [x, z, a] of [[-49.5, 14.4, Math.PI], [-48, 14.4, Math.PI], [-15.2, 12.5, Math.PI], [-13.2, 12.5, Math.PI], [30.5, -12.6, 0]]) still(x, z, HY, a, { sit: 1 });
  for (const [x, z, a] of [[-113, -4.6, 1.2], [-109.4, 7.4, -2.0], [-127.5, -12.6, Math.PI], [-126.4, -12.4, Math.PI], [-125.2, -12.7, Math.PI], [-128, -27.4, 0], [-126.6, -27.6, 0], [-125, -27.3, 0], [-112, -28, 1.4], [-101, -28.2, 1.4]]) still(x, z, 0, a); still(-117, 9.58, 0, Math.PI, { sit: 1 });
  still(-43.7, 0.34, PY, 0, { sit: 1 }); still(-36.5, -0.34, PY, Math.PI, { sit: 1 }); still(33.5, 0.34, PY, 0, { sit: 1 }); still(39.5, -0.34, PY, Math.PI, { sit: 1, kind: 0, nap: 1, ...keep }); still(-3.2, -3.0, PY, Math.PI, { kind: 7, ...keep }); still(28.4, 2.2, PY, 0.3);
  // 전동차 좌석에 앉은 승객. 차와 함께 움직인다
  k.trains.forEach((T, t) => { for (let i = 0; i < 17; i++) { const w = r() < 0.5 ? 1 : -1, dx = (Math.floor(r() * CAR.n) - 2) * CAR.pitch + CAR.doors[Math.floor(r() * 3)] + 1.06 + Math.floor(r() * 7) * 0.46; if (all.some((q) => q.role === 'seat' && q.t === t && q.w === w && Math.abs(q.dx - dx) < 0.4)) continue; add({ role: 'seat', mode: 'seat', t, w, dx, dz: w * (CAR.w - 0.36), sit: 1, tel: r() < 0.55 ? 1 : 0, yaw: w > 0 ? Math.PI : 0 }); } });

  // ── 그리기 묶음
  const groups = KIND.map((q, i) => {
    const list = all.filter((p) => p.kind === i); if (!list.length) return null; const g = bodyGeometry(look, q), n = list.length, attr = (name, s, fn) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); if (fn) list.forEach((p, j) => fn(p).toArray(a.array, j * s)); g.setAttribute(name, a); return a; };
    for (const c of [0, 1, 2]) attr(`iC${c}`, 3, (p) => new THREE.Color(p.cols[c])); const pose = attr('iPose', 4), ex = attr('iX', 2), m = new THREE.InstancedMesh(g, look.people, n); m.frustumCulled = false; world.scene.add(m); return { list, m, pose, ex };
  }).filter(Boolean);
  const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.95, 0.95).rotateX(-E), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: 'varying vec2 v;attribute float iF;varying float f;void main(){v=uv-.5;f=iF;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;varying float f;void main(){float d=dot(v,v)*4.;gl_FragColor=vec4(0.,0.,0.,.62*f*exp(-d*5.)*smoothstep(1.,.6,d));}' }), all.length); const sf = new THREE.InstancedBufferAttribute(new Float32Array(all.length), 1); shade.geometry.setAttribute('iF', sf); shade.frustumCulled = false; shade.renderOrder = 2; world.scene.add(shade);

  // ── 움직임
  const q = { x: 0, z: 0 }, movers = all.filter((p) => p.role === 'rider' || p.role === 'walker'), use = (k.gateUse = new Float32Array(GATE.n));
  const collide = (p) => { q.x = p.x; q.z = p.z; for (const b of world.near(p.x, p.z)) { if (b.top <= p.y + 0.46 || b.bottom > p.y + 1.3) continue; b.push(q, 0.17); } p.x = q.x; p.z = q.z; }, turn = (p, to, dt, s) => { p.yaw += Math.atan2(Math.sin(to - p.yaw), Math.cos(to - p.yaw)) * (1 - Math.exp(-s * dt)); };
  const escAt = (p) => { for (const { f, e, top } of k.escalators) { const u = (p.x - f.x) * f.dir; if (u > 0.4 && u < 11.6 && Math.abs(p.z - e.z) < 0.5 && Math.abs(p.y - (top - escDrop(u))) < 0.7) return f.dir * e.go * 0.48; } return null; };
  /** 다음 지점으로 한 걸음. 끝까지 가면 true */
  function walk(p, dt, player, i) {
    const w = p.path[0]; if (!w) return true; let dx = w[0] - p.x, dz = w[1] - p.z; const d = Math.hypot(dx, dz) || 1; if (d < (w[2] ? 0.18 : 0.6)) { if (w[2] > 1) { p.wait = w[2]; p.face = w[1] > 0 ? 0 : Math.PI; } p.path.shift(); p.stuck = 0; return !p.path.length; }
    dx /= d; dz /= d; let ax = 0, az = 0, slow = 1; const esc = escAt(p);
    for (const o of all) { if (o === p || o.fade < 0.3 || Math.abs(o.y - p.y) > 0.9) continue; const ex = p.x - o.x, ez = p.z - o.z, e2 = ex * ex + ez * ez; if (e2 > 0.72 || e2 < 1e-6) continue; const e = Math.sqrt(e2), f = (0.85 - e) * 1.5; ax += (ex / e) * f - dz * f * 0.35; az += (ez / e) * f + dx * f * 0.35; if (-(ex * dx + ez * dz) / e > 0.75 && e < 0.62) slow = Math.min(slow, 0.25); }
    const px = p.x - player.pos.x, pz = p.z - player.pos.z, pe = Math.hypot(px, pz); if (Math.abs(player.pos.y - p.y) < 0.9 && pe < 1.7 && pe > 1e-4) { const side = Math.sign(px * -dz + pz * dx) || (i % 2 ? 1 : -1), f = (1.7 - pe) * 0.9; if (px * dx + pz * dz < 0) { ax += -dz * side * f; az += dx * side * f; if (pe < 0.75) slow = Math.min(slow, 0.15); } if (pe < 0.55) { ax += (px / pe) * (0.55 - pe) * 6; az += (pz / pe) * (0.55 - pe) * 6; } } // 캐릭터를 비켜 간다
    p.v += ((esc !== null ? 0 : p.pace * slow) - p.v) * Math.min(1, dt * 5); const ox = p.x, oz = p.z; let mx = esc ?? dx * p.v + ax * 0.9, mz = esc === null ? dz * p.v + az * 0.9 : dz * 0.2; const cap = Math.max(1.7, p.v * 1.2), l = Math.hypot(mx, mz); if (l > cap) { mx *= cap / l; mz *= cap / l; }
    p.x += mx * dt; p.z += mz * dt; collide(p); const moved = Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, 1e-4); p.gait = esc !== null ? 0 : moved; if (moved > 0.15) turn(p, esc !== null ? Math.sign(esc) * E : Math.atan2(p.x - ox, p.z - oz), dt, 7);
    p.stuck = moved < 0.12 ? p.stuck + dt : Math.max(0, p.stuck - dt * 2); if (p.stuck > 5) { p.stuck = 0; p.lost++; if (p.path.length > 1 && Math.random() < 0.6) p.path.shift(); } return false;
  }
  function think(p, dt, player, i) {
    p.gait = 0; if (p.wait > 0) { p.wait -= dt; turn(p, p.face, dt, 6); return; } const T = p.t === undefined ? null : k.trains[p.t];
    if (p.mode === 'walk') { if (walk(p, dt, player, i)) p.mode = p.then === 'queue' ? 'queue' : 'leave'; if (p.lost > 3) { drop(p); p.mode = 'leave'; } }
    else if (p.mode === 'leave') { p.fade -= dt * 1.6; if (p.fade <= 0) { if (p.alive) reborn(p); else { p.mode = 'off'; p.fade = 0; } } }
    else if (p.mode === 'off') { if (p.alive) reborn(p); }
    else if (p.mode === 'queue') {
      const n = Math.max(0, slot(p.t, p.d).indexOf(p)), [x, z] = spotOf(p, n), d = Math.hypot(x - p.x, z - p.z); if (d > 0.25) { p.path = [[x, z, 0.01]]; walk(p, dt, player, i); p.path = []; p.tel = 0; } else { turn(p, T.s > 0 ? 0 : Math.PI, dt, 6); p.tel += ((p.look < 0.62 ? 1 : 0) - p.tel) * dt * 2; }
      if (T.phase === 'dwell' && T.open > 0.9 && T.t > 4.2 + n * 0.75 && T.t < T.len - 4.5 && d < 1.2) { drop(p); p.mode = 'board'; p.path = [[DOORS[p.d] + rnd(-0.2, 0.2), T.z - T.s * 0.75], [DOORS[p.d] + rnd(-2.2, 2.2), T.z + rnd(-0.35, 0.35), 0.01]]; p.stuck = 0; }
    } else if (p.mode === 'board') { const done = walk(p, dt, player, i); if (done || !T.stop || T.open < 0.15 || p.stuck > 3) { if (T.s * p.z < 5.2) { p.z = T.z - T.s * 0.6; p.x = clamp(p.x, DOORS[p.d] - 0.5, DOORS[p.d] + 0.5); } p.mode = 'ride'; p.dx = p.x - T.x; p.trip = T.trip; } }
    else if (p.mode === 'ride') {
      p.x = T.x + p.dx; p.y = PY; p.tel += ((p.look < 0.7 ? 1 : 0) - p.tel) * dt * 2; if (T.trip <= p.trip || T.phase !== 'dwell' || T.open < 0.85 || T.t > T.len - 7) return; if (!p.alive) { p.mode = 'leave'; return; }
      p.d = DOORS.reduce((a, b, j) => (Math.abs(b - p.x) < Math.abs(DOORS[a] - p.x) ? j : a), 0); p.mode = 'alight'; p.tel = 0; p.stuck = p.lost = 0; p.path = [[DOORS[p.d] + rnd(-0.25, 0.25), T.z - T.s * 0.8], [DOORS[p.d] + rnd(-0.3, 0.3), T.s * 4.1]];
    } else if (p.mode === 'alight') { if (walk(p, dt, player, i)) goOut(p); else if (T.open < 0.15) { if (T.s * p.z > 4.9) { p.mode = 'ride'; p.dx = p.x - T.x; p.trip = T.trip; } else goOut(p); } }
  }

  // 처음부터 흩어져 있도록 길 위의 임의 지점에서 시작한다
  const inWell = (x, z) => k.flights.slice(1).some((f) => x > f.hole.x0 && x < f.hole.x1 && Math.abs(z) < 2.7), levelOf = (x, z, p) => { if (x < -94) return x < -106 || Math.abs(z) > 3.9 ? 0 : world.floorAt(x, z, 0.4); const ahead = p.path.some((w) => [-21.5, 25.5].some((a) => Math.abs(w[0] - a) < 0.1)); return world.floorAt(x, z, p.then === 'queue' && !ahead && !inWell(x, z) ? PY + 0.3 : HY + 0.3); };
  const begin = (last) => movers.forEach((p, i) => {
    p.alive = p.rank < (last ? 0.2 : 1); if (!p.alive) { p.mode = 'off'; p.fade = 0; return; } reborn(p); p.fade = 1;
    if (p.role === 'rider' && i % 4 === 0) { p.path = []; place(p, ...spotOf(p, slot(p.t, p.d).indexOf(p)), PY); p.mode = 'queue'; return; }
    if (p.role === 'rider' && i % 4 === 1) { drop(p); p.t = 1; p.mode = 'ride'; p.dx = DOORS[Math.floor(rnd(2, 18))] + rnd(-2, 2); p.z = k.trains[1].z + rnd(-0.35, 0.35); p.y = PY; p.trip = -1; return; }
    let s = Math.random() ** 0.8 * 120, cx = p.x, cz = p.z; while (p.path.length > 2 && s > 0) { const w = p.path[0], l = Math.hypot(w[0] - cx, w[1] - cz); if (l > s) { cx += ((w[0] - cx) / l) * s; cz += ((w[1] - cz) / l) * s; break; } s -= l; [cx, cz] = w; p.path.shift(); } place(p, cx, cz, levelOf(cx, cz, p));
  });

  const m = new THREE.Matrix4(), rot = new THREE.Matrix4(), v = V3(); let step = 0, began = false;
  world.onUpdate(({ dt: raw, time, player, sound, live, timeOfDay }) => {
    const last = timeOfDay === 'last', dt = Math.min(raw, 0.05); if (!began) { began = true; begin(last); }
    if (dt > 0) { use.fill(0); movers.forEach((p, i) => {
      p.alive = p.rank < (last ? 0.2 : 1); if (!p.alive && (p.mode === 'walk' || p.mode === 'queue')) { drop(p); p.wait = 0; p.mode = 'leave'; } think(p, dt, player, i); if (p.mode !== 'leave' && p.mode !== 'off') p.fade = Math.min(1, p.fade + dt * 1.6);
      if (p.mode !== 'ride') { const g = world.floorAt(p.x, p.z, p.y + 0.5); if (g > Y.bed + 0.1) p.y += (g - p.y) * Math.min(1, dt * 14); else if (p.mode === 'walk') p.lost += dt * 2; }
      if (Math.abs(p.y - HY) < 0.3 && Math.abs(p.x - GATE.x) < 1.7) { const g = Math.floor((p.z - GATE.z0) / GATE.pitch); if (g >= 0 && g < GATE.n) use[g] = 1; }
    }); }
    for (const p of all) if (p.role === 'still' || p.role === 'seat') { if (p.role === 'seat') { const T = k.trains[p.t]; place(p, T.x + p.dx, T.z + p.dz, PY); } p.fade += ((p.rank < (last ? 0.3 : 1) ? 1 : 0) - p.fade) * Math.min(1, dt * 2); }
    let c = 0; for (const { list, m: mesh, pose, ex } of groups) {
      list.forEach((p, i) => {
        p.amp += (clamp(p.gait / 1.25, 0, 1.25) - p.amp) * Math.min(1, dt * 7); p.ph += (p.gait * dt * 4.5) / p.size; const hide = p.fade < 0.02 || Math.abs(p.x) > 215, calm = p.gait < 0.1 ? Math.sin(time * 0.7 + p.look * 40) * 0.05 : 0; m.makeTranslation(p.x, p.y, p.z).multiply(rot.makeRotationY(p.yaw + calm)); if (p.nap) m.multiply(rot.makeRotationZ(0.16)); mesh.setMatrixAt(i, m.scale(v.setScalar(hide ? 1e-4 : p.size))); pose.setXYZW(i, p.ph, p.amp, p.tel, p.sit); ex.setXY(i, p.look, p.fade);
        shade.setMatrixAt(c, rot.makeTranslation(p.x, p.y + 0.014, p.z)); sf.setX(c++, hide || p.sit ? 0 : p.fade);
      }); mesh.instanceMatrix.needsUpdate = pose.needsUpdate = ex.needsUpdate = true;
    } shade.instanceMatrix.needsUpdate = sf.needsUpdate = true;
    if (live && (step -= dt) <= 0) { step = 0.11; const p = pick(movers), d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z) + Math.abs(p.y - player.pos.y) * 3; if (p.gait > 0.6 && d < 9) { sound.burst(rnd(260, 420), 0.07, 0.07 * (1 - d / 9)); sound.burst(rnd(1500, 2600), 0.03, 0.03 * (1 - d / 9)); } } // 가까운 사람의 발소리
  });
  k.people = all; k.crowd = (pos) => movers.reduce((a, p) => a + (p.fade > 0.5 && Math.abs(p.y - pos.y) < 2 ? clamp(1 - Math.hypot(p.x - pos.x, p.z - pos.z) / 18) : 0), 0);
}
