// A tiny orthographic, depth-tested surface for a single figure. Only the
// near characters need a live mesh. Terrain, crowds and spell layers stay on
// the same Canvas 2D surface, including on systems without WebGL.
import {TY,VY} from './scenery.mjs'
import {lighting} from './stage-light.mjs'
import {bodyPose} from './choreography.mjs'
import {createGLPortraits} from './figure-gl.mjs'

export const colors={
  Ink:0x171524,'Hair sheen':0x423749,Skin:0xf4ac7c,'Warm shade':0xa94736,
  Hemp:0xf5e9d0,Seam:0x937047,Flax:0xfff9e5,'Cloud fabric':0x147988,
  Slate:0x123a51,Surf:0x83dfcf,Trousers:0x272334,Cowhide:0x3e2729,Oak:0x85462a,
  Brass:0xffbc4e,Cinnabar:0xff3712,Vermilion:0xd72111,Silver:0xf0ffff,Steel:0x80c2df
}
export const outfits={
  hero:{},
  thunder:{'Cloud fabric':0x5361a2,Slate:0x292451,Surf:0xb5bfff},
  smith:{Ink:0x454045,'Hair sheen':0x716571,Hemp:0x9d5531,Flax:0xfca955,'Cloud fabric':0x623529,Slate:0x302832,Surf:0xb88963},
  trader:{Hemp:0xa7703e,Flax:0xf0c089,'Cloud fabric':0x5d3732,Slate:0x432b2a,Surf:0xd8b679},
  guard:{Hemp:0x8b2723,Flax:0xe8ac60,'Cloud fabric':0x432032,Slate:0x271e2a,Surf:0xb86c37},
  ling:{Hemp:0xe8794d,Flax:0xffd79b,'Cloud fabric':0x943346,Slate:0x522345,Surf:0xe7897e}
}
const byte=x=>Math.min(255,Math.max(0,x))|0
function palette(materials,kind,warm,cool){
  const lut=new Uint32Array(256*materials.length),outfit=outfits[kind]
  materials.forEach((name,index)=>{
    const c=outfit[name]??colors[name]
    const shine=name==='Silver'||name==='Steel'||name==='Brass'
    const r=(c>>16)*(1+.16*warm-.09*cool)+8*warm
    const g=((c>>8)&255)*(1+.03*warm+.04*cool)
    const b=(c&255)*(1-.1*warm+.21*cool)+11*cool
    for(let i=0;i<256;i++){
      const k=i/192,hi=Math.max(0,k-1)*(shine?187:43)
      const R=byte(r*k+hi+3),G=byte(g*(k*.935+.05)+hi+3),B=byte(b*(k*.78+.21)+hi+6)
      lut[index*256+i]=R|(G<<8)|(B<<16)|0xff000000
    }
  })
  return lut
}

// Pixel centres and vertex coordinates share the same convention. Interpolate
// both depth and smooth-normal lighting. No painter's-order limb swaps.
function fill(group,p,z,rgba,n,palette){
  const ind=group.indices,mats=group.materials,twoSides=group.twoSides||group.name.startsWith('Skirt')
  for(let i=0,j=0;i<ind.length;i+=3,j++){
    const a=ind[i],b=ind[i+1],c=ind[i+2]
    const x=p[a],y=p[a+1],x1=p[b],y1=p[b+1],x2=p[c],y2=p[c+1]
    const dx=x1-x,dy=y1-y,ex=x2-x,ey=y2-y
    const det=dx*ey-ex*dy
    if(twoSides?Math.abs(det)<.0001:det>=-.0001)continue
    const x0=Math.max(0,Math.ceil(Math.min(x,x1,x2))),xr=Math.min(n-1,Math.max(x,x1,x2)|0)
    const y0=Math.max(0,Math.ceil(Math.min(y,y1,y2))),yb=Math.min(n-1,Math.max(y,y1,y2)|0)
    if(x0>xr||y0>yb)continue
    const du=ey/det,dv=-dy/det,eu=-ex/det,ev=dx/det
    const z0=p[a+2],zb=p[b+2]-z0,zc=p[c+2]-z0
    const col=mats[j]<<8,light=p[a+3],lb=p[b+3]-light,lc=p[c+3]-light
    let u0=(x0-x)*du+(y0-y)*eu,v0=(x0-x)*dv+(y0-y)*ev
    for(let py=y0;py<=yb;py++,u0+=eu,v0+=ev){
      let u=u0,v=v0,at=py*n+x0
      for(let px=x0;px<=xr;px++,at++,u+=du,v+=dv){
        if(u<-.00001||v<-.00001||u+v>1.00001)continue
        const depth=z0+u*zb+v*zc
        if(depth<=z[at])continue
        z[at]=depth
        rgba[at]=palette[col+byte(light+u*lb+v*lc)]
      }
    }
  }
}

