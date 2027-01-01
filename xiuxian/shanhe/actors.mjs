import {poses,poseAt} from './poses.mjs'
import {loadImage} from './atlas.mjs'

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
  ctx.drawImage(picture,column*data.size,row*data.size,data.size,data.size,
    x-dim/2,y-dim*data.foot,dim,dim)
}
