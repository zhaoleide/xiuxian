import {crops} from './frame-crops.mjs'
export {visibleBounds} from './art/frames.mjs'

// Cache only visible, scaled pixels. A 32-enemy fight can reuse the same
// facing and pose many times. Keep a hard budget even during continuous zoom.
export function pixelCache(limit){
  const entries=new Map()
  let used=0
  return (id,create)=>{
    const hit=entries.get(id)
    if(hit){
      entries.delete(id)
      entries.set(id,hit)
      return hit
    }
    const v=create(),area=v.width*v.height
    if(area>limit)return v
    while(used+area>limit&&entries.size){
      const oldest=entries.keys().next().value,entry=entries.get(oldest)
      entries.delete(oldest)
      used-=entry.width*entry.height
    }
    entries.set(id,v)
    used+=area
    return v
  }
}
const frames=pixelCache(4_500_000)
const bounds=new Map()
export function frameBounds(sheet,column,row,size){
  if(!Object.hasOwn(crops,sheet))return [0,0,size,size]
  if(!bounds.has(sheet))bounds.set(sheet,atob(crops[sheet]))
  const bytes=bounds.get(sheet),i=(row*8+column)*4
  return [bytes.charCodeAt(i),bytes.charCodeAt(i+1),bytes.charCodeAt(i+2),bytes.charCodeAt(i+3)]
}
export function blit(ctx,sheet,picture,column,row,size,x,y,dimension,flash=0){
  const dim=Math.round(dimension),id=sheet+'/'+column+'/'+row
  const v=frames(id+'/'+dim,()=>{
    const left=column*size,top=row*size,ratio=dim/size
    const [dx,dy,w,h]=frameBounds(sheet,column,row,size)
    const tile=document.createElement('canvas')
    tile.width=Math.max(1,Math.round(w*ratio))
    tile.height=Math.max(1,Math.round(h*ratio))
    tile.dx=dx*ratio
    tile.dy=dy*ratio
    tile.getContext('2d').drawImage(picture,left+dx,top+dy,w,h,0,0,tile.width,tile.height)
    return tile
  })
  const px=x+v.dx,py=y+v.dy
  ctx.drawImage(v,px,py)
  if(flash>0){
    // Re-light only the struck sprite, using the opacity of its existing frame.
    ctx.save()
    ctx.globalAlpha*=flash
    ctx.globalCompositeOperation='lighter'
    ctx.drawImage(v,px,py)
    ctx.restore()
  }
}
