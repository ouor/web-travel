import * as THREE from 'three';
import { V3, clamp, rng } from '../../lib/util.js';
import { buildAnimals } from './animals.js';
import { aurora, peaks, shafts } from './atmosphere.js';
import { heightTexture, makeMats, makeUniforms } from './gfx.js';
import { buildGround, buildLeaves, leafPuffs } from './ground.js';
import { BOG, BOUND, CABIN, CAMP, HOLLOW, LAKE, LOOKOUT, POND, ROADS, boardD, bogQ, dry, edge, height, roadD, slope, waterY } from './layout.js';
import { TUNNEL, buildRelics } from './relics.js';
import * as S from './structures.js';
import { Herd, buildHorizon, buildTrees } from './trees.js';
import { buildUndergrowth } from './undergrowth.js';
import { FALL, buildWater, mist } from './water.js';

const inCamp = (x, z) => Math.hypot(x - CAMP.x, z - CAMP.z) < 2.4 || (Math.abs(x - CABIN.x) < 4.6 && Math.abs(z - CABIN.z) < 5);
/** 발밑 재질. 땅보다 떠 있으면 널·통나무·바위 위다 */
function surface(x, z, y) {
  if (waterY(x, z) > y + 0.02) return 'water'; if (y - height(x, z) > 0.07) return boardD(x, z) < 1 || dry(x, z) < 4 || edge(x, z) < 1 ? 'wood' : 'hard';
  if (z < -93 && Math.abs(x - LOOKOUT.x) < 9) return 'hard'; if (roadD(x, z) < 0 || inCamp(x, z)) return 'dirt'; if (bogQ(x, z) < 1.05 || dry(x, z) < 0.5) return 'grass'; return slope(x, z) > 1.1 ? 'hard' : 'leaves';
}

