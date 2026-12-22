import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, M, lerp, noise, gridGeo, sweep, tube, box, cyl, sph, alongPath } from '../lib/util.js';
import { hanokRoof, snowSlab, firewood, flip, twoSided } from './houses.js';
import * as T from '../lib/textures.js';

// 모든 소품은 fn(world, { x, z, rot, ... }) 꼴이다. 높이는 지형에 맞춰지고 충돌·조명도 함께 등록된다.
// rot 은 라디안이며 0 이면 앞면이 남쪽(+z)을 본다.

const rbox = (w, h, d, r = 0.05) => { const g = new RoundedBoxGeometry(w, h, d, 3, r); g.translate(0, h / 2, 0); return g; };
const board = (B, tex, w, h, at, d = 0.06) => { const mt = new THREE.MeshStandardMaterial({ map: tex, color: 0xb0aca4, roughness: 0.85 }), g = new THREE.BoxGeometry(w, h, d); B.add(mt, g, at); };

/** 놓을 자리. 이후 좌표는 모두 이 자리 기준(local)으로 쓴다 */
export function spot(world, x, z, rot = 0, y = world.height(x, z)) {
  const o = M(x, y, z, 0, rot), c = Math.cos(rot), s = Math.sin(rot), xz = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  return {
    o, y, xz, P: (mat, geo, at, color = null) => world.batch.add(mat, geo, at ? o.clone().multiply(at) : o, color),
    wall: (lx, lz, hx, hz, top, bottom) => { const [a, b] = xz(lx, lz); world.addBox(a, b, hx, hz, rot, y + top, bottom === undefined ? undefined : y + bottom); },
    post: (lx, lz, rad, top) => { const [a, b] = xz(lx, lz); world.addCyl(a, b, rad, y + top); },
    lamp: (lx, ly, lz, l) => world.lights.push({ p: V3(lx, ly, lz).applyMatrix4(o), c: 0xffc288, i: 1, r: 0.5, ...l }),
    seat: (lx, ly, lz, yaw = 0) => { const [a, b] = xz(lx, lz); world.addSeat({ x: a, z: b, y: y + ly, yaw: rot + yaw }); },
  };
}

/** 돌다리(홍예교). 길이 13.2m, 폭 3.4m. y 는 양 끝 바닥 높이 */
export function stoneBridge(world, { x: x0, z: z0, rot = 0, y = 0 }) {
  const { m, r } = world, { P, wall } = spot(world, x0, z0, rot, y), L = 6.6, top = (u) => 0.12 + 0.42 * (1 - u * u);
  for (let i = 0; i < 22; i++) { const u = (i + 0.5) / 11 - 1; for (let k = 0; k < 4; k++) P(m.stone, box(0.86, 0.22, 0.585), M(-1.32 + k * 0.88, top(u) - 0.22 + r.range(-0.012, 0.012), u * L, u * 0.127, r.range(-0.01, 0.01)), r.pick([0xffffff, 0xe2ded6, 0xcac6bd])); }
  for (const s of [-1, 1]) {
    P(m.stone, gridGeo(40, 8, (a, b) => { const z = (a * 2 - 1) * L, arch = Math.abs(z) < 3 ? -1.7 + Math.sqrt(9 - z * z) * 0.6 : -2.2; return [s * 1.78, lerp(Math.min(arch, top(z / L) - 0.3), top(z / L) - 0.03, b), z]; }, { orient: () => [0, 0, 0], uv: (a, b, p) => [p[2], p[1]] }));
    for (let i = 0; i <= 6; i++) { const u = i / 3 - 1; P(m.stone, box(0.2, 0.85, 0.2), M(s * 1.7, top(u * 0.97) - 0.05, u * L * 0.97)); P(m.stone, sph(0.13, 10, 8), M(s * 1.7, top(u * 0.97) + 0.86, u * L * 0.97)); P(m.snow, new THREE.SphereGeometry(0.145, 10, 5, 0, 7, 0, 1.4), M(s * 1.7, top(u * 0.97) + 0.88, u * L * 0.97)); }
    const rail = Array.from({ length: 21 }, (_, i) => { const u = i / 10 - 1; return V3(s * 1.7, top(u * 0.97) + 0.56, u * L * 0.97); }); P(m.stone, sweep(rail, [[-0.07, 0], [-0.07, 0.13], [0.07, 0.13], [0.07, 0], [-0.07, 0]])); P(m.snow, sweep(rail, [[-0.085, 0.1], [-0.06, 0.2], [0, 0.23], [0.06, 0.2], [0.085, 0.1]]));
    wall(s * 1.75, 0, 0.12, L, 1.6, -2);
  }
  P(m.stoneIn, flip(gridGeo(12, 24, (a, b) => { const z = (b * 2 - 1) * 3; return [(a * 2 - 1) * 1.78, -1.7 + Math.sqrt(Math.max(0, 9 - z * z)) * 0.6, z]; })));
  P(m.snow, gridGeo(24, 60, (a, b) => { const x = (a * 2 - 1) * 1.6, u = b * 2 - 1, n = noise(x * 1.6 + 3, u * 9) * 0.6 + noise(x * 5, u * 30) * 0.4; return [x, top(u) + lerp(-0.05, 0.05, n) + 0.05 * Math.max(0, Math.abs(x) - 0.9), u * L]; }));
  world.floors.push((x, z) => { const dx = x - x0, dz = z - z0, c = Math.cos(rot), s = Math.sin(rot), lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) < 1.75 && Math.abs(lz) < L ? y + top(lz / L) + 0.02 : -1e9; });
}

