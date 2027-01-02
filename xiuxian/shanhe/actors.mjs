import {bladeLight,impactKinematics} from './blade-path.mjs'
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
  const flash=a.flash>g.time?Math.min(1,(a.flash-g.time)/.16):0
  const kin=g.hero&&a!==g.hero&&!a.departing&&impactKinematics(a,g.hero,g.time)
  const dx=kin?kin.x*c.u:0,dy=kin?kin.y*c.u:0
  const lift=kin?kin.lift*c.u:0
  const bob=a.moving&&!a.departing&&a!==g.hero?-Math.abs(Math.sin((a.motion?.distance||g.time*2)*3.1+(a.id||0)))*c.u*.045:0
  const windLean=(a.windup||a.action==='Charge')?Math.cos(a.dir||0)*-.07:0
  if(bob||windLean||kin){
    ctx.save()
    ctx.translate(x+dx,y+dy+bob-lift)
    if(kin){
      ctx.rotate(kin.tilt)
      ctx.scale(kin.sx,kin.sy)
    }else if(windLean){
      ctx.transform(1,0,windLean,1,0,0)
    }
    blit(ctx,sheet,picture,column,row,data.size,-dim/2,-dim*data.foot,dim,flash)
    ctx.restore()
    return
  }
  blit(ctx,sheet,picture,column,row,data.size,x-dim/2,y-dim*data.foot,dim,flash)
}

// Musou / Diablo-style corpse blast fly-out with airborne arc, spin, detached
// ground shadow, single bounce, and crisp white kill flash. Zero mutation.
export function departures(ctx,cam,images,g){
  let remaining=18
  for(const f of g.effects){
    const elapsed=g.time-f.start
    if(f.kind!=='death'||elapsed<0||elapsed>=.56)continue
    const data=poses[f.rig]
    const picture=data&&images.get(f.rig)
    if(!data||!picture)continue
    const p=project(cam,f)
    const weight=f.impact?.weight??0,crit=!!f.impact?.crit
    const angle=f.impact?.dir??(f.dir+Math.PI)
    const sign=Math.sign(Math.cos(angle)||1)
    const reach=cam.u*(f.boss?.65:1.55+.52*weight+(crit?.68:0))
    const peak=cam.u*(f.boss?.24:.68+.24*weight+(crit?.34:0))
    const spinMax=f.boss?.25:crit?2.4:1.45
    let d,z,rot,alpha
    if(elapsed<.34){
      const t1=elapsed/.34
      d=reach*(1-(1-t1)*(1-t1))*.82
      z=peak*Math.sin(Math.PI*t1)
      rot=spinMax*sign*t1
      alpha=1
    }else{
      const t2=(elapsed-.34)/.22
      d=reach*(.82+.18*Math.sin(t2*Math.PI*.5))
      z=peak*.26*Math.sin(Math.PI*t2)
      rot=spinMax*sign*(1+.25*t2)
      alpha=Math.max(0,1-t2*t2)
    }
    const gx=p.x+d*Math.cos(angle),gy=p.y+d*(.26+.62*Math.sin(angle))
    const s=Math.max(.45,1-z/(cam.u*2.5))
    const scale=cam.u*(f.scale||1),dim=data.span*scale
    const column=((Math.round((f.dir||0)*4/Math.PI)%8)+8)%8
    const flash=elapsed<.09?.95:0
    ctx.save()
    ctx.globalAlpha*=alpha*.42
    ctx.fillStyle='#090d12'
    ctx.beginPath()
    ctx.ellipse(gx,gy,cam.u*(f.boss?.9:.48)*s,cam.u*(f.boss?.32:.18)*s,0,0,Math.PI*2)
    ctx.fill()
    ctx.restore()
    ctx.save()
    ctx.globalAlpha*=alpha
    const pivotY=dim*.35
    ctx.translate(gx,gy-z-pivotY)
    ctx.rotate(rot)
    blit(ctx,f.rig,picture,column,19,data.size,-dim/2,pivotY-dim*data.foot,dim,flash)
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
