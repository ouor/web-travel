/** 키보드·마우스·터치를 이동 벡터와 동작 이름으로 바꾼다 */
export const ACTIONS = { Space: 'jump', KeyE: 'sit', KeyR: 'wave', Tab: 'view' }, NUMBER = /^(?:Digit|Numpad)([1-9])$/; // 숫자는 시간대. // Esc 메뉴는 main.js 가 맡는다

export class Input {
  constructor(canvas, touch, { onAction, onTurn: turn, onZoom }) {
    Object.assign(this, { canvas, touch, live: false, keys: new Set(), stick: { x: 0, y: 0 }, move: { x: 0, y: 0 }, run: false, lift: false, held: false, cam: null, sensitivity: 1 }); const onTurn = (x, y, k) => turn(x, y, k * this.sensitivity);
    const { keys, stick } = this, el = document.querySelector('#stick'), knob = el.firstElementChild;
    addEventListener('keydown', (e) => { if (!this.live || e.ctrlKey || e.metaKey || e.altKey) return; if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter')) return; if (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault(); const n = NUMBER.exec(e.code); if (!e.repeat && ACTIONS[e.code]) onAction(ACTIONS[e.code]); else if (!e.repeat && n) onAction('time', +n[1] - 1); if (this.live) keys.add(e.code); });
    addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
    let sid = null, lid = null, pid = null, s0 = [0, 0], l0 = [0, 0], p0 = [0, 0]; // 왼손 이동, 오른손 시점, 거리 조절용 둘째 손가락
    document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === canvas; document.body.classList.toggle('locked', on); if (!on && this.live) onAction('menu'); }); // 커서가 잠긴 동안의 Esc 는 브라우저가 가져가므로 풀린 것을 보고 메뉴를 연다
    this.release = () => { sid = lid = pid = null; keys.clear(); this.held = false; stick.x = stick.y = 0; el.style.display = 'none'; knob.style.transform = ''; };
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.live) return; const at = [e.clientX, e.clientY];
      if (e.pointerType !== 'touch') { lid = e.pointerId; l0 = at; if (document.pointerLockElement !== canvas) this.lock(); return; }
      if (at[0] < innerWidth * 0.45 && sid === null) { sid = e.pointerId; s0 = at; el.style.cssText = `display:block;left:${at[0]}px;top:${at[1]}px`; document.body.classList.add('stick-used'); } else if (lid === null) { lid = e.pointerId; l0 = at; } else if (pid === null) { pid = e.pointerId; p0 = at; }
    });
    addEventListener('pointermove', (e) => {
      if (!this.live) return; if (document.pointerLockElement === canvas) { onTurn(e.movementX, e.movementY, 0.0026); return; }
      if (e.pointerId === sid) { const x = e.clientX - s0[0], y = e.clientY - s0[1], l = Math.hypot(x, y) || 1, k = Math.min(1, l / 52); stick.x = (x / l) * k; stick.y = (y / l) * k; knob.style.transform = `translate(${stick.x * 52}px,${stick.y * 52}px)`; }
      else if (pid !== null && (e.pointerId === lid || e.pointerId === pid)) { const gap = () => Math.hypot(l0[0] - p0[0], l0[1] - p0[1]) || 1, was = gap(); if (e.pointerId === lid) l0 = [e.clientX, e.clientY]; else p0 = [e.clientX, e.clientY]; onZoom(was / gap()); }
      else if (e.pointerId === lid) { onTurn(e.clientX - l0[0], e.clientY - l0[1], 0.005); l0 = [e.clientX, e.clientY]; }
    });
    const up = (e) => { if (e.pointerId === sid) { sid = null; stick.x = stick.y = 0; el.style.display = 'none'; knob.style.transform = ''; } if (e.pointerId === pid) pid = null; if (e.pointerId === lid) { lid = pid; l0 = p0; pid = null; } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
    addEventListener('wheel', (e) => { if (this.live) onZoom(1 + Math.sign(e.deltaY) * 0.1); }, { passive: true });
  }
  lock() { if (!this.touch) { try { this.canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* 드래그로 대체 */ } } }
  setLive(v) { this.live = v; if (!v) { this.release(); if (document.pointerLockElement) document.exitPointerLock(); } }
  update() {
    const k = this.keys, s = this.stick, on = (...c) => (c.some((x) => k.has(x)) ? 1 : 0);
    this.move.x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + s.x; this.move.y = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - s.y; this.run = !!on('ShiftLeft', 'ShiftRight') || Math.hypot(s.x, s.y) > 0.92; this.lift = !!on('Space') || this.held;
  }
}
