import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../lib/util.js';
import { box, dye, fuse, Herd, M, rbox, V3 } from './geo.js';
import { CROSS, hill, LANE, MAIN } from './layout.js';
import { cityMat, S } from './shade.js';
import { SIGNALS } from './signal.js';
import { STOPS } from './street.js';

const E = Math.PI / 2, GLASS = 0x10161c, BLACK = 0x15161a, HEAD = 30, TAIL = 40;
/**
 * 차체를 앞(+z)에서 뒤로 단면을 이어 만든다. st: [z, 반폭, 바닥, 어깨, 지붕, 지붕 반폭, 유리띠 여부][]
 * 흰색(1,1,1)으로 남긴 면은 차마다 다른 색으로 칠해진다
 */
function shell(st) {
  const sec = ([z, w, b, sh, t, tw]) => { const h = [[0, b], [w * 0.88, b], [w, b + 0.14], [w * 1.005, (b + sh) / 2 + 0.06], [w * 0.985, sh - 0.05], [w * 0.95, sh], [tw + 0.035, t - 0.085], [tw - 0.05, t - 0.02], [tw * 0.55, t + 0.012], [0, t + 0.022]]; return [...h, ...h.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]); };
  const rings = st.map(sec), n = rings[0].length, pos = rings.flat(2), idx = [], col = [];
  for (let i = 0; i < st.length - 1; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + ((k + 1) % n), c = a + n, d = b + n; idx.push(a, c, b, b, c, d); const q = k < n / 2 ? k : n - 1 - k, side = q === 5, top = q === 7 || q === 8 || q === 6, g = st[i][6]; col.push((g & 1 && side) || (g & 2 && top) ? GLASS : q === 0 || q === 1 ? BLACK : 0xffffff); }
  const cap = (i, f) => { const c = pos.length / 3; pos.push(0, (st[i][2] + st[i][4]) / 2, st[i][0]); for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + ((k + 1) % n); f ? idx.push(c, a, b) : idx.push(c, b, a); col.push(0xffffff); } }; cap(0, true); cap(st.length - 1, false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  { const p = g.attributes.position, q = g.attributes.normal; let s = 0; for (let i = 0; i < n; i++) s += p.getX(n * 2 + i) * q.getX(n * 2 + i); if (s < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); } }
  const o = dye(g, null, 0xffffff, 0.24), a = o.attributes.color, u = o.attributes.uv, C = new THREE.Color(); col.forEach((h, f) => { C.set(h); for (let k = 0; k < 6; k++) { const v = f * 6 + k; if (v >= a.count) return; a.setXYZ(v, C.r, C.g, C.b); u.setX(v, h === GLASS ? 0.06 : h === BLACK ? 0.8 : 0.24); } });
  // 마개 삼각형은 3개씩이라 따로 칠한다
  const caps = (st.length - 1) * n * 6; for (let v = caps; v < a.count; v++) { a.setXYZ(v, 1, 1, 1); u.setX(v, 0.24); } return o;
}
const wheels = (zs, x, R) => zs.flatMap((z) => [-1, 1].flatMap((s) => [[new THREE.CylinderGeometry(R, R, 0.22, 18).rotateZ(E), M(s * (x - 0.1), R, z), 0x16171a, 0.9], [new THREE.CylinderGeometry(R * 0.66, R * 0.66, 0.02, 12).rotateZ(E), M(s * (x + 0.015), R, z), 0xb9bec4, 0.35], [new THREE.CylinderGeometry(R * 0.2, R * 0.2, 0.03, 8).rotateZ(E), M(s * (x + 0.02), R, z), 0x44484d, 0.5], [new THREE.CylinderGeometry(R * 1.17, R * 1.17, 0.05, 18).rotateZ(E), M(s * (x - 0.018), R + 0.02, z), 0x0b0c0e, 0.95]]));
const trim = (L, w, yh, yt) => { const f = L / 2, o = []; for (const s of [-1, 1]) o.push([rbox(0.36, 0.13, 0.12, 0.04), M(s * (w - 0.3), yh, f - 0.13, 0, s * 0.35), 0xf6f9ff, 0.2, HEAD], [box(0.3, 0.03, 0.05), M(s * (w - 0.34), yh - 0.12, f - 0.06, 0, s * 0.3), 0xffffff, 0.3, HEAD], [rbox(0.4, 0.12, 0.1, 0.03), M(s * (w - 0.28), yt, -f + 0.07, 0, -s * 0.28), 0xff1a10, 0.3, TAIL], [rbox(0.11, 0.13, 0.2, 0.04), M(s * (w + 0.09), yh + 0.36, f - 1.62), 0xffffff, 0.3], [box(0.012, 0.03, 0.16), M(s * (w + 0.003), yh + 0.16, -0.35), 0x9aa0a6, 0.3], [box(0.006, 0.5, 0.014), M(s * (w + 0.004), 0.36, 0.42), 0x15161a, 0.8], [box(0.006, 0.5, 0.014), M(s * (w + 0.004), 0.36, -0.62), 0x15161a, 0.8]); o.push([box(w * 1.1, 0.16, 0.05), M(0, yh - 0.28, f - 0.03), 0x0c0d10, 0.5], [box(0.52, 0.12, 0.03), M(0, yh - 0.2, f + 0.012), 0xf2f2ee, 0.6], [box(0.52, 0.12, 0.03), M(0, yt - 0.16, -f - 0.005), 0xf2f2ee, 0.6, 0.25], [box(w * 0.9, 0.03, 0.03), M(0, yt + 0.02, -f + 0.01), 0xff1a10, 0.3, TAIL]); return o; };
const SEDAN = [[2.34, 0.72, 0.34, 0.6, 0.62, 0.56, 0], [2.2, 0.85, 0.24, 0.7, 0.72, 0.68, 0], [1.75, 0.9, 0.2, 0.8, 0.84, 0.72, 0], [0.98, 0.91, 0.19, 0.89, 0.93, 0.74, 2], [0.12, 0.91, 0.19, 0.92, 1.4, 0.57, 1], [-0.32, 0.91, 0.19, 0.92, 1.46, 0.58, 1], [-0.95, 0.91, 0.19, 0.93, 1.43, 0.57, 3], [-1.75, 0.9, 0.22, 0.95, 1.05, 0.66, 0], [-2.2, 0.86, 0.26, 0.93, 0.99, 0.66, 0], [-2.36, 0.78, 0.36, 0.8, 0.86, 0.6, 0]];
const SUV = [[2.3, 0.76, 0.36, 0.76, 0.8, 0.6, 0], [2.18, 0.9, 0.28, 0.88, 0.9, 0.72, 0], [1.7, 0.94, 0.26, 0.98, 1.02, 0.78, 0], [1.1, 0.95, 0.25, 1.03, 1.08, 0.79, 2], [0.42, 0.95, 0.25, 1.05, 1.62, 0.65, 1], [-0.3, 0.95, 0.25, 1.05, 1.69, 0.66, 1], [-1.55, 0.95, 0.25, 1.07, 1.65, 0.65, 3], [-2.12, 0.92, 0.3, 1.06, 1.16, 0.74, 0], [-2.3, 0.84, 0.4, 0.92, 0.98, 0.7, 0]];
const VAN = [[2.45, 0.78, 0.38, 0.8, 0.84, 0.64, 0], [2.3, 0.92, 0.3, 0.98, 1.0, 0.78, 0], [1.9, 0.96, 0.27, 1.08, 1.14, 0.82, 2], [1.15, 0.97, 0.26, 1.12, 1.84, 0.78, 1], [0.2, 0.97, 0.26, 1.12, 1.92, 0.79, 1], [-1.1, 0.97, 0.26, 1.12, 1.92, 0.79, 1], [-2.25, 0.97, 0.26, 1.12, 1.88, 0.78, 2], [-2.45, 0.92, 0.34, 1.1, 1.5, 0.78, 0]];
const car = (st, L, w, yh, yt, R = 0.33) => fuse2([shell(st)], [...wheels([L * 0.3, -L * 0.29], w, R), ...trim(L, w, yh, yt)]);
const fuse2 = (ready, parts) => mergeGeometries([...ready, fuse(parts)]);
/** 저상버스. 창으로 불 켜진 실내가 비친다 */
function bus() {
  const L = 11, w = 1.25, H = 3.05, o = [[rbox(w * 2, 0.95, L, 0.12, 3), M(0, 0.32, 0), 0xffffff, 0.3], [rbox(w * 2, 0.62, L, 0.14, 3), M(0, H - 0.62, 0), 0xffffff, 0.3], [box(w * 2 - 0.1, 1.45, L - 0.12), M(0, 1.15, 0), 0x11161b, 0.08]];
  for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) { const z = L / 2 - 1.25 - i * 1.42; o.push([box(0.02, 1.02, 1.28), M(s * (w - 0.035), 1.32, z), i % 3 === 2 ? 0xd9ccb0 : 0xe9f0ee, 0.15, 0.62], [box(0.03, 0.34, 1.28), M(s * (w - 0.032), 1.32, z), 0x2a3036, 0.4, 0.1]); if (i % 2 === 0) for (const d of [-0.3, 0.25]) o.push([new THREE.CircleGeometry(0.12, 10), M(s * (w - 0.015), 1.74, z + d, 0, s * E), 0x241d1a, 0.9], [box(0.01, 0.2, 0.34), M(s * (w - 0.016), 1.46, z + d), 0x2b3340, 0.9]); } o.push([box(0.02, 0.12, L - 0.6), M(s * (w + 0.002), 0.72, 0), 0xf4f6f8, 0.4], [rbox(0.34, 0.2, 0.08, 0.03), M(s * 0.92, 0.72, L / 2 + 0.01), 0xf6f9ff, 0.2, HEAD], [rbox(0.14, 0.5, 0.06, 0.02), M(s * 1.05, 0.8, -L / 2 - 0.01), 0xff1a10, 0.3, TAIL], [rbox(0.14, 0.42, 0.26, 0.05), M(s * (w + 0.2), 1.95, L / 2 - 0.05), 0x15161a, 0.4]); }
  for (const z of [3.9, 1.0]) o.push([box(0.03, 2.05, 1.15), M(-w + 0.0, 0.42, z), 0x1c2126, 0.12], [box(0.04, 2.0, 0.04), M(-w - 0.005, 0.45, z), 0xcfd4d8, 0.4]);
  o.push([box(w * 1.86, 1.42, 0.03), M(0, 1.12, L / 2 - 0.02), 0x141a20, 0.06], [box(w * 1.6, 0.3, 0.03), M(0, 1.14, L / 2 - 0.005), 0x3a4149, 0.5, 0.1], [box(w * 1.7, 0.7, 0.03), M(0, 1.6, -L / 2 + 0.02), 0x141a20, 0.06], [box(1.6, 0.36, 1.8), M(0, H, 1.2), 0xe6e9eb, 0.5], [box(1.4, 0.24, 1.3), M(0, H, -3), 0xe6e9eb, 0.5], [box(0.52, 0.13, 0.03), M(0, 0.5, L / 2 + 0.012), 0xf2f2ee, 0.6]);
  return fuse([...o, ...wheels([3.6, -2.9], w, 0.48)]);
}
/** 1톤 탑차 */
const truck = () => fuse([[rbox(1.72, 1.35, 1.5, 0.14), M(0, 0.5, 1.75), 0xffffff, 0.3], [box(1.52, 0.6, 0.04), M(0, 1.18, 2.49, -0.12), GLASS, 0.06], ...[-1, 1].map((s) => [box(0.03, 0.46, 0.8), M(s * 0.86, 1.24, 1.8), GLASS, 0.06]), [box(1.86, 1.75, 3.1), M(0, 0.78, -0.75), 0xe9ebec, 0.55], [box(1.5, 0.22, 4.8), M(0, 0.42, 0), BLACK, 0.8], [box(1.88, 0.05, 3.12), M(0, 2.5, -0.75), 0xc4c8cb, 0.6], ...[-1, 1].flatMap((s) => [[box(0.3, 0.18, 0.05), M(s * 0.62, 0.75, 2.5), 0xf6f9ff, 0.2, HEAD], [box(0.26, 0.12, 0.05), M(s * 0.72, 0.62, -2.32), 0xff1a10, 0.3, TAIL], [box(0.06, 0.26, 0.14), M(s * 1.0, 1.35, 2.35), 0x1b1c1f, 0.4]]), ...wheels([1.65, -1.5], 0.86, 0.33)]);

