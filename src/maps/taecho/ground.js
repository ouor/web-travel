import * as THREE from 'three';
import { clamp, ss } from '../../lib/util.js';
import { SOIL, patched } from './look.js';
import { BASINS, GEYSER, MUD, NX, NZ, XS, ZS, edge, fb, heights, matK, mid, poolD, shore, terraceK, ventK, vn } from './layout.js';

/** 석회 그릇 가까이인지. 계단 옆 절벽에 흰 얼룩이 튀지 않게 한다 */
const nearBasin = (x, z) => { let k = 0; for (const b of BASINS) { const d = Math.hypot(x - b.x, z - b.z) - b.R; if (d < 1.2) k = Math.max(k, 1 - ss(0, 1.2, d)); } return k; };
/** 발밑 재질의 섞임. [깔개, 석회, 녹, 유황, 용암, 물기, 열] */
export function zones(x, z, y, sl) {
  const n = fb(x * 0.07 + 40, z * 0.07, 3), n2 = fb(x * 0.052 + 9, z * 0.052 - 4, 3), pd = poolD(x, z), md = poolD(x, z, MUD), tk = terraceK(x, z) * nearBasin(x, z), vs = ventK(x, z), vk = vs * (1 - 0.9 * ss(0.32, 0.7, sl)) /* 비탈에 번진 노란 얼룩은 나무처럼 읽혀서 녹만 남긴다 */, gd = Math.hypot(x - GEYSER.x, z - GEYSER.z), sd = z - shore(x), m = matK(x, z) * (1 - ss(0.55, 1.1, sl)), hill = ss(0.25, 0.8, sl), near = 1 - ss(0.3, 2.6, pd);
  const sint = Math.max(1 - ss(0.8, 2.6, pd + (n - 0.5) * 2), tk * 0.72, 0.9 * (1 - ss(1.6, 4.6, gd + (n - 0.5) * 3)), ss(0.6, 0.74, n) * 0.42 * (1 - hill), vk * 0.42), rust = clamp(ss(0.53, 0.66, n2 + (n - 0.5) * 0.35 + (fb(x * 0.21, z * 0.21 + y * 0.3, 2) - 0.5) * 0.22) * (0.4 + 0.45 * hill) + vs * 0.4 + (1 - ss(1.4, 3.6, Math.hypot(x - 8.2, (z - 4.6) * 0.8))) * 0.75) * (1 - near) * (1 - m * 0.8) * (1 - 0.45 * ss(0.76, 0.9, edge(x, z)));
  const heat = Math.max(1 - ss(0.8, 3.3, pd + (n - 0.5) * 1.5), 0.85 * (1 - ss(2.5, 7, gd)), tk * 0.55), lava = clamp(0.3 + 0.55 * hill + (n - 0.5) * 0.9 - m * 0.4 + (sd < 10 ? 0.2 : 0)) * (1 - near * 0.8), wet = Math.max(1 - ss(0.1, 1.5, pd), md < 1 ? 1 : 0, m * 0.42, 1 - ss(0.3, 1.1, y), tk * 0.7);
  return [m * (1 - vk * 0.6) * ss(0.7, 1.7, pd + (n - 0.5) * 1.6) * ss(2.2, 4.4, gd + (n - 0.5) * 2), Math.max(sint * (sd < 4 ? 0.4 : 1), pd < 0 ? 1 : 0), rust, vk * (0.5 + 0.75 * fb(x * 0.45, z * 0.45 + y * 0.4, 2)) + (n2 > 0.66 ? 0.1 : 0), lava, wet, heat];
}

