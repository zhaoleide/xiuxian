import {breeze,lantern,herbs} from './breeze.mjs'
import {tracks} from './stage-light.mjs'
import {createMotion} from './motion.mjs'
import {loadArt,sprites,variants} from './atlas.mjs'
import {loadCharacters,actor,afterimages,departures} from './actors.mjs'
import {landscape} from './landscape.mjs'
import {trees,camera,project,unproject} from './scenery.mjs'
import {onGround,inAir} from './effects.mjs'
import {drift,waterSurface} from './weather.mjs'
import {labels} from './labels.mjs'
import {parapets} from './fort.mjs'
import {pixelCache} from './cells.mjs'
import {backdrop,shadows} from './backdrop.mjs'
import {halo,warmSpellArt} from './spell-light.mjs'
import {warmBladeArt} from './sword-light.mjs'

const SWAY_FLEX={willow:1.45,bamboo:1.5,palm:1.3,blossom:1.1,maple:1.05,ginkgo:1,broadleaf:.9,pine:.65,fir:.55}
const TREE_TINTS=[null,'rgba(248,224,152,0.09)','rgba(42,78,96,0.09)']
function treeHash(p){
  let h=(Math.round((p.x||0)*13)*374761393+Math.round((p.y||0)*29)*668265263)|0
  h=Math.imul(h^(h>>>13),1274126177)
  return (h^(h>>>16))>>>0
}
function resolveSprite(p){
  const list=variants[p.type]
  return list?list[treeHash(p)%list.length]:p.type
}
function treeTint(p,isTree){
  return isTree?((treeHash(p)>>>8)%3):0
}
function treeAspect(p,isTree){
  return isTree?.95+((treeHash(p)>>>3)%11)*.01:1
}
function treeSway(p,t){
  const sw=.68*Math.sin(1.35*t-.17*(p.x||0)+.06*(p.y||0))+.32*Math.sin(t*2.5+(p.y||0)*.28)
  const flex=SWAY_FLEX[p.type]??.9
  return {
    shear:sw*.022*flex,
    breath:1+.007*Math.sin(1.9*t+(p.x||0)*.37+(p.y||0)*.19)
  }
}

// Pure deterministic camera kick on heavy strikes (weight>=2) and hero damage.
// Strictly zero when no impact is active so static and walking frames stay exact.
function impactShake(g){
  if(!g.effects?.length)return [0,0]
  let sx=0,sy=0
  for(let i=0;i<g.effects.length;i++){
    const f=g.effects[i]
    if(f.kind==='hit'&&f.weight>=2){
      const age=g.time-f.start
      if(age>0&&age<.145){
        const k=age/.145
        const amp=(f.crit?.075:.045)*(1-k)*(1-k)*Math.sin(k*Math.PI*2.5)
        const d=f.dir??0
        sx+=Math.cos(d)*amp
        sy+=Math.sin(d)*amp
      }
    }else if(f.kind==='hurt'){
      const age=g.time-f.start
      if(age>0&&age<.16){
        const k=age/.16
        const amp=.065*(1-k)*(1-k)*Math.sin(k*Math.PI*3)
        sx+=amp*Math.cos(f.start*17)
        sy+=amp*Math.sin(f.start*23)
      }
    }
  }
  const len=Math.hypot(sx,sy)
  if(len>.085){const s=.085/len;sx*=s;sy*=s}
  return [sx,sy]
}

