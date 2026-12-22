import * as THREE from 'three';
import { NOISE, U, WPOS_V } from '../../lib/materials.js';
import { CORNER, CROSS, HILL_GLSL, LANE, MAIN, PLAZA, ALLEY } from './layout.js';

/** 맵 전체가 함께 쓰는 유니폼. 밤거리의 빛은 실제 조명 대신 미리 구운 빛 지도(uLM)로 비춘다 */
export const S = {
  uLamp: { value: 1 }, uWet: { value: 1 }, uLM: { value: null }, uLMr: { value: new THREE.Vector4() },
  uRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uReflPx: { value: 640 }, uFogC: { value: new THREE.Color() }, uFogD: { value: 0 },
};
const F = (v) => Number(v).toFixed(3);

export const CITY = /* glsl */`
uniform float uLamp,uWet,uTime;uniform sampler2D uLM;uniform vec4 uLMr;uniform vec3 uSkyHi,uSkyLo,uSunDir,uSunCol;
${NOISE}${HILL_GLSL}
vec3 cityLight(vec3 p,vec3 n){vec2 q=(p.xz+n.xz*1.8-uLMr.xy)*uLMr.zw;float h=p.y-hill(p.x);
 return texture2D(uLM,q).rgb*exp(-max(h-3.5,0.)*.13)*(.7+.3*n.y)*uLamp;}
float cx(float a,float lo,float hi,float w){w=max(w*.7,1e-4);return smoothstep(lo-w,lo+w,a)*(1.-smoothstep(hi-w,hi+w,a));}
/* 창과 차체에 비치는 모습: 길 건너편 건물 띠. 시선이 실제로 닿는 자리로 그리므로 고개를 돌려도 비친 것이 세상에 붙어 있다. bl 1 이면 창 하나하나가 뭉개진다 */
vec3 cityEnv(vec3 p,vec3 d,float bl){
 float day=1.-uLamp,g=hill(p.x),sg=d.z<0.?-1.:1.,W=max(31.,sg*p.z+30.),t=(W-sg*p.z)/max(abs(d.z),.004);
 vec3 sky=mix(uSkyLo,uSkyHi,pow(smoothstep(0.,.75,max(d.y,0.)),.62))+uSunCol*pow(max(dot(d,uSunDir),0.),24.)*.25*day,haze=mix(uSkyLo,uSkyHi,.12);
 vec3 h=p+d*t;float u=h.x,b=floor(u/21.),y=h.y-hill(clamp(h.x,-560.,560.)),H=22.+70.*h12(vec2(b,7.+sg)),far=1.-exp(-t*t*2.2e-5);
 vec2 c=vec2(u/2.4,y/3.7),q=floor(c),f=fract(c),fw=fwidth(c);float soft=max(bl,smoothstep(.25,.7,max(fw.x,fw.y)));
 float w=mix(cx(f.x,.12,1.,fw.x)*cx(f.y,.28,1.,fw.y),.63,soft),L=mix(step(h12(q+b),.42),.42,soft);
 vec3 wall=mix(uSkyLo*(.22+.3*h12(vec2(b,3.))),vec3(.02,.022,.035),uLamp),lit=mix(mix(vec3(1.,.74,.45),vec3(.78,.9,1.),h12(q*1.7+b)),vec3(.9,.82,.72),soft)*.55*uLamp*L;
 vec3 o=mix(wall,mix(sky*.45,lit,uLamp),w*.8);float e=fwidth(y)+.05+bl*7.;o=mix(o,sky,smoothstep(H-e,H+e,y));o=mix(o,mix(sky,haze,smoothstep(.5,0.,d.y)),far);
 if(d.y<0.){float tg=max(p.y-g,0.)/max(-d.y,1e-3);vec3 gp=p+d*min(tg,t);vec3 road=mix(uSkyLo*.24,cityLight(vec3(gp.x,hill(gp.x),gp.z),vec3(0.,1.,0.))*.16+uSkyLo*.12,uLamp);float s=.15+bl*3.;o=mix(o,road,smoothstep(s,-s,y));}
 return o;}
`;
const VARY = 'varying vec3 vWP;varying vec3 vWN;';
const uni = (s) => Object.assign(s.uniforms, S, { uTime: U.uTime, uSkyHi: U.uSkyHi, uSkyLo: U.uSkyLo, uSunDir: U.uSunDir, uSunCol: U.uSunCol });
const WN_V = `
#ifdef USE_INSTANCING
 vWN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal);
#else
 vWN=normalize(mat3(modelMatrix)*objectNormal);
#endif
`;
/** 표준 재질에 도시 빛을 더한다. head: 선언, body: diffuse·거칠기·추가 발광(add)을 고치는 코드 */
export function patch(mat, key, { vhead = '', vbody = '', head = '', body = '', extra = {} } = {}) {
  mat.onBeforeCompile = (s) => {
    uni(s); Object.assign(s.uniforms, extra);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VARY}${vhead}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${WN_V}${vbody}`).replace('#include <project_vertex>', `#include <project_vertex>${WPOS_V}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${VARY}${CITY}${head}\nvec3 add;float rgh,mtl;vec3 bump;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nadd=vec3(0.);rgh=roughness;mtl=metalness;bump=vec3(0.);vec3 gN=normalize(vWN)*(gl_FrontFacing?1.:-1.),gV=normalize(cameraPosition-vWP);\n${body}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rgh;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mtl;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(bump,0.)).xyz);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*cityLight(vWP,normalize(gN+bump))*.85;totalEmissiveRadiance+=add;');
  };
  mat.customProgramCacheKey = () => `gangnam-${key}`; return mat;
}
/** 길 끝에서 차가 서서히 나타나고 사라지는 정도. 거리는 flow.js 의 LONG·SHORT 에 맞춘다 */
export const CAR_FADE = 'float carFade(vec3 p){return (1.-smoothstep(500.,540.,abs(p.x)))*(1.-smoothstep(243.,280.,abs(p.z)));}\n';
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true, ...o });

