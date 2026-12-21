import * as THREE from 'three';
import { V3, M, lerp, clamp, gridGeo, tube, box, sph, Batch } from '../lib/util.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** 마당의 하얀 진돗개 */
function dogMesh(world) {
  const { m } = world, G = new THREE.Group(), W = 0xf1e8d8, C = 0xe0c49a; const mk = (parent, list) => { const B = new Batch(); list.forEach(([mat, g, a, c]) => B.add(mat, g, a, c)); B.build(parent); };
  const curve = (ps, n) => new THREE.CatmullRomCurve3(ps.map((q) => V3(...q))).getPoints(n), rad = (rs, n) => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * (rs.length - 1), k = Math.min(rs.length - 2, Math.floor(t)); return lerp(rs[k], rs[k + 1], t - k); });
  mk(G, [[m.fur, tube(curve([[0, 0.44, -0.36], [0, 0.45, -0.3], [0, 0.44, -0.12], [0, 0.43, 0.08], [0, 0.46, 0.22], [0, 0.56, 0.3], [0, 0.66, 0.34]], 26), rad([0.01, 0.115, 0.13, 0.15, 0.155, 0.12, 0.09], 26), 18), M(), W], [m.fur, sph(0.1, 14, 10), M(0, 0.4, 0.27, 0, 0, 0, [1, 1.25, 0.8]), 0xffffff]]);
  const legs = [[-0.085, 0.19, 0], [0.085, 0.19, 0], [-0.085, -0.24, 1], [0.085, -0.24, 1]].map(([x, z, hind]) => { const g = new THREE.Group(); g.position.set(x, 0.4, z); mk(g, [[m.fur, tube(curve(hind ? [[0, 0.04, 0], [0, -0.12, 0.03], [0, -0.23, -0.05], [0, -0.38, -0.01]] : [[0, 0.03, 0], [0, -0.15, -0.01], [0, -0.26, 0], [0, -0.38, 0.01]], 12), rad(hind ? [0.095, 0.075, 0.036, 0.034] : [0.075, 0.052, 0.037, 0.035], 12), 12), M(), W], [m.fur, sph(0.045, 12, 8), M(0, -0.375, 0.025, 0, 0, 0, [1, 0.65, 1.4]), W]]); G.add(g); return g; });
  const head = new THREE.Group(); head.position.set(0, 0.66, 0.34); mk(head, [[m.fur, sph(0.12, 18, 14), M(0, 0, 0, 0, 0, 0, [1, 0.95, 1]), W], [m.fur, sph(0.065, 12, 10), M(0, -0.035, 0.12, 0, 0, 0, [0.9, 0.8, 1.4]), W], [m.paintIn, sph(0.022, 10, 8), M(0, -0.012, 0.21), 0x18120f], ...[-1, 1].flatMap((s) => [[m.paintIn, sph(0.016, 10, 8), M(s * 0.045, 0.022, 0.108), 0x18120f], [m.fur, new THREE.ConeGeometry(0.045, 0.11, 8), M(s * 0.072, 0.13, -0.01, -0.1, 0, -s * 0.18, [1, 1, 0.55]), C]])]); G.add(head);
  const tail = new THREE.Group(); tail.position.set(0, 0.52, -0.31); mk(tail, [[m.fur, tube(curve([[0, -0.03, 0.02], [0, 0.09, -0.08], [0, 0.21, -0.07], [0, 0.27, 0.02], [0, 0.22, 0.1], [0, 0.17, 0.1]], 22), rad([0.035, 0.05, 0.062, 0.062, 0.045, 0.008], 22), 14), M(), C]]); G.add(tail); G.scale.setScalar(0.74);
  world.scene.add(G); return { G, legs, head, tail };
}
/** (x,z) 를 집으로 삼아 가까이 온 사람을 따라다니는 개. range: 집에서 벗어나는 최대 거리 */
export function dog(world, { x, z, range = 24 }) {
  const { G, legs, head, tail } = dogMesh(world), home = V3(x, 0, z), H = world.height; G.position.set(x, H(x, z), z); let ph = 0, step = 0, pace = 0;
  world.onUpdate(({ dt, time, player, live, trail }) => {
    const d = player.pos.clone().sub(G.position).setY(0), near = d.length() < 9 && live, to = (near ? player.pos : home).clone().sub(G.position).setY(0), far = to.length(); let v = 0;
    if (far > (near ? 1.9 : 0.4)) {
      v = near ? Math.min(3.6, far) : 1.1; G.rotation.y += wrap(Math.atan2(to.x, to.z) - G.rotation.y) * Math.min(1, dt * 5);
      const s = Math.sin(G.rotation.y), c = Math.cos(G.rotation.y), p = V3(G.position.x + s * v * dt, 0, G.position.z + c * v * dt); for (const b of world.near(p.x, p.z)) if (b.top > G.position.y + 0.25) b.push(p, 0.22);
      if (Math.hypot(p.x - x, p.z - z) < range || !near) { G.position.x = p.x; G.position.z = p.z; }
      ph += v * dt * 5.4; const n = Math.floor(ph / 1.57); if (n !== step) { step = n; const o = n % 2 ? 0.08 : -0.08; trail.add(G.position.x + c * o, G.position.z - s * o, G.rotation.y, 0.7, 0.36); }
    }
    pace = lerp(pace, v, Math.min(1, dt * 8)); G.position.y = lerp(G.position.y, world.floorAt(G.position.x, G.position.z, G.position.y + 0.5), Math.min(1, dt * 12));
    const sw = Math.sin(ph) * Math.min(1, pace) * 0.55; legs.forEach((l, i) => (l.rotation.x = i === 0 || i === 3 ? sw : -sw)); tail.rotation.z = Math.sin(time * (near ? 15 : 4)) * (near ? 0.5 : 0.15);
    head.rotation.y = lerp(head.rotation.y, near ? clamp(wrap(Math.atan2(d.x, d.z) - G.rotation.y), -0.9, 0.9) : Math.sin(time * 0.5) * 0.4, Math.min(1, dt * 5)); head.rotation.x = lerp(head.rotation.x, near ? -0.3 : 0, Math.min(1, dt * 4));
  });
}

