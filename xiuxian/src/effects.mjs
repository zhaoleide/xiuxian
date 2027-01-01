import {point,tilt} from './nav.mjs'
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
export function overlay(w,view){
  if(c.width!==innerWidth||c.height!==innerHeight){c.width=innerWidth;c.height=innerHeight}
  const {width:W,height:H}=c,S=view.scale,t=w.timeMs,s=view.screen
  g.clearRect(0,0,W,H)
  // A light veil at the screen edges keeps the ink lettering legible.
  const shade=g.createLinearGradient(0,0,0,H)
  shade.addColorStop(0,'#04111173');shade.addColorStop(.21,'#04111100')
  shade.addColorStop(.75,'#04111100');shade.addColorStop(1,'#04111177')
  g.fillStyle=shade;g.fillRect(0,0,W,H)
  for(let i=0;i<32;i++){
    const x=(i*757+Math.sin(t/2300+i*4)*63+t*.016)%(W+60)
    const y=(i*571+t*.038)%(H+60)
    g.fillStyle=i%3?'#f1ae398a':'#df441eba';g.beginPath()
    g.ellipse(x,y,3.5,1+Math.cos(t/530+i),i+t/550,0,TAU);g.fill()
  }
  for(const [u,v] of ({village:[[21,20],[14,18],[37,9],[66,14]],bridge:[[66,8]],forge:[[55,15],[30,10],[74,10]],pool:[[15,32],[91,80]]}[w.zone]||[])){
    glow(...s(point(u,v)),S*(1.3+.1*Math.sin(t*.008+u)),'#ffb63479')
  }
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
  for(const o of [...w.places,...w.npcs]){
    const [x,y]=s(o.pos,o.kind==='npc'?2.25:.42)
    const maxY=H-115
    const a=clamp(x,68,W-68),b=clamp(y,125,maxY)
    const arrow=x<45?'‹ ':x>W-45?' ›':y<75?' ↑':y>maxY?' ↓':''
    const col=o.kind==='exit'?'#ffe19a':'#ffeec6'
    o.labelXY=[a,b-3]
    g.globalAlpha=arrow?.85:1
    if(o.id==='loot'&&!arrow){
      const [u,v]=s(o.pos)
      const col=w.pendingSword?.echo&&w.pendingSword?.pierce?'#ffad24':'#d4aeff'
      glow(u,v-20,54,col+'99')
      path([[u,v],[u,v-100]],col+'66',8)
      path([[u,v],[u,v-90]],col,1.8)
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
      g.fillStyle='#d83c22';g.fillRect(x-22,y0-2,44*e.hp/e.maxHp,4)
      if(e.kind==='handler')label('驭狼人',x,y0-8,'#ffbe87',14)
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
  if(h.action?.startsWith('Slash')&&h.animMs>90&&h.animMs<320){
    const u=(h.animMs-90)/230
    const [x,y]=s(h.pos,.91)
    const arc=Array.from({length:23},(_,i)=>{
      const a=h.dir+(h.step===2?-1:1)*(2.7*u-.42-i*.058)
      return [x+S*2.1*Math.sin(a),y+S*2.1*Math.cos(a)*ratio]
    })
    g.globalAlpha=Math.sin(u*Math.PI)
    path(arc,h.step===3?'#ffc04385':'#b7efef82',12)
    path(arc,'#fff9db',2);g.globalAlpha=1
  }
  for(const f of w.fx){
    const u=(t-f.start)/f.life
    const [x,y]=s(f.position,.9)
    g.globalAlpha=Math.min(1,(1-u)*2)
    if(f.kind==='flight'){
      const [a,b]=s(f.end,.96)
      const p=Math.min(1,u*1.5),i=x+(a-x)*p,j=y+(b-y)*p
      path([[x,y],[i,j]],'#ffb421a4',5);path([[x,y],[i,j]],'#fffbc4',1)
      glow(i,j,42,'#ffa635');g.save();g.translate(i,j);g.rotate(Math.atan2(b-y,a-x))
      path([[-28,0],[14,0]],'#fff5ae',4);path([[-14,-7],[-14,7]],'#ffcd55',3);g.restore()
    }else if(f.kind==='dodge'){
      ring(...s(f.position),u*65,'#88ffee97',3)
    }else{
      const col=f.kind==='hurt'?'#ff8b71':'#ffdc80'
      glow(x,y,54*(1-u),col+'b0')
      for(let i=0;i<11;i++){
        const a=2.4*i,dx=Math.cos(a)*u*85,dy=Math.sin(a)*u*55+u*u*20
        path([[x+dx*.77,y+dy*.77],[x+dx,y+dy]],col,2)
      }
      label(f.kind==='evade'?'闪':String(f.amount),x+u*19,y-24-40*u,col,20)
    }
    g.globalAlpha=1
  }
}
