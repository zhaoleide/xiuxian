import {project,TY} from './scenery.mjs'
import {tau,pi,sat,out,blue,violet,gold,inkStorm,noise,halo,flare,stroke,polyline,ribbon,glintTrail,shards,seal,crescent,billow,crater,shockwave,thunderhead,talisman} from './spell-light.mjs'
import {drawDragon} from './dragon-light.mjs'

// Upgraded fractal lightning engine with deep obsidian-indigo contrast envelope,
// tapered plasma glow, optional 2-level sub-branching forks, and hot bend spark nodes.
export function arc(c,x,y,tx,ty,w,seed,pal=violet,forks=2,bend=1,compact=false){
  const dx=tx-x,dy=ty-y,len=Math.hypot(dx,dy)
  if(len<1||w<.1)return
  const n=Math.min(compact?22:42,Math.max(6,Math.ceil(len/(compact?15:10))))
  const points=[],arms=new Path2D(),subArms=new Path2D()
  const phase=noise(seed)*tau
  const width=bend*Math.min(len*.17,w*5.2+len*.046)
  for(let i=0;i<=n;i++){
    const k=seed+i*3.1
    const t=(i+(i===0||i===n?0:(noise(k+1.1)-.5)*.89))/n
    const d=width*Math.sin(t*pi)**.54*(Math.sin(t*10+phase)*.55
      +Math.sin(t*23+phase)*.28+(noise(k)-.5)*.62+(noise(k+2.9)-.5)*.22)
    const px=x+dx*t-dy/len*d,py=y+dy*t+dx/len*d
    points.push({x:px,y:py,w:.8+.52*noise(k+5)-.3*Math.sin(3*t)})
  }
  const actualForks=compact?Math.min(forks,2):forks
  for(let j=0;j<actualForks;j++){
    const seed2=seed+j*4.76
    const p=points[Math.floor(n*(.12+.7*(j+noise(seed2))/actualForks))]
    const a=Math.atan2(dy,dx)+(j%2?-1:1)*(.45+noise(seed2+1)*.92)
    const l=len*(.08+.18*noise(seed2+2))
    arms.moveTo(p.x,p.y)
    let bx=p.x,by=p.y
    for(let i=1;i<=6;i++){
      const wobble=l*.22*(noise(seed2+11*i)-.5)
      bx=p.x+Math.cos(a)*l*i/6+Math.sin(a)*wobble
      by=p.y+Math.sin(a)*l*i/6-Math.cos(a)*wobble
      arms.lineTo(bx,by)
      // Secondary fractal sub-twig on primary fork midpoint
      if(!compact&&i===3){
        const sa=a+(j%2?.65:-.65),sl=l*.42
        subArms.moveTo(bx,by)
        for(let s=1;s<=3;s++){
          const sw=sl*.25*(noise(seed2+29*s)-.5)
          subArms.lineTo(bx+Math.cos(sa)*sl*s/3+Math.sin(sa)*sw,by+Math.sin(sa)*sl*s/3-Math.cos(sa)*sw)
        }
      }
    }
  }
  const path=polyline(points)
  // Deep obsidian-indigo contrast stroke so lightning pops dramatically on bright stone.
  stroke(c,path,inkStorm+'82',w*6.2)
  stroke(c,path,pal.deep+'6e',w*4.4)
  stroke(c,path,pal.mid+'99',w*3.1)
  c.save()
  c.globalCompositeOperation='lighter'
  stroke(c,path,pal.mid+'3a',w*8.8)
  stroke(c,path,pal.mid+'64',w*3.9)
  stroke(c,path,pal.edge+'b8',w*1.52)
  if(actualForks){
    stroke(c,arms,pal.mid+'90',w*1.45)
    stroke(c,arms,pal.light+'cf',Math.max(.75,w*.38))
    if(!compact){
      stroke(c,subArms,pal.edge+'78',Math.max(.65,w*.68))
      stroke(c,subArms,'#eefbffaa',Math.max(.48,w*.2))
    }
  }
  ribbon(c,points,w*.44,'#f8fcff')
  stroke(c,path,'#ffffff',Math.max(.75,w*.42))
  if(!compact&&len>48&&w>1.4){
    for(let i=2;i<points.length-2;i+=Math.max(4,Math.floor(n/3))){
      if(noise(seed+i*7)>.62)halo(c,points[i].x,points[i].y,w*4.2,pal.light,1,.45)
    }
  }
  c.restore()
}

