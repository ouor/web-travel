import * as THREE from 'three';
import { NOISE, WPOS_V } from '../../lib/materials.js';
import { V3, alongPath, clamp, lerp, noise, ss } from '../../lib/util.js';
import { Mesher, TERRAIN_GLSL } from './gfx.js';
import { BOG, LAKE, POND, RIVER, TRIB, bogQ, height, lakeQ, pondQ, rapid, riverLip, riverW, riverY, tribW, tribY, waterDist } from './layout.js';

export const FALL = V3(50.4, 3.3, -46.4);
/** 물 재질. kind: lake 거울 같은 호수(실제 반사), flow 흐르는 물, still 고인 물 */
function waterMat(world, uni, kind) {
  const m = world.own(new THREE.MeshStandardMaterial({ roughness: 0.09, transparent: true, depthWrite: true })), flow = kind === 'flow', lake = kind === 'lake'; m.customProgramCacheKey = () => `canadaWater${kind}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec2 vS,vF;varying vec4 vR;uniform mat4 uRefM;').replace('#include <project_vertex>', `vS=uv;vF=color.xy;\n#include <project_vertex>${WPOS_V}\nvR=uRefM*vec4(vWP,1.);`).replace('#include <color_pars_vertex>', 'attribute vec3 color;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec2 vS,vF;varying vec4 vR;uniform sampler2D uRef;uniform float uTime,uRefOn,uRain;uniform vec3 uPl,uSkyHi,uSkyLo,uAmb;uniform vec4 uRip[3];vec3 gN;float gFoam,gBody;${NOISE}${TERRAIN_GLSL}
float hgt(vec2 p){${flow ? 'float f=.45+vF.x*1.7;vec2 q=vec2(p.x*1.5,p.y*.62-uTime*(.55+vF.x*.9));return (fbm2(q)*.9+n2(q*3.1+uTime*.4)*.35+n2(vec2(p.x*7.,p.y*3.-uTime*3.))*.12)*f;' : 'vec2 a=p*.55+vec2(uTime*.11,uTime*.05),b=p*1.7-vec2(uTime*.13,-uTime*.09);return (n2(a)*.6+n2(b)*.35+n2(p*4.3+uTime*.35)*.12)*(.35+.65*smoothstep(.4,.7,n2(p*.045+uTime*.012)));'}}`)
      .replace('#include <normal_fragment_maps>', `
{ vec2 P=vWP.xz; float dep=vWP.y-terrainH(P),dist=length(vViewPosition); if(max(abs(P.x),abs(P.y))>127.)dep=1.; if(dep<-.03)discard;
  vec2 q=${flow ? 'vS' : 'P'}; float e=.05+dist*.004,h0=hgt(q); vec2 gr=vec2(hgt(q+vec2(e,0.))-h0,hgt(q+vec2(0.,e))-h0)/e*${flow ? '.30' : lake ? '.045' : '.035'}/(1.+dist*${flow ? '.02' : '.035'});
  ${flow ? 'vec2 T=normalize(vec2(dFdx(vS.y),dFdy(vS.y))+1e-5);vec2 dx=dFdx(P),dy=dFdy(P);float dt=dx.x*dy.y-dx.y*dy.x;vec2 sx=dFdx(vS),sy=dFdy(vS);vec2 gu=vec2(sx.x*dy.y-sy.x*dx.y,sy.x*dx.x-sx.x*dy.x)/dt,gv=vec2(sx.y*dy.y-sy.y*dx.y,sy.y*dx.x-sx.y*dy.x)/dt;gr=gu*gr.x+gv*gr.y;' : ''}
  for(int i=0;i<3;i++){float d=distance(P,uRip[i].xy);if(uRip[i].z>0.&&d<uRip[i].w){vec2 n=(P-uRip[i].xy)/max(d,.05);gr+=n*sin(d*9.-uTime*7.)*uRip[i].z*exp(-d*1.1)*smoothstep(.1,.4,d);}}
  gN=normalize(vec3(-gr.x,1.,-gr.y)); float edge=fbm2(P*2.3+vec2(uTime*.12,0.));
  ${flow ? `float st=fbm2(vec2(vS.x*2.2,vS.y*.8-uTime*1.3))*.55+n2(vec2(vS.x*5.5,vS.y*1.7-uTime*2.4))*.3+n2(vec2(vS.x*13.,vS.y*4.-uTime*4.))*.15;
  gFoam=smoothstep(.72-.34*vF.x,.90-.28*vF.x,st+vF.x*.10)*smoothstep(.0,.35,vF.x)+smoothstep(.16,.02,dep+(edge-.5)*.12)*(.35+.65*vF.x)*smoothstep(.35,.6,edge);
  float lace=abs(n2(P*2.1+vec2(0.,uTime*.2))-.5);gFoam+=vF.x*.0+smoothstep(.07,.0,lace)*smoothstep(.12,.45,vF.x)*.35;` : 'gFoam=smoothstep(.07,.0,dep+(edge-.5)*.06)*.25;'}
  gFoam=clamp(gFoam,0.,1.); gBody=(1.-exp(-max(dep,0.)*${flow ? '2.1' : kind === 'still' ? '3.6' : '1.5'}));
  vec3 body=mix(vec3(.085,.062,.022),${lake ? 'vec3(.012,.024,.026)' : 'vec3(.022,.021,.011)'},smoothstep(.1,1.2,dep)); diffuseColor.rgb=mix(body,vec3(.86,.89,.9),gFoam); gBody=max(gBody,gFoam); roughnessFactor=mix(${flow ? '.12' : '.07'},.9,gFoam); normal=normalize((viewMatrix*vec4(gN,0.)).xyz); }`)
      .replace('#include <opaque_fragment>', `{ vec3 V=normalize(vWP-cameraPosition),R=reflect(V,gN); R.y=abs(R.y); float fr=(.03+.97*pow(1.-max(dot(-V,gN),0.),5.))*(1.-gFoam);
  float tl=.16+.34*fbm2(vec2(atan(R.x,R.z)*5.,3.)); float az=atan(R.x,R.z),tn=n2(vec2(az*11.,R.y*9.)),tk=n2(vec2(az*34.,R.y*14.+3.)); vec3 wood=mix(mix(vec3(.05,.085,.045),vec3(.42,.13,.035),smoothstep(.35,.5,tn)),vec3(.46,.30,.07),smoothstep(.55,.7,tn))*(.35+.95*tk)*uAmb*.5; vec3 env=mix(wood,mix(uSkyLo,uSkyHi,clamp(R.y*1.3,0.,1.)),smoothstep(tl-.05,tl+.1,R.y));
  ${lake ? 'vec2 ruv=vR.xy/vR.w+gN.xz*vec2(.9,1.6);vec3 rf=texture2D(uRef,ruv).rgb;env=mix(env,rf,uRefOn);' : ''}
  float A=1.-(1.-gBody)*(1.-fr); vec3 c=(outgoingLight*gBody*(1.-fr)+env*fr)/max(A,.001); outgoingLight=c; diffuseColor.a=A${flow ? '*vF.y' : ''}; }\n#include <opaque_fragment>`);
  };
  return m;
}
/** 물길을 따라 놓인 띠. from~to 는 진행 거리 */
function ribbon(path, Y, Wd, F, from, to, fadeA, fadeB) {
  const pts = alongPath(path, 0.7), m = new Mesher(), use = []; pts.forEach((p, i) => { const s = i * 0.7; if (s >= from && s <= to) use.push([p, s]); }); const n = 12;
  m.rings(n, use.length - 1, (i, j) => { const [p, s] = use[j], o = ((i / n) * 2 - 1) * (Wd(s) + 1.1), x = p.x - p.dz * o, z = p.z + p.dx * o, k = F(s); return [x, Y(s) + (noise(x * 1.1, z * 1.1) - 0.5) * 0.16 * k, z]; }, { wrap: false, uv: (i, j) => [((i / n) * 2 - 1) * (Wd(use[j][1]) + 1.1), use[j][1]], col: (i, j) => { const s = use[j][1]; return [F(s), ss(0, fadeA, s - from) * ss(0, fadeB, to - s) || 0.001, 0]; } });
  for (let k = 0; k < m.n.length; k += 3) { m.n[k] = 0; m.n[k + 1] = 1; m.n[k + 2] = 0; } for (let k = 0; k < m.i.length; k += 3) { const [a, b, c] = [m.i[k], m.i[k + 1], m.i[k + 2]], P = m.p; if ((P[b * 3 + 2] - P[a * 3 + 2]) * (P[c * 3] - P[a * 3]) - (P[b * 3] - P[a * 3]) * (P[c * 3 + 2] - P[a * 3 + 2]) < 0) { m.i[k + 1] = c; m.i[k + 2] = b; } }
  return m.geometry();
}
/** 물가 모양에 맞춘 수면. Q 가 1.02 가 되는 곳까지만 덮어 낮은 이웃 땅 위로 물이 뜨지 않는다 */
function pool(o, Q, y, lim = 1.03) {
  const n = 120, k = 14, rad = Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.28318; let t = 0.5; while (t < 1.6 && Q(o.x + Math.cos(a) * o.rx * t, o.z + Math.sin(a) * o.rz * t) < lim) t += 0.01; return t; }), m = new Mesher();
  m.rings(n, k, (i, j) => { const a = (i / n) * 6.28318, t = rad[i % n] * (1 - (j / k) ** 1.5 * 0.999); return [o.x + Math.cos(a) * o.rx * t, y, o.z + Math.sin(a) * o.rz * t]; }, { col: () => [0, 1, 0] }); const g = m.geometry(); const N = g.attributes.normal; if (N.getY(k * n) < 0) { g.setIndex([...g.index.array].reverse()); for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0); } return g;
}

