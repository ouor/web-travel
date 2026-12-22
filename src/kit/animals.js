import { V3, lerp, clamp } from '../lib/util.js';
import { Beast, Quadruped } from './beast.js';
import { CAT, DOG, dogCoat, FOX, foxCoat } from './species.js';
export { crows, magpies } from './birds.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), COATS = { fawn: dogCoat('.60,.34,.14', '.84,.76,.63'), white: dogCoat('.80,.66,.46', '.86,.80,.70') };
export const makeDog = (world, { coat = 'fawn' } = {}) => new Quadruped(world, { ...DOG, coat: COATS[coat] });

/** (x,z) 를 집으로 삼아 가까이 온 사람을 따라다니는 진돗개. 곁에 서면 앉고, 혼자면 집에 돌아가 엎드린다. range: 집에서 벗어나는 최대 거리, coat: fawn | white */
export function dog(world, { x, z, range = 24, coat = 'fawn', yaw = 0.6 }) {
  const D = makeDog(world, { coat }), G = D.G, K = 0.8, home = V3(x, 0, z), at = V3(x, 0, z), go = V3(); G.scale.setScalar(K); G.position.set(x, world.floorAt(x, z), z); G.rotation.y = yaw; D.lie = 1; let v = 0, still = 9, tread = 0, dist = 0, sleepy = 0;
  const ground = (lx, lz) => { const s = Math.sin(G.rotation.y), c = Math.cos(G.rotation.y); return clamp((world.floorAt(G.position.x + (lx * c + lz * s) * K, G.position.z + (lz * c - lx * s) * K, G.position.y + 0.3) - G.position.y) / K, -0.12, 0.12); };
  world.onUpdate(({ dt, time, player, live, trail }) => {
    const away = G.position.distanceTo(player.pos); D.detail(away); if (away > 110 || !dt) return;
    const near = live && away < 9 && Math.hypot(player.pos.x - x, player.pos.z - z) < range + 2, to = near ? player.pos : home; go.copy(to).sub(G.position).setY(0); const far = go.length(), stop = near ? (v > 0.05 ? 1.5 : 2.3) : v > 0.05 ? 0.15 : 0.6; let want = 0;
    if (far > stop && Math.max(D.sit, D.lie) < 0.35) { const turn = wrap(Math.atan2(go.x, go.z) - G.rotation.y); G.rotation.y += clamp(turn, -dt * 3.4, dt * 3.4); want = (near ? clamp((far - stop) * 1.6, 0.7, 3.4) : 1) * Math.max(0.12, Math.cos(turn)); }
    v = lerp(v, want, 1 - Math.exp(-dt * 5)); if (v < 0.03) v = 0; still = far > stop ? 0 : still + dt;
    if (v) { const s = Math.sin(G.rotation.y), c = Math.cos(G.rotation.y); at.set(G.position.x + s * v * dt, 0, G.position.z + c * v * dt); for (const b of world.near(at.x, at.z)) if (b.top > G.position.y + 0.25 && !(b.bottom > G.position.y + 0.6)) b.push(at, 0.24); if (Math.hypot(at.x - x, at.z - z) < range || !near) { dist += Math.hypot(at.x - G.position.x, at.z - G.position.z); G.position.x = at.x; G.position.z = at.z; }
      if (dist > 0.17) { dist = 0; tread ^= 1; const o = tread ? 0.06 : -0.06; if (world.surfaceAt(at.x, at.z, G.position.y) === 'snow') trail.add(at.x + c * o, at.z - s * o, G.rotation.y, 0.7, 0.34); } }
    G.position.y = lerp(G.position.y, world.floorAt(G.position.x, G.position.z, G.position.y + 0.5), 1 - Math.exp(-dt * 12));
    const e = 1 - Math.exp(-dt * 3.2), rest = near ? 0 : still > 2.5 ? 1 : 0; D.lie = lerp(D.lie, rest, e); D.sit = lerp(D.sit, near && still > 1.4 ? 1 : 0, e); if (D.lie + D.sit < 0.004) D.lie = D.sit = 0;
    sleepy = lerp(sleepy, rest && still > 9 ? 1 : 0, dt * 0.8); D.sleep = sleepy > 0.9 ? 1 : sleepy * 0.6; D.wag = lerp(D.wag, near ? (still ? 0.42 : 0.26) : 0.05, dt * 4); D.wagRate = 11;
    const h = player.height ?? 1.2; go.copy(player.pos).sub(G.position); const face = near ? clamp(wrap(Math.atan2(go.x, go.z) - G.rotation.y), -1.1, 1.1) : Math.sin(time * 0.31) * 0.5 * (1 - sleepy), k = 1 - Math.exp(-dt * 6); D.look.y = lerp(D.look.y, face, k); D.look.x = lerp(D.look.x, near ? -clamp((h * 0.85 - 0.5) / Math.max(1, away), 0, 0.5) : sleepy * 0.55, k); D.look.z = lerp(D.look.z, near && still > 3 ? Math.sin(time * 0.5) * 0.22 : 0, k);
    if (away < 60) D.pose(dt, v / K, away < 25 ? ground : undefined);
  });
  return D;
}

