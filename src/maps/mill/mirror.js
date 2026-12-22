import * as THREE from 'three';
import { half, land, LOCK, WH, WL } from './layout.js';
import { S } from './look.js';

const WIDE = 1.12; // 물결로 흔들린 자리가 화면 끝을 벗어나지 않게 조금 넓게 찍는다
const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
/**
 * 운하와 젖은 돌길에 비칠 모습. 본 화면을 그리기 직전에 같은 카메라를 수면 아래로 뒤집어 작게 찍는다. 층 1 에 놓인 것만 나온다.
 * 운하는 부두보다 한 길 낮아 거울 하나로는 어느 한쪽이 뭉개진다. 물의 거울과 길의 거울을 따로 두고 한 장씩 번갈아 찍는다
 * 읽는 쪽(look.js 의 mirrorFind)이 찍은 순간의 행렬과 깊이로 '시선이 실제로 닿는 자리'를 찾으므로, 한두 장 늦어도 비친 것은 제자리에 있다
 */
export function buildMirror(world) {
  const make = (tex, z, m, i, k) => { const rt = world.own(new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })); rt.depthTexture = world.own(new THREE.DepthTexture(640, 360, THREE.UnsignedIntType)); return { rt, k, u: [S[tex], S[z], S[m], S[i]], M: new THREE.Matrix4(), I: new THREE.Matrix4(), p: new THREE.Vector3(0, 1e6, 0), q: new THREE.Quaternion(), y: 1e9, age: 1e9 }; };
  const road = make('uRefl', 'uReflZ', 'uReflM', 'uReflI', 0.4), water = make('uWat', 'uWatZ', 'uWatM', 'uWatI', 0.46), show = (to, a) => { to.u[0].value = a.rt.texture; to.u[1].value = a.rt.depthTexture; to.u[2].value.copy(a.M); to.u[3].value.copy(a.I); }; show(road, road); show(water, water);
  const cam = new THREE.PerspectiveCamera(), size = new THREE.Vector2(); cam.layers.set(1); const n = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), f = new THREE.Vector3(), rot = new THREE.Matrix4(), plane = new THREE.Plane(), cp = new THREE.Vector4(), q = new THREE.Vector4(), clear = new THREE.Color(), full = new THREE.Matrix4();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); const probe = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); probe.frustumCulled = false; probe.renderOrder = -100; world.scene.add(probe);
  const people = (on) => { for (const o of world.avatar ?? []) on ? o.layers.enable(1) : o.layers.disable(1); };
  const shoot = (gl, scene, camera, a, y, cut) => {
    gl.getDrawingBufferSize(size); const w = Math.max(2, Math.round(size.x * a.k)), h = Math.max(2, Math.round(size.y * a.k)), { rt } = a; if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    rot.extractRotation(camera.matrixWorld); f.set(0, 0, -1).applyMatrix4(rot).reflect(n); cam.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); cam.position.set(v.x, 2 * y - v.y, v.z); cam.lookAt(f.add(cam.position)); cam.near = camera.near; cam.far = camera.far; cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix); const m = cam.projectionMatrix.elements; m[0] /= WIDE; m[5] /= WIDE;
    // 수면 아래는 잘라 낸다
    plane.setComponents(0, 1, 0, -cut - 0.01).applyMatrix4(cam.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); q.set((Math.sign(cp.x) + m[8]) / m[0], (Math.sign(cp.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); cp.multiplyScalar(2 / cp.dot(q)); m[2] = cp.x; m[6] = cp.y; m[10] = cp.z + 1 - 0.003; m[14] = cp.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    full.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); a.I.copy(full).invert(); a.M.copy(BIAS).multiply(full); a.p.copy(v); a.q.copy(camera.quaternion); a.y = y; a.age = 0;
    const old = gl.getRenderTarget(), auto = scene.matrixWorldAutoUpdate, al = gl.getClearAlpha(); gl.getClearColor(clear); scene.matrixWorldAutoUpdate = false; gl.setRenderTarget(rt); gl.setClearColor(0, 0); gl.clear(); for (const o of world.outlines ?? []) o.visible = false; people(a === road || Math.abs(v.z) < half(v.x) + 0.6 || Math.abs(world.where?.z ?? 99) < half(world.where?.x ?? 0) + 0.7); gl.render(scene, cam); for (const o of world.outlines ?? []) o.visible = true; gl.setRenderTarget(old); gl.setClearColor(clear, al); scene.matrixWorldAutoUpdate = auto;
  };
  let lit = false; // 조명도 층 1 에 둔다. 조명 수가 본 화면과 같아야 같은 셰이더를 다시 쓴다
  probe.onBeforeRender = (gl, scene, camera) => {
    if (!lit) { lit = true; scene.traverse((o) => o.isLight && o.layers.enable(1)); }
    v.setFromMatrixPosition(camera.matrixWorld); if (world.indoors) return;
    // 가까운 길은 발밑 높이로, 물은 그 구간의 수면으로 찍는다. 높이 날면 물의 거울 하나로, 물에서 멀면 길의 거울 하나로 다 한다
    const g0 = land(v.x, v.z), high = v.y > g0 + 9, near = Math.abs(v.z) < 34, y0 = g0 - 0.02, y1 = v.x > LOCK.x1 && !high ? WH : WL, use = []; if (!high && v.y > y0 + 0.05) use.push([road, y0, near ? Math.min(y0, WL) : y0]); if ((high || near) && v.y > y1 + 0.05) use.push([water, y1, y1]); if (!use.length) return;
    // 비탈에서는 발밑 높이가 장마다 달라지니 조금 어긋난 것은 그대로 쓴다. 오래된 정도에 움직인 정도를 더해 급한 쪽 하나만 찍는다. 캐릭터는 메시가 많아, 보는 이와 캐릭터 사이에 물이 있을 때만 물의 거울에 담는다
    let best = null, top = 0; for (const e of use) { const a = e[0], s = Math.abs(a.y - e[1]) > 0.35 ? 1e3 : ++a.age + Math.abs(a.y - e[1]) * 12 + a.p.distanceTo(v) * 5 + (1 - Math.abs(a.q.dot(camera.quaternion))) * 4e3; if (s > top) { top = s; best = e; } }
    if (top >= 3 + use.length) shoot(gl, scene, camera, ...best); const has = (a) => use.some((e) => e[0] === a && Math.abs(a.y - e[1]) <= 0.35), R = has(road), W = has(water); show(road, R || !W ? road : water); show(water, W || !R ? water : road);
  };
}