function current(c,u,x,y,end,f,t,seed,compact){
  const spear=f.id==='t7',finger=f.id==='t4'
  const hop=f.hop||0,pal=spear||hop%2?blue:violet
  const dx=end.x-x,dy=end.y-y,dir=Math.atan2(dy,dx)
  const len=Math.hypot(dx,dy)
  c.save()
  c.translate(x,y-.86*u);c.rotate(dir)
  const progress=sat(t*3.9-hop*.36)
  c.globalAlpha*=sat(1.42-t*1.52+.046*hop)*(hop?.34+.66*sat(progress*2):1)
  if(spear){
    // Colossal sculpted celestial thunder-halberd / plasma rail-lance
    const tip=Math.max(.1,len)
    const s=Math.min(tip*.38,1.08*u)
    // Twin foreshortened spinning golden-violet launch muzzle seal & shockwave
    c.save()
    c.translate(Math.min(tip*.38,u*(.62+.65*t)),0)
    c.rotate(pi/2)
    seal(c,0,0,u*(1.35-.55*t),t*3,violet,.88,.4)
    shockwave(c,0,0,u*(1.25+.35*t),blue,sat((1-t)*1.6)*.8,.38,t)
    for(const side of [-1,1]){
      const edge=u*(1.28-.5*t)*side
      flare(c,edge,0,.82*u,gold,pi/2,.55)
    }
    c.restore()
    // 3 staggered supersonic Mach shock-cones perpendicular to the beam
    for(const frac of [.22,.48,.74]){
      if(tip*frac>u*.5){
        shockwave(c,tip*frac,0,u*(.62+.38*frac+.2*t),frac===.48?gold:blue,sat((1-t)*1.55)*.82,.32,pi/2)
      }
    }
    halo(c,tip*.52,0,tip*.65,inkStorm,Math.min(1,.85*u/tip),.5)
    halo(c,tip*.54,0,tip*.62,blue.mid,Math.min(1,.92*u/tip),.85)
    // Double-helix cobalt/violet lightning ribbons coiled around the lance shaft
    for(const side of [-1,1]){
      const line=[]
      for(let i=0;i<=22;i++){
        const k=i/22
        line.push({x:len*k,y:side*u*.28*Math.sin(k*12+t*8)*Math.sin(k*pi)})
      }
      glintTrail(c,line,.085*u,side===1?blue:violet)
    }
    // Blazing core plasma lance shaft
    const pts=[{x:0,y:0,w:.62},{x:tip-s,y:0,w:1.08},{x:tip,y:0,w:0}]
    ribbon(c,pts,u*.15,inkStorm+'b8')
    ribbon(c,pts,u*.125,blue.edge)
    ribbon(c,pts,u*.055,'#fffdf9')
    // Ornate twin-barbed celestial thunder spearhead
    const glint=c.createLinearGradient(-2.1*s,0,0,0)
    glint.addColorStop(0,violet.deep);glint.addColorStop(.45,blue.mid)
    glint.addColorStop(.82,blue.light);glint.addColorStop(1,'#ffffff')
    for(const side of [-1,1]){
      c.save()
      c.translate(tip,0);c.scale(1,side)
      c.beginPath();c.moveTo(0,0);c.lineTo(-1.68*s,-.32*s);c.lineTo(-1.32*s,-.14*s)
      c.lineTo(-2.05*s,-.36*s);c.lineTo(-1.48*s,0);c.closePath()
      c.fillStyle=side===1?glint:blue.light;c.fill()
      c.strokeStyle='#ffe89c';c.lineWidth=.038*u;c.stroke()
      c.beginPath();c.moveTo(0,0);c.lineTo(-1.26*s,-.08*s);c.lineTo(-1.6*s,0)
      c.fillStyle='#fffdf2';c.fill()
      c.restore()
    }
    arc(c,tip*.06,0,tip-s*1.5,0,u*.044,seed,blue,4,1.15,compact)
    // Detonation crater & expanding plasma shockwave at target
    crater(c,tip,u*.65,u*1.95,blue,sat((1-t)*1.65)*.92,0,TY)
    shockwave(c,tip,u*.4,u*(.5+1.85*out(t*1.35)),violet,sat((1-t)*1.55)*.9,TY,0)
    flare(c,tip,0,u*1.45,gold,-.3,.68)
    shards(c,tip,0,u*2.25,t,violet,28,101,0,2.47,.1)
  }else if(finger){
    // Razor-sharp instant golden-white & electric-cyan finger bolt (distinct from t7)
    shockwave(c,u*.25,0,u*(.42+.55*out(t*1.6)),gold,sat((1-t)*1.6)*.72,.35,pi/2)
    arc(c,0,0,len,0,u*.088,seed,blue,2,.38,compact)
    const path=new Path2D()
    path.moveTo(0,0);path.lineTo(len,0)
    stroke(c,path,inkStorm+'88',u*.09)
    stroke(c,path,'#fcffec',u*.042)
    shockwave(c,len,0,u*(.35+1.1*out(t*1.5)),blue,sat((1-t)*1.6)*.78,1,0)
    flare(c,len,0,u*1.12,gold,-1.23,.42)
    shards(c,len,0,u*1.45,t,blue,14,seed+5,0,2.4,.12)
  }else{
    // t0 dual-strand electric cyan & imperial-violet fractal chain arcs + plasma node burst
    const w=u*(.078-.004*hop)
    arc(c,0,0,len,0,w,seed,pal,compact?2:3,1,compact)
    if(!compact)arc(c,0,0,len,0,w*.48,seed+1.7,hop%2?violet:blue,1,1.46,true)
    const px=len*progress
    halo(c,px,0,u*(.48+.24*Math.sin(progress*pi)),pal.mid,1,.7)
    flare(c,px,0,u*(.52+.42*Math.sin(progress*pi)),pal)
    if(!compact&&t<.65)shockwave(c,len,0,u*(.28+.62*out(t*1.5)),pal,sat((1-t)*1.5)*.6,1,0)
  }
  flare(c,0,0,u*(hop?.46:.78),pal,.21)
  c.restore()
}

