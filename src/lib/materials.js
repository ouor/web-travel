import * as THREE from 'three';
import * as T from './textures.js';

export const U = {
  uTime: { value: 0 }, uSnow: { value: new THREE.Color(0.86, 0.9, 0.97) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) },
  uSkyHi: { value: new THREE.Color() }, uSkyLo: { value: new THREE.Color() }, uGlow: { value: 1 },
  uCover: { value: 1 }, // 물체 위에 쌓인 눈(0~1). 맵의 snow 값
};
export const NOISE = /* glsl */`
float h13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
float fbm2(vec2 p){return n2(p)*.53+n2(p*2.1+7.)*.27+n2(p*4.3-3.)*.14+n2(p*8.7)*.06;}
`;
export const WPOS_V = `
#ifdef USE_INSTANCING
 vWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
#else
 vWP=(modelMatrix*vec4(transformed,1.)).xyz;
#endif`;

/** 위를 향한 면에 눈이 쌓이게 하는 셰이더 패치 */
export function snowy(mat, { snow = 1, lo = 0.45, hi = 0.75, wind = 0 } = {}) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.uTime; s.uniforms.uSnow = U.uSnow; s.uniforms.uCover = U.uCover;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;uniform float uTime;')
      .replace('#include <project_vertex>', `${wind ? `{vec3 w0=vec3(0.);
#ifdef USE_INSTANCING
 w0=instanceMatrix[3].xyz;
#endif
 float k=${wind.toFixed(3)}*max(0.,transformed.y);transformed.x+=sin(uTime*1.3+w0.x*.4+w0.z*.3+transformed.y*.5)*k;transformed.z+=cos(uTime*1.05+w0.z*.4+transformed.x)*k*.7;}` : ''}
#include <project_vertex>${WPOS_V}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;uniform vec3 uSnow;uniform float uCover;${NOISE}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 wn=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
  float nz=n3(vWP*2.3)*.6+n3(vWP*9.)*.4;
  float k=smoothstep(${lo.toFixed(3)},${hi.toFixed(3)},wn.y+(nz-.5)*.55)*${snow.toFixed(3)}*uCover;
  diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.12*nz),uSnow,k);
  normal=normalize(mix(normal,nonPerturbedNormal,k)); roughnessFactor=mix(roughnessFactor,.92,k); }`);
  };
  mat.customProgramCacheKey = () => `snowy${snow}|${lo}|${hi}|${wind}`;
  return mat;
}

/** 두껍게 쌓인 눈덩이용 재질 */
function snowMat() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uSnow: U.uSnow, uSunDir: U.uSunDir, uSunCol: U.uSunCol });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', `#include <project_vertex>${WPOS_V}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;uniform vec3 uSnow;${NOISE}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 e=vec3(.05,0.,0.);vec3 p=vWP*3.2;float d=n3(p)+.35*n3(p*4.1);
  vec3 gr=vec3(n3(p+e.xyy)+.35*n3((p+e.xyy)*4.1)-d,n3(p+e.yxy)+.35*n3((p+e.yxy)*4.1)-d,n3(p+e.yyx)+.35*n3((p+e.yyx)*4.1)-d)/.05;
  normal=normalize(normal-(viewMatrix*vec4(gr,0.)).xyz*.13); diffuseColor.rgb*=uSnow*(.95+.08*d); }`);
  };
  return m;
}

const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.88, vertexColors: true, ...o });
export function makeMaterials() {
  const wood = T.wood(1), woodPale = T.wood(2, [142, 112, 80]), plaster = T.plaster(), mud = T.mud(), stone = T.stone(), straw = T.straw(), brick = T.brick(), conc = T.concrete();
  const paper = T.paper(), curtain = T.curtain();
  const b = (t, s = 1.5) => ({ map: t, bumpMap: t, bumpScale: s });
  const m = {
    snow: snowMat(),
    wood: snowy(std(b(wood))), woodIn: std(b(wood)), pale: snowy(std(b(woodPale))), paleIn: std({ ...b(woodPale), roughness: 0.7 }),
    plaster: std(b(plaster, 1)), mud: std(b(mud, 2.5)), stone: snowy(std(b(stone, 2))), stoneIn: std(b(stone, 2)),
    tile: snowy(std({ color: 0x4a4e55, roughness: 0.62, side: THREE.DoubleSide }), { snow: 0.5, lo: 0.8, hi: 1.05 }),
    straw: snowy(std({ ...b(straw, 3), side: THREE.DoubleSide }), { snow: 0.4 }), brick: std(b(brick, 2)), conc: snowy(std(b(conc))), concIn: std(b(conc)),
    paint: snowy(std({ roughness: 0.45 })), paintIn: std({ roughness: 0.5 }), metal: snowy(std({ color: 0x8a9097, roughness: 0.42, metalness: 0.25 })),
    onggi: snowy(std({ color: 0x59341f, roughness: 0.32 }), { lo: 0.6, hi: 0.85 }),
    glow: new THREE.MeshStandardMaterial({ map: paper, emissiveMap: paper, emissive: 0xffa04a, roughness: 0.9 }),
    window: new THREE.MeshStandardMaterial({ map: curtain, emissiveMap: curtain, emissive: 0xffa95a, roughness: 0.25 }),
    bulb: new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffb765 }),
    dark: std({ color: 0x1b1613 }), rubber: std({ color: 0x23242a, roughness: 0.75 }), glass: std({ color: 0x27343f, roughness: 0.1 }),
    film: snowy(std({ color: 0xdfe8ee, roughness: 0.35, side: THREE.DoubleSide, emissive: 0xffc98a, emissiveIntensity: 0.05 }), { snow: 0.9, lo: 0.5, hi: 0.9 }),
    ice: new THREE.MeshStandardMaterial({ color: 0xcfe6f5, roughness: 0.08, transparent: true, opacity: 0.72, emissive: 0x3a5870, emissiveIntensity: 0.25 }),
    bark: snowy(std({ ...b(T.bark(4, [92, 80, 70]), 3) }), { lo: 0.3, hi: 0.7 }), pineBark: snowy(std({ ...b(T.bark(6, [134, 82, 56]), 3) }), { lo: 0.45, hi: 0.8, snow: 0.8 }),
    tuft: snowy(std({ map: T.pineTuft(), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.95 }), { lo: 0.42, hi: 0.95, wind: 0.0035 }),
    fir: snowy(std({ map: T.firBranch(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.95 }), { lo: 0.45, hi: 0.95, wind: 0.0035 }),
    firFar: snowy(std({ color: 0x40584f, flatShading: true }), { lo: 0.05, hi: 0.72 }),
    persimmon: snowy(std({ color: 0xe8641b, roughness: 0.35 }), { lo: 0.75, hi: 0.95 }),
    grass: std({ color: 0xffffff, side: THREE.DoubleSide }), cloth: std({ roughness: 1, side: THREE.DoubleSide }), fur: std({ roughness: 1 }),
  };
  m.ice.userData.noCast = m.glow.userData.noCast = m.window.userData.noCast = true;
  for (const k of ['tuft', 'fir']) m[k].alphaToCoverage = true;
  return m;
}
