import * as THREE from 'three';
import { NOISE, U, WPOS_V } from '../../lib/materials.js';
import { clamp } from '../../lib/util.js';
import { half, LAND, land, ROOMS, roomAt } from './layout.js';

/** 맵 전체가 함께 쓰는 유니폼 */
export const S = {
  uLamp: { value: 1 }, uWet: { value: 1 }, uLM: { value: null }, uSh: { value: null }, uMapR: { value: new THREE.Vector4() }, uEng: { value: 0 }, uLoom: { value: 0 },
  uGlowC: { value: new THREE.Color() }, uFogC: { value: new THREE.Color() }, uFogD: { value: 0 }, uSi: { value: 1 }, uMoon: { value: 0 }, uHemi: { value: new THREE.Color() }, uFire: { value: 1 }, uCloud: { value: 0.6 },
  uRefl: { value: null }, uReflZ: { value: null }, uReflM: { value: new THREE.Matrix4() }, uReflI: { value: new THREE.Matrix4() },
  uWat: { value: null }, uWatZ: { value: null }, uWatM: { value: new THREE.Matrix4() }, uWatI: { value: new THREE.Matrix4() },
  uRoom: { value: ROOMS.map((r) => new THREE.Vector4(r.x0, r.z0, r.x1, r.z1)) }, uRoomY: { value: ROOMS.map((r) => r.y1) },
};
const NR = ROOMS.length;

/** 빛과 하늘. 모든 셰이더가 같은 식을 쓰므로 안개 속의 건물과 하늘이 이어진다 */
export const AIR = /* glsl */`
uniform float uLamp,uWet,uTime,uSi,uMoon,uFire,uFogD,uCloud;uniform sampler2D uLM,uSh;uniform vec4 uMapR;uniform vec3 uSkyHi,uSkyLo,uSunDir,uSunCol,uGlowC,uFogC,uHemi;uniform vec4 uRoom[${NR}];uniform float uRoomY[${NR}];
${NOISE}${LAND}
float cx(float a,float lo,float hi,float w){w=max(w*.7,1e-4);return smoothstep(lo-w,lo+w,a)*(1.-smoothstep(hi-w,hi+w,a));}
vec3 haze(vec3 d){float s=max(dot(d,uSunDir),0.);return uFogC+uGlowC*(pow(s,5.)*.34+pow(s,28.)*.4)*(1.-uMoon*.8);}
vec3 skyBase(vec3 r){float y=max(r.y,0.);vec3 c=mix(uSkyLo,uSkyHi,pow(smoothstep(0.,.8,y),.6));float s=max(dot(r,uSunDir),0.);c+=uGlowC*(pow(s,5.)*.3+pow(s,40.)*.5)*(1.-uMoon*.75);return mix(haze(r),c,smoothstep(.0,.26,r.y));}
/** 짙은 안개가 낀 정도 */
float thick(){return smoothstep(.0085,.0165,uFogD);}
/** 안개. 위로 갈수록 옅다 */
vec3 fogged(vec3 c,vec3 P){vec3 v=P-cameraPosition;float d=length(v),k=uFogD*mix(1.,mix(.55,.86,thick()),smoothstep(4.,60.,max(P.y,cameraPosition.y)))*d;return mix(haze(v/max(d,1e-3)),c,exp(-k*k));}
vec4 lm(vec2 p){return texture2D(uLM,(p-uMapR.xy)*uMapR.zw);}
/** 실내면 1. gWin 은 벽(창)까지의 거리 */
float gWin;
float indoor(vec3 p){float k=0.;gWin=9.;for(int i=0;i<${NR};i++){vec4 r=uRoom[i];vec2 a=p.xz-r.xy,b=r.zw-p.xz;float m=min(min(a.x,a.y),min(b.x,b.y));if(m>0.&&p.y<uRoomY[i]){k=1.;gWin=m;}}return k;}
/** 그림자 지도가 닿지 않는 먼 곳의 햇빛. 지도에는 자리마다 '이 높이까지 그늘'이 적혀 있다 */
float sunAt(vec3 p){float h=texture2D(uSh,(p.xz-uMapR.xy)*uMapR.zw).r;return smoothstep(-.6,1.4,p.y-h);}
`;
const uni = (s, extra = {}) => Object.assign(s.uniforms, S, { uTime: U.uTime, uSkyHi: U.uSkyHi, uSkyLo: U.uSkyLo, uSunDir: U.uSunDir, uSunCol: U.uSunCol }, extra);
export const airUniforms = (extra = {}) => { const s = { uniforms: {} }; uni(s, extra); return s.uniforms; };

