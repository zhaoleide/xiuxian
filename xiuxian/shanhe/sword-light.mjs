import {project,TY} from './scenery.mjs'
import {tau,pi,sat,out,jade,gold,noise,halo,flare,stroke,ribbon,glintTrail,shards,seal,crescent,billow} from './spell-light.mjs'

// The blade, recessed jade fuller, gilded guard and wrapped grip are baked at
// two colour temperatures. The tip is the anchor for both flight and planting.
const blades=new Map()
function forge(pal){
  const tile=document.createElement('canvas')
  tile.width=552;tile.height=168
  const c=tile.getContext('2d')
  c.translate(155,84)
  c.lineJoin='round'
  const paint=(path,color,ink,width=2)=>{
    const p=new Path2D(path)
    c.fillStyle=color;c.fill(p)
    if(ink)stroke(c,p,ink,width)
  }
  const face=c.createLinearGradient(0,-22,0,23)
  for(const [t,col] of [[0,pal.edge],[.12,'#fdfff2'],[.36,pal.light],[.48,pal.mid],[.50,'#ffffff'],[.61,pal.light],[.68,pal.deep],[.87,pal.mid],[1,pal.light]])face.addColorStop(t,col)
  paint('M 0 0 L 13 -23 Q 220 -19 317 -14 L 392 0 L 317 14 Q 211 19 13 23 Z',face,pal.deep,5)
  paint('M 0 0 L 13 -23 Q 220 -19 317 -14 L 392 0 L 317 14 Q 211 19 13 23 Z',face,pal.light,2.6)
  paint('M 0 0 L 32 -13 L 106 0 L 32 13 Z',pal.deep,'#ffd483',3)
  paint('M 46 0 L 121 -4 L 367 0 L 121 4 Z','#fffdeb')
  paint('M -18 -8 L -83 -7 L -96 0 L -83 7 L -18 8 Z','#0e3c49','#ffdb7d',4)
  for(let x=-72;x<-24;x+=12)paint('M '+x+' -7 l 6 0 l -8 14 l -6 0 Z','#e1a548')
  paint('M -107 0 l 20 -13 l 16 13 l -16 13 Z',pal.mid,'#fff0a2',3)
  for(const sign of [-1,1]){
    c.save();c.scale(1,sign)
    paint('M -31 3 Q -36 -30 -9 -46 L 2 -34 L 48 -73 Q 48 -40 31 -30 L 59 -36 L 14 -9 L 8 1 Z','#916235',pal.deep,5)
    paint('M -28 -8 Q -30 -28 -8 -44 L 2 -33 L 47 -72 Q 43 -43 16 -28 L 49 -32 L 20 -14 L -3 -5 Z','#ffc467','#fff5b8',3)
    paint('M 5 -26 L 37 -56 L 26 -34 L -8 -12 Z','#fffbd2')
    paint('M -4 -17 Q -43 -57 -65 -47 Q -39 -58 -7 -40 L 12 -17 Z',pal.edge)
    c.restore()
  }
  paint('M -35 0 L 2 -27 L 41 0 L 2 27 Z',pal.deep,'#ffce71',4)
  paint('M -19 0 L 0 -16 L 22 0 L 0 16 Z',pal.mid,pal.light,3)
  paint('M -13 0 L 0 -12 L 14 0 Z','#fcfff8')
  return tile
}

export function blade(c,x,y,len,dir,pal=jade){
  if(len<=1)return
  if(!blades.has(pal))blades.set(pal,forge(pal))
  c.save()
  c.translate(x,y);c.rotate(dir)
  c.drawImage(blades.get(pal),-len*547/392,-len*84/392,len*552/392,len*168/392)
  c.restore()
}

export function warmBladeArt(){
  if(typeof document==='undefined')return
  for(const pal of [jade,gold])if(!blades.has(pal))blades.set(pal,forge(pal))
}

