import * as THREE from 'three';
import { U } from '../../lib/materials.js';
import { V3, clamp, lerp, rng } from '../../lib/util.js';
import { MORE, SKY, VOLCANO } from './look.js';
import { fb, ridge } from './layout.js';

const mat = (world, o) => world.own(new THREE.ShaderMaterial(o));
/** 엔진 하늘 위에 덧그리는 이 맵의 하늘 */
export function buildDome(world, uni) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 20), mat(world, { side: THREE.BackSide, depthWrite: false, uniforms: uni, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 d;${SKY}void main(){gl_FragColor=vec4(sky(normalize(d)),1.);}` }));
  m.frustumCulled = false; m.renderOrder = -9; world.scene.add(m); return m;
}

/** 바다 건너 화산. 골이 팬 원뿔이고, 밤에는 분화구와 용암 줄기가 붉다 */
export function buildVolcano(world, uni) {
  const nu = 220, nv = 56, p = [], ix = [], r = rng(8), { x: X, z: Z, r: R, h: Hh } = VOLCANO, off = r() * 50;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = ((i % nu) / nu) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), v = j / nv, t = v < 0.94 ? v / 0.94 : 1; let q = 1 - t * 0.918, y = Hh * (t ** 1.75 * 0.92 + t * 0.08); // 밑으로 갈수록 완만하게 퍼진다
    const g = (fb(c * 9 + off, s * 9 + t * 0.7, 4) - 0.5) * (0.3 + t) * (1 - t * 0.75), rib = (ridge(c * 16 + off, s * 16 + t, 3) - 0.5) * t * (1 - t); q *= 1 + g * 0.34 * (1 - t * 0.5); y *= 1 + rib * 0.42 + (fb(c * 4 + 9, s * 4, 3) - 0.5) * 0.34 * (1 - t); y += Hh * 0.075 * ss1(t) * (fb(c * 2.1 + 3, s * 2.1, 2) - 0.45);
    if (v > 0.94) { const k = (v - 0.94) / 0.06; q *= 1 - k * 0.75; y -= k * 9; } p.push(X + c * q * R * 1.08, y - 2.5, Z + s * q * R);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; ix.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  const N = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, n = V3().fromBufferAttribute(N, a).add(V3().fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, n.x, n.y, n.z); N.setXYZ(b, n.x, n.y, n.z); }
  const m = new THREE.Mesh(g, mat(world, { side: THREE.DoubleSide, uniforms: uni, vertexShader: 'varying vec3 w,n;void main(){w=position;n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 w,n;${SKY}
void main(){vec3 N=normalize(n);if(!gl_FrontFacing)N=-N;vec2 o=w.xz-vec2(${X}.,${Z}.);float R=length(o),an=atan(o.y,o.x),h=clamp(w.y/${Hh}.,0.,1.);vec4 a=texture2D(uN,vec2(an*1.9,R*.0016)),b=texture2D(uN,w.xz*.011+w.y*.006),c=texture2D(uN,vec2(an*6.,R*.004));
 N=normalize(N+vec3(b.r-.5,0.,b.g-.5)*1.1+vec3(c.g-.5,0.,c.r-.5)*.8);vec3 k=mix(vec3(.050,.042,.044),vec3(.165,.125,.105),b.r*.5+c.g*.5);k=mix(k,vec3(.26,.17,.10),smoothstep(.55,.75,a.r)*smoothstep(.2,.8,h)*.8);k=mix(k,vec3(.30,.27,.24),smoothstep(.72,.98,h+(c.r-.5)*.35)*.6);
 vec3 L=k*(gSunC*max(dot(N,gSD),0.)+gAmb*(.75+.25*N.y));float ch=abs(texture2D(uN,vec2(an*.62+.13,R*.0011)).r-.5+(c.r-.5)*.10);float st=smoothstep(.026,.004,ch)*smoothstep(.25,.62,h)*smoothstep(.38,.62,texture2D(uN,vec2(an*.31,.4)).g);
 float rim=smoothstep(.93,1.,h);L+=vec3(2.4,.42,.05)*(st*(.7+.5*sin(uTime*.7+R*.05))+rim*.55)*uVo.x+vec3(.25,.05,.01)*uVo.x*smoothstep(.55,1.,h);L+=vec3(.5,.55,.8)*uVo.y*.3*h;
 vec3 v=w-cameraPosition;float d=length(v),f=min(1.-exp(-pow(d*gFd,1.35)),.62);f=mix(1.,f,smoothstep(-2.,16.,w.y)*.35+.65);f*=1.-.22*h;gl_FragColor=vec4(mix(L,air(v/d),f),1.);}` }));
  m.renderOrder = -7; world.scene.add(m); return m;
}
const ss1 = (t) => t * t * (3 - 2 * t);

