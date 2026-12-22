import * as THREE from 'three';
import { both } from './beast.js';
import { clamp, tube, V3 } from '../lib/util.js';

// 짐승의 생김새. 앞이 +z, 단위는 미터이고 실제 크기로 적는다

const DOWN = [0, -1, 0], leg = (n, [A, B, C, D], [r0, r1, r2, r3], f) => {
  const j = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  return [...both({ b: `${n}L0`, p: A, q: B, r: [r0, r1], s: [0.78, 1, 1.06], k: 0.045, f: f * 1.4, w: DOWN }), ...both({ b: `${n}L1`, p: B, q: j(B, C, 0.45), r: [r1, (r1 + r2) * 0.5], s: [0.86, 1, 1.06], f, w: DOWN }), ...both({ b: `${n}L1`, p: j(B, C, 0.45), q: C, r: [(r1 + r2) * 0.48, r2], f: f * 0.8, w: DOWN, k: 0.02 }), ...both({ b: `${n}L2`, p: C, q: D, r: [r2, r3], k: 0.014, f: f * 0.6, w: DOWN })];
};
const paw = (n, [x, y, z], r, f) => [[-0.6, 0.0], [0.6, 0.0], [-0.2, 0.42], [0.2, 0.42]].flatMap(([a, b], i) => both({ b: `${n}L3`, p: [x + a * r, y - r * 0.12, z], q: [x + a * r * 1.12, y - r * 0.32, z + r * (0.9 + b)], r: [r * 0.62, r * 0.46], k: i > 1 ? 0.006 : 0.008, f, w: [0, -0.2, 1] }));
const joints = (n, J, up) => ['L', 'R'].flatMap((s) => J.map((p, i) => [`${n}${s}${i}`, [s === 'L' ? p : [-p[0], p[1], p[2]], i ? `${n}${s}${i - 1}` : up]]));
const NOSE = { roughness: 0.38, color: 0x14100f };

