import * as THREE from 'three';
import { V3, clamp } from '../../lib/util.js';
import { SKY, patched } from './look.js';
import { MUD, NX, NZ, POOLS, XS, ZS, height, heights, poolPoint, poolQ } from './layout.js';

/** 온천 수면을 모두 한 메시로. aW = (깊이, 물가 비율, 온천 번호, 무지개 정도) */
function poolGeo() {
  const p = [], w = [], ix = []; POOLS.forEach((o, id) => {
    const n = Math.round(48 + o.R * 5), k = Math.round(9 + o.R * 0.9), s = p.length / 3; for (let j = 0; j <= k; j++) for (let i = 0; i < n; i++) { const q = 1.05 * (1 - (j / k) ** 1.35 * 0.999), [x, z] = poolPoint(o, (i / n) * 6.28318, q); p.push(x, o.y, z); w.push(o.y - height(x, z), q, id, o.tint ?? 0); }
    for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = s + j * n + i, b = s + j * n + ((i + 1) % n), c = a + n, d = b + n; ix.push(a, c, b, b, c, d); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 4)); g.setIndex(ix); return g;
}
const WV = 'attribute vec4 aW;varying vec4 vW;varying vec3 w;varying vec4 vR;uniform mat4 uRefM;void main(){vW=aW;w=position;vR=uRefM*vec4(w,1.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}';
/** 비친 산을 땅 높이표로 어림한다. 거울을 쓰지 않는 온천과 바다용 */
export const TRACE = `vec3 env(vec3 p,vec3 r){vec3 s=sky(r);float t=.8,h=0.;for(int i=0;i<11;i++){vec3 q=p+r*t;float d=landH(q.xz)-q.y;h=max(h,smoothstep(-.15,.45,d));t*=1.36;}vec3 g=mix(vec3(.05,.042,.04),vec3(.15,.095,.06),texture2D(uN,vec2(atan(r.x,r.z)*1.7,r.y*1.3)).r)*(gAmb*.9+gSunC*.1);return mix(s,g,h);}`;

export function buildPools(world, uni, hide) {
  Object.assign(uni, { uRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uRefK: { value: new THREE.Vector2(-1, 0) }, uPl: { value: new THREE.Vector4(0, 0, 0, 0) } });
  const m = world.own(new THREE.ShaderMaterial({ uniforms: uni, transparent: true, vertexShader: WV, fragmentShader: `varying vec4 vW;varying vec3 w;varying vec4 vR;uniform sampler2D uRef;uniform vec2 uRefK;uniform vec4 uPl;${SKY}${TRACE}
void main(){float dep=vW.x,q=vW.y;if(dep<-.02)discard;vec2 P=w.xz;float dist=distance(w,cameraPosition);
 vec2 g=(texture2D(uG,P*.10+vec2(uTime*.010,uTime*.006)).xy-.5)*.55+(texture2D(uG,P*.23-vec2(uTime*.017,-uTime*.012)).xy-.5)*.5;vec2 c0=floor(P*.42),cf=fract(P*.42)-.5;float h=hh(vec3(c0,3.)),tt=fract(uTime*(.16+.12*h)+h*7.);float rd=length(cf-(vec2(hh(vec3(c0,8.)),hh(vec3(c0,11.)))-.5)*.5);g+=normalize(cf+1e-4)*sin(rd*70.-tt*26.)*smoothstep(.1,.0,abs(rd-tt*.42))*(1.-tt)*step(.62,h)*.9*smoothstep(.25,.6,dep);
 float pd=distance(P,uPl.xy);g+=normalize(P-uPl.xy+1e-4)*sin(pd*11.-uTime*8.)*exp(-pd*1.3)*uPl.z*8.;
 vec3 N=normalize(vec3(-g.x*.075,1.,-g.y*.075)),V=normalize(w-cameraPosition),R=reflect(V,N);R.y=max(abs(R.y),.004);
 float n=texture2D(uN,P*.075+g*.02).r,n2=texture2D(uN,P*.31).g,z=dep+(n-.5)*.5*smoothstep(.05,.5,dep);
 vec3 c=mix(vec3(.43,.56,.51),vec3(.15,.42,.395),smoothstep(.02,.34,z));c=mix(c,vec3(.050,.275,.285),smoothstep(.28,1.0,z));c=mix(c,vec3(.022,.175,.205),smoothstep(1.,2.5,z));c*=.86+.3*n; // 우윳빛 청록
 float r=q+(n-.5)*.17+(n2-.5)*.07;vec3 k=mix(vec3(.010,.075,.20),vec3(.025,.23,.33),smoothstep(.10,.42,r));k=mix(k,vec3(.06,.30,.18),smoothstep(.44,.58,r));k=mix(k,vec3(.40,.36,.055),smoothstep(.57,.69,r));k=mix(k,vec3(.42,.17,.03),smoothstep(.69,.82,r));k=mix(k,vec3(.24,.065,.03),smoothstep(.84,.98,r));c=mix(c,k,vW.w);
 vec3 lit=c*(gAmb*1.12+gSunC*(max(gSD.y,0.)*.8+.10));float fr=.14+.86*pow(1.-max(dot(-V,N),0.),2.8);
 vec3 e=env(w,R);if(abs(vW.z-uRefK.x)<.5&&uRefK.y>0.){vec2 uv=vR.xy/vR.w-g*vec2(.010,.022);vec2 b=smoothstep(vec2(0.),vec2(.03),uv)*smoothstep(vec2(0.),vec2(.03),1.-uv);e=mix(e,min(texture2D(uRef,uv).rgb,vec3(9.)),uRefK.y*b.x*b.y);}
 float body=max(1.-exp(-max(dep,0.)*mix(8.5,3.6,vW.w)),.0),line=smoothstep(.05,.0,dep+(n2-.5)*.04)*.35;body=max(body,line);lit=mix(lit,vec3(.55)*(gAmb+gSunC*.1),line);
 float a=1.-(1.-body)*(1.-fr);vec3 o=(lit*body*(1.-fr)+e*fr)/max(a,.001);gl_FragColor=vec4(haze(o,w),a);}` }));
  const mesh = new THREE.Mesh(poolGeo(), m); mesh.renderOrder = 2; mesh.frustumCulled = false; world.scene.add(mesh); hide.push(mesh); mirror(world, uni, hide);
}

