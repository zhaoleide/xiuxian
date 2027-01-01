import {tile,WATER} from './path.mjs'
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
  ctx.lineWidth=1
  const a=Math.floor(-ox/u/4),b=Math.floor(-oy/u/TY/4)
  for(let i=a;i<a+w/u/4+1;i++)for(let j=b;j<b+h/u/TY/4+1;j++){
    const phase=i*9.36+j*7.4,x=i*4+1.6*Math.cos(phase+t*.75),y=j*4+1.83*Math.sin(phase)
    if(tile(c.m,x,y)!==WATER)continue
    const px=x*u+ox,py=y*u*TY+oy
    ctx.globalAlpha=.34+.28*Math.cos(t*3+phase)
    ctx.strokeStyle='#f1fffb'
    ctx.beginPath();ctx.moveTo(px-10,py);ctx.lineTo(px+9,py-1);ctx.stroke()
    ctx.fillStyle='#c8efea';ctx.fillRect(px+8,py+3,9,1.2)
  }
  ctx.restore()
}
