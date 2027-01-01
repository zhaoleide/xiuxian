"""Water moves at the bridge, stays below the walkway, and pauses with the world."""
from surface import surface,blank
with surface() as (browser,url):
    page=browser.new_page()
    blank(page,url)
    stats=page.evaluate("""async()=>{
      const {waterSurface}=await import('./weather.mjs')
      const {region}=await import('./world.mjs')
      const {camera}=await import('./scenery.mjs')
      const m=region('he'),c=camera(m,{x:215,y:436},1120,680)
      const canvas=document.createElement('canvas')
      canvas.width=c.w;canvas.height=c.h
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      const draw=time=>{
        ctx.clearRect(0,0,c.w,c.h)
        if(waterSurface)waterSurface(ctx,c,{time})
        if(ctx.globalAlpha!==1||!ctx.getTransform().isIdentity)throw Error('surface state leaked')
        return new Uint32Array(ctx.getImageData(0,0,c.w,c.h).data.buffer)
      }
      const a=draw(1),b=draw(1.3),d=draw(1.3)
      let spill=0,change=0
      for(let i=0;i<b.length;i++){
        if(b[i]!==d[i])throw Error('surface changed while paused')
        if(a[i]!==b[i])change++
        if(b[i]&&Math.abs(i%c.w-c.w*.5)<c.u*6&&Math.abs(Math.floor(i/c.w)-c.h*.53)<c.u*2.2)spill++
      }
      return {spill,change}
    }""")
    print(stats)
    assert stats['spill']==0,'white water glints on top of bridge deck'
    assert stats['change']>400,'water stopped moving under the bridge'

    lit=page.evaluate("""async()=>{
      const {loadArt}=await import('./atlas.mjs')
      const {region}=await import('./world.mjs')
      const {parapets}=await import('./fort.mjs')
      const {camera,project}=await import('./scenery.mjs')
      const m=region('he'),c=camera(m,{x:215,y:436},1120,680)
      const canvas=document.createElement('canvas')
      canvas.width=c.w;canvas.height=c.h
      const ctx=canvas.getContext('2d')
      parapets(ctx,c,await loadArt())
      const p=project(c,{x:215,y:432.1})
      // The upper half of a stone lamp should rise above the balustrade.
      const px=ctx.getImageData(p.x-.51*c.u,p.y-1.78*c.u,c.u,.83*c.u).data
      let light=0
      for(let i=0;i<px.length;i+=4)if(px[i]>210&&px[i+1]>105&&px[i+2]+68<px[i])light++
      return light
    }""")
    print('Stone bridge lantern',lit)
    assert lit>18,'missing visible lantern at the crown of the bridge'
