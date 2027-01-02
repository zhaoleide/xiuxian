// Ambient motion follows world time. Nearby leaves, cloth and suspended
// lanterns share a gust, but have different inertia and local phases.
import {halo,noise,sat} from './spell-light.mjs'
const {sin,cos,PI}=Math
const TAU=PI*2
const wind=(p,t)=>.68*sin(1.35*t-.17*p.x+.06*p.y)+.32*sin(t*2.5+p.y*.28)
export const herbs=new Set(['reeds','flower','wheat','bush'])
const deciduous={blossom:['#eb989a','#ffc1b3','#fff0da'],maple:['#d46724','#aa471d','#f4923c'],
  ginkgo:['#f3c543','#ed9e24','#ffe989'],willow:['#9fb93d','#d2d67d','#6d8f29'],
  broadleaf:['#abc75e','#d1d96a','#71963c'],bamboo:['#7caa51','#93c581','#548044']}
const pale=['#f2e4c6','#94976e','#889556']

export function lantern(c,art,p,x,y,w,h,t){
  // The bracket stays put. Pivot the hanging assembly at the iron hook and
  // let the knot and tassel settle a little later than the heavy shade.
  const sway=.12*wind(p,t-.41)
  c.save()
  c.translate(x-w*.5,y-h*.945);c.scale(w/175,h/334)
  const cut=(sx,sy,sw,sh)=>c.drawImage(art.props,121+sx,4+sy,sw,sh,sx,sy,sw,sh)
  cut(0,0,175,49);cut(0,49,80,285)
  c.translate(130,49);c.rotate(sway);c.translate(-130,-49)
  cut(80,49,95,167)
  c.save()
  c.translate(130,216);c.rotate(.16*wind(p,t-.75));c.translate(-130,-216)
  cut(80,216,95,118)
  c.restore()
  c.globalCompositeOperation='lighter'
  halo(c,127,131,155,'#ff771b',1,.27+sin(t*5+p.y)*.05)
  halo(c,127,136,47,'#ffc453',1.25,.24+sin(t*7+p.x)*.055)
  c.restore()
}

function foliage(c,p,x,y,w,h,t,sw,shear=0){
  const palette=deciduous[p.type]||pale,willow=p.type==='willow'
  const seed=p.x*15+p.y*.25
  const strands=willow?8:5
  c.save()
  c.translate(x,y)
  // Branches are fixed at their roots. The flex and phase delay both rise
  // towards their tips so the whole crown never swings like a sign.
  for(let i=0;i<strands;i++){
    const r=noise(seed+i*9)
    const rootY=-h*(.42+.34*noise(seed+i*12))
    const rootX=w*(i%2?1:-1)*(.12+r*.22)-shear*rootY
    const extent=willow?.22:.082
    const len=h*extent*(.68+.52*r)
    const lean=sw*.17+.076*sin(3*t+seed+i)
    const bend=(willow?.12:.36)*(i%2?1:-1)
    c.strokeStyle=willow?'#627b2a77':'#49482956';c.lineWidth=.85
    c.beginPath()
    c.moveTo(rootX,rootY)
    c.quadraticCurveTo(rootX+len*bend*.5,rootY+len*.49,rootX+len*(bend+lean),rootY+len)
    c.stroke()
    c.fillStyle=palette[i%3]
    c.globalAlpha=.56+.19*sin(t*2+i)
    c.beginPath()
    const count=willow?9:5
    for(let j=1;j<=count;j++){
      const k=j/count,side=j%2?1:-1
      const xx=rootX+len*k*(bend+lean*k)+w*.006*side
      const yy=rootY+len*k
      const angle=side*.62+lean+k*.25*sin(t*2.5+i-k)
      c.moveTo(xx,yy)
      c.ellipse(xx,yy,w*(willow?.004:.007),w*(willow?.02:.013),-angle,0,TAU)
    }
    c.fill()
  }
  if(deciduous[p.type]){
    // The horizontal coordinate is in world space, including the landing.
    for(let j=0;j<7;j++){
      const a=seed+38*j,k=(noise(a)+t*(.159+.071*noise(a+2)))%1
      const angle=t*(2+j%3)+a,dx=noise(a+76)-.45
      c.globalAlpha=sat(Math.min(k,1-k)*5)*.86
      c.fillStyle=palette[j%3]
      c.beginPath()
      c.ellipse(w*(dx*.68+.18*k+.093*sw*k+.052*sin(angle)),h*(-.69+k*.81)+3*cos(angle),
        w*(.009+.006*cos(angle)),w*.006,angle,0,TAU)
      c.fill()
    }
  }
  c.restore()
}

