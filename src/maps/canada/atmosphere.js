import * as THREE from 'three';
import { NOISE } from '../../lib/materials.js';
import { fbm, rng } from '../../lib/util.js';
import { Mesher } from './gfx.js';
import { edge, height } from './layout.js';

/** 나무 사이로 비스듬히 드는 햇살. 해의 방향을 따라 기울고 넓은 면을 카메라 쪽으로 돌린다 */
export function shafts(world, uni, amount) {
  const r = rng(404), n = 150, a = new Float32Array(n * 4), b = new Float32Array(n * 2), p = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); for (let i = 0; i < n; i++) { let x, z; do { x = r.range(-92, 92); z = r.range(-98, 98); } while (edge(x, z) > 1); a.set([x, height(x, z), z, r.range(0.5, 1.7)], i * 4); b.set([r.range(0.35, 1), r() * 50], i * 2); }
  g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = n;
  const m = world.own(new THREE.ShaderMaterial({ uniforms: { ...uni, uK: amount }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 aA;attribute vec2 aB;uniform vec3 uSunDir;varying vec2 vU;varying float vK,vS;varying vec3 vW;void main(){vU=vec2(position.x*2.,position.y+.5);vec3 ax=normalize(uSunDir+vec3(0.,.12,0.));float L=min(26.,15./max(ax.y,.2));vec3 c=aA.xyz+ax*L*vU.y;vec3 sd=normalize(cross(ax,cameraPosition-c));vW=c+sd*position.x*aA.w*(1.+vU.y*.5);vK=aB.x;vS=aB.y;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
    fragmentShader: `uniform vec3 uSunCol;uniform float uTime,uK;varying vec2 vU;varying float vK,vS;varying vec3 vW;${NOISE}void main(){float e=1.-vU.x*vU.x;e*=e;float s=n2(vec2(vU.x*4.+vS,uTime*.05+vS))*.6+n2(vec2(vU.x*11.+vS,uTime*.09))*.4;float d=distance(vW,cameraPosition);float a=e*(.25+s)*smoothstep(0.,.16,vU.y)*smoothstep(1.,.5,vU.y)*smoothstep(1.5,6.,d)*exp(-d*.022)*vK*uK;gl_FragColor=vec4(uSunCol*a,1.);}` })), o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 7; world.scene.add(o); return o;
}
/** 북쪽 하늘의 오로라. 밤에만 은은하게 보인다 */
export function aurora(world, uni, amount) {
  const m = world.own(new THREE.ShaderMaterial({ uniforms: { uTime: uni.uTime, uK: amount }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vU;uniform float uTime,uK;${NOISE}void main(){float x=vU.x*9.,t=uTime*.035;float w=fbm2(vec2(x*.7+t,t*.6));float ray=n2(vec2(x*7.+w*5.+t*2.,t))*.55+n2(vec2(x*23.+w*9.,t*2.5))*.45;float h=vU.y-.10-.16*w;float b=smoothstep(0.,.045,h)*exp(-max(h,0.)*mix(7.,2.6,ray))*(.3+ray*ray);b*=smoothstep(.36,.62,fbm2(vec2(x*.45-t*.8,3.+t*.3)))*smoothstep(0.,.1,vU.x)*smoothstep(1.,.9,vU.x)*smoothstep(1.,.6,vU.y);vec3 c=mix(vec3(.10,.95,.42),vec3(.42,.16,.85),smoothstep(.12,.62,h));gl_FragColor=vec4(c*b*uK,1.);}` }));
  const g = new Mesher(); for (const [R, y0, h, s] of [[1000, 150, 620, 0], [1090, 190, 680, 2]]) g.rings(64, 1, (i, j) => { const a = -Math.PI / 2 + (i / 64 - 0.5) * 2.5, k = R + 60 * Math.sin(i * 0.22 + s); return [Math.cos(a) * k, y0 + j * h, Math.sin(a) * k]; }, { wrap: false, uv: (i, j) => [i / 64, j] }); const o = new THREE.Mesh(g.geometry(), m); o.frustumCulled = false; o.renderOrder = -5; world.scene.add(o); return o;
}
/** 골짜기 너머의 산. 가까운 능선은 단풍, 먼 능선은 눈에 덮였다. 안개 색에 직접 섞는다 */
export function peaks(world, uni) {
  const g = new Mesher(), n = 640, nv = 30; for (const [R, H, s, o] of [[720, 170, 3, 0.25], [880, 330, 9, 1]]) g.rings(n, nv, (i, j) => {
    const a = (i / n) * 6.28318, v = j / nv, x = Math.cos(a), z = Math.sin(a), nn = Math.max(0, -z), rg = 1 - Math.abs(fbm(x * 5 + s, z * 5 - s, 6) * 2 - 1), t = H * (0.22 + 0.24 * fbm(x * 2 + s, z * 2, 3) + (0.3 + 0.55 * nn) * rg ** 1.6) * (0.55 + 0.75 * nn), b = v * (1 - v) * 4;
    const rib = fbm(x * 26 + s, z * 26 + v * 2.2, 4) - 0.5, q = R - (1 - v) * 170 + rib * 95 * b; return [x * q, -60 + (t + 60) * v ** 1.12 + rib * 34 * b, z * q]; // 산줄기와 골
  }, { uv: (i, j) => [o, j / nv] });
  const m = world.own(new THREE.ShaderMaterial({ uniforms: { ...uni, uFog: { value: new THREE.Color() }, uH: { value: new THREE.Color() }, uFd: { value: 0.002 } }, side: THREE.DoubleSide, vertexShader: 'varying vec3 vN,vW;varying vec2 vU;void main(){vN=normal;vW=position;vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vN,vW;varying vec2 vU;uniform vec3 uSunDir,uSunCol,uFog,uH;uniform float uSi,uFd;${NOISE}void main(){vec3 N=normalize(vN);if(dot(N,vW)>0.)N=-N;vec3 q=vW*.05;N=normalize(N+(vec3(n3(q),n3(q+9.),n3(q+17.))-.5)*1.1+(vec3(n3(q*3.),n3(q*3.+9.),n3(q*3.+17.))-.5)*.6);float nz=n3(vW*.03)*.6+n3(vW*.11)*.4;float sn=smoothstep(-.12,.12,(vW.y-120.)/160.+(N.y-.45)*.55+(nz-.5)*.5)*step(.5,vU.x);
vec3 rock=mix(vec3(.10,.095,.11),vec3(.2,.18,.18),nz),wood=mix(vec3(.24,.10,.035),vec3(.07,.10,.05),smoothstep(.4,.6,n3(vW*.022+5.)));vec3 c=mix(mix(wood,rock,smoothstep(20.,95.,vW.y+(nz-.5)*60.)),vec3(.52,.57,.66)*(.75+.5*nz),sn);c*=uSunCol*uSi*.32*max(dot(N,uSunDir),0.)+uH*.55;float hz=1.-exp(-pow(uFd*mix(520.,600.,vU.x),2.));hz*=1.-.24*smoothstep(20.,230.,vW.y);hz=mix(1.,hz,smoothstep(-50.,60.,vW.y));gl_FragColor=vec4(mix(c,uFog,hz),1.);}` })), o = new THREE.Mesh(g.geometry(), m); o.frustumCulled = false; o.renderOrder = -4; world.scene.add(o); return m.uniforms;
}
