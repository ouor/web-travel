import * as THREE from 'three';
import { U, NOISE } from '../../lib/materials.js';
import { buildArray, buildLeaves, buildNoise, buildTrack } from './textures.js';

/** 창밖 풍경이 함께 쓰는 값. drift: 그림자를 구운 뒤 풍경이 움직인 거리, blur: 한 프레임에 지나가는 거리 */
export const E = {
  uBend: { value: 0 }, uDrift: { value: 0 }, uLamp: { value: 0 }, uBlur: { value: 0 }, uS: { value: 0 }, uFog: { value: new THREE.Color() }, uFogD: { value: 0.001 }, uGlowC: { value: new THREE.Color() }, uSunK: { value: 1 }, uSway: { value: 0 },
  uArr: { value: null }, uNoise: { value: null },
};
/** 선로가 휜 만큼 먼 풍경을 옆으로 민다. 열차 옆 30m 안은 늘 곧다 */
export const BEND = 'uniform float uBend;vec3 bend(vec3 p){float q=max(0.,abs(p.z)-30.);p.x+=uBend*q*q;return p;}';
// 보이는 거리의 끝에서는 땅과 산이 지평선 아래로 가라앉아, 구간의 잘린 면이 드러나지 않는다
const PROJECT = `vec4 mvPosition=vec4(transformed,1.);
#ifdef USE_INSTANCING
 mvPosition=instanceMatrix*mvPosition;
#endif
mvPosition=modelMatrix*mvPosition;mvPosition.xyz=bend(mvPosition.xyz);mvPosition.y=mix(mvPosition.y,min(mvPosition.y,-6.),smoothstep(900.,1540.,abs(mvPosition.z)));vPos=mvPosition.xyz;mvPosition=viewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`;
/** three 기본 재질에 휨·그림자 보정을 끼운다. v/f: [찾을 말, 바꿀 말] */
export function patch(mat, name, { vHead = '', v = [], fHead = '', f = [], uniforms = {} } = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, E, { uTime: U.uTime, uSunDir: U.uSunDir, uSkyHi: U.uSkyHi, uSkyLo: U.uSkyLo }, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vPos;uniform float uDrift,uTime;${BEND}${vHead}`).replace('#include <project_vertex>', PROJECT)
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#ifdef USE_SHADOWMAP\nworldPosition.z-=uDrift;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPos;uniform float uTime,uLamp,uBlur,uSunK;uniform vec3 uSunDir,uSkyHi,uSkyLo,uGlowC,uFog;${fHead}`);
    for (const [a, b] of v) s.vertexShader = s.vertexShader.replace(a, b); for (const [a, b] of f) s.fragmentShader = s.fragmentShader.replace(a, b);
  };
  mat.customProgramCacheKey = () => `gyeongbu-${name}`; return mat;
}
const HASH = 'float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}';
/** 움직이는 물체(차, 배): aMove = 방향x, 방향z, 되풀이 거리, 시작 위치 */
const MOVE = `attribute vec2 aK;varying vec2 vK;varying vec2 vUvE;varying float vHs;
#ifdef USE_INSTANCING
attribute vec4 aMove;
#endif
${HASH}`;

