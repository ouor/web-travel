import { fbm, smoothPath, ss } from '../../lib/util.js';
import { buildHouse } from '../../kit/houses.js';
import { composeHeight, houseFootprints, housePads, inYard, lakeCut, roadFootprints, yardPatches } from '../../kit/ground.js';
import { dog } from '../../kit/animals.js';
import { GroundCover, Woods } from '../../kit/nature.js';
import * as P from '../../kit/props.js';
import { makeTerrain } from '../../kit/terrain.js';
import { frozenLake } from '../../kit/water.js';

const E = Math.PI / 2, LAKE = { x: 0, z: -12, rx: 34, rz: 25, y: -0.7 }, SHORE = (k) => Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * Math.PI * 2; return [LAKE.x + Math.cos(a) * LAKE.rx * k, LAKE.z + Math.sin(a) * LAKE.rz * k]; });
const HOUSES = [
  { name: '호숫가 민박', type: 'choga', x: -47, z: -8, yw: 7, yd: 7, rot: E, bays: 3, seed: 21, gate: 'twig', gx: 1 },
  { name: '물안개 산장', type: 'modern', x: 48, z: -16, yw: 7.4, yd: 7, rot: -E, seed: 22, roof: 0x7a3a34, wall: 0xe6ddca, gate: 'open', gx: 0 },
  { name: '어부의 집', type: 'giwa', x: 25, z: 37, yw: 7.5, yd: 7, rot: -E, bays: 4, seed: 23, gate: 'open', gx: 0 },
];
const ROADS = [
  { w: 2.0, main: true, pts: smoothPath([[-6, 130], [-2, 90], [3, 62], [2, 44], [-3, 28], [-1, 19]]) },
  { w: 1.4, pts: smoothPath([[-3, 28], [-22, 23], [-37, 10], [-39, -7]]) },
  { w: 1.4, pts: smoothPath([[-3, 28], [18, 23], [36, 7], [40, -14]]) },
  { w: 1.3, pts: smoothPath([[-39, -7], [-37, -30], [-18, -45], [0, -47]]) },
  { w: 1.3, pts: smoothPath([[2, 38], [10, 37], [17, 37]]) },
];
const FIRE = { x: -13, z: 20 }, PAVILION = { x: 0, z: -51 };

/** 사방이 산으로 막힌 분지 */
function base(x, z) {
  const r = Math.hypot(x, z * 0.92), m = ss(56, 200, r), ridge = 1 - Math.abs(fbm(x * 0.007 + 11, z * 0.007 - 3, 5) * 2 - 1);
  return 0.5 + 2.2 * ss(30, 60, r) + m * (16 + 62 * fbm(x * 0.012 - 7, z * 0.012 + 4, 5)) + ss(130, 380, r) * (40 + 170 * ridge * ridge);
}
const height = composeHeight({ base, roads: ROADS, cuts: [lakeCut(LAKE)], pads: [...housePads(HOUSES), { ...PAVILION, hx: 4, hz: 4, f: 6 }, { ...FIRE, hx: 2.5, hz: 2.5, f: 4 }] });

export default {
  height, roads: ROADS, seed: 7,
  bound: { x: 0, z: 0, rx: 72, rz: 82 },
  spawn: { x: 2, z: 44, yaw: Math.PI },
  times: ['night', 'dawn', 'day'],
  lighting: {
    night: { hi_: 0x060b24, lo: 0x2b3a70, cloud: 0.2, fd: 0.0052 },
    dawn: { base: 'dusk', label: '새벽', az: 118, el: 9, sun: 0xffb59a, hi_: 0x3d5c9c, lo: 0xf0b8b0, fog: 0xaaa6c4, glow: 0xffb8a0, lamp: 0.6, cloud: 0.45 },
  },
  weather: { snow: 0.55, wind: 0.6 },
  places: [{ n: '별빛호수', x: LAKE.x, z: LAKE.z, r: 20 }, { n: '모닥불 쉼터', ...FIRE, r: 5 }, { n: '별 보는 정자', ...PAVILION, r: 7 }, ...HOUSES.map((h) => ({ n: h.name, x: h.x, z: h.z, r: 8 }))],

  async build({ world, trail, step }) {
    await step(0.05); makeTerrain(world, trail, { patches(blob, r) { yardPatches(blob, r, HOUSES); for (let i = 0; i < 6; i++) blob(FIRE.x + r.range(-2, 2), FIRE.z + r.range(-2, 2), 2, '80,20,0'); blob(FIRE.x, FIRE.z, 2.2, '120,220,0'); } });
    frozenLake(world, LAKE);
    for (const [i, h] of HOUSES.entries()) { await step(0.25 + i * 0.1); buildHouse(world, h); }

    await step(0.6); P.jetty(world, { x: -1, z: 15, rot: Math.PI, length: 11, y: 0.12 });
    P.pavilion(world, { ...PAVILION, name: '별바라기' }); P.campfire(world, FIRE); P.woodpile(world, { x: -16.6, z: 21.5, rot: 0.9 });
    P.nameStone(world, { x: 6.8, z: 38.5 + 4, rot: -0.3, name: '별빛호수' }); P.truck(world, { x: 10.5, z: 32.5, rot: 1.35, color: 0xb9bec2, plate: '별빛 27' });
    for (const [x, z, rot] of [[-1.7, 53, E], [5.6, 31, -E], [-5.5, 19.5, 0.4], [-24, 25.5, Math.PI], [-40.6, 7, E], [38.5, 6, -E], [42, -5, -E], [-39.5, -27, E], [-15, -47.5, 0], [6, -46, 0]]) P.lampPost(world, { x, z, rot });
    for (const [x, z, scale, rot] of [[5, 6, 1, 0.3], [6.4, 5.2, 0.7, 0.1], [-35, 3, 0.85, -1]]) P.snowman(world, { x, z, scale, rot });

    await step(0.75); const { edge, roadDist } = world, woods = new Woods(world), cover = new GroundCover(world);
    const lake = (x, z) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz), near = (p, x, z, d) => Math.hypot(x - p.x, z - p.z) < d;
    const free = (x, z, pad) => roadDist(x, z) > pad && lake(x, z) > 1.12 && !inYard(HOUSES, x, z, pad) && !near(FIRE, x, z, 6) && !near(PAVILION, x, z, 6) && !near({ x: 10.5, z: 32.5 }, x, z, 5);
    woods.forest({ area: [-105, 105, -118, 118], count: 900, mix: [0.15, 0.75], where: (x, z) => edge(x, z) > 0.62 && edge(x, z) < 1.45 && free(x, z, 3) });
    woods.horizon({ where: (x, z) => edge(x, z) > 1.42 && roadDist(x, z) > 5 });
    for (const [x, z, variant, scale] of [[-9, 33, 0, 1.1], [9.5, 23.5, 1, 0.9], [-29, 29, 2, 1.1], [-8, -52, 1, 1], [8, -54, 0, 1.15]]) woods.add('fir', x, z, { variant, scale });
    woods.build(); cover.banks({ path: SHORE(1.03), y: LAKE.y, sides: [1], rocks: [-1.5, 1.5], reeds: [-0.5, 2], clear: (p) => Math.abs(p.x) < 5 }); cover.field({ area: [-66, 66, -76, 76], count: 260, where: (x, z) => free(x, z, 0.6) }); cover.build();
    dog(world, { x: -10.5, z: 23, coat: 'white' }); roadFootprints(world); houseFootprints(world, HOUSES);
  },
};
