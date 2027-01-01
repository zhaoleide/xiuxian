// Only presentation state lives here. Time, positions, targeting and combat
// continue to belong to the fixed-step simulation. Keep exactly two snapshots.
import {stride} from './choreography.mjs'
const mix=(a,b,t)=>a+(b-a)*t
const approach=(v,target,speed,dt)=>mix(target,v,Math.exp(-speed*dt))
const norm=v=>Math.atan2(Math.sin(v),Math.cos(v))
const clamp=(v,max)=>Math.max(-max,Math.min(max,v))
const motionKeys=['yaw','distance','run','bank','twist','brake','sway','speed']

// These skills resolve instantly. Follow the actual collision-clipped line
// for a tenth of a second, never an arbitrary teleport or an ordinary roll.
function dashPoint(g){
  const h=g.hero
  if(!h.actionId||h.actionId==='dodge')return
  const trail=g.effects.find(f=>f.kind==='dash'&&f.id===h.actionId&&
    g.time-f.start<=.1+1e-9&&Math.hypot(f.tx-h.x,f.ty-h.y)<.01)
  if(!trail)return
  const t=Math.max(0,Math.min(1,(g.time-trail.start)*10))
  const s=t*(2-t)
  return {x:mix(trail.x,h.x,s),y:mix(trail.y,h.y,s)}
}

function advance(a,old,dt,hero,slide){
  const dir=a.dir||0
  let {x,y}=slide||a
  const patrol=!!a.origin
  if(patrol&&old){
    // Patrols only pick their next destination on the village scan. Travel
    // between those points rather than jumping a quarter-second each time.
    const dx=x-old.x,dy=y-old.y,d=Math.hypot(dx,dy)
    if(d>.0001&&d<.65){
      let speed=old.pace
      if(old.goalX!==x||old.goalY!==y)speed=d*3.75
      const k=Math.min(1,dt*speed/d)
      x=old.x+dx*k;y=old.y+dy*k
    }
  }
  const dx=old?x-old.x:0,dy=old?y-old.y:0
  const dist=Math.hypot(dx,dy)
  const moving=!!a.moving&&!a.roll&&!slide&&(!old||dist>.00001)
  const speed=moving?(old?Math.min(6,dist/dt):hero?3.46:1.3):0
  const m=old?.motion
  const pace=old&&patrol&&old.goalX===a.x&&old.goalY===a.y?old.pace:
    old&&patrol?3.75*Math.hypot(a.x-old.x,a.y-old.y):0
  const delta=m?norm(dir-m.yaw):0
  const attack=!!(a.action||a.windup)
  const turn=clamp(delta,dt*(hero?(attack?35:21):12))
  const yaw=m?m.yaw+turn:dir
  const motion={
    yaw, speed, distance:(m?.distance||0)+(moving?dist:0),
    run:m?approach(m.run,+moving,moving?25:17,dt):+moving,
    bank:m?approach(m.bank,clamp(turn/Math.max(dt,.001)/12,1),17,dt):0,
    twist:m?approach(m.twist,clamp(delta,.86),22,dt):0,
    brake:m?approach(m.brake,0,11,dt)+(m.speed>1&&!speed?Math.min(1,m.speed/3.46):0):0,
    sway:m?approach(m.sway,m.run*speed/3.46,9,dt):0
  }
  return {x,y,dir,goalX:a.x,goalY:a.y,pace,motion,sliding:!!slide,
    action:a.action,actionId:a.actionId,actionStart:a.actionStart,actionEnd:a.actionEnd,
    castLight:a.castLight,contact:a.contact,roll:a.roll,windup:a.windup,hp:a.hp,flash:a.flash,impact:a.impact,moving:a.moving}
}

