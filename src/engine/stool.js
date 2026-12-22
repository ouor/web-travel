import * as THREE from 'three';
import { V3 } from '../lib/util.js';

/** 의자가 없는 곳에서 꺼내 앉는 접이식 간이의자. 윗면이 y=1 인 크기로 만들고 앉는 높이에 맞춰 늘인다 */
export function makeStool() {
  const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0x8a6440, roughness: 0.7 }), cloth = new THREE.MeshStandardMaterial({ color: 0x4d6152, roughness: 0.95, side: THREE.DoubleSide });
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); }, bar = (a, b, r) => { const d = b.clone().sub(a), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().normalize()); const c = new THREE.CylinderGeometry(r, r, d.length(), 10); c.applyQuaternion(q).translate(...a.clone().add(b).multiplyScalar(0.5).toArray()); return c; };
  for (const x of [-0.42, 0.42]) { const s = Math.sign(x) * 0.035; add(bar(V3(x + s, 0, -0.42), V3(x + s, 0.97, 0.38), 0.032), wood); add(bar(V3(x - s, 0, 0.42), V3(x - s, 0.97, -0.38), 0.032), wood); }
  for (const z of [-0.38, 0.38]) add(bar(V3(-0.5, 0.97, z), V3(0.5, 0.97, z), 0.034), wood); for (const z of [-0.36, 0.36]) add(bar(V3(-0.42, 0.07, z), V3(0.42, 0.07, z), 0.024), wood);
  const seat = new THREE.PlaneGeometry(0.8, 0.8, 8, 12).rotateX(-Math.PI / 2), p = seat.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 1.005 - 0.055 * Math.cos((p.getZ(i) / 0.4) * Math.PI * 0.5)); seat.computeVertexNormals(); add(seat, cloth);
  g.visible = false; return g;
}
