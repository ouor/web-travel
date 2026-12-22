import * as THREE from 'three';
import { makeMaterials, U } from '../lib/materials.js';
import { V3, clamp } from '../lib/util.js';
import { Stage } from './stage.js';
import { World } from './world.js';
import { Character } from './character.js';
import { FollowCamera } from './camera.js';
import { Input } from './input.js';
import { Ambience } from './ambience.js';
import { Trail } from './trail.js';
import { Sky } from './sky.js';
import { Sound } from './audio.js';
import { resolveTimes } from './times.js';

const DUST = { dirt: 0x6b5a45, leaves: 0xb5622a, grass: 0x5c6b3a }, pause = () => new Promise((r) => setTimeout(r, 0));

/** 엔진 전체를 묶는다. 맵과 캐릭터는 언제든 loadMap / loadCharacter 로 갈아 끼운다 */
export class Game {
  constructor(canvas, { touch = false, onPlace = () => {}, onAction = () => {} } = {}) {
    this.stage = new Stage(canvas, touch); this.scene = this.stage.scene; this.camera = this.stage.camera; this.materials = makeMaterials(); this.sound = new Sound(); this.trail = new Trail(this.stage.renderer);
    this.sky = new Sky(this.scene, touch ? 2048 : 4096); this.ambience = new Ambience(this.scene, this.materials, touch); this.player = new Character(this.scene); this.player.onStep = (...a) => this.onStep(...a);
    this.view = new FollowCamera(this.camera); this.input = new Input(canvas, touch, { onAction, onTurn: (...a) => this.view.turn(...a), onZoom: (s) => this.view.zoom(s) }); this.input.cam = this.camera.position;
    this.world = null; this.time = 0; this.live = false; this.people = false; this.onPlace = onPlace; this.placeT = 0; this.last = 0; this.dust = Object.fromEntries(Object.entries(DUST).map(([k, h]) => [k, new THREE.Color(h)]));
    this.stage.renderer.setAnimationLoop((now) => { const raw = (now - this.last) / 1000; this.last = now; if (!raw || !this.world) return; this.frame(Math.min(raw, 0.05)); if (this.live) this.stage.adapt(raw); });
  }

  /** entry: maps/index.js 의 항목. 본체를 먼저 받아 두고, 성공한 뒤에 이전 맵을 버린다 */
  async loadMap(entry, onProgress = () => {}) {
    const def = await entry.load(); this.leave(); this.world?.dispose(); this.world = null;
    const world = new World(def, this.materials), step = async (k) => { onProgress(k); await pause(); };
    try { await def.build({ world, trail: this.trail, step }); world.finish(); } catch (e) { world.dispose(); throw e; }
    this.scene.add(world.scene); this.ambience.setWorld(world); this.trail.setWorld(world); this.sound.setWorld(world);
    this.times = resolveTimes(def); this.sky.set(this.times[0], true); this.player.setWorld(world, def.spawn); this.view.reset(def.spawn.yaw - Math.PI + 0.12, this.player.pos); this.place = null;
    await this.stage.warm(this.scene); this.world = world; this.setPeople(this.people); this.frame(0); onProgress(1); return def;
  }
  /** entry: characters.js 의 항목. 실패하면 지금 캐릭터가 그대로 남는다 */
  loadCharacter(entry, onProgress = () => {}) { return this.player.load(entry.url, entry.config, (e) => { if (e.total) onProgress(e.loaded / e.total); }); }

  enter() { if (!this.world) return; this.live = true; this.input.setLive(true); this.sound.start(); this.input.lock(); }
  /** 메뉴를 여는 동안. 카메라는 걷던 자리에 두고 입력만 멈춘다 */
  pause() { this.input.setLive(false); }
  resume() { this.input.setLive(true); this.input.lock(); }
  leave() { this.live = false; this.input.setLive(false); this.input.move.x = this.input.move.y = 0; this.input.run = this.input.lift = false; }
  /** 오가는 사람을 보이거나 숨긴다. 맵을 바꿔도 이어진다 */
  setPeople(on) { this.people = on; if (this.world) this.world.folk.visible = on; }
  get hasPeople() { return !!this.world?.folk.children.length; }
  get timeOfDay() { return this.times.find((t) => t.id === this.sky.name); }
  setTime(t) { this.sky.set(t); }
  nextTime() { const i = this.times.indexOf(this.timeOfDay); this.setTime(this.times[(i + 1) % this.times.length]); }

  onStep(side, x, z, yaw, force) {
    const { world, player } = this, g = player.ground(x, z, player.pos.y), kind = world.surfaceAt(x, z, g), road = world.roadDist(x, z) < 0;
    if (kind === 'snow') { this.trail.add(x, z, yaw + side * -0.09, road ? 0.75 : 1, clamp(player.scale || 1, 0.75, 1.2)); this.ambience.kick(x, g, z, yaw, Math.round((road ? 3 : 7) * force), force); }
    else if (this.dust[kind]) this.ambience.kick(x, g, z, yaw, Math.round((kind === 'leaves' ? 4 : 2) * force), force * 0.7, this.dust[kind]);
    this.sound.step(kind, force);
  }
  frame(dt) {
    const { world, player, sky, camera, trail, sound } = this; this.time += dt; U.uTime.value = this.time; const { time, live } = this;
    if (live) this.input.update(); player.update(dt, this.input, this.view.yaw, this.view.pitch); if (live) this.view.update(dt, world, player); else { player.setGhost(false); this.view.title(time, world, world.def.spawn); }
    const s = world.def.spawn; sky.update(dt, live ? player.pos.clone().addScaledVector(camera.getWorldDirection(V3()).setY(0).normalize(), 18) : V3(s.x + Math.sin(s.yaw) * 16, 0, s.z + Math.cos(s.yaw) * 16)); const T = sky.cur;
    this.ambience.update(dt, time, T, camera, player); trail.update(player.pos.x, player.pos.z); player.expose(T);
    const ctx = { dt, time, player, live, trail, sound, camera, T, parts: this.ambience.parts, timeOfDay: sky.name, people: this.people }; for (const f of world.updaters) f(ctx);
    sound.update(time, Math.min(1e9, ...world.waters.map((f) => f(player.pos))), this.ambience.nearestFire(player.pos)[1], player.pos);
    if (live && (this.placeT -= dt) <= 0) { this.placeT = 0.4; const p = world.def.places?.find((q) => Math.hypot(q.x - player.pos.x, q.z - player.pos.z) < q.r && (q.y === undefined || Math.abs(q.y - player.pos.y) < 2.5)); if (p && p.n !== this.place) { this.place = p.n; this.onPlace(p.n); } }
    this.stage.render(T.exp, time);
  }
}
