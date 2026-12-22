"""모든 맵(또는 지정한 맵)을 차례로 열어 기본 동작을 점검한다.  python tools/check.py [맵 id ...] [--only walk|leak|vrm] [--port 5273]

출발점이 막히지 않았는지, WASD 이동, 맵 전환 뒤 GPU 자원이 새지 않는지, 캐릭터 끌어다 놓기를 확인한다.
--only 로 한 가지만 볼 수 있다.
"""
import argparse, sys
from browser import open_page
a = argparse.ArgumentParser(); a.add_argument('maps', nargs='*'); a.add_argument('--port', type=int, default=5273); a.add_argument('--only', choices=['walk', 'leak', 'vrm']); o = a.parse_args(); bad = []
def check(name, ok, info=''):
    print('PASS' if ok else 'FAIL', name, info); ok or bad.append(name)
errors = []
with open_page(960, 540, errors) as page:
    page.add_init_script("try { localStorage.removeItem('travel:people'); localStorage.removeItem('travel:first'); } catch {}") # 사람 설정은 기본값에서 시작한다
    page.goto(f'http://localhost:{o.port}/' + (f'?map={o.maps[0]}' if o.maps else '')); page.wait_for_selector('body[data-ready=yes]', timeout=60000)
    ids = o.maps or page.evaluate('dbg.MAPS.map(m => m.id)'); mem = lambda: page.evaluate('(() => { const m = dbg.game.stage.renderer.info.memory; return [m.geometries, m.textures]; })()')
    pick = lambda i: page.evaluate('id => { const m = dbg.MAPS.find(m => m.id === id); return dbg.game.world.def.id === id ? null : dbg.pickMap(m); }', i)
    for i in ids if o.only in (None, 'walk') else []:
        n = len(errors); pick(i); page.evaluate('dbg.game.live') or page.click('#start'); page.wait_for_timeout(150)
        # 화면 기준 네 방향으로 1초씩: 어느 쪽으로든 걸을 수 있어야 하고, W 는 카메라 앞쪽이어야 한다
        r = page.evaluate("""() => { const g = dbg.game, s = g.world.def.spawn, out = {}; for (const [k, a] of [['KeyW', 0], ['KeyD', -Math.PI / 2], ['KeyS', Math.PI], ['KeyA', Math.PI / 2]]) {
          g.player.setWorld(g.world, s); g.view.reset(s.yaw - Math.PI, g.player.pos); dbg.keys.add(k); dbg.frame(1 / 60, 60); dbg.keys.delete(k); const dx = g.player.pos.x - s.x, dz = g.player.pos.z - s.z, d = Math.hypot(dx, dz), w = s.yaw + a; out[k] = [d, d ? (dx * Math.sin(w) + dz * Math.cos(w)) / d : 0]; } return out; }""")
        check(f'{i}: WASD', all(d > 0.5 and c > 0.8 for d, c in r.values()), ' '.join(f'{k[-1]} {d:.2f}m' for k, (d, _) in r.items()))
        if page.evaluate('dbg.game.hasPeople'): off = page.evaluate('!dbg.game.world.folk.visible'); page.evaluate('(() => { const g = dbg.game; g.setPeople(true); dbg.frame(1 / 60, 90); g.setPeople(false); dbg.frame(1 / 60, 5); })()'); check(f'{i}: 사람은 기본으로 숨김', off)
        at = 'dbg.player.pos.toArray()'; page.wait_for_timeout(300); p0 = page.evaluate(at); page.keyboard.press('2'); page.keyboard.press('Escape'); page.wait_for_timeout(350); opened = page.is_visible('#dock') and not page.evaluate('dbg.game.input.live'); moved = max(abs(a - b) for a, b in zip(page.evaluate(at), p0)); same = moved < 0.2; page.keyboard.press('Escape'); page.wait_for_timeout(100)
        check(f'{i}: Esc 메뉴', opened and same and not page.is_visible('#dock') and page.evaluate('dbg.game.input.live'), f'열림 {opened}, 움직인 거리 {moved:.2f}m'); check(f'{i}: 오류 없음', len(errors) == n, ' | '.join(e[:200] for e in errors[n:]))
    other = page.evaluate('id => dbg.MAPS.find(m => m.id !== id)?.id', ids[0])
    if other and o.only in (None, 'leak'): # 같은 맵에 두 번 돌아왔을 때 자원 수가 같아야 한다
        pick(other); pick(ids[0]); m1 = mem(); pick(other); pick(ids[0]); m2 = mem(); check('맵 전환 뒤 자원', m2[0] <= m1[0] + 2 and m2[1] <= m1[1] + 2, f'{m1} -> {m2} (형상, 텍스처)')
    if o.only in (None, 'vrm') and page.evaluate('dbg.CHARACTERS.length'):
        t = page.evaluate("""async () => { const c = dbg.CHARACTERS[0], blob = await (await fetch(c.url)).blob(), dt = new DataTransfer(), h = dbg.player.vrm; dt.items.add(new File([blob], '끌어온 캐릭터.vrm')); dispatchEvent(new DragEvent('drop', { dataTransfer: dt, cancelable: true }));
          for (let i = 0; i < 200 && dbg.player.vrm === h; i++) await new Promise(r => setTimeout(r, 50)); const swapped = dbg.player.vrm !== h, old = dbg.player.vrm; await new Promise(r => setTimeout(r, 100));
          await dbg.pickCharacter({ ...c, id: 'big', name: 'big', config: { scale: 1.4 } }); const h1 = dbg.player.height, k = dbg.player.dim; dbg.frame(1 / 60, 30); const foot = dbg.player.vrm.humanoid.getRawBoneNode('leftFoot'), y = foot.getWorldPosition(dbg.player.pos.clone()).y - dbg.player.pos.y; await dbg.pickCharacter(c); const h0 = dbg.player.height;
          const v = dbg.player.vrm; await dbg.pickCharacter({ id: 'x', name: '없는 파일', url: 'data:,', config: {} }); return { swapped, ratio: h1 / h0, foot: y / k.ankle, kept: dbg.player.vrm === v, names: dbg.CHARACTERS.map(c => c.name) }; }""")
        check('VRM 끌어다 놓기', t['swapped'] and '끌어온 캐릭터' in t['names'], str(t['names'])); check('VRM 크기 설정', abs(t['ratio'] - 1.4) < 0.02 and 0.5 < t['foot'] < 1.3, f"키 x{t['ratio']:.2f}, 발목 높이 x{t['foot']:.2f}"); check('잘못된 VRM 은 무시', t['kept'])
print('실패:', bad or '없음'); sys.exit(1 if bad else 0)
