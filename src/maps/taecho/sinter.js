import * as THREE from 'three';
import { clamp, lerp, rng, ss } from '../../lib/util.js';
import { patched } from './look.js';
import { BASINS, POOLS, TERRACES, fb, height, poolPoint, poolQ, vn } from './layout.js';

const TAU = Math.PI * 2;
/** 정점을 쌓아 한 메시로. aS = (둘레 m, 아래로 내려온 m, 물 고인 정도, 그늘) */
class Skin {
  constructor() { this.p = []; this.s = []; this.i = []; }
  /** n 칸 고리를 rows 줄. f(i, j) => [x, y, z, 둘레, 내려온 거리, 물, 그늘] */
  rings(n, rows, f, close = true) { const o = this.p.length / 3, m = close ? n : n + 1; for (let j = 0; j <= rows; j++) for (let i = 0; i < m; i++) { const v = f(i, j); this.p.push(v[0], v[1], v[2]); this.s.push(v[3], v[4], v[5], v[6]); } for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = o + j * m + i, b = o + j * m + ((i + 1) % m), c = a + m, d = b + m; this.i.push(a, b, c, b, d, c); } }
  mesh(world, mat, cast = true) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(this.s, 4)); g.setIndex(this.i); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; world.scene.add(m); return m; }
}

/** 물에 젖은 흰 석회. 세로로 흐른 얼룩, 얇게 흐르는 물, 그릇에 고인 연한 물빛 */
export const sinterMat = (world, uni) => patched(world, uni, 'sinter', { side: THREE.DoubleSide }, { vcommon: 'attribute vec4 aS;varying vec4 vS;', vert: 'vS=aS;', common: 'varying vec4 vS;vec3 gN;float gW,gF;', body: `{vec3 wn=toWorld(normal);float dist=length(vWP-cameraPosition),far=smoothstep(16.,90.,dist);vec3 W=triW(wn);vec4 a=tri(vWP*.17,W),b=tri(vWP*.71,W),e=tri(vWP*1.7,W);float up=smoothstep(.35,.85,wn.y);
 vec2 q=vec2(vS.x*.55,vS.y*.07);vec4 s1=texture2D(uN,q),s2=texture2D(uN,q*vec2(3.1,2.2)+.37);float streak=mix(s1.r*.6+s2.g*.4,a.g,up);
 vec3 c=mix(vec3(.43,.405,.375),vec3(.655,.625,.58),smoothstep(.25,.72,b.b*.2*up+b.g*(.5-.2*up)+b.a*.2+streak*.3));c=mix(c,vec3(.52,.37,.225),smoothstep(.52,.74,streak)*.62);c=mix(c,vec3(.34,.165,.075),smoothstep(.58,.78,s2.r*.55+a.r*.45)*.65*(1.-up*.5));c=mix(c,vec3(.27,.255,.10),smoothstep(.60,.74,a.b*.5+a.r*.5)*.35);
 c*=mix(.36,1.,smoothstep(0.,1.,vS.w))*mix(1.,.72+.36*smoothstep(.2,.62,e.b),up);float wt=vS.z;vec3 pc=mix(vec3(.42,.52,.48),vec3(.16,.40,.385),smoothstep(.2,.75,wt+(a.r-.5)*.5));c=mix(c,pc,smoothstep(.12,.42,wt));
 vec3 g=(triN(vWP*.62,W,.35)*.9+(triN(vWP*1.7,W,.55)*.9+triN(vWP*3.3,W,.2)*.5)*mix(.3,1.,up))*(1.-.5*far)*(1.-smoothstep(.1,.4,wt));float fl=0.;if(up<.95){vec2 f=vec2(vS.x*.9,vS.y*.22-uTime*.35);vec4 h=texture2D(uG,f)-.5,h2=texture2D(uG,f*vec2(2.7,1.9)-vec2(0.,uTime*.22))-.5;fl=(1.-up);vec3 T=normalize(cross(vec3(0.,1.,0.),wn)+1e-4);g+=(T*(h.x+h2.x)+vec3(0.,1.,0.)*(h.y+h2.y)*.6)*.85*fl*(1.-far*.6);}
 vec2 rp=(texture2D(uG,vWP.xz*.3+vec2(uTime*.02,uTime*.013)).xy-.5)*.10;g=mix(g,vec3(rp.x,0.,rp.y),smoothstep(.15,.4,wt));gN=normalize(wn-g);if(wt>.3)gN=normalize(vec3(-rp.x,1.,-rp.y));gW=mix(.30+.4*smoothstep(.45,.6,s2.g),1.,smoothstep(.15,.4,wt));gF=fl;
 diffuseColor.rgb=c;roughnessFactor=mix(.52,.12,smoothstep(.15,.4,wt));normal=normalize((viewMatrix*vec4(gN,0.)).xyz);}`,
  out: '{vec3 V=normalize(vWP-cameraPosition),R=reflect(V,gN);float f=pow(1.-max(dot(-V,gN),0.),3.4);if(vS.z>.3){R.y=abs(R.y)+.02;outgoingLight=mix(outgoingLight,min(sky(normalize(R)),vec3(4.)),(.05+.8*f)*smoothstep(.3,.5,vS.z));}else outgoingLight+=mix(gLo*.5,mix(gLo,gHi,smoothstep(0.,.9,R.y)),smoothstep(-.3,.2,R.y))*(.018+.30*f)*gW;outgoingLight=min(outgoingLight,vec3(1.05));}' });

