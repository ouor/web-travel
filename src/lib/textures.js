import * as THREE from 'three';
import { rng } from './util.js';

function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
/** meters: 텍스처 한 장이 덮는 실제 길이 */
function tex(c, meters = 0, srgb = true) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (meters) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / (meters[0] ?? meters), 1 / (meters[1] ?? meters)); }
  return t;
}
const g = (r, a, b) => Math.floor(r.range(a, b));

export const wood = (seed, base = [104, 74, 50]) => tex(canvas(512, 512, (x, w, h) => {
  const r = rng(seed); x.fillStyle = `rgb(${base})`; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const k = r.range(-34, 26); x.strokeStyle = `rgba(${base.map((c) => c + k | 0)},${r.range(0.15, 0.55)})`; x.lineWidth = r.range(0.5, 3); const px = r() * w; x.beginPath(); x.moveTo(px, -5); x.bezierCurveTo(px + r.range(-7, 7), h * 0.3, px + r.range(-7, 7), h * 0.7, px, h + 5); x.stroke(); }
  for (let i = 0; i < 26; i++) { x.strokeStyle = 'rgba(25,14,8,.5)'; x.lineWidth = r.range(0.6, 1.8); const px = r() * w, py = r() * h; x.beginPath(); x.moveTo(px, py); x.lineTo(px + r.range(-3, 3), py + r.range(40, 190)); x.stroke(); }
  for (let i = 0; i < 4; i++) { const px = r() * w, py = r() * h; for (let k = 5; k > 0; k--) { x.strokeStyle = `rgba(40,22,12,${0.5 - k * 0.07})`; x.beginPath(); x.ellipse(px, py, k * 2, k * 5, 0, 0, 7); x.stroke(); } }
}), 1.4);

const speckle = (x, w, h, r, n, a, c0, c1) => { for (let i = 0; i < n; i++) { const v = g(r, c0, c1); x.fillStyle = `rgba(${v},${v},${v},${r.range(0, a)})`; const s = r.range(0.6, 3); x.fillRect(r() * w, r() * h, s, s); } };
const blotch = (x, w, h, r, n, col, a, s0, s1) => { for (let i = 0; i < n; i++) { const px = r() * w, py = r() * h, s = r.range(s0, s1); for (const ox of [0, w, -w]) for (const oy of [0, h, -h]) { const q = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, s); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); x.fillStyle = q; x.fillRect(px + ox - s, py + oy - s, s * 2, s * 2); } } };

