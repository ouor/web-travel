// 새소리. 짧은 사인파의 음높이와 크기를 곡선으로 그려 만든다. 한 마디는 [시간(초), 주파수, 크기 0~1] 점의 목록이다

/** 휘파람 한 마디. gain 크기, far 0~1 멀수록 높은 소리가 깎인다, pan -1~1 */
export function whistle(sound, notes, { gain = 0.03, at = 0, far = 0, pan = 0 } = {}) {
  const c = sound.c; if (!c || gain < 0.0004) return; const t0 = c.currentTime + at + 0.01, F = c.createBiquadFilter(), P = c.createStereoPanner(), G = c.createGain(), end = Math.max(...notes.map((n) => n.at(-1)[0])); F.type = 'lowpass'; F.frequency.value = 11000 - 6500 * far; F.Q.value = 0.4; P.pan.value = pan; G.gain.value = gain; F.connect(P).connect(G).connect(sound.out);
  for (const pts of notes) for (const [mul, k] of [[1, 1], [2, 0.05]]) {
    const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(pts[0][1] * mul, t0 + pts[0][0]); g.gain.setValueAtTime(0, t0 + pts[0][0]);
    pts.forEach(([t, f, a], i) => { if (i) o.frequency.exponentialRampToValueAtTime(f * mul, t0 + t); g.gain.linearRampToValueAtTime(a * k, t0 + t + (i ? 0 : 0.004)); }); const T = t0 + pts.at(-1)[0]; g.gain.linearRampToValueAtTime(0, T + 0.012); o.connect(g).connect(F); o.start(t0 + pts[0][0]); o.stop(T + 0.03);
  }
  setTimeout(() => G.disconnect(), (at + end + 0.4) * 1000);
}
const R = Math.random, v = (x, k = 0.03) => x * (1 + (R() - 0.5) * 2 * k);
export const SONGS = {
  /** 박새: 쯔쯔삐 쯔쯔삐 */
  tit() { const out = [], n = 3 + Math.floor(R() * 3), hi = v(6100), lo = v(4150); for (let i = 0; i < n; i++) { const t = i * 0.36; for (const q of [0, 0.085]) out.push([[t + q, hi * 1.05, 0], [t + q + 0.018, hi, 0.7], [t + q + 0.05, hi * 0.9, 0]]); out.push([[t + 0.18, lo * 1.12, 0], [t + 0.2, lo, 1], [t + 0.27, lo * 0.97, 0.8], [t + 0.3, lo * 0.93, 0]]); } return out; },
  /** 휘파람새: 길게 뽑다가 끝을 꺾는다 */
  warbler() { const f = v(2050, 0.05); return [[[0, f, 0], [0.35, f, 0.35], [0.8, f * 1.01, 0.85], [0.88, f, 0]], [[0.93, 2900, 0], [0.95, 3500, 1], [1.0, 4300, 0]], [[1.04, 4700, 0], [1.06, 4400, 0.9], [1.12, 3200, 0]], [[1.15, 3100, 0], [1.19, 4900, 1], [1.26, 3500, 0.8], [1.36, 2600, 0]]]; },
  /** 멧새: 빠르게 굴리는 노래 */
  bunting() { const out = []; let t = 0; for (const [n, a, b, len, gap] of [[3, 4200, 5200, 0.05, 0.1], [2, 5600, 3300, 0.09, 0.13], [6, 3700, 4700, 0.03, 0.052], [1, 5100, 3900, 0.16, 0.2]]) for (let i = 0; i < n; i++) { const f = v(a, 0.02), g = v(b, 0.02); out.push([[t, f, 0], [t + len * 0.3, (f + g) / 2, 0.9], [t + len, g, 0]]); t += gap; } return out; },
  /** 까치: 놀라서 다다다닥 */
  magpie() { const out = [], n = 6 + Math.floor(R() * 4); for (let i = 0; i < n; i++) { const t = i * v(0.088, 0.08), f = v(2500, 0.05); for (let k = 0; k < 3; k++) { const q = t + k * 0.013; out.push([[q, f, 0], [q + 0.005, f * 1.45, 0.8 - k * 0.15], [q + 0.012, f * 0.95, 0]]); } } return out; },
  /** 날개 치며 놀란 짧은 경계음 */
  alarm() { const f = v(3300, 0.08); return [0, 0.11].map((t) => [[t, f, 0], [t + 0.012, f * 1.18, 0.9], [t + 0.055, f * 0.86, 0]]); },
};
/** 어디선가 우는 새. d 거리(m), reach 들리는 거리 */
export const sing = (sound, name, d, { gain = 0.03, reach = 60, pan = 0, at = 0 } = {}) => { const k = Math.max(0, 1 - d / reach); whistle(sound, SONGS[name](), { gain: gain * k * k, far: Math.min(1, d / reach), pan, at }); };
/** 푸드덕. 부드러운 바람 소리 몇 번 */
export const flutter = (sound, d, n = 7, gap = 0.09) => { const g = 0.07 * Math.max(0, 1 - d / 22); if (g > 0.002) for (let i = 0; i < n; i++) sound.burst(2100 + R() * 700, 0.05, g * (1 - i / (n + 2)), 1.4, i * gap); };
