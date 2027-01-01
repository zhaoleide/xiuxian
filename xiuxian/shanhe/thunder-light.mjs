import {project,TY} from './scenery.mjs'
import {tau,pi,sat,out,blue,violet,gold,noise,halo,flare,stroke,polyline,ribbon,glintTrail,shards,seal,crescent,billow} from './spell-light.mjs'
import {drawDragon} from './dragon-light.mjs'

// Use wider, unevenly spaced bends on a long bolt. Little secondary
// filaments break up the contour without displacing either endpoint.
export function arc(c,x,y,tx,ty,w,seed,pal=violet,forks=2,bend=1){
  const dx=tx-x,dy=ty-y,len=Math.hypot(dx,dy)
  if(len<1||w<.1)return
  const n=Math.min(42,Math.max(6,Math.ceil(len/10)))
  const points=[],arms=new Path2D()
  const phase=noise(seed)*tau
  const width=bend*Math.min(len*.17,w*5+len*.046)
  for(let i=0;i<=n;i++){
    const k=seed+i*3.1
    const t=(i+(i===0||i===n?0:(noise(k+1.1)-.5)*.89))/n
    const d=width*Math.sin(t*pi)**.54*(Math.sin(t*10+phase)*.55
      +Math.sin(t*23+phase)*.28+(noise(k)-.5)*.61+(noise(k+2.9)-.5)*.22)
    const px=x+dx*t-dy/len*d,py=y+dy*t+dx/len*d
    points.push({x:px,y:py,w:.82+.49*noise(k+5)-.32*Math.sin(3*t)})
  }
  for(let j=0;j<forks;j++){
    const seed2=seed+j*4.76
    const p=points[Math.floor(n*(.12+.7*(j+noise(seed2))/forks))]
    const a=Math.atan2(dy,dx)+(j%2?-1:1)*(.47+noise(seed2+1)*.9)
    const l=len*(.07+.16*noise(seed2+2))
    arms.moveTo(p.x,p.y)
    for(let i=1;i<=6;i++){
      const wobble=l*.21*(noise(seed2+11*i)-.5)
      arms.lineTo(p.x+Math.cos(a)*l*i/6+Math.sin(a)*wobble,p.y+Math.sin(a)*l*i/6-Math.cos(a)*wobble)
    }
  }
  const path=polyline(points)
  stroke(c,path,pal.deep+'54',w*5.7)
  stroke(c,path,pal.mid+'88',w*3.3)
  c.save()
  c.globalCompositeOperation='lighter'
  stroke(c,path,pal.mid+'31',w*8.4)
  stroke(c,path,pal.mid+'57',w*3.8)
  stroke(c,path,pal.edge+'9e',w*1.44)
  if(forks){
    stroke(c,arms,pal.mid+'86',w*1.36)
    stroke(c,arms,pal.light+'bf',Math.max(.73,w*.34))
  }
  ribbon(c,points,w*.4,'#fcfbff')
  stroke(c,path,'#fffefe',Math.max(.72,w*.39))
  c.restore()
}

