import * as THREE from 'three';

const c = (h) => new THREE.Color(h);
/**
 * 시간대별 빛. az/el 은 해·달의 방위와 고도(도), si/hi 는 직사광·하늘빛 세기, fd 는 안개 농도,
 * icon 은 화면에 보일 픽토그램(src/ui/icons.js 의 TIME_ICONS), lamp 는 등불 밝기(0~1), snow 는 눈 양(0~1), toon 은 캐릭터 노출이다.
 */
export const TIMES = {
  day: { label: '한낮', toon: 0.52, az: 215, el: 34, sun: c(0xfff0d8), si: 2.8, hs: c(0xa9c6ee), hg: c(0xdde4ee), hi: 1.35, fog: c(0xbccde0), fd: 0.0052, hi_: c(0x4f86c4), lo: c(0xcfdeeb), glow: c(0xfff2d6), lamp: 0.06, star: 0, exp: 0.95, cloud: 0.62, snow: 0.55, moon: 0 },
  dusk: { label: '해질녘', toon: 0.36, az: 242, el: 11, sun: c(0xffa868), si: 4.4, hs: c(0x9aabd8), hg: c(0xb3a8bd), hi: 1.3, fog: c(0x9d92ac), fd: 0.0062, hi_: c(0x35508f), lo: c(0xe8a88a), glow: c(0xffa45c), lamp: 0.75, star: 0.12, exp: 1.02, cloud: 0.6, snow: 0.75, moon: 0 },
  night: { label: '밤', toon: 0.6, az: 150, el: 42, sun: c(0x9db8ff), si: 0.85, hs: c(0x5068a8), hg: c(0x46527c), hi: 0.8, fog: c(0x16213d), fd: 0.0072, hi_: c(0x070d22), lo: c(0x24345e), glow: c(0x6f86c8), lamp: 1, star: 1, exp: 1.25, cloud: 0.42, snow: 0.8, moon: 1 },
};

const ORDER = ['dawn', 'morning', 'fog', 'day', 'dusk', 'night'];
/** 하루의 순서대로. 어느 맵에서나 숫자 키와 메뉴의 차례가 같다 */
export const inOrder = (times) => { const at = (t) => { const i = ORDER.includes(t.id) ? ORDER.indexOf(t.id) : ORDER.indexOf(t.icon); return i < 0 ? ORDER.length : i; }; return [...times].sort((a, b) => at(a) - at(b)); };
/** 맵의 times 설정을 시간대 목록으로 바꾼다. 값만 덮어쓰거나 새 시간대를 만들 수 있다 */
export function resolveTimes(def) {
  const over = def.lighting ?? {};
  return (def.times ?? ['dusk', 'night', 'day']).map((id) => {
    const o = { ...over[id] }, base = TIMES[o.base ?? id]; if (!base) throw new Error(`시간대 '${id}' 의 base 가 없습니다.`);
    o.icon ??= o.base ?? id; delete o.base; for (const k in o) if (base[k]?.isColor && !o[k].isColor) o[k] = c(o[k]);
    return { ...base, ...o, id };
  });
}
