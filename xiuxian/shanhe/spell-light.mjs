// Drawing only. World time controls motion and the seed never advances combat RNG.
export const tau=2*Math.PI, pi=Math.PI
export const sat=x=>Math.max(0,Math.min(1,x))
export const out=t=>1-(1-sat(t))**3
export const jade={deep:'#043c50',mid:'#009f9a',edge:'#46ffdc',light:'#bbfff5'}
export const gold={deep:'#66310c',mid:'#f79026',edge:'#ffd66b',light:'#fff4ac'}
export const violet={deep:'#24094d',mid:'#7435f9',edge:'#b391ff',light:'#efdcff'}
export const blue={deep:'#102664',mid:'#3059ff',edge:'#63cbff',light:'#c8f5ff'}
export function noise(n){
  const x=Math.sin(n*71.277+47.13)*42171.93
  return x-Math.floor(x)
}

// Only fixed palette entries are cached. The inner star is kept separate from the
// soft light so the player and the terrain retain contrast in a large mob.
const lights=new Map()
export function halo(c,x,y,r,color,flatten=1,alpha=1){
  if(!(r>0&&alpha>0))return
  let tile=lights.get(color)
  if(!tile){
    tile=document.createElement('canvas')
    tile.width=tile.height=128
    const q=tile.getContext('2d')
    const glow=q.createRadialGradient(64,64,0,64,64,64)
    glow.addColorStop(0,color)
    glow.addColorStop(.18,color+'bf')
    glow.addColorStop(.46,color+'51')
    glow.addColorStop(.76,color+'13')
    glow.addColorStop(1,color+'00')
    q.fillStyle=glow;q.fillRect(0,0,128,128)
    lights.set(color,tile)
  }
  const prev=c.globalAlpha
  c.globalAlpha*=sat(alpha)
  c.drawImage(tile,x-r,y-r*flatten,2*r,2*r*flatten)
  c.globalAlpha=prev
}

export function flare(c,x,y,size,pal,angle=0,aspect=.46){
  if(size<=.5)return
  c.save()
  c.translate(x,y);c.rotate(angle)
  c.globalCompositeOperation='lighter'
  halo(c,0,0,size*.93,pal.mid,.84,.87)
  halo(c,0,0,size*1.26,pal.edge,.074,.83)
  halo(c,0,0,size*.34,pal.light,.97,.85)
  c.scale(size,size*aspect)
  c.fillStyle='#fffdf3'
  c.beginPath()
  c.moveTo(-1,0)
  for(let i=0;i<4;i++){
    c.bezierCurveTo(-.055,-.028,-.016,-.038,0,-1)
    c.rotate(pi/2)
  }
  c.fill()
  c.restore()
}

export function stroke(c,path,color,width){
  c.lineWidth=width;c.strokeStyle=color;c.stroke(path)
}
export function polyline(points){
  const path=new Path2D()
  for(const p of points)path.lineTo(p.x,p.y)
  return path
}
// Swept strips with a varying width, in screen space. Orient the cross section
// with the two adjacent samples to avoid cracks where a stroke changes direction.
export function ribbon(c,points,width,color){
  const n=points.length
  if(n<2)return
  const path=new Path2D()
  for(let side=1;side>=-1;side-=2){
    for(let j=0;j<n;j++){
      const i=side===1?j:n-1-j
      const a=points[Math.max(0,i-1)],b=points[Math.min(i+1,n-1)],p=points[i]
      const dx=b.x-a.x,dy=b.y-a.y
      const w=side*width*(p.w??Math.sin(pi*i/(n-1)))/(Math.hypot(dx,dy)||1)
      path.lineTo(p.x-dy*w,p.y+dx*w)
    }
  }
  path.closePath()
  c.fillStyle=color;c.fill(path)
}

export function glintTrail(c,points,size,pal){
  if(points.length<2||size<=0)return
  const path=polyline(points)
  ribbon(c,points,size*1.42,pal.deep+'86')
  ribbon(c,points,size,pal.mid+'cc')
  c.save()
  c.globalCompositeOperation='lighter'
  if(size>5){
    const spacing=Math.max(1,Math.floor(points.length/11))
    for(let i=spacing;i<points.length-1;i+=spacing){
      const p=points[i]
      halo(c,p.x,p.y,size*3.7,pal.mid,.98,.49*Math.sin(pi*i/points.length))
    }
  }
  stroke(c,path,pal.mid+'4d',size*2.42)
  ribbon(c,points,size*.54,pal.edge+'bf')
  ribbon(c,points,size*.16,'#fffceb')
  stroke(c,path,pal.light+'bb',Math.max(.8,size*.08))
  c.restore()
}

