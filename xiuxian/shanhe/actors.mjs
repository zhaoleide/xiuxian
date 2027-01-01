import {poses,poseAt} from './poses.mjs'
import {loadImage} from './atlas.mjs'

export async function loadCharacters(progress=()=>{}){
  const images={},sheets=Object.keys(poses)
  let n=0
  await Promise.all(sheets.map(async k=>{
    images[k]=await loadImage('assets/'+k+'.webp')
    progress(++n/sheets.length)
  }))
  return images
}
export function actor(ctx,c,a,x,y,images,g) {
  const {sheet,column,row}=poseAt(a,g.time)
  const data=poses[sheet]
  if(!data)return
  const scale=c.u*(a.scale||1)
  const dim=data.span*scale
  const picture=images[sheet]
  ctx.drawImage(picture,column*data.size,row*data.size,data.size,data.size,
    x-dim/2,y-dim*data.foot,dim,dim)
}
