import {herbs} from './breeze.mjs'
import {CHUNK, TY, area, decorations} from './scenery.mjs'
import {rng,zoneAt} from './world.mjs'
import {paint} from './atlas.mjs'
import {arenaGround} from './realm-art.mjs'

// Patterns and all brush sizes are in world metres. Drawing them with the
// same origin in every cached block prevents a moving grid at the seams.
const TAU=Math.PI*2
function canvas(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}
function bestShift(data,W,H,axis){
  const lo=Math.floor((axis?H:W)*.34),hi=Math.floor((axis?H:W)*.66)
  let best=Math.floor((axis?H:W)*.5),minErr=Infinity
  const span=axis?W:H,step=Math.max(1,Math.floor(span/40))
  for(let s=lo;s<=hi;s+=2){
    let err=0
    for(let k=0;k<span;k+=step){
      const i1=(axis?0:k)*4+(axis?k:0)*W*4
      const i2=(axis?s:k)*4+(axis?k:s)*W*4
      const l1=data[i1]+data[i1+1]*2+data[i1+2]
      const l2=data[i2]+data[i2+1]*2+data[i2+2]
      err+=Math.abs(l1-l2)
    }
    if(err<minErr){minErr=err;best=s}
  }
  return best
}
function seamlessCanvas(cut,W,H){
  const q=cut.getContext('2d')
  const img=q.getImageData?.(0,0,W,H)
  if(!img?.data)return cut
  const src=img.data
  const shiftX=bestShift(src,W,H,0),shiftY=bestShift(src,W,H,1)
  const bx=Math.min(104,Math.floor(shiftX*.6),Math.floor((W-shiftX)*.6))
  const by=Math.min(68,Math.floor(shiftY*.6),Math.floor((H-shiftY)*.6))
  const tmp=new Uint8ClampedArray(src.length)
  // Horizontal toroidal cross-fade keeps the wrap seam continuous with zero mirror axis.
  for(let y=0;y<H;y++){
    const row=y*W*4
    for(let x=0;x<W;x++){
      const d=Math.min(x,W-1-x)
      const dst=row+x*4
      if(d>=bx){
        tmp[dst]=src[dst];tmp[dst+1]=src[dst+1];tmp[dst+2]=src[dst+2];tmp[dst+3]=255
      }else{
        const wx=.5-.5*Math.cos(Math.PI*d/bx)
        const si=row+((x+shiftX)%W)*4
        tmp[dst]=src[si]+(src[dst]-src[si])*wx
        tmp[dst+1]=src[si+1]+(src[dst+1]-src[si+1])*wx
        tmp[dst+2]=src[si+2]+(src[dst+2]-src[si+2])*wx
        tmp[dst+3]=255
      }
    }
  }
  // Vertical toroidal cross-fade + subtle periodic low-frequency brightness mottling.
  const out=new Uint8ClampedArray(src.length)
  for(let y=0;y<H;y++){
    const d=Math.min(y,H-1-y)
    const wy=d>=by?1:.5-.5*Math.cos(Math.PI*d/by)
    const sy=(y+shiftY)%H
    const cy1=Math.cos(TAU*y/H-.4),cy2=TAU*y/H
    const row=y*W*4,srow=sy*W*4
    for(let x=0;x<W;x++){
      const dst=row+x*4,si=srow+x*4
      const mod=1+.032*Math.sin(TAU*x/W+.7)*cy1+.018*Math.sin(TAU*2*x/W-cy2+1.9)
      const r=wy===1?tmp[dst]:tmp[si]+(tmp[dst]-tmp[si])*wy
      const g=wy===1?tmp[dst+1]:tmp[si+1]+(tmp[dst+1]-tmp[si+1])*wy
      const b=wy===1?tmp[dst+2]:tmp[si+2]+(tmp[dst+2]-tmp[si+2])*wy
      out[dst]=r*mod;out[dst+1]=g*mod;out[dst+2]=b*mod;out[dst+3]=255
    }
  }
  img.data.set(out)
  q.putImageData(img,0,0)
  return cut
}
function pattern(img,sx,sy,w,shade){
  const W=748,H=488
  const cut=canvas(W,H),q=cut.getContext('2d')
  q.drawImage(img,sx*768+10,sy*512+12,W,H,0,0,W,H)
  if(shade){q.fillStyle=shade;q.fillRect(0,0,W,H)}
  const seamless=seamlessCanvas(cut,W,H)
  const tile=q.createPattern(seamless,'repeat')
  tile.setTransform(new DOMMatrix().scale(w/W,w/W))
  return tile
}
function materials(img){
  const result={}
  for(const [name,sx,sy,w,shade] of [
    ['grass',0,0,12],['earth',1,0,11],['stone',0,1,10],['water',1,1,13],
    ['sand',1,0,14,'#eea44b78'],['ice',0,1,16,'#bbdef7b8'],['snow',1,0,12,'#e4eef4c9'],
    ['mire',0,0,14,'#15474576'],['sea',1,1,18,'#11759275'],['ash',0,1,11,'#2e1716a0'],
    ['beach',1,0,16,'#f3db9380'],['wood',1,0,5,'#4b23059c']
  ]){
    // Generate each biome's texture on first use, including secondary water
    // and dungeon floor patterns that aren't needed at the ferry.
    let tile
    Object.defineProperty(result,name,{get:()=>tile??=pattern(img,sx,sy,w,shade)})
  }
  return result
}
function stroke(c,points,w,color){
  c.strokeStyle=color;c.lineCap='round';c.lineJoin='round'
  c.lineWidth=w;c.beginPath()
  for(const p of points)c.lineTo(p.x,p.y)
  c.stroke()
}
function fillOval(c,x,y,w,h,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.fill()
}
function wash(c,x,y,r,inside,outside){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,inside);g.addColorStop(1,outside)
  fillOval(c,x,y,r,r,g)
}
const baseStyle={he:'grass',sha:'sand',ze:'mire',xue:'snow',hai:'beach',ku:'ash',ta:'ice',yan:'stone',trial:'stone',gu:'grass',chao:'mire'}
const accents={he:'#e4b84933',sha:'#af27073d',ze:'#77bf9078',xue:'#6395de50',hai:'#7abd5e60',
  ku:'#ff53136d',ta:'#e8fdff74',yan:'#42d3c85f',trial:'#16142796',gu:'#60f6bf49',chao:'#811b8a68'}
