import { ICONS, button, timeIcon } from './icons.js';

/** Esc 로 여는 메뉴. 아래쪽 픽토그램 한 줄과, 고른 것 하나의 내용만 보여 준다 */
export class Dock {
  /** api: { maps, characters, state(), pickMap, pickCharacter, addFile, pickTime, sound, look, people, act, close } */
  constructor(el, api) {
    this.api = api; this.el = el; this.tab = 'map'; this.name = el.querySelector('#name'); this.strip = el.querySelector('#strip'); this.tabs = el.querySelector('#tabs'); this.file = document.createElement('input'); this.file.type = 'file';
    this.file.onchange = () => { const f = this.file.files[0]; this.file.value = ''; if (f) api.addFile(f); };
    // 좌우 방향키로 옆 버튼에 간다. 사진 줄은 휠로도 넘긴다
    el.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.code]; if (!d || e.target.tagName !== 'BUTTON') return; const all = [...e.target.parentElement.children].filter((x) => x.tagName === 'BUTTON'); all[(all.indexOf(e.target) + d + all.length) % all.length].focus(); e.preventDefault(); });
    this.strip.addEventListener('wheel', (e) => { this.strip.scrollLeft += e.deltaY; }, { passive: true });
  }
  get open() { return !this.el.hidden; }
  show() { this.el.hidden = false; this.render(); this.tabs.querySelector('[aria-pressed=true]').focus({ preventScroll: true }); }
  hide() { this.el.hidden = true; }

  render() {
    if (!this.open) return; const { api, tab } = this, s = api.state(), focus = document.activeElement?.dataset?.key;
    const item = (key, b, on) => { b.dataset.key = key; if (on !== undefined) b.setAttribute('aria-pressed', String(on)); return b; };
    const go = (id, svg, label) => item(`tab:${id}`, button(svg, label, () => { this.tab = id; this.render(); this.center(); }), tab === id);
    const tabs = [go('map', ICONS.map, '맵'), go('person', ICONS.person, '캐릭터')];
    if (s.times.length > 1) tabs.push(go('time', timeIcon(s.time), '시간대')); else if (tab === 'time') this.tab = 'map';
    tabs.push(go('settings', ICONS.settings, '설정'));
    if (s.touch && s.walking) { const gap = document.createElement('i'); tabs.push(gap, button(ICONS.hand, '손 흔들기', () => api.act('wave')), button(ICONS.armchair, '앉기', () => api.act('sit'))); }
    this.tabs.replaceChildren(...tabs);

    this.strip.className = this.tab; let label = '';
    const named = (b, name, on) => { const say = () => { this.name.textContent = name; }, back = () => { this.name.textContent = label; }; b.onpointerenter = b.onfocus = say; b.onpointerleave = b.onblur = back; if (on) label = name; return b; };
    const picture = (src, name) => { const b = button('', name); if (src) { const i = new Image(); i.src = src; i.alt = ''; i.draggable = false; b.append(i); } else b.textContent = name[0]; return b; };
    if (this.tab === 'map') this.strip.replaceChildren(...api.maps.map((m) => { const b = item(`map:${m.id}`, named(picture(m.thumb, m.name), m.name, m === s.map), m === s.map); b.onclick = () => (m === s.map ? api.close() : api.pickMap(m)); return b; }));
    else if (this.tab === 'person') this.strip.replaceChildren(...api.characters.map((c) => { const b = item(`who:${c.id}`, named(picture(c.face, c.name), c.name, c === s.who), c === s.who); b.classList.toggle('busy', c === s.wanted); b.onclick = () => c !== s.who && api.pickCharacter(c); return b; }), item('who:+', button(ICONS.personAdd, '내 VRM 파일 고르기', () => this.file.click())));
    else if (this.tab === 'time') this.strip.replaceChildren(...s.times.map((t) => item(`time:${t.id}`, button(timeIcon(t), t.label, () => { api.pickTime(t); this.render(); }), t === s.time)));
    else {
      const slider = (key, label, min, max, value, on) => { const i = document.createElement('input'); Object.assign(i, { type: 'range', min, max, step: 'any', value }); i.setAttribute('aria-label', label); i.dataset.key = key; i.oninput = () => on(+i.value); return i; };
      const mute = item('mute', button(s.sound.on ? ICONS.sound : ICONS.mute, s.sound.on ? '소리 끄기' : '소리 켜기', () => { api.sound(!s.sound.on, s.sound.volume || 0.8); this.render(); }));
      const icon = document.createElement('span'); icon.innerHTML = s.touch ? ICONS.pointer : ICONS.mouse;
      const pair = (...x) => { const d = document.createElement('div'); d.append(...x); return d; };
      const people = s.hasPeople ? [item('people', button(s.people ? ICONS.crowd : ICONS.crowdOff, '오가는 사람', () => { api.people(!s.people); this.render(); }), s.people)] : [];
      this.strip.replaceChildren(...people, pair(mute, slider('volume', '소리 크기', 0, 1, s.sound.on ? s.sound.volume : 0, (v) => { api.sound(v > 0.01, v); mute.innerHTML = v > 0.01 ? ICONS.sound : ICONS.mute; })), pair(icon, slider('look', '둘러보기 속도', -1, 1, Math.log2(s.look), (v) => api.look(2 ** v))));
    }
    this.name.textContent = label; if (focus) this.el.querySelector(`[data-key="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true }); if (!this.centered) { this.centered = true; this.center(); }
  }
  /** 지금 것이 가운데 오게 */
  center() { const b = this.strip.querySelector('[aria-pressed=true]'); if (b) this.strip.scrollLeft = b.offsetLeft - (this.strip.clientWidth - b.offsetWidth) / 2; }
}
