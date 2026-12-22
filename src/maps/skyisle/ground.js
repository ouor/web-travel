import * as THREE from 'three';
import { M, V3, clamp, lerp, noise, rng, ss } from '../../lib/util.js';
import { Mesher, patch } from './gfx.js';
import { EAST, ENDS, FALL, GH, GS, GW, GX, GZ, HOUSES, ISLES, ISLETS, Isle, LOOK, MAIN, MILL, OBS, PLAZA, POOL, RUINS, SEA, STEP_UP, TREE, gy, heightGrid, roadDist, slabDist, streamAt, topOf, who } from './layout.js';

/** R 길, G 마을의 돌길, B 물가, A 나무 밑 */
export function splatTexture() {
  const d = new Uint8Array(GW * GH * 4);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    if (heightGrid[j * GW + i] < -900) continue; const x = GX + i * GS, z = GZ + j * GS, o = (j * GW + i) * 4, r = roadDist(x, z), w = x > -14 && x < 74 && z > -16 && z < 84 ? streamAt(x, z) : null, p = Math.hypot(x - POOL.x, z - POOL.z) - POOL.r;
    let town = 0; for (const h of HOUSES) town = Math.max(town, 1 - Math.hypot(x - h.x, z - h.z) / 14); town = Math.max(town, 1 - Math.hypot(x - PLAZA.x, z - PLAZA.z) / 15); let door = 9; for (const h of HOUSES) door = Math.min(door, Math.hypot(x - h.x, z - h.z) - Math.max(h.a, h.b) - 0.35); for (const [q, R] of [[RUINS, 2.9], [LOOK, 4.0], [OBS, 3.8], [MILL, 3.9]]) door = Math.min(door, Math.hypot(x - q.x, z - q.z) - R);
    town = Math.max(town, 1.3 - Math.hypot(x + 15, z - 58) / 20, 1.3 - Math.hypot(x - 133, z - 75) / 15); const ruin = slabDist(x, z); if (ruin < 1) town = 1;
    d[o] = 255 * clamp(0.5 - Math.min(r, door + 0.4, ruin * 1.6 - 0.15) / 1.8); d[o + 1] = 255 * ss(0.05, 0.4, town); d[o + 2] = 255 * Math.max(w ? 1 - ss(w.w - 0.1, w.w + 0.95, w.d) : 0, 1 - ss(-0.2, 1.0, p)); d[o + 3] = 255 * Math.max(1 - ss(6, 17, Math.hypot(x - TREE.x, z - TREE.z)), 0);
  }
  const t = new THREE.DataTexture(d, GW, GH); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/** 그림자 지도가 닿지 않는 먼 땅에 깔 그림자. spots: [x, z, 높이, 반지름, 진하기] */
