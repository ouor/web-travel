import { clamp } from '../../lib/util.js';
import { FOUNDRY, STACK, TOWER, VIA } from './layout.js';
import { inMill, loomNear } from './loom.js';
import { engineNear } from './engine.js';

/** 베틀, 빔 엔진, 김, 불길, 종. 물소리는 엔진의 waters 가 맡는다 */
export function buildSound(world, st) {
  const near = (p, x, z, R) => clamp(1 - Math.hypot(p.x - x, p.z - z) / R) ** 1.8, foundry = (p) => clamp(1 - Math.hypot(Math.max(0, FOUNDRY.x0 - p.x, p.x - FOUNDRY.x1), Math.max(0, FOUNDRY.z0 - p.z, p.z - FOUNDRY.z1)) / 26) ** 2;
  // 멀리서 웅웅거리는 도시, 벽 너머의 베틀, 안에서 들리는 덜걱거림
  world.noise({ type: 'lowpass', f: 150, q: 0.4, gain: (p, t) => 0.045 * (0.85 + 0.15 * Math.sin(t * 0.4)) }); world.noise({ type: 'bandpass', f: 260, q: 1.1, gain: (p) => 0.13 * loomNear(p) ** 2.2 }); world.noise({ type: 'bandpass', f: 1500, q: 0.8, gain: (p) => (inMill(p) ? 0.03 : 0.006 * loomNear(p) ** 3) });
  world.noise({ type: 'lowpass', f: 380, q: 0.7, gain: (p, t) => 0.12 * Math.max(foundry(p), near(p, -24, -36, 17)) * (0.8 + 0.2 * Math.sin(t * 5.3) * Math.sin(t * 3.1)) }); world.noise({ type: 'highpass', f: 3600, q: 0.4, gain: (p, t) => 0.02 * near(p, -28, -36, 16) * (0.6 + 0.4 * Math.sin(t * 0.7)) });
  let beat = -1, hiss = 4, bell = 14, clink = 5, r = world.r;
  world.onUpdate(({ dt, live, player, sound }) => {
    if (!live) return; const p = player.pos, l = loomNear(p), k = inMill(p) ? 1 : 0.32 * l ** 2, n = Math.floor(st.loom / Math.PI);
    if (n !== beat) { beat = n; if (k > 0.01) { const a = n % 2 ? 1 : 0.7; for (let q = 0; q < 3; q++) { const g = 0.075 * k * a * (1 - q * 0.25), at = q * 0.055 + r() * 0.02; sound.burst(k > 0.9 ? 900 + r() * 500 : 330, 0.045, g, 1.5, at); sound.burst(190, 0.06, g * 1.1, 1.2, at + 0.012); } } }
    if ((hiss -= dt) < 0) { hiss = 5 + r() * 8; const g = 0.05 * Math.max(near(p, -24, -36, 34), engineNear(p)); if (g > 0.001) { sound.burst(3800, 1.1, g, 0.5); sound.burst(5600, 0.7, g * 0.5, 0.6, 0.15); } }
    if ((clink -= dt) < 0) { clink = 6 + r() * 9; const g = 0.03 * Math.max(near(p, -18, 7, 40), foundry(p)); if (g > 0.001) for (let q = 0; q < 5; q++) sound.tone(1900 + r() * 500, 0.09, g * (0.6 + r() * 0.4), { type: 'triangle', at: q * 0.16 + r() * 0.05 }); }
    // 시계탑의 종. 옆집 지붕을 넘어 아득히 번진다
    if ((bell -= dt) < 0) { bell = 100 + r() * 40; const d = Math.hypot(p.x - TOWER.x0 - 3, p.z - TOWER.z0 - 4, (p.y - 29) * 0.7), g = 0.05 * clamp(1 - d / 230) ** 1.4 + 0.004; for (let q = 0; q < 5; q++) for (const [f, a, len] of [[196, 1, 3.4], [392, 0.55, 2.4], [470, 0.4, 1.9], [590, 0.3, 1.3], [785, 0.2, 0.9]]) sound.tone(f, len, g * a, { at: q * 2.1 }); }
  });
  void STACK; void VIA;
}
