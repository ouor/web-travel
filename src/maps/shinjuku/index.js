import { V3 } from '../../lib/util.js';
import { Y, FLIGHTS, buildSolids, flightY } from './layout.js';
import { LightMap, Zone, addMirror, makeLook } from './look.js';
import { drawLed, makeArt } from './art.js';
import { buildConcourse, runClocks, runGates } from './concourse.js';
import { buildStreet } from './street.js';
import { buildPlatform } from './platform.js';
import { buildTrains } from './trains.js';
import { buildPeople } from './people.js';
import { flight, runEscalators } from './things.js';

const START = { rush: 18 * 3600 + 41 * 60 + 20, last: 24 * 60 + 40 }; // 시간대마다 역 시계가 시작하는 시각
const INDOOR = { base: 'night', si: 0.25, az: 190, el: 78, sun: 0xfffaf0, fog: 0x0d1220, fd: 0.0004, hi_: 0x070a16, lo: 0x3a2f4e, glow: 0x4a3f60, star: 0, cloud: 0.5, snow: 0, moon: 0 };
const NOTE = { rush: 'ただいま混雑しています。足元にご注意ください。　Please mind the gap between the train and the platform.　黄色い点字ブロックの内側でお待ちください。', last: '本日の最終電車です。お乗り遅れのないようご注意ください。　This is the last train of the day.　終電後は駅を閉鎖します。' };
const fwd = V3(), aim = V3();
/** 엔진의 카메라는 가장 낮은 바닥만 안다. 계단을 내려갈 때 디딤판 속으로 들어가지 않게 들어 올리고, 보던 곳을 그대로 바라본다 */
function overStairs(camera, p) {
  const c = camera.position; let g = -1e9; for (const f of FLIGHTS) if (p.y > f.top - 6.6 && p.y < f.top + 1.5) g = Math.max(g, flightY(f, c.x, c.z)); if (c.y > g + 0.5) return;
  camera.getWorldDirection(fwd); const d = Math.hypot(p.x - c.x, p.z - c.z) / Math.max(0.05, Math.hypot(fwd.x, fwd.z)); aim.copy(c).addScaledVector(fwd, d); c.y = g + 0.5; camera.lookAt(aim);
}
const hm = (t) => `${String(Math.floor(t / 3600) % 24).padStart(2, '0')}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}`;

