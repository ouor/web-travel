import * as THREE from 'three';
import { Batch, box, clamp, gridGeo, lerp, M, sph, tube, V3 } from '../../lib/util.js';
import { creekDist, height, rampY, stairX } from './layout.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), E = Math.PI / 2, rnd = Math.random;
const mesh = (parent, list) => { const B = new Batch(); list.forEach(([m, g, a, c]) => B.add(m, g, a, c)); B.build(parent); return parent; };
const curve = (ps, n = 12) => new THREE.CatmullRomCurve3(ps.map((p) => V3(...p))).getPoints(n), taper = (rs, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * (rs.length - 1), k = Math.min(rs.length - 2, Math.floor(t)); return lerp(rs[k], rs[k + 1], t - k); });

/** 까마귀. 다가가면 울며 날아올랐다가 한참 뒤에 돌아온다 */
export function crows(world, L, spots) {
  const K = 0x15161b, birds = spots.map((p, i) => {
    const G = new THREE.Group(); mesh(G, [[L.paint, sph(1, 14, 10), M(0, 0.17, 0, 0.45, 0, 0, [0.085, 0.085, 0.19]), K], [L.paint, sph(0.065, 12, 9), M(0, 0.29, 0.14), K], [L.paint, new THREE.ConeGeometry(0.02, 0.1, 7), M(0, 0.28, 0.23, E + 0.1), 0x0c0c0e], [L.paint, box(0.08, 0.012, 0.2), M(0, 0.1, -0.23, 0.35), K], ...[-1, 1].map((s) => [L.paint, tube([V3(s * 0.03, 0.1, 0.01), V3(s * 0.03, 0, 0.02)], 0.006, 4), null, 0x0c0c0e])]);
    const wings = [-1, 1].map((s) => { const w = new THREE.Group(); w.position.set(s * 0.06, 0.21, 0.02); mesh(w, [[L.cloth, gridGeo(5, 3, (u, v) => [s * u * 0.46, 0.02 * Math.sin(u * 3), (v - 0.5) * (0.24 - u * 0.07) - u * 0.1 + (v > 0.6 ? Math.abs(Math.sin(u * 14)) * -0.02 : 0)]), null, K]]); G.add(w); return w; });
    G.position.copy(p); G.rotation.y = i * 2.3; world.scene.add(G); return { G, wings, home: p.clone(), fly: false, t: 0, vel: V3() };
  });
  const caw = (sound, d, n = 3) => { const g = 0.055 * clamp(1.3 - d / 45); if (g > 0.002) for (let i = 0; i < n; i++) { sound.tone(620, 0.3, g, { type: 'sawtooth', slide: 430, at: i * 0.46 }); sound.burst(1500, 0.26, g * 1.4, 2.5, i * 0.46); } };
  let next = 6;
  world.onUpdate(({ dt, time, player, live, sound }) => {
    if (live && (next -= dt) < 0) { next = 14 + rnd() * 22; const b = birds[Math.floor(rnd() * birds.length)]; caw(sound, b.G.position.distanceTo(player.pos), 1 + Math.floor(rnd() * 3)); }
    for (const b of birds) {
      if (!b.fly) {
        b.wings.forEach((w, i) => { w.rotation.set(0, (i ? 1 : -1) * 1.25, (i ? -1 : 1) * 0.5); }); if (rnd() < dt * 0.3) b.G.rotation.y += (rnd() - 0.5) * 1.8;
        const D = b.G.position.distanceTo(player.pos); if (live && (D < 6.5 || (D < 12 && player.speed > 3))) { b.fly = true; b.t = 0; b.vel.copy(b.G.position).sub(player.pos).setY(0).normalize().multiplyScalar(5).setY(2.6); caw(sound, D); } continue;
      }
      b.t += dt;
      if (b.t < 9) { b.vel.applyAxisAngle(V3(0, 1, 0), dt * 0.16); b.vel.y = lerp(b.vel.y, 1.1, dt * 0.6); b.G.position.addScaledVector(b.vel, dt); }
      else if (b.t > 40 && b.home.distanceTo(player.pos) > 18) { const q = b.home.clone().sub(b.G.position), l = q.length(); b.vel.copy(q).multiplyScalar(7 / Math.max(l, 0.5)); b.G.position.addScaledVector(b.vel, dt); if (l < 0.3) { b.G.position.copy(b.home); b.fly = false; } }
      else if (b.t > 14) b.G.position.y = 200;
      b.G.rotation.y = Math.atan2(b.vel.x, b.vel.z); const f = Math.sin(time * 13 + b.home.x) * 0.75; b.wings[0].rotation.set(0, 0, -f); b.wings[1].rotation.set(0, 0, f);
    }
  });
}

