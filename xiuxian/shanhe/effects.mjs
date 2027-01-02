import {project,TY} from './scenery.mjs'
import {clamp,dist} from './path.mjs'
import {tau,sat,out,jade,gold,violet,blue,impact,shards,crescent,ribbon,shockwave,seal,halo,inkSlash} from './spell-light.mjs'
import {swordGround,swordCharge,swordEffect,swordMarks,swordShield,twinFlight} from './sword-light.mjs'
import {arc,stormGround,stormCharge,stormEffect,stormShield,dragonFlight} from './thunder-light.mjs'
import {shoals} from './tide.mjs'
const cool='#72f7e1',hot='#ffe3a3'
export function ellipse(c,x,y,r){
  c.beginPath()
  c.ellipse(x,y,Math.max(.1,r),Math.max(.1,r*TY),0,0,tau)
}
function glyph(c,x,y,r,t,color){
  c.save();c.translate(x,y);c.scale(1,TY);c.rotate(t)
  c.strokeStyle=color;c.lineWidth=1.2
  for(const ratio of [1,.88,.39]){
    c.beginPath();c.arc(0,0,Math.max(.1,r*ratio),0,tau);c.stroke()
  }
  for(let j=0;j<8;j++){
    c.rotate(tau/8)
    c.beginPath()
    c.moveTo(r*.4,0);c.lineTo(r*.76,0)
    c.moveTo(r*.88,-r*.12);c.lineTo(r*.65,0);c.lineTo(r*.88,r*.12)
    c.moveTo(r,-r*.047);c.lineTo(r*1.095,0);c.lineTo(r,r*.047)
    c.stroke()
  }
  c.restore()
}
function warning(c,cam,g,f,rimOnly=false){
  const {x,y}=project(cam,f),r=f.radius*cam.u
  const t=clamp((g.time-f.start)/(f.until-f.start||1),0,1)
  const color=f.safe?'#68edff':f.kind==='wall'||f.kind==='ice'?'#9dccfa':f.harmless?'#e4b76b':'#ff6241'
  c.save()
  c.translate(x,y);c.scale(1,TY)
  c.strokeStyle=color
  c.lineWidth=2.3
  const alarm=f.warning&&!f.harmless&&!f.safe
  c.fillStyle=color+(f.safe?'56':alarm?'25':'33')
  function path(size){
    c.beginPath()
    if(f.tx!=null){
      const tip=project(cam,{x:f.tx,y:f.ty})
      const u=tip.x-x,v=(tip.y-y)/TY,a=Math.atan2(v,u)-Math.PI/2
      c.arc(u,v,r*size,a,a+Math.PI);c.arc(0,0,r*size,a+Math.PI,a+tau)
    }else if(f.halfAngle!=null){
      c.moveTo(0,0)
      c.arc(0,0,r*size,f.dir-f.halfAngle,f.dir+f.halfAngle)
    }else{
      c.arc(0,0,r*size,0,tau)
      if(f.innerRadius&&!rimOnly){
        c.moveTo(f.innerRadius*cam.u,0)
        c.arc(0,0,f.innerRadius*cam.u,0,tau,0,true)
      }
    }
    c.closePath()
    for(const s of rimOnly?[]:f.shelters||[]){
      const dx=(s.x-f.x)*cam.u,dy=(s.y-f.y)*cam.u
      c.moveTo(dx+s.radius*cam.u,dy)
      c.arc(dx,dy,s.radius*cam.u,tau,0,true)
    }
  }
  path(1)
  if(rimOnly){
    c.strokeStyle='#ff4a30';c.lineWidth=2;c.stroke()
    if(f.innerRadius){
      c.strokeStyle='#70ffe4';c.beginPath();c.arc(0,0,f.innerRadius*cam.u,0,tau);c.stroke()
    }
    c.restore()
    return
  }
  c.fill('evenodd');c.stroke()
  if(alarm&&!f.innerRadius&&!f.shelters?.length){
    path(.05+.95*t)
    c.fillStyle=t>.8?'#ff411a80':'#fa563343';c.fill()
    c.strokeStyle='#ffce88';c.lineWidth=1.25;c.stroke()
  }
  if(f.innerRadius){
    c.strokeStyle='#70ffe4';c.beginPath();c.arc(0,0,f.innerRadius*cam.u,0,tau);c.stroke()
  }
  c.restore()
  if(f.kind==='wall'){
    const p=project(cam,{x:f.tx,y:f.ty})
    const n=Math.ceil(Math.hypot(p.x-x,p.y-y)/10)
    for(let i=0;i<=n;i++){
      const u=x+(p.x-x)*i/n,v=y+(p.y-y)*i/n
      c.beginPath();c.moveTo(u-8,v);c.lineTo(u+3,v-cam.u*(.85+.4*Math.cos(i*13)));c.lineTo(u+9,v)
      c.fillStyle=i%2?'#dafeffbc':'#95c8ffb9';c.fill()
      c.strokeStyle='#dff6ff';c.lineWidth=1;c.stroke()
    }
  }
}
function slopeMarks(c,cam,g){
  if(g.region!=='sha'||g.mode!=='field')return
  for(const e of g.enemies)if(e.slopeDir!=null&&dist(e,g.hero)<23){
    const p=project(cam,e.home)
    c.save();c.translate(p.x,p.y);c.scale(1,TY);c.rotate(e.slopeDir)
    c.strokeStyle='#44261980';c.lineWidth=2.5
    for(const dx of [-.61,.61]){
      c.beginPath();c.moveTo(-2*cam.u,dx*cam.u);c.lineTo(4*cam.u,dx*cam.u);c.stroke()
    }
    c.strokeStyle='#f0c37c99'
    for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(cam.u*j,-.4*cam.u);c.lineTo(cam.u*(j+.45),0);c.lineTo(cam.u*j,.4*cam.u);c.stroke()
    }
    c.restore()
  }
}
export function onGround(c,cam,g){
  c.save()
  const u=cam.u,t=g.time
  slopeMarks(c,cam,g)
  for(const q of shoals(g)){
    for(let i=0;i<10;i++){
      const a=i/10
      const p=project(cam,{x:q.x+(q.tx-q.x)*a,y:q.y+(q.ty-q.y)*a+.23*Math.sin(i*2.7)})
      ellipse(c,p.x,p.y,u*(.39+.08*Math.sin(i*3)))
      c.fillStyle='#192b35cf';c.fill()
      c.lineWidth=2;c.strokeStyle='#91e9e5';c.stroke()
      c.fillStyle='#e1f4de';c.globalAlpha=.4+.2*Math.sin(t*5-i*.8);c.fill();c.globalAlpha=1
    }
  }
  if(g.walk?.points.length){
    c.setLineDash([2,10]);c.lineCap='round'
    c.beginPath()
    const p=project(cam,g.hero)
    c.moveTo(p.x,p.y)
    for(const q of g.walk.points){
      const pt=project(cam,q)
      c.lineTo(pt.x,pt.y)
    }
    c.lineWidth=3;c.lineDashOffset=-t*26;c.strokeStyle='#ffd88fb3';c.stroke()
    c.setLineDash([])
    const dest=project(cam,g.walk.goal)
    glyph(c,dest.x,dest.y,u*.48,t,hot)
  }
  if(g.enemies.some(e=>e.aggro&&dist(g.hero,e)<9)){
    const pt=project(cam,g.hero)
    c.strokeStyle=g.p.school==='sword'?'#acffe0c0':'#cccefff0'
    c.lineWidth=1.4
    ellipse(c,pt.x,pt.y,u*.66);c.stroke()
  }
  if(g.target){
    const p=project(cam,g.target)
    c.strokeStyle='#ffb467';c.lineWidth=2
    ellipse(c,p.x,p.y,u*.86);c.stroke()
  }
  if(g.trial?.spring){
    const p=project(cam,g.trial.spring)
    glyph(c,p.x,p.y,u*1.9,t,'#82ffbe')
  }
  for(const f of g.effects)if((f.kind==='field'||f.kind==='banner')&&t>=f.start){
    const draw=f.school==='sword'?swordGround:stormGround
    draw(c,cam,f,t-f.start)
  }
  for(const f of g.hazards)if(f.until>t)warning(c,cam,g,f)
  c.restore()
}

