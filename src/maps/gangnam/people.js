import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../lib/util.js';
import { box, cyl, Herd, M, rbox, sph, V3 } from './geo.js';
import { ALLEY, CROSS, ground, MAIN, PLAZA } from './layout.js';
import { patch } from './shade.js';
import { canWalkX, canWalkZ } from './signal.js';

// 팔다리: 0 몸, 1·2 다리, 3·4 팔. 칠: 0 피부, 1 윗옷, 2 아래옷, 3 머리, 4 신발, 5 가방, 7 휴대폰 불빛
// 얼굴은 만들지 않는다. 어설픈 얼굴은 불쾌해 보이므로 옷 색이 살짝 도는 짙은 실루엣으로 두고, 카메라에 가까우면 사라진다
const part = (geo, m, limb, pivot, slot) => {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m ?? M()), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([limb, pivot, slot], i * 3);
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.setAttribute('aP', new THREE.BufferAttribute(a, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); return g;
};
const lathe = (pts, seg = 12, sz = 0.72) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg); g.scale(1, 1, sz); return g; };
/** 1.68m 키의 단순한 사람. kind: 0 바지와 재킷, 1 긴 머리와 치마, 2 코트와 배낭 */
function body(kind) {
  const g = [], hip = 0.86, skirt = kind === 1;
  for (const [s, L] of [[-1, 1], [1, 2]]) { const x = s * 0.085; g.push(part(cyl(skirt ? 0.045 : 0.058, skirt ? 0.062 : 0.082, hip - 0.09, 8), M(x, 0.08, 0), L, hip, skirt ? 0 : 2), part(box(0.085, 0.075, 0.2), M(x, 0, 0.035), L, hip, 4)); }
  if (skirt) g.push(part(lathe([[0.22, 0.52], [0.2, 0.62], [0.15, 0.86], [0.125, 0.98]], 14), null, 0, 0, 2)); else g.push(part(lathe([[0.02, 0.78], [0.14, 0.8], [0.155, 0.88], [0.14, 0.98]]), null, 0, 0, 2));
  const top = kind === 2 ? [[0.19, 0.55], [0.18, 0.7], [0.155, 0.95], [0.165, 1.12], [0.178, 1.27], [0.15, 1.36], [0.06, 1.42]] : [[0.155, 0.9], [0.145, 1.0], [0.158, 1.14], [0.17, 1.27], [0.14, 1.36], [0.055, 1.41]]; g.push(part(lathe(top, 14, 0.78), null, 0, 0, 1));
  for (const [s, L] of [[-1, 3], [1, 4]]) { const x = s * 0.182; g.push(part(cyl(0.036, 0.052, 0.5, 7), M(x + s * 0.02, 0.86, 0, 0, 0, s * 0.05), L, 1.33, 1), part(sph(0.054, 8, 6), M(x, 1.335, 0), L, 1.33, 1), part(sph(0.04, 7, 5), M(x + s * 0.035, 0.83, 0), L, 1.33, 0)); }
  g.push(part(cyl(0.045, 0.045, 0.1, 8), M(0, 1.38, 0), 0, 0, 0), part(sph(0.128, 14, 10), M(0, 1.535, 0.006, 0, 0, 0, [0.95, 1.06, 0.98]), 0, 0, 0));
  // 머리카락은 얼굴 앞을 비운 껍질
  g.push(part(new THREE.SphereGeometry(0.148, 14, 6, 0, 6.3, 0, 1.42), M(0, 1.548, -0.008, -0.08, 0, 0, [0.97, 1.05, 1.02]), 0, 0, 3), part(new THREE.SphereGeometry(0.147, 10, 5, Math.PI - 0.25, Math.PI + 0.5, 1.25, 1.0), M(0, 1.548, -0.006, 0, 0, 0, [0.97, 1.05, 1.02]), 0, 0, 3));
  if (skirt) g.push(part(lathe([[0.1, 1.16], [0.142, 1.28], [0.146, 1.42], [0.138, 1.56]], 10, 0.55), M(0, 0, -0.068), 0, 0, 3), part(rbox(0.06, 0.2, 0.26, 0.025), M(0.26, 0.86, 0), 0, 0, 5), part(box(0.012, 0.52, 0.016), M(0.2, 1.02, 0, 0, 0, 0.22), 0, 0, 5));
  if (kind === 2) g.push(part(rbox(0.29, 0.4, 0.15, 0.05), M(0, 0.93, -0.18), 0, 0, 5)); if (kind === 0) g.push(part(box(0.06, 0.11, 0.008), M(0.235, 0.82, 0.075, -0.9), 4, 1.33, 7));
  return mergeGeometries(g);
}
const peopleMat = () => patch(new THREE.MeshStandardMaterial({ roughness: 0.85, vertexColors: true }), 'people', {
  vhead: 'attribute vec3 aP;attribute vec3 aW;attribute vec3 aTop,aBot,aMix;varying float vG;flat varying float vNr;',
  // aW: 걸음 위상, 걷는 정도(0~1), 휴대폰 보는 정도
  vbody: `float w=sin(aW.x),am=aW.y*.52,an=0.,sl=aP.z,id=aP.x;if(id>.5&&id<1.5)an=w*am;else if(id<2.5&&id>1.5)an=-w*am;else if(id>2.5&&id<3.5)an=-w*am*.8;else if(id>3.5)an=mix(w*am*.8,-.95,aW.z);
if(id>.5){float y=transformed.y-aP.y;if(id<2.5&&y<-.42){float k=max(0.,(id<1.5?-1.:1.)*cos(aW.x))*aW.y;transformed.z-=(-y-.42)*k*.8;}float c=cos(an),s=sin(an);transformed.yz=vec2(aP.y+y*c-transformed.z*s,transformed.z*c+y*s);}
else transformed.y+=abs(cos(aW.x))*.022*aW.y;
vG=0.;vNr=smoothstep(2.3,3.1,distance(cameraPosition.xz,instanceMatrix[3].xz));vec3 tone=vec3(.016,.018,.026)+mix(vec3(dot(aTop,vec3(.3,.6,.1))),aTop,.6)*.09;
vColor.rgb=sl<6.5?tone:vec3(.6,.75,1.);if(sl>6.5)vG=aW.z*1.6;`,
  head: 'varying float vG;flat varying float vNr;', body: 'if(fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>vNr)discard;add+=diffuseColor.rgb*vG+diffuseColor.rgb*pow(1.-max(dot(gN,gV),0.),3.)*uSkyLo*.5;rgh=.85;',
});
const TOP = [0x1d2026, 0x2c3444, 0x6f7680, 0xd9d4c8, 0xb79b73, 0x7a2f34, 0x37503f, 0x9db4c8, 0xe9e6e0, 0x4a3a5c, 0xc4703a, 0x8a8f63, 0xd8a6b0], BOT = [0x1b1d22, 0x232c3f, 0x3a4a63, 0x55504a, 0x8b8272, 0x16171a, 0xb9ad98, 0x2e3038];

