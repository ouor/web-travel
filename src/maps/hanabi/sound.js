import { clamp } from '../../lib/util.js';
import { PADDIES, wOf } from './layout.js';

const N = (s) => 440 * 2 ** ((s - 69) / 12);
// 봉오도리 가락(직접 지은 다섯 음 가락). [반박 수, 음높이(0 은 쉼)]
const TUNE = [[2, 74], [1, 76], [1, 79], [2, 81], [2, 79], [1, 76], [1, 74], [2, 76], [4, 0], [2, 81], [1, 83], [1, 81], [2, 79], [2, 76], [1, 74], [1, 71], [2, 74], [4, 0], [2, 71], [2, 74], [1, 76], [1, 79], [2, 76], [1, 74], [1, 71], [2, 69], [4, 0], [2, 69], [1, 71], [1, 74], [2, 76], [2, 79], [1, 76], [1, 74], [4, 74], [2, 0]];
/** 사람들 웅성거림, 벌레와 개구리와 매미, 북과 피리 */
export function buildSound(ctx, drum) {
  const { world, stalls } = ctx, st = { tod: 'night', lamp: 1 }, r = world.r, near = (p, x, z, R) => clamp(1 - Math.hypot(p.x - x, p.z - z) / R) ** 1.6;
  const lane = (p) => clamp(1 - Math.hypot(Math.max(0, Math.abs(p.x) - 5), Math.max(0, 12 - p.z, p.z - 54)) / 48) ** 1.7, murmur = (t, a) => 0.72 + 0.28 * Math.sin(t * 0.9 + a) * Math.sin(t * 0.37 + a * 2);
  world.noise({ type: 'bandpass', f: 430, q: 0.9, gain: (p, t) => (0.02 + 0.13 * Math.max(lane(p), near(p, drum.x, drum.z, 40) * 0.9)) * murmur(t, 0) * world.folk.visible }); world.noise({ type: 'bandpass', f: 950, q: 1.6, gain: (p, t) => 0.055 * lane(p) * murmur(t, 2) * world.folk.visible });
  world.noise({ type: 'bandpass', f: 5200, q: 5, gain: (p) => (st.tod === 'day' ? 0.035 + 0.03 * clamp(p.z / 90) : 0.004) }); world.noise({ type: 'bandpass', f: 3900, q: 14, gain: (p, t) => (st.tod === 'day' ? 0.02 : 0.05 * (0.55 + 0.45 * Math.sin(t * 2.1))) * (1 - 0.7 * lane(p)) });
  world.noise({ type: 'highpass', f: 5200, q: 0.5, gain: (p) => Math.min(0.035, stalls.reduce((a, s) => a + (s.hot ? near(p, s.x, s.z, 6) * 0.022 : 0), 0)) }); // 철판 지글거리는 소리
  let beat = -1, i = 0, wait = 0, frog = 1, chirp = 2, voice = 3;
  world.onUpdate(({ dt, time, live, player, sound, timeOfDay, T }) => {
    st.tod = timeOfDay; st.lamp = T.lamp; if (!live) return; const p = player.pos, half = (time * ctx.bpm) / 60, n = Math.floor(half), g = near(p, drum.x, drum.z, 85) * (timeOfDay === 'day' ? 0 : 1);
    if (n !== beat) { beat = n; const k = n % 8; if (g > 0.004) {
      const don = (v, at = 0) => { sound.tone(118, 0.42, 0.24 * g * v, { slide: 52, at }); sound.burst(170, 0.12, 0.16 * g * v, 0.7, at); }, ka = (v, at = 0) => sound.burst(1500, 0.05, 0.1 * g * v, 2.2, at), h = 60 / ctx.bpm; if (k === 0 || k === 4) don(1); if (k === 2) { don(0.7); don(0.55, h / 2); } if (k === 6) { ka(1); ka(0.7, h / 2); } if (k % 2) ka(0.45);
      if (--wait <= 0) { const [len, s] = TUNE[i++ % TUNE.length]; wait = len; if (s) { const f = N(s), L = len * h * 0.95; sound.tone(f, L, 0.034 * g, { type: 'triangle' }); sound.tone(f * 2.003, L * 0.8, 0.009 * g); sound.tone(f * 1.06, 0.07, 0.016 * g, { type: 'triangle', slide: f }); } }
    } else wait = Math.max(0, wait - 1); }
    // 청개구리: 짧게 구르는 소리
    if ((frog -= dt) < 0) { frog = 0.25 + r() * 0.8; const c = r.pick(PADDIES), d = near(p, (c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2, 55); if (d > 0.02 && timeOfDay !== 'day') { const f = 1500 + r() * 900; for (let k = 0; k < 2 + r() * 3; k++) for (let q = 0; q < 6; q++) sound.burst(f + q * 25, 0.014, 0.1 * d, 9, k * 0.24 + q * 0.021); } }
    if ((chirp -= dt) < 0) { chirp = 1.4 + r() * 3; const a = 0.012 * (1 - 0.8 * lane(p)); if (timeOfDay !== 'day') for (let k = 0; k < 9; k++) sound.tone(4300 + r() * 60, 0.03, a, { at: k * 0.055 }); if (timeOfDay === 'dusk') for (let k = 0; k < 14; k++) sound.tone(2900 - k * 45, 0.1, 0.011 * (1 - k / 18), { type: 'triangle', at: k * 0.12 }); } // 저녁매미
    if ((voice -= dt) < 0) { voice = 2 + r() * 4; const l = Math.max(lane(p), near(p, 10, -4, 40)); if (l > 0.1 && wOf(p.x, p.z) > -22) { const f = 300 + r() * 260; for (let k = 0; k < 3; k++) sound.tone(f * (1 + r() * 0.4), 0.16, 0.008 * l, { type: 'triangle', slide: f * (0.9 + r() * 0.5), at: k * 0.17 }); } }
  });
}
