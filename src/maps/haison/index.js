import * as THREE from 'three';
import { cat, crows } from '../../kit/animals.js';
import { NOISE, U } from '../../lib/materials.js';
import { Batch, gridGeo, M, rockGeo, V3 } from '../../lib/util.js';
import { buildZones, makeTiles } from './build.js';
import { creek, fieldWalls, ground, roadPaint } from './ground.js';
import { home, kura, ruin, school, shop, thatch } from './houses.js';
import { BOUND, creekDist, grove, height, inField, onStair, ROADS, TOP } from './layout.js';
import { ghostFox, haunt, wanderer } from './life.js';
import { makeLook } from './look.js';
import { mist } from './mist.js';
import { plant, Vines } from './plants.js';
import { shrine, stairs } from './shrine.js';
import * as V from './village.js';

/** 구멍 난 지붕으로 떨어지는 빛 */
function skylight(world, p) {
  const u = { uTime: U.uTime, k: { value: 1 }, c: { value: new THREE.Color() } };
  const g = gridGeo(24, 1, (a, b) => { const A = a * Math.PI * 2, R = 0.95 - b * 0.3; return [Math.cos(A) * R + b * 0.5, b * 3.6, Math.sin(A) * R * 0.8]; }, { orient: (b) => [b * 0.5, b * 3.6, 0] });
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u;varying vec3 n,v;void main(){u=uv;n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);v=normalize(q.xyz);gl_Position=projectionMatrix*q;}', fragmentShader: `uniform float uTime,k;uniform vec3 c;varying vec2 u;varying vec3 n,v;${NOISE}void main(){float e=pow(abs(dot(n,v)),1.6);gl_FragColor=vec4(c*e*(.5+.5*n2(vec2(u.x*22.,uTime*.15)))*smoothstep(0.,.12,u.y)*smoothstep(1.,.75,u.y)*k,1.);}` })); m.position.copy(p); m.renderOrder = 6; world.scene.add(m);
  world.onUpdate(({ T }) => { u.k.value = 0.17 + 0.06 * T.moon; u.c.value.copy(T.hs).lerp(T.sun, 0.5); });
}

export default {
  height, roads: ROADS, seed: 31, bound: BOUND, snow: 0,
  spawn: { x: 0.9, z: 62.5, yaw: Math.PI - 0.06 },
  title: { from: [-1.6, 1.55, 64.5], to: [0.6, 2.35, 44] },
  times: ['dusk', 'fog', 'night'],
  lighting: {
    dusk: { az: 248, el: 17, sun: 0xffb478, si: 5.4, hs: 0xa4b6dc, hg: 0x76705a, hi: 1.75, fog: 0xcbab9c, fd: 0.0068, hi_: 0x5a78b0, lo: 0xf6c29c, glow: 0xffb070, lamp: 0.42, exp: 1.2, cloud: 0.5, star: 0.05 },
    fog: { base: 'day', label: '안개 낀 아침', az: 120, el: 30, sun: 0xfff2dc, si: 1.7, hs: 0xc4d2d8, hg: 0x7c8268, hi: 2.1, fog: 0xc2cccb, fd: 0.019, hi_: 0xaebdc4, lo: 0xd0d8d6, glow: 0xe8e4d2, lamp: 0.16, exp: 1.14, cloud: 0.9 },
    night: { az: 205, el: 44, si: 2.1, hs: 0x6888c8, hg: 0x3a4a5c, hi: 1.7, fog: 0x24385a, fd: 0.009, hi_: 0x0a1630, lo: 0x34507e, cloud: 0.38, exp: 1.4 },
  },
  weather: { snow: 0, wind: 0.55, breath: false },
  places: [
    { n: '멈춘 버스 정류장', x: 5.4, z: 52, r: 5 }, { n: '다니구치 상점', x: 0, z: 36, r: 5.5 }, { n: '떠나온 집', x: 14, z: 26, r: 7 }, { n: '산길 분교', x: 38, z: 9, r: 11 }, { n: '묵은 다랑밭', x: -38, z: 36, r: 13 }, { n: '풀에 묻힌 묘지', x: -43, z: -17, r: 8 },
    { n: '여섯 지장보살', x: -4.5, z: -13.6, r: 5 }, { n: '대숲', x: 23, z: -25, r: 10 }, { n: '삼나무 돌계단', x: 0.5, z: -31, r: 7 }, { n: '붉은 도리이 길', x: 0.5, z: -67, r: 6 }, { n: '금줄 두른 신목', x: -10.4, z: -85, r: 5.5 }, { n: '버려진 여우 신사', x: 0, z: -88, r: 9 },
  ],
  surface(x, z, y) {
    if (y - height(x, z) > 0.12) return onStair(x, z, 0.3) || (z > -73 && z < -14) ? 'hard' : 'wood';
    if (onStair(x, z, 0.2) || (Math.abs(x) < 1.4 && z < -74 && z > -88.4)) return 'hard'; if (creekDist(x, z) < 1.1) return 'water'; if (grove(x, z) > 0.55) return 'leaves';
    const d = ROADS.map((R) => Math.min(...R.pts.map((p) => Math.hypot(p[0] - x, p[1] - z))) - R.w); if (d[0] < 0.6) return 'hard'; return Math.min(d[1], d[2]) < 0.6 && !inField(x, z) ? 'dirt' : 'grass';
  },

  async build({ world, step }) {
    const { scene } = world;
    await step(0.04); const L = makeLook(world); await step(0.12); ground(world); creek(world); roadPaint(world);
    await step(0.22); const tiles = makeTiles(L), vines = new Vines(L); world.seed(101); const H = home(world, L, tiles, vines); world.seed(102); ruin(world, L, tiles, vines);
    await step(0.3); world.seed(103); thatch(world, L, vines); world.seed(104); kura(world, L, tiles, vines); world.seed(105); const S = shop(world, L, tiles, vines);
    await step(0.38); world.seed(106); school(world, L, tiles, vines);
    await step(0.46); world.seed(107); V.busStop(world, L, vines); const perch = V.poles(world, L, vines); V.vending(world, L, vines); V.keiTruck(world, L, vines); V.jizo(world, L); V.graves(world, L); V.well(world, L, vines); V.bridge(world, L); V.scarecrows(world, L); const swing = V.yard(world, L, vines); V.roadside(world, L, vines);
    const B = new Batch(), stones = [21, 22, 23].map((q) => rockGeo(q, 1, 0.32)); fieldWalls(world, (x, y, z, s, r) => B.add(L.stone, r.pick(stones), M(x, y, z, r() * 0.4, r() * 6, r() * 0.4, s), r.pick([0xb8b4a8, 0x98948a, 0xc8c2b2]))); B.build(scene);
    await step(0.56); world.seed(108); stairs(world, L); await step(0.64); world.seed(109); shrine(world, L, tiles, vines); tiles.build(scene); vines.build(scene); buildZones(world);
    await step(0.72); world.seed(2024); plant(world, L); await step(0.92); world.seed(110); mist(world); skylight(world, H.shaft);
    const at = (x, z) => V3(x, height(x, z), z), up = V3(0, 0.16, 0);
    crows(world, [perch[2].clone().add(up), perch[3].clone().add(up), at(-4.4, 17.4), at(3.2, 33), at(4, -9), V3(-2.35, TOP + 5.1, -76.2)]); cat(world, S.cat, 1.4); ghostFox(world); wanderer(world); haunt(world, L, { chime: H.chime, swing });
  },
};
