import * as THREE from 'three';
import { V3, clamp, rng } from '../../lib/util.js';
import { SKY } from './look.js';
import { GEYSER, MUD, POOLS, TERRACES, VENTS, height, poolPoint } from './layout.js';

/** 카메라를 보는 사각형 무리 */
function cards(world, list, uniforms, vertexShader, fragmentShader, order) {
  const g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(2, 2); g.index = pl.index; g.setAttribute('position', pl.attributes.position); for (const [k, n] of [['aA', 4], ['aB', 4]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((q) => (k === 'aA' ? q.slice(0, 4) : q.slice(4, 8)))), n)); g.instanceCount = list.length;
  const m = new THREE.Mesh(g, world.own(new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, vertexShader, fragmentShader }))); m.frustumCulled = false; m.renderOrder = order; world.scene.add(m); return m;
}
const LIT = `vec3 steamLight(vec3 v,vec3 N,float d){float s=max(dot(v,gSD),0.);vec3 c=gAmb*(.74+.22*N.y)+gSunC*(.10+.16*max(dot(N,gSD),0.)+.42*pow(s,5.)*(1.-d*.5));c=mix(c,vec3(dot(c,vec3(.35,.45,.2))),.38);return c*min(1.,.80/max(max(c.r,c.g),max(c.b,.01)));}`;

