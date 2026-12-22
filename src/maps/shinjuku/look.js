import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, NOISE } from '../../lib/materials.js';
import { V3, M, clamp, ss } from '../../lib/util.js';
import { Y, inR } from './layout.js';

// 실내는 등이 수백 개라 실제 조명으로는 밝힐 수 없다. 대신 층마다 바닥 빛의 세기를 한 장의 지도에
// 미리 구워 두고, 벽·물건·사람·전동차가 모두 같은 지도를 읽어 밝기를 정한다.

/** 표면 종류. 재질 하나가 이 번호를 보고 무늬와 광택을 바꾸므로 구역 하나가 그리기 한 번으로 끝난다 */
export const S = { plain: 0, floor: 1, tile: 2, ceil: 3, steel: 4, pave: 5, asphalt: 6, conc: 7, art: 8, dots: 9, bars: 10, groove: 11, ads: 12, led: 13, lightA: 14, lightB: 15, facade: 16, wood: 17, neon: 18, car: 19, mosaic: 20, shutter: 21, louver: 22, granite: 23, ballast: 24, neonTube: 25 };
export const MAP = { x0: -138, z0: -24, w: 192, h: 48, k: 8, rows: 3 };

const f = (v) => (Number.isInteger(v) ? `${v}.` : String(v));
const LIGHT = /* glsl */`
uniform sampler2D tLight,tSpill;uniform float uTime,uA,uB,uS;uniform vec3 uColA,uColB,uP;uniform vec4 uHead[2];
const vec2 MO=vec2(${MAP.x0}.,${MAP.z0}.),MS=vec2(${MAP.w}.,${MAP.h}.);
float gFloor;vec4 gRaw;vec3 gSpill;
vec4 row(sampler2D t,vec2 q,float r){return texture2D(t,vec2(q.x,(clamp(q.y,.006,.994)+r)/3.));}
/** 바닥에 닿는 빛. xyz = 색, w = 물건이 드리운 접촉 그늘(1 = 트임) */
vec4 lightAt(vec3 P,vec3 N){
 vec2 q=(P.xz+N.xz*.35-MO)/MS;float s=smoothstep(-2.85,-1.2,P.y),p=smoothstep(-8.25,-6.6,P.y),l=p+s,i=min(floor(l),1.),f=l-i;
 gFloor=mix(mix(${f(Y.plat)},${f(Y.hall)},p),0.,s);
 gRaw=mix(row(tLight,q,i),row(tLight,q,i+1.),f);gSpill=mix(row(tSpill,q,i),row(tSpill,q,i+1.),f).rgb;gSpill*=gSpill*2.4*uS;
 vec3 E=(uColA*gRaw.r*uA+uColB*gRaw.g*uB)*2.;float tun=(1.-p)*smoothstep(50.5,55.,abs(P.x));
 E=mix(E,vec3(1.,.86,.62)*(.035+.5*pow(.5+.5*cos(P.x*.5236),10.)),tun);
 if(P.y<-8.2)for(int k=0;k<2;k++){vec4 h=uHead[k];float d=(P.x-h.x)*h.y,o=P.z-h.z;if(d>0.)E+=vec3(1.,.97,.88)*h.w*exp(-d*.045)*exp(-o*o/(2.+d*d*.05))*smoothstep(0.,3.,d)*1.3;}
 return vec4(E,gRaw.b);}
`;
const FRAG = /* glsl */`
varying vec3 vWP,vN,vC;varying vec2 vUv2;flat varying vec4 vM;
uniform sampler2D tArt,tLed,tRefl;uniform mat4 uReflM;uniform float uPlane,uReflOn,uReflPx,uLed;
${NOISE}${LIGHT}
float seam(vec2 u,vec2 s,float w){vec2 g=abs(fract(u/s-.5)-.5)*s,f=fwidth(u)*.75+1e-5;vec2 l=1.-smoothstep(vec2(w)-f,vec2(w)+f,g);l*=min(vec2(1.),w*2./f);return max(l.x,l.y);}
/** 거울 화면을 '반사된 시선이 닿는 자리' t 미터 앞으로 찾아 읽는다. 흔들림(q)과 번짐(rough)은 바닥의 기울기라서, 멀거나 가깝거나 비친 것이 제자리에 붙어 있다 */
vec3 mirrorAt(vec3 P,vec3 V,vec2 q,float rough,float t){
 vec3 h=normalize(vec3(V.x,0.,V.z)+1e-5),s=vec3(0.);float k=0.,lod=log2(max(1.,rough*.6*uReflPx));
 for(int i=0;i<7;i++){float a=(float(i)-3.)/3.,w=exp(-a*a*2.);vec3 R=reflect(-V,normalize(vec3(q.x,1.,q.y)+h*a*rough));R.y=max(abs(R.y),.004);vec4 r=uReflM*vec4(P+R*t,1.);s+=min(textureLod(tRefl,r.xy/r.w,lod).rgb,vec3(5.))*w;k+=w;}
 return s/k;}
vec4 lerpArt(vec2 u){return texture2D(tArt,u);}
void main(){
 vec3 alb=vC,N=normalize(vN),V=normalize(cameraPosition-vWP);float gloss=vM.z,emi=vM.y;int id=int(vM.x+.5),mode=int(vM.w+.5);vec2 u=vUv2;float mirror=0.,ao=1.;vec3 glow=vec3(0.);vec2 warp=vec2(0.);
 float dist=length(cameraPosition-vWP);
 if(id==${S.floor}){vec2 c=floor(u/.6);float h=h12(c);float sp=n2(u*90.)*.5+n2(u*31.)*.5;alb*=.94+.09*h;alb*=.93+.14*mix(sp,.5,smoothstep(5.,18.,dist));alb*=1.-.34*seam(u,vec2(.6),.004);float wear=fbm2(u*.35);alb*=.93+.12*wear;mirror=(.55+.45*wear)*(1.-.8*seam(u,vec2(.6),.004));gloss=.95;warp=(vec2(h12(c+7.),h)-.5)*.006+(vec2(n2(u*7.),n2(u*7.+9.))-.5)*.004;}
 else if(id==${S.granite}){float sp=n2(u*70.);alb*=.82+.36*mix(sp,.5,smoothstep(4.,16.,dist));alb*=1.-.3*seam(u,vec2(.9,.6),.004);mirror=.7;gloss=1.;}
 else if(id==${S.tile}){vec2 s=vec2(.2,.1);vec2 q=vec2(u.x+floor(u.y/s.y)*.1,u.y),c=floor(q/s);float h=h12(c);alb*=.93+.1*h;alb*=1.-.28*seam(q,s,.0032);N=normalize(N+(vec3(h12(c+3.),h12(c+5.),h12(c+9.))-.5)*.05*(1.-smoothstep(3.,9.,dist)));gloss=mix(.75,.4,smoothstep(4.,14.,dist));}
 else if(id==${S.mosaic}){vec2 s=vec2(.05);vec2 c=floor(u/s);float h=h12(c);alb*=mix(.72+.5*h,1.,smoothstep(4.,14.,dist));alb*=1.-.3*seam(u,s,.0025);gloss=.6;}
 else if(id==${S.ceil}){alb*=.96+.05*h12(floor(u/vec2(1.2,.6)));alb*=1.-.35*seam(u,vec2(1.2,.6),.005);}
 else if(id==${S.louver}){float k=abs(fract(u.y/.15-.5)-.5)*.15,f=fwidth(u.y)+1e-4;alb*=1.-.72*(1.-smoothstep(.018-f,.018+f,k))*min(1.,.04/f);}
 else if(id==${S.steel}){float b=n2(vec2(u.x*3.,u.y*260.))*.6+n2(vec2(u.x*1.1,u.y*70.))*.4;alb*=.9+.18*mix(b,.5,smoothstep(2.,9.,dist));gloss=max(gloss,.8);}
 else if(id==${S.pave}||id==${S.asphalt}){float pud=smoothstep(.5,.57,fbm2(vWP.xz*.23+4.)+.06*(n2(vWP.xz*1.9)-.5))*step(.5,N.y);if(id==${S.pave}){vec2 c=floor(u/.3);alb*=.84+.28*h12(c);alb*=1.-.4*seam(u,vec2(.3),.004);}else alb*=.75+.5*mix(n2(u*46.),.5,smoothstep(6.,20.,dist));alb*=mix(1.,.55,pud);/* 고인 물만 비친다. 블록과 아스팔트는 젖어 어두울 뿐이다 */ mirror=pud;gloss=pud;warp=(vec2(n2(u*9.),n2(u*9.+4.))-.5)*.008*smoothstep(30.,6.,dist);}
 else if(id==${S.conc}||id==${S.ballast}){float n=fbm2(u*1.3)*.6+n2(u*23.)*.4;alb*=id==${S.ballast}?.45+1.1*mix(n2(u*17.),.5,smoothstep(10.,30.,dist)):.78+.42*n;}
 else if(id==${S.dots}){vec2 q=fract(u/.05)-.5;float d=length(q),f=fwidth(u.x)/.05;float k=smoothstep(.34+f,.34-f,d)*min(1.,.5/f);alb*=mix(.86,1.12,k);alb*=1.-.4*seam(u,vec2(.3),.004);N=normalize(N+vec3(q.x,0.,q.y)*k*step(.18,d)*1.2);gloss=.04;}
 else if(id==${S.bars}){float q=abs(fract(u.x/.075)-.5),v=abs(fract(u.y/.3)-.5),f=fwidth(u.x)/.075+1e-4;float k=smoothstep(.24+f,.24-f,q)*step(v,.44)*min(1.,.5/f);alb*=mix(.86,1.12,k);alb*=1.-.4*seam(u,vec2(.3),.004);gloss=.04;}
 else if(id==${S.groove}){float q=abs(fract(u.x/.018)-.5),f=fwidth(u.x)/.018;alb*=mix(1.-.6*smoothstep(.2,.35,q),.72,min(1.,f*1.4));gloss=.5;}
 else if(id==${S.wood}){float n=fbm2(vec2(u.x*1.2,u.y*22.));alb*=.72+.55*n;alb*=1.-.4*seam(u,vec2(9.,.18),.002);gloss=.35;}
 else if(id==${S.shutter}){float k=fract(u.y/.1);alb*=.72+.4*smoothstep(0.,.5,k)*smoothstep(1.,.75,k);gloss=.5;}
 else if(id==${S.car}){vec2 c=floor(u/.4);alb*=.92+.12*n2(u*60.);mirror=0.;gloss=.5;}
 else if(id==${S.art}){alb*=lerpArt(u).rgb;emi*=.55;}
 else if(id==${S.neon}){vec4 t=lerpArt(u);if(t.a<.35)discard;alb*=t.rgb;}
 else if(id==${S.ads}){ /* 네 장이 옆으로 이어진 그림을 차례로 넘긴다. vC.x = 한 장의 너비, vC.y = 시차 */
  float T=uTime/5.5+vC.y*7.,k=floor(T),f=smoothstep(.0,.09,fract(T));vec2 cell=vec2(mod(k,4.),0.);float loc=vC.z;float a=(u.x-loc)/vC.x;
  float cur=a<f?0.:-1.;float w=mod(k+cur+4.,4.);alb=lerpArt(vec2(u.x+w*vC.x,u.y)).rgb*(1.+.35*exp(-abs(a-f)*60.)*step(f,.99));vec2 px=fract(gl_FragCoord.xy*.5);emi*=.62;}
 else if(id==${S.led}){vec3 t=texture2D(tLed,u).rgb;vec2 q=fract(u*vec2(512.,160.))-.5;float f=length(fwidth(u*vec2(512.,160.)));float d=mix(smoothstep(.5,.3,length(q))*1.55,1.,clamp(f*1.6-.2,0.,1.));glow=t*d*emi;alb=vec3(.02);emi=0.;}
 else if(id==${S.lightA}){glow=vC*uColA*emi*max(uA,.02);alb=vec3(.7);emi=0.;}
 else if(id==${S.lightB}){glow=vC*uColB*emi*max(uB,.012);alb=vec3(.7);emi=0.;}
 else if(id==${S.neonTube}){float a=fract(sin(dot(floor(vWP.xz),vec2(12.9,78.2)))*437.);glow=vC*emi*(a>.93?.35+.65*step(.12,fract(sin(floor(uTime*13.)*7.1)*43.)):1.);emi=0.;}
 else if(id==${S.facade}){vec2 s=vec2(1.7,3.1),c=floor(u/s),q=fract(u/s);float h=h12(c+floor(vC.r*99.)),h2=h12(c.yy+3.);vec2 f=fwidth(u/s);float win=smoothstep(.07-f.x,.07+f.x,q.x)*smoothstep(.93+f.x,.93-f.x,q.x)*smoothstep(.2-f.y,.2+f.y,q.y)*smoothstep(.86+f.y,.86-f.y,q.y);
  float on=step(.5-.32*step(.55,h2),h);vec3 col=mix(vec3(1.,.78,.5),vec3(.8,.93,1.),step(.45,h12(c.yx+1.)));float in2=(.35+.65*smoothstep(.1,.9,q.y))*(.6+.4*step(.35,abs(q.x-.5)*2.+h12(c+2.)*.5))*(.55+.45*n2(u*vec2(3.,5.)+h*40.));glow=win*on*col*in2*(.25+.9*h12(c+11.))*emi;alb*=mix(1.,.25,win);emi=0.;gloss=.6*win;}

 // ── 빛
 vec3 E;float h=0.;
 if(mode==1){E=vec3(.86,.85,.8)*(N.y>.5?1.:N.y<-.5?.62:.82+.1*N.x)*(vWP.y<-8.2?.80:1.);gRaw=vec4(.4);gSpill=vec3(0.);ao=1.;}
 else {vec4 L=lightAt(vWP,N);h=vWP.y-gFloor;float up=N.y;float side=(.76+.09*abs(N.x))*(.80+.26*smoothstep(0.,2.2,h));float dn=.62;
  float k=up>0.?mix(side,1.,up):mix(side,dn,-up);
  float con=mix(1.,L.a,up>.5?1.:(1.-smoothstep(.0,1.1,abs(h)))*.8);if(up<-.5)con=1.;
  if(abs(up)<.5)con*=.70+.30*smoothstep(-.02,.42,abs(h));
  vec2 pd=vWP.xz-uP.xz;if(up>.5&&abs(vWP.y-uP.y)<.5)con*=1.-.55*exp(-dot(pd,pd)*13.);
  E=(L.rgb*con+gSpill*(up<-.5?.35:1.))*k+vec3(.012,.014,.02);
  if(mode==3)E*=.5;}
 vec3 col=alb*(E+emi)+glow;

 // ── 광택: 바닥은 거울 카메라로 찍은 그림을, 나머지는 천장 등 지도를 비춘다
 float F=.045+.955*pow(1.-clamp(dot(N,V),0.,1.),5.);
 bool street=id==${S.pave}||id==${S.asphalt};
 if(mirror>0.&&N.y>.5&&uReflOn>.5&&abs(vWP.y-uPlane)<.2){float t=street?26.:min(((gFloor>-9.?${f(Y.hallTop)}:${f(Y.platTop)})-vWP.y)/max(abs(V.y),.02),16.);
  vec3 c=mirrorAt(vWP,V,warp,street?.006:.022,t);
  float a=clamp((F*1.05+(street?.0:.055))*mirror*gloss,0.,.85);col=col*(1.-a*.7)+min(c,vec3(1.9))*a;}
 else if(gloss>.01&&mode!=1){vec3 r=reflect(-V,N);if(r.y>.03){float ce=gFloor>-1.?9.:(gFloor>-9.?${f(Y.hallTop)}:${f(Y.platTop)});ce=max(ce,vWP.y+.2);vec3 H=vWP+r*min((ce-vWP.y)/r.y,14.);vec4 e=lightAt(vec3(H.x,vWP.y,H.z),vec3(0.));col+=e.rgb*e.rgb*F*gloss*.9;}else col+=E*F*gloss*.35*(mirror>0.?2.:1.);}
 else if(gloss>.01)col+=vec3(.7)*F*gloss*.5;
 gl_FragColor=vec4(col,1.);}
`;
const VERT = /* glsl */`
attribute vec4 aM;varying vec3 vWP,vN,vC;varying vec2 vUv2;flat varying vec4 vM;
void main(){vec4 p=vec4(position,1.);vec3 n=normal;vC=color;
#ifdef USE_INSTANCING
 p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
#endif
#ifdef USE_INSTANCING_COLOR
 vC*=instanceColor;
#endif
 p=modelMatrix*p;vWP=p.xyz;vN=normalize(mat3(modelMatrix)*n);vUv2=uv;vM=aM;gl_Position=projectionMatrix*viewMatrix*p;}
`;
const GLASS_FRAG = /* glsl */`
varying vec3 vWP,vN,vC;varying vec2 vUv2;flat varying vec4 vM;uniform float uRide,uDir;
${NOISE}${LIGHT}
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vWP);if(dot(N,V)<0.)N=-N;vec4 L=lightAt(vWP,N);float F=.06+.94*pow(1.-dot(N,V),5.);vec3 r=reflect(-V,N);vec3 c=vC*.12*(L.rgb+.1);float a=vM.y;
 if(r.y>.02){float ce=gFloor>-1.?6.:(gFloor>-9.?${f(Y.hallTop)}:${f(Y.platTop)});vec3 H=vWP+r*min((ce-vWP.y)/r.y,9.);vec4 e=lightAt(vec3(H.x,vWP.y,H.z),vec3(0.));c+=e.rgb*e.rgb*F*1.6;}
 a=clamp(a+F*.55,0.,.9);
 // 달리는 동안의 창밖: 터널 벽과 스쳐 가는 등
 if(uRide>0.&&vM.w>.5){float x=vWP.x+uTime*26.*uDir;float wall=.012+.02*fbm2(vec2(x*.4,vWP.y*3.));float lamp=smoothstep(.93,1.,sin(x*.52))*exp(-pow((vWP.y+10.35)*5.,2.));float pipe=.05*smoothstep(.02,.0,abs(fract(vWP.y*2.2)-.5)-.04);vec3 t=vec3(.9,.95,1.1)*(wall+pipe)+vec3(1.,.8,.5)*lamp*1.5+c*.12+vec3(.018,.02,.022);c=mix(c,t,uRide);a=mix(a,1.,uRide);}
 gl_FragColor=vec4(c,a);}
`;

