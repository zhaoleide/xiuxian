"""Run full fixed-step gameplay inside Chromium. The test clock controls time,
never player health, equipment, enemy positions or damage."""
from playwright.sync_api import sync_playwright

URL='http://127.0.0.1:3000/xiuxian/?test=1&manual=1'


def run(browser):
    page=browser.new_page(viewport={'width':1280,'height':720})
    page.set_default_timeout(60000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
    js=page.evaluate
    def ready():
        page.wait_for_function('window.__test?.ready')
    def state():
        return js('__test.snapshot()')
    def advance(n):
        js('n=>__test.advance(n)',n)
    def use(action):
        js('a=>__test.act(a)',action)
    def seek(key,zone=None):
        js('k=>{__test.seek(k);__test.advance(1100)}',key)
        page.wait_for_function('!__test.snapshot().loading')
        s=state()
        print(key,s['zone'],s['hero']['hp'],flush=True)
        if zone:
            assert s['zone']==zone,(key,s['zone'],s['hero'],s['path'])
    def fight(id):
        # Keep targeting the same enemy as a player holding the left button.
        js('__test.paint()')
        js("""id=>{
          const t=__test.snapshot().enemies.find(a=>a.id===id)
          if(!t)throw Error('Missing '+id+' in '+JSON.stringify(__test.snapshot().enemies))
          const [x,y]=__test.screen(t.pos,.65)
          document.querySelector('#scene').dispatchEvent(new PointerEvent('pointerdown',{clientX:x,clientY:y,button:0}))
        }""",id)
        js("""id=>{
          for(let i=0;i<430;i++){
            const s=__test.snapshot()
            if(s.paused||!s.enemies.some(e=>e.id===id))break
            if(s.hero.hp<=55&&s.potions)__test.act('skill3')
            __test.advance(6)
          }
          window.dispatchEvent(new PointerEvent('pointerup'))
        }""",id)
        s=state()
        assert s['hero']['hp']>0 and not any(a['id']==id for a in s['enemies']),(id,s['hero'],s['enemies'])
        print('fight',id,s['hero']['hp'],flush=True)
    page.goto(URL)
    ready()
    page.locator('#hint').click()
    advance(300)
    assert state()['paused']
    page.locator('button[data-act="accept"]').click()
    advance(600)
    page.wait_for_function('__test.snapshot().zone==="bridge"')
    fight('grey')
    fight('stripe')
    assert state()['chapter']['thunder']
    seek('fork','fork')
    fight('hunter')
    assert state()['handlerDead']
    seek('mill','mill')
    fight('mill1')
    fight('mill2')
    seek('chest')
    assert state()['chapter']['wind']
    seek('forge','forge')
    seek('ling')
    use('train')
    js('__test.paint()')
    p=js("__test.screen(__test.snapshot().enemies[0].pos,.7)")
    page.mouse.move(*p)
    page.mouse.down()
    advance(96)
    page.mouse.up()
    assert state()['marks'],state()['hero']
    page.mouse.click(*p,button='right')
    assert state()['chapter']['qi']
    advance(60)
    seek('ling')
    use('rest')
    seek('pool','pool')
    # Stand still after engaging to verify the death/retry path.
    page.keyboard.down('d')
    advance(110)
    page.keyboard.up('d')
    advance(1900)
    assert state()['hero']['hp']==0,state()['hero']
    use('revive')
    page.wait_for_function('__test.snapshot().zone==="forge"')
    assert state()['handlerDead']
    seek('pool','pool')
    fight('boss')
    assert state()['cleared'] and state()['pendingSword']
    item=state()['pendingSword']
    prior=state()['inventory']
    assert any(s['id']=='drop-1-hunter' for s in prior)
    page.reload()
    ready()
    assert state()['pendingSword']==item
    seek('village','village')
    seek('smith')
    use('close')
    assert state()['inventory']==prior+[item]
    use('bag')
    use('equip-'+str(len(prior)))
    use('tie-wind')
    use('close')
    assert state()['equipment']==dict(sword=item,tassel='wind')
    seek('smith')
    use('again')
    page.wait_for_function('!__test.snapshot().loading')
    assert state()['round']==2 and not state()['handlerDead'] and not state()['cleared']
    assert state()['inventory']==prior+[item]
    seek('forge','forge')
    seek('pool','pool')
    assert any(a['id']=='boss' for a in state()['enemies'])
    assert not errors,errors
    print('PASS chapter, retry, load, collect, equip, rematch',flush=True)
    # A separate new game can bypass both the initial conversation and combat.
    js("localStorage.clear()")
    page.reload()
    ready()
    seek('bridge','bridge')
    seek('fork','fork')
    seek('forge','forge')
    assert not state()['chapter']['accepted'] and not state()['chapter']['thunder']
    seek('ling')
    assert state()['chapter']['thunder']
    use('train')
    page.keyboard.down('j')
    advance(100)
    page.keyboard.up('j')
    assert state()['marks']
    use('skill2')
    assert state()['chapter']['qi']
    seek('village','village')
    assert not errors,errors
    print('PASS alternate path and learning recall without the wolf reward')
    page.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--enable-unsafe-swiftshader'])
        run(b)
        b.close()
