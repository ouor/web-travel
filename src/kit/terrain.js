import * as THREE from 'three';
import { U, NOISE, WPOS_V } from '../lib/materials.js';
import { rng, alongPath, noise } from '../lib/util.js';

/** 길과 밟힌 자리를 그린 텍스처. R=다져진 눈, G=드러난 흙 */
function maskTexture({ roads, patches, MASK }) {
  const N = 2048, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), k = N / (MASK * 2), r = rng(8);
  x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.setTransform(k, 0, 0, k, N / 2, N / 2); x.lineCap = x.lineJoin = 'round'; x.globalCompositeOperation = 'lighter';
  const stroke = (pts, w, col, off = 0) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); alongPath(pts, 0.8).forEach((p, i) => { const o = off + (noise(p.x * 0.35, p.z * 0.35) - 0.5) * 0.5, X = p.x - p.dz * o, Z = p.z + p.dx * o; i ? x.lineTo(X, Z) : x.moveTo(X, Z); }); x.stroke(); };
  for (const R of roads) { for (let i = 0; i < 8; i++) stroke(R.pts, R.w * 2 * (1.12 - i * 0.07), 'rgb(26,0,0)'); if (R.main) for (const o of [-0.85, 0.85]) for (let i = 0; i < 4; i++) stroke(R.pts, 0.5 - i * 0.09, 'rgb(0,42,0)', o); else for (let i = 0; i < 3; i++) stroke(R.pts, 0.8 - i * 0.2, 'rgb(0,16,0)', 0); }
  const blob = (px, pz, rad, col) => { const q = x.createRadialGradient(px, pz, 0, px, pz, rad); q.addColorStop(0, `rgba(${col},.8)`); q.addColorStop(1, `rgba(${col},0)`); x.fillStyle = q; x.fillRect(px - rad, pz - rad, rad * 2, rad * 2); };
  patches?.(blob, r);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; return t;
}

/**
 * 눈 덮인 지형. world.height 를 격자로 만들고 길·흙·발자국을 셰이더로 입힌다.
 * patches: (blob, rng) => void 로 마당처럼 밟힌 자리를 추가한다. blob(x, z, 반지름, '다짐,흙,0')
 * look: 눈 대신 입힐 땅. { ground: [색, 색], path: 색, soil: 색, rock: [색, 색], bump: 요철 0~1 }. 비우면 눈밭
 * dense: 촘촘한 중심부 반폭(m), far: 산까지의 추가 거리(m), mask: 길 텍스처가 덮는 반폭(m)
 */
export function makeTerrain(world, trail, { patches = null, look = null, dense = 92, far = 520, mask: MASK = 100, segments: N = 430 } = {}) {
  const { height, scene } = world, f = (u) => dense * u + far * Math.pow(u, 7), mask = world.own(maskTexture({ roads: world.roads, patches, MASK }));
  const g = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) ** 2 * 3), idx = new Uint32Array(N * N * 6);
  let p = 0, q = 0;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = f(i / N * 2 - 1), z = f(j / N * 2 - 1); pos[p++] = x; pos[p++] = height(x, z); pos[p++] = z; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.set([a, c, b, b, c, d], q); q += 6; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.93 }), v = (h) => { const c = new THREE.Color(h); return `vec3(${[c.r, c.g, c.b].map((q) => q.toFixed(4)).join(',')})`; };
  if (look) mat.customProgramCacheKey = () => `ground${JSON.stringify(look)}`;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uMask: { value: mask }, uMS: { value: MASK }, uTrail: trail.uniforms.map, uTC: trail.uniforms.center, uSnow: U.uSnow, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uTime: U.uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', `#include <project_vertex>${WPOS_V}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP;uniform sampler2D uMask,uTrail;uniform vec2 uTC;uniform float uMS;uniform vec3 uSnow,uSunDir,uSunCol;float gSp;${NOISE}
