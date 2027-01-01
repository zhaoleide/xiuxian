"""Desktop input and projection smoke checks, using the local static server."""
from playwright.sync_api import sync_playwright
import math

URL = 'http://127.0.0.1:3000/xiuxian/?test=1'


def open_game(browser, size):
    page = browser.new_page(viewport=dict(width=size[0], height=size[1]))
    page.set_default_timeout(45000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.goto(URL)
    page.wait_for_function("window.__test?.ready")
    return page, errors


def test_bridge_pointer(browser, size):
    page, errors = open_game(browser, size)
    page.evaluate("__test.go('bridge')")
    dest = page.evaluate("__test.target()")
    page.mouse.click(*page.evaluate("p=>__test.screen(p)", dest))
    page.wait_for_function("p=>Math.hypot(__test.snapshot().hero.pos[0]-p[0],__test.snapshot().hero.pos[2]-p[2])<0.15", arg=dest)
    start = page.evaluate("__test.snapshot().hero.pos")
    page.mouse.click(*page.evaluate("__test.water()"))
    page.wait_for_timeout(300)
    assert math.dist(start, page.evaluate("__test.snapshot().hero.pos")) < .15
    page.mouse.click(*page.evaluate("__test.screen(__test.spawn())"))
    page.keyboard.down('d')
    page.wait_for_function("!__test.snapshot().path.length")
    page.keyboard.up('d')
    assert not errors, errors
    print('PASS bridge pointer', size)
    page.close()


def test_blur(browser):
    page, errors = open_game(browser,(1280,720))
    page.keyboard.down('j')
    page.wait_for_function("__test.snapshot().hero.action==='Slash1'")
    paused = page.evaluate("""() => {
        window.dispatchEvent(new Event('blur'))
        const {timeMs, strikeId} = __test.snapshot()
        return {timeMs, strikeId}
    }""")
    assert page.evaluate("__test.snapshot().paused")
    page.keyboard.up('j')
    page.locator('[data-act="close"]').click()
    page.wait_for_function("t=>__test.snapshot().timeMs > t+1200", arg=paused["timeMs"])
    resumed=page.evaluate("__test.snapshot()")
    assert not resumed['hero']['action'] and resumed['strikeId']==paused['strikeId'], (paused, resumed['hero'])
    assert not errors, errors
    print('PASS blur clears held attack')
    page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--enable-unsafe-swiftshader'])
        for size in [(1280, 720), (1440, 900)]:
            test_bridge_pointer(browser, size)
        test_blur(browser)
        browser.close()
