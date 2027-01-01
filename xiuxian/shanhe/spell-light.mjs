// Short-lived additive effects. Use a spatially seeded bolt so lightning
// flickers without drawing from the gameplay/drop random stream.
const halos=new Map()
export function halo(ctx,x,y,r,color,flatten=1){
  if(!(r>0))return
  let tile=halos.get(color)
  if(!tile){
    tile=document.createElement('canvas')
    tile.width=tile.height=144
    const c=tile.getContext('2d')
    const glow=c.createRadialGradient(72,72,0,72,72,72)
    glow.addColorStop(0,'#fffdf6ec');glow.addColorStop(.13,color+'a4')
    glow.addColorStop(.44,color+'45');glow.addColorStop(1,color+'00')
    c.fillStyle=glow;c.fillRect(0,0,144,144)
    halos.set(color,tile)
  }
  ctx.drawImage(tile,x-r,y-r*flatten,2*r,2*r*flatten)
}
export function arc(c,x,y,p,q,color,t,seed=0){
  const dx=p-x,dy=q-y,len=Math.hypot(dx,dy)||1
  const n=Math.min(39,Math.ceil(len/10)+4)
  let s=Math.floor(t*14)+Math.round(seed*153)+17141
  function noise(){s=(Math.imul(s,1664525)+1013904223)>>>0;return s/2147483648-1}
  const branch=new Path2D()
  let excursion=0
  c.beginPath();c.moveTo(x,y)
  for(let j=1;j<n;j++){
    const a=j/n
    excursion=.74*excursion+noise()*Math.min(13,len*.13)
    const off=excursion*Math.sin(a*Math.PI)
    const px=x+dx*a+off*dy/len,py=y+dy*a-off*dx/len
    c.lineTo(px,py)
    if(j%7!==4||a>.81)continue
    branch.moveTo(px,py)
    const side=noise()>0?1:-1
    for(let k=1;k<=5;k++){
      const shift=side*(.9*k+noise()),d=Math.min(9,.05*len)
      branch.lineTo(px+(dx*k*.6+dy*shift)*d/len,py+(dy*k*.6-dx*shift)*d/len)
    }
  }
  c.lineTo(p,q)
  c.strokeStyle='#725de01c';c.lineWidth=17;c.stroke()
  c.strokeStyle='#7077fd62';c.lineWidth=6.5;c.stroke();c.lineWidth=3.4;c.stroke(branch)
  c.strokeStyle=color;c.lineWidth=2.7;c.stroke()
  c.strokeStyle='#f9ffff';c.lineWidth=1.44;c.stroke()
  c.lineWidth=.79;c.strokeStyle='#e7edffbf';c.stroke(branch)
  halo(c,x,y,Math.min(36,len*.23),'#7361ea')
}