/** 가장 가까이 보이는 온천 하나만 진짜로 비춘다. 비친 자리는 세상 좌표로 찾으므로 돌아서도 미끄러지지 않는다 */
function mirror(world, uni, hide) {
  const WIDE = 1.14, rt = world.own(new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType })), cam = new THREE.PerspectiveCamera(), up = V3(), look = V3(), eye = V3(), pl = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), size = new THREE.Vector2(), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), ball = new THREE.Sphere(); let id = -1, fade = 0, last = 0; uni.uRef.value = rt.texture;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)); const probe = new THREE.Mesh(g, world.own(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))); probe.frustumCulled = false; probe.renderOrder = -100; world.scene.add(probe); hide.push(probe);
  /** 캐릭터가 이 온천에 비치는지: 발·허리·머리에서 눈까지 튕기는 자리가 물 위인지 본다 */
  const shown = (p, at) => { for (let h = 0; h < 2; h += 0.22) { const a = Math.max(0, at.y - p.y) + h, k = a / (a + eye.y - p.y); if (poolQ(p, at.x + (eye.x - at.x) * k, at.z + (eye.z - at.z) * k) < 1 + 0.5 / p.rz) return true; } return false; };
  probe.onBeforeRender = (gl, scene, camera) => {
    eye.setFromMatrixPosition(camera.matrixWorld); fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); let best = -1, bd = 26;
    POOLS.forEach((p, i) => { if (eye.y < p.y + 0.05) return; const d = Math.max(0, Math.hypot(eye.x - p.x, eye.z - p.z) - p.R) + (eye.y - p.y) * 0.35 - (i === id ? 1.5 : 0) - Math.min(p.R, 10) * 0.5; if (d < bd && fr.intersectsSphere(ball.set(V3(p.x, p.y, p.z), p.R))) { bd = d; best = i; } });
    const now = uni.uTime.value, dt = clamp(now - last, 0, 0.1); last = now; if (best !== id && fade > 0 && id >= 0 && dt > 0) fade = Math.max(0, fade - dt * 4); else { if (best !== id) fade = 0; id = best; fade = Math.min(1, fade + (dt || 1) * 3); } uni.uRefK.value.set(id, id < 0 ? 0 : fade * (1 - clamp((bd - 18) / 8))); if (id < 0) return; const y = POOLS[id].y;
    gl.getDrawingBufferSize(size).multiplyScalar(0.5).floor(); if (rt.width !== size.x || rt.height !== size.y) rt.setSize(Math.max(2, size.x), Math.max(2, size.y));
    look.set(0, 0, -1).transformDirection(camera.matrixWorld); up.set(0, 1, 0).transformDirection(camera.matrixWorld); cam.position.set(eye.x, 2 * y - eye.y, eye.z); look.y *= -1; cam.up.set(-up.x, up.y, -up.z); cam.lookAt(look.add(cam.position)); cam.near = camera.near; cam.far = camera.far; cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrix.elements[0] /= WIDE; cam.projectionMatrix.elements[5] /= WIDE; // 조금 넓게 찍어 물결로 흔들린 자리가 끝을 벗어나지 않게 한다
    uni.uRefM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    pl.setFromNormalAndCoplanarPoint(V3(0, 1, 0), V3(0, y - 0.02, 0)).applyMatrix4(cam.matrixWorldInverse); clip.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const E = cam.projectionMatrix.elements; q.set((Math.sign(clip.x) + E[8]) / E[0], (Math.sign(clip.y) + E[9]) / E[5], -1, (1 + E[10]) / E[14]); clip.multiplyScalar(2 / clip.dot(q)); E[2] = clip.x; E[6] = clip.y; E[10] = clip.z + 1; E[14] = clip.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); // 수면 아래를 잘라 내는 비스듬한 근평면
    const old = gl.getRenderTarget(), need = gl.shadowMap.needsUpdate, auto = scene.matrixWorldAutoUpdate, seen = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; }); hide.low.forEach((q) => { q[0].geometry = q[2]; }); const me = hide.me, seenMe = me?.visible; if (me && !shown(POOLS[id], me.position)) me.visible = false; gl.shadowMap.needsUpdate = false; scene.matrixWorldAutoUpdate = false; gl.setRenderTarget(rt); gl.state.buffers.depth.setMask(true); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(old); hide.forEach((o, i) => { o.visible = seen[i]; }); hide.low.forEach((q) => { q[0].geometry = q[1]; }); if (me) me.visible = seenMe; gl.shadowMap.needsUpdate = need; scene.matrixWorldAutoUpdate = auto;
  };
}

