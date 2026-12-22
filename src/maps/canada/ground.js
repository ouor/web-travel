import * as THREE from 'three';
import { NOISE, WPOS_V } from '../../lib/materials.js';
import { V3, clamp, fbm, noise, rng, ss } from '../../lib/util.js';
import { TERRAIN_GLSL, leafAtlas, litterTex, rgb, translucent } from './gfx.js';
import { BOG, CAMP, CABIN, GRID, HALF, STEP, boardD, bogQ, dry, edge, height, heights, lakeQ, roadD, waterY } from './layout.js';

/** R 길, G 젖은 땅, B 드러난 바위, A 이끼. 지형과 낙엽이 함께 본다 */
function splatTexture() {
  const g = heights(), N = GRID + 1, d = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = i * STEP - HALF, z = j * STEP - HALF, a = g[k], sx = g[j * N + Math.min(GRID, i + 1)] - g[j * N + Math.max(0, i - 1)], sz = g[Math.min(GRID, j + 1) * N + i] - g[Math.max(0, j - 1) * N + i], sl = Math.hypot(sx, sz);
    const rd = roadD(x, z), w = waterY(x, z), w2 = dry(x, z), n = fbm(x * 0.14 + 20, z * 0.14, 3);
    let path = 1 - ss(-0.5, 0.45, rd + (noise(x * 0.9, z * 0.9) - 0.5) * 0.9); for (const [p, r] of [[CAMP, 3.4], [CABIN, 5.6]]) path = Math.max(path, 0.85 * (1 - ss(r * 0.55, r, Math.hypot(x - p.x, z - p.z) + noise(x, z) * 1.2)));
    const wet = Math.max(w > -1e8 ? 1 - ss(0.02, 0.5, a - w) : 0, 0.8 * (1 - ss(0.3, 2.4, w2 + n * 2)), bogQ(x, z) < 1.15 ? 0.55 : 0), rock = clamp(ss(0.85, 1.35, sl + (n - 0.5) * 0.5) + (z < -92 ? ss(-93, -99, z) * ss(0.42, 0.55, n) * (Math.abs(x + 4) < 16 ? 1 : 0) : 0)), moss = clamp(ss(0.52, 0.68, fbm(x * 0.09 - 7, z * 0.09, 3)) * 0.9 + (bogQ(x, z) < 1.2 ? 0.8 : 0) + (1 - ss(0.5, 5, w2)) * 0.35);
    d.set([path * 255, wet * 255, rock * 255, moss * 255], k * 4);
  }
  const t = new THREE.DataTexture(d, N, N); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

