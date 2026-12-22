import * as THREE from 'three';
import { NOISE } from '../lib/materials.js';
import { V3, lerp, clamp, ss } from '../lib/util.js';

// 짐승을 빚는 도구. 살덩이(part)들을 하나의 매끈한 표면으로 잇고, 뼈에 묶고, 털을 입힌다.
// part: { b 뼈, p 시작, q 끝, r 굵기 또는 [시작, 끝], s [x,y,z] 눌림, k 이어지는 폭, f 털 길이(m), w 털 결 방향, cut 파낼 곳 }

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** 좌우 한 쌍. 뼈 이름의 L 이 R 로 바뀐다 */
export const both = (part) => { const f = (v) => v && [-v[0], v[1], v[2]]; return [part, { ...part, b: part.b.replace(/L(?=\d*$)/, 'R'), p: f(part.p), q: f(part.q), w: f(part.w) }]; };

function prepare(parts) {
  return parts.map((o) => {
    const p = o.p, q = o.q ?? p, [ra, rb] = Array.isArray(o.r) ? o.r : [o.r, o.r], s = o.s ?? [1, 1, 1], d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9, m = Math.min(...s), k = o.k ?? 0.03, R = Math.max(ra, rb), top = Math.max(...s);
    return { ...o, k, lo: p.map((v, i) => Math.min(v, q[i]) - R * top), hi: p.map((v, i) => Math.max(v, q[i]) + R * top), d(x, y, z) { const a = x - p[0], b = y - p[1], c = z - p[2], t = Math.min(1, Math.max(0, (a * d[0] + b * d[1] + c * d[2]) / l2)), u = (a - d[0] * t) / s[0], v = (b - d[1] * t) / s[1], w = (c - d[2] * t) / s[2]; return (Math.sqrt(u * u + v * v + w * w) - ra - (rb - ra) * t) * m; } };
  });
}

