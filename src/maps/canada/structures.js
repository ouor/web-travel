import * as THREE from 'three';
import { M, V3, alongPath, box, clamp, cyl, gridGeo, lerp, noise, sph, ss } from '../../lib/util.js';
import { sign } from '../../lib/textures.js';
import { rgb } from './gfx.js';
import { BOARDWALK, BOG, CABIN, CAMP, DAM, DOCK, LOOKOUT, POND, RIVER, height, pondQ, riverY } from './layout.js';

/** (x,z,rot) 를 원점으로 하는 배치 도우미. 지역 좌표 z 가 앞쪽 */
const frame = (C, x, y, z, rot) => { const o = M(x, y, z, 0, rot), c = Math.cos(rot), s = Math.sin(rot); return { o, P: (mat, g, m, col = [1, 1, 1]) => C.at(mat, x, z).add(g, m ? o.clone().multiply(m) : o, col), xz: (a, b) => [x + a * c + b * s, z - a * s + b * c] }; };
const WOOD = [0xb39a7c, 0xa48b6e, 0x937a60, 0xbca58a].map(rgb), GREY = [0xa79f94, 0x968d82, 0xb4aca0].map(rgb), CUT = [0.74, 0.54, 0.32];
const pipe = (pts, rad, seg = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), (pts.length - 1) * 4, rad, seg);
const near = (pts, x, z) => { let b = 1e9, bi = 0, bt = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], c = pts[i + 1], dx = c[0] - a[0], dz = c[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < b) { b = d; bi = i; bt = t; } } return [b, bi, bt]; };

/** 습지 위의 널다리. 양 끝은 땅 높이에 맞춰 내려온다 */
export function boardwalk(world, mats, C) {
  const { r } = world, W = 0.62, base = BOG.y + 0.42, P = BOARDWALK, top = P.map(([x, z], i) => lerp(height(x, z) + 0.05, Math.max(base, height(x, z) + 0.14), ss(0, 1, Math.min(i, P.length - 1 - i) / 3)));
  const at = (x, z) => { const [d, i, t] = near(P, x, z); return [d, lerp(top[i], top[i + 1], t)]; };
  alongPath(P, 0.27).forEach((p, i) => {
    const y = at(p.x, p.z)[1], rot = Math.atan2(p.dx, p.dz), w = W * 2 + r.range(-0.1, 0.12); C.at(mats.plank, p.x, p.z).add(box(w, 0.06, 0.235), M(p.x, y - 0.06, p.z, r.range(-0.015, 0.015), rot + r.range(-0.025, 0.025), r.range(-0.012, 0.012)), r.pick(GREY).map((c) => c * r.range(0.85, 1.1)));
    if (i % 7 === 0) for (const s of [-1, 1]) { const x = p.x + p.dz * s * (W - 0.12), z = p.z - p.dx * s * (W - 0.12), h = height(x, z); C.at(mats.plank, p.x, p.z).add(cyl(0.06, 0.055, Math.max(0.2, y - h + 0.26), 7), M(x, h - 0.35, z), GREY[1]); }
  });
  for (const s of [-1, 1]) for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az), k = s * (W - 0.12), nx = ((bz - az) / L) * k, nz = (-(bx - ax) / L) * k; C.at(mats.plank, ax, az).tube([V3(ax + nx, top[i] - 0.13, az + nz), V3(bx + nx, top[i + 1] - 0.13, bz + nz)], 0.065, 6, { col: () => GREY[1] }); }
  world.floors.push((x, z) => { if (x > -8 || x < -55 || z < 59 || z > 78) return -1e9; const [d, y] = at(x, z); return d < W + 0.06 ? y : -1e9; });
}
/** 통나무 두 개에 널을 얹은 다리 */
export function bridge(world, mats, C, x, z, rot, len) {
  const { r } = world, sx = Math.sin(rot), sz = Math.cos(rot), ya = height(x - (sx * len) / 2, z - (sz * len) / 2), yb = height(x + (sx * len) / 2, z + (sz * len) / 2), Y = (d) => lerp(ya, yb, d / len + 0.5) + 0.06 + 0.42 * (1 - ((2 * d) / len) ** 2), { P, xz } = frame(C, x, 0, z, rot);
  for (const s of [-1, 1]) {
    P(mats.log, pipe([-0.54, -0.25, 0, 0.25, 0.54].map((t) => V3(s * 0.52, Y(t * len * 0.98) - 0.27, t * len)), 0.19), null, [0.8, 0.72, 0.62]);
    for (const [h, w] of [[0.5, 0.035], [0.92, 0.05]]) P(mats.log, pipe([-0.5, -0.25, 0, 0.25, 0.5].map((t) => V3(s * 0.95, Y(t * len) + h, t * len)), w), null, [0.95, 0.86, 0.74]);
    for (const t of [-0.5, -0.25, 0, 0.25, 0.5]) P(mats.log, cyl(0.065, 0.055, 1.42, 9), M(s * 0.95, Y(t * len) - 0.36, t * len, 0, 0, r.range(-0.03, 0.03)), [0.86, 0.76, 0.66]);
    const [bx, bz] = xz(s * 0.98, 0); world.addBox(bx, bz, 0.08, len / 2, rot, Math.max(ya, yb) + 1.5, Math.min(ya, yb) - 0.2);
  }
  for (let d = -len / 2 + 0.12; d < len / 2; d += 0.225) P(mats.plank, box(1.8 + r.range(-0.08, 0.08), 0.075, 0.2), M(r.range(-0.02, 0.02), Y(d) - 0.075, d, -Math.atan((yb - ya) / len - (3.36 * d) / len / len), r.range(-0.015, 0.015)), r.pick(WOOD));
  world.floors.push((px, pz) => { const dx = px - x, dz = pz - z, v = dx * sx + dz * sz, u = dx * sz - dz * sx; return Math.abs(u) < 0.94 && Math.abs(v) < len / 2 + 0.05 ? Y(v) : -1e9; });
}