export default {
  height: () => Y.bed, ceiling: 22, snow: 0, // 날 수 있는 높이는 선로 바닥에서 잰다. 광장에서 8.8m 위까지
  seed: 17,
  bound: { x: -42, z: 0, rx: 98, rz: 26, rect: true },
  spawn: { x: -57.5, z: 1.7, y: Y.hall, yaw: Math.PI / 2 },
  title: { from: [-61.5, -4.15, 3.2], to: [-46, -4.55, -3.4] },
  times: ['rush', 'last'],
  lighting: {
    rush: { ...INDOOR, label: '퇴근길', icon: 'dusk', toon: 0.52, hs: 0xfffcf2, hg: 0xd6d2c8, hi: 0.92, exp: 1.0, lamp: 1 },
    last: { ...INDOOR, label: '막차', icon: 'night', toon: 0.4, hs: 0xe9f0ea, hg: 0x9c9a98, hi: 0.62, exp: 1.02, lamp: 0.55 },
  },
  weather: { snow: 0, wind: 0, breath: false },
  surface: () => 'hard',
  places: [
    { n: '신주쿠역 서쪽 출구', x: -112, z: 0, r: 13, y: Y.street }, { n: '지하 통로', x: -82, z: 0, r: 9, y: Y.hall }, { n: '중앙 개찰구', x: -30, z: 0, r: 7, y: Y.hall }, { n: '서서 먹는 소바집', x: -44.6, z: -14, r: 4, y: Y.hall }, { n: '빵집', x: -65, z: -14, r: 4, y: Y.hall }, { n: '도시락 가게', x: 1, z: 12, r: 5, y: Y.hall },
    { n: '중앙 대합실', x: -55, z: 0, r: 9, y: Y.hall }, { n: '환승 통로', x: 6, z: 0, r: 16, y: Y.hall }, { n: '순환선 승강장', x: 0, z: 0, r: 30, y: Y.plat },
  ],

  async build({ world, step }) {
    await step(0.05); const art = makeArt(world); await step(0.2);
    const look = makeLook(world, art), lm = new LightMap(), k = { world, art, look, lm, S: buildSolids(world), zone: () => new Zone(look), flights: FLIGHTS, escalators: [], clocks: [], steam: [], clock: { t: START.rush } };
    const hall = buildConcourse(k); await step(0.4); const street = buildStreet(k); await step(0.5); const plat = buildPlatform(k), stairs = FLIGHTS.map((f, i) => { const Z = k.zone(); flight(k, Z, f, i); return Z; });
    await step(0.62); for (const Z of [...hall, ...street, ...plat, ...stairs]) Z.build(world.scene);
    await step(0.72); [look.u.tLight.value, look.u.tSpill.value] = lm.textures(world); buildTrains(k); await step(0.84); buildPeople(k); runEscalators(k); runGates(k); runClocks(k); const level = addMirror(world, look);

    // ── 시간대에 따라 바뀌는 빛, 시계, 전광판
    const { u } = look, white = { r: 0.9, g: 0.9, b: 0.88 }; let tod = null, led = 0, puff = 0;
    world.onUpdate(({ dt, time, player, camera, sound, live, parts, timeOfDay }) => {
      const last = timeOfDay === 'last', want = last ? [0.62, 0.02, 0.8] : [0.74, 0.7, 0.95], e = tod === null ? 1 : 1 - Math.exp(-2.2 * dt); [u.uA, u.uB, u.uS].forEach((o, i) => { o.value += (want[i] - o.value) * e; });
      if (tod !== timeOfDay) { k.clock.t = START[timeOfDay] ?? START.rush; tod = timeOfDay; led = 0; } k.clock.t += dt; u.uP.value.copy(player.pos); u.uNear.value = live ? 1 : 2.6; if (live) overStairs(camera, player.pos); level(camera);
      if ((led -= dt) <= 0) { // 전광판은 1초에 네 번이면 충분하다
        led = 0.25; const blink = Math.floor(time * 2) % 2, ride = k.trains.find((T) => T.phase === 'ride');
        const rows = k.trains.map((T) => { const soon = T.phase === 'dwell' && T.t > T.len - 7; return { no: T.n, dest: T.n === 1 ? '渋谷・品川 方面' : '池袋・上野 方面', time: hm(k.clock.t + (T.phase === 'gone' ? (last ? 26 : 9) - T.t + 35 : 20)), hot: T.phase !== 'gone', state: { gone: last ? '最終' : '各駅', in: 'まもなく', dwell: soon ? (blink ? '発車' : '') : '到着', out: '発車', ride: '発車' }[T.phase] }; });
        drawLed(art, { rows, note: NOTE[last ? 'last' : 'rush'], shift: time * 150, clock: hm(k.clock.t), car: ride ? ['次は  Next', ride.t > 13 ? '新宿  Shinjuku' : '環状線 一周中'] : ['ただいま  Now at', '新宿  Shinjuku'], dest: last ? ['環状線 最終', '環状線 最終'] : ['環状線 渋谷方面', '環状線 上野方面'] });
      }
      if ((puff -= dt) <= 0) { puff = 0.3; for (const p of k.steam) if (p.distanceTo(player.pos) < 22) parts.emit({ p, v: V3((Math.random() - 0.5) * 0.1, 0.35, 0.05), life: 1.8, s0: 0.12, s1: 0.7, c: white, a: 0.16 }); }
      if (live && !last && player.pos.y > -7 && player.pos.y < -4 && Math.random() < dt * 0.5) { const g = Math.max(0, 1 - Math.hypot(player.pos.x + 28, player.pos.z) / 26); if (g > 0) { sound.tone(1960, 0.08, 0.018 * g, { type: 'square' }); sound.tone(2350, 0.12, 0.015 * g, { type: 'square', at: 0.09 }); } }
    });
    // 환기 소리, 웅성거림, 길거리 소음
    const inside = (p) => (p.y < -3 ? 1 : 0.25); world.noise({ type: 'lowpass', f: 190, q: 0.6, gain: (p) => 0.035 * inside(p) }); world.noise({ type: 'bandpass', f: 1300, q: 0.4, gain: (p) => 0.008 * inside(p) }); world.noise({ type: 'bandpass', f: 520, q: 0.5, gain: (p) => (p.y > -2.5 ? 0.05 : p.x < -88 ? 0.015 : 0) });
    for (const [f, a] of [[420, 1.7], [760, 2.3], [1150, 3.1]]) world.noise({ type: 'bandpass', f, q: 2.2, gain: (p, t) => Math.min(1, k.crowd(p) / 9) * (0.03 + 0.02 * Math.sin(t * a) * Math.sin(t * a * 0.37 + f)) * (420 / f) ** 0.5 });
  },
};