function flying(c,x,y,angle,len,tail,pal,shine){
  c.save()
  c.translate(x,y);c.rotate(angle)
  const l=len+tail
  const g=c.createLinearGradient(-l,0,0,0)
  g.addColorStop(0,pal.mid+'00');g.addColorStop(.5,pal.mid+'9c');g.addColorStop(.85,pal.edge+'e1');g.addColorStop(1,'#ffffff')
  c.fillStyle=g
  c.beginPath();c.moveTo(-l,-len*.035)
  c.quadraticCurveTo(-len*.72,-len*.26,0,0)
  c.quadraticCurveTo(-len*.69,len*.26,-l,len*.035)
  c.fill()
  c.save()
  c.globalCompositeOperation='lighter'
  halo(c,-len*.59,0,len*.86,pal.mid,.25,.85)
  halo(c,-l*.5,0,l*.51,pal.edge,.045,.9)
  c.restore()
  blade(c,0,0,len,0,pal)
  if(shine)flare(c,-len,0,len*.45,pal,-.45,.95)
  c.restore()
}

// Two turns cut in opposing directions. The finisher is a narrow vertical chop.
// The brush opens at the leading edge and splinters into gold along the tip.
function slash(c,u,f,x,y,t){
  const circle=f.id==='s2',pull=f.id==='s5',finisher=f.step===3
  const a=circle?f.dir:Math.atan2(f.ty-f.y,f.tx-f.x)
  const sense=f.step===2||pull?-1:1
  const pal=finisher?gold:jade,r=f.radius*u
  const progress=out(t*1.64)
  const half=circle?pi:f.halfAngle
  const sweep=2*half*(.4+.6*progress)
  const end=a+sense*(-half+sweep)
  const reach=r*(pull?1-.63*out(t):.8+.2*progress)
  const start=a-sense*half+sense*half*.66*t*t
  const y0=y-u*(circle?.64:pull?.54:.78)
  c.save()
  c.globalAlpha*=sat(1.6-t*1.65)
  if(circle)billow(c,x,y,r*1.21,t,jade,3,18)
  if(finisher){
    const ux=Math.cos(a),uy=Math.sin(a)*TY
    const points=[]
    for(let i=0;i<=24;i++){
      const p=i/24,v=r*(.38+.68*Math.sin(p*pi*.73))
      points.push({x:x+ux*v-Math.sin(a)*(p-.48)*r*.44,y:y+uy*v-(1-p)*r*1.19})
    }
    glintTrail(c,points,.2*u,gold)
    crescent(c,x,y0,r*.91,a+half,-half*2,.112*u,jade)
    flare(c,x+ux*r*.94,y+uy*r-.6*u,u*(1.15-t),gold,-.73,.68)
  }else{
    const points=[],rim=[],filigree=[],brush=[]
    for(let i=0;i<=42;i++){
      const p=i/42,b=start+(end-start)*p
      const d=reach*(.72+.28*p+.034*Math.sin(p*6.1))
      const wobble=circle?.36*Math.sin(b+.3):(p-.54)*(pull?.3:1.05)*sense
      const lift=y0+wobble*u
      const pt=k=>({x:x+Math.cos(b)*d*k,y:lift+Math.sin(b)*d*k*TY,w:Math.sin(p*pi)**.62*(.42+p*.8)})
      points.push(pt(1));rim.push(pt(1.1));filigree.push(pt(.79+.15*p))
      const bristle=pt(.91+.019*Math.cos(p*15))
      bristle.w*=.13+noise(i+31)*.98
      brush.push(bristle)
    }
    ribbon(c,brush,u*(circle?.48:.29),jade.mid+'81')
    glintTrail(c,points,(circle?.26:pull?.21:.148)*u,pal)
    ribbon(c,rim,u*.02,'#fff7b9')
    ribbon(c,filigree,u*.028,'#bbfff1')
    const tip=points[37]
    flare(c,tip.x,tip.y,u*(1.05-.7*t),pal,end-.4,.4)
    if(circle){
      crescent(c,x,y0+.32*u,reach*.94,end+.28,pi*1.19,.12*u,gold,TY,-.42*reach)
      crescent(c,x,y0-.14*u,reach*.69,end-.11,pi*1.43,.09*u,jade,TY,-.29*reach)
    }
    if(pull){
      for(const side of [-1,1]){
        const back=[]
        for(let i=0;i<=20;i++){
          const p=i/20,b=a+half*(1-p)*side
          const v=r*(.96-p*(.49+.25*t))
          back.push({x:x+Math.cos(b)*v,y:y0+Math.sin(b)*v*TY-u*.45*Math.sin(pi*p)})
        }
        glintTrail(c,back,u*.104,side===1?gold:jade)
        const p=back.at(-1)
        flare(c,p.x,p.y,u*.46,gold,a)
      }
    }
  }
  const count=circle?37:pull?23:14
  c.fillStyle='#ffe79a'
  for(let i=0;i<count;i++){
    const b=a+half*(noise(i+11)*2-1),d=reach*(.87+.4*noise(i+9)*t)
    const px=x+Math.cos(b)*d,py=y0+Math.sin(b)*d*TY-u*t*noise(i+4)
    c.beginPath()
    c.ellipse(px,py,u*(.026+.079*noise(i+36)),1,b+pi*.48,0,tau)
    c.fill()
  }
  c.restore()
}

