import {point} from './nav.mjs'

const {sin,cos,PI}=Math
// Each patch tracks a visible stretch of the painted river in map coordinates.
// Elliptical sampling keeps the moving glints off the riverbank and bridge.
const streams={
  village:[[93,45,6,15],[90,78,5,3]],
  bridge:[[13,41,7,6],[14,21,4,17],[30,85,7,5]],
  fork:[[33,85,19,4],[51,90,11,3]],
  mill:[[33,89,11,5],[71,92,11,3],[92,28,2,6]],
  pool:[[64,48,23,28],[32,77,12,6],[78,87,10,5],[31,18,4,8]]
}
const lamps={
  arena:[[15,68],[85,68]],
  village:[[21,20],[14,18],[33,9],[66.5,14],[27,93]],bridge:[[66,8]],
  forge:[[55,15],[31,7],[44,10],[66,8],[87,24],[99,35],[10,37],[17,78]],
  pool:[[15,33],[30,33],[14,55],[30,54],[91,84],[10,87]]
}
const fires={village:[21,19],forge:[55,14]}
const rays={
  village:[64,-2,-.78],bridge:[59,-5,-.69],fork:[8,-3,.99],mill:[6,-6,.88],arena:[52,-6,.4]
}

// A small reusable alpha mask, feathered both across and along the shafts.
function daylight(night){
  const canvas=document.createElement('canvas')
  canvas.width=96;canvas.height=192
  const ctx=canvas.getContext('2d'),wash=ctx.createLinearGradient(0,0,96,0)
  const col=night?'#adccff':'#ffde8e'
  for(const [p,a] of [[0,'00'],[.25,'21'],[.46,'a5'],[.54,'a5'],[.75,'21'],[1,'00']])wash.addColorStop(p,col+a)
  ctx.fillStyle=wash;ctx.fillRect(0,0,96,192)
  const fade=ctx.createLinearGradient(0,0,0,192)
  fade.addColorStop(0,'#fff');fade.addColorStop(.5,'#fffa');fade.addColorStop(1,'#fff0')
  ctx.globalCompositeOperation='destination-in';ctx.fillStyle=fade;ctx.fillRect(0,0,96,192)
  return canvas
}
const day=daylight(false),moon=daylight(true)
function sunbeams(g,view,zone,t){
  const [u,v,k]=rays[zone],S=view.scale
  const [x,y]=view.screen(point(u,v))
  g.save()
  g.translate(x,y)
  g.transform(1,0,k,1,0,0)
  for(const [offset,width,height,a] of [[-2,6,13,.18],[-.65,.8,11,.22],[0,3,14,.29],[1.2,.95,10,.19],[2.3,1.3,12,.12]]){
    g.globalAlpha=a*(1+.21*sin(t*.0013+offset))
    const left=S*(offset+.24*sin(t*.0005+offset)-width/2)
    g.drawImage(zone==='arena'?moon:day,left,0,S*width,S*height)
  }
  g.restore()
}

export function atmosphere(g,w,view,glow,ring){
  const {width:W,height:H}=g.canvas,{zone,timeMs:t}=w,S=view.scale,s=view.screen
  for(const [u,v,rx,ry] of streams[zone]||[]){
    const [x,y]=s(point(u,v))
    if(x+rx*.32*S<0||x-rx*.32*S>W||y+ry*.18*S<0||y-ry*.18*S>H)continue
    g.lineCap='round'
    for(let i=0;i<26;i++){
      const phase=(i*.4943+t*.00086)%1,a=i*2.4+u,r=Math.sqrt(i/26)
      const dx=S*(rx*.32*r*cos(a)+.27*phase),dy=S*(ry*.18*r*sin(a)+.12*phase)
      const bright=sin(phase*PI)**2
      g.strokeStyle=i%4?'#aff9ee':'#fff1c0'
      g.globalAlpha=bright*.68;g.lineWidth=1+bright
      g.beginPath();g.moveTo(x+dx,y+dy);g.lineTo(x+dx+S*bright*.22,y+dy-.8);g.stroke()
    }
    g.lineCap='butt';g.globalAlpha=1
  }
  if(rays[zone])sunbeams(g,view,zone,t)
  for(const [u,v] of lamps[zone]||[]){
    const [x,y]=s(point(u,v))
    const r=S*(1.32+.11*sin(t*.008+u))
    if(x>-r&&x<W+r&&y>-r&&y<H+r)glow(x,y,r,'#ffab2e91')
  }
  if(fires[zone]){
    const [x,y]=s(point(...fires[zone]))
    glow(x,y,S*(2.35+.24*sin(t*.017)),'#ff621b6b')
    for(let i=0;i<19;i++){
      const k=(i*.439+t*.00068)%1
      g.fillStyle=i%3?'#ffcc5c':'#fff1a4'
      g.globalAlpha=1-k*k
      g.fillRect(x+S*(sin(i*7.7)*.51+.31*k*cos(t*.004+i)),y-S*k*1.6,1.6,2.8)
    }
    g.globalAlpha=1
  }
  if(zone==='pool'||zone==='forge'){
    g.strokeStyle='#ceeaff44';g.lineWidth=1;g.beginPath()
    for(let i=0;i<98;i++){
      const x=(i*709+t*.14)%(W+32)-16,y=(i*523+t*.74)%(H+32)-16
      g.moveTo(x,y);g.lineTo(x+3,y+16)
    }
    g.stroke()
    for(let i=0;i<18;i++){
      const k=(i*.421+t*.0015)%1
      const [x,y]=s(point(37+(i*11.45)%42,26+(i*7.63)%47))
      g.globalAlpha=.52*(1-k)
      ring(x,y,S*(.07+.19*k),'#daffff',.8)
    }
    g.globalAlpha=1
  }
  // Scattered leaves fall in world space with varying depth, drag and lift.
  const [left,top]=s(point(0,0))
  for(let i=0;i<(zone==='pool'?13:62);i++){
    const speed=.00047+(i%4)*.00011
    const a=t*.0013+i*4
    const x=left+S*((i*13.37+sin(a)*.94+t*speed*.65+2)%34-1)
    const y=top+S*((i*7.34+t*speed+.36*cos(a)+2)%20-1)
    if(x<-9||y<-9||x>W+9||y>H+9)continue
    const r=S*(.056+.017*(i%5))
    g.save();g.translate(x,y);g.rotate(i+t*.002+sin(a))
    g.scale(r,r*(.24+.73*Math.abs(sin(2*a))))
    g.fillStyle=zone==='fork'?'#f8bd31cf':zone==='village'&&i%3?'#ffccded4':i%3?'#dd4b20b8':'#ff9d24dc'
    g.beginPath();g.moveTo(-1,.2);g.quadraticCurveTo(-.23,-1.1,1,-.14)
    g.quadraticCurveTo(.32,.87,-1,.2);g.fill()
    g.restore()
  }
}
