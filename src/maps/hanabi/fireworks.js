import * as THREE from 'three';
import { V3, rng } from '../../lib/util.js';
import { NOISE } from '../../lib/materials.js';
import { LAUNCH, meander } from './layout.js';

/**
 * GPU 불꽃. 별(타는 알갱이) 하나는 "태어난 자리·속도·공기 저항·중력·수명"만 갖고, 지금 어디에 있는지는 셰이더가 식으로 푼다.
 * 그래서 CPU 는 쏘는 순간 한 번만 쓰면 되고, 아직 태어나지 않은(미래의) 별도 미리 적어 둘 수 있다.
 * 별마다 지나온 길을 따라 카메라를 보는 띠를 그려서 꼬리가 끊기지 않는다.
 */
const CAP = 18000, STRIDE = 24, SEG = 9;
export const C = {
  red: [3.6, 0.3, 0.16], green: [0.36, 2.9, 0.6], blue: [0.38, 0.85, 4.4], purple: [2.1, 0.42, 3.7], gold: [3.1, 1.55, 0.36], silver: [2.3, 2.5, 3.1], yellow: [3.2, 2.5, 0.34], pink: [3.6, 0.72, 1.6], orange: [3.6, 1.1, 0.16], aqua: [0.32, 2.4, 3.1], ember: [2.3, 0.85, 0.16], white: [3, 2.9, 2.6],
};
const VS = /* glsl */`
attribute vec4 iA,iB,iC,iD,iE,iF; uniform float uTime,uPix; uniform vec2 uRes,uWin[2]; uniform vec3 uWind;
varying vec3 vC; varying float vS,vA,vX,vT,vGl,vSeed,vHead,vCap,vStr;
vec3 at(float s){ float k=iE.x,e=(1.-exp(-k*s))/k; return iA.xyz+iB.xyz*e+vec3(0.,-iE.y,0.)*(s-e)/k+uWind*s*s; }
void main(){
#ifdef LOOP
  float t=mod(uTime-iA.w,iB.w), born=uTime-t; vec2 win=uWin[int(iF.y)]; bool dead=born<win.x||born>win.y;
#else
  float t=uTime-iA.w; bool dead=t<0.||t>iB.w;
#endif
  if(dead){ gl_Position=vec4(2.,2.,2.,0.); return; }
  float al=position.y, s=max(0.,t-al*min(iE.z,t)); vec4 c0=projectionMatrix*viewMatrix*modelMatrix*vec4(at(s),1.), c1=projectionMatrix*viewMatrix*modelMatrix*vec4(at(s+.02),1.);
  if(c0.w<.5){ gl_Position=vec4(2.,2.,2.,0.); return; }
  vec2 d=(c1.xy/c1.w-c0.xy/c0.w)*uRes; float L=length(d); d=L>1e-4?d/L:vec2(0.,1.);
  float w=iE.w*uPix/c0.w*mix(1.,.45,al), px=max(w,.85); vec2 off=(vec2(-d.y,d.x)*position.x+d*position.z*1.5)*px*2./uRes;
  gl_Position=c0; gl_Position.xy+=off*c0.w;
  float u=t/iB.w; vT=u; vS=s; vA=al; vX=position.x; vCap=position.z; vGl=iF.x; vSeed=iC.w; vHead=iF.w; vStr=iF.y;
  float fade=pow(max(0.,1.-u),iF.z)*(1.+1.1*exp(-t*7.));
  vC=mix(iC.rgb,iD.rgb,smoothstep(iD.w-.06,iD.w+.06,u))*fade*min(1.,w/px*1.15);
}`;
const FS = /* glsl */`
uniform float uTime,uGain; varying vec3 vC; varying float vS,vA,vX,vT,vGl,vSeed,vHead,vCap,vStr;
float h1(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
void main(){
  // 다중 표본에서는 보간값이 띠 밖으로 조금 넘친다. 음수의 pow 는 NaN 이 되어 허옇게 번지므로 잘라 둔다
  float a=exp(-3.2*vX*vX)*max(0.,1.-vX*vX)*(1.-vCap)*(1.-vCap); float tail=pow(clamp(1.-vA,0.,1.),1.5)*1.05;
  float g=step(.52,h1(floor(vS*46.)+vSeed*91.7))*(.25+1.6*h1(floor(uTime*26.)+floor(vS*46.)*1.7+vSeed*13.));
  float b=mix(tail,tail*g*2.3,vGl)+smoothstep(.14,0.,vA)*vHead;
#ifndef LOOP
  if(vStr>0.&&vT>.35) b*=mix(1.,step(.55,h1(floor(uTime*17.)+vSeed*211.))*2.4,vStr);
#endif
  gl_FragColor=vec4(vC*b*a*uGain,1.);
}`;