/**
 * 소품·자동차에 두루 쓰는 재질. uv.x 는 거칠기, uv.y 는 발광 세기로 읽는다.
 * uv.y 가 10 을 넘으면 낮에도 켜져 있는 빛, 30 은 전조등, 40 은 제동에 반응하는 후미등이다.
 */
export const cityMat = (car = false) => patch(std({}), car ? 'car' : 'city', {
  vhead: `varying vec2 vPR;${car ? 'attribute float aBrake;varying float vBr;' : ''}`, vbody: `vPR=uv;${car ? 'vBr=aBrake;' : ''}`,
  head: `varying vec2 vPR;${car ? `varying float vBr;${CAR_FADE}` : ''}`,
  body: `${car ? 'if(carFade(vWP)<=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))))discard;' : ''}rgh=vPR.x;float g=vPR.y;vec3 col=diffuseColor.rgb;
if(g>0.){float k=g>35.?${car ? '.35+uLamp*.75+vBr*3.2' : '1.'}:g>25.?.4+uLamp*5.:g>10.?g-10.:g*(.1+.9*uLamp);add+=col*k;diffuseColor.rgb*=.35;}
else{float nz=n3(vWP*1.7);diffuseColor.rgb*=.9+.18*nz*step(.35,rgh);
 // 비치는 것은 유리(또렷하게)와 도장면(뭉개져서 은은하게)뿐이다. 콘크리트·고무·천은 거칠기가 커서 빠진다
 if(rgh<.4){float fr=mix(.04,${car ? '.55' : '.5'},pow(1.-max(dot(gN,gV),0.),5.))*(1.-rgh*1.8);add+=cityEnv(vWP,reflect(-gV,gN),smoothstep(.07,.16,rgh))*fr;}}`,
});

// ── 건물 외벽
const FACADE = /* glsl */`
vec4 winRect(float st){return st<.5?vec4(.035,.25,.965,.985):st<1.5?vec4(.2,.26,.8,.84):st<2.5?vec4(.02,.3,.98,.86):st<3.5?vec4(.17,.1,.83,.97):vec4(.05,.2,.95,.9);}
float bays(float st){return st<.5?3.:st<1.5?1.:st<2.5?4.:st<3.5?4.:2.;}
float roomLit(float st,float sd,float lr,vec2 rc){float fl=h12(vec2(rc.y*1.7,sd*3.1));return step(h12(vec2(rc.x+sd*17.,rc.y+sd*5.)),lr*(fl<.18?.2:fl>.84?1.9:1.));}
vec3 roomCol(float st,float sd,vec2 rc){float k=h12(rc*1.31+sd);float w=st>3.5?.55:st>.5&&st<1.5?.62:.22;return k<w?mix(vec3(1.,.62,.3),vec3(1.,.8,.55),h12(rc+3.)):mix(vec3(.78,.9,1.),vec3(1.,.96,.88),h12(rc+9.));}
/* 경관 조명. 1 세로선, 2 꼭대기, 3 층마다 흐르는 선, 4 창 전체를 화면처럼 */
vec3 accent(vec2 F,vec2 c,vec2 f,float st,float sd,float top,float id,vec2 fw){
 if(id<.5)return vec3(0.);vec3 hue=.55+.45*cos(6.283*(sd*.37+vec3(0.,.33,.62)));float t=uTime;
 if(id<1.5){float l=mix(1.-smoothstep(.0,.07+fw.x,abs(f.x-.0)),.08,smoothstep(.2,.7,fw.x));return mix(vec3(.75,.88,1.),hue,.35)*l*(.35+1.1*smoothstep(.2,1.,sin(F.y*.05-t*.8+c.x*.12)))*1.2;}
 if(id<2.5){float k=smoothstep(top-13.,top-1.,F.y);return mix(vec3(1.,.8,.5),hue,.4)*k*k*.9;}
 if(id<3.5){float l=mix(1.-smoothstep(.0,.05+fw.y,f.y),.06,smoothstep(.2,.7,fw.y));return hue*l*(.25+smoothstep(.55,1.,sin(F.x*.12-t*1.1+c.y*.5)))*1.6;}
 vec2 p=c*vec2(.09,.14);float w=sin(p.x*2.+t*.5+sin(p.y*1.7-t*.4)*1.6);return (.5+.5*cos(6.283*(w*.22+sd+vec3(0.,.3,.6)+p.y*.05)))*smoothstep(-.2,1.,w)*mix(cx(f.x,.3,.7,fw.x)*cx(f.y,.36,.64,fw.y)*1.5,.17,smoothstep(.2,.6,max(fw.x,fw.y)));}
`;
const FA = 'varying vec2 vF;flat varying vec4 vA;flat varying vec4 vB;flat varying vec2 vC;', FAV = 'attribute vec4 aA;attribute vec4 aB;attribute vec2 aC;';
/**
 * 창마다 안이 들여다보이는 외벽. uv 는 미터 단위(가로 둘레, 1층 위부터의 높이).
 * aA = 양식·씨앗·칸 폭·층고, aB = 벽 색과 불 켜진 비율, aC = 꼭대기 높이와 경관 조명
 */
