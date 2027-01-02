import {project,TY} from './scenery.mjs'
import {tau,pi,sat,out,jade,gold,inkJade,inkGold,noise,halo,flare,stroke,ribbon,glintTrail,shards,seal,crescent,billow,inkSlash,crater,shockwave,talisman} from './spell-light.mjs'

// Razor-sleek aristocratic immortal flying sword baked at two colour temperatures.
// Keeps exact 552x168 canvas dimensions and (547, 84) tip anchor.
const blades=new Map()
function forge(pal){
  const tile=document.createElement('canvas')
  tile.width=552;tile.height=168
  const c=tile.getContext('2d')
  c.translate(155,84)
  c.lineJoin='round';c.lineCap='round'
  const ink=pal===gold?inkGold:inkJade
  const paint=(path,color,inkCol,width=2)=>{
    const p=new Path2D(path)
    if(inkCol){c.strokeStyle=inkCol;c.lineWidth=width;c.stroke(p)}
    if(color){c.fillStyle=color;c.fill(p)}
  }
  // Subtle luminous aura behind the blade spine
  halo(c,185,0,150,pal.mid,.16,.38)
  // Flowing silk tassel trailing from pommel
  const tassel=new Path2D('M -112 2 Q -132 10 -148 3 Q -135 16 -152 18 Q -129 19 -110 8 Z')
  paint(tassel,pal===gold?'#e64c26':'#2fd9ba',ink,3)
  paint('M -112 2 Q -132 10 -148 3',null,pal.light,1.4)
  // Sleek wrapped silk hilt
  paint('M -18 -5 L -88 -5 L -98 0 L -88 5 L -18 5 Z','#0c242e','#f5ca72',3.5)
  for(let x=-78;x<-24;x+=11)paint('M '+x+' -5 l 5 0 l -6 10 l -5 0 Z',pal===gold?'#f5b042':'#d4a147')
  // Ornate diamond pommel jewel
  paint('M -114 0 l 17 -10 l 14 10 l -14 10 Z',pal.mid,'#fff0a8',2.8)
  paint('M -104 0 l 8 -5 l 6 5 l -6 5 Z','#ffffff')
  // Slender elongated diamond-faceted immortal blade
  const face=c.createLinearGradient(0,-16,0,16)
  for(const [t,col] of [[0,pal.light],[.16,'#ffffff'],[.38,pal.edge],[.49,pal.mid],[.50,'#ffffff'],[.62,pal.light],[.78,pal.deep],[1,pal.mid]])face.addColorStop(t,col)
  paint('M -4 0 L 14 -16 Q 210 -13 326 -9 L 392 0 L 326 9 Q 210 13 14 16 Z',face,ink,5)
  paint('M -4 0 L 14 -16 Q 210 -13 326 -9 L 392 0 L 326 9 Q 210 13 14 16 Z',face,pal.light,1.8)
  // Recessed glowing fuller & inscribed spirit runes along centerline
  paint('M 8 0 L 38 -8 L 116 0 L 38 8 Z',pal.deep,'#ffd886',2.2)
  paint('M 42 0 L 130 -2.6 L 372 0 L 130 2.6 Z','#fffef4')
  c.strokeStyle=pal===gold?'#ff9824':'#63fff0';c.lineWidth=1.5
  for(let rx=72;rx<280;rx+=32){
    c.beginPath();c.moveTo(rx,-2);c.lineTo(rx+8,0);c.lineTo(rx,2);c.stroke()
  }
  // Delicate swept cloud-scroll gilded guard (云纹护手)
  for(const sign of [-1,1]){
    c.save();c.scale(1,sign)
    paint('M -22 2 Q -24 -22 -4 -36 L 6 -27 Q 22 -44 46 -58 Q 42 -36 22 -22 L 50 -24 Q 20 -10 6 -2 Z','#8a5d29',ink,4.5)
    paint('M -20 -4 Q -20 -20 -4 -34 L 5 -26 Q 21 -43 44 -56 Q 38 -36 16 -22 L 42 -22 Q 16 -10 -2 -3 Z','#ffcb6b','#fff7c7',2.2)
    paint('M 6 -22 L 32 -44 L 22 -26 L -4 -10 Z','#fffbe0')
    paint('M -8 -14 Q -36 -42 -56 -38 Q -35 -44 -6 -29 L 8 -14 Z',pal.edge)
    c.restore()
  }
  // Guard core jade/gold gemstone
  paint('M -26 0 L 2 -20 L 32 0 L 2 20 Z',pal.deep,'#ffda82',3)
  paint('M -14 0 L 2 -12 L 18 0 L 2 12 Z',pal.edge,'#fffce0',2)
  paint('M -7 0 L 2 -7 L 11 0 L 2 7 Z','#ffffff')
  return tile
}

