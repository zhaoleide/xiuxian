import {breeze,lantern,herbs} from './breeze.mjs'
import {tracks} from './stage-light.mjs'
import {createMotion} from './motion.mjs'
import {loadArt,sprites} from './atlas.mjs'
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
// Reuse a small scratch surface. Applying the feathered mask to the prop
// itself preserves the terrain, body, spells and scenery already drawn.
function clearView(c,draw,width,height,dx,dy,reveal){
  if(!reveal){draw(c,dx,dy);return}
  clearance??=document.createElement('canvas')
  if(clearance.width<width||clearance.height<height){
    clearance.width=Math.max(width,clearance.width)
    clearance.height=Math.max(height,clearance.height)
  }
  const q=clearance.getContext('2d')
  q.clearRect(0,0,width,height)
  draw(q,0,0)
  const {x,y,r}=reveal
  const fog=q.createRadialGradient(x-dx,y-dy,0,x-dx,y-dy,r)
  fog.addColorStop(0,'rgba(0,0,0,.92)')
  fog.addColorStop(.39,'rgba(0,0,0,.82)')
  fog.addColorStop(1,'rgba(0,0,0,0)')
  q.save()
  q.globalCompositeOperation='destination-out'
  q.fillStyle=fog;q.fillRect(0,0,width,height)
  q.restore()
  c.drawImage(clearance,0,0,width,height,dx,dy,width,height)
}
const sceneryCells=pixelCache(6_500_000)
function paintProp(ctx,art,p,x,y,w,height,reveal){
  const width=Math.max(1,Math.round(w)),h=Math.max(1,Math.round(height))
  const {sheet,rect}=sprites[p.type]
  // Don't retain a gate larger than the entire viewport on maximum zoom.
  if(width*h>1_750_000){
    ctx.save()
    if(reveal)ctx.globalAlpha=.32
    if(p.flip){ctx.scale(-1,1);x=-x}
    ctx.drawImage(art[sheet],...rect,x-w/2,y-height*(p.solid?.86:.945),w,height)
    ctx.restore()
    return
  }
  const cell=sceneryCells(p.type+'/'+width+'/'+h+'/'+!!p.flip,()=>{
    const tile=document.createElement('canvas')
    tile.width=width;tile.height=h
    const q=tile.getContext('2d')
    if(p.flip)q.setTransform(-1,0,0,1,width,0)
    q.drawImage(art[sheet],...rect,0,0,width,h)
    return tile
  })
  const dx=x-width/2,dy=y-h*(p.solid?.86:.945)
  if(!reveal)ctx.drawImage(cell,dx,dy)
  else clearView(ctx,(q,a,b)=>q.drawImage(cell,a,b),width,h,dx,dy,reveal)
}
export function drawObject(ctx,s,c,art,hero,t){
  const {p,x,y}=s,w=p.w*c.u
  const rect=sprites[p.type].rect
  const height=rect[3]*w/rect[2]
  const tree=trees.has(p.type)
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
  paintProp(ctx,art,p,x,y,w,height,covers?{x:hero.x,y:cy,r}:null)
  breeze(ctx,p,x,y,w,height,c.u,hero,t,tree)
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
