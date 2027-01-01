// The snout is the origin of the profile. 100 drawing units = one world metre.
// Bake the fine ink and enamel work once. Only the spine and corona move.
let art
function tile(w,h,x,y,paint) {
  const image=document.createElement('canvas')
  image.width=w
  image.height=h
  const c=image.getContext('2d',{willReadFrequently:true})
  c.translate(x,y)
  c.lineJoin=c.lineCap='round'
  const shape=(path,fill,stroke,width=1.8)=>{
    const p=new Path2D(path)
    if(stroke) {
      c.strokeStyle=stroke
      c.lineWidth=width
      c.stroke(p)
    }
    if(fill) {
      c.fillStyle=fill
      c.fill(p)
    }
  }
  const dye=(x,y,a,b,...colors)=>{
    const g=c.createLinearGradient(x,y,a,b)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    return g
  }
  paint(shape,dye,c)
  return image
}

const ink='#140d46',ice='#efffff',sea='#64f6ff'
function portrait(shape,dye) {
  const plume=dye(-190,-30,-92,0,'#99feff','#8a78ff','#5130ec','#282170')
  const snow=dye(0,-40,0,10,ice,'#bdfaff','#9d9dff','#5539d9')
  const violet=dye(-115,-40,-98,27,'#bddeff','#8064ff','#4a36ce','#20115e')
  const antler=dye(0,-95,0,-33,'#fffeda','#ffdc74','#e69639','#ffed92')
  const hornInk='#4c2360'
  const hair=dye(-180,0,-40,0,'#8390ff','#d1ffff',ice)

  // Far antler, ear and windswept mane.
  shape('M-76 -28 Q-80 -51 -104 -66 L-136 -97 L-115 -65 L-142 -74 Q-126 -60 -107 -57 L-82 -27Z',antler,hornInk,5)
  shape('M-77 -31 Q-102 -52 -112 -58 Q-140 -55 -151 -78 Q-148 -60 -133 -53 Q-161 -60 -183 -51 L-166 -47 Q-178 -37 -212 -46 Q-200 -26 -163 -25 L-183 -16 L-147 -17 L-102 0Z',plume,'#98cdff',4)
  shape('M-92 -37 Q-132 -51 -164 -40 Q-173 -35 -195 -41 Q-175 -29 -153 -34 L-168 -30 Q-121 -27 -92 -37Z','#bfddff')
  shape('M-83 -7 Q-115 -14 -143 3 Q-163 13 -188 5 Q-183 16 -162 21 Q-185 30 -213 19 Q-189 44 -151 36 L-171 53 Q-135 53 -118 38 Q-127 56 -144 66 Q-100 59 -78 28Z',plume,'#9bfeff',4)
  shape('M-94 7 Q-132 22 -138 33 L-126 29 Q-155 48 -162 49 Q-133 48 -109 32 L-114 40 Q-98 38 -94 7Z','#adbeff')
  shape('M-92 7 Q-150 30 -170 15 Q-141 15 -130 8 Q-161 15 -180 6 L-141 2Z','#4330b1')
  shape('M-204 26 Q-161 48 -120 12 M-169 -49 Q-123 -54 -106 -35',null,'#e0fdff',2)

  // Open jaw. Keep a broad triangular negative space between the fangs.
  shape('M-94 8 L-41 -7 L-11 1 L-54 12 Q-38 24 -15 23 L-23 37 L-72 35Z',ink,'#362291',5)
  shape('M-76 9 Q-42 4 -39 9 L-60 13 Q-42 29 -20 25 L-34 34 L-75 28Z','#8b37dc')
  shape('M-53 17 Q-31 27 -21 22 Q-31 34 -53 17Z','#f097ff')
  shape('M-55 27 L-47 19 L-48 30 L-35 23 L-35 32 L-23 26 Q-15 21 -13 13 L-12 27 L-24 38Z',ice,ink,3)
  shape('M-93 11 Q-74 21 -61 34 Q-38 35 -27 31 Q-15 25 -9 23 Q-10 39 -27 44 L-60 48 L-89 36Z',dye(0,27,0,49,ice,'#7dddfd','#3f32bf'),ink,5)
  shape('M-11 33 Q-26 46 -52 43 Q-81 41 -99 24 Q-97 41 -115 58 Q-86 56 -74 45 Q-81 61 -95 67 Q-63 62 -53 48 Q-60 60 -70 66 Q-28 61 -11 33Z',snow,'#a5efff',2)
  shape('M-86 31 Q-71 49 -52 43 L-74 55 L-69 47 L-97 52Z','#4233bb')
  shape('M-69 9 L-43 10 L-40 15 L-34 8 L-28 13 L-25 6 L-19 6 Q-14 19 -19 24 Q-8 20 -9 1 L-12 -6 L-56 -3Z',ice,ink,3)

  // Skull, ear and the raised cheekbone beneath the eye.
  shape('M-121 6 L-118 -26 L-80 -43 L-60 -36 L-44 -20 L-19 -13 Q-4 -24 -2 -9 L0 -1 L-9 5 L-34 3 Q-49 11 -63 8 L-88 27 L-115 31 L-106 18 L-136 17Z',violet,ink,5)
  shape('M-93 -24 Q-119 -52 -160 -33 Q-145 -32 -133 -17 L-151 -13 Q-111 -5 -93 -24Z',snow,ink,4)
  shape('M-100 -22 Q-126 -31 -141 -31 L-126 -21 L-138 -16 Q-118 -13 -100 -22Z','#321783')
  shape('M-56 -5 L-71 9 L-81 16 Q-102 24 -129 21 L-112 12 Q-122 10 -141 15 Q-130 0 -105 -4 L-116 4 L-80 -8Z','#2b1785')
  shape('M-55 -6 Q-78 19 -111 13 L-96 7 L-132 9 Q-118 -4 -107 -3 L-113 3 Q-85 0 -73 -14Z',snow)
  shape('M-60 -6 Q-76 9 -99 11 L-86 6 L-110 6 Q-85 1 -82 -8Z','#7889ed')
  shape('M-110 21 Q-98 24 -86 15 L-101 27 L-92 26 Q-101 35 -126 37Z','#9581ff')
  shape('M-73 12 L-89 28 L-71 19 L-66 8Z',sea)

  // Ridged nose and swept golden brow. The eye stays legible at 44px/m.
  shape('M-79 -36 L-60 -32 L-42 -20 L-20 -15 Q-7 -25 -3 -10 L-3 -4 Q-18 -3 -33 0 L-60 -1 L-55 -9Z',snow)
  shape('M-52 -17 Q-31 -9 -21 -12 L-30 -6 L-43 -5Z','#5e57cf')
  shape('M-43 -2 L-29 -4 L-22 -8 L-27 -2 L-5 -5 Q-8 4 -24 1 L-35 1 Q-49 8 -58 5Z','#d3f8ff')
  shape('M-21 -12 Q-9 -21 -7 -10 L-16 -8Z',ink)
  shape('M-20 -15 Q-11 -23 -5 -15 M-48 -21 L-27 -16',null,ice,3)
  shape('M-97 -31 Q-60 -33 -50 -8 Q-63 3 -77 -2 L-94 -14 L-84 -13Z',ink)
  shape('M-91 -21 Q-70 -21 -53 -9 Q-67 -1 -74 -6Z','#ffad35')
  shape('M-80 -17 L-55 -9 Q-65 -2 -74 -8Z','#fffec2')
  shape('M-66 -13 L-66 -6 L-63 -11Z',ink)
  shape('M-46 -14 Q-69 -22 -89 -23 L-118 -40 L-97 -37 L-104 -55 Q-66 -50 -46 -14Z',antler,ink,4)
  shape('M-100 -51 Q-73 -42 -53 -20 L-81 -32 L-100 -29 L-115 -38 L-91 -35Z',ice)
  shape('M-78 -49 Q-56 -42 -49 -25 L-45 -15 Q-56 -24 -78 -49Z','#c9eaff')

  // The near antler forks backwards above the mane.
  shape('M-92 -30 Q-111 -41 -125 -58 Q-165 -66 -191 -94 Q-172 -82 -159 -81 L-166 -103 L-149 -78 L-125 -70 L-142 -109 Q-128 -87 -116 -81 L-113 -101 L-108 -73 L-101 -57 L-86 -42Z',antler,hornInk,4)
  shape('M-185 -90 L-153 -79 L-161 -94 L-149 -78 L-123 -69 L-138 -98 L-116 -70 L-105 -64 L-91 -39 L-122 -61Z','#fff6c1')
  shape('M-141 -108 L-117 -73 L-110 -63 M-181 -86 L-130 -65',null,ice,2)
  shape('M-105 -36 L-101 -48 L-94 -46 L-87 -33 L-90 -25Z','#5df8ff',ink,3)

  // A pair of silk-like barbels curls away from the muzzle.
  shape('M-12 -12 C-14 -52 -42 -72 -64 -67 S-97 -59 -107 -87 Q-100 -58 -67 -62 C-32 -69 -19 -37 -16 -12Z',hair,'#5365df',1.5)
  shape('M-19 1 C-48 16 -60 68 -112 72 S-171 43 -201 70 Q-176 49 -146 68 C-80 108 -46 26 -18 6Z',hair,'#5336c8',2)
  shape('M-18 2 C-48 16 -60 68 -112 72 S-171 43 -201 70',null,'#fff8cf',2)
}

