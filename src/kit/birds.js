import * as THREE from 'three';
import { Batch, clamp, gridGeo, lerp, M, tube, V3 } from '../lib/util.js';
import { Beast } from './beast.js';
import { CROW, MAGPIE } from './species.js';
import { flutter, sing } from './songs.js';

const col = (hex) => new THREE.Color(hex);
/** 깃 한 장. 뿌리에서 -z 로 뻗는다 */
const feather = (len, w, bow = 0) => gridGeo(4, 9, (u, v) => { const k = u * 2 - 1, s = Math.min(1, 0.45 + v * 4) * Math.sqrt(Math.max(0, 1 - v ** 7)); return [k * w * s, -Math.abs(k) * w * 0.16 - bow * v * v, -v * len]; });

class Bird {
  constructor(world, spec) {
    const { wing, sheen, span, white } = spec.body, S = (this.S = new Beast(world, spec)), G = (this.G = S.G), q = world.own(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5 })), leg = world.own(new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.6 })); this.phase = Math.random() * 6;
    const mesh = (bone, fill) => { const B = new Batch(), g = new THREE.Group(); fill((geo, at, c) => B.add(q, geo, at, c)); B.build(g); const h = S.b[bone]; g.position.copy(h.rest).negate(); h.node.add(g); return g; }, tint = (k) => col(wing).lerp(col(sheen), k);
    // 꽁지: 가운데가 긴 부채
    mesh('tail', (add) => { for (let i = -4; i <= 4; i++) { const a = Math.abs(i) / 4; add(feather(spec.tail * (1 - a * a * (white ? 0.45 : 0.2)), spec.tw, 0.004), M(i * 0.0042, 0.112 - a * 0.004, -0.095, -0.34, i * 0.028, i * 0.05), tint(0.25 + 0.5 * (i & 1))); } });
    // 접은 날개: 몸 옆을 덮는 판과 겹친 칼깃
    this.shut = mesh('body', (add) => { for (const s of [-1, 1]) {
      const g = gridGeo(26, 10, (u, v) => { const h = 0.078 * Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.1)) ** 0.55 * (1 - u * 0.62), x = lerp(0.052, 0.02, u ** 2) - 0.016 * Math.max(0, 1 - u * 7) + 0.011 * Math.sin(Math.PI * v) * (1 - u * 0.4); return [s * x, lerp(0.196, 0.124, u ** 0.9) - v * h, lerp(0.075, -0.15, u)]; }, { orient: () => [0, 0.14, -0.04] }), n = g.attributes.position.count, c = new Float32Array(n * 3), k = new THREE.Color();
      for (let i = 0; i < n; i++) { const u = (i % 27) / 26, v = Math.floor(i / 27) / 10, e = (v * 5 + u * 2.4) % 1, r = (u * 9 + v * 1.7) % 1; k.copy(col(wing)).lerp(col(sheen), u < 0.45 ? 0.15 + 0.5 * r : 0.1 + 0.75 * e); if (white && v < 0.3 && u < 0.62) k.lerp(col(0xeceef0), 0.9); c.set([k.r, k.g, k.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); add(g, null, null);
      for (let i = 0; i < 5; i++) add(feather(0.125 - i * 0.014, 0.0105), M(s * (0.03 - i * 0.001), 0.131 - i * 0.0055, -0.075, -0.3, s * 0.13, s * -1.05), tint(0.15 + 0.15 * i));
    } });
    // 편 날개: 팔과 손 두 마디
    this.wings = [-1, 1].map((s) => {
      const L = span * 0.42, a = new THREE.Group(), b = new THREE.Group(); a.position.set(s * 0.036, 0.178, 0.02); b.position.set(s * L, 0, 0); a.add(b); const make = (to, fill) => { const B = new Batch(); fill((geo, at, c) => B.add(q, geo, at, c)); B.build(to); };
      make(a, (add) => { add(gridGeo(8, 6, (u, v) => { const ch = lerp(0.105, 0.092, u); return [s * u * L * 1.03, 0.014 * Math.sin(Math.PI * Math.min(1, v * 1.4)) * (1 - v * 0.4), 0.028 + 0.012 * Math.sin(u * 3) - v * ch]; }), null, tint(0.2)); for (let i = 0; i < 9; i++) add(feather(0.092, 0.017), M(s * L * (0.06 + i * 0.115), -0.003, -0.035, 0, -s * 0.04 * i, 0), white && i < 4 ? tint(0.6).lerp(col(0xeceef0), 0.55) : tint(0.3 + 0.35 * (i & 1))); });
      make(b, (add) => { add(gridGeo(6, 4, (u, v) => [s * u * span * 0.3, 0.01 * Math.sin(Math.PI * v), 0.03 * (1 - u * 0.7) - v * 0.07 * (1 - u * 0.55)]), null, tint(0.15)); for (let i = 0; i < 9; i++) { const t = i / 8, l = span * lerp(0.3, 0.5, Math.sin(t * 2.2)); add(feather(l, 0.0155 - t * 0.003, 0.006), M(s * span * 0.3 * t * 0.85, -0.002 - i * 0.0006, -0.012 * (1 - t), 0, -s * lerp(0.12, 1.3, t), 0), white ? tint(0.4).lerp(col(0xe4e8ec), t > 0.3 && t < 0.95 ? 0.35 : 0) : tint(0.2 + 0.35 * (i & 1))); } });
      const h = S.b.body, H = new THREE.Group(); H.position.copy(h.rest).negate(); H.add(a); h.node.add(H); return { a, b, s };
    });
    { const B = new Batch(); for (const s of [-1, 1]) { const x = s * 0.024; B.add(leg, tube([V3(x, 0.066, 0.008), V3(x, 0.035, 0.0), V3(x, 0.004, 0.012)], [0.0045, 0.0032, 0.0036], 7)); for (const [a, l] of [[0, 0.036], [0.55, 0.031], [-0.55, 0.031], [Math.PI, 0.024]]) B.add(leg, tube([V3(x, 0.005, 0.012), V3(x + Math.sin(a) * l * 0.6, 0.0055, 0.012 + Math.cos(a) * l * 0.6), V3(x + Math.sin(a) * l, 0.001, 0.012 + Math.cos(a) * l)], [0.0034, 0.0028, 0.0012], 6)); } this.feet = new THREE.Group(); B.build(this.feet); G.add(this.feet); }
    this.look = 0; this.want = 0; this.tip = 0; this.wantTip = 0; this.fly(false);
  }
  fly(on) { this.shut.visible = this.feet.visible = !on; this.wings.forEach((w) => (w.a.visible = on)); this.on = on; }
  /** 앉아 있을 때: 고개를 톡톡 돌린다 */
  perch(dt, t) { const S = this.S; if (Math.random() < dt * 1.1) { this.want = (Math.random() - 0.5) * 2.2; this.wantTip = Math.random() < 0.25 ? 0.5 : (Math.random() - 0.5) * 0.3; } const k = 1 - Math.exp(-dt * 16); this.look = lerp(this.look, this.want, k); this.tip = lerp(this.tip, this.wantTip, k); const flick = Math.max(0, Math.sin(t * 0.9 + this.phase) - 0.96) * 6; S.rot('body', this.tip * 0.25, 0, 0); S.rot('head', this.tip * 0.6, this.look, this.look * 0.12); S.rot('tail', flick * Math.sin(t * 22), 0, 0); S.u.uBreath.value = 0.0012 * (1 + Math.sin(t * 5 + this.phase)); S.solve(); }
  /** 날 때: 퍼덕이다가 이따금 미끄러진다. rate 는 초당 날갯짓 */
  flap(dt, rate, climb) { const S = this.S; this.phase += dt * rate * Math.PI * 2; const glide = clamp(Math.sin(this.phase * 0.045) * 4 - 2.6) * (climb > 0.9 ? 0 : 1), p = this.phase, A = lerp(0.85, 0.06, glide); for (const { a, b, s } of this.wings) { a.rotation.z = s * (Math.sin(p) * A + 0.14); a.rotation.y = 0; b.rotation.z = s * (Math.sin(p - 0.9) * A * 0.75 - 0.05); b.rotation.y = s * Math.max(0, Math.cos(p)) * 0.55 * (1 - glide); } S.rot('body', 0.42 - clamp(climb * 0.12, -0.2, 0.4), 0, 0); S.rot('head', -0.3, 0, 0); S.rot('tail', 0.12, 0, 0); S.solve(); this.lift = -Math.sin(p) * 0.02 * (1 - glide); }
}