const DF = [[0.076, 0.385, 0.165], [0.084, 0.27, 0.112], [0.077, 0.1, 0.146], [0.077, 0.024, 0.172]], DH = [[0.064, 0.4, -0.2], [0.086, 0.268, -0.128], [0.074, 0.132, -0.285], [0.074, 0.024, -0.252]];
/** 개과 짐승. g 몸통, lr 다리, mz 주둥이, er 귀 굵기의 배율, ear 귀 끝, tail [[점, 굵기, 털 길이]...] */
function canine({ g = 1, lr = 1, mz = 1, er = 1, ear = [0.064, 0.783, 0.326], fl = 1, tail, ...rest }) {
  const T = tail.slice(0, -1).map(([p, r, f, w], i) => ({ b: `tail${i}`, p, q: tail[i + 1][0], r: [r, tail[i + 1][1]], k: 0.03, f, w }));
  return {
    cell: 0.0105, blend: 0.014, big: { head: 1.12, earL: 1.12, earR: 1.12 }, shift: { head: [0, -0.022, 0.004] }, breath: 0.006, rib: [0, 0.41, 0.06, 0.14],
    bones: {
      pelvis: [[0, 0.42, -0.2]], spine: [[0, 0.44, -0.04], 'pelvis'], chest: [[0, 0.43, 0.1], 'spine'], neck: [[0, 0.5, 0.18], 'chest'], head: [[0, 0.635, 0.295], 'neck'], earL: [[0.05, 0.7, 0.32], 'head'], earR: [[-0.05, 0.7, 0.32], 'head'],
      ...Object.fromEntries([...T.map((o, i) => [o.b, [o.p, i ? `tail${i - 1}` : 'pelvis']]), ...joints('f', DF, 'chest'), ...joints('h', DH, 'pelvis')]),
    },
    parts: [
      { b: 'pelvis', p: [0, 0.42, -0.215], q: [0, 0.432, -0.11], r: [0.086 * g, 0.09 * g], s: [0.94, 1, 1], f: 0.02 }, { b: 'spine', p: [0, 0.432, -0.12], q: [0, 0.425, 0.01], r: [0.088 * g, 0.1 * g], s: [0.88, 1.04, 1], k: 0.05, f: 0.02 }, { b: 'chest', p: [0, 0.405, 0.02], q: [0, 0.4, 0.13], r: [0.116 * g, 0.112 * g], s: [0.8, 1.14, 1], k: 0.05, f: 0.022 },
      { b: 'chest', p: [0, 0.485, 0.06], q: [0, 0.5, 0.155], r: 0.05, k: 0.05, f: 0.022 }, { b: 'chest', p: [0, 0.41, 0.195], r: 0.082 * g, s: [0.92, 1.15, 0.9], k: 0.05, f: 0.026, w: [0, -1, 0.1] }, ...both({ b: 'chest', p: [0.056, 0.46, 0.12], q: [0.07, 0.385, 0.165], r: [0.05, 0.056], s: [0.72, 1, 1], k: 0.05, f: 0.018, w: [0, -1, -0.4] }),
      { b: 'neck', p: [0, 0.475, 0.165], q: [0, 0.625, 0.285], r: [0.088 * g, 0.066 * Math.sqrt(g)], s: [0.9, 1, 1], k: 0.05, f: 0.028, w: [0, -1, -0.5] }, { b: 'neck', p: [0, 0.56, 0.265], q: [0, 0.48, 0.24], r: [0.052 * g, 0.066 * g], k: 0.045, f: 0.03, w: [0, -1, 0.1] },
      // 머리: 두개골, 볼, 이마 턱, 주둥이, 아래턱
      { b: 'head', p: [0, 0.668, 0.322], r: 0.071, s: [1.06, 0.92, 1.02], k: 0.04, f: 0.012, w: [0, 0.2, -1] }, ...both({ b: 'head', p: [0.038, 0.636, 0.328], q: [0.034, 0.632, 0.362], r: [0.047, 0.034], k: 0.03, f: 0.02, w: [0.5, -0.4, -1] }), ...both({ b: 'head', p: [0.024, 0.697, 0.37], r: 0.021, k: 0.022, f: 0.006, w: [0, 0.2, -1] }),
      { b: 'head', p: [0, 0.65, 0.372], q: [0, 0.6465, 0.452], r: [0.042 * mz, 0.027 * mz], s: [0.94, 0.92, 1], k: 0.02, f: 0.004, w: [0, 0.1, -1] }, { b: 'head', p: [0, 0.624, 0.36], q: [0, 0.6225, 0.437], r: [0.032 * mz, 0.0205 * mz], s: [0.95, 0.85, 1], k: 0.01, f: 0.005, w: [0, -0.4, -1] }, ...both({ b: 'head', p: [0.013, 0.638, 0.443], q: [0.02, 0.636, 0.405], r: [0.0165 * mz, 0.018 * mz], k: 0.01, f: 0.003, w: [0, -0.3, -1] }),
      ...both({ b: 'earL', p: [0.05, 0.7, 0.318], q: ear, r: [0.036 * er, 0.006], s: [1, 1, 0.4], k: 0.014, f: 0.006, w: [0.2, 1, 0] }), ...both({ b: 'earL', p: [0.05, 0.71, 0.338], q: [ear[0] - 0.001, ear[1] - 0.015, ear[2] + 0.012], r: [0.022 * er, 0.004], s: [1, 1, 0.42], k: 0.007, cut: true }),
      ...leg('f', DF, [0.056 * lr, 0.04 * lr, 0.0225 * lr, 0.0195 * lr], 0.009), ...paw('f', DF[3], 0.028 * lr, 0.004), ...both({ b: 'hL0', p: [0.05, 0.42, -0.21], q: [0.074, 0.3, -0.165], r: [0.082 * lr, 0.056 * lr], s: [0.62, 1, 1.08], k: 0.05, f: 0.018, w: [0, -1, -0.5] }), ...both({ b: 'hL0', p: [0.052, 0.37, -0.262], q: [0.072, 0.25, -0.2], r: [0.05 * lr, 0.03 * lr], s: [0.66, 1, 1], k: 0.04, f: 0.024, w: [0, -1, -0.6] }), ...leg('h', DH, [0.05 * lr, 0.042 * lr, 0.021 * lr, 0.0185 * lr], 0.009), ...both({ b: 'hL2', p: [0.074, 0.142, -0.299], r: 0.0135, k: 0.018, f: 0.006, w: DOWN }), ...paw('h', DH[3], 0.0265 * lr, 0.004),
      ...T,
    ],
    fur: { shells: 16, freq: 340, lean: 0.95, stand: 0.75, root: 0.66, clump: 60, flat: 0.008 },
    eyes: { x: 0.0335, y: 0.676, r: 0.0118, iris: 0x4a2b16, lid: 0x17110e, wide: 1.02, open: 1.2, tilt: 0.1, out: 0.3, sink: 0.56 },
    extras(add, front) {
      const { p } = front(0, 0.65), nose = new THREE.SphereGeometry(1, 24, 18), q = nose.attributes.position; for (let i = 0; i < q.count; i++) { let [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)]; const hole = Math.exp(-(((Math.abs(x) - 0.48) / 0.24) ** 2 + ((y + 0.12) / 0.2) ** 2)) * (z > 0 ? 0.42 : 0), w = 1 - 0.3 * Math.max(0, -y); z -= hole + 0.12 * Math.exp(-((x / 0.09) ** 2)) * (z > 0 && y < 0.1 ? 1 : 0); q.setXYZ(i, x * w * 0.0152 * mz, y * 0.0108 * mz, z * 0.0105); } nose.computeVertexNormals(); add(nose, new THREE.MeshStandardMaterial(NOSE)).position.set(0, 0.6525, p.z - 0.0015);
    },
    pose: {
      neck: 0.28, sit: { y: -0.265, z: -0.02, a: 0.78, bend: 0.1 }, lie: { y: -0.31, z: -0.02, a: 0.1, neck: -0.1, roll: 0.06 },
      front: { sit: [0.062, 0, 0.165, 0.3], lie: [0.085, 0, 0.4, 1.3] }, hind: { sit: [0.125, 0, -0.03, 1.35], lie: [0.13, 0, -0.17, 1.42] },
      tail: rest.swing,
    },
    ...rest,
  };
}
/** 진돗개. 어깨 높이 0.5m */
export const DOG = canine({ tail: [[[0, 0.455, -0.265], 0.034, 0.022, [0, 0.6, -1]], [[0, 0.535, -0.335], 0.034, 0.036, [0, 1, -0.6]], [[0, 0.615, -0.325], 0.036, 0.038, [0, 0.7, 0.4]], [[0, 0.655, -0.255], 0.032, 0.034, [0, -0.5, 1]], [[0, 0.625, -0.19], 0.012]], swing: { sit: [-0.5, -0.1, -0.1, 0], lie: [-1.3, -0.7, -0.5, -0.3], go: [0.1, 0.05, 0, 0], lieY: [0.4, 0.4, 0.3, 0.3] } });
/** 여우. 몸이 가늘고 귀가 크며 꼬리를 늘어뜨린다 */
export const FOX = canine({ g: 0.8, lr: 0.76, mz: 0.72, er: 1.06, ear: [0.07, 0.808, 0.322], tail: [[[0, 0.44, -0.27], 0.024, 0.02, [0, -0.5, -1]], [[0, 0.385, -0.37], 0.036, 0.034, [0, -0.7, -1]], [[0, 0.305, -0.47], 0.048, 0.04, [0, -0.7, -1]], [[0, 0.225, -0.57], 0.046, 0.04, [0, -0.6, -1]], [[0, 0.17, -0.665], 0.014]], swing: { go: [0.5, 0.2, 0.1, 0] } });

