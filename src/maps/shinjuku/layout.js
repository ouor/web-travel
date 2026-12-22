// 신주쿠역의 뼈대. 여기 있는 수치 하나로 형상·바닥·충돌·사람 길·빛 지도가 모두 맞춰진다.
// x 동쪽, z 남쪽. 지상 광장 → 지하 통로 → 대합실 → 개찰구 → 환승 콩코스 → 승강장 순으로 동쪽으로 이어진다.

export const Y = { street: 0, hall: -6, hallTop: -2.9, plat: -12, platTop: -8.3, bed: -13.15 };
export const R = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 });
export const inR = (r, x, z, p = 0) => x > r.x0 - p && x < r.x1 + p && z > r.z0 - p && z < r.z1 + p;

export const PLAZA = R(-136, -94, -14, 14), PASSAGE = R(-94, -70, -4, 4), HALL = R(-70, -28, -15, 15), PAID = R(-28, 40, -13, 13), PLATFORM = R(-50, 50, -5, 5);
export const WEST = R(-36, -31, -23, -15), EAST = R(40, 52, -3, 3); // 다른 출구로 이어지는 통로
export const SHOPS = { bakery: R(-69, -61, -19.5, -15), mart: R(-60, -50, -19.8, -15), soba: R(-48.6, -40.6, -19, -15), flower: R(-59, -53, 15, 18.6), ekiben: R(-4, 6, 13, 17) };
export const OFFICE = R(-33, -28, 9.6, 15);
export const HALL_ROOMS = [PASSAGE, HALL, PAID, WEST, EAST, SHOPS.bakery, SHOPS.mart, SHOPS.soba, SHOPS.flower, SHOPS.ekiben];

/**
 * 계단과 에스컬레이터 한 벌. x: 위쪽 끝, dir: 내려가는 방향(±1), stair: 계단 폭,
 * esc: 에스컬레이터 중심 z 와 움직이는 방향(1 내려감, -1 올라감)
 */
export const RUN = 12, DROP = 6;
export const FLIGHTS = [
  { x: -106, dir: 1, top: Y.street, hole: R(-106, -94, -3.9, 3.9), stair: [-3.7, 0.7], esc: [{ z: 1.45, go: 1 }, { z: 2.95, go: -1 }] },
  { x: -20, dir: 1, top: Y.hall, hole: R(-20, -8, -2.7, 2.7), stair: [-2.55, -0.45], esc: [{ z: 0.3, go: 1 }, { z: 1.8, go: -1 }] },
  { x: 24, dir: -1, top: Y.hall, hole: R(12, 24, -2.7, 2.7), stair: [-2.55, -0.45], esc: [{ z: 0.3, go: -1 }, { z: 1.8, go: 1 }] },
];
/** 위에서 u 미터 들어간 곳까지 내려온 높이 */
export const stairDrop = (u) => (u <= 0 ? 0 : u < 5.4 ? u / 1.8 : u < 6.6 ? 3 : u < RUN ? 3 + (u - 6.6) / 1.8 : DROP);
export const escDrop = (u) => (u < 0.9 ? 0 : u > 11.1 ? DROP : ((u - 0.9) / 10.2) * DROP);
/** 실제 디딤판 높이. 경사면과 섞어 쓰면 발이 디딤판에 거의 맞으면서도 몸은 부드럽게 움직인다 */
const treadDrop = (u) => { const f = (v) => Math.min(18, Math.floor(v / 0.3) + 1) / 6; return u <= 0 ? 0 : u < 5.4 ? f(u) : u < 6.6 ? 3 : u < RUN ? 3 + f(u - 6.6) : DROP; };
export function flightY(f, x, z) {
  const u = (x - f.x) * f.dir; if (u < 0 || u > RUN || z < f.hole.z0 || z > f.hole.z1) return -1e9;
  return f.top - (z < f.stair[1] ? stairDrop(u) * 0.5 + treadDrop(u) * 0.5 : escDrop(u));
}

/** r 에서 구멍들을 뺀 나머지를 사각형 여러 개로 나눈다 */
export function minus(r, holes) {
  let out = [r];
  for (const h of holes) out = out.flatMap((a) => {
    if (h.x0 >= a.x1 || h.x1 <= a.x0 || h.z0 >= a.z1 || h.z1 <= a.z0) return [a];
    const x0 = Math.max(a.x0, h.x0), x1 = Math.min(a.x1, h.x1), z0 = Math.max(a.z0, h.z0), z1 = Math.min(a.z1, h.z1);
    return [R(a.x0, x0, a.z0, a.z1), R(x1, a.x1, a.z0, a.z1), R(x0, x1, a.z0, z0), R(x0, x1, z1, a.z1)].filter((b) => b.x1 - b.x0 > 1e-3 && b.z1 - b.z0 > 1e-3);
  });
  return out;
}
export const holesIn = (r) => FLIGHTS.map((f) => f.hole).filter((h) => h.x0 < r.x1 && h.x1 > r.x0 && h.z0 < r.z1 && h.z1 > r.z0);