/** 사람. 관절은 정점 셰이더에서 굽힌다. aB = (뼈, 색 자리), 뼈: 0 몸 1·2 다리 3·4 팔 5 머리 6 치마·코트 자락 7 휴대전화 */
const PEOPLE_VERT = /* glsl */`
attribute vec4 aM;attribute vec2 aB;attribute vec4 iPose;attribute vec3 iC0,iC1,iC2;attribute vec2 iX;
varying vec3 vWP,vN,vC;varying vec2 vUv2;flat varying vec4 vM;flat varying float vFade;uniform float uNear;
void bend(inout vec3 p,inout vec3 n,vec3 o,float a){float c=cos(a),s=sin(a);p-=o;p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c)+o;n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c);}
void main(){vec3 p=position,n=normal;int b=int(aB.x+.5),s=int(aB.y+.5);float ph=iPose.x,am=iPose.y,tel=iPose.z,sit=iPose.w;
 vC=b==7?color:vec3(.016,.018,.026)+mix(vec3(dot(iC0,vec3(.3,.6,.1))),iC0,.6)*.12; /* 옷 색이 살짝 도는 짙은 실루엣 */
 if(b==1||b==2){float f=b==1?ph:ph+3.14159;float hip=-sin(f)*.46*am,knee=max(0.,sin(f+1.9))*.95*am+.03;hip=mix(hip,-1.5,sit);knee=mix(knee,1.5,sit);float w=smoothstep(.56,.42,position.y),w2=smoothstep(1.0,.80,position.y);bend(p,n,vec3(0.,.485,-.01),knee*w);bend(p,n,vec3(0.,.90,0.),hip*w2);}
 else if(b==3||b==4||b==7){float f=b==3?ph+3.14159:ph;float sh=-sin(f)*.38*am,el=-.18-.35*am*(.5-.5*sin(f));if(b!=3){sh=mix(sh,-.52,tel);el=mix(el,-1.65,tel);}sh=mix(sh,-.35,sit*(1.-tel));el=mix(el,-1.1,sit*(1.-tel));float w=smoothstep(1.17,1.07,position.y);bend(p,n,vec3(0.,1.12,-.005),el*w);bend(p,n,vec3(0.,1.375,0.),sh*smoothstep(1.44,1.34,position.y));if(b!=3&&tel>.5){float q=smoothstep(.1,.35,p.z)*.13;p.x+=q;}if(b==7&&tel<.5)p=vec3(0.,1.2,0.);}
 else if(b==6){float w=smoothstep(.98,.45,position.y);p.z+=sin(ph*2.)*.02*w*am+w*w*.03*am;p.z*=1.+.35*am*w;if(sit>.5){float k=smoothstep(.95,.5,position.y);p.z+=k*.40;p.y+=k*.36;}}
 else if(b==5){bend(p,n,vec3(0.,1.43,0.),.36*tel+.06*sin(ph*.25+iX.x*9.)*(1.-tel));}
 float bob=abs(cos(ph))*.03*am;p.y+=bob-sit*.455;if(b!=1&&b!=2)p.x+=sin(ph)*.012*am;
 vec4 w4=instanceMatrix*vec4(p,1.);vWP=w4.xyz;vN=normalize(mat3(instanceMatrix)*n);vUv2=uv;vM=aM;{float cd=distance(cameraPosition.xz,instanceMatrix[3].xz);vFade=iX.y*smoothstep(.75,1.35,cd/uNear)*smoothstep(2.3,3.1,cd);}gl_Position=projectionMatrix*viewMatrix*w4;}
`;
const PEOPLE_FRAG = /* glsl */`
varying vec3 vWP,vN,vC;varying vec2 vUv2;flat varying vec4 vM;flat varying float vFade;
${NOISE}${LIGHT}
void main(){if(vFade<fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))))discard; /* 카메라를 가리면 비쳐 보인다 */vec3 N=normalize(vN),V=normalize(cameraPosition-vWP);vec4 L=lightAt(vWP,vec3(0.));float h=vWP.y-gFloor;
 if(vWP.y<-8.3&&abs(vWP.z)>5.1)L.rgb=max(L.rgb,vec3(.8));
 float up=N.y*.5+.5;vec3 E=(L.rgb+gSpill)*mix(.34,1.02,up*up*.6+up*.4)*(.72+.28*smoothstep(0.,.9,h));float rim=pow(1.-clamp(dot(N,V),0.,1.),3.);
 vec3 c=vC*(E+vec3(.015,.017,.022))+vC*vM.y+L.rgb*rim*.10;gl_FragColor=vec4(c,1.);}
`;

