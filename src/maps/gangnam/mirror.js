import * as THREE from 'three';
import { S } from './shade.js';

const WIDE = 1.12; // 거울 화면을 조금 넓게 찍어, 물결로 흔들린 자리가 화면 끝을 벗어나지 않게 한다
/**
 * 젖은 길에 비칠 모습을 절반 크기로 따로 그린다. 본 화면을 그리기 직전에 같은 카메라로 찍으므로 한 프레임도 늦지 않는다.
 * 층 1 에 놓인 것(창·간판·가로등·나무·자동차의 간단한 짝)만 그린다. 바닥은 S.uReflM 으로 세상 좌표를 찾아 읽는다(shade.js 의 wetRefl).
 * 언덕이 있어 거울 면은 카메라 발밑의 기울기를 따르고, 다른 곳의 기울기는 바닥 셰이더가 맞춘다.
 */
export function buildMirror(world, hill) {
  const rt = world.own(new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })), cam = new THREE.PerspectiveCamera(), size = new THREE.Vector2();
  cam.layers.set(1); S.uRefl.value = rt.texture; const n = new THREE.Vector3(), p0 = new THREE.Vector3(), v = new THREE.Vector3(), f = new THREE.Vector3(), rot = new THREE.Matrix4(), plane = new THREE.Plane(), cp = new THREE.Vector4(), q = new THREE.Vector4(), clear = new THREE.Color();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); const probe = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); probe.frustumCulled = false; probe.renderOrder = -100; world.scene.add(probe);
  let lit = false; // 조명도 층 1 에 둔다. 조명 수가 본 화면과 같아야 같은 셰이더를 다시 쓴다
  probe.onBeforeRender = (gl, scene, camera) => {
    if (!lit) { lit = true; scene.traverse((o) => o.isLight && o.layers.enable(1)); }
    if (S.uWet.value < 0.02) return; v.setFromMatrixPosition(camera.matrixWorld); const x = v.x, y = hill(x), k = (hill(x + 6) - hill(x - 6)) / 12; if (v.y < y + 0.05) return;
    gl.getDrawingBufferSize(size); const w = Math.max(2, size.x >> 1), h = Math.max(2, size.y >> 1); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    // 카메라를 거울 면 너머로 뒤집는다. 거울상은 좌우가 바뀌므로 읽는 쪽은 반드시 uReflM 을 거쳐야 한다
    n.set(-k, 1, 0).normalize(); p0.set(x, y, 0); rot.extractRotation(camera.matrixWorld); f.set(0, 0, -1).applyMatrix4(rot).reflect(n); cam.up.set(0, 1, 0).applyMatrix4(rot).reflect(n);
    cam.position.copy(v).addScaledVector(n, -2 * v.clone().sub(p0).dot(n)); cam.lookAt(f.add(cam.position)); cam.near = camera.near; cam.far = camera.far; cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix); const m = cam.projectionMatrix.elements; m[0] /= WIDE; m[5] /= WIDE;
    S.uReflM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); S.uReflPx.value = (h / 2) * m[5]; S.uFogC.value.copy(scene.fog.color); S.uFogD.value = scene.fog.density;
    // 거울 면 아래쪽은 잘라 낸다. 언덕 아래로 꺼지는 거리의 1층이 잘리지 않을 만큼 내려 두되, 뒤집힌 카메라보다는 위에 있어야 한다
    let low = 0.05; for (const d of [-120, -80, -40, 40, 80, 120]) low = Math.max(low, y + k * d - hill(x + d) + 0.05); p0.y -= Math.min(low, (v.y - y) * 0.6);
    plane.setFromNormalAndCoplanarPoint(n, p0).applyMatrix4(cam.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); q.set((Math.sign(cp.x) + m[8]) / m[0], (Math.sign(cp.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); cp.multiplyScalar(2 / cp.dot(q)); m[2] = cp.x; m[6] = cp.y; m[10] = cp.z + 1 - 0.003; m[14] = cp.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const old = gl.getRenderTarget(), auto = scene.matrixWorldAutoUpdate, a = gl.getClearAlpha(); gl.getClearColor(clear); scene.matrixWorldAutoUpdate = false; gl.setRenderTarget(rt); gl.setClearColor(0, 0); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(old); gl.setClearColor(clear, a); scene.matrixWorldAutoUpdate = auto;
  };
}
