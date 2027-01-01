"""Browser regression tests for failed pickup writes and safe checkpoints."""
from playwright.sync_api import sync_playwright

URL='http://127.0.0.1:3000/xiuxian/?test=1&manual=1'


def run(browser):
    page=browser.new_page(viewport={'width':800,'height':500})
    js=page.evaluate
    def ready():
        page.wait_for_function('window.__test?.ready')
    def saved():
        return js("JSON.parse(localStorage.getItem('tingleidu.v2'))")
    page.goto(URL)
    ready()
    js("localStorage.setItem('tingleidu.v2','broken')")
    page.reload()
    ready()
    assert js("localStorage.getItem('tingleidu.v2')")=='broken'
    assert js("localStorage.getItem('tingleidu.v2.corrupt')")=='broken'

    # Seed a cleared pool with an uncollected sword.
    js("window.__test.act('accept')")
    data=saved()
    data['chapter'].update(qi=True,rescued=True,thunder=True)
    sword=dict(id='sword-1',pierce=True,echo=False)
    data.update(checkpoint='forge',cleared=True,pendingSword=sword)
    js("d=>localStorage.setItem('tingleidu.v2',JSON.stringify(d))",data)
    page.reload()
    ready()
    js("__test.go('pool')")
    js("""() => {
        window.originalSetItem=Storage.prototype.setItem
        Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError')}
        __test.act('loot')
        __test.paint()
    }""")
    warning=page.locator('#save-warning')
    assert warning.is_visible() and '保存失败' in warning.inner_text()
    assert '古剑' in page.locator('#notice').inner_text()
    assert saved()['pendingSword']==sword
    js("__test.go('forge')")
    js("__test.act('hearth')")
    assert warning.is_visible() and '炉边小憩' in page.locator('#notice').inner_text()
    js("() => { Storage.prototype.setItem=window.originalSetItem }")
    js("__test.go('village')")
    assert not warning.is_visible()
    assert saved()['checkpoint']=='village' and saved()['inventory']==[sword]
    js("__test.act('smith');__test.act('rest')")
    page.reload()
    ready()
    assert js("__test.snapshot().zone")=='village'
    js("__test.act('smith');__test.act('again')")
    page.wait_for_function('!__test.snapshot().loading')
    assert saved()['round']==2 and saved()['checkpoint']=='village'
    js("__test.go('forge')")
    js("__test.go('pool')")
    assert saved()['checkpoint']=='forge'
    page.close()
    print('PASS failed pickup, save recovery, village rest, rematch and forge checkpoint')


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader'])
        run(browser)
        browser.close()
