"""Compare the live bits of actual props, independent of particle drift and the player sprite."""
from surface import blank,surface
with surface() as (browser,url):
    page=browser.new_page()
    blank(page,url)
    result=page.evaluate("""async()=>{
      const {drawObject}=await import('./renderer.mjs')
      if(!drawObject)return {available:false}
      const {loadArt}=await import('./atlas.mjs')
      const art=await loadArt()
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=600
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      const far={x:-200,y:-200},close={x:300,y:454}
      const read=(type,w,t,hero=far)=>{
        ctx.clearRect(0,0,600,600)
        drawObject(ctx,{p:{type,w,x:12,y:8},x:300,y:500,depth:8},{u:50},art,hero,t)
        if(ctx.globalAlpha!==1||!ctx.getTransform().isIdentity)throw Error('leaked drawing state')
        return ctx.getImageData(0,0,600,600).data
      }
      const diff=(a,b,filter=()=>true)=>{
        let pixels=0
        for(let i=0;i<a.length;i+=4){
          if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])+Math.abs(a[i+3]-b[i+3])>10&&
            filter(i/4%600,Math.floor(i/2400)))pixels++
        }
        return pixels
      }
      const results={available:true}
      for(const [type,w] of [['willow',6],['blossom',6],['post',1.5],['smithy',7],['fire',2.2],['reeds',1.8],['boat',6]]){
        const a=read(type,w,0),b=read(type,w,.62)
        results[type]=diff(a,b)
        if(diff(b,read(type,w,.62)))throw Error('idle frame drift '+type)
      }
      const x=read('willow',6,.22),y=read('willow',6,.22,close)
      results.near=diff(x,y,(i,j)=>Math.hypot(i-300,j-404)<55)
      results.outer=diff(x,y,(i,j)=>Math.hypot(i-300,j-404)>157)
      results.bend=diff(read('reeds',1.8,.3),read('reeds',1.8,.3,{x:311,y:496}))
      results.cross=diff(read('reeds',1.8,.3,{x:300.04,y:496}),read('reeds',1.8,.3,{x:299.96,y:496}))
      const ellipse=ctx.ellipse
      results.offscreen=0
      ctx.ellipse=function(...args){results.offscreen++;ellipse.apply(this,args)}
      const willow={type:'willow',w:6,x:13,y:42}
      for(const [x,y] of [[-284,500],[300,1050],[885,300]]){
        drawObject(ctx,{p:willow,x,y,depth:42},{w:600,h:600,u:50},art,far,.4)
      }
      ctx.ellipse=ellipse
      // At the practice post, keep the space between sword hand and target
      // free of foreground lamps and leaves. Name and damage share a column.
      const {createGame,interact}=await import('./game.mjs')
      const {rng,location}=await import('./world.mjs')
      const {camera,project,trees}=await import('./scenery.mjs')
      const {labels}=await import('./labels.mjs')
      const g=createGame(undefined,rng(1880)),post=location(g.map,'practice')
      Object.assign(g.hero,{x:post.x-1.65,y:post.y})
      interact(g,'practice')
      if(!g.practice)throw Error('practice did not start')
      canvas.width=1280;canvas.height=720
      results.blocked=results.overlap=0
      results.hits=[]
      for(const zoom of [.65,1,1.5]){
        const cam=camera(g.map,g.hero,1280,720,zoom),u=cam.u
        const hero=project(cam,g.hero),q=project(cam,g.practice)
        ctx.clearRect(0,0,1280,720)
        for(const p of g.map.props){
          if(p.y<=post.y||p.y>post.y+14||Math.abs(p.x-post.x)>8||
              p.type!=='post'&&!trees.has(p.type))continue
          drawObject(ctx,{p,...project(cam,p)},cam,art,hero,.45)
        }
        const corridor=ctx.getImageData(hero.x+.35*u,q.y-1.32*u,1.62*u,1.04*u)
        results.blocked+=corridor.data.filter((v,i)=>i%4===3&&v>153).length
        const top=Math.round(q.y-u*2.54)
        function sample(hide){
          ctx.clearRect(0,0,1280,720)
          g.noNumbers=hide
          labels(ctx,cam,g,false)
          return [ctx.getImageData(q.x-32,top-23,64,22).data,
            ctx.getImageData(q.x-46,top-116,92,133).data]
        }
        const ref=sample(true)
        if(!ref[0].some(v=>v))throw Error('missing post name')
        let hits=0
        for(const age of [0,.12,.24,.36,.48]){
          g.effects=[{kind:'hit',amount:37,x:post.x,y:post.y,start:g.time-age,duration:.6,crit:true}]
          const paint=sample(false)
          results.overlap+=diff(ref[0],paint[0])
          hits+=diff(ref[1],paint[1])
        }
        results.hits.push(hits)
      }
      return results
    }""")
    print(result)
    assert result['available']
    for name in ('willow','blossom','post','smithy','fire','reeds','boat','bend'):
        assert result[name]>12, name
    assert result['near']>140,'foliage obscures the player'
    assert result['outer']<5,'whole tree vanished instead of opening the area around the player'
    assert result['cross']<result['bend']*.1,'stems flipped when passing through the centre'
    assert not result['offscreen'],'off-screen trees still painted their leaves'
    assert result['blocked']==0,'a foreground prop hides the hand or the practice target'
    assert result['overlap']==0 and min(result['hits'])>200,'damage overlaid or missing above the post'