const _c = new THREE.Color();
/** 재질 묶음과 매 프레임 바뀌는 값 */
export function makeLook(world, art) {
  const u = {
    tLight: { value: null }, tSpill: { value: null }, tArt: { value: art.tex }, tLed: { value: art.led }, tRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uPlane: { value: Y.hall }, uReflOn: { value: 0 }, uReflPx: { value: 540 }, uLed: { value: 1 },
    uTime: U.uTime, uA: { value: 1 }, uB: { value: 1 }, uS: { value: 1 }, uColA: { value: new THREE.Color(1, 0.985, 0.93) }, uColB: { value: new THREE.Color(0.95, 1, 0.94) }, uP: { value: V3(0, -99, 0) }, uNear: { value: 1 }, uHead: { value: [new THREE.Vector4(), new THREE.Vector4()] },
  };
  const mat = (o) => { const m = new THREE.ShaderMaterial({ uniforms: u, vertexColors: true, vertexShader: VERT, fragmentShader: FRAG, ...o }); m.uniforms = { ...u, ...(o?.uniforms ?? {}) }; m.userData.noCast = true; return world.own(m); };
  const glass = () => mat({ fragmentShader: GLASS_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uRide: { value: 0 }, uDir: { value: 1 } } });
  return { u, solid: mat(), glass: glass(), carGlass: [glass(), glass()], people: mat({ vertexShader: PEOPLE_VERT, fragmentShader: PEOPLE_FRAG }) };
}