function scales(shape,dye) {
  const crest=dye(0,-87,0,-42,'#ecfeff','#61d8ff','#6133ed','#3622a6')
  shape('M13 -36 Q6 -64 -37 -88 Q-23 -73 -19 -58 L-34 -64 Q-27 -47 -16 -39Z',crest,'#abdaff',3)
  shape('M6 -45 Q-7 -66 -29 -80 L-5 -49 L-18 -53Z','#bbf6ff')
  shape('M10 -4 L-8 -18 L-21 -14 Q-16 -9 -9 0 Q-8 8 2 11Z','#231362')
  for (const [x,y,col] of [[9,-31,'#b7f6ff'],[-6,-14,'#ac98ff'],[10,4,'#a374fc'],[-4,19,'#876dff']]) {
    shape('M'+x+' '+y+' q-12 -14 -22 -9 l-13 6 q3 11 21 14Z',dye(0,y-11,0,y+10,col,'#4226a4','#231263'))
    shape('M'+x+' '+y+' q-11 2 -17 -3 l-12 -2',null,col,2)
  }
  shape('M-25 24 Q-9 34 -10 46 L11 46 Q11 35 -2 25Z',dye(0,23,0,46,'#b2ecff','#6e7be9','#4130b8'),ink,2)
  shape('M-2 27 Q9 34 11 46',null,'#f3eaff',3)
}

