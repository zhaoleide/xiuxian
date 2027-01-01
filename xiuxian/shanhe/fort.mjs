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
