import {bladeLight,reaction} from './blade-path.mjs'
import {loadFigure} from './figure-model.mjs'
import {createPortraits} from './portrait.mjs'
import {blit} from './cells.mjs'
import {poses,poseAt} from './poses.mjs'
import {loadImage} from './atlas.mjs'
import {project} from './scenery.mjs'
import {forge} from './forge.mjs'

import {localKinds} from './fauna.mjs'

const common=Object.keys(poses).filter(id=>!['Creature','Beast'].includes(poses[id].clip))
export const roster=region=>common.concat(localKinds(region))

// Decode only the active region's eight inhabitants. Swap after the full group
// is available so an aborted load cannot strand a half-drawn character.
export async function loadCharacters(progress=()=>{},initial='he',decode=loadImage){
  const figure=decode===loadImage?await loadFigure().then(createPortraits).catch(error=>{
    console.warn('Using pose sheets',error)
    return null
  }):null
  let images=new Map(),revision=0
  async function ensure(region,onProgress=()=>{}){
    const id=++revision
    const names=figure?['post',...localKinds(region)]:roster(region)
    let n=0
    const next=await Promise.all(names.map(async key=>{
      const img=images.get(key)||await decode('assets/'+key+'.webp')
      onProgress(++n/names.length)
      return [key,img]
    }))
    if(revision===id)images=new Map(next)
  }
  await ensure(initial,progress)
  return {get:name=>images.get(name),ensure,figure}
}
export function actor(ctx,c,a,x,y,images,g,live,restore=false) {
  const frame=live??(a===g.hero||g.npcs?.includes(a)?images.figure?.(a,g,c.u):null)
  if(frame){
    const {tile,pixels,sx,sy,sw,sh,ox,oy}=frame
    const k=c.u/pixels,left=x+(sx-ox)*k,top=y+(sy-oy)*k
    if(frame.pose.work)forge(ctx,x,y,c.u,frame.pose)
    ctx.drawImage(tile,sx,sy,sw,sh,left,top,sw*k,sh*k)
    if(!restore&&a===g.hero)bladeLight(ctx,x,y,c.u,a,g,frame.pose)
    if(a.flash>g.time){
      ctx.save()
      ctx.globalAlpha*=Math.min(.46,(a.flash-g.time)*3.4)
      ctx.globalCompositeOperation='lighter'
      ctx.drawImage(tile,sx,sy,sw,sh,left,top,sw*k,sh*k)
      ctx.restore()
    }
    return
  }
  const {sheet,column,row}=poseAt(a,g.time)
  const data=poses[sheet]
  if(!data)return
  const scale=c.u*(a.scale||1)
  const dim=data.span*scale
  const picture=images.get(sheet)
  if(!picture)return
  const flash=a.flash>g.time?Math.min(.48,(a.flash-g.time)*3.9):0
  const kick=g.hero&&a!==g.hero&&!a.departing&&reaction(a,g.hero,g.time)
  const dx=kick?kick.x*c.u:0,dy=kick?kick.y*c.u:0
  const imp=kick?Math.min(1,Math.hypot(kick.x,kick.y)/.28):0
  const bob=a.moving&&!a.departing&&a!==g.hero?-Math.abs(Math.sin((a.motion?.distance||g.time*2)*3.1+(a.id||0)))*c.u*.045:0
  const lean=kick?Math.sign(kick.x||Math.cos(a.dir||0)||1)*.13*imp:
    (a.windup||a.action==='Charge')?Math.cos(a.dir||0)*-.07:0
  const hop=imp>.005&&!a.boss&&(a.impact?.weight??0)>=2?-c.u*.09*imp:0
  if(bob||lean||imp>.005){
    ctx.save()
    ctx.translate(x+dx,y+dy+bob+hop)
    if(lean)ctx.transform(1,0,lean,1,0,0)
    if(imp>.005)ctx.scale(1+.13*imp,1-.10*imp)
    blit(ctx,sheet,picture,column,row,data.size,-dim/2,-dim*data.foot,dim,flash)
    ctx.restore()
    return
  }
  blit(ctx,sheet,picture,column,row,data.size,x-dim/2+dx,y-dim*data.foot+dy,dim,flash)
}

// Last recoil before the existing burst of golden shards. No live enemy,
// hit box or health bar persists. Cap the overdraw on mass defeats.
export function departures(ctx,cam,images,g){
  let remaining=8
  for(const f of g.effects){
    const elapsed=g.time-f.start
    if(f.kind!=='death'||elapsed<0||elapsed>=.23||!poses[f.rig])continue
    const p=project(cam,f)
    const t=elapsed/.23,angle=f.impact?.dir??(f.dir+Math.PI)
    const drift=cam.u*t*(2-t)*(.38+.105*(f.impact?.weight??0))
    const recoil={kind:f.rig,scale:f.scale,dir:f.dir,action:'Stunned',actionEnd:f.start+.23,
      departing:true,flash:f.start+.09}
    ctx.save()
    ctx.globalAlpha=.92*(1-t*t)
    actor(ctx,cam,recoil,p.x+drift*Math.cos(angle),p.y+drift*(.23+.62*Math.sin(angle)),images,g)
    ctx.restore()
    if(!--remaining)break
  }
}

// Cache a few actual poses along the travelled portion of each dash.
// A WeakMap lets the tiles go with their parent effect when it expires.
const echoes=new WeakMap()
export function afterimages(ctx,cam,images,g){
  for(const f of g.effects){
    if(f.kind!=='dash'||!f.id)continue
    const t=(g.time-f.start)/f.duration
    if(t<0||t>=1)continue
    const roll=f.id==='dodge',thrust=f.id==='s4'||f.id==='s10'
    const dx=f.tx-f.x,dy=f.ty-f.y,len=Math.hypot(dx,dy)
    const reached=roll||f.id===g.hero.actionId?Math.hypot(g.hero.x-f.x,g.hero.y-f.y):len
    if(reached<.48||len<.48)continue
    const n=Math.min(4,Math.ceil(len/1.4))
    let cache=echoes.get(f)
    if(!cache||cache.u!==cam.u){
      cache={u:cam.u,frames:[]}
      echoes.set(f,cache)
    }
    ctx.save()
    ctx.globalCompositeOperation='lighter'
    for(let i=0;i<n;i++){
      const k=i/n
      if(k*len>=reached)break
      let frame=cache.frames[i]
      if(!frame){
        const ghost={kind:'hero',x:f.x+dx*k,y:f.y+dy*k,dir:Math.atan2(dy,dx),
          action:thrust?'Slash3':'Dodge',actionId:f.id,actionStart:0,actionEnd:thrust?.4:.3}
        const scene={time:thrust?.13+.084*k:.047+.19*k,p:g.p,region:g.region}
        frame=cache.frames[i]={ghost,scene,pose:images.figure?.(ghost,scene,cam.u)}
      }
      const p=project(cam,frame.ghost)
      ctx.globalAlpha=(.13+.33*k)*(1-t*t)*Math.min(1,(reached-k*len)*2)
      actor(ctx,cam,frame.ghost,p.x,p.y,images,frame.scene,frame.pose)
    }
    ctx.restore()
  }
}