function current(c,u,x,y,end,f,t,seed){
  const spear=f.id==='t7',finger=f.id==='t4'
  const hop=f.hop||0,pal=spear||hop%2?blue:violet
  const dx=end.x-x,dy=end.y-y,dir=Math.atan2(dy,dx)
  const len=Math.hypot(dx,dy)
  c.save()
  c.translate(x,y-.86*u);c.rotate(dir)
  const progress=sat(t*3.9-hop*.36)
  c.globalAlpha*=sat(1.4-t*1.52+.046*hop)*(hop?.31+.69*sat(progress*2):1)
  if(spear){
    const tip=Math.max(.1,len)
    const s=Math.min(tip*.36,.97*u)
    // Foreshorten the release seal looking down the shaft. Even at point
    // blank range there is a visible difference from the narrow finger arc.
    c.save()
    c.translate(Math.min(tip*.42,u*(.68+.7*t)),0)
    c.rotate(pi/2)
    seal(c,0,0,u*(1.23-.57*t),t*3,violet,.84,.39)
    for(const side of [-1,1]){
      const edge=u*(1.2-.51*t)*side
      flare(c,edge,0,.77*u,blue,pi/2)
    }
    c.restore()
    halo(c,tip*.54,0,tip*.61,blue.mid,Math.min(1,.9*u/tip),.8)
    for(const side of [-1,1]){
      const line=[]
      for(let i=0;i<=20;i++){
        const k=i/20
        line.push({x:len*k,y:side*u*.23*Math.sin(k*11+t*7)*Math.sin(k*pi)})
      }
      glintTrail(c,line,.075*u,side===1?blue:violet)
    }
    const pts=[{x:0,y:0,w:.54},{x:tip-s,y:0,w:1},{x:tip,y:0,w:0}]
    ribbon(c,pts,u*.109,blue.light)
    ribbon(c,pts,u*.047,'#fffdf7')
    const glint=c.createLinearGradient(-2*s,0,0,0)
    glint.addColorStop(0,violet.deep);glint.addColorStop(.48,blue.mid)
    glint.addColorStop(1,blue.light)
    for(const side of [-1,1]){
      c.save()
      c.translate(tip,0);c.scale(1,side)
      c.beginPath();c.moveTo(0,0);c.lineTo(-1.6*s,-.29*s);c.lineTo(-1.27*s,-.13*s)
      c.lineTo(-1.9*s,-.31*s);c.lineTo(-1.44*s,0);c.closePath()
      c.fillStyle=side===1?glint:blue.light;c.fill()
      c.strokeStyle='#fff4ac';c.lineWidth=.034*u;c.stroke()
      c.beginPath();c.moveTo(0,0);c.lineTo(-1.23*s,-.072*s);c.lineTo(-1.55*s,0)
      c.fillStyle='#fffaee';c.fill()
      c.restore()
    }
    arc(c,tip*.07,0,tip-s*1.6,0,u*.038,seed,blue,4,1.15)
    flare(c,tip,0,u*1.25,pal,-.3,.7)
    shards(c,tip,0,u*2,t,violet,25,101,0,2.47,.1)
  }else{
    const w=u*(finger?.079:.07-.004*hop)
    arc(c,0,0,len,0,w,seed,pal,finger?2:3,finger?.41:1)
    if(finger){
      const path=new Path2D()
      path.moveTo(0,0);path.lineTo(len,0)
      stroke(c,path,'#fbffec',u*.038)
      flare(c,len,0,u*.97,gold,-1.23,.45)
    }else{
      arc(c,0,0,len,0,w*.41,seed+1.7,blue,0,1.44)
      flare(c,len*progress,0,u*(.46+.38*Math.sin(progress*pi)),pal)
    }
  }
  flare(c,0,0,u*(hop?.43:.73),pal,.21)
  c.restore()
}

// A compact storm gathers above the array. All three bolts share its base,
// even when casting towards the bottom of a zoomed-out viewport.
function stormCloud(c,u,x,y,age,seed){
  const t=age%.6/.6
  c.save()
  c.translate(x,y)
  const strength=sat((3-age)*4)
  c.globalAlpha*=strength*(.45+.55*sat(1.2-t*1.52))
  halo(c,0,-u*.46,u*3.57,violet.deep,.35,.89)
  for(let i=-3;i<=3;i++){
    const w=u*(.92+.71*noise(15+i))
    const dx=u*i*.62,dy=-u*(.15+.56*noise(22+i))
    halo(c,dx,dy,w,violet.deep,.69,.88)
    billow(c,dx,dy,w*.99,.48+t*.11,violet,i+2,9)
  }
  crescent(c,0,0,u*2.22,age*3.4,pi*1.7,u*.069,blue,.21,-.69*u)
  crescent(c,0,-.2*u,u*2.43,age*3.4-pi,pi*1.4,u*.048,violet,.2,-.64*u)
  if(t<.48)arc(c,-1.73*u,0,1.67*u,-.11*u,u*.041,seed,blue,3,.87)
  flare(c,0,0,u*(1.55-t),violet,.013)
  c.restore()
}

