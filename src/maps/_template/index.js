import { fbm, smoothPath, ss } from '../../lib/util.js';
import { buildHouse } from '../../kit/houses.js';
import { composeHeight, houseFootprints, housePads, inYard, roadFootprints, yardPatches } from '../../kit/ground.js';
import { Woods } from '../../kit/nature.js';
import * as P from '../../kit/props.js';
import { makeTerrain } from '../../kit/terrain.js';

// x 동쪽, z 남쪽, 단위 미터
const HOUSES = [{ name: '외딴집', type: 'giwa', x: -14, z: 0, yw: 7.5, yd: 7, rot: Math.PI / 2, bays: 4, seed: 1, gate: 'open', gx: 0 }];
const ROADS = [{ w: 2, main: true, pts: smoothPath([[0, 90], [2, 40], [0, 0], [-2, -40]]) }];
const base = (x, z) => { const r = Math.hypot(x, z), m = ss(50, 200, r); return m * (12 + 60 * fbm(x * 0.012, z * 0.012, 5)); };
const height = composeHeight({ base, roads: ROADS, pads: housePads(HOUSES) });

export default {
  height, roads: ROADS, // 필수: 지형 높이 함수
  bound: { x: 0, z: 0, rx: 60, rz: 60 }, // 필수: 걸어 다닐 수 있는 타원
  spawn: { x: 1, z: 30, yaw: Math.PI }, // 필수: 출발점. yaw 는 바라보는 방향(π = 북쪽)
  places: HOUSES.map((h) => ({ n: h.name, x: h.x, z: h.z, r: 8 })),
  // 선택: seed, times, lighting, weather → docs/확장하기.md

  async build({ world, trail, step }) {
    await step(0.1); makeTerrain(world, trail, { patches: (blob, r) => yardPatches(blob, r, HOUSES) });
    await step(0.4); HOUSES.forEach((h) => buildHouse(world, h)); P.lampPost(world, { x: 4, z: 20, rot: -Math.PI / 2 }); P.snowman(world, { x: 5, z: 12 });
    await step(0.7); const { edge, roadDist } = world, woods = new Woods(world);
    woods.forest({ area: [-90, 90, -90, 90], count: 400, where: (x, z) => edge(x, z) > 0.7 && edge(x, z) < 1.5 && roadDist(x, z) > 3 && !inYard(HOUSES, x, z, 2) });
    woods.horizon({ where: (x, z) => edge(x, z) > 1.45 && roadDist(x, z) > 5 }); woods.build();
    roadFootprints(world); houseFootprints(world, HOUSES);
  },
};
