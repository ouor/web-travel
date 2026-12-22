import * as THREE from 'three';
import { M, V3, box, clamp, lerp, sph } from '../../lib/util.js';
import { Mesher, curve, radii, rgb } from './gfx.js';
import { LAKE, POND, edge, height, lakeQ, roadD, waterY } from './layout.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rnd = (k) => (Math.random() - 0.5) * k;
const part = (mat, f) => { const m = new Mesher(); f(m); const o = new THREE.Mesh(m.geometry(), mat); o.castShadow = o.receiveShadow = true; return o; };
/** 등은 진하고 배는 옅은 털색 */
const shade = (top, belly, y0, y1) => (i, j, p) => { const k = clamp((p[1] - y0) / (y1 - y0)); return top.map((c, n) => lerp(belly[n], c, k)); };

/** 사슴·무스·곰의 공통 몸. s 는 치수표(hip 엉덩이 높이, spine/girth 몸통, neck 목이 붙는 자리 …) */
function quadruped(mats, s) {
  const G = new THREE.Group(), top = rgb(s.top), bel = rgb(s.belly), leg = rgb(s.leg ?? s.top), H = s.hip, w = s.legW, Lu = H * 0.47, Ll = H * 0.5;
  G.add(part(mats.fur, (m) => { m.tube(curve(s.spine, 26), radii(s.girth, 26), 18, { col: shade(top, bel, H - s.girth[3] * 0.9, H + s.girth[3] * 0.4) }); if (s.hump) m.add(sph(1, 14, 10), M(...s.hump[0], 0, 0, 0, s.hump[1]), top); }));
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, f]) => {
    const g = new THREE.Group(), knee = new THREE.Group(), fore = f > 0; g.position.set(sx * s.legX, H * 0.96, fore ? s.front : s.back); knee.position.set(0, -Lu, fore ? 0 : -0.05 * H);
    g.add(part(mats.fur, (m) => m.tube(curve(fore ? [[0, 0.24 * H, 0], [0, 0.07 * H, 0], [0, -Lu * 0.4, 0.01], [0, -Lu, 0]] : [[0, 0.25 * H, 0.05 * H], [0, 0.08 * H, 0.03 * H], [0, -Lu * 0.4, 0.04 * H], [0, -Lu, -0.05 * H]], 8), radii(fore ? [w * 0.2, w * 2.5, w * 1.7, w * 1.02] : [w * 0.2, w * 3.3, w * 2.0, w * 1.05], 8), 10, { col: () => leg })));
    knee.add(part(mats.fur, (m) => { m.tube(curve([[0, 0.02, 0], [0, -Ll * 0.5, 0], [0, -Ll * 0.92, 0.01]], 8), radii([w * 1.02, w * 0.72, w * 0.8], 8), 9, { col: () => leg.map((c) => c * 0.9) }); m.add(sph(1, 9, 6), M(0, -Ll * 0.95, 0.02, 0, 0, 0, [w * 0.95, w * 0.95, w * 1.4]), rgb(0x17120f)); })); g.add(knee); g.knee = knee; G.add(g); return g;
  });
  const neck = new THREE.Group(), head = new THREE.Group(), tail = new THREE.Group(); neck.position.set(0, ...s.neck); neck.add(part(mats.fur, (m) => m.tube(curve([[0, -0.1 * H, -0.3 * H], [0, -0.03 * H, -0.12 * H], [0, s.neckL * 0.5, s.neckF * 0.3], [0, s.neckL, s.neckF]], 16), radii([0.01, s.neckR[0], s.neckR[1], s.neckR[2]], 16), 14, { col: () => top })));
  head.position.set(0, s.neckL, s.neckF); head.add(part(mats.fur, (m) => { m.tube(curve(s.head, 14), radii(s.headR, 14), 14, { col: (i, j) => (j > 11 ? rgb(s.muzzle) : top) }); for (const q of [-1, 1]) { m.add(sph(1, 9, 7), M(q * s.eye[0], s.eye[1], s.eye[2], 0, 0, 0, s.eyeR), [0.008, 0.006, 0.005]); m.add(sph(1, 10, 7), M(q * s.ear[0], s.ear[1], s.ear[2], -0.2, 0, -q * s.earA, s.earS), top.map((c) => c * 0.85)); } s.extra?.(m, top); })); neck.add(head); G.add(neck);
  tail.position.set(0, H * 1.12, s.back - 0.16 * H); tail.add(part(mats.fur, (m) => m.tube(curve([[0, 0, 0.03], [0, -0.05 * H, -0.05 * H], [0, -s.tail, -0.05 * H]], 6), radii([0.03 * H, 0.045 * H, 0.004], 6), 8, { col: () => (s.white ? [0.8, 0.77, 0.72] : top) }))); G.add(tail); G.scale.setScalar(s.k ?? 1); return { G, legs, neck, head, tail };
}
const antler = (m, pts, w, c) => m.tube(curve(pts, 10), radii([w, w * 0.8, w * 0.25], 10), 7, { col: () => rgb(c) });
const DEER = { hip: 0.86, spine: [[0, 0.9, -0.56], [0, 0.94, -0.42], [0, 0.93, -0.15], [0, 0.9, 0.12], [0, 0.93, 0.36], [0, 1.0, 0.5]], girth: [0.02, 0.17, 0.205, 0.215, 0.2, 0.11], legX: 0.115, legW: 0.036, front: 0.33, back: -0.4, neck: [1.0, 0.44], neckL: 0.47, neckF: 0.19, neckR: [0.135, 0.09, 0.072], head: [[0, -0.02, -0.07], [0, 0.03, 0.0], [0, 0.015, 0.11], [0, -0.03, 0.22], [0, -0.045, 0.27]], headR: [0.03, 0.082, 0.07, 0.042, 0.02], eye: [0.062, 0.035, 0.05], eyeR: [0.012, 0.016, 0.016], ear: [0.1, 0.1, -0.04], earA: 0.9, earS: [0.032, 0.09, 0.02], tail: 0.2, white: true, top: 0x8f6844, belly: 0xc9ae8c, leg: 0x8a6646, muzzle: 0x2a211c };
const BUCK = { ...DEER, k: 1.1, extra: (m) => { for (const q of [-1, 1]) { antler(m, [[q * 0.035, 0.08, -0.03], [q * 0.13, 0.24, -0.08], [q * 0.22, 0.36, 0.02], [q * 0.17, 0.42, 0.16]], 0.017, 0xb49a78); for (const [a, b, d] of [[0.08, 0.2, -0.06], [0.17, 0.32, -0.03], [0.21, 0.38, 0.06]]) antler(m, [[q * a, b, d], [q * (a + 0.01), b + 0.09, d + 0.02], [q * (a - 0.005), b + 0.17, d + 0.04]], 0.011, 0xcbb492); } } };
const MOOSE = {
  hip: 1.42, spine: [[0, 1.42, -0.98], [0, 1.52, -0.8], [0, 1.52, -0.3], [0, 1.56, 0.2], [0, 1.66, 0.6], [0, 1.66, 0.86]], girth: [0.03, 0.29, 0.36, 0.41, 0.4, 0.23], hump: [[0, 1.86, 0.42], [0.2, 0.23, 0.42]], legX: 0.21, legW: 0.062, front: 0.58, back: -0.72, neck: [1.68, 0.76], neckL: 0.34, neckF: 0.42, neckR: [0.3, 0.23, 0.17], head: [[0, 0.02, -0.12], [0, 0.05, 0.04], [0, 0.0, 0.28], [0, -0.08, 0.52], [0, -0.17, 0.68], [0, -0.22, 0.7]], headR: [0.06, 0.155, 0.125, 0.115, 0.12, 0.05], eye: [0.12, 0.06, 0.12], eyeR: [0.016, 0.022, 0.022], ear: [0.17, 0.16, -0.06], earA: 1.0, earS: [0.05, 0.14, 0.03], tail: 0.14, top: 0x46311f, belly: 0x2e2016, leg: 0x776655, muzzle: 0x4a382a,
  // 턱수염과 손바닥 모양 뿔
  extra(m, top) { m.tube(curve([[0, -0.14, 0.1], [0, -0.3, 0.12], [0, -0.44, 0.1]], 6), radii([0.06, 0.05, 0.01], 6), 8, { col: () => top }); for (const q of [-1, 1]) { antler(m, [[q * 0.08, 0.1, 0.0], [q * 0.26, 0.15, -0.02], [q * 0.42, 0.24, -0.03]], 0.04, 0xa58a66); m.rings(14, 3, (i, j) => { const u = i / 14, a = lerp(-1.1, 1.75, u), R = [0.02, 0.22, 0.38, 0.44 + 0.15 * Math.abs(Math.sin(u * 14 * 1.57))][j]; return [q * (0.42 + Math.cos(a) * R * 0.86), 0.24 + 0.14 * (R / 0.4) ** 2 + Math.max(0, Math.sin(a)) * R * 0.55, -0.03 - Math.sin(a) * R * 0.9 + R * 0.2]; }, { wrap: false, flip: q > 0, col: (i, j) => rgb(j > 2 ? 0xd9c39a : 0xa58a66) }); } },
};
const BEAR = { hip: 0.62, spine: [[0, 0.72, -0.62], [0, 0.8, -0.48], [0, 0.8, -0.1], [0, 0.78, 0.25], [0, 0.8, 0.5], [0, 0.8, 0.62]], girth: [0.05, 0.28, 0.33, 0.33, 0.27, 0.17], legX: 0.19, legW: 0.085, front: 0.42, back: -0.42, neck: [0.82, 0.55], neckL: 0.06, neckF: 0.2, neckR: [0.24, 0.2, 0.16], head: [[0, 0.02, -0.1], [0, 0.05, 0.03], [0, 0.0, 0.16], [0, -0.03, 0.27], [0, -0.03, 0.31]], headR: [0.07, 0.15, 0.1, 0.06, 0.02], eye: [0.075, 0.05, 0.13], eyeR: [0.01, 0.012, 0.012], ear: [0.12, 0.16, 0.0], earA: 0.5, earS: [0.05, 0.055, 0.025], tail: 0.06, top: 0x1c1714, belly: 0x221b16, muzzle: 0x6b4f36 };