/** 수평면에 비친 장면을 반해상도로 그린다. 호수 메시가 화면에 있고 카메라가 호수 근처일 때만 돈다 */
function mirror(world, uni, mesh, y, hide) {
  const rt = world.own(new THREE.WebGLRenderTarget(960, 540, { type: THREE.HalfFloatType })), cam = new THREE.PerspectiveCamera(), up = V3(), look = V3(), pl = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), size = new THREE.Vector2(); uni.uRef.value = rt.texture; uni.uRefOn.value = 0; let busy = false;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    if (busy || !camera.isPerspectiveCamera || camera.position.y < y) return; const c = camera.position, near = lakeQ(c.x, c.z) < 1.6; uni.uRefOn.value = near ? 1 : 0; if (!near) return; busy = true;
    renderer.getDrawingBufferSize(size).multiplyScalar(0.5).floor(); if (rt.width !== size.x || rt.height !== size.y) rt.setSize(size.x, size.y);
    camera.getWorldDirection(look); up.set(0, 1, 0).applyQuaternion(camera.quaternion); cam.position.set(c.x, 2 * y - c.y, c.z); cam.up.set(up.x, -up.y, up.z).negate(); look.y *= -1; cam.up.set(-up.x, up.y, -up.z); cam.lookAt(look.add(cam.position)); cam.near = camera.near; cam.far = camera.far; cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix);
    uni.uRefM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    // 수면 아래를 잘라 내는 비스듬한 근평면
    pl.setFromNormalAndCoplanarPoint(V3(0, 1, 0), V3(0, y - 0.03, 0)).applyMatrix4(cam.matrixWorldInverse); clip.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const P = cam.projectionMatrix, e = P.elements; q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(q)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w; cam.projectionMatrixInverse.copy(P).invert();
    const old = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, need = renderer.shadowMap.needsUpdate, seen = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; }); const full = hide.swap.map(([m, low]) => { const g = m.geometry; m.geometry = low; return g; }); // 비친 모습은 성긴 나무로 충분하다
    renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(rt); renderer.state.buffers.depth.setMask(true); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(old); hide.forEach((o, i) => { o.visible = seen[i]; }); hide.swap.forEach(([m], i) => { m.geometry = full[i]; }); renderer.shadowMap.autoUpdate = auto; renderer.shadowMap.needsUpdate = need; busy = false;
  };
}

