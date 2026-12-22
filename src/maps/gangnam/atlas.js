import * as THREE from 'three';
import { rng } from '../../lib/util.js';

const SANS = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif', SERIF = '"Gowun Batang","Batang",serif';
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export function toTex(world, c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return world.own(t); }

/** 간판 수백 장을 4096 화판 몇 장에 모아 그린다. 화판마다 재질이 하나라 그리기 호출이 거의 늘지 않는다 */
export class SignBook {
  constructor(world) { this.world = world; this.pages = []; this.cache = new Map(); this.late = new Set(); }
  /** 칸을 얻는다. paint(ctx, w, h). 같은 key 면 같은 칸을 돌려준다 */
  put(key, w, h, paint) {
    const old = this.cache.get(key); if (old) return old; const P = 6; let p = this.pages.at(-1), s;
    const room = (q) => q.shelves.find((v) => v.h >= h + P && v.h < (h + P) * 1.35 && v.x + w + P <= 4096);
    if (!p || !(s = room(p) || (p.y + h + P <= 4096 && p))) { const [c, x] = canvas(4096, 4096); x.fillStyle = '#111'; x.fillRect(0, 0, 4096, 4096); p = { c, x, y: 2, shelves: [], tex: toTex(this.world, c) }; this.pages.push(p); s = p; }
    if (s === p) { s = { x: 2, y: p.y, h: h + P }; p.y += h + P; p.shelves.push(s); }
    const X = s.x, Y = s.y; s.x += w + P;
    const draw = () => { p.x.save(); p.x.translate(X, Y); p.x.beginPath(); p.x.rect(0, 0, w, h); p.x.clip(); paint(p.x, w, h); p.x.restore(); p.tex.needsUpdate = true; };
    draw(); const r = { page: this.pages.indexOf(p), u0: (X + 1) / 4096, u1: (X + w - 1) / 4096, v0: 1 - (Y + h - 1) / 4096, v1: 1 - (Y + 1) / 4096, draw, asp: w / h }; this.cache.set(key, r); return r;
  }
  /** 글자 간판. sub: 작은 글, icon: 앞에 붙는 그림, vert: 세로쓰기 */
  text(t, { w = 512, h = 128, bg = '#fff', fg = '#222', sub = '', icon = '', vert = false, serif = false, edge = null, weight = 800, bg2 = null } = {}) {
    const key = JSON.stringify([t, w, h, bg, fg, sub, icon, vert, serif, edge, bg2]), font = (s, k = weight) => `${k} ${s}px ${serif ? SERIF : SANS}`;
    const r = this.put(key, w, h, (x) => {
      if (bg2) { const q = x.createLinearGradient(0, 0, vert ? 0 : w, vert ? h : 0); q.addColorStop(0, bg); q.addColorStop(1, bg2); x.fillStyle = q; } else x.fillStyle = bg; x.fillRect(0, 0, w, h);
      if (edge) { x.strokeStyle = edge; x.lineWidth = Math.min(w, h) * 0.06; x.strokeRect(x.lineWidth * 0.7, x.lineWidth * 0.7, w - x.lineWidth * 1.4, h - x.lineWidth * 1.4); }
      x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
      if (vert) { const s = [...t], top = icon ? w * 0.95 : 0, H = h - top, step = Math.min(w * 0.86, (H * 0.94) / s.length), z = step * 0.9; if (icon) glyph(x, icon, w / 2, w * 0.52, w * 0.62, fg); x.font = font(z); s.forEach((c, i) => x.fillText(c, w / 2, top + H / 2 + (i - (s.length - 1) / 2) * step)); return; }
      const ih = icon ? h * 0.95 : 0; let z = h * (sub ? 0.5 : 0.62); x.font = font(z); const m = x.measureText(t).width, W = w * 0.92 - ih; if (m > W) { z *= W / m; x.font = font(z); }
      const tw = Math.min(m, W), cx = w / 2 + ih / 2; if (icon) glyph(x, icon, cx - tw / 2 - ih * 0.5, h / 2, h * 0.62, fg);
      x.fillText(t, cx, h * (sub ? 0.4 : 0.53)); if (sub) { let q = h * 0.2; x.font = font(q, 600); const k = x.measureText(sub).width; if (k > W) { q *= W / k; x.font = font(q, 600); } x.fillText(sub, cx, h * 0.78); }
    });
    if (serif) this.late.add(r); return r;
  }
  /** 웹폰트가 늦게 오면 바탕체 간판만 다시 그린다 */
  settle(text) { const f = `700 60px "Gowun Batang"`; if (!document.fonts.check(f, text)) document.fonts.load(f, text).then(() => this.late.forEach((r) => r.draw())).catch(() => {}); }
}

