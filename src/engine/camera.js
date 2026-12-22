import { V3, lerp, clamp } from '../lib/util.js';

const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** 3인칭 카메라. 지형·건물·지붕에 가리면 앞으로 당긴다 */
export class FollowCamera {
  constructor(camera) { this.camera = camera; this.focus = V3(); this.reset(0); }
  reset(yaw, pos = null, dist = 4.4) { this.yaw = yaw; this.pitch = 0.14; this.dist = this.want = this.cur = dist; if (pos) this.focus.copy(pos).y += 1.1; }
  turn(dx, dy, k) { this.yaw -= dx * k; this.pitch = clamp(this.pitch + dy * k, -0.45, 1.25); }
  zoom(ratio) { this.dist = clamp(this.dist * ratio, 1.3, 12); }
  blocked(world, q) {
    if (q.y < world.height(q.x, q.z) + 0.22) return true;
    for (const b of world.near(q.x, q.z)) if (!b.thin && q.y < b.top && q.y > b.bottom && b.inside(q.x, q.z, 0.14)) return true;
    for (const b of world.nearCam(q.x, q.z)) if (q.y > b.bottom && q.y < b.top && b.inside(q.x, q.z, 0.1)) return true;
    return false;
  }
  update(dt, world, player) {
    const { focus, camera } = this, p = player.pos, ease = (k) => 1 - Math.exp(-k * dt), k = ease(player.grounded ? 14 : 9);
    this.want = lerp(this.want, this.dist, ease(9)); focus.x = lerp(focus.x, p.x, k); focus.z = lerp(focus.z, p.z, k); focus.y = lerp(focus.y, p.y + player.height * (0.8 - 0.35 * player.sit), ease(8));
    const dir = V3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)), q = V3(); let d = 0.35;
    for (; d < this.want; d += 0.12) if (this.blocked(world, q.copy(focus).addScaledVector(dir, d))) break;
    d = Math.max(0.45, Math.min(d, this.want) - 0.1); this.cur = lerp(this.cur, d, ease(d < this.cur ? 22 : 4));
    camera.position.copy(focus).addScaledVector(dir, this.cur); camera.position.y = Math.max(camera.position.y, world.height(camera.position.x, camera.position.z) + 0.2); camera.lookAt(focus);
    if (player.vrm) player.vrm.scene.visible = this.cur > 0.62;
  }
  /** 첫 화면: 출발점 뒤에서 천천히 흔들리며 앞을 바라본다 */
  title(time, world, spawn) {
    if (STILL) time = 0;
    const T = world.def.title; if (T) { const a = Math.sin(time * 0.06) * 0.35; this.camera.position.set(T.from[0] + a, T.from[1] + a * 0.15, T.from[2] + a); this.camera.lookAt(...T.to); return; }
    const a = 0.32 + Math.sin(time * 0.06) * 0.16, R = 5.2, y = world.floorAt(spawn.x, spawn.z, spawn.y) + 1.75, fx = Math.sin(spawn.yaw), fz = Math.cos(spawn.yaw), side = 0.5 + Math.sin(a) * R * 0.55;
    this.camera.position.set(spawn.x - fz * side - fx * Math.cos(a) * R, y, spawn.z + fx * side - fz * Math.cos(a) * R);
    this.camera.lookAt(spawn.x + fz * 2 + fx * 7, y, spawn.z - fx * 2 + fz * 7);
  }
}
