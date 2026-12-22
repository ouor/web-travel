import { clamp, ss } from '../../lib/util.js';
import { U } from '../../lib/materials.js';
import { buildAlley } from './alley.js';
import { interiors, posters, SignBook } from './atlas.js';
import { Town } from './buildings.js';
import { Site } from './geo.js';
import { ALLEY, CROSS, height, hill, inPark, kerb, MAIN, PARK, PLAZA } from './layout.js';
import { buildMirror } from './mirror.js';
import { buildPark } from './park.js';
import { buildPeople } from './people.js';
import { beacons, planTown, skyline } from './plan.js';
import { buildPlaza } from './plaza.js';
import { screenMat } from './screens.js';
import * as K from './shade.js';
import { SIGNALS, tickSignals } from './signal.js';
import { buildGround, buildStreet, plantTrees } from './street.js';
import { buildTraffic } from './traffic.js';

export default {
  height, seed: 2024, snow: 0,
  bound: { x: 0, z: 0, rx: 346, rz: 93, rect: true },
  spawn: { x: -291.5, z: 23.2, yaw: Math.PI / 2 },
  title: { from: [-297, 5.4, 11], to: [-236, 15, -9] },
  times: ['night', 'dusk', 'day'],
  lighting: {
    night: { az: 205, el: 38, si: 0.3, sun: 0x9fb4ff, hs: 0x44508c, hg: 0x4a3f58, hi: 0.42, hi_: 0x070a1c, lo: 0x2c2a4a, fog: 0x181a30, glow: 0x6a78b8, fd: 0.0017, star: 0.35, cloud: 0.42, exp: 1.12, toon: 0.54 },
    dusk: { az: 262, el: 7, si: 2.6, sun: 0xff9d63, hs: 0x7f8cc4, hg: 0x8f7f98, hi: 0.95, hi_: 0x2a3f80, lo: 0xdba192, fog: 0x8c7a98, glow: 0xff9a5a, fd: 0.0017, lamp: 0.72, exp: 1.0, toon: 0.4, cloud: 0.5 },
    day: { az: 260, el: 42, si: 3.2, hi: 2.1, hs: 0xc6d2e2, hg: 0xe2d8ca, fd: 0.0014, lamp: 0.04, fog: 0xb4c7da, hi_: 0x3f7cc4, lo: 0xc6d9ea, cloud: 0.45 },
  },
  weather: { wind: 0.5, breath: false },
  places: [
    ...CROSS.map((c) => ({ n: `${c.name} 사거리`, x: c.x, z: 0, r: c.w + 13 })), { n: '별빛먹자골목', x: ALLEY.x, z: -46, r: 17 }, { n: '선정릉', x: PARK.tomb.x - 6, z: -56, r: 26 }, { n: '파도 광장', x: (PLAZA.x0 + PLAZA.x1) / 2, z: -36, r: 17 }, { n: '테헤란로 언덕길', x: -20, z: 0, r: 32 },
  ],
  surface(x, z, y) { if (y < hill(x) - 0.25) return 'hard'; if (kerb(x, z) > 0 && inPark(x, z)) return Math.abs(z + 34) < 1.1 || (z > -57 && Math.abs(x - PARK.gate - (PARK.tomb.x - PARK.gate) * ss(34, 52, -z)) < 1.6) ? 'dirt' : 'grass'; return kerb(x, z) > 0 && Math.abs(z) < 24 && Math.sin(x * 1.7) * Math.sin(x * 0.31 + z) > 0.72 ? 'leaves' : 'hard'; },

  async build({ world, step }) {
    await step(0.03); const book = new SignBook(world), [back, front] = interiors(world), ads = posters(world), { S } = K; await step(0.08);
    const mats = { city: K.cityMat(), cityP: K.cityProxy(), facade: K.facadeMat(), facadeP: K.facadeProxy(), shop: K.shopMat(back, front), shopP: K.shopProxy(back), road: K.roadMat(), pave: K.paveMat(), screen: screenMat(ads) };
    const site = new Site(world, book, mats), town = Object.assign(new Town(site), { beacons: [], uniforms: { ...S, uTime: U.uTime } });
    buildGround(world, mats); await step(0.15); planTown(town); await step(0.35); skyline(town); await step(0.42); buildPlaza(town); buildAlley(town); await step(0.5); buildPark(site); await step(0.6); buildStreet(site); plantTrees(site, town.extraTrees); await step(0.72);
    tickSignals(0); buildTraffic(site); await step(0.8); buildPeople(site); beacons(town); await step(0.86);
    site.bakeLight(); await step(0.9); site.build(); book.settle('선정릉서울과조선왕밤산책로열림다정한방옷장너머별주막'); buildMirror(world, hill); Object.values(mats).forEach((m) => world.own(m)); await step(0.97);

    let seen = null; world.onUpdate(({ player }) => { if (player.vrm !== seen) { seen = player.vrm; player.root.traverse((o) => o.layers.enable(1)); } }); // 캐릭터도 웅덩이에 비친다
    world.onUpdate(({ T, time }) => { S.uLamp.value = T.lamp; S.uWet.value = clamp((T.lamp - 0.3) * 1.43); tickSignals(time); });
    // 소리: 차 소리는 찻길에서, 웅성거림은 골목과 교차로에서 커진다
    const road = (p) => { let d = Math.max(0, Math.abs(p.z) - MAIN); for (const c of CROSS) d = Math.min(d, Math.max(0, Math.abs(p.x - c.x) - c.w)); return clamp(1 - d / 45); };
    world.noise({ type: 'lowpass', f: 190, q: 0.5, gain: (p, t) => 0.15 * road(p) ** 1.5 * (0.8 + 0.2 * Math.sin(t * 0.5)) }); world.noise({ type: 'bandpass', f: 950, q: 0.6, gain: (p, t) => 0.035 * road(p) ** 2 * (0.55 + 0.45 * Math.sin(t * 0.37) * Math.sin(t * 0.21)) });
    world.noise({ type: 'bandpass', f: 520, q: 1.6, gain: (p, t) => world.folk.visible * (0.05 * clamp(1 - Math.hypot(p.x - ALLEY.x, (p.z + 56) * 0.5) / 22) + 0.014 * clamp(1 - Math.abs(p.x + 240) / 60)) * (0.75 + 0.25 * Math.sin(t * 3.1) * Math.sin(t * 1.3)) });
    let beep = 0; world.onUpdate(({ dt, live, player, sound }) => { // 보행 신호 안내음
      if (!live || (beep -= dt) > 0) return; beep = 0.75; const p = player.pos; CROSS.forEach((c, i) => { const u = Math.abs(p.x - c.x) - c.w, v = Math.abs(p.z) - MAIN, d = Math.hypot(Math.max(0, u - 9), Math.max(0, v - 9)); if (d > 9) return; const s = SIGNALS[i], g = 0.022 * (1 - d / 9); if (s.walkZ > 0) { sound.tone(1180, 0.12, g); sound.tone(940, 0.2, g, { at: 0.16 }); } else if (s.walkX > 0) sound.tone(1560, 0.09, g * 0.8, { slide: 1900 }); });
    });
  },
};
