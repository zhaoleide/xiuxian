import {project,TY} from './scenery.mjs'
import {clamp,dist} from './path.mjs'
import {halo,arc} from './spell-light.mjs'
import {shoals} from './tide.mjs'
const tau=Math.PI*2
const cool='#72f7e1',hot='#ffe3a3',light='#b1beff'
export function ellipse(c,x,y,r){
  c.beginPath()
  c.ellipse(x,y,Math.max(.1,r),Math.max(.1,r*TY),0,0,tau)
}
function blade(c,x,y,len,dir,color){
  c.save()
  c.translate(x,y)
  c.rotate(dir)
  c.beginPath()
  c.moveTo(len,0);c.lineTo(len*.41,-len*.08);c.lineTo(0,-len*.036)
  c.lineTo(0,len*.036);c.lineTo(len*.41,len*.08);c.closePath()
  c.fillStyle=color;c.fill()
  c.fillStyle='#fff8cf';c.fillRect(-len*.18,-1,len*.94,2)
  c.fillStyle='#e9af4d';c.fillRect(-2,-.16*len,3,.32*len)
  c.restore()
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
function warning(c,cam,g,f){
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
      if(f.innerRadius){
        c.moveTo(f.innerRadius*cam.u,0)
        c.arc(0,0,f.innerRadius*cam.u,0,tau,0,true)
      }
    }
    c.closePath()
    for(const s of f.shelters||[]){
      const dx=(s.x-f.x)*cam.u,dy=(s.y-f.y)*cam.u
      c.moveTo(dx+s.radius*cam.u,dy)
      c.arc(dx,dy,s.radius*cam.u,tau,0,true)
    }
  }
  path(1);c.fill('evenodd');c.stroke()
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
  for(const f of g.effects)if(f.kind==='field'||f.kind==='banner'){
    const {x,y}=project(cam,f)
    const color=f.school==='sword'?cool:light
    const r=f.radius*u
    c.fillStyle=color+'28';ellipse(c,x,y,r);c.fill()
    glyph(c,x,y,r,t*.34,color+'bd')
    if(f.kind==='banner')blade(c,x,y,u*1.86,-Math.PI/2,light)
  }
  for(const f of g.hazards)if(f.until>t)warning(c,cam,g,f)
  c.restore()
}
function flash(c,cam,g,f){
  const phase=clamp((g.time-f.start)/f.duration,0,1),k=1-phase
  const u=cam.u,{x,y}=project(cam,f)
  const color=f.school==='thunder'||f.kind==='bolt'?light:f.id==='basic'?hot:cool
  const r=f.radius*u
  c.globalAlpha=Math.min(1,k*2.4)
  if(f.kind==='line'||f.kind==='dash'){
    const q=project(cam,{x:f.tx,y:f.ty}),theta=Math.atan2(q.y-y,q.x-x)
    const scale=Math.hypot(q.x-x,q.y-y)
    const stroke=c.createLinearGradient(x,y,q.x,q.y)
    stroke.addColorStop(0,color+'04');stroke.addColorStop(.48,color);stroke.addColorStop(1,color+'91')
    c.beginPath();c.moveTo(x,y-.58*u);c.lineTo(q.x,q.y-.58*u)
    c.strokeStyle=stroke;c.lineWidth=u*.24*k+2
    c.globalAlpha*=.45;c.stroke()
    c.lineWidth=2;c.globalAlpha*=2;c.stroke()
    if(f.kind==='line'&&scale>u*.6){
      const progress=Math.min(1,phase*1.55)
      const px=x+(q.x-x)*progress,py=y+(q.y-y)*progress-u*.58
      halo(c,px,py,u*.85,'#53d1a8',.58)
      blade(c,px,py,u*1.24,theta,'#dafff3')
    }
  }else if(f.kind==='chain'||f.kind==='dragon'){
    const q=project(cam,{x:f.tx,y:f.ty})
    arc(c,x,y-u*.91,q.x,q.y-u*.79,color,g.time,f.x-f.y)
    halo(c,q.x,q.y-u*.76,u*.65,'#7494ff',1.16)
  }else if(f.kind==='bolt'){
    const n=f.radius>2?3:1
    for(let i=0;i<n;i++){
      const d=n===1?0:i-1
      const dx=r*.5*d,dy=d===0?.12:-.16
      const sy=y+dy*r*.6
      arc(c,x+dx,sy,x+dx+u*(.63*d+.37),Math.max(-24,y-u*(6.7+Math.sin(i))),color,g.time,i+f.x)
      halo(c,x+dx,sy,u*(1.28-.61*phase),'#896eff',.36)
      c.strokeStyle='#dcf2ffda';c.lineWidth=1.1
      for(let j=0;j<5;j++){
        const a=j*2.4+f.x,d=u*(.18+phase)*(.8+.21*Math.sin(j))
        c.beginPath()
        c.moveTo(x+dx+Math.cos(a)*d*.7,sy+Math.sin(a)*d*.3)
        c.lineTo(x+dx+Math.cos(a)*d,sy+Math.sin(a)*d*.5)
        c.stroke()
      }
    }
    ellipse(c,x,y,r*phase);c.lineWidth=2;c.strokeStyle='#cee2ff';c.stroke()
  }else if(f.kind==='fan'||f.kind==='ring'){
    const fan=f.kind==='fan',a=fan?Math.atan2(f.ty-f.y,f.tx-f.x):0
    const angle=fan?f.halfAngle:Math.PI
    c.save()
    c.translate(x,y-(fan?.55:.22)*u);c.scale(1,TY)
    const reach=r*(.56+.44*Math.sqrt(phase))
    const fill=c.createRadialGradient(0,0,0,0,0,Math.max(2,reach))
    fill.addColorStop(0,color+'00');fill.addColorStop(.6,color+'13');fill.addColorStop(.94,color+'90');fill.addColorStop(1,'#f0ffff')
    c.fillStyle=fill;c.beginPath();c.moveTo(0,0)
    c.arc(0,0,reach,a-angle,a+angle);c.fill()
    c.strokeStyle=color;c.lineWidth=1.4
    c.beginPath();c.arc(0,0,reach*.92,a-angle*.92,a+angle*.92);c.stroke()
    if(f.id==='s11')for(let j=-4;j<=4;j++){
      const theta=a+j*angle/4
      blade(c,Math.cos(theta)*reach*.85,Math.sin(theta)*reach*.85,u*1.6,theta,hot)
    }
    c.restore()
  }else if(['heal','level','shield','mark'].includes(f.kind)){
    const col=f.kind==='level'?hot:cool
    glyph(c,x,y,r*(.5+.6*phase),phase,col)
    for(let j=0;j<12;j++){
      c.fillStyle=col
      c.fillRect(x+Math.sin(j*2.4)*r*.72,y-u*phase*(1+Math.sin(j)*.48),2,u*.2)
    }
  }else if(f.kind==='hit'||f.kind==='spark'||f.kind==='hurt'||f.kind==='death'){
    const count=f.kind==='death'?12:f.crit?9:4
    if(phase>.55)return
    c.fillStyle=f.kind==='hurt'?'#ffb08e':f.kind==='spark'?light:'#ffedba'
    for(let i=0;i<count;i++){
      const a=i*2.4+f.x,d=u*phase*(.9+.73*Math.cos(i*5))
      c.fillRect(x+d*Math.cos(a),y-.75*u+d*Math.sin(a),2.4,4)
    }
  }
}
export function inAir(c,cam,g){
  const {hero:h,time:t}=g,u=cam.u
  c.save()
  c.globalCompositeOperation='lighter'
  c.lineCap=c.lineJoin='round'
  for(const f of g.effects)if(t>=f.start)flash(c,cam,g,f)
  c.globalAlpha=.88
  for(const m of h.marks||[]){
    const {x,y}=project(cam,m)
    glyph(c,x,y,u*.53,t,cool)
    blade(c,x-u*.39,y-u*1.38+Math.sin(t*5)*3,u*1.46,1.29,'#b4fff8')
  }
  if(h.shield>0){
    const {x,y}=project(cam,h)
    const color=g.p.school==='thunder'?light:cool
    c.beginPath();c.ellipse(x,y-u*.89,u*.89,u*1.14,0,0,tau)
    c.strokeStyle=color+'c7';c.lineWidth=1.65;c.stroke()
    c.fillStyle=color+'19';c.fill()
    for(let i=0;i<3;i++){
      const a=t*2+i*tau/3
      blade(c,x+.87*u*Math.cos(a),y+Math.sin(a)*.4*u-u*.57,u*.66,-1.48,color)
    }
  }
  c.restore()
}