/** 살덩이들을 한 표면으로 잇는다. cell 은 격자 크기(m) */
export function sculpt(list, cell, bones, blend = 0.016) {
  const P = prepare(list), solid = P.filter((o) => !o.cut), pad = cell * 2.5, lo = [0, 1, 2].map((i) => Math.min(...solid.map((o) => o.lo[i])) - pad), hi = [0, 1, 2].map((i) => Math.max(...solid.map((o) => o.hi[i])) + pad), [nx, ny, nz] = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1), F = new Float32Array(nx * ny * nz).fill(1), at = (i, j, k) => i + nx * (j + ny * k);
  for (const o of P) {
    const e = o.k + cell * 2, a = [0, 1, 2].map((i) => Math.max(0, Math.floor((o.lo[i] - e - lo[i]) / cell))), b = [nx, ny, nz].map((n, i) => Math.min(n - 1, Math.ceil((o.hi[i] + e - lo[i]) / cell)));
    for (let k = a[2]; k <= b[2]; k++) for (let j = a[1]; j <= b[1]; j++) for (let i = a[0]; i <= b[0]; i++) { const n = at(i, j, k), d = o.d(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell); F[n] = o.cut ? -smin(-F[n], d, o.k) : smin(F[n], d, o.k); }
  }
  // 큰 칸마다 닿는 살덩이만 추려 둔다
  const S = 0.04, near = new Map(), pick = (x, y, z) => { const a = Math.floor(x / S), b = Math.floor(y / S), c = Math.floor(z / S), k = (a + 512) * 1048576 + (b + 512) * 1024 + c + 512; let l = near.get(k); if (!l) near.set(k, (l = P.filter((o) => { const e = o.k + cell * 2; return [a, b, c].every((v, i) => (v + 1) * S > o.lo[i] - e && v * S < o.hi[i] + e); }))); return l; };
  const f = (x, y, z) => { let v = 1; for (const o of pick(x, y, z)) { const d = o.d(x, y, z); v = o.cut ? -smin(-v, d, o.k) : smin(v, d, o.k); } return v; };
  const slope = (x, y, z, h = cell * 0.4) => { const a = f(x + h, y, z) - f(x - h, y, z), b = f(x, y + h, z) - f(x, y - h, z), c = f(x, y, z + h) - f(x, y, z - h), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l, l / (2 * h)]; };
  // 표면이 지나는 칸마다 점 하나
  const id = new Int32Array(F.length).fill(-1), pos = [], idx = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], c = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let q = 0; q < 8; q++) { c[q] = F[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (c[q] < 0) m |= 1 << q; } if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if (((m >> a) ^ (m >> b)) & 1) { const t = c[a] / (c[a] - c[b]); x += lerp(a & 1, b & 1, t); y += lerp((a >> 1) & 1, (b >> 1) & 1, t); z += lerp(a >> 2, b >> 2, t); n++; }
    id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / n) * cell, lo[1] + (j + y / n) * cell, lo[2] + (k + z / n) * cell);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = F[at(i, j, k)] < 0;
    for (const [q, A, B] of [[at(i + 1, j, k), [0, 1, 0], [0, 0, 1]], [at(i, j + 1, k), [0, 0, 1], [1, 0, 0]], [at(i, j, k + 1), [1, 0, 0], [0, 1, 0]]]) if (v !== F[q] < 0) { const g = (s, t) => id[at(i - A[0] * s - B[0] * t, j - A[1] * s - B[1] * t, k - A[2] * s - B[2] * t)], [a, b, d, e] = [g(1, 1), g(0, 1), g(0, 0), g(1, 0)]; if (v) idx.push(a, b, d, a, d, e); else idx.push(a, d, b, a, e, d); }
  }
  // 고르게 편 뒤 표면으로 다시 당기고, 가까운 살덩이의 뼈·털을 나눠 받는다
  const N = pos.length / 3, nor = new Float32Array(N * 3), sum = new Float32Array(N * 4);
  for (let i = 0; i < idx.length; i += 3) for (let q = 0; q < 3; q++) { const a = idx[i + q], b = idx[i + ((q + 1) % 3)]; for (let r = 0; r < 3; r++) { sum[a * 4 + r] += pos[b * 3 + r]; sum[b * 4 + r] += pos[a * 3 + r]; } sum[a * 4 + 3]++; sum[b * 4 + 3]++; }
  const names = Object.keys(bones), si = new Uint16Array(N * 4), sw = new Float32Array(N * 4), comb = new Float32Array(N * 4), w = new Float32Array(names.length); for (const o of P) o.own = names.indexOf(o.b);
  for (let i = 0; i < N; i++) {
    let [x, y, z] = [0, 1, 2].map((r) => lerp(pos[i * 3 + r], sum[i * 4 + r] / sum[i * 4 + 3], 0.5)), g; for (let q = 0; q < 2; q++) { g = slope(x, y, z); const d = clamp(f(x, y, z) / Math.max(g[3], 0.3), -cell, cell); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; }
    g = slope(x, y, z); pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; nor.set(g.slice(0, 3), i * 3);
    let m = 1; const l = pick(x, y, z); for (const o of l) if (!o.cut) m = Math.min(m, (o.now = o.d(x, y, z))); w.fill(0); let len = 0, all = 0, cx = 0, cy = 0, cz = 0; for (const o of l) { if (o.cut) continue; const e = Math.exp(-(o.now - m) / blend); if (e < 0.01) continue; w[o.own] += e; all += e; len += e * (o.f ?? 0); const v = o.w ?? [0, -0.4, -1]; cx += v[0] * e; cy += v[1] * e; cz += v[2] * e; }
    const dn = cx * g[0] + cy * g[1] + cz * g[2]; cx -= dn * g[0]; cy -= dn * g[1]; cz -= dn * g[2]; const cl = Math.hypot(cx, cy, cz) || 1; comb.set([cx / cl, cy / cl, cz / cl, len / all], i * 4);
    let t = 0; for (let q = 0; q < 4; q++) { let b = 0; for (let r = 1; r < w.length; r++) if (w[r] > w[b]) b = r; si[i * 4 + q] = b; t += sw[i * 4 + q] = w[b]; w[b] = 0; } for (let q = 0; q < 4; q++) sw[i * 4 + q] /= t;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); geo.setAttribute('comb', new THREE.BufferAttribute(comb, 4)); geo.setIndex(idx); geo.computeBoundingSphere();
  /** (x,y) 에서 +z 쪽 바깥 표면 */
  const front = (x, y) => { let z = hi[2]; for (let i = 0; i < 90; i++) { const d = f(x, y, z); if (d < 2e-4) break; z -= Math.min(0.01, d * 0.7); } return { p: V3(x, y, z), n: V3(...slope(x, y, z)) }; };
  return { geo, front };
}

