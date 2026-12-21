import { alongPath, fbm, lerp, noise, polyDist, ss } from '../lib/util.js';

/**
 * 지형 높이 함수 (x,z) => y 를 조립한다. 순서: base → 길·집터 고르기 → layers → 잔굴곡 → cuts
 *   base(x,z)        큰 지형(언덕·산)
 *   roads, pads      평평해질 길과 터. pad = {x, z, hx, hz 반폭, f 비탈 폭}
 *   layers           (s, x, z) => void. s.y 와 s.flat(0~1, 잔굴곡을 줄이는 정도)을 고친다
 *   cuts             (y, x, z) => y. 개울·호수처럼 마지막에 파내는 것
 */
export function composeHeight({ base, roads = [], pads = [], layers = [], cuts = [], rough = 1.5 }) {
  const levels = pads.map((p) => ({ ...p, y: p.y ?? base(p.x, p.z) }));
  return (x, z) => {
    let d = 1e9; for (const r of roads) d = Math.min(d, polyDist(r.pts, x, z) - r.w); const s = { y: base(x, z), flat: 1 - ss(0, 3.5, d) };
    for (const p of levels) { const q = Math.hypot(Math.max(0, Math.abs(x - p.x) - p.hx), Math.max(0, Math.abs(z - p.z) - p.hz)); if (q < p.f) { const k = 1 - ss(0, p.f, q); s.y = lerp(s.y, p.y, k); s.flat = Math.max(s.flat, k); } }
    for (const f of layers) f(s, x, z);
    let y = s.y + (1 - s.flat) * (fbm(x * 0.09, z * 0.09, 3) - 0.5) * rough + (0.3 + 0.7 * (1 - s.flat)) * (noise(x * 0.55, z * 0.55) - 0.5) * 0.16;
    for (const f of cuts) y = f(y, x, z); return y;
  };
}
/** buildHouse 목록에서 집터를 만든다 */
export const housePads = (houses) => houses.map((h) => { const swap = Math.abs(h.rot) > 1; return { x: h.x, z: h.z, hx: swap ? h.yd : h.yw, hz: swap ? h.yw : h.yd, f: 4.5 }; });
/** 논두렁으로 나뉜 다랑논 [{x0,x1,z0,z1,y}] */
export const terraces = (cells) => (s, x, z) => { for (const c of cells) { const e = Math.min(x - c.x0, c.x1 - x, z - c.z0, c.z1 - z), bank = 0.28 + Math.max(0, c.y); if (e > -2) { const k = ss(-2, 0, e); s.y = lerp(s.y, e < 0 ? bank : lerp(bank, c.y, ss(0.35, 1.1, e)), k); s.flat = Math.max(s.flat, k * 0.85); } } };
/** 개울 바닥 */
export const streamCut = (path, bed = -1.55) => (y, x, z) => { const d = polyDist(path, x, z), out = 5.2 + Math.max(0, y) * 1.3; return d < out ? lerp(y, bed, 1 - ss(1.7 + noise(x * 0.4, z * 0.4) * 0.9, out, d)) : y; };
/** 호수 바닥. 얼음판(frozenLake)과 같은 중심·반지름을 넣는다 */
export const lakeCut = ({ x: cx, z: cz, rx, rz, y: level }) => (y, x, z) => { const q = Math.hypot((x - cx) / rx, (z - cz) / rz) + (noise(x * 0.12, z * 0.12) - 0.5) * 0.06; return q < 1.1 ? lerp(y, level - 1, 1 - ss(0.86, 1.06, q)) : y; };

/** 길을 따라 먼저 다녀간 사람들의 발자국 */
export function roadFootprints(world, limit = 100) {
  const { r } = world;
  world.roads.forEach((R, i) => { for (let k = 0; k < (R.main ? 5 : 2); k++) { const off = r.range(-1.5, 1.5) * (R.main ? 1 : 0.6), back = r() < 0.5 ? Math.PI : 0; alongPath(R.pts, 0.6, r()).forEach((p, j) => { if (Math.abs(p.z) > limit) return; const o = off + (j % 2 ? 0.1 : -0.1) + Math.sin(j * 0.13 + i) * 0.3; world.footprints.push([p.x - p.dz * o, p.z + p.dx * o, Math.atan2(p.dx, p.dz) + back + r.range(-0.12, 0.12), r.range(0.35, 0.75), r.range(0.9, 1.15)]); }); } });
}
/** 대문에서 마루까지 이어지는 발자국 */
export function houseFootprints(world, houses) {
  for (const h of houses) for (let j = 0; j < 26; j++) { const t = j / 26, c = Math.cos(h.rot), s = Math.sin(h.rot), lx = h.gx * t + (j % 2 ? 0.1 : -0.1) + Math.sin(j * 0.3 + h.seed) * 0.4, lz = lerp(-0.6, h.yd + 1.5, t); world.footprints.push([h.x + lx * c + lz * s, h.z - lx * s + lz * c, h.rot + (h.seed % 2 ? Math.PI : 0), 0.7, 1]); }
}
/** makeTerrain 의 patches 용: 집 마당의 밟힌 눈 */
export const yardPatches = (blob, r, houses) => { for (const h of houses) for (let i = 0; i < 12; i++) blob(h.x + r.range(-0.5, 0.5) * h.yw, h.z + r.range(-0.4, 0.6) * h.yd, r.range(1.2, 3), '60,12,0'); };
/** (x,z) 가 어느 집 마당에서 pad 미터 안이면 true */
export const inYard = (houses, x, z, pad = 0) => houses.some((h) => Math.abs(x - h.x) < 9.5 + pad && Math.abs(z - h.z) < 9.5 + pad);