/** 풀을 뜯다가 다가가면 고개를 들고, 더 다가가면 걸어서(뛰면 달아나서) 멀어지는 짐승 */
function grazer(world, mats, s, { x, z, rot = 0, range = 16, alert = 15, flee = 9, v = 1.4, run = 4.6, down = 1.9, ok = () => true }) {
  const { G: g, legs, neck, head, tail } = quadruped(mats, s), home = V3(x, 0, z), k = s.k ?? 1, step = s.hip * 1.35 * k, wet = (X, Z) => waterY(X, Z) > height(X, Z) + 0.35; g.position.set(x, height(x, z), z); g.rotation.order = 'YXZ'; g.rotation.y = rot; world.scene.add(g);
  let mode = 'graze', turn = 0, t = 3 + world.r() * 5, to = null, ph = 0, sp = 0, nod = down;
  const go = (from) => { for (let i = 0; i < 14; i++) { const p = g.position, b = from ? Math.atan2(p.x - from.x, p.z - from.z) + rnd(1 + i * 0.35) : Math.random() * 6.283, d = from ? 9 + Math.random() * 7 : 3 + Math.random() * 6, X = p.x + Math.sin(b) * d, Z = p.z + Math.cos(b) * d; if (edge(X, Z) > 1.12 || wet(X, Z) || (!ok(X, Z) && !(from && i > 9)) || (!from && Math.hypot(X - home.x, Z - home.z) > range)) continue; to = V3(X, 0, Z); return true; } return false; };
  world.onUpdate(({ dt, time, player, live }) => {
    // 숲에 가려 보이지 않을 거리면 그리지 않는다
    const p = g.position, d = flat(p, player.pos); g.visible = d < 75; if (d > 95 && mode === 'graze') return; t -= dt; const rush = player.speed > 3.4;
    if (live && (d < flee || (d < flee * 1.7 && rush)) && mode !== 'flee') { if (go(player.pos)) { mode = 'flee'; t = 6; } } else if (mode === 'graze' && live && d < alert) { mode = 'watch'; t = 2.5; } else if (mode === 'watch' && d > alert * 1.15 && t < 0) { mode = 'graze'; t = 4; } else if (mode === 'graze' && t < 0) { t = 6 + Math.random() * 9; if (Math.random() < 0.6 && go(null)) mode = 'walk'; }
    // 쫓기는 동안에는 목표가 사람 쪽이면 다시 고른다
    if (mode === 'flee' && live && d < flee * 0.6 && (turn -= dt) < 0 && to && (to.x - p.x) * (player.pos.x - p.x) + (to.z - p.z) * (player.pos.z - p.z) > 0) { turn = 0.5; go(player.pos); }
    let want = 0; if (to && (mode === 'flee' || mode === 'walk')) { const dx = to.x - p.x, dz = to.z - p.z; if (Math.hypot(dx, dz) < 0.7 || t < -9) { if (mode === 'flee' && live && d < alert && go(player.pos)) t = 5; else { mode = d < alert && live ? 'watch' : 'graze'; t = 4; to = null; } } else { want = mode === 'flee' ? (d < flee * 0.75 || rush ? Math.max(run, Math.min(7.5, player.speed + 0.8)) : v * 1.7) : v; g.rotation.y += wrap(Math.atan2(dx, dz) - g.rotation.y) * Math.min(1, dt * 3.2); } }
    sp = lerp(sp, want, Math.min(1, dt * 4)); const sy = Math.sin(g.rotation.y), cy = Math.cos(g.rotation.y); if (sp > 0.02) { const q = V3(p.x + sy * sp * dt, 0, p.z + cy * sp * dt); for (const b of world.near(q.x, q.z)) if (b.top > p.y + 0.6) b.push(q, 0.4 * k); if (!wet(q.x, q.z)) { p.x = q.x; p.z = q.z; } else t = -10; ph += (sp * dt) / step; }
    // 막다른 곳에 몰려도 몸이 겹치지 않게 사람을 밀어낸다
    const gap = flat(p, player.pos), body = s.hip * 0.75 * k + 0.2; if (live && gap < body) { const n = Math.max(gap, 0.01); player.pos.x += ((player.pos.x - p.x) / n) * (body - gap); player.pos.z += ((player.pos.z - p.z) / n) * (body - gap); }
    const e = 0.4 * k, sl = Math.atan2(height(p.x + sy * e, p.z + cy * e) - height(p.x - sy * e, p.z - cy * e), 2 * e), fast = clamp((sp - 2.4) / 1.5), w = clamp(sp / 0.7); g.rotation.x = lerp(g.rotation.x, -sl * 0.6, Math.min(1, dt * 5)); p.y = lerp(p.y, height(p.x, p.z) - 0.02 + fast * Math.abs(Math.sin(ph * 6.283)) * 0.12, Math.min(1, dt * 14));
    legs.forEach((l, i) => { const a = (ph + lerp([0, 0.5, 0.75, 0.25][i], [0, 0.1, 0.55, 0.45][i], fast)) * 6.283; l.rotation.x = -Math.sin(a) * lerp(0.36, 0.72, fast) * w; l.knee.rotation.x = Math.max(0, Math.cos(a)) * lerp(0.7, 1.35, fast) * w; });
    const eat = mode === 'graze' && sp < 0.1 ? down * (t < 1.2 ? 0.25 : 1) : mode === 'walk' ? down * 0.25 : 0, look = mode === 'watch' ? clamp(wrap(Math.atan2(player.pos.x - p.x, player.pos.z - p.z) - g.rotation.y), -1.1, 1.1) : Math.sin(time * 0.3 + z) * 0.2, ease = Math.min(1, dt * 3); nod = lerp(nod, eat, Math.min(1, dt * 2.6));
    neck.rotation.x = nod + Math.sin(time * 1.1 + x) * 0.02; head.rotation.x = -nod * 0.32 + (nod > 0.7 * down ? Math.sin(time * 5) * 0.03 : 0); neck.rotation.y = lerp(neck.rotation.y, look * 0.5, ease); head.rotation.y = lerp(head.rotation.y, look * 0.5, ease); tail.rotation.x = mode === 'flee' && s.white ? 1.9 : Math.sin(time * 2.1 + x) * 0.12; tail.rotation.z = Math.sin(time * 9 + z) * (Math.sin(time * 0.7 + x) > 0.7 ? 0.4 : 0.04);
  });
}