export function buildGround(world, uni, hide) {
  const H = heights(), P = new Float32Array(NX * NZ * 3), Nn = new Int8Array(NX * NZ * 4), A = new Uint8Array(NX * NZ * 4), B = new Uint8Array(NX * NZ * 4);
  for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
    const x = XS[i], z = ZS[j], y = H[k], a = Math.max(0, i - 1), b = Math.min(NX - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(NZ - 1, j + 1), gx = (H[j * NX + b] - H[j * NX + a]) / (XS[b] - XS[a]), gz = (H[d * NX + i] - H[c * NX + i]) / (ZS[d] - ZS[c]), l = 127 / Math.hypot(gx, gz, 1);
    P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; Nn[k * 4] = -gx * l; Nn[k * 4 + 1] = l; Nn[k * 4 + 2] = -gz * l;
    if (edge(x, z) < 1.25) { const q = zones(x, z, y, Math.hypot(gx, gz)); A.set([q[0] * 255, q[1] * 255, q[2] * 255, q[3] * 255], k * 4); B.set([q[4] * 255, q[5] * 255, q[6] * 255, (1 - ss(0.5, 2.3, Math.abs(x - mid(z) + (vn(x * 0.35, z * 0.35) - 0.5) * 1.6))) * 255], k * 4); } else { const n = fb(x * 0.012, z * 0.012 + 5, 3); A[k * 4 + 2] = ss(0.46, 0.72, n) * 118; B[k * 4] = 190; }
  }
  const at = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(Nn, 4, true), aA: new THREE.BufferAttribute(A, 4, true), aB: new THREE.BufferAttribute(B, 4, true) };
  const mat = patched(world, uni, 'ground', {}, { vcommon: 'attribute vec4 aA,aB;varying vec4 vA;varying vec4 vB;', vert: 'vA=aA;vB=aB;', common: `varying vec4 vA;varying vec4 vB;${SOIL}float gW;vec3 gN;`,
    body: `{vec3 wn=toWorld(normal);float dist=length(vWP-cameraPosition),far=smoothstep(20.,120.,dist);vec3 c,bp,W=triW(wn);float ro;soil(vWP,vA,vB.xyz,far,c,ro,bp,gW,W);
 vec4 pt=texture2D(uN,vWP.xz*vec2(.35,.09)+.2);float pa=vB.w*vA.x*smoothstep(.3,.62,pt.r+vB.w*.22);c=mix(c,vec3(.215,.215,.052)*(.72+.5*pt.g),pa*.62);bp*=1.-.45*pa;
 float sea=smoothstep(.25,-.5,vWP.y);c=mix(c,vec3(.10,.085,.055),sea*.7);diffuseColor.rgb=c;roughnessFactor=ro;gN=normalize(wn-bp*mix(1.05,.35,far));normal=normalize((viewMatrix*vec4(gN,0.)).xyz);
 vec4 hv=texture2D(uN,vWP.xz*.31);diffuseColor.rgb*=.80+.4*smoothstep(.25,.75,hv.g);}`,
    out: 'if(gW>.05){vec3 V=normalize(vWP-cameraPosition),R=reflect(V,gN);R.y=abs(R.y);float f=pow(1.-max(dot(-V,gN),0.),4.);outgoingLight+=mix(gLo,gHi,smoothstep(0.,.8,R.y))*(.02+.34*f)*gW;}outgoingLight=min(outgoingLight,vec3(1.));' });
  const cx = [0, 124, 202, 280, NX - 1], cz = [0, 120, 240, 360, 480, 580, NZ - 1];
  for (let q = 0; q < cz.length - 1; q++) for (let p = 0; p < cx.length - 1; p++) {
    const i0 = cx[p], i1 = cx[p + 1], j0 = cz[q], j1 = cz[q + 1], ix = new Uint32Array((i1 - i0) * (j1 - j0) * 6), box = new THREE.Box3(), v = new THREE.Vector3(); let n = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const a = j * NX + i; box.expandByPoint(v.set(XS[i], H[a], ZS[j])); if (i < i1 && j < j1 && !(H[a] < -9 && H[a + 1] < -9 && H[a + NX] < -9 && H[a + NX + 1] < -9)) { ix[n++] = a; ix[n++] = a + NX; ix[n++] = a + 1; ix[n++] = a + 1; ix[n++] = a + NX; ix[n++] = a + NX + 1; } }
    if (!n) continue; const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(new THREE.BufferAttribute(ix.subarray(0, n), 1)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; world.scene.add(m);
    const lo = []; for (let j = j0; j < j1; j += 2) for (let i = i0; i < i1; i += 2) { const a = j * NX + i, b = a + Math.min(2, i1 - i), dj = Math.min(2, j1 - j) * NX; if (H[a] < -9 && H[b] < -9 && H[a + dj] < -9 && H[b + dj] < -9) continue; lo.push(a, a + dj, b, b, a + dj, b + dj); } const g2 = world.own(new THREE.BufferGeometry()); for (const k in at) g2.setAttribute(k, at[k]); g2.setIndex(lo); g2.boundingBox = box; g2.boundingSphere = g.boundingSphere; const L = [m, g, g2]; hide.low.push(L); world.onUpdate(({ camera }) => { m.geometry = L[1] = box.distanceToPoint(camera.position) > 48 ? g2 : g; }); world.own(g); // 멀거나 물에 비칠 때 쓰는 성긴 땅
  }
}
