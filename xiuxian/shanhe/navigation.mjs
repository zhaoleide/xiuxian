import {dist,straight,line,canWalk,route,nearest,rect,disk} from './path.mjs'
import {safe} from './world.mjs'
import {blockedByIce} from './monsters.mjs'

export const speed=3.46
const heading=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)
const walls=g=>g.hazards.filter(h=>h.kind==='wall'&&!h.warning&&h.until>g.time)

// A frozen corridor is temporary. Route past the end nearest the traveller
// without mutating terrain or invalidating the cached routes of the next map.
function bypass(g,a,b,depth=0){
  if(g.straight(a,b))return [b]
  if(depth>3)return null
  const wall=walls(g).find(h=>blockedByIce({time:g.time,hazards:[h]},a,b))
  if(!wall)return null
  const {x,y,tx,ty,radius:r}=wall
  const theta=heading(wall,{x:tx,y:ty})
  const ends=[]
  for(const s of [-1,1]){
    const x0=s===1?tx:x,y0=s===1?ty:y
    for(const d of [1,2.4]){
      const p={x:x0+s*Math.cos(theta)*(d+r),y:y0+s*Math.sin(theta)*(d+r)}
      if(g.walkable(p.x,p.y))ends.push(p)
    }
  }
  ends.sort((l,r)=>dist(a,l)+dist(l,b)-dist(a,r)-dist(r,b))
  for(const p of ends){
    if(!g.straight(a,p))continue
    const rest=bypass(g,p,b,depth+1)
    if(rest)return [p,...rest]
  }
  return null
}
function wildMesh(map){
  if(map.wild)return map.wild
  const {width,height,stride}=map
  const mesh={width,height,stride,tiles:map.tiles.slice()}
  for(const c of map.cities)rect(mesh,c.x,c.y,c.w+6,c.h+6)
  for(const s of map.settlements)disk(mesh,s.x,s.y,s.r+.4)
  for(const p of map.pois)if(p.type==='secret'||p.type==='exit')disk(mesh,p.x,p.y,6.4)
  return map.wild=mesh
}
function path(g,a,b,limit,options){
  if(!b||!a)return null
  const mesh=options?.avoidSafe&&g.map.mode==="field"?wildMesh(g.map):g.map
  const points=route(mesh,a,b,limit)
  if(!points||!walls(g).length)return points
  const out=[]
  for(const p of points){
    const leg=bypass(g,a,p)
    if(!leg)return null
    out.push(...leg);a=p
  }
  return out
}
function move(g,a,dx,dy){
  if(!Number.isFinite(dx+dy)||Math.abs(dx)+Math.abs(dy)<1e-9)return false
  const p={x:a.x+dx,y:a.y+dy}
  if(!g.straight(a,p)||a!==g.hero&&g.safe(p))return false
  a.x=p.x;a.y=p.y
  return true
}
function toward(g,a,p,d){
  const len=dist(a,p)
  if(len<1e-7)return false
  const k=Math.min(1,d/len)
  const dir=heading(a,p)
  if(!g.move(a,(p.x-a.x)*k,(p.y-a.y)*k))return false
  a.dir=dir
  a.moving=true
  return true
}
function seek(g,a,p,d){
  if(d<=0||!p||a.rootUntil>g.time)return false
  if(g.straight(a,p)){
    a.detour=null
    return toward(g,a,p,d)
  }
  if(!a.detour||a.detour.expires<=g.time||dist(a.detour,p)>1){
    a.detour={x:p.x,y:p.y,expires:g.time+.55,points:g.path(a,p,9500)}
  }
  const steps=a.detour.points
  if(!steps)return false
  while(steps.length&&dist(a,steps[0])<1e-6)steps.shift()
  if(!steps.length)return false
  return toward(g,a,steps[0],d)
}
export function wireMovement(g){
  g.visible=(a,b)=>line(g.map,a,b)&&!blockedByIce(g,a,b)
  g.straight=(a,b)=>straight(g.map,a,b)&&!blockedByIce(g,a,b)
  g.walkable=(x,y)=>canWalk(g.map,x,y)&&!blockedByIce(g,{x,y},{x,y})
  g.safe=p=>safe(g.map,p)
  g.move=(a,dx,dy)=>move(g,a,dx,dy)
  g.path=(a,b,limit,options)=>path(g,a,b,limit,options)
  g.seek=(a,b,d)=>seek(g,a,b,d)
}
export function walkTo(g,p){
  const goal=nearest(g.map,p,4,v=>g.walkable(v.x,v.y))
  const points=goal&&g.path(g.hero,goal)
  if(!points)return false
  g.walk={points,goal,at:g.time,id:p.id,name:p.name}
  g.target=null
  return true
}
export function tickWalk(g,dt){
  const {walk,hero:h}=g
  const step=dt*speed*(h.slowUntil>g.time?.5:1)
  if(!walk||h.rootUntil>g.time||h.busyUntil>g.time)return
  const p=walk.points[0]
  if(!g.straight(h,p)){
    if(g.time-walk.at<.35)return
    if(!walkTo(g,{...walk.goal,id:walk.id,name:walk.name}))g.walk=null
    else if(walk.hunt)g.walk.hunt=true
    return
  }
  toward(g,h,p,step)
  if(dist(h,p)<1e-6){
    walk.points.shift()
    if(!walk.points.length)g.walk=null
  }
}
export function manualStep(g,dx,dy,dt){
  const h=g.hero
  if(h.rootUntil>g.time||h.busyUntil>g.time||!(dx||dy))return
  const k=speed*(h.slowUntil>g.time?.5:1)*dt/Math.hypot(dx,dy)
  h.dir=Math.atan2(dy,dx)
  h.moving=g.move(h,dx*k,dy*k)||g.move(h,dx*k,0)||g.move(h,0,dy*k)
}
