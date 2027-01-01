"""Real spell timing and pixels, isolated from the moving scenery and the HUD."""
from surface import blank, surface


with surface() as (browser, url):
    page = browser.new_page()
    blank(page, url)
    failures = page.evaluate("""async () => {
      const {onGround,inAir}=await import('./effects.mjs')
      const {labels}=await import('./labels.mjs')
      const {createGame,startSecret}=await import('./game.mjs')
      const {enter}=await import('./travel.mjs')
      const {spawn}=await import('./encounters.mjs')
      const {skill,skills,makeBuilds,setSlot}=await import('./skills.mjs')
      const {cast,tickSpells,basic,dodge}=await import('./spells.mjs')
      const {camera,project}=await import('./scenery.mjs')
      const {rng}=await import('./world.mjs')
      const failures=[]
      function check(ok,message){if(!ok)failures.push(message)}
      const canvas=document.createElement('canvas')
      const w=canvas.width=1080,h=canvas.height=640
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      const g=createGame(undefined,rng(170))
      function prepare(id,step=1,start=2){
        g.time=start
        g.p.level=45
        g.p.school=skill(id)?.school||'sword'
        g.p.builds=makeBuilds(45)
        if(skill(id))setSlot(g,0,id)
        enter(g,'he','gu')
        startSecret(g,1)
        Object.assign(g.hero,{x:22,y:24,dir:0,cooldowns:{},comboUntil:step>1?4:0,step:step-1})
        g.enemies=[]
        const at=(x,y=0)=>({x:g.hero.x+x,y:g.hero.y+y})
        const e=spawn(g,'wolf',at(1.6),10)
        e.hp=e.maxHp=1000
        if(id==='s1'||id==='s8')g.hero.marks=[{...at(5),until:9}]
        if(id==='t2')Object.assign(e,{shock:2,shockUntil:9})
        const target=['s4','s7','t0','t4','t7','t11'].includes(id)?e:at(4)
        const ok=id==='basic'?basic(g,target):id==='dodge'?dodge(g,target):cast(g,id,target)
        if(!ok)throw Error('Cannot cast '+id)
        return e
      }
      function advance(seconds){
        for(let left=seconds;left>1e-8;left-=1/30){
          const dt=Math.min(left,1/30)
          g.time+=dt
          g.effects=g.effects.filter(f=>f.start+f.duration>g.time)
          tickSpells(g,dt)
        }
      }
      function paint(zoom=1,scene=g){
        const c=camera(scene.map,scene.hero,w,h,zoom),hero=project(c,scene.hero)
        ctx.clearRect(0,0,w,h)
        const state=()=>JSON.stringify([scene.effects,scene.hero,scene.enemies])
        const before=state(),rng=scene.rng
        scene.rng=()=>{throw Error('Painting consumed combat randomness')}
        try{onGround(ctx,c,scene);inAir(ctx,c,scene)} finally {scene.rng=rng}
        check(before===state(),'renderer changed game state')
        const m=ctx.getTransform()
        check(ctx.globalAlpha===1&&ctx.globalCompositeOperation==='source-over'&&m.isIdentity,'paint state leaked')
        const rgba=ctx.getImageData(0,0,w,h).data
        const has=(i)=>rgba[i*4+3]>45
        const area=(left,top,right,bottom,baseline)=>{
          let count=0
          for(let y=Math.round(hero.y+top*c.u);y<hero.y+bottom*c.u;y++){
            for(let x=Math.round(hero.x+left*c.u);x<hero.x+right*c.u;x++){
              const i=y*w+x
              if(has(i)&&!baseline?.has(i))count++
            }
          }
          return count
        }
        return {rgba,has,area,hero,u:c.u}
      }
      const samePixels=(a,b)=>a.rgba.every((v,i)=>v===b.rgba[i])
      function differentShape(a,b){
        let different=0,union=0
        for(let i=0;i<w*h;i++){
          if(a.has(i)||b.has(i))union++
          if(a.has(i)!==b.has(i))different++
        }
        return different/union
      }
      function frame(id,t,step=1){
        prepare(id,step,3-t)
        advance(t)
        return paint()
      }
      for(const id of ['s11','t7','t11']){
        const e=prepare(id)
        advance(.32)
        const charge=paint()
        check(charge.area(-4,-5,7,3)>100,id+' has no windup')
        check(e.hp===1000&&!g.effects.some(f=>f.kind==='hit'),id+' damaged before release')
        if(id==='t7'){
          g.enemies=[]
          advance(.24)
          check(paint().area(-4,-6,10,4)===0,'lost target left a phantom spear')
        }
        enter(g,'he','village')
        check(paint().area(-4,-6,10,4)===0,'stale charge after travel')
      }
      const a=frame('basic',.235),b=frame('basic',.235,2),third=frame('basic',.235,3)
      check(differentShape(a,b)>.15,'first two sword cuts trace the same arc')
      check(differentShape(a,third)>.15,'third sword cut repeats the first')
      check(differentShape(b,third)>.15,'third sword cut repeats the second')
      const spark=frame('t4',.14),spear=frame('t7',.61)
      check(differentShape(spark,spear)>.25,'finger strike and charged spear look identical')
      const array=frame('s9',.93)
      for(const x of [1.45,6.55]){
        check(array.area(x-.48,-3.55,x+.48,-2.45)>90,'missing raised sword at '+x)
      }
      const volley=frame('s11',.61)
      check(volley.area(1.25,-2.2,4.15,.65)>800,'empty middle of sword volley')
      const dragon=frame('t10',.87)
      check(dragon.area(2,-2.8,7,1)>1500,'dragon body collapsed to a thin spark')
      const replay=paint()
      check(samePixels(dragon,replay),'paused dragon changed between frames')
      const shieldA=frame('s3',.88),shieldB=frame('t3',.88)
      check(differentShape(shieldA,shieldB)>.18,'shields differ only by color')
      prepare('t11')
      advance(.61)
      g.hazards=[{kind:'storm',x:g.hero.x,y:g.hero.y,warning:true,start:g.time,until:g.time+1,radius:1.6}]
      for(const zoom of [.65,1,1.5]){
        const {rgba,hero,u}=paint(zoom)
        // The enemy perimeter intersects the centre of the falling lightning.
        const cx=Math.round(hero.x+1.6*u),cy=Math.round(hero.y)
        const red=(x,y)=>{
          const i=(x+y*w)*4
          return rgba[i]>210&&rgba[i+1]<115&&rgba[i+2]<95&&rgba[i+3]>185
        }
        check([-1,0,1].some(dx=>red(cx+dx,cy)),'hidden danger rim at '+zoom)
      }
      g.hazards=[]
      for(const s of [...skills,{id:'dodge',windup:0}]){
        const f=frame(s.id,s.windup+.084)
        // Same instant and enemies, including aggro, damage impacts and shock sparks.
        const baseline=paint(1,{...g,hero:{...g.hero,castLight:null,marks:[],shield:0},
          effects:g.effects.filter(e=>!e.school||e.kind==='spark')})
        check(f.area(-7,-7,12,5,baseline)>100,'missing active effect for '+s.id)
        advance(9)
        g.enemies=[] // remove the independent aggro indicator
        check(paint().area(-7,-7,12,5)===0,'expired effect on canvas for '+s.id)
      }
      for(const kind of ['ring','bolt']){
        g.effects=[{kind,x:g.hero.x,y:g.hero.y,radius:2.1,start:g.time-.1,duration:.4}]
        const event=paint()
        check(event.area(-3,-6,3,2)>150,'invisible trial '+kind)
      }
      function readCaptions(){
        const captions=[],prototype=CanvasRenderingContext2D.prototype
        const draw=prototype.fillText
        prototype.fillText=function(text,...args){captions.push(text);return draw.call(this,text,...args)}
        try{labels(ctx,camera(g.map,g.hero,w,h,1),g)}finally{prototype.fillText=draw}
        return captions
      }
      // Simultaneous hits share one impact but keep their individual damage labels.
      const normal={kind:'hit',x:g.hero.x+2,y:g.hero.y,start:g.time-.08,duration:.6,
        source:'t2',amount:19,crit:false}
      const critical={...normal,amount:31,crit:true}
      function impacts(...hits){
        g.effects=hits
        return paint()
      }
      const heavy=impacts(critical)
      check(!samePixels(heavy,impacts(normal)),'critical and ordinary impacts look identical')
      check(samePixels(heavy,impacts(critical,normal)),'ordinary hit overpainted a critical impact')
      check(samePixels(heavy,impacts(normal,critical)),'later critical hit lost its impact')
      const damage=readCaptions()
      check(damage.includes('19')&&damage.includes('31'),'merged impacts lost a damage label')
      // A group kill has a single experience readout, including the enemy
      // which dropped an item. Their individual rewards remain untouched.
      g.effects=Array.from({length:4},(_,i)=>({kind:'reward',xp:13,
        x:g.hero.x+i,y:g.hero.y,start:g.time,duration:1.1,label:i===0?'玄品剑':null,tier:2}))
      const captions=readCaptions()
      check(captions.includes('经验 +52')&&!captions.includes('经验 +13'),'overlapping experience labels')
      check(captions.includes('玄品剑')&&g.effects.length===4,'lost loot in group kill')
      g.effects=[{kind:'dash',school:'sword',x:g.hero.x-4,y:g.hero.y,
        tx:g.hero.x,ty:g.hero.y,start:g.time-.13,duration:.37,radius:.6}]
      const crossing=paint()
      g.effects[0].id='s10'
      check(differentShape(crossing,paint())>.2,'a stepping stone produced a sword attack')
      g.effects=[{kind:'hurt',amount:16,x:g.hero.x,y:g.hero.y,start:g.time,duration:.6}]
      g.hero.hp=g.hero.maxHp-16
      g.hero.poisonUntil=g.time+1
      for(const zoom of [.65,1,1.5]){
        const cam=camera(g.map,g.hero,w,h,zoom),p=project(cam,g.hero)
        const top=Math.round(p.y-2.4*cam.u)
        function status(hide){
          g.noNumbers=hide
          ctx.clearRect(0,0,w,h)
          labels(ctx,cam,g,true)
          return ctx.getImageData(p.x-29,top-21,58,27).data
        }
        const base=status(true),text=status(false)
        check(base.every((v,i)=>v===text[i]),'damage covered poison or health bar at '+zoom)
      }
      return failures
    }""")
    assert not failures, failures
    print('24 skills, 3 combo cuts, dodge, critical impacts, damage labels, cancellation, geometry, replay, expiry, danger rims, trial, XP, debuff and tide passed')
