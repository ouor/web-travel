import * as THREE from 'three';
import { M, V3, fbm, lerp, noise, rng, rockGeo } from '../../lib/util.js';
import { Mesher, rgb } from './gfx.js';
import { CABIN, bogQ, boardD, dry, edge, free, height, lakeQ, pondQ, roadD, slope } from './layout.js';

/** 고사리 한 포기: 뿌리에서 사방으로 휘어 늘어지는 잎 */
function fern(seed, n, len) {
  const r = rng(seed), m = new Mesher();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + r.range(-0.3, 0.3), L = len * r.range(0.7, 1.15), w = L * 0.2, el = r.range(0.75, 1.15), dr = r.range(0.5, 0.95), ca = Math.cos(a), sa = Math.sin(a), k = r.range(0.75, 1.1), o = m.count;
    for (let j = 0; j <= 4; j++) { const t = j / 4, d = L * t * Math.cos(el * (1 - t * 0.5)), y = L * (t * Math.sin(el) - t * t * dr * 0.72), c = k * lerp(0.55, 1.1, t); for (const s of [-1, 0, 1]) m.vert([ca * d - sa * s * w, y - Math.abs(s) * w * 0.25, sa * d + ca * s * w], [ca * 0.4, 0.85, sa * 0.4], (s + 1) / 2, t, [c, c * 0.97, c * 0.93]); }
    for (let j = 0; j < 4; j++) for (let s = 0; s < 2; s++) { const q = o + j * 3 + s; m.i.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
  }
  return m.geometry();
}
/** 낮은 관목: 둥근 덤불을 덮은 잎 카드 */
function shrub(seed, n, R, H, size) {
  const r = rng(seed), m = new Mesher(), stems = new Mesher();
  for (let i = 0; i < 9; i++) { const a = r() * 6.283, q = R * r.range(0.4, 0.9); stems.tube([V3(0, -0.05, 0), V3(Math.cos(a) * q * 0.5, H * 0.45, Math.sin(a) * q * 0.5), V3(Math.cos(a) * q, H * r.range(0.65, 0.95), Math.sin(a) * q)], [0.012, 0.008, 0.003], 3, { col: () => [0.16, 0.09, 0.06] }); }
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, u = Math.sqrt(r()), y = H * (1 - u * u * 0.55) * r.range(0.45, 1.05), p = V3(Math.cos(a) * R * u, y, Math.sin(a) * R * u), k = lerp(0.5, 1.15, y / H) * r.range(0.8, 1.15), sn = (x, Y, z) => { const v = V3(x / R, 0.5 + Y / H, z / R).normalize(); return [v.x, v.y, v.z]; };
    m.card(p, V3(p.x / R + r.range(-0.5, 0.5), 0.8, p.z / R + r.range(-0.5, 0.5)), V3(r.range(-1, 1), 0.2, r.range(-1, 1)), size * r.range(0.8, 1.25), sn, [k, k * r.range(0.8, 1.25), k]);
  }
  return [stems.geometry(), m.geometry()];
}
/** 풀·사초. plume: 황새풀의 흰 솜 */
function sedge(seed, n, h, plume = 0) {
  const r = rng(seed), m = new Mesher(), w = 0.0065;
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, q = r.range(0, 0.1), l = h * r.range(0.55, 1.1), b = r.range(0.15, 0.6) * l, x = Math.cos(a) * q, z = Math.sin(a) * q, ca = Math.cos(a), sa = Math.sin(a), o = m.count, c = r.range(0.7, 1.15);
    for (let j = 0; j <= 3; j++) { const t = j / 3, d = b * t * t, k = lerp(0.45, 1.1, t) * c, W = w * (1 - t * 0.85); for (const s of [-1, 1]) m.vert([x + ca * d - sa * s * W, l * (t - 0.18 * t * t), z + sa * d + ca * s * W], [ca * 0.3, 0.9, sa * 0.3], 0, 0, [k, k * 0.95, k * 0.85]); }
    for (let j = 0; j < 3; j++) { const e = o + j * 2; m.i.push(e, e + 1, e + 2, e + 1, e + 3, e + 2); }
  }
  for (let i = 0; i < plume; i++) { const a = r() * 6.283, l = h * r.range(1, 1.3), x = Math.cos(a) * 0.12, z = Math.sin(a) * 0.12; m.tube([V3(x * 0.3, 0, z * 0.3), V3(x, l, z)], [0.004, 0.003], 3, { col: () => [0.9, 0.8, 0.6] }); m.add(new THREE.IcosahedronGeometry(1, 1), M(x, l + 0.01, z, 0, 0, 0, [0.018, 0.024, 0.018]), [1.5, 1.6, 1.9]); }
  return m.geometry();
}
/** 버섯 한 무리. fly 광대버섯, brown 뽕나무버섯, pale 흰 버섯 */
function shroom(seed, kind) {
  const r = rng(seed), m = new Mesher(), fly = kind === 'fly', n = fly ? 3 : kind === 'brown' ? 11 : 5, cap = { fly: 0xd8491a, brown: 0xa9703a, pale: 0xe6dccb }[kind];
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = i ? r.range(0.03, fly ? 0.2 : 0.1) : 0, h = r.range(0.05, 0.13) * (fly ? 1.25 : 0.8), R = h * (fly ? r.range(0.5, 0.75) : r.range(0.3, 0.5)), z = Math.sin(a) * d, t = r.range(-0.2, 0.2), x = Math.cos(a) * d, X = x + t * h * 0.3, Y = h - R * 0.12, sy = fly ? 0.62 : 0.8;
    m.tube([V3(x, -0.02, z), V3(X, h, z)], [R * 0.24, R * 0.18], 6, { col: () => rgb(0xe9dfca) }); m.add(new THREE.SphereGeometry(R, 12, 6, 0, 6.283, 0, 1.75), M(X, Y, z, t, 0, t, [1, sy, 1]), rgb(cap));
    if (fly) for (let k = 0; k < 12; k++) { const b = r() * 6.283, e = r.range(0.15, 1.3); m.add(new THREE.SphereGeometry(R * r.range(0.07, 0.13), 5, 3), M(X + Math.sin(e) * Math.cos(b) * R, Y + Math.cos(e) * sy * R, z + Math.sin(e) * Math.sin(b) * R), rgb(0xf6efdc)); }
  }
  return m.geometry();
}
/** 떨어진 잔가지 */
function twig(seed) {
  const r = rng(seed), m = new Mesher(), P = [V3(-0.6, 0.02, 0)]; for (let i = 0; i < 5; i++) P.push(P[i].clone().add(V3(0.24, r.range(-0.012, 0.03), r.range(-0.07, 0.07)))); m.tube(P, [0.02, 0.018, 0.015, 0.012, 0.008, 0.003], 5);
  for (let i = 1; i < 5; i++) { const s = i % 2 ? 1 : -1; m.tube([P[i], P[i].clone().add(V3(0.14, 0.03, s * 0.12)), P[i].clone().add(V3(0.3, r.range(0, 0.08), s * 0.2))], [0.009, 0.006, 0.002], 3); } return m.geometry();
}