/** 단청 정자. 앞면만 트여 있다 */
export function pavilion(world, { x: x0, z: z0, rot = 0, name = '정자' }) {
  const { m, batch: B, r } = world, { o, y, P, wall, post, lamp, seat } = spot(world, x0, z0, rot); P(m.stone, box(4.6, 0.35, 4.6), M(0, -0.05, 0)); wall(0, 0, 2.3, 2.3, 0.3);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { P(m.wood, cyl(0.15, 0.13, 3.3, 12), M(a * 1.75, 0.3, b * 1.75), 0xb5523a); post(a * 1.75, b * 1.75, 0.18, 3); P(m.stone, cyl(0.26, 0.22, 0.2, 12), M(a * 1.75, 0.28, b * 1.75)); }
  for (let i = 0; i < 16; i++) P(m.pale, box(0.225, 0.07, 3.7), M(-1.74 + i * 0.232, 0.62, 0), r.pick([0xd3aa7a, 0xc69c6c, 0xb98f61])); for (const s of [-1, 1]) { P(m.wood, box(3.8, 0.2, 0.12), M(0, 0.48, s * 1.86)); P(m.wood, box(0.12, 0.2, 3.8), M(s * 1.86, 0.48, 0)); }
  wall(0, 0, 1.88, 1.88, 0.69); for (const e of [-1.05, -0.35, 0.35, 1.05]) seat(e, 0.69, 1.68);
  for (const [x, z, ry] of [[-1.8, 0, Math.PI / 2], [1.8, 0, Math.PI / 2], [0, -1.8, 0]]) { for (const h of [0.75, 1.05, 1.22]) P(m.wood, box(3.4, 0.07, 0.08), M(x, h, z, 0, ry), 0xb5523a); for (let i = 0; i < 12; i++) P(m.wood, box(0.05, 0.35, 0.05), M(x, 0.72, z, 0, ry).multiply(M(-1.6 + i * 0.29, 0, 0)), 0x4f7a5c); wall(x, z, ry ? 0.08 : 1.7, ry ? 1.7 : 0.08, 1.35); }
  for (const s of [-1, 1]) { P(m.wood, box(4.2, 0.24, 0.2), M(0, 3.35, s * 1.75), 0x4f7a5c); P(m.wood, box(0.2, 0.24, 4.2), M(s * 1.75, 3.35, 0), 0x4f7a5c); }
  hanokRoof(B, m, { W: 3.1, D: 3.1, H: 2.0, t0: 0.9, Wg: 0.35, lift: 0.55, seed: 44, eave: 1.3 }, o.clone().multiply(M(0, 3.05, 0))); world.camBox(x0, 0, z0, 3.1, 3.1, rot, y + 3, y + 5); lamp(0, 2.7, 0, { i: 1.2 });
  // 천장에 매단 네모 등
  P(m.metal, cyl(0.012, 0.012, 2.05, 6), M(0, 2.87, 0), 0x2b2622);
  P(m.glow, box(0.22, 0.3, 0.22), M(0, 2.55, 0)); for (const h of [2.52, 2.85]) P(m.wood, box(0.28, 0.04, 0.28), M(0, h, 0), 0x4a2f20); for (const a of [-1, 1]) for (const b of [-1, 1]) P(m.wood, box(0.025, 0.34, 0.025), M(a * 0.12, 2.53, b * 0.12), 0x4a2f20);
  board(B, T.sign([name], { size: 118, bg: '#2b211a', fg: '#efe2c4', border: '#8d6a3c' }), 1.3, 0.55, o.clone().multiply(M(0, 2.98, 1.93, 0.12)));
}

/** 삼층석탑 */
export function pagoda(world, { x, z, rot = 0 }) {
  const { m } = world, { P, wall } = spot(world, x, z, rot); let y = -0.1; for (const [w, h] of [[1.7, 0.3], [1.3, 0.55], [1.5, 0.12]]) { P(m.stone, box(w, h, w), M(0, y, 0)); y += h; } for (let i = 0; i < 3; i++) { const w = 0.85 - i * 0.17; P(m.stone, box(w, 0.62 - i * 0.16, w), M(0, y, 0)); y += 0.62 - i * 0.16; P(m.stone, cyl((w + 0.3) * 0.71, (w + 0.42) * 0.71, 0.1, 4), M(0, y, 0, 0, Math.PI / 4)); y += 0.1; P(m.stone, cyl((w + 0.42) * 0.71, w * 0.5, 0.2, 4), M(0, y, 0, 0, Math.PI / 4)); P(m.snow, cyl((w + 0.36) * 0.71, w * 0.42, 0.24, 4), M(0, y + 0.04, 0, 0, Math.PI / 4)); y += 0.2; } P(m.stone, cyl(0.1, 0.03, 0.6, 8), M(0, y, 0)); wall(0, 0, 0.85, 0.85, 3);
}

/** 버스 정류장. lines: 안내판 글 */
export function busStop(world, { x, z, rot = 0, lines = ['버스 정류장'] }) {
  const { m, batch: B } = world, { o, P, wall, lamp, seat } = spot(world, x, z, rot); P(m.conc, box(3.4, 0.14, 1.9), M(0, -0.03, 0)); P(m.brick, box(3.2, 2.3, 0.18), M(0, 0.1, -0.8)); for (const s of [-1, 1]) { P(m.brick, box(0.18, 2.3, 1.5), M(s * 1.51, 0.1, -0.12)); } P(m.conc, box(3.8, 0.16, 2.2), M(0, 2.38, 0)); snowSlab(B, m, o.clone().multiply(M(0, 2.54, 0)), 3.78, 2.18, 0.27);
  for (let i = 0; i < 3; i++) P(m.paleIn, box(2.5, 0.05, 0.13), M(0, 0.53, -0.62 + i * 0.16)); for (const s of [-1, 1]) P(m.concIn, box(0.14, 0.43, 0.42), M(s * 0.95, 0.1, -0.46)); board(B, T.sign(lines, { size: 100, bg: '#f3f0e6', fg: '#1f4f7c', border: '#1f4f7c' }), 1.5, 0.72, o.clone().multiply(M(0, 1.65, -0.68))); lamp(0, 2.15, 0.45, { i: 0.6, c: 0xffd9a0, r: 0.4 });
  wall(0, -0.8, 1.65, 0.12, 9); for (const s of [-1, 1]) wall(s * 1.5, 0, 0.12, 0.8, 9); wall(0, -0.45, 1.25, 0.25, 0.58); for (const e of [-0.75, 0, 0.75]) seat(e, 0.58, -0.42);
}