export const plaster = (seed = 3) => tex(canvas(512, 512, (x, w, h) => {
  const r = rng(seed); x.fillStyle = '#ece4d4'; x.fillRect(0, 0, w, h);
  blotch(x, w, h, r, 34, '150,128,98', 0.09, 40, 130); blotch(x, w, h, r, 18, '255,252,244', 0.22, 30, 90); speckle(x, w, h, r, 5000, 0.12, 90, 220);
  x.strokeStyle = 'rgba(90,72,54,.35)'; for (let i = 0; i < 7; i++) { x.lineWidth = r.range(0.5, 1.2); let px = r() * w, py = r() * h; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 9; k++) x.lineTo(px += r.range(-14, 14), py += r.range(4, 20)); x.stroke(); }
}), 3);
export const mud = (seed = 5) => tex(canvas(512, 512, (x, w, h) => {
  const r = rng(seed); x.fillStyle = '#b08a60'; x.fillRect(0, 0, w, h);
  blotch(x, w, h, r, 40, '96,68,42', 0.16, 30, 110); blotch(x, w, h, r, 24, '216,182,138', 0.2, 20, 80); speckle(x, w, h, r, 7000, 0.18, 40, 220);
  for (let i = 0; i < 700; i++) { x.strokeStyle = `rgba(${g(r, 190, 235)},${g(r, 160, 195)},${g(r, 100, 130)},${r.range(0.3, 0.8)})`; x.lineWidth = r.range(0.7, 1.6); const px = r() * w, py = r() * h, a = r() * 7, l = r.range(6, 22); x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
}), 2.4);
export const stone = (seed = 7) => tex(canvas(512, 512, (x, w, h) => {
  const r = rng(seed); x.fillStyle = '#9a968e'; x.fillRect(0, 0, w, h);
  blotch(x, w, h, r, 40, '70,68,64', 0.17, 20, 90); blotch(x, w, h, r, 20, '205,200,188', 0.18, 20, 80); blotch(x, w, h, r, 8, '110,118,84', 0.2, 14, 50); speckle(x, w, h, r, 16000, 0.4, 30, 235);
}), 1.6);
export const straw = (seed = 9) => tex(canvas(512, 512, (x, w, h) => {
  const r = rng(seed); x.fillStyle = '#8d7146'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 6500; i++) { const k = r.range(0.45, 1.25); x.strokeStyle = `rgba(${190 * k | 0},${156 * k | 0},${98 * k | 0},.75)`; x.lineWidth = r.range(0.8, 2.4); const px = r() * w, py = r() * h; x.beginPath(); x.moveTo(px, py); x.lineTo(px + r.range(-6, 6), py + r.range(20, 80)); x.stroke(); }
}), 1.1);
export const brick = (seed = 11) => tex(canvas(512, 512, (x, w, h) => {
  const r = rng(seed); x.fillStyle = '#b9b1a6'; x.fillRect(0, 0, w, h);
  for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) { const k = r.range(0.78, 1.14); x.fillStyle = `rgb(${168 * k | 0},${88 * k | 0},${64 * k | 0})`; x.fillRect(i * 64 + (j % 2) * 32 + 2, j * 32 + 2, 60, 28); }
  speckle(x, w, h, r, 9000, 0.2, 20, 220);
}), 1.7);
export const concrete = (seed = 13) => tex(canvas(512, 512, (x, w, h) => {
  const r = rng(seed); x.fillStyle = '#b4b3ae'; x.fillRect(0, 0, w, h); blotch(x, w, h, r, 30, '88,86,80', 0.12, 40, 140); blotch(x, w, h, r, 14, '225,224,218', 0.16, 30, 90); speckle(x, w, h, r, 9000, 0.22, 50, 220);
}), 2.6);
export const bark = (seed, base) => tex(canvas(256, 512, (x, w, h) => {
  const r = rng(seed); x.fillStyle = `rgb(${base})`; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) { const k = r.range(-46, 30); x.strokeStyle = `rgba(${base.map((c) => c + k | 0)},.7)`; x.lineWidth = r.range(1, 5); let px = r() * w, py = r() * h; x.beginPath(); x.moveTo(px, py); for (let j = 0; j < 4; j++) x.lineTo(px += r.range(-7, 7), py += r.range(8, 26)); x.stroke(); }
}), [1, 0.34]);
export const paper = () => tex(canvas(256, 512, (x, w, h) => {
  const r = rng(21); x.fillStyle = '#f3e7cd'; x.fillRect(0, 0, w, h); blotch(x, w, h, r, 20, '205,176,128', 0.15, 20, 80);
  for (let i = 0; i < 260; i++) { x.strokeStyle = `rgba(255,252,240,${r.range(0.1, 0.4)})`; const px = r() * w, py = r() * h; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + r.range(-20, 20), py + r.range(-20, 20), px + r.range(-30, 30), py + r.range(-30, 30)); x.stroke(); }
  const q = x.createRadialGradient(w / 2, h * 0.55, 20, w / 2, h * 0.55, h * 0.62); q.addColorStop(0, 'rgba(255,255,255,.25)'); q.addColorStop(1, 'rgba(120,70,30,.42)'); x.fillStyle = q; x.fillRect(0, 0, w, h);
}));
export const curtain = () => tex(canvas(256, 256, (x, w, h) => {
  const q = x.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffe9bd'); q.addColorStop(1, '#d99c56'); x.fillStyle = q; x.fillRect(0, 0, w, h);
  for (let i = 0; i < w; i += 2) { const side = Math.min(i, w - i) / w; if (side < 0.24) { x.fillStyle = `rgba(${150 + 40 * Math.sin(i * 0.5) | 0},84,52,.7)`; x.fillRect(i, 0, 2, h); } }
  x.fillStyle = 'rgba(60,34,20,.75)'; x.beginPath(); x.ellipse(128, 238, 16, 22, 0, 0, 7); x.fill(); x.fillRect(118, 236, 20, 20);
  x.strokeStyle = 'rgba(50,60,30,.8)'; x.lineWidth = 3; for (let k = -4; k < 5; k++) { x.beginPath(); x.moveTo(128, 220); x.quadraticCurveTo(128 + k * 5, 190, 128 + k * 10, 184 + Math.abs(k) * 7); x.stroke(); }
}));