// Sculpted towering cumulonimbus vortex storm cloud overhead for t1 落雷阵.
function stormCloud(c,u,x,y,age,seed){
  const t=age%.6/.6
  c.save()
  c.translate(x,y)
  const strength=sat((3-age)*4)
  const flash=t<.38?sat(1-t*2.6):0
  c.globalAlpha*=strength*(.9+.1*flash)
  thunderhead(c,0,-u*.32,u*8.2,u*4.1,violet,1,flash)
  crescent(c,0,.05*u,u*2.4,age*3.4,pi*1.72,u*.076,blue,.21,-.7*u)
  crescent(c,0,-.18*u,u*2.64,age*3.4-pi,pi*1.42,u*.052,violet,.2,-.65*u)
  if(t<.48)arc(c,-1.85*u,.05*u,1.82*u,-.08*u,u*.048,seed,blue,3,.9)
  flare(c,0,.1*u,u*(1.62-t*.85),blue,.013,.5)
  c.restore()
}

function strike(c,u,x,y,r,t,seed,index,major,compact,cloud){
  const depth=major&&index===0?1.58:major?1.02:.74
  const pal=index%2?blue:violet
  const drift=(noise(index+7)-.5)*u*(major?3.1:1.52)
  const height=cloud?y-cloud.y:Math.max(7.6*u,y+32)
  const startX=cloud?cloud.x:x+drift
  const delay=major?index*.048:0
  const phase=sat((t-delay)*(major?1.61:1.37))
  const flash=phase>0||!delay?1-phase:.25
  const w=u*depth*(.03+.072*flash)
  c.save()
  c.globalAlpha*=sat((1-t)*1.67)
  // Localized atmospheric storm contrast pool + crater decal at impact
  if(major){
    halo(c,x,y+u*.1,r*1.35,inkStorm,.54,.72*(1-t*.7))
    crater(c,x,y,r*1.28,pal,sat((1-t)*1.65)*.96,index,TY)
    shockwave(c,x,y,r*(.28+1.15*out(t*1.35)),gold,sat((1-t)*1.55)*.9,TY,index)
    if(!compact)shockwave(c,x,y,r*(.4+1.45*out(t*1.15)),blue,sat((1-t)*1.4)*.82,TY,-index)
  }else{
    halo(c,x,y+u*.12,r*(.86+t*.34),pal.deep,.52,.88)
    if(!compact){
      crater(c,x,y,r*.92,pal,sat((1-t)*1.6)*.78,index,TY)
      shockwave(c,x,y,r*(.3+1.05*out(t*1.4)),pal,sat((1-t)*1.5)*.78,TY,0)
    }
  }
  halo(c,x,y-u*.2,u*1.32,pal.mid,1.4,.78)
  if(major||!compact)billow(c,x,y,r*1.18,t,pal,33+index,major?11:8)
  if(phase<1){
    c.save()
    c.globalAlpha*=t<delay?.36:sat((1-phase)*2.25)
    // Dramatic sky thunderhead cloud at top of major bolts (t11 九霄天罚)
    if(major&&!cloud&&!compact){
      thunderhead(c,startX,Math.max(u*.7,y-height+u*.6),u*5.4,u*2.6,pal,.92,flash)
    }
    // Colossal tapered heavenly plasma pillar (indigo sheath -> violet/cobalt -> cyan-white -> gold rim)
    c.save()
    c.translate(x,y)
    c.rotate(Math.atan2(startX-x,height))
    const length=Math.hypot(startX-x,height)
    const col=c.createLinearGradient(-4.8*w,0,4.8*w,0)
    col.addColorStop(0,inkStorm+'00');col.addColorStop(.18,inkStorm+'66')
    col.addColorStop(.38,pal.mid+'99');col.addColorStop(.5,'#f4fdffe8')
    col.addColorStop(.62,pal.mid+'99');col.addColorStop(.82,inkStorm+'66')
    col.addColorStop(1,inkStorm+'00')
    c.fillStyle=col;c.fillRect(-4.8*w,-length,w*9.6,length)
    if(major){
      // Subtle golden divine inner rim along central pillar
      const rim=c.createLinearGradient(-1.6*w,0,1.6*w,0)
      rim.addColorStop(0,'#ffd66b00');rim.addColorStop(.5,'#fff4ac88');rim.addColorStop(1,'#ffd66b00')
      c.globalCompositeOperation='lighter'
      c.fillStyle=rim;c.fillRect(-1.6*w,-length,w*3.2,length)
      // Descending horizontal electric Mach shock-rings along the falling column
      for(const frac of [.24,.52,.78]){
        const ry=-length*(1-frac+phase*.18)
        if(ry>-length&&ry<-u*.2)shockwave(c,0,ry,u*(.95-.2*frac),frac===.52?gold:blue,.72,.28,0)
      }
    }
    c.restore()
    arc(c,startX,y-height,x,y,w*1.08,seed,pal,compact?3:6,.86,compact)
    if(!compact||index===0){
      arc(c,startX+u*.72,y-height,x,y,w*.5,seed+33,blue,3,1.22,compact)
    }
    c.restore()
  }
  const size=u*depth
  flare(c,x,y-u*.14,size*(1.02+flash*.65-t*.6),major?gold:pal,-.061,.54)
  shards(c,x,y,size*(major?2.55:1.82),t,pal,compact?9:21,index+212,-pi/2,2.46,.51)
  if(major){
    shards(c,x,y,size*1.52,t,gold,compact?6:13,36+index,0,tau,.32)
    if(t>.27)shards(c,x,y,size*2.5,(t-.27)*1.37,pal,12,28+index,-pi/2,3.5,.57)
  }
  const d=r*(.16+.84*out(t*1.3))
  crescent(c,x,y,d,t*5+index,pi*1.44,u*.082*(1-.67*t),pal,TY,-d*.21)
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
  // Cracked-earth crater for t6 震地雷; lightweight plasma dome & shockwave for t2 引雷爆
  if(wave){
    crater(c,0,0,r*.98,blue,sat((1-t)*1.6)*.92,0,TY)
    shockwave(c,0,0,radius*1.08,blue,sat((1-t)*1.55)*.92,TY,0)
    shockwave(c,0,0,radius*.76,gold,sat((1-t)*1.6)*.72,TY,t)
  }else if(burst&&!compact){
    halo(c,0,0,radius*1.08,inkStorm,TY,.45)
    shockwave(c,0,0,radius*1.02,violet,sat((1-t)*1.5)*.82,TY,t)
  }
  if(!compact||wave)billow(c,0,0,r,t,pal,13,compact?7:13)
  if(burst){
    // Translucent electromagnetic dome aura
    const dome=c.createRadialGradient(0,-u*.2,radius*.1,0,-u*.2,radius)
    dome.addColorStop(0,pal.edge+'00')
    dome.addColorStop(.68,pal.mid+'2a')
    dome.addColorStop(.92,pal.edge+'58')
    dome.addColorStop(1,pal.mid+'00')
    c.save();c.scale(1,TY);c.fillStyle=dome;c.beginPath();c.arc(0,0,radius,0,tau);c.fill();c.restore()
  }
  const n=compact?16:32
  const points=[]
  for(let i=0;i<=n;i++){
    const a=i*tau/n
    const d=radius*(1+(noise(i%n+seed)-.5)*(burst?.21:.115))
    const q={x:Math.cos(a)*d,y:Math.sin(a)*d*TY,w:.15+noise(i%n+7)}
    points.push(q)
    if(wave&&i%4===1&&t<.64){
      arc(c,q.x*.21,q.y*.21,q.x,q.y,u*.038,seed+i,blue,1,1.1,compact)
    }
    if(burst&&(i+1)%(compact?8:5)===0){
      arc(c,q.x*.32,q.y*.32-u*.42,q.x,q.y,u*.035,seed+i,violet,1,1.24,compact)
    }
  }
  if(burst)flare(c,0,-.57*u,u*(.7+power*.52)*(1-t),violet,.41)
  glintTrail(c,points,u*(compact?.082:wave?.17:.095+.034*power),pal)
  if(!compact){
    crescent(c,0,0,radius*.88,4*t,pi*1.78,u*.055,wave?gold:blue,TY,-radius*.1)
    shards(c,0,-.21*u,r,t,pal,26,13+f.x,0,tau,.21)
  }
  c.restore()
}