function artwork() {
  return {
    head:tile(224,208,218,116,portrait),
    scales:tile(60,144,40,94,scales),
    glint:new Path2D('M-1 0 L-.18 -.18 L0 -.9 L.18 -.18 L1 0 L.18 .18 L0 .9 L-.18 .18Z'),
    eye:new Path2D('M-1.7 -4 L0 -2 L1 2 L0 1Z'),
    halo:tile(96,96,48,48,(_,__,c)=>{
      const g=c.createRadialGradient(0,0,0,0,0,48)
      g.addColorStop(0,'#d296ff')
      g.addColorStop(.34,'#8753ffc2')
      g.addColorStop(.64,'#6428e64c')
      g.addColorStop(1,'#6335ff00')
      c.fillStyle=g
      c.fillRect(-48,-48,96,96)
    })
  }
}

// Interpolate the projected path, preserving both endpoints and each bend.
function spine(points,u) {
  const path=[]
  let length=0
  for(let i=1;i<points.length;i++) {
    const a=points[i-2]||points[0], b=points[i-1], d=points[i], e=points[i+1]||d
    const distance=Math.hypot(d.x-b.x,d.y-b.y)
    if(!distance)continue
    const count=Math.max(4,Math.ceil(10*distance/u))
    for(let k=path.length?1:0;k<=count;k++) {
      const t=k/count, s=1-t
      const at=key=>b[key]+t*t*(3-2*t)*(d[key]-b[key])
        +.5*t*s*(s*(d[key]-a[key])-t*(e[key]-b[key]))
      const x=at('x'),y=at('y'),p=path.at(-1)
      if(p)length+=Math.hypot(x-p.x,y-p.y)
      path.push({x,y,length})
    }
  }
  return path
}