/** 간판용 단순한 그림 기호 */
export function glyph(x, kind, cx, cy, s, col) {
  x.save(); x.translate(cx, cy); x.scale(s / 100, s / 100); x.fillStyle = x.strokeStyle = col; x.lineWidth = 9; x.lineCap = x.lineJoin = 'round'; const P = (d, f = true) => { const p = new Path2D(d); f ? x.fill(p) : x.stroke(p); };
  ({
    cup: () => { P('M-34 -18H26V18Q26 40 4 40H-12Q-34 40 -34 18Z'); P('M28 -8Q48 -8 46 8Q44 22 26 22', false); P('M-18 -44Q-10 -36 -18 -28M2 -44Q10 -36 2 -28', false); },
    plus: () => P('M-13 -42H13V-13H42V13H13V42H-13V13H-42V-13H-13Z'),
    moon: () => P('M12 -42A42 42 0 1 0 40 22A34 34 0 1 1 12 -42Z'),
    bowl: () => { P('M-44 -4H44Q40 36 14 40H-14Q-40 36 -44 -4Z'); P('M-22 -16Q-30 -28 -20 -40M2 -16Q-6 -28 4 -40M24 -16Q16 -28 26 -40', false); },
    tooth: () => P('M-34 -26Q-30 -44 -8 -36Q0 -32 8 -36Q30 -44 34 -26Q38 -6 26 12Q22 42 14 42Q6 42 4 20Q0 10 -4 20Q-6 42 -14 42Q-22 42 -26 12Q-38 -6 -34 -26Z'),
    note: () => { P('M-14 -38L34 -46V-32L-4 -26V26H-14Z'); P('M-40 28A16 13 0 1 1 -8 28A16 13 0 1 1 -40 28M8 18A15 12 0 1 1 38 18A15 12 0 1 1 8 18'); P('M24 -40H34V18H24Z'); },
    book: () => { P('M-44 -30Q-20 -40 -4 -28V36Q-20 26 -44 34Z'); P('M44 -30Q20 -40 4 -28V36Q20 26 44 34Z'); },
    eye: () => { P('M-46 0Q0 -44 46 0Q0 44 -46 0Z', false); x.beginPath(); x.arc(0, 0, 16, 0, 7); x.fill(); },
    fire: () => P('M4 -46Q10 -20 28 -6Q44 22 16 40Q26 22 6 4Q4 22 -10 40Q-42 26 -30 -4Q-22 4 -18 6Q-20 -26 4 -46Z'),
    house: () => P('M-44 2L0 -42L44 2H32V40H10V14H-10V40H-32V2Z'),
    bread: () => P('M-46 6Q-46 -30 0 -30Q46 -30 46 6Q46 20 36 22V34H-36V22Q-46 20 -46 6Z'),
    bolt: () => P('M10 -46L-28 8H-2L-12 46L30 -12H4Z'),
    leaf: () => { P('M-36 36Q-44 -38 40 -40Q42 40 -36 36Z'); },
    star: () => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 19 : 44; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); },
    wave: () => { for (const y of [-20, 2, 24]) P(`M-44 ${y}Q-22 ${y - 20} 0 ${y}T44 ${y}`, false); },
    P: () => { x.font = `800 96px ${SANS}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('P', 0, 6); },
  })[kind]?.();
  x.restore();
}

// ── 가게 안: 4x4 칸. 뒷벽 한 장, 투명한 앞쪽 가구 한 장
export const ROOM = { cafe: 0, store: 1, bakery: 2, cloth: 3, beauty: 4, pharm: 5, diner: 6, phone: 7, book: 8, lobby: 9, bar: 10, bank: 11, flower: 12, noodle: 13, optic: 14, shut: 15 };
export function interiors(world) {
  const cw = 512, ch = 256, [b, x] = canvas(cw * 4, ch * 4), [f, y] = canvas(cw * 4, ch * 4), r = rng(31), R = (a, c) => r.range(a, c);
  const HUE = ['#c0392b', '#e67e22', '#f1c40f', '#27ae60', '#2980b9', '#8e44ad', '#ecf0f1', '#d35400', '#16a085', '#f5b7b1'];
  const grad = (g, c0, c1) => { const q = g.createLinearGradient(0, 0, 0, ch); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.fillRect(0, 0, cw, ch); };
  const shelf = (g, X, Y, W, H, rows, pal, back = '#eee', fat = 1) => { g.fillStyle = back; g.fillRect(X, Y, W, H); const h = H / rows; for (let j = 0; j < rows; j++) { let q = X + 3; while (q < X + W - 6) { const w = R(5, 12) * fat, k = h * R(0.45, 0.82); g.fillStyle = r.pick(pal); g.fillRect(q, Y + (j + 1) * h - k - 3, Math.min(w, X + W - q - 3), k); q += w + R(0.5, 2); } g.fillStyle = 'rgba(40,30,25,.55)'; g.fillRect(X, Y + (j + 1) * h - 3, W, 3); } };
  const lamp = (g, X, Y, s, c = '#fff3d0') => { g.strokeStyle = '#333'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X, 0); g.lineTo(X, Y); g.stroke(); const q = g.createRadialGradient(X, Y, 0, X, Y, s * 3); q.addColorStop(0, c); q.addColorStop(0.3, 'rgba(255,225,160,.55)'); q.addColorStop(1, 'rgba(255,220,150,0)'); g.fillStyle = q; g.fillRect(X - s * 3, Y - s * 3, s * 6, s * 6); };
  const person = (g, X, base, s, top) => { g.fillStyle = '#' + new THREE.Color(top).lerp(new THREE.Color(0x1d1c24), 0.85).getHexString(); /* 얼굴 없는 짙은 실루엣 */  g.beginPath(); g.moveTo(X - s * 0.17, base); g.bezierCurveTo(X - s * 0.3, base - s * 0.5, X - s * 0.27, base - s * 0.68, X - s * 0.06, base - s * 0.72); g.lineTo(X + s * 0.06, base - s * 0.72); g.bezierCurveTo(X + s * 0.27, base - s * 0.68, X + s * 0.3, base - s * 0.5, X + s * 0.17, base); g.fill(); g.fillRect(X - s * 0.05, base - s * 0.8, s * 0.1, s * 0.1); g.beginPath(); g.ellipse(X, base - s * 0.89, s * 0.115, s * 0.14, 0, 0, 7); g.fill(); g.beginPath(); g.arc(X, base - s * 0.93, s * 0.135, Math.PI * 0.98, Math.PI * 2.02); g.fill(); };
  const table = (g, X, W, y0 = 186, c = '#6b4a32') => { g.fillStyle = c; g.fillRect(X, y0, W, 7); g.fillRect(X + W / 2 - 3, y0, 6, 256 - y0); g.fillStyle = '#fff'; g.fillRect(X + W * 0.3, y0 - 9, 8, 9); g.fillRect(X + W * 0.62, y0 - 9, 8, 9); };
  const words = (g, t, X, Y, s, c) => { g.fillStyle = c; g.font = `800 ${s}px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, X, Y); };
  const seats = (n, tops) => { for (let i = 0; i < n; i++) { const X = 30 + (i * 452) / (n - 0.4); table(y, X, 84); if (r() < 0.75) person(y, X + 14, 226, 92, r.pick(tops)); if (r() < 0.6) person(y, X + 74, 226, 88, r.pick(tops)); } };
  const draw = {
    cafe() { grad(x, '#5b4334', '#7d5b43'); for (let i = 0; i < 18; i++) for (let j = 0; j < 4; j++) { x.fillStyle = `rgba(255,240,220,${0.05 + 0.08 * r()})`; x.fillRect(i * 29, 150 + j * 27, 27, 25); } x.fillStyle = '#1f1b19'; x.fillRect(120, 34, 280, 62); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = '#e9dfcf'; x.fillRect(134 + i * 68, 44 + j * 12, R(26, 44), 4); } x.fillStyle = '#d8c3a5'; x.fillRect(60, 146, 392, 110); x.fillStyle = '#f4ead8'; x.fillRect(60, 142, 392, 9); x.fillStyle = '#b9bfc4'; x.fillRect(300, 108, 66, 36); shelf(x, 84, 100, 130, 42, 1, ['#e8b06a', '#c98442', '#f3d7a6', '#a35d2c'], '#fff2d8', 1.6); person(x, 250, 176, 92, '#2f3b36'); for (const X of [110, 200, 300, 400]) lamp(x, X, 52, 15); seats(4, ['#c8b6a6', '#39536b', '#8a3b3b', '#efe9df', '#4b4b55']); },
    store() { grad(x, '#f4f7f8', '#dfe6e8'); shelf(x, 8, 52, 496, 190, 5, HUE, '#fbfbfb'); x.fillStyle = '#1f9d6b'; x.fillRect(0, 26, 512, 18); x.fillStyle = '#ff7a1a'; x.fillRect(0, 44, 512, 5); y.fillStyle = '#f2f2f2'; y.fillRect(14, 168, 150, 88); shelf(y, 190, 150, 300, 106, 3, HUE, '#f6f6f6'); person(y, 96, 214, 100, '#1f9d6b'); y.fillStyle = '#ddd'; y.fillRect(10, 164, 158, 8); },
    bakery() { grad(x, '#fff1d6', '#e9c896'); shelf(x, 26, 66, 460, 150, 3, ['#c98442', '#e0a45c', '#a35d2c', '#f0c98a', '#8a4b22'], '#fff8ea', 2.4); words(x, '갓 구운 빵', 256, 36, 26, '#7a4320'); for (const X of [90, 256, 420]) lamp(x, X, 40, 13); y.fillStyle = '#8c5a34'; y.fillRect(30, 200, 450, 56); shelf(y, 34, 158, 442, 44, 1, ['#d99a52', '#b56a2f', '#f2cf95'], 'rgba(255,250,235,.4)', 3); },
    cloth() { grad(x, '#eceae6', '#cfcbc4'); for (const X of [24, 200, 376]) { x.fillStyle = '#444'; x.fillRect(X, 78, 112, 4); for (let i = 0; i < 11; i++) { x.fillStyle = r.pick(['#2b2f38', '#b9a48c', '#7d8a94', '#e6ddd0', '#8a4f45', '#4c5a4a']); x.beginPath(); x.moveTo(X + 4 + i * 10, 84); x.lineTo(X + 12 + i * 10, 84); x.lineTo(X + 15 + i * 10, 84 + R(66, 96)); x.lineTo(X + i * 10, 84 + R(66, 96)); x.fill(); } } for (const [X, c] of [[90, '#a8624e'], [180, '#2f3a4a'], [356, '#cbb692'], [440, '#5c6b57']]) { y.fillStyle = '#ddd2c6'; y.beginPath(); y.arc(X, 92, 11, 0, 7); y.fill(); y.fillStyle = c; y.beginPath(); y.moveTo(X - 19, 110); y.lineTo(X + 19, 110); y.lineTo(X + 27, 196); y.lineTo(X - 27, 196); y.fill(); y.fillStyle = '#c9bfb3'; y.fillRect(X - 10, 196, 7, 50); y.fillRect(X + 4, 196, 7, 50); y.fillStyle = '#777'; y.fillRect(X - 20, 246, 40, 6); } },
    beauty() { grad(x, '#ffe9ef', '#f6c9d6'); shelf(x, 20, 60, 226, 170, 5, ['#ff8fab', '#ffffff', '#c77dff', '#ffd6a5', '#80ced7'], '#fff'); shelf(x, 268, 60, 226, 170, 5, ['#fb6f92', '#fff', '#a0c4ff', '#fdffb6', '#caffbf'], '#fff'); words(x, 'BEAUTY', 256, 34, 26, '#d6336c'); shelf(y, 140, 190, 230, 62, 2, ['#ff8fab', '#fff', '#c77dff', '#80ced7'], '#fff5f8'); person(y, 420, 230, 104, '#fff'); },
    pharm() { grad(x, '#ffffff', '#e4efe9'); shelf(x, 14, 58, 484, 130, 4, ['#fff', '#2a9d8f', '#e76f51', '#457b9d', '#f4a261', '#e9ecef'], '#f3f8f6', 1.2); words(x, '약', 256, 32, 34, '#d62828'); y.fillStyle = '#fff'; y.fillRect(80, 184, 350, 72); y.fillStyle = '#2a9d8f'; y.fillRect(80, 184, 350, 8); person(y, 250, 214, 96, '#ffffff'); },
    diner() { grad(x, '#4a2a1c', '#6d3c22'); for (let i = 0; i < 7; i++) { x.fillStyle = '#f3e3c3'; x.fillRect(24 + i * 68, 46, 46, 92); x.fillStyle = '#7b1e12'; for (let j = 0; j < 4; j++) x.fillRect(40 + i * 68, 56 + j * 19, 14, 12); } x.fillStyle = '#2d1a12'; x.fillRect(0, 150, 512, 106); for (const X of [70, 190, 310, 430]) lamp(x, X, 60, 16, '#ffd38a'); seats(4, ['#3a4a5e', '#a33b2f', '#e8e2d8', '#5a5a5a', '#27313b']); for (let i = 0; i < 4; i++) { const g = y.createRadialGradient(72 + i * 126, 168, 0, 72 + i * 126, 168, 26); g.addColorStop(0, 'rgba(255,200,120,.75)'); g.addColorStop(1, 'rgba(255,200,120,0)'); y.fillStyle = g; y.fillRect(40 + i * 126, 140, 64, 50); } },
    phone() { grad(x, '#f7fbff', '#cfe0f3'); for (let i = 0; i < 5; i++) { x.fillStyle = '#11151c'; x.fillRect(22 + i * 98, 60, 76, 118); const q = x.createLinearGradient(22 + i * 98, 60, 98 + i * 98, 178); q.addColorStop(0, HUE[i]); q.addColorStop(1, HUE[i + 4]); x.fillStyle = q; x.fillRect(26 + i * 98, 64, 68, 110); } y.fillStyle = '#fff'; y.fillRect(50, 196, 180, 60); y.fillRect(290, 196, 180, 60); for (let i = 0; i < 12; i++) { y.fillStyle = '#15181f'; y.fillRect((i < 6 ? 60 : 300) + (i % 6) * 28, 182, 12, 15); } },
    book() { grad(x, '#6a4a30', '#553a26'); shelf(x, 10, 30, 492, 216, 6, ['#b23a48', '#274c77', '#e9d8a6', '#386641', '#6d597a', '#f2e8cf', '#bc6c25'], '#4a3222', 0.8); shelf(y, 60, 186, 170, 66, 2, ['#b23a48', '#f2e8cf', '#274c77', '#386641'], '#c49a6c', 1.6); person(y, 330, 228, 104, '#445566'); person(y, 420, 228, 98, '#d8c3a5'); },
    lobby() { grad(x, '#d9d4cb', '#b7b0a5'); for (let i = 0; i < 8; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '120,110,98'},.16)`; x.fillRect(i * 64, 0, 62, 256); } for (const X of [60, 150, 330, 420]) { x.fillStyle = '#7f8790'; x.fillRect(X, 96, 52, 150); x.fillStyle = '#5d646c'; x.fillRect(X + 25, 96, 2, 150); x.fillStyle = '#ff9a3c'; x.fillRect(X + 20, 80, 12, 8); } y.fillStyle = '#3b3531'; y.fillRect(196, 176, 130, 80); y.fillStyle = '#e8dcc8'; y.fillRect(190, 170, 142, 8); person(y, 262, 206, 92, '#23272f'); y.fillStyle = '#2f5d3a'; for (const X of [40, 470]) { for (let i = 0; i < 26; i++) { y.beginPath(); y.ellipse(X + R(-22, 22), 170 + R(-44, 30), 5, 18, R(-1, 1), 0, 7); y.fill(); } } },
    bar() { grad(x, '#2b1230', '#160a1e'); shelf(x, 30, 50, 452, 110, 3, ['#ffb703', '#8ecae6', '#90be6d', '#f8961e', '#fff', '#d00000'], '#5a2460', 0.7); x.fillStyle = '#ff3d9a'; x.fillRect(24, 44, 464, 5); x.fillStyle = '#39d0ff'; x.fillRect(24, 164, 464, 4); y.fillStyle = '#2a1512'; y.fillRect(20, 200, 472, 56); y.fillStyle = '#ffb347'; y.fillRect(20, 198, 472, 4); for (const X of [80, 170, 290, 400]) person(y, X, 236, 96, r.pick(['#37304a', '#7a2d3a', '#d8cfc4', '#204a5c'])); },
    bank() { grad(x, '#eef4fb', '#c7d6ea'); x.fillStyle = '#1d4e89'; x.fillRect(0, 60, 512, 34); words(x, '마루은행 · 상담창구', 256, 78, 22, '#fff'); for (let i = 0; i < 5; i++) { x.fillStyle = '#fff'; x.fillRect(16 + i * 100, 150, 88, 106); x.fillStyle = '#e63946'; x.fillRect(48 + i * 100, 110, 26, 16); person(x, 60 + i * 100, 184, 76, '#1d3557'); } for (let i = 0; i < 3; i++) { y.fillStyle = '#33415c'; y.fillRect(90 + i * 120, 206, 90, 12); y.fillRect(90 + i * 120, 180, 90, 8); } },
    flower() { grad(x, '#eef3e4', '#cfd9bc'); for (let i = 0; i < 260; i++) { x.fillStyle = r.pick(['#ff5d8f', '#ffd166', '#fff', '#c77dff', '#ff7f51', '#3a7d44', '#6a994e', '#386641']); x.beginPath(); x.arc(R(10, 502), R(90, 236), R(5, 13), 0, 7); x.fill(); } for (let i = 0; i < 9; i++) { y.fillStyle = '#8d99ae'; y.fillRect(24 + i * 54, 214, 34, 42); for (let j = 0; j < 14; j++) { y.fillStyle = r.pick(['#ff5d8f', '#ffd166', '#fff', '#c77dff', '#6a994e']); y.beginPath(); y.arc(41 + i * 54 + R(-20, 20), R(176, 214), R(5, 9), 0, 7); y.fill(); } } },
    noodle() { grad(x, '#f7e3c0', '#e0b87c'); x.fillStyle = '#7b2d1c'; x.fillRect(0, 150, 512, 106); for (let i = 0; i < 6; i++) { x.fillStyle = '#fffaf0'; x.fillRect(20 + i * 82, 50, 62, 84); x.fillStyle = r.pick(['#c1121f', '#e07a1f', '#386641']); x.beginPath(); x.arc(51 + i * 82, 84, 20, 0, 7); x.fill(); x.fillStyle = '#333'; x.fillRect(30 + i * 82, 114, 42, 6); } seats(5, ['#e8e2d8', '#3a4a5e', '#c1121f', '#6b705c']); },
    optic() { grad(x, '#f4f6f8', '#d8dee4'); for (let j = 0; j < 5; j++) for (let i = 0; i < 12; i++) { x.strokeStyle = r.pick(['#222', '#8a5a2b', '#a33', '#246']); x.lineWidth = 2.5; const X = 30 + i * 40, Y = 66 + j * 34; x.beginPath(); x.arc(X, Y, 7, 0, 7); x.moveTo(X + 25, Y); x.arc(X + 18, Y, 7, 0, 7); x.stroke(); } y.fillStyle = '#fff'; y.fillRect(110, 190, 300, 66); y.fillStyle = '#9ad'; y.fillRect(110, 190, 300, 6); person(y, 200, 218, 94, '#f8f9fa'); },
    shut() { grad(x, '#8b9096', '#777c82'); for (let j = 0; j < 32; j++) { x.fillStyle = j % 2 ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.12)'; x.fillRect(0, j * 8, 512, 4); } y.drawImage(b, 512 * 3, 256 * 3, 512, 256, 0, 0, 512, 256); },
  };
  for (const [k, id] of Object.entries(ROOM)) { const X = (id % 4) * cw, Y = Math.floor(id / 4) * ch; for (const g of [x, y]) { g.save(); g.translate(X, Y); g.beginPath(); g.rect(0, 0, cw, ch); g.clip(); } if (k !== 'shut') draw[k](); else { draw.shut(); y.fillStyle = '#7f848a'; y.fillRect(0, 0, 512, 256); for (let j = 0; j < 32; j++) { y.fillStyle = j % 2 ? 'rgba(0,0,0,.2)' : 'rgba(255,255,255,.12)'; y.fillRect(0, j * 8, 512, 4); } } x.restore(); y.restore(); }
  return [toTex(world, b), toTex(world, f)];
}

// ── 전광판 광고: 가로형 4x4 칸 (512x256)
export const ADS = 16;
export function posters(world) {
  const cw = 512, ch = 256, [c, x] = canvas(cw * 4, ch * 4), r = rng(8);
  const L = [
    ['#0b1f4b', '#2a6fdb', '여행은', '별빛항공', '#fff', 'star'], ['#ffcf33', '#ff7a1a', '달빛라면', '밤 열한 시, 딱 한 그릇', '#7a1500', 'bowl'], ['#12041f', '#e0218a', '아우라', '세 번째 앨범', '#fff', 'note'], ['#0d3b2e', '#33c98a', '오늘도', '수고했어요', '#eafff4', 'leaf'],
    ['#f4efe6', '#d8b48a', '구름커피', '가을 한정 밤라떼', '#4a2a14', 'cup'], ['#0a0a12', '#3b1fd1', '두리폰', '손안의 새 세상', '#cfe3ff', 'bolt'], ['#7b0f1f', '#ff5a4d', '한강 불꽃축제', '10월 마지막 토요일', '#ffe9c9', 'fire'], ['#e8f3ff', '#7fc0ff', '맑은샘', '물은 맑아야 하니까', '#0d3a73', 'wave'],
    ['#1b1b1f', '#4d4d59', '어반홈', '집이 도시를 닮을 때', '#ffd9a0', 'house'], ['#ff8fb3', '#ffd1e0', '손끝 네일', '첫 방문 30% 할인', '#7a0f3d', 'star'], ['#08263a', '#00a5a5', '서울의 밤', '걸을수록 빛나는 도시', '#d9fffb', 'moon'], ['#fff', '#d9e4ea', '다정한 책방', '가을엔 긴 이야기를', '#24303a', 'book'],
    ['#2a0a4a', '#8a2be2', 'e스포츠 결승', '오늘 밤 7시 생중계', '#f5e6ff', 'bolt'], ['#123', '#2c6', '전기차 이음', '조용히, 멀리', '#eaffea', 'bolt'], ['#3a1604', '#d2691e', '바삭통닭', '두 마리 같은 한 마리', '#fff0d0', 'fire'], ['#04101f', '#0d6efd', '테헤란로', 'TEHERAN-RO', '#fff', 'moon'],
  ];
  L.forEach(([a, b, t, s, fg, ic], i) => {
    x.save(); x.translate((i % 4) * cw, Math.floor(i / 4) * ch); x.beginPath(); x.rect(0, 0, cw, ch); x.clip(); const q = x.createLinearGradient(0, 0, cw, ch); q.addColorStop(0, a); q.addColorStop(1, b); x.fillStyle = q; x.fillRect(0, 0, cw, ch);
    for (let k = 0; k < 9; k++) { x.fillStyle = `rgba(255,255,255,${r.range(0.02, 0.1)})`; x.beginPath(); x.arc(r() * cw, r() * ch, r.range(20, 130), 0, 7); x.fill(); }
    x.globalAlpha = 0.92; glyph(x, ic, 418, 122, 150, fg); x.globalAlpha = 1; x.fillStyle = fg; x.textBaseline = 'middle'; x.textAlign = 'left'; let z = 74; x.font = `900 ${z}px ${SANS}`; const m = x.measureText(t).width; if (m > 310) { z *= 310 / m; x.font = `900 ${z}px ${SANS}`; } x.fillText(t, 28, 104); let y = 32; x.font = `600 ${y}px ${SANS}`; const m2 = x.measureText(s).width; if (m2 > 330) { y *= 330 / m2; x.font = `600 ${y}px ${SANS}`; } x.fillText(s, 30, 170); x.restore();
  });
  return toTex(world, c);
}
/** 은행잎 가지 카드 */
export function ginkgo(world) {
  const [c, x] = canvas(256, 256), r = rng(12);
  x.strokeStyle = '#4b3a28'; x.lineWidth = 4; x.beginPath(); x.moveTo(128, 250); x.quadraticCurveTo(120, 150, 134, 40); x.stroke();
  for (let i = 0; i < 150; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 108, X = 128 + Math.cos(a) * d, Y = 124 + Math.sin(a) * d, s = r.range(9, 17), k = r.range(0.7, 1.12), t = r(); x.save(); x.translate(X, Y); x.rotate(r() * 6.283); x.fillStyle = `rgb(${(t < 0.2 ? 176 : 240) * k | 0},${(t < 0.2 ? 178 : 186) * k | 0},${(t < 0.2 ? 58 : 44) * k | 0})`; x.beginPath(); x.moveTo(0, s * 0.9); x.quadraticCurveTo(-s * 0.3, 0, -s, -s * 0.25); x.quadraticCurveTo(-s * 0.6, -s, -s * 0.06, -s * 0.72); x.lineTo(0, -s * 0.3); x.lineTo(s * 0.06, -s * 0.72); x.quadraticCurveTo(s * 0.6, -s, s, -s * 0.25); x.quadraticCurveTo(s * 0.3, 0, 0, s * 0.9); x.fill(); x.restore(); }
  return toTex(world, c);
}
