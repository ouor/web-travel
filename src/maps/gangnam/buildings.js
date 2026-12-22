import { box, cyl, fuse, loft, M, rbox, rect, rounded, sph, V3 } from './geo.js';
import { ROOM } from './atlas.js';
import { ground } from './layout.js';
import { SHOW } from './screens.js';

const E = Math.PI / 2;
// ── 간판 글. 상호는 모두 지어낸 것이다
const SHOPS = [
  ['구름커피', 'cafe', 'cup', '#3a2418', '#f7e7cf'], ['하루24 편의점', 'store', '', '#0f8a5f', '#ffffff'], ['밀담 베이커리', 'bakery', 'bread', '#f6e3c0', '#6b3a17'], ['다정한 책방', 'book', 'book', '#24303a', '#f1e6cf'],
  ['새솔약국', 'pharm', 'plus', '#ffffff', '#0a7d3e'], ['옷장 너머', 'cloth', '', '#e8e3da', '#222222'], ['달빛라면', 'noodle', 'bowl', '#a3170f', '#ffe39a'], ['두리폰 매장', 'phone', 'bolt', '#0c3fae', '#ffffff'],
  ['모퉁이분식', 'noodle', '', '#ffd23f', '#b3200e'], ['볕뉘안경', 'optic', 'eye', '#f4f6f8', '#17365c'], ['꽃다발집', 'flower', 'leaf', '#e6f0d8', '#2f6b34'], ['물빛화장품', 'beauty', '', '#ffc6d9', '#8a1444'],
  ['마루은행', 'bank', 'house', '#1d4e89', '#ffffff'], ['온기식당', 'diner', 'bowl', '#5b2b14', '#ffe2b0'], ['느린오후 카페', 'cafe', 'cup', '#eadfce', '#40301f'], ['편의점 두걸음', 'store', '', '#4b2a86', '#ffe14d'],
];
const EAT = [['불판이야기', 'fire', 'diner'], ['바삭통닭', 'fire', 'bar'], ['포차 갈매기', '', 'bar'], ['한밤국수', 'bowl', 'noodle'], ['을밀곱창', 'fire', 'diner'], ['이모네 전집', '', 'diner'], ['별주막', 'moon', 'bar'], ['청춘맥주', '', 'bar'], ['꼬치 한 줄', 'fire', 'bar'], ['얼큰이해장국', 'bowl', 'diner'], ['떡볶이 연구소', '', 'noodle'], ['회 뜨는 날', 'wave', 'diner'], ['솥밥 다온', 'bowl', 'diner'], ['오징어나라 앞집', 'wave', 'bar'], ['만두 빚는 집', 'bowl', 'noodle'], ['막창고집', 'fire', 'diner']];
const UP = [['PC방', '접속', 'bolt'], ['노래연습장', '메아리', 'note'], ['당구장', '큐브', ''], ['미소담은치과', '', 'tooth'], ['바른걸음 정형외과', '', 'plus'], ['맑은봄안과', '', 'eye'], ['스터디카페', '몰입', 'book'], ['필라테스', '선', ''], ['헬스', '쇠맛', 'bolt'], ['손끝네일', '', 'star'], ['피부과', '살결', ''], ['영어학원', '한마디', ''], ['만화카페', '뒹굴', 'book'], ['한의원', '쑥내음', 'leaf'], ['스크린골프', '파란', ''], ['법무사 사무소', '', ''], ['토익', '점수로', ''], ['미용실', '가위손질', ''], ['보드게임', '주사위', 'star'], ['성형외과', '윤곽', 'plus'], ['코딩학원', '첫줄', 'bolt'], ['방탈출', '열쇠', 'moon']];
const FIRMS = ['해솔타워', '다온빌딩', '나래생명', '여울증권', '두빛소프트', '마루은행', '한모루빌딩', '가온테크', '새벽게임즈', '윤슬타워', '도담보험', '아라센터', '미르데이터', '온새미로', '하람캐피탈', '누비모터스'];
const PAL = [['#c1121f', '#ffffff'], ['#ffd23f', '#1a1a1a'], ['#0b5fd0', '#ffffff'], ['#ffffff', '#c1121f'], ['#0f8a5f', '#ffffff'], ['#111318', '#ffcf4a'], ['#ff6b1a', '#ffffff'], ['#6d28d9', '#ffffff'], ['#ffffff', '#0b3d91'], ['#e6007e', '#ffffff'], ['#101820', '#4de1ff'], ['#f5efe1', '#3b2414']];
const STONE = [0xa7a39b, 0x8b8f95, 0xb7ada0, 0x74787f, 0xc3beb4, 0x9a8b7c, 0x5f656e, 0xaab0b6], WARM = [0xb59a80, 0x9b7b66, 0xc9bda9, 0x8f8a84, 0xa56a50, 0xd0cabd, 0x7c7f86];