export function buildWater(world, uni, hide) {
  const { scene } = world; Object.assign(uni, { uRef: { value: null }, uRefOn: { value: 0 }, uRefM: { value: new THREE.Matrix4() } });
  const add = (g, mat, order = 1) => { const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = order; scene.add(m); hide.push(m); return m; }, lip = riverLip(), flow = waterMat(world, uni, 'flow'), still = waterMat(world, uni, 'still');
  const lake = add(pool(LAKE, lakeQ, LAKE.y, 1.06), waterMat(world, uni, 'lake')); mirror(world, uni, lake, LAKE.y, hide); add(pool(POND, pondQ, POND.y), still); add(pool(BOG, bogQ, BOG.y - 0.12, 1.0), still);
  const turb = (s) => clamp(rapid(s) + 0.9 * ss(12, 1, s - lip) * ss(0.4, 1.5, s - lip) + 0.35 * ss(-7, -1, s - lip) * (s < lip ? 1 : 0) + 0.1);
  add(ribbon(RIVER, riverY, riverW, turb, lip - 90, lip + 0.1, 1, 0.01), flow, 2); add(ribbon(RIVER, (s) => riverY(Math.max(s, lip + 1.4)) + 0.012, riverW, turb, lip + 0.9, lip + 96, 0.01, 5), flow, 2); add(ribbon(TRIB, tribY, tribW, (s) => 0.12 + 0.5 * ss(6, 1, s), 0.4, 34.5, 0.01, 3), flow, 1);
  world.waters.push((p) => waterDist(p.x, p.z)); world.noise({ type: 'lowpass', f: 1100, q: 0.4, gain: (p) => 0.2 * clamp(1 - Math.hypot(p.x - FALL.x, p.z - FALL.z) / 48) ** 2 }); world.noise({ type: 'bandpass', f: 520, q: 1.6, gain: (p, t) => 0.03 * clamp(1 - Math.max(0, lakeQ(p.x, p.z) - 1) * 4) * (0.5 + 0.5 * Math.sin(t * 0.9)) });
  falls(world, uni, hide);
  // 얕은 물은 바닥을 딛고, 깊은 물에서는 가슴께까지만 잠긴다
  const deep = (Q, y) => (x, z) => (Q(x, z) < 1 ? y - 0.62 : -1e9); world.floors.push(deep(lakeQ, LAKE.y), deep(pondQ, POND.y), (x, z) => (Math.hypot(x - FALL.x, z - FALL.z) < 8 && height(x, z) < 2.6 ? 2.62 : -1e9));
}