/** 둥근 버스 표지판 */
export function busSign(world, { x, z, rot = 0 }) {
  const { m, batch: B } = world, { o, P, post } = spot(world, x, z, rot); P(m.metal, cyl(0.035, 0.035, 2.6, 8)); board(B, T.sign(['버스'], { w: 256, h: 256, size: 96, bg: '#1f5f9e', fg: '#ffffff', border: '#ffffff' }), 0.5, 0.5, o.clone().multiply(M(0, 2.45, 0))); post(0, 0, 0.08, 9);
}

/** 마을 이름을 새긴 표지석(세로 네 글자 안팎) */
export function nameStone(world, { x, z, rot = 0, name }) {
  const { m, batch: B } = world, { o, P, wall } = spot(world, x, z, rot); const g = rbox(1.5, 2.1, 0.55, 0.22), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (noise(p.getX(i) * 2 + 9, p.getY(i) * 2) - 0.5) * 0.16; p.setXYZ(i, p.getX(i) * k * (1.08 - p.getY(i) * 0.1), p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); P(m.stone, g, M(0, 0.25, 0)); P(m.stone, rbox(2.3, 0.45, 1.1, 0.12), M(0, -0.1, 0), 0xb5b1a8); snowSlab(B, m, o.clone().multiply(M(0, 0.34, 0)), 2.2, 1.0, 0.09);
  const tx = T.sign([name], { w: 256, h: 512, size: 104, vertical: true, spacing: 116, bg: null, fg: '#26221e' }), mt = new THREE.MeshStandardMaterial({ map: tx, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }); mt.userData.noCast = true; B.add(mt, new THREE.PlaneGeometry(0.85, 1.7), o.clone().multiply(M(0, 1.3, 0.335))); wall(0, 0, 1.1, 0.5, 2.4);
}

/** 장승 */
export function jangseung(world, { x, z, rot = 0, text = '천하대장군', color = 0x9c7552 }) {
  const { m, batch: B } = world, { o, P, post } = spot(world, x, z, rot), c = color; P(m.wood, cyl(0.24, 0.21, 2.9, 14), M(0, -0.1, 0), c); P(m.wood, new THREE.SphereGeometry(0.255, 16, 10), M(0, 2.65, 0, 0, 0, 0, [1, 1.35, 1]), c); for (const s of [-1, 1]) { P(m.paintIn, sph(0.075, 12, 8), M(s * 0.095, 2.68, 0.2), 0xf3efe2); P(m.paintIn, sph(0.035, 8, 6), M(s * 0.095, 2.68, 0.262), 0x17120e); P(m.woodIn, tube([V3(s * 0.03, 2.82, 0.25), V3(s * 0.1, 2.86, 0.25), V3(s * 0.18, 2.8, 0.2)], 0.022, 5), null, 0x3a2618); P(m.wood, sph(0.07, 8, 6), M(s * 0.26, 2.62, 0.02, 0, 0, 0, [0.6, 1.6, 1]), c); } P(m.wood, new THREE.ConeGeometry(0.075, 0.3, 8), M(0, 2.56, 0.26, 0.15), c); P(m.paintIn, rbox(0.26, 0.11, 0.06, 0.03), M(0, 2.3, 0.2), 0x7c1f16); for (let k = 0; k < 6; k++) P(m.paintIn, box(0.03, 0.045, 0.03), M(-0.095 + k * 0.038, 2.335, 0.225), 0xf5f0e2); P(m.paintIn, cyl(0.3, 0.22, 0.12, 14), M(0, 2.94, 0), 0x2b2622); P(m.snow, new THREE.SphereGeometry(0.29, 14, 6, 0, 7, 0, 1.5), M(0, 3.03, 0, 0, 0, 0, [1, 0.6, 1]));
    const s = T.sign([text], { w: 128, h: 512, size: 74, vertical: true, bg: '#c9a87c', fg: '#1e1611' }), sm = new THREE.MeshStandardMaterial({ map: s, roughness: 0.9 }); B.add(sm, new THREE.CylinderGeometry(0.235, 0.247, 1.5, 12, 1, true, -0.62, 1.24), o.clone().multiply(M(0, 1.35, 0))); post(0, 0, 0.28, 9);
}

/** 솟대. h: 장대 높이 */
export function sotdae(world, { x, z, rot = world.r() * 6, h = 4.6 }) {
  const { m } = world, { P, post } = spot(world, x, z, rot); P(m.wood, tube([V3(0, -0.2, 0), V3(0.05, h * 0.5, 0.03), V3(0, h, 0)], [0.05, 0.045, 0.03], 7)); P(m.wood, sph(1, 12, 8), M(0, h + 0.1, 0, 0, 0, 0.1, [0.24, 0.1, 0.1])); P(m.wood, tube([V3(0.16, h + 0.12, 0), V3(0.24, h + 0.26, 0), V3(0.38, h + 0.28, 0)], [0.06, 0.04, 0.015], 6)); P(m.wood, new THREE.ConeGeometry(0.06, 0.2, 5), M(-0.28, h + 0.13, 0, 0, 0, 1.4)); P(m.snow, sph(1, 10, 6), M(-0.02, h + 0.18, 0, 0, 0, 0.1, [0.19, 0.045, 0.075])); post(0, 0, 0.09, 9);
}

/**
 * 전봇대와 전선, 가로등. poles: [x, z, 가로등이 보는 방향][]
 * 새가 앉을 수 있는 자리(전봇대마다 하나)를 돌려준다
 */
