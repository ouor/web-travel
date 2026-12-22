import { cat, crows } from '../../kit/animals.js';
import { U } from '../../lib/materials.js';
import { V3 } from '../../lib/util.js';
import { buildHalos, buildSmoke } from './air.js';
import * as C from './canal.js';
import { boilerHouse, engineHouse, engineNear } from './engine.js';
import { eastEnd, outskirts } from './far.js';
import { Geo } from './geo.js';
import { BOUND, BRIDGE, deck, half, height, inside, land, YARD } from './layout.js';
import { groundMat, S, signMat, tickLook, townMat, waterMat, buildSky } from './look.js';
import { dustLight, weaving } from './loom.js';
import { buildMirror } from './mirror.js';
import { RATE, train, viaduct } from './rail.js';
import { SignBook } from './signs.js';
import { Site } from './site.js';
import { waste } from './waste.js';
import { buildSound } from './sound.js';
import { hillside, market } from './town.js';
import { clockHands, foundry, gasworks, mills, staithe, wharf, yard } from './works.js';

export default {
  height, seed: 1842, snow: 0, bound: BOUND, ceiling: 95,
  spawn: { x: 40.4, z: 7.2, yaw: -Math.PI / 2 },
  title: { from: [72, 7, 4], to: [-20, 9.5, -4] },
  times: ['dusk', 'fog', 'night'],
  lighting: {
    dusk: { label: '등불 켜는 저녁', az: 246, el: 14, sun: 0xffb06a, si: 5.4, hs: 0xaeacba, hg: 0x8c7863, hi: 2.2, fog: 0xb0957a, fd: 0.0042, hi_: 0x5d6478, lo: 0xdcb58a, glow: 0xffa858, lamp: 0.72, star: 0, exp: 1.12, cloud: 0.62, toon: 0.4 },
    fog: { base: 'day', icon: 'fog', label: '안개 낀 새벽', az: 118, el: 24, sun: 0xf1e6d6, si: 0.42, hs: 0xc6ccce, hg: 0x8d877a, hi: 2.35, fog: 0xb9bdbb, fd: 0.0175, hi_: 0xa9b0b3, lo: 0xbfc2bf, glow: 0x6e675a, lamp: 0.8, exp: 1.05, cloud: 0.95, toon: 0.4 },
    night: { label: '가스등 밤', az: 232, el: 34, sun: 0xa9bde0, si: 1.3, hs: 0x5c6c92, hg: 0x4a3f38, hi: 0.95, fog: 0x2b2a33, fd: 0.0058, hi_: 0x0d1322, lo: 0x3d3742, glow: 0x8a94b4, lamp: 1, star: 0.25, exp: 1.25, cloud: 0.55, toon: 0.56 },
  },
  weather: { snow: 0, wind: 0.5, breath: false },
  places: [
    { n: '갑문', x: 60, z: 0, r: 12 }, { n: '무쇠 다리', x: BRIDGE.x, z: 0, r: 9 }, { n: '면화 부두', x: -24, z: 11, r: 14 }, { n: '직조실', x: -36, z: -18, r: 16 }, { n: '증기 기관실', x: -37, z: -34, r: 7 }, { n: '공장 마당', x: -20, z: -47, r: 13 }, { n: '주물 공장', x: 22, z: -42, r: 11 },
    { n: '시장 거리', x: -22, z: 36.5, r: 16 }, { n: '빨래 골목', x: -12, z: 68, r: 14 }, { n: '직공들의 언덕', x: -12, z: 102, r: 14 }, { n: '석탄 부두', x: -84, z: -12, r: 14 },
  ],
  surface(x, z, y) { if (Math.abs(z) < half(x) && y < land(x, z) - 0.4) return 'water'; const i = inside(x, z); if (i < 0 && ((x > 9 && z < -26) || x < -95 || x > 71)) return 'dirt'; if (i === 0 && y < 1) return 'wood'; if (i > 1 || (i < 0 && x > YARD.x0 && x < YARD.x1 && z < YARD.z1 && z > YARD.z0)) return 'dirt'; return 'hard'; },

  async build({ world, step }) {
    await step(0.03); const book = new SignBook(world), mats = { town: townMat(), ground: groundMat(), sign: signMat(book.tex), water: waterMat() }; Object.values(mats).forEach((q) => world.own(q));
    const s = new Site(world, mats, book); buildSky(world); await step(0.08); C.ground(world, mats); await step(0.14); C.channel(s, mats); C.lock(s); C.bridge(s); await step(0.2);
    world.seed(11); mills(s); await step(0.3); world.seed(12); weaving(s); await step(0.36); const eng = engineHouse(s, mats), heap = boilerHouse(s); await step(0.42); world.seed(13); yard(s, heap); wharf(s); staithe(s, heap); foundry(s, heap); waste(s, heap); gasworks(s); await step(0.52);
    const jib = C.crane(s, -18, 7.2, Math.PI - 0.5), load = C.fallRope(s, mats, jib.tip, 2.2, Geo); C.boat(s, -29, 3.55, { load: 'coal', name: 'boat' }); C.boat(s, -7.5, -3.6, { load: 'empty', ry: Math.PI, name: 'boat2', c: 0x3b1a16, c2: 0x1b3a2c }); C.boat(s, 25, 3.55, { load: 'cotton', name: 'boat2', c: 0x1c2a40 }); C.boat(s, -70, -3.5, { load: 'coal', ry: Math.PI });
    world.seed(14); market(s); await step(0.6); hillside(s); await step(0.68); world.seed(15); viaduct(s); const loco = train(s, mats); await step(0.74); outskirts(s); eastEnd(s); await step(0.82);
    s.light.bake(); await step(0.88); s.build(); buildSmoke(world, s.smokes); buildHalos(world, s.halos); await step(0.94); buildMirror(world); const dust = dustLight(world); clockHands(world, mats);
    cat(world, V3(-10.6, 0, -40.9), 2.6, 1.05); cat(world, V3(-13.7, land(-13.7, 63), 63), 1.2, 1); // 저울집 의자 곁, 빨래 골목
    crows(world, [V3(BRIDGE.x + BRIDGE.hw - 0.16, deck(-12) + 1.52, -12), V3(-40, 0, 7.4), V3(-16, land(-16, 38), 38), V3(-36, 0, -52)]);

    const st = { loom: 0, eng: 0 }; buildSound(world, st); let seen = null; world.train = loco;
    world.onUpdate(({ dt, time, player, live, sound, T, camera }) => {
      st.loom += dt * 10.5; st.eng += dt * RATE; S.uLoom.value = st.loom; S.uEng.value = st.eng; S.uFire.value = 0.85 + 0.1 * Math.sin(time * 7.3) * Math.sin(time * 4.1); tickLook(T); s.light.shade(U.uSunDir.value);
      if (player.vrm !== seen) { seen = player.vrm; world.outlines = []; world.avatar = []; player.root.traverse((o) => { if (o.isMesh) world.avatar.push(o); for (const q of [o.material ?? []].flat()) if (q.isOutline) world.outlines.push(q); }); } // 캐릭터도 물에 비친다. 비친 모습에 외곽선은 없다
      world.where = player.pos; const p = camera?.position ?? player.pos, c = inside(p.x, p.z); world.indoors = c === 0 && p.y < 4.4; if (s.rooms.mill) s.rooms.mill.visible = p.y < 9 && Math.hypot(Math.max(0, -62 - p.x, p.x + 10), Math.max(0, -26.5 - p.z, p.z + 9.5)) < 34; dust(p); eng.grp.visible = Math.hypot(p.x + 37, p.z + 34) < 70; eng.update(st.eng, live ? engineNear(player.pos) : 0, sound);
      load.rotation.set(Math.sin(time * 0.9) * 0.025, Math.sin(time * 0.23) * 0.35, Math.sin(time * 0.77 + 1) * 0.03);
    });
  },
};
