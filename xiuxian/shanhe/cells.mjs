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
export function visibleBounds(pixels,w,h){
  let x0=w,y0=h,x1=-1,y1=-1
  for(let y=0;y<h;y++){
    let a=0,b=w-1
    while(a<w&&!pixels[(y*w+a)*4+3])a++
    if(a===w)continue
    while(b>a&&!pixels[(y*w+b)*4+3])b--
    x0=Math.min(x0,a)
    x1=Math.max(x1,b)
    y0=Math.min(y0,y)
    y1=y
  }
  if(x1<0)return null
  const x=Math.max(0,x0-1),y=Math.max(0,y0-1)
  return [x,y,Math.min(w,x1+2)-x,Math.min(h,y1+2)-y]
}

const frames=pixelCache(4_500_000)
const bounds=new Map()
let sample
function crop(picture,key,sx,sy,size){
  if(bounds.has(key))return bounds.get(key)
  sample??=document.createElement('canvas')
  if(sample.width<size||sample.height<size)sample.width=sample.height=size
  const ctx=sample.getContext('2d',{willReadFrequently:true})
  ctx.clearRect(0,0,size,size)
  ctx.drawImage(picture,sx,sy,size,size,0,0,size,size)
  let r
  try{r=visibleBounds(ctx.getImageData(0,0,size,size).data,size,size)}
  catch{/* Browsers that disable pixel reads can still draw a full cell. */}
  r??=[0,0,size,size]
  bounds.set(key,r)
  return r
}
export function blit(ctx,sheet,picture,column,row,size,x,y,dimension,flash=0){
  const dim=Math.round(dimension),id=sheet+'/'+column+'/'+row
  const v=frames(id+'/'+dim,()=>{
    const left=column*size,top=row*size,ratio=dim/size
    const [dx,dy,w,h]=crop(picture,id,left,top,size)
    const tile=document.createElement('canvas')
    tile.width=Math.max(1,Math.round(w*ratio))
    tile.height=Math.max(1,Math.round(h*ratio))
    tile.dx=dx*ratio
    tile.dy=dy*ratio
    tile.getContext('2d').drawImage(picture,left+dx,top+dy,w,h,0,0,tile.width,tile.height)
    return tile
  })
  const px=Math.round(x+v.dx),py=Math.round(y+v.dy)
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
