"""Verify the single-file build with no network, JSON roundtrip and reload."""
import json,sys
from pathlib import Path
from tempfile import TemporaryDirectory
from surface import surface

base=Path(__file__).resolve().parents[2]
bundle=base/'dist'/'山河篇.html'
assert bundle.is_file(), 'Run npm run shanhe first'
with TemporaryDirectory() as tmp, surface() as (browser,_):
    context=browser.new_context(viewport={'width':1280,'height':720},accept_downloads=True,offline=True)
    page=context.new_page()
    page.set_default_timeout(85000)
    bad=[]
    page.on('console',lambda msg:bad.append(msg.text) if 'Using pose sheets' in msg.text else None)
    page.on('pageerror',lambda e:bad.append(str(e)))
    source=bundle.as_uri()
    if '--file' not in sys.argv:
        # Inject only the main document, leaving the entire context offline.
        # This works on hosts whose browser disallows all file: navigation.
        source='https://shanhe.invalid/play.html'
        page.route(source,lambda r:r.fulfill(path=bundle,content_type='text/html; charset=utf-8'))
    page.on('request',lambda r:bad.append(r.url[:180]) if r.url!=source and r.url.startswith(('http:', 'https:', 'file:')) else None)
    page.goto(source)
    page.wait_for_selector('#dock')
    assert not page.evaluate('Boolean(window.shanhe)')
    page.locator('[data-choose=thunder]').click()
    page.locator('#tools [data-action=records]').click()
    with page.expect_download() as download:
        page.locator('[data-action=download]').click()
    file=Path(tmp)/'travel.json'
    download.value.save_as(file)
    data=json.loads(file.read_text())
    assert data['school']=='thunder' and data['version']==3
    file.write_text('not a save')
    page.locator('#file').set_input_files(file)
    panel=page.locator('#panel')
    panel.get_by_text('存档损坏',exact=False).wait_for()
    assert page.evaluate("JSON.parse(localStorage.getItem('tingleidu.v3')).school")=='thunder'
    data['school']='sword'
    file.write_text(json.dumps(data,ensure_ascii=False))
    page.locator('#file').set_input_files(file)
    panel.locator('[data-action=restore]').click()
    page.wait_for_selector('#overlay[hidden]',state='attached')
    assert '剑修' in page.locator('#player').inner_text()
    page.keyboard.press('t')
    page.wait_for_selector('[data-action=seekCamp]')
    page.reload()
    page.wait_for_selector('#dock')
    assert '剑修' in page.locator('#player').inner_text()
    assert page.locator('#auto').get_attribute('aria-pressed')=='false'
    assert not bad,bad
    print('Single HTML offline with zero requests to other files, invalid save rejected, import restored & auto off')
