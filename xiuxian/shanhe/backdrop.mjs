import {castShadow} from './stage-light.mjs'
import {dressing} from './realm-art.mjs'
import {visibleProp} from './world.mjs'
import {project} from './scenery.mjs'

let shadow,contact
const BUILDINGS=new Set(['house','smithy','inn','cottage','shop','shopRed','pavilion','palace','tower','sandHouse','snowHome','treeHome','tent'])
const SMALL_PROPS=new Set(['well','sign','wagon','shrine','basket','chest','stoneLight','post','banner','wheel'])
function softness(){
  const c=document.createElement('canvas')
  c.width=c.height=144
  const ctx=c.getContext('2d')
  const fade=ctx.createRadialGradient(72,72,0,72,72,72)
  fade.addColorStop(0,'#08131bd6');fade.addColorStop(.44,'#08152073');fade.addColorStop(1,'#0d132200')
  ctx.fillStyle=fade;ctx.fillRect(0,0,144,144)
  return c
}
function contactSoftness(){
  const c=document.createElement('canvas')
  c.width=c.height=96
  const ctx=c.getContext('2d')
  const fade=ctx.createRadialGradient(48,48,0,48,48,48)
  fade.addColorStop(0,'#070d12e0');fade.addColorStop(.48,'#070d1296');fade.addColorStop(1,'#070d1200')
  ctx.fillStyle=fade;ctx.fillRect(0,0,96,96)
  return c
}
function propHash(p,i){
  const v=Math.sin((p.x||0)*12.9898+(p.y||0)*78.233+i*37.719)*43758.5453
  return v-Math.floor(v)
}
export function shadows(ctx,items,u,trees){
  shadow??=softness()
  contact??=contactSoftness()
  ctx.save()
  for(const {p,x,y,frame} of items){
    if(p.type==='boat'||p.type==='ship')continue
    const size=p.w||((p.boss?3:1.2)*(p.scale||1))
    const w=size*u
    if(p.w&&trees?.has(p.type)){
      // Directional dappled canopy shadow cast bottom-right.
      const prevAlpha=ctx.globalAlpha
      ctx.globalAlpha=prevAlpha*.72
      ctx.drawImage(shadow,x+.15*w-w*.58,y+.05*w-w*.26,w*1.16,w*.52)
      ctx.globalAlpha=prevAlpha*.52
      ctx.drawImage(shadow,x+.26*w-w*.38,y+.085*w-w*.18,w*.76,w*.36)
      ctx.globalAlpha=prevAlpha
      // Tight dark root-collar Contact AO directly under the trunk base.
      ctx.drawImage(contact,x-w*.24,y+.01*w-w*.085,w*.48,w*.17)
      // Subtle deterministic moss/fallen-leaf/pebble ring grounding roots into terrain.
      const autumn=p.type==='ginkgo'||p.type==='maple'
      const blossom=p.type==='blossom'
      for(let i=0;i<5;i++){
        const ang=propHash(p,i)*Math.PI*2
        const rr=w*(.13+.14*propHash(p,i+9))
        const px=x+Math.cos(ang)*rr,py=y+Math.sin(ang)*rr*.32+.01*w
        const r=Math.max(1.1,u*(.035+.04*propHash(p,i+17)))
        ctx.fillStyle=autumn?(i%2?'#c6932e88':'#8c582477'):blossom?(i%2?'#d6949e77':'#4e5d2a77'):(i%2?'#36461f88':'#26241b77')
        ctx.beginPath();ctx.ellipse(px,py,r*1.35,r*.65,ang*.3,0,Math.PI*2);ctx.fill()
      }
      continue
    }
    if(p.type==='gate'||p.type==='arch'){
      const isGate=p.type==='gate'
      const pierOff=w*(isGate?.345:.355)
      const pw=w*(isGate?.24:.18),ph=Math.max(3,w*(isGate?.042:.032))
      // Flanking pier tight Contact AO and angled cast shadow so piers lock into ground.
      for(const s of [-1,1]){
        const px=x+s*pierOff
        ctx.drawImage(contact,px-pw*.62,y+ph*.08-w*.075,pw*1.24,w*.15)
        ctx.drawImage(shadow,px+.06*w-pw*.66,y+.04*w-w*.085,pw*1.32,w*.17)
      }
      // Soft archway overhead shadow cast across the road inside the passage.
      const prevAlpha=ctx.globalAlpha
      ctx.globalAlpha=prevAlpha*(isGate?.52:.34)
      ctx.drawImage(contact,x-w*.19,y-.02*w-w*.09,w*.38,w*.18)
      ctx.globalAlpha=prevAlpha
      continue
    }
    if(p.w&&BUILDINGS.has(p.type)){
      // Broad angled eaves shadow + crisp base-edge Contact AO under building footprint.
      ctx.drawImage(shadow,x+.14*w-w*.62,y+.05*w-w*.24,w*1.24,w*.48)
      ctx.drawImage(contact,x+.01*w-w*.46,y+.015*w-w*.11,w*.92,w*.22)
      continue
    }
    if(p.w&&SMALL_PROPS.has(p.type)){
      ctx.drawImage(shadow,x+.12*w-w*.46,y+.045*w-w*.17,w*.92,w*.34)
      ctx.drawImage(contact,x-w*.42,y+.008*w-w*.13,w*.84,w*.26)
      continue
    }
    const span=w*.65,ry=w*.25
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
    const dpr=Math.max(1,c.dpr||1)
    const pad=Math.min(200,Math.ceil(4.2*u))
    const driftX=view?c.ox-view.ox+pad:0
    const driftY=view?c.oy-view.oy+pad:0
    if(!view||view.m!==m||view.u!==u||view.dpr!==dpr||changing.some(([q,visible])=>visibleProp(q,p)!==visible)||view.w!==w+pad*2||view.h!==h+pad*2||
       Math.abs(driftX)>pad||Math.abs(driftY)>pad){
      // Pin the cache to world pixels, including when it is rebuilt. Apply
      // the exact camera offset just once, together with the moving props.
      view={...c,dpr,w:w+2*pad,h:h+2*pad,ox:Math.round(c.ox)+pad,oy:Math.round(c.oy)+pad}
      const lw=Math.max(1,Math.round(view.w*dpr)),lh=Math.max(1,Math.round(view.h*dpr))
      if(layer.width!==lw||layer.height!==lh){
        layer.width=lw;layer.height=lh
      }
      brush.setTransform(dpr,0,0,dpr,0,0)
      brush.imageSmoothingQuality='high'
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
      const nextView={...c,dpr,w:w+2*pad,h:h+2*pad,ox:Math.round(c.ox)+pad,oy:Math.round(c.oy)+pad}
      ground.warm(nextView,-moveX,-moveY,1)
    }
    lastOx=c.ox;lastOy=c.oy
    const dx=c.ox-view.ox,dy=c.oy-view.oy
    ctx.drawImage(layer,0,0,layer.width,layer.height,dx,dy,view.w,view.h)
    const visible=[]
    for(const s of objects){
      const x=s.x+dx,y=s.y+dy
      if(x+s.span<0||x-s.span>w||y+s.span<0||y-1.9*s.span>h)continue
      visible.push({p:s.p,x,y,depth:s.depth})
    }
    return visible
  }
}