// A fan of three staggered volleys. A longer central sword cuts through the
// quieter second rank. The outermost tips stop at the real sector boundary.
function barrage(c,u,f,x,y,t){
  const dir=Math.atan2(f.ty-f.y,f.tx-f.x),range=f.radius*u,half=f.halfAngle
  c.save()
  c.translate(x,y-.72*u)
  c.globalAlpha*=sat(1.46-1.55*t)
  const radius=range*out(t*1.92)
  halo(c,.48*radius*Math.cos(dir),.48*radius*Math.sin(dir)*TY,radius*.66,jade.deep,TY,.63)
  // The first row breaks into luminous fragments as the rear swords arrive.
  for(let i=-4;i<=4;i++){
    const a=dir+half*i*.224
    const t0=sat((t-.35-.16*noise(i+48))*1.87)
    if(!t0)continue
    const d=range*(.83+.098*noise(9+i))
    const px=Math.cos(a)*d,py=Math.sin(a)*d*TY
    billow(c,px,py+u*.57,u*1.39,t0,jade,i,7)
    shards(c,px,py,u*1.42,t0,i%2?gold:jade,12,53+i,a,2.74,.22)
  }
  for(const side of [-1,1]){
    const a=dir+side*half
    const q=[]
    for(let i=0;i<=24;i++){
      const p=i/24,b=a-side*.12*Math.sin(pi*p)
      q.push({x:Math.cos(b)*p*radius,y:Math.sin(b)*p*radius*TY-u*Math.sin(pi*p)*.42})
    }
    glintTrail(c,q,u*.082,jade)
  }
  crescent(c,0,0,radius,dir-half,half*2,u*.062,jade)
  crescent(c,0,0,radius*.94,dir-half*.98,half*1.96,u*.024,gold)
  const blades=[]
  for(let row=0;row<3;row++){
    const n=[11,9,7][row]
    for(let j=0;j<n;j++){
      const seed=j+row*47
      const lane=(j-(n-1)*.5)/((n-1)*.5)
      const a=dir+lane*half*(.95-.055*row)+.037*(noise(seed)-.5)
      const k=sat((t-.118*row-noise(8+seed)*.057)*1.91)
      if(k<=0||k>=1)continue
      const depth=1-(1-k)**1.7
      const d=range*(.23+depth*(.76-.025*row-.046*noise(seed+3)))
      const dx=Math.cos(a),dy=Math.sin(a)*TY
      const lift=(1-depth)*u*(1.1+row*.51-.76*lane*lane)
      const px=dx*d,py=dy*d-lift
      const len=u*(.89+.21*noise(seed+19)+.071*row)
      blades.push({px,py,len,a:Math.atan2(dy+.11,dx),k,pal:j%4===row?gold:jade})
    }
  }
  blades.sort((a,b)=>a.py-b.py)
  for(const b of blades){
    c.save()
    c.globalAlpha*=sat(b.k*9+.12)*sat((1-b.k)*2.6)
    flying(c,b.px,b.py,b.a,b.len,u*(1.09+b.k),b.pal,false)
    c.restore()
  }
  const k=out((t-.045)*1.9),d=range*(.27+.73*k)
  const dx=Math.cos(dir),dy=Math.sin(dir)*TY
  flying(c,dx*d,dy*d-u*(1-k)*.75,Math.atan2(dy+.08,dx),u*(1.95+.43*k),u*2.95,gold,true)
  flare(c,dx*d,dy*d-u*(1-k)*.75,u*1.06,gold,-.45)
  shards(c,dx*.92*u,dy*.92*u,range*.88,t,gold,27,917,dir,half*1.84,.12)
  c.restore()
}