export function blade(c,x,y,len,dir,pal=jade){
  if(len<=1)return
  if(!blades.has(pal))blades.set(pal,forge(pal))
  c.save()
  c.translate(x,y);c.rotate(dir)
  c.drawImage(blades.get(pal),-len*547/392,-len*84/392,len*552/392,len*168/392)
  c.restore()
}

export function warmBladeArt(){
  if(typeof document==='undefined')return
  for(const pal of [jade,gold])if(!blades.has(pal))blades.set(pal,forge(pal))
}

function flying(c,x,y,angle,len,tail,pal,shine){
  c.save()
  c.translate(x,y);c.rotate(angle)
  const l=len+tail,ink=pal===gold?inkGold:inkJade
  // Dark ink speed cone for razor contrast against daylight stone
  const cone=c.createLinearGradient(-l*1.08,0,0,0)
  cone.addColorStop(0,ink+'00');cone.addColorStop(.52,ink+'88');cone.addColorStop(.9,pal.deep+'b0');cone.addColorStop(1,pal.mid+'80')
  c.fillStyle=cone
  c.beginPath();c.moveTo(-l*1.08,-len*.05)
  c.quadraticCurveTo(-len*.7,-len*.31,0,0)
  c.quadraticCurveTo(-len*.7,len*.31,-l*1.08,len*.05)
  c.fill()
  // Vivid plasma qi wake
  const g=c.createLinearGradient(-l,0,0,0)
  g.addColorStop(0,pal.mid+'00');g.addColorStop(.45,pal.mid+'b8');g.addColorStop(.84,pal.edge+'f0');g.addColorStop(1,'#ffffff')
  c.fillStyle=g
  c.beginPath();c.moveTo(-l,-len*.03)
  c.quadraticCurveTo(-len*.72,-len*.22,0,0)
  c.quadraticCurveTo(-len*.7,len*.22,-l,len*.03)
  c.fill()
  c.save()
  c.globalCompositeOperation='lighter'
  halo(c,-len*.56,0,len*.9,pal.mid,.23,.82)
  halo(c,-l*.48,0,l*.54,pal.edge,.042,.92)
  c.restore()
  blade(c,0,0,len,0,pal)
  if(shine)flare(c,-len*.96,0,len*.48,pal,-.45,.88)
  c.restore()
}