export const COLS = {
  hall: [-64, -56, -48, -40].flatMap((x) => [[x, -5.4], [x, 5.4]]), // 둥근 타일 기둥
  paid: [-24, -14, -4, 6, 16, 26, 36].flatMap((x) => [[x, -6.4], [x, 6.4]]), // 네모 기둥
  plat: [-46, -40, -34, -28, -2, 4, 30, 36, 42, 47].flatMap((x) => [[x, -1.9], [x, 1.9]]),
};
export const GATE = { x: -28, len: 1.7, pitch: 0.98, n: 12, z0: -5.88 }; // 개찰구 통로 12개. i 번째 통로의 중심 z
export const gateZ = (i) => GATE.z0 + (i + 0.5) * GATE.pitch;

// ── 전동차. 다섯 칸, 칸마다 문 네 개
export const CAR = { pitch: 19.8, n: 5, half: 9.72, doors: [-7.35, -2.45, 2.45, 7.35], doorW: 0.66, w: 1.4, z: 6.52, h: 2.62 };
export const carX = (i) => (i - (CAR.n - 1) / 2) * CAR.pitch;
export const DOORS = Array.from({ length: CAR.n }, (_, i) => CAR.doors.map((d) => carX(i) + d)).flat();

/** 충돌 등록. 긴 벽은 잘라서 넣어야 칸 하나에 몰리지 않는다 */
export function solids(world) {
  const split = (fn) => (x0, x1, z0, z1, y0, y1) => { const nx = Math.ceil((x1 - x0) / 14), nz = Math.ceil((z1 - z0) / 14), w = (x1 - x0) / nx, d = (z1 - z0) / nz; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) fn(x0 + (i + 0.5) * w, z0 + (j + 0.5) * d, w / 2, d / 2, y0, y1); };
  return {
    block: split((x, z, hx, hz, y0, y1) => world.addBox(x, z, hx, hz, 0, y1, y0)),
    cam: split((x, z, hx, hz, y0, y1) => world.camBox(x, 0, z, hx, hz, 0, y0, y1)),
    /** world.addCyl 은 아래층까지 막으므로 바닥 높이가 있는 원기둥을 따로 만든다 */
    pole(x, z, r, y0, y1, thin = r < 0.3) { world.register({ top: y1, bottom: y0, thin, inside: (a, b, p) => Math.hypot(a - x, b - z) < r + p, push(q, k) { const dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz) || 1e-4; if (d < r + k) { q.x = x + (dx / d) * (r + k); q.z = z + (dz / d) * (r + k); } } }, x, z, r + 0.4); },
    /** 보이지 않는 막이. 사람만 막고 카메라는 지나간다. 날아서 넘어가지 못할 만큼 높게 쓴다 */
    veil: split((x, z, hx, hz, y0, y1) => world.register({ top: y1, bottom: y0, thin: true, inside: (a, b, p) => Math.abs(a - x) < hx + p && Math.abs(b - z) < hz + p, push(q, k) { const dx = q.x - x, dz = q.z - z, ox = hx + k - Math.abs(dx), oz = hz + k - Math.abs(dz); if (ox <= 0 || oz <= 0) return; if (ox < oz) q.x = x + Math.sign(dx || 1) * (hx + k); else q.z = z + Math.sign(dz || 1) * (hz + k); } }, x, z, Math.hypot(hx, hz) + 0.4)),
    /** 켜고 끌 수 있는 상자(문·전동차). on() 이 거짓이면 없는 것과 같다 */
    gate(x0, x1, z0, z1, y0, y1, on, cam = false) {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2;
      world.register({
        get top() { return on() ? y1 : -1e9; }, get bottom() { return on() ? y0 : 1e9; }, inside: (x, z, p) => Math.abs(x - cx) < hx + p && Math.abs(z - cz) < hz + p,
        push(q, k) { const lx = q.x - cx, lz = q.z - cz, ox = hx + k - Math.abs(lx), oz = hz + k - Math.abs(lz); if (ox <= 0 || oz <= 0) return; if (ox < oz) q.x = cx + Math.sign(lx || 1) * (hx + k); else q.z = cz + Math.sign(lz || 1) * (hz + k); },
      }, cx, cz, Math.hypot(hx, hz) + 0.4, cam ? world.camCells : world.cells);
    },
  };
}