/** 솔잎 다발 (부채꼴 방사) */
export const pineTuft = () => { const t = tex(canvas(256, 256, (x, w, h) => {
  const r = rng(31); x.lineCap = 'round';
  for (let c = 0; c < 7; c++) { const cx = 128 + r.range(-58, 58), cy = 140 + r.range(-46, 46);
    for (let i = 0; i < 95; i++) { const a = r() * Math.PI * 2, l = r.range(26, 62), k = r.range(0.55, 1.25); x.strokeStyle = `rgb(${62 * k | 0},${92 * k | 0},${58 * k | 0})`; x.lineWidth = r.range(1.4, 2.8); x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l * 0.8); x.stroke(); } }
})); t.generateMipmaps = true; return t; };
/** 전나무 가지: 왼쪽(줄기)→오른쪽(끝) */
export const firBranch = () => tex(canvas(256, 128, (x, w) => {
  const r = rng(33); x.lineCap = 'round'; x.strokeStyle = '#4a3a2a'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, 64); x.lineTo(246, 64); x.stroke();
  for (let i = 0; i < 900; i++) { const u = r(), px = u * 236, side = r() < 0.5 ? -1 : 1, l = (1 - u * 0.72) * r.range(30, 62) * Math.min(1, 0.35 + u * 5), k = r.range(0.5, 1.2); x.strokeStyle = `rgb(${50 * k | 0},${82 * k | 0},${62 * k | 0})`; x.lineWidth = r.range(1.6, 3.4); x.beginPath(); x.moveTo(px, 64); x.lineTo(Math.min(w, px + l * 0.55), 64 + side * l); x.stroke(); }
}));

/**
 * 글씨가 있는 판. bg: null 이면 배경이 투명하다.
 * 웹폰트는 쓰는 글자 조각만 내려받으므로, 아직 없는 글자는 받은 뒤 다시 그린다.
 */
export function sign(lines, { w = 512, h = 256, bg = '#efe9dc', fg = '#2a2622', size = 90, vertical = false, spacing = size * 1.12, border = null } = {}) {
  const big = `700 ${size}px "Gowun Batang", "Batang", serif`, small = `400 ${size * 0.42}px "Gowun Batang", "Batang", serif`;
  const paint = (x) => {
    x.clearRect(0, 0, w, h); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); speckle(x, w, h, rng(5), 1500, 0.1, 40, 220); }
    if (border) { x.strokeStyle = border; x.lineWidth = 10; x.strokeRect(12, 12, w - 24, h - 24); }
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = big;
    if (vertical) { const s = [...lines[0]]; s.forEach((c, i) => x.fillText(c, w / 2, h / 2 + (i - (s.length - 1) / 2) * spacing)); }
    else lines.forEach((l, i) => { if (i) x.font = small; x.fillText(l, w / 2, h / 2 + (lines.length > 1 ? (i ? size * 0.72 : -size * 0.28) : 0)); });
  };
  const c = canvas(w, h, paint), t = tex(c), need = [[big, lines[0]], [small, lines.slice(1).join('')]].filter(([f, s]) => s && !document.fonts.check(f, s));
  if (need.length) Promise.all(need.map(([f, s]) => document.fonts.load(f, s))).then(() => { paint(c.getContext('2d')); t.needsUpdate = true; }).catch(() => {});
  return t;
}
export const soft = () => tex(canvas(64, 64, (x) => { const q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.4, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); }));