export function powerLine(world, poles) {
  const { m, batch: B, r } = world;
  const line = (a, b, sag, rad = 0.012) => { const pts = Array.from({ length: 13 }, (_, i) => { const t = i / 12, q = a.clone().lerp(b, t); q.y -= sag * 4 * t * (1 - t); return q; }); B.add(m.rubber, tube(pts, rad, 4)); };
  poles.forEach(([x, z, a], i) => { const { o, P, post, lamp } = spot(world, x, z, a); P(m.conc, cyl(0.17, 0.11, 8.2, 12), M(0, -0.2, 0)); post(0, 0, 0.2, 9); for (const h of [7.3, 6.7]) { P(m.metal, box(1.7, 0.08, 0.08), M(0, h, 0, 0, Math.PI / 2)); for (const s of [-0.75, 0, 0.75]) P(m.paintIn, cyl(0.05, 0.035, 0.14, 8), M(0, h + 0.08, s), 0x6b3f2a); P(m.snow, rbox(0.1, 0.06, 1.68, 0.025), M(0, h + 0.07, 0)); } if (i % 3 === 1) { P(m.metal, cyl(0.26, 0.26, 0.75, 14), M(0, 5.6, -0.38)); P(m.snow, sph(0.26, 12, 6), M(0, 6.35, -0.38, 0, 0, 0, [1, 0.4, 1])); }
    P(m.metal, tube([V3(0, 5.0, 0.1), V3(0, 5.5, 0.7), V3(0, 5.55, 1.5)], 0.035, 7)); twoSided(P, m.metal, () => new THREE.ConeGeometry(0.27, 0.2, 16, 1, true), M(0, 5.5, 1.55), 0x5d7f78, 0xdfe4dc); P(m.snow, new THREE.SphereGeometry(0.24, 12, 5, 0, 7, 0, 1.3), M(0, 5.49, 1.55, 0, 0, 0, [1, 0.7, 1])); P(m.bulb, sph(0.085, 10, 8), M(0, 5.42, 1.55)); lamp(0, 5.3, 1.55, { i: 2.6, r: 1 });
    const n = poles[i + 1]; if (n) for (const h of [7.5, 6.9]) for (const s of [-0.75, 0, 0.75]) line(V3(0, h, s).applyMatrix4(o), V3(0, h, s).applyMatrix4(spot(world, ...n).o), 0.5 + r() * 0.12); });
  return poles.map(([x, z, a]) => V3(0, 7.46, 0.4).applyMatrix4(spot(world, x, z, a).o));
}
/** 길을 따라 전봇대 자리를 고른다. side: 1|-1 어느 쪽에 세울지, offset: 길 중심에서의 거리. 둘 다 (길 위의 점) => 값 도 된다 */
export function polesAlong(path, { every = 23, start = 12, offset = 3.4, side = 1, keep = () => true, adjust = null } = {}) {
  return alongPath(path, every, start).filter(keep).map((p) => {
    const of = (v) => (typeof v === 'function' ? v(p) : v), s = of(side) * of(offset), c = V3(p.x - p.dz * s, 0, p.z + p.dx * s); adjust?.(c);
    return [c.x, c.z, Math.atan2(p.x - c.x, p.z - c.z)];
  });
}

