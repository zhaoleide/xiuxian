"""Read the actual painted silhouettes, with no HUD, enemies or spell layers."""
from surface import blank,surface,screenshots
import base64

with surface() as (browser,url):
    page=browser.new_page()
    requests=[]
    page.on('request',lambda r:requests.append(r.url.split('?')[0]))
    blank(page,url)
    data=page.evaluate("""async()=>{
        const {loadCharacters,actor}=await import('./actors.mjs')
        const images=await loadCharacters()
        const tile=document.createElement('canvas'),sheet=document.createElement('canvas')
        tile.width=tile.height=336
        sheet.width=8*230;sheet.height=7*230
        const ctx=tile.getContext('2d',{willReadFrequently:true}),out=sheet.getContext('2d')
        const g={time:0,p:{school:'sword'},effects:[],npcs:[],region:'he'}
        const cam={u:92}
        function paint(a,time=0,index=-1){
          g.time=time
          g.hero=a.kind==='hero'?a:null
          g.npcs=g.hero?[]:[a]
          ctx.clearRect(0,0,336,336)
          actor(ctx,cam,a,168,238,images,g)
          if(ctx.globalAlpha!==1||!ctx.getTransform().isIdentity)throw Error('canvas state leak')
          const pix=ctx.getImageData(0,0,336,336).data
          let n=0
          for(let j=3;j<pix.length;j+=4)if(pix[j]>30)n++
          if(index>=0){
            const x=index%8*230,y=Math.floor(index/8)*230
            out.fillStyle=index%2?'#81776a':'#575350';out.fillRect(x,y,230,230)
            out.drawImage(tile,x,y,230,230)
          }
          return {n,pix}
        }
        const diff=(a,b)=>a.pix.reduce((n,v,i)=>n+(Math.abs(b.pix[i]-v)>15?1:0),0)
        const hero={kind:'hero',dir:0}
        const a=paint(hero),again=paint(hero),turn=paint({...hero,dir:.17})
        const min=[],max=[]
        let area=0,visible=0
        for(let y=0;y<7;y++)for(let i=0;i<8;i++){
          const t=i/8,p={...hero}
          if(!y)p.dir=t*Math.PI*2
          else if(y===1)Object.assign(p,{moving:true,motion:{distance:t*2.32,run:1,speed:3.46,sway:1}})
          else if(y===6)Object.assign(p,{kind:['trader','guard','ling','smith'][i%4],dir:i<4?1.9:.42})
          else Object.assign(p,{action:['Slash1','Slash2','Cast','Cast'][y-2],
            actionId:['basic','basic','s11','t10'][y-2],dir:.39,actionStart:0,actionEnd:y<4?.4:.6})
          g.p.school=y===5?'thunder':'sword'
          const {n}=paint(p,t*(p.actionEnd||1),y*8+i)
          const f=images.figure(p,g,cam.u)
          if(f.sx<0||f.sy<0||f.sx+f.sw>f.tile.width||f.sy+f.sh>f.tile.height)
            throw Error('cropped pose extends beyond its canvas')
          area+=f.tile.width*f.tile.height
          visible+=f.sw*f.sh
          if(n<900)min.push([y,i,n])
          if(n>24000)max.push([y,i,n])
        }
        // Compare the two dyed panels on the chest and front of the robe.
        const front=()=>paint({kind:'hero',dir:Math.PI/2},.31).pix
        g.p.school='sword'
        const teal=front()
        g.p.school='thunder'
        const blue=front()
        let dyed=0
        for(let y=112;y<205;y++)for(let x=146;x<190;x++){
          const i=(y*336+x)*4
          if(teal[i+1]-blue[i+1]>8&&blue[i+2]-teal[i+2]>9)dyed++
        }
        g.p.school='sword'
        const breaths=diff(a,paint(hero,.085))
        const run=motion=>paint({...hero,moving:true,motion:{distance:motion,run:1,speed:2}},1)
        // A crowd gives the actor an outline. The sword already has a glow
        // of its own, so the outline must not be drawn on each arc segment.
        const {bladeLight}=await import('./blade-path.mjs')
        const {bodyPose}=await import('./choreography.mjs')
        const cut={...hero,action:'Slash1',actionId:'basic',actionStart:0,actionEnd:.4}
        const outline=blur=>{
          ctx.clearRect(0,0,336,336)
          ctx.shadowColor='#7effe7';ctx.shadowBlur=blur
          bladeLight(ctx,168,238,cam.u,cut,{...g,time:.17},bodyPose(cut,.17))
          if(ctx.shadowBlur!==blur)throw Error('outline lost')
          ctx.shadowBlur=0
          return {pix:ctx.getImageData(0,0,336,336).data}
        }
        const arc=outline(0)
        if(!arc.pix.some(v=>v)||diff(arc,outline(7)))throw Error('glow applied twice to sword')
        return {sheet:sheet.toDataURL('image/png').split(',')[1],
          tests:{dyed,repeat:diff(a,again),turn:diff(a,turn),run:diff(run(.13),run(.17)),breaths,min,max,area,visible}}
    }""")
    (screenshots()/'figure.png').write_bytes(base64.b64decode(data['sheet']))
    stats=data['tests']
    print(stats)
    assert not stats['min'] and not stats['max']
    assert not any('/hero-' in u and u.endswith('.webp') for u in requests), 'both character representations were downloaded'
    assert stats['repeat']==0
    assert stats['dyed']>250,'the front of the robe lost its school colours'
    assert stats['turn']>150, 'minor turn rendered as the same pose'
    assert stats['run']>80, 'stride independent of distance'
    assert stats['breaths']>50, 'idle frozen between atlas rows'
    assert stats['area']<stats['visible']*1.4, 'unnecessary empty pixels uploaded with the poses'

    # Simulate a missing deployed model, keeping the region and game available.
    fallback=browser.new_page()
    fallback.route('**/bridge.glb',lambda route:route.abort())
    blank(fallback,url)
    visible=fallback.evaluate("""async()=>{
        const {loadCharacters,actor}=await import('./actors.mjs')
        const images=await loadCharacters()
        if(images.figure || !images.get('hero-Idle')?.width)return 0
        const tile=document.createElement('canvas')
        tile.width=tile.height=276
        const c=tile.getContext('2d'),hero={kind:'hero',dir:.47}
        actor(c,{u:64},hero,138,180,images,{hero,time:1})
        return c.getImageData(0,0,276,276).data.reduce((n,v,i)=>n+(i%4===3&&v>50),0)
    }""")
    assert visible>450,visible
    print('Fallback visible pixels',visible)
