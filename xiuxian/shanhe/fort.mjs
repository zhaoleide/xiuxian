import {project,TY,VY} from './scenery.mjs'
import {paint} from './atlas.mjs'

const TAU=Math.PI*2
let wallTile,wallSource
function wallHash(i){
  const v=Math.sin(i*127.1+311.7)*43758.5453
  return v-Math.floor(v)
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
      err+=Math.abs((data[i1]+data[i1+1]*2+data[i1+2])-(data[i2]+data[i2+1]*2+data[i2+2]))
    }
    if(err<minErr){minErr=err;best=s}
  }
  return best
}
function stoneTile(art){
  if(wallTile&&wallSource===art.ground)return wallTile
  wallSource=art.ground
  const W=744,H=493
  const c=document.createElement('canvas')
  c.width=W;c.height=H
  const q=c.getContext('2d')
  q.drawImage(art.ground,8,520,W,H,0,0,W,H)
  // Subtle warm granite tone shift to harmonize walls with the HD South Gate.
  q.fillStyle='#c9b99c22';q.fillRect(0,0,W,H)
  const img=q.getImageData?.(0,0,W,H)
  if(img?.data){
    const src=img.data
    const shiftX=bestShift(src,W,H,0),shiftY=bestShift(src,W,H,1)
    const bx=Math.min(96,Math.floor(shiftX*.55),Math.floor((W-shiftX)*.55))
    const by=Math.min(64,Math.floor(shiftY*.55),Math.floor((H-shiftY)*.55))
    const tmp=new Uint8ClampedArray(src.length)
    for(let y=0;y<H;y++){
      const row=y*W*4
      for(let x=0;x<W;x++){
        const d=Math.min(x,W-1-x),dst=row+x*4
        if(d>=bx){tmp[dst]=src[dst];tmp[dst+1]=src[dst+1];tmp[dst+2]=src[dst+2];tmp[dst+3]=255}
        else{
          const wx=.5-.5*Math.cos(Math.PI*d/bx),si=row+((x+shiftX)%W)*4
          tmp[dst]=src[si]+(src[dst]-src[si])*wx
          tmp[dst+1]=src[si+1]+(src[dst+1]-src[si+1])*wx
          tmp[dst+2]=src[si+2]+(src[dst+2]-src[si+2])*wx
          tmp[dst+3]=255
        }
      }
    }
    const out=new Uint8ClampedArray(src.length)
    for(let y=0;y<H;y++){
      const d=Math.min(y,H-1-y),wy=d>=by?1:.5-.5*Math.cos(Math.PI*d/by)
      const row=y*W*4,srow=((y+shiftY)%H)*W*4
      for(let x=0;x<W;x++){
        const dst=row+x*4,si=srow+x*4
        const mod=1+.028*Math.sin(TAU*x/W+.5)*Math.cos(TAU*y/H-.3)
        out[dst]=(wy===1?tmp[dst]:tmp[si]+(tmp[dst]-tmp[si])*wy)*mod
        out[dst+1]=(wy===1?tmp[dst+1]:tmp[si+1]+(tmp[dst+1]-tmp[si+1])*wy)*mod
        out[dst+2]=(wy===1?tmp[dst+2]:tmp[si+2]+(tmp[dst+2]-tmp[si+2])*wy)*mod
        out[dst+3]=255
      }
    }
    img.data.set(out)
    q.putImageData(img,0,0)
  }
  wallTile=c
  return wallTile
}
function masonry(ctx,art,x,y,w,h,u,shade,ox=0,oy=0){
  ctx.save()
  ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip()
  const tile=stoneTile(art)
  const tw=7.2*u,th=tw*.62
  const startX=ox+Math.floor((x-ox)/tw)*tw
  const startY=oy+Math.floor((y-oy)/th)*th
  for(let j=startY;j<y+h;j+=th)for(let i=startX;i<x+w;i+=tw){
    ctx.drawImage(tile,i,j,tw+.6,th+.6)
  }
  if(shade){ctx.fillStyle=shade;ctx.fillRect(x,y,w,h)}
  ctx.restore()
}
function merlon(ctx,art,dx,dy,bw,bh,u,ox,oy,seed,outer){
  const mh=u*.5
  // Cast directional shadow onto the patrol walkway behind/beside each merlon.
  ctx.fillStyle='#14161a58'
  ctx.fillRect(dx+u*.08,dy-mh*.25,bw+u*.1,bh+mh*.42)
  // Beveled dark side/front drop face.
  ctx.fillStyle='#3b3732'
  ctx.fillRect(dx,dy-mh,bw,bh+mh)
  // Stone-textured merlon face & top block.
  masonry(ctx,art,dx,dy-mh,bw,bh+mh,u*.72,'#b8aa9328',ox,oy)
  const tone=wallHash(seed)
  ctx.fillStyle=tone>.65?'#dfd2b81f':tone<.32?'#2c38292b':'#00000000'
  ctx.fillRect(dx,dy-mh,bw,bh+mh)
  // Right & bottom bevel depth.
  ctx.fillStyle='#25221f88'
  ctx.fillRect(dx+bw-Math.max(1.5,u*.05),dy-mh,Math.max(1.5,u*.05),bh+mh)
  ctx.fillRect(dx,dy+bh-Math.max(1.5,u*.05),bw,Math.max(1.5,u*.05))
  // Recessed arrow slit / weathering niche on outer merlons.
  if(outer&&bw>u*.55){
    const sw=Math.max(2,u*.09),sh=Math.max(3,bh*.32)
    ctx.fillStyle='#23201dcb'
    ctx.fillRect(dx+(bw-sw)*.5,dy-mh*.55,sw,sh)
    ctx.fillStyle='#d2c4a644'
    ctx.fillRect(dx+(bw-sw)*.5+sw,dy-mh*.55,1,sh)
  }
  // Overhanging beveled granite coping stone cap.
  const lip=Math.max(1.5,u*.035)
  const cap=ctx.createLinearGradient(0,dy-mh-lip,0,dy-mh+bh)
  cap.addColorStop(0,'#cec2a9');cap.addColorStop(.55,'#9e9381');cap.addColorStop(1,'#6d665a')
  ctx.fillStyle=cap
  ctx.fillRect(dx-lip,dy-mh,bw+lip*2,bh*.88)
  masonry(ctx,art,dx-lip,dy-mh,bw+lip*2,bh*.88,u*.65,'#e5d6b834',ox,oy)
  ctx.fillStyle='#ede3cb8f'
  ctx.fillRect(dx-lip,dy-mh,bw+lip*2,Math.max(1.3,u*.035))
  ctx.fillStyle='#2a2621a8'
  ctx.fillRect(dx-lip,dy-mh+bh*.88,bw+lip*2,Math.max(1.5,u*.04))
}
function bastion(ctx,art,cx,cy,bw,bh,topHt,u,ox,oy){
  const x=cx-bw/2,y=cy-bh/2,fy=y+bh,upper=y-topHt
  // Soft ground-foot ambient occlusion gradient matching horizontal wall blocks.
  const foot=ctx.createLinearGradient(0,fy-u*.05,0,fy+u*.58)
  foot.addColorStop(0,'#090e12b8');foot.addColorStop(.45,'#0c12145e');foot.addColorStop(1,'#0c121400')
  ctx.fillStyle=foot
  ctx.fillRect(x-u*.08,fy-u*.05,bw+u*.16,u*.63)
  // Front wall elevation.
  const grad=ctx.createLinearGradient(0,fy-topHt,0,fy)
  grad.addColorStop(0,'#5a5349');grad.addColorStop(.25,'#877d6d');grad.addColorStop(.8,'#585249');grad.addColorStop(1,'#2c2e2c')
  ctx.fillStyle=grad;ctx.fillRect(x,fy-topHt,bw,topHt)
  masonry(ctx,art,x,fy-topHt,bw,topHt,u,'#1b1a223d',ox,oy)
  // Corner stone quoins.
  const courses=10
  for(let i=0;i<courses;i++){
    const qy=fy-topHt+i*(topHt/courses),qh=topHt/courses
    const qw=u*(i%2?.48:.34)
    ctx.fillStyle=i%2?'#c7bca432':'#a4988022'
    ctx.fillRect(x,qy,qw,qh-1)
    ctx.fillRect(x+bw-qw,qy,qw,qh-1)
    ctx.fillStyle='#1d1c1966'
    ctx.fillRect(x,qy+qh-1,bw,1)
  }
  // Overhanging stone cornice.
  ctx.fillStyle='#24221fb8';ctx.fillRect(x-u*.06,upper+bh-u*.02,bw+u*.12,u*.18)
  ctx.fillStyle='#a89d88';ctx.fillRect(x-u*.08,upper+bh-u*.18,bw+u*.16,u*.18)
  ctx.fillStyle='#dfd5be88';ctx.fillRect(x-u*.08,upper+bh-u*.18,bw+u*.16,Math.max(1.4,u*.04))
  // Sloped base plinth matching horizontal wall plinthH.
  const plinthH=u*.42
  const pl=ctx.createLinearGradient(0,fy-plinthH,0,fy)
  pl.addColorStop(0,'#8d8372');pl.addColorStop(.5,'#645e53');pl.addColorStop(1,'#3a3c35')
  ctx.fillStyle=pl;ctx.fillRect(x-u*.04,fy-plinthH,bw+u*.08,plinthH)
  masonry(ctx,art,x-u*.04,fy-plinthH,bw+u*.08,plinthH,u*.82,'#28312344',ox,oy)
  ctx.fillStyle='#dcd0b366';ctx.fillRect(x-u*.04,fy-plinthH,bw+u*.08,Math.max(1.3,u*.035))
  // Top deck.
  masonry(ctx,art,x,upper,bw,bh,u,'#e4cca024',ox,oy)
  ctx.fillStyle='#17191d42';ctx.fillRect(x,upper,bw,u*.35)
  // Corner merlon caps around perimeter.
  const mw=u*.72,mh=u*.36
  for(const sx of [0,1])for(const sy of [0,1]){
    merlon(ctx,art,x+sx*(bw-mw),upper+sy*(bh-mh),mw,mh,u,ox,oy,Math.round(cx*7+cy*3+sx*11+sy*23),sy===1)
  }
}
function block(ctx,art,x,y,w,h,topHt,u,across,ox=0,oy=0){
  const fy=y+h,upper=y-topHt
  // Soft ground-foot ambient occlusion shadow strip below the wall.
  if(across){
    const foot=ctx.createLinearGradient(0,fy-u*.05,0,fy+u*.58)
    foot.addColorStop(0,'#090e12b8');foot.addColorStop(.45,'#0c12145e');foot.addColorStop(1,'#0c121400')
    ctx.fillStyle=foot
    ctx.fillRect(x,fy-u*.05,w,u*.63)
    // Front battered stone elevation.
    const wall=ctx.createLinearGradient(0,fy-topHt,0,fy)
    wall.addColorStop(0,'#45403b');wall.addColorStop(.16,'#8a806f')
    wall.addColorStop(.68,'#686257');wall.addColorStop(.92,'#3f433c');wall.addColorStop(1,'#262b26')
    ctx.fillStyle=wall;ctx.fillRect(x,fy-topHt,w,topHt)
    masonry(ctx,art,x,fy-topHt,w,topHt,u,'#1d1c233a',ox,oy)
    // Subtle staggered ashlar block tonal variation & recessed mortar lines.
    const rows=9,rh=topHt/rows
    for(let i=0;i<rows;i++){
      const ry=fy-topHt+i*rh
      ctx.fillStyle='#191c1c80';ctx.fillRect(x,ry,w,1)
      ctx.fillStyle='#dcd1b434';ctx.fillRect(x,ry+1,w,1)
      for(let j=0,col=0;j<w;j+=u*1.32,col++){
        const bx=x+j+(i%2)*u*.62
        if(bx<x+w){
          const bw=Math.min(u*1.32,x+w-bx)
          const v=wallHash(i*53+col*19+Math.round(ox*.03))
          if(v>.62){ctx.fillStyle='#e4d8bb14';ctx.fillRect(bx,ry+1,bw,rh-1)}
          else if(v<.24){ctx.fillStyle='#242b231e';ctx.fillRect(bx,ry+1,bw,rh-1)}
          ctx.fillStyle='#1717165c';ctx.fillRect(bx,ry,1.3,rh)
        }
      }
    }
    // Projecting architectural stone buttress piers spaced along horizontal walls.
    if(w>u*12){
      const spacing=u*11.5,count=Math.max(1,Math.floor(w/spacing))
      for(let b=1;b<count;b++){
        const px=x+(w*b)/count-u*.58,pw=u*1.16
        ctx.fillStyle='#1216194a';ctx.fillRect(px+pw,fy-topHt+u*.15,u*.24,topHt)
        masonry(ctx,art,px,fy-topHt+u*.08,pw,topHt-u*.08,u*.95,'#c7b89c1c',ox,oy)
        ctx.fillStyle='#e6dbc140';ctx.fillRect(px,fy-topHt+u*.08,Math.max(2,u*.08),topHt-u*.08)
        ctx.fillStyle='#26231fa0';ctx.fillRect(px+pw-Math.max(2,u*.08),fy-topHt+u*.08,Math.max(2,u*.08),topHt-u*.08)
        ctx.fillStyle='#8c816f';ctx.fillRect(px-u*.06,fy-topHt+u*.04,pw+u*.12,u*.15)
        ctx.fillStyle='#dfd4ba85';ctx.fillRect(px-u*.06,fy-topHt+u*.04,pw+u*.12,1.5)
      }
    }
    // Sloped base plinth course & subtle mossy rubble grass tufts along wall foot.
    const plinthH=u*.42
    const pl=ctx.createLinearGradient(0,fy-plinthH,0,fy)
    pl.addColorStop(0,'#8d8372');pl.addColorStop(.5,'#645e53');pl.addColorStop(1,'#3a3c35')
    ctx.fillStyle=pl;ctx.fillRect(x,fy-plinthH,w,plinthH)
    masonry(ctx,art,x,fy-plinthH,w,plinthH,u*.82,'#28312344',ox,oy)
    ctx.fillStyle='#dcd0b366';ctx.fillRect(x,fy-plinthH,w,Math.max(1.3,u*.035))
    for(let gx=u*.6;gx<w-u*.6;gx+=u*1.7){
      const r=wallHash(Math.round(x+gx))
      if(r>.52){
        ctx.fillStyle=r>.78?'#46582a99':'#36342a99'
        ctx.beginPath();ctx.ellipse(x+gx,fy+u*.03,u*(.12+.14*(r-.5)),u*.065,0,0,TAU);ctx.fill()
      }
    }
    // Carved projecting stone cornice ledge beneath parapet top.
    ctx.fillStyle='#1f1e1cba';ctx.fillRect(x,upper+h-u*.01,w,u*.2)
    ctx.fillStyle='#a89d86';ctx.fillRect(x,upper+h-u*.16,w,u*.16)
    ctx.fillStyle='#e2d7bc8a';ctx.fillRect(x,upper+h-u*.16,w,Math.max(1.4,u*.035))
  }else{
    // Subtle outer shadow along vertical side walls.
    const edge=ctx.createLinearGradient(x-u*.45,0,x,0)
    edge.addColorStop(0,'#0b111400');edge.addColorStop(1,'#0b111455')
    ctx.fillStyle=edge;ctx.fillRect(x-u*.45,upper,u*.45,h)
  }
  // Warm sunlit flagstone parapet walkway with worn central patrol path.
  masonry(ctx,art,x,upper,w,h,u,'#e3c89a22',ox,oy)
  if(across){
    const path=ctx.createLinearGradient(0,upper,0,upper+h)
    path.addColorStop(0,'#1c1b184e');path.addColorStop(.2,'#e5d3af1e')
    path.addColorStop(.5,'#eadab829');path.addColorStop(.8,'#1c1b1820');path.addColorStop(1,'#18181762')
    ctx.fillStyle=path;ctx.fillRect(x,upper,w,h)
  }else{
    const path=ctx.createLinearGradient(x,0,x+w,0)
    path.addColorStop(0,'#1c1b1852');path.addColorStop(.24,'#e5d3af18')
    path.addColorStop(.5,'#eadab82a');path.addColorStop(.78,'#1c1b1822');path.addColorStop(1,'#1a191758')
    ctx.fillStyle=path;ctx.fillRect(x,upper,w,h)
  }
  // Continuous low stone parapet breastwork base so merlons stay visually connected.
  const bBase=u*.24
  for(const side of [0,1]){
    if(across){
      const by=upper+side*(h-u*.38)
      masonry(ctx,art,x,by-bBase,w,u*.38+bBase,u*.7,'#857a6830',ox,oy)
      ctx.fillStyle='#cbc0a866';ctx.fillRect(x,by-bBase,w,1.3)
      ctx.fillStyle='#29262288';ctx.fillRect(x,by+u*.38,w,1.6)
    }else{
      const bx=x+side*(w-u*.52)
      masonry(ctx,art,bx,upper,u*.52,h,u*.7,'#857a6830',ox,oy)
      ctx.fillStyle='#cbc0a855';ctx.fillRect(bx,upper,1.3,h)
      ctx.fillStyle='#29262288';ctx.fillRect(bx+u*.52,upper,1.6,h)
    }
  }
  // Textured 3D stone battlements (merlons).
  const pitch=1.48*u*(across?1:TY)
  for(const side of [0,1]){
    const span=across?w:h
    const n=Math.max(1,Math.floor(span/pitch)),d=span/n
    for(let i=0;i<n;i++){
      const dx=x+(across?i*d:side*(w-u*.52)),dy=upper+(across?side*(h-u*.38):i*d)
      const bw=across?d*.69:u*.52,bh=across?u*.38:d*.69
      merlon(ctx,art,dx,dy,bw,bh,u,ox,oy,i*17+side*71+Math.round(ox*.05),across&&side===1)
    }
  }
}
export function parapets(ctx,c,art) {
  const u=c.u
  const origin=project(c,{x:0,y:0},0)
  for(const city of c.m.cities){
    const {x,y,w,h}=city
    const topHt=4*VY*u
    const walk=(cx,cy,width,height,across)=>{
      const q=project(c,{x:cx,y:cy},0),bw=width*u,bh=height*u*TY
      if(q.x+bw/2<0||q.x-bw/2>c.w||q.y+bh/2+u<0||q.y-bh/2-u*6>c.h)return
      block(ctx,art,q.x-bw/2,q.y-bh/2,bw,bh,topHt,u,across,origin.x,origin.y)
    }
    for(const s of [-1,1])for(const d of [-1,1]){
      walk(x+d*(w/4+3.5),y+s*h/2,w/2-7,6,true)
      walk(x+s*w/2,y+d*(h/4+3.5),6,h/2-7,false)
    }
    // Reinforced corner stone bastion piers locking horizontal and vertical walls together.
    for(const sx of [-1,1])for(const sy of [-1,1]){
      const q=project(c,{x:x+sx*w/2,y:y+sy*h/2},0)
      const bw=6.8*u,bh=6.2*u*TY
      if(q.x+bw/2<0||q.x-bw/2>c.w||q.y+bh/2+u<0||q.y-bh/2-u*6>c.h)continue
      bastion(ctx,art,q.x,q.y,bw,bh,topHt,u,origin.x,origin.y)
    }
  }
  for(const {x,y,s} of c.m.ramps){
    const originRamp=project(c,{x,y},0)
    if(originRamp.x< -12*u||originRamp.x>c.w+12*u||originRamp.y< -3*u||originRamp.y>c.h+7*u)continue
    for(let n=0;n<18;n++){
      const q=project(c,{x:x-s*(10.7-.5*n),y},n*4/18)
      const sw=.62*u,sh=5*u*TY
      // Tread cast shadow & side cheek wall.
      ctx.fillStyle='#24221e88';ctx.fillRect(q.x-sw*.5,q.y-sh*.5,sw,sh+.26*u)
      // Stone textured step tread.
      const tread=ctx.createLinearGradient(q.x-sw*.5,0,q.x+sw*.5,0)
      tread.addColorStop(0,'#cec2a7');tread.addColorStop(.5,'#a69a82');tread.addColorStop(1,'#766e5f')
      ctx.fillStyle=tread;ctx.fillRect(q.x-sw*.5,q.y-sh*.5,sw,sh)
      masonry(ctx,art,q.x-sw*.5,q.y-sh*.5,sw,sh,u*.65,'#c9b89820',origin.x,origin.y)
      // Step nosing highlight & low stone cheek curbs.
      ctx.fillStyle='#e8dec499';ctx.fillRect(q.x-sw*.5,q.y-sh*.5,Math.max(1.5,u*.04),sh)
      ctx.fillStyle='#6c6457';ctx.fillRect(q.x-sw*.5,q.y-sh*.5-u*.16,sw,u*.18)
      ctx.fillStyle='#4a453c';ctx.fillRect(q.x-sw*.5,q.y+sh*.5-u*.02,sw,u*.2)
      ctx.fillStyle='#dfd3b66e';ctx.fillRect(q.x-sw*.5,q.y-sh*.5-u*.16,sw,1.4)
    }
  }
  for(const b of c.m.bridges){
    const q=project(c,b,0)
    if(b.w<b.h||Math.abs(q.x-c.w/2)>c.w/2+b.w*u*.5||Math.abs(q.y-c.h/2)>c.h/2+u*4)continue
    const half=b.w/2
    if(!b.wood){
      const profile=(side,a)=>{
        const positions=[]
        for(let i=0;i<=b.w;i+=.5){
          const p=project(c,{x:b.x-half+i,y:b.y+side*b.h/2})
          positions.push([p.x,p.y+a*u])
        }
        return positions
      }
      const top=profile(-1,0),front=profile(1,0)
      const fill=(a,other,shade)=>{
        ctx.save();ctx.beginPath()
        for(const [x,y] of [...a,...other.slice().reverse()])ctx.lineTo(x,y)
        ctx.closePath();ctx.clip()
        masonry(ctx,art,q.x-half*u,q.y-b.h*u*.5-2*u,b.w*u,b.h*u+4*u,u,shade,origin.x,origin.y)
        ctx.restore()
      }
      const soffit=front.map(([x,y],i)=>{
        const t=i/(front.length-1)
        const rim=Math.min(1,Math.sin(Math.PI*t)*3.2)
        const arch=Math.sin(Math.PI*3*t)**2
        return [x,y+u*(.115+rim*(1.58-1.18*arch))]
      })
      ctx.beginPath()
      for(const [x,y] of soffit)ctx.lineTo(x,y+u*.09)
      ctx.strokeStyle='#12202199';ctx.lineWidth=u*.23;ctx.stroke()
      fill(front,soffit,'#15172087')
      ctx.beginPath()
      for(const [x,y] of soffit)ctx.lineTo(x,y-u*.053)
      ctx.strokeStyle='#342d2eaf';ctx.lineWidth=u*.14;ctx.stroke()
      ctx.strokeStyle='#bca588a8';ctx.lineWidth=u*.073;ctx.stroke()
      fill(top,front,'#d6bd8b28')
    }
    for(const d of [-1,1]){
      const at=i=>project(c,{x:b.x-half+i,y:b.y+d*(b.h/2-.12)})
      function rail(height,width,color){
        ctx.beginPath()
        for(let i=0;i<=b.w;i+=.25){
          const p=at(i)
          ctx.lineTo(p.x,p.y-height*u)
        }
        ctx.strokeStyle=color;ctx.lineWidth=u*width;ctx.stroke()
      }
      const wood=b.wood
      rail(-.047,.16,'#161c22a0')
      rail(.08,.205,wood?'#573927':'#635d52')
      rail(.14,.06,wood?'#b08961':'#c3b39a')
      const n=Math.max(4,4*Math.round(b.w/11.75))
      for(let j=0;j<n;j++){
        const p=at(b.w*(j+.5)/n)
        const width=u*(wood?.09:.125)
        ctx.fillStyle=wood?'#694027':'#756858'
        ctx.fillRect(p.x-width*.5,p.y-.51*u,width,.62*u)
        ctx.fillStyle=wood?'#c29a64':'#c0af95'
        ctx.fillRect(p.x-width*.5,p.y-.51*u,width*.38,.55*u)
      }
      rail(.516,.204,wood?'#482618':'#544c46')
      rail(.556,.148,wood?'#855538':'#978b7a')
      rail(.614,.055,wood?'#cf996b':'#e2d6bc')
      for(let j=0;j<=n;j++){
        const p=at(j*b.w/n),x=p.x,y=p.y
        const grad=ctx.createLinearGradient(x-.1*u,0,x+.1*u,0)
        grad.addColorStop(0,wood?'#c19164':'#d6cab1')
        grad.addColorStop(.32,wood?'#916040':'#afa48e')
        grad.addColorStop(1,wood?'#53311e':'#5d5549')
        ctx.fillStyle=grad;ctx.fillRect(x-.1*u,y-.82*u,.2*u,.914*u)
        for(const [h,w] of [[.04,.381],[.153,.273],[.74,.261],[.84,.3]]){
          ctx.fillStyle=wood?'#543521':'#524c42'
          ctx.fillRect(x-.5*w*u,y-h*u,w*u,.083*u)
          ctx.fillStyle=wood?'#b48459':'#d2c4a8'
          ctx.fillRect(x-.5*w*u,y-h*u,w*u,.039*u)
        }
        ctx.fillStyle=grad;ctx.beginPath();ctx.arc(x,y-u*.922,u*.109,0,Math.PI*2);ctx.fill()
        if(j%(n/4)===0)paint(ctx,art,wood?'post':'stoneLight',x,y-.1*u,wood?1.08*u:1.045*u)
      }
    }
  }
}
