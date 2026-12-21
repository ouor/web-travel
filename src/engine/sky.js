import * as THREE from 'three';
import { lerp } from '../lib/util.js';
import { U, NOISE } from '../lib/materials.js';
import { TIMES } from './times.js';

const c = (h) => new THREE.Color(h);
export class Sky {
  constructor(scene, shadow = 4096) {
    this.scene = scene; this.cur = { ...TIMES.dusk }; for (const k in this.cur) if (this.cur[k].isColor) this.cur[k] = this.cur[k].clone(); this.dir = new THREE.Vector3();
    this.sun = new THREE.DirectionalLight(0xffffff, 1); const s = this.sun.shadow; this.sun.castShadow = true; s.mapSize.set(shadow, shadow); Object.assign(s.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 330 }); s.bias = -0.0004; s.normalBias = 0.05; s.radius = 2.2; this.tex = 84 / shadow;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(this.sun, this.sun.target, this.hemi); scene.fog = new THREE.FogExp2(0xffffff, 0.005);
    this.u = { hi: U.uSkyHi, lo: U.uSkyLo, sd: U.uSunDir, glow: { value: c(0) }, fogc: { value: c(0) }, t: U.uTime, star: { value: 0 }, cl: { value: 0 }, moon: { value: 0 } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.u, vertexShader: `varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
      fragmentShader: `varying vec3 d;uniform vec3 hi,lo,sd,glow,fogc;uniform float t,star,cl,moon;${NOISE}
void main(){vec3 r=normalize(d);float y=max(r.y,0.);vec3 col=mix(lo,hi,pow(smoothstep(0.,.75,y),.62));float s=max(dot(r,sd),0.);col+=glow*(pow(s,7.)*.32+pow(s,60.)*.5)*(1.-moon*.75);
vec2 uv=r.xz/(y+.13);float n=fbm2(uv*.8+t*.004)*.62+fbm2(uv*2.6-t*.006)*.38;float k=smoothstep(1.-cl-.12,1.-cl+.26,n)*smoothstep(0.,.16,y);
if(star>0.){vec3 q=r*210.;vec3 c0=floor(q);float h=h13(c0);float b=step(.9972,h)*smoothstep(.5,.1,length(fract(q)-.5));col+=b*star*(.6+.4*sin(t*2.+h*900.))*vec3(.9,.95,1.2)*(1.-k)*smoothstep(.03,.25,y);}
if(moon>0.){float m=smoothstep(.99955,.99968,s);vec3 a=normalize(cross(sd,vec3(0,1,0)));vec3 b=cross(a,sd);vec2 mp=vec2(dot(r,a),dot(r,b))*60.;col=mix(col,vec3(1.35,1.35,1.22)*(.72+.4*n2(mp*2.2+5.)),m*moon*(1.-k*.55));col+=vec3(.3,.36,.55)*pow(s,350.)*moon*.8;}
else col+=glow*smoothstep(.9993,.9997,s)*7.*(1.-k*.8);
vec3 cc=mix(mix(hi,lo,.62)*1.02,glow,(.18+.6*pow(s,3.))*(1.-moon*.8));cc=mix(cc*.72,cc*1.12,n);col=mix(col,cc,k*.82);col=mix(fogc,col,smoothstep(-.02,.17,r.y));gl_FragColor=vec4(col,1.);}` })); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome); this.set({ ...TIMES.dusk, id: 'dusk' }, true);
  }
  set(preset, now) { this.name = preset.id; this.to = preset; if (now) this.blend(1); }
  blend(k) { const a = this.cur, b = this.to; for (const n in b) { if (b[n].isColor) a[n].lerp(b[n], k); else if (typeof b[n] === 'number') a[n] = lerp(a[n], b[n], k); } }
  update(dt, focus) {
    this.blend(1 - Math.exp(-1.5 * dt)); const a = this.cur, az = (a.az * Math.PI) / 180, el = (a.el * Math.PI) / 180; this.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); U.uSunDir.value.copy(this.dir); U.uSunCol.value.copy(a.sun);
    this.sun.color.copy(a.sun); this.sun.intensity = a.si; this.hemi.color.copy(a.hs); this.hemi.groundColor.copy(a.hg); this.hemi.intensity = a.hi * 1.6; this.scene.fog.color.copy(a.fog); this.scene.fog.density = a.fd; this.u.hi.value.copy(a.hi_); this.u.lo.value.copy(a.lo); this.u.glow.value.copy(a.glow); this.u.fogc.value.copy(a.fog); this.u.star.value = a.star; this.u.cl.value = a.cloud; this.u.moon.value = a.moon < 0.02 ? 0 : a.moon;
    // 그림자 떨림 방지: 텍셀 단위로 맞춤
    const x = new THREE.Vector3(0, 1, 0).cross(this.dir).normalize(), y = this.dir.clone().cross(x), q = 0.5, T = focus.clone(), s = this.tex, px = T.dot(x), py = T.dot(y); T.addScaledVector(x, Math.round(px / s) * s - px).addScaledVector(y, Math.round(py / s) * s - py); void q; this.sun.target.position.copy(T); this.sun.position.copy(T).addScaledVector(this.dir, 160); this.sun.target.updateMatrixWorld();
  }
}