// Calligraphic ink-and-jade / molten-gold melee sweeps.
// Step 1, Step 2, Step 3 finisher, s2 360deg whirlwind, and s5 inward pull all read distinctly.
function slash(c,u,f,x,y,t){
  const circle=f.id==='s2',pull=f.id==='s5',finisher=f.step===3
  const a=circle?f.dir:Math.atan2(f.ty-f.y,f.tx-f.x)
  const sense=f.step===2||pull?-1:1
  const pal=finisher?gold:jade,r=f.radius*u
  const progress=out(t*1.64)
  const half=circle?pi:f.halfAngle
  const end=a+sense*(-half+2*half*(.4+.6*progress))
  const reach=r*(pull?1-.58*out(t):.82+.18*progress)
  const y0=y-u*(circle?.64:pull?.54:.78)
  c.save()
  c.globalAlpha*=sat(1.62-t*1.65)
  if(circle){
    // Double counter-rotating Taiji ink-jade & molten-gold whirlwind
    shockwave(c,x,y,r*(.35+.82*out(t*1.3)),jade,sat((1-t)*1.4)*.85,TY,t*2)
    billow(c,x,y,r*1.26,t,jade,3,18)
    inkSlash(c,x,y0,reach*1.04,end-pi*.35,1,jade,sat((1-t)*1.55),TY,1)
    inkSlash(c,x,y0-.18*u,reach*.88,-end+pi*.65,1,gold,sat((1-t)*1.45)*.92,TY,-1)
    crescent(c,x,y0+.26*u,reach*.95,end+.25,pi*1.25,.12*u,gold,TY,-.4*reach)
    flare(c,x+Math.cos(end)*reach,y0+Math.sin(end)*reach*TY,u*(1.12-.7*t),gold,end-.3,.48)
  }else if(finisher){
    // Massive molten-gold & obsidian-ink vertical cleave shattering the ground
    const ux=Math.cos(a),uy=Math.sin(a)*TY
    const gx=x+ux*r*.88,gy=y+uy*r*.88
    crater(c,gx,gy,u*1.75,gold,sat((1-t)*1.8)*.95,a,TY)
    shockwave(c,gx,gy,u*(.55+1.95*out(t*1.4)),gold,sat((1-t)*1.6)*.92,TY,a)
    billow(c,gx,gy,u*1.45,t,gold,17,10)
    const points=[]
    for(let i=0;i<=26;i++){
      const p=i/26,v=r*(.36+.7*Math.sin(p*pi*.73))
      points.push({x:x+ux*v-Math.sin(a)*(p-.48)*r*.44,y:y+uy*v-(1-p)*r*1.32,w:Math.sin(p*pi)**.52*(.45+.9*p)})
    }
    // Ink-backed vertical cleaving crest
    glintTrail(c,points,.26*u,gold)
    inkSlash(c,x,y0,r*.98,a,1,gold,sat((1-t)*1.6)*.88,TY,1)
    crescent(c,x,y0,r*.92,a+half,-half*2,.11*u,jade)
    flare(c,gx,gy-.45*u,u*(1.35-t*.95),gold,-.73,.65)
  }else if(pull){
    // Twin inward-hooking crescent waves pulling targets toward the caster
    shockwave(c,x+Math.cos(a)*r*.52,y+Math.sin(a)*r*.52*TY,r*(1.05-.6*out(t)),jade,sat((1-t)*1.5)*.65,TY,a)
    for(const side of [-1,1]){
      inkSlash(c,x,y0-u*.15*side,reach*(1.04-.06*side),a+side*half*(.5-.6*t),1,side===1?gold:jade,sat((1-t)*1.5)*.92,TY,side)
      const back=[]
      for(let i=0;i<=20;i++){
        const p=i/20,b=a+half*(1-p)*side
        const v=r*(.98-p*(.5+.25*t))
        back.push({x:x+Math.cos(b)*v,y:y0+Math.sin(b)*v*TY-u*.45*Math.sin(pi*p)})
      }
      glintTrail(c,back,u*.115,side===1?gold:jade)
      const p=back.at(-1)
      flare(c,p.x,p.y,u*.52,gold,a)
    }
  }else{
    // Basic slash step 1 (horizontal right-hand) vs step 2 (opposing reverse diagonal)
    const tilt=sense===1?0:-.34
    const flat=sense===1?TY:TY*1.12
    inkSlash(c,x,y0+(sense===1?0:-.16*u),reach*1.04,end-.45*sense,1,pal,sat((1-t)*1.65),flat,sense)
    const points=[]
    const start=a-sense*half+sense*half*.66*t*t
    for(let i=0;i<=32;i++){
      const p=i/32,b=start+(end-start)*p
      const d=reach*(.74+.26*p)
      const lift=y0+(p-.52)*1.05*sense*u+tilt*Math.sin(b)*u
      points.push({x:x+Math.cos(b)*d,y:lift+Math.sin(b)*d*TY,w:Math.sin(p*pi)**.6*(.4+p*.85)})
    }
    glintTrail(c,points,.15*u,sense===1?jade:gold)
    const tip=points[28]
    flare(c,tip.x,tip.y,u*(1.12-.72*t),pal,end-.4,.42)
  }
  const count=circle?40:pull?26:finisher?28:16
  c.fillStyle='#ffe89c'
  for(let i=0;i<count;i++){
    const b=a+half*(noise(i+11)*2-1),d=reach*(.85+.42*noise(i+9)*t)
    const px=x+Math.cos(b)*d,py=y0+Math.sin(b)*d*TY-u*t*noise(i+4)
    c.beginPath()
    c.ellipse(px,py,u*(.03+.088*noise(i+36)),1.2,b+pi*.48,0,tau)
    c.fill()
  }
  c.restore()
}

