import * as THREE from 'three';
import { U, NOISE, WPOS_V } from '../lib/materials.js';
import { alongPath, gridGeo, polyDist, ss } from '../lib/util.js';

/** uv.x 가 물골 중심에서의 거리(m). 0.8 안쪽은 흐르는 물, 그 밖은 얼음, 1.6 부터 눈 */
function waterMaterial() {
  const wm = new THREE.MeshStandardMaterial({ roughness: 0.12 });
  wm.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: U.uTime, uSnow: U.uSnow, uSkyHi: U.uSkyHi, uSkyLo: U.uSkyLo });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec2 vS;').replace('#include <project_vertex>', `vS=uv;\n#include <project_vertex>${WPOS_V}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec2 vS;uniform float uTime;uniform vec3 uSnow,uSkyHi,uSkyLo;float gIce;vec3 gWn;${NOISE}`)
      .replace('#include <normal_fragment_maps>', `{ float ed=abs(vS.x)+ (fbm2(vWP.xz*.9)-.5)*2.6; gIce=smoothstep(.75,.95,ed); float sn=smoothstep(1.35,1.9,ed+(n2(vWP.xz*3.)-.5)*.7);
  vec2 q=vec2(vS.x*2.4,vS.y*1.3-uTime*1.5); float e=.06; float a=fbm2(q)+.5*n2(q*3.+uTime); vec2 gr=vec2(fbm2(q+vec2(e,0.))+.5*n2((q+vec2(e,0.))*3.+uTime)-a,fbm2(q+vec2(0.,e))+.5*n2((q+vec2(0.,e))*3.+uTime)-a)/e;
  gWn=normalize(vec3(gr.x*.16*(1.-gIce),1.,gr.y*.16*(1.-gIce)));
  float crack=smoothstep(.03,.0,abs(n2(vWP.xz*1.7)-.5))*.35;
  diffuseColor.rgb=mix(mix(vec3(.018,.035,.045),vec3(.42,.56,.64)+crack,gIce),uSnow,sn);
  roughnessFactor=mix(mix(.08,.25,gIce),.95,sn); normal=normalize((viewMatrix*vec4(gWn,0.)).xyz); gIce=1.-sn; }`)
      .replace('#include <opaque_fragment>', `{vec3 V=normalize(vWP-cameraPosition);vec3 R=reflect(V,gWn);float fr=.04+.75*pow(1.-max(dot(-V,gWn),0.),4.);outgoingLight+=mix(uSkyLo,uSkyHi,clamp(R.y*1.6,0.,1.))*fr*gIce;}\n#include <opaque_fragment>`);
  };
  return wm;
}
const surface = (world, geo) => { const w = new THREE.Mesh(geo, waterMaterial()); w.receiveShadow = true; world.scene.add(w); return w; };

/** 가장자리는 얼고 가운데만 흐르는 개울. 얼음 위는 걸을 수 있고 물골에서는 발이 잠긴다 */
export function stream(world, { path, y, width = 8.4 }) {
  const p = alongPath(path, 1);
  surface(world, gridGeo(8, p.length - 1, (u, v) => { const a = p[Math.round(v * (p.length - 1))], o = (u - 0.5) * width; return [a.x - a.dz * o, y, a.z + a.dx * o]; }, { uv: (u, v) => [(u - 0.5) * width, v * p.length] }));
  const zs = path.map((q) => q[1]), z0 = Math.min(...zs) - width, z1 = Math.max(...zs) + width;
  world.floors.push((x, z) => { if (z < z0 || z > z1) return -1e9; const d = polyDist(path, x, z); return d < width / 2 ? y - 0.2 * (1 - ss(0.5, 1.2, d)) : -1e9; });
  world.waters.push((pos) => polyDist(path, pos.x, pos.z));
}
/** 통째로 언 호수(타원). 지형은 이 아래로 파여 있어야 한다 */
export function frozenLake(world, { x, z, rx, rz, y }) {
  surface(world, gridGeo(96, 24, (u, v) => { const a = u * Math.PI * 2, q = 1 - v; return [x + Math.cos(a) * rx * q, y, z + Math.sin(a) * rz * q]; }, { uv: () => [1.68, 0] }));
  world.floors.push((px, pz) => (Math.hypot((px - x) / rx, (pz - z) / rz) < 1 ? y : -1e9));
}
