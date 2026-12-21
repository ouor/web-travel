import * as THREE from 'three';
import { V3, lerp, clamp } from '../lib/util.js';
import { Snowfall, Particles, Fire, makeGlows } from './fx.js';

const rnd = (k) => (Math.random() - 0.5) * k, ember = new THREE.Color(3, 1.1, 0.25);
/** 눈·바람·연기·입김·등불. World 에 등록된 목록만 보고 동작한다 */
export class Ambience {
  constructor(scene, materials, touch) {
    this.m = materials; this.wind = new THREE.Vector2(); this.snowCol = new THREE.Color(); this.smokeCol = new THREE.Color(); this.breathCol = new THREE.Color();
    this.snow = new Snowfall(scene, touch ? 7000 : 15000); this.parts = new Particles(scene); this.poolT = this.smokeT = this.breathT = 0;
    // 조명 개수가 바뀌면 셰이더를 전부 다시 컴파일하므로 고정 개수를 돌려쓴다
    this.pool = Array.from({ length: 7 }, () => { const l = new THREE.PointLight(0xffb066, 0, 13, 1.7); scene.add(l); return { l, src: null, keep: false }; });
    this.fireLight = new THREE.PointLight(0xff7a2c, 0, 11, 1.7); scene.add(this.fireLight);
  }
  setWorld(world) {
    this.world = world; this.poolT = 0; for (const p of this.pool) { p.src = null; p.keep = false; p.l.intensity = 0; }
    this.glow = world.lights.length ? makeGlows(world.scene, world.lights) : null; world.fires.forEach((p) => new Fire(world.scene, p)); this.parts.clear();
  }
  nearestFire(pos) { let b = null, d = 1e9; for (const f of this.world.fires) { const q = f.distanceTo(pos); if (q < d) { d = q; b = f; } } return [b, d]; }
  update(dt, time, T, camera, player) {
    const { world, m, wind, snowCol, parts } = this, W = world.def.weather ?? {}, g = (0.6 + 0.5 * Math.sin(time * 0.21) + 0.3 * Math.sin(time * 0.67)) * (W.wind ?? 1); wind.set(0.75 * g + 0.2, 0.3 * g);
    snowCol.copy(T.hs).multiplyScalar(0.35 * T.hi); const k = 0.11 * T.si; snowCol.r += T.sun.r * k; snowCol.g += T.sun.g * k; snowCol.b += T.sun.b * k; this.smokeCol.copy(snowCol).multiplyScalar(0.8); this.breathCol.copy(snowCol).multiplyScalar(1.05);
    this.snow.u.uCol.value.copy(snowCol).multiplyScalar(1.15); this.snow.update(dt, camera.position, wind, this.world.snow > 0 || W.snow ? clamp(T.snow * (W.snow ?? 1)) : 0);
    if (this.glow) this.glow.k.value = T.lamp; m.glow.emissiveIntensity = 0.08 + 1.5 * T.lamp; m.window.emissiveIntensity = 0.06 + 1.6 * T.lamp; m.bulb.emissiveIntensity = 0.2 + 9 * T.lamp; m.film.emissiveIntensity = 0.02 + 0.26 * T.lamp;
    this.lamps(dt, time, T, player); this.smoke(dt, player); this.breath(dt, player); parts.update(dt, wind);
  }
  /** 가까운 등불에만 실제 조명을 배정 */
  lamps(dt, time, T, player) {
    const { pool, world } = this; this.poolT -= dt;
    if (this.poolT <= 0) {
      this.poolT = 0.3; const want = world.lights.map((s) => [s, s.p.distanceToSquared(player.pos)]).sort((a, b) => a[1] - b[1]).slice(0, pool.length).map((a) => a[0]);
      for (const p of pool) p.keep = want.includes(p.src); const add = want.filter((s) => !pool.some((p) => p.src === s));
      for (const p of pool) if (!p.keep && (!p.src || p.l.intensity < 0.05) && add.length) { p.src = add.shift(); p.l.position.copy(p.src.p); p.l.color.set(p.src.c); p.l.intensity = 0; p.keep = true; }
    }
    for (const p of pool) p.l.intensity = lerp(p.l.intensity, p.keep && p.src ? p.src.i * 7 * T.lamp : 0, 1 - Math.exp(-6 * dt));
    const [f] = this.nearestFire(player.pos); this.fireLight.intensity = f ? (9 + Math.sin(time * 11) * 1.4 + Math.sin(time * 23.7) * 1.1) * (0.35 + 0.65 * T.lamp) : 0; if (f) this.fireLight.position.copy(f).y += 0.45;
  }
  smoke(dt, player) {
    this.smokeT += dt; if (this.smokeT <= 0.24) return; this.smokeT = 0; const { world, parts } = this;
    for (const s of world.smokes) if (s.distanceTo(player.pos) < 90) parts.emit({ p: s.clone().add(V3(rnd(0.12), 0, rnd(0.12))), v: V3(0, 0.75 + Math.random() * 0.25, 0), life: 6.5, s0: 0.5, s1: 4.2, c: this.smokeCol, a: 0.34, wind: 0.2, drag: 0.05 });
    for (const f of world.fires) if (Math.random() < 0.7 && f.distanceTo(player.pos) < 60) parts.emit({ p: f.clone(), v: V3(rnd(0.5), 1.1 + Math.random(), rnd(0.5)), life: 1.1, s0: 0.035, s1: 0.012, c: ember, a: 1, wind: 0.6 });
  }
  breath(dt, player) {
    this.breathT -= dt; if (this.breathT >= 0 || !player.vrm || !(this.world.def.weather?.breath ?? this.world.snow > 0)) return; this.breathT = player.speed > 3 ? 0.9 : 2.7;
    const h = player.headPos(), a = player.yaw + (player.headY || 0) * 0.8, f = V3(Math.sin(a), 0, Math.cos(a));
    for (let i = 0; i < 7; i++) this.parts.emit({ p: h.clone().addScaledVector(f, 0.13 + i * 0.012).add(V3(0, 0.025, 0)), v: f.clone().multiplyScalar(0.35 + i * 0.05 + player.speed).add(V3(rnd(0.06), 0.05 + Math.random() * 0.07, rnd(0.06))), life: 1.1 + i * 0.05, s0: 0.05, s1: 0.4, c: this.breathCol, a: 0.13, drag: 1.6, wind: 0.1 });
  }
  /** 발이 닿을 때 튀는 눈 */
  kick(x, y, z, yaw, n, force, c = this.snowCol) { const f = V3(Math.sin(yaw), 0, Math.cos(yaw)); for (let i = 0; i < n; i++) this.parts.emit({ p: V3(x, y + 0.03, z), v: V3(rnd(0.9), 0.35 + Math.random() * 0.8 * force, rnd(0.9)).addScaledVector(f, 0.5 * force), life: 0.35 + Math.random() * 0.3, s0: 0.03, s1: 0.09, c, a: 0.7, g: -4, drag: 1 }); }
}