export function stormGround(c,cam,f,age){
  const {x,y}=project(cam,f),u=cam.u,r=f.radius*u
  const cage=f.id==='t5',banner=f.kind==='banner'
  const t=age/f.duration,spin=cage?-.85*t:banner?-age*.43:age*.37
  c.save()
  c.globalAlpha*=sat((f.duration-age)*4)
  seal(c,x,y,r,spin,violet,.94)
  if(!banner){
    const count=cage?6:3
    for(let i=0;i<count;i++){
      const a=spin+tau*i/count
      const px=x+Math.cos(a)*r*.86,py=y+Math.sin(a)*r*.86*TY
      shockwave(c,px,py,u*.52,i%2?gold:blue,.55,TY,a)
      halo(c,px,py,u*.8,violet.mid,.52)
      flare(c,px,py,u*.54,blue,a)
    }
  }else{
    // Rhythmic outward pulse ring around t9 引雷幡
    const p=(age%1)/1
    shockwave(c,x,y,r*(.2+.8*out(p)),violet,sat((1-p)*1.4)*.75,TY,0)
  }
  c.restore()
}

function cage(c,u,x,y,r,t,seed){
  const top=u*(.22+out(t*3)*2.02)*(1-.4*t)
  const inner=r*(.94-t*.43)
  const outer=r*.93
  c.save()
  c.globalAlpha*=sat(1.77-1.81*t)
  for(let i=0;i<6;i++){
    const a=tau*i/6-.85*t,b=a+tau/6
    const px=x+Math.cos(a)*outer,py=y+Math.sin(a)*outer*TY
    const qx=x+Math.cos(a)*inner,qy=y+Math.sin(a)*inner*TY-top
    const tx=x+Math.cos(b)*inner,ty=y+Math.sin(b)*inner*TY-top
    const rx=x+Math.cos(b)*outer,ry=y+Math.sin(b)*outer*TY
    // Translucent shimmering violet-cyan plasma force-field curtain
    const wall=c.createLinearGradient(0,py,0,qy)
    wall.addColorStop(0,violet.mid+'66')
    wall.addColorStop(.5,blue.edge+'2e')
    wall.addColorStop(1,violet.edge+'58')
    c.fillStyle=wall
    c.beginPath();c.moveTo(px,py);c.lineTo(qx,qy);c.lineTo(tx,ty);c.lineTo(rx,ry);c.closePath();c.fill()
    // Ground rune ring & glowing cyan-gold pylon pillar
    shockwave(c,px,py,u*.36,gold,.55,TY,0)
    arc(c,px,py,qx,qy,u*.06,seed+i,violet,1,.45)
    arc(c,qx,qy,tx,ty,u*.046,seed+i*3.9,blue,1,.74)
    flare(c,qx,qy,u*.72,i%2?gold:violet,-.34)
    halo(c,px,py,u*.34,blue.edge,TY,.65)
  }
  c.restore()
}

