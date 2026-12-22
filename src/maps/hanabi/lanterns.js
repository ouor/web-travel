import * as THREE from 'three';
import { V3, M, cyl, tube } from '../../lib/util.js';
import { label } from './mats.js';

const KIND = {
  fest: { top: '#d3271d', mid: '#fff3dc', text: '祭', fg: '#c01a14' }, red: { top: '#a8140e', mid: '#e0301f', text: '祭', fg: '#fff1d0' }, shrine: { top: '#2a1a12', mid: '#fff0d2', text: '御神燈', fg: '#1c120c' }, hana: { top: '#e85a9a', mid: '#ffe0ea', text: '花火', fg: '#c22a6a' }, blue: { top: '#1f5fae', mid: '#e8f3ff', text: '夏', fg: '#1a4f97' },
};
/** 종이등. 바람에 살짝 흔들린다. 다 단 뒤 build() */
export class Lanterns {
  constructor(world, F, uTime) {
    this.world = world; this.F = F; this.set = {}; this.all = []; const pts = []; for (let i = 0; i <= 18; i++) { const t = i / 18, y = t * 2 - 1; pts.push(new THREE.Vector2(0.075 + 0.1 * Math.sqrt(Math.max(0, 1 - y * y * 0.98)) + (i % 2 ? 0.0045 : 0), y * 0.205)); } const body = new THREE.LatheGeometry(pts, 16);
    const cap = []; for (const s of [-1, 1]) { const g = cyl(0.088, 0.088, 0.03, 16); g.translate(0, s * 0.212 - 0.015, 0); cap.push(g); } const hang = cyl(0.006, 0.006, 0.09, 4); hang.translate(0, 0.22, 0); cap.push(hang);
    const sway = (mat, tag) => { const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey; mat.onBeforeCompile = (s, r) => { prev?.call(mat, s, r); s.uniforms.uTime = uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{vec3 o=instanceMatrix[3].xyz;float a=sin(uTime*1.7+o.x*.9+o.z*.7)*.09+sin(uTime*.6+o.z*.2)*.05;transformed.x+=a*(.3-transformed.y);transformed.z+=cos(uTime*1.3+o.x*.7+o.z)*.05*(.3-transformed.y);}'); }; mat.customProgramCacheKey = () => `sway${tag}|${key.call(mat)}`; return mat; };
    this.body = body; this.caps = cap; this.capMat = sway(world.own(new THREE.MeshStandardMaterial({ color: 0x1c1512, roughness: 0.6 })), 'cap'); this.sway = sway; this.mats = [];
    world.onUpdate(({ T }) => { for (const m of this.mats) m.emissiveIntensity = 0.04 + 1.35 * T.lamp; });
  }
  tex(k) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), q = KIND[k], n = [...q.text].length; c.width = 512; c.height = 256; x.fillStyle = q.mid; x.fillRect(0, 0, 512, 256); x.fillStyle = q.top; x.fillRect(0, 0, 512, 34); x.fillRect(0, 222, 512, 34);
    for (const cx of [128, 384]) label(x, q.text, cx, 128, n > 1 ? 74 : 128, q.fg, { vertical: true, mincho: true, max: 190, gap: 0.98 }); x.fillStyle = 'rgba(70,20,0,.13)'; for (let i = 0; i < 26; i++) x.fillRect(0, i * 9.85, 512, 2.2); const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, 'rgba(50,10,0,.42)'); g.addColorStop(0.45, 'rgba(50,10,0,0)'); g.addColorStop(1, 'rgba(50,10,0,.34)'); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  /** p 는 매다는 점. light 는 등불 지도에 더할 밝기 */
  add(p, kind = 'fest', s = 1, light = 0.34, yaw = this.world.r() * 0.5 - 0.25) { (this.set[kind] ??= []).push(M(p.x, p.y - 0.31 * s, p.z, 0, yaw, 0, s)); this.all.push({ p: V3(p.x, p.y - 0.3 * s, p.z), c: 0xffa95a }); if (light) this.F.light(V3(p.x, p.y - 0.4, p.z), light, kind === 'red' ? 0xff8a4a : 0xffb068, 3.6); }
  /** 두 점 사이에 처진 줄을 걸고 n 개를 단다 */
  string(B, a, b, n, kinds = ['fest'], { sag = 0.35, s = 1, light = 0.34, yaw } = {}) {
    const at = (t) => { const p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); return p; }; B.add(this.F.matte, tube(Array.from({ length: 11 }, (_, i) => at(i / 10)), 0.009, 4), null, 0x1c1814); for (let i = 0; i < n; i++) this.add(at((i + 0.5) / n), kinds[i % kinds.length], s, light, yaw === undefined ? undefined : yaw + (this.world.r() - 0.5) * 0.5);
  }
  build() {
    const caps = []; for (const [k, list] of Object.entries(this.set)) {
      const t = this.tex(k), mat = this.sway(this.world.own(new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffc48a, roughness: 0.9 })), 'body'); this.mats.push(mat); this.inst(this.body, mat, list); caps.push(...list);
    } for (const g of this.caps) this.inst(g, this.capMat, caps);
  }
  inst(g, mat, list) { const m = new THREE.InstancedMesh(g, mat, list.length); list.forEach((q, i) => m.setMatrixAt(i, q)); m.computeBoundingSphere(); this.world.scene.add(m); }
}
