import { clamp } from '../lib/util.js';
/** 파일 없이 WebAudio 로 합성한 소리 */
export class Sound {
  constructor() { this.on = true; this.volume = 0.8; }
  start() {
    if (this.c) { this.c.resume(); return; } const c = (this.c = new (window.AudioContext || window.webkitAudioContext)()); this.out = c.createGain(); this.out.gain.value = this.level; this.out.connect(c.destination);
    const n = c.sampleRate * 4, b = (this.buf = c.createBuffer(1, n, c.sampleRate)), d = b.getChannelData(0); let p = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; p = (p + 0.03 * w) / 1.03; d[i] = w * 0.35 + p * 5; }
    const loop = (this.loop = (type, f, q, g) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = 0.7 + Math.random() * 0.5; const F = c.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const G = c.createGain(); G.gain.value = g; s.connect(F).connect(G).connect(this.out); s.start(0, Math.random() * 3); return { F, G, s }; });
    this.wind = loop('bandpass', 320, 0.7, 0.05); this.whistle = loop('bandpass', 900, 9, 0.012); this.water = loop('bandpass', 1500, 0.8, 0); this.fire = loop('lowpass', 420, 0.5, 0); if (this.world) this.setWorld(this.world);
  }
  setWorld(world) { this.world = world; if (!this.c) return; this.extra?.forEach((e) => { e.s.stop(); e.G.disconnect(); }); this.extra = world.noises.map((o) => ({ ...this.loop(o.type ?? 'bandpass', o.f ?? 800, o.q ?? 0.8, 0), gain: o.gain })); }
  get level() { return this.on ? this.volume : 0; }
  set(on, volume = this.volume) { this.on = on; this.volume = volume; if (this.c) this.out.gain.setTargetAtTime(this.level, this.c.currentTime, 0.1); }
  update(t, dWater, dFire, pos) { if (!this.c || !this.world) return; const air = this.world.def.weather?.wind ?? 1, k = this.c.currentTime, g = 0.5 + 0.5 * Math.sin(t * 0.23) * Math.sin(t * 0.11 + 1), s = (p, v) => p.setTargetAtTime(v, k, 0.4); s(this.wind.G.gain, (0.03 + g * 0.06) * air); s(this.wind.F.frequency, 240 + g * 260); s(this.whistle.G.gain, g * g * 0.02 * air); for (const e of this.extra) s(e.G.gain, e.gain(pos, t)); s(this.whistle.F.frequency, 700 + g * 500); s(this.water.G.gain, 0.09 * clamp(1 - dWater / 26) ** 2); s(this.fire.G.gain, 0.12 * clamp(1 - dFire / 9) ** 2); if (dFire < 9 && Math.random() < 0.09) this.burst(1800 + Math.random() * 2500, 0.012, 0.1 * (1 - dFire / 9), 2); }
  burst(f, len, g, q = 0.8, at = 0) { if (!this.c) return; const c = this.c, s = c.createBufferSource(), F = c.createBiquadFilter(), G = c.createGain(), t = c.currentTime + at; s.buffer = this.buf; F.type = 'bandpass'; F.frequency.value = f; F.Q.value = q; G.gain.setValueAtTime(0, t); G.gain.linearRampToValueAtTime(g, t + 0.006); G.gain.exponentialRampToValueAtTime(0.0005, t + len); s.connect(F).connect(G).connect(this.out); s.start(t, Math.random() * 3.5, len + 0.05); }
  /** 음정이 있는 소리. type: sine|triangle|square|sawtooth, slide: 끝 주파수, at: 지연(초) */
  tone(f, len, g, { type = 'sine', slide = f, at = 0 } = {}) { if (!this.c) return; const c = this.c, o = c.createOscillator(), G = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, slide), t + len); G.gain.setValueAtTime(0, t); G.gain.linearRampToValueAtTime(g, t + 0.01); G.gain.exponentialRampToValueAtTime(0.0005, t + len); o.connect(G).connect(this.out); o.start(t); o.stop(t + len + 0.05); }
  /** 발소리. kind 는 World.surfaceAt 의 재질 */
  step(kind, force) {
    const g = 0.16 * force, R = Math.random, grains = (n, f, w, len, k, q) => { for (let i = 0; i < n; i++) this.burst(f + R() * w, len + R() * len, g * k * (0.4 + R() * 0.6), q, i * 0.017 + R() * 0.012); };
    if (kind === 'snow') { grains(6, 900, 2300, 0.035, 1, 1.6); this.burst(240, 0.13, g * 1.1); }
    else if (kind === 'leaves') { grains(9, 2200, 4200, 0.022, 0.8, 1.1); this.burst(200, 0.08, g * 0.6); }
    else if (kind === 'grass') { grains(4, 1800, 2400, 0.03, 0.35, 0.8); this.burst(180, 0.08, g * 0.6); }
    else if (kind === 'dirt') { grains(3, 700, 1500, 0.025, 0.5, 1.2); this.burst(170, 0.09, g); }
    else if (kind === 'wood') { this.burst(190, 0.12, g * 1.8, 2.5); this.burst(850, 0.04, g * 0.5); }
    else if (kind === 'water') { grains(6, 500, 1600, 0.06, 1, 3); }
    else { this.burst(300, 0.09, g * 1.4); this.burst(1500, 0.04, g * 0.4); }
  }
  chirp() { if (!this.c) return; for (let i = 0; i < 5; i++) this.burst(2600 + Math.random() * 500, 0.05, 0.09, 7, i * 0.095); }
}