export const facadeMat = () => patch(new THREE.MeshStandardMaterial({ roughness: 0.8 }), 'facade', {
  vhead: FA + FAV, vbody: 'vF=uv;vA=aA;vB=aB;vC=aC;', head: FA + FACADE,
  body: `float st=vA.x,sd=vA.y;vec2 BH=vA.zw,q=vF/BH,c=floor(q),f=fract(q),fw=fwidth(vF)/BH;float lod=smoothstep(.22,.6,max(fw.x,fw.y)),ds=distance(cameraPosition,vWP);
vec3 T=normalize(cross(vec3(0,1,0),gN)+1e-5);vec4 R=winRect(st);float win=mix(cx(f.x,R.x,R.z,fw.x)*cx(f.y,R.y,R.w,fw.y),(R.z-R.x)*(R.w-R.y),lod);
if(vF.y<0.||gN.y>.7||st>5.5)win=0.;
float nr=bays(st);vec2 rc=vec2(floor(c.x/nr),c.y);float lit=roomLit(st,sd,vB.a,rc);vec3 tint=roomCol(st,sd,rc);
vec3 glass=mix(mix(vec3(.55,.75,.95),vec3(.6,.9,.85),step(.4,sd)),vec3(.95,.85,.7),step(.8,sd));
vec3 inner=vec3(.5)*tint;
if(lod<.98&&ds<170.&&win>0.){ // 방 안을 상자로 보고 시선이 닿는 면을 찾는다
 vec3 rd=vec3(dot(-gV,T),-gV.y,max(dot(gV,gN),.02));float W=nr*BH.x,D=4.5+4.*h12(rc+sd);vec3 p=vec3(vF.x-rc.x*W,f.y*BH.y,0.);
 float tx=((rd.x>0.?W:0.)-p.x)/(abs(rd.x)<1e-4?(rd.x>0.?1e-4:-1e-4):rd.x),ty=((rd.y>0.?BH.y*.93:0.)-p.y)/(abs(rd.y)<1e-4?(rd.y>0.?1e-4:-1e-4):rd.y),tz=D/rd.z,t=min(tx,min(ty,tz));vec3 h=p+rd*t;vec3 r=vec3(.42);
 if(t==ty)r=rd.y>0.?vec3(.38)+2.1*step(.62,fract(h.x/2.1+.1))*step(.3,fract(h.z/2.3)):vec3(.13);
 else if(t==tz){float k=h12(floor(vec2(h.x/1.3,sd*9.+rc.y)));r=vec3(.5)*(.55+.45*h.y/BH.y)*(h.y<.4+1.9*k?.35+.4*k:1.);r+=.5*step(.86,h12(floor(vec2(h.x/1.1,h.y/.8))+rc))*step(1.3,h.y)*step(h.y,2.4);}
 else r*=.75;
 r*=mix(1.,.55,clamp(h.z/D,0.,1.));float bl=h12(c+sd*31.);if(bl>.66&&st<4.5){float yb=mix(.1,.75,h12(c+2.));if(f.y>yb)r=vec3(.42)*(.85+.15*step(.5,fract(f.y*22.)));}
 inner=mix(r*tint,inner,smoothstep(110.,170.,ds)*.8+.2*lod);}
vec3 wall=vB.rgb;float jn=1.-.22*(1.-lod)*(1.-cx(fract(vF.x/1.35),.012,.988,fw.x*BH.x/1.35)*cx(fract(vF.y/BH.y*2.),.012,.988,fw.y*2.));wall*=jn*(.86+.22*fbm2(vF*vec2(.35,.12)+sd*40.));
if(vF.y<0.)wall=vB.rgb*(.55+.2*h12(floor(vF/vec2(1.2,.6))));
float spand=st<.5||(st>1.5&&st<2.5)?(1.-win)*cx(f.x,R.x,R.z,fw.x)*step(0.,vF.y)*step(gN.y,.7):0.;if(st>.5)spand=0.;
vec3 nn=normalize(gN+T*(h12(c+sd)-.5)*.05+vec3(0.,(h12(c+sd+4.)-.5)*.035,0.));float nv=max(dot(gN,gV),0.),fr=mix(.07+.2*(1.-uLamp),1.,pow(1.-nv,5.));
vec3 env=cityEnv(vWP,reflect(-gV,nn),lod)*glass;float g=win+spand*.8;
diffuseColor.rgb=mix(wall,glass*.035,g);rgh=mix(.82,.2,g);
add+=win*lit*inner*(1.-fr)*(uLamp*1.15+.05)+win*(1.-lit)*inner*.035+g*env*fr;
if(gN.y<.7&&vF.y>=0.&&st<5.5)add+=accent(vF,c,f,st,sd,vC.x,vC.y,fw)*uLamp;`,
});