/** 털. 살갗 위에 얇은 껍질을 여러 겹 겹쳐 올이 서게 한다. coat 는 vec3 coat(vec3 p, vec3 n) 을 정의하는 GLSL(p 는 가만히 선 자세의 좌표) */
function furMaterial(shell, U, coat, o) {
  const m = new THREE.MeshStandardMaterial({ roughness: o.rough ?? 0.92 }), v = (x, d) => (x ?? d).toFixed(3); if (shell) { m.alphaToCoverage = true; m.userData.noCast = true; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 comb;varying vec3 vR,vRN;varying vec2 vT;uniform float uBreath,uShells;uniform vec4 uRib;`).replace('#include <begin_vertex>', `vec3 transformed=position;vR=position;vRN=normal;vT=vec2(${shell ? 'float(gl_InstanceID+1)/uShells' : '0.'},comb.w);
{vec3 d=(position-uRib.xyz)/uRib.w;transformed+=normal*uBreath*exp(-dot(d,d));}
transformed+=(normal*vT.x*${v(o.stand, 0.8)}+comb.xyz*vT.x*vT.x*${v(o.lean, 0.9)})*comb.w;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vR,vRN;varying vec2 vT;uniform float uFade;uniform vec3 uGlow;${NOISE}
${coat}`).replace('#include <color_fragment>', `float along=vT.x,alpha=1.,rnd=.5;vec3 root=vR,rn=normalize(vRN);
${shell ? `{vec3 g=vR*${v(o.freq)},c=floor(g),o=fract(g)-.5-(vec3(h13(c),h13(c+3.7),h13(c+9.1))-.5)*.6;o-=rn*dot(o,rn);rnd=h13(c+17.3);
 float top=(.5+.5*rnd)*(.72+.42*n3(vR*${v(o.clump, 70)})),fw=length(fwidth(g))*.6,rad=.6*(1.-along/top);
 float one=smoothstep(rad+fw*.5,rad-fw*.5,length(o)),cov=pow(clamp(1.-along,0.,1.),1.25),far=smoothstep(.45,1.3,fw);alpha=mix(one,cov,far);if(alpha<.12||vT.y<.0012)discard;root=mix((c+.5)/${v(o.freq)},vR,max(far,step(vT.y,${v(o.flat, 0.006)})));}` : ''}
if(uFade<1.&&h12(gl_FragCoord.xy)>uFade)discard;
diffuseColor.rgb=coat(root,rn)*mix(1.,mix(${v(o.root, 0.42)},1.06,smoothstep(0.,.85,along)),smoothstep(.001,.008,vT.y))*(.9+.2*rnd);diffuseColor.a=alpha;`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uGlow*(.35+.65*vT.x);');
  };
  m.customProgramCacheKey = () => `fur${shell}|${o.freq}|${o.lean}|${o.stand}|${o.root}|${o.clump}|${o.flat}|${coat}`; return m;
}

/** 눈알. 눈꺼풀은 셰이더로 그려 uShut 으로 감긴다 */
function eyeMaterial({ iris = 0x3a2314, slit = false, lid = 0x1a1410, open = 1 }, shut) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.12 }), c = (h) => { const k = new THREE.Color(h); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`; };
  const body = `vec2 e=vE;float w=1.-e.x*e.x;float up=mix(${(0.72 * open).toFixed(3)}*w,-.5*w,uShut),dn=-.62*w,lid=max(e.y-up,dn-e.y),r=length(e);
vec3 I=${c(iris)}*(.55+.75*smoothstep(.0,.7,r))*(.8+.4*n2(vec2(atan(e.y,e.x)*7.,r*3.)));I=mix(I,vec3(.012),smoothstep(.62,.78,r));I=mix(I,vec3(.006),smoothstep(.03,-.03,${slit ? 'length(e*vec2(2.3,1.02))-.62' : 'r-.46'}));I=mix(I,vec3(.95),smoothstep(.13,.07,length(e-vec2(-.26,.34))));diffuseColor.rgb=mix(I,${c(lid)},smoothstep(-.04,.03,lid));`;
  m.onBeforeCompile = (s) => { s.uniforms.uShut = shut; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=normalize(position).xy*1.12;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vE;uniform float uShut;${NOISE}`).replace('#include <color_fragment>', body).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.85,smoothstep(-.04,.03,lid));'); };
  m.customProgramCacheKey = () => `eye${iris}|${slit}|${lid}|${open}`; return m;
}

/**
 * 짐승 한 마리. spec: { bones: { 이름: [위치, 부모] }, parts, cell, coat, fur, rib: [x,y,z,반지름], eyes: { x, y, r, ... }, extras(add, front) }
 * 뼈는 rot(이름, rx, ry, rz) 로 돌리고 solve() 로 자세를 굳힌다. G 를 옮기면 통째로 움직인다
 */
export class Beast {
  constructor(world, spec) {
    const { geo, front } = sculpt(spec.parts, spec.cell, spec.bones, spec.blend), G = (this.G = new THREE.Group()); this.spec = spec; this.names = Object.keys(spec.bones);
    this.b = Object.fromEntries(this.names.map((n) => { const [p, up] = spec.bones[n], at = V3(...p); return [n, { up, rest: at, off: up ? at.clone().sub(V3(...spec.bones[up][0])) : at.clone(), r: new THREE.Euler(0, 0, 0, 'YXZ'), p: at.clone(), q: new THREE.Quaternion(), free: false, k: spec.big?.[n] ?? 1, node: new THREE.Bone() }]; })); for (const o of Object.values(this.b)) { o.node.scale.setScalar(o.k); if (o.up) o.off.multiplyScalar(this.b[o.up].k); } for (const n in spec.shift) this.b[n].off.add(V3(...spec.shift[n]));
    const nodes = this.names.map((n) => this.b[n].node), skel = world.own(new THREE.Skeleton(nodes, this.names.map((n) => new THREE.Matrix4().makeTranslation(...this.b[n].rest.clone().negate().toArray()))));
    const o = spec.fur, U = (this.u = { uBreath: { value: 0 }, uShells: { value: o.shells }, uRib: { value: new THREE.Vector4(...spec.rib) }, uFade: { value: 1 }, uGlow: { value: new THREE.Color(0, 0, 0) } }), skin = (this.skin = new THREE.SkinnedMesh(geo, furMaterial(false, U, spec.coat, o)));
    const list = [skin]; if (o.shells) { const sg = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) sg.setAttribute(k, geo.attributes[k]); sg.setIndex(geo.index); sg.instanceCount = o.shells; sg.boundingSphere = geo.boundingSphere; list.push((this.fur = new THREE.SkinnedMesh(sg, furMaterial(true, U, spec.coat, o)))); }
    for (const m of list) { m.bind(skel, new THREE.Matrix4()); m.frustumCulled = false; m.receiveShadow = true; G.add(m); } skin.castShadow = true; nodes.forEach((n) => G.add(n));
    // 뼈에 단단히 붙는 것: 눈, 코, 수염, 깃. 좌표는 몸과 같다
    this.shut = { value: 0 }; this.parts = {}; const on = (n) => (this.parts[n] ??= (() => { const H = new THREE.Group(); this.b[n].node.add(H); H.position.copy(this.b[n].rest).negate(); return H; })()), add = (g, m, n = 'head') => { const x = new THREE.Mesh(g, m); x.receiveShadow = true; on(n).add(x); return x; };
    const e = spec.eyes; if (e) { const mat = eyeMaterial(e, this.shut), g = new THREE.SphereGeometry(1, 20, 14); for (const s of [-1, 1]) { const { p, n } = front(s * e.x, e.y), x = add(g, mat); n.set(n.x + s * (e.out ?? 0.2), n.y, n.z + 0.3).normalize(); x.position.copy(p).addScaledVector(n, -e.r * (e.sink ?? 0.66)); x.quaternion.setFromUnitVectors(V3(0, 0, 1), n); x.rotateZ(s * (e.tilt ?? 0.15)); x.scale.set(e.r * (e.wide ?? 1.2), e.r, e.r); } }
    spec.extras?.(add, front, world); world.scene.add(G); this.solve();
  }
  rot(n, x = 0, y = 0, z = 0) { this.b[n].r.set(x, y, z); }
  solve() {
    for (const n of this.names) { const o = this.b[n]; if (o.free) continue; if (o.up) { const u = this.b[o.up]; o.p.copy(o.off).applyQuaternion(u.q).add(u.p); o.q.setFromEuler(o.r).premultiply(u.q); } else o.q.setFromEuler(o.r); }
    for (const n of this.names) { const o = this.b[n]; o.node.position.copy(o.p); o.node.quaternion.copy(o.q); }
  }
  /** 멀면 겹을 줄인다. fade 0~1 은 점점이 사라지기 */
  detail(d, fade = 1) { const n = this.spec.fur.shells || 1, k = Math.max(4, Math.round(n * clamp(1.25 - d / 16))), on = fade > 0.02; this.u.uFade.value = fade; this.u.uShells.value = k; if (this.fur) { this.fur.geometry.instanceCount = k; this.fur.visible = on && d < 45; } this.skin.visible = on && d < 110; for (const q of Object.values(this.parts)) q.visible = fade > 0.5 && d < 110; this.skin.castShadow = fade > 0.6; }
}

const _u = V3(), _v = V3(), _n = V3();
/** 네발짐승: 발끝을 땅에 두고 다리를 거꾸로 풀며, 서기·앉기(sit)·엎드리기(lie) 사이를 오간다 */
export class Quadruped extends Beast {
  constructor(world, spec) {
    super(world, spec);
    this.legs = ['fL', 'fR', 'hL', 'hR'].map((n, i) => { const J = [0, 1, 2, 3].map((k) => this.b[n + k]), [a, b, c, d] = J.map((o) => o.rest), hind = i > 1, up = this.b[hind ? 'pelvis' : 'chest']; J.forEach((o) => (o.free = true)); return { J, hind, up, s: i % 2 ? -1 : 1, off: a.clone().sub(up.rest), L1: a.distanceTo(b), L2: b.distanceTo(c), L3: c.distanceTo(d), lean: Math.atan2(d.z - c.z, c.y - d.y) }; });
    this.tail = this.names.filter((n) => /^tail/.test(n)); Object.assign(this, { phase: 0, sit: 0, lie: 0, go: 0, wag: 0, wagRate: 4, look: V3(), time: 0, sleep: 0, seed: spec.seed ?? 0 }); this.pose(0, 0);
  }
  /** v: 나아가는 속도(m/s), ground(x,z): 몸 기준 좌표에서 땅 높이의 차이 */
  pose(dt, v, ground = () => 0) {
    const { sit, lie, spec, look: L } = this, p = spec.pose, t = (this.time += dt), trot = ss(1.1, 1.9, v), stride = lerp(0.42 + 0.3 * v, 0.5 + 0.24 * v, trot), duty = lerp(0.64, 0.46, trot), go = (this.go = lerp(this.go, clamp(v / 0.35), 1 - Math.exp(-dt * 9))), ph = (this.phase += (dt * v) / stride), up = 1 - Math.max(sit, lie), blend = (a, b, c) => lerp(lerp(a, b, sit), c, lie);
    // 몸통
    const P = this.b.pelvis, bob = Math.sin(ph * Math.PI * 4 + 0.6) * lerp(0.005, 0.013, trot) * go; P.p.set(P.rest.x + Math.sin(t * 0.7 + this.seed) * 0.006 * (1 - go) * up, P.rest.y + bob + blend(0, p.sit.y, p.lie.y), P.rest.z + blend(0, p.sit.z, p.lie.z));
    const slope = clamp(Math.atan2(ground(0, 0.2) - ground(0, -0.2), 0.4), -0.45, 0.45) * up, pitch = -blend(0, p.sit.a, p.lie.a) - slope, bend = blend(0, p.sit.bend, 0), twist = Math.sin(ph * Math.PI * 2) * lerp(0.07, 0.035, trot) * go, tilt = -(pitch + 2 * bend), low = (p.lie.neck ?? 0) * lie;
    this.rot('pelvis', pitch, twist, blend(-twist * 0.5, 0, p.lie.roll ?? 0)); this.rot('spine', bend + Math.sin(ph * Math.PI * 4) * 0.03 * trot * go, -twist, twist * 0.4); this.rot('chest', bend, -twist * 0.7);
    this.rot('neck', tilt * 0.45 + L.x * 0.4 + p.neck * go * trot + low, L.y * 0.45); this.rot('head', tilt * 0.5 + L.x * 0.6 - p.neck * go * trot - bob * 2 - low, L.y * 0.55, L.z);
    for (const s of [1, -1]) { const flick = Math.max(0, Math.sin(t * 0.83 + s * 1.7 + this.seed) - 0.965) * 28; this.rot(s > 0 ? 'earL' : 'earR', -0.12 * go * trot, s * (Math.sin(t * 0.37 + s) * 0.12 + flick * Math.sin(t * 34) * 0.25)); }
    const T = p.tail; this.tail.forEach((n, i) => this.rot(n, (T.sit?.[i] ?? 0) * sit + (T.lie?.[i] ?? 0) * lie + (T.go?.[i] ?? 0) * go * trot + bob * 1.5 * i, Math.sin(t * this.wagRate - i * 0.55) * this.wag * (i ? 0.5 : 1) + Math.sin(t * 0.9 - i * 0.7) * 0.05 + (T.sitY?.[i] ?? 0) * sit + (T.lieY?.[i] ?? 0) * lie)); this.solve();
    // 다리: 걸을 때는 네 박자, 빨라지면 대각선 두 발씩
    for (const g of this.legs) {
      const [A, B, C, D] = g.J, q = g.hind ? p.hind : p.front, off = ((g.hind ? (g.s > 0 ? 0 : 0.5) : g.s > 0 ? lerp(0.25, 0.5, trot) : lerp(0.75, 1, trot)) + ph) % 1, reach = (stride * duty) / 2, air = off < duty ? 0 : (off - duty) / (1 - duty); let z, y = 0, th;
      if (!air) { const u = off / duty; z = lerp(reach, -reach, u); th = lerp(g.lean + 0.2, g.lean - 0.75, u * u * (g.hind ? 0.8 : 1)); } else { const e = air * air * (3 - 2 * air); z = lerp(-reach, reach, e); y = Math.sin(Math.PI * air) * (g.hind ? 0.035 + 0.008 * v : 0.045 + 0.022 * v); th = lerp(g.lean - 0.75, g.lean + 0.2, e) - Math.sin(Math.PI * Math.min(1, air * 1.15)) * (g.hind ? 0.15 : 0.95); }
      const k = go * up; D.p.set(blend(Math.abs(D.rest.x), q.sit[0], q.lie[0]) * g.s * (1 - 0.18 * trot * k), D.rest.y + y * k + blend(0, q.sit[1], q.lie[1]), blend(D.rest.z, q.sit[2], q.lie[2]) + z * k); D.p.y += ground(D.p.x, D.p.z);
      th = blend(lerp(g.lean, th, go), q.sit[3], q.lie[3]); A.p.copy(g.off).applyQuaternion(g.up.q).add(g.up.p); C.p.set(D.p.x + g.s * g.L3 * 0.02, D.p.y + Math.cos(th) * g.L3, D.p.z - Math.sin(th) * g.L3);
      // 두 마디 풀기: 앞다리는 팔꿈치가 뒤로, 뒷다리는 무릎이 앞으로 꺾인다
      _u.copy(C.p).sub(A.p); let d = _u.length(); const max = (g.L1 + g.L2) * 0.995; _u.divideScalar(d || 1); if (d > max) { C.p.copy(A.p).addScaledVector(_u, max); d = max; }
      const a = clamp((g.L1 ** 2 + d * d - g.L2 ** 2) / (2 * d), -g.L1, g.L1), h = Math.sqrt(Math.max(0, g.L1 ** 2 - a * a)), out = blend(0.05, g.hind ? 0.55 : 0.1, g.hind ? 0.6 : 0.25); _n.set(out * g.s, g.hind ? 0.12 - 0.2 * lie : -0.05, g.hind ? 1 : -1); _n.addScaledVector(_u, -_n.dot(_u)).normalize(); B.p.copy(A.p).addScaledVector(_u, a).addScaledVector(_n, h);
      for (const [o, to] of [[A, B], [B, C], [C, D]]) o.q.setFromUnitVectors(_v.copy(to.rest).sub(o.rest).normalize(), _u.copy(to.p).sub(o.p).normalize()); D.q.setFromAxisAngle(_v.set(1, 0, 0), Math.sin(Math.PI * air) * k * 0.9);
    }
    this.u.uBreath.value = (0.5 + 0.5 * Math.sin(t * lerp(1.7, 3.2, go))) * (spec.breath ?? 0.006); this.shut.value = Math.max(this.sleep, ss(0.985, 0.998, Math.sin(t * 0.9 + this.seed * 2) * Math.sin(t * 0.37 + 1) * 1.05)); this.solve();
  }
}
