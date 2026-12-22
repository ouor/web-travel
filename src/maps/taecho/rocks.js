import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, V3, lerp, rng, ss } from '../../lib/util.js';
import { SOIL, patched } from './look.js';
import { BIG, POOLS, VENTS, edge, fb, height, matK, mid, nearVent, open, poolD, poolPoint, shore, slope, terraceK } from './layout.js';

const tab = (() => { const r = rng(99), t = new Float32Array(4096); for (let i = 0; i < 4096; i++) t[i] = r(); return t; })(), hs = (i, j, k) => tab[(Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791)) >>> 7 & 4095];
function n3(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let f = x - i, g = y - j, h = z - k; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); h = h * h * (3 - 2 * h); const L = (a, b, t) => a + (b - a) * t; return L(L(L(hs(i, j, k), hs(i + 1, j, k), f), L(hs(i, j + 1, k), hs(i + 1, j + 1, k), f), g), L(L(hs(i, j, k + 1), hs(i + 1, j, k + 1), f), L(hs(i, j + 1, k + 1), hs(i + 1, j + 1, k + 1), f), g), h); }
/** 가까운 두 점까지의 거리. 갈라진 틈과 뭉글뭉글한 덩어리에 쓴다 */
function wor(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = 9, b = 9; for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) for (let r = -1; r <= 1; r++) { const I = i + p, J = j + q, K = k + r, dx = I + hs(I, J, K) - x, dy = J + hs(I + 57, J, K + 13) - y, dz = K + hs(I, J + 91, K + 7) - z, d = dx * dx + dy * dy + dz * dz; if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [Math.sqrt(a), Math.sqrt(b)]; }

const balls = {};
/** 잘게 나눈 공. 모양마다 다시 만들지 않는다 */
function ball(d) { if (balls[d]) return balls[d]; let g = new THREE.IcosahedronGeometry(1, d); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4); return (balls[d] = { p: g.attributes.position.array, i: g.index.array }); }
/** 공의 각 방향 v 를 f(v) => [x,y,z] 로 옮긴 바위 */
function shaped(d, f) { const b = ball(d), n = b.p.length, p = new Float32Array(n); for (let k = 0; k < n; k += 3) { const q = f(b.p[k], b.p[k + 1], b.p[k + 2]); p[k] = q[0]; p[k + 1] = q[1]; p[k + 2] = q[2]; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(b.i, 1)); g.computeVertexNormals(); return g; }

