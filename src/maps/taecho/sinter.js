import * as THREE from 'three';
import { clamp, lerp, rng, ss } from '../../lib/util.js';
import { patched } from './look.js';
import { BASINS, POOLS, TERRACES, fb, height, poolPoint, poolQ, vn } from './layout.js';

const TAU = Math.PI * 2;
/** 정점을 쌓아 한 메시로. aS = (둘레 m, 아래로 내려온 m, 물 고인 정도, 그늘) */
class Skin {
  constructor() { this.p = []; this.s = []; this.i = []; this.lo = []; }
  /** n 칸 고리를 rows 줄. f(i, j) => [x, y, z, 둘레, 내려온 거리, 물, 그늘] */
  rings(n, rows, f, close = true, keep = null) { const o = this.p.length / 3, m = close ? n : n + 1; for (let j = 0; j <= rows; j++) for (let i = 0; i < m; i++) { const v = f(i, j); this.p.push(v[0], v[1], v[2]); this.s.push(v[3], v[4], v[5], v[6]); } for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { if (keep && !keep(i)) continue; const a = o + j * m + i, b = o + j * m + ((i + 1) % m), c = a + m, d = b + m; this.i.push(a, b, c, b, d, c); }
    for (let j = 0; j < rows; j += 2) for (let i = 0; i < n; i += 2) { if (keep && !keep(i) && !keep(i + 1)) continue; const e = Math.min(2, rows - j) * m, a = o + j * m + i, b = o + j * m + (i + 2 >= n && close ? 0 : Math.min(i + 2, m - 1)), c = a + e, d = b + e; this.lo.push(a, b, c, b, d, c); } } // 물에 비칠 때 쓰는 성긴 면
  mesh(world, mat, hide, cast = true) { const g = world.own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(this.s, 4)); g.setIndex(this.i); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; world.scene.add(m); const g2 = world.own(new THREE.BufferGeometry()); for (const k in g.attributes) g2.setAttribute(k, g.attributes[k]); g2.setIndex(this.lo); hide.low.push([m, g, g2]); return m; }
}