/** 가게 평상에 웅크린 삼색고양이. 다가가면 쳐다보고, 아주 가까우면 눈을 감고 가르랑댄다 */
export function cat(world, L, at, yaw) {
  const G = new THREE.Group(), W = 0xe6ddcc, O = 0xb8733a, B = 0x2e2824, C = L.cloth; G.position.copy(at); G.rotation.y = yaw; world.scene.add(G);
  mesh(G, [[C, tube(curve([[0, 0.05, -0.14], [0, 0.12, -0.1], [0, 0.2, 0], [0, 0.29, 0.07]]), taper([0.05, 0.105, 0.09, 0.055]), 14), null, W], [C, sph(1, 12, 9), M(0.045, 0.13, -0.1, 0.3, 0, 0, [0.075, 0.09, 0.1]), O], [C, sph(1, 12, 9), M(-0.045, 0.17, -0.05, 0.3, 0, 0, [0.065, 0.07, 0.08]), B],
    ...[-1, 1].flatMap((s) => [[C, tube(curve([[s * 0.035, 0.2, 0.07], [s * 0.036, 0.1, 0.105], [s * 0.036, 0.015, 0.11]], 8), taper([0.034, 0.024, 0.021], 8), 9), null, W], [C, sph(1, 9, 6), M(s * 0.036, 0.014, 0.125, 0, 0, 0, [0.024, 0.016, 0.034]), W], [C, sph(1, 10, 7), M(s * 0.075, 0.05, -0.07, 0, 0, 0, [0.04, 0.055, 0.085]), s > 0 ? O : W]])]);
  const H = new THREE.Group(); H.position.set(0, 0.325, 0.085);
  mesh(H, [[C, sph(0.066, 18, 14), M(0, 0, 0, 0, 0, 0, [1.08, 0.95, 1]), W], [C, sph(0.045, 12, 9), M(0.034, 0.03, -0.008, 0, 0, 0, [1, 0.9, 1.05]), O], [C, sph(0.045, 12, 9), M(-0.034, 0.03, -0.008, 0, 0, 0, [1, 0.9, 1.05]), B], [C, sph(0.026, 10, 8), M(0, -0.02, 0.052, 0, 0, 0, [1.2, 0.8, 0.9]), 0xf2ece0], [L.paint, sph(0.006, 7, 5), M(0, -0.007, 0.075), 0xb87a70],
    ...[-1, 1].flatMap((s) => [[C, new THREE.ConeGeometry(0.026, 0.055, 5), M(s * 0.042, 0.068, -0.005, 0, 0, -s * 0.22, [1, 1, 0.5]), s > 0 ? O : B], ...[0, 1, 2].map((k) => [C, tube([V3(s * 0.02, -0.018, 0.066), V3(s * 0.085, -0.024 + (k - 1) * 0.012, 0.06)], 0.0008, 3), null, 0xf5f0e6])])]);
  const eyes = new THREE.Group(); mesh(eyes, [-1, 1].flatMap((s) => [[L.paint, sph(0.0125, 12, 9), M(s * 0.026, 0.008, 0.054), 0xb5a83c], [L.paint, sph(0.007, 8, 6), M(s * 0.0268, 0.008, 0.0625, 0, 0, 0, [0.45, 1.2, 0.6]), 0x0c0c0a]])); H.add(eyes); G.add(H);
  const tail = new THREE.Group(); tail.position.set(0, 0.04, -0.17); mesh(tail, [[C, tube(curve([[0, 0, 0], [0.09, 0, -0.03], [0.16, 0, 0.05], [0.16, 0.01, 0.15]]), taper([0.028, 0.024, 0.02, 0.013]), 9), null, B]]); G.add(tail); world.addCyl(at.x, at.z, 0.1, at.y + 0.3);
  let said = 0;
  world.onUpdate(({ dt, time, player, live, sound }) => {
    const d = player.pos.clone().sub(G.position), D = Math.hypot(d.x, d.z), near = live && D < 7, shut = D < 1.5 || Math.sin(time * 0.9) > 0.993;
    H.rotation.y = lerp(H.rotation.y, near ? clamp(wrap(Math.atan2(d.x, d.z) - yaw), -1.1, 1.1) : Math.sin(time * 0.23) * 0.7, Math.min(1, dt * 4)); H.rotation.x = lerp(H.rotation.x, near && D < 3 ? -0.3 : 0, Math.min(1, dt * 3));
    eyes.scale.y = lerp(eyes.scale.y, shut ? 0.12 : 1, Math.min(1, dt * 10)); eyes.position.y = 0.008 * (1 - eyes.scale.y); tail.rotation.y = Math.sin(time * 1.3) * 0.25 + (Math.sin(time * 0.37) > 0.8 ? Math.sin(time * 6) * 0.15 : 0);
    if ((said -= dt) < 0 && live && D < 4) { said = 9 + rnd() * 8; if (D < 1.6) for (let i = 0; i < 16; i++) sound.burst(130, 0.05, 0.07, 3, i * 0.07); else { sound.tone(680, 0.16, 0.035, { type: 'triangle', slide: 980 }); sound.tone(980, 0.34, 0.035, { type: 'triangle', slide: 560, at: 0.15 }); } }
  });
}

