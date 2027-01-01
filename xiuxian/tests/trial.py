"""Verify storage migration, cultivation, Q and trial combat with a V1 clear."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = (sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:3000/xiuxian/')+'?test&manual'
legacy = dict(version=1,round=1,potions=3,hp=100,handlerDead=True,cleared=True,
    chapter=dict(accepted=True,rescued=True,qi=True,wind=True,thunder=True,returned=True),
    defeated=['hunter'],checkpoint='village',pendingSword=None,
    equipment=dict(tassel='thunder',sword=None),inventory=[dict(id='sword-1',pierce=True,echo=False)])

def run(browser):
    page=browser.new_page(viewport=dict(width=1280,height=720))
    page.set_default_timeout(75000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
    js=page.evaluate
    def ready():
        page.wait_for_function("window.__test?.ready && !__test.snapshot().loading")
    def click(act):
        page.locator('[data-act="'+act+'"]').click()
    def shot(name):
        if len(sys.argv)>2:
            js('__test.paint()')
            page.screenshot(path=str(Path(sys.argv[2])/(name+'.jpg')),quality=94)
    page.goto(URL)
    ready()
    js("d=>localStorage.setItem('tingleidu.v1',JSON.stringify(d))",legacy)
    page.reload()
    ready()
    page.keyboard.press('i')
    click('equip-0')
    click('close')
    assert js('__test.snapshot().hero.maxHp')==112
    page.keyboard.press('c')
    click('art2')
    click('close')
    assert js('__test.snapshot().hero.maxHp')==144
    assert js("JSON.parse(localStorage['tingleidu.v1'])")==legacy
    print('PASS legacy migration, equipment and art')
    click('pause')
    click('records')
    click('write1')
    with page.expect_download() as info:
        click('download')
    data=info.value.path().read_bytes()
    click('close')
    click('guide')
    js('__test.advance(400)')
    click('climb')
    ready()
    assert js('__test.snapshot().zone')=='arena'
    target=js("""() => {
      const w=__test.snapshot()
      return __test.screen(w.enemies[1].pos,0)
    }""")
    page.mouse.move(*target)
    page.keyboard.press('q')
    js('__test.advance(10)')
    assert js('__test.snapshot().qiCd')>0
    assert js('__test.snapshot().marks.length')==1
    shot('arena-q')
    # Hold on the closest living enemy, using healing and skills when ready.
    js("""() => {
        const canvas=document.querySelector('#scene')
        for(let i=0;i<1300;i++){
          const s=__test.snapshot()
          if(s.paused)break
          if(s.hero.hp<=s.hero.maxHp-45 && s.potions)__test.act('skill3')
          if(s.enemies.length){
            const dist=e=>Math.hypot(e.pos[0]-s.hero.pos[0],e.pos[2]-s.hero.pos[2])
            const e=[...s.enemies].sort((a,b)=>dist(a)-dist(b))[0]
            const [x,y]=__test.screen(e.pos,.7)
            canvas.dispatchEvent(new PointerEvent('pointerdown',{clientX:x,clientY:y,button:0}))
            if(!s.qiCd)__test.act('skill4')
            if(!s.recallCd&&s.marks.length)__test.act('skill2')
          }
          __test.advance(6)
        }
        window.dispatchEvent(new PointerEvent('pointerup'))
    }""")
    assert js('__test.snapshot().trial.done'),js('__test.snapshot().hero')
    assert js('__test.snapshot().inventory.length')==2
    click('home')
    ready()
    page.keyboard.press('c')
    click('ascend')
    shot('meditation')
    click('close')
    assert js('__test.snapshot().cultivation.rank')==1
    page.keyboard.press('i')
    shot('armory')
    click('close')
    page.reload()
    ready()
    assert js('__test.snapshot().cultivation.floors')==1
    assert js('__test.snapshot().cultivation.rank')==1
    print('PASS trial, victory, breakthrough and reload')
    click('pause')
    click('records')
    click('read1')
    click('restore')
    page.wait_for_function('window.__test?.snapshot().cultivation.rank===0')
    assert js('__test.snapshot().inventory.length')==1
    click('pause')
    click('records')
    with page.expect_file_chooser() as inp:
        click('upload')
    inp.value.set_files(dict(name="test.json",mimeType="application/json",buffer=data))
    click('restore')
    page.wait_for_load_state()
    ready()
    assert js("JSON.parse(localStorage['tingleidu.v1'])")==legacy
    assert js('__test.snapshot().hero.maxHp')==144
    assert not errors,errors
    print('PASS save slot, export, file import, original V1 unchanged')

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader'])
        run(browser)
        browser.close()
