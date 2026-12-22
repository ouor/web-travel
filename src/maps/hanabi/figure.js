import * as THREE from 'three';
import { V3, M, box, cyl, gridGeo, sph, tube } from '../../lib/util.js';

// 유카타 차림의 사람. 몸은 하나로 합친 형상이고, 팔·머리·발은 정점마다 적힌 부위 번호(aP.x)를 보고 셰이더가 움직인다.
// aP.y 는 색칠 자리: 0 살, 1 유카타, 2 허리띠, 3 머리카락, 4 검정, 5 나막신, 6 흰색, 7 손에 든 것, 8 볼
// aP.z 는 조건부 부품: 0 늘 보임, 1 여자 머리(올림), 2 짧은 머리, 3 단발, 4 부채, 5 사과사탕, 6 복주머니, 7 북채, 8 머리띠, 9 꽃비녀
const PART = { body: 0, head: 1, armL: 2, foreL: 3, armR: 4, foreR: 5, footL: 6, footR: 7 };
const SH = [0.165, 1.27, 0], EL = [0.215, 1.03, 0.02], NECK = 1.36;

/** q: 둥근 면을 나누는 정도. 몇백 명이 나오므로 멀리서 티 나지 않을 만큼만 쓴다 */
export function figure(sit) {
  const pos = [], nor = [], tag = [], add = (g, part, slot, when = 0, m = null) => { g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); if (!g.attributes.normal) g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); tag.push(PART[part], slot, when); } };
  const S = (part, slot, x, y, z, a, b = a, c = a, when = 0, rx = 0, ry = 0, rz = 0, n = 7) => add(sph(1, n, Math.max(5, n - 3)), part, slot, when, M(x, y, z, rx, ry, rz, [a, b, c]));
  const ring = (rows, slot, seg = 14) => add(gridGeo(seg, rows.length - 1, (u, v) => { const [y, rx, rz, cz = 0] = rows[Math.round(v * (rows.length - 1))], a = u * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); return [Math.sign(s) * Math.abs(s) ** 0.86 * rx, y, cz + Math.sign(c) * Math.abs(c) ** 0.86 * rz]; }, { orient: (v) => { const r = rows[Math.round(v * (rows.length - 1))]; return [0, r[0], r[3] ?? 0]; } }), 'body', slot);
  const upper = [[0.86, 0.155, 0.128], [0.98, 0.138, 0.112], [1.1, 0.15, 0.116], [1.22, 0.166, 0.112], [1.29, 0.158, 0.098], [1.335, 0.105, 0.075], [1.365, 0.06, 0.055]];
  if (!sit) ring([[0.1, 0.155, 0.125], [0.12, 0.17, 0.135], [0.4, 0.165, 0.13], [0.68, 0.172, 0.14], ...upper], 1);
  else {
    ring([[0.74, 0.17, 0.15], ...upper], 1);
    // 무릎을 세워 앉은 자락: 엉덩이 → 무릎 → 발목으로 휜 납작한 통
    const path = [[0.83, -0.1, 0.17, 0.1], [0.86, 0.06, 0.18, 0.115], [0.98, 0.24, 0.165, 0.098], [1.08, 0.36, 0.15, 0.085], [1.0, 0.44, 0.145, 0.075], [0.88, 0.47, 0.15, 0.07], [0.79, 0.49, 0.155, 0.075]];
    add(gridGeo(11, path.length - 1, (u, v) => { const i = Math.round(v * (path.length - 1)), [y, z, w, h] = path[i], a = u * Math.PI * 2, p0 = path[Math.max(0, i - 1)], p1 = path[Math.min(path.length - 1, i + 1)], dy = p1[0] - p0[0], dz = p1[1] - p0[1], l = Math.hypot(dy, dz) || 1; return [Math.cos(a) * w, y + (Math.sin(a) * h * dz) / l, z - (Math.sin(a) * h * dy) / l]; }, { orient: (v) => { const i = path[Math.round(v * (path.length - 1))]; return [0, i[0], i[1]]; } }), 'body', 1);
  }
  // 깃과 허리띠, 뒤의 매듭
  for (const [s, d] of [[-1, 0], [1, 0.005]]) add(tube([V3(s * 0.075, 1.36, 0), V3(s * 0.055, 1.3, 0.09 + d), V3(-s * 0.01, 1.2, 0.118 + d), V3(-s * 0.06, 1.12, 0.118 + d)], 0.017, 4), 'body', 6); S('body', 0, 0, 1.33, 0.05, 0.05, 0.075, 0.035);
  ring([[0.93, 0.15, 0.124], [0.94, 0.155, 0.129], [1.08, 0.157, 0.13], [1.09, 0.152, 0.125]], 2); for (const [x, y, z, a, b, c, rz] of [[-0.075, 1.06, -0.16, 0.085, 0.052, 0.03, 0.35], [0.075, 1.06, -0.16, 0.085, 0.052, 0.03, -0.35], [0, 1.05, -0.165, 0.03, 0.035, 0.035, 0], [-0.045, 0.95, -0.155, 0.032, 0.09, 0.02, -0.25], [0.045, 0.95, -0.155, 0.032, 0.09, 0.02, 0.25]]) S('body', 2, x, y, z, a, b, c, 0, 0, 0, rz);
  // 머리: 앞(+z)에 동그란 눈과 볼
  const hy = 1.53; add(cyl(0.045, 0.042, 0.1, 10), 'head', 0, 0, M(0, NECK - 0.03, 0)); S('head', 0, 0, hy, 0.005, 0.118, 0.128, 0.118, 0, 0, 0, 0, 14); S('head', 0, 0, hy - 0.02, 0.121, 0.012, 0.01, 0.012);
  for (const s of [-1, 1]) { S('head', 0, s * 0.117, hy - 0.01, 0, 0.02, 0.03, 0.02); S('head', 4, s * 0.045, hy + 0.012, 0.1115, 0.0135, 0.02, 0.008, 0, -0.05, s * 0.36); S('head', 6, s * 0.041, hy + 0.02, 0.1195, 0.0045, 0.006, 0.003); add(tube([V3(s * 0.027, hy + 0.049, 0.114), V3(s * 0.046, hy + 0.054, 0.108), V3(s * 0.064, hy + 0.047, 0.098)], 0.0036, 3), 'head', 3); S('head', 8, s * 0.068, hy - 0.028, 0.094, 0.02, 0.013, 0.008, 0, 0, s * 0.62); }
  add(tube([V3(-0.021, hy - 0.05, 0.111), V3(0, hy - 0.058, 0.1145), V3(0.021, hy - 0.05, 0.111)], 0.0036, 3), 'head', 8);
  // 머리카락: 공통 두건과 앞머리, 그리고 세 가지 모양
  add(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), 'head', 3, 0, M(0, hy + 0.012, -0.013, -0.42, 0, 0, [0.131, 0.137, 0.129])); for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.27; S('head', 3, Math.sin(a) * 0.103, hy + 0.085 - Math.abs(i - 3) * 0.006, Math.cos(a) * 0.098, 0.03, 0.042, 0.02, 0, -0.35, a, (i - 3) * -0.1, 6); }
  S('head', 3, 0, hy + 0.135, -0.075, 0.068, 0.06, 0.068, 1); S('head', 3, 0, hy - 0.03, -0.075, 0.1, 0.09, 0.062, 1); S('head', 3, 0, hy + 0.02, -0.03, 0.128, 0.1, 0.112, 2); S('head', 3, 0, hy - 0.035, -0.045, 0.132, 0.115, 0.098, 3); for (const s of [-1, 1]) { S('head', 3, s * 0.112, hy - 0.03, 0.045, 0.012, 0.06, 0.014, 1); S('head', 3, s * 0.114, hy - 0.05, 0.02, 0.024, 0.085, 0.055, 3); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; S('head', 7, 0.075 + Math.cos(a) * 0.022, hy + 0.125 + Math.sin(a) * 0.022, -0.02, 0.016, 0.016, 0.008, 9); } S('head', 6, 0.075, hy + 0.125, -0.012, 0.01, 0.01, 0.01, 9); add(new THREE.TorusGeometry(0.128, 0.014, 5, 16), 'head', 6, 8, M(0, hy + 0.065, -0.004, Math.PI / 2 - 0.12, 0, 0, [1, 0.98, 1.4]));
  // 팔: 소매가 넓고 아래로 처진다
  for (const [s, up, fo] of [[1, 'armL', 'foreL'], [-1, 'armR', 'foreR']]) {
    const a = V3(s * SH[0], SH[1], 0), b = V3(s * EL[0], EL[1], EL[2]), h = V3(s * 0.225, 0.83, 0.07), to = (t) => b.clone().lerp(h, t);
    add(tube([a.clone().add(V3(-s * 0.04, 0.03, 0)), a, a.clone().lerp(b, 0.5), b, to(0.12)], [0.035, 0.062, 0.06, 0.058, 0.05], 8), up, 1); S(up, 1, s * 0.15, 1.275, 0, 0.055, 0.05, 0.06); add(tube([to(-0.08), b, to(0.35), to(0.72)], [0.04, 0.056, 0.064, 0.072], 8), fo, 1);
    for (const e of [0.012, -0.022]) add(gridGeo(3, 3, (u, v) => { const p = to(u * 0.72); return [p.x + e * s * (0.6 + Math.sin(v * 3)), p.y - v * 0.02, p.z - 0.05 - v * 0.15 * (0.55 + 0.45 * u)]; }, { orient: () => [0, 1, 0] }), fo, 1);
    add(tube([to(0.6), to(0.92)], [0.027, 0.022], 6), fo, 0); S(fo, 0, h.x, h.y - 0.02, h.z + 0.012, 0.024, 0.042, 0.032); S(fo, 0, h.x - s * 0.02, h.y - 0.005, h.z + 0.034, 0.01, 0.024, 0.011); add(cyl(0.013, 0.013, 0.4, 7), fo, 5, 7, M(h.x, h.y - 0.02, h.z - 0.04, Math.PI / 2 - 0.1));
    if (s < 0) { add(new THREE.CylinderGeometry(0.115, 0.115, 0.004, 14), fo, 7, 4, M(h.x, h.y, h.z + 0.2)); add(box(0.014, 0.008, 0.16), fo, 5, 4, M(h.x, h.y - 0.008, h.z + 0.07)); add(cyl(0.005, 0.005, 0.2, 5), fo, 5, 5, M(h.x, h.y - 0.02, h.z + 0.02, 1.2)); S(fo, 7, h.x, h.y + 0.06, h.z + 0.215, 0.045, 0.045, 0.045, 5); }
    else { S(fo, 7, h.x, h.y - 0.14, h.z + 0.015, 0.055, 0.06, 0.04, 6); add(tube([V3(h.x - 0.03, h.y - 0.1, h.z), V3(h.x, h.y - 0.015, h.z + 0.02), V3(h.x + 0.03, h.y - 0.1, h.z)], 0.004, 4), fo, 6, 6); }
  }
  for (const [s, f] of [[1, 'footL'], [-1, 'footR']]) { const y = sit ? 0.72 : 0, z = sit ? 0.55 : 0.02, x = s * 0.075; S(f, 0, x, y + 0.07, z + 0.02, 0.036, 0.03, 0.08); if (!sit) add(cyl(0.03, 0.035, 0.14, 8), f, 0, 0, M(x, 0.07, 0)); add(box(0.082, 0.022, 0.21), f, 5, 0, M(x, y + 0.028, z + 0.02)); for (const q of [-0.05, 0.055]) add(box(0.078, 0.03, 0.024), f, 5, 0, M(x, y, z + 0.02 + q)); add(tube([V3(x - 0.035, y + 0.055, z), V3(x, y + 0.1, z + 0.06), V3(x + 0.035, y + 0.055, z)], 0.007, 4), f, 7); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(tag, 3)); if (sit) g.translate(0, -0.72, 0); return g;
}

