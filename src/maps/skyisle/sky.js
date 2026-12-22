import * as THREE from 'three';
import { NOISE, U } from '../../lib/materials.js';
import { V3, lerp } from '../../lib/util.js';
import { SEA } from './layout.js';
import cloudsA from './clouds-a.webp?url';
import cloudsB from './clouds-b.webp?url';
import seaUrl from './sea.webp?url';

const C = (h) => new THREE.Color(h);
/** 시간대마다 고른 물감. lit·mid·shade 는 구름의 볕·중간·그늘, seaL·seaS 는 구름바다, haze 는 지평선, edge 는 해를 등진 가장자리 */
const MOOD = {
  day: { hi: C(0x1a5cc4), mid: C(0x4a96e2), haze: C(0xc4e2f4), lit: C(0xf4ede0), half: C(0xc6d6ee), shade: C(0x8ea9d6), seaL: C(0xe9ecee), seaS: C(0x93b0dc), edge: C(0xfff6e2), glow: C(0xfff0cc), gk: 0.35, star: 0, k: 0.9 },
  dusk: { hi: C(0x3d4f9c), mid: C(0xb47fa6), haze: C(0xffb27c), lit: C(0xffae78), half: C(0xe08a92), shade: C(0x7a6aa8), seaL: C(0xffb588), seaS: C(0x8a74ae), edge: C(0xffd49a), glow: C(0xff9a50), gk: 0.9, star: 0.12, k: 0.86 },
  night: { hi: C(0x0a1440), mid: C(0x1c3274), haze: C(0x43609e), lit: C(0x7d9ad6), half: C(0x4662a4), shade: C(0x26386f), seaL: C(0x6884c4), seaS: C(0x24376e), edge: C(0xb8ccff), glow: C(0x6f8fdc), gk: 0.35, star: 1, k: 0.8 },
};
const cur = { hi: C(0), mid: C(0), haze: C(0), lit: C(0), half: C(0), shade: C(0), seaL: C(0), seaS: C(0), edge: C(0), glow: C(0), gk: { value: 0 }, star: { value: 0 }, k: { value: 1 } };
export const uMood = {}; for (const k in cur) uMood[`m_${k}`] = cur[k].isColor ? { value: cur[k] } : cur[k];
export const MOODS = 'uniform vec3 m_hi,m_mid,m_haze,m_lit,m_half,m_shade,m_seaL,m_seaS,m_edge,m_glow,uSunDir;uniform float m_gk,m_star,m_k,uTime;';
const load = (url) => new Promise((ok, no) => new THREE.TextureLoader().load(url, ok, undefined, no));
/** 그림을 먼저 받아 두어 다른 것을 짓는 동안 내려오게 한다 */
export const fetchSky = () => Promise.all([load(cloudsA), load(cloudsB), load(seaUrl)]);

// 그림 속 구름 자리 [u, v, 폭, 높이(텍스처 비율)], 가로세로비
const CELL = { hero: [0, 0, 0.5, 1, 1], tower: [0.5, 0.5, 0.25, 0.5, 1], heap: [0.75, 0.5, 0.25, 0.5, 1], bank: [0.5, 0, 0.5, 0.5, 2] };
// 큰 구름의 자리: 방위(도, 0 북 90 동), 거리, 종류, 높이(m), 밑면 높이, 뒤집기
const BIG = [
  [-52, 1000, 'hero', 720, -95, 0], [-14, 1220, 'bank', 420, -80, 1], [18, 1120, 'hero', 560, -100, 1], [46, 980, 'heap', 330, -90, 0], [74, 1150, 'bank', 470, -90, 0], [106, 1050, 'tower', 640, -100, 1], [136, 1220, 'bank', 400, -80, 1], [163, 1080, 'hero', 620, -100, 0], [196, 1180, 'heap', 420, -90, 1], [222, 1040, 'tower', 600, -95, 0], [246, 1250, 'bank', 430, -80, 0], [272, 1120, 'hero', 660, -110, 1], [-30, 1320, 'tower', 700, -90, 1], [90, 1320, 'heap', 520, -80, 1], [-74, 1200, 'bank', 380, -80, 1],
  // 앞쪽의 작은 뭉치
  [-36, 640, 'heap', 120, -92, 0], [8, 700, 'bank', 95, -88, 0], [58, 620, 'bank', 85, -90, 1], [92, 720, 'heap', 130, -92, 0], [128, 640, 'bank', 90, -90, 0], [170, 660, 'heap', 125, -92, 1], [208, 700, 'bank', 100, -90, 1], [250, 640, 'heap', 110, -92, 0], [285, 690, 'bank', 100, -88, 0],
  // 하늘에 떠가는 구름
  [-65, 820, 'bank', 95, 260, 1], [20, 900, 'heap', 80, 330, 0], [118, 860, 'bank', 85, 290, 0], [190, 880, 'bank', 90, 320, 1], [255, 800, 'heap', 75, 300, 1], [-20, 760, 'bank', 60, 210, 0], [62, 780, 'heap', 60, 235, 1], [152, 800, 'bank', 62, 220, 0],
];

