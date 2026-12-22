import * as THREE from 'three';
import { U } from '../lib/materials.js';
import { Batch, Inst, polyDist, rockGeo, clamp, rng } from '../lib/util.js';

const CELL = 6, NONE = [], TEX = ['map', 'bumpMap', 'normalMap', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'aoMap'], key = (a, b) => a * 4096 + b;

function boxShape(x, z, hx, hz, rot, top, bottom) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return {
    top, bottom,
    inside(px, pz, pad) { const dx = px - x, dz = pz - z; return Math.abs(dx * c - dz * s) < hx + pad && Math.abs(dx * s + dz * c) < hz + pad; },
    push(p, R) {
      const dx = p.x - x, dz = p.z - z; let lx = dx * c - dz * s, lz = dx * s + dz * c;
      const qx = clamp(lx, -hx, hx), qz = clamp(lz, -hz, hz), ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
      if (d >= R) return;
      if (d > 1e-5) { lx = qx + (ex / d) * R; lz = qz + (ez / d) * R; }
      else if (hx - Math.abs(lx) < hz - Math.abs(lz)) lx = Math.sign(lx || 1) * (hx + R);
      else lz = Math.sign(lz || 1) * (hz + R);
      p.x = x + lx * c + lz * s; p.z = z - lx * s + lz * c;
    },
  };
}
function cylinderShape(x, z, r, top) {
  return {
    top, bottom: -1e9, thin: r < 0.5, // thin: 카메라가 피하지 않아도 되는 얇은 기둥
    inside: (px, pz, pad) => Math.hypot(px - x, pz - z) < r + pad,
    push(p, R) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1e-4; if (d < r + R) { p.x = x + (dx / d) * (r + R); p.z = z + (dz / d) * (r + R); } },
  };
}

/**
 * 맵 하나가 살아 있는 동안의 모든 것. 부품(kit)은 여기에 형상·충돌·빛·소리를 등록하고,
 * 엔진은 등록된 것만 보고 움직인다. 맵을 바꾸면 dispose() 로 통째로 버린다.
 */
export class World {
  constructor(def, materials) {
    this.def = def; this.m = materials; this.seed(def.seed ?? 1);
    this.scene = new THREE.Group(); this.scene.name = `map:${def.id}`;
    /** 오가는 사람들. 기본은 숨김이고 설정에서 켠다. 맵은 사람을 scene 대신 여기에 넣는다 */
    this.folk = new THREE.Group(); this.folk.visible = false; this.scene.add(this.folk);
    this.height = def.height; this.snow = def.snow ?? 1;
    U.uCover.value = this.snow; materials.snow.visible = materials.ice.visible = this.snow > 0; // 눈 없는 맵에서는 부품에 딸린 눈덩이·고드름을 감춘다
    this.roads = def.roads ?? [];
    this.batch = new Batch(); // 정적 소품을 재질별로 합치는 묶음
    /** 등불 {p, i 세기, c 색, r 번짐} / 연기 위치 / 모닥불 위치 / 물소리 거리 함수 / 미리 찍힌 발자국 */
    this.lights = []; this.smokes = []; this.fires = []; this.waters = []; this.footprints = [];
    this.floors = []; // (x,z) => 높이: 다리·얼음처럼 지형 위에 덧댄 바닥
    this.seats = []; this.updaters = []; this.noises = []; this.owned = []; this.cells = new Map(); this.camCells = new Map(); this.folkCells = new Map();
    const icicle = new THREE.ConeGeometry(1, 1, 7, 1, true); icicle.rotateX(Math.PI); icicle.translate(0, -0.5, 0);
    const straw = new THREE.ConeGeometry(0.02, 1, 4, 1, true); straw.translate(0, 0.5, 0);
    this.inst = { rock: new Inst(rockGeo(3, 1, 0.3), materials.stone, false, 16), icicle: new Inst(icicle, materials.ice, false, 20), straw: new Inst(straw, materials.straw, false, 20) };
  }

  /** 부품들이 함께 쓰는 난수 this.r 을 다시 시작한다. 같은 seed 면 늘 같은 모양이 나온다 */
  seed(n) { this.r = rng(n); }

