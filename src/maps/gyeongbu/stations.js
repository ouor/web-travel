import { M, cyl } from '../../lib/util.js';
import { BED, HALTS, PLAT, STOPS, TRACK2 } from './layout.js';
import { box } from './models.js';
import { SIGN, TX } from './textures.js';

const HI = Math.PI / 2;
/** 승강장 하나: x0~x1, 지붕·기둥·긴 의자·이름판·노란 점자 블록 */
function platform(L, p, x0, x1, half, roofHalf, big, face) {
  const cx = (x0 + x1) / 2, w = x1 - x0, seg = 20, r = L.r; for (let q = -half; q < half; q += seg) {
    const s = p.s + q + seg / 2, G = L.geo(s), at = (x, y, dz = 0) => L.at(s, x, y).multiply(M(0, 0, dz)); G.add(box(w - 0.3, PLAT - BED, seg), at(cx, BED), 0x8f8b84); G.add(box(w, 0.16, seg), at(cx, PLAT - 0.16), 0xb4aea4); for (let i = 0; i < 10; i++) G.add(box(w - 1.5, 0.012, 0.03), at(cx, PLAT, -9 + i * 2), 0x8d877e);
    for (const e of [x0, x1]) { const sd = e === x0 ? 1 : -1; if (!face.includes(sd)) continue; G.add(box(0.28, 0.02, seg), at(e + sd * 0.16, PLAT), 0xd8d4ca); G.add(box(0.3, 0.025, seg), at(e + sd * 0.75, PLAT), 0xe6b52c); for (let i = 0; i < 10; i++) G.add(box(0.24, 0.01, 0.06), at(e + sd * 0.75, PLAT + 0.025, -9 + i * 2), 0xc99a1e); }
    if (Math.abs(q + seg / 2) < roofHalf) { const y = big ? 4.3 : 3.5; for (const dz of [-5, 5]) { G.add(box(0.26, y - PLAT, 0.26), at(cx, PLAT, dz), big ? 0x6d8a88 : 0x8a9a92); for (const sd of [-1, 1]) G.add(box(w * 0.42, 0.16, 0.18), at(cx + sd * w * 0.2, y - 0.62, dz).multiply(M(0, 0, 0, 0, 0, sd * 0.22)), 0x6d8a88); } for (const sd of [-1, 1]) { G.add(box(w * 0.52, 0.12, seg + 0.02), at(cx + sd * w * 0.25, y, 0).multiply(M(0, 0, 0, 0, 0, sd * 0.09)), 0xdadcd6); G.add(box(0.14, 0.34, seg), at(cx + sd * w * 0.505, y - 0.02), 0x3f7a74); G.add(box(0.16, 0.06, seg - 4), at(cx + sd * w * 0.26, y - 0.3), 0xfff0d2, { g: 2.42 }); } L.glow(cx, y - 0.5, s, 3.2, 0xffd9a0); }
    if (big ? q % 40 === 0 : Math.abs(q + seg / 2) < 30) { G.add(box(0.5, 0.08, 2.2), at(cx, PLAT + 0.42, 1.6), 0x9a7450); G.add(box(0.06, 0.5, 2.2), at(cx, PLAT + 0.55, 1.6), 0x9a7450); for (const dz of [0.7, 2.5]) G.add(box(0.46, 0.42, 0.08), at(cx, PLAT, dz), 0x4a5254); G.add(cyl(0.22, 0.26, 0.8, 10), at(cx, PLAT, -2.2), 0x5a7a74); }
  }
  const N = big ? [-70, -25, 20, 65] : [-32, 26]; for (const q of N) { const s = p.s + q, G = L.geo(s); for (const sd of [-1, 1]) { G.plate(SIGN.get(p.n), TX.sign, 3.4, 0.85, L.at(s, cx + sd * 0.09, PLAT + 1.75, sd * HI)); } G.add(box(0.16, 0.95, 3.5), L.at(s, cx, PLAT + 1.7 - 0.42), 0x3a4a4a); for (const d of [-1.5, 1.5]) G.add(box(0.1, 1.4, 0.1), L.at(s + d, cx, PLAT), 0x6d7a7a); }
  if (big) for (const q of [-48, 44]) { const s = p.s + q, G = L.geo(s); for (const sd of [-1, 1]) G.plate(SIGN.get('나가는 곳'), TX.sign, 2, 1, L.at(s, cx, 2.6, sd > 0 ? 0 : Math.PI).multiply(M(0, 0, 0.06))); G.add(box(2.1, 1.05, 0.1), L.at(s, cx, 2.6 - 0.52), 0x2a3234); // 계단 지붕
    G.add(box(3.2, 2.3, 7), L.at(s + 8, cx, PLAT), 0x9fb4b2); G.add(box(3.4, 0.2, 7.4), L.at(s + 8, cx, PLAT + 2.3), 0x6d8a88); G.add(box(2.4, 1.9, 0.1), L.at(s + 4.45, cx, PLAT), 0x2b3436); }
  if (big) for (const q of [-12, 86]) { const s = p.s + q, G = L.geo(s); G.hull(3.6, 2.35, 2, cx, PLAT, -(s - Math.floor(s / 200) * 200), TX.shop, 14.4, 9.4, 0xffffff, { ry: HI, u0: Math.floor(r() * 4) * 0.25 + 0.0 }); G.add(box(2.5, 0.16, 4.1), L.at(s, cx, PLAT + 2.35), 0x3f7a74); G.add(box(0.5, 1.7, 0.9), L.at(s + 2.6, cx, PLAT), 0xb8453a); for (const sd of [-1, 1]) G.add(box(0.02, 0.9, 0.7), L.at(s + 2.6, cx + sd * 0.26, PLAT + 0.65), 0xfff2dc, { g: 0.5 }); }
  for (let q = -half; q <= half; q += 5) for (const e of [x0, x1]) { const sd = e === x0 ? 1 : -1; if (face.includes(sd)) continue; L.put('fence', e + sd * 0.1, p.s + q, { y: PLAT }); }
  L.mark(cx, p.s, w / 2, half);
}
export function buildStations(L) {
  for (const p of STOPS) {
    platform(L, p, -9.8, -1.78, 130, 100, true, [-1, 1]); platform(L, p, TRACK2 + 1.78, TRACK2 + 9.8, 130, 100, true, [-1, 1]);
    // 선로 위로 걸친 역사와 육교
    if (p.s !== 0) { const s = p.s + 112, G = L.geo(s); G.hull(64, 6.5, 22, TRACK2 / 2, 6.6, -(s - Math.floor(s / 200) * 200), TX.office, 30, 40, 0xe2eaea, { top: 0xb8bcb8 }); G.add(box(66, 0.9, 24), L.at(s, TRACK2 / 2, 5.8), 0xc8ccc8); G.add(box(66, 1, 24), L.at(s, TRACK2 / 2, 13.1), 0x3f7a74); for (const x of [-28, -5.8, 10, 32]) for (const d of [-8, 8]) G.add(cyl(0.7, 0.7, 7.6, 12), L.at(s + d, x, BED), 0xb8b4aa); for (const d of [-1, 1]) G.plate(SIGN.get(p.n), TX.sign, 11, 2.75, L.at(s, -17, 9.8, d > 0 ? 0 : Math.PI).multiply(M(d > 0 ? 0 : 0, 0, 11.1))); }
    else for (const s of [178]) { const G = L.geo(s); G.add(box(60, 3.2, 5), L.at(s, TRACK2 / 2, 5), 0xc8d0ce); G.add(box(60.2, 1.5, 5.1), L.at(s, TRACK2 / 2, 5.9), 0x56686c, { g: 0.3 }); for (const x of [-28, -5.8, 10, 32]) G.add(box(0.8, 7, 3), L.at(s, x, BED), 0xb8b4aa); }
    for (const x of [-11.6, 20]) if (p.s === 0 || p.s === 13800 || x > 0) for (let i = 0; i < 6; i++) { // 옆 선로에 서 있는 열차
      const s = p.s - 70 + i * 20.8 + (x > 0 ? 30 : 0), G = L.geo(s), k = x > 0 ? 2 : 1; G.hull(20, 2.95, 2.9, x, -0.95, -(s - Math.floor(s / 200) * 200), TX.coach, 20, 11.8, 0xffffff, { ry: HI, side: -1, sideColor: 0xd8d4c8, v0: 0.75 - k * 0.25, top: 0xa4a9aa }); G.add(box(2.2, 0.5, 18), L.at(s, x, -1.45), 0x2a2c2d); G.add(box(1.5, 0.3, 8), L.at(s, x, 2), 0x8d9495); }
  }
  for (const p of HALTS) { platform(L, p, -5.9, -1.78, 90, 24, false, [-1]); platform(L, p, TRACK2 + 1.78, TRACK2 + 5.9, 90, 24, false, [1]); if (p.s > 2200) { const x = -16.5, G = L.geo(p.s), y = L.low(x, p.s, 4, 9)[0]; if (p.s < 11500) { L.mark(x, p.s, 5, 11); G.hull(20, 4.4 + BED - y + 0.4, 7.5, x, y, -(p.s - Math.floor(p.s / 200) * 200), TX.house, 12.8, 17.6, 0xffffff, { ry: HI, top: 0x3f7a74 }); G.add(box(21.4, 0.5, 9.4), L.at(p.s, x, 3.05, HI), 0x3f7a74); G.plate(SIGN.get(p.n), TX.sign, 6, 1.5, L.at(p.s, x + 4.75, 2.4 + 1.8, HI)); G.add(box(0.14, 1.6, 6.2), L.at(p.s, x + 4.66, 3.4), 0x2f5a56); } } }
}
