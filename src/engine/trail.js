import * as THREE from 'three';
import { U } from '../lib/materials.js';

/** 플레이어를 따라다니는 발자국 깊이맵. 최근 발자국을 매번 다시 그려 서서히 눈에 메워지게 한다 */
export class Trail {
  constructor(renderer) {
    this.size = 44; this.max = 2600; this.r = renderer; this.stamps = []; this.fixed = []; this.dirty = true;
    this.rt = new THREE.WebGLRenderTarget(2048, 2048, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 });
    this.uniforms = { map: { value: this.rt.texture }, center: { value: new THREE.Vector2(1e4, 1e4) } };
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-22, 22, 22, -22, 0, 10); this.cam.position.y = 5;
    const g = new THREE.PlaneGeometry(1, 1), n = (this.attr = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4)), k = (this.attr2 = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 2), 2));
    const ig = (this.geo = new THREE.InstancedBufferGeometry()); ig.index = g.index; ig.setAttribute('position', g.attributes.position); ig.setAttribute('uv', g.attributes.uv); ig.setAttribute('iA', n); ig.setAttribute('iB', k);
    const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide,
      uniforms: { c: this.uniforms.center }, vertexShader: `attribute vec4 iA;attribute vec2 iB;varying vec2 vU;varying vec2 vB;uniform vec2 c;
void main(){vU=uv*2.-1.;vB=iB;float s=sin(iA.z),k=cos(iA.z);vec2 p=position.xy*vec2(.2,.4)*iB.y;p=vec2(p.x*k+p.y*s,-p.x*s+p.y*k)+iA.xy;gl_Position=vec4((p-c)/22.,0.,1.);}`,
      fragmentShader: `varying vec2 vU;varying vec2 vB;void main(){vec2 p=vU;float w=mix(.56,.72,smoothstep(-.4,.5,p.y))-.12*exp(-pow((p.y+.1)*4.,2.));float d=length(vec2(p.x/w,p.y/.86));float v=smoothstep(1.12,.72,d);v*=.82+.18*sin(p.y*26.);gl_FragColor=vec4(v*vB.x);}` });
    const mesh = new THREE.Mesh(ig, m); mesh.frustumCulled = false; this.scene.add(mesh);
  }
  add(x, z, yaw, depth = 1, scale = 1) { this.stamps.push([x, z, yaw, depth, scale, U.uTime.value]); if (this.stamps.length > 1700) this.stamps.shift(); this.dirty = true; }
  setWorld(world) { this.stamps = []; this.fixed = world.footprints; this.uniforms.center.value.set(1e4, 1e4); this.dirty = true; }
  update(px, pz) {
    const c = this.uniforms.center.value;
    if (Math.hypot(px - c.x, pz - c.y) > 5) { c.set(Math.round(px), Math.round(pz)); this.dirty = true; }
    if (!this.dirty) return; this.dirty = false;
    let n = 0; const now = U.uTime.value;
    const put = (s, a) => { if (n < this.max && a > 0.03 && Math.abs(s[0] - c.x) < 23 && Math.abs(s[1] - c.y) < 23) { this.attr.setXYZW(n, s[0], s[1], s[2], 0); this.attr2.setXY(n++, s[3] * a, s[4]); } };
    for (const s of this.stamps) put(s, 1 - (now - s[5]) / 420);
    for (const s of this.fixed) put(s, 1);
    this.attr.needsUpdate = this.attr2.needsUpdate = true; this.geo.instanceCount = n;
    const r = this.r, old = r.getRenderTarget(), ca = r.getClearAlpha(), cc = r.getClearColor(new THREE.Color()); r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(); r.render(this.scene, this.cam); r.setRenderTarget(old); r.setClearColor(cc, ca);
  }
}
