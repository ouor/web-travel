import * as THREE from 'three';
import { rng } from '../../lib/util.js';

/** 창밖 건물·간판에 쓰는 무늬 묶음의 층 번호 */
export const TX = { apt: 0, aptB: 1, office: 2, villa: 3, shop: 4, metal: 5, sign: 6, num: 7, coach: 8, house: 9 };
export const SANS = '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", sans-serif';
const N = 1024, LAYERS = 10;
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const rgb = (c, k = 1) => `rgb(${c.map((v) => Math.max(0, Math.min(255, v * k)) | 0)})`;
const grime = (x, r, n, a, w = N, h = N) => { for (let i = 0; i < n; i++) { const v = r() < 0.6 ? 40 : 235; x.fillStyle = `rgba(${v},${v},${v - 6},${r() * a})`; x.fillRect(r() * w, r() * h, r.range(1, 5), r.range(1, 14)); } };
/** 창 하나: 유리는 어둡고 가끔 커튼이 보인다. m 은 밤에 켜질지를 적는 판 */
function pane(x, m, r, px, py, w, h, { lit = 0.4, frame = '#d9dcdc', split = 2, tone = [58, 72, 84] } = {}) {
  x.fillStyle = frame; x.fillRect(px, py, w, h); const on = r() < lit, k = r.range(0.75, 1.25); x.fillStyle = rgb(tone, k); x.fillRect(px + 2, py + 2, w - 4, h - 4);
  if (r() < 0.45) { x.fillStyle = `rgba(${r.pick(['222,214,196', '196,204,206', '214,190,170', '180,192,180'])},${r.range(0.35, 0.8)})`; const cw = r.range(0.2, 0.55) * w; x.fillRect(r() < 0.5 ? px + 2 : px + w - 2 - cw, py + 2, cw, h - 4); }
  const g = x.createLinearGradient(0, py, 0, py + h); g.addColorStop(0, 'rgba(190,214,232,.34)'); g.addColorStop(0.6, 'rgba(190,214,232,.02)'); x.fillStyle = g; x.fillRect(px + 2, py + 2, w - 4, h - 4);
  x.fillStyle = frame; for (let i = 1; i < split; i++) x.fillRect(px + (w * i) / split - 1, py, 2.5, h);
  m.fillStyle = `rgb(${on ? r.range(178, 255) | 0 : 66},0,0)`; m.fillRect(px + 2, py + 2, w - 4, h - 4); if (on && r() < 0.4) { m.fillStyle = 'rgb(140,0,0)'; m.fillRect(px + 2, py + 2, (w - 4) * r.range(0.2, 0.5), h - 4); }
}
const draw = {
  // 아파트: 4세대 x 8층. 발코니 새시와 층 띠
  apt(x, m, r, base = [232, 228, 218], band = [205, 196, 182]) {
    x.fillStyle = rgb(base); x.fillRect(0, 0, N, N); const fh = N / 8, uw = N / 4;
    for (let f = 0; f < 8; f++) for (let u = 0; u < 4; u++) {
      const px = u * uw, py = f * fh; x.fillStyle = rgb(band, 0.98); x.fillRect(px, py + fh - 34, uw, 26); x.fillStyle = 'rgba(40,40,44,.35)'; x.fillRect(px, py + fh - 9, uw, 9); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(px, py + fh - 36, uw, 3);
      pane(x, m, r, px + 14, py + 20, 134, fh - 58, { split: 4, lit: 0.42 }); pane(x, m, r, px + 168, py + 26, 62, fh - 70, { split: 2, lit: 0.3 });
      if (r() < 0.5) { x.fillStyle = '#c9cbca'; x.fillRect(px + 176, py + fh - 36, 34, 24); x.fillStyle = '#8f9496'; x.beginPath(); x.arc(px + 190, py + fh - 24, 9, 0, 7); x.fill(); } // 실외기
      if (r() < 0.25) for (let i = 0; i < 7; i++) { x.fillStyle = r.pick(['#b8605a', '#5f7fa8', '#d8c27a', '#7fa088', '#e4e0da']); x.fillRect(px + 26 + i * 16, py + 34, 12, r.range(18, 34)); } // 빨래
      x.fillStyle = 'rgba(70,64,58,.22)'; x.fillRect(px, py, 5, fh); x.fillStyle = 'rgba(70,64,58,.12)'; x.fillRect(px + 158, py, 3, fh);
    } grime(x, r, 900, 0.07);
  },
  aptB(x, m, r) { draw.apt(x, m, r, [214, 214, 212], [150, 132, 118]); for (let u = 0; u < 4; u += 2) { x.fillStyle = 'rgba(126,92,72,.35)'; x.fillRect((u * N) / 4 + 232, 0, 48, N); } },
  // 유리 빌딩: 16칸 x 16층
  office(x, m, r) {
    x.fillStyle = '#5b6871'; x.fillRect(0, 0, N, N); const c = N / 16; for (let f = 0; f < 16; f++) { const work = r() < 0.5; for (let i = 0; i < 16; i++) { const k = r.range(0.82, 1.18), px = i * c, py = f * c; x.fillStyle = rgb([98, 122, 142], k); x.fillRect(px + 2, py + 14, c - 4, c - 16); const on = r() < (work ? 0.62 : 0.14); m.fillStyle = `rgb(${on ? r.range(150, 235) | 0 : 100},0,0)`; m.fillRect(px + 2, py + 14, c - 4, c - 16); if (r() < 0.3) { x.fillStyle = 'rgba(226,230,228,.42)'; x.fillRect(px + 2, py + 14, c - 4, r.range(8, 30)); } } x.fillStyle = 'rgba(30,38,44,.7)'; x.fillRect(0, f * c, N, 6); x.fillStyle = 'rgba(210,220,224,.35)'; x.fillRect(0, f * c + 9, N, 4); }
  },
  // 붉은 벽돌 빌라: 4칸 x 4층
  villa(x, m, r) {
    x.fillStyle = '#a59a90'; x.fillRect(0, 0, N, N); for (let j = 0; j < 128; j++) for (let i = -1; i < 43; i++) { x.fillStyle = rgb([156, 86, 66], r.range(0.8, 1.12)); x.fillRect(i * 24 + (j % 2) * 12 + 1, j * 8 + 1, 22, 6.4); }
    for (let f = 0; f < 4; f++) { x.fillStyle = '#cfc8bc'; x.fillRect(0, f * 256 + 236, N, 14); for (let u = 0; u < 4; u++) { const w = u % 2 ? 110 : 158; pane(x, m, r, u * 256 + (256 - w) / 2, f * 256 + 62, w, 122, { split: 2, lit: 0.4, frame: '#e6e4de' }); x.strokeStyle = 'rgba(230,230,226,.75)'; x.lineWidth = 3; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(u * 256 + (256 - w) / 2 + (i * w) / 8, f * 256 + 140); x.lineTo(u * 256 + (256 - w) / 2 + (i * w) / 8, f * 256 + 186); x.stroke(); } if (r() < 0.4) { x.fillStyle = '#d6d7d4'; x.fillRect(u * 256 + 14, f * 256 + 150, 40, 34); } x.fillStyle = 'rgba(60,50,44,.8)'; x.fillRect(u * 256 + 4, f * 256, 5, 256); } } grime(x, r, 1500, 0.1);
  },
  // 상가: 4칸 x 4층, 층마다 간판
  shop(x, m, r) {
    const names = ['약국', '김밥', '부동산', '세탁소', '미용실', '치킨', '노래방', '수학학원', '안경', '칼국수', '편의점', '문구', '빵집', '꽃집', '태권도', '피아노', '당구장', '치과', '한의원', '떡볶이', '철물점', '독서실', '돈까스', '커피', '사진관', '열쇠', '분식', '호프', '내과', '서점', '만두', '과일'], cols = ['#c23b34', '#1f5fa8', '#e0a52c', '#2d8a56', '#f2efe6', '#7a3f8c', '#d8652a', '#23323c']; let q = 0;
    for (let u = 0; u < 4; u++) { const wall = r.pick([[214, 206, 192], [186, 178, 170], [226, 222, 214], [160, 150, 142], [196, 176, 156]]); x.fillStyle = rgb(wall); x.fillRect(u * 256, 0, 256, N); for (let f = 0; f < 4; f++) { const py = f * 256; if (f < 3) pane(x, m, r, u * 256 + 12, py + 84, 232, 130, { split: 4, lit: 0.45, frame: '#b9bdbd' }); else { x.fillStyle = '#39434a'; x.fillRect(u * 256 + 10, py + 92, 236, 164); m.fillStyle = 'rgb(236,0,0)'; m.fillRect(u * 256 + 14, py + 96, 228, 120); x.fillStyle = 'rgba(236,226,200,.55)'; x.fillRect(u * 256 + 14, py + 96, 228, 120); x.fillStyle = '#4a5358'; for (let i = 0; i < 4; i++) x.fillRect(u * 256 + 10 + i * 78, py + 92, 5, 164); for (let i = 0; i < 9; i++) { x.fillStyle = r.pick(['#a86', '#6a8', '#c76', '#68a', '#987']); x.fillRect(u * 256 + r.range(20, 220), py + r.range(150, 200), r.range(8, 22), 60); } }
      if (f === 3 || r() < 0.75) { const c = cols[(q * 3 + u) % 8], dark = c !== '#f2efe6' && c !== '#e0a52c'; x.fillStyle = c; x.fillRect(u * 256 + 10, py + 26, 236, 54); m.fillStyle = 'rgb(150,0,0)'; m.fillRect(u * 256 + 10, py + 26, 236, 54); x.fillStyle = dark ? '#fbf8ee' : '#2a2622'; x.font = `800 40px ${SANS}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(names[q % names.length], u * 256 + 128, py + 54); q++; } } x.fillStyle = 'rgba(40,36,34,.6)'; x.fillRect(u * 256, 0, 6, N); } grime(x, r, 1100, 0.09);
  },
  metal(x, m, r) { for (let i = 0; i < 64; i++) { const px = i * 16; x.fillStyle = '#d4d6d3'; x.fillRect(px, 0, 16, N); x.fillStyle = 'rgba(80,86,90,.5)'; x.fillRect(px, 0, 4, N); x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(px + 7, 0, 4, N); } for (let k = 0; k < 130; k++) { x.fillStyle = `rgba(120,74,44,${r.range(0.03, 0.16)})`; x.fillRect(r() * N, r() * N, r.range(3, 10), r.range(30, 200)); } for (let j = 0; j < 4; j++) { x.fillStyle = 'rgba(60,64,66,.5)'; x.fillRect(0, j * 256, N, 4); } },
  // 열차 옆면 네 줄(각 256px = 차 한 량). 실제 도색이 아닌 가상의 배색
  coach(x, m, r) {
    const liv = [['#e9e6dc', '#2f7d78', '#e2a13a'], ['#f0f0ee', '#7d2f3a', '#c8ccd0'], ['#dfe5ea', '#33507e', '#8fb3cf'], ['#5d625f', '#7a5a3a', '#8d8f8a']];
    liv.forEach(([a, b, c], i) => { const y = i * 256; x.fillStyle = a; x.fillRect(0, y, N, 256); if (i === 3) { for (let k = 0; k < 4; k++) { x.fillStyle = r.pick(['#8a4a38', '#3f6276', '#6f7a4a', '#a8813e', '#5a5f66']); x.fillRect(k * 256 + 6, y + 30, 244, 180); for (let j = 0; j < 22; j++) { x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(k * 256 + 10 + j * 11, y + 34, 4, 172); } } x.fillStyle = '#2a2c2e'; x.fillRect(0, y + 212, N, 44); return; }
      x.fillStyle = '#23303a'; x.fillRect(120, y + 74, N - 240, 78); x.fillStyle = b; x.fillRect(0, y + 166, N, 50); x.fillStyle = c; x.fillRect(0, y + 156, N, 7); x.fillStyle = '#3a3e40'; x.fillRect(0, y + 228, N, 28); for (let k = 0; k < 9; k++) { const px = 132 + k * 86; x.fillStyle = '#4b5f6d'; x.fillRect(px, y + 80, 74, 64); m.fillStyle = 'rgb(214,0,0)'; m.fillRect(px, y + 80, 74, 64); x.fillStyle = 'rgba(206,190,160,.5)'; x.fillRect(px + 6, y + 122, 26, 22); x.fillRect(px + 42, y + 122, 26, 22); } for (const px of [38, N - 100]) { x.fillStyle = b; x.fillRect(px, y + 60, 62, 160); x.fillStyle = '#4b5f6d'; x.fillRect(px + 14, y + 78, 34, 62); m.fillStyle = 'rgb(200,0,0)'; m.fillRect(px + 14, y + 78, 34, 62); } });
  },
  // 단층집: 4칸, 위 절반은 회벽 아래 절반은 다른 벽
  house(x, m, r) {
    const W = [[232, 224, 206], [206, 214, 210], [226, 206, 186], [190, 176, 160]]; for (let j = 0; j < 4; j++) { const y = j * 256; x.fillStyle = rgb(W[j]); x.fillRect(0, y, N, 256); x.fillStyle = 'rgba(90,82,74,.45)'; x.fillRect(0, y + 206, N, 50); for (let u = 0; u < 4; u++) { const px = u * 256; if (u === 1 || (u === 3 && j % 2)) { x.fillStyle = r.pick(['#6d4a34', '#4d5f58', '#7a6a58']); x.fillRect(px + 74, y + 60, 104, 184); pane(x, m, r, px + 84, y + 70, 84, 96, { split: 2, lit: 0.7, frame: '#cfc6b4' }); } else pane(x, m, r, px + 50, y + 74, 150, 104, { split: 2, lit: 0.55, frame: r.pick(['#e8e6e0', '#6d4a34', '#b5b9b8']) }); } } grime(x, r, 1600, 0.1);
  },
};
/** 역 이름판과 숫자판. 자리는 [열, 행] (256 x 128 px 칸) */
export const SIGN = new Map();
function signs(x, m, stations) {
  x.fillStyle = '#e9e9e4'; x.fillRect(0, 0, N, N); let i = 0; const cell = (key, w, h, fn) => { const cw = Math.ceil(w / 256); let c = i % 4, row = Math.floor(i / 4); if (c + cw > 4) { i += 4 - c; c = 0; row++; } i += cw; const px = c * 256, py = row * 128; SIGN.set(key, [px / N, 1 - (py + h) / N, w / N, h / N]); x.save(); x.translate(px, py); x.beginPath(); x.rect(0, 0, w, h); x.clip(); fn(w, h); x.restore(); m.fillStyle = 'rgb(150,0,0)'; m.fillRect(px, py, w, h); };
  const T = (t, px, py, size, col = '#1f2a30', weight = 800, al = 'center') => { x.fillStyle = col; x.font = `${weight} ${size}px ${SANS}`; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(t, px, py); };
  stations.forEach((p, k) => cell(p.n, 512, 128, (w, h) => { x.fillStyle = '#f7f6f0'; x.fillRect(0, 0, w, h); x.fillStyle = '#2f6f6a'; x.fillRect(0, h - 30, w, 30); x.fillStyle = '#e2a13a'; x.fillRect(0, h - 34, w, 4); T(p.n, w / 2, 42, p.n.length > 3 ? 54 : 60); T(p.en, w / 2, 82, 19, '#59646a', 600); const a = stations[k - 1]?.n, b = stations[k + 1]?.n; if (a) T(`◀ ${a}`, 16, h - 15, 19, '#fff', 700, 'left'); if (b) T(`${b} ▶`, w - 16, h - 15, 19, '#fff', 700, 'right'); }));
  const small = (key, bg, fg, t, s = 44, w = 256) => cell(key, w, 128, (a, h) => { x.fillStyle = bg; x.fillRect(0, 0, a, h); T(t, a / 2, h / 2 + 2, s, fg); });
  small('나가는 곳', '#e8b43c', '#22282c', '나가는 곳', 40); small('타는 곳', '#2f6f6a', '#fff', '타는 곳  1', 42); small('건널목', '#f2d13d', '#20242a', '건널목 주의', 38); small('반시', '#d9581f', '#fff6e0', '청도 반시', 46); small('포도', '#5c3a78', '#fff', '영동 포도', 46); small('추풍령', '#3f5b46', '#f5efdc', '추풍령 급수탑', 34);
}
function numbers(x, m, r) { // 8 x 8 칸: 동 번호 101 ~
  x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const n = 101 + j * 100 * 0 + j * 8 + i; x.fillStyle = r.pick(['#33506e', '#6b4a3a', '#3f6656', '#5a5a5e']); x.font = `800 58px ${SANS}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), i * 128 + 64, j * 128 + 68); }
}
/** 모든 층을 한 장의 배열 텍스처로 굽는다. 알파에는 창(66/255)과 켜진 창(>140/255)이 적힌다 */
export async function buildArray(stations, pause) {
  const data = new Uint8Array(N * N * 4 * LAYERS), [c, x] = canvas(N, N), [mc, m] = canvas(N, N); const r = rng(77);
  for (const [name, i] of Object.entries(TX)) {
    x.setTransform(1, 0, 0, 1, 0, 0); m.fillStyle = '#000'; m.fillRect(0, 0, N, N); if (name === 'sign') signs(x, m, stations); else if (name === 'num') numbers(x, m, r); else draw[name](x, m, r);
    const a = x.getImageData(0, 0, N, N).data, b = m.getImageData(0, 0, N, N).data, off = i * N * N * 4; for (let y = 0; y < N; y++) { const src = (N - 1 - y) * N * 4, dst = off + y * N * 4; for (let k = 0; k < N * 4; k += 4) { data[dst + k] = a[src + k]; data[dst + k + 1] = a[src + k + 1]; data[dst + k + 2] = a[src + k + 2]; data[dst + k + 3] = b[src + k]; } } await pause();
  }
  const t = new THREE.DataArrayTexture(data, N, N, LAYERS); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

/** 이어 붙는 잡음 한 장. r 부드러운 얼룩, g 풀결, b 나무 우듬지, a 자갈 */
export function buildNoise(size = 512) {
  const r = rng(5), d = new Uint8Array(size * size * 4), lat = (n) => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = r(); const at = new Uint16Array(size), to = new Uint16Array(size), k = new Float64Array(size); for (let i = 0; i < size; i++) { const x = (i / size) * n, f = x - Math.floor(x); at[i] = Math.floor(x); to[i] = (at[i] + 1) % n; k[i] = f * f * (3 - 2 * f); }
    return (x, y) => { const p = at[y] * n, q = to[y] * n, i = at[x], j = to[x], fx = k[x], fy = k[y]; return (a[p + i] * (1 - fx) + a[p + j] * fx) * (1 - fy) + (a[q + i] * (1 - fx) + a[q + j] * fx) * fy; }; };
  const o = [4, 8, 16, 32, 64, 128].map(lat), gA = lat(160), gB = lat(90), W = 16, pt = Array.from({ length: W * W }, () => [r(), r(), r.range(0.75, 1.1)]), S = 48, st = Array.from({ length: S * S }, () => [r(), r(), r()]);
  const near = [0, 0], cell = (u, v, n, P) => { const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y); let b = 81, h = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = P[(((yi + j) % n) + n) % n * n + ((((xi + i) % n) + n) % n)], dx = xi + i + p[0] - x, dy = yi + j + p[1] - y, q = dx * dx + dy * dy; if (q < b) { b = q; h = p[2]; } } near[0] = Math.sqrt(b); near[1] = h; };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size, v = y / size, i = (y * size + x) * 4, n = o[0](x, y) * 0.34 + o[1](x, y) * 0.26 + o[2](x, y) * 0.18 + o[3](x, y) * 0.12 + o[4](x, y) * 0.1; cell(u, v, W, pt); const [w, h] = near; cell(u, v, S, st); const [q, k] = near; d[i] = n * 255; d[i + 1] = (gA(x, y) * 0.55 + gB(x, y) * 0.2 + o[5](x, y) * 0.25) * 255; d[i + 2] = Math.max(0, Math.min(1, (1 - w * 1.25) * h + (o[5](x, y) - 0.5) * 0.3 + (o[4](x, y) - 0.5) * 0.2)) * 255; d[i + 3] = Math.max(0, 1 - q * 1.1) * (0.45 + 0.55 * k) * 255; }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

