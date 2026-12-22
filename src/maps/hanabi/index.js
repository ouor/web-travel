import * as THREE from 'three';
import { Batch } from '../../lib/util.js';
import { U } from '../../lib/materials.js';
import * as P from '../../kit/props.js';
import { makeTerrain } from '../../kit/terrain.js';
import { BOUND, HOUSES, PLAZA, ROADS, SHRINE, WATER, height, meander, surface, wOf } from './layout.js';
import { Atlas, Festive } from './mats.js';
import { Fireworks, programme } from './fireworks.js';
import { buildRiver } from './river.js';
import { Lanterns } from './lanterns.js';
import { goldfish, paintStalls, steam, yatai } from './stalls.js';
import { bank, boat, laneLights, launchSite, paintSigns, redBridge, yagura } from './festival.js';
import { minka, railway, shrine } from './buildings.js';
import { buildPeople } from './people.js';
import { buildNature } from './nature.js';
import { buildSound } from './sound.js';

const E = Math.PI / 2;
// 서쪽 줄은 동쪽(+x)을, 동쪽 줄은 서쪽을 본다. 동쪽 가운데는 춤마당으로 들어가는 길이라 비운다
const WEST = ['takoyaki', 'ringo', 'kingyo', 'yakisoba', 'omen', 'kakigori', 'corn', 'shateki', 'wataame', 'castella'], EAST = ['ramune', 'choco', 'ika', null, null, 'yoyo', 'okonomi', 'kuji', 'takoyaki', 'kakigori'];
const STALLS = [...WEST.map((kind, i) => ({ kind, x: -5, z: 47.6 - i * 3.72, rot: E })), ...EAST.map((kind, i) => ({ kind, x: 5, z: 47.6 - i * 3.72, rot: -E }))].filter((s) => s.kind);

