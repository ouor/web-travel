import * as THREE from 'three';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const A = V(), B = V(), C = V(), T = V(), K = V(), to = V(), pole = V(), upper = V(), lower = V(), along = V(), out = V(), a = V(), b = V(), c = V(), m = new THREE.Matrix4(), n = new THREE.Matrix4(), par = Q(), arc = Q(), flat = Q(), want = Q();

/** rest 를 dir 로 보내면서 손등(원래 위쪽)이 up 을 향하게 하는 회전 */
function facing(o, rest, dir, up) {
  a.copy(rest).normalize(); c.crossVectors(a, UP).normalize(); b.crossVectors(c, a); m.makeBasis(a, b, c);
  a.copy(dir).normalize(); c.crossVectors(a, up).normalize(); b.crossVectors(c, a); n.makeBasis(a, b, c); return o.setFromRotationMatrix(n.multiply(m.transpose()));
}
/** 앉았을 때 두 손을 허벅지에 얹는다. 팔다리 길이를 그때그때 재므로 체형이 달라도 맞는다. weight(side): 0~1 */
export function restHands(humanoid, S, yaw, weight) {
  humanoid.normalizedHumanBonesRoot.updateWorldMatrix(true, true);
  for (const [side, s] of [['left', 1], ['right', -1]]) {
    const k = weight(side); if (k < 0.01) continue; const N = (x) => humanoid.getNormalizedBoneNode(side + x), ua = N('UpperArm'), la = N('LowerArm'), hand = N('Hand'), th = N('UpperLeg'), kn = N('LowerLeg'); if (!ua || !la || !hand || !th || !kn) continue;
    ua.getWorldPosition(A); la.getWorldPosition(B); hand.getWorldPosition(C); th.getWorldPosition(T); kn.getWorldPosition(K); const l1 = A.distanceTo(B), l2 = B.distanceTo(C);
    along.subVectors(K, T).normalize(); out.set(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(s); // 몸의 바깥쪽
    to.lerpVectors(T, K, 0.6).addScaledVector(UP, 0.085 * S).addScaledVector(out, 0.012 * S).sub(A);
    const d = THREE.MathUtils.clamp(to.length(), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.985), x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); to.normalize();
    pole.copy(out).multiplyScalar(0.75).addScaledVector(along, -0.8).addScaledVector(UP, -0.3); pole.addScaledVector(to, -pole.dot(to)).normalize(); // 팔꿈치는 바깥 뒤쪽으로
    upper.copy(to).multiplyScalar(x).addScaledVector(pole, h); lower.copy(to).multiplyScalar(d).sub(upper);
    const set = (node, world) => { node.parent.getWorldQuaternion(par).invert(); node.quaternion.slerp(want.copy(par).multiply(world), k); node.updateWorldMatrix(false, true); };
    ua.getWorldQuaternion(arc); a.copy(la.position).normalize().applyQuaternion(arc); set(ua, arc.premultiply(want.setFromUnitVectors(a, upper.normalize())));
    ua.getWorldQuaternion(arc); // 아래팔은 위팔을 따라 꺾인 방향과 손등이 위로 가는 방향의 중간. 손목 한 곳만 비틀리지 않는다
    lower.normalize(); a.copy(hand.position).normalize().applyQuaternion(arc); arc.premultiply(want.setFromUnitVectors(a, lower)); set(la, arc.slerp(facing(flat, hand.position, lower, UP), 0.6));
    along.addScaledVector(out, -0.22).addScaledVector(UP, -0.12); set(hand, facing(flat, hand.position, along, UP));
  }
}
