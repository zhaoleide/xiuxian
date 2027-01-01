// Scan alpha once when baking the sheets. One pixel of clear border keeps
// bilinear samples from cutting through the silhouette at fractional zooms.
export function visibleBounds(pixels,w,h,stride=w,sx=0,sy=0){
  let x0=w,y0=h,x1=-1,y1=-1
  for(let y=0;y<h;y++){
    const base=((sy+y)*stride+sx)*4+3
    let a=0,b=w-1
    while(a<w&&!pixels[base+4*a])a++
    if(a===w)continue
    while(b>a&&!pixels[base+4*b])b--
    x0=Math.min(x0,a)
    x1=Math.max(x1,b)
    y0=Math.min(y0,y)
    y1=y
  }
  if(x1<0)return null
  const x=Math.max(0,x0-1),y=Math.max(0,y0-1)
  return [x,y,Math.min(w,x1+2)-x,Math.min(h,y1+2)-y]
}

export async function measureSheet(name,{size,frames}){
  const url=new URL('../assets/'+name+'.webp',import.meta.url)
  const image=await createImageBitmap(await (await fetch(url,{cache:'no-store'})).blob())
  const {width,height}=image
  if(size>255||width!==8*size||height!==frames*size)throw Error('Invalid atlas '+name)
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(image,0,0)
  image.close()
  const {data}=ctx.getImageData(0,0,width,height),bounds=[]
  for(let row=0;row<frames;row++)for(let col=0;col<8;col++){
    const rect=visibleBounds(data,size,size,width,col*size,row*size)
    if(!rect)throw Error('Empty pose '+name+' '+row+'/'+col)
    bounds.push(...rect)
  }
  return btoa(String.fromCharCode(...bounds))
}
