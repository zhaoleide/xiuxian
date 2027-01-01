"""Play the UI, accelerating walking and waves with the normal fixed-step engine.
Border fixtures start at a gate to test full asset swaps without retries.
"""
from surface import surface,screenshots

out=screenshots()
with surface() as (browser,url):
    page=browser.new_page(viewport={'width':1280,'height':720})
    page.set_default_timeout(65000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
    page.add_init_script("window.__SHANHE_DEV__=true")
    page.goto(url+'?check')
    page.wait_for_selector('#dock:visible')
    page.evaluate("""async()=>{
      const {client:c,clock}=window.shanhe
      const {step}=await import('./game.mjs')
      const {location,rng}=await import('./world.mjs')
      const g=c.game
      Object.assign(window,{g,c})
      g.rng=rng(810)
      // Draw a frame after accelerating the fixed-step loop with no RAF debt.
      window.redraw=()=>{
        c.render.draw(g);c.update();clock.reset(performance.now())
      }
      window.run=seconds=>{
        step(g,seconds)
        redraw()
      }
      window.at=id=>{
        const p=location(g.map,id)
        Object.assign(g.hero,{x:p.x,y:p.y})
        g.walk=g.target=null
        run(.3)
      }
      window.shot=()=>{
        for(let i=0;i<9000;i++){
          step(g,1/30)
          if(g.enemies.length>=6&&g.effects.some(f=>['arc','chain','bolt','lightning'].includes(f.kind)&&
              g.time-f.start>0&&g.time-f.start<.09))break
        }
        g.paused=true
        redraw()
        return {round:g.secret.round,wave:g.secret.wave,enemies:g.enemies.length,skills:g.effects.map(e=>e.kind)}
      }
    }""")
    def button(q):
        return page.locator('#panel '+q)
    def click(action):
        button('[data-action='+action+']').click()
    def press(key):
        page.keyboard.press(key)
    def snap(name):
        page.screenshot(path=out/(name+'.png'))
    def ready(zone):
        page.wait_for_function("id=>g.map.id===id&&!c.loading&&c.render.biome===g.region",arg=zone)
    def at(poi):
        page.evaluate('(id)=>at(id)',poi)
    def run(sec):
        page.evaluate('s=>run(s)',sec)
    def check_errors():
        assert not errors,errors
    run(4)
    snap('dock')
    assert '陆铁匠' in page.locator('#talk').inner_text()
    press('f')
    assert '铁匠' in page.locator('#panel').inner_text()
    press('Escape')
    press('b')
    snap('sword-book')
    button('[data-spell=s2]').drag_to(button('[data-slot="0"]'))
    assert page.evaluate("g.p.builds.sword.slots[0]==='s2'")
    click('policy')
    button('[data-order="0"]').click()
    button('[data-order="1"]').click()
    assert page.evaluate('g.p.builds.sword.priority[0]===1')
    click('book')
    button('[data-school=thunder]').click()
    snap('thunder-book')
    assert page.evaluate('g.p.builds.thunder.priority[0]===0')
    button('[data-school=sword]').click()
    assert page.evaluate("g.p.builds.sword.slots[0]==='s2'&&g.p.builds.sword.priority[0]===1")
    button('[data-school=thunder]').click()
    press('Escape')
    press('t')
    page.locator('[data-action=seekCamp]').click()
    assert page.evaluate('g.walk.hunt')
    press('t')
    assert page.evaluate('!g.walk&&!g.auto.active')
    press('m')
    snap('atlas')
    assert page.locator('#paper .pin.exit').count()==4
    button('[data-filter=secret]').click()
    button('button.pin[data-go=gu]').click()
    run(54)
    assert '聚灵谷' in page.locator('#talk').inner_text()
    press('f')
    assert button('[data-difficulty]').count()==3
    button('[data-difficulty="2"]').click()
    button('[data-difficulty="0"]').click()
    snap('portal')
    click('secret')
    ready('gu')
    press('t')
    press('b')
    press('Escape')
    assert page.evaluate("g.paused&&g.auto.active")
    click('resume')
    run(8)
    assert page.evaluate('g.auto.kills>0')
    print('combat',page.evaluate('shot()'),flush=True)
    snap('thunder-fight')
    page.evaluate('g.paused=false')
    page.locator('#autoReport [data-action=stopRound]').click()
    run(245)
    assert page.evaluate("!g.auto.active&&g.secret.resting&&g.secret.completed===10")
    print('rest',page.evaluate('[g.auto.kills,g.auto.xp,g.p.inventory.length]'),flush=True)
    press('i')
    snap('bag')
    press('Escape')
    page.locator('#shortcut').click()
    click('leaveNow')
    ready('he')
    assert page.evaluate("!g.auto.active&&!g.secret")
    check_errors()
    for gate,zone,secret in [('north','xue','ta'),('west','sha','ku'),('south','ze','chao'),('east','hai','yan')]:
        at(gate)
        press('f')
        click('cross')
        ready(zone)
        press('m')
        for kind in ['secret','boss','exit']:
            assert page.locator('#paper .pin.'+kind).is_visible(),(zone,kind)
        press('Escape')
        at(secret)
        press('f')
        click('secret')
        ready(secret)
        run(.5)
        snap(zone+'-secret')
        page.locator('#shortcut').click()
        click('leaveNow')
        ready(zone)
        at('back-'+zone)
        press('f')
        click('cross')
        ready('he')
        check_errors()
        print('Round trip',zone,secret,flush=True)
    for place in ['southGate','parapet','stoneBridge','city']:
        at(place)
        snap('town-'+place)
    press('t')
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    assert page.evaluate('!g.paused&&g.auto.active')
    # Simulate the RAF gap of a suspended page. No offline credit is issued.
    assert page.evaluate("""()=>{
      const before=g.time
      document.dispatchEvent(new Event('freeze'))
      const ticks=shanhe.clock.advance(performance.now()+3600000,true)
      document.dispatchEvent(new Event('resume'))
      return g.time===before&&ticks===0&&g.auto.active
    }""")
    press('t')
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    assert page.evaluate('g.paused')
    click('resume')
    check_errors()
    print('Skills and order, takeover, ten waves, gates, five secrets, blur & freeze OK')