  // ── 등록
  register(shape, x, z, r, cells = this.cells) { for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) { const k = key(a, b); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(shape); } }
  addBox = (x, z, hx, hz, rot, top, bottom = -1e9) => this.register(boxShape(x, z, hx, hz, rot, top, bottom), x, z, Math.hypot(hx, hz) + 0.4);
  addCyl = (x, z, r, top) => this.register(cylinderShape(x, z, r, top), x, z, r + 0.4);
  /** 서 있는 사람의 충돌. 사람을 켰을 때만 막는다 */
  addFolk = (x, z, r, top) => this.register(cylinderShape(x, z, r, top), x, z, r + 0.4, this.folkCells);
  /** 지붕·천장처럼 카메라만 막는 상자. y0~y1 은 아래·위 높이(둘째 인자는 쓰지 않는다) */
  camBox = (x, _y, z, hx, hz, rot, y0, y1) => this.register(boxShape(x, z, hx, hz, rot, y1, y0), x, z, Math.hypot(hx, hz) + 0.4, this.camCells);
  /**
   * 앉을 자리. { x, z 엉덩이가 놓일 곳, y 앉는 면의 높이, yaw 앉아서 바라보는 방향(캐릭터 yaw 와 같다) }.
   * 돌려받은 객체의 값을 매 프레임 바꾸면(움직이는 열차, 돌아가는 의자) 앉아 있는 캐릭터도 따라간다. off: true 면 잠시 못 앉는다
   */
  addSeat(seat) { this.seats.push(seat); return seat; }
  /** 끊이지 않는 배경음. type: lowpass|bandpass|highpass, f 주파수, q 폭, gain(pos, time) => 0~0.2 */
  noise(o) { this.noises.push(o); }
  /** 매 프레임 호출. fn({ dt, time, player, live, trail, sound, parts, camera, T(현재 시간대 값), people(사람을 켰는지) }) */
  onUpdate(fn) { this.updaters.push(fn); }
  /** 맵이 직접 만든 텍스처·재질 등, 맵과 함께 버릴 것 */
  own(resource) { this.owned.push(resource); return resource; }

  // ── 조회
  near = (x, z) => { const k = key(Math.floor(x / CELL), Math.floor(z / CELL)), a = this.cells.get(k) || NONE, f = this.folk.visible && this.folkCells.get(k); return f ? [...a, ...f] : a; };
  nearCam = (x, z) => this.camCells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || NONE;
  /** 지형과 floors 를 합친 바닥. below 보다 높은 층은 무시한다 */
  floorAt = (x, z, below = 1e9) => { let g = this.height(x, z); for (const f of this.floors) { const v = f(x, z); if (v > g && v <= below) g = v; } return g; };
  /** 발밑 재질: snow | dirt | leaves | grass | hard | wood | water */
  surfaceAt = (x, z, y) => this.def.surface?.(x, z, y) ?? (y - this.height(x, z) < 0.03 && this.snow > 0 ? 'snow' : 'hard');
  roadDist = (x, z) => { let d = 1e9; for (const r of this.roads) d = Math.min(d, polyDist(r.pts, x, z) - r.w); return d; };
  /** 0 = 중심, 1 = 맵 가장자리 */
  edge = (x, z) => { const b = this.def.bound, u = Math.abs(x - b.x) / b.rx, v = Math.abs(z - b.z) / b.rz; return b.rect ? Math.max(u, v) : Math.hypot(u, v); };
  /** 맵 밖으로 나가려는 점을 경계 안으로 되돌린다 */
  keepInside(p) {
    const b = this.def.bound, dx = p.x - b.x, dz = p.z - b.z, m = 0.97;
    if (b.rect) { p.x = b.x + clamp(dx, -b.rx * m, b.rx * m); p.z = b.z + clamp(dz, -b.rz * m, b.rz * m); return; }
    const k = Math.hypot(dx / b.rx, dz / b.rz); if (k > m) { p.x = b.x + (dx * m) / k; p.z = b.z + (dz * m) / k; }
  }

  finish() {
    this.batch.build(this.scene); Object.values(this.inst).forEach((i) => i.build(this.scene));
    this.scene.traverse((o) => { if (o.isMesh && !o.matrixAutoUpdate) o.updateMatrix(); });
  }
  dispose() {
    const shared = new Set(Object.values(this.m)), kept = new Set([...shared].flatMap((m) => TEX.map((k) => m[k])));
    this.scene.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material ?? []].flat()) if (!shared.has(m)) { for (const k of TEX) if (m[k] && !kept.has(m[k])) m[k].dispose(); m.uniforms?.map?.value?.dispose(); m.dispose(); } });
    this.owned.forEach((r) => r.dispose()); this.scene.removeFromParent(); this.updaters.length = 0;
  }
}
