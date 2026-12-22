import { buildGround } from './ground.js';
import { BOUND, height } from './layout.js';
import { makeLook } from './look.js';
import { buildPlay, places, surface } from './play.js';
import { buildRocks } from './rocks.js';
import { buildRims, buildTerraces, sinterMat } from './sinter.js';
import { buildDome, buildPlume, buildVolcano, runSky } from './sky.js';
import { buildGeyser, buildSteam } from './steam.js';
import { buildMud, buildPools, buildSea } from './water.js';

export default {
  height, surface, places, seed: 46, snow: 0, bound: BOUND,
  title: { from: [0.4, 15.3, 22], to: [0.4, 10.75, 3.7] },
  spawn: { x: 6.6, z: 15.5, yaw: Math.PI + 0.2 },
  times: ['dusk', 'day', 'night'],
  lighting: {
    dusk: { az: 341.5, el: 6.2, sun: 0xffb87c, si: 6.4, hs: 0xe2d5cc, hg: 0xa08c7a, hi: 2.0, fog: 0xe3b48d, fd: 0.00085, hi_: 0x666f8a, lo: 0xf2be92, glow: 0xffb862, lamp: 0, star: 0, exp: 1.14, cloud: 0.48, toon: 0.4 },
    day: { az: 312, el: 46, sun: 0xfff0dc, si: 3.6, hs: 0xd8cfc4, hg: 0xa58d74, hi: 1.35, fog: 0xd8c2a6, fd: 0.0011, hi_: 0x93a3a6, lo: 0xe6cfae, glow: 0xfff0cf, lamp: 0, star: 0, exp: 1.06, cloud: 0.42 },
    night: { az: 340, el: 21, si: 1.4, sun: 0xb4c4ff, hs: 0x5a6e9c, hg: 0x4a4550, hi: 1.25, fog: 0x1a2338, fd: 0.0012, hi_: 0x060a1a, lo: 0x24304c, cloud: 0.36, exp: 1.25 },
  },
  weather: { wind: 0.5, breath: false },

  async build({ world, step }) {
    await step(0.05); height(0, 0); await step(0.3); const uni = makeLook(world), hide = []; hide.low = []; await step(0.45);
    buildGround(world, uni, hide); await step(0.6); buildDome(world, uni); buildVolcano(world, uni); buildPlume(world, uni); runSky(world, uni);
    buildPools(world, uni, hide); buildSea(world, uni, hide); buildMud(world, uni);
    buildSteam(world, uni, hide); buildGeyser(world, uni, hide);
    await step(0.7); const sm = sinterMat(world, uni); buildTerraces(world, sm, hide); buildRims(world, sm, hide); await step(0.85); buildRocks(world, uni, hide); buildPlay(world, uni, hide);
  },
};