function standard(c,u,x,y,time,age){
  const h=u*(2.55+.08*Math.cos(6*time))
  c.save();c.translate(x,y)
  c.globalAlpha*=sat((5-age)*4)
  halo(c,0,0,u*1.05,violet.mid,.48)
  shockwave(c,0,0,u*.72,gold,.52,TY,time)
  // Metallic gilded bronze banner pole with specular edge
  const pole=c.createLinearGradient(-.08*u,0,.08*u,0)
  pole.addColorStop(0,'#241130');pole.addColorStop(.35,'#f7cf79');pole.addColorStop(.68,'#a36a27');pole.addColorStop(1,'#1e0e29')
  c.fillStyle=pole;c.fillRect(-.075*u,-h,.15*u,h)
  // Crossbar finial
  c.fillStyle='#ffda82';c.fillRect(-.18*u,-h+.06*u,1.25*u,.06*u)
  // 3 orbiting floating Daoist thunder talismans
  for(let i=0;i<3;i++){
    const a=time*2.6+i*tau/3
    talisman(c,Math.cos(a)*u*.78,-h*.55+Math.sin(a)*u*.26,u*.5,Math.sin(a)*.18,i===0?gold:violet,.9)
  }
  c.translate(0,-h);c.scale(u,u)
  const wind=.17*Math.sin(6*time)
  const tip=1.74+.14*Math.cos(5*time)
  c.beginPath()
  c.moveTo(0,0);c.bezierCurveTo(.61,.14+wind,.86,-.46,tip,-.08+wind)
  c.lineTo(tip-.55,.23);c.lineTo(tip-.15,.57+wind)
  c.bezierCurveTo(1,.27,.47,.91+wind,0,.63)
  c.closePath()
  const silk=c.createLinearGradient(0,0,tip,.2)
  silk.addColorStop(0,'#22084d');silk.addColorStop(.38,'#7c48e8')
  silk.addColorStop(.71,'#32125e');silk.addColorStop(1,'#9a5cf2')
  c.fillStyle=silk;c.fill();c.strokeStyle='#ffe194';c.lineWidth=.038;c.stroke()
  // Glowing golden embroidered thunder crest
  c.fillStyle='#fff4bd'
  c.fill(new Path2D('M .29 .35 L .85 .03 L .7 .23 L 1.02 .21 L .37 .6 L .53 .34 Z'))
  // Crackling crown orb
  flare(c,0,0,.92,blue,-.31,.72)
  flare(c,0,0,.55,gold,.45,.65)
  c.restore()
}