// Showstopper ultimate s11 万剑朝宗:
// Ink-jade shadow wash sector, sweeping calligraphic outer crescents, 3 dense 3D sword volleys,
// shattering impact craters + shockwaves, and a colossal Imperial Gold Great-Sword down the spine.
function barrage(c,u,f,x,y,t){
  const dir=Math.atan2(f.ty-f.y,f.tx-f.x),range=f.radius*u,half=f.halfAngle
  c.save()
  c.translate(x,y-.72*u)
  c.globalAlpha*=sat(1.48-1.52*t)
  const radius=range*out(t*1.92)
  // Dramatic deep ink-jade shadow corridor under the sector so golden swords pop vibrantly.
  halo(c,.48*radius*Math.cos(dir),.48*radius*Math.sin(dir)*TY,radius*.76,inkJade,TY,.58)
  halo(c,.5*radius*Math.cos(dir),.5*radius*Math.sin(dir)*TY,radius*.64,jade.deep,TY,.68)
  // Calligraphic outer sweep arcs framing the fan
  inkSlash(c,0,.18*u,radius*.86,dir-.12,.88,jade,sat((1-t)*1.38)*.86,TY,1)
  inkSlash(c,0,.1*u,radius*.68,dir+.1,.82,gold,sat((1-t)*1.42)*.68,TY,-1)
  // Impact row: glowing shattered craters, shockwaves, vapor plumes & golden sparks
  for(let i=-4;i<=4;i++){
    const a=dir+half*i*.224
    const t0=sat((t-.3-.15*noise(i+48))*1.87)
    if(!t0)continue
    const d=range*(.83+.098*noise(9+i))
    const px=Math.cos(a)*d,py=Math.sin(a)*d*TY
    if(i%2===0)crater(c,px,py+u*.62,u*(.95+.25*noise(i+5)),i===0?gold:jade,sat((1-t0)*1.6)*.88,a,TY)
    shockwave(c,px,py+u*.58,u*(.45+1.15*out(t0*1.4)),i%2?gold:jade,sat((1-t0)*1.5)*.78,TY,a)
    billow(c,px,py+u*.57,u*1.42,t0,jade,i,7)
    shards(c,px,py,u*1.48,t0,i%2?gold:jade,13,53+i,a,2.74,.22)
  }
  for(const side of [-1,1]){
    const a=dir+side*half
    const q=[]
    for(let i=0;i<=24;i++){
      const p=i/24,b=a-side*.12*Math.sin(pi*p)
      q.push({x:Math.cos(b)*p*radius,y:Math.sin(b)*p*radius*TY-u*Math.sin(pi*p)*.42})
    }
    glintTrail(c,q,u*.095,side===1?gold:jade)
  }
  crescent(c,0,0,radius,dir-half,half*2,u*.068,jade)
  crescent(c,0,0,radius*.94,dir-half*.98,half*1.96,u*.028,gold)
  const blades=[]
  for(let row=0;row<3;row++){
    const n=[12,10,8][row]
    for(let j=0;j<n;j++){
      const seed=j+row*47
      const lane=(j-(n-1)*.5)/((n-1)*.5)
      const a=dir+lane*half*(.95-.055*row)+.035*(noise(seed)-.5)
      const k=sat((t-.112*row-noise(8+seed)*.055)*1.91)
      if(k<=0||k>=1)continue
      const depth=1-(1-k)**1.7
      const d=range*(.2+depth*(.79-.025*row-.046*noise(seed+3)))
      const dx=Math.cos(a),dy=Math.sin(a)*TY
      const lift=(1-depth)*u*(1.25+row*.55-.76*lane*lane)
      const px=dx*d,py=dy*d-lift
      const len=u*(.95+.24*noise(seed+19)+.075*row)
      blades.push({px,py,len,a:Math.atan2(dy+.12,dx),k,pal:j%3===row%3?gold:jade})
    }
  }
  blades.sort((a,b)=>a.py-b.py)
  for(const b of blades){
    c.save()
    c.globalAlpha*=sat(b.k*9+.15)*sat((1-b.k)*2.5)
    flying(c,b.px,b.py,b.a,b.len,u*(1.25+b.k),b.pal,false)
    c.restore()
  }
  // Colossal Imperial Gold Great-Sword tearing down the center spine with twin Mach rings
  const k=out((t-.045)*1.9),d=range*(.27+.73*k)
  const dx=Math.cos(dir),dy=Math.sin(dir)*TY
  const gx=dx*d,gy=dy*d-u*(1-k)*.82
  for(const frac of [.38,.72]){
    const mx=dx*d*frac,my=dy*d*frac-u*(1-k)*.55
    shockwave(c,mx,my,u*(.55+.45*frac),gold,sat((1-t)*1.6)*.76,.32,Math.atan2(dy,dx)+pi/2)
  }
  flying(c,gx,gy,Math.atan2(dy+.08,dx),u*(2.25+.45*k),u*3.3,gold,true)
  flare(c,gx,gy,u*1.22,gold,-.45,.58)
  shards(c,dx*.92*u,dy*.92*u,range*.9,t,gold,30,917,dir,half*1.84,.12)
  c.restore()
}

