import * as THREE from 'three';
import { S } from './shade.js';

/**
 * 젖은 길에 비칠 모습을 절반 크기로 따로 그린다. 층 1 에 놓인 것(창·간판·전광판·불빛)만 뒤집어 그리므로 가볍다.
 * 언덕이 있어 거울 면은 카메라 발밑의 기울기를 따른다. 그림은 뿌옇게 읽히므로 먼 곳의 어긋남은 드러나지 않는다.
 */
export function buildMirror(world) {
  const rt = world.own(new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })), cam = new THREE.PerspectiveCamera(), size = new THREE.Vector2(), h = world.height;
  cam.layers.set(1); S.uRefl.value = rt.texture; const n = new THREE.Vector3(), p0 = new THREE.Vector3(), v = new THREE.Vector3(), t = new THREE.Vector3(), rot = new THREE.Matrix4(), look = new THREE.Vector3(), plane = new THREE.Plane(), cp = new THREE.Vector4(), q = new THREE.Vector4(), clear = new THREE.Color();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); const probe = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); probe.frustumCulled = false; probe.renderOrder = -100; world.scene.add(probe);
  probe.onBeforeRender = (gl, scene, camera) => {
    gl.getDrawingBufferSize(size); S.uRes.value.copy(size); if (S.uWet.value < 0.02) return; const w = Math.max(2, size.x >> 1), H = Math.max(2, size.y >> 1); if (rt.width !== w || rt.height !== H) rt.setSize(w, H);
    v.setFromMatrixPosition(camera.matrixWorld); const x = v.x, z = Math.sign(v.z || 1) * Math.min(Math.abs(v.z), 12), k = (h(x + 6, 0) - h(x - 6, 0)) / 12; n.set(-k, 1, 0).normalize(); p0.set(x, h(x, 0), z);
    t.copy(p0).sub(v).reflect(n).negate().add(p0); cam.position.copy(t); rot.extractRotation(camera.matrixWorld); look.set(0, 0, -1).applyMatrix4(rot).add(v); const b = p0.clone().sub(look).reflect(n).negate().add(p0); cam.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); cam.lookAt(b); cam.near = camera.near; cam.far = camera.far; cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix);
    // 거울 면 아래쪽은 잘라 낸다
    plane.setFromNormalAndCoplanarPoint(n, p0).applyMatrix4(cam.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const m = cam.projectionMatrix.elements; q.set((Math.sign(cp.x) + m[8]) / m[0], (Math.sign(cp.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); cp.multiplyScalar(2 / cp.dot(q)); m[2] = cp.x; m[6] = cp.y; m[10] = cp.z + 1 - 0.003; m[14] = cp.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const old = gl.getRenderTarget(), auto = scene.matrixWorldAutoUpdate, a = gl.getClearAlpha(); gl.getClearColor(clear); scene.matrixWorldAutoUpdate = false; gl.setRenderTarget(rt); gl.setClearColor(scene.fog?.color ?? 0, 1); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(old); gl.setClearColor(clear, a); scene.matrixWorldAutoUpdate = auto;
  };
}