/** 계단 위에서 이쪽을 보다가, 다가가면 스르르 사라져 더 위에 다시 나타나는 흰 여우 */
export function ghostFox(world) {
  const mat = world.own(new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true, transparent: true, emissive: 0xbfd4ff, emissiveIntensity: 0.06 })), G = new THREE.Group(), W = 0xe8e2d6, T0 = 0xc9a582; mat.userData.noCast = true;
  mesh(G, [[mat, tube(curve([[0, 0.38, -0.3], [0, 0.4, -0.22], [0, 0.39, 0], [0, 0.42, 0.18], [0, 0.52, 0.28], [0, 0.58, 0.32]], 20), taper([0.02, 0.095, 0.09, 0.1, 0.07, 0.055], 20), 14), null, W],
    ...[[-0.055, 0.18], [0.055, 0.2], [-0.055, -0.2], [0.055, -0.23]].map(([x, z]) => [mat, tube(curve([[x, 0.38, z], [x, 0.2, z + (z < 0 ? -0.03 : 0.01)], [x, 0.01, z + 0.01]], 8), taper([0.055, 0.028, 0.02], 8), 9), null, W]), [mat, tube(curve([[0, 0.4, -0.27], [0, 0.34, -0.42], [0, 0.24, -0.6], [0, 0.22, -0.78]], 14), taper([0.035, 0.08, 0.085, 0.008], 14), 12), null, T0]]);
  const H = new THREE.Group(); H.position.set(0, 0.62, 0.36); mesh(H, [[mat, sph(0.075, 16, 12), M(0, 0, 0, 0, 0, 0, [1, 0.92, 1.05]), W], [mat, new THREE.ConeGeometry(0.045, 0.15, 12), M(0, -0.018, 0.105, E), W], [mat, sph(0.012, 8, 6), M(0, -0.014, 0.18), 0x1a1614], ...[-1, 1].flatMap((s) => [[mat, new THREE.ConeGeometry(0.034, 0.11, 6), M(s * 0.046, 0.095, -0.015, -0.08, 0, -s * 0.16, [1, 1, 0.5]), T0], [mat, sph(0.009, 8, 6), M(s * 0.034, 0.014, 0.066), 0x2a1a10]])]); G.add(H); world.scene.add(G);
  const on = (x, z) => V3(x, Math.max(height(x, z), z < -23.6 && z > -75 && Math.abs(x - stairX(z)) < 1.8 ? rampY(z) : -99), z), spots = [on(0.4, -23), on(stairX(-40.4) - 1, -40.4), on(stairX(-60.5) + 0.9, -60.5), on(-0.6, -78), on(5.4, -84), on(13.6, -101)];
  let i = 0, a = 0, gone = 0; G.position.copy(spots[0]);
  world.onUpdate(({ dt, time, player, live, T, sound }) => {
    const d = player.pos.clone().sub(G.position), D = d.length();
    if (gone > 0) { if ((gone -= dt) <= 0) G.position.copy(spots[(i = (i + 1) % spots.length)]); } else if (live && D < 10.5) { gone = 3.4; for (let k = 0; k < 3; k++) sound.tone(1180 - k * 160, 1.6, 0.012, { at: k * 0.12 }); } else if (live && i > 0 && D > 75) G.position.copy(spots[(i = 0)]);
    a = lerp(a, gone > 0 ? 0 : 0.96, Math.min(1, dt * (gone > 0 ? 2.2 : 0.9))); mat.opacity = a; mat.emissiveIntensity = 0.05 + 0.3 * T.moon; G.visible = a > 0.02 && D < 60;
    G.rotation.y = gone > 0 ? G.rotation.y + dt * 1.3 : Math.atan2(d.x, d.z) + 0.75; H.rotation.y = gone > 0 ? 0 : -0.7; H.rotation.z = Math.sin(time * 0.6) * 0.08;
  });
}

