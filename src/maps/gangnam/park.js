import * as THREE from 'three';
import { gridGeo, noise, rng, ss } from '../../lib/util.js';
import { hanokRoof } from '../../kit/houses.js';
import { Woods } from '../../kit/nature.js';
import { box, cyl, M, rbox, sph, V3 } from './geo.js';
import { ground, height, inPark, PARK } from './layout.js';
import { patch } from './shade.js';

const E = Math.PI / 2;
/** 선정릉: 돌담 너머 솔숲과 봉분. 문으로 들어가 능 앞까지 걸을 수 있다 */
export function buildPark(site) {
  const { world, book } = site, { r, m, batch: B } = world, { x0, x1, z0, z1, gate, tomb: T } = PARK, W = x1 - x0, D = z0 - z1, pathX = (z) => gate + (T.x - gate) * ss(34, 52, -z);
  const f = (v) => v.toFixed(1), grass = patch(new THREE.MeshStandardMaterial({ roughness: 1 }), 'grass', { body: `vec2 p=vWP.xz;float n=fbm2(p*.6),k=n2(p*17.)*.6+n2(p*43.)*.4;vec3 g=mix(vec3(.13,.16,.05),vec3(.30,.27,.10),smoothstep(.3,.7,n));g*=.62+.7*k;
float d=abs(p.x-${f(gate)}-(${f(T.x - gate)})*smoothstep(34.,52.,-p.y))-1.5;d=max(d,-57.-p.y);d=min(d,max(abs(p.y+34.)-1.1,abs(p.x-${f((x0 + x1) / 2)})-${f(W / 2 - 4)}));float s=1.-smoothstep(-.1,.25,d+(n-.5)*.5);g=mix(g,vec3(.36,.30,.22)*(.8+.35*k),s);
diffuseColor.rgb=g*(1.-.25*uWet);bump=vec3(n2(p*31.)-.5,0.,n2(p*31.+9.)-.5)*.35;rgh=1.;` });
  const lim = (v, a, b) => Math.min(Math.max(v, a + 0.01), b - 0.01), o = new THREE.Mesh(gridGeo(130, 138, (u, v) => { const x = x0 + u * W, z = z1 + v * D; return [x, height(lim(x, x0, x1), lim(z, z1, z0)), z]; }), grass); o.receiveShadow = true; world.scene.add(o);

  // ── 사괴석 돌담과 기와
  const roofed = [], wall = (ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 3), alongX = Math.abs(bx - ax) > 0.1, w = L / n;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = ground(x, z); site.add(box(alongX ? w : 0.5, 0.7, alongX ? 0.5 : w), M(x, y - 0.3, z), 0x8f8b82, 0.9); site.add(box(alongX ? w : 0.42, 1.62, alongX ? 0.42 : w), M(x, y + 0.36, z), 0xd8d2c4, 0.95);
      for (let j = 0; j < 5; j++) for (let k = 0; k < 9; k++) { const u = -w / 2 + ((k + 0.5 + (j % 2) * 0.5) * w) / 9.5; site.add(box(alongX ? w / 9.9 : 0.46, 0.27, alongX ? 0.46 : w / 9.9), M(x + (alongX ? u : 0), y + 0.4 + j * 0.3, z + (alongX ? 0 : u)), r.pick([0xb9b2a2, 0xa8a294, 0xc6bfae, 0x97917f, 0xb09a7c]), 0.9); }
      roofed.push([x, y + 1.95, z, alongX ? 0 : E, w]);
    }
    world.addBox((ax + bx) / 2, (az + bz) / 2, alongX ? L / 2 : 0.27, alongX ? 0.27 : L / 2, 0, ground((ax + bx) / 2, (az + bz) / 2) + 3);
  };
  wall(x0, z0, gate - 2.3, z0); wall(gate + 2.3, z0, x1, z0); wall(x0, z1, x0, z0); wall(x1, z1, x1, z0); wall(x0, z1, x1, z1);
  for (const [x, y, z, a, w] of roofed) { const q = M(x, y, z, 0, a); for (const s of [-1, 1]) { site.add(box(w, 0.07, 0.52), q.clone().multiply(M(0, 0.12, s * 0.22, s * 0.5)), 0x3e4248, 0.6); for (let i = 0; i < 10; i++) site.add(cyl(0.05, 0.05, 0.5, 5), q.clone().multiply(M(-w / 2 + ((i + 0.5) * w) / 10, 0.05, s * 0.45, s * -1.07)), 0x4a4f56, 0.55); } site.add(box(w, 0.14, 0.18), q.clone().multiply(M(0, 0.2, 0)), 0x33373c, 0.6); }
  // ── 문
  const gy = ground(gate, z0);
  for (const s of [-1, 1]) { site.add(cyl(0.2, 0.18, 3.1, 12), M(gate + s * 2.05, gy, z0), 0x9c3f2c, 0.7); site.add(cyl(0.3, 0.26, 0.25, 12), M(gate + s * 2.05, gy - 0.05, z0), 0xa9a398, 0.9); world.addCyl(gate + s * 2.05, z0, 0.24, gy + 4); site.add(box(1.7, 2.5, 0.08), M(gate + s * 1.75, gy + 0.1, z0 - 0.95, 0, E), 0x7c3324, 0.7); world.addBox(gate + s * 1.8, z0 - 0.95, 0.08, 0.85, 0, gy + 2.7); }
  site.add(box(4.6, 0.26, 0.24), M(gate, gy + 2.95, z0), 0x3f6e58, 0.7); hanokRoof(B, m, { W: 3.0, D: 1.5, H: 1.25, t0: 0.9, Wg: 1.6, lift: 0.3, seed: 5, eave: 0.7 }, M(gate, gy + 3.1, z0)); world.camBox(gate, 0, z0, 3.2, 1.7, 0, gy + 3, gy + 4.8);
  site.sign(book.text('선정릉', { w: 384, h: 128, bg: '#1d1712', fg: '#efe2c4', serif: true, edge: '#8d6a3c' }), 1.3, 0.44, M(gate, gy + 3.12, z0 + 0.2, 0.08), 0.8); site.add(box(1.42, 0.56, 0.05), M(gate, gy + 2.84, z0 + 0.15, 0.08), 0x2a2019, 0.7);
  site.add(box(1.9, 1.15, 0.12), M(gate - 5.2, gy + 0.7, z0 + 1.1), 0x5a4634, 0.8); for (const s of [-1, 1]) site.add(box(0.1, 1.9, 0.1), M(gate - 5.2 + s * 0.9, gy, z0 + 1.1), 0x4a3828, 0.8); site.sign(book.text('서울 선릉과 정릉', { w: 512, h: 288, bg: '#efe6d2', fg: '#33271a', serif: true, sub: '조선 왕릉 · 밤 산책로 열림' }), 1.76, 1.0, M(gate - 5.2, gy + 1.28, z0 + 1.17), 0.55); world.addBox(gate - 5.2, z0 + 1.1, 1, 0.12, 0, gy + 2);
  site.glow(gate, z0 + 1, '#ffd9a0', 0.7, 4); world.lights.push({ p: V3(gate, gy + 2.7, z0 + 0.5), c: 0xffc98a, i: 1.6, r: 0.3 });
  // ── 홍살문
  { const x = gate, z = -34.5, y = height(x, z), red = 0xb8321f; for (const s of [-1, 1]) { site.add(cyl(0.16, 0.12, 5.6, 10), M(x + s * 2.1, y - 0.1, z), red, 0.6); world.addCyl(x + s * 2.1, z, 0.2, y + 5); } for (const h of [4.5, 5.0]) site.add(box(4.7, 0.13, 0.12), M(x, y + h, z), red, 0.6); for (let i = 0; i < 13; i++) site.add(cyl(0.035, 0.008, 1.15, 6), M(x - 1.86 + i * 0.31, y + 4.45, z), red, 0.6); }
  // ── 정자각: 능 앞 제향 건물
  {
    const x = T.x, z = -51, y = Math.max(height(x - 4, z + 3), height(x + 4, z + 3), height(x, z - 3)); site.add(box(9.4, 1.6, 6.6), M(x, y - 1.1, z), 0xb3ad9f, 0.9); site.add(box(9, 0.06, 6.2), M(x, y + 0.5, z), 0xc9c3b4, 0.85); for (let i = 0; i < 3; i++) site.add(box(2.2, 0.22, 0.4), M(x, y - 0.1 + i * 0.2, z + 4.1 - i * 0.36), 0xa8a294, 0.9);
    for (const a of [-3.6, -1.2, 1.2, 3.6]) for (const b of [-2.2, 2.2]) { site.add(cyl(0.19, 0.17, 3, 12), M(x + a, y + 0.5, z + b), 0x9c3f2c, 0.65); if (b > 0) world.addCyl(x + a, z + b, 0.22, y + 4); }
    site.add(box(7.2, 2.5, 0.1), M(x, y + 0.55, z - 0.9), 0x8d3b2a, 0.75); for (let i = 0; i < 6; i++) { site.add(box(1.06, 2.1, 0.06), M(x - 3 + i * 1.2, y + 0.7, z - 0.82), 0x3f6e58, 0.7); site.add(box(0.9, 1.2, 0.02), M(x - 3 + i * 1.2, y + 1.4, z - 0.78), 0xffd9a0, 0.8, 0.7); }
    for (const b of [-2.2, 2.2]) site.add(box(7.7, 0.3, 0.24), M(x, y + 3.4, z + b), 0x4f8a6c, 0.7); for (const a of [-3.6, 3.6]) site.add(box(0.24, 0.3, 4.6), M(x + a, y + 3.4, z), 0x4f8a6c, 0.7);
    hanokRoof(B, m, { W: 4.9, D: 3.5, H: 2.3, t0: 0.9, Wg: 3.0, lift: 0.5, seed: 12, eave: 1.2 }, M(x, y + 3.6, z)); world.addBox(x, z, 4.7, 3.3, 0, y + 0.55); world.addBox(x, z + 3.75, 1.1, 0.55, 0, y + 0.25); world.addBox(x, z - 2, 3.7, 1.2, 0, y + 3.5); world.camBox(x, 0, z, 5, 3.6, 0, y + 3.4, y + 6.2); world.lights.push({ p: V3(x, y + 2.6, z + 1.4), c: 0xffc07a, i: 1.8, r: 0.4 }); site.glow(x, z + 4, '#ffc98a', 0.6, 6);
  }
  // ── 봉분 둘레의 병풍석, 석물, 곡장
  const stone = [0xb8b2a4, 0xa9a394];
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, x = T.x + Math.cos(a) * (T.r + 0.5), z = T.z + (Math.sin(a) * (T.r + 0.5)) / 1.05; site.add(rbox(2.06, 1.0, 0.34, 0.04, 1), M(x, height(x, z) - 0.16, z, 0, E - a), stone[i % 2], 0.9); }
  world.addCyl(T.x, T.z, T.r + 0.7, height(T.x, T.z) + 0.5);
  for (const s of [-1, 1]) {
    for (const [dx, dz, k] of [[4.6, 9.6, 1.0], [6.6, 11.4, 0.82]]) { const x = T.x + s * dx, z = T.z + dz, y = height(x, z); site.add(rbox(0.62 * k, 1.9 * k, 0.5 * k, 0.1), M(x, y, z, 0, -s * E), stone[0], 0.9); site.add(sph(0.27 * k, 12, 9), M(x, y + 2.1 * k, z), stone[0], 0.9); site.add(box(0.6 * k, 0.16 * k, 0.5 * k), M(x, y + 2.3 * k, z), stone[1], 0.9); world.addCyl(x, z, 0.36, y + 2.2); }
    const x = T.x + s * 3, z = T.z + 9.2, y = height(x, z); site.add(cyl(0.18, 0.1, 2.4, 8), M(x, y, z), stone[0], 0.9); site.add(sph(0.18, 8, 6), M(x, y + 2.5, z), stone[0], 0.9); world.addCyl(x, z, 0.2, y + 2.5);
  }
  {
    const x = T.x, z = T.z + 9, y = height(x, z); site.add(rbox(2.7, 0.3, 1.5, 0.05), M(x, y + 0.42, z), 0xc0baab, 0.8); for (const a of [-1, 1]) for (const b of [-1, 1]) site.add(sph(0.2, 8, 6), M(x + a * 1.05, y + 0.25, z + b * 0.5), stone[1], 0.9); world.addBox(x, z, 1.35, 0.75, 0, y + 0.72);
    const Z = T.z + 11.6, Y = height(x, Z); site.add(rbox(0.85, 0.3, 0.85, 0.05), M(x, Y, Z), stone[0], 0.9); site.add(box(0.3, 0.5, 0.3), M(x, Y + 0.28, Z), stone[0], 0.9); site.add(rbox(0.6, 0.6, 0.6, 0.04), M(x, Y + 0.75, Z), 0xc0baab, 0.85); site.add(box(0.36, 0.36, 0.62), M(x, Y + 0.86, Z), 0xffb765, 0.7, 2.2); site.add(cyl(0.7, 0.2, 0.4, 4), M(x, Y + 1.35, Z, 0, E / 2), stone[1], 0.9); world.addCyl(x, Z, 0.45, Y + 1.8); world.lights.push({ p: V3(x, Y + 1.1, Z + 0.5), c: 0xffb765, i: 1.5, r: 0.6 });
  }
  for (let i = 0; i < 17; i++) { const a = Math.PI + 0.25 + (i / 16) * (Math.PI - 0.5), R = T.r + 4.2, x = T.x + Math.cos(a) * R, z = T.z + Math.sin(a) * R, y = height(x, z); site.add(box(2.4, 1.5, 0.4), M(x, y - 0.3, z, 0, E - a), i % 2 ? 0xb39a80 : 0xa88f76, 0.95); site.add(box(2.45, 0.16, 0.75), M(x, y + 1.2, z, 0, E - a), 0x3e4248, 0.6); world.addBox(x, z, 1.2, 0.25, E - a, y + 1.5); }
  // ── 낮은 바닥등과 소나무
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const z = -30 - (i / 8) * 26, x = pathX(z) + s * 2.1; if (Math.abs(z + 34) < 2 || (z < -46 && Math.abs(x - T.x) < 5)) continue; const y = height(x, z); site.add(cyl(0.06, 0.06, 0.6, 8), M(x, y, z), 0x2c2f33, 0.6); site.add(cyl(0.09, 0.09, 0.09, 10), M(x, y + 0.6, z), 0xffcf90, 0.5, 4); site.glow(x, z, '#ffc27a', 0.4, 2); if (i % 2 === 0) world.lights.push({ p: V3(x, y + 0.9, z), c: 0xffc27a, i: 0.8, r: 0.25 }); }
  site.glow(T.x, T.z + 7, '#ffe0b0', 0.42, 10); for (const s of [-1, 1]) site.glow(T.x + s * 9, T.z, '#cfe0b0', 0.2, 6);
  const woods = new Woods(world), q = rng(77), put = [];
  for (let i = 0; i < 1400 && put.length < 74; i++) { const x = q.range(x0 + 2, x1 - 2), z = q.range(z1 + 2, z0 - 2.5); if (!inPark(x, z) || Math.hypot(x - T.x, z - T.z) < T.r + 6 || (Math.abs(x - T.x) < 9 && z > T.z && z < -38) || Math.abs(x - pathX(z)) < 4.6 || Math.abs(z + 34) < 2.6 || (Math.abs(x - gate) < 6 && z > -33) || noise(x * 0.09, z * 0.09) < 0.3 || put.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3.4)) continue; put.push([x, z]); woods.add('pine', x, z, { variant: put.length % 3, scale: q.range(0.85, 1.25) }); }
  woods.build();
}
