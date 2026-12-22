import '@fontsource/gowun-batang/400.css';
import '@fontsource/gowun-batang/700.css';
import './style.css';
import { Game } from './engine/game.js';
import { MAPS } from './maps/index.js';
import { CHARACTERS, fromFile, loadCharacterList } from './characters.js';
import { ICONS, timeIcon } from './ui/icons.js';
import { Dock, clip } from './ui/dock.js';

const $ = (s) => document.querySelector(s), touch = matchMedia('(pointer: coarse)').matches, query = new URLSearchParams(location.search), body = document.body;
const memory = { get: (k) => { try { return localStorage.getItem(`travel:${k}`); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(`travel:${k}`, v); } catch { /* 저장이 막힌 브라우저 */ } } };
const flash = (el, ms) => { el.classList.add('on'); clearTimeout(el.timer); el.timer = setTimeout(() => el.classList.remove('on'), ms); };
/** 글자는 무언가 실패했을 때만 띄운다 */
const fail = (t) => { $('#msg').textContent = t; flash($('#msg'), 3600); };
const progress = (k) => { $('#bar').style.opacity = k < 1 ? 1 : 0; $('#bar i').style.width = `${Math.round(k * 100)}%`; };
let game, map = null, who = null, wanted = null, opening = false, entered = false, openedAt = 0, goal = null, eager = false; // goal: 여는 중인 맵, eager: 다 열리면 바로 걷기

// ── 맵: 사진으로 덮고, 다 열리면 풍경으로 바꾼다
function cover(m) { $('#cover').style.backgroundImage = m.thumb ? `url("${m.thumb}")` : ''; $('#cover').replaceChildren(...[clip(m.preview)].filter(Boolean)); $('h1').textContent = document.title = m.name; body.classList.add('opening'); }
/** 맵을 연다. 여는 중에 또 고르면 마지막에 고른 것만 연다 */
async function pickMap(m) {
  if (m === (goal ?? map)) return; goal = m; closeDock(false); cover(m); mark(m); progress(0); if (opening) return;
  let good = map, last; opening = true;
  while (goal) {
    do { last = goal; if (map && !entered) await new Promise((r) => setTimeout(r, 350)); } while (last !== goal); // 첫 화면에서 빠르게 넘기는 동안에는 기다린다
    if (last !== map) {
      map = null; try { await game.loadMap(last, (k) => goal === last && progress(k)); map = last; }
      catch (e) { console.error(e); if (goal === last) { fail('이 맵을 열지 못했어요.'); eager = false; goal = good === last ? null : good; good = null; if (goal) { cover(goal); mark(goal); } } continue; }
    }
    if (goal === last) goal = null;
  }
  opening = false; progress(1); body.classList.remove('opening'); setTimeout(() => { if (!opening) $('#cover').replaceChildren(); }, 1000); $('#start').classList.remove('busy'); if (!map) return;
  memory.set('map', map.id); if (good) { const u = new URL(location.href); u.searchParams.set('map', map.id); history.replaceState(null, '', u); }
  if (entered) game.enter(); else if (eager) start();
}
// ── 첫 화면: 시작 버튼 옆에 모든 맵을 늘어놓는다. 고르면 제목과 배경이 바로 바뀐다
const places = $('#places'); places.append(...MAPS.map((m) => { const b = document.createElement('button'), i = new Image(); b.type = 'button'; b.setAttribute('aria-label', m.name); i.src = m.thumb ?? ''; i.alt = ''; i.draggable = false; b.append(i); b.onclick = () => pickMap(m); return b; }));
function mark(m) { [...places.children].forEach((b, i) => { const on = MAPS[i] === m; b.setAttribute('aria-pressed', String(on)); if (on) places.scrollTo({ left: b.offsetLeft - (places.clientWidth - b.offsetWidth) / 2, behavior: map ? 'smooth' : 'auto' }); }); }
places.addEventListener('wheel', (e) => { places.scrollLeft += e.deltaY; }, { passive: true });
addEventListener('keydown', (e) => {
  if (entered || !game || dock.open || e.ctrlKey || e.metaKey || e.altKey) return; const d = { ArrowRight: 1, KeyD: 1, ArrowLeft: -1, KeyA: -1 }[e.code], n = MAPS.length;
  if (d) { e.preventDefault(); if (places.contains(document.activeElement)) document.activeElement.blur(); pickMap(MAPS[(MAPS.indexOf(goal ?? map) + d + n) % n]); } else if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat && document.activeElement === body) { e.preventDefault(); start(); }
});
/** 자동으로 맞춘 키에 곱하는, 캐릭터마다 따로 기억하는 배율 */
const sizeOf = (c) => +memory.get(`size:${c.id}`) || 1;
// ── 캐릭터: 걷는 동안 받고, 다 받으면 바꾼다
async function pickCharacter(c) {
  wanted = c; dock.render();
  try { const done = await game.loadCharacter(c, (k) => { if (wanted === c && !opening) progress(k); }); if (done) { who = c; game.player.setSize(sizeOf(c)); if (entered) game.player.doWave(); } }
  catch (e) { console.error(e); if (wanted === c) fail(`${c.name}: 불러오지 못했어요.`); if (c.id.startsWith('drop:')) CHARACTERS.splice(CHARACTERS.indexOf(c), 1); }
  if (wanted === c) { wanted = null; if (!opening) progress(1); } dock.render();
}
function addFile(f) { if (/\.vrm$/i.test(f.name)) pickCharacter(fromFile(f)); else fail('VRM 파일만 쓸 수 있어요.'); }