export default {
  height, surface, roads: ROADS, seed: 11, snow: 0, bound: BOUND,
  title: { from: [-33.5, 2.5, 37.5], to: [-20.6, 2.6, 25] },
  spawn: { x: 4.2, z: 75, yaw: Math.PI },
  times: ['morning', 'day', 'dusk', 'night'],
  lighting: {
    morning: { base: 'dusk', label: '아침 안개', az: 74, el: 19, sun: 0xffc98a, si: 5.4, hs: 0xc9cfe0, hg: 0xd9a878, hi: 1.45, fog: 0xd9c4a6, fd: 0.0031, hi_: 0x5d86b8, lo: 0xf3d9b4, glow: 0xffd9a0, lamp: 0.25, star: 0, exp: 1.0, cloud: 0.35, toon: 0.4 },
    day: { az: 205, el: 38, sun: 0xfff0d6, si: 4.4, hs: 0xb9cdea, hg: 0xd6b088, hi: 1.45, fog: 0xb4c8da, fd: 0.0017, hi_: 0x3f7bc2, lo: 0xcfe0ec, cloud: 0.45, exp: 0.97 },
    dusk: { az: 262, el: 12, sun: 0xff9a55, si: 5.2, hs: 0xa5aed6, hg: 0xd09a80, hi: 1.35, fog: 0xb89a9c, fd: 0.0021, hi_: 0x3a5590, lo: 0xf0a884, cloud: 0.5, exp: 1.06, toon: 0.4 },
    night: { az: 150, el: 40, si: 1.5, hs: 0x5a78b0, hg: 0x4a5270, hi: 1.4, fog: 0x141f38, fd: 0.004, hi_: 0x060c20, lo: 0x1d3050, cloud: 0.18 },
  },
  weather: { wind: 0.7 },
  places: [
    { n: '속 빈 거목', ...HOLLOW, r: 5 }, { n: '거목 숲', x: 8, z: 42, r: 7 }, { n: '물이끼 습지', x: BOG.x, z: BOG.z, r: 14 }, { n: '통나무집', x: CABIN.x, z: CABIN.z, r: 8 }, { n: '호숫가 모닥불', ...CAMP, r: 4 }, { n: '거울 호수', x: LAKE.x, z: LAKE.z, r: 37 },
    { n: '통나무 다리', x: 10, z: -8, r: 6 }, { n: '붉은 숲 폭포', x: FALL.x, z: FALL.z, r: 14 }, { n: '통나무 굴', x: TUNNEL.x, z: TUNNEL.z, r: 5 }, { n: '비버의 못', x: POND.x, z: POND.z, r: 25 }, { n: '단풍 골짜기 전망대', ...LOOKOUT, r: 9 },
  ],

  async build({ world, step }) {
    await step(0.03); const uni = makeUniforms(), k = { shaft: { value: 0 }, aurora: { value: 0 }, mist: { value: 0 }, spray: { value: 0.5 } }; uni.uHT.value = heightTexture(); uni.uMist = { value: new THREE.Color() }; uni.uRip = { value: [0, 1, 2].map(() => new THREE.Vector4()) };
    await step(0.12); buildGround(world, uni); const { litter } = buildLeaves(world, uni);
    await step(0.28); const mats = makeMats(world, uni), herd = new Herd(world), low = new Herd(world), trees = buildTrees(world, mats, herd);
    await step(0.45); const relics = buildRelics(world, mats, trees), C = relics.chunks;
    S.boardwalk(world, mats, C); S.bridge(world, mats, C, 9.95, -8.1, 0.277, 10.4); S.cabin(world, mats, C); S.camp(world, mats, C); S.dock(world, mats, C); S.lookout(world, mats, C, relics.stone); S.beaverWorks(world, mats, C); S.riverRocks(world, relics.stone);
    S.trailSign(world, mats, C, 10.4, 36.6, [['Lac Miroir', -Math.PI / 2], ['Belvédère', Math.PI], ['Étang du Castor', Math.PI * 0.62]]); S.trailSign(world, mats, C, 2.5, 66.4, [['Tourbière', -1.35], ['Vieux Érables', 2.85]]); S.trailSign(world, mats, C, 3.9, -18.6, [['La Chute', 2.05], ['Belvédère', 3.7]]);
    S.markers(world, mats, C, [[6.1, 70, 0.1], [2.3, 60.2, 0.3], [11, 41, 0], [10.4, 14, 0.2], [12.8, 1.5, 0], [0.4, -25.5, 0.5], [-6.4, -42, 0.3], [-8.4, -58, 0], [-5.5, -73, 0], [20.6, -28.2, 1.1], [30, -41.8, 0.9], [16.4, 28.4, 1.5], [35.4, 28.4, 1.4], [-8, 70.4, 1.3], [-37, 56.6, 1.2], [-27.4, 47.4, 0.8]]);
    await step(0.55); trees.forest(); const parts = C.build();
    await step(0.66); buildUndergrowth(world, mats, low); buildHorizon(world, mats); herd.build(); low.build(); const under = low.types.flatMap((t) => t.lods.flatMap((l) => l.meshes)), hide = [litter, ...under];
    for (const m of parts) { m.geometry.computeBoundingSphere(); const { center: c, radius } = m.geometry.boundingSphere; if (Math.hypot(c.x - LAKE.x, c.z - LAKE.z) - radius > 52) hide.push(m); } // 호수에 비칠 리 없는 먼 것들
    hide.swap = herd.types.filter((t) => t.lods.length > 1).flatMap(({ lods: [a, b] }) => a.meshes.map((m, i) => [m, b.meshes[i].geometry]));
    await step(0.78); hide.push(shafts(world, uni, k.shaft)); aurora(world, uni, k.aurora); const far = peaks(world, uni);
    const r = rng(9), fog = []; for (let i = 0; i < 46; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 1.02; fog.push([LAKE.x + Math.cos(a) * LAKE.rx * q, r.range(0.6, 1.9), LAKE.z + Math.sin(a) * LAKE.rz * q, r.range(11, 24), 0.5]); } for (let i = 0; i < 16; i++) fog.push([BOG.x + r.range(-20, 20), 1.6, BOG.z + r.range(-11, 11), r.range(9, 16), 0.42]); for (let i = 0; i < 14; i++) fog.push([POND.x + r.range(-19, 19), POND.y + 1.1, POND.z + r.range(-12, 12), r.range(9, 16), 0.42]);
    for (let i = 0; i < 40; i++) { const x = r.range(-85, 85), z = r.range(-88, 90); if (edge(x, z) < 0.95) fog.push([x, height(x, z) + 1.5, z, r.range(12, 22), 0.2]); } for (let i = 0; i < 44; i++) { const x = r.range(-240, 240), z = r.range(-420, -170); fog.push([x, height(x, z) + r.range(10, 22), z, r.range(70, 130), 0.55]); }
    hide.push(mist(world, uni, fog, k.mist), mist(world, uni, Array.from({ length: 34 }, () => [FALL.x + r.range(-3.6, 3.6), 3.2 + r.range(0, 0.8), FALL.z + r.range(-3.2, 3.2), r.range(1.6, 4), r.range(0.25, 0.6), r.range(0.8, 1.6), 0.15]), k.spray));
    await step(0.86); buildWater(world, uni, hide); leafPuffs(world, uni, litter.material.map, (x, z) => surface(x, z, height(x, z)) === 'leaves'); hide.push(...buildAnimals(world, mats, uni, relics.perches.filter((_, i) => i % 5 === 0).slice(0, 9)));

    const warm = new THREE.Color();
    world.onUpdate(({ camera, player, T, live }) => {
      camera.updateMatrixWorld(); const f = camera.getWorldDirection(V3()), am = clamp((T.fd - 0.0017) / 0.0014) * (1 - T.star), p = player.pos; uni.uCam.value.copy(camera.position); uni.uFwd.value.set(f.x, f.z).normalize(); uni.uPl.value.copy(p); uni.uSi.value = T.si; uni.uWind.value = 1;
      warm.copy(T.sun).multiplyScalar(T.si * 0.07); uni.uAmb.value.copy(T.hs).multiplyScalar(0.42 * T.hi).add(warm); uni.uMist.value.copy(T.fog).lerp(uni.uAmb.value, 0.35).multiplyScalar(1.02);
      k.shaft.value = 0.17 * clamp(T.si / 5) * (1 - T.moon * 0.9) * (T.el < 28 ? 1 : 0.55); k.aurora.value = 0.62 * clamp(T.star * 1.2 - 0.3); k.mist.value = 0.12 + 0.75 * am; far.uFog.value.copy(T.fog); far.uFd.value = T.fd; far.uH.value.copy(T.hs).multiplyScalar(T.hi * 0.5);
      const w = live ? waterY(p.x, p.z) : -1e9; uni.uRip.value[2].set(p.x, p.z, w > p.y + 0.05 ? 0.25 + Math.min(0.6, player.speed * 0.3) : 0, 5);
      herd.update(camera, p); low.update(camera, p);
    });
  },
};