/** 정적 형상을 모으는 묶음. 단위는 미터, uv 도 미터라서 무늬 크기가 저절로 맞는다 */
export class Zone {
  constructor(look) { this.look = look; this.sol = { p: [], n: [], u: [], c: [], m: [] }; this.gls = { p: [], n: [], u: [], c: [], m: [] }; }
  vert(b, p, n, u, c, m) { b.p.push(p[0], p[1], p[2]); b.n.push(n[0], n[1], n[2]); b.u.push(u[0], u[1]); b.c.push(c.r, c.g, c.b); b.m.push(m[0], m[1], m[2], m[3]); }
  attr({ s = S.plain, e = 0, g = 0, l = 0 }) { return [s, e, g, l]; }
  /** 축에 나란한 상자. f: 그릴 면(x X y Y z Z, 소문자가 음의 방향), 색은 c */
  box(x0, x1, y0, y1, z0, z1, o = {}) {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (z0 > z1) [z0, z1] = [z1, z0]; const b = o.glass ? this.gls : this.sol, c = _c.set(o.c ?? 0xffffff).clone(), m = this.attr(o), f = o.f ?? 'xXyYzZ';
    const q = (n, a, u) => { for (const i of [0, 1, 2, 0, 2, 3]) this.vert(b, a[i], n, u[i], c, m); }, r = o.rot;
    const uv = (a, k) => a.map((p) => (k === 'x' ? [p[2], p[1]] : k === 'y' ? (r ? [p[2], p[0]] : [p[0], p[2]]) : [p[0], p[1]]));
    const face = (n, a, k) => q(n, a, uv(a, k));
    if (f.includes('X')) face([1, 0, 0], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], 'x'); if (f.includes('x')) face([-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], 'x');
    if (f.includes('Y')) face([0, 1, 0], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 'y'); if (f.includes('y')) face([0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 'y');
    if (f.includes('Z')) face([0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 'z'); if (f.includes('z')) face([0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], 'z');
    return this;
  }
  /** 임의의 형상. mtx 로 놓는다 */
  geo(g0, mtx, o = {}) {
    const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, b = o.glass ? this.gls : this.sol, c = _c.set(o.c ?? 0xffffff).clone(), m = this.attr(o), nm = new THREE.Matrix3().getNormalMatrix(mtx ?? new THREE.Matrix4()), a = V3(), d = V3(), k = o.uv ?? [1, 1], flip = mtx && mtx.determinant() < 0;
    for (let i = 0; i < p.count; i++) { const j = flip ? i - (i % 3) + [0, 2, 1][i % 3] : i; a.fromBufferAttribute(p, j); if (mtx) a.applyMatrix4(mtx); d.fromBufferAttribute(n, j).applyMatrix3(nm).normalize(); this.vert(b, a.toArray(), d.toArray(), uv ? [uv.getX(j) * k[0], uv.getY(j) * k[1]] : [0, 0], c, m); }
    return this;
  }
  /** 그림판 한 장. cell: art.js 의 칸. ry 0 이면 남쪽(+z)을 본다. 눕힐 때는 rx */
  art(cell, x, y, z, ry, w, h, o = {}) {
    const mt = o.m ?? M(x, y, z, o.rx ?? 0, ry), n = V3(0, 0, 1).transformDirection(mt).toArray(), v = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([a, b]) => V3(a, b, 0).applyMatrix4(mt).toArray()), [u0, v0, u1, v1] = cell.uv;
    const uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], ads = o.s === S.ads, c = ads ? { r: u1 - u0, g: o.seed ?? 0, b: u0 } : _c.set(o.c ?? 0xffffff).clone(), m = this.attr({ s: S.art, ...o });
    for (const i of [0, 1, 2, 0, 2, 3]) this.vert(this.sol, v[i], n, uv[i], c, m); return this;
  }
  /** 앞뒤로 글이 있는 매달린 표지판 */
  hang(front, back, x, y, z, ry, w, h, o = {}) {
    const d = o.d ?? 0.11, c = Math.cos(ry), s = Math.sin(ry), e = o.e ?? 0.75; this.geo(new THREE.BoxGeometry(w + 0.05, h + 0.05, d), M(x, y, z, 0, ry), { c: 0x24262a, g: 0.3 });
    this.art(front, x + s * (d / 2 + 0.004), y, z + c * (d / 2 + 0.004), ry, w, h, { e }); if (back) this.art(back, x - s * (d / 2 + 0.004), y, z - c * (d / 2 + 0.004), ry + Math.PI, w, h, { e });
    if (o.top) for (const k of w > 1 ? [-0.38, 0.38] : [0]) this.geo(new THREE.BoxGeometry(0.035, o.top - y - h / 2, 0.035), M(x + c * k * w, (o.top + y + h / 2) / 2, z - s * k * w), { c: 0x3a3d42 }); return this;
  }
  geometry(b = this.sol) { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', b.p, 3], ['normal', b.n, 3], ['uv', b.u, 2], ['color', b.c, 3], ['aM', b.m, 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n)); return g; }
  /** 메시로 만든다. parent 를 비우면 형상만 돌려준다 */
  build(parent, glassMat = this.look.glass) {
    const out = []; for (const [b, m, o] of [[this.sol, this.look.solid, 0], [this.gls, glassMat, 5]]) if (b.p.length) { const g = this.geometry(b); g.computeBoundingSphere(); const q = new THREE.Mesh(g, m); q.renderOrder = o; q.matrixAutoUpdate = false; parent.add(q); out.push(q); }
    this.sol = this.gls = null; return out;
  }
}
export { mergeGeometries };

