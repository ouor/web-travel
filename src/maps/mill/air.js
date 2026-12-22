import * as THREE from 'three';
import { AIR, airUniforms } from './look.js';

/** 굴뚝마다 오르는 연기와 김. 자리와 때를 정점 셰이더가 셈하므로 메시 둘로 끝난다. 큰 것은 물에도 비친다 */
export function buildSmoke(world, list) {
  for (const big of [true, false]) {
    const L = list.filter((q) => (q.k > 1.2) === big && !q.steam === true || (!big && q.steam)), per = big ? 30 : 15, n = L.length * per; if (!n) continue; const r = world.r, a = new Float32Array(n * 4), b = new Float32Array(n * 4); let i = 0;
    // 화면 뒤에서 앞으로 겹치도록 멀리(서쪽) 있는 굴뚝부터 담는다
    L.sort((p, q) => p.p.x - q.p.x); for (const q of L) { const ph = r(); for (let k = per - 1; k >= 0; k--, i++) { a.set([q.p.x, q.p.y, q.p.z, q.k], i * 4); b.set([(k + r() * 0.4) / per, r(), q.d ?? 0.8, ph], i * 4); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aR', new THREE.InstancedBufferAttribute(b, 4));
    const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: airUniforms(), vertexShader: `attribute vec4 aP,aR;uniform float uTime;varying vec2 q;varying vec3 P;varying float vA,vS,vD,vT;
void main(){q=position.xy;float life=${big ? '34.' : '9.'},t=fract(uTime/life+aR.x),a=t*life,k=aP.w;vS=aR.y;vD=aR.z;vT=t;vec3 c=aP.xyz;float up=${big ? '5.5*(1.-exp(-a*.22))*k+a*.2' : '1.9*(1.-exp(-a*.35))*max(k,.35)*1.6+a*.1'};
 c.y+=up;c.xz+=vec2(1.,-.36)*(a*${big ? '1.75' : '.5'}+a*a*${big ? '.012' : '.01'});float w=t*k*${big ? '2.6' : '1.2'};c+=vec3(sin(a*.33+aP.x+aR.y*3.),sin(a*.41+aR.w*9.+aR.y*4.)*.7,cos(a*.29+aP.z+aR.y*3.))*w;
 float z=${big ? 'k' : 'max(k,.36)'}*(${big ? '.62+4.6*pow(t,.72)' : '.62+1.9*pow(t,.7)'});vA=smoothstep(0.,.03,t)*pow(1.-t,${big ? '1.15' : '1.5'})*mix(1.,.8,aR.y);vec4 v=viewMatrix*vec4(c,1.);vA*=smoothstep(${big ? '4.,22.' : '1.,3.5'},-v.z);v.xy+=q*z;P=c+vec3(0.,q.y*z*.8,0.);gl_Position=projectionMatrix*v;}`, fragmentShader: `varying vec2 q;varying vec3 P;varying float vA,vS,vD,vT;${AIR}
void main(){float d=dot(q,q);if(d>1.)discard;vec2 u=q*1.5+vS*37.;float n=n2(u+uTime*.06)*.6+n2(u*2.7-uTime*.1)*.3+n2(u*6.)*.1,a=smoothstep(1.,${big ? '.12' : '-.1'},d+(.5-n)*1.35)*vA;if(a<.004)discard;vec3 V=normalize(P-cameraPosition);
 float sd=dot(normalize(vec3(q*.9,.45)),normalize((viewMatrix*vec4(uSunDir,0.)).xyz)),s=pow(max(dot(V,uSunDir),0.),4.),k=mix(vD,vD*.45,vT);vec3 al=mix(vec3(.62,.6,.58),vec3(.075,.07,.068),clamp(k,0.,1.));
 vec3 c=al*(uHemi*(.75+.5*q.y)+uSunCol*uSi*(.09+.2*max(sd+n-.5,0.)+.35*s*(1.-a)));gl_FragColor=vec4(fogged(c,P),a*${big ? '.72' : '.34'});}` })); o.frustumCulled = false; o.renderOrder = big ? 4 : 5; if (big) o.layers.enable(1); world.scene.add(o);
  }
}

/** 짙은 안개 속 가스등의 달무리. 안개가 없으면 정점에서 접어 그리지 않는다 */
export function buildHalos(world, list) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = list.length; g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4));
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: airUniforms(), vertexShader: `attribute vec4 aP;varying vec2 q;varying float vA;${AIR}
void main(){q=position.xy;float k=thick()*uLamp;vec4 v=viewMatrix*vec4(aP.xyz,1.);float d=length(v.xyz),n=1.-min(1.2/max(d,1.3),.9);vA=k*(.35+aP.w)*exp(-d*uFogD*.95)*smoothstep(.8,3.,d);v.xy+=q*2.7*step(.01,k);v.xyz*=n;gl_Position=projectionMatrix*v;}`, fragmentShader: `varying vec2 q;varying float vA;
void main(){float d=length(q);if(d>1.)discard;float f=exp(-d*3.6)*.42+exp(-d*d*4.)*.2;gl_FragColor=vec4(vec3(1.,.74,.42)*f*vA*smoothstep(1.,.6,d),1.);}` })); o.frustumCulled = false; o.renderOrder = 6; world.scene.add(o);
}