export default {
  height, surface, roads: ROADS, seed: 815, bound: BOUND, snow: 0,
  spawn: { x: 0, z: 42, yaw: Math.PI },
  title: { from: [3.2, 5.6, 53], to: [-19.5, 12.6, 0] },
  times: ['night', 'dusk', 'day'],
  lighting: {
    night: { az: 156, el: 40, si: 0.75, hs: 0x5a72b8, hg: 0x3f4668, hi: 0.95, fog: 0x1b2748, fd: 0.0023, hi_: 0x0a1130, lo: 0x2c3c70, cloud: 0.3, exp: 1.2, toon: 0.44, snow: 0 },
    dusk: { az: 262, el: 9, si: 3.4, sun: 0xff9a5c, hs: 0x8a94cc, hg: 0x8a7a70, hi: 1.05, fog: 0x8f7f9c, fd: 0.0022, hi_: 0x2a4488, lo: 0xe59a80, lamp: 0.85, cloud: 0.55, exp: 1, snow: 0 },
    day: { az: 205, el: 56, si: 3.1, sun: 0xfff3dc, hs: 0x9cc4f2, hg: 0x7f8a5c, hi: 1.15, fog: 0xb4cde0, fd: 0.0017, hi_: 0x2f78cc, lo: 0xbcd9ee, cloud: 0.5, exp: 0.92, snow: 0 },
  },
  weather: { snow: 0, wind: 0.55, breath: false },
  places: [{ n: '노점 거리', x: 0, z: 34, r: 14 }, { n: '춤마당 망루', x: PLAZA.x, z: PLAZA.z, r: 11 }, { n: '강둑 관람석', x: 0, z: -6, r: 9 }, { n: '붉은 다리', x: -42, z: meander(-42) - 36, r: 13 }, { n: '강 건너 관람석', x: -10, z: -64, r: 16 }, { n: '하나카와 신사', x: SHRINE.x, z: SHRINE.z, r: 13 }, { n: '하나카와역', x: 62, z: 34, r: 11 }, { n: '반딧불이 논', x: -48, z: 38, r: 16 }, ...HOUSES.map((h) => ({ n: h.name, x: h.x, z: h.z - 5, r: 7 }))],

  async build({ world, trail, step }) {
    const { r, scene } = world, F = new Festive(world), A = new Atlas(F), ctx = { world, F, A, r, uTime: U.uTime, steam: [], stalls: STALLS, bpm: 96, pic: paintStalls(A), sign: paintSigns(A) };
    ctx.wm = F.patch(world.own(new THREE.MeshStandardMaterial({ color: 0x2a4048, roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.82, vertexColors: true })), 'pool'); ctx.wm.userData.noCast = true;
    await step(0.04); const ground = makeTerrain(world, trail, { dense: 120, segments: 380, look: { ground: [0x39521f, 0x5d7434], path: 0x857a68, soil: 0x6a5640, rock: [0x4a4a3c, 0x6a6a52], bump: 0.5 }, patches(blob) { for (let i = 0; i < 90; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * PLAZA.r * 0.95; blob(PLAZA.x + Math.cos(a) * q, PLAZA.z + Math.sin(a) * q, 3, '150,20,0'); } for (let i = 0; i < 90; i++) blob(r.range(-7.5, 7.5), r.range(10, 56), 2.6, '90,14,0'); for (let i = 0; i < 60; i++) blob(r.range(-11, 11), r.range(84, 104), 3, '110,20,0'); for (const h of HOUSES) for (let i = 0; i < 14; i++) blob(h.x + r.range(-6, 6), h.z + r.range(-7, -3), 2, '110,20,0'); } });
    F.patch(ground.material, 'land'); await step(0.16);
    const fw = (ctx.fw = new Fireworks(world)), river = (ctx.river = buildRiver(world, fw)), L = (ctx.L = new Lanterns(world, F, U.uTime));
    await step(0.2); const lots = []; let B = new Batch(); ctx.B = B; const fish = []; for (const [i, s] of STALLS.entries()) { const q = yatai(ctx, s); s.hot = ['takoyaki', 'yakisoba', 'okonomi', 'ika', 'corn'].includes(s.kind); lots.push(q); if (s.kind === 'kingyo') fish.push(q.q.o); if (i % 5 === 4 || i === STALLS.length - 1) { B.build(scene); ctx.B = B = new Batch(); await step(0.2 + i * 0.012); } } goldfish(world, F, fish, U.uTime); steam(world, ctx.steam, U.uTime, fw);
    laneLights(ctx); const drum = yagura(ctx), seats = bank(ctx); for (const q of seats) world.addSeat({ ...q, get off() { return world.folk.visible; } }); await step(0.46); // 사람을 켜면 돗자리에는 먼저 온 사람이 앉아 있다
    redBridge(ctx); seats.push(...boat(ctx, { x: 15, w: -33, rot: 0.12 }), ...boat(ctx, { x: -19, w: -40, rot: -0.08, len: 8 })); launchSite(ctx); await step(0.54);
    shrine(ctx); await step(0.62); railway(ctx); for (const h of HOUSES) minka(ctx, h); for (const h of [{ x: 96, z: 36, rot: -1.9, seed: 21 }, { x: 108, z: 14, rot: -1.2, seed: 22, thatch: true }, { x: -92, z: 34, rot: 1.4, seed: 23 }, { x: -58, z: -104, rot: 0.3, seed: 24, thatch: true }, { x: 98, z: -96, rot: -0.4, seed: 25 }]) minka(ctx, h, true); await step(0.72);
    P.powerLine(world, [[-79, 58.6, Math.PI], [-54, 59.6, Math.PI], [-29.5, 58.8, Math.PI], [-11.5, 53.2, -2.4]]); P.powerLine(world, [[14.5, 53, 2.6], [31, 51, Math.PI], [50.5, 46.5, 2.4]]);
    P.truck(world, { x: -13.5, z: 51.5, rot: 1.45, color: 0xe9ecea, plate: '花川 815' }); P.truck(world, { x: 15, z: 45.5, rot: -1.75, color: 0x3568a8, plate: '花川 27' }); P.truck(world, { x: -12, z: -116, rot: 0.5, color: 0xe9ecea, plate: '花川 31' });
    await step(0.78); buildNature(ctx); await step(0.92); buildPeople(ctx, { seats, stalls: lots, drum }); L.build(); buildSound(ctx, drum);
    F.bake(); A.tex.needsUpdate = true; river.addLamps([...world.lights, ...L.all].filter((l) => { const w = wOf(l.p.x, l.p.z); return l.p.y > WATER + 0.6 && w > -78 && w < 6; }));
    const show = programme(fw); world.onUpdate((c) => { F.u.uLamp.value = c.T.lamp; A.mat.emissiveIntensity = 0.02 + 0.3 * c.T.lamp; show(c); fw.update(c); });
   
  },
};
