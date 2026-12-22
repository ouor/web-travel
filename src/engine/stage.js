import * as THREE from 'three';
import { Post } from './post.js';
import { setPix } from './fx.js';
import { lerp } from '../lib/util.js';

/** 렌더러·카메라·후처리와 자동 품질 조절 */
export class Stage {
  constructor(canvas, touch) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance', antialias: false }));
    r.shadowMap.enabled = true; r.shadowMap.autoUpdate = false; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; r.info.autoReset = false; r.debug.checkShaderErrors = import.meta.env.DEV;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 1500); this.post = new Post(r, this.camera);
    this.ratio = this.full = Math.min(devicePixelRatio, touch ? 1.25 : 1.5);
    this.slow = 0; this.frames = 0; this.level = 0; this.trial = null; this.settled = false;
    addEventListener('resize', () => this.resize()); this.resize();
  }
  /** 셰이더를 미리 한꺼번에 컴파일한다. 하나씩 기다리지 않고 드라이버가 나란히 처리하게 둔다 */
  async warm(what, scene = null) { const r = this.renderer; r.setRenderTarget(this.post.main); const done = r.compileAsync(what, this.camera, scene); r.setRenderTarget(null); await done; }
  resize() {
    const w = innerWidth, h = innerHeight; if (!w || !h) return; const { renderer: r, camera: c } = this;
    r.setPixelRatio(this.ratio); r.setSize(w, h, false); c.aspect = w / h; c.fov = w < h ? 62 : 48; c.updateProjectionMatrix();
    const s = r.getDrawingBufferSize(new THREE.Vector2()); this.post.size(s.x, s.y); setPix(s.y, c.fov);
  }
  render(exposure, time) {
    this.renderer.shadowMap.needsUpdate = true; // 움직임과 어긋나지 않게 매 프레임 그린다
    this.renderer.info.reset(); this.post.render(this.scene, exposure, time);
  }
  /** 느릴 때만 품질을 한 단계씩 낮춘다. 낮춰도 빨라지지 않으면(주사율 제한 등) 되돌린다 */
  adapt(raw) {
    if (raw >= 0.1 || this.settled) return; this.slow = lerp(this.slow || raw, raw, 0.03); if (++this.frames <= 110) return;
    const ms = this.slow, shrink = () => { this.ratio *= 0.8; this.resize(); }, levels = [() => { this.post.useAO = false; }, shrink, shrink]; this.slow = this.frames = 0;
    if (this.trial !== null && this.level === levels.length && ms > this.trial * 0.92) { this.post.useAO = true; this.ratio = this.full; this.resize(); this.settled = true; return; }
    if (ms > 1 / 40 && this.level < levels.length) { this.trial ??= ms; levels[this.level++](); }
  }
}
