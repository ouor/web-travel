// src/maps/<폴더>/ 에 meta.js 와 index.js 를 두면 자동으로 목록에 오른다.
// meta 는 첫 화면에 필요해 바로 읽고, 본체는 고를 때 내려받는다.
const metas = import.meta.glob(['./*/meta.js', '!./_*/**'], { eager: true, import: 'default' });
const bodies = import.meta.glob(['./*/index.js', '!./_*/**'], { import: 'default' });
const thumbs = import.meta.glob(['./*/thumb.webp', '!./_*/**'], { eager: true, query: '?url', import: 'default' });
const previews = import.meta.glob(['./*/preview.*.mp4', '!./_*/**'], { eager: true, query: '?url', import: 'default' });
const REQUIRED = ['height', 'bound', 'spawn', 'build'];

export const MAPS = Object.entries(metas).map(([path, meta]) => ({
  ...meta, thumb: thumbs[path.replace('meta.js', 'thumb.webp')], preview: ['av1', 'h264'].map((k) => previews[path.replace('meta.js', `preview.${k}.mp4`)]).filter(Boolean),
  async load() {
    const body = bodies[path.replace('meta.js', 'index.js')]; if (!body) throw new Error(`맵 '${meta.id}' 에 index.js 가 없습니다.`);
    const def = { ...(await body()), ...meta }, missing = REQUIRED.filter((k) => !def[k]); if (missing.length) throw new Error(`맵 '${meta.id}' 에 ${missing.join(', ')} 이(가) 빠졌습니다.`);
    return def;
  },
})).sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