export function farShade(spots, dir) {
  const c = document.createElement('canvas'), k = 1 / GS; c.width = GW; c.height = GH; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, GW, GH); x.filter = 'blur(1.6px)'; const y = Math.max(dir.y, 0.2), ox = -dir.x / y, oz = -dir.z / y, a = Math.atan2(oz, ox), l = Math.hypot(ox, oz);
  for (const [px, pz, h, r, q = 0.8] of spots) { x.fillStyle = `rgba(0,0,0,${q})`; x.save(); x.translate((px + ox * h - GX) * k, (pz + oz * h - GZ) * k); x.rotate(a); x.beginPath(); x.ellipse(0, 0, r * k * Math.sqrt(1 + l * l * 0.35), r * k, 0, 0, 7); x.fill(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; return t;
}

function groundMat(uni, mats) {
  return patch(new THREE.MeshLambertMaterial(), uni, 'ground', { more: { uPave: { value: mats.T.pave } }, pre: 'uniform sampler2D uPave;', frag: `
{vec2 p=vWP.xz;vec4 s=texture2D(uSplat,mapUv(p));vec3 b=texture2D(uBrush,p*.13).rgb,c=texture2D(uBrush,p*.52+.2).rgb;float d=distance(vWP,cameraPosition),field;vec3 g=meadow(p,field);
 g*=.8+.4*c.g*(1.-smoothstep(20.,70.,d))+.2*smoothstep(20.,70.,d);g=mix(g,g*vec3(1.35,1.28,1.1)+.015,gust(p)*smoothstep(8.,60.,d)*.75);
 // 멀리서는 꽃밭을 점점이 찍는다
 float fl=smoothstep(.54,.66,texture2D(uBrush,p*.23).g)*field*smoothstep(26.,60.,d)*(1.-s.r)*(1.-s.b);float hue=texture2D(uBrush,p*.009+.7).b;g=mix(g,hue<.45?vec3(.85,.80,.62):hue<.62?vec3(.80,.30,.22):vec3(.36,.42,.82),fl*.72);
 g=mix(g,g*vec3(.62,.72,.78),s.a*.55);
 g=mix(g,hue<.45?vec3(.62,.60,.36):hue<.62?vec3(.60,.33,.17):vec3(.30,.36,.52),field*.30*smoothstep(20.,70.,d)*(1.-s.r)*(1.-s.b)*(1.-s.a));
 float e=s.r+(b.b-.5)*.22+(c.r-.5)*.2,pm=smoothstep(.38,.6,e);vec3 st=texture2D(uPave,p/2.7).rgb,dirt=mix(vec3(.44,.34,.215),vec3(.60,.48,.31),b.r*.6+c.g*.4);
 float lay=mix(smoothstep(.62,.7,texture2D(uBrush,p*.05+.1).b)*.0,1.,smoothstep(.2,.55,s.g+(b.b-.5)*.5));vec3 way=mix(dirt,st*.86*(.86+.28*c.g),lay);g=mix(g,way,pm);
 float bk=smoothstep(.25,.7,s.b+(c.r-.5)*.4);vec3 peb=mix(texture2D(uPave,p/.62+.4).rgb*vec3(.66,.67,.66),vec3(.34,.36,.24),smoothstep(.35,.7,b.b*.6+c.g*.4)*.75);g=mix(g,peb,bk*(1.-pm*.4));
 float sl=normalize(vWN).y;g=mix(g,mix(vec3(.36,.30,.24),vec3(.52,.44,.35),c.r),smoothstep(.8,.62,sl+(b.r-.5)*.2)*.8*(1.-bk));
 diffuseColor.rgb=g;gBr=(c.r-.5)*.22*(1.-pm*.4);normal=normalize(normal+(viewMatrix*vec4(b.r-.5,0.,b.g-.5,0.)).xyz*.22);}` });
}
/** 섬의 윗면. 가운데에서 가장자리로 퍼지는 고리로 짜서 둘레가 매끈하다 */
function topMesh(isle, NA, NR, pow = 0.86) {
  const pos = [], idx = []; for (let j = 0; j <= NR; j++) for (let i = 0; i < NA; i++) { const a = (i / NA) * 6.283185, r = isle.R(a) * Math.pow(j / NR, pow), x = isle.x + Math.cos(a) * r, z = isle.z + Math.sin(a) * r; pos.push(x, j === NR ? isle.h0 : topOf(isle, x, z), z); }
  for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * NA + i, b = j * NA + ((i + 1) % NA), c = a + NA, d = b + NA; idx.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** 절벽과 거꾸로 매달린 밑면 */
export function underMesh(m, isle, NA, NR, { top = 0, tint = 1 } = {}) {
  const s = isle.seed, cx = isle.x, cz = isle.z, w = Math.min(1, isle.r / 24), rows = []; if (top) for (let j = 0; j < top; j++) rows.push(['t', j / top]);
  for (const [o, y] of [[0, 0], [0.28, -0.32], [0.42, -1.0], [0.5, -2], [0.2, -3.1], [-0.4, -4.2]]) rows.push(['w', o * w, y * w]); for (let j = 1; j <= NR; j++) rows.push(['u', Math.pow(j / NR, 1.35)]);
  const depth = isle.deep * 1.1; m.rings(NA, rows.length - 1, (i, j) => {
    const a = (i / NA) * 6.283185, R = isle.R(a), c = Math.cos(a), q = Math.sin(a), [k, u, v] = rows[j]; if (k === 't') { const r = R * Math.pow(u, 0.85), x = cx + c * r, z = cz + q * r; return [x, isle.top(x, z), z]; }
    if (k === 'w') { const jag = v < -0.2 ? (noise(a * R * 0.3 + s, v * 0.7) - 0.5) * 2.6 * w + (noise(a * R * 0.11 + s * 3, 5) - 0.6) * 2.4 * w * ss(0, -3, v) : (noise(a * R * 0.6 + s, 3) - 0.5) * 0.5 * w; const r = R + u + jag; return [cx + c * r, isle.h0 + v, cz + q * r]; }
    const r = Math.max(0.001, R * (1 - u) - 1.4 * w * (1 - u)), x = cx + c * r, z = cz + q * r; return [x, Math.min(isle.h0 - 4.4 * w, isle.under(x, z)), z];
  }, { flip: false, col: (i, j, p) => { const d = ss(0, 1, (isle.h0 - p[1]) / depth), k = (1.06 - 0.3 * d) * tint; return [k * (1 - 0.2 * d), k * (1 - 0.12 * d), k * (1 + 0.12 * d)]; } }); return m;
}
/** 울퉁불퉁한 바위. 여러 모양을 돌려 쓴다 */
export function boulder(m, seed, mat, col = [1, 1, 1], N = 12) { const o = m.count, r = rng(seed), q = [r() * 40, r() * 40], cut = Array.from({ length: 7 }, () => { const u = r.range(-0.5, 1), a = r() * 6.283, h = Math.sqrt(1 - u * u); return [V3(Math.cos(a) * h, u, Math.sin(a) * h), r.range(0.62, 0.9)]; }); m.rings(N, Math.round(N * 0.7), (i, j) => { const a = (i / N) * 6.283, b = (j / Math.round(N * 0.7)) * Math.PI, d = V3(Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)); let k = 1 + (noise(d.x * 1.6 + q[0] + d.y, d.z * 1.6 + q[1] - d.y) - 0.5) * 0.5; for (const [n, l] of cut) { const t = d.dot(n); if (t * k > l) k = lerp(k, l / t, 0.86); } return [d.x * k, d.y * k, d.z * k]; }, { flip: false, col: () => col }); return m.warp(o, mat); }

export function buildGround(world, uni, mats) {
  const { scene } = world, r = rng(41), gm = world.own(groundMat(uni, mats)); mats.ground = gm;
  for (const [isle, a, b] of [[MAIN, 440, 116], [EAST, 180, 40]]) { const g = new THREE.Mesh(topMesh(isle, a, b), gm); g.receiveShadow = true; g.castShadow = false; g.matrixAutoUpdate = false; scene.add(g); }
  underMesh(new Mesher(), MAIN, 320, 66).mesh(scene, mats.rock, { cast: false }); underMesh(new Mesher(), EAST, 130, 32).mesh(scene, mats.rock, { cast: false });
  for (const i of ISLETS) underMesh(new Mesher(), i, i.r > 10 ? 120 : 64, i.r > 10 ? 34 : 16, { top: i.r > 10 ? 14 : 8 }).mesh(scene, mats.rock, { cast: false });
  // 걸을 수 없는 먼 섬
  const FAR = [[-330, -250, 46, 30, 41], [-60, -430, 58, 70, 42], [250, -340, 38, 95, 43], [420, -120, 52, 10, 44], [400, 190, 36, -20, 45], [120, 420, 44, 15, 46], [-300, 280, 50, 40, 47], [-470, -20, 40, 85, 48], [40, -640, 70, 150, 49], [-520, -420, 60, 120, 50], [620, -420, 80, 90, 51]].map(([x, z, R, h0, seed]) => new Isle({ x, z, r: R, h0, seed, deep: R * 1.05, wob: 1.35 }));
  for (const f of FAR) underMesh(new Mesher(), f, 100, 30, { top: 12 }).mesh(scene, mats.rock, { cast: false, receive: false });
  // 바위 다리: 두 섬을 잇는 아치
  const arch = (A, B, lift, rad) => { const a = Math.atan2(B.z - A.z, B.x - A.x), p = V3(A.x + Math.cos(a) * (A.R(a) - 3), A.h0 - 1.6, A.z + Math.sin(a) * (A.R(a) - 3)), q = V3(B.x - Math.cos(a) * (B.R(a + Math.PI) - 3), B.h0 - 1.6, B.z - Math.sin(a) * (B.R(a + Math.PI) - 3)), pts = []; for (let i = 0; i <= 26; i++) { const t = i / 26; pts.push(p.clone().lerp(q, t).add(V3(0, lift * 4 * t * (1 - t), 0))); } const m = new Mesher(); m.tube(pts, (j, an) => { const t = j / 26; return rad * (1 + 1.1 * (2 * t - 1) ** 4) * (0.8 + 0.5 * noise(j * 0.45 + A.seed, an * 1.3) + 0.25 * noise(j * 1.3, an * 2.6)); }, 18, { col: () => [1, 0.97, 0.96] }); m.mesh(scene, mats.rock, { cast: false }); };
  arch(ISLETS[0], ISLETS[1], 5.5, 1.9); arch(FAR[2], new Isle({ x: 318, z: -372, r: 20, h0: 88, seed: 60 }), 12, 5); underMesh(new Mesher(), new Isle({ x: 318, z: -372, r: 20, h0: 88, seed: 60, deep: 22 }), 60, 12, { top: 6 }).mesh(scene, mats.rock, { cast: false, receive: false });

  // ── 바위: 가장자리의 턱과 들판
  const rocks = [new Mesher(), new Mesher(), new Mesher(), new Mesher()], put = (x, z, s, sy = 0.7, sink = 0.35, hit = true) => { const y = gy(x, z), k = (x < 0 ? 0 : 1) + (z < 0 ? 0 : 2), v = r.range(0.92, 1.08); boulder(rocks[k], r() * 1e4, M(x, y - s * sy * sink, z, r.range(-0.25, 0.25), r() * 6.28, r.range(-0.25, 0.25), [s * r.range(0.85, 1.2), s * sy, s * r.range(0.8, 1.1)]), [v, v, v], s > 0.7 ? 14 : 9); if (hit && s > 0.42) world.addCyl(x, z, s * 0.82, y + s * sy * (1 - sink) * 0.86); };
  for (const [isle, step] of [[MAIN, 2.1], [EAST, 2.3]]) for (let a = 0; a < 6.283; a += step / isle.r) {
    const g = noise(a * 5 + isle.seed, 2.2), d = r.range(0.1, 0.8), x = isle.x + Math.cos(a) * (isle.R(a) - d), z = isle.z + Math.sin(a) * (isle.R(a) - d); if (g < 0.42 && r() < 0.62) continue; if (Math.hypot(x - ENDS.ax, z - ENDS.az) < 3.6 || Math.hypot(x - ENDS.bx, z - ENDS.bz) < 3.6 || Math.hypot(x - FALL.x, z - FALL.z) < 3.4 || Math.hypot(x - LOOK.x, z - LOOK.z) < 8) continue; put(x, z, r.range(0.3, 0.95) * (0.65 + g * 0.8), r.range(0.55, 0.95), 0.3, false); }
  for (let i = 0; i < 900 && i < 46; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 86, x = Math.cos(a) * q, z = Math.sin(a) * q; if (MAIN.inset(x, z) < 5 || roadDist(x, z) < 2 || streamAt(x, z).d < 3 || Math.hypot(x - TREE.x, z - TREE.z) < 14 || HOUSES.some((h) => Math.hypot(x - h.x, z - h.z) < 6) || Math.hypot(x - MILL.x, z - MILL.z) < 8 || Math.hypot(x - RUINS.x, z - RUINS.z) < 13) continue; const s = r.range(0.5, 1.5); put(x, z, s, r.range(0.55, 0.85)); for (let k = 0; k < 3; k++) put(x + r.range(-2, 2), z + r.range(-2, 2), s * r.range(0.2, 0.45)); }
  // 개울가의 둥근 돌과 물이 떨어지는 어귀
  for (let i = 0; i < 260; i++) { const x = r.range(-12, 70), z = r.range(-10, 80), w = streamAt(x, z); if (MAIN.inset(x, z) < 1.4 || w.d < w.w - 0.35 || w.d > w.w + 0.7 || roadDist(x, z) < 0.6) continue; put(x, z, r.range(0.16, 0.5), 0.7, 0.35, false); }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const t = V3(-Math.sin(FALL.a), 0, Math.cos(FALL.a)), o = s * (1.95 + k * 0.75), n = -k * 0.35 - 0.4; put(FALL.x + t.x * o + Math.cos(FALL.a) * n, FALL.z + t.z * o + Math.sin(FALL.a) * n, 1.05 - k * 0.12, 0.9, 0.3, false); }
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283 + r.range(-0.1, 0.1), d = POOL.r + r.range(-0.05, 0.6), x = POOL.x + Math.cos(a) * d, z = POOL.z + Math.sin(a) * d; if (streamAt(x, z).d < 1.5 || roadDist(x, z) < 0) continue; put(x, z, r.range(0.25, 0.6), 0.7, 0.4, false); }
  rocks.forEach((m) => m.mesh(scene, mats.rock)); return { FAR };
}