function pierce(c,u,f,x,y,q,t){
  const recall=f.id==='s1',cross=f.id==='s9',breaker=f.id==='s7'
  const pal=breaker||cross?gold:jade
  const dx=q.x-x,dy=q.y-y,length=Math.hypot(dx,dy)
  if(length<1)return
  const a=Math.atan2(dy,dx),v=out(t*(recall?1.36:1.82))
  c.save()
  c.translate(x,y-u*(cross?.21:.78));c.rotate(a)
  c.globalAlpha*=sat(1.48-1.55*t)
  const width=(cross?.089:recall?.103:breaker?.16:.21)*u
  const beam=[],wave=[]
  for(let i=0;i<=24;i++){
    const k=i/24,r=k*length
    beam.push({x:r,y:0,w:Math.sin(pi*k)**.44*(.66+.34*Math.sin(k*4+t*5))})
    wave.push({x:r,y:Math.sin(10*k-t*6)*Math.sin(pi*k)*width*1.37})
  }
  glintTrail(c,beam,width,pal)
  if(!cross){
    ribbon(c,wave,width*.156,'#fff8ab')
    ribbon(c,wave.map(p=>({x:p.x,y:-p.y})),width*.09,pal.light)
  }
  const at=length*(.18+.82*v)
  if(breaker){
    billow(c,length,0,u*1.62,t,gold,7)
    flare(c,length,0,u*1.45,gold,-.7,.89)
    shards(c,length,0,1.8*u,t,gold,24,51,.07,3.8)
  }else{
    const len=Math.min(length*.69,u*(cross?.98:recall?1.4:1.77))
    if(!cross){
      for(const k of [-1,1]){
        crescent(c,at,0,.91*u,-k*1.28,k*2.14,width*.65,jade,.83,-.4*u)
      }
      shards(c,length*.31,0,length*.65,t,gold,11,103,0,.88,.03)
    }
    flying(c,at,0,0,len,u*1.2,pal,!cross)
    flare(c,at,0,u*(cross?.44:.94),pal,-.35)
  }
  c.restore()
}

function dash(c,u,f,x,y,q,t){
  const dx=q.x-x,dy=q.y-y,len=Math.hypot(dx,dy)
  if(len<1)return
  if(!f.id){
    // Crossing the tidal stepping stones is movement, even for a thunder
    // character. Keep the spray at foot height and never draw a weapon.
    c.save()
    c.globalAlpha*=.65*(1-t)
    glintTrail(c,[{x,y},{x:x+dx*.5,y:y+dy*.5-u*.31},q],u*.094,jade)
    c.restore()
    return
  }
  const swap=f.id==='s8',thrust=f.id==='s4',roll=f.id==='dodge'
  const reach=roll?len*(.5-.5*Math.cos(t*pi)):len
  c.save()
  c.translate(x,y-u*(roll?.42:.72))
  c.rotate(Math.atan2(dy,dx))
  c.globalAlpha*=roll?.67:sat(1.42-1.45*t)
  for(const side of [-1,1]){
    const path=[]
    for(let i=0;i<=24;i++){
      const k=i/24
      const h=roll?.27:thrust?.23:swap?.57:.85
      const w=Math.sin(k*pi)
      const y=h*u*w*(thrust?1:Math.sin(k*(swap||roll?4:5.4)-t*2+.43))
      path.push({x:reach*k,y:side*y,w:w*(.4+.73*k)})
    }
    glintTrail(c,path,(roll?.065:swap?.107:.136)*u,side===1||roll?jade:gold)
  }
  if(!roll){
    billow(c,0,0,u*1.17,t,jade,19,7)
    if(f.id==='s10'){
      const streak=[]
      for(let i=0;i<=20;i++){
        const v=i/20
        streak.push({x:len*v,y:-u*.24*Math.sin(v*pi)})
      }
      glintTrail(c,streak,u*.082,jade)
      shards(c,len*.79,0,Math.min(len,3*u),t,gold,24,93,pi,.86,.09)
    }
    if(!swap)flying(c,len,0,0,u*1.01,Math.max(1,len*.72),thrust?gold:jade,true)
    flare(c,len,0,u*.95,jade,.45,.68)
    shards(c,len,0,Math.min(2*u,len*.8),t,jade,16,17.2,pi,2.1)
    if(swap)shards(c,0,0,u*1.24,t,gold,15,33)
  }
  c.restore()
}

