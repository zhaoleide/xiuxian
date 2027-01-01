import {atmosphere} from './atmosphere.mjs'
import {bladeColors} from './view.mjs'
import {tilt} from './nav.mjs'
const c=document.querySelector('#effects'),g=c.getContext('2d')
const TAU=2*Math.PI, ratio=Math.sin(tilt)
const clamp=(n,l,r)=>Math.min(r,Math.max(l,n))
function label(str,x,y,color='#fff4cf',size=16){
  g.font='bold '+size+'px "Noto Serif CJK SC",serif'
  g.textAlign='center';g.lineWidth=3;g.strokeStyle='#0a0e0ca3'
  g.strokeText(str,x,y);g.fillStyle=color;g.fillText(str,x,y)
}
function glow(x,y,r,color){
  const brush=g.createRadialGradient(x,y,0,x,y,r)
  brush.addColorStop(0,color);brush.addColorStop(1,'transparent')
  g.fillStyle=brush;g.fillRect(x-r,y-r,r*2,r*2)
}
function ring(x,y,r,color,width=2){
  g.beginPath();g.ellipse(x,y,r,r*ratio,0,0,TAU)
  g.lineWidth=width;g.strokeStyle=color;g.stroke()
}
function path(points,color,width){
  g.beginPath()
  for(const [x,y] of points)g.lineTo(x,y)
  g.lineWidth=width;g.strokeStyle=color;g.stroke()
}
function lootBeacon(x,y,t,color,S){
  const high=S*(2.65+.17*Math.sin(t*.003))
  const shine=g.createLinearGradient(x,y,x,y-high)
  shine.addColorStop(0,'#fffedf');shine.addColorStop(.18,color)
  shine.addColorStop(1,color+'00')
  glow(x,y-S*.28,S*.98,color+'95')
  g.save()
  for(const [width,intensity] of [[.52,.25],[.21,.6],[.036,1]]){
    g.save();g.globalAlpha*=intensity
    g.fillStyle=shine
    g.fillRect(x-S*width/2,y-high,S*width,high)
    g.restore()
  }
  for(let i=0;i<15;i++){
    const p=(i*.415+t*.00068)%1
    const u=x+S*(.23+p*.35)*Math.sin(i+t*.0028)
    const v=y-high*p
    path([[u,v],[u,v+S*.1]],shine,1.5)
  }
  ring(x,y,S*.67,color,1.25)
  g.restore()
}
function energy(x,y,end,t,S){
  const a=end[0]-x,b=end[1]-y
  const reach=Math.hypot(a,b),L=reach*Math.min(1,.28+t*2.8)
  g.save();g.translate(x,y);g.rotate(Math.atan2(b,a))
  const brush=g.createLinearGradient(0,0,L||1,0)
  brush.addColorStop(0,'#7ee8ff00');brush.addColorStop(.72,'#43ffe889');brush.addColorStop(1,'#eaffff')
  g.fillStyle=brush
  g.beginPath();g.moveTo(0,0)
  g.quadraticCurveTo(.74*L,-S*.38,L,-S*.19)
  g.quadraticCurveTo(L+S*.57,0,L,S*.19)
  g.quadraticCurveTo(.67*L,S*.38,0,0);g.fill()
  glow(L,0,S*1.3,'#7ffbffc4')
  path([[0,0],[L,0]],'#eaffff',2)
  for(let i=0;i<3;i++){
    const extent=S*(.86+.12*i),edge=L-S*(.2*i+.12)
    g.beginPath();g.moveTo(edge-S*.53,-extent)
    g.quadraticCurveTo(edge+S*.59,0,edge-S*.53,extent)
    g.quadraticCurveTo(edge+S*.25,0,edge-S*.53,-extent)
    g.fillStyle=i?'#57f5ff80':'#eaffff';g.fill()
  }
  for(let i=0;i<15;i++){
    const u=((.37*i+t*1.3)%1)*L,v=S*Math.cos(i*2.34)*(.3+t*.45)
    path([[u,v],[Math.min(u+S*.34,L),v]],'#baffeecc',1)
  }
  g.restore()
}
function slash(h,view){
  const points=view.ribbon(h)
  if(points.length<2)return
  const color=h.step===3?'#ffbe46':'#75ebff'
  const u=clamp((330-h.animMs)/85,0,1)
  const tip=points.map(([p])=>p),inner=points.map(([p,q],i)=>{
    const k=.78*i/(points.length-1)
    return [p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k]
  })
  g.save()
  g.globalAlpha=u
  const [x,y]=tip.at(-1),[i,j]=inner.at(-1)
  const brush=g.createLinearGradient(x,y,i,j)
  brush.addColorStop(0,color+'bc');brush.addColorStop(1,color+'09')
  g.beginPath()
  for(const [a,b] of tip.concat(inner.reverse()))g.lineTo(a,b)
  g.closePath();g.fillStyle=brush;g.fill()
  g.lineCap='round'
  path(tip,color+'57',9);path(tip,'#ffffe8',2)
  path([[i,j],[x,y]],'#ffffe7',2)
  glow(x,y,view.scale*.47,color+'b8')
  g.restore()
}
export function overlay(w,view){
  if(c.width!==innerWidth||c.height!==innerHeight){c.width=innerWidth;c.height=innerHeight}
  const {width:W,height:H}=c,S=view.scale,t=w.timeMs,s=view.screen
  g.clearRect(0,0,W,H)
  // A light veil at the screen edges keeps the ink lettering legible.
  const shade=g.createLinearGradient(0,0,0,H)
  shade.addColorStop(0,'#04111173');shade.addColorStop(.21,'#04111100')
  shade.addColorStop(.75,'#04111100');shade.addColorStop(1,'#04111177')
  g.fillStyle=shade;g.fillRect(0,0,W,H)
  atmosphere(g,w,view,glow,ring)
  // Moving ripples on the pool. Track the wakes independently of camera motion.
  if(w.zone==='pool'){
    for(const a of [w.hero,...w.enemies])if(a.pos[0]>11){
      const [x,y]=s(a.pos)
      const phase=(t%1200)/1200
      g.globalAlpha=.65*(1-phase)
      ring(x,y,(.42+phase*1.45)*S,'#9ad7e8',1.5)
      g.globalAlpha=1
      if(a.moving){
        for(let j=0;j<11;j++){
          const k=(t*.003+j/11)%1
          const side=j%2===0?-1:1
          const dx=(Math.cos(a.dir)*side-Math.sin(a.dir))*k*S
          const dy=(Math.sin(a.dir)*side+Math.cos(a.dir))*k*S*ratio
          g.fillStyle='#dcf7febe'
          g.fillRect(x+dx,y-dy-S*k*(1-k)*1.5,2,3)
        }
      }
    }
  }
  if(w.click&&t-w.click.time<480){
    const k=(t-w.click.time)/480
    g.globalAlpha=1-k;ring(...s(w.click.pos),S*(.23+k*.5),'#ffe19b');g.globalAlpha=1
  }
  // Join edge pointers to distinct click targets, leaving room around names
  // and health bars when a doorway, chest and elite coincide on screen.
  const occupied=w.enemies.map(e=>{
    const [x,y]=s(e.pos)
    return [x,y-S*(e.kind==='handler'?1.75:1.27),e.elite?102:84]
  })
  for(const o of [...w.npcs,...w.places]){
    const [x,y]=s(o.pos,o.kind==='npc'?2.25:.42)
    const maxY=H-115
    const a=clamp(x,68,W-68),base=clamp(y,125,maxY)
    let b=base
    for(const delta of [0,-36,36,-72,72,-108,108,-144,144]){
      const row=base+delta
      if(row>=125&&row<=maxY&&!occupied.some(([u,v,d])=>Math.abs(u-a)<d&&Math.abs(v-row)<33)){
        b=row;break
      }
    }
    occupied.push([a,b,126])
    const arrow=x<45?'‹ ':x>W-45?' ›':y<75?' ↑':y>maxY?' ↓':''
    const col=o.id==='loot'?bladeColors[w.pendingSword?.tier]||'#d4aeff':o.kind==='exit'?'#ffe19a':'#ffeec6'
    o.labelXY=[a,b-3]
    g.globalAlpha=arrow?.85:1
    if(o.id==='loot'&&!arrow){
      const [u,v]=s(o.pos)
      lootBeacon(u,v,t,col,S)
    }
    if(!arrow&&o.kind!=='npc'){
      ring(...s(o.pos),S*(.48+.035*Math.sin(t*.004)),col,1)
      glow(...s(o.pos),S*.5,'#ffdb824f')
    }
    const stripe=g.createLinearGradient(a-67,b,a+67,b)
    stripe.addColorStop(0,'transparent');stripe.addColorStop(.45,'#0a1516cd');stripe.addColorStop(1,'transparent')
    g.fillStyle=stripe;g.fillRect(a-67,b-19,134,29)
    label((o.kind==='exit'?'◇ ':'')+o.name+arrow,a,b+2,w.hover===o?'white':col,w.hover===o?17:15)
    g.globalAlpha=1
  }
  for(const e of w.enemies){
    const [x,y]=s(e.pos), boss=e.kind==='boss'
    const y0=y-S*(e.kind==='handler'?1.75:1.27)
    if(w.hover===e)ring(x,y,S*(boss?1.5:.85),'#fbd489')
    if(!boss&&e.kind!=='dummy'){
      g.fillStyle='#1b100e';g.fillRect(x-23,y0-3,46,6)
      g.fillStyle=e.elite?'#f38a17':'#d83c22';g.fillRect(x-22,y0-2,44*e.hp/e.maxHp,4)
      if(e.elite)label(e.kind==='handler'?'精英 · 驭狼人':'精英 · 赤鬃狼',x,y0-9,'#ffc558',14)
      else if(e.kind==='handler')label('驭狼人',x,y0-8,'#ffbe87',14)
    }
    if(boss){
      // Two cold discharges connect the antlers and trace the lightning windup.
      const a=e.dir
      const X=x+Math.sin(a)*S*1.45,Y=y+ratio*Math.cos(a)*S*1.45-2.18*S
      const charge=e.action==='Windup'||e.action==='Roar'
      for(const side of [-1,1]){
        const bolt=[]
        for(let j=0;j<=10;j++){
          const p=j/10, d=Math.sin(j*12.3+Math.floor(t*.017))*p
          bolt.push([X+side*S*(.36+p*.65)*Math.cos(a)+d*12,
            Y-side*ratio*S*(.36+p*.65)*Math.sin(a)-p*S*(charge?1.4:.62)+d*11])
        }
        path(bolt,'#7cb3ff66',5)
        path(bolt,'#e6faff',1.4)
        glow(...bolt[6],charge?38:19,'#94cfffaa')
      }
    }
    if(e.action==='Windup'){
      const dx=Math.sin(e.dir)*S,dz=Math.cos(e.dir)*S*ratio
      const L=boss?10:3.8
      path([[x,y],[x+dx*L,y+dz*L]],'#f44b243d',S*(boss?1.55:.78))
      path([[x,y],[x+dx*L,y+dz*L]],'#ffcf8fba',2)
      glow(x,y-S*.7,38,'#ff5729af')
    }
    if(e.action==='Stunned')label('破绽',x,y-S*2.5,'#ffd078')
  }
  for(const wave of w.waves||[]){
    const [x,y]=s(wave.pos),r=wave.radius*S
    g.shadowColor='#609bff';g.shadowBlur=12
    ring(x,y,r,'#75c7ff77',10)
    const line=Array.from({length:161},(_,i)=>{
      const a=TAU*i/160,b=r+Math.sin(i*73+t/39)*4
      return [x+b*Math.sin(a),y+b*ratio*Math.cos(a)]
    })
    path(line,'#e4f8ff',2);g.shadowBlur=0
  }
  for(const m of w.marks){
    const [x,y]=s(m.pos)
    glow(x,y-10,35,'#ffd751cc');ring(x,y,S*.44,'#ffd67d')
    label('剑',x,y-15+3*Math.sin(.005*t),'#ffe78c',18)
  }
  const h=w.hero
  if(h.action?.startsWith('Slash')&&h.animMs>90&&h.animMs<330)slash(h,view)
  if(h.riposteMs>0){
    const [x,y]=s(h.pos)
    const power=Math.min(1,h.riposteMs/330)
    g.globalAlpha=power
    ring(x,y,S*.6,'#ffc558c9',1.5)
    for(let i=0;i<6;i++){
      const a=i*TAU/6+t*.004
      glow(x+Math.cos(a)*S*.6,y+Math.sin(a)*S*.6*ratio,S*.15,'#ffec89')
    }
    g.globalAlpha=1
  }
  for(const f of w.fx){
    const u=(t-f.start)/f.life
    const [x,y]=s(f.position,.9)
    g.globalAlpha=Math.min(1,(1-u)*2)
    if(f.kind==='qiSlash'){
      energy(x,y,s(f.end,.9),u,S)
    }else if(f.kind==='loot'){
      lootBeacon(...s(f.position),t,bladeColors[f.tier]||'#d4aeff',S)
    }else if(f.kind==='flight'){
      const [a,b]=s(f.end,.96)
      const p=Math.min(1,u*1.5),i=x+(a-x)*p,j=y+(b-y)*p
      path([[x,y],[i,j]],'#ffb421a4',5);path([[x,y],[i,j]],'#fffbc4',1)
      glow(i,j,42,'#ffa635');g.save();g.translate(i,j);g.rotate(Math.atan2(b-y,a-x))
      path([[-28,0],[14,0]],'#fff5ae',4);path([[-14,-7],[-14,7]],'#ffcd55',3);g.restore()
    }else if(f.kind==='dodge'){
      ring(...s(f.position),u*65,'#88ffee97',3)
    }else{
      const col=f.kind==='hurt'?'#ff8b71':f.crit?'#ffcc39':f.kind==='evade'?'#a4ffec':'#ffe9af'
      if(f.crit||f.step===3){
        for(let i=0;i<8;i++){
          const a=i*TAU/8+.37,r=(1-u)*S*(i%2?.56:1)
          path([[x,y],[x+r*Math.cos(a),y+r*Math.sin(a)]],'#fff3cfb8',2.1)
        }
      }
      glow(x,y,54*(1-u),col+'b0')
      for(let i=0;i<11;i++){
        const a=2.4*i,dx=Math.cos(a)*u*85,dy=Math.sin(a)*u*55+u*u*20
        path([[x+dx*.77,y+dy*.77],[x+dx,y+dy]],col,2)
      }
      const text=f.kind==='evade'?'闪':f.crit?'暴击 '+f.amount:String(f.amount)
      label(text,x+u*19,Math.max(34,y-24-(f.crit?84:40)*u),col,f.crit?30:20)
    }
    g.globalAlpha=1
  }
}