// ── 1층 가게. 뒷벽과 앞쪽 가구 두 장을 시차로 겹쳐 깊이를 만든다
const SH = 'varying vec2 vF;flat varying vec4 vA;';
export const shopMat = (back, front) => patch(new THREE.MeshStandardMaterial({ roughness: 0.3 }), 'shop', {
  vhead: SH + 'attribute vec4 aA;', vbody: 'vF=uv;vA=aA;', head: `${SH}uniform sampler2D uBack,uFront;vec2 cell(float id,vec2 u){id=floor(id+.5);return (vec2(mod(id,4.),3.-floor(id/4.))+clamp(u,.004,.996))/4.;}`, extra: { uBack: { value: back }, uFront: { value: front } },
  body: `float W=vA.z,H=vA.w,sd=vA.y;vec2 fw=fwidth(vF);vec3 T=normalize(cross(vec3(0,1,0),gN)+1e-5);vec3 rd=vec3(dot(-gV,T),-gV.y,max(dot(gV,gN),.03));float D=5.;vec3 p=vec3(vF,0.);
float tx=((rd.x>0.?W:0.)-p.x)/(abs(rd.x)<1e-4?(rd.x>0.?1e-4:-1e-4):rd.x),ty=((rd.y>0.?min(H,3.6):0.)-p.y)/(abs(rd.y)<1e-4?(rd.y>0.?1e-4:-1e-4):rd.y),tz=D/rd.z,t=min(tx,min(ty,tz));vec3 h=p+rd*t;
vec3 key=texture2D(uBack,cell(vA.x,vec2(.5,.9))).rgb,r;vec2 gx=dFdx(vF)/vec2(W,3.6)*.25,gy=dFdy(vF)/vec2(W,3.6)*.25;
if(t==tz)r=textureGrad(uBack,cell(vA.x,vec2(h.x/W,h.y/3.6)),gx,gy).rgb*.95;
else if(t==ty)r=rd.y>0.?mix(key*.55,vec3(1.35),step(.7,fract(h.x/1.5+.2))*step(.45,fract(h.z/1.4))):key*.32+.12*step(.96,fract(h.x/.6))+.1*smoothstep(3.,0.,abs(h.x-W*.5));
else r=key*(.45+.25*sin(floor(h.z/.9)*2.3+sd*9.))*(.6+.4*step(.08,fract(h.y/.55)));
r*=mix(1.15,.8,h.z/D);
float t1=1.5/rd.z;vec3 h1=p+rd*t1;if(h1.x>0.&&h1.x<W&&h1.y>0.&&h1.y<3.6){vec4 a=textureGrad(uFront,cell(vA.x,vec2(h1.x/W,h1.y/3.6)),gx,gy);r=mix(r,a.rgb,a.a);}
float n=max(1.,floor(W/1.7)),fx=fract(vF.x/W*n),wx=fw.x*n/W,m=1.-cx(fx,.03,.97,wx);m=max(m,1.-cx(vF.y,.1,H-.08,fw.y));m=max(m,cx(vF.y,2.45,2.53,fw.y));
float dr=floor(n*.5);if(floor(vF.x/W*n)==dr)m=max(m,cx(abs(fx-.5)*W/n,0.,.02,fw.x)*step(vF.y,2.45)),m=max(m,cx(abs(abs(fx-.5)*W/n-.11),0.,.018,fw.x)*cx(vF.y,.8,1.5,fw.y));
float nv=max(dot(gN,gV),0.),fr=mix(.05,.9,pow(1.-nv,5.));vec3 env=cityEnv(vWP,reflect(-gV,gN),0.);
diffuseColor.rgb=mix(vec3(.02),vec3(.09,.09,.1),m);rgh=mix(.12,.5,m);add+=(1.-m)*(r*(1.-fr)*(.2+.62*uLamp)+env*fr);`,
});