export function buildGround(world, uni) {
  const { scene } = world, [litter, litterN] = litterTex(); uni.uSplat.value = splatTexture(); [litter, litterN, uni.uSplat.value, uni.uHT.value].forEach((t) => world.own(t));
  const mat = world.own(new THREE.MeshStandardMaterial({ roughness: 0.95 })); mat.customProgramCacheKey = () => 'canadaGround';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uLit: { value: litter }, uLitN: { value: litterN }, uSplat: uni.uSplat, uHT: uni.uHT, uPl: uni.uPl });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', `#include <project_vertex>${WPOS_V}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;uniform sampler2D uLit,uLitN;${NOISE}${TERRAIN_GLSL}`).replace('#include <normal_fragment_maps>', `
{ vec3 wn=inverseTransformDirection(normal,viewMatrix); vec2 P=vWP.xz; float dist=length(vViewPosition),near=1.-smoothstep(18.,70.,dist),in0=step(max(abs(P.x),abs(P.y)),${HALF - 1}.);
  vec4 sp=splat(P)*in0; float big=fbm2(P*.055),mid=fbm2(P*.5),fin=n2(P*13.); if(in0<.5){sp.a=.25;sp.b=smoothstep(.62,.5,wn.y);}
  vec2 u1=P/3.2,u2=mat2(.8,.6,-.6,.8)*P/4.1+.31; float k=smoothstep(.35,.65,mid); vec3 lit=mix(texture2D(uLit,u1).rgb,texture2D(uLit,u2).rgb,k),tn=mix(texture2D(uLitN,u1).rgb,texture2D(uLitN,u2).rgb,k);
  lit*=mix(vec3(1.18,.82,.66),vec3(1.12,1.12,.86),smoothstep(.35,.62,big))*(.82+.4*mid)*1.3; // 붉은 단풍나무 밑과 노란 자작나무 밑
  float moss=smoothstep(.42,.72,sp.a+(mid-.5)*.55+(fin-.5)*.25); vec3 mc=mix(vec3(.028,.048,.008),vec3(.12,.155,.025),fin*.6+n2(P*47.)*.4); vec3 col=mix(lit,mc,moss*(1.-.55*smoothstep(.45,.75,tn.b)));
  float path=smoothstep(.25,.75,sp.r+(mid-.5)*.5); vec3 dirt=mix(vec3(.062,.036,.020),vec3(.165,.102,.058),n2(P*5.)*.5+fin*.5); col=mix(col,mix(dirt,lit,.25+.6*smoothstep(.5,.62,tn.b)),path*.86);
  float wet=smoothstep(.3,.9,sp.g+(mid-.5)*.3); vec3 mud=mix(vec3(.035,.026,.018),vec3(.10,.078,.052),fin*.5+mid*.5); vec3 peb=mix(vec3(.10,.095,.09),vec3(.33,.29,.26),n2(P*9.)*n2(P*23.+4.)*1.8); mud=mix(mud,peb,smoothstep(.45,.6,n2(P*.35+9.))*.75); col=mix(col,mud,wet*(1.-moss*.5)*.9);
  float bog=smoothstep(1.12,.92,length((P-vec2(${BOG.x}.,${BOG.z}.))/vec2(${BOG.rx}.,${BOG.rz}.))); vec3 sph=mix(mix(vec3(.14,.15,.035),vec3(.26,.055,.03),smoothstep(.4,.62,n2(P*.9+3.))),vec3(.30,.24,.075),n2(P*2.7)*.6)*(.55+.7*n2(P*31.)); col=mix(col,sph,bog*.9*smoothstep(.45,.62,vWP.y)); // 붉고 푸른 물이끼
  float rock=smoothstep(.35,.7,sp.b+(n3(vWP*1.3)-.5)*.5); vec3 rc=mix(vec3(.155,.14,.135),vec3(.36,.31,.285),n3(vWP*vec3(.9,2.8,.9))*.7+n3(vWP*17.)*.3); rc=mix(rc,vec3(.27,.31,.22),smoothstep(.6,.7,n3(vWP*3.3)+(fin-.5)*.2)*.7); rc=mix(rc,mc,smoothstep(.62,.8,n3(vWP*.8+3.)+wn.y*.12)); rc*=.72; if(in0<.5)rc=mix(vec3(.11,.055,.025),vec3(.035,.05,.028),smoothstep(.35,.65,fbm2(P*.03))); col=mix(col,rc,rock);
  float und=0.; diffuseColor.rgb=col*mix(vec3(1.),vec3(.62,.60,.58),wet*(1.-rock));
  vec3 g=vec3(tn.r-.5,0.,tn.g-.5)*2.2*(1.-path*.6)*(1.-moss*.7)*(1.-rock)*(1.-wet*.6); g+=vec3(n2(P*8.)-n2(P*8.+vec2(.35,0.)),0.,n2(P*8.)-n2(P*8.+vec2(0.,.35)))*(.5+rock*1.2+wet*.4);
  wn=normalize(wn+g*near); roughnessFactor=mix(.95,.42,wet*(1.-moss)*(1.-rock*.5)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }`);
  };
  // 가까운 땅: 64m 짜리 조각으로 나눠 보이는 것만 그린다
  const g = heights(), C = 4, n = GRID / C, nor = (i, j) => { const a = Math.max(0, i - 1), b = Math.min(GRID, i + 1), c = Math.max(0, j - 1), d = Math.min(GRID, j + 1); return V3((g[j * (GRID + 1) + a] - g[j * (GRID + 1) + b]) / ((b - a) * STEP), 1, (g[c * (GRID + 1) + i] - g[d * (GRID + 1) + i]) / ((d - c) * STEP)).normalize(); };
  const idx = new Uint32Array(n * n * 6); for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q += 6) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1; idx.set([a, c, b, b, c, c + 1], q); }
  for (let cj = 0; cj < C; cj++) for (let ci = 0; ci < C; ci++) {
    const p = new Float32Array((n + 1) ** 2 * 3), q = new Float32Array(p.length); for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++, k += 3) { const I = ci * n + i, J = cj * n + j, v = nor(I, J); p[k] = I * STEP - HALF; p[k + 1] = g[J * (GRID + 1) + I]; p[k + 2] = J * STEP - HALF; v.toArray(q, k); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(q, 3)); G.setIndex(new THREE.BufferAttribute(idx, 1)); const m = new THREE.Mesh(G, mat); m.receiveShadow = true; scene.add(m);
  }
  // 먼 산: 성긴 격자. 안쪽과 한 칸 겹치고 조금 내려 둔다
  const ax = []; for (let i = -32; i <= 32; i++) ax.push(i * 4); let s = 5; for (let v = HALF; v < 760;) { v += s; s *= 1.075; ax.push(v); ax.unshift(-v); }
  const M = ax.length, P = new Float32Array(M * M * 3), I = []; for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k += 3) { const x = ax[i], z = ax[j], inner = Math.max(Math.abs(x), Math.abs(z)); P[k] = x; P[k + 1] = inner < HALF - 5 ? 0 : height(x, z) - (inner < HALF ? 0.8 : 0); P[k + 2] = z; if (i < M - 1 && j < M - 1 && !(Math.max(Math.abs(x), Math.abs(ax[i + 1])) <= HALF - 4 && Math.max(Math.abs(z), Math.abs(ax[j + 1])) <= HALF - 4)) { const a = j * M + i; I.push(a, a + M, a + 1, a + 1, a + M, a + M + 1); } }
  const F = new THREE.BufferGeometry(); F.setAttribute('position', new THREE.BufferAttribute(P, 3)); F.setIndex(I); F.computeVertexNormals(); const far = new THREE.Mesh(F, mat); far.receiveShadow = false; far.frustumCulled = false; scene.add(far);
}

const FALLEN = [0xc8421c, 0xd96c1e, 0xe09a2e, 0xb02f1b, 0xe2b445, 0x9a5a2c, 0x7d4c2a, 0xcf5526, 0xa9793f].map(rgb);
/** 카메라 앞에 늘 깔려 있는 낱장 낙엽과 공중에 떨어지는 잎. 자리는 전부 GPU 에서 정한다 */
export function buildLeaves(world, uni) {
  const atlas = world.own(leafAtlas()), r = rng(77);
  const quad = () => { const g = new THREE.InstancedBufferGeometry(), p = [], u = [], ix = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { p.push(i - 1, 0, j - 1); u.push(i / 2, 1 - j / 2); } for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const a = j * 3 + i; ix.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(9).fill([0, 1, 0]).flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g; };
  const make = (n, falling) => {
    const g = quad(), a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a.set([r(), r(), r(), r()], i * 4); b.set([r.pick([0, 0, 0, 1, 2, 3]), r(), r(), r()], i * 4); const q = r.pick(falling ? FALLEN.slice(0, 5) : FALLEN), k = r.range(0.7, 1.15); c.set([q[0] * k, q[1] * k, q[2] * k], i * 3); }
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 3)); g.instanceCount = n;
    const m = world.own(new THREE.MeshLambertMaterial({ map: atlas, alphaTest: 0.4, side: THREE.DoubleSide })); m.alphaToCoverage = true; m.customProgramCacheKey = () => `canadaLitter${falling}`;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uni); translucent(s, falling ? 1.2 : 0.3);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aA,aB;attribute vec3 aC;varying vec3 vC;uniform float uTime,uWind;uniform vec3 uCam,uPl;uniform vec2 uFwd;${TERRAIN_GLSL}
mat3 rotY(float a){float s=sin(a),c=cos(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);} mat3 rotX(float a){float s=sin(a),c=cos(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}`)
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv=uv*.5+vec2(mod(aB.x,2.)*.5,.5-floor(aB.x/2.)*.5);vC=aC;')
        .replace('#include <beginnormal_vertex>', falling ? `vec3 B=vec3(44.,17.,44.);float sp=mix(.55,1.05,aA.w);vec3 c0=vec3(uCam.x,uCam.y+3.,uCam.z);vec3 lp=aA.xyz*B;lp.y-=uTime*sp;lp.x+=uTime*.55*uWind+sin(uTime*(.8+aB.y)+aB.z*6.3)*.5;lp.z+=uTime*.2*uWind+cos(uTime*(.7+aB.w)+aB.y*6.3)*.5;lp=mod(lp-c0+B*.5,B)-B*.5+c0;
 float gy=terrainH(lp.xz)+.03;float ld=distance(lp,uCam);float sz=mix(.05,.085,aB.w)*smoothstep(gy-.02,gy+.15,lp.y)*smoothstep(1.2,2.4,ld)*(1.-smoothstep(16.,21.,ld));mat3 R=rotY(uTime*(aB.y*2.-1.)*2.4+aB.z*6.3)*rotX(uTime*(1.+aB.w*2.)+aB.y*6.3);vec3 objectNormal=R*vec3(0.,1.,0.);`
          : `vec2 B=vec2(26.);vec2 c0=uCam.xz+uFwd*9.;vec2 q=mod(aA.xy*B-c0+B*.5,B)-B*.5+c0;vec4 sp=splat(q);vec2 ed=smoothstep(vec2(0.),vec2(2.5),B*.5-abs(q-c0));
 float keep=(1.-sp.r*.5)*(1.-smoothstep(.55,.9,sp.g))*(1.-sp.b*.75)*(1.-smoothstep(.45,.9,sp.a)*.6);float sz=mix(.042,.082,aB.w*aB.w)*step(aA.z,keep)*ed.x*ed.y;
 vec2 dp=q-uPl.xz;float dd=length(dp),kick=1.-smoothstep(.1,.62,dd);q+=normalize(dp+1e-3)*kick*.22; // 지나가면 발치의 잎이 밀려난다
 float e=.12;float y0=terrainH(q);vec3 tn=normalize(vec3(y0-terrainH(q+vec2(e,0.)),e,y0-terrainH(q+vec2(0.,e))));float up=aA.w;vec3 lp=vec3(q.x,y0+.012+up*.035+kick*.05*aB.y,q.y);
 float flut=max(0.,sin(uTime*(1.5+aB.y*2.)+aB.z*40.)-.6)*.5*uWind*step(.7,aB.z);mat3 R=rotY(aB.y*6.283)*rotX((aB.z-.5)*.9*up+flut+kick*(aB.y-.3)*1.2);vec3 objectNormal=normalize(R*vec3(0.,1.,0.)*.6+tn);`)
        .replace('#include <begin_vertex>', `float curl=${falling ? '.28' : '(.12+.5*aB.y*aA.w)'};vec3 l=position;l.y+=dot(l.xz,l.xz)*curl*(aB.z>.45?1.:-.35);vec3 transformed=R*l*sz${falling ? '' : ';transformed=vec3(transformed.x,transformed.y-(transformed.x*tn.x+transformed.z*tn.z)/max(tn.y,.3),transformed.z)'}+lp;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb*=vC;diffuseColor.a*=1.25;');
    };
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = false; world.scene.add(mesh); return mesh;
  };
  return { litter: make(17000, false), falling: make(620, true) };
}

/** 발밑에서 튀는 진짜 잎 모양 조각. 몇십 장뿐이라 CPU 에서 움직인다 */
export function leafPuffs(world, uni, atlas, onLeaves) {
  const n = 56, g = new THREE.PlaneGeometry(0.13, 0.13), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5 + 0.5);
  const m = new THREE.InstancedMesh(g, world.own(new THREE.MeshLambertMaterial({ map: atlas, alphaTest: 0.4, side: THREE.DoubleSide })), n), o = new THREE.Object3D(), P = Array.from({ length: n }, () => ({ t: 9, p: V3(), v: V3(), w: V3() })), c = new THREE.Color(); m.frustumCulled = false; world.scene.add(m);
  for (let i = 0; i < n; i++) m.setColorAt(i, c.setRGB(...FALLEN[i % 6])); let k = 0, acc = 0;
  world.onUpdate(({ dt, player, live }) => {
    if (live && player.grounded && player.speed > 0.8 && (acc += player.speed * dt) > (player.speed > 3 ? 0.22 : 0.42)) { acc = 0; if (onLeaves(player.pos.x, player.pos.z)) { const q = P[(k = (k + 1) % n)], f = V3(Math.sin(player.yaw), 0, Math.cos(player.yaw)), R = () => Math.random() - 0.5; q.t = 0; q.p.copy(player.pos).add(V3(R() * 0.35, 0.05, R() * 0.35)); q.v.copy(f).multiplyScalar(player.speed * 0.5).add(V3(R() * 1.2, 0.9 + Math.random() * 0.8 + player.speed * 0.15, R() * 1.2)); q.w.set(R() * 12, R() * 9, R() * 12); } }
    P.forEach((q, i) => { q.t += dt; if (q.t > 2.2) o.scale.setScalar(0); else { q.v.y -= 3.2 * dt; q.v.multiplyScalar(Math.exp(-1.6 * dt)); q.p.addScaledVector(q.v, dt); const y = height(q.p.x, q.p.z) + 0.03; if (q.p.y < y) { q.p.y = y; q.v.set(0, 0, 0); q.w.multiplyScalar(0.8); } o.position.copy(q.p); o.rotation.x += q.w.x * dt; o.rotation.set(q.w.x * q.t, q.w.y * q.t, q.w.z * q.t); o.scale.setScalar(1 - ss(1.7, 2.2, q.t)); } o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true;
  });
}
export { edge, lakeQ, boardD };