const KINDS = {
  sedan: { L: 4.75, w: 0.92, make: () => car(SEDAN, 4.7, 0.9, 0.66, 0.82), hx: 0.62, hy: 0.66, col: [0xf2f3f4, 0xf2f3f4, 0x17191d, 0x17191d, 0x6a7078, 0x9aa0a6, 0x1f3354, 0x6e1f22] },
  taxi: { L: 4.75, w: 0.92, make: () => fuse2([car(SEDAN, 4.7, 0.9, 0.66, 0.82)], [[rbox(0.62, 0.17, 0.24, 0.05), M(0, 1.46, -0.25), 0xffe9a8, 0.4, 2.4], [box(0.3, 0.09, 0.26), M(0, 1.5, -0.25), 0x1a1a1a, 0.6]]), hx: 0.62, hy: 0.66, col: [0xf07a1c, 0xf07a1c, 0xe8e9ea] },
  suv: { L: 4.65, w: 0.96, make: () => car(SUV, 4.6, 0.94, 0.84, 0.95, 0.37), hx: 0.64, hy: 0.84, col: [0xf2f3f4, 0x202327, 0x4a4f55, 0x7d8389, 0x2d3b33, 0x9b9387] },
  van: { L: 4.95, w: 0.98, make: () => car(VAN, 4.9, 0.96, 0.92, 1.0, 0.35), hx: 0.66, hy: 0.92, col: [0xf2f3f4, 0x15171a, 0xb9bdc1] },
  bus: { L: 11.2, w: 1.28, make: bus, hx: 0.92, hy: 0.82, col: [0x1f5fd0, 0x2f9e57] },
  truck: { L: 5, w: 0.95, make: truck, hx: 0.62, hy: 0.84, col: [0x2b5fae, 0xf2f3f4, 0xf2f3f4] },
};
const LONG = 545, SHORT = 215;

