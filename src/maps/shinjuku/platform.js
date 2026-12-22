import * as THREE from 'three';
import { M, cyl, sph } from '../../lib/util.js';
import { S } from './look.js';
import { Y, R, PLATFORM, COLS, DOORS, CAR, FLIGHTS, minus, holesIn } from './layout.js';
import * as P from './things.js';
import { tactile, ceilingBits } from './concourse.js';

const F = Y.plat, C = Y.platTop, BED = Y.bed, E = Math.PI / 2, EDGE = 5, WALLZ = 8.75, HALF = 0.95, GREEN = 0x5dbb3f;
export const TRACKS = [{ n: 1, z: CAR.z, s: 1, dir: -1 }, { n: 2, z: -CAR.z, s: -1, dir: 1 }]; // s: 승강장에서 본 쪽, dir: 달리는 방향

export function buildPlatform(k) {
  const { art, lm, world } = k, cuts = [-50, -20, 12, 50], zones = [k.zone(), k.zone(), k.zone()], holes = holesIn(PLATFORM), ZT = k.zone();
  const inHole = (a, b, z) => holes.some((h) => b > h.x0 - 0.1 && a < h.x1 + 0.1 && Math.abs(z) < 2.9), span = (Z, x0, x1, y0, y1, a, b, o) => Z.box(x0, x1, y0, y1, Math.min(a, b), Math.max(a, b), o);
  zones.forEach((Z, i) => {
    const r = R(cuts[i], cuts[i + 1], -EDGE, EDGE), { x0, x1 } = r; Z.box(x0, x1, F - 0.1, F, -EDGE, EDGE, { c: 0xaeaca2, s: S.floor, f: 'Y' });
    for (const s of [-1, 1]) {
      const z = s * EDGE, w = s * WALLZ, f = s > 0 ? 'z' : 'Z', ry = s > 0 ? Math.PI : 0;
      span(Z, x0, x1, BED, F, z, z + s * 0.01, { c: 0x55585a, s: S.conc, f: s > 0 ? 'Z' : 'z' }); span(Z, x0, x1, F - 0.12, F + 0.004, z - s * 0.28, z + s * 0.06, { c: 0xb9bab4, s: S.granite, f: 'YzZy' }); span(Z, x0, x1, F + 0.003, F + 0.007, s * 4.12, s * 4.42, { c: 0xe9b600, s: S.dots, f: 'Y' }); span(Z, x0, x1, F, F + 0.004, s * 4.03, s * 4.07, { c: 0xf4f4f0, f: 'Y' });
      // 선로: 도상, 침목, 레일
      span(Z, x0, x1, BED - 0.1, BED, z, w, { c: 0x5d5b57, s: S.ballast, f: 'Y' }); for (let x = x0 + 0.3; x < x1; x += 0.7) Z.box(x - 0.12, x + 0.12, BED, BED + 0.08, s * CAR.z - 1, s * CAR.z + 1, { c: 0x77736b, s: S.conc, f: 'xXzZY' });
      for (const q of [-0.56, 0.56]) { Z.box(x0, x1, BED + 0.08, BED + 0.22, s * CAR.z + q - 0.035, s * CAR.z + q + 0.035, { c: 0x6a5648, g: 0.3, f: 'zZ' }); Z.box(x0, x1, BED + 0.22, BED + 0.25, s * CAR.z + q - 0.036, s * CAR.z + q + 0.036, { c: 0xd4d8da, s: S.steel, g: 1, f: 'YzZ' }); }
      // 건너편 벽: 역명판, 조명 광고, 배관
      span(Z, x0, x1, BED, F + 0.1, w, w + s * 0.2, { c: 0x6f6d68, s: S.conc, f }); span(Z, x0, x1, F + 0.1, F + 2.6, w, w + s * 0.2, { c: 0xe9eae4, s: S.tile, f }); span(Z, x0, x1, F + 2.6, C, w, w + s * 0.2, { c: 0x4a4d50, s: S.conc, f }); span(Z, x0, x1, F + 0.62, F + 0.74, w - s * 0.02, w, { c: GREEN, g: 0.4, f });
      for (const [y, c] of [[2.75, 0x22252a], [2.95, 0x5a2f24], [3.15, 0x22252a]]) Z.geo(cyl(0.045, 0.045, x1 - x0, 8), M(x0, F + y, w - s * 0.1, 0, 0, -E), { c });
      for (let x = -45; x < 50; x += 7.5) {
        if (x < x0 || x >= x1) continue; const j = Math.round((x + 45) / 7.5);
        if (j % 2) { Z.geo(new THREE.BoxGeometry(3.0, 1.36, 0.08), M(x, F + 1.78, w - s * 0.05), { c: 0x2a2d31 }); Z.art(s > 0 ? art.nameS : art.nameN, x, F + 1.78, w - s * 0.095, ry, 2.9, 1.26, { e: 0.85 }); }
        else { Z.geo(new THREE.BoxGeometry(3.4, 1.8, 0.08), M(x, F + 1.72, w - s * 0.05), { c: 0x2a2d31 }); Z.art(art.adWide, x, F + 1.72, w - s * 0.095, ry, 3.3, 1.65, { s: S.ads, e: 0.85, seed: j * 0.23 + (s > 0 ? 0.5 : 0) }); }
        lm.spill(F, x, w - s * 1.2, 0xe8f0ff, 0.3, 1.6);
      }
      // 천장: 가장자리는 한 단 낮추고 줄등을 이어 단다
      span(Z, x0, x1, C - 0.55, C, s * 3.95, s * 5.0, { c: 0xe4e5df, s: S.ceil, f: 'yzZxX' }); span(Z, x0, x1, C - 0.6, C - 0.55, s * 4.5, s * 4.56, { c: GREEN }); span(Z, x0, x1, C, C + 0.1, z, w, { c: 0x3b3e41, s: S.conc, f: 'y' });
      Z.box(x0, x1, C - 0.3, C - 0.22, s * CAR.z - 0.05, s * CAR.z + 0.05, { c: 0x8d6a4a, g: 0.6 }); for (let x = x0 + 2; x < x1; x += 5) Z.box(x - 0.04, x + 0.04, C - 0.25, C, s * CAR.z - 0.12, s * CAR.z + 0.12, { c: 0x2b2e32 });
      P.tubes(k, Z, R(x0, x1, -9, 9), C - 0.55, [s * 4.24], { x0: x0 + 0.2, x1: x1 - 0.2, floor: F, i: 0.62, spread: 1.9, gap: 0.2, w: 0.16 }); lm.strip(F, x0, x1, Math.min(s * 7.4, s * 8.2), Math.max(s * 7.4, s * 8.2), 0.24, 0, R(x0, x1, -9, 9), 1.6);
      lm.shade(F, x0, x1, Math.min(w, w + s * 0.1), Math.max(w, w + s * 0.1), 0.4, 0.4);
    }
    for (const q of minus(R(x0, x1, -3.95, 3.95), holes)) Z.box(q.x0, q.x1, C, C + 0.1, q.z0, q.z1, { c: 0xe9e9e3, s: S.louver, f: 'y' });
    P.tubes(k, Z, r, C, [-1.05, 1.05], { x0: x0 + 0.3, x1: x1 - 0.3, floor: F, i: 0.55, skip: inHole, odd: i }); ceilingBits(k, Z, minus(R(x0, x1, -3.2, 3.2), holes)[0], C, 0.8);
  });
  for (const h of holes) lm.strip(F, h.x0 + 1, h.x1, -1.5, 1.5, 0.5, 0, R(h.x0, h.x1, -2.7, 2.7), 2);

  const Zx = (x) => zones[x < cuts[1] ? 0 : x < cuts[2] ? 1 : 2];
  // 기둥
  COLS.plat.forEach(([x, z], i) => { const Z = Zx(x); Z.geo(cyl(0.3, 0.3, C - F, 22), M(x, F, z), { c: 0xecebe4, s: S.tile, uv: [1.9, 3.7] }); Z.geo(cyl(0.33, 0.33, 0.18, 22), M(x, F, z), { c: 0x565c61, g: 0.4 }); Z.geo(cyl(0.305, 0.305, 0.16, 22), M(x, F + 2.0, z), { c: GREEN, g: 0.3 }); Z.geo(cyl(0.36, 0.36, 0.1, 22), M(x, C - 0.1, z), { c: 0x9aa2a6 }); k.S.pole(x, z, 0.31, F - 0.4, C); lm.shade(F, x - 0.2, x + 0.2, z - 0.2, z + 0.2, 0.58, 0.28); if (i % 2 === 0) for (const s of [-1, 1]) Z.art(art.stationV, x + s * 0.315, F + 1.5, z, s * E, 0.2, 0.85, { e: 0.1 }); });
  // 끝벽과 터널
  for (const s of [-1, 1]) {
    const Z = Zx(s * 49), x = s * 49.7, f = s > 0 ? 'x' : 'X', ry = s > 0 ? -E : E; Z.box(x, x + s * 0.3, F, C, -EDGE, EDGE, { c: 0xe6e9e6, s: S.tile, f: f + 'zZ' });
    for (const [i, z] of [[4, -2.2], [7, 2.2]]) P.poster(k, Z, i, x - s * 0.06, F + 1.65, z, ry, { h: 1.7, lit: true, floor: F }); Z.box(x, x - s * 0.05, F, F + 2.05, -0.5, 0.5, { c: 0x8d969b, s: S.steel }); Z.art(art.fireA, x - s * 0.06, F + 2.28, 0, ry, 0.75, 0.32, { e: 1.6 });
    for (const t of [-1, 1]) {
      const a = s * 50.2, b = s * 215, zl = Math.min(t * 4.75, t * WALLZ), zh = Math.max(t * 4.75, t * WALLZ), T = { c: 0x5a5854, s: S.conc };
      ZT.box(a, b, BED - 0.1, BED, zl, zh, { ...T, f: 'Y' }); ZT.box(a, b, BED, F + 2.95, zl - 0.2, zl, { ...T, f: 'Z' }); ZT.box(a, b, BED, F + 2.95, zh, zh + 0.2, { ...T, f: 'z' }); ZT.box(a, b, F + 2.95, F + 3.1, zl, zh, { ...T, f: 'y' });
      Z.box(a, a + s * 0.4, F + 2.95, C + 0.1, zl - 0.2, zh + 0.2, { c: 0x77746e, s: S.conc, f }); Z.box(a, a - s * 0.06, F + 2.95, F + 3.12, zl, zh, { c: 0xe8b400, s: S.shutter });
      for (const q of [-0.56, 0.56]) ZT.box(a, b, BED + 0.08, BED + 0.25, t * CAR.z + q - 0.035, t * CAR.z + q + 0.035, { c: 0x9aa0a4, s: S.steel }); for (const y of [1.2, 1.4, 1.6]) ZT.geo(cyl(0.035, 0.035, 165, 6), M(s > 0 ? 50 : -215, F + y, t * (WALLZ - 0.08), 0, 0, -E), { c: 0x1d1f22 });
      for (let q = 54; q < 210; q += 12) ZT.box(s * q - 0.35, s * q + 0.35, F + 2.1, F + 2.2, t * WALLZ - 0.08, t * WALLZ + 0.08, { c: 0xffd9a0, e: 3, l: 1 });
    }
    ZT.box(s * 215 - 0.1, s * 215 + 0.1, BED, C, -9, 9, { c: 0x050506 });
  }

  // 승강장 문: 고정 칸은 묶음에, 움직이는 문짝은 인스턴스로
  for (const { s } of TRACKS) {
    const a = Math.min(s * 4.62, s * 4.84), b = Math.max(s * 4.62, s * 4.84), ends = [-49.7, ...DOORS.flatMap((d) => [d - HALF, d + HALF]), 49.7], ry = s > 0 ? Math.PI : 0, zf = s * (4.62 - 0.012);
    for (let i = 0; i < ends.length; i += 2) {
      const p = ends[i], q = ends[i + 1], m = (p + q) / 2, Z = Zx(m); Z.box(p, q, F, F + 1.3, a, b, { c: 0xe3e6e6, g: 0.5 }); Z.box(p, q, F + 1.3, F + 1.34, a - 0.02, b + 0.02, { c: 0x9aa2a6, s: S.steel }); Z.box(p, q, F + 0.86, F + 0.98, a - 0.006, b + 0.006, { c: GREEN, f: 'zZ' }); Z.box(p, q, F, F + 0.1, a - 0.008, b + 0.008, { c: 0x4a5056, f: 'zZ' }); lm.shade(F, p, q, a, b, 0.42, 0.22); k.S.block(p, q, a, b, F - 0.4, C); if (q - p < 2) continue;
      Z.art(s > 0 ? art.nameS : art.nameN, m, F + 0.46, zf, ry, 0.98, 0.42, { e: 0.05 }); for (const t of [p + 0.42, q - 0.42]) { const j = DOORS.findIndex((d) => Math.abs(d - (t < m ? p - HALF : q + HALF)) < 0.1); if (j >= 0) Z.art(art.doorNo[j % 4], t, F + 1.14, zf, ry, 0.44, 0.22, { e: 0.1 }); }
    }
    DOORS.forEach((d, j) => { const Z = Zx(d); for (const q of [-0.5, 0.5]) for (const t of [3.55, 2.95]) if (t > 3 || !inHole(d - 1, d + 1, 0)) Z.art(art.queue, d + q, F + 0.009, s * t, ry, 0.34, 0.34, { s: S.neon, rx: -E, c: j % 4 === 0 ? 0xff9ac0 : 0xffffff }); });
  }
  // 매달린 표지: 역명판, 번호표, 전광판, 시계
  for (const x of [-42, -31, 1, 33, 44.5]) Zx(x).hang(art.nameN, art.nameS, x, F + 2.78, 0, 0, 1.7, 0.74, { top: C, e: 0.95 });
  for (const x of [-37, -24.5, -5.5, 9.4, 27.5, 39]) { Zx(x).hang(art.t1b, art.t1, x, F + 2.42, 3.1, E, 1.7, 0.242, { top: C, e: 0.85 }); Zx(x).hang(art.t2, art.t2b, x, F + 2.42, -3.1, E, 1.7, 0.242, { top: C, e: 0.85 }); }
  k.board(Zx(-34), -34.8, 0, -E, 3.2, F + 2.95, C); k.board(Zx(6), 6.8, 0, -E, 3.2, F + 2.9, C); k.board(Zx(40), 38.6, 0, -E, 3.2, F + 2.95, C);
  FLIGHTS.slice(1).forEach((f) => {
    const x = f.x + f.dir * 15.7, Z = Zx(x), ry = f.dir > 0 ? E : -E; Z.hang(art.stairUp, null, x, F + 2.62, 0, ry, 4.6, 0.44, { top: C, e: 0.3 }); Z.art(art.floorOut, f.x + f.dir * 14.6, F + 0.008, -1.5, ry, 0.95, 0.95, { s: S.neon, rx: -E });
    for (const [z, a] of [[f.hole.z0 - 0.11, Math.PI], [f.hole.z1 + 0.11, 0]]) for (let q = 0; q < 3; q++) P.poster(k, Zx(f.x), q * 4 + (a ? 2 : 0) + (f.dir > 0 ? 0 : 1), f.x + f.dir * (1.2 + q * 2.1), F + 1.62, z, a, { h: 1.35, lit: q === 1, floor: F });
    tactile(Z, [[f.x + f.dir * 12.8, -1.5], [f.x + f.dir * 14.0, -1.5], [f.x + f.dir * 14.0, 4.1]], F);
  });
  P.clock(k, Zx(-21), -21.4, F + 2.72, 0, -E, 0.3, true); Zx(-21).geo(cyl(0.03, 0.03, C - F - 3.0, 8), M(-21.4, F + 3.0, 0), { c: 0x3a3d42 });
  // 의자·자판기·휴지통
  for (const [x, n] of [[-43, 4], [-37, 5], [-31, 4], [33, 5], [39, 5], [44.5, 3]]) { P.bench(k, Zx(x), { x, y: F, z: 0.32, n }); P.bench(k, Zx(x), { x, y: F, z: -0.32, rot: Math.PI, n }); }
  for (const [z, kind] of [[-1.1, 2], [0, 0], [1.1, 1]]) P.vending(k, Zx(-21), { x: -20.55, y: F, z, rot: -E, kind }); for (const [z, kind] of [[-0.6, 1], [0.55, 0]]) P.vending(k, Zx(25), { x: 24.55, y: F, z, rot: E, kind });
  P.bin(k, Zx(25), { x: 24.4, y: F, z: 1.8, rot: E, n: 2 }); P.bin(k, Zx(3), { x: 2.4, y: F, z: 0, n: 3 }); P.adPillar(k, Zx(-4), { x: -4.6, y: F, z: 0, h: 2.4, w: 0.9, seed: 0.4 }); P.extinguisher(k, Zx(-2), { x: -2, y: F, z: -1.4 }); P.wetSign(k, Zx(-27), { x: -26.4, y: F, z: 1.4 });
  for (const x of [-48, 48.2]) { const Z = Zx(x); Z.geo(cyl(0.11, 0.11, 1.35, 14), M(x, F, 0), { c: 0xd3362a, g: 0.4 }); Z.geo(sph(0.05, 10, 8), M(x, F + 1.2, 0.1), { c: 0xffe14a, e: 1 }); k.S.pole(x, 0, 0.14, F - 0.4, F + 1.4); }

  // 문짝
  const leaf = k.zone(), h = HALF / 2; leaf.box(-h, h, 0.08, 0.74, -0.05, 0.05, { c: 0xe3e6e6, g: 0.5 }).box(-h, h, 1.18, 1.25, -0.05, 0.05, { c: 0x9aa2a6, s: S.steel }).box(-h, h, 0.5, 0.62, -0.054, 0.054, { c: GREEN }).box(-h + 0.06, h - 0.06, 0.74, 1.18, -0.012, 0.012, { c: 0xcfe6ea, glass: true, e: 0.16 }); for (const q of [-1, 1]) leaf.box(q * (h - 0.03) - 0.03, q * (h - 0.03) + 0.03, 0.74, 1.18, -0.05, 0.05, { c: 0x9aa2a6, s: S.steel });
  const gs = leaf.geometry(leaf.sol), gg = leaf.geometry(leaf.gls), n = DOORS.length * 2, leaves = TRACKS.map(() => [new THREE.InstancedMesh(gs, k.look.solid, n), new THREE.InstancedMesh(gg, k.look.glass, n)]), m = new THREE.Matrix4(), shown = [-1, -1]; leaves.forEach(([a, b]) => { a.frustumCulled = b.frustumCulled = false; b.renderOrder = 5; world.scene.add(a, b); });
  k.setGate = (i, o) => { if (Math.abs(shown[i] - o) < 1e-4) return; shown[i] = o; const { s } = TRACKS[i]; DOORS.forEach((d, j) => { for (const q of [0, 1]) { m.makeTranslation(d + (q ? 1 : -1) * (h + o * HALF * 0.98), F, s * 4.73); for (const l of leaves[i]) l.setMatrixAt(j * 2 + q, m); } }); leaves[i].forEach((l) => { l.instanceMatrix.needsUpdate = true; }); };
  k.setGate(0, 0); k.setGate(1, 0);
  return [...zones, ZT];
}