/** 밤이면 먼 산비탈을 혼자 지나가는 등불. 다가가면 꺼진다 */
export function wanderer(world) {
  const at = V3(), g = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);v.xy+=position.xy;gl_Position=projectionMatrix*v;}', fragmentShader: 'uniform float k;varying vec2 u;void main(){float d=dot(u,u);gl_FragColor=vec4(vec3(1.,.5,.16)*(exp(-d*9.)*.8+smoothstep(.012,.0,d)*5.)*max(0.,1.-d)*k,1.);}' })); g.frustumCulled = false; g.renderOrder = 8; world.scene.add(g);
  let k = 0;
  world.onUpdate(({ dt, time, T, player }) => { const u = (time * 0.011) % 1, z = lerp(-46, 46, u), x = 50 - 6 * Math.sin(u * 7); at.set(x, height(x, z) + 1 + Math.abs(Math.sin(time * 2.2)) * 0.05, z); g.position.copy(at); const D = at.distanceTo(player.pos); k = lerp(k, T.moon * clamp((D - 22) / 10) * Math.min(1, u * 20, (1 - u) * 20), Math.min(1, dt * 1.5)); g.material.uniforms.k.value = k * (0.85 + 0.15 * Math.sin(time * 9)); g.visible = k > 0.01; });
}

