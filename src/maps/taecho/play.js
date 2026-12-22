import { U } from '../../lib/materials.js';
import { clamp, ss } from '../../lib/util.js';
import { BASINS, BOUND, GEYSER, MUD, POOLS, TERRACES, VENTS, grad, height, matK, poolD, poolQ, shore, terraceK, waterY } from './layout.js';

const STEEP = 1.05, WADE = 0.5;
const basin = (x, z) => BASINS.find((b) => Math.abs(x - b.x) < b.R && Math.abs(z - b.z) < b.R && poolQ(b, x, z) < 1);

/** 발밑 재질 */
export function surface(x, z, y) {
  if (waterY(x, z) > y + 0.03) return 'water'; if (terraceK(x, z) > 0.3 && y > height(x, z) + 0.1) return basin(x, z) ? 'water' : 'hard';
  const m = matK(x, z); return m > 0.45 ? 'grass' : m < 0.2 && poolD(x, z) > 2.5 && Math.hypot(...grad(x, z)) < 0.35 ? 'dirt' : 'hard';
}

/**
 * 가파른 바위벽은 기어오르지 못하고, 물은 허벅지 깊이까지만 들어간다.
 * 멈춰 세우지 않고 막힌 방향의 움직임만 빼므로 벽과 물가를 따라 미끄러지듯 걷는다. 날고 있을 때는 쉰다
 */
export function buildPlay(world, uni, hide) {
  const last = { x: 1e9, z: 1e9 }; let who = null;
  const wall = { top: -1e9, bottom: -1e9, thin: true, inside: () => false, push(p) {
    if (!who) return; if (Math.hypot(p.x - last.x, p.z - last.z) > 0.6) { const near = Math.hypot(p.x - who.pos.x, p.z - who.pos.z) < 0.6; last.x = near ? who.pos.x : p.x; last.z = near ? who.pos.z : p.z; }
    const y = height(p.x, p.z), on = who.pos.y > y + 0.4; // 바위나 석회 턱 위에 서 있을 때는 발밑 비탈을 보지 않는다
    const [gx, gz] = grad(p.x, p.z, 0.5), s = Math.hypot(gx, gz) || 1e-6, deep = waterY(p.x, p.z) - y > WADE, dir = deep ? -1 : 1; if (deep || (s > STEEP && !on)) { const ux = (gx / s) * dir, uz = (gz / s) * dir, k = (p.x - last.x) * ux + (p.z - last.z) * uz; if (k > 0) { p.x -= ux * k; p.z -= uz * k; } }
    last.x = p.x; last.z = p.z; if (who.grounded) who.pos.y = Math.max(who.pos.y, height(p.x, p.z) - 0.07); // 가파른 곳을 뛰어도 발이 묻히지 않는다
  } };
  world.register(wall, BOUND.x, BOUND.z, Math.max(BOUND.rx, BOUND.rz) + 4);
  world.floors.push((x, z) => { const w = waterY(x, z); return w > -100 ? w - 0.62 : -1e9; }); // 하늘에서 깊은 물에 내려도 잠기지 않는다
  let wet = 0, pop = 0, sea = 0; const near = (list, p) => { let b = 1e9, o = null; for (const v of list) { const d = Math.hypot(v[0] - p.x, v[1] - p.z); if (d < b) { b = d; o = v; } } return [b, o]; };
  world.onUpdate(({ dt, player, live, sound }) => {
    who = player; hide.me = player.root; wall.top = player.flying ? -1e9 : 1e9; const p = player.pos, w = waterY(p.x, p.z), inW = live && w > p.y + 0.03 && p.y > w - 1; wet += ((inW ? 0.25 + Math.min(1, player.speed || 0) * 0.75 : 0) - wet) * (1 - Math.exp(-5 * dt)); uni.uPl.value.set(p.x, p.z, wet, U.uTime.value);
    pop -= dt; if (pop < 0) { // 가까운 온천의 거품, 진흙의 둔탁한 퍽 소리
      const dm = poolD(p.x, p.z, MUD), dp = poolD(p.x, p.z, POOLS), mud = dm < dp && dm < 12, d = Math.max(0, mud ? dm : dp), k = clamp(1 - d / 13) ** 2; pop = 0.05 + Math.random() * (mud ? 0.35 : 0.22); if (k > 0.01) { const f = mud ? 90 + Math.random() * 90 : 230 + Math.random() * 420; sound.tone(f, mud ? 0.12 : 0.05 + Math.random() * 0.05, (mud ? 0.05 : 0.02) * k, { slide: f * (mud ? 0.55 : 1.9) }); if (mud) sound.burst(420, 0.05, 0.05 * k, 1.5); }
    }
    sea -= dt; if (sea < 0) { sea = 3.6 + Math.random() * 3; const d = p.z - shore(p.x), k = clamp(1 - Math.max(0, d) / 40) ** 2; if (k > 0.01) { sound.burst(520, 2.4, 0.11 * k, 0.5); sound.burst(1900, 1.7, 0.035 * k, 0.5, 0.7); } } // 잔물결이 밀려오는 소리
  });
  world.waters.push((p) => { let d = 1e9; for (const t of TERRACES) { const a = t.x + t.dx * t.n * t.run * 0.35, b = t.z + t.dz * t.n * t.run * 0.35; d = Math.min(d, Math.max(0, Math.hypot(p.x - a, p.z - b) - t.w) + 2 + Math.max(0, p.y - t.y - 12)); } return d; }); // 석회 계단을 타고 흐르는 물
  world.noise({ type: 'bandpass', f: 420, q: 0.5, gain: (p, t) => 0.07 * clamp(1 - Math.max(0, p.z - shore(p.x)) / 60) ** 2 * (0.7 + 0.3 * Math.sin(t * 0.9)) });
  world.noise({ type: 'lowpass', f: 300, q: 1.6, gain: (p, t) => 0.075 * clamp(1 - Math.max(0, poolD(p.x, p.z)) / 11) ** 2 * (0.75 + 0.25 * Math.sin(t * 3.1) * Math.sin(t * 1.7)) });
  world.noise({ type: 'highpass', f: 2600, q: 0.5, gain: (p, t) => { const [d, v] = near(VENTS, p); return 0.05 * v[2] * clamp(1 - d / 17) ** 2 * (0.8 + 0.2 * Math.sin(t * 2.3)); } });
  world.noise({ type: 'lowpass', f: 58, q: 0.8, gain: (p, t) => 0.1 * (0.45 + 0.55 * ss(-0.2, 1, Math.sin(t * 0.13) * Math.sin(t * 0.047 + 1))) * (0.6 + uni.uVo.value.x * 0.6) }); // 먼 화산의 낮은 울림
}

export const places = [
  { n: '하늘빛 온천', x: POOLS[0].x, z: POOLS[0].z, r: 17 }, { n: '큰 석회 계단', x: 13, z: -20, r: 11 }, { n: '왼편 석회 계단', x: -13, z: -46, r: 10 }, { n: '무지개 온천', x: POOLS[4].x, z: POOLS[4].z, r: 9 },
  { n: '간헐천', x: GEYSER.x, z: GEYSER.z, r: 9 }, { n: '끓는 진흙', x: MUD[0].x, z: MUD[0].z, r: 9 }, { n: '스트로마톨라이트 바닷가', x: 21, z: -150, r: 18 }, { n: '전망 언덕', x: 1.6, z: 27, r: 7 },
];
