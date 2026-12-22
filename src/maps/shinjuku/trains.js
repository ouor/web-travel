import * as THREE from 'three';
import { V3, M, cyl, clamp, ss, tube } from '../../lib/util.js';
import { S, Zone } from './look.js';
import { Y, CAR, DOORS, carX, inR, R } from './layout.js';
import { TRACKS } from './platform.js';

// 전동차 두 편성. 차 한 칸의 형상을 다섯 번 쓰고, 승강장 쪽 문짝만 따로 움직인다.
// 차 좌표계: x 길이 방향, y 0 = 승강장 바닥, 승강장은 언제나 -z 쪽이다.

const F = Y.plat, H = CAR.half, W = CAR.w, DW = CAR.doorW, DH = 1.88, E = Math.PI / 2, GREEN = 0x5dbb3f, SKIN = { c: 0xc9ced2, s: S.steel, g: 0.7 };

/** 문짝. s: 붙는 쪽, ts: 그릴 문짝(-1 왼쪽, 1 오른쪽) */
function leaves(k, Z, d, s, ts) {
  for (const t of ts) {
    const a = d + Math.min(0, t * DW), b = a + DW, z = s * (W - 0.03), out = s > 0 ? 'Z' : 'z', into = s > 0 ? 'z' : 'Z', panel = (x0, x1, y0, y1) => { Z.box(x0, x1, y0, y1, z - 0.02, z + 0.02, { ...SKIN, f: out }); Z.box(x0, x1, y0, y1, z - 0.02, z + 0.02, { c: 0xdfe0da, l: 1, f: into }); };
    panel(a, b, 0, 0.82); panel(a, b, 1.7, DH); panel(a, a + 0.11, 0.82, 1.7); panel(b - 0.11, b, 0.82, 1.7); Z.box(a + 0.11, b - 0.11, 0.82, 1.7, z - 0.004, z + 0.004, { c: 0xaec8cc, glass: true, e: 0.18, f: out, l: 1 }); Z.box(d + t * 0.004 - 0.008, d + t * 0.004 + 0.008, 0, DH, z - 0.026, z + 0.026, { c: 0x1c1e21 });
    Z.art(k.art.carBand, (a + b) / 2, 0.68, s * (W - 0.006), s > 0 ? 0 : Math.PI, DW - 0.02, 0.2); Z.box(a + 0.02, b - 0.02, 0.05, 0.55, s * (W - 0.008) - 0.002, s * (W - 0.008) + 0.002, { c: GREEN, g: 0.4, f: out }); Z.box(a + DW / 2 - 0.09, a + DW / 2 + 0.09, 1.2, 1.29, z - s * 0.028 - 0.002, z - s * 0.028 + 0.002, { c: 0xf2c51c, l: 1, f: into });
  }
}
function carBody(k) {
  const { art } = k, Z = new Zone(k.look), D = CAR.doors, r = k.world.r, ad = () => art.posters[Math.floor(r() * art.posters.length)];
  const spans = [[-H, D[0] - DW], [D[0] + DW, D[1] - DW], [D[1] + DW, D[2] - DW], [D[2] + DW, D[3] - DW], [D[3] + DW, H]], win = spans.map(([a, b], i) => [a + (i ? 0.3 : 0.55), b - (i < 4 ? 0.3 : 0.55)]);
  for (const s of [-1, 1]) {
    const o = s * W, i = s * (W - 0.09), z0 = Math.min(o, i), z1 = Math.max(o, i), fo = s > 0 ? 'Z' : 'z', fi = s > 0 ? 'z' : 'Z', face = s > 0 ? 0 : Math.PI, back = s > 0 ? Math.PI : 0;
    const skin = (a, b, y0, y1) => { Z.box(a, b, y0, y1, z0, z1, { ...SKIN, f: fo }); if (y1 > 0.01) Z.box(a, b, Math.max(0, y0), y1, z0, z1, { c: 0xeceae2, l: 1, f: fi }); };
    spans.forEach(([a, b], q) => {
      const [c, d] = win[q]; skin(a, b, -0.28, 0.82); skin(a, b, 1.78, 2.42); skin(a, c, 0.82, 1.78); skin(d, b, 0.82, 1.78); Z.box(c, d, 0.81, 0.82, z0, z1, { c: 0x34383c, f: 'Y' }); Z.box(c, d, 1.78, 1.79, z0, z1, { c: 0x34383c, f: 'y' }); for (const x of [c, d]) Z.box(x - 0.004, x + 0.004, 0.82, 1.78, z0, z1, { c: 0x34383c, f: 'xX' }); Z.box(c, d, 0.82, 1.78, s * (W - 0.045) - 0.004, s * (W - 0.045) + 0.004, { c: 0xaec8cc, glass: true, e: 0.2, f: fo, l: 1 });
      const n = Math.max(1, Math.round((b - a) / 1.2)), w = (b - a) / n; for (let j = 0; j < n; j++) Z.art(art.carBand, a + (j + 0.5) * w, 0.68, s * (W + 0.004), face, w, 0.2); Z.box(a, b, 2.02, 2.14, s * W, s * (W + 0.004), { c: GREEN, f: fo }); // 색 띠
      if (b - a < 1.5) return;
      // 긴 의자, 칸막이와 기둥, 선반, 손잡이
      const p = a + (q ? 0.16 : 0.08), e = b - (q < 4 ? 0.16 : 0.08), put = (y0, y1, d0, d1, o2) => Z.box(p, e, y0, y1, i - s * d0, i - s * d1, { l: 1, ...o2 }); put(0.3, 0.44, 0, 0.5, { c: 0x3f7d4a }); put(0.44, 0.84, 0, 0.1, { c: 0x47894f }); put(0, 0.3, 0, 0.36, { c: 0xb9bcb8 }); for (let x = p + 0.46; x < e - 0.2; x += 0.46) Z.box(x - 0.008, x + 0.008, 0.441, 0.444, i, i - s * 0.5, { c: 0x2c5c36, l: 1, f: 'Y' });
      put(1.8, 1.82, 0, 0.34, { c: 0xc9cfd0, s: S.steel }); for (const [y, t] of [[1.84, 0.34], [1.9, 0.62]]) Z.geo(cyl(0.014, 0.014, e - p, 6), M(p, y, i - s * t, 0, 0, -E), { c: 0xd9dcdc, l: 1, g: 1 });
      for (const x of [p - 0.05, e + 0.05]) { if (Math.abs(x) > H - 0.3) continue; Z.box(x - 0.015, x + 0.015, 0.3, 1.25, i, i - s * 0.5, { c: 0xdfe3df, l: 1 }); Z.geo(tube(Array.from({ length: 11 }, (_, j) => V3(x, 0.02 + j * 0.238, i - s * (0.51 + 0.06 * Math.sin((j / 10) * Math.PI)))), 0.017, 8), null, { c: 0xe4e8e8, l: 1, g: 1 }); }
      for (let x = p + 0.2; x < e; x += 0.4) { Z.box(x - 0.012, x + 0.012, 1.62, 1.9, i - s * 0.62 - 0.004, i - s * 0.62 + 0.004, { c: 0xe9ebe6, l: 1, f: 'xXzZ' }); Z.geo(new THREE.TorusGeometry(0.058, 0.011, 5, 10), M(x, 1.56, i - s * 0.62), { c: 0xf4f4f0, l: 1 }); }
      for (let x = p + 0.55; x < e - 0.3; x += 0.95) Z.art(ad(), x, 2.13, i - s * 0.012, back, 0.3, 0.42, { l: 1 });
    });
    skin(-H, H, 2.42, 2.45); for (const d of D) { skin(d - DW, d + DW, DH, 2.42); skin(d - DW, d + DW, -0.28, -0.02); for (const t of [-1, 1]) Z.box(d + t * DW - 0.012, d + t * DW + 0.012, 0, DH, z0, z1, { c: 0x9aa2a6, s: S.steel, l: 1, f: 'xX' }); Z.art(art.carMap, d - 0.2, 2.13, s * (W - 0.1), back, 0.92, 0.122, { l: 1, e: 0.25 }); Z.box(d + 0.32, d + 0.74, 2.0, 2.26, s * (W - 0.16), s * (W - 0.1), { c: 0x17191c, l: 1 }); Z.art(art.ledCar, d + 0.53, 2.13, s * (W - 0.163), back, 0.4, 0.08, { s: S.led, e: 1.5 }); if (s > 0) leaves(k, Z, d, s, [-1, 1]); }
  }
  Z.box(-H, H, -0.12, 0, -W, W, { c: 0xa9a7a0, s: S.car, l: 1, f: 'Y' }); for (const d of D) Z.box(d - DW, d + DW, 0, 0.004, -W, -W + 0.12, { c: 0xe8b400, s: S.dots, l: 1, f: 'Y' }); Z.box(-H, H, 2.4, 2.45, -W + 0.09, W - 0.09, { c: 0xf0f0ea, l: 1, f: 'y' });
  for (const z of [-0.55, 0.55]) for (let x = -H + 0.6; x < H - 1; x += 2.35) Z.box(x, x + 2.1, 2.385, 2.4, z - 0.11, z + 0.11, { c: 0xfffaf0, e: 1.15, l: 1, f: 'yxXzZ' }); for (let x = -H + 1.4; x < H; x += 2.45) for (const s of [1, -1]) Z.art(ad(), x + s * 0.006, 2.16, 0, s * E, 0.3, 0.42, { l: 1 });
  // 지붕, 바닥 아래 장치, 대차
  Z.geo(new THREE.CylinderGeometry(W, W, H * 2, 20, 1, true, 0, Math.PI).rotateZ(E), M(0, 2.44, 0, 0, 0, 0, [1, 0.16, 1]), { c: 0x9ca3a8, g: 0.4 }); for (const x of [-5, 5]) Z.box(x - 1.6, x + 1.6, 2.6, 2.8, -0.8, 0.8, { c: 0x8b9297 }); Z.box(-H, H, -0.3, -0.27, -W, W, { c: 0x2b2e32, f: 'y' }); for (const [a, b] of [[-3.4, -1.4], [-0.9, 1.2], [1.7, 3.6]]) Z.box(a, b, -0.78, -0.3, -1.1, 1.1, { c: 0x3a3e43, s: S.shutter });
  for (const x of [-6.7, 6.7]) { Z.box(x - 1.35, x + 1.35, -0.72, -0.5, -0.95, 0.95, { c: 0x2a2c30 }); for (const w of [-0.95, 0.95]) for (const s of [-1, 1]) { Z.geo(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 22).rotateX(E), M(x + w, -0.5, s * 0.6), { c: 0x6f757a, s: S.steel }); Z.geo(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 12).rotateX(E), M(x + w, -0.5, s * 0.72), { c: 0x22252a }); } }
  // 칸 사이 벽과 통로문
  for (const s of [-1, 1]) {
    const x = s * H, into = s > 0 ? 'x' : 'X', out = s > 0 ? 'X' : 'x', wall = (z0, z1, y0, y1) => { Z.box(x, x - s * 0.08, y0, y1, z0, z1, { c: 0xe4e2da, l: 1, f: `${into}yYzZ` }); Z.box(x, x - s * 0.08, y0, y1, z0, z1, { c: 0x7d858a, f: out }); };
    wall(-W, -0.42, -0.2, 2.45); wall(0.42, W, -0.2, 2.45); wall(-0.42, 0.42, 1.9, 2.45); wall(-0.42, 0.42, -0.2, 0.75); wall(-0.42, -0.3, 0.75, 1.9); wall(0.3, 0.42, 0.75, 1.9); Z.box(x - s * 0.05, x - s * 0.045, 0.75, 1.9, -0.3, 0.3, { c: 0x8fa6aa, glass: true, e: 0.35, l: 1, f: into }); Z.box(x - s * 0.1, x - s * 0.08, 0.95, 1.15, 0.24, 0.28, { c: 0x9aa2a6, l: 1 }); Z.box(x, x + s * 0.09, 0, 2.2, -0.55, 0.55, { c: 0x2b2e32, f: 'yYzZ' });
  }
  return Z;
}
/** 운전실. +x 끝에 붙는다. 옆이 비스듬히 좁아지는 앞머리 */
function cab(k, n) {
  const Z = new Zone(k.look), P = [[-0.05, W], [0.34, W - 0.05], [0.56, W - 0.3]];
  const ring = (y0, y1, o) => { for (let i = 0; i < 2; i++) for (const s of [-1, 1]) { const [a, w] = P[i], [b, v] = P[i + 1], dx = b - a, dz = s * (v - w), l = Math.hypot(dx, dz); let ry = Math.atan2(-dz, dx); if (Math.cos(ry) * s < 0) ry += Math.PI; Z.geo(new THREE.PlaneGeometry(l, y1 - y0), M((a + b) / 2, (y0 + y1) / 2, (s * (w + v)) / 2, 0, ry), o); } Z.box(0.4, 0.56, y0, y1, -W + 0.3, W - 0.3, { ...o, f: 'X' }); };
  ring(-0.5, 0.62, { c: 0xeef0ef, g: 0.6 }); ring(0.62, 0.8, { c: GREEN, g: 0.6 }); ring(0.8, 1.95, { c: 0x0b0d10, g: 1 }); ring(1.95, 2.46, { c: 0x15181c, g: 0.9 }); Z.box(-0.05, 0.5, 2.44, 2.47, -W + 0.12, W - 0.12, { c: 0x8f969b, f: 'Y' }); Z.art(k.art.ledDest[n], 0.566, 2.2, 0, E, 1.3, 0.3, { s: S.led, e: 2 });
  for (const s of [-1, 1]) { Z.box(0.555, 0.575, 0.36, 0.5, s * 0.82 - 0.2, s * 0.82 + 0.2, { c: 0xffffff, e: 3.5 }); Z.box(0.555, 0.572, 0.26, 0.32, s * 0.82 - 0.2, s * 0.82 + 0.2, { c: 0x6b1512, e: 0.3 }); Z.box(0.56, 0.59, 0.98, 1.0, s * 0.3 - 0.25, s * 0.3 + 0.25, { c: 0x33363a }); } Z.box(0.3, 0.6, -0.72, -0.5, -0.95, 0.95, { c: 0x33373b }); return Z;
}