function pierce(c,u,f,x,y,q,t){
  const recall=f.id==='s1',cross=f.id==='s9',breaker=f.id==='s7',waveSkill=f.id==='s0'
  const pal=breaker||cross?gold:jade
  const dx=q.x-x,dy=q.y-y,length=Math.hypot(dx,dy)
  if(length<1)return
  const a=Math.atan2(dy,dx),v=out(t*(recall?1.36:1.82))
  c.save()
  c.translate(x,y-u*(cross?.21:.78));c.rotate(a)
  c.globalAlpha*=sat(1.5-1.55*t)
  const width=(cross?.095:recall?.11:breaker?.19:waveSkill?.24:.21)*u
  const at=length*(.18+.82*v)
  if(breaker){
    // Explosive molten-gold mountain-splitter with Mach shock-cones & shattered crater
    const beam=[]
    for(let i=0;i<=24;i++){
      const k=i/24
      beam.push({x:k*length,y:0,w:Math.sin(pi*k)**.38*(.72+.28*Math.sin(k*5+t*6))})
    }
    glintTrail(c,beam,width,gold)
    for(const frac of [.3,.66]){
      shockwave(c,length*frac,0,u*(.75+.45*t),gold,sat((1-t)*1.6)*.88,.34,pi/2)
    }
    crater(c,length,u*.65,u*2.1,gold,sat((1-t)*1.6),0,TY)
    shockwave(c,length,u*.45,u*(.6+2.2*out(t*1.3)),gold,sat((1-t)*1.5)*.92,TY,0)
    billow(c,length,0,u*1.85,t,gold,7,12)
    flare(c,length,0,u*1.65,gold,-.7,.85)
    shards(c,length,0,2.1*u,t,gold,28,51,.07,3.8)
  }else if(waveSkill){
    // Massive curving flying crescent-moon sword wave carving an ink-jade wind corridor
    const beam=[],wave1=[],wave2=[]
    for(let i=0;i<=24;i++){
      const k=i/24,r=k*at
      beam.push({x:r,y:0,w:Math.sin(pi*k)**.46*(.7+.3*Math.sin(k*6-t*6))})
      wave1.push({x:r,y:Math.sin(10*k-t*7)*Math.sin(pi*k)*width*1.45})
      wave2.push({x:r,y:-Math.sin(10*k-t*7)*Math.sin(pi*k)*width*1.2})
    }
    glintTrail(c,beam,width*.95,jade)
    ribbon(c,wave1,width*.16,'#fff8b8')
    ribbon(c,wave2,width*.11,jade.light)
    // Ground dust wake trailing behind the flying crescent
    billow(c,at*.55,u*.65,u*1.35,t,jade,23,6)
    shockwave(c,at*.65,0,u*(.62+.25*t),jade,sat((1-t)*1.4)*.7,.3,pi/2)
    // Massive soaring crescent-moon wave head
    inkSlash(c,at-u*.5,0,u*1.45,-.12,.92,jade,sat((1-t)*1.7),1,1)
    inkSlash(c,at-u*.3,0,u*1.12,.08,.85,gold,sat((1-t)*1.55)*.82,1,-1)
    flare(c,at+u*.45,0,u*1.08,gold,-.3,.55)
    shards(c,at*.35,0,length*.7,t,gold,16,103,0,.95,.03)
  }else if(recall){
    // Sleek returning immortal sword streaking through Mach shock-cones
    const beam=[]
    for(let i=0;i<=20;i++){
      const k=i/20
      beam.push({x:k*length,y:0,w:Math.sin(pi*k)**.48})
    }
    glintTrail(c,beam,width,jade)
    for(const frac of [.25,.58,.86]){
      shockwave(c,at*frac,0,u*(.5+.22*t),frac===.58?gold:jade,sat((1-t)*1.5)*.75,.32,pi/2)
    }
    const len=Math.min(length*.72,u*1.55)
    flying(c,at,0,0,len,u*1.45,jade,true)
    flare(c,at,0,u*.98,gold,-.35)
    shards(c,length*.3,0,length*.65,t,gold,12,103,0,.9,.03)
  }else{
    // s9 cross-formation crisp golden-jade qi slash
    const beam=[]
    for(let i=0;i<=20;i++){
      const k=i/20
      beam.push({x:k*length,y:0,w:Math.sin(pi*k)**.42})
    }
    glintTrail(c,beam,width,gold)
    const len=Math.min(length*.69,u*1.02)
    flying(c,at,0,0,len,u*1.2,gold,false)
    flare(c,at,0,u*.52,gold,-.35)
  }
  c.restore()
}