/** 모난 용암 덩어리: 여러 평면으로 깎은 뒤 갈라진 틈과 거친 겉을 더한다 */
function clinker(seed, { flat = 1, planes = 13, rough = 0.2, round = 0.35, crack = 0.12 } = {}) {
  const r = rng(seed), P = Array.from({ length: planes }, () => { const z = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - z * z); return [Math.cos(a) * s, z, Math.sin(a) * s, r.range(0.52, 0.96)]; }), o = r() * 90;
  return (x, y, z) => {
    let d = 1.15; for (const p of P) { const c = x * p[0] + y * p[1] + z * p[2]; if (c > 0.05) d = Math.min(d, p[3] / c); } d = lerp(d, 0.92, round);
    const big = n3(x * 1.9 + o, y * 1.9, z * 1.9) - 0.5, m = n3(x * 4.6 + o, y * 4.6 + 9, z * 4.6) - 0.5, s = n3(x * 11 + o, y * 11, z * 11 + 5) - 0.5, [a, b] = wor(x * 2.3 + o, y * 2.3, z * 2.3 + o); d *= 1 + big * rough * 1.5 + m * rough * 0.8 + s * rough * 0.28 - crack * (1 - ss(0.02, 0.2, b - a)) + (0.5 - a) * rough * 0.4; return [x * d, y * d * flat, z * d];
  };
}
/** 꽃양배추처럼 뭉친 유황: 크고 작은 둥근 알갱이가 서로 파묻힌 모양 */
function cauli(seed) {
  const r = rng(seed), B = [], o = r() * 60, add = (n, d0, d1, a, b) => { for (let i = 0; i < n; i++) { const y = r.range(-0.45, 1), g = r() * 6.283, s = Math.sqrt(1 - y * y), d = r.range(d0, d1); B.push([Math.cos(g) * s * d, y * d, Math.sin(g) * s * d, r.range(a, b)]); } }; add(8, 0.25, 0.5, 0.36, 0.52); add(24, 0.6, 0.78, 0.15, 0.28); add(46, 0.8, 0.92, 0.08, 0.15);
  return (x, y, z) => { let d = 0.5; for (const b of B) { const t = x * b[0] + y * b[1] + z * b[2], q = b[3] * b[3] - b[0] * b[0] - b[1] * b[1] - b[2] * b[2] + t * t; if (q > 0 && t > 0) d = Math.max(d, t + Math.sqrt(q)); } d *= 0.97 + 0.06 * n3(x * 9 + o, y * 9, z * 9); return [x * d, (y > 0 ? y * 0.82 : y * 0.45) * d, z * d]; };
}
/** 스트로마톨라이트: 얕은 바다에서 미생물이 층층이 쌓아 올린 둥근 기둥 */
function stroma(seed) { const o = rng(seed)() * 60; return (x, y, z) => { const a = wor(x * 1.7 + o, y * 1.2, z * 1.7), n = n3(x * 2.4 + o, y * 2.4, z * 2.4) - 0.5, h = y > 0 ? Math.pow(y, 0.62) : y, R = Math.pow(Math.max(0, 1 - Math.abs(y) ** 2.1), 0.5) / Math.max(0.12, Math.hypot(x, z)) * Math.hypot(x, z), neck = y < 0.2 ? lerp(0.74, 1, ss(-0.7, 0.2, y)) : 1, l = 1 + 0.045 * Math.sin(h * 26 + n * 6), s = (1 + n * 0.26 + Math.max(0, 0.5 - a[0]) * 0.22) * neck * l, t = Math.hypot(x, z) || 1e-4; return [(x / t) * R * s, h * (1 + n * 0.16) + Math.max(0, 0.5 - a[0]) * 0.1, (z / t) * R * s]; }; }
/** 앉기 좋은 납작한 바위. 윗면을 y=0 에 맞춘다 */
function slab(seed) { const f = clinker(seed, { flat: 1, planes: 11, rough: 0.13, round: 0.45, crack: 0.05 }), o = seed; return (x, y, z) => { const p = f(x, y, z); const t = 0.018 * (n3(p[0] * 3 + o, 2, p[2] * 3) - 0.5); if (p[1] > 0) p[1] = Math.min(p[1] * 0.6 - 0.12, t); else { p[1] = p[1] * 1.15 - 0.12; const k = 1 + 0.3 * ss(-0.1, -0.7, p[1]); p[0] *= k; p[2] *= k; } return p; }; }