/** 층마다 바닥에 닿는 빛과 접촉 그늘을 계산해 한 장에 굽는다 */
export class LightMap {
  constructor() { const { w, h, k, rows } = MAP, n = w * k * h * k; this.W = w * k; this.H = h * k; this.a = Array.from({ length: rows }, () => ({ A: new Float32Array(n), B: new Float32Array(n), O: new Float32Array(n).fill(1) })); this.sw = w * 4; this.sh = h * 4; this.s = Array.from({ length: rows }, () => new Float32Array(this.sw * this.sh * 3)); }
  row(y) { return y > -3 ? 2 : y > -8.3 ? 1 : 0; }
  /** 막대등 하나. 방(room) 밖으로는 새지 않는다 */
  strip(y, x0, x1, z0, z1, i, group, room, spread = 1.7) {
    const L = this.a[this.row(y)][group ? 'B' : 'A'], k = MAP.k, pad = spread * 3.4, r = room, W = this.W, ax = Math.max(r.x0, x0 - pad), bx = Math.min(r.x1, x1 + pad), az = Math.max(r.z0, z0 - pad), bz = Math.min(r.z1, z1 + pad);
    for (let j = Math.max(0, Math.floor((az - MAP.z0) * k)); j < Math.min(this.H, Math.ceil((bz - MAP.z0) * k)); j++) { const z = (j + 0.5) / k + MAP.z0, dz = Math.max(z0 - z, 0, z - z1); for (let q = Math.max(0, Math.floor((ax - MAP.x0) * k)); q < Math.min(W, Math.ceil((bx - MAP.x0) * k)); q++) { const x = (q + 0.5) / k + MAP.x0, dx = Math.max(x0 - x, 0, x - x1), d = (dx * dx + dz * dz) / (spread * spread), f = 1 / (1 + d); L[j * W + q] += i * f * Math.sqrt(f) * clamp(1.25 - Math.sqrt(d) / 3); } }
  }
  /** 바닥에 놓인 물건의 그늘. s: 세기, r: 번지는 거리 */
  shade(y, x0, x1, z0, z1, s = 0.55, r = 0.3) {
    const O = this.a[this.row(y)].O, k = MAP.k, W = this.W, p = r * 3; for (let j = Math.max(0, Math.floor((z0 - p - MAP.z0) * k)); j < Math.min(this.H, Math.ceil((z1 + p - MAP.z0) * k)); j++) for (let q = Math.max(0, Math.floor((x0 - p - MAP.x0) * k)); q < Math.min(W, Math.ceil((x1 + p - MAP.x0) * k)); q++) { const x = (q + 0.5) / k + MAP.x0, z = (j + 0.5) / k + MAP.z0, d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)); O[j * W + q] *= 1 - s * Math.exp(-d / r); }
  }
  /** 색이 있는 빛(가게, 자판기, 네온)이 바닥에 번진 자국 */
  spill(y, x, z, color, i = 0.6, r = 1.6, room = null) {
    const L = this.s[this.row(y)], c = new THREE.Color(color), k = 4, W = this.sw; for (let j = Math.max(0, Math.floor((z - r * 2 - MAP.z0) * k)); j < Math.min(this.sh, Math.ceil((z + r * 2 - MAP.z0) * k)); j++) for (let q = Math.max(0, Math.floor((x - r * 2 - MAP.x0) * k)); q < Math.min(W, Math.ceil((x + r * 2 - MAP.x0) * k)); q++) { const X = (q + 0.5) / k + MAP.x0, Z = (j + 0.5) / k + MAP.z0; if (room && !inR(room, X, Z, 0.3)) continue; const d = Math.hypot(X - x, Z - z) / r, f = i * ss(2, 0, d) ** 2, t = (j * W + q) * 3; L[t] += c.r * f; L[t + 1] += c.g * f; L[t + 2] += c.b * f; }
  }
  textures(world) {
    const { W, H, sw, sh } = this, mk = (w, h, fill) => { const d = new Uint8Array(w * h * 3 * 4); fill(d); const t = new THREE.DataTexture(d, w, h * 3); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return world.own(t); };
    return [mk(W, H, (d) => this.a.forEach(({ A, B, O }, r) => { for (let i = 0; i < W * H; i++) { const t = (r * W * H + i) * 4; d[t] = clamp(A[i] * 0.5) * 255; d[t + 1] = clamp(B[i] * 0.5) * 255; d[t + 2] = O[i] * 255; d[t + 3] = 255; } })), mk(sw, sh, (d) => this.s.forEach((L, r) => { for (let i = 0; i < sw * sh; i++) for (let c = 0; c < 3; c++) d[(r * sw * sh + i) * 4 + c] = Math.sqrt(clamp(L[i * 3 + c] / 2.4)) * 255; }))];
  }
}