/** 물에 젖은 흰 석회. 세로로 흐른 얼룩, 얇게 흐르는 물, 그릇에 고인 연한 물빛 */
export const sinterMat = (world, uni) => patched(world, uni, 'sinter', { side: THREE.DoubleSide }, { vcommon: 'attribute vec4 aS;varying vec4 vS;', vert: 'vS=aS;', common: 'varying vec4 vS;vec3 gN;float gW,gF;', body: `{vec3 wn=toWorld(normal);float dist=length(vWP-cameraPosition),far=smoothstep(16.,90.,dist);vec3 W=triW(wn);vec4 a=tri(vWP*.17,W),b=tri(vWP*.71,W),e=tri(vWP*1.7,W);float up=smoothstep(.35,.85,wn.y);
 vec2 q=vec2(vS.x*.55,vS.y*.07);vec4 s1=texture2D(uN,q),s2=texture2D(uN,q*vec2(3.1,2.2)+.37);float streak=mix(s1.r*.6+s2.g*.4,a.g,up);
 vec3 c=mix(vec3(.50,.462,.41),vec3(.735,.69,.62),smoothstep(.25,.72,b.b*.2*up+b.g*(.5-.2*up)+b.a*.2+streak*.3));c=mix(c,vec3(.52,.37,.225),smoothstep(.52,.74,streak)*.62);c=mix(c,vec3(.34,.165,.075),smoothstep(.58,.78,s2.r*.55+a.r*.45)*.65*(1.-up*.5));c=mix(c,vec3(.27,.255,.10),smoothstep(.60,.74,a.b*.5+a.r*.5)*.35);
 c=mix(c*vec3(.92,.80,.66),c,smoothstep(.15,.7,vS.w));c*=mix(.26,1.,smoothstep(.05,.95,vS.w))*mix(1.,.72+.36*smoothstep(.2,.62,e.b),up);float wt=vS.z;vec3 pc=mix(vec3(.40,.55,.50),vec3(.13,.43,.41),smoothstep(.2,.75,wt+(a.r-.5)*.5));c=mix(c,pc,smoothstep(.12,.42,wt));
 vec3 g=(triN(vWP*.62,W,.35)*.9+(triN(vWP*1.7,W,.55)*.9+triN(vWP*3.3,W,.2)*.5)*mix(.3,1.,up))*(1.-.5*far)*(1.-smoothstep(.1,.4,wt));g+=normalize(cross(vec3(0.,1.,0.),wn)+1e-4)*(texture2D(uG,vec2(vS.x*1.15,vS.y*.09)).x+texture2D(uG,vec2(vS.x*.47,vS.y*.05)+.4).x-1.)*2.3*(1.-up)*step(.001,vS.y)*(1.-.6*far);float fl=0.,sh=smoothstep(.50,.62,texture2D(uN,vec2(vS.x*.13+.2,vS.y*.018)).g)*smoothstep(.0,.05,vS.w);if(up<.95){vec2 f=vec2(vS.x*.9,vS.y*.22-uTime*.35);vec4 h=texture2D(uG,f)-.5,h2=texture2D(uG,f*vec2(2.7,1.9)-vec2(0.,uTime*.22))-.5;fl=(1.-up);vec3 T=normalize(cross(vec3(0.,1.,0.),wn)+1e-4);g*=1.-.45*sh;g+=(.35+.9*sh)*(T*(h.x+h2.x)+vec3(0.,1.,0.)*(h.y+h2.y)*.6)*.85*fl*(1.-far*.6);}
 vec2 rp=(texture2D(uG,vWP.xz*.3+vec2(uTime*.02,uTime*.013)).xy-.5)*.10;g=mix(g,vec3(rp.x,0.,rp.y),smoothstep(.15,.4,wt));gN=normalize(wn-g);if(wt>.3)gN=normalize(vec3(-rp.x,1.,-rp.y));gW=mix(.25+.75*sh,1.,smoothstep(.15,.4,wt));gF=fl*sh;{float w1=texture2D(uN,vec2(vS.x*1.3,vS.y*.16-uTime*.22)).a;c=mix(c,c*vec3(.86,.95,.97)+vec3(.10,.12,.12)*smoothstep(.55,.8,w1),sh*(1.-wt)*.75);}
 diffuseColor.rgb=c;roughnessFactor=mix(.52,.12,smoothstep(.15,.4,wt));normal=normalize((viewMatrix*vec4(gN,0.)).xyz);}`,
  out: '{vec3 V=normalize(vWP-cameraPosition),R=reflect(V,gN);float f=pow(1.-max(dot(-V,gN),0.),3.4);if(vS.z>.3){R.y=abs(R.y)+.02;outgoingLight=mix(outgoingLight,min(sky(normalize(R)),vec3(4.)),(.05+.8*f)*smoothstep(.3,.5,vS.z));}else outgoingLight+=mix(gLo*.5,mix(gLo,gHi,smoothstep(0.,.9,R.y)),smoothstep(-.3,.2,R.y))*(.018+.30*f)*gW;outgoingLight=min(outgoingLight,vec3(1.05));}' });

/** 둘레를 폭이 제각각인 주름으로 나눈다. [주름 안의 볼록함, 주름 번호별 난수 둘] */
function folds(r, n, per, lo, hi) { const w = []; let sum = 0; while (sum < per) { const v = r.range(lo, hi); w.push([v, r(), r()]); sum += v; } const o = []; let j = 0, s = 0; for (let i = 0; i < n; i++) { const q = (i / n) * sum; while (j < w.length - 1 && q > s + w[j][0]) s += w[j++][0]; o.push([Math.sin(Math.PI * clamp((q - s) / w[j][0])) ** 0.7, w[j][1], w[j][2], w[j][0]]); } return o; }

