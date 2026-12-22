import * as THREE from 'three';
import { box, loft, M, oval, rbox, rect, V3 } from './geo.js';
import { ALLEY, BLOCKS, END, ground, LINE } from './layout.js';

/** 어느 건물이 어디에 서는지. 앞줄은 하나하나 정하고, 뒤쪽은 씨앗으로 채운다 */
export function planTown(town) {
  const { site, world, r } = town, [B0, B1, B2, B3, B4] = BLOCKS;
  /** 테헤란로에 면한 앞줄. s: -1 북쪽, 1 남쪽 */
  const row = (s, lots) => {
    const f = s < 0 ? 'S' : 'N'; let px = null;
    for (const { x0, x1, d = 30, back = 0, side = {}, kind = 'shop', bare = false, ...o } of lots) {
      const z = s * (LINE + back); town.block({ x0, x1, z0: z, z1: s * (LINE + d + back), fronts: bare ? {} : { [f]: kind, ...side }, ...o });
      if (px !== null && x0 - px > 0.2) gap(px, x0, s); px = x1;
    }
  };
  /** 건물 사이 틈: 안쪽에 철문을 달아 막는다 */
  const gap = (a, b, s) => { const x = (a + b) / 2, w = b - a, z = s * (LINE + 3.2), y = ground(x, z); site.add(box(w, 2.6, 0.12), M(x, y, z), 0x5b6067, 0.6); for (let i = 0; i < 6; i++) site.add(box(w, 0.05, 0.16), M(x, y + 0.3 + i * 0.4, z), 0x484c52, 0.6); site.add(box(0.8, 0.7, 0.35), M(x, y + 3, z - s * 0.2), 0xc9ccce, 0.6); world.addBox(x, z + s * 1, w / 2 + 0.3, 1.2, 0, y + 30); };

  // ── 강남역. 유리 탑과 전광판, 뒷골목
  row(-1, [
    { x0: -560, x1: -520, h: 60, bare: true }, { x0: -517, x1: -484, h: 88, bare: true, accent: 3 }, { x0: -481, x1: -452, h: 50, style: 1, bare: true }, { x0: -449, x1: -414, h: 112, bare: true, accent: 2 }, { x0: -411, x1: -384, h: 58, style: 3, bare: true },
    { x0: -381, x1: -349, h: 84, style: 0, kind: 'lobby' }, { x0: -347, x1: -319, h: 48, style: 2, name: '도담보험' }, { x0: -317, x1: B0.xb, h: 40, style: 4, stack: 3, side: { E: 'shop' }, d: 28, lit: 0.8, screen: { S: ['ads', 17, 8.5, 15], E: ['flow', 15, 12, 13] } },
  ]);
  row(-1, [
    { x0: B1.xa, x1: ALLEY.x - 4.4, h: 37, d: 24, style: 4, lit: 0.85, stack: 3, side: { W: 'shop', E: 'eat' }, screen: { S: ['ads', 10, 15, 14], W: ['ads', 20, 12, 15] } },
  ]);
  row(-1, [
    { x0: ALLEY.x + 4.4, x1: -195.5, h: 33, d: 24, style: 4, lit: 0.85, stack: 6, side: { W: 'eat' } }, { x0: -194, x1: -168, h: 76, style: 3, accent: 1, kind: 'lobby', name: '윤슬타워' }, { x0: -166, x1: -138, h: 104, shape: 'taper', accent: 2, kind: 'lobby', name: '새벽게임즈' },
    { x0: -135.5, x1: -118, h: 46, style: 2 }, { x0: -116, x1: B1.xb, h: 32, style: 4, lit: 0.8, stack: 5, side: { E: 'shop' } },
  ]);
  row(1, [
    { x0: B1.xa, x1: -204, h: 118, style: 0, accent: 4, shape: 'round', side: { W: 'shop' }, screen: { N: ['ads', 20, 11, 12] }, name: '두빛소프트' }, { x0: -202, x1: -182, h: 54, style: 1, wall: 0x9b7b66 }, { x0: -179.5, x1: -150, h: 90, shape: 'step', accent: 3, kind: 'lobby', name: '나래생명' },
    { x0: -148, x1: -128, h: 42, style: 4, stack: 5, lit: 0.75 }, { x0: -126, x1: B1.xb, h: 70, style: 3, side: { E: 'shop' }, name: '가온테크', accent: 1 },
  ]);
  // 남서쪽의 휘고 비틀린 탑 두 채
  const twist = (x, z, w, d, h, o) => { const y0 = ground(x, z) + 5.5, n = 26; loft(site, { x, z, y0, base: y0 - 7, outline: oval(w, d, 44, o.p ?? 0.72), smooth: true, style: 0, seed: o.seed, bay: 1.5, floor: 3.9, lit: 0.55, accent: o.accent, levels: Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [t * h, o.s(t), o.t(t), o.dx?.(t) ?? 0, 0]; }) }); town.roof(x + (o.dx?.(1) ?? 0), z, w * 0.4, d * 0.4, y0 + h, true); world.addBox(x, z, w / 2 - 0.5, d / 2 - 0.5, 0, y0 + h); };
  twist(-307, 46, 34, 34, 122, { seed: 0.13, accent: 3, s: (t) => 1 - 0.22 * t * t, t: (t) => t * 1.25 });
  twist(-352, 48, 40, 30, 104, { seed: 0.52, accent: 2, p: 0.6, s: (t) => 1 + 0.1 * Math.sin(t * 9.4), t: () => 0, dx: (t) => Math.sin(t * 7.2) * 2.6 });
  for (const [a, len] of [[-322, 30], [-368, 32]]) { const y = ground(a + len / 2, 29) + 5.4; town.front(a + len, 29.6, Math.PI, len, y, { kind: 'lobby' }); site.add(rbox(len + 2, 0.5, 4.4, 0.1), M(a + len / 2, y, 30.4), 0x3a3f46, 0.4); world.addBox(a + len / 2, 31, len / 2, 1.6, 0, y + 0.5); }
  for (const [a, b] of [[-338, -322], [-290.6, -289], [-376, -368]]) gap(a, b, 1);
  row(1, [{ x0: -560, x1: -523, h: 70, bare: true }, { x0: -520, x1: -490, h: 98, bare: true, accent: 1, style: 3 }, { x0: -487, x1: -452, h: 56, bare: true, style: 1 }, { x0: -449, x1: -418, h: 120, bare: true, accent: 4 }, { x0: -415, x1: -379, h: 62, bare: true, style: 2 }]);

  // ── 역삼역. 언덕 위 사무실
  row(-1, [
    { x0: B2.xa, x1: -44, h: 50, style: 1, side: { W: 'shop' }, name: '온새미로' }, { x0: -42, x1: -13, h: 126, accent: 2, kind: 'lobby', name: '해솔타워', shape: 'step' }, { x0: -11, x1: 14, h: 92, style: 3, back: 13, d: 26, accent: 1, kind: 'lobby', name: '미르데이터' },
    { x0: 16, x1: 40, h: 60, style: 2, name: '여울증권' }, { x0: 42, x1: B2.xb, h: 34, style: 4, stack: 6, lit: 0.85, side: { E: 'eat' } },
  ]);
  row(1, [
    { x0: B2.xa, x1: -38, h: 80, side: { W: 'shop' }, kind: 'lobby', name: '아라센터', accent: 3 }, { x0: -36, x1: -16, h: 31, style: 4, stack: 6, lit: 0.8 }, { x0: -14, x1: 18, h: 138, shape: 'round', accent: 1, kind: 'lobby', name: '한모루빌딩' }, { x0: 20, x1: 44, h: 58, style: 1, wall: 0xa56a50 }, { x0: 46, x1: B2.xb, h: 44, style: 2, side: { E: 'shop' }, screen: { N: ['bars', 12, 7, 10] } },
  ]);
  // ── 선릉역 남쪽과 삼성역
  row(1, [
    { x0: B3.xa, x1: 136, h: 66, side: { W: 'shop' }, style: 3, name: '하람캐피탈', accent: 1 }, { x0: 138, x1: 164, h: 96, accent: 3, kind: 'lobby', name: '다온빌딩' }, { x0: 166, x1: 189, h: 50, style: 1 }, { x0: 191, x1: 211, h: 36, style: 4, stack: 5, lit: 0.8 }, { x0: 213, x1: B3.xb, h: 84, shape: 'round', side: { E: 'shop' }, accent: 4, screen: { N: ['ads', 15, 9, 11] }, name: '누비모터스' },
  ]);
  row(1, [{ x0: B4.xa, x1: 326, h: 62, side: { W: 'shop' }, style: 0, kind: 'lobby', name: '여울증권', accent: 2 }, { x0: 328, x1: 356, h: 88, style: 3, accent: 1 }, { x0: 359, x1: 392, h: 54, style: 1, bare: true }, { x0: 395, x1: 430, h: 108, bare: true, accent: 3 }, { x0: 433, x1: 470, h: 66, bare: true, style: 2 }, { x0: 473, x1: 505, h: 92, bare: true, accent: 2 }, { x0: 508, x1: 560, h: 58, style: 1, bare: true }]);
  row(-1, [{ x0: 425, x1: 462, h: 78, bare: true, accent: 2 }, { x0: 465, x1: 500, h: 110, bare: true, accent: 1, style: 3 }, { x0: 503, x1: 560, h: 60, bare: true, style: 2 }]);

  // ── 교차로에 면한 옆줄과 골목
  const column = (x0, x1, f, s, z0, z1, o = {}) => { let z = z0; while (z < z1 - 8) { const near = z < 90, d = Math.min(z1 - z, r.range(...(o.d ?? [15, 21]))); town.block({ x0, x1, z0: s * z, z1: s * (z + d), h: r.range(...(o.h ?? [20, 48])), style: r.pick(o.st ?? [4, 4, 1, 2]), lit: 0.7, fronts: near ? { [f]: o.kind ?? 'shop', ...(o.also ? { [o.also[0]]: o.also[1] } : {}) } : {}, stack: near && (o.stack ?? 4), accent: 0 }); z += d + (o.gap ?? 0.4); } };
  for (const [b, side] of [[B0, 1], [B1, 1], [B1, 0], [B2, 1], [B2, 0], [B3, 1], [B3, 0], [B4, 0]]) for (const s of [-1, 1]) {
    if (s < 0 && ((b === B1 && !side) || b === B3 || b === B4)) continue; if (b === B0 && s > 0 && side) { column(b.xb - 24, b.xb, 'E', s, 68, 300); continue; }
    const w = r.range(20, 25); if (side) column(b.xb - w, b.xb, 'E', s, 57.4, 300); else column(b.xa, b.xa + w, 'W', s, 57.4, 300);
  }
  const eat = { kind: 'eat', stack: 6, d: [8, 11], h: [17, 27], st: [4, 4, 1] };
  column(B1.xa, ALLEY.x - 4.4, 'E', -1, 51.4, 92, { ...eat, also: ['W', 'shop'] }); column(ALLEY.x + 4.4, -199, 'W', -1, 51.4, 92, eat); town.block({ x0: B1.xa, x1: -199, z0: -93, z1: -112, h: 38, style: 4, lit: 0.85, fronts: { S: 'eat', W: 'shop' }, stack: 6 }); column(B1.xa, -205, 'W', -1, 113, 300);
  column(B3.xb - 24, B3.xb, 'E', -1, 170, 300); column(B3.xa, B3.xa + 24, 'W', -1, 112, 300); column(B4.xa, B4.xa + 24, 'W', -1, 122, 300);

  // ── 안쪽을 채우는 건물. 멀리서 보이는 겹겹의 도시
  for (const [b, x0, x1] of [[B0, -556, B0.xb - 28], [B1, B1.xa + 28, B1.xb - 28], [B2, B2.xa + 28, B2.xb - 28], [B3, B3.xa + 28, B3.xb - 28], [B4, B4.xa + 28, 556]]) for (const s of [-1, 1]) for (let z = 60; z < 290; z += 27) for (let x = x0; x < x1 - 10; x += 25) {
    const X = x + r.range(0, 3), w = Math.min(x1 - X, r.range(16, 22)), d = r.range(16, 23); if (w < 9 || r() < 0.08) continue; if (s < 0 && b === B3 && z < 165) continue; if (s < 0 && b === B4 && z < 120 && X < 424) continue; if (s < 0 && b === B2 && X < 16 && X + w > -13 && z < 80) continue; if (b === B0 && s > 0 && z < 70 && X > -378) continue;
    const tall = r() < 0.2; town.block({ x0: X, x1: X + w, z0: s * z, z1: s * (z + d), h: tall ? r.range(55, 125) : r.range(16, 46), style: tall ? r.pick([0, 0, 3, 2]) : r.pick([1, 1, 4, 2]), lit: r.range(0.35, 0.65), accent: tall && r() < 0.6 ? r.pick([1, 2, 3]) : 0 });
  }
  return { gap };
}