/** 앉은 새들. 다가가면 날아오르고, 멀어지면 한참 뒤 돌아온다 */
function flock(world, spec, spots, o) {
  const birds = spots.map((p, i) => { const b = new Bird(world, spec); b.G.position.copy(p); b.G.rotation.y = i * 2.1; b.G.scale.setScalar(o.scale ?? 1); return Object.assign(b, { home: p.clone(), state: 0, t: 0, vel: V3() }); }), q = V3();
  world.onUpdate(({ dt, time, player, live, sound }) => {
    for (const b of birds) {
      const D = b.G.position.distanceTo(player.pos); b.S.detail(D);
      if (!b.state) { b.G.visible = D < 90; if (D < 40) b.perch(dt, time); if (Math.random() < dt * 0.12) b.turn = b.G.rotation.y + (Math.random() - 0.5) * 1.8; if (b.turn !== undefined) b.G.rotation.y = lerp(b.G.rotation.y, b.turn, 1 - Math.exp(-dt * 9)); if (!live || (D > o.near && (D > o.run || player.speed < 3))) continue; b.state = 1; b.t = 0; b.turn = undefined; b.fly(true); b.vel.copy(b.G.position).sub(player.pos).setY(0).normalize().multiplyScalar(o.speed).setY(2.8); flutter(sound, D); o.cry?.(sound, D); }
      b.t += dt;
      if (b.t < o.away) { b.vel.applyAxisAngle(q.set(0, 1, 0), dt * o.bank); b.vel.y = lerp(b.vel.y, 0.9, dt * 0.6); }
      else if (b.t < o.back || b.home.distanceTo(player.pos) < o.shy) { b.G.visible = false; continue; }
      else { if (!b.G.visible) { b.G.visible = true; b.G.position.copy(b.home).add(q.set(Math.sin(b.t) * 45, 16, Math.cos(b.t) * 45)); } q.copy(b.home).sub(b.G.position); const l = q.length(); b.vel.lerp(q.multiplyScalar(Math.min(o.speed * 1.3, 1.2 + l * 1.4) / Math.max(l, 0.01)), 1 - Math.exp(-dt * 5)); if (l < 0.12) { b.G.position.copy(b.home); b.G.rotation.set(0, b.G.rotation.y, 0); b.state = 0; b.fly(false); continue; } }
      b.G.position.addScaledVector(b.vel, dt); b.G.position.y += (b.lift ?? 0) * dt * 10; b.G.rotation.y = Math.atan2(b.vel.x, b.vel.z); if (D < 90) b.flap(dt, o.rate, b.vel.y);
    }
  });
  return birds;
}

/** 까치. spots(Vector3[])에 앉아 있다가 다가가면 깍깍거리며 날아간다 */
export const magpies = (world, spots) => flock(world, MAGPIE, spots, { scale: 0.95, near: 4.5, run: 8, speed: 5, away: 8, back: 26, shy: 14, bank: 0.12, rate: 6.2, cry: (s, d) => sing(s, 'magpie', d, { gain: 0.05, reach: 50 }) });
/** 까마귀. 울지 않고 날갯짓 소리만 남긴다 */
export const crows = (world, spots) => flock(world, CROW, spots, { scale: 1.08, near: 6.5, run: 12, speed: 5.4, away: 10, back: 40, shy: 18, bank: 0.16, rate: 4.1 });
export const makeBird = (world, { kind = 'crow', fly = false } = {}) => { const b = new Bird(world, kind === 'crow' ? CROW : MAGPIE); b.fly(fly); b.pose = (dt, v) => (v ? b.flap(dt, 1, 0) : b.perch(dt, 1)); b.skin = b.S.skin; return b; };