let clearance
// Reuse a scratch surface sized in backing-store pixels. Applying the feathered
// mask to the prop itself preserves terrain, body, spells and scenery underneath.
function clearView(c,draw,width,height,dx,dy,reveal,dpr=1,sway=null){
  if(!reveal){draw(c,dx,dy);return}
  const padX=sway?Math.ceil(Math.abs(sway.shear)*height)+6:0
  const padY=sway?Math.ceil(Math.abs(sway.breath-1)*height)+6:0
  const bx=Math.floor(dx-padX),by=Math.floor(dy-padY)
  const boxW=Math.ceil(dx+width+padX)-bx,boxH=Math.ceil(dy+height+padY)-by
  const cbw=Math.max(1,Math.ceil(boxW*dpr)),cbh=Math.max(1,Math.ceil(boxH*dpr))
  clearance??=document.createElement('canvas')
  if(clearance.width<cbw||clearance.height<cbh){
    clearance.width=Math.max(cbw,clearance.width)
    clearance.height=Math.max(cbh,clearance.height)
  }
  const q=clearance.getContext('2d')
  q.setTransform(1,0,0,1,0,0)
  q.clearRect(0,0,cbw,cbh)
  q.setTransform(dpr,0,0,dpr,0,0)
  q.imageSmoothingQuality=c.imageSmoothingQuality||'low'
  draw(q,dx-bx,dy-by)
  const {x,y,r}=reveal
  const fog=q.createRadialGradient(x-bx,y-by,0,x-bx,y-by,r)
  fog.addColorStop(0,'rgba(0,0,0,.92)')
  fog.addColorStop(.39,'rgba(0,0,0,.82)')
  fog.addColorStop(1,'rgba(0,0,0,0)')
  q.save()
  q.globalCompositeOperation='destination-out'
  q.fillStyle=fog;q.fillRect(0,0,boxW,boxH)
  q.restore()
  q.setTransform(1,0,0,1,0,0)
  c.drawImage(clearance,0,0,cbw,cbh,bx,by,cbw/dpr,cbh/dpr)
}
const sceneryCells=pixelCache(14_000_000)
function paintProp(ctx,art,p,x,y,w,height,reveal,dpr=1,sway=null){
  const isTree=trees.has(p.type)
  const spriteName=resolveSprite(p)
  const width=Math.max(1,Math.round(w)),h=Math.max(1,Math.round(height))
  const bw=Math.max(1,Math.round(width*dpr)),bh=Math.max(1,Math.round(h*dpr))
  const tint=treeTint(p,isTree)
  const base=p.solid?.86:.945
  const {sheet,rect}=sprites[spriteName]
  const dx=x-width/2,dy=y-h*base
  // Don't retain a gate larger than the entire viewport on maximum zoom.
  if(bw*bh>3_500_000){
    const drawDirect=(targetCtx,ox,oy)=>{
      targetCtx.save()
      if(sway){
        targetCtx.translate(ox+width/2,oy+h*base)
        targetCtx.transform(1,0,-sway.shear,sway.breath,0,0)
        if(p.flip)targetCtx.scale(-1,1)
        targetCtx.drawImage(art[sheet],...rect,-w/2,-height*base,w,height)
      }else{
        if(p.flip){targetCtx.translate(ox+width/2,oy);targetCtx.scale(-1,1);targetCtx.drawImage(art[sheet],...rect,-w/2,0,w,height)}
        else targetCtx.drawImage(art[sheet],...rect,ox,oy,w,height)
      }
      targetCtx.restore()
    }
    if(!reveal)drawDirect(ctx,dx,dy)
    else clearView(ctx,drawDirect,width,h,dx,dy,reveal,dpr,sway)
    return
  }
  const cell=sceneryCells(spriteName+'/'+bw+'/'+bh+'/'+!!p.flip+'/'+tint,()=>{
    const tile=document.createElement('canvas')
    tile.width=bw;tile.height=bh
    const q=tile.getContext('2d')
    q.imageSmoothingQuality='high'
    if(p.flip)q.setTransform(-1,0,0,1,bw,0)
    q.drawImage(art[sheet],...rect,0,0,bw,bh)
    if(tint>0){
      q.setTransform(1,0,0,1,0,0)
      q.globalCompositeOperation='source-atop'
      q.fillStyle=TREE_TINTS[tint]
      q.fillRect(0,0,bw,bh)
    }
    return tile
  })
  const blitCell=(targetCtx,ox,oy)=>{
    if(sway){
      targetCtx.save()
      targetCtx.translate(ox+width/2,oy+h*base)
      targetCtx.transform(1,0,-sway.shear,sway.breath,0,0)
      targetCtx.drawImage(cell,0,0,bw,bh,-width/2,-h*base,width,h)
      targetCtx.restore()
    }else{
      targetCtx.drawImage(cell,0,0,bw,bh,ox,oy,width,h)
    }
  }
  if(!reveal)blitCell(ctx,dx,dy)
  else clearView(ctx,blitCell,width,h,dx,dy,reveal,dpr,sway)
}
export function drawObject(ctx,s,c,art,hero,t){
  const {p,x,y}=s,w=p.w*c.u
  const tree=trees.has(p.type)
  const rect=sprites[resolveSprite(p)].rect
  const height=rect[3]*w/rect[2]*treeAspect(p,tree)
  const dpr=Math.max(1,c.dpr||1)
  // The broad scenery list also feeds lighting. Cull only the paint here,
  // allowing room for the leaves to stray beyond the edge of the crown.
  if(tree&&(x<-.75*w-2||x>c.w+.75*w+2||y<-.18*height-5||y>c.h+height+3))return false
  if(herbs.has(p.type)&&(y>c.h+1.08*height+3||y<-.1*height-3))return false
  const r=c.u*2.52,cy=hero.y-c.u*.99
  const passage=p.type==='gate'&&Math.abs(hero.x-x)<c.u*3&&hero.y>y-c.u*2
  const covers=!passage&&height>1.84*c.u&&Math.abs(x-hero.x)<w*.5+r&&
    cy-y>-.95*height-r&&cy-y<r&&y-hero.y>-.36*height
  if(p.type==='post'){
    lantern(ctx,art,p,x,y,w,height,t)
    return false
  }
  const sway=tree?treeSway(p,t):null
  paintProp(ctx,art,p,x,y,w,height,covers?{x:hero.x,y:cy,r}:null,dpr,sway)
  breeze(ctx,p,x,y,w,height,c.u,hero,t,tree,sway?sway.shear:0)
  return covers&&Math.abs(x-hero.x)<w*.5
}
export async function createRenderer(canvas,progress=()=>{},initial='he'){
  const ctx=canvas.getContext('2d',{alpha:false})
  const art=await loadArt(v=>progress(v*.6))
  const characters=await loadCharacters(v=>progress(.6+.4*v),initial)
  warmSpellArt()
  warmBladeArt()
  const ground=backdrop(landscape(art),art,parapets,trees)
  const motion=createMotion()
  let cam,zoom=1,targetZoom=1,lastDrawMs=0,positions=new Map()
  function draw(game,fraction=1){
    const nowMs=typeof performance!=='undefined'?performance.now():Date.now()
    const dtDraw=lastDrawMs?Math.min(.1,Math.max(0,(nowMs-lastDrawMs)/1000)):0
    lastDrawMs=nowMs
    if(Math.abs(targetZoom-zoom)>.0005){
      zoom+=(targetZoom-zoom)*(dtDraw?1-Math.exp(-dtDraw*14):.35)
    }else zoom=targetZoom

    const view=motion.sample(game,fraction)
    positions=view.positions
    const g=view.scene
    const dpr=canvas.clientWidth?Math.min(window.devicePixelRatio||1,1.75):1
    const w=canvas.clientWidth||canvas.width,h=canvas.clientHeight||canvas.height
    const bw=Math.round(w*dpr),bh=Math.round(h*dpr)
    if(bw!==canvas.width)canvas.width=bw
    if(bh!==canvas.height)canvas.height=bh
    ctx.setTransform(dpr,0,0,dpr,0,0)

    const c=cam=camera(g.map,view.focus,w,h,zoom)
    c.dpr=dpr
    const [shx,shy]=impactShake(g)
    if(shx||shy){c.ox-=shx*c.u;c.oy-=shy*c.u*.62}
    const hero=project(c,g.hero)
    const scenery=ground(ctx,c,g.p)
    waterSurface(ctx,c,g)
    const actors=[],near=[]
    for(const a of [...g.enemies,...g.npcs,g.hero]){
      if(a.hp===0||a.type==='practice'&&g.practice?.x===a.x&&g.practice?.y===a.y)continue
      const {x,y}=project(c,a)
      const span=c.u*(a.boss?6:3)
      if(x+span<0||x-span>w||y+span<0||y-1.9*span>h)continue
      const item={p:a,x,y,depth:a.y,frame:characters.figure?.(a,g,c.u,scenery)}
      actors.push(item)
      if(a!==g.hero&&a.hp>0&&!a.dummy&&Math.abs(x-hero.x)<c.u*(a.boss?2.4:1.35)&&
        Math.abs(y-hero.y)<c.u*(a.boss?3:2))near.push(item)
    }
    // Keep the hero at the correct depth relative to buildings and trees.
    // In a pack, draw overlapping enemies just before the hero.
    const crowded=near.length>=3
    if(crowded)for(const item of near)item.depth=Math.min(item.depth,g.hero.y)
    actors.sort((a,b)=>a.depth-b.depth||(a.p===g.hero)-(b.p===g.hero)||a.p.y-b.p.y)
    tracks(ctx,c,g)
    shadows(ctx,actors,c.u)
    departures(ctx,c,characters,g)
    onGround(ctx,c,g)
    afterimages(ctx,c,characters,g)
    // Both lists are sorted. Interleave by feet so passing behind a canopy
    // or walking out of a gate retains the original occlusion.
    let index=0,covered=false
    let playerFrame
    function drawActor({p,x,y,frame}){
      if(p===g.hero){playerFrame=frame;covered=false}
      if(crowded&&p===g.hero){
        ctx.save()
        ctx.globalCompositeOperation='lighter'
        halo(ctx,x,y-c.u*.92,c.u*1.15,'#46ffdc',.86,.34)
        halo(ctx,x,y-c.u*.88,c.u*.58,'#bbfff5',.92,.22)
        ctx.restore()
      }
      return actor(ctx,c,p,x,y,characters,g,frame)
    }
    for(const s of scenery){
      while(index<actors.length&&actors[index].depth<s.depth)drawActor(actors[index++])
      if(drawObject(ctx,s,c,art,hero,g.time))covered=true
    }
    while(index<actors.length)drawActor(actors[index++])
    // Restore a little of the actual pose through bright spell cores. A gate
    // or a canopy in front of the player still gets its usual occlusion.
    inAir(ctx,c,g,()=>{
      if(covered||!g.hero.hp)return
      ctx.save()
      ctx.globalAlpha=crowded?.81:.48
      actor(ctx,c,g.hero,hero.x,hero.y,characters,g,playerFrame,true)
      ctx.restore()
    })
    drift(ctx,c,g)
    labels(ctx,c,g,crowded)
    ctx.setTransform(1,0,0,1,0,0)
    return c
  }
  return {draw,track:motion.track,ensure:characters.ensure,get cam(){return cam},
    setZoom(n){zoom=targetZoom=Math.max(.65,Math.min(1.5,n))},
    smoothZoom(n){targetZoom=Math.max(.65,Math.min(1.5,n))},
    screen:p=>project(cam,positions.get(p)??p),pick:p=>unproject(cam,p)}
}
