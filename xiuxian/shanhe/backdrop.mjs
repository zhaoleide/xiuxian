import {castShadow} from './stage-light.mjs'
import {dressing} from './realm-art.mjs'
import {visibleProp} from './world.mjs'
import {project} from './scenery.mjs'

let shadow
function softness(){
  const c=document.createElement('canvas')
  c.width=c.height=144
  const ctx=c.getContext('2d')
  const fade=ctx.createRadialGradient(72,72,0,72,72,72)
  fade.addColorStop(0,'#08131bd6');fade.addColorStop(.44,'#08152073');fade.addColorStop(1,'#0d132200')
  ctx.fillStyle=fade;ctx.fillRect(0,0,144,144)
  return c
}
export function shadows(ctx,items,u,trees){
  shadow??=softness()
  ctx.save()
  for(const {p,x,y,frame} of items){
    if(p.type==='boat'||p.type==='ship')continue
    const size=p.w||((p.boss?3:1.2)*(p.scale||1))
    const w=size*u
    const span=p.type==='gate'?w*.49:w*.65,ry=w*(trees?.has(p.type)?.33:.25)
    ctx.drawImage(shadow,x+.12*w-span,y+.042*w-ry,span*2,ry*2)
    if(frame)castShadow(ctx,x,y,frame,u,p.kind==='hero'||p.kind==='guard')
    else if(!p.w){
      ctx.fillStyle='#11141665'
      ctx.beginPath();ctx.ellipse(x+.36*w,y+.12*w,w*.58,w*.15,.29,0,6.29);ctx.fill()
    }
  }
  ctx.restore()
}

// Cache the ground, fortifications and static shadows in a slightly larger
// viewport. A pan only shifts the buffer. Never cache live characters,
// warnings, spells or the opacity of a tree in front of the hero.
export function backdrop(ground,art,parapets,trees){
  const layer=document.createElement('canvas')
  const brush=layer.getContext('2d',{alpha:false})
  let view,objects,changing=[],lastOx,lastOy
  return (ctx,c,p)=>{
    const {w,h,u,m}=c
    const pad=Math.min(200,Math.ceil(4.2*u))
    const driftX=view?c.ox-view.ox+pad:0
    const driftY=view?c.oy-view.oy+pad:0
    if(!view||view.m!==m||view.u!==u||changing.some(([q,visible])=>visibleProp(q,p)!==visible)||view.w!==w+pad*2||view.h!==h+pad*2||
       Math.abs(driftX)>pad||Math.abs(driftY)>pad){
      // Pin the cache to world pixels, including when it is rebuilt. Apply
      // the exact camera offset just once, together with the moving props.
      view={...c,w:w+2*pad,h:h+2*pad,ox:Math.round(c.ox)+pad,oy:Math.round(c.oy)+pad}
      if(layer.width!==view.w||layer.height!==view.h){
        layer.width=view.w;layer.height=view.h
      }
      const vegetation=ground(brush,view)
      parapets(brush,view,art)
      changing=m.props.filter(q=>q.origin).map(q=>[q,visibleProp(q,p)])
      objects=[]
      const props=m.props.filter(q=>visibleProp(q,p)&&!(m.mode==='secret'&&q.type==='shrine'))
      props.push(...dressing(m))
      for(const p of [...vegetation,...props]){
        const {x,y}=project(view,p),span=p.w*u
        if(x+span<0||x-span>view.w||y+span<0||y-1.9*span>view.h)continue
        objects.push({p,x,y,span,depth:p.y+(p.solid?p.w*.14:0)})
      }
      objects.sort((a,b)=>a.depth-b.depth)
      shadows(brush,objects,u,trees)
    }else if(ground.warm&&(Math.abs(driftX)>pad*.45||Math.abs(driftY)>pad*.45)){
      const moveX=lastOx==null?0:c.ox-lastOx
      const moveY=lastOy==null?0:c.oy-lastOy
      const nextView={...c,w:w+2*pad,h:h+2*pad,ox:Math.round(c.ox)+pad,oy:Math.round(c.oy)+pad}
      ground.warm(nextView,-moveX,-moveY,1)
    }
    lastOx=c.ox;lastOy=c.oy
    const dx=c.ox-view.ox,dy=c.oy-view.oy
    ctx.drawImage(layer,dx,dy)
    const visible=[]
    for(const s of objects){
      const x=s.x+dx,y=s.y+dy
      if(x+s.span<0||x-s.span>w||y+s.span<0||y-1.9*s.span>h)continue
      visible.push({p:s.p,x,y,depth:s.depth})
    }
    return visible
  }
}
