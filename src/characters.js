// 개발할 때: characters/ 폴더(또는 프로젝트 맨 위)의 .vrm 을 읽는다.
// 배포한 뒤: Worker 가 R2 버킷의 .vrm 목록을 알려 준다.
// 어느 쪽이든 같은 이름의 characters/<이름>.json 으로 표시 이름·크기·속도 등을 정할 수 있다(선택).
const configs = import.meta.glob('/characters/**/*.json', { import: 'default', eager: true });
const stem = (p) => p.split('/').pop().replace(/\.\w+$/, '');
const config = (name) => Object.entries(configs).find(([p]) => stem(p) === name)?.[1] ?? {};
const entry = (file, url) => { const c = config(stem(file)); return { id: file, name: c.name ?? stem(file), url, config: c }; };

export const CHARACTERS = [];
export async function loadCharacterList() {
  let found = [];
  if (import.meta.env.DEV) found = Object.entries((await import('./characters.local.js')).default);
  else { const r = await fetch('/characters/'); if (!r.ok) throw new Error(`캐릭터 목록 ${r.status}`); found = (await r.json()).map(({ file, etag }) => [file, `/characters/${encodeURIComponent(file)}?v=${etag.slice(0, 8)}`]); }
  CHARACTERS.push(...found.map(([file, url]) => entry(file, url)).sort((a, b) => (a.config.order ?? 50) - (b.config.order ?? 50) || a.name.localeCompare(b.name, 'ko')));
}
/** 화면에 끌어다 놓은 파일. 새로고침하면 사라진다 */
export function fromFile(file) {
  const id = `drop:${file.name}:${file.size}`, old = CHARACTERS.find((x) => x.id === id); if (old) return old;
  const c = { ...entry(file.name, URL.createObjectURL(file)), id }; CHARACTERS.push(c); return c;
}
