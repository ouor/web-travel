import * as THREE from 'three';
import { land, WL } from './layout.js';
import { S } from './look.js';

const WIDE = 1.12; // 물결로 흔들린 자리가 화면 끝을 벗어나지 않게 조금 넓게 찍는다
/**
 * 운하와 젖은 돌길에 비칠 모습. 본 화면을 그리기 직전에 같은 카메라를 수면 아래로 뒤집어 절반 크기로 찍는다. 층 1 에 놓인 것만 나온다.
 * 읽는 쪽(look.js 의 mirrorAt)이 이 화면의 깊이로 '시선이 실제로 닿는 자리'를 찾으므로, 수면과 높이가 조금 다른 웅덩이도 제자리에 비친다
 */
export function buildMirror(world) {
  const rt = world.own(new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })), cam = new THREE.PerspectiveCamera(), size = new THREE.Vector2(); rt.depthTexture = world.own(new THREE.DepthTexture(640, 360, THREE.UnsignedIntType));
  cam.layers.set(1); S.uRefl.value = rt.texture; S.uReflZ.value = rt.depthTexture; const n = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), f = new THREE.Vector3(), rot = new THREE.Matrix4(), plane = new THREE.Plane(), cp = new THREE.Vector4(), q = new THREE.Vector4(), clear = new THREE.Color(), full = new THREE.Matrix4();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); const probe = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); probe.frustumCulled = false; probe.renderOrder = -100; world.scene.add(probe);
  let lit = false, odd = 0, last = 1e9; const lp = new THREE.Vector3(), lq = new THREE.Quaternion(); // 조명도 층 1 에 둔다. 조명 수가 본 화면과 같아야 같은 셰이더를 다시 쓴다
  probe.onBeforeRender = (gl, scene, camera) => {
    if (!lit) { lit = true; scene.traverse((o) => o.isLight && o.layers.enable(1)); }
    v.setFromMatrixPosition(camera.matrixWorld); if (world.indoors) return;
    // 발밑의 길이 거울이 된다. 물결 이는 운하는 조금 어긋나도 티가 나지 않는다. 물길 옆에서는 배와 옆벽도 비치도록 수면까지만 잘라 낸다
    const g0 = land(v.x, v.z), high = v.y > g0 + 9, y = high ? WL : g0 - 0.02, cut = high || Math.abs(v.z) < 27 ? Math.min(y, WL) : y; if (v.y < y + 0.05) return;
    // 한 장 걸러 찍는다. 읽을 때 찍은 순간의 행렬을 쓰므로 비친 자리는 어긋나지 않는다. 크게 움직였으면 바로 찍는다
    odd ^= 1; if (odd && y === last && lp.distanceTo(v) < 0.35 && Math.abs(lq.dot(camera.quaternion)) > 0.9996) return; lp.copy(v); lq.copy(camera.quaternion); last = y;
    gl.getDrawingBufferSize(size); const w = Math.max(2, size.x >> 1), h = Math.max(2, size.y >> 1); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    rot.extractRotation(camera.matrixWorld); f.set(0, 0, -1).applyMatrix4(rot).reflect(n); cam.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); cam.position.set(v.x, 2 * y - v.y, v.z); cam.lookAt(f.add(cam.position)); cam.near = camera.near; cam.far = camera.far; cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix); const m = cam.projectionMatrix.elements; m[0] /= WIDE; m[5] /= WIDE;
    // 수면 아래는 잘라 낸다
    plane.setComponents(0, 1, 0, -cut - 0.01).applyMatrix4(cam.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); q.set((Math.sign(cp.x) + m[8]) / m[0], (Math.sign(cp.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); cp.multiplyScalar(2 / cp.dot(q)); m[2] = cp.x; m[6] = cp.y; m[10] = cp.z + 1 - 0.003; m[14] = cp.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    full.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); S.uReflI.value.copy(full).invert(); S.uReflM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(full); S.uPlane.value = y;
    const old = gl.getRenderTarget(), auto = scene.matrixWorldAutoUpdate, a = gl.getClearAlpha(); gl.getClearColor(clear); scene.matrixWorldAutoUpdate = false; gl.setRenderTarget(rt); gl.setClearColor(0, 0); gl.clear(); for (const o of world.outlines ?? []) o.visible = false; gl.render(scene, cam); for (const o of world.outlines ?? []) o.visible = true; gl.setRenderTarget(old); gl.setClearColor(clear, a); scene.matrixWorldAutoUpdate = auto;
  };
}