/** 층층이 넘쳐흐르는 석회 그릇. 테두리는 도톰하고, 벽에는 고드름 같은 주름이 굵어지며 흘러내린다 */
export function buildTerraces(world, mat) {
  TERRACES.forEach((_, k) => {
    const S = new Skin(); for (const b of BASINS) {
      if (b.k !== k) continue; const r = rng(Math.round(b.x * 91 + b.z * 37)), n = Math.round(14 + b.R * 25), o = r() * 50, per = TAU * Math.sqrt(b.rx * b.rz), sill = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return (vn(Math.cos(a) * 3.1 + o, Math.sin(a) * 3.1) - 0.5) * 0.09; });
      const foot = Array.from({ length: n }, (_, i) => { const [x, z] = poolPoint(b, (i / n) * TAU, 1.1); return Math.min(b.y - 0.12, height(x, z) - 0.25); }), flute = Array.from({ length: n }, (_, i) => { const u = (i / n) * per; const f = (w, s) => { const q = u / w + 2.4 * vn(u * 0.7 + s, o); return Math.abs(Math.sin(q * Math.PI)); }; return [f(0.62, 1), f(0.27, 9), vn(u * 1.1 + 40, o)]; });
      // 안쪽 바닥 → 테두리 → 주름진 벽
      S.rings(n, 5, (i, j) => { const a = (i / n) * TAU, q = [0.02, 0.45, 0.72, 0.86, 0.92, 0.955][j], [x, z] = poolPoint(b, a, q); return [x, b.y - 0.045 + (j > 3 ? sill[i] * (j - 3) * 0.4 : 0), z, (i / n) * per, 0, j < 3 ? 1 : j === 3 ? 0.62 : j === 4 ? 0.2 : 0, 1]; });
      const rows = 13, lip = [[0.955, -0.045], [0.972, 0.012], [0.99, 0.04], [1.012, 0.03], [1.03, -0.02], [1.036, -0.085]], L = lip.length - 1, m = b.R * 0.94;
      S.rings(n, rows, (i, j) => {
        const a = (i / n) * TAU, [f1, f2, f3] = flute[i], col = 0.55 * f1 + 0.3 * f2 + 0.15 * f3, y0 = b.y + sill[i]; if (j <= L) { const [k0, dy] = lip[j], [x, z] = poolPoint(b, a, k0 + (j > 2 ? (col - 0.4) * 0.03 * (j - 2) : 0)); return [x, y0 + dy + (j === 2 || j === 3 ? (f2 - 0.5) * 0.02 : 0), z, (i / n) * per, 0, 0, 1]; }
        const t = (j - L) / (rows - L), H = Math.max(0.05, y0 - 0.085 - foot[i]), dn = H * t, grow = ss(0, 0.3, dn), taper = 1 - 0.35 * ss(0.5, 1.6, dn) * (1 - f3), out = -0.24 * ss(0.03, 0.3, dn) * (1.05 - col) * (1 - 0.6 * ss(0.5, 1.3, dn)) + (col - 0.42) * 0.5 * grow * taper + 0.34 * ss(0.4, 1, t) * Math.min(1, H) + 0.055 * Math.sin(dn * 7 + f3 * 9 + f1 * 2) * grow, [x, z] = poolPoint(b, a, 1.036 + (col - 0.4) * 0.09 * (1 - grow) + out / m);
        return [x, y0 - 0.085 - dn, z, (i / n) * per, dn, 0, clamp(0.25 + col * 1.15 + (1 - grow) * 0.5)];
      });
    } S.mesh(world, mat);
  });
  // 층마다 옆에서 올라설 수 있고, 앞에서는 벽이 막는다
  for (const b of BASINS) world.register({ top: b.y - 0.03, bottom: -1e9, inside: (x, z, pad) => poolQ(b, x, z) < 1 + pad / b.R, push(p, R) { const q = poolQ(b, p.x, p.z), lim = 1.02 + R / b.R; if (q >= lim) return; const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || 1e-4, k = Math.min(3, lim / Math.max(q, 0.02)); p.x = b.x + (d < 1e-3 ? 1 : dx) * k; p.z = b.z + dz * k; } }, b.x, b.z, b.R + 0.6);
}