/** 다람쥐. 땅에서 도토리를 줍다가 다가가면 가까운 나무로 달려가 줄기를 타고 오른다 */
function squirrel(world, mats, { x, z, tree, chip = false }) {
  const c = rgb(chip ? 0xa06a3a : 0x9a4a22), bel = rgb(0xe6d6bd), G = new THREE.Group();
  const body = part(mats.fur, (m) => {
    m.tube(curve([[0, 0.06, -0.09], [0, 0.075, -0.04], [0, 0.085, 0.02], [0, 0.11, 0.07], [0, 0.125, 0.1]], 14), radii([0.02, 0.05, 0.047, 0.036, 0.028], 14), 12, { col: shade(c, bel, 0.03, 0.09) }); if (chip) for (const q of [-1, 0, 1]) m.tube(curve([[q * 0.02, 0.118, -0.06], [q * 0.024, 0.128, 0], [q * 0.016, 0.142, 0.06]], 8), 0.0055, 5, { col: () => (q ? [0.75, 0.62, 0.42] : [0.04, 0.03, 0.02]) });
    m.add(sph(1, 12, 9), M(0, 0.145, 0.125, 0.2, 0, 0, [0.03, 0.031, 0.042]), c); for (const q of [-1, 1]) { m.add(sph(1, 7, 5), M(q * 0.025, 0.155, 0.14, 0, 0, 0, [0.006, 0.008, 0.008]), [0.01, 0.008, 0.006]); m.add(sph(1, 7, 5), M(q * 0.018, 0.18, 0.108, 0, 0, 0, [0.01, 0.017, 0.007]), c); m.add(sph(1, 8, 6), M(q * 0.036, 0.04, -0.045, 0, 0, 0, [0.02, 0.036, 0.042]), c); m.tube([V3(q * 0.024, 0.075, 0.05), V3(q * 0.022, 0.04, 0.085), V3(q * 0.018, 0.008, 0.08)], [0.014, 0.009, 0.007], 5, { col: () => c }); }
  }), tail = part(mats.fur, (m) => m.tube(curve(chip ? [[0, 0.06, -0.09], [0, 0.09, -0.16], [0, 0.15, -0.2]] : [[0, 0.05, -0.08], [0, 0.06, -0.15], [0, 0.15, -0.18], [0, 0.23, -0.15], [0, 0.255, -0.2]], 14), radii(chip ? [0.01, 0.018, 0.004] : [0.014, 0.034, 0.045, 0.04, 0.008], 14), 9, { col: () => c.map((v) => v * 1.12) }));
  G.add(body, tail); G.scale.setScalar(chip ? 0.8 : 1.05); G.rotation.order = 'YXZ'; world.scene.add(G); const T = V3(tree[0], height(tree[0], tree[1]), tree[1]), R = tree[2], p = G.position; let mode = 'eat', t = 2, h = 0, a0 = 0, to = V3(x, 0, z); p.set(x, height(x, z), z);
  world.onUpdate(({ dt, time, player, live, sound }) => {
    const d = flat(p, player.pos); G.visible = d < 45; if (d > 60) return; t -= dt; const scare = live && d < 5.5; G.rotation.x = 0;
    if (scare && (mode === 'eat' || mode === 'dash')) { mode = 'flee'; for (let i = 0; i < 6; i++) sound.burst(3200 + Math.random() * 900, 0.03, 0.05, 9, i * 0.07); }
    if (mode === 'eat') { tail.rotation.x = Math.sin(time * 9) * 0.12; body.rotation.x = -0.16 + Math.sin(time * 14) * 0.03; if (t < 0) { const a = Math.random() * 6.283; mode = 'dash'; to = V3(x + Math.cos(a) * 1.8, 0, z + Math.sin(a) * 1.8); } }
    else if (mode === 'dash' || mode === 'flee') {
      const g = mode === 'flee' ? T : to, dx = g.x - p.x, dz = g.z - p.z, L = Math.hypot(dx, dz), v = mode === 'flee' ? 4.2 : 1.6; G.rotation.y = Math.atan2(dx, dz);
      if (mode === 'flee' && L < R + 0.12) { mode = 'climb'; h = 0; a0 = Math.atan2(p.x - T.x, p.z - T.z); } else if (mode === 'dash' && L < 0.12) { mode = 'eat'; t = 1.5 + Math.random() * 3; } else { p.x += (dx / L) * v * dt; p.z += (dz / L) * v * dt; p.y = height(p.x, p.z) + Math.abs(Math.sin(time * 17)) * 0.05; body.rotation.x = Math.sin(time * 17) * 0.25; tail.rotation.x = -0.5; }
    } else {
      if (mode === 'climb') { h = Math.min(4.6, h + dt * 2.6); if (h >= 4.6 && d > 13) mode = 'down'; } else { h -= dt * 1.3; if (scare) mode = 'climb'; else if (h <= 0) { mode = 'dash'; to = V3(x, 0, z); return; } }
      const a = a0 + h * 0.55, up = mode === 'climb' ? 1 : -1, r = R * (1 + 0.5 * Math.exp(-h * 1.2)) + 0.02; p.set(T.x + Math.sin(a) * r, T.y + h, T.z + Math.cos(a) * r); G.rotation.set((-up * Math.PI) / 2, a + (up > 0 ? Math.PI : 0), 0); body.rotation.x = 0; tail.rotation.x = -0.6;
    }
  });
}
/** 새 한 마리. wings 를 z 축으로 흔든다 */
function bird(mats, { body, belly, head, wing, len = 0.13, span = 0.17, tail = 0.12, neck = 0, crest = 0, bill = 0x1c1a18, white = null }) {
  const G = new THREE.Group(), B = rgb(body), Y = rgb(belly), Hd = rgb(head), hy = 0.055 + len * 0.45 + neck * 0.55, hz = len * 0.75 + neck;
  G.add(part(mats.fur, (m) => {
    m.tube(curve([[0, 0.05, -len], [0, 0.05, -len * 0.5], [0, 0.052, 0.02], [0, 0.07, len * 0.55], [0, 0.09, len * 0.75]], 12), radii([0.008, len * 0.3, len * 0.42, len * 0.32, len * 0.16], 12), 12, { col: shade(B, Y, 0.02, 0.07) }); if (neck) m.tube(curve([[0, 0.07, len * 0.55], [0, 0.07 + neck * 0.28, len * 0.7 + neck * 0.4], [0, hy, hz]], 10), radii([len * 0.22, len * 0.13, len * 0.13], 10), 10, { col: () => Hd });
    m.add(sph(1, 12, 9), M(0, hy, hz, 0, 0, 0, [len * 0.2, len * 0.2, len * 0.25]), Hd); if (white) m.add(sph(1, 10, 7), M(0, hy - len * 0.07, hz - len * 0.02, 0, 0, 0, [len * 0.215, len * 0.12, len * 0.14]), rgb(white)); if (crest) m.add(new THREE.ConeGeometry(len * 0.12, len * 0.35, 7), M(0, hy + len * 0.22, hz - len * 0.14, -0.7), Hd);
    m.add(new THREE.ConeGeometry(len * 0.06, len * 0.34, 7), M(0, hy - len * 0.02, hz + len * 0.36, Math.PI / 2), rgb(bill)); for (const q of [-1, 1]) m.add(sph(1, 6, 5), M(q * len * 0.165, hy + len * 0.04, hz + len * 0.11, 0, 0, 0, len * 0.035), [0.01, 0.01, 0.01]); m.add(box(len * 0.34, 0.008, tail), M(0, 0.045, -len * 0.9 - tail / 2, 0.08), rgb(wing));
  }));
  const wings = [-1, 1].map((q) => { const w = new THREE.Group(); w.position.set(q * len * 0.22, 0.075, 0.01); w.add(part(mats.skin, (m) => m.rings(5, 3, (i, j) => { const u = i / 5, v = j / 3; return [q * u * span, 0.008 * Math.sin(v * 3.1), (0.5 - v) * len * (1 - u * 0.65) - u * u * len * 0.45]; }, { wrap: false, col: (i, j) => rgb(wing).map((c) => c * (j > 2 ? 0.6 : 1 - i * 0.07)) }))); G.add(w); return w; }); return { G, wings };
}
/** 어치. 앉아 있다가 다가가면 날아가고 나중에 돌아온다 */
function jays(world, mats, spots) {
  const flock = spots.map((p, i) => { const b = bird(mats, { body: 0x3f6db3, belly: 0xc9ced6, head: 0x4a78bd, wing: 0x2f5aa6, crest: 1 }); b.G.position.copy(p); b.G.rotation.y = i * 2; world.scene.add(b.G); return { ...b, home: p.clone(), away: false, t: 0, v: V3() }; });
  world.onUpdate(({ dt, time, player, live, sound }) => {
    for (const b of flock) {
      const p = b.G.position, d = p.distanceTo(player.pos); if (!b.away) b.G.visible = d < 50; if (d > 70 && !b.away) continue;
      if (!b.away) { b.wings.forEach((w, i) => { w.rotation.set(0, (i ? 1 : -1) * 1.38, (i ? -1 : 1) * 0.25); }); if (Math.random() < dt * 0.6) b.G.rotation.y += rnd(2); if (live && d < 25 && Math.random() < dt * 0.03) for (const q of [0, 0.32]) { sound.tone(2500, 0.2, 0.02 * (1 - d / 25), { type: 'sawtooth', slide: 1700, at: q }); sound.burst(2600, 0.18, 0.05 * (1 - d / 25), 3, q); } if (live && (d < 5 || (d < 9 && player.speed > 3.4))) { b.away = true; b.wings.forEach((w) => { w.rotation.y = 0; }); b.t = 0; b.v.copy(p).sub(player.pos).setY(0).normalize().multiplyScalar(5).setY(3); } continue; }
      b.t += dt; if (b.t < 6) { b.v.y = lerp(b.v.y, 1.2, dt); p.addScaledVector(b.v, dt); } else if (b.t > 22 && b.home.distanceTo(player.pos) > 15) { const q = b.home.clone().sub(p), L = q.length(); if (L < 0.3) { p.copy(b.home); b.away = false; } else { b.v.copy(q).multiplyScalar(6 / L); p.addScaledVector(b.v, dt); } }
      b.G.visible = b.t < 6 || b.t > 22; b.G.rotation.y = Math.atan2(b.v.x, b.v.z); const f = Math.sin(time * 24) * 0.9; b.wings[0].rotation.z = -f; b.wings[1].rotation.z = f;
    }
  });
}
/** 호수의 아비새. 천천히 헤엄치고, 다가가면 잠수했다가 다른 곳에서 떠오른다 */
function loon(world, mats, uni) {
  const { G: g, wings } = bird(mats, { body: 0x1c1f22, belly: 0xe9e7e0, head: 0x10161a, wing: 0x23272b, len: 0.34, neck: 0.1, tail: 0.08, span: 0.3, white: 0xe8e8e2 }); wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * 1.35; w.position.y = 0.13; }); g.rotation.order = 'YXZ';
  g.add(part(mats.fur, (m) => { for (let i = 0; i < 40; i++) { const a = (Math.floor(i / 8) - 2) * 0.42; m.add(sph(0.011, 5, 4), M(Math.sin(a) * 0.137, 0.05 + Math.cos(a) * 0.138, ((i % 8) / 8 - 0.45) * 0.36, 0, 0, 0, [1.3, 0.5, 1.1]), [0.42, 0.42, 0.41]); } })); world.scene.add(g); let x = -40, z = 20, a = 1, dive = 0, t = 18, to = V3(-52, 0, 8);
  world.onUpdate(({ dt, time, player, live, sound }) => {
    const d = Math.hypot(x - player.pos.x, z - player.pos.z), dx = to.x - x, dz = to.z - z; if (Math.hypot(dx, dz) < 1.5) for (let i = 0; i < 20; i++) { to = V3(LAKE.x + rnd(1.5) * LAKE.rx, 0, LAKE.z + rnd(1.4) * LAKE.rz); if (lakeQ(to.x, to.z) < 0.8) break; }
    a += wrap(Math.atan2(dx, dz) - a) * Math.min(1, dt * 0.8); const v = dive > 0 ? 2.2 : 0.42, nx = x + Math.sin(a) * v * dt, nz = z + Math.cos(a) * v * dt; if (lakeQ(nx, nz) < 0.88) { x = nx; z = nz; } else to = V3(LAKE.x, 0, LAKE.z); if (dive > 0) dive -= dt; else if (live && d < 8) dive = 7;
    const u = dive > 0 ? clamp(Math.min((7 - dive) * 1.8, dive * 1.8)) : 0; g.position.set(x, -0.06 + Math.sin(time * 1.6) * 0.012 - u * 0.75, z); g.rotation.set(u * 0.7, a, 0); uni.uRip.value[0].set(x, z, u > 0.9 ? 0 : 0.2, 5);
    if (live && (t -= dt) < 0) { t = 24 + Math.random() * 30; const k = 0.05 * clamp(1 - Math.max(0, d - 15) / 80); if (k > 0.002) { sound.tone(620, 0.5, k, { slide: 880 }); sound.tone(880, 1.0, k, { slide: 860, at: 0.45 }); sound.tone(860, 0.7, k * 0.8, { slide: 600, at: 1.4 }); sound.tone(620, 1.1, k * 0.25, { slide: 860, at: 2.6 }); } } // 길게 우는 소리와 메아리
  });
}
/** 못을 오가는 비버. 놀라면 꼬리로 물을 치고 잠긴다 */
function beaver(world, mats, uni) {
  const c = rgb(0x5e3d25), G = new THREE.Group(), tail = part(mats.skin, (m) => m.add(sph(1, 14, 8), M(0, 0, -0.17, 0, 0, 0, [0.075, 0.014, 0.17]), rgb(0x2c2521)));
  G.add(part(mats.fur, (m) => { m.tube(curve([[0, 0.02, -0.34], [0, 0.05, -0.2], [0, 0.06, 0], [0, 0.07, 0.2], [0, 0.085, 0.3]], 16), radii([0.05, 0.15, 0.16, 0.115, 0.08], 16), 14, { col: () => c }); m.tube(curve([[0, 0.09, 0.26], [0, 0.11, 0.36], [0, 0.09, 0.46], [0, 0.075, 0.49]], 10), radii([0.08, 0.088, 0.058, 0.02], 10), 12, { col: (i, j) => (j > 8 ? [0.02, 0.015, 0.012] : c) }); for (const q of [-1, 1]) { m.add(sph(0.012, 7, 5), M(q * 0.062, 0.14, 0.4), [0.01, 0.01, 0.01]); m.add(sph(0.024, 8, 6), M(q * 0.07, 0.165, 0.33), c); } }), tail); tail.position.set(0, 0.02, -0.32); G.rotation.order = 'YXZ'; world.scene.add(G);
  const way = [[52, 24], [58, 27.5], [70, 27], [78, 20], [73, 13], [60, 13], [50, 16]].map((p) => V3(p[0], 0, p[1])), p = way[0].clone(), drop = new THREE.Color(0.7, 0.75, 0.8); let i = 0, a = 0, dive = 0;
  world.onUpdate(({ dt, time, player, live, sound, parts }) => {
    const dx = way[i].x - p.x, dz = way[i].z - p.z, d = flat(p, player.pos); if (Math.hypot(dx, dz) < 1) i = (i + 1) % way.length; a += wrap(Math.atan2(dx, dz) - a) * Math.min(1, dt * 1.3); const v = dive > 0 ? 1.6 : 0.75; p.x += Math.sin(a) * v * dt; p.z += Math.cos(a) * v * dt;
    if (dive > 0) dive -= dt; else if (live && d < 7) { dive = 6; sound.burst(420, 0.22, 0.5 * (1 - d / 9), 0.7); sound.burst(1600, 0.3, 0.22, 0.6, 0.03); for (let k = 0; k < 26; k++) parts.emit({ p: V3(p.x, POND.y + 0.05, p.z), v: V3(rnd(2), 1.2 + Math.random() * 1.8, rnd(2)), life: 0.8, s0: 0.05, s1: 0.03, c: drop, a: 0.7, g: -7 }); }
    const u = dive > 0 ? clamp(Math.min((6 - dive) * 3, dive * 1.5)) : 0; G.position.set(p.x, POND.y - 0.035 - u * 0.6, p.z); G.rotation.set(u * 0.6 - 0.05, a, 0); tail.rotation.x = Math.sin(time * 3) * 0.1; uni.uRip.value[1].set(p.x - Math.sin(a) * 0.2, p.z - Math.cos(a) * 0.2, u > 0.8 ? 0 : 0.3, 6);
  });
}
/** V 자로 날아가는 기러기 떼. 이따금 머리 위를 지난다 */
function geese(world, mats) {
  const flock = Array.from({ length: 13 }, (_, i) => { const b = bird(mats, { body: 0x6e5a48, belly: 0xb8a992, head: 0x15140f, wing: 0x5d4c3d, len: 0.42, span: 0.78, neck: 0.34, tail: 0.14, white: 0xe8e4da }), k = Math.ceil(i / 2); b.off = V3((i % 2 ? 1 : -1) * k * 1.7 + (i % 3) * 0.15, (i % 4) * 0.12, -k * 1.5); b.G.traverse((o) => { o.castShadow = false; }); world.scene.add(b.G); return b; }), p = V3(); let t = 9, on = false, a = 0;
  world.onUpdate(({ dt, time, player, live, sound, T }) => {
    t -= dt; if (!on && t < 0) { on = true; a = 2.6 + Math.random() * 0.9; t = 34; p.set(player.pos.x - Math.sin(a) * 150 + 20, 46 + Math.random() * 10, player.pos.z - Math.cos(a) * 150); }
    if (on) { p.x += Math.sin(a) * 9.5 * dt; p.z += Math.cos(a) * 9.5 * dt; const d = p.distanceTo(player.pos); if (live && T.star < 0.6 && d < 110 && Math.random() < dt * 2.6) { const k = 0.016 * (1 - d / 120), f = 1050 + Math.random() * 160; sound.tone(f, 0.09, k, { slide: f * 1.4 }); sound.tone(f * 1.4, 0.2, k * 0.9, { slide: f * 1.22, at: 0.08 }); sound.burst(f * 2.3, 0.14, k * 0.7, 5, 0.08); } if (t < 0) { on = false; t = 38 + Math.random() * 40; } }
    const c = Math.cos(a), s = Math.sin(a); flock.forEach((b, i) => { b.G.visible = on; if (!on) return; const o = b.off, f = Math.sin(time * 7 + i * 1.7) * 0.5 + 0.05; b.G.position.set(p.x + o.x * c + o.z * s, p.y + o.y + Math.sin(time * 0.8 + i * 1.7) * 0.25, p.z - o.x * s + o.z * c); b.G.rotation.y = a; b.wings[0].rotation.z = -f; b.wings[1].rotation.z = f; });
  });
}