function strike(c,u,x,y,r,t,seed,index,major,compact,cloud){
  const depth=major&&index===0?1.5:major?.93:.7
  const pal=index%2?blue:violet
  const drift=(noise(index+7)-.5)*u*(major?3.1:1.52)
  const height=cloud?y-cloud.y:Math.max(7.3*u,y+28)
  const startX=cloud?cloud.x:x+drift
  // Every target lights at impact. Stagger the bright return strokes only.
  const delay=major?index*.048:0
  const phase=sat((t-delay)*(major?1.61:1.37))
  const flash=phase>0||!delay?1-phase:.25
  const w=u*depth*(.026+.065*flash)
  c.save()
  c.globalAlpha*=sat((1-t)*1.67)
  halo(c,x,y+u*.12,r*(.8+t*.34),pal.deep,.51,.86)
  halo(c,x,y-u*.2,u*1.24,pal.mid,1.41,.75)
  if(major||!compact)billow(c,x,y,r*1.13,t,pal,33+index,major?11:8)
  if(phase<1){
    c.save()
    c.globalAlpha*=t<delay?.36:sat((1-phase)*2.25)
    // A soft shaft and a tapering fork converge at the same marked ground point.
    c.save()
    c.translate(x,y)
    c.rotate(Math.atan2(startX-x,height))
    const col=c.createLinearGradient(-4*w,0,4*w,0)
    col.addColorStop(0,pal.mid+'00');col.addColorStop(.4,pal.mid+'87')
    col.addColorStop(.5,pal.edge+'ad');col.addColorStop(.6,pal.mid+'87')
    col.addColorStop(1,pal.mid+'00')
    const length=Math.hypot(startX-x,height)
    c.fillStyle=col;c.fillRect(-4*w,-length,w*8,length)
    c.restore()
    arc(c,startX,y-height,x,y,w,seed,pal,compact?4:6,.86)
    if(!compact||index===0){
      arc(c,startX+u*.68,y-height,x,y,w*.46,seed+33,blue,3,1.21)
    }
    c.restore()
  }
  // Lift shattered stone and hot needles away from the foot of the column.
  const size=u*depth
  flare(c,x,y-u*.13,size*(.92+flash*.61-t*.59),pal,-.061,.52)
  shards(c,x,y,size*(major?2.37:1.74),t,pal,compact?10:19,index+212,-pi/2,2.46,.51)
  if(major){
    shards(c,x,y,size*1.41,t,gold,compact?6:11,36+index,0,tau,.32)
    if(t>.27)shards(c,x,y,size*2.4,(t-.27)*1.37,pal,12,28+index,-pi/2,3.5,.57)
  }
  const d=r*(.16+.84*out(t*1.3))
  crescent(c,x,y,d,t*5+index,pi*1.44,u*.079*(1-.67*t),pal,TY,-d*.21)
  c.restore()
}