function transform(group,pose,p,ox,oy,size,light,box){
  const {v,name}=group,{o,r}=pose.bones[name]
  const si=Math.sin(pose.yaw),co=Math.cos(pose.yaw)
  const xx=r[0]*si-r[3]*co,xy=r[1]*si-r[4]*co,xz=r[2]*si-r[5]*co
  const yx=-r[0]*co-r[3]*si,yy=-r[1]*co-r[4]*si,yz=-r[2]*co-r[5]*si
  const tx=o[0]*si-o[1]*co,ty=-o[0]*co-o[1]*si
  const cloth=name==='SkirtR'||name==='SkirtL',silk=name==='Silk'
  const face=name==='Head',blade=name==='Blade'
  const wave=pose.flutter*.035,open=pose.run*.08+pose.reach*.21
  let x0=box.x0,y0=box.y0,x1=box.x1,y1=box.y1
  for(let i=0,j=0;i<v.length;i+=6,j+=4){
    let a=v[i],b=v[i+1],c=v[i+2]
    if(cloth){
      const weight=Math.max(0,-c)*1.78
      a+=weight*weight*(wave+(name==='SkirtR'?-open:open))
      b+=weight*weight*(wave+.042)
      c*=1.14
    }else if(silk){
      a+=wave*b*b*3;b*=1.22;c+=b*b*wave*1.7
    }else if(face){
      a*=1.08;b*=1.08;c*=1.06
    }else if(blade){
      c*=1.15
    }
    const x=xx*a+xy*b+xz*c+tx,y=yx*a+yy*b+yz*c+ty,z=r[6]*a+r[7]*b+r[8]*c+o[2]
    p[j]=ox+x*size
    p[j+1]=oy+(y*TY-z*VY)*size
    p[j+2]=y*VY+z*TY
    x0=Math.min(x0,p[j]);x1=Math.max(x1,p[j])
    y0=Math.min(y0,p[j+1]);y1=Math.max(y1,p[j+1])
    const u=v[i+3],w=v[i+4],s=v[i+5]
    const nx=xx*u+xy*w+xz*s,ny=yx*u+yy*w+yz*s,nz=r[6]*u+r[7]*w+r[8]*s
    const sun=Math.max(0,-nx*.57+ny*.38+nz*.729)
    const rim=Math.max(0,nx*.48-ny*.79+nz*.38)
    p[j+3]=Math.min(255,116+nz*13+sun*98+rim*rim*109+light*(1-x*.28)+
      (blade?39:face?12:0)-Math.max(0,.69-z)*26)
  }
  box.x0=x0;box.x1=x1;box.y0=y0;box.y1=y1
}