/** 별 하나의 위치(셰이더의 at 과 같은 식). 자식 불꽃이 태어날 자리를 미리 구할 때 쓴다 */
const pos = (o, v, k, g, s) => { const e = (1 - Math.exp(-k * s)) / k; return [o[0] + v[0] * e, o[1] + v[1] * e - (g * (s - e)) / k, o[2] + v[2] * e]; };

export class Fireworks {
  constructor(world) {
    const r = (this.r = rng(77)); this.world = world; this.i = 0; this.gi = this.si = 0; this.events = [];
    this.u = { uTime: { value: 0 }, uPix: { value: 800 }, uRes: { value: new THREE.Vector2(1280, 720) }, uWin: { value: [new THREE.Vector2(-9, -9), new THREE.Vector2(-9, -9)] }, uGain: { value: 0.62 }, uWind: { value: V3(0.12, 0, 0.03) } };
    // ── 띠 모양의 바탕 형상: x 옆, y 꼬리 쪽으로 0~1, z 머리 앞으로 내민 끝
    const base = [], idx = []; for (let i = 0; i <= SEG; i++) { const cap = i === 0, a = cap ? 0 : ((i - 1) / (SEG - 1)) ** 1.35; for (const s of [-1, 1]) base.push(s, a, cap ? 1 : 0); if (i) { const q = i * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); } }
    const mesh = (n, loop) => {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(base, 3)); g.setIndex(idx); const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(n * STRIDE), STRIDE, 1); buf.setUsage(THREE.DynamicDrawUsage);
      ['iA', 'iB', 'iC', 'iD', 'iE', 'iF'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 4, i * 4))); g.instanceCount = n;
      const mat = () => new THREE.ShaderMaterial({ uniforms: { ...this.u, uPix: { value: 800 }, uRes: { value: new THREE.Vector2(1, 1) } }, defines: loop ? { LOOP: 1 } : {}, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      return { g, buf, mat };
    };
    const S = mesh(CAP, false); this.buf = S.buf; for (let i = 0; i < CAP; i++) S.buf.array[i * STRIDE + 3] = -1e3;
    const E = this.emitters(r), L = mesh(E.length, true); E.forEach((e, i) => L.buf.array.set(e, i * STRIDE));
    this.main = new THREE.Group(); this.mirror = new THREE.Group(); // mirror 는 강물 반사 전용 장면에 들어간다
    for (const q of [S, L]) for (const [grp, order] of [[this.main, 12], [this.mirror, 1]]) grp.add(this.pixel(new THREE.Mesh(q.g, q.mat()), order));

    // ── 터지는 순간의 섬광
    const GN = (this.GN = 64), gg = (this.glowGeo = new THREE.BufferGeometry()); gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(GN * 3), 3)); gg.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(GN * 3).fill(-1e3), 3)); gg.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(GN * 3), 3));
    const gm = () => new THREE.ShaderMaterial({ uniforms: { uTime: this.u.uTime, uPix: { value: 800 }, uRes: { value: new THREE.Vector2() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec3 aB,aC;uniform float uTime,uPix;varying vec3 vC;void main(){float t=(uTime-aB.x)/aB.z;if(t<0.||t>1.){gl_Position=vec4(2.,2.,2.,0.);gl_PointSize=0.;return;}vC=aC*pow(1.-t,3.);gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);gl_PointSize=min(900.,aB.y*(.6+.4*t)*uPix/max(1.,gl_Position.w));}`, fragmentShader: 'varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-d);gl_FragColor=vec4(vC*(a*a*a*.75+pow(a,12.)*3.),1.);}' });
    this.main.add(this.pixel(new THREE.Points(gg, gm()), 12)); this.mirror.add(this.pixel(new THREE.Points(gg, gm()), 1));

    // ── 연기: 마지막 두 섬광의 빛을 받아 물든다
    const SN = (this.SN = 190), sg = (this.smokeGeo = new THREE.BufferGeometry()); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SN * 3), 3)); sg.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(SN * 4).fill(-1e3), 4)); sg.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(SN * 4), 4));
    this.su = { uTime: this.u.uTime, uPix: { value: 800 }, uRes: { value: new THREE.Vector2() }, uAmb: { value: new THREE.Color() }, uFP: { value: [V3(), V3()] }, uFC: { value: [V3(), V3()] } };
    this.main.add(this.pixel(new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: this.su, transparent: true, depthWrite: false, vertexShader: `attribute vec4 aB,aC;uniform float uTime,uPix;uniform vec3 uFP[2],uFC[2],uAmb;varying vec4 vC;varying vec2 vR;void main(){float t=(uTime-aB.x)/aB.w;if(t<0.||t>1.){gl_Position=vec4(2.,2.,2.,0.);gl_PointSize=0.;return;}
vec3 p=position+vec3(1.9,.35,.5)*t*aB.w; vec3 l=uAmb*(aC.rgb+.0001); for(int i=0;i<2;i++){float d=distance(p,uFP[i])/45.;l+=uFC[i]*(.25+.75*aC.rgb)*.10/(1.+d*d);} vC=vec4(l,aC.a*smoothstep(0.,.06,t)*pow(1.-t,1.5)); vR=vec2(aB.x*7.3+position.x,t);
gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);gl_PointSize=min(700.,mix(aB.y,aB.z,sqrt(t))*uPix/max(1.,gl_Position.w));}`,
      fragmentShader: `varying vec4 vC;varying vec2 vR;${NOISE}void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;float n=fbm2(q*4.5+vR.x+vR.y*.6);float a=smoothstep(1.,.15,d+(n-.5)*1.1)*vC.a*(.45+.8*n);if(a<.004)discard;gl_FragColor=vec4(vC.rgb*(.75+.5*n),a);}` })), 11));
    world.scene.add(this.main);
    // 땅을 비추는 불꽃 빛. 개수가 바뀌면 셰이더를 다시 만들어야 하므로 늘 둘이다
    this.lights = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 0, 0); l.position.set(0, 60, -120); world.scene.add(l); return { l, t: -99, p: 0, d: 1.4 }; }); this.li = 0;
  }
  /** 점과 띠의 굵기는 화면 픽셀로 정해지므로 그릴 때마다 지금 그리는 대상의 크기를 알려 준다 */
  pixel(o, order) { const v = new THREE.Vector4(); o.frustumCulled = false; o.renderOrder = order; o.onBeforeRender = (r, _s, cam) => { r.getCurrentViewport(v); const u = o.material.uniforms; u.uRes.value.set(v.z, v.w); u.uPix.value = (cam.projectionMatrix.elements[5] * v.w) / 2; o.material.uniformsNeedUpdate = true; }; return o; }
  /** 강 건너 나이아가라(0)와 분수 불꽃(1). 늘 돌고 있고 창(uWin)이 열릴 때만 보인다 */
  emitters(r) {
    const out = [], q = (o, ph, v, life, c, c2, k, g, tr, w, glit, grp) => out.push([...o, ph, ...v, life, ...c, r(), ...c2, 0.5, k, g, tr, w, glit, grp, 0.8, 1.3]);
    for (let i = 0; i < 2100; i++) { const x = r.range(-37, 37), z = meander(x) - 55, life = r.range(1.5, 2.4); q([x, 9.4 + r.range(-0.1, 0.1) - Math.sin(((x + 37) / 74) * Math.PI * 4) ** 2 * 0.5, z], r() * life, [r.range(-0.7, 0.7), r.range(-0.6, 0.8), r.range(-0.6, 0.6)], life, C.white, C.gold, 1.1, 6.2, 0.34, 0.05, 0.75, 0); }
    for (let f = 0; f < 7; f++) for (let i = 0; i < 260; i++) { const x = -33 + f * 11, a = r() * 6.283, s = r.range(0, 2.6), life = r.range(1, 1.9), c = [C.gold, C.silver, C.pink, C.gold, C.aqua, C.silver, C.gold][f]; q([x, 0.9, meander(x) - 55.5], r() * life, [Math.cos(a) * s, r.range(9, 14), Math.sin(a) * s], life, C.white, c, 0.9, 11, 0.16, 0.05, 0.6, 1); }
    return out;
  }
  star(o, birth, v, life, c1, { c2 = c1, change = 0.5, k = 1.4, g = 4, trail = 0.5, w = 0.32, glitter = 0, strobe = 0, fade = 1.1, head = 1.6 } = {}) {
    const i = this.i; this.i = (i + 1) % CAP; this.dirty = (this.dirty ?? 0) + 1;
    this.buf.array.set([o[0], o[1], o[2], birth, v[0], v[1], v[2], life, c1[0], c1[1], c1[2], this.r(), c2[0], c2[1], c2[2], change, k, g, trail, w, glitter, strobe, fade, head], i * STRIDE);
  }
  flash(o, t, c, size, life = 0.55) { const i = this.gi++ % this.GN, g = this.glowGeo.attributes; g.position.setXYZ(i, ...o); g.aB.setXYZ(i, t, size, life); g.aC.setXYZ(i, c[0] * 0.32, c[1] * 0.32, c[2] * 0.32); for (const k in g) g[k].needsUpdate = true; }
  smoke(o, t, s0, s1, life, a, c = [1, 1, 1]) { const i = this.si++ % this.SN, g = this.smokeGeo.attributes; g.position.setXYZ(i, ...o); g.aB.setXYZW(i, t, s0, s1, life); g.aC.setXYZW(i, ...c, a); for (const k in g) g[k].needsUpdate = true; }

  /** 고르게 퍼진 구면 방향 n 개 */
  dirs(n) { const r = this.r, off = r() * 6.28, tilt = r.range(-0.5, 0.5), out = []; for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996 + off, x = q * Math.cos(a), z = q * Math.sin(a); out.push([x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt), z]); } return out; }
  /** 껍질 하나를 터뜨린다. o 중심, t 시각, R 반지름(m) */
  burst(kind, o, t, R, c1, c2 = c1, n = 0) {
    const r = this.r, jit = (d, s, q = 0.04) => d.map((v) => v * s * (1 + r.range(-q, q)));
    const ball = (m, rad, opt, cc = c1, q = 0.04) => { const k = opt.k ?? 1.4; for (const d of this.dirs(m)) this.star(o, t, jit(d, rad * k, q), (opt.life ?? 2.2) * r.range(0.92, 1.06), cc, opt); };
    const flat = (pts, scale, opt, cc = c1, ry = 0) => { const k = opt.k ?? 1.6; for (const [x, y, z = 0] of pts) this.star(o, t, [(x * Math.cos(ry) + z * Math.sin(ry)) * scale * k, y * scale * k, (z * Math.cos(ry) - x * Math.sin(ry)) * scale * k], opt.life ?? 2.3, cc, opt); };
    if (kind === 'kiku') { ball(n || 230, R, { c2, change: 0.55, k: 1.35, life: 2.5, trail: 0.95, w: 0.2, head: 1.4, g: 4.5 }); ball(70, R * 0.45, { c2: c1, change: 0.6, life: 1.9, trail: 0.3, w: 0.26, head: 1.3 }, c2); }
    else if (kind === 'botan') { ball(n || 250, R, { c2, change: 0.42, k: 1.7, life: 2.1, trail: 0.13, w: 0.46, head: 2.3, g: 3.5 }); ball(80, R * 0.5, { c2: c1, change: 0.5, k: 1.7, life: 1.9, trail: 0.12, w: 0.42, head: 2.2, g: 3 }, c2); }
    else if (kind === 'yanagi') ball(n || 110, R * 0.92, { c2: C.ember, change: 0.6, k: 1.15, life: 4.6, trail: 1.9, w: 0.17, g: 7.4, glitter: 0.75, head: 1.1, fade: 1.5 }, c1, 0.16);
    else if (kind === 'kamuro') ball(n || 250, R * 1.06, { c2: C.ember, change: 0.75, k: 1.0, life: 5, trail: 2.3, w: 0.15, g: 6, glitter: 0.92, head: 0.8, fade: 1.25 }, c1, 0.1);
    else if (kind === 'yashi') { for (let i = 0; i < 13; i++) { const a = (i / 13) * 6.283 + r() * 0.3, e = r.range(0.25, 0.95); for (let j = 0; j < 7; j++) this.star(o, t, jit([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], R * 1.2 * (0.86 + j * 0.03), 0.03), 2.9, c1, { c2, change: 0.6, k: 1.2, trail: 1.5, w: 0.34, g: 8, glitter: 0.35, head: 1.8 }); } }
    else if (kind === 'ring') { const a = r.range(-0.9, 0.9), b = r.range(-0.7, 0.7); for (let i = 0; i < (n || 84); i++) { const q = (i / (n || 84)) * 6.283, x = Math.cos(q), z = Math.sin(q); this.star(o, t, [x * R * 1.6 * Math.cos(a), (x * Math.sin(a) + z * Math.sin(b)) * R * 1.6, z * R * 1.6 * Math.cos(b)], 2.1, c1, { c2, k: 1.6, trail: 0.16, w: 0.45, head: 2.4, g: 3 }); } }
    else if (kind === 'saturn') { this.burst('botan', o, t, R * 0.62, c1, c1, 170); this.burst('ring', o, t, R * 1.15, c2); return; }
    else if (kind === 'heart') { const p = []; for (let i = 0; i < 92; i++) { const a = (i / 92) * 6.283; p.push([Math.sin(a) ** 3, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16 + 0.1]); } flat(p, R, { c2, trail: 0.12, w: 0.5, head: 2.6, g: 2.5 }); flat(p, R * 0.62, { c2: c1, trail: 0.1, w: 0.4, head: 2.2, g: 2.5 }, c2); }
    else if (kind === 'smile') { const p = []; for (let i = 0; i < 72; i++) { const a = (i / 72) * 6.283; p.push([Math.cos(a), Math.sin(a)]); } flat(p, R, { trail: 0.12, w: 0.48, head: 2.5, g: 2.5 }); const q = []; for (let i = 0; i <= 26; i++) { const a = -2.55 + (i / 26) * 1.96; q.push([Math.cos(a) * 0.58, Math.sin(a) * 0.58]); } for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; q.push([s * 0.34 + Math.cos(a) * 0.075, 0.28 + Math.sin(a) * 0.15]); } flat(q, R, { trail: 0.1, w: 0.48, head: 2.5, g: 2.5 }, c2); }
    else if (kind === 'cho') { const p = []; for (let i = 0; i < 130; i++) { const a = (i / 130) * 12.566, q = Math.exp(Math.cos(a)) - 2 * Math.cos(4 * a) + Math.sin(a / 12) ** 5; p.push([Math.sin(a) * q * 0.36, Math.cos(a) * q * 0.36]); } flat(p, R, { c2, trail: 0.12, w: 0.42, head: 2.4, g: 2.5 }); }
    else if (kind === 'crackle') { ball(n || 120, R * 0.8, { c2: C.ember, life: 1.5, trail: 0.8, w: 0.18, glitter: 0.5, head: 1 }); for (const d of this.dirs(130)) { const v = jit(d, R * 0.8 * 1.4, 0.2), T = r.range(1.2, 2.2), p = pos(o, v, 1.4, 4, T); for (let j = 0; j < 5; j++) this.star(p, t + T, [r.range(-6, 6), r.range(-5, 6), r.range(-6, 6)], r.range(0.18, 0.4), C.white, { c2: C.gold, k: 3, trail: 0.1, w: 0.26, head: 3 }); if (r() < 0.12) this.events.push({ t: t + T, crackle: true, p }); } }
    else if (kind === 'senrin') { const kids = this.dirs(17); kids.push([0, 0, 0]); for (const d of kids) { const v = jit(d, R * 1.5, 0.12), T = 0.95 + r() * 0.35, p = pos(o, v, 1.5, 4, T), c = r.pick([C.red, C.green, C.blue, C.yellow, C.pink, C.aqua, C.purple]); this.star(o, t, v, T, C.ember, { k: 1.5, trail: 0.25, w: 0.14, glitter: 0.6, head: 0.5 }); for (const e of this.dirs(38)) this.star(p, t + T, jit(e, R * 0.3 * 2.3, 0.07), r.range(1, 1.35), c, { c2: C.white, change: 0.75, k: 2.3, trail: 0.14, w: 0.34, head: 2.2, g: 3 }); this.flash(p, t + T, c, R * 0.55, 0.35); if (r() < 0.6) this.events.push({ t: t + T, pop: true, p }); } }
    else if (kind === 'hachi') { for (let i = 0; i < 60; i++) { const a = r() * 6.28, e = r.range(-0.4, 1.2); let p = [...o], tt = t; const v = [Math.cos(a) * R * 0.8, Math.sin(e) * R * 0.6, Math.sin(a) * R * 0.8]; for (let j = 0; j < 4; j++) { const q = [v[0] * 0.5 + r.range(-14, 14), v[1] * 0.5 + r.range(-12, 14), v[2] * 0.5 + r.range(-14, 14)]; this.star(p, tt, q, 0.62, c1, { c2, k: 0.7, g: 3, trail: 0.42, w: 0.2, glitter: 0.3, fade: 0.35, head: 1.6 }); p = pos(p, q, 0.7, 3, 0.5); tt += 0.5; } } }
    this.flash(o, t, c1.map((v) => v * 0.42 + 0.12), R * 1.7); this.events.push({ t, p: o, c: c1.map((v, i) => (v + c2[i] * 0.6) * 0.5), R });
    for (let i = 0; i < 5; i++) this.smoke([o[0] + r.range(-0.5, 0.5) * R, o[1] + r.range(-0.4, 0.4) * R, o[2] + r.range(-0.4, 0.4) * R], t + 0.35 + i * 0.12, R * 0.4, R * 1.15, r.range(6, 9), 0.3);
  }
  /** 쏘아 올려 터뜨리기. t 는 발사 시각, R 터진 크기 */
  shell(t, kind, x, h, R, c1, c2, { z = -205, rise = 1.9, n = 0, tail = C.gold, quiet = false } = {}) {
    if (z < -150) { R *= 1.42; h *= 1.12; x *= 1.06; }
    const g = (2 * h) / (rise * rise), o = [x + this.r.range(-3, 3), 1, z], v = [this.r.range(-1.5, 1.5), g * rise * 0.985, 0]; const top = [o[0] + v[0] * rise, o[1] + v[1] * rise - (g * rise * rise) / 2, o[2]];
    this.star(o, t, v, rise, tail, { c2: tail, k: 0.02, g, trail: 0.75, w: h > 45 ? 0.26 : 0.15, glitter: 0.7, head: 1.6, fade: 0.55 }); this.events.push({ t, up: true, p: o, rise, quiet, big: h > 45 }); this.burst(kind, top, t + rise, R, c1, c2, n); if (h > 45) this.flash(o, t, C.orange, 16, 0.35);
  }
  /** 꼬리만 남기며 솟는 불꽃(호랑이 꼬리) */
  comet(t, x, h, c, { z = -122, lean = 0, w = 0.26 } = {}) { const T = 1.7, g = (2 * h) / (T * T), z1 = z; for (let i = 0; i < 5; i++) this.star([x, 1, z1], t, [lean + this.r.range(-0.8, 0.8), g * T * (1 - i * 0.02), this.r.range(-0.5, 0.5)], 2.5, c, { c2: C.ember, change: 0.75, k: 0.03, g, trail: 1.25, w, glitter: 0.55, head: 1.6 }); this.flash([x, 2, z1], t, c, 12, 0.4); this.events.push({ t, p: [x, 8, z1], c: c.map((v) => v * 0.4), R: 9, soft: true }); }
  /** 낮에 쏘는 신호탄: 불빛 없이 연기와 소리만 */
  signal(t, x) { const p = [x, 74, -200]; for (let i = 0; i < 7; i++) this.smoke([p[0] + this.r.range(-3, 3), p[1] + this.r.range(-3, 3), p[2]], t + i * 0.02, 4, this.r.range(13, 20), this.r.range(6, 9), 0.75, [1.25, 1.25, 1.28]); this.flash(p, t, C.white, 9, 0.2); this.events.push({ t, p, c: [0, 0, 0], R: 26 }); }
  flushStars() { if (!this.dirty) return; const n = Math.min(this.dirty, CAP), s = (this.i - n + CAP) % CAP, B = this.buf; if (s + n > CAP) { B.addUpdateRange(s * STRIDE, (CAP - s) * STRIDE); B.addUpdateRange(0, (s + n - CAP) * STRIDE); } else B.addUpdateRange(s * STRIDE, n * STRIDE); B.needsUpdate = true; this.dirty = 0; }

  update({ time, dt, live, player, sound, T }) {
    this.u.uTime.value = time; this.flushStars(); const hear = (p) => { const d = Math.hypot(p[0] - player.pos.x, p[1], p[2] - player.pos.z); return [d / 340, Math.min(1, 150 / (d + 40))]; };
    for (let i = this.events.length - 1; i >= 0; i--) {
      const e = this.events[i]; if (e.t > time) continue; this.events.splice(i, 1); const late = time - e.t; if (late > 1) continue;
      if (e.c && !e.up) { const L = this.lights[this.li++ % 2]; L.t = e.t; L.p = (e.R / 38) * (e.soft ? 0.5 : 1); L.d = e.soft ? 2.6 : 1.5; const m = Math.max(...e.c, 0.01); L.l.color.setRGB(...e.c.map((v) => 0.35 + (0.65 * v) / m)); L.c = e.c; L.l.position.set(e.p[0], e.p[1] * 0.8 + 8, e.p[2]); }
      if (!live) continue; const [at, g] = hear(e.p);
      if (e.up) { sound.burst(110, 0.35, 0.3 * g * (e.big ? 1 : 0.5), 0.6, at); if (!e.quiet && this.r() < 0.55) sound.tone(1250 + this.r() * 500, e.rise * 0.9, 0.012 * g, { slide: 2500 + this.r() * 700, at }); }
      else if (e.crackle || e.pop) sound.burst(e.pop ? 420 : 2600 + this.r() * 2500, e.pop ? 0.2 : 0.05, (e.pop ? 0.16 : 0.09) * g, 1, at);
      else if (!e.soft) { const k = Math.min(1.2, e.R / 34) * g; sound.burst(62 + 500 / e.R, 1.5, 0.75 * k, 0.55, at); sound.burst(320, 0.16, 0.4 * k, 0.6, at); sound.tone(74, 0.55, 0.34 * k, { slide: 34, at }); sound.burst(130, 1.8, 0.13 * k, 0.4, at + 0.55); }
    }
    this.lights.forEach((L, i) => { const q = time - L.t, k = q < 0 ? 0 : L.p * Math.min(1, q * 18) * Math.exp(-q * L.d) * (0.55 + 0.45 * Math.exp(-q * 5)); L.l.intensity = k * 1.55 * (0.25 + 0.75 * T.lamp); this.su.uFP.value[i].copy(L.l.position); const c = L.c ?? [0, 0, 0]; this.su.uFC.value[i].set(c[0], c[1], c[2]).multiplyScalar(k * 1.6); });
    this.su.uAmb.value.copy(T.hs).multiplyScalar(0.14 * T.hi + 0.05 * T.si).addScalar(0.5 * Math.max(0, 1 - T.lamp)); // 낮 연기는 햇빛을 받아 희다
  }
}

/** 불꽃놀이 순서. 밤에는 조용한 대목과 피날레가 있는 160초짜리를, 해질녘에는 띄엄띄엄, 낮에는 신호탄만 되풀이한다 */
export function programme(fw) {
  const c = C, X = LAUNCH.x, near = { z: LAUNCH.z, rise: 1.35 }, r = fw.r, night = [], dusk = [], day = [];
  // 큰 불꽃에는 조금 뒤 반대편에서 작은 짝이 따라 핀다(조용한 4막만 홀로 핀다)
  let pair = 0; const at = (t, fn) => night.push([t, fn]), PAL = [c.red, c.blue, c.green, c.gold, c.purple, c.aqua, c.pink, c.yellow], S = (t, kind, x, h, R, a, b, o) => { at(t, (q) => fw.shell(q, kind, X + x, h, R, a, b, o)); if (!o && (t < 44 || (t > 86 && t < 117))) { const k = pair++, x2 = (x > 0 ? -1 : 1) * (30 + ((k * 17) % 34)); at(t + 0.7, (q) => fw.shell(q, k % 3 ? 'botan' : 'kiku', X + x2, 52 + ((k * 13) % 26), 20 + (k % 3) * 4, PAL[(k * 3 + 1) % 8], PAL[(k * 5 + 3) % 8], { n: 150, quiet: true })); } };
  // 1막: 인사
  S(0, 'kiku', 6, 84, 44, c.gold, c.red); S(2.6, 'botan', -44, 72, 34, c.red, c.blue); S(4.4, 'botan', 52, 76, 36, c.green, c.pink); S(6.6, 'kiku', 0, 92, 48, c.blue, c.silver); S(8.8, 'senrin', -36, 78, 36, c.gold, c.white); S(10.6, 'kiku', 44, 80, 42, c.purple, c.gold); S(12.6, 'saturn', -6, 84, 40, c.pink, c.aqua);
  // 2막: 스타마인
  for (let i = 0; i < 16; i++) { const x = -40 + ((i * 29) % 80), k = ['botan', 'kiku', 'crackle', 'botan'][i % 4]; S(15.5 + i * 0.62, k, x, 34 + ((i * 7) % 17), 14 + (i % 3) * 3, [c.red, c.green, c.blue, c.yellow, c.pink, c.aqua][i % 6], [c.white, c.gold, c.pink, c.red][i % 4], { ...near, n: 110 }); }
  for (let i = 0; i < 9; i++) at(15.5 + i * 1.1, (q) => { fw.comet(q, X - 34, 30, c.gold, { lean: 7 }); fw.comet(q, X + 34, 30, c.gold, { lean: -7 }); });
  S(24.6, 'kiku', 10, 96, 54, c.gold, c.silver);
  // 3막: 모양 불꽃
  S(28.6, 'heart', -30, 74, 30, c.red, c.pink); S(31, 'heart', 34, 78, 28, c.pink, c.white); S(33.6, 'smile', 0, 82, 32, c.yellow, c.orange); S(36.4, 'cho', -40, 78, 32, c.aqua, c.purple); S(38.6, 'ring', 38, 80, 32, c.green, c.yellow); S(39.2, 'ring', 38, 80, 20, c.red, c.pink); S(41, 'saturn', -4, 86, 42, c.gold, c.blue);
  // 4막: 조용한 버드나무
  S(45, 'yanagi', -24, 92, 46, c.gold); S(49.2, 'yanagi', 38, 96, 46, c.gold); S(53.4, 'yashi', 2, 84, 44, c.gold, c.orange); S(57.4, 'yanagi', -46, 88, 42, c.silver); S(61, 'kamuro', 12, 100, 52, c.gold);
  // 5막: 강을 따라 흐르는 나이아가라와 분수
  at(65, (q) => fw.u.uWin.value[1].set(q, q + 9)); at(69, (q) => fw.u.uWin.value[0].set(q, q + 17)); for (let i = 0; i < 6; i++) S(70 + i * 2.6, 'botan', [-52, 48, -20, 30, -44, 6][i], 70 + (i % 3) * 9, 32, [c.blue, c.purple, c.aqua, c.pink, c.green, c.red][i], [c.silver, c.gold][i % 2]);
  // 6막: 꿀벌과 천륜
  S(87.5, 'hachi', -28, 66, 34, c.silver, c.gold); S(89.6, 'hachi', 34, 70, 34, c.gold, c.aqua); S(92.4, 'senrin', 0, 86, 46, c.gold, c.white); S(95.4, 'crackle', -44, 78, 42, c.gold, c.white); S(97.4, 'crackle', 46, 82, 42, c.red, c.gold); S(100, 'kiku', 0, 92, 50, c.green, c.pink);
  for (let i = 0; i < 12; i++) at(102.6 + i * 0.42, (q) => fw.comet(q, X - 38 + i * 7, 34, [c.gold, c.red, c.green, c.blue][i % 4])); S(107.6, 'yanagi', -30, 90, 46, c.gold); S(111, 'botan', 34, 82, 38, c.purple, c.yellow); S(113.6, 'kiku', -10, 90, 46, c.red, c.gold);
  // 7막: 피날레
  at(118, (q) => { fw.u.uWin.value[1].set(q, q + 20); fw.u.uWin.value[0].set(q + 4, q + 22); });
  for (let i = 0; i < 26; i++) S(118 + i * 0.7, ['kiku', 'botan', 'botan', 'crackle', 'senrin'][i % 5], -62 + ((i * 43) % 126), 62 + ((i * 17) % 42), 30 + ((i * 7) % 16), [c.red, c.gold, c.blue, c.green, c.pink, c.purple, c.aqua][i % 7], [c.gold, c.silver, c.white, c.yellow][i % 4], { n: 150, quiet: true });
  for (let i = 0; i < 26; i++) S(119 + i * 0.66, i % 3 ? 'botan' : 'crackle', -44 + ((i * 31) % 88), 30 + ((i * 11) % 20), 15, [c.yellow, c.pink, c.aqua, c.orange][i % 4], c.white, { ...near, n: 80, quiet: true });
  for (const [t, x, h] of [[137.4, -52, 92], [137.7, 54, 92], [138.2, -20, 104], [138.5, 22, 104], [139.2, 0, 116]]) S(t, 'kamuro', x, h, 56, c.gold, c.gold, { n: 210 }); S(148, 'botan', 0, 84, 34, c.silver, c.blue); S(152, 'yanagi', -30, 90, 44, c.gold); S(155.5, 'botan', 36, 78, 36, c.red, c.green);
  for (let i = 0; i < 12; i++) { const k = ['kiku', 'botan', 'yanagi', 'botan', 'ring', 'kiku'][i % 6]; dusk.push([i * 3.9, (q) => fw.shell(q, k, X + [-34, 30, 0, -48, 44, 8][i % 6], 74 + (i % 3) * 9, 36 + (i % 3) * 5, [c.gold, c.red, c.gold, c.aqua, c.pink, c.green][i % 6], [c.red, c.silver, c.gold, c.pink, c.yellow, c.gold][i % 6])]); if (i % 4 === 1) for (let j = 0; j < 4; j++) dusk.push([i * 3.9 + 1 + j * 0.5, (q) => fw.comet(q, X - 24 + j * 16, 30, [c.gold, c.pink][j % 2])]); }
  for (let i = 0; i < 3; i++) day.push([1 + i * 0.9, (q) => fw.signal(q, X - 16 + i * 14)]);
  const list = { night: [night.sort((a, b) => a[0] - b[0]), 160], dusk: [dusk.sort((a, b) => a[0] - b[0]), 46.8], day: [day, 24] }; void r;
  let mode = null, start = 0, i = 0;
  return ({ time, timeOfDay }) => {
    if (timeOfDay !== mode) { mode = timeOfDay; start = time - 3.6; i = 0; for (const w of fw.u.uWin.value) w.set(-9, -9); } // 이미 시작된 쇼처럼: 지나간 발사도 제 시각대로 계산된다
    const [ev, len] = list[mode] ?? list.night; while (true) { if (i >= ev.length) { if (time < start + len) break; start += len; i = 0; } if (ev[i][0] + start > time) break; ev[i][1](ev[i][0] + start); i++; }
  };
}