/** 길잡이 말뚝과 화살표 표지판. arms: [글, 가리키는 각도(yaw)][] */
export function trailSign(world, mats, C, x, z, arms) {
  const y = height(x, z), { P, o } = frame(C, x, y, z, 0); P(mats.log, cyl(0.075, 0.062, 1.62, 9), M(0, -0.25, 0), [0.9, 0.78, 0.64]); P(mats.log, new THREE.ConeGeometry(0.075, 0.09, 9), M(0, 1.41, 0), [0.8, 0.7, 0.6]); world.addCyl(x, z, 0.1, y + 1.4);
  arms.forEach(([t, a], i) => {
    const L = 0.98, s = new THREE.Shape([[0, 0], [L, 0], [L + 0.12, 0.1], [L, 0.2], [0, 0.2]].map((p) => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false }), A = o.clone().multiply(M(0, 1.12 - i * 0.25, 0, 0, a - Math.PI / 2)).multiply(M(-0.12, 0, 0.055)); C.at(mats.plank, x, z).add(g, A, rgb(0x8d6a48));
    const mt = world.own(new THREE.MeshStandardMaterial({ map: world.own(sign([t], { w: 512, h: 104, size: 54, bg: null, fg: '#fff1d2' })), transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 })), pg = new THREE.PlaneGeometry(0.94, 0.19);
    for (const [dz, ry] of [[0.037, 0], [-0.002, Math.PI]]) { const q = new THREE.Mesh(pg.clone(), mt); q.applyMatrix4(A.clone().multiply(M(0.5, 0.1, dz, 0, ry))); q.receiveShadow = true; world.scene.add(q); }
  });
}
/** 말뚝에 칠한 노란 길표시 */
export function markers(world, mats, C, pts) { for (const [x, z, a] of pts) { const { P } = frame(C, x, height(x, z), z, a); P(mats.log, cyl(0.055, 0.05, 0.86, 8), M(0, -0.2, 0), [0.9, 0.8, 0.68]); for (const q of [-1, 1]) P(mats.stem, box(0.07, 0.13, 0.012), M(0, 0.42, q * 0.052), rgb(0xf0b21e)); } }