/** 온천을 두른 울퉁불퉁한 흰 테. 얇은 턱이 여러 겹 겹친 모양 */
export function buildRims(world, mat) {
  const big = new Skin(), rest = new Skin(); POOLS.forEach((o, id) => {
    const S = id ? rest : big, per = TAU * Math.sqrt(o.rx * o.rz), n = Math.round(per / (id ? 0.12 : 0.07)), W = 0.75 + 0.75 * o.rim, rows = Math.round((id ? 13 : 32) * (0.7 + 0.3 * o.rim)), m = Math.sqrt(o.rx * o.rz), f = id * 13.7;
    S.rings(n, rows, (i, j) => {
      const a = (i / n) * TAU, v = j / rows, c = Math.cos(a), s = Math.sin(a), wv = 0.55 + 0.9 * fb(c * m * 0.28 + f, s * m * 0.28, 3), d = lerp(-0.42 * Math.min(1, o.rim), W * wv, v), k = 1 + d / m, [x, z] = poolPoint(o, a, k), un = clamp((d + 0.42) / (W * wv + 0.42));
      const lobes = fb(x * 1.7 + f, z * 1.7, 3), nod = 1 - Math.abs(vn(x * 3.3 + f, z * 3.3) * 2 - 1), nod2 = 1 - Math.abs(vn(x * 6.3, z * 6.3 + f) * 2 - 1), st = (un * 4.4 + (lobes - 0.5) * 4.6), fr = st - Math.floor(st), step = (Math.floor(st) + ss(0.62, 0.95, fr)) / 4.4; // 얇은 턱
      const base = o.y - 0.16 + 0.25 * o.rim ** 0.5 * ss(0, 0.32, un + (lobes - 0.5) * 0.35) * (1 - 0.72 * ss(0.45, 1, un)), g = height(x, z), y0 = Math.max(base + (step - un) * 0.17 * o.rim, un > 0.35 ? g + 0.03 : -99) + (nod * 0.05 + nod2 * 0.05 - 0.045) * Math.min(1.2, o.rim) * ss(0, 0.15, un), y = lerp(y0, g - 0.1, ss(0.55, 0.9, un + (nod - 0.5) * 0.12 + (lobes - 0.5) * 0.9));
      return [x, y, z, (i / n) * per, 0.3 + un, 0, clamp(nod * 0.75 + nod2 * 0.7 - 0.12 + (step - un) * 1.5)];
    });
  }); big.mesh(world, mat, false); rest.mesh(world, mat, false);
}