/** 신호와 앞차를 보고 달리는 차들. 플레이어가 앞에 있으면 멈춘다 */
export function buildTraffic(site) {
  const { world, book } = site, r = rng(505), lanes = [], all = Object.fromEntries(Object.keys(KINDS).map((k) => [k, []]));
  const pick = (k, n) => (k === n - 1 && r() < 0.24 ? 'bus' : r.pick(['sedan', 'sedan', 'sedan', 'taxi', 'taxi', 'suv', 'suv', 'van', 'truck']));
  const lane = (o, count, k, n) => { const cars = [], span = o.long * 2; for (let i = 0; i < count; i++) { const kind = pick(k, n), K = KINDS[kind], c = { kind, K, s: -o.long + ((i + r.range(0.2, 0.7)) * span) / count, v: 8, v0: r.range(11, 15) * (kind === 'bus' ? 0.85 : 1), brake: 0, wait: 0, done: null, col: new THREE.Color(r.pick(K.col)), wob: r.range(-0.18, 0.18), honk: 0 }; c.tint = c.col.toArray(); cars.push(c); all[kind].push(c); } cars.sort((a, b) => a.s - b.s); lanes.push({ ...o, cars, n, k }); };
  for (const d of [1, -1]) for (let k = 0; k < 5; k++) lane({ main: true, d, at: d * (0.5 + LANE * (k + 0.5)), long: LONG, stops: CROSS.map((c, i) => ({ i, s: c.x * d - c.w - 11.6, len: 2 * c.w + 22 })).sort((a, b) => a.s - b.s) }, 20 + ((k * 7) % 4), k, 5);
  CROSS.forEach((c, i) => { for (const d of [1, -1]) for (let k = 0; k < c.n; k++) lane({ main: false, d, at: c.x - d * (0.5 + LANE * (k + 0.5)), long: SHORT, y: hill(c.x), stops: [{ i, s: -MAIN - 11.6, len: 2 * MAIN + 22 }] }, 6 + (k % 3), k, c.n); });
  // 재질과 인스턴스. 차 색과 제동등은 속성으로 넘긴다
  const mat = cityMat(true), base = mat.onBeforeCompile; mat.onBeforeCompile = (s) => { base(s); s.vertexShader = s.vertexShader.replace('attribute float aBrake;', 'attribute float aBrake;attribute vec3 aTint;').replace('vBr=aBrake;', 'vBr=aBrake;if(min(color.r,min(color.g,color.b))>.995)vColor.rgb=aTint;'); };
  const sets = Object.entries(all).filter(([, l]) => l.length).map(([k, list]) => new Herd(world.scene, KINDS[k].make(), mat, list, { aTint: (c) => c.tint, aBrake: (c) => [c.brake] }, { far: 330, shadow: 60 }));
  const flat = lanes.flatMap((l) => l.cars.map((c) => ((c.lane = l), c))), N = flat.length;
  // 바닥 그림자와 전조등 빛 웅덩이
  const quad = new THREE.PlaneGeometry(1, 1).rotateX(-E), decal = (frag, add) => { const m = new THREE.InstancedMesh(quad.clone(), new THREE.ShaderMaterial({ uniforms: S, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: 'varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 vU;uniform float uLamp;void main(){${frag}}` }), N); m.frustumCulled = false; m.renderOrder = add ? 3 : 2; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); world.scene.add(m); return m; };
  const shade = decal('vec2 q=abs(vU);float a=(1.-smoothstep(.62,1.,q.x))*(1.-smoothstep(.82,1.,q.y));gl_FragColor=vec4(0.,0.,0.,a*.62);', false), pool = decal('float y=vU.y*.5+.5;float w=mix(.95,.32,y);float a=(1.-smoothstep(w*.35,w,abs(vU.x)))*smoothstep(1.,.55,y)*smoothstep(0.,.12,1.-y)*smoothstep(0.,.35,y);gl_FragColor=vec4(vec3(1.,.96,.86)*a*.2*uLamp,1.);', true);
  // 불빛 번짐: 앞 2, 뒤 2. 거울 화면에도 그려져 젖은 길에 길게 비친다
  const fp = new Float32Array(N * 12), fc = new Float32Array(N * 12), fd = new Float32Array(N * 12), fg = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', fp, 3], ['aC', fc, 3], ['aD', fd, 3]]) { const b = new THREE.BufferAttribute(a, n); b.setUsage(THREE.DynamicDrawUsage); fg.setAttribute(k, b); }
  const flare = new THREE.Points(fg, new THREE.ShaderMaterial({ uniforms: S, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec3 aC,aD;uniform float uLamp;varying vec3 vC;void main(){vec4 v=viewMatrix*vec4(position,1.);float k=max(dot(normalize(cameraPosition-position),aD),0.);vC=aC*k*k*uLamp*exp(-v.z*v.z*4e-6);gl_Position=projectionMatrix*v;gl_PointSize=clamp(1150./-v.z,2.5,130.);}', fragmentShader: 'varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(1.-d,0.),2.6);gl_FragColor=vec4(vC*(a+.6*smoothstep(.22,.05,d)),1.);}' })); flare.frustumCulled = false; flare.renderOrder = 9; flare.layers.enable(1); world.scene.add(flare);
  // 버스 옆 광고판과 번호판
  const busAt = all.bus, ad = busAt.map((c, i) => { const n = c.K.col.findIndex((h) => new THREE.Color(h).equals(c.col)), R = book.text(n ? '4312' : '341', { w: 256, h: 96, bg: '#0b0d10', fg: n ? '#7dff9a' : '#ffc14d' }); return { c, R, i }; });
  const tex = book.pages, num = [0, 1].map((p) => ad.filter((a) => (a.c.col.g > a.c.col.b ? 1 : 0) === p)).map((list) => { if (!list.length) return null; const { R } = list[0], g = fuse([[new THREE.PlaneGeometry(1.5, 0.42), M(0, 2.72, 5.535)], [new THREE.PlaneGeometry(1.1, 0.36), M(0, 2.6, -5.535, 0, Math.PI)], [new THREE.PlaneGeometry(0.9, 0.32), M(-1.268, 2.68, 3, 0, -E)], [new THREE.PlaneGeometry(0.9, 0.32), M(1.268, 2.68, 3, 0, E)]]), u = g.attributes.uv; for (let q = 0; q < 4; q++) [[0, 1], [0, 0], [1, 1], [0, 0], [1, 0], [1, 1]].forEach(([a, b], k) => u.setXY(q * 6 + k, a ? R.u1 : R.u0, b ? R.v1 : R.v0)); const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: tex[R.page].tex, vertexColors: true, color: 0xffffff }), list.length); m.frustumCulled = false; world.scene.add(m); return { m, list }; }).filter(Boolean);

  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), one = V3(1, 1, 1), p = V3(), sc = V3(), pt = V3(); let honk = 0;
  const pose = (c) => { const l = c.lane, m = l.main; if (m) { c.x = c.s * l.d; c.z = l.at + c.wob; c.y = hill(c.x); c.pitch = -Math.atan((hill(c.x + l.d * 1.5) - hill(c.x - l.d * 1.5)) / 3); c.yaw = l.d > 0 ? E : -E; } else { c.x = l.at + c.wob; c.z = c.s * l.d; c.y = hill(c.x); c.pitch = 0; c.yaw = l.d > 0 ? 0 : Math.PI; } };
  /** 앞 장애물까지의 간격 g 와 그 속도 vl 로 가속도를 정한다 */
  const idm = (c, g, vl) => { const s = 2 + c.v * 1.1 + Math.max(0, (c.v * (c.v - vl)) / 4.2); return 1.9 * (1 - (c.v / c.v0) ** 4 - (s / Math.max(g, 0.3)) ** 2); };
  const step = (dt, player, sound, time) => {
    const px = player?.pos.x ?? 1e9, pz = player?.pos.z ?? 1e9; honk -= dt;
    for (const l of lanes) {
      const { cars, d, long } = l, n = cars.length, pa = (l.main ? px : pz) * d, pl = Math.abs((l.main ? pz : px) - l.at);
      for (let i = 0; i < n; i++) {
        const c = cars[i], f = cars[(i + 1) % n], half = c.K.L / 2; let gap = f.s - c.s; if (gap <= 0) gap += long * 2; const lead = gap - half - f.K.L / 2; let a = n > 1 ? idm(c, lead, f.v) : idm(c, 200, c.v0);
        for (const st of l.stops) { const g = st.s - (c.s + half); if (g < -0.6 || g > 70) continue; const sig = l.main ? SIGNALS[st.i].main : SIGNALS[st.i].cross, stuck = f.v < 3 && lead < g + st.len + 3 && lead > g; if (sig === 'r' || (sig === 'y' && (c.v * c.v) / 7 < g) || (stuck && g < 14)) a = Math.min(a, idm(c, g + 1.2, 0)); break; }
        if (c.kind === 'bus' && l.main) for (const b of STOPS) { if (b.s !== d) continue; const g = b.x * d + 2 - (c.s + half); if (g > -1 && g < 45 && c.done !== b) { a = Math.min(a, idm(c, g + 1.6, 0)); if (c.v < 0.25 && g < 3) { c.wait += dt; if (c.wait > 7) { c.done = b; c.wait = 0; } } } }
        const ahead = pa - (c.s + half); if (pl < c.K.w + 0.55 && ahead > -0.2 && ahead < 34) { a = Math.min(a, idm(c, ahead + 0.9, 0), ahead < (c.v * c.v) / 9 ? -9 : 9); // 옆구리에 닿은 사람 때문에 서면 서로 막혀 움직이지 못하므로 앞만 본다
          if (c.v < 0.4 && ahead < 5) { c.honk += dt; if (c.honk > 4 && honk < 0) { honk = 5; c.honk = 0; sound?.tone(415, 0.32, 0.035, { type: 'sawtooth' }); sound?.tone(523, 0.32, 0.03, { type: 'sawtooth' }); } } }
        a = Math.max(-9, Math.min(2.2, a)); c.v = Math.max(0, c.v + a * dt); c.brake += ((a < -0.55 || c.v < 0.3 ? 1 : 0) - c.brake) * Math.min(1, dt * 9); c.s += c.v * dt;
      }
      const z = cars[n - 1]; if (z.s > long) { z.s -= long * 2; z.done = null; cars.pop(); cars.unshift(z); }
    }
  };
  for (let i = 0; i < 600; i++) { step(0.1); } // 처음부터 신호 앞에 줄 선 도로가 보이도록 미리 돌린다
  const show = (camera) => {
    flat.forEach((c, i) => {
      pose(c); q.setFromEuler(e.set(c.pitch, c.yaw, 0)); c.m = c.m ?? new THREE.Matrix4(); c.m.compose(p.set(c.x, c.y, c.z), q, one); const h = c.K.L / 2;
      shade.setMatrixAt(i, mtx.compose(pt.set(c.x, c.y + 0.02, c.z), q, sc.set(c.K.w * 2 + 0.7, 1, c.K.L + 0.7))); const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), D = h + 4.6; pool.setMatrixAt(i, mtx.compose(pt.set(c.x + fx * D, hill(c.x + fx * D) + 0.035, c.z + fz * D), q.setFromEuler(e.set(c.pitch, c.yaw + Math.PI, 0)), sc.set(3.6, 1, 10)));
      for (let k = 0; k < 4; k++) { const s = k & 1 ? 1 : -1, F = k < 2 ? 1 : -1, j = (i * 4 + k) * 3, off = F * (h + 0.02); fp[j] = c.x + fx * off + fz * s * c.K.hx; fp[j + 1] = c.y + c.K.hy + (F < 0 ? 0.12 : 0) - Math.sin(c.pitch) * off; fp[j + 2] = c.z + fz * off - fx * s * c.K.hx; fd[j] = fx * F; fd[j + 2] = fz * F; const b = F > 0 ? 1 : 0.32 + c.brake * 0.75; fc[j] = F > 0 ? 1.25 : 1.9 * b; fc[j + 1] = F > 0 ? 1.15 : 0.1 * b; fc[j + 2] = F > 0 ? 1.0 : 0.06 * b; }
    });
    for (const h of sets) h.update(camera, (c) => c.m); num.forEach(({ m, list }) => { list.forEach((a, i) => m.setMatrixAt(i, a.c.m)); m.instanceMatrix.needsUpdate = true; });
    shade.instanceMatrix.needsUpdate = pool.instanceMatrix.needsUpdate = true; for (const k of ['position', 'aC', 'aD']) fg.attributes[k].needsUpdate = true;
  };
  flat.forEach(pose);
  world.onUpdate(({ dt, time, player, live, sound, camera }) => {
    const d = Math.min(dt, 0.05); step(d, live ? player : null, sound, time); show(camera); if (!live) return;
    // 차 몸체는 움직이는 벽이다. 닿으면 옆으로 밀어낸다
    const P = player.pos; for (const c of flat) { const dx = P.x - c.x, dz = P.z - c.z; if (Math.abs(dx) > 8 || Math.abs(dz) > 8 || P.y > c.y + 1.6) continue; const m = c.lane.main, u = m ? dx : dz, v = m ? dz : dx, hu = c.K.L / 2 + 0.26, hv = c.K.w + 0.26; if (Math.abs(u) < hu && Math.abs(v) < hv) { if (hv - Math.abs(v) < hu - Math.abs(u) + 0.3) { const t = Math.sign(v || 1) * hv; m ? (P.z = c.z + t) : (P.x = c.x + t); } else { const t = Math.sign(u || 1) * hu; m ? (P.x = c.x + t) : (P.z = c.z + t); } } }
  });
  return { cars: flat };
}
