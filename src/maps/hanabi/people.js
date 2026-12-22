import * as THREE from 'three';
import { M, clamp, lerp } from '../../lib/util.js';
import { DEFORM, PAINT, figure } from './figure.js';
import { meander } from './layout.js';

const YUKATA = [[0x22356e, 0xd9b33c], [0xf2eee4, 0xc93a4a], [0x7a2450, 0xf2d9a0], [0x1c4a5e, 0xe8763c], [0xe88aa8, 0x5a3a8a], [0x3a3f48, 0xb8bcc4], [0x5fa8c8, 0xf4e070], [0xf4e4c0, 0x2f6fa8], [0x4a2f6e, 0xf09ab8], [0xc8402c, 0x1f2a4a], [0x2f5f48, 0xe9d9a8], [0x16204a, 0xf0f0ec], [0xf6d0da, 0xc83a6a], [0x8fb8a0, 0x7a2f3a]], HAIR = [0x17120f, 0x241812, 0x2f1f16, 0x1a1614, 0x3a2518, 0x8a8682];
const HAPPI = [[0x1f3f8a, 0xf4f0e6], [0xa8201a, 0xf4f0e6], [0x2a2f3a, 0xc8402c]], C = new THREE.Color(), rgb = (h) => { C.set(h); return [C.r, C.g, C.b]; };