/** 화산이 내뿜는 연기 기둥. 뭉게뭉게 부풀며 바람에 눕는다 */
export function buildPlume(world, uni) {
  const n = 64, r = rng(77), g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(2, 2), a = new Float32Array(n * 4); g.index = pl.index; g.setAttribute('position', pl.attributes.position); for (let i = 0; i < n; i++) a.set([(n - i) / n, r.range(-1, 1), r.range(-1, 1), r()], i * 4); g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, mat(world, { uniforms: uni, transparent: true, depthWrite: false, vertexShader: `attribute vec4 aA;uniform float uTime;varying vec2 u;varying float vT,vS;varying vec3 w;void main(){u=position.xy;vS=aA.w*40.;float t=fract(aA.x+uTime*.0042);vT=t;float s=mix(6.5,92.,pow(t,.72))*(.8+.45*aA.w);
 vec3 c=vec3(${VOLCANO.x}.,${VOLCANO.h - 11}.,${VOLCANO.z}.);c.y+=215.*pow(t,.62)*(1.+aA.z*.12);c.x+=330.*pow(t,1.7)+aA.y*s*.42;c.z+=aA.z*s*.3;vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),q=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);w=c+(R*u.x+q*u.y)*s;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `varying vec2 u;varying float vT,vS;varying vec3 w;${SKY}void main(){float r2=dot(u,u);if(r2>1.)discard;vec2 q=u*.16+vS+vec2(0.,-uTime*.0012);vec4 a=texture2D(uN,q),b=texture2D(uN,q*2.7+.3);float e=sqrt(1.-r2);float den=e*1.25-.42+(a.r-.5)*1.5+(b.g-.5)*.55;float al=smoothstep(.0,.55,den)*mix(.95,.0,smoothstep(.42,1.,vT))*smoothstep(0.,.02,vT);if(al<.004)discard;
 vec4 ga=texture2D(uG,q)-.5,gb=texture2D(uG,q*2.7+.3)-.5;vec3 X=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),Z=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);vec2 nn=u-ga.xy*2.6-gb.xy*1.1;vec3 N=normalize(X*nn.x+Y*nn.y+Z*(e+.15));
 float l=smoothstep(-.35,.9,dot(N,gSD));vec3 v=normalize(w-cameraPosition);vec3 c=mix(vec3(.21,.19,.19),vec3(.44,.38,.36),a.r)*(gAmb*(.62+.3*N.y)+gSunC*(l*.62+.12*pow(max(dot(v,gSD),0.),4.)));c+=vec3(1.5,.30,.05)*uVo.x*smoothstep(.16,.0,vT)*(1.2-N.y*.8)+vec3(.45,.11,.03)*uVo.x*exp(-vT*6.)*(.6-N.y*.5);c+=vec3(.75,.8,1.2)*uVo.y*exp(-pow((vT-.16)*9.,2.))*(.5+a.r);
 c=mix(c,air(v),.30+.25*vT);gl_FragColor=vec4(c,al);}` })); m.frustumCulled = false; m.renderOrder = -6; world.scene.add(m); return m;
}

/** 시간대 값을 셰이더로 옮기고, 밤에는 별똥별과 화산 번개를 가끔 띄운다 */
export function runSky(world, uni) {
  const more = Object.fromEntries(Object.entries(MORE).map(([k, v]) => [k, { ...v, cs: new THREE.Color(v.cs), cl: new THREE.Color(v.cl) }])), cur = { cs: more.dusk.cs.clone(), cl: more.dusk.cl.clone(), vo: 0.1 }, md = V3(), to = V3(); let first = true, mt = 9, mk = 2, flash = 5, fk = 0;
  world.onUpdate(({ dt, T, timeOfDay, sound }) => {
    const o = more[timeOfDay] ?? more.dusk, k = first ? 1 : 1 - Math.exp(-1.5 * dt), az = (o.m[0] * Math.PI) / 180, el = (o.m[1] * Math.PI) / 180; cur.cs.lerp(o.cs, k); cur.cl.lerp(o.cl, k); cur.vo = lerp(cur.vo, o.vo, k); if (timeOfDay === 'night') to.copy(U.uSunDir.value); else to.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); md.lerp(to, k).normalize(); first = false;
    uni.uMD.value.set(md.x, md.y, md.z, lerp(uni.uMD.value.w, o.m[2], k)); uni.gHi.value.copy(T.hi_); uni.gLo.value.copy(T.lo); uni.gGlow.value.copy(T.glow); uni.gFog.value.copy(T.fog); uni.gCS.value.copy(cur.cs); uni.gCL.value.copy(cur.cl); uni.gK.value.set(T.cloud, T.star, T.moon, T.si); uni.gFd.value = T.fd; uni.gSunC.value.copy(T.sun).multiplyScalar(T.si * 0.318); uni.gAmb.value.copy(T.hs).lerp(T.hg, 0.3).multiplyScalar(T.hi * 0.51);
    const night = clamp(T.star * 1.4 - 0.35); mt -= dt; mk += dt; if (mt < 0) { mt = 7 + Math.random() * 16; mk = 0; const a = (Math.random() - 0.5) * 1.9, h = 0.3 + Math.random() * 0.35, b = Math.random() < 0.5 ? 1 : -1; uni.uMe.value.set(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h), 0); uni.uMv.value.set(Math.cos(a) * b, -0.55, Math.sin(a) * b).normalize(); }
    if (mk < 0.9) { const m = uni.uMe.value, v = uni.uMv.value; m.x += v.x * dt * 0.62; m.y += v.y * dt * 0.62; m.z += v.z * dt * 0.62; m.w = night * Math.sin((mk / 0.9) * Math.PI); } else uni.uMe.value.w = 0;
    flash -= dt; if (flash < 0) { flash = 9 + Math.random() * 14; fk = 1; if (night > 0.5) sound.burst(70, 2.6, 0.1, 0.6, 1.8); } fk *= Math.exp(-7 * dt); uni.uVo.value.set(cur.vo * (0.88 + 0.12 * Math.sin(U.uTime.value * 1.7) * Math.sin(U.uTime.value * 0.63)), night * fk * (Math.sin(U.uTime.value * 47) > -0.2 ? 1 : 0.2));
  });
}
