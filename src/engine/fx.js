import * as THREE from 'three';
import { V3, rng } from '../lib/util.js';
import { U } from '../lib/materials.js';
import { soft } from '../lib/textures.js';

const PIX = { value: 900 }; export const setPix = (h, fov) => { PIX.value = h / (2 * Math.tan((fov * Math.PI) / 360)); };
const pts = (attrs, n, mat) => { const g = new THREE.BufferGeometry(); if (!attrs.position) attrs.position = [new Float32Array(n * 3), 3]; for (const k in attrs) g.setAttribute(k, new THREE.BufferAttribute(attrs[k][0], attrs[k][1])); const p = new THREE.Points(g, mat); p.frustumCulled = false; return p; };

/** 카메라를 감싸는 눈송이. 전부 GPU 에서 계산 */
export class Snowfall {
  constructor(scene, n = 15000) {
    const r = rng(1), a = new Float32Array(n * 4), p = new Float32Array(n * 3); for (let i = 0; i < n * 4; i++) a[i] = r(); this.n = n;
    this.u = { uTime: U.uTime, uCam: { value: V3() }, uPix: PIX, uWind: { value: new THREE.Vector2(0.7, 0.25) }, uCol: { value: new THREE.Color(1, 1, 1) }, uT: { value: 0 }, uOff: { value: V3() } };
    this.mesh = pts({ position: [p, 3], aR: [a, 4] }, n, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 aR;uniform vec3 uCam,uOff;uniform float uTime,uPix;varying float vA;void main(){vec3 B=vec3(46.,26.,46.);float s=mix(.75,1.3,aR.w);vec3 p=aR.xyz*B+uOff*s;p.x+=sin(uTime*(.5+aR.w)+aR.y*40.)*.45;p.z+=cos(uTime*(.4+aR.x*.7)+aR.z*40.)*.45;p=mod(p-uCam+B*.5,B)-B*.5+uCam;vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float d=-mv.z;float px=mix(.012,.034,aR.w*aR.w)*uPix*2./max(d,.3);vA=min(1.,px/2.2)*smoothstep(.35,1.4,d)*(1.-smoothstep(17.,23.,d));gl_PointSize=clamp(px,2.2,26.);}`,
      fragmentShader: `uniform vec3 uCol;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.25,d)*vA;if(a<.01)discard;gl_FragColor=vec4(uCol,a*.88);}` })); this.mesh.renderOrder = 10; scene.add(this.mesh);
  }
  update(dt, cam, wind, amount) { this.u.uCam.value.copy(cam); this.u.uOff.value.add(V3(wind.x * dt, -1.15 * dt, wind.y * dt)); this.mesh.visible = amount > 0; this.mesh.geometry.setDrawRange(0, Math.floor(this.n * amount)); }
}

/** 연기·입김·눈먼지·불티를 함께 그리는 CPU 입자 */
export class Particles {
  constructor(scene, n = 900) {
    this.n = n; this.i = 0; this.d = Array.from({ length: n }, () => ({ life: 0, p: V3(), v: V3() })); this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.sz = new Float32Array(n);
    const m = (add) => new THREE.ShaderMaterial({ uniforms: { uPix: PIX, map: { value: soft() } }, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: `attribute vec4 aC;attribute float aS;uniform float uPix;varying vec4 vC;void main(){vC=aC;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=aC.a>0.?clamp(aS*uPix/max(.2,-mv.z),1.,420.):0.;}`, fragmentShader: `uniform sampler2D map;varying vec4 vC;void main(){float a=texture2D(map,gl_PointCoord).a*vC.a;if(a<.003)discard;gl_FragColor=vec4(vC.rgb,a);}` });
    this.mesh = pts({ position: [this.pos, 3], aC: [this.col, 4], aS: [this.sz, 1] }, n, m(false)); this.mesh.renderOrder = 11; scene.add(this.mesh);
  }
  clear() { this.d.forEach((d) => { d.life = 0; }); }
  emit(o) { const d = this.d[(this.i = (this.i + 1) % this.n)]; d.p.copy(o.p); d.v.copy(o.v); d.life = d.max = o.life; d.s0 = o.s0; d.s1 = o.s1; d.c = o.c; d.a = o.a; d.g = o.g ?? 0; d.drag = o.drag ?? 0; d.wind = o.wind ?? 0; }
  update(dt, wind) { this.d.forEach((d, i) => { if (d.life <= 0) { this.col[i * 4 + 3] = 0; return; } d.life -= dt; const k = 1 - Math.max(0, d.life) / d.max; d.v.y += d.g * dt; d.v.multiplyScalar(Math.exp(-d.drag * dt)); d.v.x += wind.x * d.wind * dt; d.v.z += wind.y * d.wind * dt; d.p.addScaledVector(d.v, dt); d.p.toArray(this.pos, i * 3); this.col.set([d.c.r, d.c.g, d.c.b, d.a * Math.min(1, k * 7) * (1 - k) ** 1.2], i * 4); this.sz[i] = d.s0 + (d.s1 - d.s0) * Math.sqrt(k); }); for (const k of ['position', 'aC', 'aS']) this.mesh.geometry.attributes[k].needsUpdate = true; }
}

/** 등불 주변의 은은한 빛 번짐 */
export function makeGlows(scene, lights) {
  const n = lights.length, p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n), C = new THREE.Color(); lights.forEach((l, i) => { l.p.toArray(p, i * 3); C.set(l.c).toArray(c, i * 3); s[i] = 1.6 * l.r + 0.5; });
  const u = { uPix: PIX, map: { value: soft() }, k: { value: 1 } }, m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec3 aC;attribute float aS;uniform float uPix;varying vec3 vC;varying float vF;void main(){vC=aC;vec4 mv=modelViewMatrix*vec4(position,1.);vF=exp(-mv.z*mv.z*.0001);gl_Position=projectionMatrix*mv;gl_PointSize=min(aS*uPix/max(1.,-mv.z),500.);}`, fragmentShader: `uniform sampler2D map;uniform float k;varying vec3 vC;varying float vF;void main(){float a=texture2D(map,gl_PointCoord).a;gl_FragColor=vec4(vC*a*a*k*vF*.42,1.);}` });
  const mesh = pts({ position: [p, 3], aC: [c, 3], aS: [s, 1] }, n, m); mesh.renderOrder = 9; scene.add(mesh); return u;
}
/** 모닥불 */
export class Fire {
  constructor(scene, p) { this.p = p; const n = 42, s = new Float32Array(n * 2), r = rng(6); for (let i = 0; i < n * 2; i++) s[i] = r(); this.mesh = pts({ aR: [s, 2] }, n, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uPix: PIX, map: { value: soft() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec2 aR;uniform float uTime,uPix;varying float k;void main(){k=fract(uTime*(.9+aR.x*.6)+aR.y);float a=aR.x*6.28;float w=.2*(1.-k);vec3 p=vec3(cos(a)*w*aR.y+sin(uTime*5.+aR.x*9.)*.05*k,k*(.45+.45*aR.x)-.25,sin(a)*w*aR.y+cos(uTime*4.+aR.y*9.)*.05*k);vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=mix(.42,.1,k)*uPix/-mv.z;}`, fragmentShader: `uniform sampler2D map;varying float k;void main(){float a=texture2D(map,gl_PointCoord).a;vec3 c=mix(vec3(2.2,1.1,.28),vec3(1.5,.22,.03),k);gl_FragColor=vec4(c*a*(1.-k)*.55,1.);}` })); this.mesh.position.copy(p); this.mesh.renderOrder = 9; scene.add(this.mesh); }
}