/** 까치. spots(Vector3[])에 앉아 있다가 다가가면 날아가고 한참 뒤 돌아온다 */
export function magpies(world, spots) {
  const { m, scene } = world;
  const birds = spots.map((p, i) => { const G = new THREE.Group(), body = new Batch(), k = 0x14161c; [[sph(1, 14, 10), M(0, 0.1, 0, 0.35, 0, 0, [0.075, 0.075, 0.125]), k], [sph(1, 12, 8), M(0, 0.075, 0.025, 0.35, 0, 0, [0.066, 0.06, 0.1]), 0xf0f2f4], [sph(0.052, 12, 9), M(0, 0.185, 0.1), k], [new THREE.ConeGeometry(0.014, 0.06, 6), M(0, 0.18, 0.17, Math.PI / 2), k], [box(0.045, 0.012, 0.27), M(0, 0.055, -0.21, 0.12), 0x1c3a5c]].forEach(([g, a, c]) => body.add(m.paintIn, g, a, c)); body.build(G); const wings = [-1, 1].map((s) => { const w = new THREE.Group(); w.position.set(s * 0.05, 0.13, 0); const b = new Batch(); b.add(m.cloth, gridGeo(4, 2, (u, v) => [s * u * 0.26, 0, (v - 0.5) * (0.17 - u * 0.09) - u * 0.05]), null, k); b.build(w); G.add(w); return w; }); G.position.copy(p); G.rotation.y = i * 1.9; scene.add(G); return { G, wings, home: p.clone(), state: 0, t: 0, vel: V3() }; });
  world.onUpdate(({ dt, time, player, live, sound }) => {
    for (const b of birds) {
      const D = b.G.position.distanceTo(player.pos);
      if (b.state === 0) {
        b.wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * 1.25)); if (Math.random() < dt * 0.4) b.G.rotation.y += (Math.random() - 0.5) * 1.6;
        if (live && (D < 4.5 || (D < 8 && player.speed > 3.5))) { b.state = 1; b.t = 0; b.vel.copy(b.G.position).sub(player.pos).setY(0).normalize().multiplyScalar(4.5).setY(3); sound.chirp(); }
        continue;
      }
      b.t += dt; if (b.t < 6) { b.vel.y = lerp(b.vel.y, 0.8, dt * 0.6); b.G.position.addScaledVector(b.vel, dt); }
      else if (b.t > 24 && b.home.distanceTo(player.pos) > 14) { const q = b.home.clone().sub(b.G.position), l = q.length(); b.vel.copy(q).multiplyScalar(6 / Math.max(l, 0.5)); b.G.position.addScaledVector(b.vel, dt); if (l < 0.25) { b.G.position.copy(b.home); b.state = 0; } }
      b.G.rotation.y = Math.atan2(b.vel.x, b.vel.z); const f = Math.sin(time * 26) * 0.85; b.wings[0].rotation.z = -f; b.wings[1].rotation.z = f;
    }
  });
}