function between(a,b,t){
  if(!a||t>=1)return b
  if(t<=0)return a
  const motion={}
  for(const key of motionKeys)motion[key]=mix(a.motion[key],b.motion[key],t)
  return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),motion}
}
function snapshot(g,last,dt,dash){
  const h=g.hero,poses=new Map()
  for(const a of [h,...g.npcs,...g.enemies]){
    let old=last?.poses.get(a)
    const slide=a===h&&dash
    if(old&&!slide&&Math.hypot(a.x-old.x,a.y-old.y)>1.3)old=null
    poses.set(a,advance(a,old,dt,a===h,slide))
  }
  const {x,y}=poses.get(h)
  // A short, critically damped follow without overshoot. Limit lag on rolls.
  const prev=last?.focus
  const focus=prev?{x:x+clamp((prev.x-x)*Math.exp(-dt*12),.68),
    y:y+clamp((prev.y-y)*Math.exp(-dt*12),.68)}:{x,y}
  const footfalls=last?last.footfalls.filter(p=>g.time-p.start<1.05):[]
  const prevHero=last?.poses.get(h)
  if(prevHero){
    const m=poses.get(h).motion,half=stride/2
    const foot=Math.floor(m.distance/half)
    if(foot>Math.floor(prevHero.motion.distance/half)){
      const k=(m.distance-foot*half)/(m.distance-prevHero.motion.distance)
      const dir=m.yaw,side=foot%2?.135:-.135
      const vx=Math.cos(dir),vy=Math.sin(dir)
      // At heel strike the planted foot is 20.5% of a cycle ahead of the hip.
      footfalls.push({start:g.time-k*dt,dir,
        x:mix(x,prevHero.x,k)+vx*stride*.205+side*vy,
        y:mix(y,prevHero.y,k)+vy*stride*.205-side*vx})
    }
  }
  return {poses,focus,footfalls,time:g.time,epoch:g.epoch,map:g.map,hero:h}
}

export function createMotion(){
  let from,to
  function track(g){
    const h=g.hero,prev=to?.poses.get(h)
    const dt=to?g.time-to.time:0
    const dash=dashPoint(g)
    const reset=!prev||to.map!==g.map||to.epoch!==g.epoch||dt<0||dt>.18||
      (!dash&&Math.hypot(prev.goalX-h.x,prev.goalY-h.y)>1.3)
    if(!reset&&!dt&&prev.goalX===h.x&&prev.goalY===h.y&&(prev.dir===(h.dir||0)||h.action))return
    from=reset||!dt?null:to
    to=snapshot(g,from,dt,dash)
  }
  function sample(g,fraction=1){
    track(g)
    const t=from?Math.max(0,Math.min(1,fraction)):1
    const time=from?mix(from.time,to.time,t):g.time
    const focus=from?{x:mix(from.focus.x,to.focus.x,t),y:mix(from.focus.y,to.focus.y,t)}:to.focus
    const positions=new Map()
    function projectActor(actor){
      const b=to.poses.get(actor)
      if(!b)return actor
      let a=from?.poses.get(actor)
      if(a&&!b.sliding&&Math.hypot(a.x-b.x,a.y-b.y)>1.3)a=null
      const {x,y,motion}=between(a,b,t)
      const shown={...actor,x,y,motion,dir:motion.yaw,sourceActor:actor}
      // Impact effects are timestamped on the simulation tick. Keep bars
      // and flashes on the same side of that boundary as the visible hit.
      if(a&&time<g.time&&actor.hp<a.hp){
        shown.hp=a.hp
        shown.flash=a.flash
        shown.impact=a.impact
      }
      // An attack may finish or change on the tick just ahead of this picture.
      if(a&&time<g.time&&((actor.actionStart>time&&a.actionStart!==actor.actionStart)||
          (a.action&&a.actionEnd>time&&!actor.action))){
        for(const k of ['action','actionId','actionStart','actionEnd','castLight','contact','roll','windup'])shown[k]=a[k]
      }else if(a?.castLight?.until>time&&!shown.castLight)shown.castLight=a.castLight
      positions.set(actor,shown)
      return shown
    }
    const scene={...g,time,footfalls:to.footfalls,hero:projectActor(g.hero),enemies:g.enemies.map(projectActor),npcs:g.npcs.map(projectActor),
      hover:positions.get(g.hover)||g.hover,target:positions.get(g.target)||g.target}
    // Enemies leave the active list on the lethal tick. Hold the last
    // silhouette until its departure starts, without restoring a pick target.
    if(from&&time<g.time&&g.effects.some(f=>f.kind==='death'&&f.start>time)){
      for(const [source,p] of from.poses){
        if(source.hp===0&&p.hp>0&&!to.poses.has(source)){
          scene.enemies.push({...source,...p,dir:p.motion.yaw})
        }
      }
    }
    return {focus,scene,positions}
  }
  return {track,sample}
}
