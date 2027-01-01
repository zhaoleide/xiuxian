"""Render samples directly from production map, camera, sprite and pose data."""
from pathlib import Path
import sys
from surface import surface,blank
samples=sys.argv[1:] or ['he:village','he:gu','he:southGate','he:parapet','he:stoneBridge','gu:spring','sha:post-sha','xue:post-xue','hai:post-hai','ze:post-ze']
out=Path('/workspace/scratch/shanhe')
out.mkdir(exist_ok=True,parents=True)
with surface() as (browser,url):
    page=browser.new_page(viewport={'width':1280,'height':720})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    blank(page,url)
    page.evaluate("""async()=>{
      document.body.innerHTML='<canvas id="game" width="1280" height="720"></canvas>'
      document.body.style='margin:0;background:black;overflow:hidden'
      const {createRenderer}=await import('./renderer.mjs')
      const {region,location}=await import('./world.mjs')
      const render=await createRenderer(document.getElementById('game'))
      window.scene=async arg=>{
        const [name,id]=arg.split(':'), map=region(name)
        const hero={...location(map,id),kind:'hero',dir:1.94,hp:100,maxHp:100}
        const g={map,hero,enemies:[],effects:[],hazards:[],npcs:[],p:{school:'sword',timers:{},config:{},chapter:{},relics:[]},time:1,region:map.region,mode:map.mode}
        render.draw(g)
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
        render.draw(g)
        const pixels=document.getElementById('game').getContext('2d').getImageData(0,0,1280,720).data
        let drawn=0
        for(let i=0;i<pixels.length;i+=128)if(pixels[i+3]>200&&pixels[i]+pixels[i+1]+pixels[i+2]>60)drawn++
        return drawn/(pixels.length/128)
      }
    }""")
    for sample in samples:
        ratio=page.evaluate('s=>scene(s)',sample)
        page.screenshot(path=out/(sample.replace(':','-')+'.png'))
        assert ratio>.67,(sample,ratio)
        if sample=='he:stoneBridge':
            # The bridge deck should cover the jade river on both sides of the hero.
            assert page.evaluate('''()=>{
              const p=document.getElementById('game').getContext('2d').getImageData(463,374,90,38).data
              let aqua=0
              for(let i=0;i<p.length;i+=4)if(p[i+1]-p[i]>34)aqua++
              return aqua<200
            }'''), 'The stone deck is missing'
        print(sample,round(ratio,4))
    assert not errors,errors