/** 온천과 구멍에서 피어오르는 김. 땅에 닿는 곳과 카메라 앞은 옅어져 잘린 자국이 없다 */
export function buildSteam(world, uni, hide) {
  const r = rng(606), L = [], puff = (x, y, z, n, size, k, rise, drift = 1) => { for (let i = 0; i < n; i++) L.push([x, y, z, size * r.range(0.75, 1.3), k * r.range(0.6, 1), rise * r.range(0.8, 1.25), i / n + r() * 0.1, drift * r.range(0.6, 1.4)]); };
  for (const [x, z, k] of VENTS) puff(x, height(x, z) + 0.1, z, 8, 1.2 + 0.8 * k, 0.6 * k, 4 + 2.4 * k);
  POOLS.forEach((p, i) => { const n = Math.round(i ? 3 + p.R * 0.7 : 9); for (let j = 0; j < n; j++) { const [x, z] = poolPoint(p, r() * 6.283, Math.sqrt(r()) * (i ? 0.85 : 0.95)); if (!i && x > -4 && z > 6) continue; puff(x, p.y, z, 3, i ? 1.7 : 2.2, i ? 0.3 : 0.2, 2.2); } });
  MUD.forEach((p) => puff(p.x, p.y, p.z, 6, 1.1, 0.5, 2.6));
  TERRACES.forEach((t) => { for (let j = 0; j < t.n * 1.6; j++) { const u = r() * t.n * t.run, v = r.range(-0.8, 0.8) * t.w, x = t.x + t.dx * u - t.dz * v, z = t.z + t.dz * u + t.dx * v; puff(x, t.y + (u / t.run) * t.h + 0.4, z, 3, 1.7, 0.3, 2.6); } puff(t.x + t.dx * t.n * t.run, t.y + t.n * t.h + 0.6, t.z + t.dz * t.n * t.run, 7, 2.4, 0.42, 5); });
  for (let i = 0; i < 13; i++) { const a = i * 2.4, x = (i % 2 ? 1 : -1) * r.range(34, 72), z = r.range(-118, 20); puff(x, height(x, z), z, 5, 3.4 + (Math.cos(a) + 1), 0.55, 11); } // 고원의 먼 분기공
  const m = cards(world, L, uni, `attribute vec4 aA,aB;uniform float uTime;varying vec2 u;varying vec3 w;varying float vK,vS,vT;void main(){u=position.xy;float t=fract(uTime*(.055+.03*fract(aB.z*7.7))+aB.z);vT=t;vS=fract(aB.z*13.7+aA.x*.37)*40.;float s=aA.w*mix(.35,1.75,pow(t,.7));vec3 c=aA.xyz;c.y+=s*.42+aB.y*pow(t,.85);float wd=t*t*aB.w;c.x+=wd*2.6+sin(uTime*.21+vS)*.35*t;c.z+=wd*.9+cos(uTime*.17+vS*1.3)*.3*t;
 vK=aB.x*smoothstep(0.,.16,t)*pow(1.-t,1.15);vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),q=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);w=c+(R*u.x+q*u.y*1.15)*s;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  `varying vec2 u;varying vec3 w;varying float vK,vS,vT;${SKY}${LIT}void main(){float r2=dot(u,u);if(r2>1.)discard;vec2 q=u*.15+vS+vec2(0.,-uTime*.010);vec4 a=texture2D(uN,q),b=texture2D(uN,q*2.3+a.rg*.12+vec2(0.,-uTime*.013));float e=1.-sqrt(r2);float den=e*1.5+(a.r-.5)*1.7+(b.g-.5)*.9-.30;float al=smoothstep(0.,.95,den)*smoothstep(0.,.28,e)*vK;vec3 v=w-cameraPosition;float d=length(v);v/=d;al*=smoothstep(.8,4.5,d)*smoothstep(-.05,1.15,w.y-landH(w.xz));if(al<.004)discard;
 vec4 g=texture2D(uG,q)-.5;vec3 X=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vec3 N=normalize(X*(u.x-g.x*2.)+Y*(u.y-g.y*2.)-v*.6);gl_FragColor=vec4(haze(steamLight(v,N,al),w),min(al,.72));}`, 8); hide.push(m);
}

/** 80초쯤마다 솟는 간헐천. 물기둥과 떨어지는 방울은 GPU 에서, 세기만 매 프레임 넘긴다 */
export function buildGeyser(world, uni, hide) {
  const r = rng(71), u = { ...uni, uE: { value: new THREE.Vector2(0, 0) } }, y = height(GEYSER.x, GEYSER.z) + 0.05, L = Array.from({ length: 330 }, (_, i) => [r(), r(), r(), r(), i / 330, i % 3 === 0 ? 1 : 0, 0, 0]);
  const m = cards(world, L, u, `attribute vec4 aA,aB;uniform float uTime;uniform vec2 uE;varying vec2 u;varying vec3 w;varying float vK,vS,vM;void main(){u=position.xy;vM=aB.y;vS=aA.w*40.;float e=uE.x,sp=mix(11.5,15.5,aA.x)*sqrt(max(e,.001)),T=2.*sp/9.8*mix(1.,1.5,vM),t=fract(uTime/max(T,.5)*.8+aB.x*7.)*T;float a=aA.y*6.283,sd=mix(.10,.95,aA.z*aA.z);vec3 c=vec3(${GEYSER.x.toFixed(1)},${y.toFixed(2)},${GEYSER.z.toFixed(1)});
 float k=t/T;c.y+=vM>.5?sp*.62*T*(1.-exp(-2.4*k))*.42:sp*t-4.9*t*t;c.x+=cos(a)*sd*t*(vM>.5?.6:1.)+t*t*mix(.05,.45,vM);c.z+=sin(a)*sd*t+t*t*.06;float s=vM>.5?mix(.35,2.6,k):mix(.09,.30,k);vK=e*(vM>.5?.42*sin(3.14*min(1.,k*1.05)):.8*(1.-k)*(1.-k*.5))*step(.02,e);
 vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),q=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);float st=vM>.5?1.:mix(2.6,1.2,k);w=c+(R*u.x+q*u.y*st)*s;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  `varying vec2 u;varying vec3 w;varying float vK,vS,vM;${SKY}${LIT}void main(){float r2=dot(u,u);if(r2>1.||vK<.003)discard;vec2 q=u*mix(.30,.15,vM)+vS;float n=texture2D(uN,q).r,n2=texture2D(uN,q*3.1).b;float al=smoothstep(.0,.8,(1.-sqrt(r2))*1.7+(n-.5)*1.8+(n2-.5)*mix(1.6,.6,vM)-.35)*vK;vec3 v=w-cameraPosition;float d=length(v);v/=d;al*=smoothstep(.5,3.,d)*smoothstep(-.1,.25+vM*.6,w.y-landH(w.xz));if(al<.004)discard;gl_FragColor=vec4(haze(steamLight(v,vec3(0.,.6,0.),.2)*mix(1.12,1.,vM),w),al);}`, 9); hide.push(m);
  let t = 58; const at = V3(GEYSER.x, y, GEYSER.z), E = u.uE.value;
  world.onUpdate(({ dt, player, sound }) => { t += dt; if (t > 84) t = 0; const pre = t > 78 ? 0.05 * (0.5 + 0.5 * Math.sin(t * 7)) : 0, e = t < 15 ? clamp(t / 1.3) * clamp((15 - t) / 5) * (0.86 + 0.14 * Math.sin(t * 3.7)) : pre; E.x = e; m.visible = e > 0.01; if (t === 0 && at.distanceTo(player.pos) < 60) sound.burst(120, 1.6, 0.12, 0.6); });
  world.noise({ type: 'highpass', f: 900, q: 0.4, gain: (p) => 0.09 * E.x * clamp(1 - at.distanceTo(p) / 55) ** 2 }); world.noise({ type: 'lowpass', f: 240, q: 0.6, gain: (p) => 0.2 * E.x * clamp(1 - at.distanceTo(p) / 70) ** 2 });
}