/** 침목과 자갈: 폭 4.4m x 길이 4.8m(침목 8개) */
export function buildTrack() {
  const [c, x] = canvas(512, 1024), r = rng(9), w = 512, h = 1024; x.fillStyle = '#6a635a'; x.fillRect(0, 0, w, h);
  const stones = (n, s0, s1) => { for (let i = 0; i < n; i++) { const k = r.range(0.55, 1.25), px = r() * w, py = r() * h, s = r.range(s0, s1); for (const oy of [0, h, -h]) { x.fillStyle = 'rgba(20,18,16,.5)'; x.beginPath(); x.ellipse(px + 1.5, py + oy + 2, s, s * 0.75, k * 9, 0, 7); x.fill(); x.fillStyle = rgb([132, 124, 114], k); x.beginPath(); x.ellipse(px, py + oy, s, s * 0.72, k * 9, 0, 7); x.fill(); } } }; stones(5200, 3, 7);
  for (let i = 0; i < 8; i++) { const y = i * 128 + 48; x.fillStyle = 'rgba(20,18,16,.45)'; x.fillRect(110, y + 3, 292, 38); x.fillStyle = '#a8a298'; x.fillRect(112, y, 288, 34); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(112, y, 288, 5); for (const px of [168, 344]) { x.fillStyle = '#4a3d34'; x.fillRect(px - 16, y + 6, 32, 22); } for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(60,50,42,${r() * 0.3})`; x.fillRect(112 + r() * 280, y + r() * 30, r.range(2, 9), 3); } }
  stones(260, 2.5, 5); x.fillStyle = 'rgba(96,58,34,.22)'; x.fillRect(146, 0, 44, h); x.fillRect(322, 0, 44, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t;
}

/** 잎 무늬 2x2: [0,1] 넓은잎, [1,1] 솔잎, [0,0] 풀·꽃대, [1,0] 껍질(꽉 찬 면) */
export function buildLeaves() {
  const [c, x] = canvas(1024, 1024), r = rng(12), q = 512; x.clearRect(0, 0, 1024, 1024); x.lineCap = 'round';
  const leaf = (px, py, a, l, k) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = rgb([176, 186, 150], k); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * 0.4, -l * 0.42, l, 0); x.quadraticCurveTo(l * 0.4, l * 0.42, 0, 0); x.fill(); x.strokeStyle = 'rgba(40,46,30,.25)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, 0); x.lineTo(l * 0.9, 0); x.stroke(); x.restore(); };
  for (let i = 0; i < 780; i++) { const a = r() * 7, d = Math.sqrt(r()) * 200, k = 0.42 + 0.75 * (i / 780) * r.range(0.8, 1.15); leaf(256 + Math.cos(a) * d * r.range(0.8, 1.1), 256 + Math.sin(a) * d * 0.95, r() * 7, r.range(26, 48), k); }
  for (let t = 0; t < 34; t++) { const a = r() * 7, d = Math.sqrt(r()) * 170, cx = q + 256 + Math.cos(a) * d, cy = 256 + Math.sin(a) * d * 0.8; for (let i = 0; i < 44; i++) { const b = r() * Math.PI * 2, l = r.range(26, 58), k = r.range(0.45, 1.2); x.strokeStyle = rgb([128, 150, 112], k); x.lineWidth = r.range(2, 4); x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(b) * l, cy + Math.sin(b) * l * 0.75); x.stroke(); } }
  for (let i = 0; i < 90; i++) { const px = r.range(40, q - 40), top = q + r.range(20, 260), k = r.range(0.6, 1.15), bend = r.range(-50, 50); x.strokeStyle = rgb([168, 170, 118], k); x.lineWidth = r.range(2.5, 5.5); x.beginPath(); x.moveTo(px, 1020); x.quadraticCurveTo(px, q + 300, Math.max(14, Math.min(q - 14, px + bend)), top); x.stroke(); }
  x.fillStyle = '#8a7a68'; x.fillRect(q, q, q, q); for (let i = 0; i < 500; i++) { const k = r.range(0.5, 1.15); x.strokeStyle = rgb([140, 122, 102], k); x.lineWidth = r.range(2, 7); const px = q + r() * q, py = q + r() * q; x.beginPath(); x.moveTo(px, py); x.lineTo(px + r.range(-8, 8), py + r.range(20, 80)); x.stroke(); }
  // 투명한 자리의 색을 잎 색으로 채워 밉맵 가장자리가 검어지지 않게 한다
  const im = x.getImageData(0, 0, 1024, 1024), d = im.data; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; if (a < 250) { const left = (i / 4) % 1024 < q, up = i / 4 / 1024 < q, b = up ? (left ? [120, 128, 100] : [92, 108, 80]) : [150, 150, 106]; const k = a / 255; for (let j = 0; j < 3; j++) d[i + j] = d[i + j] * k + b[j] * (1 - k); } }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), 1024, 1024); { const s = t.image.data, row = 4096, tmp = new Uint8Array(row); for (let y = 0; y < 512; y++) { const a = y * row, b = (1023 - y) * row; tmp.set(s.subarray(a, a + row)); s.copyWithin(a, b, b + row); s.set(tmp, b); } }
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