/** 옆모습(z, y)을 폭만큼 밀어 만든 차체. 위로 갈수록 slim 만큼 좁아지고 모서리는 둥글다 */
function shell(side, w, { bevel = 0.045, slim = 0, from = 1.1 } = {}) {
  const s = new THREE.Shape(); side.forEach(([z, y, r], i) => (i ? (r ? s.absarc(z, y, r, r > 0 ? 0 : 0, Math.PI, false) : s.lineTo(z, y)) : s.moveTo(z, y))); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 18, steps: 1 }); g.translate(0, 0, -w / 2 + bevel); g.rotateY(-Math.PI / 2); // (z, y, x) -> 앞이 +z
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - slim * Math.max(0, p.getY(i) - from))); g.computeVertexNormals(); return g;
}
/** 바퀴. 옆으로 누운 회전체라 어느 쪽에서 봐도 막혀 있다 */
function wheel(P, m, x, y, z, R = 0.33, w = 0.2) {
  const s = Math.sign(x), lay = (pts, seg = 28) => { const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg); g.rotateZ(s > 0 ? -Math.PI / 2 : Math.PI / 2); return g; }; // 바깥이 +y
  P(m.rubber, lay([[0, -w / 2], [R * 0.62, -w / 2], [R * 0.93, -w * 0.46], [R, -w * 0.3], [R, w * 0.3], [R * 0.93, w * 0.46], [R * 0.66, w / 2], [R * 0.63, w * 0.36]]), M(x, y, z)); P(m.metal, lay([[R * 0.65, w * 0.4], [R * 0.6, w * 0.44], [R * 0.52, w * 0.2], [R * 0.3, w * 0.14], [R * 0.26, w * 0.36], [R * 0.12, w * 0.42], [0, w * 0.42]]), M(x, y, z), 0xd9dcde);
  for (let i = 0; i < 6; i++) { const a = i * 1.0472; P(m.dark, cyl(R * 0.055, R * 0.055, 0.012, 8), M(x + s * w * 0.16, y + Math.cos(a) * R * 0.42, z + Math.sin(a) * R * 0.42, 0, 0, -s * Math.PI / 2)); }
}
/** 1톤 트럭 */
export function truck(world, { x: x0, z: z0, rot = 0, color = 0x3568a8, plate = '눈골 81' }) {
  const { m, batch: B } = world, ZF = 1.42, ZR = -1.3, cr = Math.cos(rot), sr = Math.sin(rot), low = Math.min(...[[-0.7, ZF], [0.7, ZF], [-0.7, ZR], [0.7, ZR]].map(([a, b]) => world.height(x0 + a * cr + b * sr, z0 - a * sr + b * cr))), S = spot(world, x0, z0, rot, low - 0.02), { o, P, wall } = S, dk = 0x1d1f23, bz = -0.84, BL = 3.0;
  for (const s of [-1, 1]) { wheel(P, m, s * 0.72, 0.33, ZF); wheel(P, m, s * 0.72, 0.33, ZR); }
  // 차대: 세로보, 가로보, 차축, 바닥판
  for (const s of [-1, 1]) P(m.paintIn, box(0.09, 0.17, 4.3), M(s * 0.36, 0.52, -0.16), dk); for (const z of [-2.2, -1.75, -0.8, -0.2, 0.4]) P(m.paintIn, box(0.8, 0.1, 0.08), M(0, 0.55, z), dk); P(m.dark, box(0.66, 0.03, 4.2), M(0, 0.6, -0.16)); P(m.dark, box(1.1, 0.42, 1.5), M(0, 0.36, 1.42)); P(m.dark, box(0.34, 0.26, 0.8), M(0, 0.34, 0.45));
  for (const z of [ZF, ZR]) { const g = new THREE.CylinderGeometry(0.05, 0.05, 1.3, 12); g.rotateZ(Math.PI / 2); P(m.paintIn, g, M(0, 0.33, z), dk); } P(m.paintIn, sph(0.15, 14, 10), M(0, 0.33, ZR), dk); { const g = new THREE.CylinderGeometry(0.035, 0.035, 1.6, 10); g.rotateX(Math.PI / 2); P(m.paintIn, g, M(0, 0.4, -0.45, 0.06), 0x3a3d42); } P(m.metal, tube([V3(0.2, 0.42, 0.2), V3(0.22, 0.42, -0.9), V3(0.3, 0.5, -1.3), V3(0.32, 0.42, -2.2)], 0.028, 8), null, 0x6a6660);
  for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) P(m.paintIn, box(0.06, 0.018, 0.9 - Math.abs(k) * 0.12), M(s * 0.42, 0.42 + k * 0.02, ZR), 0x2a2c30); P(m.paint, rbox(0.34, 0.27, 0.72, 0.05), M(0.6, 0.42, -0.28), 0x3b3f45); P(m.paint, rbox(0.3, 0.26, 0.42, 0.03), M(-0.6, 0.43, -0.12), 0x2c2f34); P(m.paint, rbox(0.3, 0.2, 0.3, 0.03), M(-0.6, 0.47, -0.56), 0x55585d);
  { const g = new THREE.TorusGeometry(0.22, 0.085, 10, 24); g.rotateX(Math.PI / 2); P(m.rubber, g, M(0, 0.44, -1.86)); P(m.paintIn, cyl(0.17, 0.17, 0.06, 18), M(0, 0.41, -1.86), 0x6d7176); }
  // 운전석: 앞바퀴 자리를 파낸 옆모습
  const cab = shell([[0.7, 0.44], [0.72, 1.86], [0.82, 1.93], [1.5, 1.95], [1.62, 1.91], [2.1, 1.2], [2.2, 1.0], [2.23, 0.6], [2.2, 0.44], [ZF + 0.42, 0.44], [ZF, 0.44, 0.42], [ZF - 0.42, 0.44]], 1.66, { slim: 0.12 }); P(m.paint, cab, null, color); const half = (y) => 0.83 * (1 - 0.12 * Math.max(0, y - 1.1));
  const pane = (pts, mat, c, d = 0.008) => { const g = new THREE.BufferGeometry(), n = pts.length, v = V3(...pts[1]).sub(V3(...pts[0])).cross(V3(...pts[2]).sub(V3(...pts[0]))).normalize(), p = pts.map((q) => V3(...q).addScaledVector(v, d)); g.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap((q) => q.toArray()), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.flatMap(() => v.toArray()), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.flatMap(() => [0, 0]), 2)); g.setIndex(Array.from({ length: n - 2 }, (_, i) => [0, i + 1, i + 2]).flat()); P(mat, g, null, c); };
  const ws = (y, k) => { const t = (y - 1.2) / 0.71; return [k * (half(y) - 0.075), y, 2.1 - 0.48 * t]; }, wsO = (y, k) => { const q = ws(y, k); q[0] += k * 0.03; return q; }; pane([wsO(1.235, -1), wsO(1.235, 1), wsO(1.875, 1), wsO(1.875, -1)], m.rubber, 0x111214, 0.006); pane([ws(1.265, -1), ws(1.265, 1), ws(1.845, 1), ws(1.845, -1)], m.glass, null, 0.012);
  for (const s of [-1, 1]) {
    const at = (z, y, d = 0) => [s * (half(y) + d), y, z], poly = (q) => (s > 0 ? q : q.reverse()), W = (k) => poly([at(2.0 - k, 1.24 + k), at(1.6 - k * 0.7, 1.84 - k), at(0.86 + k, 1.84 - k), at(0.86 + k, 1.24 + k)]); pane(W(0).reverse(), m.rubber, 0x111214, 0.003); pane(W(0.03).reverse(), m.glass, null, 0.008);
    P(m.rubber, box(0.012, 0.6, 0.035), M(s * half(1.5), 1.24, 1.66, 0, 0, s * 0.099)); for (const [z, y, h, d] of [[0.8, 0.62, 1.22, 0.008], [1.93, 0.98, 0.26, 0.008]]) P(m.dark, box(0.012, h, d), M(s * (half(y + h / 2) - 0.002), y, z, 0, 0, h > 1 ? s * 0.05 : 0)); P(m.dark, box(0.01, 0.008, 1.12), M(s * 0.8285, 0.98, 1.37)); P(m.paintIn, rbox(0.02, 0.035, 0.15, 0.008), M(s * 0.838, 1.08, 0.95), 0x202226);
    { const g = new THREE.TorusGeometry(0.425, 0.028, 8, 20, Math.PI); g.rotateY(Math.PI / 2); P(m.rubber, g, M(s * 0.815, 0.44, ZF), dk); } P(m.paintIn, box(0.14, 0.03, 0.3), M(s * 0.78, 0.4, 0.86), dk);
    // 거울, 등, 흙받기
    P(m.rubber, tube([V3(s * 0.78, 1.72, 1.7), V3(s * 0.92, 1.68, 1.84), V3(s * 0.96, 1.52, 1.86)], 0.011, 6)); P(m.rubber, rbox(0.13, 0.25, 0.045, 0.02), M(s * 0.95, 1.33, 1.87, 0, s * 0.12)); P(m.metal, box(0.1, 0.21, 0.004), M(s * 0.947, 1.35, 1.845, 0, s * 0.12), 0xcfe0ea);
    P(m.paintIn, rbox(0.33, 0.19, 0.06, 0.03), M(s * 0.6, 0.74, 2.2), 0x24272b); P(m.metal, rbox(0.23, 0.145, 0.05, 0.03), M(s * 0.565, 0.763, 2.215), 0xf4f2e6); P(m.paintIn, rbox(0.07, 0.145, 0.05, 0.02), M(s * 0.725, 0.763, 2.212), 0xd8791f); P(m.dark, box(0.27, 0.3, 0.012), M(s * 0.7, 0.2, ZR - 0.46));
    { const g = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 20, 1, true, -1.25, 2.5); g.rotateZ(Math.PI / 2); g.rotateX(-Math.PI / 2); const q = g.clone(); P(m.rubber, g, M(s * 0.71, 0.33, ZR), dk); P(m.rubber, flip(q), M(s * 0.71, 0.33, ZR), dk); }
    P(m.paintIn, box(0.03, 0.05, 1.05), M(s * 0.8, 0.5, -0.25), 0x8b9096); P(m.paintIn, box(0.03, 0.05, 1.05), M(s * 0.8, 0.34, -0.25), 0x8b9096); for (const z of [-0.7, 0.2]) P(m.paintIn, box(0.03, 0.42, 0.04), M(s * 0.785, 0.34, z), 0x8b9096);
    P(m.paintIn, rbox(0.3, 0.11, 0.05, 0.02), M(s * 0.6, 0.58, bz - BL / 2 - 0.02), 0x2a2c30); for (const [k, c] of [[0.09, 0xa3201a], [0, 0xd8791f], [-0.09, 0xe8e4d8]]) P(m.paintIn, box(0.08, 0.075, 0.03), M(s * (0.6 + k), 0.597, bz - BL / 2 - 0.035), c);
  }
  // 앞 얼굴: 그릴, 범퍼, 와이퍼
  P(m.dark, rbox(0.78, 0.15, 0.05, 0.02), M(0, 0.75, 2.208)); for (let i = 0; i < 3; i++) P(m.metal, box(0.74, 0.012, 0.012), M(0, 0.785 + i * 0.04, 2.262), 0x9aa0a6); P(m.paint, rbox(1.7, 0.24, 0.16, 0.05), M(0, 0.37, 2.2), 0xc9cdd0); P(m.dark, rbox(0.9, 0.09, 0.03, 0.01), M(0, 0.41, 2.277)); for (const k of [-0.38, 0.22]) P(m.rubber, tube([V3(k, 1.23, 2.1), V3(k + 0.2, 1.32, 2.045), V3(k + 0.42, 1.36, 2.02)], 0.009, 5)); board(B, T.sign([plate], { w: 256, h: 64, size: 44, bg: '#e9efe6', fg: '#1d3b2a' }), 0.42, 0.11, o.clone().multiply(M(0, 0.55, 2.29)), 0.02);
  // 짐칸: 바닥, 뒷벽 틀, 여닫는 옆판
  P(m.paint, box(1.72, 0.09, BL), M(0, 0.77, bz), 0x5f676f); for (let i = 0; i < 6; i++) P(m.paintIn, box(1.5, 0.07, 0.07), M(0, 0.705, bz - 1.3 + i * 0.5), dk); const slab = (w, at, n) => { P(m.paint, box(w, 0.36, 0.04), at, color); for (let i = 0; i <= n; i++) P(m.paint, box(0.05, 0.32, 0.022), at.clone().multiply(M(-w / 2 + 0.06 + (i * (w - 0.12)) / n, 0.02, 0.028)), color); for (const y of [0, 0.32]) P(m.paint, box(w, 0.045, 0.024), at.clone().multiply(M(0, y, 0.028)), color); };
  for (const s of [-1, 1]) { slab(BL - 0.02, M(s * 0.85, 0.84, bz, 0, s * Math.PI / 2), 7); for (const z of [-0.95, 0, 0.95]) P(m.metal, box(0.03, 0.07, 0.05), M(s * 0.9, 0.8, bz + z), 0x44484d); } slab(1.74, M(0, 0.84, bz - BL / 2 + 0.01, 0, Math.PI), 4); P(m.paint, box(1.74, 0.38, 0.04), M(0, 0.84, bz + BL / 2 - 0.01), color);
  for (const x of [-0.8, -0.27, 0.27, 0.8]) P(m.paint, box(0.04, 0.78, 0.04), M(x, 1.2, bz + BL / 2 - 0.01), color); for (const y of [1.45, 1.69, 1.94]) P(m.paint, box(1.64, 0.04, 0.04), M(0, y, bz + BL / 2 - 0.01), color);
  board(B, T.sign([plate], { w: 256, h: 64, size: 44, bg: '#e9efe6', fg: '#1d3b2a' }), 0.42, 0.11, o.clone().multiply(M(0, 0.66, bz - BL / 2 - 0.03, 0, Math.PI)), 0.02);
  snowSlab(B, m, o.clone().multiply(M(0, 0.86, bz)), 1.66, BL - 0.06, 0.2); snowSlab(B, m, o.clone().multiply(M(0, 1.945, 1.17)), 1.42, 0.86, 0.17); snowSlab(B, m, o.clone().multiply(M(0, 1.17, 2.125, 0.35)), 1.4, 0.1, 0.04);
  wall(0, 1.45, 0.86, 0.85, 1.95); wall(0, bz, 0.9, BL / 2 + 0.05, 1.18);
}