/** 거리에 따라 성긴 모양으로 바꾸고, 보이지 않는 것은 건너뛰는 인스턴스 무리 */
export class Field {
  constructor(world, mat) { this.world = world; this.mat = mat; this.kinds = []; this.at = V3(1e9, 0, 0); this.dir = V3(); this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); }
  kind(shape, details, cuts, cast = true) { this.kinds.push({ geos: details.map((d) => shaped(d, shape)), cuts, cast, m: [], c: [], s: [], n: 0 }); return this.kinds.length - 1; }
  add(k, mtx, col, r) { const K = this.kinds[k], e = mtx.elements; K.m.push(e); K.c.push(col); K.s.push(e[12], e[13], e[14], r); K.n++; }
  build() {
    for (const K of this.kinds) { const n = K.n; K.M = new Float32Array(n * 16); K.m.forEach((e, i) => K.M.set(e, i * 16)); K.C = new Float32Array(K.c.flat()); K.S = new Float32Array(K.s); K.mesh = K.geos.map((g, l) => { const m = new THREE.InstancedMesh(g, this.mat, Math.max(1, l || K.geos.length < 2 ? n : Math.min(n, 180))); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3), 3); m.frustumCulled = false; m.castShadow = K.cast && l < 2; m.receiveShadow = true; m.count = 0; this.world.scene.add(m); return m; }); K.m = K.c = K.s = null; }
    this.world.onUpdate(({ camera }) => this.update(camera));
  }
  update(camera) {
    camera.updateMatrixWorld(); const p = camera.position, d = camera.getWorldDirection(V3()); if (p.distanceToSquared(this.at) < 0.8 && d.dot(this.dir) > 0.9975) return; this.at.copy(p); this.dir.copy(d);
    const F = this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).planes;
    for (const K of this.kinds) {
      const cnt = K.mesh.map(() => 0); for (let i = 0, o = 0; i < K.n; i++, o += 4) {
        const x = K.S[o], y = K.S[o + 1], z = K.S[o + 2], r = K.S[o + 3], ds = Math.hypot(x - p.x, y - p.y, z - p.z); let vis = true; for (let f = 0; f < 5 && vis; f++) { const n = F[f].normal; vis = n.x * x + n.y * y + n.z * z + F[f].constant > -r * 1.6 - ds * 0.09 - 1; } if (!vis && ds > 26 + r * 6) continue; // 화면 밖이라도 가까우면 그림자를 드리운다
        const q = ds / r; if (q > 330) continue; let l = 0; while (l < K.cuts.length && q > K.cuts[l]) l++; let m = K.mesh[l]; if (cnt[l] >= m.instanceMatrix.count) m = K.mesh[++l]; const c = cnt[l]++; m.instanceMatrix.array.set(K.M.subarray(i * 16, i * 16 + 16), c * 16); m.instanceColor.array.set(K.C.subarray(i * 3, i * 3 + 3), c * 3);
      }
      K.mesh.forEach((m, l) => { m.count = cnt[l]; m.visible = cnt[l] > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceColor.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, cnt[l] * 16); m.instanceColor.addUpdateRange(0, cnt[l] * 3); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; });
    }
  }
}

/** 인스턴스 색의 r = 녹, g = 석회, b = 유황. b 가 2 이상이면 스트로마톨라이트 */
const rockMat = (world, uni) => patched(world, uni, 'rock', {}, { common: `${SOIL}float gW;vec3 gN;`, body: `{vec3 wn=toWorld(normal);float dist=length(vWP-cameraPosition),far=smoothstep(14.,80.,dist),gy=landH(vWP.xz);vec3 c,bp,W=triW(wn),z=vColor.rgb;float ro;float st=step(1.5,z.b);if(st>.5)z.b=0.;
 vec4 nn=tri(vWP*.31,W);float low=1.-smoothstep(.0,.55,vWP.y-gy+(nn.g-.5)*.8);soil(vWP,vec4(0.,z.g+low*z.g*.8,z.r+(nn.r-.5)*.5+low*.12,z.b),vec3(1.25,.0,0.),far,c,ro,bp,gW,W);
 if(st>.5){float y=vWP.y*13.+nn.r*3.;float b=sin(y*2.4)*.5+.5;c=mix(vec3(.115,.088,.060),vec3(.27,.205,.135),b*.65+nn.b*.35);c=mix(c,mix(vec3(.060,.045,.030),vec3(.105,.105,.035),nn.r),smoothstep(.25,.75,wn.y+(nn.g-.5)*.9)*.75);c*=.7+.5*tri(vWP*1.1,W).b;bp=triN(vWP*.9,W,1.)*1.1+vec3(0.,cos(y*2.4)*.22,0.)*W.y;float wt=smoothstep(.42,.08,vWP.y+(nn.g-.5)*.25);c*=1.-.45*wt;gW=max(wt,.35);ro=mix(.8,.35,wt);}
 float ao=smoothstep(-.12,.42,vWP.y-gy);diffuseColor.rgb=c*mix(.55,1.,ao)*mix(.72,1.06,smoothstep(-.6,.7,wn.y));roughnessFactor=ro;gN=normalize(wn-bp*mix(1.15,.3,far));normal=normalize((viewMatrix*vec4(gN,0.)).xyz);}`,
  out: 'if(gW>.05){vec3 V=normalize(vWP-cameraPosition),R=reflect(V,gN);R.y=abs(R.y);outgoingLight+=mix(gLo,gHi,smoothstep(0.,.8,R.y))*(.015+.3*pow(1.-max(dot(-V,gN),0.),4.))*gW;}outgoingLight=min(outgoingLight,vec3(1.));' });

