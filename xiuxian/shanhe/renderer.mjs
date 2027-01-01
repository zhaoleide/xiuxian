import {loadArt,paint,sprites} from './atlas.mjs'
import {loadCharacters,actor} from './actors.mjs'
import {landscape} from './landscape.mjs'
import {trees,camera,project,unproject} from './scenery.mjs'
import {parapets} from './fort.mjs'

export function glow(c,x,y,r,rgb,alpha=.45){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'rgba('+rgb+','+alpha+')')
  g.addColorStop(1,'rgba('+rgb+',0)')
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
function shadows(ctx,items,u){
  ctx.save()
  for(const {p,x,y} of items){
    const size=p.w||((p.boss?3:1.2)*(p.scale||1))
    const w=size*u
    if(p.type==='boat'||p.type==='ship')continue
    const ell=trees.has(p.type)
    const span=p.type==='gate'?w*.49:w*.65
    ctx.save()
    ctx.translate(x+.12*w,y+.042*w)
    ctx.scale(span,w*(ell?.33:.25))
    const fade=ctx.createRadialGradient(0,0,0,0,0,1)
    fade.addColorStop(0,'#08131bd6');fade.addColorStop(.44,'#08152073');fade.addColorStop(1,'#0d132200')
    ctx.fillStyle=fade;ctx.fillRect(-1,-1,2,2)
    ctx.restore()
    if(!p.w){
      ctx.fillStyle='#11141665'
      ctx.beginPath();ctx.ellipse(x+.36*w,y+.12*w,w*.58,w*.15,.29,0,6.29);ctx.fill()
    }
  }
  ctx.restore()
}
function obj(ctx,s,c,art,hero,t){
  const {p,x,y}=s
  const w=p.w*c.u
  const rect=sprites[p.type].rect
  const height=rect[3]*w/rect[2]
  const overlap=Math.abs(x-hero.x)<w*.46&&hero.y-y<1.6*c.u&&hero.y-y>.42*c.u-height
  if(overlap&&!(p.type==='gate'&&Math.abs(hero.x-x)<c.u*3&&hero.y>y-c.u*2)&&height>1.8*c.u&&y>hero.y-.1*c.u)ctx.globalAlpha=.28
  paint(ctx,art,p.type,x,y,w,p.flip,p.solid?.86:.945)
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
  const ground=landscape(art)
  let cam,zoom=1
  function draw(g){
    const w=canvas.clientWidth||canvas.width,h=canvas.clientHeight||canvas.height
    if(w!==canvas.width)canvas.width=w
    if(h!==canvas.height)canvas.height=h
    const c=cam=camera(g.map,g.hero,w,h,zoom)
    const hero=project(c,g.hero)
    const vegetation=ground(ctx,c)
    parapets(ctx,c,art)
    const items=[]
    const append=(p,object)=>{
      const q=project(c,p)
      const span=c.u*(p.w||3)
      if(q.x+span<0||q.x-span>w||q.y+span<0||q.y-1.9*span>h)return
      items.push({p,...q,object,depth:p.y+(p.solid?p.w*.14:0)})
    }
    for(const p of [...vegetation,...g.map.props])append(p,true)
    for(const p of [...g.enemies,...g.npcs,g.hero])if(p.hp!==0)append(p,false)
    items.sort((a,b)=>a.depth-b.depth)
    shadows(ctx,items,c.u)
    for(const s of items)if(s.object)obj(ctx,s,c,art,hero,g.time)
    else actor(ctx,c,s.p,s.x,s.y,characters,g)
    const shade=ctx.createRadialGradient(w*.5,h*.5,h*.3,w*.5,h*.5,Math.hypot(w,h)*.5)
    shade.addColorStop(0,'#040e1900');shade.addColorStop(.75,'#070e181a');shade.addColorStop(1,'#05101d7a')
    ctx.fillStyle=shade;ctx.fillRect(0,0,w,h)
    return c
  }
  return {draw,ensure:characters.ensure,get cam(){return cam},setZoom(n){zoom=Math.max(.65,Math.min(1.5,n))},
    screen:p=>project(cam,p),pick:p=>unproject(cam,p)}
}