/** 소리와 저절로 움직이는 것들 */
export function haunt(world, L, { chime, swing }) {
  // 풍경: 유리 방울과 종이 꼬리
  const G = new THREE.Group(), tail = new THREE.Group(); G.position.copy(chime); mesh(G, [[L.metal, sph(0.055, 16, 9), M(0, -0.12, 0, 0, 0, 0, [1, 0.9, 1]), 0x7a94a0], [L.metal, tube([V3(0, 0, 0), V3(0, -0.08, 0)], 0.002, 3), null, 0x4a4038]]); tail.position.y = -0.15; mesh(tail, [[L.cloth, box(0.045, 0.19, 0.002), M(0, -0.27, 0), 0xc9bfa4], [L.metal, tube([V3(0, 0, 0), V3(0, -0.09, 0)], 0.0015, 3), null, 0x4a4038]]); G.add(tail); world.scene.add(G);
  world.noise({ type: 'bandpass', f: 4300, q: 6, gain: (p, t) => 0.012 + 0.009 * Math.sin(t * 0.7) * Math.sin(t * 0.31) }); world.noise({ type: 'bandpass', f: 6200, q: 14, gain: (p, t) => (creekDist(p.x, p.z) < 60 ? 0.012 * (0.6 + 0.4 * Math.sin(t * 1.9)) : 0) }); world.noise({ type: 'lowpass', f: 170, q: 0.6, gain: (p) => (p.y > 6 ? 0.05 : 0.014) });
  let cicada = 3, ring = 2, creak = 5, cricket = 1, bell = 30, ph = 0; const mind = (d, R) => clamp(1 - d / R) ** 1.5;
  world.onUpdate(({ dt, time, player, live, sound, T, timeOfDay }) => {
    const gust = Math.max(0, Math.sin(time * 0.21) + 0.4 * Math.sin(time * 0.67)); tail.rotation.set(Math.sin(time * 2.1) * 0.35 * gust, time * 0.7, Math.cos(time * 1.7) * 0.35 * gust); L.spirit.emissiveIntensity = 0.12 + T.moon * 5 * (0.85 + 0.15 * Math.sin(time * 5.3) * Math.sin(time * 3.1));
    // 그네는 바람이 없어도 하나만 흔들린다. 다가가면 천천히 멎는다
    const D = Math.hypot(player.pos.x - 26.8, player.pos.z - 18.6), amp = 0.1 + 0.3 * clamp((D - 3) / 9), was = Math.sin(ph); ph += dt * 2.3; swing[0].rotation.x = Math.sin(ph) * amp; swing[1].rotation.x = Math.sin(time * 1.4) * 0.02;
    if (!live) return;
    if (was < 0 && Math.sin(ph) >= 0 && amp > 0.13) { const g = 0.028 * mind(D, 26); if (g > 0.001) { sound.tone(1250, 0.22, g, { type: 'triangle', slide: 980 }); sound.tone(1880, 0.16, g * 0.4, { slide: 1500, at: 0.03 }); } }
    if ((ring -= dt) < 0) { ring = 2.5 + rnd() * 7; const g = 0.05 * mind(chime.distanceTo(player.pos), 30); if (g > 0.001) for (let i = 0; i < 1 + rnd() * 3; i++) { const f = 2350 + rnd() * 90, at = i * (0.16 + rnd() * 0.25); sound.tone(f, 1.7, g, { at }); sound.tone(f * 2.71, 0.7, g * 0.35, { at }); } }
    if ((creak -= dt) < 0) { creak = 7 + rnd() * 14; const g = 0.03 + 0.03 * gust; sound.tone(180 + rnd() * 90, 0.5, g * 0.5, { type: 'sawtooth', slide: 120 + rnd() * 80 }); sound.burst(620, 0.35, g, 9); }
    // 쓰르라미: 카나카나카나… 끝으로 갈수록 느리고 낮아진다
    if (timeOfDay !== 'night' && (cicada -= dt) < 0) { cicada = timeOfDay === 'dusk' ? 3.5 + rnd() * 6 : 14 + rnd() * 16; const g = 0.008 + rnd() * 0.016, f = 3500 + rnd() * 500; let at = 0; for (let i = 0; i < 24; i++) { const q = i / 24; sound.tone(f * (1 - q * 0.12), 0.07, g * Math.sin(Math.PI * (0.12 + q * 0.85)), { type: 'triangle', slide: f * (0.93 - q * 0.12), at }); at += 0.085 + q * 0.06; } }
    if ((cricket -= dt) < 0) { cricket = timeOfDay === 'night' ? 0.8 + rnd() * 1.6 : 4 + rnd() * 5; const f = rnd() < 0.5 ? 4450 : 3150, g = 0.006 + rnd() * 0.008; for (let i = 0; i < 6; i++) sound.tone(f, 0.05, g, { at: i * 0.075 }); }
    if ((bell -= dt) < 0) { bell = 45 + rnd() * 60; const g = (T.moon > 0.5 ? 0.05 : 0.02) * clamp(1.2 - Math.hypot(player.pos.x, player.pos.z + 91) / 110); if (g > 0.002) for (let i = 0; i < 3; i++) for (const m of [1, 1.52, 2.1]) sound.tone(1320 * m, 0.4, g / m, { at: i * 0.17 + 0.02 * m }); }
  });
}