/** 웅크리고 앉은 고양이. 발을 가슴 밑에 접어 넣은 자세 그대로 빚는다 */
export const CAT = {
  cell: 0.0062, blend: 0.01, breath: 0.0035, rib: [0, 0.1, -0.03, 0.09],
  bones: { body: [[0, 0.08, -0.05]], neck: [[0, 0.125, 0.085], 'body'], head: [[0, 0.178, 0.125], 'neck'], earL: [[0.03, 0.225, 0.14], 'head'], earR: [[-0.03, 0.225, 0.14], 'head'], tail0: [[0.05, 0.035, -0.17], 'body'], tail1: [[0.105, 0.026, -0.12], 'tail0'], tail2: [[0.125, 0.023, -0.03], 'tail1'], tail3: [[0.112, 0.021, 0.055], 'tail2'] },
  parts: [
    { b: 'body', p: [0, 0.088, -0.105], q: [0, 0.088, 0.03], r: [0.088, 0.077], s: [1.02, 0.97, 1], k: 0.03, f: 0.013, w: [0, -0.5, -1] }, { b: 'body', p: [0, 0.125, -0.06], r: 0.07, k: 0.05, f: 0.013, w: [0, -0.3, -1] }, { b: 'body', p: [0, 0.085, 0.085], q: [0, 0.12, 0.09], r: [0.062, 0.056], s: [0.95, 1, 0.9], k: 0.04, f: 0.016, w: [0, -1, 0.1] },
    ...both({ b: 'body', p: [0.062, 0.062, -0.1], q: [0.068, 0.045, -0.055], r: [0.058, 0.042], s: [0.72, 1, 1], k: 0.022, f: 0.012, w: [0.1, -0.8, -0.6] }), ...both({ b: 'body', p: [0.058, 0.09, 0.055], q: [0.062, 0.04, 0.05], r: [0.034, 0.026], s: [0.7, 1, 1], k: 0.026, f: 0.011, w: [0, -1, -0.3] }), ...both({ b: 'body', p: [0.05, 0.022, 0.07], q: [0.027, 0.0195, 0.147], r: [0.021, 0.0185], s: [1, 0.9, 1], k: 0.012, f: 0.006, w: [0, -0.2, 1] }), ...both({ b: 'body', p: [0.066, 0.016, -0.03], q: [0.066, 0.016, 0.005], r: [0.0185, 0.017], s: [0.9, 0.85, 1], k: 0.012, f: 0.005, w: [0, -0.2, 1] }),
    { b: 'neck', p: [0, 0.115, 0.075], q: [0, 0.178, 0.125], r: [0.058, 0.044], s: [0.96, 1, 1], k: 0.035, f: 0.014, w: [0, -1, -0.4] },
    { b: 'head', p: [0, 0.2, 0.142], r: 0.047, s: [1.08, 0.9, 0.96], k: 0.02, f: 0.007, w: [0, 0.2, -1] }, ...both({ b: 'head', p: [0.026, 0.183, 0.147], r: 0.029, s: [1, 0.9, 0.95], k: 0.018, f: 0.011, w: [0.8, -0.3, -0.7] }), { b: 'head', p: [0, 0.203, 0.172], q: [0, 0.192, 0.189], r: [0.0165, 0.0095], k: 0.014, f: 0.002, w: [0, 0.8, -1] }, ...both({ b: 'head', p: [0.0095, 0.1805, 0.18], r: 0.0135, s: [1.05, 0.85, 0.95], k: 0.007, f: 0.003, w: [0.8, -0.2, -1] }), { b: 'head', p: [0, 0.1705, 0.176], r: 0.0115, s: [1.1, 0.8, 0.9], k: 0.007, f: 0.004, w: [0, -0.6, -1] },
    ...both({ b: 'earL', p: [0.0315, 0.226, 0.138], q: [0.0425, 0.274, 0.139], r: [0.0215, 0.003], s: [1, 1, 0.36], k: 0.01, f: 0.004, w: [0.2, 1, 0] }), ...both({ b: 'earL', p: [0.032, 0.23, 0.1495], q: [0.0418, 0.264, 0.1465], r: [0.0135, 0.002], s: [1, 1, 0.45], k: 0.004, cut: true }),
    { b: 'tail0', p: [0.02, 0.045, -0.16], q: [0.085, 0.03, -0.155], r: [0.026, 0.0215], k: 0.02, f: 0.011, w: [1, 0, 0.2] }, { b: 'tail1', p: [0.085, 0.03, -0.155], q: [0.122, 0.0245, -0.06], r: [0.0215, 0.02], k: 0.012, f: 0.011, w: [0.3, 0, 1] }, { b: 'tail2', p: [0.122, 0.0245, -0.06], q: [0.118, 0.022, 0.04], r: [0.02, 0.0185], k: 0.012, f: 0.011, w: [0, 0, 1] }, { b: 'tail3', p: [0.118, 0.022, 0.04], q: [0.078, 0.02, 0.115], r: [0.0185, 0.012], k: 0.012, f: 0.011, w: [-0.5, 0, 1] },
  ],
  fur: { shells: 14, freq: 560, lean: 0.95, stand: 0.7, root: 0.62, clump: 110, flat: 0.009 },
  eyes: { x: 0.0212, y: 0.2015, r: 0.0132, iris: 0xa8963a, slit: true, lid: 0x241a14, wide: 1.1, tilt: 0.22, out: 0.12, sink: 0.62, open: 0.7 },
  extras(add, front) {
    const { p } = front(0, 0.1915), nose = new THREE.SphereGeometry(1, 16, 12), q = nose.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i); q.setXYZ(i, q.getX(i) * 0.0056 * (0.62 + 0.38 * clamp(y + 0.6)), y * 0.0036, q.getZ(i) * 0.0035); } nose.computeVertexNormals(); add(nose, new THREE.MeshStandardMaterial({ color: 0xb0706a, roughness: 0.5 })).position.set(0, 0.1915, p.z - 0.0005);
    const w = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.4 }); w.userData.noCast = true; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = 0.35 - i * 0.2, l = 0.052 + 0.012 * Math.sin(i * 2); add(tube([0, 0.35, 0.7, 1].map((t) => V3(s * (0.013 + l * t), 0.1815 + (i - 2) * -0.0022 + a * l * t * 0.7 - 0.012 * t * t, 0.189 - 0.016 * t * t)), [0.00042, 0.00034, 0.00022, 0.00008], 4), w); }
  },
  coat: `vec3 coat(vec3 p,vec3 n){vec3 W=vec3(.80,.74,.64),O=vec3(.56,.255,.075),K=vec3(.030,.024,.022);float q=(n3(p*42.)*.6+n3(p*110.)*.4-.5)*.05,x=p.x,h=p.y;
 float tab=smoothstep(.35,.7,.5+.5*sin(p.z*150.+n3(p*30.)*4.+abs(x)*40.));O*=mix(.72,1.12,tab);
 float o=0.,k=0.;
 if(p.z<.10||h<.13){o=smoothstep(.012,-.004,length((p-vec3(.055,.13,-.02))*vec3(1.,1.,.85))-.066+q);o=max(o,smoothstep(.01,-.004,length(p-vec3(-.03,.15,-.13))-.045+q));k=smoothstep(.012,-.004,length((p-vec3(-.06,.12,.0))*vec3(1.,1.1,.8))-.058+q);k=max(k,smoothstep(.01,-.004,length(p-vec3(.05,.1,-.15))-.05+q));float white=smoothstep(.055,.035,h+q*.6);float tx=p.z<-.15?.03:p.z<-.06?.1+(p.z+.06)*.39:p.z<.04?.1:.1-(p.z-.04)*.53;if(x>tx&&p.z<.13&&h<.055){k=max(k,step(-.02,p.z));o=max(o,step(p.z,-.02));white=0.;}o*=1.-white;k*=1.-white;}
 if(h>.13&&p.z>.085){o=0.;k=0.;float up=smoothstep(.186,.196,h+q*.4),bl=smoothstep(.004,.012,abs(x+.002)-max(0.,.232-h)*.10+q*.25);o=up*bl*step(0.,x);k=up*bl*step(x,0.);float th=smoothstep(.150,.165,h+q);o=max(o*th,0.);k*=th;}
 vec3 c=mix(W,O,o);c=mix(c,K,k);
 float ear=smoothstep(.232,.24,h)*smoothstep(.25,.6,n.z)*step(.1,p.z);c=mix(c,vec3(.52,.29,.25),ear*.85);
 float e=length(vec2(abs(x)-.0212,(h-.2015)-(abs(x)-.0212)*.22)*vec2(.94,1.08));if(p.z>.15)c=mix(c,vec3(.05,.035,.03),smoothstep(.0122,.0112,e)*.8);
 if(p.z>.172){float a=abs(x),l=min(length(vec2(x,max(0.,abs(h-.1845)-.0035))),length(vec2(max(0.,a-.0045),h-(.1795-.42*a))));c=mix(c,vec3(.20,.11,.095),smoothstep(.0009,.0003,l)*.8);}
 return c;}`,
};
/** 진돗개 털빛. back 등, belly 배 쪽 색(선형 RGB) */
export const dogCoat = (back, belly) => `vec3 coat(vec3 p,vec3 n){vec3 B=vec3(${back}),W=vec3(${belly});float q=n3(p*22.)*.6+n3(p*55.)*.4-.5,h=p.y,s=sign(p.x),x=abs(p.x);
 float k=smoothstep(.29,.45,h+q*.09+n.y*.04+.2*smoothstep(-.03,-.1,p.z)*smoothstep(.015,.04,x));k=max(k,.12*smoothstep(.07,.22,h+q*.05)*smoothstep(.03,.075,x+q*.02));
 float bib=smoothstep(-.015,.035,p.z-.198-(h-.46)*.62+q*.03-x*.35);k*=1.-bib;
 float hd=smoothstep(.585,.63,h+(p.z-.3)*.6);
 if(hd>0.){float m=.95;m=mix(m,.04,smoothstep(.05,.03,length((vec3(x,h,p.z)-vec3(.036,.626,.352))*vec3(.9,1.2,.9))+q*.014));m=mix(m,.05,smoothstep(.385,.41,p.z+(.655-h)*1.3-q*.02));m=mix(m,.0,smoothstep(.625,.60,h+q*.01));m=mix(m,.5,smoothstep(.014,.004,length(vec2(x-.02,(h-.7)*1.3)))*step(.35,p.z));k=mix(k,m,hd);}
 if(p.z<-.27&&h>.46)k=mix(1.,.05,smoothstep(.0,-.045,(p.z+.28)+(h-.62)*-.3+q*.03));
 vec3 c=mix(W,B*(.84+.4*n3(p*13.)),clamp(k,0.,1.));
 float ear=smoothstep(.715,.735,h)*smoothstep(.3,.7,n.z)*step(.27,p.z)*step(.03,x);c=mix(c,vec3(.50,.31,.24),ear*.75);
 float eye=length(vec2(x-.0335,h-.676-(x-.0335)*.14)*vec2(.95,1.12));c=mix(c,vec3(.035,.022,.018),smoothstep(.0121,.0110,eye)*step(.36,p.z));
 float u=.468-p.z,lip=.6315-.004*smoothstep(0.,.03,u)+u*u*1.9;c=mix(c,vec3(.04,.026,.022),smoothstep(.0016,.0006,abs(h-lip))*smoothstep(.418,.436,p.z)*.6*step(x,.045));
 return c;}`;