/** 두 단으로 부서지는 폭포와 물보라 */
function falls(world, uni, hide) {
  const lip = riverLip(), at = alongPath(RIVER, 0.1).slice(0), P = (s) => at[Math.min(at.length - 1, Math.round(s / 0.1))], prof = [[-1.2, 9.31], [-0.2, 9.26], [0.35, 8.95], [0.75, 7.9], [0.95, 6.75], [1.5, 6.4], [1.95, 5.6], [2.2, 4.5], [2.35, 3.1]];
  const m = world.own(new THREE.MeshStandardMaterial({ transparent: true, side: THREE.DoubleSide, roughness: 0.45, depthWrite: false })); m.customProgramCacheKey = () => 'canadaFalls';
  m.onBeforeCompile = (s) => { s.uniforms.uTime = uni.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vS;uniform float uTime;${NOISE}`).replace('#include <map_fragment>', `float w=vS.x+n2(vec2(vS.x*3.,vS.y*.7))*.35;float a1=n2(vec2(w*4.5,vS.y*.9-uTime*3.1)),a2=n2(vec2(w*12.,vS.y*2.1-uTime*5.2)),a3=n2(vec2(w*30.,vS.y*4.-uTime*8.));float f=a1*.5+a2*.33+a3*.17;
 float gap=n2(vec2(w*1.6+7.,2.5)),fall=smoothstep(.6,2.2,vS.y);float al=smoothstep(.30,.62,f+.12*fall)*mix(1.,smoothstep(.25,.45,gap),fall*.85);al*=smoothstep(0.,.08,vS.y/7.)*smoothstep(4.6,3.9,abs(vS.x));diffuseColor.rgb=mix(vec3(.07,.085,.08),vec3(.46,.48,.51),smoothstep(.32,.68,f+.15*fall));diffuseColor.a=al*.96;`); };
  for (const o of [0, 0.22]) { const g = new Mesher().rings(26, (prof.length - 1) * 4, (i, j) => { const q = j / 4, k = Math.min(prof.length - 2, Math.floor(q)), s = lerp(prof[k][0], prof[k + 1][0], q - k) + o * ss(0, 2, q), y = lerp(prof[k][1], prof[k + 1][1], q - k), u = (i / 26) * 2 - 1, p = P(lip + s), w = 4.4, bulge = (noise(u * 4 + o * 9, y * 0.6) - 0.5) * 0.7 * ss(0, 1.5, q); return [p.x - p.dz * u * w + p.dx * bulge, y, p.z + p.dx * u * w + p.dz * bulge]; }, { wrap: false, uv: (i, j) => [((i / 26) * 2 - 1) * 4.4, (j / 4) * 0.95] }).geometry(), me = new THREE.Mesh(g, m); me.renderOrder = 3; me.receiveShadow = true; world.scene.add(me); hide.push(me); }
}

/** 몽글몽글한 안개 카드. 땅에 파묻힌 부분과 카메라 앞은 옅어진다. list: [x, y, z, 크기, 세기, 상승속도, 흐름] */
export function mist(world, uni, list, amount) {
  const wl = [[LAKE, LAKE.y], [POND, POND.y], [BOG, BOG.y - 0.12]].map(([o, y]) => `if(length((p-vec2(${o.x.toFixed(1)},${o.z.toFixed(1)}))/vec2(${o.rx.toFixed(1)},${o.rz.toFixed(1)}))<1.06)h=max(h,${y.toFixed(2)});`).join(''); // 물 위의 안개는 수면을 바닥으로 삼는다
  const g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1), a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 4); g.index = pl.index; g.setAttribute('position', pl.attributes.position); list.forEach((l, i) => { a.set(l.slice(0, 4), i * 4); b.set([l[4], l[5] ?? 0, l[6] ?? 1, i * 0.618 % 1], i * 4); }); g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = list.length;
  const u = { ...uni, uK: amount }, m = world.own(new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `attribute vec4 aA,aB;uniform float uTime;varying vec2 vU;varying vec3 vW;varying float vK,vSd;void main(){vU=position.xy*2.;float t=aB.y>0.?fract(uTime*aB.y*.25+aB.w):0.;float s=aA.w*(aB.y>0.?.5+t:1.);vec3 c=aA.xyz;c.y+=t*aA.w*1.1;c.x+=aB.z*sin(uTime*.05+aB.w*40.)*3.+t*.8;c.z+=aB.z*cos(uTime*.04+aB.w*30.)*2.;vK=aB.x*(aB.y>0.?sin(t*3.1416):1.);vSd=aB.w*50.;vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=aB.y>0.?vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]):vec3(0.,1.,0.);vW=c+r*position.x*s+up*position.y*s*(aB.y>0.?1.:.34);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `varying vec2 vU;varying vec3 vW;varying float vK,vSd;uniform float uTime,uK;uniform vec3 uMist;${NOISE}${TERRAIN_GLSL}float ground(vec2 p){float h=terrainH(p);${wl}return h;}void main(){float r=length(vU);if(r>1.)discard;float n=fbm2(vU*1.7+vSd+vec2(uTime*.03,0.));float d=distance(vW,cameraPosition);float a=pow(1.-r,1.4)*smoothstep(.25,.7,n)*vK*uK*smoothstep(2.,9.,d)*smoothstep(0.,1.3,vW.y-ground(vW.xz))*exp(-d*.006);if(a<.004)discard;gl_FragColor=vec4(uMist,a);}` })), me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 8; world.scene.add(me); return me;
}