function planks(c,b,t) {
  c.save()
  c.translate(b.x,b.y)
  const horiz=b.w>b.h
  if(!horiz)c.rotate(Math.PI/2)
  const w=Math.max(b.w,b.h),h=Math.min(b.w,b.h)
  c.fillStyle='#191816a8';c.fillRect(-w*.5+.3,-h*.5+.45,w,h)
  c.fillStyle=b.wood?t.wood:t.stone
  c.fillRect(-w*.5,-h*.5,w,h)
  const n=Math.ceil(w/(b.wood?.44:1.1))
  for(let i=0;i<n;i++){
    const x=-w*.5+w*i/n
    c.fillStyle=i%3?'#fce0b522':'#39261d22';c.fillRect(x,-h*.5,w/n,h)
    c.fillStyle='#190f0988';c.fillRect(x,-h*.5,.047,h)
    c.fillStyle='#ffffeb66';c.fillRect(x+.048,-h*.5,.032,h)
    if(b.wood)for(const s of [-1,1])fillOval(c,x+.2,s*(h*.5-.42),.04,.04,'#26160c')
  }
  for(const s of [-1,1]){
    c.fillStyle=b.wood?'#452c1c':'#58554e';c.fillRect(-w*.5,s*(h*.5-.13)-.12,w,.3)
    c.fillStyle=b.wood?'#d0995c':'#dfd8bd';c.fillRect(-w*.5,s*(h*.5-.13)-.13,w,.08)
  }
  c.restore()
}
// Scatter small stones and grass along deterministic positions on each bank.
// The same segment yields the same placements in both neighbouring chunks.
function verge(c,art,m,shape,x,y,river){
  for(let i=1;i<shape.points.length;i++){
    const a=shape.points[i-1],b=shape.points[i],d=Math.hypot(b.x-a.x,b.y-a.y)
    if(d<.5)continue
    const u=(b.x-a.x)/d,v=(b.y-a.y)/d
    const cx=x+CHUNK/2,cy=y+CHUNK/2
    for(const sign of [-1,1]){
      const off=(shape.w/2+.17)*sign
      const along=(cx-a.x)*u+(cy-a.y)*v,across=(cx-a.x)*v-(cy-a.y)*u+off
      if(Math.abs(across)>15||along<-15||along>d+15)continue
      const rate=river?.48:.38
      const last=Math.min(d,along+15)
      for(let n=Math.max(0,Math.floor((along-15)/rate));n*rate<last;n++){
        const r=rng(a.x*139+a.y*451+n*7829+sign*3999)
        const p=n*rate,w=off+(r()-.5)*1.1
        const xx=a.x+u*p-v*w,yy=a.y+v*p+u*w
        if(xx<x-2||xx>x+CHUNK+2||yy<y-2||yy>y+CHUNK+3)continue
        if(m.cities.some(f=>Math.abs(f.x-xx)<f.w/2&&Math.abs(f.y-yy)<f.h/2))continue
        const q=r()
        if(!river&&q<.48){
          fillOval(c,xx,yy,.05+r()*.12,.05+r()*.08,q<.24?'#30301577':'#a4845499')
          continue
        }
        const type=river?(q<.68?'stones':'reeds'):q<.76?'bush':q<.88?'flower':'stones'
        const size=river?.8+r()*1.2:.25+r()*.69
        c.save();c.translate(xx,yy);c.scale(1,1/TY)
        paint(c,art,type,0,0,size,sign===-1)
        c.restore()
      }
    }
  }
}
function groundBlock(m,art,t,ix,iy,objects,rs=48,rt=Math.round(rs*TY)){
  const x=ix*CHUNK,y=iy*CHUNK,margin=2
  const block=canvas(CHUNK*rs+margin*2,CHUNK*rt+margin*2)
  const c=block.getContext('2d',{alpha:false})
  c.setTransform(rs,0,0,rt,margin-x*rs,margin-y*rt)
  const near=(p,rx,ry=rx)=>p.x+rx>=x-2&&p.x-rx<=x+CHUNK+2&&p.y+ry>=y-2&&p.y-ry<=y+CHUNK+2
  const intersects=p=>p.x0<x+CHUNK+3&&p.x1>x-3&&p.y0<y+CHUNK+3&&p.y1>y-3
  const roads=m.roads.filter(intersects),rivers=m.rivers.filter(intersects)
  const ponds=m.pools.filter(p=>near(p,p.rx,p.ry))
  const towns=m.settlements.filter(p=>near(p,p.r))
  const forts=m.cities.filter(p=>near(p,p.w/2+6,p.h/2+6))
  c.fillStyle=t[baseStyle[m.id]]
  c.fillRect(x-1,y-1,CHUNK+2,CHUNK+2)
  for(let ax=ix-1;ax<=ix+1;ax++)for(let ay=iy-1;ay<=iy+1;ay++){
    const random=rng(ax*971+ay*89289+9)
    for(let q=0;q<9;q++){
      const p={x:(ax+random())*CHUNK,y:(ay+random())*CHUNK},r=4+random()*9
      if(near(p,r))wash(c,p.x,p.y,r,q%3===0?'#06192d40':accents[m.id],'#29484800')
    }
  }
  for(const a of m.plots)if(near(a,a.w/2,a.h/2)){
    c.fillStyle=t.earth;c.fillRect(a.x-a.w/2,a.y-a.h/2,a.w,a.h)
    for(let i=1;i<a.w;i+=1.1){
      c.fillStyle='#483012a0';c.fillRect(a.x-a.w/2+i,a.y-a.h/2,.22,a.h)
      for(let j=1;j<a.h;j+=1.3){
        const f={x:a.x-a.w/2+i,y:a.y-a.h/2+j}
        if(near(f,1))paint(c,art,'wheat',f.x,f.y,1.6,Math.floor(j+i)%2===0)
      }
    }
  }
  for(const a of towns){
    fillOval(c,a.x,a.y,a.r*.83,a.r*.77,t.earth)
    if(['village','city','forge','port'].includes(a.style))fillOval(c,a.x,a.y,a.r*.64,a.r*.62,t.stone)
  }
  for(const a of forts){
    c.fillStyle=t.stone;c.fillRect(a.x-a.w/2,a.y-a.h/2,a.w,a.h)
    // Overlap radial weathering washes across neighbouring chunks to avoid edge seams.
    for(let ax=ix-1;ax<=ix+1;ax++)for(let ay=iy-1;ay<=iy+1;ay++){
      const rFort=rng(ax*131+ay*997+37)
      for(let q=0;q<6;q++){
        const px=(ax+rFort())*CHUNK,py=(ay+rFort())*CHUNK
        const rad=3+rFort()*5.5
        if(!near({x:px,y:py},rad))continue
        if(Math.abs(px-a.x)>a.w/2+rad||Math.abs(py-a.y)>a.h/2+rad)continue
        const edgeDist=Math.min(a.w/2-Math.abs(px-a.x),a.h/2-Math.abs(py-a.y))
        const axisDist=Math.min(Math.abs(px-a.x),Math.abs(py-a.y))
        if(edgeDist<11)wash(c,px,py,rad,'#26342048','#26342000')
        else if(axisDist<12)wash(c,px,py,rad,'#dfccaa28','#dfccaa00')
        else wash(c,px,py,rad,q%2?'#1c202326':'#c8b5901c','#00000000')
      }
    }
    const rDot=rng(ix*193+iy*617+19)
    for(let q=0;q<14;q++){
      const px=x+rDot()*CHUNK,py=y+rDot()*CHUNK
      if(Math.abs(px-a.x)>a.w/2-1||Math.abs(py-a.y)>a.h/2-1)continue
      fillOval(c,px,py,.35+rDot()*.7,.22+rDot()*.45,q%3?'#23262022':'#d9caa81c')
    }
  }
  for(const a of roads){
    stroke(c,a.points,a.w+1.1,'#9f875813')
    stroke(c,a.points,a.w+.35,'#2b1c0a31')
    stroke(c,a.points,a.w,t.earth)
    if(a.w>=5.5)stroke(c,a.points,a.w-.48,t.stone)
    stroke(c,a.points,a.w-.86,'#f6ce8430')
    if(m.id==='ku'){
      stroke(c,a.points,1.46,'#363035')
      stroke(c,a.points,1.32,'#905831')
      stroke(c,a.points,1.05,'#40291b')
    }
  }
  for(const a of roads)verge(c,art,m,a,x,y,false)
  for(const a of towns.filter(a=>a.style!=='city')){
    // Blend the village square into the approaches with an inner stone apron.
    fillOval(c,a.x,a.y,a.r*.56,a.r*.51,t.stone)
    c.lineWidth=.08;c.strokeStyle='#dcc89b44';c.stroke()
  }
  for(const a of m.camps)if(a.dense&&near(a,6))wash(c,a.x,a.y,6,'#bc854aab','#7c493400')
  if(m.mode!=='field')arenaGround(c,m,t)
  // Shore, sunlit shallows and deep channel, then bridges above the water.
  const water=m.region==='xue'?t.ice:m.region==='hai'?t.sea:t.water
  for(const [d,color] of [[1.1,'#4234277b'],[.7,'#ad9f7d'],[.33,'#595747'],[0,water],[-.38,'#baf4cf2c'],[-1.4,water]]){
    for(const a of rivers)stroke(c,a.points,a.w+2*d,color)
    for(const p of ponds)fillOval(c,p.x,p.y,p.rx+d,p.ry+d,color)
  }
  for(const a of rivers)verge(c,art,m,a,x,y,true)
  for(const b of m.bridges)if(b.wood&&near(b,b.w/2,b.h/2))planks(c,b,t)
  for(const p of objects)if(p.bake){
    fillOval(c,p.x,p.y,p.w*.43,p.w*.22,'#20170f44')
    c.save();c.translate(p.x,p.y);c.scale(1,1/TY)
    paint(c,art,p.type,0,0,p.w,p.flip)
    c.restore()
  }
  const random=rng(ix*522+iy*8011)
  const autumn=zoneAt(m,{x:x+8,y:y+8})?.biome==='ginkgo'
  for(let i=0;i<(autumn?530:130);i++){
    const dx=random()*CHUNK,dy=random()*CHUNK
    const r=.025+random()*.067
    fillOval(c,x+dx,y+dy,r*1.4,r*.67,autumn?(i%2?'#f3ae2da0':'#ffc842bb'):(i%2?'#ebcf8055':'#1e220d55'))
  }
  return block
}