export function buildTrains(k) {
  const { world, look, S: C } = k, body = carBody(k), bs = body.geometry(body.sol), bg = body.geometry(body.gls), sides = [-1, 1].map((t) => { const Z = new Zone(look); DOORS.forEach((d) => leaves(k, Z, d, -1, [t])); return [Z.geometry(Z.sol), Z.geometry(Z.gls)]; }), END = carX(CAR.n - 1) + H;
  const trains = TRACKS.map((t, i) => {
    const g = new THREE.Group(); g.position.set(0, F, t.z); g.rotation.y = t.s > 0 ? 0 : Math.PI; world.scene.add(g); look.carGlass[i].uniforms.uDir.value = t.dir; const mesh = (geo, mat, x = 0, p = g) => { const m = new THREE.Mesh(geo, mat); m.position.x = x; m.renderOrder = mat.transparent ? 6 : 0; p.add(m); return m; };
    for (let c = 0; c < CAR.n; c++) { mesh(bs, look.solid, carX(c)); mesh(bg, look.carGlass[i], carX(c)); } const front = cab(k, i).geometry(); for (const s of [1, -1]) mesh(front, look.solid, s * END).rotation.y = s > 0 ? 0 : Math.PI;
    const doors = sides.map(([a, b]) => { const d = new THREE.Group(); g.add(d); mesh(a, look.solid, 0, d); mesh(b, look.carGlass[i], 0, d); return d; }); return { ...t, i, g, doors, x: -400 * t.dir, v: 0, open: 0, phase: 'gone', t: 0, stop: false, len: 20, said: {}, trip: 0 };
  });
  // 멈춰 있을 때만 켜지는 충돌: 옆벽·의자·끝벽·문·천장
  for (const T of trains) {
    const s = T.s, here = () => T.stop, shut = () => T.stop && T.open < 0.6, box = (a, b, z0, z1, y0, y1, on = here, cam = false) => C.gate(a, b, Math.min(T.z + s * z0, T.z + s * z1), Math.max(T.z + s * z0, T.z + s * z1), F + y0, F + y1, on, cam);
    for (let c = 0; c < CAR.n; c++) {
      const o = carX(c), D = CAR.doors.map((d) => o + d), e = [o - H, ...D.flatMap((d) => [d - DW, d + DW]), o + H];
      for (let q = 0; q < e.length; q += 2) { box(e[q], e[q + 1], -W, -W + 0.1, -1, 2.45); if (e[q + 1] - e[q] > 1.5) for (const w of [-1, 1]) box(e[q] + 0.08, e[q + 1] - 0.08, w * (W - 0.09), w * (W - 0.5), -0.2, 0.52); }
      for (const d of D) box(d - DW, d + DW, -W, -W + 0.1, -1, 2.45, shut); for (const a of [o - H, o]) { box(a, a + H, W - 0.1, W, -1, 2.45); box(a, a + H, -W, W, 2.36, 3.0, here, true); } box(o - H - 0.45, o - H + 0.09, -W, W, -1, 3.0); box(o + H - 0.09, o + H + 0.45, -W, W, -1, 3.0); // 칸 사이 틈으로 빠져나가지 못하게 이어 막는다
    }
    for (const d of DOORS) C.gate(d - 0.95, d + 0.95, Math.min(s * 4.62, s * 4.84), Math.max(s * 4.62, s * 4.84), F - 0.4, Y.platTop, () => !(T.stop && T.open > 0.6));
    C.veil(-50, 50, Math.min(s * 4.62, s * 5.2), Math.max(s * 4.62, s * 5.2), F + 2.45, Y.platTop); // 날아서 열차 지붕 위로 넘어가지 못하게
    const zone = R(-END, END, T.z - W, T.z + W), gap = R(-49, 49, Math.min(s * 4.9, T.z - s * W), Math.max(s * 4.9, T.z - s * W)); world.floors.push((x, z) => (T.stop && (inR(zone, x, z) || inR(gap, x, z, 0.1)) ? F : -1e9));
  }
  // 긴 의자는 문과 문 사이에 일곱 자리씩. 서 있는 열차에서만 앉을 수 있다
  for (const T of trains) for (let c = 0; c < CAR.n; c++) for (const d of CAR.doors.slice(0, -1)) for (const w of [-1, 1]) for (let j = 0; j < 7; j++) world.addSeat({ x: carX(c) + d + 1.06 + j * 0.46, z: T.z + w * (W - 0.36), y: F + 0.44, yaw: w > 0 ? Math.PI : 0, get off() { return !T.stop; } });
  k.trains = trains;

  const IN = 15.5, ACC = 1.25, RIDE = 26, melody = (sound, n) => { (n ? [784, 988, 1175, 988, 1319, 1175, 1568] : [659, 831, 988, 1245, 1109, 988, 1319]).forEach((f, i) => { for (const [m, g] of [[1, 0.05], [2, 0.016], [3.01, 0.006]]) sound.tone(f * m, 1.1, g, { at: i * 0.3 }); }); };
  trains[0].phase = 'dwell'; trains[0].t = 2; trains[1].t = -6; const go = (T, p) => { T.phase = p; T.t = 0; T.said = {}; };
  world.onUpdate(({ dt, time, player, sound, live, timeOfDay }) => {
    const p = player.pos, last = timeOfDay === 'last', low = p.y < -9;
    for (const T of trains) {
      const near = !live ? 0 : low ? clamp(1 - Math.abs(p.x) / 90 - Math.abs(p.z - T.z) / 40) : p.y < -5 ? 0.12 : 0, inside = low && T.stop && Math.abs(p.z - T.z) < W && p.y < F + 1.5, door = low && T.stop && !inside && T.s * p.z > 4.4; T.t += dt; T.aboard = inside;
      const say = (id, at, fn) => { if (T.t >= at && !T.said[id]) { T.said[id] = true; if (near) fn(near); } };
      if (T.phase === 'gone') { T.x = -400 * T.dir; T.v = 0; T.stop = false; T.len = last ? 30 : 21; if (T.t > (last ? 26 : 9)) go(T, 'in'); }
      else if (T.phase === 'in') {
        const q = Math.max(0, IN - T.t); T.x = -T.dir * 0.5 * ACC * q * q; T.v = ACC * q; say('chime', 0, (g) => { for (const [f, a] of [[880, 0], [698, 0.45], [880, 1.2], [698, 1.65]]) sound.tone(f, 0.7, 0.05 * g, { at: a }); }); say('horn', 6.5, (g) => { sound.tone(370, 0.9, 0.05 * g, { type: 'sawtooth' }); sound.tone(466, 0.9, 0.04 * g, { type: 'sawtooth' }); }); say('wind', 8, (g) => sound.burst(260, 5, 0.3 * g, 0.4)); if (q === 0) go(T, 'dwell');
      } else if (T.phase === 'dwell') {
        T.x = T.v = 0; T.stop = true; say('air', 0.3, (g) => sound.burst(3800, 0.6, 0.12 * g, 0.6)); say('open', 0.9, (g) => { for (const a of [0, 0.35, 0.7]) sound.tone(1047, 0.25, 0.05 * g, { at: a }); sound.burst(500, 0.9, 0.12 * g); }); say('melody', T.len - 6.5, () => melody(sound, T.i));
        if (door && T.t > T.len - 1) T.t = Math.min(T.t, T.len - 0.2); // 문간에 캐릭터가 서 있으면 닫지 않고 기다린다
        T.open = T.t > T.len ? 1 - ss(T.len + 0.4, T.len + 1.9, T.t) : ss(0.9, 2.3, T.t); say('shut', T.len, (g) => { for (const a of [0, 0.3, 0.6]) sound.tone(1319, 0.2, 0.06 * g, { at: a }); sound.burst(700, 1.3, 0.1 * g); }); if (T.t > T.len + 3) { T.open = 0; go(T, inside ? 'ride' : 'out'); }
      } else if (T.phase === 'ride') { // 캐릭터가 탄 채 문이 닫히면 차는 그대로 두고 창밖만 터널로 바꾼다. 한 바퀴 돌아 다시 신주쿠역이다
        T.v = 16 * ss(0, 6, T.t) * ss(RIDE, RIDE - 7, T.t); if (near && Math.random() < dt * T.v * 0.16) for (const at of [0, 0.16]) sound.burst(180, 0.12, 0.12, 0.8, at); if (T.t > RIDE) { T.trip++; go(T, 'dwell'); }
      } else { T.stop = false; T.x = T.dir * 0.475 * T.t * T.t; T.v = 0.95 * T.t; if (T.t > 21) { T.trip++; go(T, 'gone'); } }
      const ride = look.carGlass[T.i].uniforms.uRide, want = T.phase === 'ride' && T.t > 0.4 && T.t < RIDE - 1.2 ? 1 : 0; ride.value += (want - ride.value) * (1 - Math.exp(-3.2 * dt)); if (ride.value < 0.003) ride.value = 0;
      T.g.visible = Math.abs(T.x) < 215; T.g.position.set(T.x, F + (T.stop ? 0 : Math.sin(time * 9 + T.x) * 0.004), T.z); T.doors.forEach((d, j) => { d.position.x = (j ? 1 : -1) * T.open * DW * 0.97; }); k.setGate(T.i, T.phase === 'dwell' ? T.open : 0);
      look.u.uHead.value[T.i].set(T.x + T.dir * (END + 0.6), T.dir, T.z, T.phase === 'gone' ? 0 : T.phase === 'in' ? 1.1 : 0.55);
    }
  });
  const speed = (pos) => Math.max(...trains.map((T) => (T.phase === 'ride' ? 9 : T.v) * clamp(1.15 - Math.max(0, Math.abs(pos.x - T.x) - 48) / 75)));
  world.noise({ type: 'lowpass', f: 150, q: 0.8, gain: (p) => (p.y < -9 ? 0.2 : p.y < -5 ? 0.035 : 0) * clamp(speed(p) / 14) }); world.noise({ type: 'bandpass', f: 900, q: 0.6, gain: (p) => (p.y < -9 ? 0.09 : 0) * clamp(speed(p) / 16) }); world.noise({ type: 'bandpass', f: 2700, q: 14, gain: (p) => (p.y < -9 ? 0.05 : 0) * Math.max(...trains.map((T) => (T.phase === 'in' ? ss(7, 3, T.v) * ss(0.1, 1, T.v) : 0))) });
}
