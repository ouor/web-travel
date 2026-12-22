import * as THREE from 'three';
import { NOISE, U } from '../../lib/materials.js';
import { clamp, lerp, V3 } from '../../lib/util.js';
import { creekX, height, inPlot, rampY, stairX, waterY } from './layout.js';
import { V } from './look.js';

/** 카메라를 보는 사각형 무리. 자리와 크기는 셰이더가 정한다 */
const quad = (list, attrs, mat, order) => { const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv); for (const [k, n] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((q) => q[k])), n)); g.instanceCount = list.length; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; return m; };

/** 땅에 깔린 안개, 숲의 빛줄기, 떠다니는 먼지와 반딧불, 여우불. 전부 GPU 에서 움직인다 */
export function mist(world) {
  const { r, scene } = world, cards = [], add = (x, z, w, h, a, y = height(x, z)) => cards.push({ aP: [x, y + h * 0.3, z], aS: [w, h, r() * 50, a] }), fogc = { value: new THREE.Color() };
  for (let z = -100; z < 72; z += 7) add(creekX(z) + r.range(-1, 1), z, r.range(11, 17), r.range(1.8, 3), 0.75, waterY(z) - 0.2);
  for (let i = 0; i < 46; i++) { const x = r.range(-55, 55), z = r.range(-20, 84); if (!inPlot(x, z, 3)) add(x, z, r.range(13, 24), r.range(1.8, 3.6), r.range(0.3, 0.65)); }
  for (let i = 0; i < 46; i++) { const z = r.range(-104, -22), x = stairX(z) + (r() < 0.5 ? -1 : 1) * r.range(4, 34); add(x, z, r.range(13, 22), r.range(2.4, 5), r.range(0.45, 0.85)); }
  for (let z = -27; z > -74; z -= 7) add(stairX(z), z, 9, 1.6, 0.4, rampY(z));
  scene.add(quad(cards, { aP: 3, aS: 4 }, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uMist: V.uMist, fogc }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aP;attribute vec4 aS;uniform float uTime;varying vec2 vU;varying float vA,vS;
void main(){vU=uv;vS=aS.z;vec3 c=aP;c.x+=sin(uTime*.05+aS.z)*2.5;c.z+=cos(uTime*.04+aS.z*1.7)*2.;vec3 d=c-cameraPosition;vec2 f=normalize(d.xz+vec2(1e-4));vec3 p=c+vec3(-f.y,0.,f.x)*position.x*aS.x+vec3(0.,position.y*aS.y,0.);float l=length(d.xz);vA=aS.w*smoothstep(4.,13.,l)*(1.-smoothstep(70.,130.,l));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float uTime,uMist;uniform vec3 fogc;varying vec2 vU;varying float vA,vS;${NOISE}
void main(){vec2 q=vU*2.-1.;float n=fbm2(vec2(q.x*2.2+vS+uTime*.045,q.y*1.3-uTime*.02+vS));float e=max(0.,1.-dot(q,q));float a=e*e*smoothstep(.22,.78,n)*vA*uMist;if(a<.004)discard;gl_FragColor=vec4(fogc,min(a,.8));}` }), 5));

  // 삼나무 사이로 비껴드는 빛. 축이 해를 따라 돈다
  const rays = [];
  for (let i = 0; i < 26; i++) { const z = -24 - i * 2.7 + r.range(-1, 1), x = stairX(z) + r.range(-6, 5); rays.push({ aP: [x, Math.max(height(x, z), rampY(z)) + 0.3, z], aS: [r.range(0.5, 1.6), r.range(15, 24), r() * 40, r.range(0.35, 1)] }); }
  for (let i = 0; i < 9; i++) rays.push({ aP: [r.range(15, 32), 1.4, r.range(-32, -15)], aS: [r.range(0.4, 1), 14, r() * 40, r.range(0.3, 0.7)] });
  scene.add(quad(rays, { aP: 3, aS: 4 }, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uShaft: V.uShaft }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aP;attribute vec4 aS;uniform vec3 uSunDir;varying vec2 vU;varying float vA,vS;
void main(){vU=uv;vS=aS.z;vec3 ax=normalize(uSunDir+vec3(0.,.25,0.));vec3 p=aP+ax*(position.y+.5)*aS.y;vec3 sd=normalize(cross(ax,p-cameraPosition));p+=sd*position.x*aS.x*(1.+uv.y*.5);float d=distance(p,cameraPosition);vA=aS.w*smoothstep(2.,8.,d)*exp(-d*.012);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform vec3 uSunCol;uniform float uTime,uShaft;varying vec2 vU;varying float vA,vS;${NOISE}
void main(){float x=vU.x*2.-1.;float a=(1.-x*x)*(.35+.65*n2(vec2(vU.x*5.+vS,uTime*.12+vS)))*smoothstep(0.,.14,vU.y)*smoothstep(1.,.45,vU.y);gl_FragColor=vec4(uSunCol*a*vA*uShaft*.13,1.);}` }), 6));

  // 낮에는 먼지, 밤에는 반딧불
  const bits = Array.from({ length: 900 }, () => ({ aR: [r(), r(), r(), r()] })), uCam = { value: V3() };
  scene.add(quad(bits, { aR: 4 }, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uCam, uNight: V.uNight, uSunCol: U.uSunCol }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aR;uniform vec3 uCam;uniform float uTime,uNight;varying vec2 vU;varying float vA,vF;
void main(){vU=uv*2.-1.;vF=step(.87,aR.w)*uNight;vec3 B=vec3(30.,9.,30.);vec3 p=aR.xyz*B+vec3(uTime*.12+sin(uTime*(.2+aR.w*.4)+aR.y*40.)*.8,sin(uTime*(.15+aR.x*.3)+aR.z*30.)*.5,cos(uTime*(.18+aR.y*.3)+aR.x*50.)*.8);p=mod(p-uCam+B*.5,B)-B*.5+uCam;p.y=mix(p.y,uCam.y-1.1+aR.y*2.4,vF);vec4 v=viewMatrix*vec4(p,1.);float d=-v.z;float s=mix(mix(.006,.016,aR.w*aR.w),min(.06,.011*d),vF);v.xy+=position.xy*2.*s;float bl=pow(max(0.,sin(uTime*(1.1+aR.x)+aR.y*40.)),3.);vA=mix(.55*(1.-uNight*.8),bl*1.7,vF)*smoothstep(.5,2.,d)*(1.-smoothstep(9.,14.5,d));gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform vec3 uSunCol;varying vec2 vU;varying float vA,vF;void main(){float d=dot(vU,vU);if(d>1.)discard;float a=mix((1.-d),pow(1.-d,3.)+smoothstep(.12,.0,d)*2.,vF);gl_FragColor=vec4(mix(uSunCol*.7,vec3(.62,1.,.22),vF)*a*vA,1.);}` }), 7));

  // 여우불: 밤마다 계단을 따라 떠오른다
  const flames = [];
  for (let i = 0; i < 15; i++) { const z = -25 - i * 3.6 + r.range(-1, 1), s = i % 2 ? 1 : -1, x = stairX(z) + s * r.range(2.5, 6.5); flames.push({ aP: [x, Math.max(height(x, z), rampY(z) - 0.6) + r.range(0.9, 1.9), z], aS: [r.range(0.7, 1.1), r() * 40] }); }
  for (const [x, z] of [[-6, -82], [7, -92], [-12, -92], [12, -84], [-40, -15], [-46, -19], [-43, -11]]) flames.push({ aP: [x, height(x, z) + 1.3, z], aS: [0.9, r() * 40] });
  scene.add(quad(flames, { aP: 3, aS: 2 }, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uNight: V.uNight }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aP;attribute vec2 aS;uniform float uTime;varying vec2 vU;varying float vS,vA;
void main(){vU=uv*2.-1.;vS=aS.y;vec3 p=aP+vec3(sin(uTime*.31+aS.y)*.7,sin(uTime*.6+aS.y*2.)*.22,cos(uTime*.27+aS.y*1.3)*.7);vec4 v=viewMatrix*vec4(p,1.);v.xy+=position.xy*vec2(1.5,1.9)*aS.x;vA=.55+.45*sin(uTime*.4+aS.y*3.);gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform float uTime,uNight;varying vec2 vU;varying float vS,vA;${NOISE}
void main(){vec2 q=vU;float g=exp(-dot(q,q)*5.)*(1.-smoothstep(.7,1.,length(q)));q.y+=.22;q.x+=(n2(vec2(q.y*3.-uTime*2.2,vS))-.5)*.32*smoothstep(-.1,.7,q.y);float w=.17*smoothstep(-.24,.02,q.y)*(1.-smoothstep(.0,.72,q.y));float f=smoothstep(w,w*.25,abs(q.x))*step(.004,w);vec3 c=vec3(.12,.38,1.)*g*.55+mix(vec3(.25,.65,1.5),vec3(1.1,1.6,2.),smoothstep(.5,-.1,q.y)*f)*f*.85;gl_FragColor=vec4(c*vA*uNight,1.);}` }), 8));

  world.onUpdate(({ dt, T, camera, timeOfDay }) => {
    const n = T.moon, m = timeOfDay === 'fog' ? 1 : timeOfDay === 'night' ? 0.5 : 0.62;
    V.uSi.value = T.si * 0.16; V.uNight.value = n; V.uMist.value = lerp(V.uMist.value, m, 1 - Math.exp(-1.5 * dt)); V.uShaft.value = clamp(T.si / 4) * (1 - n * 0.8) * (timeOfDay === 'fog' ? 0.7 : 1);
    uCam.value.copy(camera.position); fogc.value.copy(T.fog).lerp(T.sun, 0.1 * (1 - n)).multiplyScalar(n > 0.5 ? 1.5 : 1.08);
  });
}