/** 광택 바닥에 비칠 그림을 거울 카메라로 찍는다. 카메라가 있는 층의 바닥 한 면만 쓴다 */
export function addMirror(world, look) {
  const { u } = look, rt = world.own(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })), cam = new THREE.PerspectiveCamera(), none = world.own(new THREE.DataTexture(new Uint8Array(4), 1, 1)); none.needsUpdate = true; u.tRefl.value = none;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); const probe = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); probe.frustumCulled = false; probe.renderOrder = -50; world.scene.add(probe);
  const size = new THREE.Vector2(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), pos = V3(), dir = V3(), up = V3(); let busy = false;
  probe.onBeforeRender = (renderer, scene, camera) => {
    if (busy) return; const h = u.uPlane.value; pos.setFromMatrixPosition(camera.matrixWorld); u.uReflOn.value = 0; if (pos.y < h + 0.05) return;
    renderer.getDrawingBufferSize(size); const w = Math.max(4, Math.round(size.x * 0.5)), hh = Math.max(4, Math.round(size.y * 0.5)); if (rt.width !== w || rt.height !== hh) rt.setSize(w, hh);
    camera.getWorldDirection(dir); up.set(0, 1, 0).transformDirection(camera.matrixWorld); cam.position.set(pos.x, 2 * h - pos.y, pos.z); cam.up.set(up.x, -up.y, up.z); cam.lookAt(pos.x + dir.x, 2 * h - pos.y - dir.y, pos.z + dir.z); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); cam.projectionMatrix.copy(camera.projectionMatrix); cam.near = camera.near; cam.far = camera.far;
    u.uReflM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    u.uReflPx.value = (hh / 2) * cam.projectionMatrix.elements[5];
    // 바닥면 아래(아래층)가 찍히지 않도록 가까운 절단면을 바닥에 맞춘다
    plane.setComponents(0, 1, 0, -(h + 0.01)).applyMatrix4(cam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const P = cam.projectionMatrix, e = P.elements;
    q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(q)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w; cam.projectionMatrixInverse.copy(P).invert();
    const old = renderer.getRenderTarget(); busy = true; u.tRefl.value = none; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(old); busy = false; u.tRefl.value = rt.texture; u.uReflOn.value = 1;
  };
  return (camera) => { u.uPlane.value = camera.position.y > -2.6 ? Y.street : camera.position.y > -8 ? Y.hall : Y.plat; };
}
