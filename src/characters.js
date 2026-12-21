// characters/ 폴더(또는 프로젝트 맨 위)에 .vrm 을 넣으면 자동으로 목록에 오른다.
// 같은 이름의 characters/<이름>.json 으로 표시 이름·크기·속도 등을 정할 수 있다(선택).
const files = import.meta.glob(['/*.vrm', '/characters/**/*.vrm'], { query: '?url', import: 'default', eager: true });
const configs = import.meta.glob('/characters/**/*.json', { import: 'default', eager: true });
const stem = (p) => p.split('/').pop().replace(/\.\w+$/, '');
const config = (name) => Object.entries(configs).find(([p]) => stem(p) === name)?.[1] ?? {};

export const CHARACTERS = Object.entries(files).map(([path, url]) => { const c = config(stem(path)); return { id: path, name: c.name ?? stem(path), url, config: c }; })
  .sort((a, b) => (a.config.order ?? 50) - (b.config.order ?? 50) || a.name.localeCompare(b.name, 'ko'));
/** 화면에 끌어다 놓은 파일. 새로고침하면 사라진다 */
export function fromFile(file) { const c = { id: `drop:${file.name}:${file.size}`, name: stem(file.name), url: URL.createObjectURL(file), config: config(stem(file.name)) }; if (!CHARACTERS.some((x) => x.id === c.id)) { CHARACTERS.push(c); return c; } URL.revokeObjectURL(c.url); return CHARACTERS.find((x) => x.id === c.id); }
