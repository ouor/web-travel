import * as THREE from 'three';
import { V3, clamp, lerp, noise, ss } from '../../lib/util.js';
import { CARS, CYCLE, HALTS, LIGHT, STOPS, TUNNELS, areaAt, curve, state, timeAt } from './layout.js';
import { C } from './cabin.js';
import { E, backdrop, makeMats } from './outside.js';
import { Passing, buildBridges, buildCatenary, buildRails, buildTunnels } from './rail.js';
import { Scenery } from './scenery.js';
import { buildSections } from './sections.js';
import { buildStations } from './stations.js';
import { JourneySound } from './sound.js';
import { Train } from './train.js';
import { forget } from './models.js';
import { warm } from './warm.js';

const PLACE = { n: '서울역', x: 0, z: 0, r: 1e6 }, CROSSINGS = [3560, 10330], SCENE = 11610; // SCENE: 첫 화면에 보이는 물금 강가
const carAt = (z) => CARS.find((c) => Math.abs(z - c.z) < 10);

export default {
  height: () => 0, bound: { x: 0, z: 0, rx: 1.9, rz: 44, rect: true }, ceiling: 0.6, spawn: { x: 0, z: -6.6, yaw: Math.PI / 2 },
  title: { from: [0.55, 1.32, 14.4], to: [2.3, 1.02, 7.2] }, places: [PLACE], snow: 0, seed: 41, times: ['dusk', 'night', 'day'], lighting: LIGHT, weather: { snow: 0, wind: 0.08, breath: false },
  surface: (x, z) => (carAt(z)?.kind === 'cafe' ? 'wood' : 'hard'),

  async build({ world, trail, step }) {
    const stations = [...STOPS, ...HALTS].sort((a, b) => a.s - b.s); await step(0.02); const mats = makeMats(world, stations, () => step(0.05)); await mats.ready;
    const train = new Train(world), m = train.m, sky = backdrop(world, world.scene);
    warm(trail.r, [[mats.land, 'm'], [mats.solid, 'm', 'c', 'i'], [mats.leaf, 'c'], [mats.rails, 'm'], [mats.wire, 'm'], [mats.glow, 'i'], [mats.water, 'm'], [mats.tube, 'm'], [sky, 'm'],
      [m.paint, 'm', 'c', 'i'], [m.metal, 'm'], [m.print, 'm'], [m.glass, 'm'], [m.cloth, 'm', 'i'], [m.floor, 'm'], [m.wood, 'm'], [m.fabric, 'm', 'c'], [m.glow, 'm', 'c'], [m.screen, 'm']]);
    const L = new Scenery(world, mats), st = { ...state(0) };
    await step(0.12); buildRails(L); buildCatenary(L); await step(0.18); buildTunnels(L); buildBridges(L); buildStations(L); await step(0.24); buildSections(L); await step(0.4); await L.finish((k) => step(0.4 + k * 0.42));
    const passing = new Passing(world, L.root, mats); await step(0.86); train.build(); forget(); await step(0.96);
    for (const c of CARS) for (const d of [-7.6, -2.6, 2.6, 7.6]) world.lights.push({ p: V3(0, 2.2, c.z + d), i: 0.16, c: 0xffd9a8, r: -0.25 });
    const audio = new JourneySound(world, st, passing, CROSSINGS), q = import.meta.env.DEV ? new URLSearchParams(location.search) : null;

    // ── 시간: tau 하나가 여행 전체를 정한다
    let tau = timeAt(SCENE), begun = false, first = true, hold = false, rate = 1, v0 = 0, acc = 0, car = null, area = null, msgT = 0, base = null; PLACE.n = '서울역'; C.uTun.value.set(9e3, 9e3 + 1);
    const jump = (s, up = false) => { tau = timeAt(s, up); begun = true; state(tau, st); v0 = st.v; }; if (q?.has('s')) { jump(+q.get('s'), q.has('up')); hold = q.has('hold'); }
    if (import.meta.env.DEV) { window.trip = { jump, at: (t) => { tau = t; begun = true; }, get s() { return st.s; }, get v() { return st.v; }, get t() { return tau; }, get state() { return st; }, set hold(v) { hold = v; }, set rate(v) { rate = v; }, CYCLE, timeAt, L, train, passing, E, C, world }; world.own({ dispose() { delete window.trip; } }); }
    const day = new THREE.Color(), px = new THREE.Vector2();

    world.onUpdate(({ dt, time, player, live, sound, T, timeOfDay }) => {
      if (live && !begun) { begun = true; tau = STOPS[0].wait - 13; } if (!hold) tau = (tau + dt * rate) % CYCLE; state(tau, st); const { s, v } = st; const a = dt > 0 ? clamp((v - v0) / dt, -1.5, 1.5) * st.dir : 0; v0 = v; acc += (a - acc) * (1 - Math.exp(-3 * dt)); const rock = clamp(v / 30);
      // 흔들림: 객실은 가만히 두고 바깥을 아주 조금 기울인다
      E.uBend.value = curve(s); L.root.rotation.z = (noise(time * 0.9, 3) - 0.5) * 0.0052 * rock + curve(s) * 9; L.root.position.set((noise(time * 1.3, 8) - 0.5) * 0.028 * rock, (noise(time * 2.7, 5) - 0.5) * 0.013 * rock, 0);
      E.uBlur.value = Math.min(0.62, v / 60); E.uS.value = s; L.move(s, first); passing.move(s, first); for (const [p, e] of TUNNELS) if (s > p - 700 && s < e + 700) mats.tube.uniforms.uLen.value.set(e - p, 0); sky.uniforms.uSeaK.value = ss(13000, 13500, s);
      // 터널이 열차를 덮은 구간과 그 자리의 밝기
      const tn = TUNNELS.find(([p, e]) => s > p - 90 && s < e + 90); if (tn) { C.uTun.value.set(s - tn[1], s - tn[0]); C.uOff.value = s - tn[0]; } else C.uTun.value.set(9e3, 9e3 + 1); const z = player.pos.z, [t0, t1] = C.uTun.value, dark = ss(t0, t0 + 9, z) * (1 - ss(t1 - 9, t1, z));
      const P = LIGHT[timeOfDay]; if (!base || Math.abs(T.az - P.az) < 1e-3) base = { lamp: P.lamp, toon: P.toon, exp: P.exp }; else for (const k in base) base[k] = lerp(base[k], P[k], 1 - Math.exp(-1.5 * dt));
      T.lamp = lerp(base.lamp, 1, dark * 0.75); T.toon = base.toon * lerp(1, 0.78, dark); T.exp = base.exp * lerp(1, 1.1, dark);
      E.uLamp.value = ss(0.15, 0.9, base.lamp); E.uFog.value.copy(T.fog); E.uFogD.value = T.fd; E.uGlowC.value.copy(T.glow); day.copy(T.hs).multiplyScalar(0.46 * T.hi); day.r += T.sun.r * T.si * 0.075; day.g += T.sun.g * T.si * 0.075; day.b += T.sun.b * T.si * 0.075; C.uDay.value.copy(day);
      const lit = lerp(0.36, 0.62, ss(0.1, 0.9, base.lamp)); C.uLit.value = lerp(lit, Math.max(lit, 0.6), dark); C.uFlash.value = 1.1; C.uGlass.value = lerp(0.8, 2.4, ss(0.65, 1, base.lamp)); train.m.glow.color.setScalar(lerp(1.5, 2.6, ss(0.1, 0.9, base.lamp)));
      const u = mats.wire.uniforms.uPx.value; px.set(1 / innerWidth, 1 / innerHeight).multiplyScalar(1 / Math.min(devicePixelRatio, 1.5)); u.copy(px);
      train.turn(st.turn, player); train.update(dt, time, player, s, acc, rock); if (!player.grounded && !player.flying) player.vy = Math.min(player.vy, Math.sqrt(25 * Math.max(0, 2.26 - player.height - player.pos.y))); first = false; // 큰 캐릭터도 뛰어서 지붕을 뚫지 않는다
      // 지명과 전광판
      const now = areaAt(st.dir > 0 ? s : s - 30), c = carAt(z); if (now !== area) { area = now; PLACE.n = now; } else if (c && c !== car) PLACE.n = `${c.n} ${c.label}`; if (c) car = c;
      if ((msgT -= dt) <= 0) { msgT = 0.5; const end = st.dir > 0 ? '부산' : '서울', k = Math.floor(tau / 7) % 3, d = Math.abs(st.next.s - s); if (st.dwell) { const last = st.dwell === STOPS[0] || st.dwell === STOPS.at(-1); if (last && st.since < 14 && st.left > 14) train.display.set(`${st.dwell.n}역`, '이 열차의 마지막 역이에요'); else train.display.set(st.left < 9 ? '곧 출발해요' : `이번 역 ${st.dwell.n}`, st.left < 9 ? `${end}행` : st.dwell.en, true); } else if (d < 620) train.display.set(`곧 ${st.next.n}역`, st.next.en, true); else if (k === 0) train.display.set(`다음 역 ${st.next.n}`, st.next.en); else if (k === 1) train.display.set('지금 지나는 곳', now); else train.display.set(`${end}행 열차`, `시속 ${Math.round((v * 3.6) / 10) * 10}km`); }
      if (live) audio.update(dt, sound, s, v, dark, train);
    });
  },
};