const SUN = /(getDirectionalLightInfo\( directionalLight[\s\S]*?)(RE_Direct\( directLight, geometryPosition)/;
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(SUN, (_, a, b) => `${a}
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
 {vec2 sc=abs(vDirectionalShadowCoord[0].xy/vDirectionalShadowCoord[0].w-.5);float o=smoothstep(.44,.495,max(sc.x,sc.y));if(o>0.)directLight.color*=mix(1.,sunAt(vWP+gN*.6),o);}
#endif
 ${b}`);
if (!SUN.test(THREE.ShaderChunk.lights_fragment_begin)) console.warn('햇빛 코드를 찾지 못했어요');

// ── 표면. uv 는 미터 단위, vK = 종류·p·q·s
const KIND = /* glsl */`
varying vec2 vPR;flat varying vec4 vK;
vec3 soot(vec3 c,vec2 q,float sd,float amt){float a=fbm2(vec2(q.x*.33+sd*9.,q.y*.14)),b=n2(vec2(q.x*2.6,q.y*.21+sd*5.)),d=n2(q*vec2(9.,1.1)+sd);float k=clamp((a*1.25+b*.42+d*.12-.62)*1.5,0.,1.)*amt;return mix(c,c*vec3(.24,.235,.25)+vec3(.004),k);}
vec3 brickCol(vec2 q,vec2 w,vec3 c,float sd){
 float row=floor(q.y/.075),hd=step(4.5,mod(row,6.)),bw=mix(.225,.1125,hd);vec2 b=vec2(q.x/bw+.5*mod(row,2.)+.25*hd,q.y/.075),f=fract(b),id=vec2(floor(b.x),row),fw=w/vec2(bw,.075);
 float lod=smoothstep(.45,1.3,max(fw.x*.6,fw.y)),m=cx(f.x,.03/(bw/.225),1.-.03/(bw/.225),fw.x)*cx(f.y,.075,.925,fw.y),h=h12(id+sd*31.),g=h12(id*1.7+3.);
 vec3 k=c*(.66+.6*h);k=mix(k,c*vec3(.42,.42,.52),step(.88,g)*.8);k=mix(k,c*vec3(1.35,1.5,1.5),step(g,.09)*.7);k*=.86+.28*n2(q*31.);
 vec3 mt=mix(vec3(.17,.15,.125),c*.8,.35);bump+=(gT*(smoothstep(.12,0.,f.x)-smoothstep(.88,1.,f.x))*-.35+vec3(0.,1.,0.)*(smoothstep(.2,0.,f.y)-smoothstep(.8,1.,f.y))*-.4+gT*(h-.5)*.16)*(1.-lod);
 return mix(mix(mt,k,m),c*.93,lod);}
vec3 blockCol(vec2 q,vec2 w,vec3 c,vec2 z,float sd){
 float row=floor(q.y/z.y),o=h12(vec2(row,sd*7.));vec2 b=vec2(q.x/z.x*(.8+.4*o)+o*3.,q.y/z.y),f=fract(b),id=vec2(floor(b.x),row),fw=w/z;float lod=smoothstep(.4,1.2,max(fw.x,fw.y)),e=.02;
 float m=cx(f.x,e,1.-e,fw.x)*cx(f.y,e*z.x/z.y,1.-e*z.x/z.y,fw.y);vec3 k=c*(.74+.46*h12(id+sd*13.))*(.84+.3*n2(q*13.))*(.92+.16*n2(q*47.));bump+=(gT*(smoothstep(.06,0.,f.x)-smoothstep(.94,1.,f.x))+vec3(0.,1.,0.)*(smoothstep(.1,0.,f.y)-smoothstep(.9,1.,f.y)))*-.3*(1.-lod);
 return mix(mix(c*.3,k,m),c*.92,lod);}
/** 둥글게 닳은 돌. 돌마다 조금씩 기울어 빛을 따로 받는다 */
vec4 settCol(vec2 q,vec2 w,vec3 c){
 vec2 z=vec2(.235,.128);float row=floor(q.y/z.y);vec2 b=vec2(q.x/z.x+.5*mod(row,2.)+(h12(vec2(row,2.))-.5)*.3,q.y/z.y),f=fract(b)-.5,id=vec2(floor(b.x),row),fw=w/z;float lod=smoothstep(.3,1.05,max(fw.x,fw.y));
 vec2 a=abs(f)*2.;float r=max(a.x*a.x*a.x*a.x,a.y*a.y*a.y*a.y),top=1.-smoothstep(.55,.96,r);vec2 g=f*2.;g=g*g*g*g*g*vec2(.9,1.)+ (vec2(h12(id+3.),h12(id+9.))-.5)*.2;gSett=g*(1.-lod);
 vec3 k=c*(.62+.62*h12(id))*(.85+.3*n2(q*23.));k=mix(k,k*vec3(1.2,1.02,.86),step(.7,h12(id+5.)));return vec4(mix(mix(c*.2,k,top),c*.78,lod),mix(top,.72,lod));}
`;
/** 작은 유리 칸 창. p 0 공장, 1 집, 2 막힌 창, 3 가게. q 켜진 밝기 */
const PANE = /* glsl */`
void pane(vec2 u,vec4 k){vec2 fw=fwidth(u),f=fract(u),id=floor(u);float bw=k.y>.5&&k.y<1.5?.075:.055,lod=smoothstep(.35,1.1,max(fw.x,fw.y));
 float g=mix(cx(f.x,bw,1.-bw,fw.x)*cx(f.y,bw*.8,1.-bw*.8,fw.y),(1.-2.*bw)*(1.-1.6*bw),lod),h=h12(id+k.w*57.),on=k.z*(.12+.88*uLamp);
 vec3 rd=vec3(dot(-gV,gT),-gV.y,max(dot(gV,gN),.05));vec3 wc=vColor.rgb,c;
 if(k.y<.5){ // 공장: 낮은 천장 아래 가스등이 줄지어 보인다
  float D=5.+3.*k.w,t=D/rd.z;vec2 p=vec2(u.x*.33,u.y*.36)+rd.xy*t*.9;float ce=max(1.-abs(p.y-3.1)*.55,0.),l=0.;for(int i=0;i<3;i++){float z=(1.6+float(i)*2.6)/rd.z;vec2 a=vec2(u.x*.33+k.w*19.,u.y*.36)+rd.xy*z;vec2 e=vec2((fract(a.x/2.7)-.5)*2.7,a.y-2.05);l+=exp(-dot(e,e)*13.)*(1.-float(i)*.22);}
  c=wc*(.24+.3*ce+.5*smoothstep(-1.,2.4,p.y)*.5)*mix(1.,.45,smoothstep(1.1,.3,p.y)*step(.35,h12(floor(vec2(p.x*1.1,1.))+k.w)))+wc*l*1.7;}
 else{ // 집과 가게: 커튼 사이의 촛불
  float x=u.x/3.,cu=smoothstep(.2,.42,abs(x-.5)+.07*sin(u.y*2.+k.w*9.)),fo=.75+.25*sin(u.x*17.+k.w*40.);c=wc*mix(.62+.35*smoothstep(3.,0.,length(vec2((x-.5)*3.,u.y-1.2))),.3*fo,cu);if(k.y>2.5)c=wc*(.5+.4*smoothstep(0.,3.,u.y));}
 float dirt=n2(u*2.3+k.w*20.)*.6+n2(u*7.)*.4;c*=.72+.4*h;c*=mix(1.,.55,smoothstep(.45,.9,dirt));
 float bad=step(.965,h)*step(k.y,.5);vec3 nn=normalize(gN+gT*(h-.5)*.09+vec3(0.,h12(id+k.w*11.)-.5,0.)*.07);float nv=max(dot(gN,gV),0.),fr=mix(.05,.85,pow(1.-nv,4.)); // 흠 있는 판유리라 칸마다 조금씩 다른 하늘이 비친다
 vec3 R=reflect(-gV,nn),sk=skyBase(normalize(vec3(R.x,abs(R.y)+.02,R.z)))*mix(.35,1.,smoothstep(-.05,.35,R.y));sk*=.55+.45*smoothstep(0.,.5,R.y);
 float win=g*(1.-bad);add+=win*(c*on*(1.-fr)+sk*fr*(.35+.65*(1.-dirt*.6))*(1.-gIn));gCol=mix(gFrame,vec3(.012,.013,.014)+vec3(.03,.028,.022)*dirt,g);rgh=mix(.75,.25,win);}
`;
const TOWN = /* glsl */`
float k=vK.x;vec2 q=vPR,w=fwidth(q);vec3 c=diffuseColor.rgb;float ds=distance(cameraPosition,vWP),damp=1.-smoothstep(.0,.9,vWP.y-land(vWP.xz)+(n2(vWP.xz*1.7+vWP.y)-.5)*.8);if(gIn>.5)damp=0.;
if(k<.5){rgh=vK.y;c*=.9+.2*n3(vWP*2.1);c=mix(c,c*.5,vK.z*n3(vWP*3.7));}
else if(k<1.5){c=brickCol(q,w,c,vK.w);c=soot(c,q,vK.w,vK.y);c=mix(c,c*vec3(.45,.55,.38),damp*.8);rgh=.88;}
else if(k<2.5){c=blockCol(q,w,c,vec2(.66,.31)*(vK.z>0.?vK.z:1.),vK.w);c=soot(c,q,vK.w,vK.y);c=mix(c,c*vec3(.45,.56,.36),damp*.85);rgh=.86;}
else if(k<3.5){float n=n3(vWP*3.)*.5+n3(vWP*17.)*.5;c*=.72+.5*n;c=soot(c,vec2(vWP.x+vWP.z,vWP.y),1.,vK.y*.8);rgh=.82;bump+=(vec3(n3(vWP*19.+3.),n3(vWP*19.+7.),n3(vWP*19.+11.))-.5)*.22*smoothstep(26.,6.,ds);}
else if(k<4.5){vec4 s=settCol(q,w,c);c=s.rgb*mix(1.,.6,uWet);bump+=(gT*gSett.x+gB*gSett.y)*.5;rgh=mix(.9,.4,uWet*s.a);}
else if(k<5.5){c=blockCol(q,w,c,vec2(.95,.62),3.);c*=mix(1.,.62,uWet);rgh=mix(.85,.5,uWet*(.4+.6*n2(q*1.3)));}
else if(k<6.5){vec2 z=vec2(.27,.21);float row=floor(q.y/z.y);vec2 b=vec2(q.x/z.x+.5*mod(row,2.),q.y/z.y),f=fract(b),fw=w/z;float lod=smoothstep(.35,1.,max(fw.x,fw.y)),h=h12(vec2(floor(b.x),row)+vK.w*17.),e=(1.-cx(f.x,.03,.97,fw.x))*.5+smoothstep(.14,.0,f.y)*.55;
 c*=mix((.68+.62*h)*(1.-e),.9,lod)*(.8+.4*fbm2(q*.35+vK.w*9.));c=mix(c,c*vec3(.75,.95,.6)+vec3(.004,.007,.002),smoothstep(.6,.8,n2(q*.8+vK.w))*.6);rgh=mix(.62,.42,uWet)+.15*h;bump+=(gT*(h12(vec2(floor(b.x),row)+4.)-.5)*.12+gB*(h-.5)*.12-gB*smoothstep(.16,0.,f.y)*.3)*(1.-lod);}
else if(k<8.5){bool pl=k<7.5;float bw=vK.z>0.?vK.z:.16,b=q.x/bw,f=fract(b),id=pl?floor(b):0.,fw=w.x/bw,lod=smoothstep(.4,1.2,fw);vec2 g=vec2(q.x*34.+id*17.,q.y*1.5+id*7.+vK.w*9.);float gr=n2(g)*.6+n2(g*vec2(2.7,3.))*.4;c*=(.66+.55*gr)*(pl?.78+.42*h12(vec2(id,vK.w*7.)):1.);if(pl)c*=1.-.65*(1.-cx(f,.03,.97,fw))*(1.-lod);c=mix(c,c*.45,smoothstep(.5,.85,fbm2(vWP.xz*.7+vWP.y*.6))*.7);c=mix(c,c*vec3(.55,.6,.45),damp*.7);rgh=vK.y;bump+=gT*(gr-.5)*.25*smoothstep(12.,3.,ds);}
else if(k<9.5){float n=fbm2(q*.9+vK.w*7.),m=smoothstep(.62,.68,fbm2(q*.55+vK.w*3.)+.1*(n2(q*9.)-.5));c*=.72+.4*n;vec3 b0=bump;vec3 bk=brickCol(q,w,vec3(.28,.09,.05),vK.w);c=mix(c,bk,m*vK.z);bump=mix(b0,bump,m*vK.z);c=soot(c,q,vK.w,vK.y);c=mix(c,c*vec3(.5,.55,.42),damp*.8);rgh=.92;}
else if(k<10.5){gFrame=vec3(.045,.043,.04);pane(q,vK);c=gCol;}
else if(k<11.5){float n=n3(vWP*7.),m=n3(vWP*19.);vec3 e=vec3(.05,0.,0.);bump+=vec3(n3(vWP*9.+e.xyy*9.)-n3(vWP*9.),0.,n3(vWP*9.+e.yyx*9.)-n3(vWP*9.))*2.4*smoothstep(40.,8.,ds)+(vec3(m,h13(floor(vWP*15.)),n)-.5)*.7*smoothstep(25.,6.,ds);c*=.45+.9*n*m*1.6;rgh=vK.y;}
else if(k<12.5){float t=smoothstep(.5,1.4,max(w.x,w.y)*260.);c*=(.85+.2*n2(q*9.))*mix(.8+.4*n2(q*260.),1.,t);c=mix(c,c*.62,n2(vWP.xz*3.+vWP.y*2.)*vK.y);rgh=.96;if(vK.z>0.)add+=c*uHemi*.35*vK.z*(1.-gIn);}
else if(k<13.5){float g=vK.y,z=vK.z;float f=z<.5?uLamp*(.97+.03*sin(uTime*9.+vK.w*40.)):z<1.5?1.:uFire*(.72+.28*n2(vec2(uTime*3.+vK.w*31.,vK.w*7.))+.35*(n3(vWP*4.+vec3(0.,-uTime*1.4,0.))-.5));add+=c*g*f;c*=.25;rgh=.6;}
else if(k<14.5){float v=q.y-uTime*vK.z;c*=.75+.4*n2(vec2(q.x*20.,v*1.7));c=mix(c,vec3(.02,.015,.01),cx(mod(v,vK.w),.0,.14,w.y));rgh=.55;}
else if(k<16.5){ // 먼 건물: 창을 그려 넣은 벽
 vec2 z=vec2(vK.y,vK.z),b=q/z,f=fract(b),id=floor(b),fw=w/z;float g=cx(f.x,.28,.72,fw.x)*cx(f.y,.24,.8,fw.y),l=step(h12(id+vK.w*71.),.62);c=brickCol(q,w,c,vK.w);c=soot(c,q,vK.w,.9);if(abs(gN.y)<.5&&q.y>0.){vec2 e=(f-vec2(.28,.24))/vec2(.44,.56)*vec2(3.,4.),ew=fw/vec2(.44,.56)*vec2(3.,4.),ef=fract(e);float br=mix(cx(ef.x,.07,.93,ew.x)*cx(ef.y,.05,.95,ew.y),.78,smoothstep(.35,1.,max(ew.x,ew.y))),sl=cx(f.x,.24,.76,fw.x)*max(cx(f.y,.19,.24,fw.y),cx(f.y,.8,.87,fw.y));c=mix(c,vec3(.3,.26,.2)*(.8+.3*n2(q*3.)),sl);c=mix(c,mix(vec3(.02),vec3(.035,.032,.028),1.-br),g);add+=g*br*l*vec3(1.,.62,.27)*(.35+.5*h12(id+5.))*(.55+.45*n2(q*2.6+id))*.95*uLamp;}rgh=.9;}
else if(k<17.5){float n=n3(vWP*5.)*.6+n3(vWP*23.)*.4;c*=.75+.5*n;c=mix(c,vec3(.16,.055,.022)*(.6+.8*n),smoothstep(.5,.75,n3(vWP*1.9+vK.w*9.)+.2*n)*vK.z);rgh=vK.y+.2*n;mtl=.35;c*=1.6;}
else if(k>18.5){ // 세 가닥을 비틀어 꼰 밧줄. p 는 굵기
 float s=q.x*3.-q.y/(vK.y*7.),t=fract(s),lod=smoothstep(.3,.9,max(w.x*3.,w.y/(vK.y*7.))),gr=mix(1.,.28,lod)*smoothstep(0.,.32,min(t,1.-t));c*=mix(.34+.8*gr,.86,lod)*(.78+.4*n2(vec2(s*9.,q.y*30.)))*(.75+.45*n2(vWP.xz*4.+vWP.y*7.));bump+=vec3(0.,1.,0.)*(t-.5)*-.7*(1.-lod);rgh=.95;}
else{float t=smoothstep(.4,1.2,w.x*vK.z);c*=mix(.74+.3*cx(fract(q.x*vK.z),.2,.8,w.x*vK.z),.95,t);rgh=.8;}
diffuseColor.rgb=c;`;
const GROUND = /* glsl */`
uniform sampler2D uRefl,uReflZ;uniform mat4 uReflM,uReflI;
/** 비친 시선이 닿는 자리를 거울 화면의 깊이로 찾아간다. 화면 좌표가 아니라 세상 좌표로 읽으므로 고개를 돌려도 비친 것이 제자리에 있다 */
vec4 mirrorFind(vec3 P,vec3 R){float t=14.,er=0.;vec2 u=vec2(.5);for(int i=0;i<6;i++){vec4 q=uReflM*vec4(P+R*t,1.);u=q.xy/q.w;if(q.w<=0.)return vec4(0.);float d=texture2DLodEXT(uReflZ,clamp(u,.002,.998),0.).r;vec4 Q=uReflI*vec4(u*2.-1.,d*2.-1.,1.);vec3 q3=Q.xyz/Q.w-P;er=length(q3-R*t)/(t+.5);t=mix(t,clamp(dot(q3,R),.2,420.),.9);}
 // 찾지 못한 자리는 z 만큼 뭉개서 찢긴 자국을 숨긴다
 return vec4(u,smoothstep(.06,.3,er),1.);}
vec4 mirrorTap(vec2 u,float lod){vec4 c=texture2DLodEXT(uRefl,clamp(u,.002,.998),lod);vec2 e=smoothstep(vec2(.0),vec2(.05),u)*smoothstep(vec2(1.),vec2(.95),u);float a=min(c.a,1.)*e.x*e.y;return vec4(min(c.rgb,vec3(5.))*a,a);}
vec4 mirrorAt(vec3 P,vec3 R,float lod){vec4 u=mirrorFind(P,R);vec4 c=mirrorTap(u.xy,mix(lod,5.,u.z))*u.w;return vec4(c.rgb/max(c.a,1e-3),c.a);}
`;
const FLOORH = /* glsl */`
/** 수레가 다닌 길에 팬 바퀴 자국의 깊이. 길마다 조금씩 구불거린다 */
float rut1(float o,float along,float a,float b){o+=(fbm2(vec2(along*.07,b))-.5)*2.2;float m=smoothstep(a-3.,a+3.,along)*(1.-smoothstep(b-3.,b+3.,along)),q=abs(abs(o)-.74),e=abs(abs(o-.55)-.74);return m*(smoothstep(.17,.03,q)+.55*smoothstep(.13,.03,e)*smoothstep(.45,.6,n2(vec2(along*.3,a))));}
float ruts(vec2 p){float r=0.;if(p.y<-24.)r=max(rut1(p.y+57.5,p.x,1.,76.),rut1(p.x-42.,p.y,-57.,-24.));if(p.x<-92.)r=max(r,rut1(p.x+98.5,p.y,12.,104.));if(p.x>68.)r=max(r,rut1(p.x-73.2,p.y,14.,104.));return r;}
/** 흙의 높낮이. 굵은 자갈과 잔 재 */
float dirtH(vec2 p){vec2 c=p*5.5,i=floor(c);float h=h12(i),st=step(.72,h)*smoothstep(.42,.1,length(fract(c)-.3-.4*vec2(h12(i+3.),h12(i+7.)))/(.5+.6*h));return st*.5+n2(p*13.)*.3+n2(p*41.)*.16-ruts(p)*.75;}
`;
const FLOOR = /* glsl */`
vec2 p=vWP.xz,q=vK.y>.5?p.yx:p,w=fwidth(q);float ds=distance(cameraPosition,vWP),k=vK.x;vec3 c=diffuseColor.rgb;float mac=fbm2(p*.19),low=fbm2(p*.31+11.);
float dirt=smoothstep(.35,.7,vK.z+.6*(fbm2(p*.8)-.5)+.25*(n2(p*3.1)-.5));vec4 s=settCol(q,w,c);vec3 ea=vec3(.05);
float ru=0.,ct=smoothstep(2.,-14.,p.y),fine=1.-smoothstep(.02,.09,max(w.x,w.y));
if(dirt>.02){ru=ruts(p);float co=smoothstep(.5,.72,fbm2(p*.16+21.)+.12*(n2(p*7.)-.5)),as=smoothstep(.52,.7,fbm2(p*.27+5.)),h=dirtH(p);vec2 E=vec2(.025,0.);
 vec3 e0=mix(vec3(.15,.12,.086),vec3(.14,.127,.112),ct)*(.6+.75*fbm2(p*1.6))*(.72+.5*mix(.5,n2(p*17.),fine));e0=mix(e0,vec3(.225,.205,.183)*(.7+.5*n2(p*11.)),as*(.25+.35*ct));e0=mix(e0,vec3(.02,.02,.022)*(.7+1.2*step(.8,n2(p*29.))*fine),co*(.25+.4*ct));e0*=.72+.62*mix(.4,h,fine);
 float gr=smoothstep(.52,.72,fbm2(p*.23+3.)+.1*(n2(p*8.)-.5))*(1.-ru);ea=mix(e0,vec3(.062,.074,.026)*(.45+.95*mix(.5,n2(p*vec2(19.,27.)),fine)),gr*mix(.85,.4,ct));ea*=1.-.45*ru;
 bump+=vec3(h-dirtH(p+E.xy),0.,h-dirtH(p+E.yx))*7.*dirt*fine*vec3(1.);}
float pud=smoothstep(.565,.62,low+.05*(n2(p*2.1)-.5)-(.09-.13*ru)*dirt)*uWet*step(.9,gN.y),mud=smoothstep(.48,.74,mac+.14*n2(p*3.));bump*=1.-.97*smoothstep(0.,.5,pud);
c=mix(s.rgb*(.8+.35*mac),ea,mud*.3);c=mix(c,ea,dirt);bump+=(vec3(1.,0.,0.)*(vK.y>.5?gSett.y:gSett.x)+vec3(0.,0.,1.)*(vK.y>.5?gSett.x:gSett.y))*.62*(1.-dirt)*(1.-pud*.94);
float wt=uWet*(.55+.45*smoothstep(.3,.6,low));c*=1.-wt*.3;c=mix(c,c*.5+vec3(.006,.005,.004),pud);diffuseColor.rgb=c;
float film=wt*mix(s.a,.06+.3*ru,dirt);rgh=mix(mix(.92,.36,film),.12,pud);rgh+=smoothstep(12.,60.,ds)*mix(.32,.22,pud);
{float nv=max(dot(gV,normalize(gN+bump*.4)),0.),fr=.03+.97*pow(1.-nv,5.);vec3 N=normalize(gN+bump*.18*(1.-pud)+vec3(n2(p*5.+uTime*.3)-.5,0.,n2(p*5.+7.-uTime*.3)-.5)*.012*pud),R=reflect(-gV,N);R.y=max(R.y,.01);
 float kf=fr*(pud*.92+film*.34)*mix(.3,1.,smoothstep(.984,.9995,gN.y));if(kf>.004&&gIn<.5){vec4 m=mirrorAt(vWP,normalize(R),mix(3.6,.6,pud));add+=mix(skyBase(normalize(R))*.8*mix(.12,1.,lm(vWP.xz).a),m.rgb,m.a)*kf;diffuseColor.rgb*=1.-kf;}}
`;
const SIGN = /* glsl */`uniform sampler2D uSign;`, SIGNB = /* glsl */`
vec4 t=texture2D(uSign,vPR);float wear=n3(vWP*6.)*.6+n3(vWP*21.)*.4;if(t.a<mix(.4,.28+wear*.75,vK.y))discard;diffuseColor.rgb=t.rgb*diffuseColor.rgb*(.7+.4*wear);rgh=.7;add+=t.rgb*vColor.rgb*vK.z*uLamp;`;

const VERT = /* glsl */`varying vec3 vWP;varying vec3 vWN;varying vec2 vPR;flat varying vec4 vK;attribute vec4 aK;attribute vec4 aM;uniform float uEng,uLoom,uTime;
float gAng;vec2 piv;
vec2 rot2(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
/** 베틀의 때. 기계마다 조금씩 어긋난다 */
float beat(){
#ifdef USE_INSTANCING
 return uLoom*(.96+.08*fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*437.5))+instanceMatrix[3].x*2.1+instanceMatrix[3].z*1.3;
#else
 return uLoom;
#endif
}`;
/** aM = (방식, a, b, c). 1 x축 회전, 2 흔들림, 3 오르내림, 4 북 오가기, 5 z축 회전, 7 바람에 나부낌(a 크기, b 때, c 방향) */
const MOVE_N = `if(aM.x>.5){if(aM.x<1.5)objectNormal.yz=rot2(objectNormal.yz,-uEng*aM.w);else if(aM.x>4.5&&aM.x<5.5)objectNormal.xy=rot2(objectNormal.xy,uEng*aM.w);}`;
const MOVE_P = `if(aM.x>.5){float T=aM.x;if(T<1.5)transformed.yz=rot2(transformed.yz-aM.yz,-uEng*aM.w)+aM.yz;
else if(T<2.5){float a=beat();a=sin(a+.35*sin(a))*aM.w;transformed.yz=rot2(transformed.yz-aM.yz,a)+aM.yz;}
else if(T<3.5){float a=sin(beat()*.5+aM.y);transformed.y+=sign(a)*pow(abs(a),.4)*aM.z;}
else if(T<4.5){float a=mod(beat()+2.2,12.5664)/6.28318,f=clamp(fract(a)*3.2,0.,1.);transformed.x+=aM.y*(a<1.?mix(-1.,1.,f):mix(1.,-1.,f));transformed.yz=rot2(transformed.yz-vec2(aM.z,aM.w),sin(beat()+.35*sin(beat()))*.16)+vec2(aM.z,aM.w);}
else if(T<5.5)transformed.xy=rot2(transformed.xy-aM.yz,uEng*aM.w)+aM.yz;
else{float a=(sin(uTime*1.5+aM.z)*.6+sin(uTime*2.6+aM.z*2.3)*.28+.35)*aM.y;transformed.xz+=vec2(cos(aM.w),sin(aM.w))*a;transformed.y+=abs(a)*.12;}}`;

/** 표준 재질에 그을음 도시의 빛을 더한다 */
function patch(key, head, body, extra = {}, o = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.8, vertexColors: true, ...o });
  m.onBeforeCompile = (s) => {
    uni(s, extra);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT}`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${MOVE_N}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${MOVE_P}
#ifdef USE_INSTANCING
 vWN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal);
#else
 vWN=normalize(mat3(modelMatrix)*objectNormal);
#endif
 vPR=uv;vK=aK;`).replace('#include <project_vertex>', `#include <project_vertex>${WPOS_V}`);
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\nvarying vec3 vWP;varying vec3 vWN;vec3 gCol,add,bump,gT,gB,gN,gV,gFrame;float rgh,mtl,gIn;vec2 gSett;${AIR}${KIND}${head}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nadd=bump=vec3(0.);rgh=.8;mtl=0.;gSett=vec2(0.);gN=normalize(vWN+vec3(1e-5))*(gl_FrontFacing?1.:-1.);gV=normalize(cameraPosition-vWP);gT=abs(gN.y)>.95?vec3(1.,0.,0.):normalize(cross(vec3(0.,1.,0.),gN));gB=cross(gN,gT);gIn=indoor(vWP+gN*.25);\n{${body}}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rgh,.06,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mtl;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(bump,0.)).xyz);')
      .replace('#include <lights_fragment_begin>', LIGHTS)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{vec4 L=lm(vWP.xz+gN.xz*.7);float hg=vWP.y-land(vWP.xz),vis=mix(mix(mix(L.a,sqrt(L.a),.75)*1.12,1.,smoothstep(0.,22.,hg)),.5+.5*exp(-gWin*.3),gIn);reflectedLight.indirectDiffuse*=vis;
 reflectedLight.indirectDiffuse+=diffuseColor.rgb*L.rgb*uLamp*exp(-max(hg-3.4,0.)*mix(.24,.1,gIn))*(.72+.28*gN.y);
 // 등 가까이에서도 하얗게 타지 않게 누른다
 float l=max(reflectedLight.directDiffuse.r,reflectedLight.directDiffuse.g);reflectedLight.directDiffuse/=1.+max(l-.55,0.)*.9;reflectedLight.directSpecular=min(reflectedLight.directSpecular*.6,vec3(.9));totalEmissiveRadiance+=add;}`)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb=fogged(gl_FragColor.rgb,vWP);');
  };
  m.customProgramCacheKey = () => `mill-${key}`; return m;
}
export const townMat = () => patch('town', PANE, TOWN);
export const groundMat = () => patch('ground', GROUND + FLOORH, FLOOR);
export const signMat = (tex) => patch('sign', SIGN, SIGNB, { uSign: { value: tex } }, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

// ── 물
/** 운하. 탁한 물에 공장과 하늘이 비치고 검댕이 떠다닌다 */
export const waterMat = () => new THREE.ShaderMaterial({ uniforms: airUniforms(), vertexShader: 'varying vec3 vWP;varying vec2 vF;attribute vec2 aF;void main(){vF=aF;vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 vWP;varying vec2 vF;${AIR}${GROUND.replaceAll('uRefl', 'uWat')}
/** 결 하나의 기울기. 픽셀보다 잘면 그리지 않고 잃은 만큼을 z 에 모은다. 멀리서 결이 낱낱의 흰 점으로 튀지 않고 번진 윤슬이 된다 */
void oct(inout vec3 g,vec2 p,vec2 f,float a,vec2 v,float px){float k=1.-smoothstep(.16,.5,px*max(f.x,f.y));g.z+=(1.-k*k)*a*a*.34;if(k<.01)return;vec2 q=p*f+v*uTime;float e=.12,h=n2(q);g.xy+=k*a*vec2(n2(q+vec2(e,0.))-h,n2(q+vec2(0.,e))-h)/e;}
void main(){vec3 V=normalize(cameraPosition-vWP);float d=distance(cameraPosition,vWP);vec2 p=vWP.xz;float px=max(length(dFdx(p)),length(dFdy(p))),ruf=mix(.3,1.15,smoothstep(.36,.66,fbm2(p*vec2(.05,.13)+uTime*.012))),fo=vF.x;
 vec3 g=vec3(0.);oct(g,p,vec2(.33,.62),.016,vec2(.1,.03),px);oct(g,p,vec2(1.1,1.7),.03*ruf,vec2(-.2,.13),px);oct(g,p,vec2(3.3,4.3),.034*ruf,vec2(.5,-.36),px);oct(g,p,vec2(8.1,9.7),.03*ruf,vec2(-1.1,.9),px);oct(g,p,vec2(4.,4.6),.2*fo,vec2(1.9,-2.1),px);
 vec3 N=normalize(vec3(-g.x,1.,-g.y)),R=reflect(-V,N);R.y=max(abs(R.y),.004);R=normalize(R);
 // 비친 모습은 잃은 결만큼 위아래로 번진다. 자리는 한 번만 찾고 그 둘레를 세로로 훑는다
 float sg=sqrt(g.z),fr=.03+.97*pow(1.-max(dot(V,N),0.),3.7);vec4 u=mirrorFind(vWP,R);vec4 m=vec4(0.);float ld=mix(.5+smoothstep(12.,80.,d)*.9+min(sg*14.,1.),4.5,u.z);for(int i=-2;i<=2;i++){float o=float(i);m+=mirrorTap(u.xy+vec2(0.,o*(.0025+sg*.55)),ld)*(3.-abs(o))/9.;}m*=u.w;vec3 r=mix(skyBase(R),m.rgb/max(m.a,1e-3),m.a);
 vec4 L=lm(p);vec3 deep=vec3(.034,.031,.019)*(uHemi*.9*L.a+uSunCol*uSi*.16*sunAt(vWP)+L.rgb*uLamp*.5);
 float sc=smoothstep(.64,.78,fbm2(p*vec2(.22,.5)+vec2(uTime*.012,0.))+.16*(n2(p*3.)-.5));fr*=1.-sc*.35;vec3 c=mix(deep*(1.+sc*1.5),r,fr);
 {vec3 H=normalize(V+uSunDir);vec2 q=-H.xz/H.y-g.xy;float v=.0005+g.z;c+=uSunCol*uSi*exp(-dot(q,q)/(2.*v))*(.05+.95*pow(1.-max(dot(V,H),0.),5.))*.75*sqrt(.0005/v+.12)*(1.-sc*.6)*sunAt(vWP);}
 float f2=smoothstep(.35,.8,fo*(.6+.8*n2(p*6.+vec2(uTime*1.5,-uTime))));c=mix(c,(uHemi*.32*L.a+uSunCol*uSi*.1*sunAt(vWP)+L.rgb*uLamp*.4)*.8,f2*.75);
 gl_FragColor=vec4(fogged(c,vWP),1.);}` });