/** 비닐하우스. length: 정수 m, 길이 방향은 local x */
export function greenhouse(world, { x, z, rot = 0, length = 14, seed = 1 }) {
  const { m } = world, { P, wall, lamp } = spot(world, x, z, rot), s = seed, L = length / 2, R = 2.3, Hh = 2.45, sec = (a) => [Math.cos(a) * R, Math.sin(a) ** 0.8 * Hh]; P(m.film, gridGeo(40, 20, (u, v) => { const [a, b] = sec(v * Math.PI); return [(u * 2 - 1) * L, b + Math.abs(Math.sin(u * length * Math.PI)) * -0.03, a]; })); for (let i = 0; i <= length; i++) P(m.metal, tube(Array.from({ length: 13 }, (_, k) => { const [a, b] = sec((k / 12) * Math.PI); return V3(-L + i, b + 0.015, a * 1.005); }), 0.025, 5)); P(m.snow, gridGeo(60, 16, (u, v) => { const X = (u * 2 - 1) * L * 0.995, a = (0.5 + (v - 0.5) * 0.62) * Math.PI, [c, b] = sec(a), n = noise(X * 0.9 + s * 9, v * 5), e = Math.min(v, 1 - v) * 2; return [X, b + lerp(-0.08, 0.17, Math.min(1, e * 2 + n - 0.5)), c]; }));
    for (const q of [-1, 1]) { P(m.film, gridGeo(16, 3, (u, v) => { const [a, b] = sec(u * Math.PI); return [q * L, b * v, a]; }, { orient: () => [0, 0, 0] })); P(m.metal, box(0.05, 2, 0.05), M(q * (L + 0.03), 0, 0.5)); P(m.metal, box(0.05, 2, 0.05), M(q * (L + 0.03), 0, -0.5)); P(m.metal, box(0.05, 0.05, 1), M(q * (L + 0.03), 1.95, 0)); } wall(0, 0, L, R, 2.4); for (const q of [-1, 1]) lamp(q * 3, 1.6, 0, { c: 0xffc27e, r: 0.9 });
}