// ── 찻길과 보도
const XS = CROSS.map((c, i) => `vec4(${F(c.x)},${F(c.w)},${F(c.n)},${i}.)`);
const NEAR = `vec4 nearX(float x){vec4 b=${XS[0]};${XS.slice(1).map((v) => `if(abs(x-(${v.slice(5).split(',')[0]}))<abs(x-b.x))b=${v};`).join('')}return b;}`;
const PAINT = /* glsl */`${NEAR}
float dash(float a,float on,float per,float w){return cx(mod(a,per),0.,on,w);}
float arrow(vec2 p,vec2 w){float a=cx(abs(p.x),-.1,.09,w.x)*cx(p.y,0.,3.2,w.y);float k=clamp((p.y-3.2)/1.6,0.,1.);a=max(a,cx(abs(p.x),-.1,.42*(1.-k),w.x)*cx(p.y,3.2,4.8,w.y));return a;}
/* a: 진행 방향 좌표(교차로 중심에서의 거리), b: 중앙선에서의 거리(부호 있음). 노랑·흰색·파랑 순 */
vec3 lanes(float a,float along,float b,float n,vec2 w,float bus){
 float A=abs(b),yel=cx(abs(A-.2),-.1,.07,w.y),whi=0.,blu=0.,L=(A-.5)/${F(LANE)},k=floor(L+.5),e=abs(L-k)*${F(LANE)};
 if(k>.5&&k<n-.5){float s=a<34.?1.:dash(along,3.,8.,w.x),l=cx(e,-.1,.07,w.y)*s;if(bus>.5&&k>n-1.5)blu=cx(e,-.1,.1,w.y)*max(s,.0);else whi=l;}
 yel=max(yel,cx(A,.5+n*${F(LANE)}-.42,.5+n*${F(LANE)}-.3,w.y));return vec3(yel,whi,blu);}
vec3 paint(vec2 p,vec2 w){vec4 c=nearX(p.x);float u=abs(p.x-c.x)-c.y,v=abs(p.y)-${F(MAIN)};vec3 o=vec3(0.);
 if(v<0.&&u>0.){ // 테헤란로
  if(u>11.)o=lanes(u,p.x,p.y,5.,w,1.);
  if(u>2.9&&u<9.1)o.y=max(o.y,cx(u,3.,9.,w.x)*step(v,-.35)*cx(fract(p.y/.95),.26,.74,w.y/.95));
  float side=p.y>0.?step(p.x,c.x):step(c.x,p.x);o.y=max(o.y,side*cx(u,10.7,11.1,w.x)*step(v,-.2));
   float L=(abs(p.y)-.5)/${F(LANE)};if(side>.5&&L>0.){float x=(fract(L)-.5)*${F(LANE)};for(int i=0;i<2;i++){float s0=17.+18.*float(i);o.y=max(o.y,arrow(vec2(x,s0+4.8-u),w.yx));}}
 }else if(u<0.&&v>0.){ // 가로지르는 길
  if(v>11.)o=lanes(v,p.y,p.x-c.x,c.z,w.yx,0.);
  if(v>2.9&&v<9.1)o.y=max(o.y,cx(v,3.,9.,w.y)*step(u,-.35)*cx(fract((p.x-c.x)/.95),.26,.74,w.x/.95));
  float side=p.y>0.?step(c.x,p.x):step(p.x,c.x);o.y=max(o.y,side*cx(v,10.7,11.1,w.y)*step(u,-.2));
  float L=(abs(p.x-c.x)-.5)/${F(LANE)};if(side>.5&&L>0.){float x=(fract(L)-.5)*${F(LANE)};o.y=max(o.y,arrow(vec2(x,21.8-v),w));}
 }else if(u<0.&&v<0.){ // 교차로 안 유도선
  vec2 q=vec2(p.x-c.x,p.y);o.y=max(o.y,.8*max(cx(abs(abs(q.y)-.5-${F(LANE)}*2.),-.1,.06,w.y)*dash(q.x,.7,2.,w.x),0.));}
 return o;}
`;
/**
 * 젖은 바닥의 반사. 거울 카메라의 화면을 '반사된 시선이 닿는 자리'로 찾아 읽는다. 화면 좌표로 읽으면 고개를 돌릴 때 비친 것이 바닥 위를 미끄러진다.
 * N: 잔물결이 섞인 법선, rough: 퍼지는 각도(라디안). 언덕에서도 법선이 바닥을 따르므로 어긋나지 않는다
 */
