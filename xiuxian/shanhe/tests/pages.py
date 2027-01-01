"""Check the GitHub Pages project path, old bookmarks and a shared save."""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys

from surface import surface

site = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[3] / 'docs'
with TemporaryDirectory() as folder:
    (Path(folder) / 'xiuxian').symlink_to(site, target_is_directory=True)
    with surface(folder) as (browser, url):
        root = url.removesuffix('shanhe/') + 'xiuxian/'
        page = browser.new_page(viewport={'width': 1366, 'height': 768})
        page.set_default_timeout(60000)
        errors = []
        resources=[]
        page.on('response',lambda r:resources.append(r.url.split('?')[0]))
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
        assert page.goto(root).ok and '山河篇' in page.title(), page.title()
        page.wait_for_selector('#dock')
        assert page.url == root
        assert any(u.startswith(root+'assets/') and u.endswith('.glb') for u in resources), 'no live player rig'
        assert not any('/hero-' in u and u.endswith('.webp') for u in resources), 'fallback character art loaded'
        assert any('/assets/wolf.webp?v=' in u for u in page.evaluate(
            "performance.getEntriesByType('resource').map(r=>r.name)")), 'missing animation cache version'
        assert page.locator('link[rel="canonical"]').evaluate('link => link.href') == root
        assert '听雷渡' in page.locator('#zone').inner_text()
        page.keyboard.press('b')
        assert page.locator('[data-spell]').count() == 12
        page.locator('[data-school=thunder]').last.click()
        assert '掌心连雷' in page.locator('#panel').inner_text()
        page.keyboard.press('Escape')
        page.keyboard.press('m')
        assert page.locator('#paper .pin.exit').count() == 4
        page.locator('[data-go=gu]').last.click()
        page.wait_for_selector('#route:visible')
        page.keyboard.press('t')
        page.wait_for_selector('#auto[aria-pressed=true]')
        page.keyboard.press('w')
        page.wait_for_selector('#auto[aria-pressed=false]')
        page.wait_for_function("JSON.parse(localStorage.getItem('tingleidu.v3'))?.school === 'thunder'")
        for path in ('tingleidu/', 'tingleidu-v2/index.html', 'shanhe/'):
            page.goto(root + path + '?from=bookmark#play')
            page.wait_for_url(root + '?from=bookmark#play')
            page.wait_for_selector('#dock')
            assert '雷修' in page.locator('#player').inner_text(), path
        assert not errors, errors
        print('Pages OK: project root, both schools, four exits, auto hunt, three bookmarks and saved build')
