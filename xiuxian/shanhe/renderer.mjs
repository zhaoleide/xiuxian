import {loadArt,sprites} from './atlas.mjs'
import {loadCharacters,actor} from './actors.mjs'
import {landscape} from './landscape.mjs'
import {trees,camera,project,unproject} from './scenery.mjs'
import {onGround,inAir} from './effects.mjs'
import {drift} from './weather.mjs'
import {labels} from './labels.mjs'
import {parapets} from './fort.mjs'
import {pixelCache} from './cells.mjs'
import {backdrop,shadows} from './backdrop.mjs'

export function glow(c,x,y,r,rgb,alpha=.45){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'rgba('+rgb+','+alpha+')')
  g.addColorStop(1,'rgba('+rgb+',0)')
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
const sceneryCells=pixelCache(6_500_000)
function paintProp(ctx,art,p,x,y,w,height){
  const width=Math.max(1,Math.round(w)),h=Math.max(1,Math.round(height))
  const {sheet,rect}=sprites[p.type]
  // Don't retain a gate larger than the entire viewport on maximum zoom.
  if(width*h>1_750_000){
    ctx.save()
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
  ctx.drawImage(cell,Math.round(x-width/2),Math.round(y-h*(p.solid?.86:.945)))
}
function obj(ctx,s,c,art,hero,t){
  const {p,x,y}=s
  const w=p.w*c.u
  const rect=sprites[p.type].rect
  const height=rect[3]*w/rect[2]
  const overlap=Math.abs(x-hero.x)<w*.46&&hero.y-y<1.6*c.u&&hero.y-y>.42*c.u-height
  if(overlap&&!(p.type==='gate'&&Math.abs(hero.x-x)<c.u*3&&hero.y>y-c.u*2)&&height>1.8*c.u&&y>hero.y-.1*c.u)ctx.globalAlpha=.28
  paintProp(ctx,art,p,x,y,w,height)
  if(p.type==='fire'||p.type==='post'||p.type==='portal'||p.type==='smithy'){
    const portal=p.type==='portal',forge=p.type==='smithy',d=portal?.53:forge?.3:.54
    ctx.save()
    ctx.globalCompositeOperation='lighter'
    glow(ctx,x+(forge?w*.29:0),y-height*d,portal?w*.58:forge?w*.22:c.u*1.5,portal?'48,253,226':'255,129,42',.32+Math.sin(t*4+p.x)*.04)
    ctx.restore()
  }
  ctx.globalAlpha=1
}
export async function createRenderer(canvas,progress=()=>{},initial='he'){
  const ctx=canvas.getContext('2d',{alpha:false})
  const art=await loadArt(v=>progress(v*.6))
  const characters=await loadCharacters(v=>progress(.6+.4*v),initial)
  const ground=backdrop(landscape(art),art,parapets,trees)
  let cam,zoom=1
  function draw(g){
    const w=canvas.clientWidth||canvas.width,h=canvas.clientHeight||canvas.height
    if(w!==canvas.width)canvas.width=w
    if(h!==canvas.height)canvas.height=h
    const c=cam=camera(g.map,g.hero,w,h,zoom)
    const hero=project(c,g.hero)
    const scenery=ground(ctx,c,g.p)
    const actors=[]
    for(const a of [...g.enemies,...g.npcs,g.hero]){
      if(a.hp===0||a.type==='practice'&&g.practice?.x===a.x&&g.practice?.y===a.y)continue
      const {x,y}=project(c,a)
      const span=c.u*(a.boss?6:3)
      if(x+span<0||x-span>w||y+span<0||y-1.9*span>h)continue
      actors.push({p:a,x,y,depth:a.y})
    }
    actors.sort((a,b)=>a.depth-b.depth)
    shadows(ctx,actors,c.u)
    onGround(ctx,c,g)
    // Both lists are sorted. Interleave by feet so passing behind a canopy
    // or walking out of a gate retains the original occlusion.
    let index=0
    function drawActor({p,x,y}){actor(ctx,c,p,x,y,characters,g)}
    for(const s of scenery){
      while(index<actors.length&&actors[index].depth<s.depth)drawActor(actors[index++])
      obj(ctx,s,c,art,hero,g.time)
    }
    while(index<actors.length)drawActor(actors[index++])
    inAir(ctx,c,g)
    drift(ctx,c,g)
    labels(ctx,c,g)
    return c
  }
  return {draw,ensure:characters.ensure,get cam(){return cam},setZoom(n){zoom=Math.max(.65,Math.min(1.5,n))},
    screen:p=>project(cam,p),pick:p=>unproject(cam,p)}
}