export const foxCoat = `vec3 coat(vec3 p,vec3 n){vec3 W=vec3(.80,.77,.71),T=vec3(.58,.36,.21);float q=n3(p*30.)-.5,k=smoothstep(.72,.76,p.y)*step(.2,p.z);k=max(k,smoothstep(-.52,-.60,p.z+q*.05));vec3 c=mix(W,T,k*.85);float x=abs(p.x);c=mix(c,vec3(.46,.29,.24),smoothstep(.715,.74,p.y)*smoothstep(.3,.7,n.z)*step(.27,p.z)*.7);
 c=mix(c,vec3(.03,.02,.018),smoothstep(.0121,.0110,length(vec2(x-.0335,p.y-.6765-(x-.0335)*.14)*vec2(.95,1.12)))*step(.36,p.z));float u=.468-p.z,lip=.6315-.003*smoothstep(0.,.03,u)+u*u*1.9;return mix(c,vec3(.05,.03,.028),smoothstep(.0016,.0006,abs(p.y-lip))*smoothstep(.418,.436,p.z)*step(x,.04)*.6);}`;

/** 새. 깃은 한 장씩 겹친다. o: { black 몸빛, sheen 깃의 윤, tail 꼬리 길이, white(p) 흰 자리 GLSL } */
export const bird = ({ body, tail, tw, beak = 1, coat }) => ({
  cell: 0.0075, blend: 0.012, breath: 0.002, rib: [0, 0.15, 0.03, 0.06],
  bones: { body: [[0, 0.14, 0]], head: [[0, 0.205, 0.09], 'body'], tail: [[0, 0.115, -0.085], 'body'] },
  parts: [
    { b: 'body', p: [0, 0.125, -0.04], q: [0, 0.162, 0.045], r: [0.047, 0.055], s: [0.94, 1, 1], k: 0.03 }, { b: 'body', p: [0, 0.128, 0.035], r: 0.046, k: 0.03 }, { b: 'body', p: [0, 0.125, -0.05], q: [0, 0.102, -0.125], r: [0.036, 0.013], s: [1.1, 0.72, 1], k: 0.03 }, ...both({ b: 'body', p: [0.022, 0.098, 0.005], q: [0.024, 0.062, 0.008], r: [0.021, 0.007], k: 0.02 }),
    { b: 'head', p: [0, 0.185, 0.065], q: [0, 0.225, 0.1], r: [0.042, 0.034], k: 0.035 }, { b: 'head', p: [0, 0.236, 0.112], r: 0.0335, s: [0.95, 0.94, 1.05], k: 0.025 }, { b: 'head', p: [0, 0.234, 0.138], q: [0, 0.232, 0.158], r: [0.016 * beak, 0.012 * beak], s: [0.8, 1.1, 1], k: 0.012 }, { b: 'head', p: [0, 0.232, 0.152], q: [0, 0.223, 0.196 + 0.012 * (beak - 1)], r: [0.0125 * beak, 0.0025], s: [0.72, 1.15, 1], k: 0.004 },
  ],
  fur: { shells: 0, freq: 1, rough: 0.55 }, coat, body, tail, tw,
  eyes: { x: 0.0245, y: 0.241, r: 0.0052, iris: 0x120d0a, lid: 0x0a0a0c, wide: 1, tilt: 0, out: 2.4, sink: 0.45, open: 1.6 },
});
const barb = (tone) => `vec3 plume(vec3 p,vec3 n,vec3 c,vec3 s){float a=n3(p*vec3(260.,120.,120.));vec2 g=vec2(p.x*70.+floor(p.z*85.)*.5,p.z*85.);float f=smoothstep(.75,.2,length(fract(g)-vec2(.5,.35)));return c*(.75+.4*a)*(.8+.35*f)+s*(.3+.7*f)*(.35+.65*max(0.,n.y));}${tone}`;
export const CROW = bird({ tail: 0.165, tw: 0.024, beak: 1.12, body: { wing: 0x0d0e13, sheen: 0x1b2238, span: 0.46 }, coat: barb(`vec3 coat(vec3 p,vec3 n){if(p.z>.15&&p.y>.2)return vec3(.018,.018,.02);return plume(p,n,vec3(.014,.014,.018),vec3(.010,.014,.032));}`) });
export const MAGPIE = bird({ tail: 0.25, tw: 0.02, beak: 0.92, body: { wing: 0x0c1a2c, sheen: 0x1c4a74, span: 0.29, white: true }, coat: barb(`vec3 coat(vec3 p,vec3 n){if(p.z>.15&&p.y>.2)return vec3(.016,.016,.018);float q=(n3(p*70.)-.5)*.012,w=smoothstep(.150,.142,p.y+q+max(0.,p.z-.03)*-.35)*smoothstep(-.085,-.075,p.z+q)*smoothstep(.078,.07,p.z+q);w*=smoothstep(.075,.082,p.y+q);w=max(w,smoothstep(.026,.02,length((vec3(abs(p.x),p.yz)-vec3(.05,.178,.02))*vec3(1.,1.,.55))+q));return mix(plume(p,n,vec3(.013,.013,.017),vec3(.008,.014,.030)),vec3(.80,.81,.83)*(.85+.2*n3(p*150.)),w);}`) });