// A low, broken bank of vapour at impact. Bake the lobes once per palette.
// Each puff moves outwards and rises more slowly as the pressure wave decays.
const mist=new Map()
function plume(pal){
  const tile=document.createElement('canvas')
  tile.width=176;tile.height=128
  const c=tile.getContext('2d')
  for(let i=0;i<58;i++){
    const a=noise(i+41)*tau,d=noise(i+107)
    const px=88+Math.cos(a)*53*d,py=64+Math.sin(a)*33*d
    const s=(11+noise(i*.71)*35)*(1-d*.37)
    halo(c,px,py,s,pal.deep,.91,.62)
    halo(c,px,py-s*.25,s*.82,i%6?pal.mid:pal.edge,.85,.59)
  }
  mist.set(pal,tile)
  return tile
}
export function billow(c,x,y,r,t,pal,seed,count=10){
  if(t>=1||t<0||r<1)return
  const tile=mist.get(pal)||plume(pal)
  const k=1-(1-t)**2
  const alpha=c.globalAlpha
  for(let i=0;i<count;i++){
    const a=i*tau/count+seed
    const v=noise(i+seed)
    const d=r*(.15+.81*k)*(.66+.39*v),w=r*(.32+.52*t)*(.51+.86*v)
    const py=y+.62*d*Math.sin(a)-w*(.17+t*v*.65)
    c.globalAlpha=alpha*sat(t*8)*sat((1-t)*1.68)*(.27+.38*v)
    c.drawImage(tile,x+d*Math.cos(a)-w*.5,py-w*.35,w,w*.7)
  }
  c.globalAlpha=alpha
}

// Fast cinders travel further than the heavier chips. All trajectories start
// at the actual impact, not at the caster or a randomly selected target.
export function shards(c,x,y,r,t,pal,n,seed,dir=0,span=tau,gravity=.46){
  if(t>=1||r<=0)return
  c.save()
  c.translate(x,y)
  c.globalAlpha*=sat(1.35-1.42*t)
  const phase=1-(1-t)**2
  const groups=[new Path2D(),new Path2D(),new Path2D()]
  for(let j=0;j<n;j++){
    const k=j+seed
    const a=dir+((j+noise(k)*.73)/n-.5)*span
    const ux=Math.cos(a),uy=Math.sin(a),s=noise(k*1.57+2.36)
    const len=r*(.12+.88*s)*phase
    const x=ux*len,y=uy*len*.82+r*t*t*gravity
    const dx=ux,dy=uy*.82+t*gravity
    const w=Math.min(1.85,Math.max(.54,r*(.006+.009*noise(k*.73))))*(1-.58*t)
    const l=Math.max(1.6,Math.min(28,(.03+s*.18)*r)*(1-t))
    const shape=groups[j%3]
    shape.moveTo(x+dx*l*.26,y+dy*l*.26)
    shape.lineTo(x+dy*w,y-dx*w)
    shape.lineTo(x-dx*l,y-dy*l)
    shape.lineTo(x-dy*w,y+dx*w)
    shape.closePath()
  }
  c.fillStyle=pal.edge;c.fill(groups[0])
  c.fillStyle=pal.light;c.fill(groups[1])
  c.fillStyle='#fffefa';c.fill(groups[2])
  c.restore()
}

export function impact(c,x,y,u,t,pal,seed,heavy=false,compact=false){
  if(t>=1)return
  const s=(heavy?1.5:1)*u
  c.save()
  c.globalAlpha*=sat((1-t)*1.7)
  const angle=noise(seed)*1.4-1.1
  if(!compact)halo(c,x,y,s*.94,pal.deep,.85,.65*(1-t))
  if(t<.65)flare(c,x,y,s*(1-t*1.45)*(compact?.72:1.25),pal,angle,heavy?.74:.45)
  shards(c,x,y,s*(compact?.83:1.22),t,pal,compact?5:heavy?17:10,seed)
  c.restore()
}