const ember={deep:'#67201b',mid:'#ef4123',edge:'#ff8544',light:'#ffddb0'}
const force=f=>f.crit?3:f.weight??(f.source==='basic'?0:1)
// The school leaves a short-lived mark even when the central flash turns
// gold. Project the actual blow into the same plane as the victim's recoil.
function contact(c,x,y,u,f,age,seed,compact){
  const strength=force(f),heavy=strength>=2
  const t=age/(.2+strength*.043)
  if(t>=1)return
  const pal=f.source==='basic'?gold:f.source?.[0]==='t'?violet:jade
  const dir=f.dir??0,a=Math.atan2(Math.sin(dir)*TY,Math.cos(dir))
  const r=u*(.84+strength*.2)*(compact&&!f.crit?.68:1)
  const cy=y-.83*u,spread=out(t*1.48)
  c.save()
  c.globalAlpha*=sat((1-t)*1.55)
  if(heavy){
    shockwave(c,x,cy,r*(.28+1.08*out(t*1.25)),f.crit?gold:pal,sat((1-t)*1.5)*.86,TY,a)
    const sweep=pal===violet?4.85:2.9
    crescent(c,x,y,r*(.22+.95*out(t)),dir-sweep*.5,sweep,r*.07*(1-t),pal)
  }
  if(t<.8&&strength>0){
    if(pal===violet){
      const n=compact&&!heavy?1:heavy?4:2
      for(let i=0;i<n;i++){
        const angle=a+i*tau/n+.42*Math.sin(seed+i*2.4+t*7)
        const reach=r*(.28+.92*spread)*(i%2?.72:1)
        arc(c,x,cy,x+Math.cos(angle)*reach,cy+Math.sin(angle)*reach*.83,
          r*.06*(1-t),seed+i*3+Math.floor(age*25),i%2?blue:violet,compact?0:1,1,compact)
      }
    }else{
      if(heavy&&!compact){
        inkSlash(c,x,cy,r*.92,a-.18,1,f.crit?gold:pal,sat((1-t)*1.5)*.78,.9,1)
      }
      c.save()
      c.translate(x,cy)
      c.rotate(a-.41+.23*t)
      const speed=r*spread
      const cut=[{x:-r*.95+.65*speed,y:r*.14},{x:speed*.35,y:0,w:1},
        {x:r*.28+speed*1.12,y:-r*.09,w:0}]
      ribbon(c,cut,r*.11*(1-t),pal.mid)
      ribbon(c,cut,r*.055*(1-t),pal.light)
      c.restore()
    }
    shards(c,x,cy,r*1.64,t,pal,compact?3:heavy?12:7,seed+23,a,1.65,.19)
  }
  c.restore()
  impact(c,x,cy,r,t,f.crit?gold:pal,seed,heavy,compact)
}
function feedback(c,cam,f,age,compact){
  const u=cam.u,{x,y}=project(cam,f),t=sat(age/f.duration)
  const seed=f.x*3.7+f.y*3.6
  switch(f.kind){
    case 'hit':return contact(c,x,y,u,f,age,seed,compact)
    case 'hurt':return impact(c,x,y-.83*u,u,age/.24,ember,seed,false,compact)
    case 'death':return shards(c,x,y-.69*u,u*1.46,t,gold,compact?6:15,seed,-Math.PI/2,4.73,.67)
    case 'spark':return shards(c,x,y-.83*u,u*f.radius*1.91,t,f.id==='s3'?gold:blue,compact?4:9,seed)
    case 'ring': // The trial ward has no player school.
      shockwave(c,x,y,f.radius*u*(.72+.3*t),jade,sat((1-t)*1.4)*.8,TY,t)
      crescent(c,x,y,f.radius*u*(.75+.25*t),t*tau,tau,.11*u*(1-t),jade)
      return shards(c,x,y,f.radius*u,t,jade,16,seed,-Math.PI/2,3.6,.13)
    case 'heal':
    case 'level':{
      const r=f.radius*u
      const pal=f.kind==='level'?gold:jade
      c.save()
      c.globalAlpha*=sat((1-t)*2.2)
      seal(c,x,y,r*(.58+.52*out(t)),t*1.6,pal,.85,TY)
      shockwave(c,x,y,r*(.45+.95*out(t)),pal,sat((1-t)*1.6)*.75,TY,t)
      // Upward luminous aura column
      const col=c.createLinearGradient(x,y,x,y-u*2.8)
      col.addColorStop(0,pal.edge+'77')
      col.addColorStop(.45,pal.mid+'33')
      col.addColorStop(1,pal.light+'00')
      c.globalCompositeOperation='lighter'
      c.fillStyle=col
      c.fillRect(x-r*.55,y-u*2.8,r*1.1,u*2.8)
      // Rising spirit-mote ribbons
      for(let j=0;j<10;j++){
        const ph=(t*1.4+j*.13)%1
        const mx=x+Math.sin(j*2.4+t*4)*r*.68
        const my=y-u*(.2+ph*2.2)
        halo(c,mx,my,u*(.1+.08*(1-ph)),j%2?pal.light:pal.edge,1.8,sat((1-ph)*1.5)*.9)
      }
      c.restore()
    }
  }
}