class Crowd {
  constructor(ctx, sit) { this.ctx = ctx; this.sit = sit; this.list = []; }
  /** p: { x, y, z, yaw, s 크기, mode, phase, amt, items(부품 번호 배열), hair, col, pat } */
  add(p) { this.list.push(p); return p; }
  build() {
    const { world, F, uTime } = this.ctx, r = world.r, n = this.list.length, g = figure(this.sit), dy = this.sit ? -0.72 : 0, aH = new Float32Array(n * 4), aO = new Float32Array(n * 4); this.aA = new Float32Array(n * 4);
    const mat = F.patch(world.own(new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide })), 'folk'), base = mat.onBeforeCompile, key = mat.customProgramCacheKey;
    const vert = (s) => { s.uniforms.uTime = uTime; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime;flat varying float vNr;${DEFORM(dy)}`); };
    mat.onBeforeCompile = (s, q) => {
      base(s, q); vert(s); s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal,foP=position;pose(foP,objectNormal);vSlot=aP.y;vHair=aH;vObi=aO.rgb;vPat=mod(aO.w,10.);').replace('#include <begin_vertex>', 'vec3 transformed=foP;vNr=smoothstep(2.3,3.1,distance(cameraPosition.xz,instanceMatrix[3].xz));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nflat varying float vNr;varying vec3 vLoc,vObi;varying float vSlot,vPat;varying vec4 vHair;').replace('#include <color_fragment>', PAINT);
    }; mat.customProgramCacheKey = () => `folk${this.sit}|${key()}`;
    const depth = world.own(new THREE.MeshDepthMaterial()); depth.onBeforeCompile = (s) => { vert(s); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position,foN=vec3(0.,1.,0.);pose(transformed,foN);'); }; depth.customProgramCacheKey = () => `folkD${this.sit}`;
    const im = (this.im = new THREE.InstancedMesh(g, mat, n)); im.customDepthMaterial = depth;
    this.list.forEach((p, i) => { const [y, o] = p.col ?? r.pick(YUKATA); p.hair ??= r.pick([1, 1, 2, 2, 3]); let items = (p.items ?? []).reduce((a, k) => a + 2 ** (k - 4), 0); if (p.hair === 1 && r() < 0.6) items += 32; im.setColorAt(i, C.set(y)); aH.set([...rgb(r() < 0.12 ? HAIR[5] : r.pick(HAIR.slice(0, 5))), p.hair], i * 4); aO.set([...rgb(o), (p.pat ?? Math.floor(r() * 6)) + 10 * items], i * 4); p.i = i; p.sd = r(); this.put(p); });
    g.setAttribute('aA', (this.attr = new THREE.InstancedBufferAttribute(this.aA, 4))); g.setAttribute('aH', new THREE.InstancedBufferAttribute(aH, 4)); g.setAttribute('aO', new THREE.InstancedBufferAttribute(aO, 4)); im.castShadow = !this.sit; im.receiveShadow = true; im.frustumCulled = false; world.folk.add(im);
  }
  put(p) { this.im.setMatrixAt(p.i, M(p.x, p.y, p.z, 0, p.yaw, 0, p.s ?? 1)); this.aA.set([p.mode, p.phase ?? 0, p.amt ?? 0, p.sd], p.i * 4); }
}
const size = (r) => (r() < 0.22 ? r.range(0.62, 0.78) : r.range(0.92, 1.06)); // 아이와 어른

/** 온 마을 사람들. seats: 돗자리 자리, stalls: 노점, drum: 망루 */
export function buildPeople(ctx, { seats, stalls, drum }) {
  const { world, r } = ctx, stand = new Crowd(ctx, false), sit = new Crowd(ctx, true), H = world.floorAt, solid = (p) => world.addFolk(p.x, p.z, 0.2 * (p.s ?? 1) + 0.05, p.y + 1.6 * (p.s ?? 1));
  for (const q of seats) { const s = size(r), fan = r() < 0.45; sit.add({ ...q, s, mode: fan ? 1 : r() < 0.18 ? 3 : 6, items: fan ? [4] : [] }); world.addFolk(q.x, q.z, 0.25, q.y + 0.85 * s); }
  for (const s of stalls) {
    const [x, z, yaw] = s.keeper; stand.add({ x, z, y: H(x, z, 2), yaw, s: r.range(0.96, 1.05), mode: 4, items: [8], hair: 2, col: r.pick(HAPPI), pat: r.pick([0, 1, 5]) });
    for (const [fx, fz, fy] of s.front) if (r() < 0.42) { const food = r() < 0.4; solid(stand.add({ x: fx + r.range(-0.12, 0.12), z: fz + r.range(-0.1, 0.12), y: H(fx, fz, 2), yaw: fy + r.range(-0.3, 0.3), s: s.low ? r.range(0.64, 0.78) : size(r), mode: food ? 3 : 0, items: food ? [5] : r() < 0.5 ? [6] : [] })); }
  }
  // 둑 위와 강가, 신사, 건너편 둑, 승강장에 서서 보는 사람
  for (let i = 0; i < 30; i++) { const x = r.range(-32, 50), w = r() < 0.6 ? r.range(-2.5, -1.9) : r.range(-18.6, -17), z = meander(x) + w, fan = r() < 0.55; if (Math.abs(x) < 3) continue; solid(stand.add({ x, z, y: H(x, z), yaw: Math.PI + r.range(-0.4, 0.4), s: size(r), mode: fan ? 1 : 0, items: [fan ? 4 : 6] })); }
  const N = (x) => meander(x) - 66.6; for (const [x, z, yaw, s, m] of [[-5.2, 84.2, Math.PI, 1, 1], [-6.1, 84.4, 2.9, 0.7, 0], [6.4, 84.1, 3.2, 0.97, 1], [9.2, 84.3, 3.3, 1.02, 3], [-31, N(-31), Math.PI, 1, 1], [-29.8, N(-30), 3.3, 0.72, 0], [-22, N(-22), Math.PI, 1.03, 1], [6, N(6), Math.PI, 0.98, 1], [7, N(7), 2.8, 0.95, 3], [62.4, 36.6, Math.PI / 2, 1, 0], [62.3, 27, 1.9, 0.96, 3]]) solid(stand.add({ x, z, y: H(x, z, 14), yaw, s, mode: m, items: [m === 1 ? 4 : m === 3 ? 5 : 6] }));
  // 봉오도리: 두 겹으로 도는 춤 줄. 셰이더 박자(phase)와 발걸음을 맞춘다
  const dancers = []; for (const [R, n, dir] of [[5.1, 13, 1], [7.4, 19, -1]]) for (let i = 0; i < n; i++) dancers.push(stand.add({ R, a0: (i / n) * 6.283, dir, s: R > 6 ? size(r) : r.range(0.94, 1.04), mode: 2, x: 0, y: 0, z: 0, yaw: 0, hair: r.pick([1, 1, 3, 2]), ...(R < 6 ? { col: r.pick([[0x22356e, 0xd9b33c], [0xf2eee4, 0xc93a4a]]), pat: 3 } : {}) }));
  const drummers = [1, -1].map((s) => stand.add({ x: drum.x, z: drum.z + s * 0.93, y: drum.y, yaw: s > 0 ? Math.PI : 0, s: 0.98, mode: 5, items: [7, 8], hair: 2, col: HAPPI[1], pat: 5 }));
  // 거니는 사람들: 길 왼편을 따라 오가며, 앞에 캐릭터가 있으면 옆으로 비키고 너무 가까우면 멈춰 선다
  const walkers = [], lane = [[0, 56], [0, 40], [0, 24], [0, 9.5], [0, 1.2]], E = [[1.5, meander(1.5) + 0.2], [14, meander(14)], [30, meander(30)], [50, meander(50)]], W = [[-1.5, meander(-1.5) + 0.2], [-14, meander(-14)], [-30, meander(-30)], [-41, meander(-41)]];
  const routes = [[lane, 17, 1.35], [[...lane, ...E], 7, 1.2], [[...lane, ...W], 6, 1.2], [[...W].reverse().concat(E), 6, 1.2], [[[0, 50], [0, 28], [10, 28], [16.5, 28]], 5, 1], [[[0, 55.5], [-20, 55.6], [-46, 56.4], [-66, 56.2]], 4, 0.8], [[[4, 50.3], [18, 49.5], [40, 47], [51, 41]], 4, 0.8]];
  for (const [pts, n, off] of routes) {
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); let last = null;
    for (let i = 0; i < n; i++) { const mate = i % 3 === 1 ? last : null; last = stand.add({ pts, cum, u: mate ? mate.u - 0.15 : r() * cum.at(-1), dir: mate ? mate.dir : r() < 0.5 ? 1 : -1, off: mate ? (mate.off > 0.9 ? mate.off - 0.62 : mate.off + 0.62) : r.range(0.35, off), side: 0, v: mate ? mate.v : r.range(0.55, 0.95), amt: 1, phase: r() * 6, s: size(r), mode: 0, items: r() < 0.3 ? [5] : r() < 0.6 ? [6] : [], x: 0, y: 0, z: 0, yaw: 0, fresh: true }); walkers.push(last); }
  }
  stand.build(); sit.build();
  world.onUpdate(({ dt, time, player, people }) => {
    if (!people) return;
    const b = (time * ctx.bpm) / 120, P = player.pos;
    for (const p of dancers) { const step = (Math.floor(b) + clamp((b % 1) * 1.7)) * 0.11, a = p.a0 + (p.dir * step * 5.1) / p.R; p.x = drum.x + Math.cos(a) * p.R; p.z = drum.z + Math.sin(a) * p.R; p.y = H(p.x, p.z, 2); p.yaw = -a + (p.dir > 0 ? 0 : Math.PI) - p.dir * 0.35; const dx = P.x - p.x, dz = P.z - p.z, d = Math.hypot(dx, dz) || 1; if (d < 0.75 && P.y < 2) { p.x -= (dx / d) * (0.75 - d); p.z -= (dz / d) * (0.75 - d); } p.phase = b; stand.put(p); }
    for (const p of drummers) { p.phase = b; stand.put(p); }
    for (const p of walkers) {
      let k = 1; while (k < p.cum.length - 1 && p.cum[k] < p.u) k++; const [ax, az] = p.pts[k - 1], [bx, bz] = p.pts[k], L = p.cum[k] - p.cum[k - 1], t = clamp((p.u - p.cum[k - 1]) / L), tx = ((bx - ax) / L) * p.dir, tz = ((bz - az) / L) * p.dir;
      const dx = P.x - p.x, dz = P.z - p.z, ahead = dx * tx + dz * tz, lat = dz * tx - dx * tz, d = Math.hypot(dx, dz), block = d < 2.6 && ahead > -0.3 && Math.abs(lat) < 0.95 && Math.abs(P.y - p.y) < 1.5;
      p.side = lerp(p.side, block ? -Math.sign(lat || 1) * (0.95 - Math.abs(lat)) : 0, 1 - Math.exp(-3 * dt)); p.amt = lerp(p.amt, d < 0.62 && ahead > 0 ? 0 : 1, 1 - Math.exp(-6 * dt)); p.u += p.dir * p.v * p.amt * dt; if (p.u > p.cum.at(-1)) { p.u = p.cum.at(-1); p.dir = -1; } else if (p.u < 0) { p.u = 0; p.dir = 1; }
      const o = p.side - p.off, gx = lerp(ax, bx, t) - tz * o, gz = lerp(az, bz, t) + tx * o; if (p.fresh) { p.fresh = false; p.x = gx; p.z = gz; p.y = H(gx, gz); p.yaw = Math.atan2(tx, tz); }
      const e = 1 - Math.exp(-4 * dt), nx = lerp(p.x, gx, e), nz = lerp(p.z, gz, e), mv = Math.hypot(nx - p.x, nz - p.z); if (mv > 1e-4) { const w = Math.atan2(nx - p.x, nz - p.z) - p.yaw; p.yaw += Math.atan2(Math.sin(w), Math.cos(w)) * (1 - Math.exp(-5 * dt)); }
      p.x = nx; p.z = nz; p.y = lerp(p.y, H(nx, nz, p.y + 0.6), 1 - Math.exp(-12 * dt)); p.phase += (mv / (0.42 * p.s)) * 1.57; stand.put(p);
    }
    stand.im.instanceMatrix.needsUpdate = true; stand.attr.needsUpdate = true;
  });
}