function dash(c,u,f,x,y,q,t){
  const dx=q.x-x,dy=q.y-y,len=Math.hypot(dx,dy)
  if(len<1)return
  if(!f.id){
    // Crossing the tidal stepping stones is movement, even for a thunder
    // character. Keep the spray at foot height and never draw a weapon.
    c.save()
    c.globalAlpha*=.65*(1-t)
    glintTrail(c,[{x,y},{x:x+dx*.5,y:y+dy*.5-u*.31},q],u*.094,jade)
    c.restore()
    return
  }
  const swap=f.id==='s8',thrust=f.id==='s4',roll=f.id==='dodge',dragon=f.id==='s10'
  const reach=roll?len*(.5-.5*Math.cos(t*pi)):len
  c.save()
  c.translate(x,y-u*(roll?.42:.72))
  c.rotate(Math.atan2(dy,dx))
  c.globalAlpha*=roll?.72:sat(1.44-1.45*t)
  for(const side of [-1,1]){
    const path=[]
    for(let i=0;i<=24;i++){
      const k=i/24
      const h=roll?.27:thrust?.25:swap?.6:.92
      const w=Math.sin(k*pi)
      const py=h*u*w*(thrust?1:Math.sin(k*(swap||roll?4:5.4)-t*2+.43))
      path.push({x:reach*k,y:side*py,w:w*(.4+.78*k)})
    }
    glintTrail(c,path,(roll?.07:swap?.115:.15)*u,side===1||roll?jade:gold)
  }
  if(!roll){
    billow(c,0,0,u*1.28,t,jade,19,8)
    if(thrust){
      // Supersonic golden meteor Mach shock-cones
      for(const frac of [.28,.65]){
        shockwave(c,len*frac,0,u*(.58+.32*t),gold,sat((1-t)*1.5)*.82,.3,pi/2)
      }
    }
    if(dragon){
      const streak=[]
      for(let i=0;i<=22;i++){
        const v=i/22
        streak.push({x:len*v,y:-u*.26*Math.sin(v*pi)})
      }
      glintTrail(c,streak,u*.11,jade)
      inkSlash(c,len*.72,0,u*1.35,0,1,jade,sat((1-t)*1.5)*.78,TY,1)
      shockwave(c,len,u*.35,u*(.55+1.3*out(t*1.4)),jade,sat((1-t)*1.5)*.82,TY,0)
      shards(c,len*.79,0,Math.min(len,3.2*u),t,gold,28,93,pi,.86,.09)
    }
    if(swap){
      // Ink-dissolve teleport seals at both departure and arrival
      seal(c,0,u*.55,u*1.2,t*2.5,gold,sat((1-t)*1.5)*.85,TY)
      seal(c,len,u*.55,u*1.35,-t*2.8,jade,sat((1-t)*1.5)*.9,TY)
      shockwave(c,0,u*.55,u*(.4+1.3*out(t*1.3)),gold,sat((1-t)*1.5)*.78,TY,0)
      shockwave(c,len,u*.55,u*(.45+1.35*out(t*1.3)),jade,sat((1-t)*1.5)*.84,TY,0)
      shards(c,0,0,u*1.3,t,gold,18,33)
    }
    if(!swap)flying(c,len,0,0,u*1.12,Math.max(1,len*.78),thrust?gold:jade,true)
    flare(c,len,0,u*1.08,thrust?gold:jade,.45,.65)
    shards(c,len,0,Math.min(2.2*u,len*.85),t,jade,18,17.2,pi,2.1)
  }
  c.restore()
}

export function swordGround(c,cam,f,age){
  const {x,y}=project(cam,f),r=cam.u*f.radius
  const attack=1-(age%.8)/.8
  c.save()
  c.globalAlpha*=sat((f.duration-age)*3.6)
  seal(c,x,y,r,pi/4+age*.18,jade,.88+.12*attack)
  seal(c,x,y,r*.58,-age*.42,gold,.45+.2*attack)
  for(const line of f.lines){
    const a=project(cam,line[0]),b=project(cam,line[1])
    const path=new Path2D()
    path.moveTo(a.x,a.y);path.lineTo(b.x,b.y)
    stroke(c,path,inkJade+'bb',cam.u*.28)
    stroke(c,path,jade.deep+'cc',cam.u*.21)
    stroke(c,path,jade.edge+'b8',cam.u*.085)
    stroke(c,path,gold.light,1.4)
  }
  crescent(c,x,y,r*.72,age*1.65,pi,.038*r,jade)
  crescent(c,x,y,r*.72,age*1.65+pi,pi,.038*r,gold)
  c.restore()
}

