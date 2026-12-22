import * as THREE from 'three';
import { Geo, Hand, K, M, mat, V3 } from './geo.js';
import { land, roomAt } from './layout.js';
import { LightMap } from './look.js';

/** 이 도시의 표면 */
export const m = {
  brick: mat(K.brick, 0x9c4f38, 0.95), brickD: mat(K.brick, 0x7d4132, 1), brickP: mat(K.brick, 0xa8664a, 0.8), brickIn: mat(K.brick, 0xa89a86, 0.35, 0, 3), grit: mat(K.block, 0x9a8a70, 0.9), gritD: mat(K.block, 0x73695a, 1.1), stone: mat(K.stone, 0xa0937c, 0.7), stoneD: mat(K.stone, 0x6c655a, 0.9), cope: mat(K.stone, 0x8f8878, 0.5),
  slate: mat(K.slate, 0x555a64), slateB: mat(K.slate, 0x4c4a50), lead: mat(K.plain, 0x4a4d52, 0.6, 0.3), flag: mat(K.flag, 0x86806f), sett: mat(K.sett, 0x6c665d),
  iron: mat(K.iron, 0x24262a, 0.45, 0.35), ironR: mat(K.iron, 0x2f2a27, 0.6, 0.55), ironG: mat(K.plain, 0x1f3329, 0.42, 0.5), ironB: mat(K.plain, 0x1c2434, 0.42, 0.4), ironM: mat(K.plain, 0x5a1f18, 0.42, 0.4), steel: mat(K.iron, 0x777a7c, 0.28, 0), brass: mat(K.iron, 0xa87a35, 0.26, 0), copper: mat(K.iron, 0x8a4a2c, 0.35, 0), black: mat(K.plain, 0x0b0b0c, 0.9),
  wood: mat(K.wood, 0x6b4d33, 0.8), woodD: mat(K.wood, 0x3a2a1e, 0.82), woodP: mat(K.wood, 0x9a7a52, 0.8), plank: mat(K.plank, 0x64513d, 0.85), plankD: mat(K.plank, 0x3b2f26, 0.85), floor: mat(K.plank, 0x8a6b48, 0.55, 0.2), door: mat(K.plank, 0x24382f, 0.5, 0.13),
  white: mat(K.plaster, 0xc9c1ae, 0.5, 0.5), whiteIn: mat(K.plaster, 0xcfc8b8, 0.12, 0.2), cream: mat(K.plaster, 0xa9987a, 0.8, 0.6), coal: mat(K.rubble, 0x17171a, 0.62), cinder: mat(K.rubble, 0x39332d, 0.95), earth: mat(K.rubble, 0x3c3226, 1), sand: mat(K.rubble, 0x2e2822, 1),
  cotton: mat(K.cloth, 0xddd5c4, 0.25, 0.6), hess: mat(K.cloth, 0x8f7650, 0.5), linen: mat(K.cloth, 0xc9c4b6, 0.2, 1), belt: mat(K.belt, 0x5b3c22, 0, 3.2, 1.7), warp: mat(K.warp, 0xe2dccb, 0, 150), rope: mat(K.rope, 0x9a8058, 0.026), tarred: mat(K.rope, 0x4a3b28, 0.026),
};
export const paint = (c, r = 0.5, wear = 0.35) => mat(K.plain, c, r, wear);
export const cloth = (c, thin = 0) => mat(K.cloth, c, 0.3, thin);
/** 빛나는 면. mode 0 등불(밤에 밝다), 1 늘, 2 불길 */
export const glow = (c, k, mode = 0, s = 0) => mat(K.glow, c, k, mode, s);
/** 유리창. type 0 공장, 1 집, 3 가게 */
export const pane = (type, on, s, c = 0xffa84f) => mat(K.pane, c, type, on, s);
export const GAS = 0xffb866;