function nova(c,u,x,y,r,f,t,seed,compact){
  const wave=f.id==='t6',burst=f.id==='t2'
  const power=(f.stacks||1)/3
  const radius=r*(wave?sat(.25+t*1.055):.17+.83*out(t*1.24))
  const pal=wave?blue:violet
  c.save()
  c.translate(x,y)
  c.globalAlpha*=sat(1.55-1.67*t)
  if(!compact||wave)billow(c,0,0,r,t,pal,13,13)
  if(burst)halo(c,0,0,radius*.98,pal.mid,TY,.39)
  const n=compact?17:32
  const points=[]
  for(let i=0;i<=n;i++){
    const a=i*tau/n
    const d=radius*(1+(noise(i%n+seed)-.5)*(burst?.21:.113))
    const q={x:Math.cos(a)*d,y:Math.sin(a)*d*TY,w:.13+noise(i%n+7)}
    points.push(q)
    if(wave&&i%4===1&&t<.64){
      arc(c,q.x*.21,q.y*.21,q.x,q.y,u*.035,seed+i,blue,1,1.1)
    }
    if(burst&&(i+1)%(compact?7:5)===0){
      arc(c,q.x*.32,q.y*.32-u*.42,q.x,q.y,u*.033,seed+i,violet,1,1.24)
    }
  }
  if(burst)flare(c,0,-.57*u,u*(.65+power*.48)*(1-t),violet,.41)
  glintTrail(c,points,u*(compact?.079:wave?.16:.09+.032*power),pal)
  if(!compact){
    crescent(c,0,0,radius*.88,4*t,pi*1.78,u*.053,blue,TY,-radius*.1)
    shards(c,0,-.21*u,r,t,pal,24,13+f.x,0,tau,.21)
  }
  c.restore()
}

export function stormGround(c,cam,f,age){
  const {x,y}=project(cam,f),u=cam.u,r=f.radius*u
  const cage=f.id==='t5',banner=f.kind==='banner'
  const t=age/f.duration,spin=cage?-.85*t:banner?-age*.43:age*.37
  c.save()
  c.globalAlpha*=sat((f.duration-age)*4)
  seal(c,x,y,r,spin,violet,.92)
  if(!banner){
    const count=cage?6:3
    for(let i=0;i<count;i++){
      const a=spin+tau*i/count
      const px=x+Math.cos(a)*r*.86,py=y+Math.sin(a)*r*.86*TY
      halo(c,px,py,u*.76,violet.mid,.51)
      flare(c,px,py,u*.51,blue,a)
    }
  }
  c.restore()
}

function cage(c,u,x,y,r,t,seed){
  const top=u*(.16+out(t*3)*1.89)*(1-.45*t)
  const inner=r*(.94-t*.43)
  const outer=r*.93
  c.save()
  c.globalAlpha*=sat(1.77-1.81*t)
  for(let i=0;i<6;i++){
    const a=tau*i/6-.85*t,b=a+tau/6
    const px=x+Math.cos(a)*outer,py=y+Math.sin(a)*outer*TY
    const qx=x+Math.cos(a)*inner,qy=y+Math.sin(a)*inner*TY-top
    const tx=x+Math.cos(b)*inner,ty=y+Math.sin(b)*inner*TY-top
    c.fillStyle=i<3?'#7841ef22':'#1c136452'
    c.beginPath();c.moveTo(px,py);c.lineTo(qx,qy);c.lineTo(tx,ty)
    c.lineTo(x+Math.cos(b)*outer,y+Math.sin(b)*outer*TY);c.fill()
    arc(c,px,py,qx,qy,u*.056,seed+i,violet,1,.45)
    arc(c,qx,qy,tx,ty,u*.04,seed+i*3.9,blue,1,.74)
    flare(c,qx,qy,u*.68,violet,-.34)
  }
  c.restore()
}

function standard(c,u,x,y,time,age){
  const h=u*(2.43+.08*Math.cos(6*time))
  c.save();c.translate(x,y)
  c.globalAlpha*=sat((5-age)*4)
  halo(c,0,0,u*.94,violet.mid,.46)
  c.fillStyle='#271233';c.fillRect(-.063*u,-h,.126*u,h)
  c.fillStyle='#ffcf78';c.fillRect(-.032*u,-h,.052*u,h)
  c.translate(0,-h);c.scale(u,u)
  const wind=.17*Math.sin(6*time)
  const tip=1.66+.14*Math.cos(5*time)
  c.beginPath()
  c.moveTo(0,0);c.bezierCurveTo(.61,.14+wind,.86,-.46,tip,-.08+wind)
  c.lineTo(tip-.55,.23);c.lineTo(tip-.15,.57+wind)
  c.bezierCurveTo(1,.27,.47,.91+wind,0,.63)
  c.closePath()
  const silk=c.createLinearGradient(0,0,tip,.2)
  silk.addColorStop(0,'#2e0d63');silk.addColorStop(.38,'#8559e5')
  silk.addColorStop(.71,'#351454');silk.addColorStop(1,'#9050ed')
  c.fillStyle=silk;c.fill();c.strokeStyle='#ffda88';c.lineWidth=.034;c.stroke()
  c.fillStyle='#fffbd4'
  c.fill(new Path2D('M .29 .35 L .83 .03 L .69 .23 L .96 .21 L .37 .58 L .52 .34 Z'))
  flare(c,0,0,.81,violet,-.31,.72)
  c.restore()
}

