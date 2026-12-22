"""맵 선택 화면에 도는 미리보기 영상(src/maps/<id>/preview.av1.mp4, 못 트는 기기용 preview.h264.mp4)을 만든다.  python tools/previews.py [맵 id ...] [--port 5273]

첫 화면 카메라로 시작해 SHOTS 의 자리들을 잇는다. 실시간 녹화가 아니라 한 장씩 그리므로 PC 가 바빠도 끊기지 않는다.
SHOTS: (x, z, yaw, pitch, 시간대, y, 주소에 붙일 값). yaw 0 이면 북쪽(-z)을 보며, 그 방향으로 천천히 나아간다. 적지 않은 맵은 첫 화면만 찍는다.
"""
import argparse, base64, os, subprocess, tempfile
from browser import open_page
W, H, FPS, SEC = 640, 360, 24, 2.6
SHOTS = {
    'nungol': [(6, 18.5, -0.3, 0.02, 'night', None)], 'byeolbit': [(-12, 24.5, 0.6, 0, 'night', None), (-1, 8, 3.14, 0, 'dawn', None)],
    'gangnam': [(262, 20, 0.6, -0.12, 'dusk', None), (-215, -52, 0.3, 0, 'night', None)],
    'hanabi': [(0, 46, 0, -0.06, 'night', None), (27, 17, 3.14, -0.02, 'night', None)],
    'haison': [(0, -8.5, 0, -0.1, 'dusk', None), (0, -77, 0, -0.08, 'night', None)], 'canada': [(-29.5, 32, -1.57, 0.03, 'morning', None), (-30, 31, 0.75, -0.16, 'night', None)],
    'shinjuku': [(-112, 4, -0.9, -0.05, 'rush', 0), (2, 3.2, -1.57, 0, 'rush', -12)],
    'gyeongbu': [(0.2, 38, 3.14, 0.02, 'day', None), (0, 10, 0, 0.03, 'day', None)],
    'taecho': [(4, -30, 0, 0.02, 'dusk', None), (8, -72, -0.9, 0, 'dusk', None), (-6.5, -22, -0.4, 0.02, 'night', None)],
    'mill': [(-40, -18, 1.57, 0, 'dusk', None), (-60, 36.5, 1.57, 0.02, 'fog', None), (40.4, 7.2, 1.57, 0.03, 'night', None)],
    'skyisle': [(-17.3, 65.2, -0.21, 0.02, 'day', None), (-16.5, 32, -1.9, 0, 'dusk', None), (55, -44, 0, 0.02, 'night', None)],
}
JS = """async ([shot, n, fps]) => {
  const g = dbg.game, c = document.querySelector('#view'), out = []; g.stage.renderer.setAnimationLoop(null); g.setPeople(false); dbg.player.root.visible = false;
  if (shot) { const [x, z, yaw, pitch, tod, y] = shot, Y = g.world.floorAt(x, z, y ?? 1e9) + 1.45; if (tod) dbg.time(tod); dbg.player.pos.set(x, Y - 1.45, z); g.world.def.spawn = { ...g.world.def.spawn, x, z };
    let t = 0; g.view.title = () => { const s = 0.55 * t; g.camera.position.set(x - Math.sin(yaw) * s, Y - Math.sin(pitch) * s, z - Math.cos(yaw) * s); g.camera.lookAt(g.camera.position.x - Math.sin(yaw), g.camera.position.y - Math.sin(pitch), g.camera.position.z - Math.cos(yaw)); t += 1 / fps; }; for (let i = 0; i < 45; i++) g.frame(1 / 30); t = 0; }
  else for (let i = 0; i < 90; i++) g.frame(1 / 30);
  for (let i = 0; i < n; i++) { g.frame(1 / fps); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.95)), a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let k = 0; k < a.length; k += 32768) s += String.fromCharCode(...a.subarray(k, k + 32768)); out.push(btoa(s)); } return out; }"""
a = argparse.ArgumentParser(); a.add_argument('maps', nargs='*'); a.add_argument('--port', type=int, default=5273); o = a.parse_args(); errors = []; done = []
with tempfile.TemporaryDirectory() as tmp:
    with open_page(W, H, errors) as page:
        page.add_init_script("try { localStorage.removeItem('travel:people'); localStorage.removeItem('travel:first'); } catch {}")
        for m in o.maps or SHOTS:
            d = os.path.join(tmp, m); os.makedirs(d); k = 0; page.goto(f'http://localhost:{o.port}/?map={m}'); page.wait_for_selector('body[data-ready=yes]', timeout=90000)
            for shot in [None, *SHOTS.get(m, [])]:
                for f in page.evaluate(JS, [shot, int(FPS * SEC), FPS]): open(os.path.join(d, f'{k:04}.jpg'), 'wb').write(base64.b64decode(f)); k += 1
            done.append((m, d)); print(m, k, '장', flush=True)
    for m, d in done: # 다 찍은 뒤 저장한다. 도중에 파일이 바뀌면 개발 서버가 페이지를 새로 고친다
        # 색 범위를 표준(tv)으로 맞춘다. JPEG 의 넓은 범위를 그대로 넣으면 브라우저가 해독하지 못한다
        head = ['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(d, '%04d.jpg'), '-vf', 'scale=out_range=tv:out_color_matrix=bt709,format=yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-an']
        for k, codec in {'av1': ['-c:v', 'libsvtav1', '-crf', '38', '-preset', '4'], 'h264': ['-c:v', 'libx264', '-crf', '28', '-preset', 'veryslow']}.items():
            out = os.path.abspath(f'src/maps/{m}/preview.{k}.mp4'); subprocess.run([*head, *codec, out], check=True, stderr=subprocess.DEVNULL); print(m, k, f'{os.path.getsize(out) / 1024:.0f}KB', flush=True)
print('errors:', errors)