export function buildSky(world, tex) {
  const [A, B, S] = tex; for (const t of [A, B]) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.premultiplyAlpha = false; } S.flipY = false; S.wrapS = S.wrapT = THREE.RepeatWrapping; S.anisotropy = 8; tex.forEach((t) => { t.needsUpdate = true; world.own(t); });
  const own = (m) => world.own(m), u = { ...uMood, uSunDir: U.uSunDir, uTime: U.uTime };
  // ── 하늘
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), own(new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 d;${MOODS}${NOISE}
void main(){vec3 r=normalize(d);float y=max(r.y,0.);vec3 c=mix(m_haze,m_mid,smoothstep(0.,.24,y));c=mix(c,m_hi,smoothstep(.1,.78,y));float s=max(dot(r,uSunDir),0.);
 c=mix(c,m_glow,min(1.,m_gk*(pow(s,5.)*.45+pow(s,40.)*.5)*(1.-.6*y)));
 // 붓으로 길게 그은 새털구름
 vec2 q=r.xz/(y+.22);float n=fbm2(vec2(q.x*.8+q.y*.35,q.y*3.2-q.x*.9)+uTime*.0016);float w=smoothstep(.52,.86,n)*smoothstep(.12,.4,y)*(1.-smoothstep(.55,.95,y));c=mix(c,mix(m_half,m_lit,.6),w*.42*(1.-m_star*.7));
 if(m_star>.02){vec3 ax=normalize(vec3(.55,.42,-.72));float b=dot(r,ax),along=atan(dot(r,normalize(cross(ax,vec3(0.,1.,0.)))),dot(r,normalize(cross(ax,cross(ax,vec3(0.,1.,0.))))));float f=fbm2(vec2(along*5.,b*9.)+3.),f2=fbm2(vec2(along*13.,b*24.)+9.);float band=exp(-pow(b*3.2+(f-.5)*.55,2.)*2.4);float dust=smoothstep(.45,.75,f2)*exp(-pow(b*8.+(f-.5)*1.6,2.));
  vec3 mw=mix(vec3(.10,.15,.36),vec3(.42,.36,.5),band*f)*band*(.35+.9*f)*(1.-.75*dust);float up=smoothstep(.02,.3,y)*m_star;c+=mw*up*.8;
  for(int i=0;i<2;i++){vec3 p=r*(i==0?170.:330.);vec3 c0=floor(p);float h=h13(c0+float(i)*7.);float th=(i==0?.9965:.992)-band*.012;float st=step(th,h)*smoothstep(.42,.05,length(fract(p)-.5));c+=st*up*(i==0?1.3:.55)*(.65+.35*sin(uTime*1.7+h*900.))*mix(vec3(.75,.85,1.2),vec3(1.2,1.,.8),h13(c0+3.));}
  float m=smoothstep(.99958,.99966,s);vec3 a=normalize(cross(uSunDir,vec3(0,1,0))),e=cross(a,uSunDir);vec2 mp=vec2(dot(r,a),dot(r,e))*42.;c+=vec3(.25,.33,.6)*(pow(s,500.)*.7+pow(s,60.)*.22)*m_star;c=mix(c,vec3(1.,1.02,.94)*(.78+.3*n2(mp*2.6+5.)),m*m_star);}
 else{float m=smoothstep(.99935,.9996,s);c=mix(c,m_glow*1.6,m);}
 c=mix(c,m_haze,smoothstep(.05,-.01,r.y));gl_FragColor=vec4(c,1.);}` }))); dome.frustumCulled = false; dome.renderOrder = -9; world.scene.add(dome);
  // ── 구름바다: 가운데는 촘촘하고 멀수록 성긴 원판
  const NR = 96, NA = 200, pos = [], idx = []; for (let j = 0; j <= NR; j++) { const r = 1430 * Math.pow(j / NR, 1.9) + j * 0.6; for (let i = 0; i < NA; i++) { const a = (i / NA) * 6.28318; pos.push(Math.cos(a) * r, SEA, Math.sin(a) * r); } } for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * NA + i, b = j * NA + ((i + 1) % NA), c = a + NA, d = b + NA; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const SEAG = `uniform sampler2D uSea;const float T1=1./560.,T2=1./170.;vec3 deck(vec2 p){vec2 w=uTime*vec2(.9,.35);vec3 a=texture2D(uSea,(p+w)*T1).rgb,b=texture2D(uSea,(p+w*1.6)*T2+.37).rgb;return vec3((a.xy-.5)*1.5+(b.xy-.5)*.8,a.z*.75+b.z*.25);}`;
  const seaMesh = new THREE.Mesh(g, own(new THREE.ShaderMaterial({ uniforms: { ...u, uSea: { value: S } }, vertexShader: `varying vec3 vP;varying float vH;${MOODS}${SEAG}void main(){vec3 p=position;float d=length(p.xz);vec3 k=deck(p.xz);vH=k.z;p.y+=(k.z-.55)*46.*(1.-smoothstep(500.,1250.,d)*.6);vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 vP;varying float vH;${MOODS}${SEAG}void main(){vec3 k=deck(vP.xz);float d=distance(vP,cameraPosition);vec3 f=texture2D(uSea,(vP.xz+uTime*vec2(1.9,.8))/64.+.61).rgb*(1.-smoothstep(120.,420.,d))+vec3(.5)*smoothstep(120.,420.,d);vec3 n=normalize(vec3(k.xy+(f.xy-.5)*.9,.62));n=n.xzy;float l=dot(n,uSunDir),big=texture2D(uSea,(vP.xz+uTime*vec2(.9,.35))*T1*.37+.2).z,h=l*.75+(k.z-.5)*.95+(big-.5)*.8+(f.z-.5)*.35-.06;vec3 c=mix(m_seaS*(.80+.3*k.z),mix(m_seaS,m_seaL,.55),smoothstep(.14,.52,h));c=mix(c,m_seaL,smoothstep(.5,1.02,h));float t=smoothstep(.2,.8,h);c=mix(c,m_edge,pow(max(dot(normalize(vP-cameraPosition),uSunDir),0.),6.)*.4*t);c=mix(c,m_haze,smoothstep(180.,1080.,d));gl_FragColor=vec4(c*m_k,1.);}` }))); seaMesh.frustumCulled = false; seaMesh.renderOrder = 1; world.scene.add(seaMesh);
  // ── 뭉게구름
  const list = BIG.map(([deg, dist, kind, h, y, flip]) => { const a = (deg * Math.PI) / 180; return { x: Math.sin(a) * dist, z: -Math.cos(a) * dist, y, h, w: h * CELL[kind][4], cell: CELL[kind], flip, dist, drift: y > 0 ? 1.6 : 0.35 }; });
  const n = list.length, q = new THREE.PlaneGeometry(1, 1); q.translate(0, 0.5, 0); const ig = new THREE.InstancedBufferGeometry(); ig.index = q.index; ig.setAttribute('position', q.attributes.position); ig.setAttribute('uv', q.attributes.uv); ig.instanceCount = n;
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), aS = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), aC = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); ig.setAttribute('aP', aP); ig.setAttribute('aS', aS); ig.setAttribute('aC', aC);
  const puffs = new THREE.Mesh(ig, own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...u, tA: { value: A }, tB: { value: B } }, vertexShader: `attribute vec4 aP,aS,aC;varying vec2 vUv;varying float vD,vY,vB,vF;varying vec4 vL;${MOODS}
void main(){vec3 c=aP.xyz;vec2 d=normalize(cameraPosition.xz-c.xz);vec3 f=vec3(d.x,0.,d.y),r=vec3(d.y,0.,-d.x);vec2 u=uv;if(aS.z>.5)u.x=1.-u.x;vUv=aC.xy+u*aC.zw;vF=aS.z;vec3 p=c+r*position.x*aS.x+vec3(0.,position.y*aS.y,0.);
 float R=dot(uSunDir,r),F=dot(uSunDir,f),Y=max(uSunDir.y,0.);vL=vec4(max(R,0.)*max(R,0.),max(-R,0.)*max(-R,0.),Y*Y,max(F,0.)*max(F,0.));{float q=max(F,0.);q*=q*(1.-Y);vL+=vec4(mix(.16,.75,smoothstep(-.35,.35,R)),mix(.75,.16,smoothstep(-.35,.35,R)),.42,-.5)*q;}vB=max(-F,0.);vL.xyz+=vB*vB*vec3(.12,.12,.35);vL/=max(dot(vL,vec4(1.)),.2)+vB*vB*1.1;vD=length(cameraPosition-c);vY=p.y;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 vUv;varying float vD,vY,vB,vF;varying vec4 vL;uniform sampler2D tA,tB;${MOODS}
void main(){vec4 a=texture2D(tA,vUv);if(a.a<.004)discard;vec3 b=texture2D(tB,vUv).rgb;if(vF>.5)a.xy=a.yx;float L=dot(vec4(a.rgb,b.r),vL);
 vec3 c=mix(m_shade*(.78+.4*b.b),m_half,smoothstep(.16,.44,L));c=mix(c,m_lit,smoothstep(.36,.72,L));float e=(1.-smoothstep(0.,.42,b.g))*vB;c=mix(c,m_edge,e*.8);
 float haze=smoothstep(500.,1500.,vD)*.34,low=1.-smoothstep(-92.,70.+vD*.06,vY);c=mix(c,m_haze,min(1.,haze+low*.72));float al=a.a*smoothstep(-94.,-58.,vY);gl_FragColor=vec4(c*m_k,al);}` }))); puffs.frustumCulled = false; puffs.renderOrder = -4; world.scene.add(puffs);
  let sortT = 0; const q3 = V3();
  const blend = (k, id) => { const to = MOOD[id] ?? MOOD.day; for (const n in cur) if (cur[n].isColor) cur[n].lerp(to[n], k); else cur[n].value = lerp(cur[n].value, to[n], k); };
  world.onUpdate(({ dt, camera, timeOfDay, T }) => {
    const goal = world.def.lighting[timeOfDay]; blend(Math.abs(T.az - goal.az) < 0.01 ? 1 : 1 - Math.exp(-1.5 * dt), timeOfDay); // 시간대가 단번에 바뀌었으면 물감도 단번에 바꾼다
    for (const c of list) { const a = (c.drift * dt) / c.dist, s = Math.sin(a), k = Math.cos(a), x = c.x * k - c.z * s; c.z = c.x * s + c.z * k; c.x = x; }
    if ((sortT -= dt) <= 0) { sortT = 0.5; for (const c of list) c.d = q3.set(c.x, c.y, c.z).distanceToSquared(camera.position); list.sort((a, b) => b.d - a.d); list.forEach((c, i) => { aS.setXYZW(i, c.w, c.h, c.flip, 0); aC.setXYZW(i, ...c.cell.slice(0, 4)); }); aS.needsUpdate = aC.needsUpdate = true; }
    list.forEach((c, i) => aP.setXYZW(i, c.x, c.y, c.z, 0)); aP.needsUpdate = true;
  });
  return { mood: cur };
}