export class Town {
  constructor(site) { Object.assign(this, { site, world: site.world, r: site.world.r, shop: 0, eat: 0, up: 0, firm: 0 }); }
  next(list, k) { return list[this[k]++ % list.length]; }

  /**
   * 1층 가게 한 줄. (x,z) 에서 시작해 dir 방향으로 len 만큼, 바깥(out)을 본다. top: 가게 윗선의 절대 높이
   * kind: shop | eat | lobby
   */
  front(x, z, yaw, len, top, { kind = 'shop', mod = 5.2, bright = 1 } = {}) {
    const { site, r } = this, n = Math.max(1, Math.round(len / mod)), W = len / n, c = Math.cos(yaw), s = Math.sin(yaw), ox = s, oz = c; // 앞(+z)을 yaw 만큼 돌린 방향
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * W, X = x + c * u, Z = z - s * u, g = Math.min(ground(X - c * W * 0.5, Z + s * W * 0.5), ground(X + c * W * 0.5, Z - s * W * 0.5)), H = top - g, o = M(X, g, Z, 0, yaw), at = (...a) => o.clone().multiply(M(...a));
      const mid = i === Math.floor(n / 2), lobby = kind === 'lobby' && (n < 3 || Math.abs(i - (n - 1) / 2) < n * 0.3), item = lobby ? null : kind === 'eat' ? this.next(EAT, 'eat') : this.next(SHOPS, 'shop'), shut = !lobby && r() < 0.05;
      const room = shut ? 'shut' : lobby ? 'lobby' : kind === 'eat' ? item[2] : item[1], gh = lobby ? H - 0.35 : Math.min(H - 1.0, 3.5), gw = W - 0.42;
      const P = [[-gw / 2, 0.06], [gw / 2, 0.06], [gw / 2, gh], [-gw / 2, gh]].map(([a, b]) => V3(a, b, 0.02).applyMatrix4(o).toArray());
      site.zone(X, Z).shop.quad(P, [ox, 0, oz], [[0, 0], [gw, 0], [gw, gh - 0.06], [0, gh - 0.06]], { aA: [ROOM[room], r(), gw, gh - 0.06] });
      const frame = lobby ? 0x8d8a84 : r.pick([0x2a2c30, 0x3a3d42, 0x6b655c, 0x4b3a2c, 0xd2cdc2, 0x23303a]);
      for (const q of [-1, 1]) site.add(box(0.24, H, 0.34), at(q * (W / 2 - 0.12), -0.3, 0.1), frame, 0.5);
      site.add(box(W, 0.2, 0.5), at(0, -0.12, 0.12), 0x77756f, 0.8); site.add(box(W, H - gh, 0.24), at(0, gh, 0.06), frame, 0.45);
      const T = shut ? '#777' : lobby ? '#fff1da' : { cafe: '#ffd9a0', bar: '#ff9ac0', diner: '#ffb469', noodle: '#ffc27a', beauty: '#ffd0dc', bakery: '#ffd9a0', book: '#ffcf96' }[room] ?? '#eaf4ff';
      if (!shut) { site.glow(X + ox * 1.6, Z + oz * 1.6, T, 0.62 * bright, 3.4); if ((i + (this.k = (this.k ?? 0) + 1)) % 2 === 0) this.world.lights.push({ p: V3(0, 2.7, 1.1).applyMatrix4(o), c: T, i: 0.75, r: -0.3 }); }
      if (lobby) { if (mid) { site.add(box(W * 1.1, 0.16, 2.2), at(0, gh - 0.2, 1.1), 0x3a3d42, 0.35); site.add(box(W * 0.9, 0.02, 0.1), at(0, gh - 0.23, 1.8), 0xfff0d0, 0.5, 2.4); } continue; }
      const [name, icon] = kind === 'eat' ? [item[0], item[1]] : [item[0], item[2]], pal = kind === 'eat' ? r.pick(PAL) : [item[3], item[4]], sh = Math.min(0.85, H - gh - 0.08), sw = W - 0.5, flag = 0.2;
      const R = site.book.text(name, { w: Math.round(Math.min(768, (128 * sw) / sh)), h: 128, bg: pal[0], fg: pal[1], icon, serif: !!name.match(/책방|너머|주막/) });
      site.add(rbox(sw + 0.08, sh + 0.08, flag, 0.03), at(0, gh + (H - gh - sh) / 2 - 0.04, 0.24), 0x202226, 0.5); site.sign(R, sw, sh, at(0, gh + (H - gh) / 2, 0.24 + flag / 2 + 0.012), shut ? 0.08 : 1.25);
      if (kind === 'eat' ? r() < 0.75 : r() < 0.45) { // 세로 돌출간판
        const v = site.book.text(name.replace(/ /g, '').slice(0, 6), { w: 96, h: 384, vert: true, bg: pal[0], fg: pal[1], icon }), y = gh + (H - gh) / 2 + 1.55, q = at(W / 2 - 0.2, y, 0.62); site.add(rbox(0.16, 2.1, 0.62, 0.03), at(W / 2 - 0.2, y - 1.05, 0.62), 0x1c1e22, 0.5);
        for (const d of [1, -1]) site.sign(v, 0.54, 2.0, q.clone().multiply(M(d * 0.093, 0, 0, 0, d * E)), 1.2);
      }
      if (r() < 0.4) { const col = r.pick([0xb23a2e, 0x2d5d46, 0x27476e, 0xd8c7a4, 0x33363b]); for (let k = 0; k < 6; k++) site.add(box((W - 0.5) / 6, 0.04, 1.15), at(-(W - 0.5) / 2 + ((k + 0.5) * (W - 0.5)) / 6, gh - 0.28, 0.78, 0.32), k % 2 ? 0xe9e4d8 : col, 0.85); }
      if (kind === 'eat' || r() < 0.3) this.standee(X + c * W * 0.3 + ox * 0.9, Z - s * W * 0.3 + oz * 0.9, yaw + r.range(-0.3, 0.3), name, pal);
      if (r() < 0.3) this.pots(X - c * W * 0.36 + ox * 0.55, Z + s * W * 0.36 + oz * 0.55);
    }
  }
  standee(x, z, yaw, name, pal) { const { site } = this, y = ground(x, z), o = M(x, y, z, 0, yaw); site.add(rbox(0.52, 0.95, 0.2, 0.04), o.clone().multiply(M(0, 0.12, 0)), 0x24262b, 0.5); site.add(box(0.6, 0.12, 0.36), o, 0x3a3d42, 0.7); const R = site.book.text(name.replace(/ /g, '').slice(0, 5), { w: 128, h: 224, vert: true, bg: pal[1], fg: pal[0] }); for (const d of [0, Math.PI]) site.sign(R, 0.46, 0.84, o.clone().multiply(M(0, 0.6, 0, 0, d)).multiply(M(0, 0, 0.105)), 0.9); this.world.addBox(x, z, 0.28, 0.14, yaw, y + 1.1); site.glow(x, z, pal[1] === '#1a1a1a' ? '#ffd23f' : pal[1], 0.12, 1); }
  pots(x, z) { const { r } = this, y = ground(x, z), put = this.site.many('pot', () => pot()); put(M(x, y, z, 0, r() * 6, 0, r.range(0.8, 1.15)), r.pick([0xffffff, 0xe6d8c4, 0xbfcfc4])); this.world.addCyl(x, z, 0.24, y + 1); }

  /** 층마다 다른 업종이 붙은 상가 간판. 옆으로 툭 튀어나온 세로 간판 줄까지 */
  stack(x, z, yaw, len, y0, floors, fh, dense = 1) {
    const { site, r } = this, c = Math.cos(yaw), s = Math.sin(yaw), o = M(x + (c * len) / 2, y0, z - (s * len) / 2, 0, yaw), at = (...a) => o.clone().multiply(M(...a));
    for (let j = 0; j < floors; j++) { const n = Math.max(1, Math.floor(len / 5.5)); for (let i = 0; i < n; i++) { if (r() > dense) continue; const [a, b, ic] = this.next(UP, 'up'), pal = r.pick(PAL), W = (len / n) * r.range(0.7, 0.92), h = fh * 0.27, X = -len / 2 + ((i + 0.5) * len) / n, Y = j * fh + fh * 0.06; const R = site.book.text(b ? `${a} ${b}` : a, { w: Math.round(Math.min(640, (96 * W) / h)), h: 96, bg: pal[0], fg: pal[1], icon: ic, sub: '' }); site.add(box(W + 0.1, h + 0.1, 0.18), at(X, Y - 0.05, 0.1), 0x222428, 0.5); site.sign(R, W, h, at(X, Y + h / 2, 0.205), r() < 0.12 ? 0.15 : 1.05); } }
    for (let j = 0; j < Math.floor(floors * 0.9); j++) { if (r() > dense) continue; const [a, b, ic] = this.next(UP, 'up'), pal = r.pick(PAL), Y = j * fh + fh * 0.52, h = Math.min(2.5, fh * 0.72), side = j % 2 && len > 8 ? -1 : 1; const R = site.book.text((b || a).replace(/ /g, '').slice(0, 5), { w: 112, h: 336, vert: true, bg: pal[0], fg: pal[1], icon: ic }); site.add(box(0.2, h + 0.08, 0.92), at(side * (len / 2 - 0.25), Y - h / 2, 0.72), 0x1e2024, 0.5); for (const d of [1, -1]) site.sign(R, 0.84, h, at(side * (len / 2 - 0.25) + d * 0.112, Y, 0.72, 0, d * E), 1.1); }
  }

  /** 옥상 설비와 항공 장애등 */
  roof(x, z, w, d, y, tall) {
    const { site, r } = this; site.add(box(w * 0.42, 3.2, d * 0.4), M(x + w * 0.1, y, z), 0x6e7176, 0.85); for (let i = 0; i < 4; i++) site.add(box(r.range(1.5, 3), r.range(1, 1.9), r.range(1.5, 3)), M(x + r.range(-0.4, 0.4) * w, y, z + r.range(-0.4, 0.4) * d), 0x8d9196, 0.7);
    if (tall) { const h = r.range(5, 13); site.add(cyl(0.14, 0.05, h, 6), M(x + w * 0.1, y + 3.2, z), 0xb8bcc2, 0.5); (this.beacons ??= []).push(V3(x + w * 0.1, y + 3.3 + h, z)); for (const q of [-1, 1]) this.beacons.push(V3(x + (q * w) / 2, y + 0.8, z + d / 2)); }
  }
  firmSign(x, z, yaw, y, name = this.next(FIRMS, 'firm'), h = 2.4, col = '#ffffff') { const w = h * [...name].length * 1.02, R = this.site.book.text(name, { w: Math.round((160 * w) / h), h: 160, bg: '#0a0d13', fg: col }); this.site.sign(R, w, h, M(x, y, z, 0, yaw), 1.7); }

  /** 네모 건물. fronts: 가게를 낼 면 { S: 'shop', … }. style 은 shade.js 의 창 양식 */
  block({ x0, x1, z0, z1, h, style = 0, fronts = {}, accent = 0, lit = 0.5, wall, stack = false, bay, floor, name, screen, shape = 'rect', ped = 0 }) {
    const { site, r, world } = this, x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, d = Math.abs(z1 - z0), zS = Math.max(z0, z1), zN = Math.min(z0, z1), gy = Math.max(ground(x0, zS), ground(x1, zS)), lob = Object.values(fronts).includes('lobby'), low = lob ? 5.6 : 4.5, Y = gy + low, seed = r();
    wall ??= r.pick(style === 4 || style === 1 ? WARM : STONE); bay ??= [1.5, 2.7, 1.45, 1.6, 2.9][style]; floor ??= style === 4 ? 3.6 : style === 1 ? 3.3 : 3.9; const n = Math.max(1, Math.round((h - low) / floor)), top = n * floor, inset = 0.42; h = top + low;
    const o = { x, z, y0: Y, base: Math.min(ground(x0, zS), ground(x1, zS)) - 1.2, style, seed, bay, floor, wall, lit, accent }, W = w - inset * 2, D = d - inset * 2;
    if (shape === 'round') loft(site, { ...o, outline: rounded(W, D, Math.min(W, D) * 0.28, 7), levels: [[0, 1], [top, 1]], smooth: true });
    else if (shape === 'step') { const a = floor * Math.round(n * 0.55), b = floor * Math.round(n * 0.8); loft(site, { ...o, outline: rect(W, D), levels: [[0, 1], [a, 1]] }); loft(site, { ...o, outline: rect(W * 0.8, D * 0.8), levels: [[a, 1], [b, 1]], base: Y + a }); loft(site, { ...o, outline: rect(W * 0.58, D * 0.62), levels: [[b, 1], [top, 1]], base: Y + b }); }
    else if (shape === 'taper') loft(site, { ...o, outline: rect(W, D), levels: [[0, 1], [floor * 3, 1], [top, 0.8]] });
    else if (ped) { const p = floor * ped; loft(site, { ...o, style: 4, bay: 2.9, accent: 0, lit: 0.75, outline: rect(W, D), levels: [[0, 1], [p, 1]] }); loft(site, { ...o, outline: rect(W * 0.86, D * 0.82), levels: [[p, 1], [top, 1]], base: Y + p }); }
    else loft(site, { ...o, outline: rect(W, D), levels: [[0, 1], [top, 1]] });
    const near = Math.abs(z) < 130; if (shape !== 'step' && shape !== 'taper' && near) for (const [bx, bz, bw, bd] of [[x, zS - inset, W, 0.4], [x, zN + inset, W, 0.4], [x0 + inset, z, 0.4, D], [x1 - inset, z, 0.4, D]]) if (!ped) site.add(box(bw, 1.1, bd), M(bx, Y + top, bz), wall, 0.8);
    if (near || h > 60) this.roof(x, z, W * (shape === 'step' ? 0.5 : 0.8), D * (shape === 'step' ? 0.5 : 0.8), Y + top, h > 55);
    world.addBox(x, z, w / 2, d / 2, 0, Y + top); const side = { S: [x0, zS, 0, w], N: [x1, zN, Math.PI, w], E: [x1, zS, E, d], W: [x0, zN, -E, d] };
    for (const [k, kind] of Object.entries(fronts)) {
      const [a, b, yaw, len] = side[k]; const s = Math.sin(yaw), c = Math.cos(yaw); this.front(a - s * 0.3, b - c * 0.3, yaw, len, Y, { kind });
      site.add(box(len, 0.35, 0.7), M(a + (c * len) / 2 - s * 0.2, Y - 0.12, b - (s * len) / 2 - c * 0.2, 0, yaw), style === 0 || style === 3 ? 0x4a4e55 : wall, 0.55);
      if (stack) this.stack(a - s * 0.4, b - c * 0.4, yaw, len, Y + 0.05, Math.min(n, stack === true ? 7 : stack), floor, kind === 'eat' ? 0.95 : 0.7);
      if (name && k !== 'N' && h > 30) this.firmSign(a + (c * len) / 2 - s * (inset - 0.3), b - (s * len) / 2 - c * (inset - 0.3), yaw, Y + top - 2.3, name, Math.min(2.6, len / 9), r.pick(['#ffffff', '#bfe3ff', '#ffe2b0', '#ffd1d1']));
      if (screen?.[k]) { const [id, sw, sh, sy] = screen[k], X = a + (c * len) / 2, Zz = b - (s * len) / 2, o2 = M(X, Y + sy + sh / 2, Zz, 0, yaw); site.add(box(sw + 0.7, sh + 0.7, 0.6, true), o2, 0x15171b, 0.4); site.screen(SHOW[id], sw, sh, o2.clone().multiply(M(0, 0, 0.33))); site.glow(X + s * 7, Zz + c * 7, id === 'wave' ? '#3aa6ff' : r.pick(['#ff9ad0', '#9ac4ff', '#ffd9a0', '#b09aff']), 0.55, 11); }
    }
    return { x, z, Y, top: Y + top };
  }
}
/** 화분에 담긴 작은 나무 */
const pot = () => fuse([[cyl(0.17, 0.23, 0.42, 10), M(), 0x8a8078, 0.8], ...Array.from({ length: 9 }, (_, i) => [sph(0.2, 7, 5), M(Math.cos(i * 2.4) * 0.13, 0.62 + i * 0.055, Math.sin(i * 2.4) * 0.13, i, i, 0, [1, 0.8, 1]), i % 2 ? 0x3f6b3a : 0x547f45, 0.9])]);
