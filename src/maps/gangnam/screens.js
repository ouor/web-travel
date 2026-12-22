import * as THREE from 'three';
import { NOISE, U } from '../../lib/materials.js';
import { S } from './shade.js';

/** 전광판 그림 번호 */
export const SHOW = { wave: 0, ads: 1, flow: 2, bars: 3, still: 4, ticker: 5 };
/** 전광판 한 재질. uv 0~1, aS = 그림 번호·가로(m)·세로(m)·씨앗. 거울 화면에도 그대로 나온다 */
export const screenMat = (ads) => new THREE.ShaderMaterial({
  uniforms: { ...S, uTime: U.uTime, uAds: { value: ads }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 }, fogNear: { value: 0 }, fogFar: { value: 0 } }, fog: true,
  vertexShader: `attribute vec4 aS;varying vec2 vU;flat varying vec4 vS;varying vec3 vN,vP;\n#include <fog_pars_vertex>\nvoid main(){vU=uv;vS=aS;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
  fragmentShader: /* glsl */`varying vec2 vU;flat varying vec4 vS;varying vec3 vN,vP;uniform float uTime,uLamp;uniform sampler2D uAds;${NOISE}
#include <fog_pars_fragment>
vec3 ad(float i,vec2 u,vec2 gx,vec2 gy){i=mod(i,16.);return textureGrad(uAds,(vec2(mod(i,4.),3.-floor(i/4.))+clamp(u,.004,.996))/4.,gx/4.,gy/4.).rgb;}
vec2 cover(vec2 u,float asp){if(asp<1.)return u.y>.42?vec2(mix(.67,.965,u.x),mix(.2,.86,(u.y-.42)/.58)):vec2(mix(.03,.72,u.x),mix(.2,.76,u.y/.42));float k=asp/2.;return k>1.?vec2(u.x,(u.y-.5)/min(k,1.35)+.5):vec2((u.x-.5)*max(k,.62)+.5+.0,u.y);}
float swell(vec2 p,float t){float a=p.x*1.15-t*1.05+.7*sin(p.y*1.3+t*.35),s=sin(a);float h=.42*(pow(.5+.5*s,2.4)*2.-1.);h+=.09*sin(p.x*3.1+p.y*2.3-t*2.1)+.05*sin(p.y*5.3-p.x*2.7+t*2.7)+.025*sin(p.x*9.+t*4.+p.y*7.);return h;}
/* 유리 상자에 갇힌 파도. 화면을 창으로 보고 안쪽 물결 표면을 따라간다 */
vec3 wave(vec2 u,float asp,float t){vec3 ro=vec3((u.x-.5)*asp*2.,u.y*2.-1.,0.),rd=normalize(vec3((u.x-.5)*asp*.34,(u.y-.62)*.95,1.));vec3 p=ro;float hit=0.,d0=ro.y+.02-swell(vec2(ro.x,1.),t);
 if(d0<0.){float ca=fbm2(vec2(ro.x*2.2+sin(t*.4)*.3,ro.y*2.2-t*.25));vec3 c=mix(vec3(.004,.03,.12),vec3(.03,.38,.68),smoothstep(-1.1,.05,d0));c+=vec3(.15,.6,.75)*pow(1.-abs(ca*2.-1.),7.)*.5*smoothstep(-1.,0.,d0);return c+vec3(.8,.95,1.)*(exp(d0*22.)+.5*exp(d0*7.)*smoothstep(.45,.7,ca));}
 for(int i=0;i<30;i++){float d=p.y-swell(p.xz+vec2(0.,1.),t)+.02;if(d<.015){hit=1.;break;}p+=rd*max(d*.42,.02);if(p.z>5.5||p.y>1.6)break;}
 vec3 room=mix(vec3(.006,.016,.04),vec3(.04,.12,.22),smoothstep(1.,-.6,p.y))+vec3(.1,.35,.6)*.35*smoothstep(.5,1.6,p.y);
 if(hit<.5)return room+vec3(.05,.16,.28)*pow(max(0.,1.-abs(u.y-.95)*3.),2.);
 vec2 q=p.xz+vec2(0.,1.),e=vec2(.03,0.);float h=swell(q,t);vec3 n=normalize(vec3(h-swell(q+e,t),.045,h-swell(q+e.yx,t)));float cr=smoothstep(.12,.5,h),f=fbm2(q*vec2(5.,8.)+vec2(-t*1.1,t*.3));
 vec3 c=mix(vec3(.004,.06,.2),vec3(.02,.42,.72),smoothstep(-.5,.5,h));c+=vec3(.1,.75,.8)*pow(max(dot(n,normalize(vec3(-.5,.35,-.7))),0.),2.)*.55;c+=vec3(.9,1.,1.)*pow(max(dot(reflect(rd,n),normalize(vec3(.3,.8,-.2))),0.),18.)*1.2;
 float foam=smoothstep(.5,.72,f+cr*.42-.12)*cr+0.;return mix(c,vec3(.95,1.05,1.1),clamp(foam,0.,1.))*exp(-p.z*.13);}
void main(){float id=floor(vS.x+.5),asp=vS.y/vS.z,sd=vS.w,t=uTime;vec2 u=vU,m=vU*vS.yz;vec3 c;vec2 gx=dFdx(vU),gy=dFdy(vU);
 if(id<.5)c=wave(u,asp,t)*1.25;
 else if(id<1.5||id>3.5&&id<4.5){float per=id<1.5?7.:1e6,k=t/per+sd*16.,i=floor(k),f=fract(k)*per;vec2 v=cover(u,asp);float mode=mod(i,3.),x=smoothstep(0.,.9,f);
  vec3 a=ad(i-1.+floor(sd*9.),v,gx,gy),b=ad(i+floor(sd*9.),(v-.5)*(1.-.035*min(f/7.,1.))+.5,gx,gy);float w=mode<1.?step(u.x,x):mode<2.?step(h12(floor(u*vec2(asp,1.)*9.)),x):smoothstep(0.,1.,x);if(per>1e5)w=1.;c=mix(a,b,w);
  c+=.10*smoothstep(.12,0.,abs(fract((u.x+u.y*.4)*.5-t*.11+sd)-.5))*step(per,1e5);c*=1.15;}
 else if(id<2.5){vec2 p=(u-.5)*vec2(asp,1.)*2.2;for(int i=0;i<4;i++){float k=float(i)+1.;p+=vec2(sin(p.y*1.4*k+t*.32+sd*9.),cos(p.x*1.2*k-t*.27))/k*.55;}c=.5+.5*cos(6.283*(length(p)*.16+sd+vec3(0.,.28,.55))+p.xyx);c=c*c*1.35;}
 else if(id<3.5){float n=floor(u.x*vS.y/.5),h=.25+.7*n2(vec2(n*.4+sd*30.,t*1.6))*(.6+.4*sin(t*2.6+n*.2));float g=floor(u.y*vS.z/.35)*.35/vS.z;c=step(g,h)*mix(vec3(.1,.5,1.),vec3(1.,.15,.6),g)*1.5*step(.18,fract(u.x*vS.y/.5))*step(.2,fract(u.y*vS.z/.35))+vec3(.02,.01,.05);}
 else{float x=u.x*vS.y/vS.z*.5+t*.16+sd*8.;c=ad(floor(x)+3.,vec2(fract(x),u.y*.62+.2),gx*vS.y/vS.z*.5,gy).rgb*1.1;}
 // 가까이 가면 LED 알갱이가 보인다
 float pix=id>3.5?0.:1.;vec2 d=fract(m/.055)-.5,w=fwidth(m)/.055;float near=(1.-smoothstep(.15,.5,max(w.x,w.y)))*pix;c*=mix(1.,1.75*smoothstep(.5,.24,length(d)),near);
 float seam=1.-.12*pix*(1.-step(.012,fract(m.x/1.))*step(.012,fract(m.y/1.)));
 gl_FragColor=vec4(c*seam*mix(.5,.74,uLamp),1.);
#include <fog_fragment>
}` });
