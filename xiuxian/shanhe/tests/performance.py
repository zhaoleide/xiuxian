"""Compare real RAF cadence in town, walking and a seeded 32-enemy stress fight.
Enemies have extra HP in the stress scene to keep the load up during sampling.
"""
from surface import surface
import time,json
with surface() as (browser, url):
    page=browser.new_page(viewport={"width":1280,"height":720},device_scale_factor=1)
    page.add_init_script("window.__SHANHE_DEV__=true")
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    start=time.monotonic()
    page.goto(url+'?check')
    page.wait_for_selector('#dock',timeout=80000)
    print('Chromium',browser.version,'1280x720 startup',round(time.monotonic()-start,2),flush=True)
    page.evaluate("""async()=>{
      const {client:c}=window.shanhe,g=c.game
      const {startSecret,toggleAuto,manual}=await import('./game.mjs')
      const {location,rng}=await import('./world.mjs')
      const {spawn}=await import('./encounters.mjs')
      const {makeBuilds}=await import('./skills.mjs')
      window.prepare=(mode)=>{
        if(mode==='walk')manual(g,'walk',location(g.map,'gu'))
        if(mode==='dense'){
          const entrance=location(g.map,'gu')
          Object.assign(g.hero,{x:entrance.x,y:entrance.y})
          g.rng=rng(715)
          g.p.school='thunder';g.p.level=12;g.p.builds=makeBuilds(12)
          g.refresh()
          startSecret(g,2)
          Object.assign(g.hero,{x:24,y:24})
          g.enemies=[];g.secret.left=0
          for(let i=0;i<32;i++){
            const a=i*Math.PI/16,r=6+i%4
            const e=spawn(g,['wolf','bandit','archer','boar'][i%4],{x:24+r*Math.cos(a),y:24+r*Math.sin(a)},12)
            e.hp=e.maxHp*=15
          }
          toggleAuto(g)
          c.update()
        }
      }
      window.measure=async()=>{
        const now=()=>new Promise(resolve=>requestAnimationFrame(resolve))
        for(let i=0;i<12;i++)await now()
        const start=await now(),t=g.time,initial=g.enemies.length
        let prev=start
        const samples=[]
        do{
          const frame=await now()
          samples.push(frame-prev)
          prev=frame
        }while(samples.length<40||prev-start<3000)
        const sorted=samples.slice().sort((a,b)=>a-b)
        const round=x=>Math.round(x*10)/10
        return {fps:round(1000*samples.length/(prev-start)),medianMs:round(sorted[sorted.length>>1]),
          p90Ms:round(sorted[Math.floor(sorted.length*.9)]),start:initial,end:g.enemies.length,
          simulated:round(g.time-t),wall:round((prev-start)/1000)}
      }
    }""")
    for mode in ('town','walk','dense'):
        page.evaluate('mode=>prepare(mode)',mode)
        values=page.evaluate('measure()')
        print(mode,json.dumps(values),flush=True)
        assert values['simulated']>0
        if mode=='dense':assert values['start']==32
    print(page.evaluate("""()=>{
      const gl=document.createElement('canvas').getContext('webgl')
      const ext=gl?.getExtension('WEBGL_debug_renderer_info')
      return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unavailable'
    }"""),flush=True)
    assert not errors,errors