/** 통나무집: 돌 굴뚝, 앞마루, 불 켜진 창 */
export function cabin(world, mats, C) {
  const { x, z, y } = CABIN, { r, m: K } = world, rot = -Math.PI / 2, { P, xz, o } = frame(C, x, y, z, rot), W = 3.0, D = 2.45, R = 0.13, n = 10, y0 = 0.32, dy = R * 1.86, H = y0 + n * dy, front = 1.75, pitch = 0.72, tan = Math.tan(pitch), ridge = H + W * tan, eave = 0.55, F = D + front;
  const tone = () => { const k = r.range(0.8, 1.08); return [0.98 * k, 0.78 * k, 0.56 * k]; }, logG = (l, rad = R) => new THREE.CylinderGeometry(rad, rad * 1.04, l, 10).rotateZ(Math.PI / 2), end = new THREE.CircleGeometry(R * 0.98, 10), wall = (hx, hz, a, b, t) => { const [X, Z] = xz(a, b); world.addBox(X, Z, hx, hz, rot, y + t); };
  const alongX = (Z, yy, a, b) => { P(mats.plank, logG(b - a), M((a + b) / 2, yy, Z), tone()); for (const s of [-1, 1]) P(mats.plank, end, M(s > 0 ? b + 0.003 : a - 0.003, yy, Z, 0, (s * Math.PI) / 2), [0.95, 0.72, 0.45]); }, alongZ = (X, yy, a, b) => { P(mats.plank, logG(b - a), M(X, yy, (a + b) / 2, 0, Math.PI / 2), tone()); for (const s of [-1, 1]) P(mats.plank, end, M(X, yy, s > 0 ? b + 0.003 : a - 0.003, 0, s > 0 ? 0 : Math.PI), [0.95, 0.72, 0.45]); };
  const E = W + 0.3, G = D + 0.3; for (let i = 0; i < n; i++) {
    const yy = y0 + R + i * dy, zy = yy + dy / 2, door = yy < 2.05, win = yy > 0.98 && yy < 1.85; // 앞벽에는 문과 창 구멍을 남긴다
    (door ? [[-E, -1.1], ...(win ? [[-0.1, 0.85], [1.95, E]] : [[-0.1, E]])] : [[-E, E]]).forEach(([a, b]) => alongX(D, yy, a, b)); alongX(-D, yy, -E, E); for (const s of [-1, 1]) (zy > 0.95 && zy < 1.8 ? [[-G, -0.5], [0.5, G]] : [[-G, G]]).forEach(([a, b]) => alongZ(s * W, zy, a, b));
  }
  const wh = n * dy; P(mats.plank, box(W * 2, wh, 0.05), M(0, y0, -D), [0.5, 0.4, 0.3]); for (const s of [-1, 1]) P(mats.plank, box(0.04, wh, D * 2), M(s * (W - 0.02), y0, 0), [0.34, 0.27, 0.2]); P(mats.plank, box(W * 2, wh, 0.03), M(0, y0, D - 0.11), [0.3, 0.23, 0.17]);
  for (let i = 0; i < 34; i++) { const a = (i / 34) * 4, e = Math.floor(a), t = (a - e) * 2 - 1, X = e % 2 ? (e === 1 ? 1 : -1) * W : t * W, Z = e % 2 ? t * D : (e ? 1 : -1) * D; P(mats.rock, sph(1, 8, 6), M(X, 0.08, Z, r(), r() * 6, r(), [r.range(0.2, 0.32), r.range(0.2, 0.3), r.range(0.18, 0.28)]), [0.95, 0.92, 0.9]); }
  // 문과 창
  P(mats.plank, box(0.92, 1.62, 0.07), M(-0.6, 0.34, D + 0.02), rgb(0x7c4a2c)); for (const h of [0.55, 1.05, 1.6]) P(mats.plank, box(0.84, 0.1, 0.03), M(-0.6, h, D + 0.065), rgb(0x5c3520)); for (const s of [-1, 1]) P(mats.plank, box(0.11, 1.78, 0.2), M(-0.6 + s * 0.51, 0.3, D + 0.03), rgb(0x9b7650)); P(mats.plank, box(1.2, 0.13, 0.22), M(-0.6, 2.03, D + 0.03), rgb(0x9b7650)); P(mats.skin, sph(0.035, 8, 6), M(-0.24, 1.1, D + 0.1), rgb(0x2a2622));
  const pane = (m, w, h) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(w, h), K.window), f = (gm, mm) => P(mats.plank, gm, m.clone().multiply(mm), rgb(0xa98259)); g.applyMatrix4(o.clone().multiply(m)); world.scene.add(g); for (const s of [-1, 1]) { f(box(0.08, h + 0.16, 0.1), M(s * (w / 2 + 0.02), -h / 2 - 0.08, 0.02)); f(box(w + 0.2, 0.08, 0.12), M(0, s * (h / 2 + 0.02) - 0.04, 0.02)); } f(box(0.035, h, 0.05), M(0, -h / 2, 0.02)); f(box(w, 0.035, 0.05), M(0, -0.017, 0.02)); f(box(w + 0.34, 0.05, 0.22), M(0, -h / 2 - 0.12, 0.09)); };
  pane(M(1.4, 1.42, D + 0.05), 1.0, 0.82); for (const s of [-1, 1]) pane(M(s * (W + 0.06), 1.4, 0, 0, (s * Math.PI) / 2), 0.86, 0.74);
  // 박공과 나무 널 지붕
  for (const Z of [-D, D]) for (let i = 0; H + i * 0.24 < ridge - 0.12; i++) P(mats.plank, logG(((ridge - H - i * 0.24 - 0.1) / tan) * 2, 0.125), M(0, H + 0.11 + i * 0.24, Z), tone());
  const L = D * 2 + 0.6 + front, zc = front / 2, S = (W + eave) / Math.cos(pitch);
  for (const s of [-1, 1]) { P(mats.plank, box(S, 0.09, L), M((s * (W + eave)) / 2, ridge - ((W + eave) / 2) * tan + 0.02, zc, 0, 0, -s * pitch), [0.42, 0.33, 0.25]); for (let i = 0; i < 15; i++) for (let k = 0; k < L / 0.25; k++) { const X = s * ((i + 0.5) / 15) * (W + eave + 0.05), g = r.range(0.72, 1.1); P(mats.plank, box(0.36, 0.022, 0.235), M(X, ridge - Math.abs(X) * tan + 0.125 + r.range(0, 0.012), zc - L / 2 + 0.13 + k * 0.25 + (i % 2) * 0.05, 0, r.range(-0.03, 0.03), -s * (pitch - 0.05)), r() < 0.18 ? [0.3 * g, 0.36 * g, 0.16 * g] : [0.56 * g, 0.47 * g, 0.4 * g]); } }
  P(mats.plank, logG(L, 0.09).rotateY(Math.PI / 2), M(0, ridge + 0.13, zc), [0.5, 0.42, 0.33]);
  // 굴뚝
  for (let i = 0; i < 16; i++) for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + i * 0.5; P(mats.rock, sph(1, 8, 6), M(-W - 0.42 + Math.cos(a) * 0.29, 0.12 + i * 0.32, -0.9 + Math.sin(a) * 0.35, r(), r() * 6, r(), [0.22, 0.18, 0.23]), r.pick([[1, 0.96, 0.92], [0.86, 0.85, 0.86], [1.1, 1.0, 0.9]])); }
  P(mats.rock, box(0.62, 5.1, 0.72), M(-W - 0.42, 0, -0.9), [0.5, 0.47, 0.45]); { const [X, Z] = xz(-W - 0.42, -0.9); world.smokes.push(V3(X, y + 5.4, Z)); }
  // 앞마루, 기둥, 난간, 흔들의자, 등불, 문에 건 단풍 화환
  for (let i = 0; i < 26; i++) P(mats.plank, box(0.225, 0.06, front), M(-W + 0.12 + i * 0.232, 0.25, D + 0.1 + front / 2), r.pick(WOOD)); P(mats.plank, box(W * 2, 0.22, 0.1), M(0, 0.04, F + 0.05), GREY[1]); P(mats.plank, box(1.3, 0.13, 0.42), M(-0.6, 0.02, F + 0.32), WOOD[1]); P(mats.plank, logG(W * 2 + 0.5, 0.1), M(0, H + 0.02, F - 0.05), [0.9, 0.76, 0.58]);
  for (const s of [-1, 0.36, 1]) { const X = s * (W - 0.12), q = xz(X, F - 0.05); P(mats.log, cyl(0.09, 0.08, H - 0.25, 10), M(X, 0.25, F - 0.05), [0.95, 0.82, 0.66]); world.addCyl(...q, 0.12, y + 3); }
  for (const [a, l] of [[1.94, 1.8], [-2.15, 1.5]]) { for (const h of [0.45, 0.8]) P(mats.log, logG(l, 0.035), M(a, 0.25 + h, F - 0.05), [0.95, 0.82, 0.66]); wall(l / 2, 0.06, a, F - 0.05, 1.1); }
  chair(P, mats, 2.1, 0.31, D + 0.8, -0.25); { const [X, Z] = xz(2.1, D + 0.8); world.addSeat({ x: X, z: Z, y: y + 0.755, yaw: rot - 0.25 }); } { const [X, Z] = xz(-1.4, D + 0.35), [wx, wz] = xz(1.4, D + 0.6), b = new THREE.Mesh(sph(0.045, 8, 6), K.bulb); P(mats.skin, box(0.11, 0.04, 0.11), M(-1.4, 1.87, D + 0.22), rgb(0x2c2926)); P(mats.skin, box(0.11, 0.03, 0.11), M(-1.4, 1.7, D + 0.22), rgb(0x2c2926)); b.applyMatrix4(o.clone().multiply(M(-1.4, 1.8, D + 0.22))); world.scene.add(b); world.lights.push({ p: V3(X, y + 1.8, Z), i: 1, c: 0xffb060, r: 0.7 }, { p: V3(wx, y + 1.4, wz), i: 0.7, c: 0xffa850, r: 0.5 }); }
  P(mats.stem, new THREE.TorusGeometry(0.2, 0.05, 7, 22), M(-0.6, 1.5, D + 0.1), rgb(0x9a3b1c)); for (let i = 0; i < 26; i++) { const a = r() * 6.283; P(mats.stem, sph(0.035, 6, 4), M(-0.6 + Math.cos(a) * 0.2, 1.5 + Math.sin(a) * 0.2, D + 0.14, 0, 0, 0, [1, 1, 0.6]), rgb(r.pick([0xd8651c, 0xe6a326, 0xb52a1a, 0x6f7a2c]))); }
  wall(W + 0.1, D + 0.05, 0, 0, 4.5); wall(0.42, 0.45, -W - 0.45, -0.9, 5); { const [X, Z] = xz(0, zc); world.camBox(X, 0, Z, W + 0.4, L / 2, rot, y + H - 0.2, y + ridge + 0.2); }
  world.floors.push((px, pz) => { const dx = px - x, dz = pz - z, c = Math.cos(rot), s = Math.sin(rot), lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) > W || lz < D || lz > F + 0.55 ? -1e9 : lz < F + 0.1 ? y + 0.31 : Math.abs(lx + 0.6) < 0.66 ? y + 0.15 : -1e9; });
  // 장작더미와 도끼 박힌 모탕, 호박
  const pile = (px, pz, a, w, rows) => { const q = xz(px, pz), h = height(...q), f = frame(C, q[0], h, q[1], rot + a); for (let j = 0; j < rows; j++) for (let i = 0; i < w - (j % 2); i++) { const R2 = r.range(0.075, 0.1), X = (i - (w - 1) / 2 + (j % 2) * 0.5) * 0.185, Y = 0.09 + j * 0.158, Z = r.range(-0.03, 0.03), k = r.range(0.8, 1.1); f.P(r() < 0.35 ? mats.bBirch : mats.bMaple, new THREE.CylinderGeometry(R2, R2, 0.5, 7).rotateX(Math.PI / 2), M(X, Y, Z, 0, 0, r() * 6)); for (const s of [-1, 1]) f.P(mats.stem, new THREE.CircleGeometry(R2 * 0.9, 8), M(X, Y, Z + s * 0.252, 0, s > 0 ? 0 : Math.PI), CUT.map((c) => c * k)); } world.addBox(q[0], q[1], w * 0.095, 0.28, rot + a, h + rows * 0.16 + 0.1); };
  pile(W + 0.75, -0.4, Math.PI / 2, 16, 8); pile(1.2, -D - 0.7, 0, 13, 6);
  { const [X, Z] = xz(4.6, 2.6), Y = height(X, Z), f = frame(C, X, Y, Z, 0.4); f.P(mats.bMaple, cyl(0.29, 0.26, 0.5, 14), M(0, -0.06, 0)); f.P(mats.stem, new THREE.CircleGeometry(0.265, 14), M(0, 0.443, 0, -Math.PI / 2), CUT); f.P(mats.plank, box(0.035, 0.62, 0.045), M(0.02, 0.5, 0.05, 0.5, 0, 0.12), rgb(0xc79a60)); f.P(mats.skin, box(0.03, 0.12, 0.2), M(0.0, 0.42, 0.03, 0.35), rgb(0x7d8288)); world.addCyl(X, Z, 0.32, Y + 0.45); for (let i = 0; i < 16; i++) { const a = r.range(-0.9, 0.9), b = r.range(-0.9, 0.9); C.at(mats.stem, X, Z).add(box(r.range(0.03, 0.07), 0.02, r.range(0.08, 0.2)), M(X + a, height(X + a, Z + b) + 0.01, Z + b, 0, r() * 6), CUT); } }
  for (const [a, b, s] of [[-1.45, F - 0.35, 0.17], [-1.8, F - 0.3, 0.12], [0.75, F - 0.35, 0.15]]) { const g = new THREE.SphereGeometry(s, 24, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.08 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 9); p.setXYZ(i, p.getX(i) * k, p.getY(i) * 0.78, p.getZ(i) * k); } g.computeVertexNormals(); P(mats.skin, g, M(a, 0.31 + s * 0.74, b), rgb(0xe0701a)); P(mats.skin, cyl(0.018, 0.012, 0.07, 6), M(a, 0.31 + s * 1.45, b, 0.2), rgb(0x5d6b2c)); }
}
function chair(P, mats, x, y, z, rot) {
  const c = rgb(0x8d6844), A = M(x, y, z, 0, rot), q = (g, m) => P(mats.plank, g, A.clone().multiply(m), c);
  for (const s of [-1, 1]) { q(box(0.04, 0.42, 0.04), M(s * 0.24, 0.08, 0.2)); q(box(0.04, 0.95, 0.04), M(s * 0.24, 0.08, -0.2, -0.12)); q(box(0.05, 0.035, 0.5), M(s * 0.25, 0.58, 0.02)); q(pipe([V3(s * 0.24, 0.12, 0.42), V3(s * 0.24, 0.03, 0.1), V3(s * 0.24, 0.03, -0.15), V3(s * 0.24, 0.13, -0.5)], 0.02, 6), M()); }
  for (let i = 0; i < 5; i++) { q(box(0.5, 0.025, 0.08), M(0, 0.42, -0.18 + i * 0.09)); q(box(0.065, 0.6, 0.02), M(-0.19 + i * 0.095, 0.46, -0.24, -0.12)); } q(box(0.52, 0.09, 0.03), M(0, 1.02, -0.32, -0.12));
}

