import { clamp, ss } from '../../lib/util.js';
import { BRIDGES, inTunnel } from './layout.js';

const JOINT = 25;
/** 바퀴 구르는 소리, 이음매, 다리·터널의 울림, 안내 종소리 */
export class JourneySound {
  constructor(world, st, passing, crossings) {
    Object.assign(this, { st, passing, crossings, joint: 0, bell: 0, told: null }); const v = () => clamp(st.v / 36), tun = () => (inTunnel(st.s, 6) ? 1 : 0), br = () => (BRIDGES.some((b) => st.s > b.a && st.s < b.b) ? 1 : 0), ves = (p) => 1 + 0.8 * ss(7.6, 9.2, Math.abs((((p.z + 41.8) % 20.9) + 20.9) % 20.9 - 10.45));
    world.noise({ type: 'lowpass', f: 130, q: 0.7, gain: (p) => (0.02 + 0.15 * v()) * ves(p) }); world.noise({ type: 'bandpass', f: 420, q: 0.6, gain: (p) => 0.045 * v() ** 1.5 * ves(p) }); world.noise({ type: 'bandpass', f: 2100, q: 0.5, gain: (p) => 0.012 * v() ** 2 * ves(p) }); world.noise({ type: 'bandpass', f: 260, q: 0.9, gain: () => 0.17 * tun() * v() }); world.noise({ type: 'bandpass', f: 1100, q: 1.2, gain: () => 0.05 * br() * v() }); world.noise({ type: 'bandpass', f: 760, q: 0.6, gain: () => 0.18 * passing.near }); world.noise({ type: 'bandpass', f: 190, q: 3, gain: () => 0.02 }); // 마지막은 냉난방기
  }
  /** 직접 지은 짧은 가락 */
  chime(sound, arrive) { const N = arrive ? [659.3, 830.6, 987.8, 739.99, 987.8, 1318.5] : [987.8, 830.6, 739.99, 830.6, 659.3], at = arrive ? [0, 0.26, 0.52, 0.92, 1.18, 1.44] : [0, 0.3, 0.6, 0.9, 1.3]; N.forEach((f, i) => { sound.tone(f, 1.5, 0.05, { at: at[i] }); sound.tone(f * 2.01, 0.7, 0.014, { at: at[i] }); sound.tone(f / 2, 1.2, 0.02, { type: 'triangle', at: at[i] }); }); }
  update(dt, sound, s, v, dark, train) {
    const j = Math.floor(s / JOINT), k = clamp(v / 32); if (j !== this.joint) { if (Math.abs(j - this.joint) === 1 && v > 1.5) { const on = BRIDGES.some((b) => s > b.a && s < b.b), g = 0.055 + 0.05 * k, t = 2.4 / v; for (const [d, m] of [[0, 1], [t, 0.8], [t * 5.4, 0.5], [t * 6.4, 0.42]]) if (d < 1.2) { sound.burst(105, 0.12, g * m * 1.7, 1.2, d); sound.burst(on ? 620 : 340, 0.05, g * m * (on ? 1.2 : 0.6), 2.2, d); if (dark > 0.3) sound.burst(190, 0.3, g * m * 0.7, 1, d + 0.03); } } this.joint = j; }
    // 건널목의 종: 다가올 때 높고 지나가면 낮아진다
    const c = this.crossings.find((q) => Math.abs(q - s) < 260); if (c && (this.bell -= dt) <= 0) { this.bell = 0.42; this.alt = !this.alt; const d = (c - s) * this.st.dir, near = 1 - Math.abs(d) / 260, dop = d > 0 ? 1.07 : 0.93; sound.tone((this.alt ? 740 : 622) * dop, 0.34, 0.07 * near * near, { type: 'triangle' }); }
    const { next, dwell, left } = this.st, key = dwell ? `d${dwell.n}` : `a${next?.n}`; if (!dwell && Math.abs(next.s - s) < 560 && this.told !== key) { this.told = key; this.chime(sound, true); } if (dwell && left < 7 && this.told !== key) { this.told = key; this.chime(sound, false); sound.burst(900, 0.5, 0.05, 0.7, 3.2); sound.burst(180, 0.18, 0.12, 1, 4.4); }
    for (const d of train.doors) if (d.opened) { d.opened = false; sound.burst(1500, 0.35, 0.03, 0.8); sound.burst(240, 0.12, 0.05, 1.4, 0.3); }
  }
}

