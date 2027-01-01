"""Floating combat text, crowd priority and contact silhouettes at real canvas sizes."""
from surface import blank, surface

with surface() as (browser, url):
    page = browser.new_page()
    blank(page, url)
    failures = page.evaluate("""async () => {
      const {createGame,startSecret}=await import('./game.mjs')
      const {enter}=await import('./travel.mjs')
      const {camera,project}=await import('./scenery.mjs')
      const {labels}=await import('./labels.mjs')
      const {inAir}=await import('./effects.mjs')
      const g=createGame()
      enter(g,'he','gu')
      startSecret(g,0)
      Object.assign(g.hero,{x:22,y:24})
      g.enemies=[]
      const w=1280,h=720,canvas=document.createElement('canvas')
      canvas.width=w;canvas.height=h
      const c=canvas.getContext('2d',{willReadFrequently:true}),cam=camera(g.map,g.hero,w,h)
      const failures=[],check=(ok,msg)=>{if(!ok)failures.push(msg)}
      const normal={kind:'hit',source:'s0',weight:1,dir:0,x:25,y:24,
        amount:178,start:0,duration:.6}
      const crit={...normal,amount:278,crit:true,weight:3,duration:.88}
      function paint(draw,hits,time=.08){
        g.time=time;g.effects=hits
        c.clearRect(0,0,w,h)
        draw(c,cam,g)
        check(c.globalAlpha===1&&c.getTransform().isIdentity,'leaked canvas state')
        return new Uint32Array(c.getImageData(0,0,w,h).data.buffer)
      }
      const base=paint(labels,[])
      function area(pixels,reference=base){
        let n=0
        for(let i=0;i<pixels.length;i++)if(pixels[i]!==reference[i])n++
        return n
      }
      const words=[],original=CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText=function(text,...args){
        words.push(String(text))
        return original.call(this,text,...args)
      }
      // First hit crits and 32 more enemies are hit on the same tick.
      // The high-priority number survives even in the capped label set.
      const pack=Array.from({length:32},(_,i)=>({...normal,
        x:12+i%8*2,y:19+Math.floor(i/8)*3,amount:i+1}))
      paint(labels,[crit,...pack])
      CanvasRenderingContext2D.prototype.fillText=original
      check(words.includes('暴击')&&words.includes('278'),'lost critical in a crowd')
      const ordinary=area(paint(labels,[normal]))
      const heavy=paint(labels,[crit])
      check(area(heavy)>ordinary*2.5,'small critical')
      check(area(heavy)>1.22*area(paint(labels,[crit],.29)),'no strike accent')
      check(area(heavy,paint(labels,[crit]))===0,'unstable label animation')
      check(!area(paint(labels,[crit],.9),paint(labels,[],.9)),'expired number')
      g.noNumbers=true
      check(!area(paint(labels,[crit,...pack])),'ignored hide option')
      g.noNumbers=false
      // Three targets near the north edge. There is not enough room for
      // even one full number above their heads, so use lateral space.
      const edge=[21,22,23].map((x,i)=>({...crit,x,y:13,amount:961+i}))
      const edgePixels=paint(labels,edge)
      check(area(edgePixels)>area(heavy)*2,'critical hits escaped through top edge')
      // Follow the same sprite through an overlapping second volley and the
      // expiry of its neighbour. Old numbers should not jump up or drop back.
      const positions=[],draw=c.drawImage
      c.drawImage=function(tile,x,y,w,h){
        if(w>80)positions.push([tile,x+w/2,y+h/2])
        return draw.call(this,tile,x,y,w,h)
      }
      const first={...crit,amount:792},second={...crit,amount:981,start:.26}
      for(const t of [.25,.27,.87,.89])paint(labels,[first,second],t)
      const track=([tile,x,y],other)=>other.some(([id,a,b])=>id===tile&&Math.hypot(x-a,y-b)<7)
      check(positions.length===6&&track(positions[0],positions.slice(1,3))&&
        track(positions[5],positions.slice(3,5)),'neighbour moved a live number')
      positions.length=0
      paint(labels,[{...crit,x:14.6,y:13},{...crit,x:31.4,y:13}])
      check(positions.length===2&&positions.every(([,x])=>x>405&&x<975),
        'critical hit under portrait or radar')
      c.drawImage=draw
      const hero=project(cam,g.hero)
      const hurt=paint(labels,[{kind:'hurt',x:g.hero.x,y:g.hero.y,
        amount:32,start:0,duration:.6}])
      let beside=0
      for(let y=hero.y-cam.u*2|0;y<hero.y;y++)for(let x=hero.x-120|0;x<hero.x+120;x++){
        if(Math.abs(x-hero.x)>35&&base[y*w+x]!==hurt[y*w+x])beside++
      }
      check(beside>100,'incoming damage mixed with attacks above hero')
      const sword=paint(inAir,[crit])
      check(area(sword,paint(inAir,[{...crit,dir:Math.PI}]))>120,'cut has no direction')
      check(area(sword,paint(inAir,[{...crit,source:'t0'}]))>200,'lost school on crit')
      check(area(sword,paint(inAir,[normal,crit]))===0,'double flash on stacked hit')
      check(area(paint(inAir,[normal]),paint(inAir,[{...normal,weight:2,source:'s11'}]))>150,
        'finisher looks the same as a light strike')
      check(area(paint(inAir,[crit],.43),paint(inAir,[],.43))===0,'overlong hit flare')
      return failures
    }""")
    assert not failures, failures
    print('Critical priority, spring, timing, reduced text and attack-specific impacts passed')