/** 돌을 둘러 만든 모닥불과 통나무 의자, 삼각대에 건 주전자 */
export function camp(world, mats, C) {
  const { x, z } = CAMP, y = height(x, z), { r } = world, { P } = frame(C, x, y, z, 0), iron = rgb(0x2c3b46);
  for (let i = 0; i < 13; i++) { const a = (i / 13) * 6.283, s = r.range(0.13, 0.19); P(mats.rock, sph(1, 9, 7), M(Math.cos(a) * 0.62, s * 0.45, Math.sin(a) * 0.62, r(), r() * 6, 0, [s * 1.2, s, s]), [0.7, 0.66, 0.64]); } P(mats.stem, new THREE.CircleGeometry(0.56, 20), M(0, 0.05, 0, -Math.PI / 2), [0.03, 0.026, 0.024]);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; P(mats.log, pipe([V3(Math.cos(a) * 0.42, 0.07, Math.sin(a) * 0.42), V3(Math.cos(a) * -0.03, 0.42, Math.sin(a) * -0.03)], 0.045, 7), null, [0.22, 0.17, 0.14]); } world.fires.push(V3(x, y + 0.36, z)); world.addCyl(x, z, 0.66, y + 0.9);
  for (const a of [0.5, 2.3, 4.4]) { const X = x + Math.cos(a) * 1.75, Z = z + Math.sin(a) * 1.75, Y = height(X, Z), f = frame(C, X, Y, Z, -a); f.P(mats.bMaple, new THREE.CylinderGeometry(0.2, 0.22, 1.45, 14).rotateX(Math.PI / 2), M(0, 0.17, 0)); for (const s of [-1, 1]) f.P(mats.stem, new THREE.CircleGeometry(0.19, 14), M(0, 0.17, s * 0.727, 0, s > 0 ? 0 : Math.PI), CUT); world.addBox(X, Z, 0.2, 0.72, -a, Y + 0.38); for (const s of [-0.36, 0.36]) world.addSeat({ x: X - Math.sin(a) * s, z: Z + Math.cos(a) * s, y: Y + 0.37, yaw: Math.atan2(x - X, z - Z) }); }
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; P(mats.log, pipe([V3(Math.cos(a) * 0.86, -0.05, Math.sin(a) * 0.86), V3(-Math.cos(a) * 0.05, 1.55, -Math.sin(a) * 0.05)], 0.024, 6), null, [0.7, 0.55, 0.42]); }
  P(mats.skin, cyl(0.006, 0.006, 0.55, 5), M(0, 0.98, 0), [0.03, 0.03, 0.03]); P(mats.skin, cyl(0.13, 0.11, 0.17, 14), M(0, 0.78, 0), iron); P(mats.skin, sph(0.1, 12, 6), M(0, 0.95, 0, 0, 0, 0, [1, 0.4, 1]), iron); P(mats.skin, pipe([V3(0.1, 0.84, 0), V3(0.17, 0.88, 0), V3(0.21, 0.95, 0)], 0.02, 6), null, iron);
}