export function buildUndergrowth(world, mats, herd) {
  const { r } = world, one = (parts, max, radius, shadow = 0, fade = 0.45) => herd.type([{ parts, max }], { radius, shadow, fade });
  const ferns = [1, 2].map((s) => one([[fern(s, 9, [0.75, 0.55][s - 1]), mats.fern]], 46, 1, 16)), sh = [shrub(3, 46, 0.42, 0.42, 0.3), shrub(4, 60, 0.62, 0.75, 0.36)].map(([a, b]) => one([[a, mats.stem, false, false], [b, mats.birch]], 50, 1, 18));
  const grass = one([[sedge(5, 22, 0.62), mats.stem, false]], 38, 0.8), cotton = one([[sedge(6, 20, 0.5, 5), mats.stem, false]], 46, 0.8), reed = one([[sedge(7, 26, 1.15), mats.stem, false]], 55, 1.2, 0, 0.3);
  const shr = ['fly', 'brown', 'pale'].map((k, i) => one([[shroom(i + 1, k), mats.stem]], 24, 0.4, 10, 0.2)), pebble = [1, 2].map((s) => one([[rockGeo(s * 5, 2, 0.4), mats.rock]], 60, 0.8, 16)), sticks = [1, 2].map((s) => one([[twig(s), mats.bConifer]], 34, 1, 12));
  const put = (t, x, z, s, c, sink = 0.02, tilt = 0.12) => herd.put(t, M(x, height(x, z) - sink, z, r.range(-tilt, tilt), r() * 6.283, r.range(-tilt, tilt), s), c, Array.isArray(s) ? s[0] : s), vary = (c, k = 0.16) => c.map((v) => v * r.range(1 - k, 1 + k));
  const FERN = [0xd9983e, 0xc27a2c, 0xe3b352, 0x9aa03f, 0x7f9a3c, 0xb0642a].map(rgb), CRIM = [0xb3201f, 0x9c1c2a, 0xc93a1c, 0xd8651f, 0xa8302a].map(rgb), STRAW = [0xc9ab62, 0xb8924c, 0xd6bf78, 0x9fa052].map(rgb);
  const scatter = (n, tries, ok, f) => { for (let i = 0, k = 0; i < tries && k < n; i++) { const x = r.range(-103, 103), z = r.range(-105, 101); if (edge(x, z) < 1.06 && ok(x, z)) { f(x, z); k++; } } }, patch = (x, z, s, f = 0.11) => fbm(x * f + s, z * f - s, 2);
  // 군락을 이루며 자란다. 오솔길 가장자리는 조금 더 촘촘하다
  scatter(3000, 26000, (x, z) => free(x, z, 0.35) && slope(x, z) < 1 && bogQ(x, z) > 1 && patch(x, z, 5) > (roadD(x, z) < 3 ? 0.42 : 0.5), (x, z) => put(r.pick(ferns), x, z, r.range(0.65, 1.3), vary(r.pick(FERN))));
  scatter(1500, 16000, (x, z) => free(x, z, 0.5) && slope(x, z) < 1 && patch(x, z, 33, 0.13) > 0.55, (x, z) => put(r.pick(sh), x, z, r.range(0.6, 1.3), vary(r.pick(CRIM), 0.2)));
  scatter(420, 90000, (x, z) => bogQ(x, z) < 1.2 && boardD(x, z) > 1, (x, z) => (r() < 0.5 ? put(sh[0], x, z, r.range(0.55, 1.1), vary(CRIM[1]), 0.04) : put(cotton, x, z, r.range(0.55, 1.1), vary(STRAW[2]), 0.04)));
  scatter(1500, 60000, (x, z) => { const w = Math.min((lakeQ(x, z) - 1) * 36, (pondQ(x, z) - 1) * 17); return w > -1.4 && w < 2.6 && !(x > -26 && z > 26 && z < 35 && x < -12) && noise(x * 0.16 + 4, z * 0.16) > 0.46 && height(x, z) > (lakeQ(x, z) < 1.1 ? -0.4 : 2.7); }, (x, z) => put(reed, x, z, r.range(0.6, 1.15), vary(r.pick(STRAW))));
  scatter(1500, 26000, (x, z) => free(x, z, 0.15) && slope(x, z) < 1 && (dry(x, z) < 5 || bogQ(x, z) < 1.35 || roadD(x, z) < 1.4 || Math.hypot(x - CABIN.x, z - CABIN.z) < 13) && noise(x * 0.3, z * 0.3) > 0.45, (x, z) => put(grass, x, z, r.range(0.4, 1), vary(r.pick(STRAW))));
  scatter(420, 6000, (x, z) => free(x, z, 0.25) && slope(x, z) < 0.8 && patch(x, z, 71, 0.2) > 0.54, (x, z) => { const k = r(); put(shr[k < 0.34 ? 0 : k < 0.75 ? 1 : 2], x, z, r.range(0.8, 1.7), [1, 1, 1], 0.01, 0.05); });
  scatter(900, 9000, (x, z) => edge(x, z) < 1.03 && roadD(x, z) > 0.15 && boardD(x, z) > 1 && dry(x, z) > -3.4 && r() < (dry(x, z) < 3 ? 0.9 : 0.22), (x, z) => { const s = r.range(0.06, 0.3); put(r.pick(pebble), x, z, [s * 1.2, s * 0.75, s], vary([1, 0.96, 0.92], 0.12), -s * 0.15, 0.4); });
  scatter(900, 7000, (x, z) => free(x, z, 0.1) && slope(x, z) < 0.8, (x, z) => put(r.pick(sticks), x, z, r.range(0.5, 1.5), vary([0.8, 0.72, 0.64]), 0, 0.03));
}