/** 바위·유황·스트로마톨라이트를 놓고 충돌과 앉을 자리를 등록한다 */
export function buildRocks(world, uni, hide) {
  const F = new Field(world, rockMat(world, uni)), r = rng(515), big = [1, 2, 3].map((s) => F.kind(clinker(s * 11, { planes: 9 + s, rough: 0.19 + s * 0.012, round: 0.1, flat: 0.82 }), [13, 4, 1], [5, 48])), knob = [5].map((s) => F.kind(clinker(s * 11, { round: 0.22, rough: 0.26, crack: 0.14, flat: 0.8 }), [9, 2], [13])), sul = [1, 2].map((s) => F.kind(cauli(s * 7), [15, 7, 2], [7, 22])), dome = [1, 2].map((s) => F.kind(stroma(s * 5), [13, 5], [11])), flat = [3].map((s) => F.kind(slab(s * 17), [12], []));
  const grit = F.kind(clinker(91, { round: 0.3, rough: 0.2, flat: 0.75 }), [2, 1], [45], false);
  const colOf = (x, z) => { const n = fb(x * 0.052 + 9, z * 0.052 - 4, 3), pd = poolD(x, z); return [ss(0.46, 0.62, n) * 0.62 + r.range(-0.1, 0.12), Math.max(pd < 1.6 ? 0.42 * (1 - ss(0.2, 1.6, pd)) : 0, terraceK(x, z) * 0.5), 0]; };
  /** 바위 하나. sink 는 땅에 묻히는 비율. 허리보다 큰 것은 막고, 작은 것은 밟고 넘는다 */
  const put = (x, z, s, o = {}) => { if (x > -6 && x < 9 && z > 12.5 && z < 25.6) s = Math.min(s, 0.3); if (nearVent(x, z)) return; /* 유황밭은 비워 두고, 출발점과 전망 언덕에서 온천을 가리지 않게 */ const k = o.kind ?? r.pick(s < 0.34 ? knob : big), y = height(x, z) + 0.16 * (1 - ss(0.5, 1.5, poolD(x, z))), S = [s * r.range(0.82, 1.25), s * r.range(0.68, 1.02), s * r.range(0.82, 1.25)], m = M(x, y + S[1] * (o.lift ?? (s < 0.4 ? 0.08 : 0.2)), z, r.range(-0.3, 0.3), r() * 6.28, r.range(-0.3, 0.3), S); F.add(k, m, o.col ?? colOf(x, z), s * 1.15); if (s > 0.36 && !o.free) world.addCyl(x, z, s * 0.78, y + S[1] * 0.92); };
  const heap = (x, z, n, s, spread, chk = true) => { for (let i = 0; i < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * spread, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (chk && !open(px, pz, 0.25)) continue; put(px, pz, s * r.range(0.35, 1.1) * (1 - (d / spread) * 0.45)); } };
  const nearCam = (x, z) => Math.hypot(x - 6.6, z - 15.5) < 2.2 || Math.hypot(x - 1.6, z - 27) < 2.4;
  // 온천 뒤와 비탈 아래에 쌓인 용암
  for (let i = 0; i < 74; i++) { const a = lerp(3.05, 6.0, i / 73) + r.range(-0.02, 0.02), k = 1.13 + r() * 0.1, [x, z] = poolPoint(BIG, a, k); if (a > 5.35 && r() < 0.45) continue; put(x, z, r.range(0.7, 1.9) * (a > 5.3 ? 0.5 : 1), { lift: 0.32 }); if (r() < 0.8) { const [u, v] = poolPoint(BIG, a, k + r.range(0.08, 0.2)); if (open(u, v, 0.6)) put(u, v, r.range(0.4, 1.3) * (a > 5.3 ? 0.6 : 1)); } }
  for (let i = 0; i < 44; i++) { const [x, z] = poolPoint(BIG, r.range(-0.25, 2.2), 1.16 + r() * 0.24); if (!nearCam(x, z) && Math.abs(x - 6.6) > 1.6) put(x, z, r.range(0.12, 0.62)); }
  POOLS.slice(1).forEach((p) => { const n = Math.round(p.R * 3.2); for (let i = 0; i < n; i++) { const a = r() * 6.283, [x, z] = poolPoint(p, a, 1 + r.range(0.75, 2.2) / p.R); if (open(x, z, 0.35) && Math.abs(x - mid(z)) > 2.2) put(x, z, r.range(0.12, 0.7) * (r() < 0.15 ? 1.6 : 1)); } });
  for (let i = 0; i < 34000 && F.kinds.slice(0, 4).reduce((a, k) => a + k.n, 0) < 6800; i++) {
    const x = r.range(-78, 84), z = r.range(-176, 46), e = edge(x, z); if (e > 0.94 || nearCam(x, z)) continue; const sl = slope(x, z), d = Math.abs(x - mid(z)), n = fb(x * 0.13 + 70, z * 0.13, 3), toe = ss(0.12, 0.5, sl) * (1 - ss(1.4, 2.2, sl)), far = ss(26, 60, Math.abs(x)) * 0.62; let p = (0.05 + toe * 0.95) * ss(0.33, 0.55, n) * (1 - far); if (d < 4) p *= 0.1; if (z - shore(x) < 0) p *= 0.35; if (r() > p || !open(x, z, 0.4)) continue;
    const s = (0.12 + 1.5 * r() ** 2.4) * (0.75 + 0.8 * toe); put(x, z, s); if (s > 0.55) for (let k = 0; k < 3; k++) { const a = r() * 6.28, q = s * r.range(0.8, 1.5), u = x + Math.cos(a) * q, v = z + Math.sin(a) * q; if (open(u, v, 0.3)) put(u, v, s * r.range(0.18, 0.5)); }
  }
  for (const [x, z, n, s, w] of [[-17, -12, 22, 1.3, 5], [9.8, -27, 9, 0.85, 2.6], [8.2, -22.5, 10, 0.8, 1.8], [7.6, -12, 8, 0.7, 1.7], [12.6, -9.8, 14, 1.0, 3], [1.4, -12, 5, 0.3, 2], [0.8, -26.5, 9, 0.8, 2], [-1, -39, 6, 0.6, 1.8], [10.8, -34, 12, 1.0, 2.6], [15, 9, 14, 0.9, 3], [9.4, 18.6, 12, 0.75, 2], [13, -54, 9, 0.8, 2], [25, -140, 10, 0.8, 4], [8, -143, 10, 0.9, 3.5], [30, -152, 9, 1.1, 5], [3.5, -153, 12, 1.4, 4.5]]) heap(x, z, n, s, w);
  // 유황: 구멍 둘레에 알갱이가 무더기로 쌓이고, 바깥으로 갈수록 부스러기만 흩어진다
  VENTS.forEach(([x, z, k, R], i) => {
    const one = (u, v, s, lift = 0) => { if (poolD(u, v) < 0.4 || terraceK(u, v) > 0.6 || slope(u, v) > 0.6 || (i === 1 && Math.abs(u - 6.6) < 1.1 && v > 14.4)) return; F.add(r.pick(sul), M(u, height(u, v) + s * 0.05 + lift, v, r.range(-0.4, 0.4), r() * 6.28, r.range(-0.4, 0.4), [s * r.range(0.85, 1.2), s * r.range(0.6, 1), s * r.range(0.85, 1.2)]), [0, r() < 0.2 ? 0.35 : 0, r.range(0.95, 1.3)], s); if (s > 0.34) world.addCyl(u, v, s * 0.72, height(u, v) + lift + s * 0.6); };
    for (let c = Math.round(3 + R * 0.9 * k); c > 0; c--) { const a = r() * 6.283, d = r() ** 0.7 * R * 0.72, u = x + Math.cos(a) * d, v = z + Math.sin(a) * d * 0.85, S = r.range(0.2, 0.52) * (0.65 + 0.45 * k) * (1 - (d / R) * 0.4); one(u, v, S); for (let j = 0; j < 13; j++) { const b = r() * 6.283, e = S * r.range(0.55, 2.1), s = S * r.range(0.14, 0.62) * (1 - 0.2 * e / S); one(u + Math.cos(b) * e, v + Math.sin(b) * e, s, e < S ? S * 0.3 : 0); } }
    for (let j = 0; j < 26 * k; j++) { const a = r() * 6.283, d = r.range(0.2, 1.05) * R; one(x + Math.cos(a) * d, z + Math.sin(a) * d, r.range(0.03, 0.12)); }
  });
  // 발밑의 잔돌. 가까이에서만 그린다
  for (let i = 0, c = 0; i < 26000 && c < 3600; i++) { const near = i % 2, x = near ? r.range(-13, 18) : r.range(-26, 32), z = near ? r.range(8, 34) : r.range(-148, 10), g = fb(x * 0.4 + 11, z * 0.4, 3); if (r() > ss(0.38, 0.62, g) || matK(x, z) > 0.35 || !open(x, z, 0.2)) continue; const s = 0.025 + 0.085 * r() ** 2; F.add(grit, M(x, height(x, z) + s * 0.25, z, r() * 6.28, r() * 6.28, 0, [s, s * r.range(0.6, 1), s * r.range(0.7, 1.2)]), colOf(x, z), s); c++; }
  // 얕은 바다의 스트로마톨라이트
  let n = 0; for (let i = 0; i < 2600 && n < 300; i++) { const x = r.range(9, 36), z = r.range(-166, -149.5), y = height(x, z), g = fb(x * 0.2 + 4, z * 0.2, 2); if (y > -0.04 || y < -1.3 || g < 0.43 || (Math.abs(x - 20.5) < 1.6 && z > -156)) continue; const s = (0.14 + 0.36 * r() ** 1.5) * (g > 0.55 ? 1.25 : 0.9), top = r.range(0.06, 0.42), h = Math.max(0.16, (top - y + 0.12) / 1.25); F.add(r.pick(dome), M(x, y + h * 0.35, z, 0, r() * 6.28, 0, [s, h, s]), [0, 0, 2], s * 1.3); world.addCyl(x, z, s * 0.86, y + h * 1.33); n++; }
  // 앉기 좋은 바위
  for (const [x, z, yaw, s] of [[3.6, 26.4, Math.PI + 0.15, 0.72], [6.2, 8.8, -1.75, 0.6], [-2.6, -24.6, -1.9, 0.6], [6.6, -65.5, -1.2, 0.62], [9.2, -99.4, 0.95, 0.6], [17.4, -147.4, Math.PI - 0.1, 0.72], [24.6, -145.6, Math.PI + 0.2, 0.62]]) { const y = height(x, z), t = y + 0.37; F.add(flat[0], M(x, t, z, 0, r() * 6.28, 0, [s, 0.7, s]), [0.18, 0.1, 0], s * 1.2); for (let i = 0; i < 5; i++) { const a = yaw + Math.PI + r.range(-1.5, 1.5), d = s * r.range(0.95, 1.25); put(x + Math.sin(a) * d, z + Math.cos(a) * d, r.range(0.1, 0.24)); } world.addSeat({ x: x + Math.sin(yaw) * 0.12, z: z + Math.cos(yaw) * 0.12, y: t - 0.01, yaw }); world.addCyl(x, z, Math.min(0.42, s * 0.66), t); }
  F.build(); hide.push(...F.kinds[grit].mesh, ...F.kinds[knob[0]].mesh.slice(1)); hide.low.push(...F.kinds.flatMap((K) => K.mesh.map((m, l) => [m, K.geos[l], K.geos[Math.min(l + 1, K.geos.length - 1)]]))); return F;
}
