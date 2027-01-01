import {rng} from './world.mjs'
import {dist} from './path.mjs'
import {localKinds} from './fauna.mjs'
import {bestiary} from './bestiary.mjs'
import {pointsOfInterest} from './activities.mjs'
import {objective} from './stories.mjs'

const tau=Math.PI*2
const kindName=Object.fromEntries(bestiary.map(m=>[m.kind,m.name]))
export function destinations(g,filter='major'){
  const {map}=g
  const major=['station','secret','exit','boss','event','trial','leave','spring']
  const camps=map.camps.filter(c=>!c.boss).map(c=>({...c,type:'camp',name:c.name||kindName[localKinds(g.region)[c.group]]+(c.dense?'大营':'群')}))
  const points=pointsOfInterest(g).filter(p=>!p.minor)
  switch(filter){
    case 'major':return points.filter(p=>major.includes(p.type)||['parapet','stoneBridge','southGate','bamboo','ling','mill','sentry','objective'].includes(p.id))
    case 'station':return points.filter(p=>['station','smith','practice','supply','sword','thunder','story','trial'].includes(p.type))
    case 'camp':return camps.sort((a,b)=>dist(a,g.hero)-dist(b,g.hero))
    case 'places':return points.filter(p=>['landmark','wind','herb','event','loot','objective','exit'].includes(p.type))
    case 'boss':case 'secret':return points.filter(p=>p.type===filter)
  }
  return []
}
export function destination(g,id){
  return pointsOfInterest(g).find(p=>p.id===id)||destinations(g,'camp').find(p=>p.id===id)
}
const ink={he:'#516f55',sha:'#92542c',ze:'#43655a',xue:'#4c6274',hai:'#326b73'}
const parchment={he:'#dfd4a8',sha:'#e2b983',ze:'#c3c9a2',xue:'#d4e0d9',hai:'#dbd4b0'}
function path(c,a){
  c.beginPath()
  a.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y))
}
function soft(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
function background(c,m,small){
  c.lineCap=c.lineJoin='round'
  c.fillStyle=small?'#303e34':parchment[m.region]
  c.fillRect(0,0,m.width,m.height)
  const pigment=ink[m.region]
  const random=rng(428)
  if(!small){
    for(let j=0;j<120;j++)soft(c,random()*m.width,random()*m.height,20+random()*88,pigment+'24')
    for(let j=0;j<17500;j++){
      c.fillStyle=j%2?'#603c190e':'#fffef21b'
      c.fillRect(random()*m.width,random()*m.height,.25+random()*1.8,.5)
    }
    for(const z of m.zones)soft(c,z.x,z.y,z.r,pigment+'3b')
    for(const p of m.props){
      if(!['cliff','redCliff'].includes(p.type))continue
      c.save();c.translate(p.x,p.y)
      const d=7+random()*9
      c.scale(d,d)
      for(const a of [-.7,.26,0]){
        const h=a===0?-1.2:-.82
        c.fillStyle=pigment+'38'
        c.strokeStyle=pigment+'7f';c.lineWidth=.046
        c.beginPath();c.moveTo(a-1,.2);c.quadraticCurveTo(a-.58,-.19,a,h)
        c.lineTo(a+.31,h*.65);c.lineTo(a+.42,h*.7);c.lineTo(a+.93,.12)
        c.fill();c.stroke()
        c.beginPath();c.moveTo(a,h);c.lineTo(a+.17,.08);c.lineTo(a+.83,.18)
        c.fillStyle=pigment+'2d';c.fill()
      }
      c.restore()
    }
  }
  for(const f of m.plots){
    c.fillStyle=small?'#7f814c':'#bf96566e';c.fillRect(f.x-f.w/2,f.y-f.h/2,f.w,f.h)
    c.fillStyle='#ffe9a060'
    for(let i=2;i<f.w;i+=4)c.fillRect(f.x-f.w/2+i,f.y-f.h/2,1,f.h)
  }
  const blue=small?'#21616f':m.region==='xue'?'#8ebabf':'#70a3a0'
  for(const f of m.rivers){
    path(c,f.points)
    c.strokeStyle=small?'#b9a967':'#92775098';c.lineWidth=f.w+3;c.stroke()
    c.strokeStyle=blue;c.lineWidth=f.w;c.stroke()
    c.strokeStyle='#cffaf435';c.lineWidth=f.w*.55;c.stroke()
  }
  for(const f of m.pools){
    c.beginPath();c.ellipse(f.x,f.y,f.rx,f.ry,0,0,tau);c.fillStyle=blue;c.fill()
    c.strokeStyle='#4a726988';c.lineWidth=1;c.stroke()
  }
  for(const b of m.bridges){
    c.fillStyle=small?'#bda474':'#9f7852'
    c.fillRect(b.x-b.w/2,b.y-b.h/2,b.w,b.h)
  }
  for(const f of m.roads){
    path(c,f.points)
    c.strokeStyle=small?'#af996f':'#8a643c99';c.lineWidth=small?f.w:f.w*.8;c.stroke()
    c.strokeStyle=small?'#d6b87a':'#f9e4bb';c.lineWidth=small?f.w*.32:f.w*.5;c.stroke()
  }
  for(const {x,y,r} of m.settlements){
    c.strokeStyle=small?'#e6cc95':'#7a583f';c.lineWidth=1.5
    c.strokeRect(x-r*.8,y-r*.8,r*1.6,r*1.6)
  }
  for(const a of m.cities){
    c.fillStyle=small?'#4f5148':'#ac825245'
    c.fillRect(a.x-a.w/2,a.y-a.h/2,a.w,a.h)
    c.strokeStyle=small?'#c4bca4':'#785345';c.lineWidth=4
    c.strokeRect(a.x-a.w/2,a.y-a.h/2,a.w,a.h)
    for(const dx of [-1,1])for(const dy of [-1,1]){
      c.fillStyle=small?'#ffeeaa':'#75422e'
      c.fillRect(a.x-a.w/2*dx-5,a.y-a.h/2*dy-5,10,10)
    }
  }
  for(const p of m.props)if(p.solid&&p.type!=='cliff'&&p.type!=='redCliff'){
    c.fillStyle=small?'#b18660':'#915832d9'
    c.fillRect(p.x-p.w*.4,p.y-p.w*.23,p.w*.8,p.w*.46)
  }
  if(m.mode!=='field'){
    c.lineWidth=.5;c.strokeStyle=small?'#e7d6a3':'#824c35'
    c.beginPath();c.arc(24,24,8,0,tau);c.stroke()
  }
}
const palette={secret:'#3eefe2',exit:'#ffd288',station:'#e2c86e',boss:'#ff6452',event:'#ffc356',trial:'#c6adff',objective:'#fbef73'}
function diamond(c,p,size,color){
  c.fillStyle=color
  c.beginPath();c.moveTo(p.x,p.y-size);c.lineTo(p.x+size,p.y);c.lineTo(p.x,p.y+size);c.lineTo(p.x-size,p.y)
  c.closePath();c.fill();c.stroke()
}
function arrow(c,p,r){
  c.save();c.translate(p.x,p.y);c.rotate(p.dir)
  c.lineWidth=r*.21;c.strokeStyle='#083638';c.fillStyle='#78fff2'
  c.beginPath();c.moveTo(r*1.6,0);c.lineTo(-r,r*.88);c.lineTo(-r*.48,0);c.lineTo(-r,-r*.88)
  c.closePath();c.fill();c.stroke();c.restore()
}
function trail(c,g,small){
  if(!g.walk?.points.length)return
  path(c,[g.hero,...g.walk.points])
  c.setLineDash(small?[3,3]:[5,4]);c.lineWidth=small?1.3:2.1
  c.strokeStyle=small?'#fff3b9':'#b62711';c.stroke();c.setLineDash([])
}
export function drawAtlas(canvas,g){
  const {map:m}=g
  const k=m.mode==='field'?2:25
  canvas.width=m.width*k;canvas.height=m.height*k
  const c=canvas.getContext('2d')
  c.scale(k,k)
  background(c,m,false)
  trail(c,g,false)
  c.strokeStyle='#9d633488';c.lineWidth=1
  for(const p of m.camps)if(!p.boss)diamond(c,p,p.dense?3.8:2.4,p.dense?'#a1382b':'#a8534180')
  const shadow=c.createRadialGradient(m.width/2,m.height/2,m.height*.32,m.width/2,m.height/2,m.width*.68)
  shadow.addColorStop(0,'#9b632300');shadow.addColorStop(1,'#6232159c')
  c.fillStyle=shadow;c.fillRect(0,0,m.width,m.height)
  arrow(c,g.hero,m.mode==='field'?8:1.2)
}
export function miniMap(canvas){
  const size=320,c=canvas.getContext('2d')
  const land=document.createElement('canvas')
  canvas.width=canvas.height=size
  let prev
  return g=>{
    const {map:m,hero:h}=g
    if(prev!==m){
      land.width=m.width*2;land.height=m.height*2
      const ctx=land.getContext('2d');ctx.scale(2,2)
      background(ctx,m,true)
      prev=m
    }
    const span=m.mode==='field'?112:54,k=size/span
    c.setTransform(1,0,0,1,0,0)
    c.fillStyle='#102224';c.fillRect(0,0,size,size)
    c.setTransform(k,0,0,k,size/2-k*h.x,size/2-k*h.y)
    c.drawImage(land,0,0,m.width,m.height)
    if(g.auto?.active&&m.mode==='field'){
      const {x,y}=g.auto.anchor
      c.lineWidth=.65;c.strokeStyle='#73e4e4'
      c.beginPath();c.arc(x,y,g.p.config.radius,0,tau);c.stroke()
    }
    trail(c,g,true)
    c.strokeStyle='#2c2116';c.lineWidth=1.2/k
    const quest=objective(g)
    for(const p of pointsOfInterest(g)){
      const main=quest?.id===p.id
      if(!main&&!palette[p.type]||dist(h,p)>span*.56)continue
      diamond(c,p,main?12/k:8/k,main?'#fff5a3':palette[p.type])
    }
    if(quest&&dist(h,quest)>span*.45){
      const d=span*.45/dist(h,quest)
      diamond(c,{x:h.x+(quest.x-h.x)*d,y:h.y+(quest.y-h.y)*d},9/k,'#fde282')
    }
    for(const e of g.enemies)if(!e.dummy){
      c.fillStyle=e.boss?'#ffb158':e.elite?'#ff9631':'#ff7262'
      c.beginPath();c.arc(e.x,e.y,(e.boss?8:e.elite?5.6:3.8)/k,0,tau);c.fill();c.stroke()
    }
    arrow(c,h,11/k)
  }
}