/** 철이 녹아 푸르스름한 초록 바다. 땅과 같은 격자를 써서 물가가 정확히 맞는다 */
export function buildSea(world, uni, hide) {
  const H = heights(), map = new Int32Array(NX * NZ).fill(-1), p = [], w = [], ix = [], id = (k) => { if (map[k] < 0) { map[k] = p.length / 3; const x = XS[k % NX], z = ZS[(k / NX) | 0]; p.push(x, 0, z); w.push(-H[k], 0, 0, 0); } return map[k]; };
  for (let j = 0; j < NZ - 1; j++) { if (ZS[j] > 260) break; for (let i = 0; i < NX - 1; i++) { const k = j * NX + i; if (ZS[j] > -100 && Math.abs(XS[i]) < 200) continue; if (Math.min(H[k], H[k + 1], H[k + NX], H[k + NX + 1]) > 0.3) continue; const a = id(k), b = id(k + 1), c = id(k + NX), d = id(k + NX + 1); ix.push(a, c, b, b, c, d); } }
  const z0 = ZS[0], o = p.length / 3; for (const [x, z] of [[-1500, -1500], [1500, -1500], [-1500, z0], [1500, z0]]) { p.push(x, 0, z); w.push(14, 0, 0, 0); } ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); for (const s of [-1, 1]) { const q = p.length / 3, a = s * 1500, b = s < 0 ? XS[0] : XS[NX - 1]; for (const [x, z] of [[a, z0], [b, z0], [a, 200], [b, 200]]) { p.push(x, 0, z); w.push(14, 0, 0, 0); } if (s < 0) ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); else ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 4)); g.setIndex(ix);
  const m = new THREE.Mesh(g, world.own(new THREE.ShaderMaterial({ uniforms: uni, transparent: true, side: THREE.DoubleSide, vertexShader: 'attribute vec4 aW;uniform float uTime;varying float vD;varying vec3 w;void main(){vD=aW.x;w=position;float k=smoothstep(3.,.0,vD);w.y+=k*(.045*sin(uTime*.75+w.x*.11+w.z*.35)+.03*sin(uTime*1.13+w.x*.23));gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `varying float vD;varying vec3 w;${SKY}
void main(){vec2 P=w.xz;float d=distance(w,cameraPosition),dep=vD+w.y,cl=exp(-d*.012);vec2 g=(texture2D(uG,P*.021+vec2(uTime*.006,uTime*.011)).xy-.5)*1.25+(texture2D(uG,P*.085+vec2(-uTime*.012,uTime*.021)).xy-.5)*1.0*(.25+.75*cl)+(texture2D(uG,P*.33+vec2(uTime*.03,uTime*.045)).xy-.5)*.7*cl;
 float calm=smoothstep(.1,2.4,vD);vec3 V=(w-cameraPosition)/d,N=normalize(vec3(-g.x,2.6/mix(.45,1.,calm)+d*.008,-g.y));vec3 R=reflect(V,N);R.y=max(abs(R.y),.01);
 float n=texture2D(uN,P*.028).r,n2=texture2D(uN,P*.17+vec2(uTime*.01,0.)).g,n3=texture2D(uN,P*.9+vec2(0.,uTime*.03)).a;vec3 c=mix(vec3(.135,.19,.115),vec3(.040,.150,.125),smoothstep(.1,1.6,dep));c=mix(c,vec3(.022,.135,.122),smoothstep(1.,9.,dep));c*=.85+.3*n;
 float ph=dep*5.5+uTime*.42+n*5.;float fo=smoothstep(.80,1.,sin(ph)*.5+.5)*smoothstep(1.1,.15,dep)*smoothstep(.40,.62,n2+(n3-.5)*.5)+smoothstep(.16,.0,dep+(n2-.5)*.16)*smoothstep(.3,.6,n3+.15);float br=smoothstep(.90,.985,sin(dep*1.45+uTime*.33+texture2D(uN,P*vec2(.012,.004)).r*7.))*smoothstep(5.2,2.6,dep)*smoothstep(1.0,2.0,dep)*smoothstep(.42,.62,n2+(n3-.5)*.3);fo=clamp(fo*.75+br*.85,0.,1.)*exp(-d*.0035);
 vec3 lit=c*(gAmb+gSunC*(gSD.y*.8+.12));float fr=.025+.975*pow(1.-max(dot(-V,N),0.),4.4);fr*=1.-.76*smoothstep(30.,330.,d);vec3 e=sky(R);float gl=pow(max(dot(R,gSD),0.),160.);e*=1.4/max(1.4,max(e.r,max(e.g,e.b)));e=e+gGlow*gl*.4*(1.-gK.z*.6);
 float a=1.-exp(-max(dep,0.)*1.5);lit=mix(lit,vec3(.50,.50,.47)*(gAmb+gSunC*.14),fo);a=max(a,fo);float A=1.-(1.-a)*(1.-fr);vec3 o=(lit*a*(1.-fr)+e*fr*(1.-fo))/max(A,.001);vec3 h=mix(o,haze(o,w),.62);h=mix(h,air(V),smoothstep(700.,1450.,d));gl_FragColor=vec4(h,A);}` }))); m.renderOrder = 1; m.frustumCulled = false; world.scene.add(m); hide.push(m);
}

/** 끓는 진흙. 거품이 부풀다 터진다 */
export function buildMud(world, uni) {
  const p = [], w = [], ix = []; MUD.forEach((o, id) => { const n = 72, k = 26, s = p.length / 3; for (let j = 0; j <= k; j++) for (let i = 0; i < n; i++) { const q = 1.06 * (1 - (j / k) * 0.999), [x, z] = poolPoint(o, (i / n) * 6.28318, q); p.push(x, o.y - 0.02, z); w.push(id, q); } for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = s + j * n + i, b = s + j * n + ((i + 1) % n); ix.push(a, a + n, b, b, a + n, b + n); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(w, 2)); g.setIndex(ix);
  const F = `float bub(vec2 P){float h=0.;for(int k=0;k<2;k++){vec2 s=P*(k==0?1.15:2.1)+float(k)*7.3,c=floor(s),f=fract(s)-.5;float a=fract(sin(dot(c,vec2(12.98,78.23)))*4375.8),t=fract(uTime*(.22+.3*a)+a*9.);vec2 o=(vec2(a,fract(a*37.))-.5)*.34;float d=length(f-o),R=.30*smoothstep(0.,.75,t);float dome=sqrt(max(0.,R*R-d*d))*step(t,.8),ring=smoothstep(.05,.0,abs(d-R-(t-.8)*1.1))*.07*step(.8,t)*(1.-(t-.8)*5.);h+=(dome*.75+ring)*(k==0?1.:.5);}return h;}`;
  const m = new THREE.Mesh(g, patched(world, uni, 'mud', { roughness: 0.32 }, { vcommon: `attribute vec2 aM;varying float vQ;uniform float uTime;${F}`, vert: 'vQ=aM.y;transformed.y+=bub(position.xz)*smoothstep(1.,.86,vQ)*.62;', common: `varying float vQ;vec3 gN;${F}`, body: '{float e=.03,b=bub(vWP.xz)*.62;vec2 gr=vec2(bub(vWP.xz+vec2(e,0.))*.62-b,bub(vWP.xz+vec2(0.,e))*.62-b)/e;vec4 n=texture2D(uN,vWP.xz*.21);vec2 s=(texture2D(uG,vWP.xz*.4+uTime*.004).xy-.5)*.5;vec3 wn=normalize(vec3(-gr.x-s.x,1.,-gr.y-s.y));diffuseColor.rgb=mix(vec3(.17,.145,.125),vec3(.31,.265,.225),n.r*.7+b*.8)*mix(1.,.72,smoothstep(.8,1.,vQ));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);roughnessFactor=.34+n.g*.2;gN=wn;}', out: 'vec3 V=normalize(vWP-cameraPosition),R=reflect(V,gN);R.y=abs(R.y);outgoingLight+=min(sky(normalize(R)),vec3(1.))*(.04+.55*pow(1.-max(dot(-V,gN),0.),4.));' })); m.receiveShadow = true; world.scene.add(m);
}
