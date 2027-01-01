import {angle,distance,offset,position} from './spell-state.mjs'
import {segmentDistance} from './path.mjs'

// 预警与结算共用轮廓。扇面和冲锋线都锁定起手朝向。
export function inHazard(h,p) {
  if (h.safe || h.harmless) return false
  if (h.shelters?.some(s=>distance(s,p)<=s.radius)) return false
  if (h.tx!=null) return segmentDistance(p.x,p.y,h,{x:h.tx,y:h.ty})<=h.radius
  const d = distance(h,p)
  if (d>h.radius || d<h.innerRadius) return false
  return h.halfAngle==null || Math.cos(angle(h,p)-h.dir)>=Math.cos(h.halfAngle)
}

export const circle = (p,radius)=>({...position(p),radius})
export function lane(a,b,radius) {
  return {...circle(a,radius),tx:b.x,ty:b.y}
}

// 冰墙是临时线段，不改共享的地图格。检测相交和线段端部的厚度。
const cross = (a,b,p)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)
export function blockedByIce(g,a,b) {
  for (const h of g.hazards) {
    if (h.kind!=='wall' || h.until<=g.time || h.warning) continue
    const end = {x:h.tx,y:h.ty}
    if (cross(h,end,a)*cross(h,end,b)<0 && cross(a,b,h)*cross(a,b,end)<0) return true
    if (segmentDistance(a.x,a.y,h,end)<=h.radius || segmentDistance(b.x,b.y,h,end)<=h.radius ||
        segmentDistance(h.x,h.y,a,b)<=h.radius || segmentDistance(end.x,end.y,a,b)<=h.radius) return true
  }
  return false
}

export function action(g,e,name,duration) {
  e.action = name
  e.actionStart = g.time
  e.actionEnd = g.time+duration
}

export function zone(g,e,kind,seconds,shape,options={}) {
  const h = {kind,start:g.time,until:g.time+seconds,owner:e.id,monster:true,...shape,...options}
  g.hazards.push(h)
  return h
}

export function warn(g,e,kind,wind,rest,shape) {
  const h = zone(g,e,kind,wind,shape,{warning:true})
  e.windup = h
  e.nextAttack = h.until+rest
  action(g,e,'Windup',wind)
  return h
}

export function interrupt(g,e) {
  if (!e.windup && !e.rush) return
  if (e.windup) g.hazards = g.hazards.filter(h=>!(h.monster && h.warning && h.owner===e.id))
  e.windup = e.rush = null
  action(g,e,'Recover',.22)
}

export function damage(g,e,multiplier=1,source=e.kind) {
  if (g.hero.hp<=0 || g.safe(g.hero) || !g.visible(e,g.hero)) return 0
  return g.hurt(Math.max(1,Math.round(e.damage*multiplier*(e.guardian ? .65 : 1))),source)
}

export function poison(g,e) {
  const p = g.hero
  if (!(p.poisonUntil>g.time)) {
    p.poisonNext = g.time+1
    p.poisonDamage = 0
  }
  p.poisonUntil = g.time+3.1
  p.poisonDamage = Math.max(p.poisonDamage,Math.ceil(e.damage*.3))
}

export function slow(g,seconds) {
  const p = g.hero
  if (!(p.slowImmuneUntil>g.time)) p.slowUntil = Math.max(p.slowUntil||0,g.time+seconds)
}

export function freeze(g,seconds) {
  const p = g.hero
  const duration = g.p.relics?.includes('cold') ? seconds*.45 : seconds
  p.freezeUntil = Math.max(p.freezeUntil||0,g.time+duration)
  p.rootUntil = Math.max(p.rootUntil||0,p.freezeUntil)
}

export function tickZones(g,dt) {
  const p = g.hero
  if (g.safe(p) || p.hp<=0) p.poisonUntil = 0
  if (p.poisonUntil>g.time && p.poisonNext<=g.time) {
    g.hurt(p.poisonDamage,'poison')
    p.poisonNext += 1
  }
  if (!g.hazards.length) return
  const active = new Map(g.enemies.filter(e=>e.hp>0 && e.aggro).map(e=>[e.id,e]))
  g.hazards = g.hazards.filter(h=>{
    if (!h.monster) return true
    const e = active.get(h.owner)
    if (!e || h.until<=g.time) return false
    if (h.warning) return true
    if ((h.kind==='web' || h.kind==='lure' || h.kind==='mine') && inHazard(h,p) && g.visible(h,p)) {
      if (h.kind==='mine' && g.time>=h.armedAt) {
        damage(g,e,1.25,'mine')
        return false
      }
      if (!(p.invulnerableUntil>g.time && !(p.invulnerableFrom>g.time))) {
        if (h.kind==='web') slow(g,.35)
        if (h.kind==='lure' && distance(h,p)>.2 && g.straight(p,h)) slide(g,p,angle(p,h),1.35*dt)
      }
    }
    if (h.next<=g.time) {
      if (inHazard(h,p) && g.visible(h,p)) damage(g,e,h.factor,h.kind)
      h.next += h.period
    }
    return true
  })
}

export function pursue(g,e,target,step) {
  if (e.rootUntil>g.time) return
  const from = position(e)
  g.seek(e,target,step)
  if (g.safe(e)) Object.assign(e,from)
  if (distance(from,e)>.00001) {
    e.dir = angle(from,e)
    e.moving = true
  }
}

// 强制位移不能借用寻路转弯，也不能蹭过障碍或进入村庄。
export function slide(g,a,dir,amount) {
  const p = offset(a,dir,amount)
  if (g.safe(p) || !g.walkable(p.x,p.y) || !g.straight(a,p)) return false
  return g.move(a,p.x-a.x,p.y-a.y)
}

export function summonPair(g,e,kind) {
  const spots = []
  for (let i=0;i<12 && spots.length<2;i++) {
    const p = offset(e,e.dir+Math.PI*(i%2)+Math.PI*(.5+Math.floor(i/2)/6),1.7)
    if (!g.safe(p) && g.walkable(p.x,p.y) && g.straight(e,p) &&
        spots.every(other=>distance(other,p)>1) && distance(g.hero,p)>1) {
      const a = g.summon(e,kind,p)
      if (a && kind==='golem') {
        a.summon = true
        a.hp = a.maxHp = Math.ceil(e.maxHp*.36)
      }
      spots.push(p)
    }
  }
}
