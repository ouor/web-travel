"""점검용 헤드리스 크롬. PC 전체에서 한 번에 하나만 뜨고(메모리 보호) 셰이더 캐시를 재사용한다."""
import contextlib, msvcrt, os, tempfile, time
from playwright.sync_api import sync_playwright

@contextlib.contextmanager
def open_page(width, height, errors):
    root = tempfile.gettempdir(); lock = open(os.path.join(root, 'travel-browser.lock'), 'a+'); told = False
    while True:
        try: lock.seek(0); msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1); break
        except OSError:
            if not told: print('다른 점검이 끝나기를 기다리는 중', flush=True); told = True
            time.sleep(0.5)
    try:
        with sync_playwright() as p:
            args = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio']; o = dict(headless=True, args=args, viewport={'width': width, 'height': height}); prof = os.path.join(root, 'travel-browser-profile')
            try: c = p.chromium.launch_persistent_context(prof, channel='chrome', **o)
            except Exception: c = p.chromium.launch_persistent_context(prof + '-chromium', **o)
            page = c.new_page(); page.on('pageerror', lambda e: errors.append(str(e))); page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'favicon' not in m.text else None)
            try: yield page
            finally: c.close()
    finally: lock.close()