function pillars(c,cam,f,age){
  const u=cam.u
  const attack=1-(age%.8)/.8
  const lift=.1+.3*(1-attack)**2+1.68*(1-out(age/.16))
  c.save()
  c.globalAlpha*=sat((f.duration-age)*3.6)
  let idx=0
  for(const line of f.lines)for(const end of line){
    const p=project(cam,end)
    if(Math.hypot(end.x-f.x,end.y-f.y)<.25)continue
    idx++
    const len=(1.88+.22*attack)*u,y=p.y-lift*u
    // Mini ground impact crater & expanding shockwave under each corner sword
    crater(c,p.x,p.y,u*.88,jade,.58,idx,TY)
    shockwave(c,p.x,p.y,u*(.55+.55*(1-attack)),idx%2?gold:jade,.65*attack,TY,age)
    halo(c,p.x,p.y,u*.76,jade.mid,.34)
    if(age<.58)billow(c,p.x,p.y,1.42*u,(age-.09)*2.13,jade,27,8)
    // Towering translucent jade-gold spirit-sword light pillar
    const col=c.createLinearGradient(p.x,p.y,p.x,y-len*1.35)
    col.addColorStop(0,jade.edge+'aa')
    col.addColorStop(.35,jade.mid+'68')
    col.addColorStop(.78,gold.edge+'2e')
    col.addColorStop(1,jade.light+'00')
    c.save()
    c.globalCompositeOperation='lighter'
    c.fillStyle=col
    c.fillRect(p.x-.22*u,y-len*1.35,.44*u,(p.y-y)+len*1.35)
    halo(c,p.x,y-len*.56,.46*u,jade.edge,3.4,.52)
    c.restore()
    blade(c,p.x,y,len,pi/2,idx%2?jade:gold)
    // Floating golden Daoist talisman orbiting each corner pillar
    const ta=age*2.2+idx*pi/2
    talisman(c,p.x+Math.cos(ta)*u*.52,y-len*.45+Math.sin(ta)*u*.18,u*.52,Math.sin(ta)*.18,gold,.9)
    flare(c,p.x,p.y,u*(.52+.58*attack),gold,-.18,.48)
    shards(c,p.x,p.y,1.5*u,1-attack,jade,9,end.x,-pi/2,1.03,.1)
  }
  c.restore()
}

// Consecutive samples on each wing form wide calligraphic jade & gold ribbons with sleek twin blades.
export function twinFlight(c,cam,segments,time){
  const u=cam.u
  for(const side of [-1,1]){
    const rows=segments.filter(f=>f.side===side)
    if(!rows.length)continue
    const last=rows.at(-1),age=time-last.start
    const points=rows.map(f=>project(cam,f))
    const p=points.at(-1),end=project(cam,{x:last.tx,y:last.ty})
    const v=sat(age/.06),dx=end.x-p.x,dy=end.y-p.y
    points.push({x:p.x+dx*v,y:p.y+dy*v})
    const tail=sat(1-(rows[0].duration-(time-rows[0].start))/.06)
    points[0].x+=(points[1].x-points[0].x)*tail
    points[0].y+=(points[1].y-points[0].y)*tail
    for(let i=0;i<points.length;i++)points[i].w=i/(points.length-1)
    const pal=side===1?gold:jade,q=points.at(-1)
    c.save();c.translate(0,-.82*u)
    c.globalAlpha*=sat((last.duration-age)/.135)
    glintTrail(c,points,u*.17,pal)
    shards(c,q.x,q.y,.98*u,.45,pal,11,73,Math.atan2(-dy,-dx),1.2,.1)
    flying(c,q.x,q.y,Math.atan2(dy,dx),u*1.32,u*1.12,pal,true)
    c.restore()
  }
}

export function swordCharge(c,u,x,y,cast,t){
  const a=Math.atan2(TY*Math.sin(cast.dir),Math.cos(cast.dir))
  const big=cast.id==='s11'
  const ox=x+.63*u*Math.cos(a),oy=y-u*.91+.42*u*Math.sin(a)
  c.save()
  c.globalAlpha*=sat(t*4)
  if(big){
    const k=out(t)
    // Golden Celestial Sword-Gate Halo blooming behind the caster
    seal(c,x,y-u*1.35,u*(.95+1.35*k),t*1.2,gold,.82,.9)
    shockwave(c,x,y-u*1.35,u*(1.2+1.2*k),jade,sat(t*1.4)*.62,.9,t)
    for(let j=-5;j<=5;j++){
      const th=cast.dir+pi+j*.32
      const px=x+Math.cos(th)*u*(.82+1.24*k)
      const py=y-u*(1.08+1.36*k-.044*j*j)+Math.sin(th)*u*.72
      const tilt=Math.atan2((oy-py)*.36,ox-px)
      flying(c,px,py,tilt,(.92-.054*Math.abs(j))*u,u*(.45+.34*t),j%3?jade:gold,false)
    }
    for(let i=0;i<4;i++){
      const th=t*2.6+i*pi/2
      talisman(c,x+Math.cos(th)*u*1.65,y-u*1.3+Math.sin(th)*u*.7,u*.52,th*.15,gold,.88)
    }
    crescent(c,x,y,u*2.25,pi+4*t,pi*1.26,.068*u,jade,TY,-u*1.22)
    crescent(c,x,y,u*2.25,4*t,pi*1.26,.068*u,gold,TY,-u*1.22)
  }
  if(cast.id==='s9'){
    // Golden seal & spinning crescent sit at hand until field releases.
    seal(c,ox,oy,u*(1.1-.4*t),t*3,gold,.75,.84)
    crescent(c,ox,oy,u*(1.2-.68*t),t*4,pi*1.73,.048*u,gold,.84)
  }
  shards(c,ox,oy,u*(big?2.6:1.2),1-t,jade,big?24:8,225,0,tau,0)
  flare(c,ox,oy,u*(big?1.35:.62)*(.24+.76*t),big?gold:jade,-.5,.67)
  c.restore()
}

