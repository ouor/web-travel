import * as THREE from 'three';

/** 셰이더 미리 짓기: 형상을 만드는 동안 그래픽 드라이버가 뒤에서 나란히 컴파일하게 먼저 맡긴다. 첫 프레임이 하나씩 기다리지 않는다.
 *  조명 수, 안개, 그림자, 형상의 속성, 그리는 표면의 색 공간이 엔진의 본 화면과 같아야 같은 프로그램이 된다. 어긋나도 그때 새로 지을 뿐 그림은 같다.
 *  list: [재질, 종류...] — m 보통, i 여러 벌, c 색이 저마다 다른 여러 벌 */
export function warm(r, list) {
  const s = new THREE.Scene(), g = new THREE.BufferGeometry(), sun = new THREE.DirectionalLight(), tmp = [g], eye = new THREE.PerspectiveCamera(); for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(9), 3)); s.fog = new THREE.FogExp2(0xffffff, 0.005); sun.castShadow = true; s.add(sun, new THREE.HemisphereLight());
  for (let i = 0; i < 8; i++) s.add(new THREE.PointLight());
  for (const [m, ...kinds] of list) for (const k of kinds) { const o = k === 'm' ? new THREE.Mesh(g, m) : new THREE.InstancedMesh(g, m, 1); if (k === 'c') o.setColorAt(0, new THREE.Color()); if (k !== 'm') tmp.push(o); o.receiveShadow = true; s.add(o); }
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }), old = r.getRenderTarget(); tmp.push(rt, sun);
  r.setRenderTarget(rt); r.compile(s, eye); r.setRenderTarget(old); for (const o of tmp) o.dispose();
}