// ── 하늘. 엔진의 하늘 위에 매연 층이 겹겹이 낀 하늘을 덮어 그린다
export function buildSky(world) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1000, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: airUniforms(), vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 d;${AIR}
void main(){vec3 r=normalize(d);float s=max(dot(r,uSunDir),0.),az=atan(r.x,-r.z);vec3 c=skyBase(r);float y=max(r.y,0.);
 float disc=smoothstep(.99955,.99972,s);c+=mix(uGlowC*3.4,vec3(.85,.86,.8)*(.7+.4*n3(r*160.)),uMoon)*disc*mix(.85,.8,uMoon)+uGlowC*pow(s,260.)*.6;
 if(uMoon>.4){vec3 q=r*190.;float st=step(.9975,h13(floor(q)))*smoothstep(.5,.1,length(fract(q)-.5));c+=st*.35*smoothstep(.25,.7,y);}
 // 높은 구름, 그 아래 옆으로 길게 깔린 매연 층
 vec2 uv=r.xz/(y+.16);float n=fbm2(uv*.7+uTime*.0035)*.6+fbm2(uv*vec2(2.1,2.6)-uTime*.005)*.4,k=smoothstep(1.-uCloud-.14,1.-uCloud+.24,n)*smoothstep(.02,.22,y);
 float n1=fbm2(uv*.7+uSunDir.xz*.09+uTime*.0035)*.6+fbm2(uv*vec2(2.1,2.6)+uSunDir.xz*.2-uTime*.005)*.4,lit=clamp(.5+(n-n1)*3.2,0.,1.);
 vec3 cc=mix(mix(uSkyLo,uSkyHi,.6)*.62,mix(uSkyLo,uSkyHi,.3)*1.12+uGlowC*(.12+.7*pow(s,3.))*(1.-uMoon*.7),lit);c=mix(c,cc,k*.86*(1.-disc*.5));
 for(int i=0;i<4;i++){float fi=float(i),b=.045+fi*.062,a=az+fi*2.3+uTime*.0016*(1.+fi*.4),wv=fbm2(vec2(a*2.2,fi*7.+uTime*.004)),t=.018+.05*fbm2(vec2(a*3.1+fi*5.,3.));float v=(r.y-b-(wv-.5)*.07)/t;
  float st=exp(-v*v)*smoothstep(.32,.62,fbm2(vec2(a*6.5+fi*3.,r.y*34.+fi*4.)));vec3 sc=mix(uSkyLo*.5+uFogC*.16,haze(r)*1.05,.3+.35*pow(s,2.));c=mix(c,sc,st*(.62-.09*fi));}
 // 안개 너머의 황야 능선
 for(int i=0;i<3;i++){float fi=float(i),h=.085-.022*fi+.05*(fbm2(vec2(az*(1.6+fi)+fi*9.,2.))-.5)*(1.4-fi*.2);float e=smoothstep(h+.0025,h-.0025,r.y);c=mix(c,mix(haze(r),haze(r)*vec3(.5,.52,.58),.42-.1*(2.-fi)),e*(1.-.15*fi));}
 c=mix(c,haze(r)*(1.+.1*y)+(n-.5)*.05,thick()*(1.-.35*smoothstep(.25,.9,y))); // 짙은 안개는 능선도 구름도 지운다
 gl_FragColor=vec4(mix(haze(r),c,smoothstep(-.03,.05,r.y)),1.);}` })); m.frustumCulled = false; m.renderOrder = -9; world.scene.add(m);
}

// ── 빛 지도
const X0 = -150, Z0 = -100, W = 560, H = 500, PX = 0.5; // 0.5m 격자
/** 건물 높이를 모아 하늘이 트인 정도, 먼 그림자, 등불이 번진 바닥을 굽는다 */
export class LightMap {
  constructor(world) {
    this.world = world; this.h = new Float32Array(W * H); this.splats = []; this.last = null; this.sh = new Uint16Array(W * H);
    S.uMapR.value.set(X0, Z0, 1 / (W * PX), 1 / (H * PX));
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = X0 + (i + 0.5) * PX, z = Z0 + (j + 0.5) * PX; this.h[j * W + i] = Math.abs(z) < half(x) ? -1 : land(x, z); }
  }
  /** 높이 h 까지 찬 덩어리 */
  solid(x0, x1, z0, z1, h) { for (let j = Math.max(0, Math.round((z0 - Z0) / PX)); j < Math.min(H, Math.round((z1 - Z0) / PX)); j++) for (let i = Math.max(0, Math.round((x0 - X0) / PX)); i < Math.min(W, Math.round((x1 - X0) / PX)); i++) { const k = j * W + i; if (this.h[k] < h) this.h[k] = h; } }
  /** 바닥에 번지는 등불. r 은 반경(m) */
  glow(x, z, color, i = 1, r = 5) { const c = new THREE.Color(color); this.splats.push([x, z, c.r * i, c.g * i, c.b * i, r]); }
  bake() {
    const a = new Float32Array(W * H * 4), { h } = this, C = W / 2, D = H / 2, vis = new Float32Array(C * D), room = new Int8Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) room[j * W + i] = roomAt(X0 + (i + 0.5) * PX, Z0 + (j + 0.5) * PX);
    const dirs = Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * 6.283), Math.sin((i / 10) * 6.283)]), at = (i, j) => (i < 0 || j < 0 || i >= C || j >= D ? 0 : h[j * 2 * W + i * 2]);
    for (let j = 0; j < D; j++) for (let i = 0; i < C; i++) { const g = Math.min(at(i, j), land(X0 + i, Z0 + j)) + 1; let s = 0; for (const [c, q] of dirs) { let t = 0; for (const d of [2, 4, 7, 12, 19]) t = Math.max(t, (at(Math.round(i + c * d), Math.round(j + q * d)) - g) / d); s += 1 / (1 + t * t); } vis[j * C + i] = 0.12 + 0.88 * (s / 10); }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = Math.min(C - 1.001, Math.max(0, i / 2 - 0.25)), v = Math.min(D - 1.001, Math.max(0, j / 2 - 0.25)), iu = u | 0, iv = v | 0, fu = u - iu, fv = v - iv, k = iv * C + iu; a[(j * W + i) * 4 + 3] = (vis[k] * (1 - fu) + vis[k + 1] * fu) * (1 - fv) + (vis[k + C] * (1 - fu) + vis[k + C + 1] * fu) * fv; }
    for (const [x, z, r, g, b, R] of this.splats) { const L = R * 3, id = roomAt(x, z); for (let j = Math.max(0, Math.floor((z - L - Z0) / PX)); j < Math.min(H, (z + L - Z0) / PX); j++) for (let i = Math.max(0, Math.floor((x - L - X0) / PX)); i < Math.min(W, (x + L - X0) / PX); i++) { const k = j * W + i; if (room[k] !== id) continue; const d = ((X0 + (i + 0.5) * PX - x) ** 2 + (Z0 + (j + 0.5) * PX - z) ** 2) / (R * R); if (d > 9) continue; const f = (1 / (1 + d) ** 2) * (1 - d / 9), q = k * 4; a[q] += r * f; a[q + 1] += g * f; a[q + 2] += b * f; } }
    const f = new Uint16Array(W * H * 4); for (let i = 0; i < f.length; i++) f[i] = THREE.DataUtils.toHalfFloat(a[i]);
    const tex = (d, fmt) => { const t = new THREE.DataTexture(d, W, H, fmt, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return this.world.own(t); }; S.uLM.value = tex(f, THREE.RGBAFormat); S.uSh.value = this.tex = tex(this.sh, THREE.RedFormat);
  }
  /** 해가 움직였을 때만 다시 훑는다. 해 쪽 이웃의 그늘 높이에서 한 칸만큼 내려온 값과 제 높이 중 큰 쪽 */
  shade(dir) {
    if (this.last && this.last.angleTo(dir) < 0.012) return; this.last = dir.clone(); const f = Math.hypot(dir.x, dir.z) || 1e-4, dx = dir.x / f, dz = dir.z / f, m = Math.max(Math.abs(dx), Math.abs(dz)), sx = dx / m, sz = dz / m, drop = (dir.y / f) * (PX / m), { h, sh } = this, s = (this.buf ??= new Float32Array(W * H)), alongX = Math.abs(dx) >= Math.abs(dz), A = alongX ? W : H, B = alongX ? H : W, up = (alongX ? sx : sz) > 0, side = alongX ? sz : sx;
    for (let q = 0; q < A; q++) { const p = up ? A - 1 - q : q, o = p + (up ? 1 : -1); for (let b = 0; b < B; b++) { const k = alongX ? b * W + p : p * W + b; let v = -1e3; if (o >= 0 && o < A) { const c = clamp(b + side, 0, B - 1.001), i = c | 0, t = c - i, k0 = alongX ? i * W + o : o * W + i, st = alongX ? W : 1, a = Math.max(s[k0], h[k0]), e = Math.max(s[k0 + st], h[k0 + st]); v = a * (1 - t) + e * t - drop; } s[k] = v; } }
    for (let i = 0; i < s.length; i++) sh[i] = THREE.DataUtils.toHalfFloat(Math.max(s[i], -20)); this.tex.needsUpdate = true;
  }
}
/** 매 프레임 시간대 값을 옮겨 적는다 */
export function tickLook(T) { S.uLamp.value = T.lamp; S.uGlowC.value.copy(T.glow); S.uFogC.value.copy(T.fog); S.uFogD.value = T.fd; S.uSi.value = T.si; S.uMoon.value = T.moon; S.uCloud.value = T.cloud; S.uHemi.value.copy(T.hs).multiplyScalar(T.hi * 1.6 / 3.1416); }