export function makeMats(world, stations, pause) {
  const lam = (o) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o }), noise = world.own(buildNoise()), leaves = world.own(buildLeaves()), track = world.own(buildTrack()); E.uNoise.value = noise;
  const skyRef = `vec3 skyAt(vec3 d){float y=max(d.y,0.);vec3 c=mix(uSkyLo,uSkyHi,pow(smoothstep(0.,.75,y),.62));c=mix(mix(uFog,vec3(.12,.16,.12)*(.3+uFog),.35),c,smoothstep(.0,.16,d.y));float s=max(dot(d,uSunDir),0.);return c+uGlowC*(pow(s,8.)*.3+pow(s,260.)*7.);}`;
  // 건물·차·소품: 정점 색 + 무늬 배열
  const solid = patch(lam({ side: THREE.DoubleSide }), 'solid', {
    vHead: MOVE,
    v: [['#include <begin_vertex>', `#include <begin_vertex>
vK=aK;vUvE=uv;vHs=0.;
#ifdef USE_INSTANCING
 vec2 o=vec2(instanceMatrix[3].x,instanceMatrix[3].z);vHs=hs(o*1.7);
 if(aK.x>-.5){if(aK.x>6.5&&aK.x<7.5)vUvE+=vec2(floor(vHs*8.),floor(hs(o.yx)*8.))*.125;else if(aK.x<5.5||aK.x>8.5)vUvE+=vec2(floor(vHs*4.),floor(hs(o.yx)*4.))*.25;}
 if(aMove.z>0.){float l=length(aMove.xy),q=mod(aMove.w+uTime*l,aMove.z)-aMove.z*.5;float k=smoothstep(.5,.485,abs(q)/aMove.z);transformed*=k;vec3 dir=vec3(aMove.x,0.,aMove.y)/l;transformed+=(transpose(mat3(instanceMatrix))*dir)*q/dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz);}
#endif`]],
    fHead: `varying vec2 vK;varying vec2 vUvE;varying float vHs;uniform highp sampler2DArray uArr;${HASH}${skyRef}float gWin,gLit;`,
    f: [['#include <map_fragment>', `vec2 dx_=dFdx(vUvE),dy_=dFdy(vUvE);gWin=0.;gLit=0.;if(vK.x>-.5){vec4 t=textureGrad(uArr,vec3(vUvE,floor(vK.x+.5)),dx_,dy_);diffuseColor.rgb*=t.rgb;if(abs(vK.x-6.)<.5)diffuseColor.rgb*=.58;gWin=smoothstep(.05,.24,t.a);gLit=smoothstep(.42,.62,t.a);}`],
      ['#include <emissivemap_fragment>', `float on=vK.y>1.5?vK.y-2.:vK.y*uLamp;totalEmissiveRadiance+=vColor.rgb*on*5.;if(vK.x>-.5){vec3 lc=hs(floor(vUvE*8.)+vHs)<.62?vec3(1.,.66,.32):vec3(.86,.9,.86);if(vK.x>7.5&&vK.x<8.5)lc=vec3(1.,.86,.62);if(vK.x>3.5&&vK.x<7.5)lc=diffuseColor.rgb*2.2+.05;totalEmissiveRadiance+=lc*gLit*uLamp*(vK.x>5.5&&vK.x<7.5?.42:.62+.5*hs(floor(vUvE*16.)));}`],
      ['#include <opaque_fragment>', `if(gWin>0.){vec3 vd=normalize(vPos-cameraPosition),wn=inverseTransformDirection(normal,viewMatrix),rv=reflect(vd,wn);float fr=.1+.75*pow(1.-max(dot(-vd,wn),0.),3.);if(vK.x>1.5&&vK.x<2.5)fr=.42+.5*fr;if(vK.x>5.5&&vK.x<7.5)fr=0.;outgoingLight=mix(outgoingLight,skyAt(rv),gWin*fr*(1.-gLit*uLamp));}
#include <opaque_fragment>`]],
  });
  // 잎: 우듬지 한가운데에서 바깥을 향하는 법선이라 양면을 뒤집지 않는다
  const leaf = patch(lam({ map: leaves, alphaTest: 0.4, side: THREE.DoubleSide }), 'leaf', {
    vHead: 'varying float vHs;' + HASH, v: [['#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
 {vec2 o=vec2(instanceMatrix[3].x,instanceMatrix[3].z);vHs=hs(o);float w=.012*max(0.,transformed.y);transformed.x+=sin(uTime*1.4+o.x+transformed.y)*w;transformed.z+=cos(uTime*1.1+o.y+transformed.x)*w;}
#endif`]],
    fHead: 'varying float vHs;' + HASH, f: [['#include <map_fragment>', '#include <map_fragment>\n{vec2 q=vMapUv*1024.;float lv=max(0.,.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q)))));diffuseColor.a*=1.+lv*.28;}'], ['#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'],
      ['#include <opaque_fragment>', '{float tr=pow(max(0.,dot(normalize(vPos-cameraPosition),uSunDir)),3.);outgoingLight+=diffuseColor.rgb*uGlowC*tr*.22;}\n#include <opaque_fragment>']],
  }); leaf.alphaToCoverage = true;
  // 땅: aG = 숲, 벼, 자갈, 물기. uv 는 (x, 구간 안의 s) 미터
  const land = patch(lam({}), 'land', {
    vHead: 'attribute vec4 aG;varying vec4 vG;varying vec2 vM;', v: [['#include <begin_vertex>', '#include <begin_vertex>\nvG=aG;vM=uv;']],
    fHead: `varying vec4 vG;varying vec2 vM;uniform sampler2D uNoise;vec4 nz(vec2 p){return texture2D(uNoise,p);}`,
    f: [['#include <normal_fragment_maps>', `
{ vec4 a=nz(vM/8.),b=nz(vM.yx/50.),c=nz(vM/200.),m2=nz(vM/100.),m1=nz(vM/50.+.37);
  if(abs(vPos.x)<34.){float bl=uBlur;for(int i=0;i<5;i++)a+=nz((vM+vec2(0.,(float(i)-2.)*bl*.24))/8.);a/=6.;}
  vec3 g=diffuseColor.rgb; float t=.62+.5*a.g+.35*(b.r-.5)+.3*(c.r-.5);
  vec3 soil=g*t; soil=mix(soil,soil*vec3(1.22,1.06,.72),smoothstep(.5,.68,b.r)*.55*(1.-vG.z));
  soil=mix(soil,g*(.55+.75*a.a),vG.z);
  // 벼: 줄지어 선 이삭
  float row=.5+.5*sin(vM.x*20.9);float far=clamp(fwidth(vM.x)*6.,0.,1.);row=mix(row,.5,far); vec3 rice=g*(.66+.34*row*(1.-far)+.42*a.g+.4*(b.r-.5)); soil=mix(soil,rice,vG.y);
  // 숲: 둥근 우듬지가 겹친 모양
  float cn=mix(m2.b,m1.b,.45); float e=.0035; vec2 gr=vec2(nz(vM/100.+vec2(e,0.)).b-nz(vM/100.-vec2(e,0.)).b,nz(vM/100.+vec2(0.,e)).b-nz(vM/100.-vec2(0.,e)).b)+.6*vec2(nz(vM/50.+.37+vec2(e,0.)).b-nz(vM/50.+.37-vec2(e,0.)).b,nz(vM/50.+.37+vec2(0.,e)).b-nz(vM/50.+.37-vec2(0.,e)).b);
  float hue=nz(vM/200.+.21).r*.6+m2.r*.4; vec3 can=mix(vec3(.034,.066,.021),vec3(.075,.1,.026),smoothstep(.4,.62,hue)); can=mix(can,vec3(.17,.105,.025),smoothstep(.6,.72,hue)*.75); can=mix(can,vec3(.028,.052,.026),smoothstep(.42,.3,hue));
  can*=(.35+1.15*cn)*(.75+.6*a.g);
  diffuseColor.rgb=mix(soil,can,vG.x); vec3 wn=normalize(inverseTransformDirection(normal,viewMatrix)+vec3(-gr.x,0.,gr.y)*1.5*vG.x+vec3(0.,.25*vG.x,0.)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }`]],
  });
  const rails = patch(lam({ map: track }), 'rails', { f: [['#include <map_fragment>', `{vec3 c=vec3(0.);for(int i=0;i<8;i++)c+=texture2D(map,vMapUv+vec2(0.,(float(i)-3.5)/8.*uBlur/4.8)).rgb;vec3 tx=c/8.;float far=smoothstep(30.,110.,length(vPos-cameraPosition));diffuseColor.rgb*=mix(tx,vec3(.2,.183,.16),far*.65);}`]] });
  // 물: 하늘과 해를 비춘다. 수면 무늬는 흐르는 잡음의 기울기
  const water = new THREE.ShaderMaterial({ uniforms: { ...E, uTime: U.uTime, uSunDir: U.uSunDir, uSkyHi: U.uSkyHi, uSkyLo: U.uSkyLo }, vertexShader: `varying vec3 vPos;varying vec2 vM;varying float vF;${BEND}void main(){vM=uv;vec4 p=modelMatrix*vec4(position,1.);p.xyz=bend(p.xyz);vPos=p.xyz;p=viewMatrix*p;vF=-p.z;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec3 vPos;varying vec2 vM;varying float vF;uniform float uTime,uFogD,uLamp;uniform vec3 uSunDir,uSkyHi,uSkyLo,uGlowC,uFog;uniform sampler2D uNoise;${skyRef}
float h(vec2 p){return texture2D(uNoise,p/25.+vec2(uTime*.012,uTime*.007)).r+.6*texture2D(uNoise,p.yx/8.+vec2(-uTime*.02,uTime*.017)).r+.22*texture2D(uNoise,p/100.).r;}
void main(){vec3 vd=normalize(vPos-cameraPosition);float d=length(vPos-cameraPosition),e=.25+d*.004;vec2 g=vec2(h(vM+vec2(e,0.))-h(vM-vec2(e,0.)),h(vM+vec2(0.,e))-h(vM-vec2(0.,e)))/(2.*e);
 float k=.55/(1.+d*.006);vec3 n=normalize(vec3(-g.x*k,1.,g.y*k));vec3 r=reflect(vd,n);r.y=abs(r.y);float fr=.04+.96*pow(1.-max(dot(-vd,n),0.),5.);
 vec3 deep=mix(vec3(.045,.085,.085),vec3(.07,.1,.08),texture2D(uNoise,vM/200.).r)*(uSkyLo+.25*uSkyHi+uGlowC*.12);vec3 c=mix(deep,skyAt(r),clamp(fr,.12,.92));
 float s=max(dot(r,uSunDir),0.);c+=uGlowC*(pow(s,900.)*22.+pow(s,60.)*.35);
 gl_FragColor=vec4(mix(c,uFog,1.-exp(-uFogD*uFogD*vF*vF)),1.);}` });
  // 터널 안벽: 햇빛과 상관없이 벽등만 비춘다
  const tube = new THREE.ShaderMaterial({ uniforms: { ...E }, side: THREE.DoubleSide, vertexShader: `varying vec3 vPos;varying vec2 vM;varying float vF;${BEND}void main(){vM=uv;vec4 p=modelMatrix*vec4(position,1.);p.xyz=bend(p.xyz);vPos=p.xyz;p=viewMatrix*p;vF=-p.z;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec3 vPos;varying vec2 vM;varying float vF;uniform float uBlur;uniform vec3 uFog,uSkyLo;uniform vec2 uLen;uniform sampler2D uNoise;void main(){float s=vM.y,q=abs(fract(s/20.)-.5)*20.;vec2 u=vM/8.;vec4 a=vec4(0.);for(int i=0;i<6;i++)a+=texture2D(uNoise,u*vec2(1.,.5)+vec2(0.,(float(i)-2.5)*uBlur*.02));a/=6.;
 vec3 b=vec3(.36,.345,.32)*(.55+.6*a.r)*(.8+.4*a.g);b*=1.-.45*smoothstep(.6,.72,texture2D(uNoise,vM.xy/vec2(3.,50.)).r);float seam=smoothstep(.12,.0,abs(fract(s/10.)-.5)*10.);b*=1.-.4*seam*clamp(1.-uBlur*1.4,0.,1.);
 float hy=vPos.y;float fall=1./(1.+q*q*.12+pow(hy-1.9,2.)*.22);vec3 L=vec3(1.,.72,.4)*fall*.62+vec3(.035,.032,.03);float mouth=0.;vec3 c=b*L;c+=b*uSkyLo*(exp(-max(0.,s)/14.)+exp(-max(0.,uLen.x-s)/14.))*.9;
 gl_FragColor=vec4(mix(c,vec3(.02,.018,.016),1.-exp(-vF*vF*.000012)),1.);}` }); tube.uniforms.uLen = { value: new THREE.Vector2() };
  // 전선: 가늘어지면 한 픽셀을 지키고 그만큼 옅게 그려 반짝임을 없앤다
  const wire = new THREE.ShaderMaterial({ uniforms: { ...E, uPx: { value: new THREE.Vector2(1 / 1280, 1 / 720) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aB;attribute vec2 aE;uniform vec2 uPx;varying float vA;varying float vF;${BEND}void main(){vec4 a=viewMatrix*vec4(bend((modelMatrix*vec4(position,1.)).xyz),1.),b=viewMatrix*vec4(bend((modelMatrix*vec4(aB,1.)).xyz),1.);float n=-.12;if(a.z>n&&b.z<n)a=mix(a,b,(a.z-n)/(a.z-b.z));if(b.z>n&&a.z<n)b=mix(b,a,(b.z-n)/(b.z-a.z));vec4 A=projectionMatrix*a,B=projectionMatrix*b;vec4 P=aE.x<0.?A:B;vec2 sa=A.xy/max(A.w,.01),sb=B.xy/max(B.w,.01),asp=vec2(uPx.y/uPx.x,1.),dr=(sb-sa)*asp;float dl=length(dr);dr=dl>1e-6?dr/dl:vec2(1.,0.);float w=abs(aE.y),px=w*projectionMatrix[1][1]/max(P.w,.1)/uPx.y*.5,W=max(px,.75);vA=min(1.,px/.75);P.xy+=vec2(-dr.y,dr.x)/asp*sign(aE.y)*W*uPx.y*2.*P.w;vF=P.w;gl_Position=P;}`,
    fragmentShader: `varying float vA,vF;uniform vec3 uFog;uniform float uFogD;uniform vec3 uSkyLo;void main(){float f=exp(-uFogD*uFogD*vF*vF)*smoothstep(520.,300.,vF);float a=vA*f;if(a<.01)discard;gl_FragColor=vec4(vec3(.045,.045,.05)+uSkyLo*.05,a);}` });
  // 밤 불빛 번짐: 카메라를 보는 작은 사각형
  const glow = new THREE.ShaderMaterial({ uniforms: { ...E, uTime: U.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 aC;varying vec4 vC;varying vec2 vQ;varying float vF;uniform float uLamp,uTime;${BEND}void main(){vQ=position.xy;vC=aC;vec4 p=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);p.xyz=bend(p.xyz);p=viewMatrix*p;float s=length(instanceMatrix[0].xyz);float bl=aC.a>1.5?step(.5,fract(uTime*.9+step(2.5,aC.a)*.5)):uLamp;vC.rgb*=bl;vF=-p.z;p.xy+=position.xy*s*(1.+vF*.0022);p.z+=.4;gl_Position=bl<.02?vec4(2.,2.,2.,1.):projectionMatrix*p;}`,
    fragmentShader: `varying vec4 vC;varying vec2 vQ;varying float vF;uniform float uFogD;void main(){float r=length(vQ);float a=smoothstep(1.,0.,r);a=a*a*a*.7+smoothstep(.16,.05,r)*1.6;if(a<.004)discard;gl_FragColor=vec4(vC.rgb*a*exp(-uFogD*uFogD*vF*vF*.35),1.);}` });
  const mats = { solid, leaf, land, rails, water, tube, wire, glow };
  mats.ready = (async () => { E.uArr.value = world.own(await buildArray(stations, pause)); })(); return mats;
}

/** 아주 먼 산줄기. 지평선 둘레의 띠에 능선 세 겹을 그리며 천천히 흐른다 */
export function backdrop(world, parent) {
  const g = new THREE.CylinderGeometry(1420, 1420, 420, 96, 1, true); g.translate(0, 150, 0);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, transparent: true, uniforms: { ...E, uSunDir: U.uSunDir, uSkyHi: U.uSkyHi, uSkyLo: U.uSkyLo, uSeaK: { value: 0 } }, vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vP;uniform float uS,uSeaK;uniform vec3 uFog,uSkyHi,uSkyLo,uSunDir,uGlowC;${NOISE}float rd(float x){return n2(vec2(x,3.))*.55+n2(vec2(x*2.3,9.))*.27+n2(vec2(x*5.1,1.))*.12+n2(vec2(x*13.,5.))*.05;}
void main(){vec3 d=normalize(vP);float sd=sign(d.x),ax=max(abs(d.x),.18);float along=-d.z/ax;vec4 c=vec4(0.);float land=1.-uSeaK*smoothstep(.1,-.1,d.x)*.8;for(int i=0;i<3;i++){float k=float(i),q=along*(1.5+k*.5)+uS*(.00045+.00035*k)+sd*37.+k*19.;float hgt=(40.+ (215.-55.*k)*rd(q))*mix(.35,1.,smoothstep(.1,.6,abs(d.x)))*land;float y=vP.y+20.;float a=smoothstep(1.6,-1.6,y-hgt);vec3 col=mix(uFog,mix(vec3(.16,.2,.25)*(uSkyLo+uSkyHi*.6),uFog,.25+smoothstep(hgt,0.,y)*.5),.3+.17*k);col+=uGlowC*pow(max(dot(d,uSunDir),0.),6.)*.05;c=mix(c,vec4(col,1.),a);}gl_FragColor=vec4(c.rgb/max(c.a,.001),c.a*smoothstep(-30.,10.,vP.y));}` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -5; parent.add(o); return m;
}
