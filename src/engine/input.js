/** 키보드·마우스·터치를 이동 벡터와 동작 이름으로 바꾼다 */
export const ACTIONS = { KeyT: 'time', KeyE: 'wave', KeyC: 'sit', KeyM: 'sound', KeyH: 'hide', KeyV: 'menu', Space: 'jump' };

export class Input {
  constructor(canvas, touch, { onAction, onTurn, onZoom }) {
    Object.assign(this, { canvas, touch, live: false, keys: new Set(), stick: { x: 0, y: 0 }, move: { x: 0, y: 0 }, run: false, cam: null });
    const { keys, stick } = this, el = document.querySelector('#stick'), knob = el.firstElementChild;
    addEventListener('keydown', (e) => { if (!this.live || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); if (!e.repeat && ACTIONS[e.code]) onAction(ACTIONS[e.code]); if (this.live) keys.add(e.code); });
    addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
    let sid = null, lid = null, s0 = [0, 0], l0 = [0, 0];
    this.release = () => { sid = lid = null; keys.clear(); stick.x = stick.y = 0; el.style.display = 'none'; knob.style.transform = ''; };
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.live) return; const at = [e.clientX, e.clientY];
      if (e.pointerType !== 'touch') { lid = e.pointerId; l0 = at; if (document.pointerLockElement !== canvas) this.lock(); return; }
      onAction('show'); if (at[0] < innerWidth * 0.45 && sid === null) { sid = e.pointerId; s0 = at; el.style.cssText = `display:block;left:${at[0]}px;top:${at[1]}px`; } else { lid = e.pointerId; l0 = at; }
    });
    addEventListener('pointermove', (e) => {
      if (!this.live) return; if (document.pointerLockElement === canvas) { onTurn(e.movementX, e.movementY, 0.0026); return; }
      if (e.pointerId === sid) { const x = e.clientX - s0[0], y = e.clientY - s0[1], l = Math.hypot(x, y) || 1, k = Math.min(1, l / 52); stick.x = (x / l) * k; stick.y = (y / l) * k; knob.style.transform = `translate(${stick.x * 52}px,${stick.y * 52}px)`; }
      else if (e.pointerId === lid) { onTurn(e.clientX - l0[0], e.clientY - l0[1], 0.005); l0 = [e.clientX, e.clientY]; }
    });
    const up = (e) => { if (e.pointerId === sid) { sid = null; stick.x = stick.y = 0; el.style.display = 'none'; knob.style.transform = ''; } if (e.pointerId === lid) lid = null; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
    addEventListener('wheel', (e) => { if (this.live) onZoom(Math.sign(e.deltaY)); }, { passive: true });
  }
  lock() { if (!this.touch) { try { this.canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* 드래그로 대체 */ } } }
  setLive(v) { this.live = v; if (!v) { this.release(); if (document.pointerLockElement) document.exitPointerLock(); } }
  update() {
    const k = this.keys, s = this.stick, on = (...c) => (c.some((x) => k.has(x)) ? 1 : 0);
    this.move.x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + s.x; this.move.y = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - s.y; this.run = !!on('ShiftLeft', 'ShiftRight') || Math.hypot(s.x, s.y) > 0.92;
  }
}