function tuft(c,p,x,y,w,h,hero,t,sw){
  const reed=p.type==='reeds',gold=p.type==='wheat'
  const away=Math.tanh((x-hero.x)/(w*.24+2))
  const touch=sat(1-Math.hypot(x-hero.x,1.5*(y-hero.y))/(w*.67+14))
  const lean=sw*.18+touch*.78*away
  const color=gold?'#dcc463':reed?'#afbd5b':'#94b538'
  c.save()
  c.translate(x,y)
  c.lineCap='round'
  for(let k=0;k<2;k++){
    c.beginPath()
    c.strokeStyle=k===0?'#3e5624':color
    c.lineWidth=Math.max(.75,w*(k?.017:.028))
    c.globalAlpha=k?.84:.66
    for(let j=0;j<6;j++){
      const dx=w*(j-2.5)*.099
      const length=(.3+.52*noise(j+p.x))*h
      const shift=length*(lean+.092*sin(t*3+j+p.x))+.32*dx
      c.moveTo(dx,-h*.12)
      c.quadraticCurveTo(dx+shift*.26,-length*.53,dx+shift,-length*(1-.38*touch))
    }
    c.stroke()
  }
  c.restore()
}

function embers(c,x,y,u,t,scale){
  c.save()
  c.globalCompositeOperation='lighter'
  const flicker=.42+.11*sin(13*t)+.06*sin(t*23)
  halo(c,x,y,u*scale,'#ff7426',.89,flicker)
  for(let i=0;i<9;i++){
    const k=(t*(.6+noise(i)*.45)+i*.113)%1
    c.fillStyle=i%2?'#ff8d24':'#ffcb69'
    c.globalAlpha=(1-k)*.89
    const r=Math.max(.65,.031*u*(1-k))
    c.fillRect(x+u*((noise(i+1)-.5)*.43+.1*sin(t*4+i)+.17*k*k),y-k*u*(.82+noise(i)*1.07),r,r*1.6)
  }
  c.restore()
}

export function breeze(c,p,x,y,w,h,u,hero,t,tree,shear=0){
  const type=p.type
  const sw=wind(p,t)
  if(tree)return foliage(c,p,x,y,w,h,t,sw,shear)
  if(herbs.has(type))return tuft(c,p,x,y,w,h,hero,t,sw)
  if(type==='fire')embers(c,x,y-h*.37,u,t,1.6)
  if(type==='smithy'){
    const dir=p.flip?-1:1
    embers(c,x+dir*w*.177,y-h*.167,u,t,1.48)
    const chimney=x+w*.235*dir
    for(let i=0;i<11;i++){
      const k=(t*.232+i/11)%1
      const r=u*(.43+1.3*k)
      const xx=chimney+u*(k*k*.93+sw*k*.48+k*.19*sin(t*2+i))
      halo(c,xx,y-h*.851-u*k*3.27,r,'#e4d6c3',1.14,.18*sin(Math.PI*k)**.66)
    }
  }
  if(type==='portal'||type==='stoneLight'){
    const portal=type==='portal'
    c.save()
    c.globalCompositeOperation='lighter'
    halo(c,x,y-h*(portal?.53:.56),portal?w*.58:u*1.35,portal?'#30fde2':'#ff812a',1,.31+.05*sw)
    c.restore()
  }
  if(type==='boat'||type==='ship'||type==='lotus'){
    c.save()
    c.strokeStyle='#b6ffee';c.lineWidth=1.15
    for(let i=0;i<3;i++){
      const k=(t*.45+i/3)%1
      c.globalAlpha=.54*sin(PI*k)
      c.beginPath();c.ellipse(x,y-h*.074,w*(.27+k*.29),h*(.114+.13*k),0,.21,2.65);c.stroke()
    }
    c.restore()
  }
}