float trail(vec2 p){vec2 t=(p-uTC)/${trail.size.toFixed(1)}+.5;vec2 e=smoothstep(vec2(0.),vec2(.04),t)*smoothstep(vec2(0.),vec2(.04),1.-t);return texture2D(uTrail,t).r*e.x*e.y;}
float micro(vec2 p){return fbm2(p*vec2(.55,.95)+n2(p*.3)*2.)*.15+n2(p*vec2(4.1,6.3)+n2(p*1.3)*3.)*.012+n2(p*31.)*.0045;}`)
      .replace('#include <normal_fragment_maps>', `
{ vec3 wn=inverseTransformDirection(normal,viewMatrix); vec2 P=vWP.xz; float dist=length(vViewPosition), near=1.-smoothstep(25.,90.,dist);
  vec4 mk=texture2D(uMask,P/(uMS*2.)+.5); float inside=step(max(abs(P.x),abs(P.y)),uMS-1.); mk*=inside;
  float path=smoothstep(.08,.7,mk.r+(n2(P*2.)-.5)*.3), dirt=smoothstep(.22,.62,mk.g+(fbm2(P*3.)-.5)*.7)*path;
  float e=.03+dist*.002; float m0=micro(P); vec2 gr=vec2(micro(P+vec2(e,0.))-m0,micro(P+vec2(0.,e))-m0)/e*near*mix(1.,.55,path);
  if(path>.02){ float r0=n2(P*7.); gr+=vec2(n2((P+vec2(.03,0.))*7.)-r0,n2((P+vec2(0.,.03))*7.)-r0)*1.1*path*near; }
  float te=.03; float t0=trail(P); vec2 tg=vec2(trail(P+vec2(te,0.))-trail(P-vec2(te,0.)),trail(P+vec2(0.,te))-trail(P-vec2(0.,te)))/(2.*te);
  float depth=mix(.05,.022,path); wn=normalize(wn-vec3(gr.x,0.,gr.y)*.8+vec3(tg.x,0.,tg.y)*depth);
  float big=fbm2(P*.05);
  vec3 col=uSnow*(.94+.1*big);
  col=mix(col,uSnow*vec3(.8,.82,.86),path*.75);
  vec3 soil=mix(vec3(.2,.15,.115),vec3(.34,.27,.21),n2(P*11.));
  col=mix(col,soil,dirt*.72);
  float steep=smoothstep(.76,.58,wn.y+(fbm2(vWP.xz*.35+vWP.y*.3)-.5)*.3);
  col=mix(col,mix(vec3(.23,.21,.2),vec3(.4,.37,.35),n3(vWP*vec3(.8,2.4,.8))),steep*.85);
  col*=mix(vec3(1.),vec3(.42,.5,.68),t0*mix(1.,.6,path));
${look ? `
  float gn=fbm2(P*.22)*.6+fbm2(P*1.9)*.4, gf=n2(P*23.)*.5+n2(P*61.)*.5; col=mix(${v(look.ground[0])},${v(look.ground[1])},smoothstep(.32,.68,gn+(gf-.5)*.3))*(.78+.44*gf);
  col=mix(col,${v(look.path ?? look.ground[1])}*(.85+.3*gf),path); col=mix(col,${v(look.soil ?? 0x54422f)}*(.8+.4*gf),dirt*.7);
  col=mix(col,mix(${v(look.rock?.[0] ?? 0x3b3735)},${v(look.rock?.[1] ?? 0x6a645e)},n3(vWP*vec3(.8,2.4,.8))),steep*.85);
  wn=normalize(wn+vec3(n2(P*19.)-.5,0.,n2(P*19.+40.)-.5)*${((look.bump ?? 0.5) * 0.7).toFixed(3)}*near);` : ''}
  diffuseColor.rgb=col;
  normal=normalize((viewMatrix*vec4(wn,0.)).xyz);
  // 눈 결정 반짝임
  vec2 c=floor(P*70.); float h=h12(c); vec3 V=normalize(cameraPosition-vWP); vec3 rd=normalize(vec3(h12(c+3.)-.5,.7,h12(c+9.)-.5));
  gSp=step(.95,h)*pow(max(dot(rd,normalize(uSunDir+V)),0.),90.)*(1.-smoothstep(4.,16.,dist))*(1.-dirt)*${look ? '0.' : '7.'};
}`)
      .replace('#include <opaque_fragment>', 'outgoingLight+=gSp*uSunCol*reflectedLight.directDiffuse;\n#include <opaque_fragment>');
  };
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.castShadow = false; mesh.frustumCulled = false; scene.add(mesh);

  return mesh;
}
