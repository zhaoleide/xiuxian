import {project,TY,VY} from './scenery.mjs'
import {paint} from './atlas.mjs'

function masonry(ctx,art,x,y,w,h,u,shade){
  ctx.save()
  ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip()
  const tw=8*u,th=tw*.57
  const xx=x+Math.floor(Math.max(0,-x)/tw)*tw,yy=y+Math.floor(Math.max(0,-y)/th)*th
  for(let j=yy;j<Math.min(y+h,ctx.canvas.height);j+=th)for(let i=xx;i<Math.min(x+w,ctx.canvas.width);i+=tw){
    ctx.drawImage(art.ground,8,520,744,493,i,j,tw+.5,th+.5)
  }
  ctx.fillStyle=shade;ctx.fillRect(x,y,w,h)
  ctx.restore()
}
function block(ctx,art,x,y,w,h,topHt,u,across){
  // The depth of each stone course is independent of the view's elevation.
  const fy=y+h,upper=y-topHt
  const wall=ctx.createLinearGradient(0,fy-topHt,0,fy)
  wall.addColorStop(0,'#393635');wall.addColorStop(.19,'#796f62')
  wall.addColorStop(.8,'#4a4a49');wall.addColorStop(1,'#242929')
  ctx.fillStyle=wall;ctx.fillRect(x,fy-topHt,w,topHt)
  masonry(ctx,art,x,fy-topHt,w,topHt,u,"#15142555")
  for(let i=0;i<9;i++){
    ctx.fillStyle='#171e20aa';ctx.fillRect(x,fy-topHt+i*topHt/9,w,1)
    ctx.fillStyle='#d6cba74c';ctx.fillRect(x,fy-topHt+i*topHt/9+1,w,1)
    for(let j=0;j<w;j+=u*1.2){
      ctx.fillStyle='#1414155c'
      ctx.fillRect(x+j+i%2*u*.55,fy-topHt+i*topHt/9,1.5,topHt/9)
    }
  }
  masonry(ctx,art,x,upper,w,h,u,'#e3c69824')
  ctx.strokeStyle='#423e3940';ctx.lineWidth=1.25;ctx.beginPath()
  for(let i=0;i<w;i+=1.15*u){ctx.moveTo(x+i,upper);ctx.lineTo(x+i,upper+h)}
  for(let i=0;i<h;i+=.73*u*TY){ctx.moveTo(x,upper+i);ctx.lineTo(x+w,upper+i)}
  ctx.stroke()
  const pitch=1.45*u*(across?1:TY)
  for(const side of [0,1]){
    const n=Math.floor((across?w:h)/pitch),d=(across?w:h)/n
    for(let i=0;i<n;i++){
      const dx=x+(across?i*d:side*(w-u*.5)),dy=upper+(across?side*(h-u*.35):i*d)
      const bw=across?d*.69:u*.5,bh=across?u*.38:d*.69
      ctx.fillStyle='#514840';ctx.fillRect(dx,dy-u*.46,bw,bh+u*.46)
      ctx.fillStyle='#b6aa91';ctx.fillRect(dx,dy-u*.46,bw,bh)
      ctx.fillStyle='#413a35';ctx.fillRect(dx,dy+bh-u*.24,bw,.04*u)
      ctx.fillStyle='#e4d8bba6';ctx.fillRect(dx,dy-u*.46,bw,1.6)
    }
  }
}
export function parapets(ctx,c,art) {
  const u=c.u
  for(const city of c.m.cities){
    const {x,y,w,h}=city
    const walk=(cx,cy,width,height,across)=>{
      const q=project(c,{x:cx,y:cy},0),bw=width*u,bh=height*u*TY
      if(q.x+bw/2<0||q.x-bw/2>c.w||q.y+bh/2<0||q.y-bh/2-u*6>c.h)return
      block(ctx,art,q.x-bw/2,q.y-bh/2,bw,bh,4*VY*u,u,across)
    }
    for(const s of [-1,1])for(const d of [-1,1]){
      walk(x+d*(w/4+3.5),y+s*h/2,w/2-7,6,true)
      walk(x+s*w/2,y+d*(h/4+3.5),6,h/2-7,false)
    }
  }
  for(const {x,y,s} of c.m.ramps){
    const origin=project(c,{x,y},0)
    if(origin.x< -12*u||origin.x>c.w+12*u||origin.y< -3*u||origin.y>c.h+7*u)continue
    for(let n=0;n<18;n++){
      const q=project(c,{x:x-s*(10.7-.5*n),y},n*4/18)
      ctx.fillStyle='#49443a';ctx.fillRect(q.x-.31*u,q.y-2.5*u*TY,.62*u,5*u*TY+.21*u)
      ctx.fillStyle='#b3a489';ctx.fillRect(q.x-.31*u,q.y-2.5*u*TY,.62*u,5*u*TY)
      ctx.fillStyle='#554938';ctx.fillRect(q.x-.31*u,q.y-2.5*u*TY,1.5,5*u*TY)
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
        masonry(ctx,art,q.x-half*u,q.y-b.h*u*.5-2*u,b.w*u,b.h*u+4*u,u,shade)
        ctx.restore()
      }
      fill(front,profile(1,1.5),'#120e1390')
      fill(top,front,'#d6bd8b28')
    }
    for(const d of [-1,1]){
      ctx.beginPath()
      for(let i=0;i<=b.w;i+=.25){
        const p={x:b.x-half+i,y:b.y+d*(b.h/2-.12)},top=project(c,p)
        ctx.lineTo(top.x,top.y-.55*u)
      }
      ctx.strokeStyle=b.wood?'#4c2c17':'#47403e';ctx.lineWidth=u*.23;ctx.stroke()
      ctx.strokeStyle=b.wood?'#754629':'#9d9388';ctx.lineWidth=u*.16;ctx.stroke()
      ctx.strokeStyle=b.wood?'#bf925c':'#d7cabc';ctx.lineWidth=u*.062;ctx.stroke()
      for(let i=0;i<=b.w;i+=3){
        const p=project(c,{x:b.x-half+i,y:b.y+d*(b.h/2-.1)})
        ctx.fillStyle=b.wood?'#64402a':'#a39887';ctx.fillRect(p.x-.09*u,p.y-.8*u,u*.18,u*.96)
        ctx.fillStyle='#42382e';ctx.fillRect(p.x-.15*u,p.y-.76*u,u*.3,.08*u)
        ctx.fillStyle=b.wood?'#d3a071':'#dfd8c9';ctx.fillRect(p.x-.16*u,p.y-.84*u,u*.32,.09*u)
        if(i%9===0)paint(ctx,art,b.wood?'post':'stoneLight',p.x,p.y,1)
      }
    }
  }
}
