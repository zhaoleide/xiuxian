// Arena engravings are drawn once in world coordinates, below telegraphs.
// The same figures cross chunk boundaries without drifting while the camera pans.
const tau=Math.PI*2
function disk(c,x,y,r,colour){
  c.beginPath();c.arc(x,y,r,0,tau)
  c.fillStyle=colour;c.fill()
}
function ring(c,r,colour,width=.07){
  c.strokeStyle=colour;c.lineWidth=width
  c.beginPath();c.arc(0,0,r,0,tau);c.stroke()
}
function lines(c,points,color,width=.05){
  c.lineWidth=width;c.strokeStyle=color;c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.stroke()
}
function radial(c,r,stops){
  const fill=c.createRadialGradient(0,0,0,0,0,r)
  for(const [pos,col] of stops)fill.addColorStop(pos,col)
  disk(c,0,0,r,fill)
}
function wheel(c,n,f){
  c.save()
  for(let i=0;i<n;i++){f(i);c.rotate(tau/n)}
  c.restore()
}
function polygon(c,r,n,fill,stroke,width){
  c.beginPath()
  for(let i=0;i<n;i++){
    const a=(i-.5)*tau/n
    c.lineTo(r*Math.cos(a),r*Math.sin(a))
  }
  c.closePath()
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
function flagstones(c,t,shade,r=7.7){
  disk(c,0,.27,r+.12,'#0710179f')
  disk(c,0,0,r+.07,'#182e2aeb')
  disk(c,0,0,r,t.stone)
  disk(c,0,0,r,shade)
  radial(c,r,[[0,'#d7dfde18'],[.69,'#0619260c'],[.96,'#0e1c2591'],[1,'#afa88648']])
  ring(c,r,'#e7c99383',.05)
}
function eightSigns(c,t,trial){
  const gold=trial?'#f3c674b0':'#e0e8b396'
  flagstones(c,t,trial?'#37252080':'#1034327a')
  for(const r of [2.1,2.24,4.83,4.95,6.76,7.07,7.48])ring(c,r,gold,r===7.07?.12:.05)
  disk(c,0,0,2.04,'#0f22266e')
  c.fillStyle=trial?'#dbb25c73':'#bdd6af70'
  c.beginPath();c.arc(0,0,2.04,-Math.PI/2,Math.PI/2)
  c.arc(0,1.02,1.02,Math.PI/2,-Math.PI/2)
  c.arc(0,-1.02,1.02,Math.PI/2,-Math.PI/2,true);c.fill()
  disk(c,0,-1.02,.23,'#263532c9');disk(c,0,1.02,.23,gold)
  wheel(c,8,i=>{
    c.fillStyle=gold
    for(let j=0;j<3;j++){
      const y=5.27+.43*j
      if(((i*3+1)%8)&1<<j){c.fillRect(-.96,y,.77,.22);c.fillRect(.19,y,.77,.22)}
      else c.fillRect(-.96,y,1.92,.22)
    }
    lines(c,[[-.67,3.26],[0,2.52],[.67,3.26],[.3,4.07],[0,4.59],[-.3,4.07],[-.67,3.26]],gold,.055)
    disk(c,0,3.36,.105,gold)
    lines(c,[[1.24,5.48],[1.93,5.81],[2.4,5.8],[2.06,5.49],[1.99,5.66]],gold)
  })
  wheel(c,56,i=>{if(i%7)lines(c,[[0,7.14],[0,7.41]],gold,i%7===4?.084:.033)})
}
function kiln(c,t){
  const rim='#df926ba8'
  c.rotate(Math.PI/4)
  polygon(c,8.5,8,'#17141aad','#40292b',.24)
  polygon(c,8.22,8,t.stone,rim,.09)
  polygon(c,8.1,8,'#44262296','#171216',.23)
  for(const r of [3.16,3.3,4.2,5.9,6.4,7.3])polygon(c,r,8,null,rim,.055)
  radial(c,6.6,[[0,'#ffac5042'],[.28,'#ba421302'],[.87,'#ff5f1411'],[1,'#c7340900']])
  wheel(c,8,()=>{
    lines(c,[[0,3.02],[0,5.13],[.56,5.8],[.9,6.63]],'#1f1518',.22)
    lines(c,[[0,3.02],[0,5.13],[.56,5.8],[.9,6.63]],'#ffa351c9',.07)
    lines(c,[[0,4.7],[-1,5.21],[-1.12,6.18]],'#f87644b0')
    for(const x of [-1.42,1.42]){
      disk(c,x,6.96,.16,'#0e1114');disk(c,x,6.9,.12,'#977656')
      disk(c,x-.025,6.85,.062,'#eab16d')
    }
    lines(c,[[-.94,3.2],[-.94,2.24],[0,.86],[.94,2.24],[.94,3.2]],rim,.09)
  })
  disk(c,0,0,.85,'#c33d124f')
  ring(c,.87,'#eb9c62b3')
}
function lotus(c,t){
  radial(c,9.6,[[0,'#0b201eee'],[.7,'#172e3494'],[1,'#11092f00']])
  disk(c,0,0,5.2,t.mire)
  for(let i=0;i<2;i++){
    wheel(c,8,()=>{
      c.beginPath();c.moveTo(0,.62)
      c.bezierCurveTo(1.2,1.95,2.7,4.6,0,8.2)
      c.bezierCurveTo(-2.7,4.6,-1.2,1.95,0,.62)
      c.fillStyle=i?'#64487663':'#241f3996';c.fill()
      c.lineWidth=.07;c.strokeStyle=i?'#daa2ee82':'#8293e878';c.stroke()
      lines(c,[[0,1.85],[0,6.73]],'#f0c7ff4a')
      for(const a of [-1,1])lines(c,[[0,4],[a*.65,4.67],[a*.65,5.6]],'#f5bcfe59')
      disk(c,0,7.22,.16,'#efc4ff9e')
    })
    c.rotate(tau/16);c.scale(.73,.73)
  }
  radial(c,4.8,[[0,'#ec9df441'],[1,'#aa5aef00']])
  ring(c,2,'#eeb3d5a5',.16)
  wheel(c,7,()=>disk(c,0,1.36,.19,'#d4efc393'))
}
function frost(c,t){
  const ice='#d3f8ffc4'
  polygon(c,8.42,8,t.stone,'#2a415d',.32)
  polygon(c,8.32,8,'#4596b04a',ice,.05)
  polygon(c,7.8,8,null,ice,.08)
  radial(c,7.15,[[0,'#252f535d'],[.84,'#21537a92'],[1,'#b6ebff1a']])
  wheel(c,6,()=>{
    lines(c,[[0,1.23],[0,6.83]],ice,.12)
    for(const d of [-1,1]){
      lines(c,[[0,3.14],[d*1.76,4.91],[d*1.76,5.48]],ice,.085)
      lines(c,[[0,4.22],[d*1.21,5.56]],ice,.09)
      lines(c,[[0,5.29],[d*.58,5.97]],ice)
      lines(c,[[0,6.92],[d*.29,6.46],[0,6.08]],ice)
    }
  })
  polygon(c,2.6,6,null,ice,.045)
  polygon(c,1.4,6,'#9cdbe555',ice,.1)
  wheel(c,8,()=>disk(c,0,7.45,.115,ice))
}
function tide(c,t){
  flagstones(c,t,'#16465e99',7.95)
  for(const r of [2.23,2.43,5.88,6.01,7.44,7.71])ring(c,r,'#b0eaf39f')
  wheel(c,5,()=>{
    c.beginPath();c.moveTo(0,1.11)
    c.bezierCurveTo(-.6,2.8,-2.66,4.6,-4.6,3.17)
    c.bezierCurveTo(-5.72,2.09,-3.88,.72,-3.24,1.99)
    c.bezierCurveTo(-2.74,3.13,-4.57,3.04,-4.17,2.29)
    c.lineWidth=.13;c.strokeStyle='#a5ebe2a8';c.stroke()
    lines(c,[[0,2.74],[-.55,3.77],[-1.51,4.48],[-2.9,4.65]],'#a5ebe27b')
    disk(c,-3.81,2.21,.13,'#dcdabcae')
  })
  wheel(c,32,()=>{
    c.strokeStyle='#e2c88a9d';c.beginPath()
    c.moveTo(-.59,6.46);c.quadraticCurveTo(0,7.64,.59,6.46);c.stroke()
    disk(c,0,6.52,.085,'#e2c88ac0')
  })
}
export function arenaGround(c,m,t){
  c.save();c.translate(24,24);c.lineJoin=c.lineCap='round'
  if(m.id==='ku')kiln(c,t)
  else if(m.id==='chao')lotus(c,t)
  else if(m.id==='ta')frost(c,t)
  else if(m.id==='yan')tide(c,t)
  else eightSigns(c,t,m.id==='trial')
  c.restore()
  if(m.id==='trial')return
  c.save();c.translate(24,34)
  disk(c,0,.18,1.77,'#121e24aa')
  disk(c,0,0,1.76,t.stone)
  ring(c,1.66,'#dbc99494',.09)
  disk(c,0,0,1.4,t.water)
  radial(c,1.42,[[0,'#95f4e78e'],[.8,'#3abdbb58'],[1,'#0437429f']])
  ring(c,.9,'#adfff284',.04)
  c.restore()
}

export function dressing(m){
  if(m.mode!=='secret')return []
  const props=[]
  const place=(type,x,y,w)=>props.push({type,x,y,w,flip:x>24})
  for(const d of [-1,1]){
    place('stoneLight',24+2*d,33.5,1.26)
    if(m.id==='gu'){
      for(const [x,y,w] of [[12.1,20,4.7],[14.7,17.4,5.5],[11.7,32.2,4.7],[14.2,29,5.1],[13.1,40,5.6]])place('bamboo',24+d*x,y,w)
      place('lotus',24+11.6*d,35.4,2.1)
      place('reeds',24+10.2*d,37.8,2.4)
      place('stoneLight',24+7.9*d,18.8,1.22)
    }else if(m.id==='ku'){
      for(const y of [12,24,38])place('redCliff',24+14.15*d,y,5.76)
      for(const y of [20,29])place('fire',24+9*d,y,1.53)
      place('wagon',24+d*11,15,3.9)
    }else if(m.id==='chao'){
      for(const [x,y,w] of [[12.8,18.2,4.6],[14.5,29.1,4.9],[10,26,2.25],[12,36,3.7],[8.5,36.7,1.87]])place('mushroom',24+d*x,y,w)
      place('lotus',24+7.4*d,31.1,1.74)
    }else if(m.id==='ta'){
      for(const y of [13,24,34,39]){
        place('crystal',24+d*12,y,3)
        place('spire',24+d*13.8,y-1,2.35)
      }
      for(const y of [13,34])place('fir',24+d*15,y,5.8)
    }else if(m.id==='yan'){
      place('boat',24+d*16.3,23.8,6)
      for(const y of [16,22,30,39])place('stones',24+d*13,y,3.92)
      place('palm',24+d*13.6,33,5.3)
      place('reeds',24+d*10.8,36.81,2.06)
    }
  }
  return props
}
