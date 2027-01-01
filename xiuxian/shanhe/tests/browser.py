"""Browser acceptance through real controls. Pass --dist for the production build."""
from pathlib import Path
from surface import screenshots,surface
import sys

base=Path(__file__).resolve().parents[2]
out=screenshots()
out.mkdir(exist_ok=True,parents=True)
with surface(base/'dist'/'xiuxian' if '--dist' in sys.argv else base) as (browser,url):
    context=browser.new_context(viewport={'width':1440,'height':900},accept_downloads=True)
    page=context.new_page()
    errors=[]
    def watch(p):
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
        p.set_default_timeout(70000)
    watch(page)
    response=page.goto(url)
    assert response.ok and '山河篇' in page.title(), page.title()
    page.wait_for_selector('#dock')
    page.screenshot(path=out/'village-ui.png')
    assert '剑修' in page.locator('#player').inner_text()
    page.keyboard.press('b')
    panel=page.locator('#panel')
    assert '裂空剑气' in panel.inner_text()
    assert page.locator('[data-spell]').count()==12
    page.locator('[data-school="thunder"]').last.click()
    assert '掌心连雷' in panel.inner_text()
    page.keyboard.press('Escape')
    assert '雷修' in page.locator('#player').inner_text()
    page.keyboard.press('m')
    assert '听雷郡' in panel.inner_text()
    page.screenshot(path=out/'map-ui.png')
    page.locator('[data-go="gu"]').last.click()
    page.wait_for_selector('#route:not([hidden])')
    page.keyboard.press('t')
    assert page.locator('#auto').get_attribute('aria-pressed')=='true'
    page.keyboard.press('w')
    assert page.locator('#auto').get_attribute('aria-pressed')=='false'
    page.keyboard.press('i')
    assert '行囊' in panel.inner_text()
    page.keyboard.press('Escape')
    page.keyboard.press('Escape')
    panel.locator('[data-action=records]').click()
    page.locator('[data-write="1"]').click()
    with page.expect_download() as info:
        page.locator('[data-action=download]').click()
    info.value.save_as(out/'save.json')
    page.reload()
    page.wait_for_selector('#dock')
    assert '雷修' in page.locator('#player').inner_text()
    second=context.new_page()
    watch(second)
    second.goto(url)
    second.wait_for_selector('#blocked:not([hidden])')
    assert second.locator('#dock').is_hidden()
    page.close()
    second.locator('[data-action=retry]').click()
    second.wait_for_selector('#dock')
    assert '雷修' in second.locator('#player').inner_text()
    assert not errors,errors
    print('Browser input, dual builds, map, manual takeover, records and duplicate tabs passed')