/** 보도를 오가는 사람들. 신호를 지키고, 플레이어와 부딪히지 않게 비켜 간다 */
export function buildPeople(site) {
  const { world } = site, r = rng(909), list = [];
  const base = (o) => list.push({ kind: Math.floor(r() * 3), v0: r.range(1.05, 1.6), v: 1, ph: r() * 6.28, dodge: 0, yaw: 0, sc: r.range(0.92, 1.08), gap: r.range(0.3, 1.5), phone: r() < 0.22 ? 1 : 0, amt: 1, ...o });
  // x 방향: 테헤란로 양쪽. 강남역과 삼성역 쪽이 붐빈다
  for (let i = 0; i < 210; i++) { const k = r(), x = k < 0.42 ? r.range(-330, -150) : k < 0.62 ? r.range(150, 332) : r.range(-150, 150); base({ ax: 'x', s: x, d: r() < 0.5 ? 1 : -1, lane: (r() < 0.5 ? 1 : -1) * r.range(21.5, 25.7), lo: -333, hi: 333 }); }
  // z 방향: 교차로를 건너 옆길로
  for (let i = 0; i < 84; i++) { const c = r() < 0.5 ? 0 : r() < 0.55 ? 3 : r() < 0.5 ? 1 : 2, C = CROSS[c]; base({ ax: 'z', c, s: r.range(-86, 86), d: r() < 0.5 ? 1 : -1, lane: C.x + (r() < 0.5 ? 1 : -1) * (C.w + r.range(3.6, 7.6)), lo: -88, hi: 88 }); }
  for (let i = 0; i < 34; i++) base({ ax: 'z', c: -1, s: r.range(ALLEY.z1 + 2, -29), d: r() < 0.5 ? 1 : -1, lane: ALLEY.x + r.range(-1.7, 1.7), lo: ALLEY.z1 + 2, hi: -23, bounce: true, v0: r.range(0.7, 1.2) });
  // 서 있는 사람들: 만남의 장소, 골목, 광장
  const stand = (x, z, yaw, o = {}) => base({ ax: '', x, z, yaw, v0: 0, v: 0, amt: 0, phone: r() < 0.55 ? 1 : 0, ...o }), pair = (x, z) => { const a = r() * 6.28; for (const s of [0, Math.PI]) stand(x + Math.sin(a + s) * 0.45, z + Math.cos(a + s) * 0.45, a + s + Math.PI, { phone: 0 }); };
  for (const [x, z] of [[-228, -25.6], [-226.6, -24.2], [-228, 24.6], [-293, 25.4], [-168, 19.6], [-169.4, 19.5], [-175, -19.7], [3, 19.6], [-22, -19.6], [176, 19.6], [161, -19.6], [204, -31], [-104, -24.6]]) stand(x, z, r() * 6.28);
  for (const [x, z] of [[-217, -44], [-213.2, -60], [-216.6, -73], [-292, -24.5], [198, -36], [216, -34], [226, -31], [-118, 25.4], [68, -25.2]]) pair(x, z);
  for (let i = 0; i < 16; i++) base({ ax: 'x', s: r.range(PLAZA.x0 + 3, PLAZA.x1 - 2), d: r() < 0.5 ? 1 : -1, lane: r.range(-41, -29), lo: PLAZA.x0 + 2, hi: PLAZA.x1 - 1, bounce: true, plaza: true, v0: r.range(0.7, 1.2) });

  const mat = peopleMat(), C = new THREE.Color(); for (const p of list) { p.top = C.set(r.pick(TOP)).toArray(); p.bot = C.set(r.pick(BOT)).toArray(); p.mix = [r(), r(), r()]; }
  const sets = [0, 1, 2].map((k) => new Herd(world.folk, body(k), mat, list.filter((p) => p.kind === k), { aTop: (p) => p.top, aBot: (p) => p.bot, aMix: (p) => p.mix, aW: (p) => [p.ph, p.amt, k === 0 ? p.phone : 0] }, { far: 190, shadow: 40, close: 1.7 }));
  const dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.34, 14).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float a=max(0.,1.-length(u));gl_FragColor=vec4(0.,0.,0.,a*.6);}' }), list.length); dots.frustumCulled = false; dots.renderOrder = 2; world.folk.add(dots);

  /** 연석 앞에 다다랐는데 지금 건널 수 없으면 참. gap: 사람마다 다른 멈춤 거리 */
  const at = (p, line) => { const g = (line - p.d * p.gap - p.s) * p.d; return g > -0.15 && g < 0.25; };
  const blocked = (p) => { if (p.plaza || p.c < 0) return false; if (p.ax === 'x') return CROSS.some((c, i) => at(p, c.x - p.d * c.w) && !canWalkX(i)); return at(p, -p.d * MAIN) && !canWalkZ(p.c); };
  const crossing = (p) => (p.ax === 'x' ? !p.plaza && CROSS.some((c) => Math.abs(p.s - c.x) < c.w) : p.c >= 0 && Math.abs(p.s) < MAIN);
  const q = new THREE.Quaternion(), Y = V3(0, 1, 0), pos = V3(), sc = V3(), mx = new THREE.Matrix4();
  const update = (dt, P) => {
    for (const p of list) {
      if (p.ax) {
        let want = p.v0, side = 0; if (crossing(p)) want = Math.max(1.6, p.v0 + 0.25); else if (blocked(p)) want = 0;
        if (P) { const px = p.ax === 'x' ? p.s : p.lane, pz = p.ax === 'x' ? p.lane : p.s, dx = P.x - px, dz = P.z - pz, f = (p.ax === 'x' ? dx : dz) * p.d, l = p.ax === 'x' ? dz : dx; if (f > -0.7 && f < 3.2 && Math.abs(l) < 0.95) { side = l > 0 ? -1 : 1; if (f < 0.75 && f > 0 && Math.abs(l - p.dodge) < 0.5) want = 0.15; } }
        p.dodge += (side - p.dodge) * Math.min(1, dt * 2.2); p.v += (want - p.v) * Math.min(1, dt * (want ? 5 : 12)); p.s += p.d * p.v * dt;
        if (p.bounce) { if (p.s > p.hi) p.d = -1; if (p.s < p.lo) p.d = 1; } else if (p.s > p.hi) p.s = p.lo; else if (p.s < p.lo) p.s = p.hi;
        if (p.ax === 'x') { p.x = p.s; p.z = p.lane + p.dodge; } else { p.x = p.lane + p.dodge; p.z = p.s; }
        const wy = p.ax === 'x' ? (p.d > 0 ? Math.PI / 2 : -Math.PI / 2) : p.d > 0 ? 0 : Math.PI; p.yaw += Math.atan2(Math.sin(wy - p.yaw), Math.cos(wy - p.yaw)) * Math.min(1, dt * 6); p.ph += p.v * dt * 4.3; p.amt = Math.min(1, p.v / 0.9);
      }
      p.y = ground(p.x, p.z);
    }
    list.forEach((p, i) => dots.setMatrixAt(i, mx.makeTranslation(p.x, p.y + 0.02, p.z))); dots.instanceMatrix.needsUpdate = true;
  };
  const pose = (p) => mx.compose(pos.set(p.x, p.y, p.z), q.setFromAxisAngle(Y, p.yaw), sc.setScalar(p.sc));
  world.onUpdate(({ dt, player, live, camera, people }) => {
    if (!people) return;
    update(Math.min(dt, 0.05), live ? player.pos : null); for (const h of sets) h.update(camera, pose); if (!live) return; const P = player.pos;
    for (const p of list) { const dx = P.x - p.x, dz = P.z - p.z, d = Math.hypot(dx, dz); if (d < 0.42 && d > 1e-4 && Math.abs(P.y - p.y) < 1) { P.x = p.x + (dx / d) * 0.42; P.z = p.z + (dz / d) * 0.42; } }
  });
}