/** 드럼통 모닥불과 통나무 의자. logs: 의자를 둘 방향(라디안) */
export function campfire(world, { x, z, logs = [0.6, 2.4, 4.3] }) {
  const { m } = world, { y, P, post } = spot(world, x, z); twoSided(P, m.metal, () => new THREE.CylinderGeometry(0.31, 0.3, 0.8, 20, 1, true), M(0, 0.4, 0), 0x6b4a38, 0x2c211b); for (const h of [0.05, 0.3, 0.55, 0.8]) P(m.metal, new THREE.TorusGeometry(0.31, 0.014, 6, 22), M(0, h, 0, Math.PI / 2), 0x5a3d2e); P(m.dark, new THREE.CircleGeometry(0.3, 18), M(0, 0.55, 0, -Math.PI / 2)); for (let i = 0; i < 6; i++) P(m.woodIn, cyl(0.05, 0.04, 0.75, 7), M(Math.cos(i) * 0.12, 0.45, Math.sin(i) * 0.12, Math.sin(i * 2.1) * 0.3, i, Math.cos(i * 1.7) * 0.3), 0x4a3426); post(0, 0, 0.36, 1.1); world.fires.push(V3(x, y + 0.95, z));
  for (const a of logs) { const X = x + Math.cos(a) * 1.9, Z = z + Math.sin(a) * 1.9, q = spot(world, X, Z, -a); const g = new THREE.CylinderGeometry(0.2, 0.22, 1.5, 12); g.rotateX(Math.PI / 2); q.P(m.wood, g, M(0, 0.2, 0)); for (const s of [-1, 1]) q.P(m.paleIn, new THREE.CircleGeometry(0.19, 12), M(0, 0.2, s * 0.752, 0, s > 0 ? 0 : Math.PI), 0xe3c69a); q.wall(0, 0, 0.2, 0.75, 0.42); for (const s of [-1, 1]) q.seat(0, 0.41, s * 0.36, -Math.PI / 2); }
}
/** 장작더미 */
export function woodpile(world, { x, z, rot = 0, w = 1.3, h = 0.7 }) {
  firewood(world.batch, world.m, x, world.height(x, z), z, w, h, rot, world.r); spot(world, x, z, rot).wall(0, 0, w / 2 + 0.05, 0.35, h + 0.15);
}

/** 눈사람 */
export function snowman(world, { x, z, rot = 0, scale = 1 }) {
  const { m, r } = world, s = scale, S = spot(world, x, z, rot), o = S.o.clone().multiply(M(0, 0, 0, 0, 0, 0, s)), P = (mat, g, at = M(), c = null) => world.batch.add(mat, g, o.clone().multiply(at), c); const ball = (R, y) => { const g = new THREE.SphereGeometry(R, 26, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (noise(p.getX(i) * 4 + x, p.getY(i) * 4 + p.getZ(i) * 3) - 0.5) * 0.09; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.94, p.getZ(i) * k); } g.computeVertexNormals(); P(m.snow, g, M(0, y, 0)); }; ball(0.52, 0.42); ball(0.36, 1.14); for (const q of [-1, 1]) { P(m.dark, sph(0.035, 8, 6), M(q * 0.12, 1.23, 0.31)); P(m.wood, tube([V3(q * 0.42, 0.62, 0), V3(q * 0.75, 0.86, 0.06), V3(q * 0.98, 1.05, 0.02)], [0.022, 0.018, 0.01], 5)); P(m.wood, tube([V3(q * 0.8, 0.9, 0.05), V3(q * 0.93, 0.9, 0.12)], 0.01, 4)); } P(m.paintIn, new THREE.ConeGeometry(0.045, 0.27, 9), M(0, 1.15, 0.45, Math.PI / 2), 0xe2702a); for (let k = -2; k <= 2; k++) P(m.dark, sph(0.018, 6, 5), M(k * 0.055, 1.02 + k * k * 0.012, 0.325)); for (const h of [0.35, 0.55, 0.72]) P(m.dark, sph(0.03, 8, 6), M(0, h, h > 0.7 ? 0.44 : 0.5)); const red = [0xb8322c, 0x2f6a55, 0x34558c, 0xc98a2b][Math.floor(r() * 4)]; P(m.cloth, new THREE.TorusGeometry(0.29, 0.065, 8, 24), M(0, 0.87, 0, Math.PI / 2), red); P(m.cloth, rbox(0.13, 0.42, 0.05, 0.02), M(0.17, 0.5, 0.42, -0.15, 0, 0.12), red); P(m.onggi, cyl(0.24, 0.17, 0.2, 14), M(0, 1.43, 0, -0.08), 0xdddddd); P(m.snow, new THREE.SphereGeometry(0.17, 12, 5, 0, 7, 0, 1.5), M(0, 1.62, -0.015, 0, 0, 0, [1, 0.5, 1])); S.post(0, 0, 0.5 * s, 1.5 * s);
}