/** 층층이 넘쳐흐르는 석회 그릇. 입술은 둥글게 부풀고, 그 밑으로 길이가 제각각인 주름 커튼이 매달리며, 발치는 치맛자락처럼 퍼져 땅과 아래 그릇에 녹아든다 */
export function buildTerraces(world, mat, hide) {
  TERRACES.forEach((_, k) => {
    const S = new Skin(), mine = BASINS.filter((b) => b.k === k), under = (b, x, z) => { let y = height(x, z); for (const q of mine) if (q.y < b.y - 0.1 && q.y > y && Math.abs(x - q.x) < q.R && Math.abs(z - q.z) < q.R && poolQ(q, x, z) < 0.98) y = q.y - 0.05; return y; };
    for (const b of mine) {
      const r = rng(Math.round(b.x * 91 + b.z * 37)), m = Math.sqrt(b.rx * b.rz), per = TAU * m, n = Math.max(26, Math.round(per / 0.145)), o = r() * 50, A = folds(r, n, per, 0.26, 0.9), B = folds(r, n, per, 0.4, 1.1), sill = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return (vn(Math.cos(a) * 3.1 + o, Math.sin(a) * 3.1) - 0.5) * 0.1; });
      const foot = Array.from({ length: n }, (_, i) => { const [x, z] = poolPoint(b, (i / n) * TAU, 1 + 0.42 / m); return Math.min(b.y - 0.1, under(b, x, z) - 0.06); }), bare = foot.map((y) => b.y - y > 0.13);
      S.rings(n, 4, (i, j) => { const a = (i / n) * TAU, q = [0.02, 0.6, 0.8, 0.9, 1 - 0.1 / m][j], [x, z] = poolPoint(b, a, j > 2 ? 1 - [0.2, 0.1][j - 3] / m : q); return [x, b.y - 0.045 + (j > 3 ? sill[i] * 0.4 : 0), z, (i / n) * per, 0, [1, 0.95, 0.62, 0.3, 0][j], 1]; });
      const lip = [[-0.12, -0.045], [-0.05, 0.03], [0.04, 0.055], [0.13, 0.015], [0.185, -0.08], [0.165, -0.2]], L = lip.length - 1, rows = L + 9;
      S.rings(n, rows, (i, j) => {
        const a = (i / n) * TAU, [f, la, aa] = A[i], [g, , ga] = B[i], y0 = b.y + sill[i]; if (j <= L) { const [e, dy] = lip[j], [x, z] = poolPoint(b, a, 1 + (e + (j > 1 ? (f - 0.5) * 0.13 * (j - 1) / 4 : 0)) / m); return [x, y0 + dy, z, (i / n) * per, 0, 0, j > 4 ? 0.72 + 0.28 * f : 1]; }
        const t = (j - L) / (rows - L), H = Math.max(0.02, y0 - 0.2 - foot[i]), dn = H * t ** 1.12, len = la < 0.42 ? 0.22 + la * 1.9 : 9, hang = 1 - ss(len * 0.7, len, dn), on = ss(0, 0.28, dn); // 어떤 주름은 중간에서 끊겨 고드름처럼 매달린다
        const out = lerp(0.165, -0.04, ss(0, 0.3, dn)) + 0.05 * dn + (f - 0.5) * 0.13 * (1 - on) + f * (0.18 + 0.2 * aa) * on * hang + (0.14 + 0.2 * ga) * g * ss(0.3, 0.85, t) * Math.min(1, H) + 0.34 * Math.min(1, H * 0.8) * t ** 3.4 + 0.03 * Math.sin(dn * 5.5 + la * 20) * on, [x, z] = poolPoint(b, a, 1 + out / m);
        return [x, y0 - 0.2 - dn, z, (i / n) * per, dn, 0, clamp((0.34 + 0.75 * Math.max(f * hang, g * ss(0.3, 0.85, t))) * (0.6 + 0.4 * ss(0.05, 0.5, dn)) + (hang < 0.5 && f > 0.3 ? 0 : 0.06))];
      }, true, (i) => bare[i] || bare[(i + 1) % n]);
    } const t = TERRACES[k], x = t.x + t.dx * 5, z = t.z + t.dz * 5, m = S.mesh(world, mat, hide), L = hide.low.at(-1), fine = L[1]; world.onUpdate(({ camera }) => { m.geometry = L[1] = Math.hypot(camera.position.x - x, camera.position.z - z) > 42 ? L[2] : fine; }); // 멀리서는 성긴 면으로 충분하다
  });
  // 층마다 옆에서 올라설 수 있고, 앞에서는 벽이 막는다
  for (const b of BASINS) world.register({ top: b.y - 0.03, bottom: -1e9, inside: (x, z, pad) => poolQ(b, x, z) < 1 + pad / b.R, push(p, R) { const q = poolQ(b, p.x, p.z), lim = 1.06 + (R + 0.1) / b.R; if (q >= lim) return; const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || 1e-4, k = Math.min(3, lim / Math.max(q, 0.02)); p.x = b.x + (d < 1e-3 ? 1 : dx) * k; p.z = b.z + dz * k; } }, b.x, b.z, b.R + 0.6);
}