/** 가장자리의 부드러운 멈춤, 옆과 밑에서 날아드는 사람을 막는 바위 층 */
export function buildEdges(world, gate) {
  for (const isle of ISLES) {
    const stop = { get top() { return who.player?.flying ? -1e9 : 1e9; }, bottom: -1e9, thin: true, inside: () => false, push(p) { const dx = p.x - isle.x, dz = p.z - isle.z, d = Math.hypot(dx, dz); if (d < isle.r * 0.6 || d > isle.max + 0.6 || (who.pos?.y ?? 0) < isle.h0 - STEP_UP) return; /* p 의 y 는 늘 0 이라 사람의 높이를 따로 본다 */ const lim = isle.R(Math.atan2(dz, dx)) - 0.95; if (d > lim && d < lim + 1.6 && !gate(p.x, p.z)) { p.x = isle.x + (dx / d) * lim; p.z = isle.z + (dz / d) * lim; } } };
    const near = (o, shape, r0) => { for (let a = Math.floor((isle.x - isle.max - 2) / 6); a <= (isle.x + isle.max + 2) / 6; a++) for (let b = Math.floor((isle.z - isle.max - 2) / 6); b <= (isle.z + isle.max + 2) / 6; b++) { const x = a * 6 + 3, z = b * 6 + 3, e = isle.inset(x, z); if (e > -7 && e < r0) world.register(shape, x, z, 0.1); } };
    near(0, stop, 9); const full = isle.deep * 1.32 + 6; let top = isle.h0 - STEP_UP + 0.46, k = 0;
    while (top > isle.h0 - full && top > SEA) { const t = top, bottom = t - (k ? 5 : 3.2), mid = (t + bottom) / 2, rock = (x, z) => { const e = isle.inset(x, z); return e > (t > isle.h0 - 4 ? -0.4 : 0) && (t > isle.h0 - 4 || isle.under(x, z) < mid); };
      near(0, { top: t, bottom, inside: (x, z, pad) => { const dx = x - isle.x, dz = z - isle.z, d = Math.hypot(dx, dz) || 1; return d > isle.max + 1 ? false : rock(x - (dx / d) * pad, z - (dz / d) * pad); }, push(p, R) { const dx = p.x - isle.x, dz = p.z - isle.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; if (d > isle.max + 1) return; for (let q = 0; q < 24 && rock(p.x - ux * R, p.z - uz * R); q++) { p.x += ux * 0.2; p.z += uz * 0.2; } } }, 1e9); top = bottom; k++; }
  }
}