/** 만든 짐승들의 목록을 돌려준다(물에 비출 때 빼려고) */
export function buildAnimals(world, mats, uni, perches) {
  const from = world.scene.children.length;
  grazer(world, mats, MOOSE, { x: 45.5, z: 5.5, rot: 0.6, range: 10, alert: 20, flee: 9, v: 1.1, run: 3.4, down: 1.4 }); // 못가에서 풀을 뜯는 무스
  for (const [s, x, z, rot] of [[BUCK, -16, 52.5, 2.2], [DEER, -20.5, 55.5, 1.2], [{ ...DEER, k: 0.72 }, -18.4, 57.5, 0.4], [DEER, -14, -28, 2.5], [{ ...DEER, k: 0.94 }, -17.6, -30.5, 0.6]]) grazer(world, mats, s, { x, z, rot, ok: (X, Z) => roadD(X, Z) > 0.5 });
  grazer(world, mats, BEAR, { x: 38, z: -72, rot: 1, range: 13, alert: 26, flee: 18, v: 0.9, run: 4, down: 0.55 });
  for (const [x, z, tree, chip] of [[2.2, 64.5, [-1.6, 58, 1.12]], [10.4, 50.5, [12.6, 57.5, 1.0]], [-9, 41, [-2.4, 45.5, 1.0], true], [12, 28, [14.6, 32.4, 1.0]], [-4, -30, [2, -27, 1.1], true], [-9.4, -60, [-14, -56, 1.1]], [-8.4, 33.8, [-2.4, 45.5, 1.0], true]]) squirrel(world, mats, { x, z, tree, chip });
  jays(world, mats, perches); loon(world, mats, uni); beaver(world, mats, uni); geese(world, mats); return world.scene.children.slice(from);
}
