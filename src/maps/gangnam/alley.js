import { box, cyl, M, rbox, sph, tube, V3 } from './geo.js';
import { ALLEY, hill } from './layout.js';

const E = Math.PI / 2;
/** 강남역 뒤 먹자골목: 입구 아치, 머리 위 전구 줄, 포장마차, 상자와 배달 오토바이 */
export function buildAlley(town) {
  const { site, world } = town, { r } = world, { x, w, z0, z1 } = ALLEY, y = hill(x) + 0.15;
  // 입구 아치
  for (const s of [-1, 1]) { site.add(box(0.34, 5.2, 0.34), M(x + s * (w + 0.35), y, z0 + 0.2), 0x23262b, 0.4); site.add(box(0.06, 5, 0.06), M(x + s * (w + 0.12), y, z0 + 0.4), 0xff4f9a, 0.5, 3.2); world.addBox(x + s * (w + 0.35), z0 + 0.2, 0.2, 0.2, 0, y + 6); }
  site.add(rbox(w * 2 + 1.1, 1.5, 0.5, 0.1), M(x, y + 4.9, z0 + 0.2), 0x17191d, 0.4); const R = site.book.text('강남 별빛먹자골목', { w: 896, h: 176, bg: '#20060f', bg2: '#0b1034', fg: '#ffe36b' }); for (const s of [0, Math.PI]) site.sign(R, 7.2, 1.3, M(x, y + 5.65, z0 + 0.2, 0, s).multiply(M(0, 0, 0.265)), 1.6);
  for (let i = 0; i < 26; i++) site.add(sph(0.07, 7, 5), M(x - w - 0.4 + (i * (w * 2 + 0.8)) / 25, y + 6.47, z0 + 0.46), 0xffd98a, 0.5, 5);
  // 전구 줄과 전선
  for (let k = 0; k < 11; k++) { const z = z0 - 5 - k * 5.2, a = V3(x - w - 0.5, y + 6.2 + r() * 0.6, z), b = V3(x + w + 0.5, y + 6.2 + r() * 0.6, z - r.range(0.5, 3)), pts = Array.from({ length: 13 }, (_, i) => { const t = i / 12, p = a.clone().lerp(b, t); p.y -= 1.0 * 4 * t * (1 - t); return p; }); site.add(tube(pts, 0.015, 4), null, 0x111214, 0.8); pts.forEach((p, i) => { if (i % 2) site.add(sph(0.085, 8, 6), M(p.x, p.y - 0.1, p.z), [0xffc46b, 0xffd9a0, 0xffb050][i % 3], 0.5, 4.5); }); site.glow(x, z, ['#ffb868', '#ff9a78', '#ffd09a', '#c8a8ff'][k % 4], 0.45, 4.5); if (k % 2) world.lights.push({ p: V3(x, y + 4.4, z), c: 0xffc27a, i: 1.6, r: 0.2 }); }
  for (let k = 0; k < 9; k++) { const z = z0 - 8 - k * 6; site.add(tube([V3(x - w - 0.6, y + 9 + r() * 5, z), V3(x + r.range(-1, 1), y + 8.4 + r() * 4, z - 1), V3(x + w + 0.6, y + 9.5 + r() * 5, z - r() * 3)], 0.03, 4), null, 0x0e0f11, 0.8); }
  // 포장마차 두 채. 길 한쪽에 붙는다
  for (const [z, s, c] of [[-52, -1, 0xd2452f], [-68, 1, 0xe07b2a]]) {
    const X = x + s * 2.25, o = M(X, y, z, 0, -s * E), at = (...a) => o.clone().multiply(M(...a)); site.add(box(3, 0.9, 0.75), at(0, 0.05, 0), 0xb7bcc1, 0.35); site.add(box(3.2, 0.06, 1), at(0, 0.95, 0.05), 0xd9dde0, 0.25);
    for (let i = 0; i < 10; i++) { site.add(box(0.33, 0.05, 1.9), at(-1.49 + i * 0.331, 2.35, 0.1, 0.12), i % 2 ? 0xf4ead8 : c, 0.8, 0.15); site.add(box(0.33, 0.3, 0.03), at(-1.49 + i * 0.331, 2.0, 1.04), i % 2 ? 0xf4ead8 : c, 0.8, 0.15); } for (const a of [-1.55, 1.55]) for (const b of [-0.5, 0.9]) site.add(cyl(0.025, 0.025, 2.3, 6), at(a, 0, b), 0x8b9197, 0.4);
    for (let i = 0; i < 4; i++) { site.add(cyl(0.2, 0.22, 0.12, 14), at(-1.1 + i * 0.72, 1.0, 0.05), [0x2c2f33, 0xc0c5c9, 0x2c2f33, 0xc0c5c9][i], 0.3); site.add(cyl(0.18, 0.18, 0.02, 14), at(-1.1 + i * 0.72, 1.115, 0.05), [0xc83a1b, 0xe0a040, 0xd9772b, 0xe8d5a8][i], 0.6, 0.35); } for (let i = 0; i < 3; i++) site.add(sph(0.09, 8, 6), at(-1 + i, 2.12, 0.3), 0xffe0a8, 0.5, 6);
    world.addBox(X, z, 0.45, 1.6, 0, y + 1.3); world.smokes.push(V3(X, y + 1.25, z)); site.glow(X - s * 1, z, '#ffbf70', 1, 2.6); world.lights.push({ p: V3(X - s * 0.6, y + 2, z), c: 0xffc27a, i: 0.7, r: 0.4 });
    for (let i = 0; i < 3; i++) { const sx = X - s * 1.05, sz = z - 1 + i; site.add(cyl(0.15, 0.13, 0.42, 10), M(sx, y, sz), [0xd1372c, 0x2a62c4, 0xd1372c][i], 0.5); world.addCyl(sx, sz, 0.15, y + 0.44); world.addSeat({ x: sx, z: sz, y: y + 0.42, yaw: s * E }); }
  }
  // 상자, 맥주 통, 실외기, 배달 오토바이
  for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, z = z0 - 6 - i * 4.6 - r(); if (Math.abs(z + 52) < 3 || Math.abs(z + 68) < 3) continue; const X = x + s * (w - 0.35); if (i % 3 === 0) { for (let k = 0; k < 3; k++) site.add(rbox(0.42, 0.3, 0.34, 0.03, 1), M(X, y + k * 0.31, z, 0, r.range(-0.2, 0.2)), [0x2f7d3a, 0xc62f2a, 0x2a5fb0][(i + k) % 3], 0.6); world.addBox(X, z, 0.24, 0.22, 0, y + 0.95); } else if (i % 3 === 1) { for (const d of [-0.24, 0.24]) site.add(cyl(0.2, 0.2, 0.56, 12), M(X, y, z + d), 0xb9bec3, 0.25); world.addBox(X, z, 0.2, 0.44, 0, y + 0.6); } else scooter(site, world, x + s * (w - 0.55), y, z, s * 0.25, [0xc8202a, 0x1c8f5f, 0x2b2e33][i % 3]); }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const z = z0 - 6 - i * 6.3, h = 4.9 + (i % 3) * 3.6; site.add(rbox(0.36, 0.62, 0.84, 0.04), M(x + s * (w + 0.75), y + h, z), 0xd4d7d9, 0.6); site.add(cyl(0.24, 0.24, 0.02, 14).rotateX(E), M(x + s * (w + 0.56), y + h + 0.31, z, 0, -s * E), 0x33373b, 0.7); }
}
/** 배달 오토바이 */
function scooter(site, world, x, y, z, yaw, col) { const o = M(x, y, z, 0, yaw), at = (...a) => o.clone().multiply(M(...a)); for (const d of [-0.6, 0.62]) { site.add(cyl(0.25, 0.25, 0.12, 14).rotateZ(E), at(0.06, 0.25, d), 0x15161a, 0.9); site.add(cyl(0.13, 0.13, 0.13, 10).rotateZ(E), at(0.065, 0.25, d), 0xa9aeb3, 0.35); } site.add(rbox(0.3, 0.42, 0.75, 0.1), at(0, 0.36, -0.35), col, 0.3); site.add(rbox(0.26, 0.1, 0.62, 0.05), at(0, 0.76, -0.25), 0x1b1c1f, 0.7); site.add(rbox(0.32, 0.09, 0.5, 0.04), at(0, 0.3, 0.18), 0x25272b, 0.6); site.add(rbox(0.34, 0.6, 0.14, 0.06), at(0, 0.36, 0.46, -0.25), col, 0.3); site.add(cyl(0.03, 0.03, 0.62, 6), at(0, 0.45, 0.56, -0.35), 0x8b9197, 0.4); site.add(box(0.6, 0.04, 0.04), at(0, 1.02, 0.36), 0x1b1c1f, 0.5); site.add(rbox(0.46, 0.42, 0.44, 0.04), at(0, 0.84, -0.72), 0xf4f5f6, 0.5); site.add(box(0.47, 0.12, 0.45), at(0, 0.96, -0.72), col, 0.4); site.add(box(0.2, 0.08, 0.02), at(0, 0.62, -0.9), 0xff2a1a, 0.4, 0.8); world.addBox(x, z, 0.28, 0.85, yaw, y + 1.2); }