function flashStep(c,u,x,y,end,t,seed){
  const dx=end.x-x,dy=end.y-y
  c.save()
  c.globalAlpha*=sat((1-t)*1.69)
  shockwave(c,x,y-.2*u,u*(.42+1.25*out(t*1.4)),blue,sat((1-t)*1.5)*.82,TY,0)
  for(let i=-1;i<2;i++){
    const d=u*(.75+i*.34)
    arc(c,x,y-d,end.x,end.y-u*.65,u*(i?.042:.092),seed+12*i,i?blue:violet,3,1.28)
  }
  shockwave(c,end.x,end.y-.2*u,u*(.35+1.15*out(t*1.3)),violet,sat((1-t)*1.5)*.78,TY,0)
  shards(c,x,y-.73*u,u*1.62,t,blue,24,51,Math.atan2(-dy,-dx),2.85)
  flare(c,end.x,end.y-.97*u,1.35*u,blue,1.23)
  c.restore()
}

// Keep drawDragon() exact while enriching flight with billowing storm-mist wake,
// ground-skimming cyan shockwave rings, crackling wake arcs, and plasma detonation.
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
  // Dark storm mist wake and ground-skimming cyan Mach shockwave rings
  if(points.length>1){
    thunderhead(c,(tail.x+head.x)*.5,Math.min(tail.y,head.y)-u*.9,u*4.8,u*2.2,violet,.48*alpha,Math.sin(time*12)*.5+.5)
    for(let i=0;i<points.length;i+=2){
      const q=points[i]
      shockwave(c,q.x,q.y+u*.91,u*(.75+.35*Math.sin(time*8+i)),i%4?blue:violet,.48*alpha,TY,0)
    }
    if(points.length>2){
      const mid=points[points.length>>1]
      arc(c,tail.x,tail.y,mid.x,mid.y,u*.036,Math.floor(time*14),blue,2,1.1)
    }
  }
  if(points.length>2)shards(c,tail.x,tail.y,u*.9,.55,violet,11,53)
  if(points.length>2||k>.025)drawDragon(c,points,u,time,alpha,first.facing)
  if(age>.11&&points.length>1){
    const endTime=sat((age-.11)/.43)
    crater(c,head.x,head.y+u*.91,1.35*u,violet,sat((1-endTime)*1.4)*.8,0,TY)
    shockwave(c,head.x,head.y+u*.91,u*(.6+1.8*out(endTime*1.3)),blue,sat((1-endTime)*1.5)*.82,TY,0)
    billow(c,head.x,head.y+.83*u,1.95*u,endTime,violet,31,14)
    shards(c,head.x,head.y,1.92*u,endTime,blue,25,98)
  }
  if(age>.14)flare(c,head.x,head.y,alpha*u*.98,blue,-.16)
}

