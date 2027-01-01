"""Full-scene interpolation, picking, reset and replay in a real Canvas renderer."""
from surface import blank,surface
with surface() as (browser,url):
    page=browser.new_page()
    blank(page,url)
    results=page.evaluate("""async()=>{
      const {createGame,step}=await import('./game.mjs')
      const {createRenderer}=await import('./renderer.mjs')
      const {loadCharacters,departures}=await import('./actors.mjs')
      const {rng}=await import('./world.mjs')
      const g=createGame(undefined,rng(17))
      const canvas=document.createElement('canvas')
      canvas.width=1120;canvas.height=680
      const render=await createRenderer(canvas)
      const h=g.hero
      render.draw(g)
      h.dir=0;g.input.dx=1
      for(let i=0;i<14;i++){step(g,1/30);render.draw(g)}
      const last=h.x
      step(g,1/30)
      function sample(t){
        const c=render.draw(g,t)
        const p=render.screen(h)
        return [c.cx,p.x,render.pick(p).x]
      }
      const start=sample(0),mid=sample(.5),end=sample(1)
      const pixels=()=>canvas.toDataURL()
      const frame=pixels()
      render.draw(g)
      const same=pixels()===frame
      g.epoch++;h.x+=5
      const jump=sample(.05)
      const frames=await loadCharacters()
      const fog=document.createElement('canvas')
      fog.width=1120;fog.height=680
      const brush=fog.getContext('2d',{willReadFrequently:true})
      const effect=Object.freeze({kind:'death',rig:'wolf',dir:.67,start:0,x:h.x,y:h.y})
      const opacity=[-.04,.02,.11,.25].map(time=>{
        brush.clearRect(0,0,1120,680)
        departures(brush,render.cam,frames,{time,hero:h,effects:[effect]})
        if(brush.globalAlpha!==1||!brush.getTransform().isIdentity)throw Error('departure draw state')
        return brush.getImageData(410,200,300,300).data.reduce((v,p,i)=>v+(i%4===3?p:0),0)
      })
      return {start,mid,end,last,jump,same,actual:h.x,opacity}
    }""")
    print(results)
    a,b,c=[results[k] for k in ('start','mid','end')]
    assert a[0]<b[0]<c[0]
    assert abs(a[2]-results['last'])<1e-6
    assert abs(b[2]-(a[2]+c[2])/2)<1e-6
    assert abs(c[2]-results['actual']+5)<1e-6
    assert abs(results['jump'][0]-results['actual'])<1e-6
    assert results['same']
    gone,first,last,expired=results['opacity']
    assert gone==expired==0 and first>last>1000
    page.close()

    # Exercise the real input path, clock and game loop. Give the browser
    # three simulation ticks at once, then several repaints per tick.
    page=browser.new_page()
    page.add_init_script("""window.__SHANHE_DEV__=true
        window.requestAnimationFrame=fn=>{window.nextFrame=fn;return 1}""")
    page.goto(url+'?check')
    page.wait_for_function('Boolean(window.shanhe && window.nextFrame)',polling=100,timeout=80000)
    page.keyboard.down('d')
    x0,samples=page.evaluate("""()=>{
        const {client,clock}=shanhe,{render,game}=client,h=game.hero
        clock.reset(0)
        return [h.x,[101,109,117,125,134,142,150,158].map(ms=>{
            window.nextFrame(ms)
            return [ms,h.x,render.pick(render.screen(h)).x,render.cam.cx]
        })]
    }""")
    page.keyboard.up('d')
    print('Keyboard and actual main loop',x0,samples)
    stride=(samples[0][1]-x0)/3
    assert stride>0
    for i,(ms,actual,shown,focus) in enumerate(samples):
        assert abs(actual-x0-int(ms*.03)*stride)<1e-6
        assert abs(shown-x0-(ms*.03-1)*stride)<1e-6
        if i:assert samples[i-1][3]<focus
