import '@fontsource/gowun-batang/400.css';
import '@fontsource/gowun-batang/700.css';
import './style.css';
import { Game } from './engine/game.js';
import { MAPS } from './maps/index.js';
import { CHARACTERS, fromFile, loadCharacterList } from './characters.js';

const $ = (s) => document.querySelector(s), touch = matchMedia('(pointer: coarse)').matches, query = new URLSearchParams(location.search);
const memory = { get: (k) => { try { return localStorage.getItem(`travel:${k}`); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(`travel:${k}`, v); } catch { /* 저장이 막힌 브라우저 */ } } };
const flash = (el, ms) => { el.classList.add('on'); clearTimeout(el.timer); el.timer = setTimeout(() => el.classList.remove('on'), ms); };
const say = (t) => { $('#msg').textContent = t; flash($('#msg'), 3200); };
let game, map = null, who = null, busy = false, entered = false;

// ── 고르기
function list(el, items, current, pick) {
  el.replaceChildren(...items.map((it) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = it.name; b.disabled = busy; b.setAttribute('aria-pressed', String(it === current)); b.onclick = () => it !== current && pick(it); return b; }));
}
function refresh() {
  list($('#maps'), MAPS, map, pickMap); list($('#chars'), CHARACTERS, who, pickCharacter); $('#chars').closest('section').hidden = !CHARACTERS.length;
  $('#start').disabled = busy || !game?.world; if (!busy) $('#start').textContent = game?.world ? (entered ? '계속 걷기' : '들어가기') : '열 수 없어요'; $('#bar').style.opacity = busy ? 1 : 0;
}
const progress = (k) => { $('#bar i').style.width = `${Math.round(k * 100)}%`; };
async function work(label, fn) { if (busy) return; busy = true; $('#start').textContent = label; progress(0); refresh(); try { await fn(); } finally { busy = false; refresh(); } }
async function openMap(m) {
  const before = map; map = m; entered = false; $('h1').textContent = document.title = m.name; $('#lead').textContent = m.lead; refresh();
  try { await game.loadMap(m, progress); memory.set('map', m.id); $('#time').textContent = game.timeOfDay.label; $('#hud [data-act=time]').hidden = game.times.length < 2; }
  catch (e) { console.error(e); say(`${m.name}을(를) 열지 못했어요.`); if (game.world && before) { map = before; $('h1').textContent = document.title = before.name; $('#lead').textContent = before.lead; } }
}
async function openCharacter(c, onProgress = progress) {
  try { await game.loadCharacter(c, onProgress); who = c; memory.set('character', c.id); return true; } catch (e) { console.error(e); say(`${c.name} 파일을 불러오지 못했어요.`); return false; }
}
const pickMap = (m) => work('여는 중', () => openMap(m)), pickCharacter = (c) => work('캐릭터를 부르는 중', () => openCharacter(c));

// ── 화면 전환과 동작
function menu(open) { if (busy) return; $('#intro').classList.toggle('gone', !open); $('#hud').hidden = open; if (open) { game.leave(); refresh(); } else { entered = true; $('#start').blur(); game.enter(); } }
let bare = false; const hide = (v) => { bare = v; document.body.classList.toggle('hide', v); };
const actions = {
  time() { $('#time').textContent = game.nextTime().label; }, wave: () => game.player.doWave(), jump: () => game.player.jump(), sit() { game.player.sitting = !game.player.sitting; },
  sound() { $('#snd').textContent = game.sound.toggle() ? '소리 끄기' : '소리 켜기'; }, hide() { hide(!bare); if (bare) say('H를 누르면 메뉴가 다시 나타나요.'); }, show() { if (bare) hide(false); }, menu() { hide(false); menu(true); },
};
$('#start').onclick = () => menu(false);
$('#hud').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { actions[b.dataset.act](); b.blur(); } });
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (!f || busy) return; if (!/\.vrm$/i.test(f.name)) { say('VRM 파일만 불러올 수 있어요.'); return; } say('캐릭터를 불러오는 중이에요.'); const c = fromFile(f); work('캐릭터를 부르는 중', async () => { if (await openCharacter(c)) say(`${c.name}(으)로 바꿨어요.`); else CHARACTERS.splice(CHARACTERS.indexOf(c), 1); }); });

async function boot() {
  await loadCharacterList().catch((e) => console.error(e)); // 목록을 못 받아도 맵은 연다
  const want = query.get('map') ?? memory.get('map'), first = MAPS.find((m) => m.id === want) ?? MAPS[0], saved = memory.get('character'), c = CHARACTERS.find((x) => x.id === saved) ?? CHARACTERS[0];
  await Promise.allSettled([400, 700].map((w) => document.fonts.load(`${w} 40px "Gowun Batang"`, first.name)));
  game = new Game($('#view'), { touch, onAction: (a) => actions[a](), onPlace: (n) => { $('#place').textContent = n; flash($('#place'), 2600); } });
  if (import.meta.env.DEV) window.dbg = devTools(game);
  await work('여는 중', async () => { await openMap(first); if (c) await openCharacter(c); }); if (!c) say('VRM 파일을 화면에 끌어다 놓으면 그 캐릭터로 걸을 수 있어요.');
  document.body.dataset.ready = game.world ? 'yes' : 'no';
}
/** 개발용: 콘솔이나 자동 점검에서 화면을 원하는 자리로 옮긴다 */
const devTools = (g) => ({
  game: g, get player() { return g.player; }, get world() { return g.world; }, view: g.view, keys: g.input.keys, MAPS, CHARACTERS, pickMap, pickCharacter,
  frame: (dt = 1 / 60, n = 1) => { for (let i = 0; i < n; i++) g.frame(dt); }, time: (id) => g.sky.set(g.times.find((t) => t.id === id), true),
  go(x, z, yaw = 0, pitch = 0.14, dist = 4.4, y = 1e9) { g.player.pos.set(x, g.world.floorAt(x, z, y), z); g.player.yaw = yaw + Math.PI; g.player.grounded = true; g.view.reset(yaw, g.player.pos, dist); g.view.pitch = pitch; },
});
boot().catch((e) => { console.error(e); document.body.dataset.ready = 'no'; $('#start').textContent = '열 수 없어요'; $('#lead').textContent = '브라우저에서 WebGL2를 쓸 수 있는지 확인한 뒤 새로고침해 주세요.'; });