function flashStep(c,u,x,y,end,t,seed){
  const dx=end.x-x,dy=end.y-y
  c.save()
  c.globalAlpha*=sat((1-t)*1.69)
  for(let i=-1;i<2;i++){
    const d=u*(.75+i*.34)
    arc(c,x,y-d,end.x,end.y-u*.65,u*(i?.038:.083),seed+12*i,i?blue:violet,3,1.28)
  }
  shards(c,x,y-.73*u,u*1.56,t,blue,22,51,Math.atan2(-dy,-dx),2.85)
  flare(c,end.x,end.y-.97*u,1.26*u,violet,1.23)
  c.restore()
}

// Keep the backbone on the real collision-clipped samples. Interpolate only
// within the current segment and peel off the oldest segment progressively.
export function dragonFlight(c,cam,segments,time){
  const u=cam.u,first=segments[0],last=segments.at(-1)
  const age=time-last.start
  const points=segments.map(f=>project(cam,f))
  const a=points.at(-1),end=project(cam,{x:last.tx,y:last.ty})
  const k=sat(age/.08)
  points.push({x:a.x+(end.x-a.x)*k,y:a.y+(end.y-a.y)*k})
  const trim=sat(1-(first.duration-(time-first.start))/.08)
  points[0].x+=(points[1].x-points[0].x)*trim
  points[0].y+=(points[1].y-points[0].y)*trim
  for(const p of points)p.y-=u*.91
  const tail=points[0],head=points.at(-1)
  const alpha=sat((last.duration-age)/.33)
  if(points.length>2)shards(c,tail.x,tail.y,u*.82,.55,violet,9,53)
  if(points.length>2||k>.025)drawDragon(c,points,u,time,alpha,first.facing)
  if(age>.11&&points.length>1){
    const endTime=sat((age-.11)/.43)
    billow(c,head.x,head.y+.83*u,1.89*u,endTime,violet,31,14)
    shards(c,head.x,head.y,1.81*u,endTime,blue,23,98)
  }
  if(age>.14)flare(c,head.x,head.y,alpha*u*.88,blue,-.16)
}

export function stormCharge(c,u,x,y,cast,t){
  const spear=cast.id==='t7',sky=cast.id==='t11',dragon=cast.id==='t10'
  const a=Math.atan2(TY*Math.sin(cast.dir),Math.cos(cast.dir))
  const ox=x+Math.cos(a)*u*.72,oy=y-u*(1.02-.53*Math.sin(a))
  const seed=Math.floor(8*t)
  c.save()
  c.globalAlpha*=sat(t*5)
  if(sky){
    const py=y-u*(2.18+out(t)*1.41),r=u*(.7+out(t)*1.44)
    seal(c,x,py,r,-t*1.64,violet,.88,.47)
    for(let i=0;i<3;i++){
      const th=i*tau/3-t*1.64
      const px=x+r*Math.cos(th),qy=py+r*Math.sin(th)*.47
      arc(c,px,qy,ox,oy,u*.037,seed+i*29,i===1?blue:violet,2)
      flare(c,px,qy,u*.64,blue,-.41)
    }
    flare(c,x,py,u*t*1.78,violet,.04)
  }else if(spear){
    const dx=Math.cos(a)*u,dy=Math.sin(a)*u
    for(let j=-1;j<=1;j++){
      const len=(.38+t*1.29)*(j===0?1.84:1.25)
      arc(c,ox-len*dx+j*.51*dy,oy-len*dy-j*.51*dx,ox,oy,
        u*(j?.038:.072),seed+j*3,j?violet:blue,2)
    }
    crescent(c,ox,oy,u*(1.6-.82*t),t*5,-pi*1.66,.068*u,blue,.9)
  }else{
    const n=dragon?5:3
    for(let i=0;i<n;i++){
      const th=t*2.3+i*tau/n,d=u*(1-.56*t)*(dragon?1.97:1)
      arc(c,ox+d*Math.cos(th),oy+d*Math.sin(th),ox,oy,u*.04,seed+i*3.9,violet,1)
    }
  }
  shards(c,ox,oy,u*(spear||sky?2.48:1.25),1-t,blue,15,331,0,tau,0)
  flare(c,ox,oy,u*(.28+(spear||sky?1.13:.58)*t),spear?blue:violet,a,.74)
  c.restore()
}

