import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { restHands } from './hands.js';
import { lampCap, softenLamps } from './lamplight.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { V3, lerp, clamp, ss, noise } from '../lib/util.js';
import { makeStool } from './stool.js';

const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
/** 자동으로 맞추는 키(m). 맵의 문과 의자와 계단이 이 키에 맞춰져 있다 */
const HEIGHT = 1.2, REACH = 1.25;
const e = new THREE.Euler(), q = new THREE.Quaternion(), UP = V3(0, 1, 0);

/**
 * VRM 캐릭터의 이동·충돌·절차적 애니메이션. 동작은 골격 치수에 맞춰 계산되므로 체형이 달라도 된다.
 * 키는 HEIGHT 로 자동으로 맞추고, 거기에 config.scale 과 사용자가 정한 size 를 곱한다.
 * load() 의 config: scale 크기, walk/run 속도 배율, brightness 밝기 배율
 */
export class Character {
  constructor(scene) {
    this.world = null; this.config = {}; this.root = new THREE.Group(); this.look = new THREE.Object3D(); scene.add(this.root, this.look);
    this.pos = this.root.position; this.vel = V3(); this.yaw = Math.PI; this.speed = 0; this.vy = 0; this.grounded = true; this.phase = 0; this.t = 0;
    this.sit = 0; this.sitting = false; this.wave = 0; this.waveT = 0; this.air = 0; this.land = 0; this.lean = 0; this.blinkT = 2; this.smile = 0; this.smileT = 0; this.footY = [0, 0]; this.planted = [true, true]; this.onStep = null; this.height = HEIGHT; this.size = 1;
    this.seat = null; this.from = V3(); this.stool = makeStool(); scene.add(this.stool); this.flying = false; this.fly = 0; this.climb = 0; this.tapT = -1; this.ghost = false;
  }
  setWorld(world, { x, z, y = 1e9, yaw = 0 }) {
    this.world = world; this.pos.set(x, world.floorAt(x, z, y), z); this.yaw = this.root.rotation.y = yaw; this.speed = this.real = this.vy = 0; this.grounded = true; this.sitting = false; this.seat = null; this.sit = 0; this.stool.visible = false; this.flying = false; this.fly = this.climb = 0; this.waveT = 0; this.footY = [0, 0]; this.vrm?.springBoneManager?.reset();
  }
  async load(url, config = {}, onProgress) {
    const ticket = (this.ticket = (this.ticket ?? 0) + 1), loader = new GLTFLoader(); loader.register((p) => new VRMLoaderPlugin(p));
    const gltf = await loader.loadAsync(url, onProgress), vrm = gltf.userData.vrm; if (!vrm) throw new Error('VRM 데이터가 없는 파일입니다.');
    if (ticket !== this.ticket) { VRMUtils.deepDispose(gltf.scene); return null; } // 그새 다른 캐릭터를 골랐다
    VRMUtils.removeUnnecessaryVertices(gltf.scene); VRMUtils.combineSkeletons(gltf.scene); VRMUtils.rotateVRM0(vrm);
    if (this.vrm) { this.root.remove(this.vrm.scene); VRMUtils.deepDispose(this.vrm.scene); }
    this.config = config; this.vrm = vrm; this.v0 = vrm.meta?.metaVersion === '0'; this.root.add(vrm.scene);
    vrm.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    this.hipsNode = vrm.humanoid.getNormalizedBoneNode('hips'); vrm.humanoid.resetNormalizedPose(); this.hipsRest = this.hipsNode.position.clone();
    vrm.scene.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) if (m.uniforms?.litFactor) softenLamps(m); }); this.measure(); if (vrm.lookAt) vrm.lookAt.target = this.look;
    this.toon = null; this.setGhost(this.ghost, true); return vrm;
  }
  /** 사용자가 정한 크기 배율 */
  setSize(size) { this.size = size; if (this.vrm) this.measure(); }
  /** 원래 크기와 상관없이 키를 맞추고, 정규화 골격 치수를 잰다 */
  measure() {
    const vrm = this.vrm; vrm.scene.scale.setScalar(1); vrm.scene.position.y = 0;
    vrm.humanoid.resetNormalizedPose(); vrm.scene.updateMatrixWorld(true); const h = vrm.humanoid, P = (n) => h.getNormalizedBoneNode(n).getWorldPosition(V3()), b = V3();
    this.root.updateMatrixWorld(true); const raw = P('head').y - this.root.getWorldPosition(V3()).y; this.k = clamp(HEIGHT / Math.max(raw * 1.12, 1e-3), 1e-3, 1e3) * (this.config.scale ?? 1) * this.size; vrm.scene.scale.setScalar(this.k); vrm.scene.updateMatrixWorld(true); this.hipY = undefined; b.copy(P('hips'));
    const o = this.root.getWorldPosition(V3()), th = P('leftUpperLeg'), kn = P('leftLowerLeg'), an = P('leftFoot'), hd = P('head');
    this.dim = { L1: th.distanceTo(kn), L2: kn.distanceTo(an), hip: th.y - o.y, ankle: an.y - o.y, hx: Math.abs(th.clone().sub(b).applyAxisAngle(UP, -this.root.rotation.y).x), head: hd.y - o.y };
    this.height = this.dim.head * 1.12; this.scale = (this.dim.L1 + this.dim.L2) / 0.78; vrm.springBoneManager?.reset();
  }
  /** 1인칭: 몸은 그리지 않고 그림자만 남긴다 */
  setGhost(on, force) { if (on === this.ghost && !force) return; this.ghost = on; this.vrm?.scene.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) { m.userData.inkZ ??= m.depthWrite; m.colorWrite = !on; m.depthWrite = !on && m.userData.inkZ; } }); }
  /** 눈높이. 앉으면 엉덩이가 내려간 만큼 낮아진다 */
  get eye() { return this.height * 0.94 - (this.seat && this.dim ? this.sit * (this.dim.hip - this.sitH) : 0); }
  /** VRM1 좌표계(+Z 정면)로 자세 지정. VRM0 이면 x,z 를 뒤집는다 */
  rot(name, x = 0, y = 0, z = 0, order = 'XYZ') { const n = this.vrm.humanoid.getNormalizedBoneNode(name); if (!n) return; q.setFromEuler(e.set(x, y, z, order)); if (this.v0) { q.x *= -1; q.z *= -1; } n.quaternion.copy(q); }

  ground(x, z, y) {
    const w = this.world; let g = w.height(x, z); const lim = y + 0.46;
    for (const f of w.floors) { const v = f(x, z); if (v > g && v <= lim) g = v; }
    for (const b of w.near(x, z)) { if (b.top <= lim && b.top > g && b.inside(x, z, 0.02)) g = b.top; } return g;
  }
  collide(p, y) {
    const R = 0.24; for (let it = 0; it < 3; it++) for (const b of this.world.near(p.x, p.z)) { if (b.top <= y + 0.46 || b.bottom > y + this.height * 1.08) continue; b.push(p, R); }
    this.world.keepInside(p);
  }
  /** 한 번 누르면 뛰고, 이어서 한 번 더 누르면 날거나 날기를 멈춘다 */
  jump() {
    const twice = this.t - this.tapT < 0.32; this.tapT = twice ? -1 : this.t; if (this.sitting) { this.stand(); return; }
    if (twice) { this.flying = !this.flying; this.vy = 0; this.climb = this.flying ? 3 : 0; this.grounded = false; return; }
    if (!this.flying && this.grounded && this.sit < 0.3) { this.vy = 4.7; this.grounded = false; }
  }
  doWave() { this.waveT = 2.6; this.smileT = 3; }
  /** 손 닿는 곳에 의자가 있으면 거기에, 없으면 간이의자를 꺼내 앉는다 */
  toggleSit() {
    if (this.sitting) { this.stand(); return; } if (this.flying || !this.grounded || this.sit > 0.05) return;
    const p = this.pos, S = this.scale || 1; let best = null, near = 1e9; const fx0 = Math.sin(this.yaw), fz0 = Math.cos(this.yaw);
    for (const s of this.world.seats) { const dx = s.x - p.x, dz = s.z - p.z, l = Math.hypot(dx, dz), d = l - 0.3 * ((dx * fx0 + dz * fz0) / (l + 0.2)); if (!s.off && l < REACH && d < near && // 비슷하게 가까우면 바라보는 쪽 의자
      s.y - p.y > -0.3 && s.y - p.y < 1.1) { near = d; best = s; } }
    this.stool.visible = !best; if (!best) { const h = this.dim ? this.dim.ankle + this.dim.L2 * 0.95 - 0.07 * S : 0.35; best = { x: p.x, z: p.z, y: p.y + h, yaw: this.yaw }; this.stool.position.copy(p); this.stool.rotation.y = this.yaw; this.stool.h = h; }
    this.seat = best; this.sitting = true; this.speed = 0; this.from.set(p.x - best.x, p.y, p.z - best.z);
    const fx = best.x + Math.sin(best.yaw) * 0.42 * S, fz = best.z + Math.cos(best.yaw) * 0.42 * S; this.foot = clamp(best.y - this.ground(fx, fz, p.y), 0.05, 1.2); // 발밑에서 앉는 면까지
  }
  stand() { this.sitting = false; }
  /** 앉은 엉덩이 관절의 높이(발밑 기준) */
  get sitH() { return (this.foot ?? 0.4) + 0.07 * (this.scale || 1); }
  /** 자리로 옮겨 앉거나, 앉기 전 자리로 되돌아간다. 앉아 있는 동안 참 */
  seated(dt) {
    const s = this.seat; if (!s) return false; this.sit = damp(this.sit, this.sitting ? 1 : 0, 8, dt); const { pos, from, stool } = this, u = ss(0, 1, this.sit), turn = Math.atan2(Math.sin(s.yaw - this.yaw), Math.cos(s.yaw - this.yaw));
    pos.set(s.x + from.x * (1 - u), lerp(from.y, s.y - this.foot, u), s.z + from.z * (1 - u)); if (this.sitting) this.yaw += turn * (1 - Math.exp(-9 * dt)); if (stool.visible) { const w = 0.42 * (this.scale || 1) * Math.min(1, u * 3); stool.scale.set(w, stool.h * Math.min(1, u * 3), w); }
    if (!this.sitting && this.sit < 0.04) { this.sit = 0; this.seat = null; stool.visible = false; const p = V3(pos.x, 0, pos.z); this.collide(p, pos.y); pos.set(p.x, this.ground(p.x, p.z, pos.y + 0.2), p.z); }
    return true;
  }
  /** 빠르게 날기. W 는 바라보는 쪽으로, 위아래까지 함께 간다. 벽과 천장은 지나가지 못하고, 땅에 닿으면 내려선다 */
  soar(dt, input, camYaw, camPitch, len) {
    const mv = input.move, top = (input.run ? 30 : 12) * len, p = V3(this.pos.x, 0, this.pos.z); this.speed = damp(this.speed, top, 4, dt); if (this.speed < 0.02) this.speed = 0;
    const lift = input.lift ? (input.run ? 14 : 7) : 0; this.climb = damp(this.climb, lift - (len > 0.1 ? mv.y * Math.sin(camPitch) * this.speed : 0), 5, dt); const flat = this.speed * lerp(1, Math.cos(camPitch), Math.abs(mv.y) * (len > 0.1 ? 1 : 0));
    const d = flat * dt, n = Math.ceil(d / 0.2) || 1; for (let i = 0; i < n; i++) { p.x += Math.sin(this.yaw) * (d / n); p.z += Math.cos(this.yaw) * (d / n); this.collide(p, this.pos.y); const h = this.ground(p.x, p.z, this.pos.y); if (h > this.pos.y) this.pos.y = h; } // 오르막과 계단 밑으로 파고들지 않게 잔걸음마다 올려 준다
    this.real = 0; this.pos.x = p.x; this.pos.z = p.z; const g = this.ground(p.x, p.z, this.pos.y); let y = Math.min(this.pos.y + this.climb * dt, Math.max(this.pos.y, this.world.height(p.x, p.z) + (this.world.def.ceiling ?? 70)));
    if (this.climb > 0) for (const b of [...this.world.near(p.x, p.z), ...this.world.nearCam(p.x, p.z)]) if (b.bottom > this.pos.y + this.height * 0.8 && b.bottom < y + this.height * 1.05 && b.inside(p.x, p.z, 0.05)) { y = Math.max(this.pos.y, b.bottom - this.height * 1.05); this.climb = 0; }
    this.pos.y = y; if (y <= g + 0.02) { this.pos.y = g; if (this.climb < -0.2) { this.flying = false; this.grounded = true; this.vy = 0; this.speed = Math.min(this.speed, 4.4); this.onStep?.(1, p.x, p.z, this.yaw, 1); } }
  }

  update(dt, input, camYaw, camPitch = 0) {
    this.t += dt; const mv = input.move, len = Math.min(1, Math.hypot(mv.x, mv.y)); if (len > 0.1 && this.sitting) this.stand();
    const run = input.run, target = len * (run ? 4.4 * (this.config.run ?? 1) : 1.55 * (this.config.walk ?? 1)) * lerp(1, Math.max(this.scale || 1, 0.75), 0.6);
    this.fly = damp(this.fly, this.flying ? 1 : 0, 6, dt); if (this.seated(dt)) { this.real = damp(this.real || 0, 0, 14, dt); this.speed = 0; this.root.rotation.y = this.yaw; this.sink = damp(this.sink || 0, 0, 10, dt); this.land = this.air = 0; if (this.vrm) { this.vrm.scene.position.y = -this.sink; this.animate(dt, input); } return; }
    if (!this.flying) this.speed = damp(this.speed, target, target > this.speed ? 7 : 10, dt); if (this.speed < 0.01) this.speed = 0;
    let turn = 0; if (len > 0.1) { const want = camYaw + Math.atan2(mv.x, -mv.y), d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); turn = d * (1 - Math.exp(-11 * dt)); this.yaw += turn; }
    this.lean = damp(this.lean, clamp(turn / Math.max(dt, 1e-3), -4, 4) * this.speed * 0.012, 8, dt);
    if (this.flying) { this.soar(dt, input, camYaw, camPitch, len); this.air = damp(this.air, 1, 12, dt); this.root.rotation.y = this.yaw; if (this.vrm) { this.vrm.scene.position.y = 0; this.animate(dt, input); } return; }
    const p = V3(this.pos.x, 0, this.pos.z), d = this.speed * dt, n = Math.ceil(d / 0.12) || 1, ox = p.x, oz = p.z;
    for (let i = 0; i < n; i++) { p.x += Math.sin(this.yaw) * (d / n); p.z += Math.cos(this.yaw) * (d / n); this.collide(p, this.pos.y); }
    const moved = Math.hypot(p.x - ox, p.z - oz); this.real = damp(this.real || 0, moved / Math.max(dt, 1e-3), 14, dt); this.pos.x = p.x; this.pos.z = p.z;
    const g = this.ground(p.x, p.z, this.pos.y);
    if (this.grounded) { if (g < this.pos.y - 0.5) { this.grounded = false; this.vy = 0; } else this.pos.y = damp(this.pos.y, g, 18, dt); }
    if (!this.grounded) { this.vy -= 12.5 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= g && this.vy <= 0) { this.pos.y = g; this.grounded = true; this.land = Math.min(1, -this.vy / 6); this.onStep?.(-1, p.x, p.z, this.yaw, 1); this.onStep?.(1, p.x, p.z, this.yaw, 1); } }
    { const snow = this.grounded && this.world.surfaceAt(p.x, p.z, g) === 'snow'; this.sink = damp(this.sink || 0, snow ? 0.045 : 0, 10, dt); if (this.vrm) this.vrm.scene.position.y = -this.sink; }
    this.air = damp(this.air, this.grounded ? 0 : 1, 12, dt); this.land = damp(this.land, 0, 7, dt); this.root.rotation.y = this.yaw;
    if (this.vrm) this.animate(dt, input);
  }

  animate(dt, input) {
    const { L1, L2, hip, ankle, hx } = this.dim, S = this.scale, v = this.real / S, runK = ss(2.3, 4.2, v), mvK = ss(0.05, 0.7, v), t = this.t, sit = this.sit;
    // 길이는 모두 다리 길이 0.78m 기준 → S 배. 위상 0 = 왼발 뒤꿈치가 닿는 순간
    const stride = Math.min(3, 0.5 + 0.49 * v), duty = lerp(0.62, 0.33, runK), travel = stride * duty * mvK * S; this.phase = (this.phase + (v / stride) * dt) % 1;
    const breathe = Math.sin(t * 1.5), sway = Math.sin(t * 0.55), ph = this.phase * Math.PI * 2, mid = duty * Math.PI; // mid: 왼발로 온전히 서는 위상
    const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw), legs = [], ball = 0.13 * S, heel = 0.045 * S;
    const front = travel * lerp(0.4, 0.42, runK), back = front - travel; // 발은 몸보다 조금 뒤까지 밀어 준다
    [['left', 1, 0], ['right', -1, 0.5]].forEach(([side, sx, off], i) => {
      const f = (this.phase + off) % 1, planted = f < duty, strike = lerp(0.3, 0.06, runK), push = lerp(0.82, 0.95, runK); let fz, fy = 0, pitch;
      if (planted) { const u = f / duty; fz = lerp(front, back, u); pitch = strike * (1 - ss(0, 0.2, u)) - push * ss(0.55, 1.12, u) / ss(0.55, 1.12, 1) * 0.92; }
      else { // 땅에서의 속도를 이어받는 에르미트 곡선: 발이 떨어지고 닿을 때 끊기지 않는다
        const u = (f - duty) / (1 - duty), m = -travel * ((1 - duty) / duty) * 0.55, u2 = u * u, u3 = u2 * u; fz = (2 * u3 - 3 * u2 + 1) * back + (u3 - 2 * u2 + u) * m + (3 * u2 - 2 * u3) * front + (u3 - u2) * m;
        fy = Math.sin(Math.PI * Math.pow(u, lerp(0.85, 0.7, runK))) ** 1.25 * lerp(0.045, 0.25, runK) * S; pitch = lerp(-push * 0.92, strike, ss(0.02, lerp(0.8, 0.95, runK), u));
      }
      pitch *= mvK; fy *= mvK; const X0 = sx * hx * lerp(1, lerp(0.75, 0.4, runK), mvK);
      if (planted && !this.planted[i] && this.grounded && v > 0.25) this.onStep?.(sx, this.pos.x + cos * X0 + sin * fz, this.pos.z - sin * X0 + cos * fz, this.yaw, lerp(0.7, 1, runK)); this.planted[i] = planted;
      const gy = this.grounded ? clamp(this.ground(this.pos.x + cos * X0 + sin * fz, this.pos.z - sin * X0 + cos * fz, this.pos.y) - this.pos.y, -0.22, 0.3) : 0; this.footY[i] = damp(this.footY[i], gy, 16, dt);
      // 뒤꿈치·앞꿈치를 축으로 구르는 발
      const p = Math.abs(pitch); if (pitch < 0) { fz += ball * (1 - Math.cos(p)) + ankle * Math.sin(p); fy += ankle * (Math.cos(p) - 1) + ball * Math.sin(p); } else { fz += heel * (Math.cos(p) - 1) - ankle * Math.sin(p); fy += ankle * (Math.cos(p) - 1) + heel * Math.sin(p); }
      fy += this.footY[i] * (1 - sit); fz = lerp(fz, (sx > 0 ? 0.12 : 0.16) * S, this.air * 0.6); fy = lerp(fy, (sx > 0 ? 0.2 : 0.08) * S, this.air); pitch = lerp(pitch, -0.5, this.air); fz = lerp(fz, L1 * 0.98 + sx * 0.015 * S, sit); fy = lerp(fy, Math.max(0, this.sitH - ankle - L2 * 0.985), sit); pitch = lerp(pitch, 0, sit);
      legs.push({ side, sx, fz, fy, pitch, X0, planted });
    });
    // 골반 높이: 디딘 다리가 닿는 범위 안에서 정해진다 → 한 발로 설 때 높고 두 발일 때 낮은 자연스러운 호
    const L = L1 + L2, soft = 0.008 * S, runBob = -Math.cos(2 * (ph - mid)) * 0.035 * runK * mvK * S; let hipY = -lerp(0.012, lerp(0.007, 0.075, runK), mvK) * S + runBob, acc = Math.exp(-hipY / soft);
    if (this.grounded) for (const g of legs) { const d = Math.min(Math.abs(g.fz), L * 0.8), cap = Math.sqrt((L * 0.997) ** 2 - d * d) + ankle + g.fy - hip, f = (this.phase + (g.sx > 0 ? 0 : 0.5)) % 1, w = Math.max(1 - ss(duty * 0.85, duty * 1.08, f), ss(0.9, 1, f)) * mvK * (1 - sit) * (1 - runK * 0.6); acc += w * Math.exp(-Math.max(cap, -0.16 * S) / soft); }
    hipY = -soft * Math.log(acc) - this.land * 0.16 * S + (1 - mvK) * breathe * 0.002; hipY = lerp(hipY, this.sitH - hip, sit) - this.air * 0.015;
    this.hipY = this.hipY === undefined ? hipY : damp(this.hipY, hipY, 45, dt); hipY = this.hipY;
    // 골반: 앞으로 나가는 다리 쪽으로 돌고, 디딘 발 위로 체중을 옮긴다
    const tw = Math.cos(ph - 0.12), wt = Math.cos(ph - mid), hp = this.hipsNode.position; hp.copy(this.hipsRest); hp.y += hipY / this.k; const lx = (wt * lerp(0.02, 0.008, runK) * mvK + sway * 0.012 * (1 - mvK)) * S * (1 - sit); hp.x += (this.v0 ? -lx : lx) / this.k;
    const hipYaw = -tw * lerp(0.1, 0.15, runK) * mvK, hipRoll = wt * lerp(0.045, 0.03, runK) * mvK - sway * 0.012 * (1 - mvK), fw = lerp(lerp(0, 0.045, mvK), 0.2, runK) + this.land * 0.28 + this.air * 0.08;
    const tilt = this.fly * clamp(this.speed / 12, 0, 1.15) * 1.05; this.rot('hips', tilt, hipYaw, hipRoll); const hipInv = new THREE.Quaternion().setFromEuler(e.set(0, hipYaw, hipRoll, 'XYZ')).invert();
    for (const { side, sx, fz, fy, pitch, X0, planted } of legs) {
      const h = hip + hipY - (ankle + fy), D = clamp(Math.hypot(h, fz), Math.abs(L1 - L2) + 0.02, L * 0.9985), knee = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1)), thigh = Math.atan2(fz, h) + Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1));
      const ab = lerp(Math.atan2(X0 - (sx * hx + lx), Math.max(h, 0.2)), sx * 0.09, sit), n = this.vrm.humanoid.getNormalizedBoneNode(`${side}UpperLeg`); q.setFromEuler(e.set(-thigh, 0, ab, 'ZXY')).premultiply(hipInv); if (this.v0) { q.x *= -1; q.z *= -1; } n.quaternion.copy(q);
      this.rot(`${side}LowerLeg`, knee); this.rot(`${side}Foot`, -pitch - knee + thigh, 0, -ab); this.rot(`${side}Toes`, Math.min(0, pitch) * (planted ? 0.75 : 0.25), 0, 0);
    }
    // 상체는 골반과 반대로 돌아 균형을 잡고, 머리는 정면을 유지한다
    const chestYaw = tw * lerp(0.17, 0.3, runK) * mvK, spineYaw = tw * 0.05 * mvK, headFix = -(hipYaw + chestYaw + spineYaw);
    this.rot('spine', fw * 0.6 + breathe * 0.008 - sit * 0.1, spineYaw, -hipRoll * 0.75 + this.lean); this.rot('chest', fw * 0.4 + breathe * 0.014 + sit * 0.14, chestYaw, -hipRoll * 0.35 + this.lean * 0.5);
    // 주변을 둘러보는 시선
    const cam = input.cam, look = V3(cam.x, cam.y, cam.z).sub(this.pos), yawTo = Math.atan2(look.x, look.z) - this.yaw, a = Math.atan2(Math.sin(yawTo), Math.cos(yawTo)), see = Math.abs(a) < 1.35 ? 1 : 0; this.see = damp(this.see || 0, see * (this.waveT > 0 ? 1 : 0.65) * (1 - runK), 3, dt);
    const wander = (noise(t * 0.22, 5) - 0.5) * 0.9 * (1 - mvK), hy = lerp(wander, clamp(a, -0.75, 0.75), this.see); this.headY = damp(this.headY || 0, hy, 5, dt);
    this.rot('neck', -fw * 0.4 - tilt * 0.35, this.headY * 0.35 + headFix * 0.5, 0); this.rot('head', -fw * 0.45 - tilt * 0.35 + Math.cos(2 * (ph - mid)) * 0.012 * mvK - sit * 0.05, this.headY * 0.5 + headFix * 0.45, Math.sin(t * 0.7) * 0.025 * (1 - mvK) - this.lean * 0.7);
    if (this.see > 0.4) this.look.position.copy(cam); else this.look.position.set(this.pos.x + Math.sin(this.yaw + this.headY) * 5, this.pos.y + this.height * 0.9 + (noise(t * 0.3, 9) - 0.5), this.pos.z + Math.cos(this.yaw + this.headY) * 5);
    // 팔
    this.waveT = Math.max(0, this.waveT - dt); this.wave = damp(this.wave, this.waveT > 0.3 ? 1 : 0, 9, dt);
    for (const [side, s] of [['left', 1], ['right', -1]]) {
      const swing = s * Math.cos(ph - 0.3), amp = lerp(0.36, 0.72, runK) * mvK, w = side === 'right' ? this.wave : 0; let ux = swing * amp + lerp(0.03, 0.2, runK) - this.air * 0.25, uz = -s * (lerp(1.24, 1.12, runK) - breathe * 0.012 * (1 - mvK) - this.air * 0.55), el = lerp(lerp(0.22, 0.42, mvK), 1.5, runK) + this.air * 0.3 - s * Math.cos(ph - 0.75) * lerp(0.2, 0.12, runK) * mvK;
      ux = lerp(ux, -0.62, sit); uz = lerp(uz, -s * 1.12, sit); el = lerp(el, 0.72, sit);
      this.rot(`${side}Shoulder`, 0, 0, w ? -0.12 * w : 0); this.rot(`${side}UpperArm`, lerp(ux, -0.15, w), lerp(0, 0.25, w), lerp(uz, 0.12, w)); this.rot(`${side}LowerArm`, 0, -s * el * (1 - w), w ? -w * (1.5 + Math.sin(t * 9.5) * 0.34) : 0, 'ZYX');
      this.rot(`${side}Hand`, 0, 0, w ? -w * Math.sin(t * 9.5 - 0.6) * 0.22 : -s * 0.06); const curl = lerp(lerp(0.28, 0.85, runK), 0.04, w); for (const [f, k] of [['Index', 0.75], ['Middle', 0.95], ['Ring', 1.05], ['Little', 1.15]]) { this.rot(`${side}${f}Proximal`, 0, 0, -s * curl * k); this.rot(`${side}${f}Intermediate`, 0, 0, -s * curl * k * 1.1); this.rot(`${side}${f}Distal`, 0, 0, -s * curl * k * 0.7); } this.rot(`${side}ThumbProximal`, 0, -s * -0.2, 0);
    }
    if (sit > 0.01) restHands(this.vrm.humanoid, S, this.yaw, (side) => sit * (side === 'right' ? 1 - this.wave : 1));
    // 표정
    const ex = this.vrm.expressionManager; if (ex) { this.blinkT -= dt; if (this.blinkT < -0.16) this.blinkT = 1.5 + Math.random() * 4; this.smileT = Math.max(0, this.smileT - dt); this.smile = damp(this.smile, this.smileT > 0 ? 1 : 0, 8, dt); ex.setValue('blink', this.blinkT < 0 ? Math.sin((-this.blinkT / 0.16) * Math.PI) * (1 - this.smile) : 0); ex.setValue('happy', this.smile); }
    this.vrm.update(Math.min(dt, 1 / 30));
  }
  /** MToon 은 PBR 보다 밝게 나오므로 시간대에 맞춰 노출과 색을 눌러 준다 */
  expose(T) {
    if (!this.vrm) return; if (!this.toon) { const s = new Set(); this.vrm.scene.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.uniforms?.litFactor && s.add(m)); }); this.toon = [...s].map((m) => [m, m.uniforms.litFactor.value.clone(), m.uniforms.shadeColorFactor.value.clone()]); }
    const k = T.toon * (this.config.brightness ?? 1), w = Math.max(T.sun.r, T.sun.g, T.sun.b), t = [T.sun.r, T.sun.g, T.sun.b].map((v) => k * Math.pow(v / w, -0.45));
    lampCap.value = 1.3 / Math.max(k, 0.05); // 노출을 누른 만큼 되돌려, 등불 앞의 밝기가 시간대와 상관없이 같게
    for (const [m, a, b] of this.toon) { m.uniforms.litFactor.value.setRGB(a.r * t[0], a.g * t[1], a.b * t[2]); m.uniforms.shadeColorFactor.value.setRGB(b.r * t[0], b.g * t[1], b.b * t[2]); }
  }
  headPos(o = V3()) { if (!this.vrm) return o.copy(this.pos).setY(this.pos.y + 1.3); return this.vrm.humanoid.getRawBoneNode('head').getWorldPosition(o); }
}