// Etch two different seals once. The sword array has four inlaid guard points,
// the thunder seal has six branching lightning-shaped teeth.
const engravings=new Map()
function engrave(pal){
  const storm=pal===violet
  const tile=document.createElement('canvas')
  tile.width=tile.height=640
  const c=tile.getContext('2d')
  c.translate(320,320)
  c.lineJoin='round';c.lineCap='round'
  const radius=275
  const fill=c.createRadialGradient(0,0,0,0,0,radius)
  fill.addColorStop(0,pal.deep+'22')
  fill.addColorStop(.62,pal.deep+'6d')
  fill.addColorStop(.88,pal.mid+'81')
  fill.addColorStop(.97,pal.deep+'94')
  fill.addColorStop(1,pal.edge+'66')
  c.beginPath();c.arc(0,0,radius,0,tau)
  c.fillStyle=fill;c.fill()
  const metal=storm?'#dcd5ff':'#ffdb83'
  for(const r of [275,266,221,215,86,74]){
    c.beginPath();c.arc(0,0,r,0,tau)
    c.strokeStyle=r===266||r===86?metal:pal.edge
    c.lineWidth=r===275?3:1.55;c.stroke()
  }
  const n=storm?6:4
  for(let j=0;j<n;j++){
    c.save()
    c.rotate(j*tau/n)
    c.beginPath()
    c.moveTo(0,-105)
    if(storm){
      c.lineTo(-67,-210);c.lineTo(8,-184);c.lineTo(-26,-281)
      c.lineTo(68,-155);c.lineTo(-4,-172)
    }else{
      c.lineTo(-22,-205);c.lineTo(-67,-232);c.lineTo(-23,-225);c.lineTo(0,-307)
      c.lineTo(23,-225);c.lineTo(67,-232);c.lineTo(22,-205)
    }
    c.closePath()
    c.fillStyle=pal.deep+'b8';c.fill();c.strokeStyle=metal;c.lineWidth=2.6;c.stroke()
    c.beginPath();c.moveTo(0,-152);c.lineTo(-8,-215);c.lineTo(0,-264);c.lineTo(8,-215);c.closePath()
    c.fillStyle=pal.edge;c.fill()
    c.rotate(pi/n)
    for(const side of [-1,1]){
      c.scale(side,1)
      c.beginPath()
      c.moveTo(0,-206)
      c.bezierCurveTo(15,-143,108,-195,46,-103)
      c.bezierCurveTo(20,-70,7,-108,26,-111)
      c.bezierCurveTo(43,-114,35,-92,28,-100)
      c.strokeStyle=metal;c.lineWidth=2.2;c.stroke()
      c.scale(side,1)
    }
    c.restore()
  }
  for(let j=0;j<32;j++){
    c.rotate(tau/32)
    if(!storm&&j%8===0)continue
    if(j%4===0){
      for(let k=0;k<3;k++){
        const len=((j/4)&(1<<k))?22:9
        c.fillStyle=metal
        c.fillRect(-11,231+k*10,len,5)
        if(len<22)c.fillRect(2,231+k*10,len,5)
      }
    }else{
      c.beginPath();c.moveTo(0,231);c.lineTo(5,245);c.lineTo(0,256);c.lineTo(-5,245);c.closePath()
      c.strokeStyle=pal.light;c.stroke()
      c.fillStyle=metal;c.fillRect(19,236,2,13)
    }
  }
  return tile
}
export function seal(c,x,y,r,angle,pal,alpha=1,flatten=.62){
  if(!(r>1&&alpha>0))return
  if(!engravings.has(pal))engravings.set(pal,engrave(pal))
  c.save()
  c.translate(x,y);c.scale(1,flatten);c.rotate(angle)
  c.globalAlpha*=sat(alpha)
  const size=r*320/275
  c.drawImage(engravings.get(pal),-size,-size,2*size,2*size)
  c.restore()
}

// A convex, tapered brush stroke. Different radii and turns make the edge travel
// around the caster rather than expanding a circular progress bar.
export function crescent(c,x,y,r,angle,sweep,width,pal,flatten=.62,dr=0){
  const n=Math.ceil(Math.abs(sweep)*8)+5
  const points=[]
  for(let i=0;i<=n;i++){
    const p=i/n,a=angle+sweep*p,d=r+dr*p
    points.push({x:x+Math.cos(a)*d,y:y+Math.sin(a)*d*flatten,w:Math.sin(pi*p)*(.28+p)})
  }
  glintTrail(c,points,width,pal)
}

export function warmSpellArt(){
  if(typeof document==='undefined')return
  for(const pal of [jade,violet])if(!engravings.has(pal))engravings.set(pal,engrave(pal))
  for(const pal of [jade,gold,violet,blue])if(!mist.has(pal))plume(pal)
  const scratch=document.createElement('canvas')
  scratch.width=scratch.height=1
  const q=scratch.getContext('2d')
  for(const col of ['#46ffdc','#bbfff5','#009f9a','#7435f9','#b391ff','#3059ff','#63cbff','#ffd66b','#f79026','#ff7426','#0b0c15']){
    halo(q,0,0,1,col,1,0.01)
  }
}
