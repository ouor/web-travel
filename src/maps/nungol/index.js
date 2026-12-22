import { polyDist, V3 } from '../../lib/util.js';
import { buildHouse } from '../../kit/houses.js';
import { houseFootprints, inYard, roadFootprints, yardPatches } from '../../kit/ground.js';
import { dog, magpies } from '../../kit/animals.js';
import { GroundCover, guardianTree, persimmons, Woods } from '../../kit/nature.js';
import * as P from '../../kit/props.js';
import { makeTerrain } from '../../kit/terrain.js';
import { stream } from '../../kit/water.js';
import { height, HOUSES, PADDIES, ROADS, STREAM, WATER_Y } from './layout.js';

export default {
  height, roads: ROADS,
  bound: { x: 0, z: 4, rx: 74, rz: 100 },
  spawn: { x: 8.4, z: 50, yaw: Math.PI },
  times: ['dusk', 'night', 'day'],
  places: [
    { n: '눈골마을 어귀', x: 9, z: 52, r: 9 }, { n: '돌다리', x: 7, z: 38, r: 6 }, { n: '느티나무 쉼터', x: 13, z: 14, r: 10 },
    ...HOUSES.map((h) => ({ n: h.name, x: h.x, z: h.z, r: 8 })),
    { n: '솔바람 정자', x: 0, z: -84, r: 9 }, { n: '버스 정류장', x: 17, z: 69, r: 5 }, { n: '비닐하우스', x: 34, z: 80, r: 11 }, { n: '겨울 논', x: -26, z: 67, r: 20 },
  ],

  async build({ world, trail, step }) {
    await step(0.02); makeTerrain(world, trail, { patches(blob, r) { yardPatches(blob, r, HOUSES); for (let i = 0; i < 14; i++) blob(13 + r.range(-5, 5), 13 + r.range(-5, 5), r.range(1.5, 3), '70,12,0'); blob(7.5, 7.5, 2.2, '120,220,0'); } });
    stream(world, { path: STREAM, y: WATER_Y });
    for (const [i, h] of HOUSES.entries()) { await step(0.15 + i * 0.05); buildHouse(world, h); }
    await step(0.66); const perches = props(world);
    await step(0.8); nature(world);
    dog(world, { x: 8.7, z: 10.9 }); magpies(world, [...perches, V3(-15, height(-15, -1.9) + 1.98, -1.9), V3(22.5, height(21, -22) + 1.4, -14.8)]);
    world.seed(12); roadFootprints(world); houseFootprints(world, HOUSES);
  },
};

function props(world) {
  world.seed(99);
  P.stoneBridge(world, { x: 7, z: 38, rot: -0.12 });
  P.pavilion(world, { x: 0, z: -84, name: '솔바람정' }); P.pagoda(world, { x: 6.2, z: -83 });
  P.busStop(world, { x: 17.6, z: 69, rot: -Math.PI / 2 + 0.04, lines: ['눈골마을', '하루 네 번 · 막차 18:40'] }); P.busSign(world, { x: 14.1, z: 66.2 });
  P.nameStone(world, { x: 13.4, z: 49.5, rot: -0.25, name: '눈골마을' });
  P.jangseung(world, { x: 4.2, z: 50.6, rot: 0.5, text: '천하대장군', color: 0x9c7552 }); P.jangseung(world, { x: 4.0, z: 53, rot: 0.5, text: '지하여장군', color: 0xa98260 });
  for (const [x, z, h] of [[2.6, 48.7, 4.6], [2.2, 51.6, 5.3], [2.9, 54.6, 4.2]]) P.sotdae(world, { x, z, h });
  const perches = P.powerLine(world, P.polesAlong(ROADS[0].pts, {
    keep: (p) => p.z > -74 && p.z < 128, offset: (p) => (p.z < 30 && p.z > 0 ? 3.6 : 3.4), side: (p) => (p.z > 40 || p.z < -30 ? 1 : -1) * (p.dz < 0 ? 1 : -1),
    adjust(c) { if (Math.abs(c.z - 38) < 7) c.z = c.z > 38 ? 46 : 30; if (Math.abs(c.z - 69) < 4) c.z = 63.5; }, // 개울과 정류장을 비켜 세운다
  }));
  P.truck(world, { x: 25.6, z: 28.6, rot: 0.2, plate: '눈골 81' });
  P.greenhouse(world, { x: 35, z: 76.4, seed: 1 }); P.greenhouse(world, { x: 35, z: 84, seed: 2 });
  P.campfire(world, { x: 7.5, z: 7.5 }); P.woodpile(world, { x: 4.9, z: 10.4, rot: 0.4 });
  for (const [x, z, scale, rot] of [[17.5, 9.2, 1, -2.4], [18.6, 10.2, 0.68, -2.7], [-26.2, -3.6, 0.85, 0.3], [30.3, 1.5, 0.8, -1.2]]) P.snowman(world, { x, z, scale, rot });
  P.well(world, { x: -8.6, z: -4.4 });
  return perches.slice(1, 6);
}

function nature(world) {
  const { roadDist, edge } = world, inPaddy = (x, z) => PADDIES.some((c) => x > c.x0 - 1 && x < c.x1 + 1 && z > c.z0 - 1 && z < c.z1 + 1);
  const free = (x, z, pad) => roadDist(x, z) >= pad && polyDist(STREAM, x, z) >= 5.5 && !inYard(HOUSES, x, z, pad) && !inPaddy(x, z)
    && Math.hypot(x - 13, z - 14) >= 11 && Math.hypot(x, z + 84) >= 7 && !(Math.abs(x - 34) < 11 && Math.abs(z - 80) < 10) && Math.hypot(x - 17, z - 69) >= 5;
  world.seed(2024);
  const woods = new Woods(world), cover = new GroundCover(world);
  woods.forest({ area: [-105, 105, -125, 120], count: 620, where: (x, z) => { const e = edge(x, z); return e >= 0.72 && e <= 1.45 && free(x, z, 3.5); } });
  woods.horizon({ where: (x, z) => edge(x, z) >= 1.42 && roadDist(x, z) >= 5 && polyDist(STREAM, x, z) >= 9 });
  // 마을 안쪽 나무
  for (const [x, z, variant, scale] of [[-7, -19, 0, 1.0], [-11.5, 27.5, 1, 1.1], [11, -31, 2, 1], [32, -34, 0, 1.15], [-29.6, -27.6, 1, 1], [43.6, 11.5, 2, 1.05], [-47, 1, 0, 1.2], [21, 33, 1, 0.9], [-1, 46.6, 2, 1], [20, 57, 0, 0.9]]) woods.add('bare', x, z, { variant, scale });
  for (const [x, z, variant, scale] of [[-7.5, -81, 0, 1.1], [7, -88, 1, 1.2], [-4, -91, 2, 1.25], [9.5, -78, 0, 0.9], [-12, -60, 1, 1], [16, -36, 2, 0.95], [-46, -30, 1, 1.1], [1, 51, 2, 0.95]]) woods.add('pine', x, z, { variant, scale });
  woods.build();
  guardianTree(world, { x: 13, z: 14 });
  persimmons(world, [[-15.8, -6.2, 5], [-43, -20.5, 6], [23, -17, 7], [-27.6, 22, 8], [15.3, -52.2, 9]]);
  cover.banks({ path: STREAM, y: WATER_Y, clear: (p) => Math.abs(p.x - 7) <= 4 }); cover.field({ area: [-72, 72, -92, 92], count: 260, where: (x, z) => free(x, z, 0.6) }); cover.stubble(PADDIES); cover.build();
}
