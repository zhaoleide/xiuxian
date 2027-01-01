import {tile,WATER} from './path.mjs'
import {noise,sat} from './spell-light.mjs'
import {TY} from './scenery.mjs'
function mod(x,y){return (x%y+y)%y}
export function drift(ctx,c,g){
  const {w,h,ox,oy,u}=c,t=g.time
  const snow=g.region==='xue',sand=g.region==='sha',mist=g.region==='ze',sea=g.region==='hai'
  const amount=snow?106:sand?62:32
  ctx.save()
  for(let i=0;i<amount;i++){
    const depth=1+Math.sin(i*234.5)*.45
    const x=mod(i*234.6+ox/depth+t*depth*(snow?21:sand?56:12)+Math.cos(t+3*i)*8,w)
    const y=mod(i*i*871.45+oy/depth+t*depth*(snow?36:sand?7:13),h)
    const alpha=depth*(.33+.23*Math.cos(i*7+t*2))
    ctx.globalAlpha=alpha
    ctx.fillStyle=snow?'#fffeff':mist?'#d3ff82':sand?'#ffda7d':sea?'#a1f7ff':i%2?'#fff1ae':'#ffd6bf'
    ctx.beginPath();ctx.ellipse(x,y,depth*(snow?1.6:sand?3:2.25),depth*1.13,t*.9+i,0,6.29);ctx.fill()
  }
  ctx.restore()
}

// Shimmer belongs to the water plane. Anchor each patch to a world cell and
// attenuate it near shores, bridge faces and the raised northern balustrade.
export function waterSurface(ctx,c,g){
  const {w,h,ox,oy,u,m}=c,t=g.time
  if(!m.rivers.length&&!m.pools.length)return
  const cell=2.84,a=Math.floor(-ox/u/cell)-1,b=Math.floor(-oy/u/TY/cell)-1
  const endX=a+w/u/cell+3,endY=b+h/u/TY/cell+3
  ctx.save()
  ctx.lineCap='round'
  for(let i=a;i<=endX;i++)for(let j=b;j<=endY;j++){
    const seed=i*61.27+j*9.31
    const x=(i+noise(seed))*cell,y=(j+noise(seed+43))*cell
    if(tile(m,x,y)!==WATER)continue
    const px=x*u+ox,py=y*u*TY+oy
    if(px< -u*1.6||px>w+u*1.6||py< -u||py>h+u)continue
    if(m.bridges.some(q=>Math.abs(x-q.x)<=q.w/2+1.25&&Math.abs(y-q.y)<=q.h/2+3.72))continue
    const open=tile(m,x-1.35,y)===WATER&&tile(m,x+1.35,y)===WATER
    const flow=Math.sin(seed+t*1.47)*.18
    const span=u*(open?.91:.23)*(.85+Math.cos(seed+t)*.15)
    const phase=t*(.27+.19*noise(seed+1))+seed
    const k=phase-Math.floor(phase)
    const light=Math.sin(Math.PI*k)
    const left=px+span*(flow-.42)
    const top=py+u*(k-.5)*.21
    if(open&&noise(seed+71)>.68){
      ctx.globalAlpha=.38*light
      ctx.strokeStyle='#c4fff9';ctx.lineWidth=1.1
      ctx.beginPath();ctx.ellipse(px,py,span*(.18+.73*k),span*(.09+.29*k),0,.23,3.74);ctx.stroke()
    }
    for(let q=0;q<3;q++){
      const r=span*(q===0?1:q===1?.49:.24)*(.67+.33*light)
      const dx=left+span*(q===0?0:q===1?.59:-.12)
      const dy=top+u*.067*q
      ctx.beginPath();ctx.moveTo(dx,dy)
      ctx.bezierCurveTo(dx+r*.25,dy+u*.061,dx+r*.61,dy-u*.065,dx+r,dy-u*.018)
      ctx.lineWidth=Math.max(.9,u*.023)
      ctx.strokeStyle=q===1?'#77f1df':'#e2fffa'
      ctx.globalAlpha=light*(q===0?.57:.34)
      ctx.stroke()
    }
    const flare=sat((light-.82)*5.6)*noise(seed-9)
    if(flare>.12){
      ctx.fillStyle='#fff7d6';ctx.globalAlpha=flare
      ctx.fillRect(left+span*.64,top-1,.2*u,1.42)
    }
  }
  ctx.restore()
}