export function createPortraits(model,opts={}){
  const glDraw=opts.forceCPU?null:createGLPortraits(model,colors,outfits,opts)
  const palettes=new Map()
  const vertices=new Float32Array(Math.max(...model.groups.map(g=>g.v.length/6))*4)
  const tiles=new WeakMap()
  const buffers=new Map()
  return (a,g,u,scenery=[])=>{
    if(glDraw){
      const rendered=glDraw(a,g,u,scenery)
      if(rendered!==null)return rendered
    }
    const kind=a.kind,hero=kind==='hero'
    if(!outfits[kind])return
    const key=hero&&g.p.school==='thunder'?'thunder':kind
    const owner=a.sourceActor??a
    let entry=tiles.get(owner)
    // Reuse a still pose between small breaths. The patrol's root, the
    // player and his weapon always move at the presentation clock rate.
    const fps=a.moving?26:kind==='smith'?18:11
    const moment=hero?g.time:Math.floor(g.time*fps+(a.origin?.x??a.x??0)%1)/fps
    if(entry&&entry.moment===moment&&entry.u===u&&entry.key===key&&Math.abs(entry.dir-a.dir)<.09&&
       !hero&&entry.action===a.action)return entry
    const pose=bodyPose(a,moment)
    const illumination=lighting(g.region,a,scenery,moment)
    const warm=Math.round(illumination.warm*10)/10,cool=Math.round(illumination.cool*10)/10
    const id=key+'/'+warm+'/'+cool
    if(!palettes.has(id)){
      if(palettes.size>=48)palettes.delete(palettes.keys().next().value)
      palettes.set(id,palette(model.materials,key,warm,cool))
    }
    const lut=palettes.get(id)
    const resolution=hero?Math.min(135,Math.max(74,u*1.76)):Math.min(91,Math.max(47,u*1.23))
    const n=Math.ceil(resolution*5.36/4)*4
    const pixels=n/5.36,ox=n*.5,oy=n*.62
    if(!buffers.has(n)){
      const image=new ImageData(n,n)
      if(buffers.size>=2)buffers.delete(buffers.keys().next().value)
      buffers.set(n,{image,rgba:new Uint32Array(image.data.buffer),z:new Float32Array(n*n).fill(-100)})
    }
    const buffer=buffers.get(n),{image,rgba,z}=buffer
    // All writes were within the last projected bounds. Clear only those
    // pixels before sharing the depth and colour buffer with the next actor.
    if(buffer.last){
      const {sx,sy,sw,sh}=buffer.last
      for(let i=sy*n+sx,end=i+sh*n;i<end;i+=n){
        z.fill(-100,i,i+sw)
        rgba.fill(0,i,i+sw)
      }
    }
    const box={x0:n,y0:n,x1:0,y1:0}
    const light=pose.load*22+pose.reach*43-illumination.shade*53+warm*17+cool*6
    for(const group of model.groups){
      if(group.role&&group.role!==kind)continue
      if(!group.role&&(group.name==='Blade'&&!hero&&kind!=='guard'||group.name==='Silk'&&!hero))continue
      transform(group,pose,vertices,ox,oy,pixels*pose.scale,light,box)
      fill(group,vertices,z,rgba,n,lut)
    }
    const sx=Math.max(0,Math.floor(box.x0)-2),sy=Math.max(0,Math.floor(box.y0)-2)
    const sw=Math.min(n,Math.ceil(box.x1)+3)-sx,sh=Math.min(n,Math.ceil(box.y1)+3)-sy
    buffer.last={sx,sy,sw,sh}
    // Keep the entire sword arc in the scratch buffer, but upload a tight
    // rectangle. Grow in blocks so small gestures do not resize the canvas.
    const tile=entry?.tile??document.createElement('canvas')
    if(!entry||entry.u!==u||tile.width<sw)tile.width=Math.ceil(sw/16)*16
    if(!entry||entry.u!==u||tile.height<sh)tile.height=Math.ceil(sh/16)*16
    const ctx=tile.getContext('2d',{willReadFrequently:true})
    ctx.putImageData(image,-sx,-sy,sx,sy,sw,sh)
    entry={tile,pose,light:illumination,sx:0,sy:0,sw,sh,ox:ox-sx,oy:oy-sy,pixels,moment,key,u,dir:a.dir,motion:a.motion,action:a.action}
    tiles.set(owner,entry)
    return entry
  }
}