const WET = /* glsl */`uniform sampler2D uRefl;uniform mat4 uReflM;uniform float uReflPx;
vec3 wetRefl(vec3 P,vec3 N,vec3 V,float rough,float jit){
 vec3 h=normalize(vec3(V.x,0.,V.z)+1e-5),s=vec3(0.);float lod=log2(max(1.,rough*.5*uReflPx)),k=0.;
 for(int i=0;i<9;i++){float a=(float(i)-4.+jit)*.25,w=exp(-a*a*2.2);vec3 R=reflect(-V,normalize(N+h*a*rough));R.y=max(abs(R.y),.004);
  float t=min((28.5-sign(R.z)*P.z)/max(abs(R.z),1e-3),130.);vec4 q=uReflM*vec4(P+R*t,1.);vec4 c=texture2DLodEXT(uRefl,q.xy/q.w,lod);
  s+=(min(c.rgb,vec3(6.))+(1.-min(c.a,1.))*mix(uFogC,mix(uSkyLo,uSkyHi,pow(smoothstep(0.,.75,R.y),.62)),smoothstep(0.,.17,R.y)))*w;k+=w;}
 return s/k;}
`;
/** 비 갠 밤의 아스팔트. 웅덩이만 또렷하게 비치고, 나머지는 비스듬히 볼 때만 불빛이 뿌옇게 번진다. 낮에는 마른 길이다 */
export const roadMat = () => patch(new THREE.MeshStandardMaterial({ roughness: 0.95 }), 'road', {
  head: `uniform vec3 uFogC;${WET}${PAINT}`,
  body: `vec2 p=vWP.xz,w=fwidth(p);float ds=distance(cameraPosition,vWP);float a=n2(p*.21),b=n2(p*14.)*smoothstep(26.,4.,ds),lane=abs(fract((abs(p.y)-.5)/${F(LANE)})-.5);
vec3 col=vec3(.115,.118,.128)*(.78+.34*a+.3*(b-.4))*(1.-.12*smoothstep(.3,.12,abs(lane-.25)));
float pt=step(.93,h12(floor(p/vec2(7.3,3.25))+3.))*cx(fract(p.x/7.3),.1,.8,w.x)*cx(fract(p.y/3.25),.15,.85,w.y);col*=1.-.24*pt; // 덧댄 자국
vec2 mc=floor(p/vec2(23.,6.5)),mp=(fract(p/vec2(23.,6.5))-.5)*vec2(23.,6.5)+vec2(h12(mc)*8.-4.,0.);float mr=length(mp),mh=step(.45,h12(mc+8.))*(1.-smoothstep(.36,.37+w.x,mr));
if(mh>0.)col=mix(col,vec3(.16,.16,.165)*(.6+.5*step(.5,fract(mp.x*9.))*step(.5,fract(mp.y*9.))+.5*smoothstep(.3,.33,mr)),mh);
vec3 o=paint(p,w)*(1.-mh);float wear=smoothstep(.12,.5,n2(p*2.7)*.6+n2(p*9.)*.4+.18);o*=mix(.35,.95,wear);
col=mix(col,vec3(.62,.44,.08),o.x);col=mix(col,vec3(.66),o.y);col=mix(col,vec3(.1,.27,.6),o.z);
float gut=smoothstep(12.5,16.3,abs(p.y)),pud=smoothstep(.6,.655,fbm2(p*.23+4.)+.07*(n2(p*1.9)-.5)+.09*gut)*uWet*(1.-mh);
col*=1.-uWet*mix(.34,.55,pud);diffuseColor.rgb=col;rgh=.93;
vec2 e=vec2(.06,0.);float n0=n2(p*7.),nr=smoothstep(40.,5.,ds);vec2 dn=vec2(n2((p+e)*7.)-n0,n2((p+e.yx)*7.)-n0)*nr;bump=vec3(-dn.x,0.,-dn.y)*.2*(1.-pud);
if(uWet>.01){float nv=max(dot(gV,gN),0.),fr=.02+.98*pow(1.-nv,5.),film=uWet*.2*(1.-.75*max(o.x,max(o.y,o.z)))*(.65+.7*a)*(1.-pud);
 vec3 N=normalize(gN+vec3(dn.x,0.,dn.y)*mix(.05,.012,pud));vec3 r=wetRefl(vWP,N,gV,mix(.06,.007,pud),(h12(floor(p*70.))-.5)*nr*(1.-pud));
 diffuseColor.rgb*=1.-fr*pud*.8;add+=r*fr*(pud*.9+film);}`,
});
export const paveMat = () => patch(new THREE.MeshStandardMaterial({ roughness: 0.85 }), 'pave', {
  head: NEAR,
  body: `vec2 p=vWP.xz,w=fwidth(p);vec4 c=nearX(p.x);float u=abs(p.x-c.x)-c.y,v=abs(p.y)-${F(MAIN)},R=${F(CORNER)},ds=distance(cameraPosition,vWP);
float kd=u<R&&v<R?R-length(R-vec2(u,v)):min(u,v);bool plaza=p.x>${F(PLAZA.x0)}&&p.x<${F(PLAZA.x1 + 9)}&&p.y<-26.5;bool alley=abs(p.x-(${F(ALLEY.x)}))<${F(ALLEY.w)}&&p.y<-27.;
float zone=floor((p.x+600.)/43.);vec2 sz=plaza?vec2(1.2,1.2):alley?vec2(.3,.3):mod(zone,3.)<1.?vec2(.6,.3):mod(zone,3.)<2.?vec2(.4,.4):vec2(.3,.6);
vec2 q=p/sz;if(!plaza&&!alley)q.x+=.5*mod(floor(q.y),2.);vec2 g=floor(q),f=fract(q);vec2 fw=w/sz;float lod=smoothstep(.3,.9,max(fw.x,fw.y)),jl=1.-cx(f.x,.018,.982,fw.x)*cx(f.y,.018,.982,fw.y);
vec3 base=plaza?mix(vec3(.42,.42,.43),vec3(.25,.255,.27),step(.72,fract((g.x+g.y)*.125))):alley?vec3(.27,.255,.245):mix(vec3(.4,.39,.38),vec3(.36,.37,.39),step(.5,fract(zone*.5)));
float band=!plaza&&!alley?step(.82,fract(p.x/7.))*.22:0.;vec3 col=base*(1.-band)*(.8+.32*mix(h12(g),.5,lod))*(.88+.24*n2(p*.5));col*=1.-.4*jl*(1.-lod);
col=mix(col,vec3(.5,.5,.49)*(.85+.2*h12(vec2(floor((abs(p.x)+abs(p.y))/1.),3.)))*(1.-.5*(1.-cx(fract((abs(p.x)+abs(p.y))),.01,.99,w.x+w.y))),(1.-smoothstep(.24,.25,kd)));
// 점자 블록: 보행 방향은 선, 건널목과 갈림길은 점
float ln=0.,dt=0.;if(!plaza&&!alley){bool along=u>3.;float yl=abs(abs(p.y)-22.2);if(along&&yl<.15)ln=1.;float xl=abs(u-6.);if(v>5.&&xl<.15&&p.y*p.y>900.)ln=2.;
 if((u>3.1&&u<8.9&&kd>.35&&kd<.95&&v<3.)||(v>3.1&&v<8.9&&kd>.35&&kd<.95&&u<3.))dt=1.;if(yl<.3&&abs(u-6.)<.3)dt=1.,ln=0.;if(xl<.15&&v>1.&&v<5.5&&dt<.5)ln=2.;if(yl<.15&&u>1.&&u<=3.&&dt<.5)ln=1.;}
if(ln+dt>0.){col=vec3(.62,.43,.07)*(.8+.3*h12(floor(p/.3)));float s=smoothstep(14.,5.,ds);if(dt>0.){vec2 d=fract(p/.06)-.5;col*=1.+.35*s*(smoothstep(.36,.25,length(d))-.3);}else{float d=fract((ln>1.5?p.x:p.y)/.075);col*=1.+.35*s*(cx(d,.25,.75,.1)-.4);}col*=1.-.45*(1.-lod)*(1.-cx(fract(p.x/.3),.02,.98,w.x/.3)*cx(fract(p.y/.3),.02,.98,w.y/.3));}
// 떨어진 은행잎
if(ds<30.&&!plaza&&!alley&&v>0.&&v<7.){vec2 l=p*5.5,lg=floor(l);vec2 lo=vec2(h12(lg),h12(lg+7.))*.6+.2;float d=length((fract(l)-lo)*mix(vec2(1.,1.7),vec2(1.7,1.),h12(lg+2.)));float k=step(.8,h12(lg+11.)+.22*n2(p*.4))*(1.-smoothstep(.2,.26,d))*smoothstep(30.,18.,ds);col=mix(col,mix(vec3(.62,.42,.05),vec3(.42,.3,.06),h12(lg+5.)),k);}
// 보도는 빗물이 빠져 젖은 자국만 남는다. 아무것도 비치지 않는다
diffuseColor.rgb=col*(1.-uWet*mix(.16,.42,smoothstep(.5,.66,fbm2(p*.31+9.))));rgh=.9;if(gN.y<.5)diffuseColor.rgb=vec3(.42)*(.8+.3*h12(vec2(floor(p.x+p.y),1.)));`,
});

