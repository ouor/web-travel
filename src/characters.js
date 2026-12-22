// 개발할 때: characters/ 폴더(또는 프로젝트 맨 위)의 .vrm 을 읽는다.
// 배포한 뒤: Worker 가 R2 버킷의 .vrm 목록을 알려 준다.
// 버킷에 같은 이름의 .webp 를 함께 올리면 목록에 얼굴 사진으로 나온다. 없으면 이름 첫 글자를 보여 준다.
// 어느 쪽이든 같은 이름의 characters/<이름>.json 으로 표시 이름·크기·속도 등을 정할 수 있다(선택).
const configs = import.meta.glob('/characters/**/*.json', { import: 'default', eager: true });
const stem = (p) => p.split('/').pop().replace(/\.\w+$/, '');
const config = (name) => Object.entries(configs).find(([p]) => stem(p) === name)?.[1] ?? {};
const entry = (file, url, face) => { const c = config(stem(file)); return { id: file, name: c.name ?? stem(file), url, face, config: c }; };

export const CHARACTERS = [];
export async function loadCharacterList() {
  let found = [];
  if (import.meta.env.DEV) found = Object.entries((await import('./characters.local.js')).default);
  else { const r = await fetch('/characters/'); if (!r.ok) throw new Error(`캐릭터 목록 ${r.status}`); const files = await r.json(), url = (o) => o && `/characters/${encodeURIComponent(o.file)}?v=${o.etag.slice(0, 8)}`; found = files.filter((o) => /\.vrm$/i.test(o.file)).map((o) => [o.file, url(o), url(files.find((f) => f.file === `${stem(o.file)}.webp`))]); }
  CHARACTERS.push(...found.map((f) => entry(...f)).sort((a, b) => (a.config.order ?? 50) - (b.config.order ?? 50) || a.name.localeCompare(b.name, 'ko')));
}
/** 화면에 끌어다 놓은 파일. 새로고침하면 사라진다 */
export function fromFile(file) {
  const id = `drop:${file.name}:${file.size}`, old = CHARACTERS.find((x) => x.id === id); if (old) return old;
  const c = { ...entry(file.name, URL.createObjectURL(file)), id }; CHARACTERS.push(c); return c;
}