/** 바닥·천장·벽의 충돌과 층마다의 바닥 함수 */
export function buildSolids(world) {
  const S = solids(world), T = 0.3;
  world.floors.push((x, z) => (inR(PLAZA, x, z) && !inR(FLIGHTS[0].hole, x, z) ? Y.street : -1e9));
  world.floors.push((x, z) => (HALL_ROOMS.some((r) => inR(r, x, z, 0.02)) && !inR(FLIGHTS[1].hole, x, z) && !inR(FLIGHTS[2].hole, x, z) ? Y.hall : -1e9));
  world.floors.push((x, z) => (inR(PLATFORM, x, z, 0.12) ? Y.plat : -1e9));
  for (const f of FLIGHTS) world.floors.push((x, z) => flightY(f, x, z));

  // 층 사이의 판: 카메라가 뚫고 나가지 않게 한다
  const all = R(-94, 54, -24, 24);
  for (const r of minus(all, holesIn(PAID))) S.cam(r.x0, r.x1, r.z0, r.z1, Y.platTop, Y.hall + 0.02);
  S.cam(-94, 54, -24, 24, Y.hallTop, Y.street + 0.02); for (const r of minus(R(-140, -94, -20, 20), [FLIGHTS[0].hole])) S.cam(r.x0, r.x1, r.z0, r.z1, -7, 0.02);

  // 방마다 둘레벽. 다른 방과 맞닿은 부분은 비운다
  const ring = (r, y0, y1, open = []) => {
    const cut = (a, b, list) => { let s = [[a, b]]; for (const [c, d] of list) s = s.flatMap(([p, q]) => (d <= p || c >= q ? [[p, q]] : [[p, Math.max(p, c)], [Math.min(q, d), q]].filter(([m, n]) => n - m > 0.01))); return s; };
    const at = (side) => open.filter((o) => o[0] === side).map((o) => [o[1], o[2]]);
    for (const [a, b] of cut(r.z0 - T, r.z1 + T, at('w'))) S.block(r.x0 - T, r.x0, a, b, y0, y1); for (const [a, b] of cut(r.z0 - T, r.z1 + T, at('e'))) S.block(r.x1, r.x1 + T, a, b, y0, y1);
    for (const [a, b] of cut(r.x0, r.x1, at('n'))) S.block(a, b, r.z0 - T, r.z0, y0, y1); for (const [a, b] of cut(r.x0, r.x1, at('s'))) S.block(a, b, r.z1, r.z1 + T, y0, y1);
  };
  const h0 = Y.hall - 0.5, h1 = Y.hallTop, door = (s, r) => [s, r.x0, r.x1];
  ring(PASSAGE, h0, h1, [['w', -4, 4], ['e', -4, 4]]);
  ring(HALL, h0, h1, [['w', -4, 4], ['e', -13, 9.6], door('n', SHOPS.bakery), door('n', SHOPS.mart), door('n', SHOPS.soba), door('n', WEST), door('s', SHOPS.flower)]);
  ring(PAID, h0, h1, [['w', -13, 9.6], ['e', -3, 3], door('s', SHOPS.ekiben)]); ring(WEST, h0, h1, [door('s', WEST)]); ring(EAST, h0, h1, [['w', -3, 3]]);
  for (const k of ['bakery', 'mart', 'soba']) ring(SHOPS[k], h0, h1, [door('s', SHOPS[k])]); for (const k of ['flower', 'ekiben']) ring(SHOPS[k], h0, h1, [door('n', SHOPS[k])]);
  S.block(OFFICE.x0, OFFICE.x1, OFFICE.z0, OFFICE.z1, h0, h1);
  // 지상 광장 둘레와 승강장 끝
  S.block(-136.6, -136, -15, 15, -1, 12); S.block(-136, -94, -14.6, -14, -1, 1.5); S.veil(-136, -94, -14.6, -14, 1.5, 12); S.block(-136, -94, 14, 14.6, -1, 12); S.block(-94, -93.4, -15, 15, -1, 12);
  for (const s of [-1, 1]) { S.block(s > 0 ? 49.7 : -50.3, s > 0 ? 50.3 : -49.7, -5, 5, Y.plat - 1.5, Y.platTop); S.cam(-50, 50, s > 0 ? 8.7 : -9.3, s > 0 ? 9.3 : -8.7, Y.bed, Y.platTop); }
  // 계단실: 난간벽은 위층 바닥보다 1.4m 높아서 뛰어넘을 수 없다
  for (const f of FLIGHTS) {
    const { hole: h, dir, top } = f, bot = top - DROP;
    for (const z of [h.z0, h.z1]) S.block(h.x0, h.x1, z - 0.08, z + 0.08, bot - 0.5, top + 1.4);
    const back = f.x; S.block(back - (dir > 0 ? 0 : 0.1), back + (dir > 0 ? 0.1 : 0), h.z0, h.z1, bot - 0.5, top - 0.02);
    const far = f.x + dir * RUN; S.block(far - 0.06, far + 0.06, h.z0, h.z1, top - 0.3, top + 1.4); // 구멍 맞은편 끝(위층에서만 막힌다)
    S.veil(Math.min(far, far + dir * 0.6), Math.max(far, far + dir * 0.6), h.z0 - 1, h.z1 + 1, (top === Y.street ? Y.hallTop : Y.platTop) + 0.15, top - 0.3); // 아래층 천장 위로 날아 들어가지 못하게
    const rails = [f.stair[1], (f.esc[0].z + f.esc[1].z) / 2, h.z1 - 0.12];
    rails.forEach((z, i) => { for (let u = -0.3; u < RUN + 0.3; u += 0.6) { const a = f.x + dir * u, b = a + dir * 0.6, y = top - escDrop(u + 0.3); S.block(Math.min(a, b), Math.max(a, b), z - (i ? 0.16 : 0.1), z + 0.16, y - 1, y + 1.35); } });
  }
  return S;
}