export const makeCat = (world) => { const C = new Beast(world, CAT); C.look = V3(); C.time = 0; C.pose = (dt) => {
  const t = (C.time += dt), flick = (s) => Math.max(0, Math.sin(t * 0.71 + s * 1.9) - 0.97) * 34 * Math.sin(t * 38); C.rot('neck', C.look.x * 0.4, C.look.y * 0.4); C.rot('head', C.look.x * 0.6, C.look.y * 0.6, C.look.z); C.rot('earL', 0, Math.sin(t * 0.43) * 0.22 + flick(1) * 0.2); C.rot('earR', 0, -Math.sin(t * 0.36 + 2) * 0.22 + flick(-1) * 0.2);
  const tip = Math.max(0, Math.sin(t * 0.4) - 0.3) * Math.sin(t * 2.1); C.rot('tail2', 0, 0.05 * tip); C.rot('tail3', -0.12 * Math.abs(tip), 0.34 * tip); C.u.uBreath.value = (0.5 + 0.5 * Math.sin(t * 1.9)) * CAT.breath; C.solve(); }; return C; };
/** 발을 접고 웅크린 삼색고양이. 다가가면 쳐다보다가, 아주 가까우면 눈을 가늘게 감고 가르랑거린다 */
export function cat(world, at, yaw, scale = 1.12) {
  const C = makeCat(world), G = C.G; G.position.copy(at); G.rotation.y = yaw; G.scale.setScalar(scale); world.addCyl(at.x, at.z, 0.16, at.y + 0.26); let purr = 0, doze = 0;
  world.onUpdate(({ dt, time, player, live, sound }) => {
    const dx = player.pos.x - at.x, dz = player.pos.z - at.z, d = Math.hypot(dx, dz); C.detail(d); if (d > 60 || !dt) return; const near = live && d < 7, k = 1 - Math.exp(-dt * 4);
    C.look.y = lerp(C.look.y, near ? clamp(wrap(Math.atan2(dx, dz) - yaw), -1.05, 1.05) : Math.sin(time * 0.19) * 0.5, k); C.look.x = lerp(C.look.x, near ? -clamp((player.pos.y + 0.95 - at.y - 0.22) / Math.max(1.2, d), -0.2, 0.42) : 0.08, k); C.look.z = lerp(C.look.z, near && d < 2.5 ? Math.sin(time * 0.6) * 0.14 : 0, k);
    const blink = Math.sin(time * 0.8) * Math.sin(time * 0.29 + 1) > 0.965 ? 1 : 0; doze = lerp(doze, d < 1.5 ? 0.93 : near ? 0.12 : 0.62 + 0.3 * Math.sin(time * 0.13), 1 - Math.exp(-dt * 2.2)); C.shut.value = Math.max(doze, blink);
    if ((purr -= dt) < 0 && live && d < 1.7) { purr = 1.5; for (let i = 0; i < 34; i++) sound.burst(210 + (i % 17) * 5, 0.022, 0.028 * Math.sin(Math.PI * ((i % 17) + 0.5) / 17), 1.2, i * 0.042); }
    C.pose(dt);
  });
  return C;
}

/** 흰 여우. 움직임은 맵이 정한다. scale 은 크기, glow 는 this.u.uGlow */
export const fox = (world) => { const F = new Quadruped(world, { ...FOX, coat: foxCoat, seed: 3 }); F.G.scale.setScalar(0.82); return F; };