/** 뒤에서 빛이 나오는 간판. 정점 색은 밝기로 쓴다 */
export const signMat = (map, alpha = false) => patch(std({ map, transparent: alpha, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'sign', { body: 'vec3 sc=texture2D(map,vMapUv).rgb;diffuseColor.rgb=sc*.7;add+=sc*vColor.rgb*(.06+.7*uLamp);rgh=.5;' });
/** 은행잎 다발. 바람에 흔들리고 가로등 빛이 비쳐 든다 */
export const leafMat = (map) => { const m = patch(std({ map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9 }), 'leaf', { vbody: 'vec3 w0=instanceMatrix[3].xyz;float wk=.004*max(0.,transformed.y);transformed.x+=sin(uTime*1.3+w0.x*.4+transformed.y*.6)*wk;transformed.z+=cos(uTime*1.1+w0.z*.4+transformed.x)*wk;', vhead: 'uniform float uTime;', body: 'add+=diffuseColor.rgb*cityLight(vWP,vec3(0,1,0))*.45+diffuseColor.rgb*uSkyLo*.12;' }); m.alphaToCoverage = true; return m; };

// ── 거울 화면에만 나오는 간단한 재질 (층 1). 알파는 '무언가 있다'는 뜻이고, 빈 곳은 바닥 쪽에서 하늘색으로 채운다
const PV = 'varying vec3 vWP;varying vec3 vN;', INST = 'vec4 w=vec4(position,1.);vec3 nn=normal;\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;nn=mat3(instanceMatrix)*nn;\n#endif\nw=modelMatrix*w;vWP=w.xyz;vN=normalize(mat3(modelMatrix)*nn);';
const proxy = (attrs, vbody, frag, extra = {}, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...S, uTime: U.uTime, uSkyHi: U.uSkyHi, uSkyLo: U.uSkyLo, uSunDir: U.uSunDir, uSunCol: U.uSunCol, ...extra }, vertexShader: `${PV}${attrs}void main(){${INST}${vbody}gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `${PV}${CITY}uniform vec3 uFogC;uniform float uFogD;${attrs.replace(/attribute[^;]+;/g, '')}
vec3 amb(){vec3 n=normalize(vN);return uSkyLo*(.55+.3*n.y)+uSunCol*max(dot(n,uSunDir),0.)*.5*(1.-uLamp)+cityLight(vWP,n)*.8;}
void put(vec3 c){float f=uFogD*distance(cameraPosition,vWP);gl_FragColor=vec4(mix(uFogC,c,exp(-f*f)),1.);}
${frag}`, ...o });
export const facadeProxy = () => proxy(FA + FAV, 'vF=uv;vA=aA;vB=aB;vC=aC;', `${FACADE}void main(){float st=vA.x,sd=vA.y;vec2 q=vF/vA.zw,c=floor(q),f=fract(q);vec4 R=winRect(st);float win=step(R.x,f.x)*step(f.x,R.z)*step(R.y,f.y)*step(f.y,R.w)*step(0.,vF.y)*step(st,5.5);vec2 rc=vec2(floor(c.x/bays(st)),c.y);
 vec3 o=win*roomLit(st,sd,vB.a,rc)*roomCol(st,sd,rc)*.6;if(st<5.5&&vF.y>0.)o+=accent(vF,c,f,st,sd,vC.x,vC.y,vec2(.1));put(o*uLamp+vB.rgb*(1.-win*.85)*amb());}`);
export const shopProxy = (back) => proxy('varying vec2 vF;flat varying vec4 vA;attribute vec4 aA;', 'vF=uv;vA=aA;', 'uniform sampler2D uBack;void main(){float id=floor(vA.x+.5);put(texture2D(uBack,(vec2(mod(id,4.),3.-floor(id/4.))+clamp(vF/vec2(vA.z,3.6),.01,.99))/4.).rgb*(.15+.7*uLamp));}', { uBack: { value: back } });
export const signProxy = (map) => proxy('varying vec2 vU;varying vec3 vK;attribute vec3 color;', 'vU=uv;vK=color;', 'uniform sampler2D uMap;void main(){vec4 t=texture2D(uMap,vU);if(t.a<.5)discard;put(t.rgb*(vK*(.06+.7*uLamp)+.7*amb()));}', { uMap: { value: map } });
/** 가로등·신호등 기둥·나무줄기·자동차. 불빛과 가리는 윤곽이 함께 비쳐야 반사가 제자리로 보인다. car 면 후미등이 제동에 반응한다 */
export const cityProxy = (car = false) => proxy(`varying vec3 vK;varying vec2 vPR;attribute vec3 color;${car ? 'attribute vec3 aTint;attribute float aBrake;varying float vBr;' : ''}`, `vPR=uv;vK=color;${car ? 'vBr=aBrake;if(min(color.r,min(color.g,color.b))>.995)vK=aTint;' : '\n#ifdef USE_INSTANCING_COLOR\nvK*=instanceColor;\n#endif\n'}`,
  `void main(){float g=vPR.y;if(g>0.){float k=g>35.?${car ? '.35+uLamp*.75+vBr*3.2' : '1.'}:g>25.?.4+uLamp*5.:g>10.?g-10.:g*(.1+.9*uLamp);put(vK*k);}else put(vK*amb());}`);
export const leafProxy = (map) => proxy('varying vec2 vU;varying vec3 vK;attribute vec3 color;', 'vU=uv;vK=color;\n#ifdef USE_INSTANCING_COLOR\nvK*=instanceColor;\n#endif\n', 'uniform sampler2D uMap;void main(){vec4 t=texture2D(uMap,vU);if(t.a<.42)discard;put(t.rgb*vK*(amb()+uSkyLo*.12));}', { uMap: { value: map } }, { side: THREE.DoubleSide });
