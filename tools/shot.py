"""맵을 헤드리스 크롬으로 열어 여러 자리에서 찍는다.

python tools/shot.py <맵 id> <출력 폴더> "x,z,yaw,pitch,dist,시간대,y" ... [--port 5273] [--size 1280x720] [--people]
yaw/pitch 는 라디안. yaw 0 이면 북쪽(-z)을 본다. 뒤쪽 값은 생략할 수 있고, title 이라고 쓰면 첫 화면을 찍는다.
오류·프레임 시간·그리기 횟수도 함께 출력한다. 오류가 있으면 종료 코드 1.
"""
import argparse, os, sys, time
from browser import open_page

a = argparse.ArgumentParser(); a.add_argument('map'); a.add_argument('out'); a.add_argument('views', nargs='*'); a.add_argument('--port', type=int, default=5273); a.add_argument('--size', default='1280x720'); a.add_argument('--people', action='store_true')
o = a.parse_args([' ' + v if v[:1] == '-' and v[1:2].isdigit() else v for v in sys.argv[1:]]); os.makedirs(o.out, exist_ok=True); w, h = map(int, o.size.split('x')); errors = []
with open_page(w, h, errors) as page:
    t = time.time(); page.goto(f'http://localhost:{o.port}/?map={o.map}'); page.wait_for_selector('body[data-ready]', timeout=90000); print('ready', page.get_attribute('body', 'data-ready'), f'{time.time() - t:.1f}s', page.evaluate("(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; })()"))
    if 'title' in o.views: page.wait_for_timeout(500); page.screenshot(path=f'{o.out}/{o.map}-title.png')
    views = [v for v in o.views if v != 'title'] if page.get_attribute('body', 'data-ready') == 'yes' else []; views or errors or o.views == ['title'] or errors.append('맵이 열리지 않았어요')
    if views: page.evaluate("document.querySelector('#start').click()"); page.wait_for_timeout(300); page.evaluate('on => dbg.game.setPeople(on)', o.people)
    for i, v in enumerate(views):
        f = v.split(','); n = [float(q) if q else d for q, d in zip((f[:5] + [''] * 5)[:5], [0, 0, 0, 0.14, 4.4])]; tod = f[5] if len(f) > 5 else ''; y = float(f[6]) if len(f) > 6 and f[6] else 1e9
        page.evaluate("([x, z, yaw, pitch, dist, tod, y]) => { if (tod) dbg.time(tod); dbg.go(x, z, yaw, pitch, dist, y); dbg.frame(1 / 30, 30); }", [*n, tod, y]); page.wait_for_timeout(250)
        ms, calls, tris = page.evaluate("(() => { const g = dbg.game, gl = g.stage.renderer.getContext(), px = new Uint8Array(4), t = performance.now(); for (let i = 0; i < 20; i++) { g.frame(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } const r = g.stage.renderer.info.render; return [(performance.now() - t) / 20, r.calls, r.triangles]; })()")
        page.screenshot(path=f'{o.out}/{o.map}-{i}.png'); print(f'{o.map}-{i}.png {v}  {ms:.1f}ms  calls {calls}  tris {tris / 1e6:.2f}M')
print('errors:', len(errors)); [print(' ', e[:600]) for e in dict.fromkeys(errors)]; sys.exit(1 if errors else 0)