/** 지붕 얹은 우물 */
export function well(world, { x, z, rot = 0 }) {
  const { m, batch: B, inst, r } = world, { o, y, P, post } = spot(world, x, z, rot); for (let k = 0; k < 3; k++) for (let i = 0; i < 14; i++) { const a = (i + k * 0.5) * 0.4488; inst.rock.add(M(x + Math.cos(a) * 0.72, y + 0.12 + k * 0.24, z + Math.sin(a) * 0.72, 0, -a, 0, [0.16, 0.14, 0.18]), r.pick([0xb6b0a4, 0x9c978d, 0x8b877f])); } P(m.dark, new THREE.CircleGeometry(0.6, 20), M(0, 0.4, 0, -Math.PI / 2)); P(m.snow, new THREE.TorusGeometry(0.72, 0.13, 8, 30), M(0, 0.72, 0, Math.PI / 2, 0, 0, [1, 1, 0.65])); for (const s of [-1, 1]) P(m.wood, box(0.13, 2.2, 0.13), M(s * 0.95, 0, 0)); P(m.wood, box(2.2, 0.12, 0.12), M(0, 1.95, 0)); hanokRoof(B, m, { W: 1.35, D: 0.85, H: 0.62, t0: 0, lift: 0.08, seed: 5, wallX: 0.95, eave: 0.7, snowT: 0.16 }, o.clone().multiply(M(0, 2.05, 0))); P(m.straw, tube([V3(0, 1.95, 0), V3(0.02, 1.2, 0)], 0.015, 5)); P(m.wood, cyl(0.12, 0.16, 0.28, 12), M(0.02, 0.92, 0)); post(0, 0, 0.95, 1.1);
}

/** 나무 가로등. 전선이 없는 산길용 */
export function lampPost(world, { x, z, rot = 0 }) {
  const { m } = world, { P, post, lamp } = spot(world, x, z, rot);
  P(m.wood, cyl(0.08, 0.065, 3.1, 9), M(0, -0.2, 0), 0xa58362); P(m.wood, box(0.07, 0.07, 0.75), M(0, 2.7, 0.3), 0xa58362); P(m.wood, tube([V3(0, 2.3, 0.05), V3(0, 2.55, 0.3), V3(0, 2.7, 0.5)], 0.025, 5), null, 0xa58362); P(m.snow, rbox(0.13, 0.08, 0.7, 0.03), M(0, 2.76, 0.3));
  P(m.metal, cyl(0.012, 0.012, 0.14, 5), M(0, 2.56, 0.58)); twoSided(P, m.metal, () => new THREE.ConeGeometry(0.17, 0.14, 14, 1, true), M(0, 2.52, 0.58), 0x4b4f55, 0xdfe0d8); P(m.snow, new THREE.SphereGeometry(0.15, 12, 5, 0, 7, 0, 1.3), M(0, 2.5, 0.58, 0, 0, 0, [1, 0.65, 1])); P(m.bulb, sph(0.06, 10, 8), M(0, 2.43, 0.58));
  post(0, 0, 0.1, 3); lamp(0, 2.38, 0.58, { i: 1.7, r: 0.8 });
}
/** 물가로 뻗은 나무 잔교. 시작점에서 local +z 로 length 만큼. y: 상판 높이 */
export function jetty(world, { x, z, rot = 0, length = 9, width = 1.8, y }) {
  const { m, r } = world, { P, seat } = spot(world, x, z, rot, y), n = Math.floor(length / 0.24), hw = width / 2; for (const e of [-0.42, 0.42]) seat(e, 0.03, length - 0.18);
  for (let i = 0; i < n; i++) P(m.wood, box(width + r.range(-0.06, 0.06), 0.07, 0.215), M(r.range(-0.02, 0.02), -0.07, (i + 0.5) * 0.24, 0, r.range(-0.012, 0.012)), r.pick([0xb99a78, 0xa3866a, 0x8f745b]));
  for (const s of [-1, 1]) { P(m.woodIn, box(0.12, 0.16, length), M(s * (hw - 0.2), -0.23, length / 2), 0x7d654f); for (let d = 0.3; d < length; d += 2.1) { P(m.wood, cyl(0.1, 0.09, 2.5, 9), M(s * (hw + 0.02), -1.95, d), 0x8f745b); P(m.snow, new THREE.SphereGeometry(0.115, 10, 5, 0, 7, 0, 1.4), M(s * (hw + 0.02), 0.53, d)); } }
  P(m.snow, gridGeo(14, Math.ceil(length * 4), (u, v) => { const a = (u * 2 - 1) * hw * 0.94, d = v * length * 0.985 + 0.03, e = Math.min(1, (1 - Math.abs(u * 2 - 1)) * 5); return [a, lerp(-0.04, 0.05, noise(a * 1.7 + 4, d * 1.1) * 0.7 + noise(a * 5, d * 4) * 0.4) * e, d]; }));
  const c = Math.cos(rot), s = Math.sin(rot); world.floors.push((px, pz) => { const dx = px - x, dz = pz - z, lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) < hw && lz > 0 && lz < length ? y + 0.02 : -1e9; });
}