// ── 메뉴
const dock = new Dock($('#dock'), {
  maps: MAPS, characters: CHARACTERS, pickMap, pickCharacter: (c) => { memory.set('who', c.id); return pickCharacter(c); }, addFile, close: () => closeDock(),
  state: () => ({ map, who, wanted, touch, walking: entered, times: game?.world ? game.times : [], time: game?.world ? game.timeOfDay : null, sound: game.sound, look: game.input.sensitivity, size: game.player.size, first: game.view.first, people: game.people, hasPeople: game.hasPeople }),
  pickTime: (t) => game.setTime(t), act: (a) => { closeDock(); actions[a](); },
  sound: (on, v) => { game.sound.set(on, v); memory.set('sound', JSON.stringify({ on, volume: v })); }, look: (v) => { game.input.sensitivity = v; memory.set('look', v); },
  size: (v) => { game.player.setSize(v); if (who) memory.set(`size:${who.id}`, v); }, view: toggleView,
  people: (on) => { game.setPeople(on); memory.set('people', on ? 1 : 0); },
});
function menuButton() { const open = dock.open; $('#menu').innerHTML = open ? ICONS.close : ICONS.menu; $('#menu').setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴'); $('#menu').setAttribute('aria-expanded', String(open)); body.classList.toggle('docked', open); }
function openDock() { if (dock.open || opening || !game) return; openedAt = performance.now(); if (entered) game.pause(); $('#times').classList.remove('on'); dock.show(); menuButton(); }
function closeDock(resume = true) { if (!dock.open) return; dock.hide(); menuButton(); document.activeElement?.blur(); if (resume && entered) game.resume(); }
function start() { if (entered) return; if (opening || !map) { if (goal || !game) { eager = true; $('#start').classList.add('busy'); } return; } eager = false; closeDock(false); entered = true; body.classList.add('walking'); $('#start').blur(); game.enter(); }
function toggleView() { game.view.toggle(); memory.set('first', game.view.first ? 1 : 0); }
function showTimes(n) {
  const now = game.times[n]; if (!now) return; game.setTime(now);
  $('#times').replaceChildren(...game.times.map((t) => { const i = document.createElement('i'); i.innerHTML = timeIcon(t); i.classList.toggle('now', t === now); return i; })); $('#say').textContent = now.label; flash($('#times'), 1500);
}
const actions = { jump: () => game.player.jump(), wave: () => game.player.doWave(), sit: () => game.player.toggleSit(), view: toggleView, time: showTimes, menu: openDock };

$('#start').innerHTML = ICONS.play; $('#start').onclick = start; $('#jump').innerHTML = ICONS.jump; $('#jump').onpointerdown = (e) => { e.preventDefault(); if (game.input.live) { actions.jump(); game.input.held = true; } }; $('#jump').onpointerup = $('#jump').onpointercancel = $('#jump').onpointerleave = () => { if (game) game.input.held = false; }; $('#jump').onclick = (e) => { if (!e.detail && game.input.live) actions.jump(); };
$('#menu').onclick = () => (dock.open ? closeDock() : openDock()); menuButton();
$('#view').addEventListener('click', () => { if (dock.open) closeDock(); else if (!entered) start(); });
addEventListener('keydown', (e) => { if (e.code !== 'Escape' || e.repeat || performance.now() - openedAt < 300) return; if (dock.open) closeDock(); else openDock(); });
let drags = 0; const dragging = (on) => body.classList.toggle('dropping', on), files = (e) => [...(e.dataTransfer?.types ?? [])].includes('Files');
addEventListener('dragenter', (e) => { if (files(e)) { drags++; dragging(true); } }); addEventListener('dragleave', (e) => { if (files(e) && --drags <= 0) { drags = 0; dragging(false); } });
addEventListener('dragover', (e) => e.preventDefault()); $('#drop').innerHTML = ICONS.personAdd;
addEventListener('drop', (e) => { e.preventDefault(); drags = 0; dragging(false); const f = e.dataTransfer.files[0]; if (f && game) addFile(f); });

async function boot() {
  const want = query.get('map') ?? memory.get('map'), first = MAPS.find((m) => m.id === want) ?? MAPS[0]; cover(first); mark(first);
  await Promise.allSettled([loadCharacterList().catch((e) => console.error(e)), ...[400, 700].map((w) => document.fonts.load(`${w} 40px "Gowun Batang"`, first.name))]); // 목록을 못 받아도 맵은 연다
  game = new Game($('#view'), { touch, onAction: (a, n) => actions[a](n), onPlace: (n) => { $('#say').textContent = n; } });
  try { const s = JSON.parse(memory.get('sound')); if (s) game.sound.set(s.on, s.volume); } catch { /* 예전 값 */ } game.input.sensitivity = +memory.get('look') || 1; game.setPeople(memory.get('people') === '1'); if (memory.get('first') === '1') game.view.toggle();
  if (import.meta.env.DEV) window.dbg = devTools(game);
  const saved = memory.get('who'), c = CHARACTERS.find((x) => x.id === saved) ?? CHARACTERS[0];
  const person = c && pickCharacter(c); await pickMap(first); await person; // 맵과 캐릭터를 함께 받는다
  body.dataset.ready = game.world ? 'yes' : 'no';
}
/** 개발용: 콘솔이나 자동 점검에서 화면을 원하는 자리로 옮긴다 */
const devTools = (g) => ({
  game: g, get player() { return g.player; }, get world() { return g.world; }, view: g.view, keys: g.input.keys, MAPS, CHARACTERS, pickMap, pickCharacter,
  frame: (dt = 1 / 60, n = 1) => { for (let i = 0; i < n; i++) g.frame(dt); }, time: (id) => g.sky.set(g.times.find((t) => t.id === id), true),
  go(x, z, yaw = 0, pitch = 0.14, dist = 4.4, y = 1e9) { g.player.pos.set(x, g.world.floorAt(x, z, y), z); g.player.yaw = yaw + Math.PI; g.player.grounded = true; g.view.reset(yaw, g.player.pos, dist); g.view.pitch = pitch; },
});
boot().catch((e) => { console.error(e); body.dataset.ready = 'no'; progress(1); $('#msg').textContent = '이 브라우저에서는 풍경을 그릴 수 없어요.'; $('#msg').classList.add('on'); });