export function stormShield(c,cam,h,time){
  const {x,y}=project(cam,h),u=cam.u
  const r=u*(1.13+.042*Math.cos(time*7))
  const seed=Math.floor(time*13)
  c.save()
  c.translate(x,y-u*.94)
  c.globalAlpha*=sat((h.shieldUntil-time)*5)
  for(let i=0;i<6;i++){
    const a=pi/6+i*pi/3,b=a+pi/3
    const px=Math.cos(a)*r,py=Math.sin(a)*r*1.12,qx=Math.cos(b)*r,qy=Math.sin(b)*r*1.12
    c.beginPath()
    c.moveTo(px,py);c.lineTo(qx,qy);c.lineTo(qx*.68,qy*.68);c.lineTo(px*.68,py*.68)
    c.fillStyle=i%2?'#635aff42':'#ad64ff33';c.fill()
    arc(c,px,py,qx,qy,u*.03,i+seed,i%2?blue:violet,0,.53)
    flare(c,px,py,u*(.35+.16*Math.cos(time*9+i)),violet,a,.75)
  }
  crescent(c,0,0,1.09*r,time*3.9,-pi*.83,.05*u,blue,1.04)
  c.restore()
}

export function stormEffect(c,cam,f,age,compact){
  const {x,y}=project(cam,f),u=cam.u,t=sat(age/f.duration)
  const r=f.radius*u,time=f.start+age
  const seed=Math.floor(time*(f.kind==='bolt'?9:13))+f.x*5+f.y*2
  switch(f.kind){
    case 'chain':return current(c,u,x,y,project(cam,{x:f.tx,y:f.ty}),f,t,seed)
    case 'dash':return flashStep(c,u,x,y,project(cam,{x:f.tx,y:f.ty}),t,seed)
    case 'ring':return nova(c,u,x,y,r,f,t,seed,compact)
    case 'field':
      if(f.id==='t5')cage(c,u,x,y,r,t,seed)
      if(f.id==='t1'&&y>4.78*u)stormCloud(c,u,x,y-5.78*u,age,seed)
      break
    case 'banner':return standard(c,u,x,y,time,age)
    case 'bolt':
      if(f.id==='t1'){
        const top=y-u*5.78
        for(const side of [-1,1]){
          strike(c,u,x+side*r*.49,y-r*.12,r*.46,t,seed+side*9,side+2,false,true,
            {x:x+side*1.08*u,y:top})
        }
        return strike(c,u,x,y,r,t,seed,0,false,compact,{x,y:top})
      }
      return strike(c,u,x,y,r,t,seed,f.order||0,f.id==='t11',compact)
    case 'shield':
      shards(c,x,y,u*1.81,t,blue,18,12,-pi/2,2.23,.12)
      crescent(c,x,y-u*t*1.86,u*(1.36-.32*t),-t*tau,pi*1.66,u*.11*(1-t),violet)
  }
}
