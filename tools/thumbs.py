"""맵 사진(src/maps/<id>/thumb.webp)을 찍는다. 메뉴와 여는 화면에 쓰인다.  python tools/thumbs.py [맵 id ...] [--port 5273] [--wait 1.5]

첫 화면 카메라(def.title)의 자리에서 UI 와 캐릭터를 숨기고 찍는다. --wait 는 불꽃놀이처럼 때를 맞춰야 할 때 늘린다.
"""
import argparse, io, os
from PIL import Image
from browser import open_page
a = argparse.ArgumentParser(); a.add_argument('maps', nargs='*'); a.add_argument('--port', type=int, default=5273); a.add_argument('--wait', type=float, default=1.5); o = a.parse_args(); errors = []; shots = {}
with open_page(960, 540, errors) as page:
    page.add_init_script("try { localStorage.removeItem('travel:people'); localStorage.removeItem('travel:first'); } catch {}") # 사람 설정은 기본값에서 시작한다
    page.goto(f'http://localhost:{o.port}/' + (f'?map={o.maps[0]}' if o.maps else '')); page.wait_for_selector('body[data-ready=yes]', timeout=90000); page.add_style_tag(content='body > :not(canvas) { display: none !important }')
    for i in o.maps or page.evaluate('dbg.MAPS.map(m => m.id)'):
        page.evaluate('async id => { if (dbg.game.world.def.id !== id) await dbg.pickMap(dbg.MAPS.find(m => m.id === id)); dbg.player.root.visible = false; }', i); page.wait_for_timeout(int(o.wait * 1000))
        shots[i] = page.screenshot()
for i, png in shots.items(): # 다 찍은 뒤 저장한다. 도중에 파일이 바뀌면 개발 서버가 페이지를 새로 고친다
    out = f'src/maps/{i}/thumb.webp'; Image.open(io.BytesIO(png)).convert('RGB').save(out, quality=80, method=6); print(out, f'{os.path.getsize(out) / 1024:.0f}KB')
print('errors:', errors)