const Z = 48;
/** 구역마다 형상을 모으고, 충돌·그늘·등불을 함께 등록한다 */
export class Site {
  constructor(world, mats, book) { Object.assign(this, { world, mats, book, r: world.r }); this.zones = new Map(); this.light = new LightMap(world); this.smokes = []; this.halos = []; this.inst = []; this.rooms = {}; }
  zone(x, z, grp) { const k = grp ?? `${Math.floor(x / Z)}|${Math.floor(z / Z)}`; if (!this.zones.has(k)) this.zones.set(k, { g: new Geo(), s: new Geo(), grp }); const q = this.zones.get(k); return { g: new Hand(q.g), s: new Hand(q.s) }; }
  /** (x,y,z) 에 ry 만큼 돌려 놓는 자리. y 를 비우면 땅 위. grp 를 주면 그 실내에 딸려 함께 켜고 끈다 */
  put(x, z, ry = 0, y = land(x, z), grp) { const g = this.zone(x, z, grp).g; return g.at(x || y || z || ry ? M(x, y, z, 0, ry) : null); }
  raw(x, z, grp) { return this.zone(x, z, grp).g.at(null); }
  /** 글씨 판. at 은 가운데가 원점이고 +z 를 보는 행렬. lit 밤에 비치는 정도, wear 닳은 정도 */
  sign(id, w, h, at, { lit = 0, wear = 0.2, color = 0xffffff, grp } = {}) {
    const r = this.book.at(id), e = at.elements, g = this.zone(e[12], e[14], grp).s; g.at(at); g.quad(mat(K.sign, color, wear, lit), [-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], [r.u0, r.v0, r.u1, r.v0, r.u1, r.v1, r.u0, r.v1]);
  }
  /** 막는 상자. 축에 나란하다 */
  block(x0, x1, z0, z1, top, bottom) { this.world.addBox((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, top, bottom); }
  /** 건물 덩어리. 막고, 그늘을 드리운다 */
  mass(x0, x1, z0, z1, top) { this.block(x0, x1, z0, z1, top); this.light.solid(x0, x1, z0, z1, top); }
  cam(x0, x1, z0, z1, y0, y1) { this.world.camBox((x0 + x1) / 2, 0, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, y0, y1); }
  floor(x0, x1, z0, z1, f) { this.world.floors.push((x, z) => (x > x0 && x < x1 && z > z0 && z < z1 ? (typeof f === 'number' ? f : f(x, z)) : -1e9)); }
  seat(x, y, z, yaw) { return this.world.addSeat({ x, y, z, yaw }); }
  /** 등불. 바닥에 번진 빛은 빛 지도에, 가까운 것은 엔진의 조명에 맡긴다 */
  lamp(x, y, z, { i = 0.5, r = 0.75, c = GAS, floor = 0.42, R = 5, real = true } = {}) { if (real) this.world.lights.push({ p: V3(x, y, z), i, r, c }); if (real && roomAt(x, z) < 0) this.halos.push([x, y, z, i]); if (floor) this.light.glow(x, z, c, floor, R); }
  many(name, make, o = {}) { let i = this.inst.find((q) => q.name === name); if (!i) { const g = new Geo(); make(g); this.inst.push((i = { name, geo: g.geometry(), list: [], ...o })); } return (mtx, c = null) => i.list.push([mtx, c]); }
  build() {
    const { scene } = this.world, { town, sign } = this.mats, mesh = (g, mt, cast, grp) => { const o = new THREE.Mesh(g, mt); o.castShadow = cast; o.receiveShadow = true; o.matrixAutoUpdate = false; if (!grp) o.layers.enable(1); (grp ? (this.rooms[grp] ??= this.group(grp)) : scene).add(o); return o; };
    for (const { g, s, grp } of this.zones.values()) { if (g.n) mesh(g.geometry(), town, true, grp); if (s.n) mesh(s.geometry(), sign, false, grp); }
    const col = new THREE.Color();
    for (const { geo, list, grp, cast = true, cell = 1e9, mirror = true } of this.inst) {
      const by = new Map(); list.forEach((q) => { const e = q[0].elements, k = `${Math.floor(e[12] / cell)}|${Math.floor(e[14] / cell)}`; if (!by.has(k)) by.set(k, []); by.get(k).push(q); });
      for (const l of by.values()) { const o = new THREE.InstancedMesh(geo, town, l.length); l.forEach(([q, c], i) => { o.setMatrixAt(i, q); o.setColorAt(i, col.set(c ?? 0xffffff)); }); o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); if (!grp && mirror) o.layers.enable(1); (grp ? (this.rooms[grp] ??= this.group(grp)) : scene).add(o); }
    }
  }
  group(n) { const g = new THREE.Group(); g.name = n; this.world.scene.add(g); return g; }
}