/** 온천을 두른 울퉁불퉁한 흰 테. 얇은 턱이 여러 겹 겹친 모양 */
export function buildRims(world, mat, hide) {
  const big = new Skin(), rest = new Skin(); POOLS.forEach((o, id) => {
    const S = id ? rest : big, per = TAU * Math.sqrt(o.rx * o.rz), n = Math.round(per / (id ? 0.12 : 0.07)), W = 0.75 + 0.75 * o.rim, rows = Math.round((id ? 13 : 32) * (0.7 + 0.3 * o.rim)), m = Math.sqrt(o.rx * o.rz), f = id * 13.7;
    S.rings(n, rows, (i, j) => {
      const a = (i / n) * TAU, v = j / rows, c = Math.cos(a), s = Math.sin(a), wv = 0.55 + 0.9 * fb(c * m * 0.28 + f, s * m * 0.28, 3), d = lerp(-0.42 * Math.min(1, o.rim), W * wv, v), k = 1 + d / m, [x, z] = poolPoint(o, a, k), un = clamp((d + 0.42) / (W * wv + 0.42));
      const lobes = fb(x * 1.7 + f, z * 1.7, 3), nod = 1 - Math.abs(vn(x * 3.3 + f, z * 3.3) * 2 - 1), nod2 = 1 - Math.abs(vn(x * 6.3, z * 6.3 + f) * 2 - 1), st = (un * 4.4 + (lobes - 0.5) * 4.6), fr = st - Math.floor(st), step = (Math.floor(st) + ss(0.62, 0.95, fr)) / 4.4; // 얇은 턱
      const base = o.y - 0.16 + 0.25 * o.rim ** 0.5 * ss(0, 0.32, un + (lobes - 0.5) * 0.35) * (1 - 0.72 * ss(0.45, 1, un)), g = height(x, z), y0 = Math.max(base + (step - un) * 0.17 * o.rim, un > 0.35 ? g + 0.03 : -99) + (nod * 0.05 + nod2 * 0.05 - 0.045) * Math.min(1.2, o.rim) * ss(0, 0.15, un), y = lerp(y0, g - 0.22, ss(0.55, 0.9, un + (nod - 0.5) * 0.12 + (lobes - 0.5) * 0.9 + 0.7 * ss(0.55, 0.95, un)));
      return [x, y, z, (i / n) * per, 0.3 + un, 0, clamp(nod * 0.75 + nod2 * 0.7 - 0.12 + (step - un) * 1.5)];
    });
  }); big.mesh(world, mat, hide, false); rest.mesh(world, mat, hide, false);
}
