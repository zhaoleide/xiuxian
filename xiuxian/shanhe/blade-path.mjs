import {bodyPose} from './choreography.mjs'
import {projectJoint} from './stage-light.mjs'
import {halo,jade,violet,sat,blue,gold} from './spell-light.mjs'
import {TY} from './scenery.mjs'
import {skill} from './skills.mjs'

// Sample the actual moving joint. This short, local glint leads into the
// separate ground-space strike that describes the attack's reach.
export function bladePath(a,t,u,pose){
  if(!a.action?.startsWith('Slash')&&a.actionId!=='s0')return []
  const contact=skill(a.actionId)?.windup??.17
  const age=t-a.actionStart
  if(age<contact*.55||age>contact+.127)return []
  const span=Math.min(.071,age-contact*.45),points=[]
  for(let i=0;i<=8;i++){
    const body=i===8&&pose?pose:bodyPose(a,t-span*(1-i/8))
    const tip=projectJoint(body,'Tip',u),hilt=projectJoint(body,'Blade',u)
    points.push({...tip,hilt})
  }
  return points
}

export function bladeLight(c,x,y,u,h,g,pose){
  if(!pose||!h.action||h.action==='Dodge')return
  const arc=bladePath(h,g.time,u,pose)
  const thunder=g.p.school==='thunder'
  c.save();c.translate(x,y)
  // The crowd outline belongs to the body. The ribbon carries its own
  // light, without another blurred silhouette for each strip and spark.
  c.shadowColor='transparent'
  c.shadowBlur=0
  c.globalCompositeOperation='lighter'
  if(arc.length){
    const color=thunder?blue:h.step===3?gold:jade
    const t=g.time-h.actionStart-(skill(h.actionId)?.windup??.17)
    const glow=sat((t+.064)*16)*sat((.127-t)*14)
    let previous
    for(let i=0;i<arc.length;i++){
      const p=arc[i],k=i/(arc.length-1)
      const f=k*.55+.08
      p.ix=p.x+(p.hilt.x-p.x)*f;p.iy=p.y+(p.hilt.y-p.y)*f
      if(previous){
        const a=previous
        // Ink contrast backing under bright blade edge for crisp readability on stone/grass
        c.globalCompositeOperation='source-over'
        c.globalAlpha=glow*k*.36
        c.strokeStyle=thunder?'#0b0520':'#031922'
        c.lineWidth=u*.055
        c.beginPath();c.moveTo(a.x,a.y);c.lineTo(p.x,p.y);c.stroke()
        c.globalCompositeOperation='lighter'
        c.globalAlpha=glow*k*.46
        c.fillStyle=color.mid
        c.beginPath();c.moveTo(a.x,a.y);c.lineTo(p.x,p.y)
        c.lineTo(p.ix,p.iy);c.lineTo(a.ix,a.iy);c.closePath();c.fill()
        c.globalAlpha=glow*k*.94
        c.strokeStyle=color.light
        c.lineWidth=u*.019
        c.beginPath();c.moveTo(a.x,a.y);c.lineTo(p.x,p.y);c.stroke()
      }
      previous=p
    }
    c.globalAlpha=1
    halo(c,previous.x,previous.y,u*.34,color.edge,1,glow)
  }else if(pose.weight>.05){
    const hand=projectJoint(pose,thunder?'FistL':'Tip',u)
    const tint=thunder?violet:jade,level=.83*pose.load+pose.reach
    halo(c,hand.x,hand.y,u*.48,tint.mid,1,level*.88)
    halo(c,hand.x,hand.y,u*.175,tint.light,1,level)
    for(let i=0;i<5;i++){
      const a=g.time*13+i*Math.PI*.4
      const r=u*(.28-.14*pose.reach)
      halo(c,hand.x+r*Math.sin(a),hand.y+r*Math.cos(a)*.72,u*.065,tint.edge,1,level)
    }
  }
  c.restore()
}

// Recoil is visual only. Keep enemy feet, bars, target selection and all
// collision tests at the simulation's location.
function impactState(e,hero,t){
  const hit=e.impact,weight=hit?.weight??0
  const age=t-(hit?.start??e.flash-.16),span=.20+.032*weight
  if(!(age>0&&age<span))return null
  const dir=hit?.dir??Math.atan2(e.y-hero.y,e.x-hero.x)
  const k=age/span
  const impulse=k<.25?Math.sin(k*2*Math.PI):.5+.5*Math.cos((k-.25)*Math.PI/.75)
  return {weight,dir,k,impulse}
}
export function reaction(e,hero,t){
  const s=impactState(e,hero,t)
  if(!s)return null
  const strength=(e.boss?.26:e.dummy?.32:1)*[.16,.25,.34,.44][s.weight]*s.impulse
  return {x:Math.cos(s.dir)*strength,y:Math.sin(s.dir)*TY*strength}
}
export function impactKinematics(e,hero,t){
  const s=impactState(e,hero,t)
  if(!s)return null
  const {weight,dir,k,impulse}=s
  const strength=(e.boss?.26:e.dummy?.32:1)*[.16,.25,.34,.44][weight]*impulse
  const height=e.boss?0:e.dummy?.04:[.06,.18,.36,.52][weight]
  const lift=height*4*k*(1-k)
  const tilt=Math.sign(Math.cos(dir)||1)*(e.boss?.08:[.12,.20,.30,.40][weight])*impulse
  const sx=k<.25?1+(.12+.05*weight)*Math.sin(k*2*Math.PI):1-.06*Math.sin((k-.25)*Math.PI/.75)
  const sy=1/sx
  return {x:Math.cos(dir)*strength,y:Math.sin(dir)*TY*strength,lift,tilt,sx,sy,imp:impulse}
}
