import { ICONS, button, timeIcon } from './icons.js';

/** 소리 없이 되풀이하는 미리보기 영상. 움직임을 줄이는 설정이면 사진만 보여 준다 */
export function clip(files = []) {
  if (!files.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return null; const v = document.createElement('video'); Object.assign(v, { muted: true, loop: true, playsInline: true, autoplay: true, disablePictureInPicture: true }); v.setAttribute('aria-hidden', 'true');
  for (const src of files) { const s = document.createElement('source'); s.src = src; s.type = src.includes('av1') ? 'video/mp4; codecs="av01.0.01M.08"' : 'video/mp4'; v.append(s); } return v; // 앞의 것을 못 틀면 다음 것을 받는다
}
/** Esc 로 여는 메뉴. 아래쪽 픽토그램 한 줄과, 고른 것 하나의 내용만 보여 준다 */
export class Dock {
  /** api: { maps, characters, state(), pickMap, pickCharacter, addFile, pickTime, sound, look, size, view, people, act, close } */
  constructor(el, api) {
    this.api = api; this.el = el; this.tab = 'map'; this.name = el.querySelector('#name'); this.strip = el.querySelector('#strip'); this.extra = el.querySelector('#extra'); this.tabs = el.querySelector('#tabs'); this.file = document.createElement('input'); this.file.type = 'file';
    this.file.onchange = () => { const f = this.file.files[0]; this.file.value = ''; if (f) api.addFile(f); };
    // 좌우 방향키로 옆 버튼에 간다. 사진 줄은 휠로도 넘긴다
    el.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.code]; if (!d || e.target.tagName !== 'BUTTON') return; const all = [...e.target.parentElement.children].filter((x) => x.tagName === 'BUTTON'); all[(all.indexOf(e.target) + d + all.length) % all.length].focus(); e.preventDefault(); });
    this.strip.addEventListener('wheel', (e) => { this.strip.scrollLeft += e.deltaY; }, { passive: true });
  }
  get open() { return !this.el.hidden; }
  show() { this.el.hidden = false; this.render(); this.tabs.querySelector('[aria-pressed=true]').focus({ preventScroll: true }); }
  hide() { this.el.hidden = true; this.strip.replaceChildren(); }
  /** 한꺼번에 움직이면 어지러우니 지금 맵과 가리킨 맵만 영상을 돌린다. 터치에서는 온전히 보이는 것만 */
  preview(b, m, now, touch) {
    let v = null; const play = () => { if (!v && (v = clip(m.preview))) b.append(v); const go = () => v?.isConnected && v.play().catch(() => {}); if (b.isConnected) go(); else requestAnimationFrame(go); }, stop = () => { v?.remove(); v = null; };
    if (touch) { this.seen ??= new IntersectionObserver((all) => { for (const e of all) e.target[e.isIntersecting ? 'play' : 'stop']?.(); }, { root: this.strip, threshold: 0.95 }); Object.assign(b, { play, stop }); this.seen.observe(b); return; }
    if (now) { play(); return; } for (const k of ['pointerenter', 'focus']) b.addEventListener(k, play); b.addEventListener('pointerleave', () => { if (document.activeElement !== b) stop(); }); b.addEventListener('blur', stop);
  }

  render() {
    if (!this.open) return; const { api, tab } = this, s = api.state(), focus = document.activeElement?.dataset?.key;
    const item = (key, b, on) => { b.dataset.key = key; if (on !== undefined) b.setAttribute('aria-pressed', String(on)); return b; };
    const go = (id, svg, label) => item(`tab:${id}`, button(svg, label, () => { this.tab = id; this.render(); this.center(); }), tab === id);
    const tabs = [go('map', ICONS.map, '맵'), go('person', ICONS.person, '캐릭터')];
    if (s.times.length > 1) tabs.push(go('time', timeIcon(s.time), '시간대')); else if (tab === 'time') this.tab = 'map';
    tabs.push(go('settings', ICONS.settings, '설정'));
    if (s.touch && s.walking) { const gap = document.createElement('i'); tabs.push(gap, button(ICONS.hand, '손 흔들기', () => api.act('wave')), button(ICONS.armchair, '앉기', () => api.act('sit')), button(s.first ? ICONS.body : ICONS.eye, s.first ? '3인칭으로 보기' : '1인칭으로 보기', () => api.act('view'))); }
    this.tabs.replaceChildren(...tabs);

    this.strip.className = this.tab; let label = '';
    const named = (b, name, on) => { const say = () => { this.name.textContent = name; }, back = () => { this.name.textContent = label; }; b.onpointerenter = b.onfocus = say; b.onpointerleave = b.onblur = back; if (on) label = name; return b; };
    const slider = (key, label, min, max, value, on) => { const i = document.createElement('input'); Object.assign(i, { type: 'range', min, max, step: 'any', value }); i.setAttribute('aria-label', label); i.dataset.key = key; i.oninput = () => on(+i.value); return i; };
    const pair = (...x) => { const d = document.createElement('div'); d.append(...x); return d; }, sign = (svg) => { const i = document.createElement('span'); i.innerHTML = svg; return i; };
    this.extra.replaceChildren(...(this.tab === 'person' && s.who ? [pair(sign(ICONS.large), slider('size', '캐릭터 크기', -1, 1, Math.log2(s.size), (v) => api.size(2 ** (Math.abs(v) < 0.04 ? 0 : v))))] : []));
    const picture = (src, name) => { const b = button('', name); if (src) { const i = new Image(); i.src = src; i.alt = ''; i.draggable = false; b.append(i); } else b.textContent = name[0]; return b; };
    if (this.tab === 'map') this.strip.replaceChildren(...api.maps.map((m) => { const b = item(`map:${m.id}`, named(picture(m.thumb, m.name), m.name, m === s.map), m === s.map); this.preview(b, m, m === s.map, s.touch); b.onclick = () => (m === s.map ? api.close() : api.pickMap(m)); return b; }));
    else if (this.tab === 'person') this.strip.replaceChildren(...api.characters.map((c) => { const b = item(`who:${c.id}`, named(picture(c.face, c.name), c.name, c === s.who), c === s.who); b.classList.toggle('busy', c === s.wanted); b.onclick = () => c !== s.who && api.pickCharacter(c); return b; }), item('who:+', button(ICONS.personAdd, '내 VRM 파일 고르기', () => this.file.click())));
    else if (this.tab === 'time') this.strip.replaceChildren(...s.times.map((t) => item(`time:${t.id}`, button(timeIcon(t), t.label, () => { api.pickTime(t); this.render(); }), t === s.time)));
    else {
      const mute = item('mute', button(s.sound.on ? ICONS.sound : ICONS.mute, s.sound.on ? '소리 끄기' : '소리 켜기', () => { api.sound(!s.sound.on, s.sound.volume || 0.8); this.render(); }));
      const icon = sign(s.touch ? ICONS.pointer : ICONS.mouse), view = item('view', button(s.first ? ICONS.eye : ICONS.body, '1인칭으로 보기', () => { api.view(); this.render(); }), s.first);
      const people = s.hasPeople ? [item('people', button(s.people ? ICONS.crowd : ICONS.crowdOff, '오가는 사람', () => { api.people(!s.people); this.render(); }), s.people)] : [];
      this.strip.replaceChildren(view, ...people, pair(mute, slider('volume', '소리 크기', 0, 1, s.sound.on ? s.sound.volume : 0, (v) => { api.sound(v > 0.01, v); mute.innerHTML = v > 0.01 ? ICONS.sound : ICONS.mute; })), pair(icon, slider('look', '둘러보기 속도', -1, 1, Math.log2(s.look), (v) => api.look(2 ** v))));
    }
    this.name.textContent = label; if (focus) this.el.querySelector(`[data-key="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true }); if (!this.centered) { this.centered = true; this.center(); }
  }
  /** 지금 것이 가운데 오게 */
  center() { const b = this.strip.querySelector('[aria-pressed=true]'); if (b) this.strip.scrollLeft = b.offsetLeft - (this.strip.clientWidth - b.offsetWidth) / 2; }
}
