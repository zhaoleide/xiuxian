// Drawing only. World time controls motion and the seed never advances combat RNG.
export const tau=2*Math.PI, pi=Math.PI
export const sat=x=>Math.max(0,Math.min(1,x))
export const out=t=>1-(1-sat(t))**3
export const jade={deep:'#043c50',mid:'#009f9a',edge:'#46ffdc',light:'#bbfff5'}
export const gold={deep:'#66310c',mid:'#f79026',edge:'#ffd66b',light:'#fff4ac'}
export const violet={deep:'#24094d',mid:'#7435f9',edge:'#b391ff',light:'#efdcff'}
export const blue={deep:'#102664',mid:'#3059ff',edge:'#63cbff',light:'#c8f5ff'}
export const inkJade='#031922',inkGold='#241004',inkStorm='#0b0520'
const inkOf=pal=>pal===gold?inkGold:pal===jade?inkJade:inkStorm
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

// 8-point celestial star: primary long anamorphic cross + 45deg secondary rays + hot core.
export function flare(c,x,y,size,pal,angle=0,aspect=.46){
  if(size<=.5)return
  c.save()
  c.translate(x,y);c.rotate(angle)
  c.globalCompositeOperation='lighter'
  halo(c,0,0,size*.96,pal.mid,.86,.86)
  halo(c,0,0,size*1.38,pal.edge,.068,.88)
  halo(c,0,0,size*.36,pal.light,.98,.92)
  // Secondary 45deg micro-rays
  c.save()
  c.rotate(pi/4)
  c.scale(size*.56,size*.56*.38)
  c.fillStyle=pal.light+'c8'
  c.beginPath()
  c.moveTo(-1,0)
  for(let i=0;i<4;i++){
    c.bezierCurveTo(-.07,-.04,-.025,-.05,0,-1)
    c.rotate(pi/2)
  }
  c.fill()
  c.restore()
  // Primary anamorphic cross
  c.scale(size,size*aspect)
  c.fillStyle='#fffdf6'
  c.beginPath()
  c.moveTo(-1,0)
  for(let i=0;i<4;i++){
    c.bezierCurveTo(-.052,-.024,-.015,-.032,0,-1)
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
  const ink=inkOf(pal)
  // Ink-wash contrast backing ribbon makes bright energy pop against daylight stone/grass.
  ribbon(c,points,size*1.68,ink+'92')
  ribbon(c,points,size*1.32,pal.deep+'a8')
  ribbon(c,points,size*.98,pal.mid+'d9')
  c.save()
  c.globalCompositeOperation='lighter'
  if(size>5){
    const spacing=Math.max(1,Math.floor(points.length/11))
    for(let i=spacing;i<points.length-1;i+=spacing){
      const p=points[i]
      halo(c,p.x,p.y,size*3.5,pal.mid,.98,.48*Math.sin(pi*i/points.length))
    }
  }
  stroke(c,path,pal.mid+'52',size*2.38)
  ribbon(c,points,size*.56,pal.edge+'cb')
  ribbon(c,points,size*.18,'#fffdf2')
  stroke(c,path,pal.light+'c8',Math.max(.8,size*.09))
  c.restore()
}

// A low, broken bank of vapour at impact. Bake the lobes once per palette.
// Each puff moves outwards and rises more slowly as the pressure wave decays.
const mist=new Map()
function plume(pal){
  const tile=document.createElement('canvas')
  tile.width=176;tile.height=128
  const c=tile.getContext('2d')
  const ink=inkOf(pal)
  for(let i=0;i<60;i++){
    const a=noise(i+41)*tau,d=noise(i+107)
    const px=88+Math.cos(a)*53*d,py=64+Math.sin(a)*33*d
    const s=(11+noise(i*.71)*35)*(1-d*.37)
    if(i%5===0)halo(c,px,py+s*.15,s*.95,ink,.86,.52)
    halo(c,px,py,s,pal.deep,.91,.64)
    halo(c,px,py-s*.25,s*.82,i%6?pal.mid:pal.edge,.85,.61)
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
    c.globalAlpha=alpha*sat(t*8)*sat((1-t)*1.68)*(.29+.38*v)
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
    const px=ux*len,py=uy*len*.82+r*t*t*gravity
    const dx=ux,dy=uy*.82+t*gravity
    const w=Math.min(2.1,Math.max(.58,r*(.0068+.0095*noise(k*.73))))*(1-.55*t)
    const l=Math.max(1.8,Math.min(32,(.035+s*.195)*r)*(1-t))
    const shape=groups[j%3]
    shape.moveTo(px+dx*l*.28,py+dy*l*.28)
    shape.lineTo(px+dy*w,py-dx*w)
    shape.lineTo(px-dx*l,py-dy*l)
    shape.lineTo(px-dy*w,py+dx*w)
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
  if(!compact)halo(c,x,y,s*.94,pal.deep,.85,.72*(1-t))
  if(t<.65)flare(c,x,y,s*(1-t*1.45)*(compact?.72:1.28),pal,angle,heavy?.76:.46)
  shards(c,x,y,s*(compact?.83:1.28),t,pal,compact?5:heavy?19:11,seed)
  c.restore()
}

// Pre-baked calligraphic ink-and-energy crescent brush (512x512).
// Combines deep ink feibai inner spine, swirling qi filaments, and incandescent leading crest.
const slashTiles=new Map()
function bakeSlash(pal,glowOnly){
  const tile=document.createElement('canvas')
  tile.width=tile.height=512
  const c=tile.getContext('2d')
  c.translate(256,256)
  c.lineCap='round';c.lineJoin='round'
  const ink=inkOf(pal)
  const R=198,a0=-pi*.68,span=pi*1.36
  function arcBand(rIn,rOut,startFrac,endFrac,color,wobbleSeed=0,bristle=0){
    const steps=52,pts=[]
    for(let i=0;i<=steps;i++){
      const p=startFrac+(endFrac-startFrac)*(i/steps)
      const a=a0+span*p
      const prof=Math.sin(pi*p)**.68*(.28+.92*p)
      const wob=wobbleSeed?Math.sin(p*17+wobbleSeed)*4.5+Math.cos(p*31-wobbleSeed)*2.5:0
      const br=bristle?bristle*(noise(i*2.3+wobbleSeed)-.3):0
      pts.push([Math.cos(a),Math.sin(a),rIn+wob-br*.4,rOut+wob+br,prof])
    }
    const path=new Path2D()
    for(let i=0;i<pts.length;i++){
      const [ux,uy,,ro,pr]=pts[i]
      const rr=R+(ro-R)*pr
      if(i===0)path.moveTo(ux*rr,uy*rr)
      else path.lineTo(ux*rr,uy*rr)
    }
    for(let i=pts.length-1;i>=0;i--){
      const [ux,uy,ri,,pr]=pts[i]
      const rr=R+(ri-R)*pr
      path.lineTo(ux*rr,uy*rr)
    }
    path.closePath()
    c.fillStyle=color;c.fill(path)
  }
  if(!glowOnly){
    // Deep smoky ink-wash body & feibai dry-brush spine for crisp contrast on daylight stone.
    arcBand(R-58,R+24,0,.99,ink+'b5',1.3,10)
    arcBand(R-44,R+18,.04,1,pal.deep+'d8',2.7,8)
    // Dry-brush trailing ink splinters
    for(let s=0;s<7;s++){
      const off=-52+s*11+noise(s*9)*4
      const t0=noise(s*5)*.16,t1=.78+noise(s*7)*.22
      const alpha=s%2?'c8':'7a'
      arcBand(R+off-2.8,R+off+2.8,t0,t1,s<3?ink+alpha:pal.deep+alpha,s*3.1,4)
    }
    arcBand(R-28,R+16,.08,1,pal.mid+'e6',4.2,5)
    // Painted ink droplets trailing off outer edge
    for(let j=0;j<22;j++){
      const p=.08+noise(j*13.7)*.86,a=a0+span*p
      const d=R+22+noise(j*7.3)*26
      const sz=1.5+noise(j*19.1)*4.2
      c.save()
      c.translate(Math.cos(a)*d,Math.sin(a)*d)
      c.rotate(a+pi/2)
      c.fillStyle=j%3===0?ink+'c4':j%3===1?pal.edge+'d0':'#fff9d6'
      c.beginPath();c.ellipse(0,0,sz*2.2,sz*.65,0,0,tau);c.fill()
      c.restore()
    }
  }else{
    c.globalCompositeOperation='lighter'
    arcBand(R-32,R+22,.1,1,pal.mid+'88',4.2,6)
    arcBand(R-12,R+18,.14,1,pal.edge+'d8',5.5,4)
    arcBand(R+2,R+16,.24,1,'#fffef5',6.8,1.5)
    // Sharp energy filigree streaks curling inside the blade crest
    for(let s=0;s<5;s++){
      const off=-22+s*8.5
      arcBand(R+off-1.9,R+off+1.9,.18+.06*s,1,s>2?'#ffffffd8':pal.light+'b0',s*4.3,2.5)
    }
    // Glowing crest flare at the leading blade tip
    const ta=a0+span*.93
    const tx=Math.cos(ta)*(R+8),ty=Math.sin(ta)*(R+8)
    halo(c,tx,ty,44,pal.edge,1,.75)
    halo(c,tx,ty,18,'#ffffff',1,.95)
  }
  return tile
}
function getSlash(pal){
  let pair=slashTiles.get(pal)
  if(!pair){pair={body:bakeSlash(pal,false),glow:bakeSlash(pal,true)};slashTiles.set(pal,pair)}
  return pair
}
export function inkSlash(c,x,y,r,angle,sweepScale,pal,alpha=1,flatten=.62,flip=1){
  if(!(r>1&&alpha>0))return
  const {body,glow}=getSlash(pal)
  const size=r*256/198
  c.save()
  c.translate(x,y)
  c.scale(1,flatten)
  c.rotate(angle)
  c.scale(sweepScale,flip)
  c.globalAlpha*=sat(alpha)
  c.drawImage(body,-size,-size,2*size,2*size)
  c.globalCompositeOperation='lighter'
  c.drawImage(glow,-size,-size,2*size,2*size)
  c.restore()
}

// Pre-baked scorched/shattered impact crater decal (384x384).
const craterTiles=new Map()
function bakeCrater(pal){
  const tile=document.createElement('canvas')
  tile.width=tile.height=384
  const c=tile.getContext('2d')
  c.translate(192,192)
  c.lineCap='round';c.lineJoin='round'
  const ink=inkOf(pal)
  // Soft dark scorch disc grounding the blast onto terrain.
  const scorch=c.createRadialGradient(0,0,8,0,0,175)
  scorch.addColorStop(0,'#06090ef2')
  scorch.addColorStop(.28,ink+'d8')
  scorch.addColorStop(.62,'#0c10166e')
  scorch.addColorStop(1,'#0c101600')
  c.fillStyle=scorch;c.beginPath();c.arc(0,0,175,0,tau);c.fill()
  // Shattered concentric rim shards
  for(let i=0;i<16;i++){
    const a=i*tau/16+noise(i*5)*.2,rr=44+noise(i*9)*46
    c.save();c.rotate(a)
    c.fillStyle=i%2?'#0a0d12a8':'#1d212988'
    c.beginPath();c.moveTo(rr,-5);c.lineTo(rr+16,-2);c.lineTo(rr+14,6);c.lineTo(rr-3,5);c.closePath();c.fill()
    c.restore()
  }
  // 11 jagged radial fracture veins with dark depth edges and glowing energy cores
  const cracks=11
  const mainPath=new Path2D(),corePath=new Path2D()
  for(let j=0;j<cracks;j++){
    const a=j*tau/cracks+(noise(j*3.7)-.5)*.32
    const len=88+noise(j*11.3)*86
    let px=0,py=0
    mainPath.moveTo(0,0);corePath.moveTo(0,0)
    for(let s=1;s<=6;s++){
      const k=s/6,jit=(noise(j*31+s*7)-.5)*22*(.4+k)
      const nx=Math.cos(a)*len*k-Math.sin(a)*jit
      const ny=Math.sin(a)*len*k+Math.cos(a)*jit
      mainPath.lineTo(nx,ny)
      if(s<=5)corePath.lineTo(nx,ny)
      if(s===3){
        const ba=a+(j%2?.58:-.58),bl=len*.34
        mainPath.moveTo(nx,ny)
        mainPath.lineTo(nx+Math.cos(ba)*bl*.55,ny+Math.sin(ba)*bl*.55)
        mainPath.lineTo(nx+Math.cos(ba+.25)*bl,ny+Math.sin(ba+.25)*bl)
        mainPath.moveTo(nx,ny)
        corePath.moveTo(nx,ny)
        corePath.lineTo(nx+Math.cos(ba)*bl*.5,ny+Math.sin(ba)*bl*.5)
        corePath.moveTo(nx,ny)
      }
      px=nx;py=ny
    }
  }
  c.strokeStyle='#05070ae0';c.lineWidth=9.5;c.stroke(mainPath)
  c.strokeStyle=pal.deep+'e8';c.lineWidth=5.5;c.stroke(mainPath)
  c.save()
  c.globalCompositeOperation='lighter'
  c.strokeStyle=pal.mid+'cc';c.lineWidth=4;c.stroke(corePath)
  c.strokeStyle=pal.edge+'e8';c.lineWidth=2.1;c.stroke(corePath)
  c.strokeStyle='#ffffffdf';c.lineWidth=.95;c.stroke(corePath)
  halo(c,0,0,58,pal.mid,1,.88)
  halo(c,0,0,28,pal.light,1,.95)
  c.restore()
  craterTiles.set(pal,tile)
  return tile
}
export function crater(c,x,y,r,pal,alpha=1,angle=0,flatten=.62){
  if(!(r>2&&alpha>0))return
  const tile=craterTiles.get(pal)||bakeCrater(pal)
  c.save()
  c.translate(x,y);c.scale(1,flatten);c.rotate(angle)
  c.globalAlpha*=sat(alpha)
  c.drawImage(tile,-r,-r,2*r,2*r)
  c.restore()
}

// Pre-baked volumetric Mach pressure shockwave ring (384x384).
const shockTiles=new Map()
function bakeShock(pal){
  const tile=document.createElement('canvas')
  tile.width=tile.height=384
  const c=tile.getContext('2d')
  c.translate(192,192)
  const ink=inkOf(pal)
  // Soft dark rim underlay for crisp outer separation on bright stone.
  const darkRim=c.createRadialGradient(0,0,118,0,0,180)
  darkRim.addColorStop(0,'#00000000')
  darkRim.addColorStop(.55,ink+'00')
  darkRim.addColorStop(.78,ink+'98')
  darkRim.addColorStop(.92,ink+'48')
  darkRim.addColorStop(1,'#00000000')
  c.fillStyle=darkRim;c.beginPath();c.arc(0,0,180,0,tau);c.fill()
  // Translucent energy shell band
  const ring=c.createRadialGradient(0,0,98,0,0,174)
  ring.addColorStop(0,pal.mid+'00')
  ring.addColorStop(.38,pal.mid+'16')
  ring.addColorStop(.68,pal.mid+'88')
  ring.addColorStop(.82,pal.edge+'e6')
  ring.addColorStop(.89,'#fffffa')
  ring.addColorStop(.94,pal.edge+'82')
  ring.addColorStop(1,pal.mid+'00')
  c.fillStyle=ring;c.beginPath();c.arc(0,0,174,0,tau);c.fill()
  // Asymmetric wind-streaked Mach highlights & wisps
  c.save()
  c.globalCompositeOperation='lighter'
  for(let i=0;i<3;i++){
    const a=i*tau/3+.3,sp=1.15+.3*noise(i*7)
    c.beginPath();c.arc(0,0,152,a,a+sp)
    c.strokeStyle=i===0?'#fffef5e0':pal.edge+'b8';c.lineWidth=4.5-i;c.stroke()
  }
  for(let i=0;i<24;i++){
    const a=i*tau/24+noise(i)*.15,r0=132+noise(i*3)*14,r1=156+noise(i*5)*22
    c.beginPath();c.moveTo(Math.cos(a)*r0,Math.sin(a)*r0);c.lineTo(Math.cos(a)*r1,Math.sin(a)*r1)
    c.strokeStyle=i%2?pal.light+'88':pal.edge+'58';c.lineWidth=1.8;c.stroke()
  }
  c.restore()
  shockTiles.set(pal,tile)
  return tile
}
export function shockwave(c,x,y,r,pal,alpha=1,flatten=.62,angle=0){
  if(!(r>1&&alpha>0))return
  const tile=shockTiles.get(pal)||bakeShock(pal)
  c.save()
  c.translate(x,y);c.scale(1,flatten);c.rotate(angle)
  c.globalAlpha*=sat(alpha)
  c.drawImage(tile,-r,-r,2*r,2*r)
  c.restore()
}

// Pre-baked sculpted dark cumulonimbus storm vortex cloud (512x320).
const cloudTiles=new Map()
function bakeCloud(pal){
  const tile=document.createElement('canvas')
  tile.width=512;tile.height=320
  const c=tile.getContext('2d')
  // Deep obsidian-indigo billows
  for(let i=0;i<46;i++){
    const t=i/45,ang=t*tau*2.3,rx=185*(.2+.8*noise(i*4.1)),ry=78*(.18+.82*noise(i*7.7))
    const px=256+Math.cos(ang)*rx,py=156+Math.sin(ang)*ry*.72
    const rad=42+noise(i*9.3)*54
    halo(c,px,py,rad,'#090518',.68,.78)
  }
  // Mid violet-slate cloud swells
  for(let i=0;i<36;i++){
    const rx=155*(noise(i*11.1)*2-1),ry=56*(noise(i*13.3)*2-1)
    const px=256+rx,py=144+ry-Math.abs(rx)*.08
    const rad=34+noise(i*5.9)*46
    halo(c,px,py,rad,i%3?pal.deep:'#36226b',.66,.68)
  }
  // Rimlit upper edge & glowing vortex eye core underneath
  for(let i=0;i<18;i++){
    const rx=128*(noise(i*17.2)*2-1),py=124+noise(i*3.1)*36
    halo(c,256+rx,py,34+noise(i)*22,i%2?pal.mid:blue.mid,.52,.36)
  }
  halo(c,256,184,118,pal.mid,.34,.72)
  halo(c,256,188,68,pal.edge,.3,.82)
  halo(c,256,188,30,'#f4fdff',.38,.9)
  // Internal swirling cloud lightning arcs
  c.save()
  c.globalCompositeOperation='lighter'
  for(let k=0;k<4;k++){
    const p=new Path2D()
    let sx=160+k*58,sy=160+noise(k*5)*28
    p.moveTo(sx,sy)
    for(let s=1;s<=5;s++){
      sx+=16+noise(k*13+s)*18;sy+=(noise(k*21+s)-.5)*28
      p.lineTo(sx,sy)
    }
    stroke(c,p,pal.edge+'90',3.6);stroke(c,p,'#ffffffcf',1.2)
  }
  c.restore()
  cloudTiles.set(pal,tile)
  return tile
}
export function thunderhead(c,x,y,w,h,pal=violet,alpha=1,flash=0){
  if(!(w>2&&h>2&&alpha>0))return
  const tile=cloudTiles.get(pal)||bakeCloud(pal)
  c.save()
  c.globalAlpha*=sat(alpha)
  c.drawImage(tile,x-w*.5,y-h*.5,w,h)
  if(flash>0){
    c.globalCompositeOperation='lighter'
    c.globalAlpha*=sat(flash*.75)
    halo(c,x,y+h*.1,w*.32,blue.edge,.38,1)
    halo(c,x,y+h*.1,w*.16,'#ffffff',.42,1)
  }
  c.restore()
}

// Pre-baked glowing Daoist spirit talisman slip (96x224).
const talismanTiles=new Map()
function bakeTalisman(pal){
  const tile=document.createElement('canvas')
  tile.width=96;tile.height=224
  const c=tile.getContext('2d')
  c.translate(48,112)
  halo(c,0,0,78,pal.mid,1.5,.48)
  // Dark ink rim + luminous parchment body
  c.fillStyle=inkOf(pal)+'d8'
  c.fillRect(-26,-84,52,168)
  const bg=c.createLinearGradient(0,-80,0,80)
  bg.addColorStop(0,pal===gold?'#ffd66be8':pal===jade?'#73ffebe8':'#d2b6ffe8')
  bg.addColorStop(.5,pal===gold?'#e39a2ce8':pal===jade?'#149e9be8':'#6e42e0e8')
  bg.addColorStop(1,pal.deep+'f0')
  c.fillStyle=bg;c.fillRect(-22,-80,44,160)
  // Gilded border frame
  c.strokeStyle='#fff4be';c.lineWidth=2.6;c.strokeRect(-18,-74,36,148)
  // Calligraphic Daoist sigil strokes
  c.strokeStyle=pal===gold?'#3b1206':'#06101e';c.lineWidth=3.6;c.lineCap='round';c.lineJoin='round'
  const sig=new Path2D('M -9 -56 L 9 -56 M 0 -64 L 0 58 M -12 -40 L 12 -40 L -10 -24 L 11 -20 M -9 -4 L 10 -4 M -11 12 C -2 4, 8 18, 0 28 C -10 38, 12 42, 0 52')
  c.stroke(sig)
  c.strokeStyle='#fffef0c8';c.lineWidth=1.3;c.stroke(sig)
  talismanTiles.set(pal,tile)
  return tile
}
export function talisman(c,x,y,h,angle,pal=gold,alpha=1){
  if(!(h>2&&alpha>0))return
  const tile=talismanTiles.get(pal)||bakeTalisman(pal)
  const w=h*96/224
  c.save()
  c.translate(x,y);c.rotate(angle)
  c.globalAlpha*=sat(alpha)
  c.drawImage(tile,-w*.5,-h*.5,w,h)
  c.restore()
}

// Etch ornate xianxia formation seals once with deep contrast halo, double-ring trigrams,
// metallic filigree, and radiant lotus/lightning inner mandala.
const engravings=new Map()
function engrave(pal){
  const storm=pal===violet||pal===blue
  const golden=pal===gold
  const tile=document.createElement('canvas')
  tile.width=tile.height=640
  const c=tile.getContext('2d')
  c.translate(320,320)
  c.lineJoin='round';c.lineCap='round'
  const radius=275,ink=inkOf(pal)
  // Deep obsidian contrast ring makes seals leap off bright granite arenas.
  const back=c.createRadialGradient(0,0,50,0,0,318)
  back.addColorStop(0,pal.deep+'44')
  back.addColorStop(.68,ink+'9e')
  back.addColorStop(.86,pal.mid+'99')
  back.addColorStop(.95,ink+'b8')
  back.addColorStop(1,ink+'00')
  c.beginPath();c.arc(0,0,318,0,tau);c.fillStyle=back;c.fill()
  const fill=c.createRadialGradient(0,0,0,0,0,radius)
  fill.addColorStop(0,pal.edge+'30')
  fill.addColorStop(.48,pal.deep+'60')
  fill.addColorStop(.84,pal.mid+'8f')
  fill.addColorStop(.96,pal.deep+'a8')
  fill.addColorStop(1,pal.edge+'99')
  c.beginPath();c.arc(0,0,radius,0,tau);c.fillStyle=fill;c.fill()
  const metal=storm?'#e8dcff':golden?'#fff2b0':'#ffdf8c'
  for(const r of [275,264,224,214,158,92,76]){
    c.beginPath();c.arc(0,0,r,0,tau)
    c.strokeStyle=r===264||r===92||r===158?metal:pal.edge
    c.lineWidth=r===275?4:r===264?2.2:1.65;c.stroke()
  }
  // Inner mandala lotus petals (sword/gold) or hexagram star (thunder)
  if(storm){
    for(const off of [0,pi/6]){
      c.beginPath()
      for(let i=0;i<6;i++){
        const a=off+i*tau/3
        if(i===0)c.moveTo(Math.cos(a)*156,Math.sin(a)*156)
        else c.lineTo(Math.cos(a)*156,Math.sin(a)*156)
      }
      c.closePath()
      c.strokeStyle=off?metal:pal.edge;c.lineWidth=2.4;c.stroke()
    }
  }else{
    for(let i=0;i<8;i++){
      c.save();c.rotate(i*tau/8)
      c.beginPath();c.moveTo(0,-76);c.quadraticCurveTo(34,-122,0,-158);c.quadraticCurveTo(-34,-122,0,-76)
      c.fillStyle=i%2?pal.mid+'55':metal+'32';c.fill()
      c.strokeStyle=metal;c.lineWidth=1.8;c.stroke()
      c.restore()
    }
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
      c.lineTo(-24,-204);c.lineTo(-68,-232);c.lineTo(-23,-225);c.lineTo(0,-309)
      c.lineTo(23,-225);c.lineTo(68,-232);c.lineTo(24,-204)
    }
    c.closePath()
    c.fillStyle=pal.deep+'cc';c.fill();c.strokeStyle=metal;c.lineWidth=2.8;c.stroke()
    c.beginPath();c.moveTo(0,-148);c.lineTo(-9,-215);c.lineTo(0,-272);c.lineTo(9,-215);c.closePath()
    c.fillStyle=pal.edge;c.fill()
    c.rotate(pi/n)
    for(const side of [-1,1]){
      c.scale(side,1)
      c.beginPath()
      c.moveTo(0,-206)
      c.bezierCurveTo(15,-143,108,-195,46,-103)
      c.bezierCurveTo(20,-70,7,-108,26,-111)
      c.bezierCurveTo(43,-114,35,-92,28,-100)
      c.strokeStyle=metal;c.lineWidth=2.4;c.stroke()
      c.scale(side,1)
    }
    c.restore()
  }
  for(let j=0;j<32;j++){
    c.rotate(tau/32)
    if(!storm&&j%8===0)continue
    if(j%4===0){
      for(let k=0;k<3;k++){
        const len=((j/4)&(1<<k))?24:9
        c.fillStyle=metal
        c.fillRect(-12,230+k*10,len,5.5)
        if(len<24)c.fillRect(2,230+k*10,len,5.5)
      }
    }else{
      c.beginPath();c.moveTo(0,229);c.lineTo(5.5,245);c.lineTo(0,257);c.lineTo(-5.5,245);c.closePath()
      c.strokeStyle=pal.light;c.lineWidth=1.5;c.stroke()
      c.fillStyle=metal;c.fillRect(19,235,2.2,14)
    }
  }
  // Radiant soft bloom pass over the seal core
  c.globalCompositeOperation='lighter'
  halo(c,0,0,108,pal.mid,1,.42)
  halo(c,0,0,46,pal.light,1,.58)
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
  for(const pal of [jade,gold,violet,blue]){
    if(!engravings.has(pal))engravings.set(pal,engrave(pal))
    if(!mist.has(pal))plume(pal)
    getSlash(pal)
    if(!craterTiles.has(pal))craterTiles.set(pal,bakeCrater(pal))
    if(!shockTiles.has(pal))shockTiles.set(pal,bakeShock(pal))
    if(!talismanTiles.has(pal))talismanTiles.set(pal,bakeTalisman(pal))
  }
  for(const pal of [violet,blue])if(!cloudTiles.has(pal))cloudTiles.set(pal,bakeCloud(pal))
  const scratch=document.createElement('canvas')
  scratch.width=scratch.height=1
  const q=scratch.getContext('2d')
  for(const col of ['#46ffdc','#bbfff5','#009f9a','#7435f9','#b391ff','#3059ff','#63cbff','#ffd66b','#f79026','#ff7426','#0b0c15','#031922','#241004','#0b0520','#090518','#36226b']){
    halo(q,0,0,1,col,1,0.01)
  }
}