export function landscape(art){
  const ground=materials(art.ground)
  const cache=new Map()
  let map,cachedRs=48,capacity=96
  function block(m,i,j){
    const k=j*1024+i
    let data=cache.get(k)
    if(!data){
      const props=decorations(m,i,j)
      for(const p of props){
        const dx=p.x-i*CHUNK,dy=p.y-j*CHUNK
        const live=(herbs.has(p.type)&&p.w>1.12)||p.type==='lotus'
        p.bake=!live&&p.w<2.5&&dx>p.w&&dx<CHUNK-p.w&&dy>p.w*2&&dy<CHUNK-.5
      }
      data={props:props.filter(p=>!p.bake),details:props.filter(p=>p.bake)}
    }else cache.delete(k)
    cache.set(k,data)
    while(cache.size>capacity)cache.delete(cache.keys().next().value)
    return data
  }
  function drawGround(ctx,c){
    const m=c.m
    const targetDpr=Math.min(Math.max(1,c.dpr||1),1.5)
    const rs=Math.round(48*targetDpr),rt=Math.round(rs*TY)
    if(m!==map||rs!==cachedRs){map=m;cachedRs=rs;cache.clear()}
    const {x0,x1,y0,y1}=area(c,16)
    capacity=Math.max(96,(x1-x0+3)*(y1-y0+1)+8)
    const items=[]
    for(let y=y0;y<=y1;y++)for(let x=Math.max(0,x0-1);x<=Math.min(x1+1,m.width/CHUNK-1);x++){
      const b=block(m,x,y),px=c.ox+x*CHUNK*c.u,py=c.oy+y*CHUNK*c.u*TY
      const w=c.u*CHUNK,h=w*TY
      if(px<c.w&&px+w>=0&&py<c.h&&py+h>=0){
        // A tree can protrude into view from an adjacent block. Keep its
        // world position, but wait until the floor itself is visible to paint.
        if(!b.canvas){
          b.canvas=groundBlock(m,art,ground,x,y,b.details,rs,rt)
          b.details=null
        }
        ctx.drawImage(b.canvas,2,2,b.canvas.width-4,b.canvas.height-4,px-.36,py-.36,w+.72,h+.72)
      }
      items.push(...b.props)
    }
    return items
  }
  drawGround.warm=(c,dirX=0,dirY=0,budgetMs=1)=>{
    const m=c?.m
    if(!m||m!==map)return 0
    const start=typeof performance!=='undefined'?performance.now():Date.now()
    const {x0,x1,y0,y1}=area(c,16)
    const rs=cachedRs,rt=Math.round(rs*TY)
    const w=c.u*CHUNK,h=w*TY
    const midX=(x0+x1)*.5+dirX*1.5,midY=(y0+y1)*.5+dirY*1.5
    const todo=[]
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const px=c.ox+x*CHUNK*c.u,py=c.oy+y*CHUNK*c.u*TY
      if(!(px<c.w&&px+w>=0&&py<c.h&&py+h>=0))continue
      const b=cache.get(y*1024+x)
      if(b?.canvas)continue
      todo.push([Math.hypot(x-midX,y-midY),x,y])
    }
    todo.sort((a,b)=>a[0]-b[0])
    let baked=0
    for(let i=0;i<todo.length;i++){
      const [,x,y]=todo[i]
      const b=block(m,x,y)
      if(!b.canvas){
        b.canvas=groundBlock(m,art,ground,x,y,b.details,rs,rt)
        b.details=null
        baked++
        if(baked>=1)break
      }
      const now=typeof performance!=='undefined'?performance.now():Date.now()
      if(now-start>=budgetMs)break
    }
    return baked
  }
  return drawGround
}