export function stormCharge(c,u,x,y,cast,t){
  const spear=cast.id==='t7',sky=cast.id==='t11',dragon=cast.id==='t10'
  const a=Math.atan2(TY*Math.sin(cast.dir),Math.cos(cast.dir))
  const ox=x+Math.cos(a)*u*.72,oy=y-u*(1.02-.53*Math.sin(a))
  const seed=Math.floor(8*t)
  c.save()
  c.globalAlpha*=sat(t*5)
  if(sky){
    // Massive sky-rending golden-violet Tribulation Wheel + thunderhead swirl + talismans
    const py=y-u*(2.22+out(t)*1.44),r=u*(.82+out(t)*1.52)
    thunderhead(c,x,py-u*.2,u*(3.6+2.8*t),u*(1.8+1.2*t),violet,.85,t)
    seal(c,x,py,r,-t*1.64,violet,.92,.47)
    seal(c,x,py,r*.62,t*2.4,gold,.72,.47)
    for(let i=0;i<3;i++){
      const th=i*tau/3-t*1.64
      const px=x+r*Math.cos(th),qy=py+r*Math.sin(th)*.47
      arc(c,px,qy,ox,oy,u*.042,seed+i*29,i===1?blue:violet,2)
      talisman(c,px,qy-u*.2,u*.44,Math.cos(th)*.2,gold,.88)
      flare(c,px,qy,u*.68,blue,-.41)
    }
    flare(c,x,py,u*t*1.9,gold,.04)
  }else if(spear){
    const dx=Math.cos(a)*u,dy=Math.sin(a)*u
    // Vertical spinning plasma rail-ring crackling with blue-gold bolts
    shockwave(c,ox,oy,u*(1.45-.75*t),blue,.78,.88,t*4)
    for(let j=-1;j<=1;j++){
      const len=(.4+t*1.32)*(j===0?1.9:1.28)
      arc(c,ox-len*dx+j*.52*dy,oy-len*dy-j*.52*dx,ox,oy,
        u*(j?.042:.078),seed+j*3,j?violet:blue,2)
    }
    crescent(c,ox,oy,u*(1.62-.82*t),t*5,-pi*1.66,.072*u,gold,.9)
  }else{
    const n=dragon?5:3
    if(dragon)thunderhead(c,ox,oy-u*1.1,u*3.2,u*1.6,violet,.68,t)
    for(let i=0;i<n;i++){
      const th=t*2.3+i*tau/n,d=u*(1-.56*t)*(dragon?2.05:1)
      arc(c,ox+d*Math.cos(th),oy+d*Math.sin(th),ox,oy,u*.044,seed+i*3.9,violet,1)
    }
  }
  shards(c,ox,oy,u*(spear||sky?2.58:1.28),1-t,blue,16,331,0,tau,0)
  flare(c,ox,oy,u*(.3+(spear||sky?1.22:.62)*t),spear?blue:sky?gold:violet,a,.74)
  c.restore()
}

