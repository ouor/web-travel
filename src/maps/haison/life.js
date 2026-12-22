import * as THREE from 'three';
import { fox } from '../../kit/animals.js';
import { sing } from '../../kit/songs.js';
import { Batch, box, clamp, lerp, M, sph, tube, V3 } from '../../lib/util.js';
import { creekDist, height, rampY, stairX } from './layout.js';

const rnd = Math.random;
const mesh = (parent, list) => { const B = new Batch(); list.forEach(([m, g, a, c]) => B.add(m, g, a, c)); B.build(parent); return parent; };

/** 계단 위에서 이쪽을 보다가, 다가가면 스르르 사라져 더 위에 다시 나타나는 흰 여우 */
export function ghostFox(world) {
  const F = fox(world), G = F.G, d = V3(), on = (x, z) => V3(x, Math.max(height(x, z), z < -23.6 && z > -75 && Math.abs(x - stairX(z)) < 1.8 ? rampY(z) : -99), z), spots = [on(0.4, -23), on(stairX(-40.4) - 1, -40.4), on(stairX(-60.5) + 0.9, -60.5), on(-0.6, -78), on(5.4, -84), on(13.6, -101)];
  let i = 0, a = 0, gone = 0; G.position.copy(spots[0]); F.wag = 0.12; F.wagRate = 1.3;
  world.onUpdate(({ dt, time, player, live, T, sound }) => {
    d.copy(player.pos).sub(G.position); const D = d.length();
    if (gone > 0) { if ((gone -= dt) <= 0) G.position.copy(spots[(i = (i + 1) % spots.length)]); } else if (live && D < 10.5) { gone = 3.4; for (let k = 0; k < 3; k++) sound.tone(1180 - k * 160, 1.6, 0.012, { at: k * 0.12 }); } else if (live && i > 0 && D > 75) G.position.copy(spots[(i = 0)]);
    a = lerp(a, gone > 0 ? 0 : 1, Math.min(1, dt * (gone > 0 ? 2.2 : 0.9))); G.visible = a > 0.02 && D < 60; if (!G.visible || !dt) return;
    F.detail(D, a > 0.97 ? 1 : a); F.u.uGlow.value.set(0xbfd4ff).multiplyScalar(0.02 + 0.13 * T.moon); if (gone <= 0) G.rotation.y = Math.atan2(d.x, d.z) + 0.75; F.look.y = lerp(F.look.y, gone > 0 ? 0 : -0.75, Math.min(1, dt * 4)); F.look.z = Math.sin(time * 0.6) * 0.1; F.pose(dt, 0);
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
  let cicada = 3, ring = 2, creak = 5, cricket = 1, bird = 4, bell = 30, ph = 0; const seatAt = V3(), mind = (d, R) => clamp(1 - d / R) ** 1.5;
  world.onUpdate(({ dt, time, player, live, sound, T, timeOfDay }) => {
    const gust = Math.max(0, Math.sin(time * 0.21) + 0.4 * Math.sin(time * 0.67)); tail.rotation.set(Math.sin(time * 2.1) * 0.35 * gust, time * 0.7, Math.cos(time * 1.7) * 0.35 * gust); L.spirit.emissiveIntensity = 0.12 + T.moon * 5 * (0.85 + 0.15 * Math.sin(time * 5.3) * Math.sin(time * 3.1));
    // 그네는 바람이 없어도 하나만 흔들린다. 다가가면 천천히 멎는다
    const D = Math.hypot(player.pos.x - 26.8, player.pos.z - 18.6), amp = 0.1 + 0.3 * clamp((D - 3) / 9), was = Math.sin(ph); ph += dt * 2.3; swing[0].rotation.x = Math.sin(ph) * amp; swing[0].updateWorldMatrix(true, false); seatAt.set(-0.8, -1.805, 0).applyMatrix4(swing[0].matrixWorld); Object.assign(swing[0].seat, { x: seatAt.x, y: seatAt.y, z: seatAt.z }); swing[1].rotation.x = Math.sin(time * 1.4) * 0.02;
    if (!live) return;
    if (was < 0 && Math.sin(ph) >= 0 && amp > 0.13) { const g = 0.028 * mind(D, 26); if (g > 0.001) { sound.tone(1250, 0.22, g, { type: 'triangle', slide: 980 }); sound.tone(1880, 0.16, g * 0.4, { slide: 1500, at: 0.03 }); } }
    if ((ring -= dt) < 0) { ring = 2.5 + rnd() * 7; const g = 0.05 * mind(chime.distanceTo(player.pos), 30); if (g > 0.001) for (let i = 0; i < 1 + rnd() * 3; i++) { const f = 2350 + rnd() * 90, at = i * (0.16 + rnd() * 0.25); sound.tone(f, 1.7, g, { at }); sound.tone(f * 2.71, 0.7, g * 0.35, { at }); } }
    if ((creak -= dt) < 0) { creak = 7 + rnd() * 14; const g = 0.03 + 0.04 * gust, f = 1100 + rnd() * 700; let at = 0; for (let i = 0; i < 16; i++) { sound.burst(f * (1 + i * 0.012), 0.012, g * Math.sin(Math.PI * (i + 1) / 17), 5, at); at += 0.05 - 0.028 * Math.sin(Math.PI * i / 15) + rnd() * 0.01; } } // 나무가 비틀리며 딱딱 우는 소리
    // 산새: 박새·휘파람새·멧새가 여기저기서 번갈아 운다. 밤에는 자고, 안개 낀 아침에 가장 잦다
    if (timeOfDay !== 'night' && (bird -= dt) < 0) { const k = timeOfDay === 'fog' ? 1 : 2.2; bird = (3 + rnd() * 7) * k; const name = ['tit', 'tit', 'warbler', 'bunting'][Math.floor(rnd() * 4)], d = 10 + rnd() * 42, pan = (rnd() - 0.5) * 1.6; sing(sound, name, d, { gain: 0.034, reach: 64, pan }); if (rnd() < 0.35) sing(sound, name, d + 14, { gain: 0.034, reach: 70, pan: -pan, at: 1.6 + rnd() * 1.4 }); }
    // 쓰르라미: 카나카나카나… 끝으로 갈수록 느리고 낮아진다
    if (timeOfDay !== 'night' && (cicada -= dt) < 0) { cicada = timeOfDay === 'dusk' ? 3.5 + rnd() * 6 : 14 + rnd() * 16; const g = 0.008 + rnd() * 0.016, f = 3500 + rnd() * 500; let at = 0; for (let i = 0; i < 24; i++) { const q = i / 24; sound.tone(f * (1 - q * 0.12), 0.07, g * Math.sin(Math.PI * (0.12 + q * 0.85)), { type: 'triangle', slide: f * (0.93 - q * 0.12), at }); at += 0.085 + q * 0.06; } }
    if ((cricket -= dt) < 0) { cricket = timeOfDay === 'night' ? 0.8 + rnd() * 1.6 : 4 + rnd() * 5; const f = rnd() < 0.5 ? 4450 : 3150, g = 0.006 + rnd() * 0.008; for (let i = 0; i < 6; i++) sound.tone(f, 0.05, g, { at: i * 0.075 }); }
    if ((bell -= dt) < 0) { bell = 45 + rnd() * 60; const g = (T.moon > 0.5 ? 0.05 : 0.02) * clamp(1.2 - Math.hypot(player.pos.x, player.pos.z + 91) / 110); if (g > 0.002) for (let i = 0; i < 3; i++) for (const m of [1, 1.52, 2.1]) sound.tone(1320 * m, 0.4, g / m, { at: i * 0.17 + 0.02 * m }); }
  });
}