/** 자세 셰이더. dy 는 앉은 형상을 내린 높이 */
export const DEFORM = (dy) => /* glsl */`
attribute vec3 aP; attribute vec4 aA,aH,aO; varying vec3 vLoc,vObi; varying float vSlot,vPat; varying vec4 vHair;
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);} mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);} mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
bool shown(float w,float flags,float hair){ if(w<.5)return true; if(w<3.5)return abs(w-hair)<.5; return mod(floor(flags/exp2(floor(w+.5)-4.)+.001),2.)>.5; }
// aA: 동작, 위상, 세기, 난수 / aH: 머리색, 머리 모양 / aO: 띠색, 무늬 + 가진 물건 * 10
void pose(inout vec3 p,inout vec3 n){
  float mode=floor(aA.x+.5),ph=aA.y,am=aA.z,sd=aA.w,t=uTime,part=floor(aP.x+.5); const float D=${dy.toFixed(3)};
  vLoc=p-vec3(0.,D,0.); float flags=floor(aO.w/10.+.001); if(!shown(aP.z,flags,aH.w)){p=vec3(0.,1.1+D,0.);return;}
  float side=(part==2.||part==3.)?1.:-1.; vec3 sh=vec3(side*${SH[0]},${SH[1]}+D,0.),el=vec3(side*${EL[0]},${EL[1]}+D,${EL[2]});
  float X=.04*sin(t*.9+sd*9.),Z=.08,E=.32,hx=.03*sin(t*.7+sd*20.),hy=.35*sin(t*.23+sd*40.)*sin(t*.11+sd*7.),bob=0.,tw=0.;
  if(mode<.5){ float s=sin(ph); X=-side*s*.42*am; E=.3+.18*am; bob=abs(cos(ph))*.018*am; tw=s*.07*am; hy*=1.-.5*am; }
  else if(mode<1.5){ if(side<0.){X=.75+.05*sin(t*.6+sd*9.);E=1.25+.28*sin(t*5.+sd*30.);Z=.12;}else{X=.55;E=1.2;Z=-.05;} hx=-.33+.05*sin(t*.4+sd*11.); hy*=.6; } // 하늘을 보며 부채질
  else if(mode<2.5){ float b=ph,k=floor(mod(b,4.)),f=smoothstep(0.,.55,fract(b)); float a0=k<1.?1.:k<2.?-1.:k<3.?0.:.5, a1=k<1.?-1.:k<2.?0.:k<3.?.5:1.; float q=mix(a0,a1,f)*side; X=1.75+.65*q; E=.75-.35*q; Z=.32+.12*q; if(k>1.5&&k<2.5&&fract(b)<.6){Z=-.1;E=1.1;X=1.3;} bob=abs(sin(b*3.1416))*.03; tw=.18*sin(b*1.5708); hx=-.05; hy=.2*sin(b*1.5708); } // 봉오도리
  else if(mode<3.5){ X=side<0.?1.05+.06*sin(t*1.1+sd*8.):.35; E=side<0.?1.55:.6; Z=side<0.?-.12:.05; hx=.08+.05*sin(t*.8+sd*6.); } // 먹을 것을 들고
  else if(mode<4.5){ float s=sin(t*(2.6+sd)+side*1.3+sd*20.); X=.85+.16*s; E=.75+.2*s; Z=-.04+.05*s; hx=.22; hy*=.5; bob=.008*s; } // 노점 주인
  else if(mode<5.5){ float b=ph*2.+(side>0.?.5:0.); float s=pow(abs(sin(b*3.1416)),.6); X=1.15+.95*s; E=.55+.5*s; Z=.12; hx=.05; } // 큰북
  else { X=.95+.05*sin(t*.5+sd*5.); E=.62; Z=-.1; hx=-.36+.05*sin(t*.35+sd*13.); hy*=.7; } // 무릎을 안고 올려다보기
  if(part==3.||part==5.){ mat3 m=rx(-E); p=m*(p-el)+el; n=m*n; }
  if(part>1.5&&part<5.5){ mat3 m=rz(side*Z)*rx(-X); p=m*(p-sh)+sh; n=m*n; }
  if(part==1.){ vec3 c=vec3(0.,${NECK}+D,0.); mat3 m=ry(hy)*rx(hx); p=m*(p-c)+c; n=m*n; }
  if(part>5.5){ float o=part>6.5?3.1416:0.; if(mode<.5){ p.z+=sin(ph+o)*.15*am; p.y+=max(0.,cos(ph+o))*.05*am; } else if(mode>1.5&&mode<2.5) p.y+=max(0.,sin(ph*3.1416+o))*.05; }
  else { if(mode<.5&&part==0.){ float k=clamp((.75+D-p.y)*1.4,0.,1.); p.z+=sin(ph)*.07*am*k*sign(p.x+.0001)*smoothstep(0.,.08,abs(p.x)); } p.y+=bob; mat3 m=ry(tw); p=m*p; n=m*n; }
}`;
/** 색칠: 자리 번호와 무늬 번호로 유카타 무늬(줄, 꽃, 삼잎, 물결)를 그린다 */
export const PAINT = /* glsl */`
{ float s=floor(vSlot+.5); vec3 b=vColor.rgb,c=vec3(1.),L=vLoc;
  if(s<.5) c=vec3(.80,.52,.38);
  else if(s<1.5){ c=b; vec2 q=vec2(atan(L.x,L.z)*.16,L.y); float lu=dot(b,vec3(.3,.6,.1)); vec3 a=lu>.35?mix(b,vObi,.75):mix(vec3(.85,.83,.8),b,.12); float pt=floor(vPat+.5);
    if(pt==1.) c=mix(b,a,smoothstep(.62,.7,abs(fract(q.x*16.)-.5)*2.)*.8);
    else if(pt==2.){ vec2 g=q*13.;g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g)-.5;float r=length(f),an=atan(f.y,f.x+1e-5); c=mix(b,a,smoothstep(.03,-.03,r-.3-.09*cos(an*5.))); c=mix(c,vec3(1.,.8,.3),smoothstep(.1,.06,r)); }
    else if(pt==3.){ vec2 g=q*6.5;g.x+=.5*mod(floor(g.y),2.);vec2 i=floor(g),f=fract(g)-.5;f+=vec2(sin(i.x*7.+i.y*3.),cos(i.y*5.))*.12;float r=length(f),an=atan(f.y,f.x+1e-5); vec3 fc=mod(i.x+i.y,2.)<.5?a:vObi; c=mix(b,fc,smoothstep(.03,-.03,r-.3-.05*cos(an*6.))); }
    else if(pt==4.){ vec2 g=q*18.; float l=min(min(abs(fract(g.x)-.5),abs(fract(g.x*.5+g.y*.866)-.5)),abs(fract(g.x*.5-g.y*.866)-.5)); c=mix(a,b,smoothstep(.03,.09,l)); }
    else if(pt==5.){ float w=abs(fract(q.y*14.+sin(q.x*46.)*.22)-.5); c=mix(a,b,smoothstep(.08,.14,w)); } }
  else if(s<2.5) c=vObi; else if(s<3.5) c=vHair.rgb; else if(s<4.5) c=vec3(.03,.022,.02); else if(s<5.5) c=vec3(.42,.27,.15); else if(s<6.5) c=vec3(.93,.91,.87); else if(s<7.5) c=mix(vObi,vec3(.85,.1,.1),.6); else c=vec3(.78,.3,.22);
  diffuseColor.rgb=c; }`;