export function stormShield(c,cam,h,time){
  const {x,y}=project(cam,h),u=cam.u
  const r=u*(1.16+.042*Math.cos(time*7))
  const seed=Math.floor(time*13)
  c.save()
  c.translate(x,y-u*.94)
  c.globalAlpha*=sat((h.shieldUntil-time)*5)
  // Translucent hexagonal rune-etched electric barrier dome
  const dome=c.createRadialGradient(0,0,r*.2,0,0,r*1.16)
  dome.addColorStop(0,'#63cbff00')
  dome.addColorStop(.64,'#7435f922')
  dome.addColorStop(.92,'#63cbff4c')
  dome.addColorStop(1,'#7435f900')
  c.fillStyle=dome;c.beginPath();c.arc(0,0,r*1.16,0,tau);c.fill()
  for(let i=0;i<6;i++){
    const a=pi/6+i*pi/3,b=a+pi/3
    const px=Math.cos(a)*r,py=Math.sin(a)*r*1.12,qx=Math.cos(b)*r,qy=Math.sin(b)*r*1.12
    c.beginPath()
    c.moveTo(px,py);c.lineTo(qx,qy);c.lineTo(qx*.68,qy*.68);c.lineTo(px*.68,py*.68)
    c.fillStyle=i%2?'#635aff4a':'#ad64ff3c';c.fill()
    arc(c,px,py,qx,qy,u*.034,i+seed,i%2?blue:violet,0,.53,true)
    flare(c,px,py,u*(.38+.16*Math.cos(time*9+i)),i%2?gold:violet,a,.75)
  }
  crescent(c,0,0,1.12*r,time*3.9,-pi*.83,.054*u,blue,1.04)
  c.restore()
}

export function stormEffect(c,cam,f,age,compact){
  const {x,y}=project(cam,f),u=cam.u,t=sat(age/f.duration)
  const r=f.radius*u,time=f.start+age
  const seed=Math.floor(time*(f.kind==='bolt'?9:13))+f.x*5+f.y*2
  switch(f.kind){
    case 'chain':return current(c,u,x,y,project(cam,{x:f.tx,y:f.ty}),f,t,seed,compact)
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
      shockwave(c,x,y-u*.6,u*(.55+1.45*out(t*1.4)),violet,sat((1-t)*1.6)*.8,TY,t)
      shards(c,x,y,u*1.85,t,blue,19,12,-pi/2,2.23,.12)
      crescent(c,x,y-u*t*1.86,u*(1.36-.32*t),-t*tau,pi*1.66,u*.11*(1-t),violet)
  }
}