function skin(c,body,side) {
  function ribbon(top,bottom,fill) {
    const p=new Path2D()
    for(const q of body)p.lineTo(q.x+top*q.nx,q.y+top*q.ny)
    for(let j=body.length-1;j>=0;j--) {
      const q=body[j]
      p.lineTo(q.x+bottom*q.nx,q.y+bottom*q.ny)
    }
    c.fillStyle=fill
    c.fill(p)
  }
  ribbon(-1.12,1.13,ink)
  ribbon(-1.06,.95,'#372391')
  ribbon(-.95,-.21,'#6c39da')
  ribbon(-.86,-.54,'#ae95ff')
  ribbon(.5,.95,'#7994e8')
  let next=.15*body.at(-1).length
  for(const q of body) {
    if(q.length<next)continue
    c.save()
    c.translate(q.x,q.y)
    c.rotate(q.angle)
    c.scale(q.r/50,side*q.r/50)
    c.drawImage(art.scales,-40,-94,60,144)
    c.restore()
    next=q.length+.52*q.r
  }
  ribbon(-1.05,-.83,'#9784ff')
  ribbon(-1.02,-.94,ice)
  ribbon(-.93,-.87,sea)
  ribbon(.37,.64,'#28176b')
  ribbon(.46,.55,'#edd7ff')
  ribbon(.91,1.06,'#62acf8')
  ribbon(1.01,1.08,'#c8ffff')
}

// Two strands wrap around the spine. Branches flicker in world time without
// sampling combat randomness. A finer, separate trail leaves the tail in wisps.
function discharge(c,body,time,size,facing) {
  const main=new Path2D(),fork=new Path2D(),trail=new Path2D()
  const tick=Math.floor(time*16)
  const length=body.at(-1).length
  const jitter=i=>Math.sin(i*16.73+tick*5.3)*739.1%1
  for(const side of [-1,1]) {
    const phase=side*1.1+time*6
    for(let j=0;j<body.length;j++) {
      const q=body[j],t=q.length/length
      if(t<.31) {
        const d=side*facing*size*(.145+.09*Math.sin(phase+t*21))*(1-t*3)
        const x=q.x+side*q.nx-d*Math.sin(q.angle)
        const y=q.y+side*q.ny+d*Math.cos(q.angle)
        if(j<(side>0?3:1))trail.moveTo(x,y)
        else trail.lineTo(x,y)
      }
      const offset=side*(1.05+.86*Math.sin(phase+t*9)+.37*jitter(j+side))
      const along=.24*jitter(j*7)
      const x=q.x+offset*q.nx+along*q.ny,y=q.y+offset*q.ny-along*q.nx
      if(t<.17) {
        main.moveTo(x,y)
        continue
      }
      if(jitter(j*23+side)<-.52)continue
      main.lineTo(x,y)
      if((j+side*tick+17)%16!==0||t<.26)continue
      fork.moveTo(x,y)
      const a=q.angle+facing*side*(1.96+.6*jitter(j*2))
      const len=q.r*(1.53+Math.abs(jitter(j+5)))
      for(let k=1;k<=6;k++) {
        const d=len*(k+jitter(j+k)*.43)/6,off=len*jitter(2*j+k)*.135
        const px=x+d*Math.cos(a)-off*Math.sin(a),py=y+d*Math.sin(a)+off*Math.cos(a)
        fork.lineTo(px,py)
        if(k===3) {
          fork.lineTo(px-q.ny*.48,py+q.nx*.48)
          fork.lineTo(px-q.ny*.61+q.nx*side*.45,py+q.nx*.61+q.ny*side*.45)
          fork.moveTo(px,py)
        }
      }
      glint(c,x,y,.12*size)
    }
  }
  for(const [width,color] of [[.2,'#602bf740'],[.094,'#7954ed95'],[.05,'#afcdff'],[.026,ice]]) {
    c.strokeStyle=color
    c.lineWidth=width*size
    c.stroke(main)
    c.lineWidth=width*size*.55
    c.stroke(fork)
    c.lineWidth=width*size*.35
    c.stroke(trail)
  }
}

