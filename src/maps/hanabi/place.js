import { V3, M } from '../../lib/util.js';

/** kit 의 spot 과 같지만 구역별 묶음(B)에 넣는다. 구역을 나눠야 화면 밖을 통째로 건너뛸 수 있다 */
export function place(world, B, x, z, rot = 0, y = world.height(x, z)) {
  const o = M(x, y, z, 0, rot), c = Math.cos(rot), s = Math.sin(rot), xz = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  return {
    o, y, xz, at: (lx, ly, lz) => V3(lx, ly, lz).applyMatrix4(o), P: (mat, geo, m, color = null) => B.add(mat, geo, m ? o.clone().multiply(m) : o, color),
    wall: (lx, lz, hx, hz, top, bottom) => { const [a, b] = xz(lx, lz); world.addBox(a, b, hx, hz, rot, y + top, bottom === undefined ? undefined : y + bottom); },
    post: (lx, lz, r, top) => { const [a, b] = xz(lx, lz); world.addCyl(a, b, r, y + top); }, roof: (lx, lz, hx, hz, y0, y1) => { const [a, b] = xz(lx, lz); world.camBox(a, 0, b, hx, hz, rot, y + y0, y + y1); },
    lamp: (lx, ly, lz, l) => world.lights.push({ p: V3(lx, ly, lz).applyMatrix4(o), c: 0xffb878, i: 1, r: 0.5, ...l }),
  };
}