export function swordGround(c,cam,f,age){
  const {x,y}=project(cam,f),r=cam.u*f.radius
  const attack=1-(age%.8)/.8
  c.save()
  c.globalAlpha*=sat((f.duration-age)*3.6)
  seal(c,x,y,r,pi/4,jade,.79+.2*attack)
  for(const line of f.lines){
    const a=project(cam,line[0]),b=project(cam,line[1])
    const path=new Path2D()
    path.moveTo(a.x,a.y);path.lineTo(b.x,b.y)
    stroke(c,path,jade.deep+'aa',cam.u*.23)
    stroke(c,path,jade.edge+'9c',cam.u*.077)
    stroke(c,path,gold.light,1)
  }
  crescent(c,x,y,r*.68,age*1.65,pi,.035*r,jade)
  crescent(c,x,y,r*.68,age*1.65+pi,pi,.035*r,jade)
  c.restore()
}

function pillars(c,cam,f,age){
  const u=cam.u
  const attack=1-(age%.8)/.8
  const lift=.1+.3*(1-attack)**2+1.68*(1-out(age/.16))
  c.save()
  c.globalAlpha*=sat((f.duration-age)*3.6)
  for(const line of f.lines)for(const end of line){
    const p=project(cam,end)
    if(Math.hypot(end.x-f.x,end.y-f.y)<.25)continue
    const len=(1.69+.22*attack)*u,y=p.y-lift*u
    halo(c,p.x,p.y,u*.68,jade.mid,.32)
    if(age<.58)billow(c,p.x,p.y,1.34*u,(age-.09)*2.13,jade,27,8)
    halo(c,p.x,y-len*.56,.4*u,jade.edge,3.3,.42)
    blade(c,p.x,y,len,pi/2,jade)
    flare(c,p.x,p.y,u*(.46+.55*attack),gold,-.18,.48)
    shards(c,p.x,p.y,1.44*u,1-attack,jade,8,end.x,-pi/2,1.03,.1)
  }
  c.restore()
}

// Consecutive samples on each wing form one trail, with just one blade per wing.
export function twinFlight(c,cam,segments,time){
  const u=cam.u
  for(const side of [-1,1]){
    const rows=segments.filter(f=>f.side===side)
    if(!rows.length)continue
    const last=rows.at(-1),age=time-last.start
    const points=rows.map(f=>project(cam,f))
    const p=points.at(-1),end=project(cam,{x:last.tx,y:last.ty})
    const v=sat(age/.06),dx=end.x-p.x,dy=end.y-p.y
    points.push({x:p.x+dx*v,y:p.y+dy*v})
    const tail=sat(1-(rows[0].duration-(time-rows[0].start))/.06)
    points[0].x+=(points[1].x-points[0].x)*tail
    points[0].y+=(points[1].y-points[0].y)*tail
    for(let i=0;i<points.length;i++)points[i].w=i/(points.length-1)
    const pal=side===1?gold:jade,q=points.at(-1)
    c.save();c.translate(0,-.82*u)
    c.globalAlpha*=sat((last.duration-age)/.135)
    glintTrail(c,points,u*.138,pal)
    shards(c,q.x,q.y,.85*u,.48,pal,9,73,Math.atan2(-dy,-dx),1.1,.1)
    flying(c,q.x,q.y,Math.atan2(dy,dx),u*1.24,u*.94,pal,true)
    c.restore()
  }
}

