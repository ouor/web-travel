import { V3 } from '../../lib/util.js';
import { heightTexture, makeMats, makeUniforms } from './gfx.js';
import { BOUND, HOUSES, LOOK, MILL, OBS, PLAZA, ROADS, RUINS, TREE, height, heightGrid, land, roadDist, streamAt, who } from './layout.js';
import { buildEdges, buildGround, farShade, splatTexture } from './ground.js';
import { buildPlants, greatTree } from './plants.js';
import { buildVillage } from './village.js';
import { buildHome, buildMill, buildObservatory } from './rooms.js';
import { buildBridge, buildLookout, buildRuins } from './ruins.js';
import { buildWater } from './water.js';
import { buildLife } from './life.js';
import { buildSky, fetchSky } from './sky.js';

const CEILING = 105; // 날 수 있는 가장 높은 곳
const lighting = {
  day: { az: 238, el: 43, sun: 0xfff0d2, si: 4.3, hs: 0x9fbcf6, hg: 0xa9b0cc, hi: 1.12, fog: 0xc4e2f4, fd: 0.00125, hi_: 0x1a5cc4, lo: 0xc4e2f4, glow: 0xfff2d6, lamp: 0.12, exp: 0.95, cloud: 0, snow: 0, toon: 0.52 },
  dusk: { az: 270, el: 12, sun: 0xffa466, si: 4.6, hs: 0x9a94d8, hg: 0xb893a4, hi: 1.0, fog: 0xffb27c, fd: 0.00115, hi_: 0x3d4f9c, lo: 0xffb27c, glow: 0xffa45c, lamp: 0.8, star: 0, exp: 0.98, cloud: 0, snow: 0, toon: 0.4 },
  night: { az: 214, el: 38, sun: 0x9db8ff, si: 1.0, hs: 0x5a78c8, hg: 0x4a5a94, hi: 0.72, fog: 0x43609e, fd: 0.0013, hi_: 0x0a1440, lo: 0x43609e, glow: 0x6f86c8, lamp: 1, star: 0, moon: 1, exp: 1.2, cloud: 0, snow: 0, toon: 0.52 },
};
function surface(x, z, y) {
  const g = land(x, z); if (g === null || y > g + 0.12) return Math.hypot(x - RUINS.x, z - RUINS.z) < RUINS.r + 2 || Math.hypot(x - LOOK.x, z - LOOK.z) < 7 ? 'hard' : 'wood';
  const w = streamAt(x, z); if (w.d < w.w) return 'water'; if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r || Math.hypot(x - RUINS.x, z - RUINS.z) < 7) return 'hard'; if (roadDist(x, z) < 0) return HOUSES.some((h) => Math.hypot(x - h.x, z - h.z) < 11) || (x < -5 && z > 50) || Math.hypot(x - 133, z - 75) < 14 ? 'hard' : 'dirt'; return 'grass';
}

export default {
  height, surface, roads: ROADS, seed: 7, snow: 0, bound: BOUND, ceiling: 300, lighting, times: ['day', 'dusk', 'night'],
  spawn: { x: 142, z: 72.2, yaw: -2.23 }, title: { from: [104, 9.5, 107], to: [3, 12.5, -2] },
  weather: { wind: 0.55, breath: false },
  places: [{ n: '하늘섬 마을', x: PLAZA.x, z: PLAZA.z, r: 9 }, { n: '큰 나무', x: TREE.x, z: TREE.z, r: 14 }, { n: '풍차 언덕', x: MILL.x, z: MILL.z, r: 10 }, { n: '선돌 터', x: RUINS.x, z: RUINS.z, r: 13 }, { n: '구름 전망대', x: LOOK.x, z: LOOK.z, r: 8 }, { n: '별 보는 집', x: OBS.x, z: OBS.z, r: 9 }],

  async build({ world, step }) {
    who.pos = who.player = null; const sky = fetchSky(); await step(0.03); const uni = makeUniforms(), mats = makeMats(world, uni); uni.uHT.value = world.own(heightTexture(heightGrid)); uni.uSplat.value = world.own(splatTexture());
    await step(0.2); const { FAR } = buildGround(world, uni, mats); await step(0.4); const tree = greatTree(world, mats); await step(0.55); const plants = buildPlants(world, uni, mats, tree, FAR);
    const anim = { hollow: Object.assign(tree.hollow, { face: tree.face }) }; await step(0.6); buildVillage(world, mats, anim); await step(0.68); const home = buildHome(world, mats, anim); buildMill(world, mats, anim); await step(0.75); const obs = buildObservatory(world, mats, anim); buildRuins(world, uni, mats, anim); buildLookout(world, mats, anim);
    await step(0.85); const bridge = buildBridge(world, mats); buildWater(world, uni, anim, FAR); buildEdges(world, bridge.gate); await step(0.92); buildSky(world, await sky); buildLife(world, uni, mats, { tree, anim, home, bridge });
    // 먼 그림자: 시간대마다 한 장
    uni.uRoomA.value.set(home.h.x, home.h.z, home.h.y + 2.75, 3.2); uni.uRoomB.value.set(OBS.x, OBS.z, obs.y0 + 6.2, 3.28); const shade = {}, spots = [...tree.shade, [TREE.x, TREE.z, 8, 4, 0.7], ...plants.shade]; for (const id in lighting) { const { az, el } = lighting[id], a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; shade[id] = world.own(farShade(spots, V3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)))); } uni.uFar.value = uni.uFar2.value = shade.day;
    let tod = 'day'; const f = V3();
    world.onUpdate(({ dt, player, camera, T, timeOfDay, live }) => {
      who.player = player; who.pos = player.pos; const g = height(player.pos.x, player.pos.z); world.def.ceiling = CEILING - g;
      if (timeOfDay !== tod) { uni.uFar.value = uni.uFar2.value; uni.uFar2.value = shade[timeOfDay]; uni.uFarK.value = 0; tod = timeOfDay; } uni.uFarK.value = Math.min(1, uni.uFarK.value + dt * 0.8);
      camera.getWorldDirection(f); uni.uCam.value.copy(camera.position); uni.uFwd.value.set(f.x, f.z); uni.uPl.value.copy(player.pos); if (!live) uni.uPl.value.y = -999; uni.uLamp.value = T.lamp; uni.uGlowK.value = Math.max(0, (T.lamp - 0.3) / 0.7) * 0.8; uni.uShadeAmt.value = 1 - T.moon * 0.6;
      const s = world.def.spawn; if (live) uni.uFocus.value.set(player.pos.x, player.pos.z).addScaledVector(uni.uFwd.value.clone().normalize(), 18); else uni.uFocus.value.set(s.x + Math.sin(s.yaw) * 16, s.z + Math.cos(s.yaw) * 16);
      mats.window.emissiveIntensity = 0.05 + 0.95 * T.lamp; mats.bulb.emissiveIntensity = 0.1 + 2.2 * T.lamp; plants.herd.update(camera, player.pos); plants.lawn(camera);
    });
  },
};