export function inAir(c,cam,g,revealHero){
  const {hero:h,time}=g,u=cam.u
  const sword=g.p.school==='sword'
  c.save()
  c.lineCap=c.lineJoin='round'
  const cast=h.castLight
  if(cast&&h.hp>0&&cast.until>time){
    const {x,y}=project(cam,h)
    const charge=sword?swordCharge:stormCharge
    charge(c,u,x,y,cast,sat((time-h.actionStart)/(cast.until-h.actionStart)))
  }
  const dragon=[],twins=[],sparks=[],rings=[]
  const hitSlots=new Map()
  const compact=g.effects.length>18
  for(const f of g.effects){
    const age=time-f.start
    if(age<0||age>=f.duration)continue
    if(f.kind==='dragon')dragon.push(f)
    else if(f.id==='s6'&&f.kind==='line')twins.push(f)
    else if(f.kind==='bolt')stormEffect(c,cam,f,age,compact)
    else if(f.kind==='hit'){
      // Upgrade the first impact in place, leaving combat events and labels intact.
      const key=f.x+','+f.y+','+f.start
      const slot=hitSlots.get(key)
      if(slot===undefined){
        hitSlots.set(key,sparks.length)
        sparks.push(f)
      }else if(force(f)>force(sparks[slot]))sparks[slot]=f
    }else if(!f.school||f.kind==='spark')sparks.push(f)
    else if(f.school==='sword'||f.id==='basic'||f.id==='dodge')swordEffect(c,cam,f,age)
    else {
      // Adjacent detonations can all hit the same victim. Keep individual hit
      // sparks, but avoid laying dozens of almost identical rings over a mob.
      if(f.id==='t2'&&f.kind==='ring'&&compact){
        if(rings.some(p=>dist(p,f)<1.68)||rings.length>=6)continue
        rings.push(f)
      }
      stormEffect(c,cam,f,age,compact)
    }
  }
  if(twins.length)twinFlight(c,cam,twins,time)
  if(dragon.length)dragonFlight(c,cam,dragon,time)
  for(const f of sparks)feedback(c,cam,f,time-f.start,compact)
  if(cast||g.effects.some(f=>f.school||f.kind==='bolt'))revealHero?.()
  swordMarks(c,cam,h,time)
  if(h.shield>0){
    const shield=sword?swordShield:stormShield
    shield(c,cam,h,time)
  }
  // Keep the exact perimeter of incoming attacks legible above the spell art.
  for(const f of g.hazards){
    if(f.until>time&&f.warning&&!f.harmless&&!f.safe)warning(c,cam,g,f,true)
  }
  c.restore()
}