function glint(c,x,y,r) {
  c.save()
  c.globalCompositeOperation='lighter'
  c.translate(x,y)
  c.scale(r,r)
  c.drawImage(art.halo,-3,-3,6,6)
  c.fillStyle=ice
  c.fill(art.glint)
  c.restore()
}

// Draw directly in flight. During the fade, composite onto one fixed-size
// surface so the overlapping scales and light strokes disappear together.
let layer
export function drawDragon(c,points,u,time,alpha=1,facing) {
  if(alpha<=0||u<=0)return
  art??=artwork()
  const path=spine(points,u), tip=path.at(-1)
  if(!tip)return
  const dx=tip.x-path[0].x, dy=tip.y-path[0].y
  const size=Math.min(u,tip.length/2.05,Math.hypot(dx,dy)/1.85)
  if(size<1)return
  // A cast keeps its facing even as the nose crosses the tail's x position.
  const side=facing??(dx<-.1*tip.length?-1:1)
  const body=path.filter(p=>p.length<=tip.length-.97*size)
  if(alpha===1&&c.globalAlpha===1)return paintDragon(c,body,tip,size,side,time)
  if(!layer) {
    const image=document.createElement('canvas')
    image.width=image.height=640
    layer=image.getContext('2d',{willReadFrequently:true})
  }
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y)
  const margin=2.38*size
  const x=Math.floor(Math.min(...xs)-margin),y=Math.floor(Math.min(...ys)-margin)
  const w=Math.ceil(Math.max(...xs)+margin-x),h=Math.ceil(Math.max(...ys)+margin-y)
  const scale=Math.min(1,layer.canvas.width/Math.max(w,h))
  layer.resetTransform()
  layer.clearRect(0,0,Math.ceil(w*scale)+1,Math.ceil(h*scale)+1)
  layer.setTransform(scale,0,0,scale,-x*scale,-y*scale)
  paintDragon(layer,body,tip,size,side,time)
  c.save()
  c.globalAlpha*=alpha
  c.drawImage(layer.canvas,0,0,w*scale,h*scale,x,y,w,h)
  c.restore()
}

function paintDragon(c,body,tip,size,side,time) {
  const neck=body.at(-1)
  c.save()
  c.imageSmoothingQuality='medium'
  c.lineCap=c.lineJoin='round'
  let next=0
  for(let j=0;j<body.length;j++) {
    const q=body[j],a=body[j-1]||q,b=body[j+1]||tip
    q.angle=Math.atan2(b.y-a.y,b.x-a.x)
    q.r=size*(.008+.395*Math.sin(q.length/neck.length*Math.PI/2)**1.17)
    q.nx=-side*q.r*Math.sin(q.angle)
    q.ny=side*q.r*Math.cos(q.angle)
    if(q.length<next||q.r<.04*size)continue
    const r=q.r*3.7
    c.drawImage(art.halo,q.x-r,q.y-r,2*r,2*r)
    next=q.length+r*.39
  }
  skin(c,body,side)
  discharge(c,body,time,size,side)
  c.translate(tip.x,tip.y)
  c.scale(side*size/100,size/100)
  c.rotate(Math.atan2(tip.y-neck.y,side*(tip.x-neck.x)))
  c.drawImage(art.halo,-206,-130,240,240)
  c.drawImage(art.head,-218,-116,224,208)
  const pulse=10+4*Math.sin(time*13)
  glint(c,-98,-42,5+6*Math.sin(time*8)**2)
  c.translate(-68,-10)
  c.globalCompositeOperation='lighter'
  c.globalAlpha=.65
  c.drawImage(art.halo,-pulse*2,-pulse,4*pulse,2*pulse)
  c.fillStyle=ice
  c.scale(pulse,1)
  c.fill(art.eye)
  c.restore()
}