export function swordMarks(c,cam,h,time){
  const u=cam.u
  for(const m of h.marks||[]){
    const {x,y}=project(cam,m)
    const lift=u*(.25+.068*Math.sin(5*time+m.x))
    c.save()
    c.globalAlpha*=sat((m.until-time)*2.8)
    halo(c,x,y,u*.65,jade.deep,.45,.88)
    seal(c,x,y,u*.56,time*1.8,jade,.58,TY)
    crescent(c,x,y,.48*u,time*2,pi*1.85,u*.04,jade)
    halo(c,x,y-lift-.46*u,u*.32,jade.mid,2,.68)
    blade(c,x,y-lift,u*.98,1.34)
    flare(c,x,y-lift,.46*u,gold,-.32)
    c.restore()
  }
}

export function swordShield(c,cam,h,time){
  const {x,y}=project(cam,h),u=cam.u
  c.save()
  c.globalAlpha*=sat((h.shieldUntil-time)*5)
  // Translucent jade-gold spherical qi dome aura
  const dome=c.createRadialGradient(x,y-u*.92,u*.25,x,y-u*.92,u*1.32)
  dome.addColorStop(0,'#46ffdc00')
  dome.addColorStop(.62,'#009f9a1c')
  dome.addColorStop(.92,'#46ffdc46')
  dome.addColorStop(1,'#ffd66b00')
  c.fillStyle=dome;c.beginPath();c.arc(x,y-u*.92,u*1.32,0,tau);c.fill()
  // Ground lotus formation ring
  seal(c,x,y-.08*u,u*1.22,time*.9,jade,.55,.46)
  crescent(c,x,y-.25*u,1.28*u,-time*1.74,pi*1.36,u*.067,jade,.48)
  crescent(c,x,y-.25*u,1.28*u,-time*1.74+pi,pi*1.19,u*.05,gold,.48)
  for(let i=0;i<5;i++){
    const a=time*2.45+tau*i/5,depth=Math.sin(a)
    const px=x+1.23*u*Math.cos(a),py=y+u*(depth*.54-.22)
    c.save()
    c.globalAlpha*=.75+.24*depth
    crescent(c,x,y-.34*u,u*1.1,a-.97,.98,u*.048,i%2?jade:gold,.43)
    halo(c,px,py-u*.43,u*.44,jade.mid,2.29,.66)
    blade(c,px,py,u*(1.12+.12*depth),pi/2+.35*Math.cos(a),i===0?gold:jade)
    if(i%2===0)talisman(c,px,py-u*.65,u*.36,Math.cos(a)*.2,gold,.75)
    flare(c,px,py,u*.46,jade,-.23)
    c.restore()
  }
  c.restore()
}

export function swordEffect(c,cam,f,age){
  const {x,y}=project(cam,f),u=cam.u,t=sat(age/f.duration)
  switch(f.kind){
    case 'line':return pierce(c,u,f,x,y,project(cam,{x:f.tx,y:f.ty}),t)
    case 'dash':return dash(c,u,f,x,y,project(cam,{x:f.tx,y:f.ty}),t)
    case 'field':return pillars(c,cam,f,age)
    case 'ring':
    case 'fan':return f.id==='s11'?barrage(c,u,f,x,y,t):slash(c,u,f,x,y,t)
    case 'shield':
      shockwave(c,x,y-u*.6,u*(.55+1.4*out(t*1.4)),jade,sat((1-t)*1.6)*.8,TY,t)
      crescent(c,x,y-u*t*1.8,u*(1.22-.5*t),t*tau,pi*1.72,u*.12*(1-t),jade)
      shards(c,x,y,u*1.77,t,gold,18,12,-pi/2,1.63,.13)
      break
    case 'mark':
      shockwave(c,x,y,u*(.35+.85*out(t*1.5)),jade,sat((1-t)*1.5)*.72,TY,0)
      shards(c,x,y,u*1.37,t,jade,12,19,-pi/2,1.78,.16)
  }
}