/** 더 먼 도시: 안개 속 스카이라인, 산, 강 건너 불빛 */
export function skyline(town) {
  const { site, r, world } = town;
  for (let i = 0; i < 620; i++) {
    const a = r() * 6.283, d = r.range(0, 1) ** 0.8, R = 380 + d * 520, x = Math.cos(a) * R * 1.25, z = Math.sin(a) * R; if (Math.abs(x) < END + 12 && Math.abs(z) < 312) continue; if (Math.abs(z) < 30) continue;
    const h = r() < 0.16 ? r.range(90, 190) : r.range(25, 80), w = r.range(18, 34), y0 = -2; loft(site, { x, z, y0, base: -10, outline: rect(w, r.range(16, 30)), levels: [[0, 1], [h, 1]], style: r.pick([0, 1, 1, 2, 3]), seed: r(), bay: 3, floor: 4, wall: r.pick([0x8b8f95, 0x9a8b7c, 0x74787f]), lit: r.range(0.3, 0.6), accent: r() < 0.14 ? r.pick([2, 3]) : 0 });
    if (h > 90) town.beacons.push(V3(x, y0 + h + 2, z));
  }
  // 동쪽 끝의 아주 높은 탑
  { const x = 760, z = 40; loft(site, { x, z, y0: 0, base: -10, outline: oval(62, 62, 28), smooth: true, levels: Array.from({ length: 15 }, (_, i) => { const t = i / 14; return [t * 330, 1 - 0.72 * t ** 1.7]; }), style: 0, seed: 0.3, bay: 3, floor: 5, lit: 0.62, accent: 2 }); for (const q of [-1, 1]) site.add(box(4, 34, 12), M(x, 326, z + q * 6.5, q * -0.08), 0x9fb0c4, 0.4, 0.5); town.beacons.push(V3(x, 366, z)); }
  // 산줄기. 북쪽 남산에는 탑이 있다
  const ridge = (R, h0, h1, col, seed) => { const n = 220, pos = [], idx = []; for (let i = 0; i <= n; i++) { const a = (i / n) * 6.283, s = Math.sin(a), k = Math.max(0, Math.abs(s) - 0.12) / 0.88, w = 0.5 + 0.5 * Math.sin(a * 7 + seed) * Math.sin(a * 3.1 + seed * 2) + 0.18 * Math.sin(a * 23 + seed) + 0.08 * Math.sin(a * 51); const h = h0 + (h1 - h0) * Math.max(0, w) * k; pos.push(Math.cos(a) * R, -20, s * R, Math.cos(a) * R, h, s * R); if (i < n) { const p = i * 2; idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, fog: false })); m.renderOrder = -5; world.scene.add(m); return m; };
  const ms = [ridge(1040, 14, 120, 0xffffff, 1.3), ridge(980, 6, 74, 0xffffff, 4.1)];
  const tw = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 3.4, 62, 8), ms[1].material); tw.position.set(-230, 122, -960); world.scene.add(tw); const pod = new THREE.Mesh(new THREE.CylinderGeometry(9, 6, 13, 14), new THREE.MeshBasicMaterial({ color: 0x5fd0ff, fog: false })); pod.position.set(-230, 137, -960); world.scene.add(pod); town.beacons.push(V3(-230, 158, -960));
  world.onUpdate(({ T }) => { ms[0].material.color.copy(T.fog).lerp(T.lo, 0.5).multiplyScalar(0.92); ms[1].material.color.copy(T.fog).multiplyScalar(0.8); pod.material.color.setRGB(0.25, 0.75, 1.1).multiplyScalar(T.lamp).add(T.fog); });
}

/** 깜빡이는 항공 장애등 */
export function beacons(town) {
  const n = town.beacons.length, p = new Float32Array(n * 3), s = new Float32Array(n); town.beacons.forEach((b, i) => { b.toArray(p, i * 3); s[i] = (i * 0.37) % 1; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({ uniforms: town.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float aS;uniform float uTime,uLamp;varying float k;void main(){k=(.25+.75*smoothstep(.55,.75,sin(uTime*2.+aS*6.283)))*uLamp;vec4 v=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(1400./-v.z,3.,26.);}', fragmentShader: 'varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.0,d);gl_FragColor=vec4(vec3(1.8,.14,.08)*a*a*a*k*2.,1.);}' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 8; town.world.scene.add(o);
}