/** 카누. 앞뒤가 들린 배 껍데기와 노 두 개 */
function canoe(mats, color) {
  const G = new THREE.Group(), L = 4.4, W = 0.42, beam = (t) => W * Math.pow(Math.max(0, 1 - Math.abs(t) ** 2.3), 0.62), rim = (t) => 0.32 + 0.26 * Math.abs(t) ** 4;
  const add = (g, c, to = G) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), q = rgb(c); for (let i = 0; i < n; i++) a.set(q, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); const m = new THREE.Mesh(g, mats.skin); m.castShadow = m.receiveShadow = true; to.add(m); };
  const hull = (k) => gridGeo(16, 34, (u, v) => { const t = v * 2 - 1, a = (u * 2 - 1) * 1.57, c = Math.max(0, Math.cos(a)) ** 0.55; return [Math.sign(a) * Math.abs(Math.sin(a)) ** 0.8 * beam(t) * k, rim(t) - c * rim(t) * k, ((t * L) / 2) * (1 - 0.03 * c)]; }); add(hull(1), color); add(hull(0.965), 0xc69a62);
  for (const s of [-1, 1]) add(pipe(Array.from({ length: 17 }, (_, i) => { const t = i / 8 - 1; return V3(s * beam(t), rim(t), (t * L) / 2); }), 0.02, 6), 0x8a5b32); for (const z of [-1.25, 1.35]) add(box(0.62, 0.03, 0.24).translate(0, 0.24, z), 0xd2a46a); add(box(0.8, 0.03, 0.06).translate(0, 0.3, 0.1), 0x8a5b32);
  for (const [x, z, a] of [[0.12, -0.2, 0.1], [-0.15, 0.3, 2.95]]) { const g = new THREE.Group(); add(new THREE.CylinderGeometry(0.015, 0.015, 1.25, 7), 0xc9a26a, g); add(box(0.17, 0.46, 0.022, true).translate(0, 0.82, 0), 0xd6b27c, g); g.rotation.set(Math.PI / 2 - 0.05, 0, a); g.position.set(x, 0.3, z); G.add(g); }
  return G;
}
/** 호수로 뻗은 선착장과 매어 둔 카누 */
export function dock(world, mats, C) {
  const { x, z, len, y } = DOCK, { r } = world, W = 0.85, plank = C.at(mats.plank, x, z);
  for (let d = 0; d < len; d += 0.262) plank.add(box(0.24, 0.065, W * 2 + r.range(-0.08, 0.08)), M(x - d, y - 0.065 + r.range(-0.006, 0.006), z + r.range(-0.03, 0.03), 0, r.range(-0.014, 0.014)), r.pick(GREY));
  for (let d = 0.5; d < len; d += 2.35) for (const s of [-1, 1]) { const X = x - d, Z = z + s * (W + 0.03), h = height(X, Z); C.at(mats.log, x, z).add(cyl(0.085, 0.075, y - h + 0.75 + r.range(0, 0.15), 9), M(X, h - 0.3, Z), [0.85, 0.75, 0.64]); } for (const s of [-1, 1]) plank.add(box(len, 0.14, 0.09), M(x - len / 2, y - 0.21, z + s * (W - 0.16)), GREY[1]);
  const ramp = (px) => lerp(height(x + 1.6, z), y, ss(1.6, -0.1, px - x)); for (let i = 0; i < 7; i++) { const px = x + 0.1 + i * 0.25; plank.add(box(0.23, 0.06, W * 1.7), M(px, ramp(px) - 0.05, z, 0, r.range(-0.02, 0.02)), r.pick(GREY)); }
  world.floors.push((px, pz) => (Math.abs(pz - z) > W + 0.05 || px > x + 1.6 || px < x - len ? -1e9 : px > x ? ramp(px) : y));
  const a = canoe(mats, 0xb3271d), at = V3(x - len + 2.6, 0, z + W + 0.72); world.scene.add(a); a.rotation.y = Math.PI / 2 + 0.05; C.at(mats.stem, x, z).add(pipe([V3(at.x + 2.05, 0.5, at.z - 0.04), V3(at.x + 2.2, 0.36, at.z - 0.35), V3(at.x + 2.15, 0.72, z + W + 0.05)], 0.014, 5), null, [0.7, 0.6, 0.42]);
  world.onUpdate(({ time }) => { a.position.set(at.x, -0.1 + Math.sin(time * 0.9) * 0.018, at.z + Math.sin(time * 0.37) * 0.03); a.rotation.z = Math.sin(time * 0.8) * 0.025; a.rotation.x = Math.sin(time * 0.6 + 1) * 0.01; });
  // 뭍에 엎어 둔 카누
  const b = canoe(mats, 0x2f5d46), bx = -21.4, bz = 36.2, by = height(bx, bz); b.position.set(bx, by + 0.62, bz); b.rotation.set(0, 0.7, Math.PI - 0.1, 'YXZ'); b.children.slice(-2).forEach((g) => { g.visible = false; }); world.scene.add(b); world.addBox(bx, bz, 0.42, 2.1, 0.7, by + 0.6); for (const d of [-1.1, 1.1]) C.at(mats.log, bx, bz).add(new THREE.CylinderGeometry(0.11, 0.11, 1.1, 9).rotateZ(Math.PI / 2), M(bx + Math.sin(0.7) * d, height(bx + Math.sin(0.7) * d, bz + Math.cos(0.7) * d) + 0.1, bz + Math.cos(0.7) * d, 0, 0.7), [0.8, 0.7, 0.6]);
  { const X = x - len + 0.45, Z = z - 0.35, f = frame(C, X, y, Z, Math.PI / 2); f.P(mats.plank, box(0.95, 0.05, 0.32), M(0, 0.36, 0), WOOD[0]); for (const s of [-1, 1]) f.P(mats.plank, box(0.06, 0.36, 0.28), M(s * 0.38, 0, 0), WOOD[2]); world.addBox(X, Z, 0.47, 0.16, Math.PI / 2, y + 0.4, y); world.addSeat({ x: X, z: Z, y: y + 0.41, yaw: -Math.PI / 2 }); }
}
/** 전망대: 통나무 난간, 의자, 돌탑, 안내판 */
export function lookout(world, mats, C, stone) {
  const { x, z } = LOOKOUT, { r } = world, rail = Array.from({ length: 8 }, (_, i) => { const t = i / 7 - 0.5, X = x + t * 13, Z = z - 4 + t * t * 6; return V3(X, height(X, Z), Z); });
  rail.forEach((p, i) => { C.at(mats.log, x, z).add(cyl(0.085, 0.075, 1.25, 9), M(p.x, p.y - 0.25, p.z, r.range(-0.04, 0.04), 0, r.range(-0.04, 0.04)), [0.9, 0.8, 0.68]); if (!i) return; const q = rail[i - 1], m = q.clone().lerp(p, 0.5); for (const h of [0.46, 0.86]) C.at(mats.log, x, z).add(pipe([q.clone().add(V3(0, h, 0)), m.clone().add(V3(0, h - 0.03, 0)), p.clone().add(V3(0, h, 0))], 0.05, 7), null, [0.95, 0.84, 0.7]); world.addBox(m.x, m.z, 0.08, q.distanceTo(p) / 2, Math.atan2(p.x - q.x, p.z - q.z), m.y + 1.1); });
  { const X = x + 3.4, Z = z - 0.9, Y = height(X, Z), f = frame(C, X, Y, Z, Math.PI); f.P(mats.plank, box(1.7, 0.09, 0.42), M(0, 0.4, 0), WOOD[0]); for (const s of [-1, 1]) f.P(mats.log, cyl(0.17, 0.17, 0.42, 10), M(s * 0.62, -0.02, 0), [0.8, 0.7, 0.58]); world.addBox(X, Z, 0.85, 0.21, Math.PI, Y + 0.44); for (const s of [-0.4, 0.4]) world.addSeat({ x: X + s, z: Z, y: Y + 0.49, yaw: Math.PI }); }
  { const X = x - 5.0, Z = z - 1.6, Y = height(X, Z); let h = -0.06; for (const [w, t] of [[0.55, 0.3], [0.46, 0.24], [0.36, 0.24], [0.3, 0.17], [0.2, 0.18], [0.12, 0.12]]) { C.at(mats.rock, X, Z).add(sph(1, 12, 9), M(X + r.range(-0.04, 0.04), Y + h + t * 0.5, Z + r.range(-0.04, 0.04), r.range(-0.08, 0.08), r() * 6, 0, [w, t * 0.62, w * 0.85]), r.pick([[1, 0.95, 0.9], [0.85, 0.85, 0.88]])); h += t; } world.addCyl(X, Z, 0.45, Y + 1.2); }
  { const X = x + 0.2, Z = z - 3.35, Y = height(X, Z), f = frame(C, X, Y, Z, 0), t = world.own(sign(['Vallée des Érables', 'Maple Valley'], { w: 512, h: 256, size: 54, bg: '#3f4a34', fg: '#f3e9cf', border: '#d9c79a' })), q = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.44), world.own(new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }))); for (const s of [-1, 1]) f.P(mats.log, cyl(0.045, 0.045, 0.85, 8), M(s * 0.38, -0.12, 0), [0.8, 0.7, 0.58]); f.P(mats.plank, box(0.98, 0.035, 0.52), M(0, 0.7, 0, 0.42), WOOD[2]); q.position.set(X, Y + 0.742, Z + 0.016); q.rotation.set(-Math.PI / 2 + 0.42, 0, 0); q.receiveShadow = true; world.scene.add(q); world.addBox(X, Z, 0.45, 0.2, 0, Y + 0.85); }
  for (const [a, b, s, k] of [[-9.6, 1.4, 1.3, 0], [8.6, -1.2, 1.1, 1], [-8.3, -3.4, 0.8, 2], [7.4, 2.6, 0.7, 0]]) stone(x + a, z + b, s, { k });
}
/** 비버 댐과 집. 갉아 자른 나뭇가지를 얼기설기 쌓았다 */
export function beaverWorks(world, mats, C) {
  const { r } = world, stick = (p, d, l, w) => { const q = d.normalize().multiplyScalar(l / 2), c = r.pick([[0.62, 0.52, 0.42], [0.8, 0.68, 0.5], [0.46, 0.38, 0.32], [0.72, 0.62, 0.52]]); C.at(r() < 0.25 ? mats.bBirch : mats.log, p.x, p.z).tube([p.clone().sub(q), p.clone().add(V3(0, r.range(-0.05, 0.05), 0)), p.clone().add(q)], [w, w * 0.9, w * 0.55], 5, { col: () => c }); };
  // 못 서쪽 끝을 가로지르는 활 모양 둑. arc(o): 둑 단면의 높이 비율
  const A = Array.from({ length: 31 }, (_, i) => { const t = (i / 30) * 2 - 1, zz = DAM.z + t * 7.5; let xx = 38; while (pondQ(xx, zz) > 1 && xx < 60) xx += 0.1; return V3(xx - 0.55, POND.y + 0.2 - 0.1 * Math.cos(t * 9), zz); }), arc = (o) => Math.sin(clamp(((o + 2.4) / 3.9) * 1.05) * Math.PI) ** 0.7;
  C.at(mats.log, DAM.x, DAM.z).rings(10, 30, (i, j) => { const p = A[j], o = lerp(-2.4, 1.5, i / 10), lo = o < 0 ? Math.min(height(p.x + o, p.z), POND.y) - 0.2 : POND.y - 0.9; return [p.x + o, lerp(lo, p.y - 0.05, arc(o)) + (noise(i * 1.7, j * 0.9) - 0.5) * 0.15, p.z]; }, { wrap: false, flip: true, uv: (i, j) => [i / 3, j / 3], col: () => [0.3, 0.24, 0.18] });
  for (let i = 0; i < 620; i++) { const j = r() * 29.9, p = A[Math.floor(j)].clone().lerp(A[Math.floor(j) + 1], j % 1), o = lerp(-2.3, 1.1, r()), lo = o < 0 ? Math.min(height(p.x + o, p.z), POND.y) : POND.y - 0.5; stick(V3(p.x + o, lerp(lo, p.y, arc(o)) + 0.03, p.z), V3(r.range(-0.5, 0.5), r.range(-0.25, 0.25), r.range(-1, 1)), r.range(0.7, 2.4), r.range(0.015, 0.05)); }
  world.floors.push((x, z) => { if (Math.abs(z - DAM.z) > 7.5 || x > 60 || x < 34) return -1e9; const p = A[Math.round(((z - DAM.z) / 7.5 + 1) * 15)], o = x - p.x; return o < -2.3 || o > 0.9 ? -1e9 : lerp(height(x, z), p.y, arc(o)) + 0.04; });
  const L = { x: 66, z: 15.5, R: 2.7, h: 1.75 }, y0 = POND.y - 0.25; C.at(mats.log, L.x, L.z).rings(20, 6, (i, j) => { const a = (i / 20) * 6.283, q = 1 - j / 6; return [L.x + Math.cos(a) * L.R * q, y0 + (1 - q * q) * L.h * 0.94, L.z + Math.sin(a) * L.R * q]; }, { uv: (i, j) => [i / 2, j / 2], col: () => [0.28, 0.22, 0.17] });
  for (let i = 0; i < 560; i++) { const a = r() * 6.283, q = Math.sqrt(r()); stick(V3(L.x + Math.cos(a) * L.R * q, y0 + (1 - q * q) * L.h + 0.04, L.z + Math.sin(a) * L.R * q), V3(-Math.cos(a) * 0.55 * q + r.range(-0.6, 0.6), 0.5 * q + r.range(-0.12, 0.12), -Math.sin(a) * 0.55 * q + r.range(-0.6, 0.6)), r.range(0.6, 2.2), r.range(0.015, 0.05)); } world.addCyl(L.x, L.z, 1.9, y0 + 1.5);
  // 물속에 선 채 죽은 나무와 갉아 먹은 그루터기
  for (let i = 0; i < 15; i++) { const a = r() * 6.283, q = r.range(0.3, 0.93), x = POND.x + Math.cos(a) * POND.rx * q, z = POND.z + Math.sin(a) * POND.rz * q, h = r.range(3, 9), b = height(x, z); if (Math.hypot(x - L.x, z - L.z) < 4 || x < 47) continue; const P = [0, 0.35, 0.7, 1].map((t) => V3(x + t * r.range(-0.25, 0.25), b - 0.3 + t * h, z + t * r.range(-0.25, 0.25))), col = { col: () => [1.35, 1.35, 1.35] }; C.at(mats.bConifer, x, z).tube(P, [0.15, 0.11, 0.07, 0.02], 8, col); for (let k = 0; k < 9; k++) { const t = r.range(0.35, 0.95), p = P[0].clone().lerp(P[3], t), g = r() * 6.283, l = r.range(0.3, 1.1) * (1.15 - t); C.at(mats.bConifer, x, z).tube([p, p.clone().add(V3(Math.cos(g) * l, l * 0.12, Math.sin(g) * l))], [0.02, 0.005], 3, col); } world.addCyl(x, z, 0.16, b + h); }
  for (const [x, z] of [[41.5, 29], [45, 33.6], [52.6, 35.4], [39.4, 26.6], [57, 36.8]]) { const y = height(x, z); C.at(mats.bBirch, x, z).add(cyl(0.13, 0.12, 0.34, 9), M(x, y - 0.08, z)); C.at(mats.stem, x, z).add(new THREE.ConeGeometry(0.115, 0.2, 9), M(x, y + 0.35, z), [0.82, 0.62, 0.38]); for (let i = 0; i < 9; i++) { const X = x + r.range(-0.4, 0.4), Z = z + r.range(-0.4, 0.4); C.at(mats.stem, x, z).add(box(0.05, 0.012, 0.03), M(X, height(X, Z) + 0.01, Z, 0, r() * 6), CUT); } }
}
/** 여울과 폭포의 바위 */
export function riverRocks(world, stone) {
  const { r } = world; let s = 0; for (let i = 1; i < RIVER.length; i++) { const [ax, az] = RIVER[i - 1], [bx, bz] = RIVER[i], L = Math.hypot(bx - ax, bz - az); s += L; const y = riverY(s); if (ax > 80 || ax < -18 || (y > 3.4 && y < 9)) continue; for (let k = 0; k < 3; k++) { const o = r.range(-3.4, 3.4), t = r(), x = lerp(ax, bx, t) - ((bz - az) / L) * o, z = lerp(az, bz, t) + ((bx - ax) / L) * o; if (r() < 0.45 || Math.hypot(x - 10, z + 8) < 3.8) continue; stone(x, z, r.range(0.28, 0.85), { k, sink: 0.3, tone: [0.8, 0.78, 0.76] }); } }
  for (const [x, z, q, k] of [[56.4, -46.6, 1.7, 0], [58.4, -47.4, 2.0, 1], [52.6, -54.6, 1.9, 2], [50.2, -55.2, 1.6, 0], [54.4, -57.2, 1.6, 1], [60, -50.6, 1.7, 2], [55.4, -43.4, 1.4, 1], [47.2, -52.8, 1.3, 2], [46.6, -44.2, 0.8, 0], [51.8, -41.4, 1.1, 1], [44.8, -47, 0.7, 2]]) stone(x, z, q, { k, sq: 0.95, tone: [0.82, 0.78, 0.75] });
}