export function swordCharge(c,u,x,y,cast,t){
  const a=Math.atan2(TY*Math.sin(cast.dir),Math.cos(cast.dir))
  const big=cast.id==='s11'
  const ox=x+.63*u*Math.cos(a),oy=y-u*.91+.42*u*Math.sin(a)
  c.save()
  c.globalAlpha*=sat(t*4)
  if(big){
    const k=out(t)
    for(let j=-5;j<=5;j++){
      const th=cast.dir+pi+j*.32
      const px=x+Math.cos(th)*u*(.77+1.16*k)
      const py=y-u*(1.04+1.32*k-.044*j*j)+Math.sin(th)*u*.71
      const tilt=Math.atan2((oy-py)*.36,ox-px)
      flying(c,px,py,tilt,(.88-.056*Math.abs(j))*u,u*(.4+.32*t),j%3?jade:gold,false)
    }
    crescent(c,x,y,u*2.2,pi+4*t,pi*1.26,.064*u,jade,TY,-u*1.22)
    crescent(c,x,y,u*2.2,4*t,pi*1.26,.064*u,gold,TY,-u*1.22)
  }
  if(cast.id==='s9'){
    // This light sits at the hand until a valid target releases the field.
    crescent(c,ox,oy,u*(1.2-.68*t),t*4,pi*1.73,.045*u,gold,.84)
  }
  shards(c,ox,oy,u*(big?2.5:1.16),1-t,jade,big?21:7,225,0,tau,0)
  flare(c,ox,oy,u*(big?1.2:.59)*(.22+.78*t),jade,-.5,.67)
  c.restore()
}

export function swordMarks(c,cam,h,time){
  const u=cam.u
  for(const m of h.marks||[]){
    const {x,y}=project(cam,m)
    const lift=u*(.25+.068*Math.sin(5*time+m.x))
    c.save()
    c.globalAlpha*=sat((m.until-time)*2.8)
    halo(c,x,y,u*.59,jade.deep,.45,.83)
    crescent(c,x,y,.46*u,time*2,pi*1.85,u*.038,jade)
    halo(c,x,y-lift-.46*u,u*.29,jade.mid,2,.61)
    blade(c,x,y-lift,u*.92,1.34)
    flare(c,x,y-lift,.43*u,gold,-.32)
    c.restore()
  }
}

export function swordShield(c,cam,h,time){
  const {x,y}=project(cam,h),u=cam.u
  c.save()
  c.globalAlpha*=sat((h.shieldUntil-time)*5)
  crescent(c,x,y-.25*u,1.28*u,-time*1.74,pi*1.36,u*.067,jade,.48)
  crescent(c,x,y-.25*u,1.28*u,-time*1.74+pi,pi*1.19,u*.05,gold,.48)
  for(let i=0;i<5;i++){
    const a=time*2.45+tau*i/5,depth=Math.sin(a)
    const px=x+1.23*u*Math.cos(a),py=y+u*(depth*.54-.22)
    c.save()
    c.globalAlpha*=.75+.24*depth
    crescent(c,x,y-.34*u,u*1.1,a-.97,.98,u*.048,i%2?jade:gold,.43)
    halo(c,px,py-u*.43,u*.41,jade.mid,2.29,.62)
    blade(c,px,py,u*(1.08+.12*depth),pi/2+.35*Math.cos(a),i===0?gold:jade)
    flare(c,px,py,u*.44,jade,-.23)
    c.restore()
  }
  c.restore()
}

export function swordEffect(c,cam,f,age){
  const {x,y}=project(cam,f),u=cam.u,t=sat(age/f.duration)
  switch(f.kind){
    case 'line':return pierce(c,u,f,x,y,project(cam,{x:f.tx,y:f.ty}),t)
    case 'dash':return dash(c,u,f,x,y,project(cam,{x:f.tx,y:f.ty}),t)
    case 'field':return pillars(c,cam,f,age)
    case 'ring':
    case 'fan':return f.id==='s11'?barrage(c,u,f,x,y,t):slash(c,u,f,x,y,t)
    case 'shield':
      crescent(c,x,y-u*t*1.8,u*(1.22-.5*t),t*tau,pi*1.72,u*.12*(1-t),jade)
      shards(c,x,y,u*1.77,t,gold,17,12,-pi/2,1.63,.13)
      break
    case 'mark':shards(c,x,y,u*1.37,t,jade,11,19,-pi/2,1.78,.16)
  }
}
