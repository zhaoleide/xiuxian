import {blit} from './cells.mjs'
import {poses,poseAt} from './poses.mjs'
import {loadImage} from './atlas.mjs'
import {project} from './scenery.mjs'

import {localKinds} from './fauna.mjs'

const common=Object.keys(poses).filter(id=>!['Creature','Beast'].includes(poses[id].clip))
export const roster=region=>common.concat(localKinds(region))

// Decode only the active region's eight inhabitants. Swap after the full group
// is available so an aborted load cannot strand a half-drawn character.
export async function loadCharacters(progress=()=>{},initial='he',decode=loadImage){
  let images=new Map(),revision=0
  async function ensure(region,onProgress=()=>{}){
    const id=++revision,names=roster(region)
    let n=0
    const next=await Promise.all(names.map(async key=>{
      const img=images.get(key)||await decode('assets/'+key+'.webp')
      onProgress(++n/names.length)
      return [key,img]
    }))
    if(revision===id)images=new Map(next)
  }
  await ensure(initial,progress)
  return {get:name=>images.get(name),ensure}
}
export function actor(ctx,c,a,x,y,images,g) {
  const {sheet,column,row}=poseAt(a,g.time)
  const data=poses[sheet]
  if(!data)return
  const scale=c.u*(a.scale||1)
  const dim=data.span*scale
  const picture=images.get(sheet)
  if(!picture)return
  const flash=a.flash>g.time?Math.min(.48,(a.flash-g.time)*3.9):0
  blit(ctx,sheet,picture,column,row,data.size,x-dim/2,y-dim*data.foot,dim,flash)
}

// Use a sequence of actual poses behind the hero. Anchor the last one to the
// reached position, so a normal roll never leaves a copy in front of the player.
export function afterimages(ctx,cam,images,g){
  for(const f of g.effects){
    if(f.kind!=='dash'||!f.id)continue
    const t=(g.time-f.start)/f.duration
    if(t<0||t>=1)continue
    const roll=f.id==='dodge',thrust=f.id==='s4'||f.id==='s10'
    const a=project(cam,f),b=project(cam,roll?g.hero:{x:f.tx,y:f.ty})
    const len=Math.hypot(b.x-a.x,b.y-a.y)
    if(len<cam.u*.67)continue
    const n=Math.min(4,Math.ceil(len/(cam.u*1.4)))
    const ghost={kind:'hero',dir:Math.atan2(f.ty-f.y,f.tx-f.x),action:thrust?'Slash3':'Dodge',
      actionStart:0,actionEnd:1}
    ctx.save()
    ctx.globalCompositeOperation='lighter'
    for(let i=0;i<n;i++){
      const k=i/n
      ctx.globalAlpha=(.13+.33*k)*(1-t*t)
      actor(ctx,cam,ghost,a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k,images,{time:roll?t*k:.16+.49*k})
    }
    ctx.restore()
  }
}
