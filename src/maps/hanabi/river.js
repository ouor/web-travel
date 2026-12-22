import * as THREE from 'three';
import { U, NOISE } from '../../lib/materials.js';
import { gridGeo } from '../../lib/util.js';
import { WATER, meander, wOf } from './layout.js';

/**
 * 강. 수면 아래로 뒤집은 불꽃과 등불만 따로 작은 화면에 그린 뒤, 물결로 흔들어 비춘다.
 * mirror 장면에 넣는 물체는 진짜 자리(뒤집지 않은 좌표)에 두면 된다.
 */
export function buildRiver(world, fireworks) {
  const scene = new THREE.Scene(), flip = new THREE.Group(); flip.matrixAutoUpdate = false; flip.matrix.makeScale(1, -1, 1).setPosition(0, 2 * WATER, 0); scene.add(flip); flip.add(fireworks.mirror);
  const rt = world.own(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
  world.own({ dispose: () => scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }) });
  const u = { tR: { value: rt.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: U.uTime, hi: U.uSkyHi, lo: U.uSkyLo, uSunDir: U.uSunDir, uSun: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uFd: { value: 0.002 }, uDeep: { value: new THREE.Color() } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 vP;varying float vW;void main(){vW=uv.x;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 vP;varying float vW;uniform sampler2D tR;uniform vec2 uRes;uniform float uTime,uFd;uniform vec3 hi,lo,uSunDir,uSun,uFog,uDeep;${NOISE}
float wave(vec2 p,float n){float a=n2(p*vec2(.55,1.3)+vec2(-uTime*.55,uTime*.12))*.6;a+=n2(p*vec2(1.7,3.3)+vec2(-uTime*1.0,-uTime*.25))*.28;a+=n*n2(p*vec2(5.,8.5)+vec2(-uTime*1.7,uTime*.5))*.1;return a;}
void main(){ vec3 V=vP-cameraPosition;float d=length(V);V/=d;vec2 p=vP.xz;float nr=1.-smoothstep(14.,55.,d),e=.05+d*.0016;
 float h=wave(p,nr);vec2 g=vec2(wave(p+vec2(e,0.),nr)-h,wave(p+vec2(0.,e),nr)-h)/e; g*=mix(1.,.5,smoothstep(20.,140.,d));
 vec3 n=normalize(vec3(-g.x*.13,1.,-g.y*.13));vec3 R=reflect(V,n);R.y=abs(R.y);
 float fr=.05+.95*pow(1.-max(dot(-V,n),0.),4.);
 vec3 sky=mix(lo,hi,pow(smoothstep(0.,.75,R.y),.62)); sky=mix(sky*.22,sky,smoothstep(.05,.17,R.y+(n2(vec2(atan(R.x,R.z)*26.,1.))-.5)*.07));
 vec2 uv=gl_FragCoord.xy/uRes; vec2 o=vec2(g.x*.012,g.y*.055)*mix(1.,.45,smoothstep(8.,90.,d)); vec3 r=vec3(0.); float j=h12(gl_FragCoord.xy);
 for(int i=0;i<6;i++){float k=(float(i)+j)/6.-.5;r+=texture2D(tR,uv+o*(1.+k*.8)+vec2(0.,k*.045)).rgb;} r/=6.;
 float ed=smoothstep(-19.6,-23.,vW)*smoothstep(-54.,-49.,vW);
 vec3 c=mix(uDeep*(.65+.6*n2(p*.3)),sky,fr)+r*(.42+.9*fr);
 c+=uSun*pow(max(dot(R,uSunDir),0.),240.)*3.; c=mix(c*vec3(.75,.72,.62)+uDeep*.35,c,ed*.75+.25);
 float f=1.-exp(-uFd*uFd*d*d); gl_FragColor=vec4(mix(c,uFog,f),1.); }` });
  const nx = 150, water = new THREE.Mesh(gridGeo(6, nx, (a, b) => { const t = b * 2 - 1, x = 150 * t + 400 * t ** 5, w = -57 + a * 38; return [x, WATER, meander(x) + w]; }, { uv: (_a, _b, p) => [wOf(p[0], p[2]), 0] }), mat);
  water.receiveShadow = false; world.scene.add(water);
  const size = new THREE.Vector4(), clear = new THREE.Color(); let busy = false;
  water.onBeforeRender = (r, _s, camera) => {
    if (busy || camera.isOrthographicCamera) return; busy = true; const back = r.getRenderTarget(), a = r.getClearAlpha(); r.getCurrentViewport(size); r.getClearColor(clear);
    const w = Math.max(4, size.z >> 1), h = Math.max(4, size.w >> 1); if (rt.width !== w || rt.height !== h) rt.setSize(w, h); u.uRes.value.set(size.z, size.w);
    r.setRenderTarget(rt); r.setClearColor(0x000000, 1); r.clear(); r.render(scene, camera); r.setClearColor(clear, a); r.setRenderTarget(back); busy = false;
  };
  world.waters.push((p) => Math.max(0, Math.abs(wOf(p.x, p.z) + 36) - 13));
  world.onUpdate(({ T }) => { u.uFog.value.copy(T.fog); u.uFd.value = T.fd; u.uSun.value.copy(T.sun).multiplyScalar(T.si); u.uDeep.value.copy(T.hs).multiplyScalar(T.hi * 0.16).multiply(DEEP); });
  /** 물에 비칠 등불. 맵을 다 지은 뒤 부른다 */
  const lamps = { k: { value: 1 } };
  return { flip, scene, addLamps(list) {
    const g = new THREE.BufferGeometry(), C = new THREE.Color(), c = [], q = []; for (const l of list) { q.push(l.p.x, l.p.y, l.p.z); C.set(l.c); c.push(C.r * 2.6, C.g * 2.6, C.b * 2.6); } g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    flip.add(fireworks.pixel(new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uPix: { value: 1 }, uRes: { value: new THREE.Vector2() }, k: lamps.k }, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, vertexShader: 'attribute vec3 color;uniform float uPix;varying vec3 vC;void main(){vC=color;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);gl_PointSize=clamp(.62*uPix/max(.5,gl_Position.w),1.5,60.);}', fragmentShader: 'uniform float k;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*k*smoothstep(1.,.2,d),1.);}' })), 1));
    world.onUpdate(({ T }) => { lamps.k.value = T.lamp; });
  } };
}
const DEEP = new THREE.Color(0.35, 0.72, 0.62);
