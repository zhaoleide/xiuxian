import {angle,distance,offset,position} from './spell-state.mjs'
import {action,circle,damage,freeze,inHazard,interrupt,lane,poison,slide,slow,summonPair,warn,zone} from './danger.mjs'
import {aimLeader,canBite,expose,releaseLeader,strikesPillar,usesBite} from './leaders.mjs'

const reach = {
  wolf:3.6,boar:5,bamboo:5.5,archer:8,clam:1.9,horn:10,
  scorpion:2.3,worm:5.5,lizard:4.5,javelin:7,boulder:6.5,magma:8,
  spider:5.4,vine:5,shaman:6.4,mist:6.8,hydra:8,
  yeti:4.8,raven:6.2,witch:6,wraith:4,rider:8.5,ape:7.8,
  eel:2.85,merman:3.7,conch:5,pirate:5.5,angler:5.5,admiral:7.5,dragon:8
}
const ranged = new Set([
  'bamboo','archer','lizard','javelin','spider','shaman','mist','hydra','witch','wraith','ape',
  'eel','conch','pirate','admiral','dragon'
])

export function inRange(g,e,d) {
  if (!g.visible(e,g.hero)) return false
  if (usesBite(e)) return canBite(g,e)
  if (e.kind==='handler' && !e.called) return d<=8
  if (e.kind==='general' && !(e.commandUntil>g.time)) return d<=8
  if (e.kind==='croc' && !e.ambushed) return d<=4.5 && g.straight(e,g.hero)
  if (canSplit(e)) return d<=7
  return d<=(reach[e.kind] ?? 1.95) && (ranged.has(e.kind) || g.straight(e,g.hero))
}

function canSplit(e) {
  return e.kind==='golem' && !e.split && !e.summon && e.hp<=e.maxHp/2
}

function wounded(g,e) {
  let target
  for (const a of g.enemies) {
    if (a===e || a.hp<=0 || a.hp>=a.maxHp || a.boss || a.returning || distance(e,a)>6 || !g.visible(e,a)) continue
    if (!target || a.hp/a.maxHp<target.hp/target.maxHp) target = a
  }
  return target
}

export function aim(g,e,d) {
  const p = g.hero
  if (e.boss) return aimLeader(g,e,d)
  switch (e.kind) {
    case 'wolf': return warn(g,e,'pounce',.55,1.8,circle(p,1.16))
    case 'boar': return warn(g,e,'rush',.76,2.1,lane(e,offset(e,e.dir,d+1.85),.82))
    case 'bamboo': return warn(g,e,'bind',.76,2.8,circle(p,1.05))
    case 'archer': return warn(g,e,'arrow',.6,2,lane(e,p,.52))
    case 'clam': return warn(g,e,'shell',1.05,1.8,circle(e,2.05))
    case 'handler':
      if (!e.called) return warn(g,e,'whistle',1.15,1.45,{...circle(e,1.7),harmless:true})
      return warn(g,e,'strike',.58,1.55,circle(e,2.05))
    case 'bandit': return warn(g,e,'cleave',.62,1.7,{...circle(e,2.15),dir:e.dir+.5,halfAngle:1.24})
    case 'scorpion': return warn(g,e,'sting',.58,2.55,lane(e,offset(e,e.dir,2.45),.65))
    case 'worm': return warn(g,e,'burrow',.9,2.4,circle(p,1.45))
    case 'lizard':
      return warn(g,e,'breath',.8,2.65,{...circle(e,4.9),dir:e.dir,halfAngle:.56,target:position(p)})
    case 'javelin': {
      const shape = a=>lane(e,offset(e,e.dir+a,7.3),.4)
      const h = warn(g,e,'volley',.86,2.55,shape(0))
      h.flanks = [-.27,.27].map(a=>zone(g,e,h.kind,.86,shape(a),{warning:true}))
      return h
    }
    case 'guardian': return warn(g,e,'shield',1.05,1.8,circle(e,2.2))
    case 'boulder':
      if (Number.isFinite(e.slopeDir)) e.dir = e.slopeDir
      return warn(g,e,'roll',.85,2.85,lane(e,offset(e,e.dir,d+4),1))
    case 'general':
      if (e.commandUntil>g.time) return warn(g,e,'strike',.58,1.55,circle(e,2.05))
      return warn(g,e,'command',.86,1.1,{...circle(e,6),harmless:true})
    case 'spider': return warn(g,e,'web',.78,2.65,circle(p,1.55))
    case 'wasp': return warn(g,e,'swarm',.53,1.85,circle(e,2.1))
    case 'vine': return warn(g,e,'drag',.88,2.95,lane(e,p,.7))
    case 'golem':
      if (canSplit(e)) return warn(g,e,'split',.7,1.85,{...circle(e,1.7),harmless:true})
      return warn(g,e,'strike',.74,1.8,circle(e,2.1))
    case 'shaman': {
      const a = wounded(g,e)
      if (a) return warn(g,e,'heal',.95,2.7,{...circle(a,1.2),ally:a.id,harmless:true})
      return warn(g,e,'hex',.65,1.95,circle(p,.85))
    }
    case 'croc':
      if (e.ambushed) return warn(g,e,'strike',.62,1.9,circle(e,2.15))
      return warn(g,e,'ambush',.48,2,circle(p,1.38))
    case 'mist':
      if (e.fogUntil>g.time) return warn(g,e,'hex',.65,1.95,circle(p,1.05))
      return warn(g,e,'mist',1,1.45,{...circle(e,4.1),harmless:true})
    case 'yeti': return warn(g,e,'slam',.8,2.25,circle(p,1.88))
    case 'leopard':
      e.flankUntil = 0
      return warn(g,e,'backstab',.51,1.9,circle(e,2.12))
    case 'raven': return warn(g,e,'dive',.63,2.25,lane(e,offset(e,e.dir,d+1.8),.72))
    case 'sentinel': return warn(g,e,'counter',.86,1.89,circle(e,2.2))
    case 'witch':
      if (e.iceUntil>g.time) return warn(g,e,'hex',.72,1.9,circle(p,1.06))
      return warn(g,e,'ice',.86,1.7,circle(p,1.3))
    case 'wraith': return warn(g,e,'drain',.84,2.28,lane(e,p,.78))
    case 'rider': return warn(g,e,'cavalry',.95,2.45,lane(e,offset(e,e.dir,d+2.6),1.18))
    case 'crab':
      e.sidestepped = 0
      return warn(g,e,'claw',.52,1.95,circle(e,2.2))
    case 'eel': return warn(g,e,'shock',.82,2.65,circle(e,3.2))
    case 'merman': return warn(g,e,'thrust',.65,1.9,lane(e,offset(e,e.dir,3.95),.52))
    case 'conch': return warn(g,e,'reflect',1.05,2.1,circle(p,1.25))
    case 'pirate': return warn(g,e,'net',.88,3.05,circle(p,1.67))
    case 'angler': return warn(g,e,'lure',.92,2.95,circle(offset(e,e.dir,d*.55),3))
    case 'admiral': {
      const h = warn(g,e,'layMines',.95,3.3,circle(p,1))
      h.flanks = [-2.25,2.25].map(v=>zone(g,e,h.kind,.95,circle(offset(p,e.dir+Math.PI/2,v),1),{warning:true}))
      return h
    }
  }
}

function rush(g,e,h) {
  if (e.rootUntil>g.time) return
  if (h.kind==='roll') e.rolled = true
  const leap = ['pounce','ambush','slam'].includes(h.kind)
  const remaining = leap ? Math.max(.01,distance(e,h)-.8) : Math.hypot(h.tx-e.x,h.ty-e.y)
  const speed = leap ? remaining/.28 : h.kind==='roll' ? 4.5 : h.kind==='dive' ? 16 : e.boss ? 14 : 10
  e.rush = {h,remaining,speed,leap,hit:false}
  action(g,e,leap ? 'Pounce' : 'Charge',remaining/speed)
}

export function advanceRush(g,e,dt) {
  const r = e.rush
  if (e.rootUntil>g.time) return interrupt(g,e)
  if (r.h.kind==='roll') r.speed += 10*dt
  let travel = r.speed*dt
  while (travel>0 && r.remaining>0) {
    const step = Math.min(.18,travel,r.remaining)
    if (strikesPillar(g,e,offset(e,e.dir,step))) {
      interrupt(g,e)
      expose(g,e,2.5)
      return
    }
    if (!slide(g,e,e.dir,step)) return interrupt(g,e)
    e.moving = true
    r.remaining -= step
    travel -= step
    if (!r.leap && !r.hit && distance(e,g.hero)<=r.h.radius && inHazard(r.h,g.hero) && g.straight(e,g.hero)) {
      r.hit = true
      if (damage(g,e)>0) {
        if (e.kind==='boar') slide(g,g.hero,e.dir,1.15)
        if (e.kind==='rider') freeze(g,.8)
      }
    }
  }
  if (r.remaining<=0) {
    if (r.leap && inHazard(r.h,g.hero) && g.straight(e,g.hero)) {
      if (damage(g,e,r.h.kind==='ambush' ? 1.65 : 1)>0 && r.h.kind==='slam') slow(g,1.2)
    }
    interrupt(g,e)
  }
}

function iceWall(g,e,h) {
  const d = distance(e,h)
  const center = offset(e,e.dir,d>=3 ? d/2 : d+1.4)
  if (g.safe(center) || !g.visible(e,center) || !g.walkable(center.x,center.y)) return
  const axis = e.dir+Math.PI/2
  const wall = lane(offset(center,axis,-1.85),offset(center,axis,1.85),.28)
  if (inHazard(wall,g.hero) || g.enemies.some(a=>a.hp>0 && inHazard(wall,a))) return
  zone(g,e,'wall',3.25,wall,{harmless:true})
  e.iceUntil = g.time+6
}

function power(g,e,h) {
  if (h.kind==='swarm' && g.enemies.some(a=>a!==e && a.kind==='wasp' && a.hp>0 &&
      distance(e,a)<3.5 && g.visible(e,a))) return 1.55
  if (h.kind==='backstab' && Math.cos(angle(g.hero,e)-g.hero.dir)<-.4) return 1.65
  if (h.retaliate && !(e.armorBreakUntil>g.time)) return 2.3
  return 1
}

export function release(g,e,h) {
  if (h.kind==='whistle') {
    e.called = true
    return summonPair(g,e,'wolf')
  }
  if (h.kind==='ambush') e.ambushed = true
  if (['pounce','rush','horn','roll','ambush','slam','dive','cavalry'].includes(h.kind)) return rush(g,e,h)
  if (e.boss) return releaseLeader(g,e,h)
  if (h.kind==='split') {
    e.split = true
    return summonPair(g,e,'golem')
  }
  if (h.kind==='heal') {
    const a = g.enemies.find(a=>a.id===h.ally)
    if (a?.hp>0 && distance(e,a)<=6 && g.visible(e,a)) a.hp = Math.min(a.maxHp,a.hp+Math.ceil(a.maxHp*.27))
    return
  }
  if (h.kind==='mist') {
    e.fogUntil = g.time+7
    return zone(g,e,'fog',4,circle(e,h.radius),{harmless:true})
  }
  if (h.kind==='web' && g.visible(e,h)) zone(g,e,'web',2.6,circle(h,h.radius))
  if (h.kind==='layMines') {
    for (const at of [h,...h.flanks]) {
      if (!g.safe(at) && g.walkable(at.x,at.y) && g.visible(e,at)) {
        zone(g,e,'mine',5,circle(at,at.radius),{armedAt:g.time+.48})
      }
    }
    return
  }
  if (h.kind==='shock') zone(g,e,'spark',.86,circle(h,h.radius),{next:g.time+.65,period:1,factor:.75})
  if (h.kind==='lure' && g.straight(e,h)) zone(g,e,'lure',1.8,circle(h,h.radius))
  if (h.kind==='thrust' && !(e.rootUntil>g.time)) slide(g,e,e.dir,.78)
  if (h.kind==='command') {
    e.commandUntil = g.time+7
    for (const a of g.enemies) {
      if (a.hp>0 && !a.boss && distance(a,e)<=h.radius && g.visible(e,a)) {
        a.shieldUntil = g.time+3.4
        a.shieldDir = angle(a,g.hero)
      }
    }
    return
  }
  if (h.kind==='burrow') {
    if (e.rootUntil>g.time || !slide(g,e,angle(e,h),Math.max(.01,distance(e,h)-.65))) return
  }
  if (h.kind==='breath' && g.visible(e,h.target)) {
    zone(g,e,'fire',2,circle(h.target,1.35),{next:g.time+.6,period:.6,factor:.5})
  }
  if (h.kind==='ice') {
    if (inHazard(h,g.hero)) damage(g,e)
    return iceWall(g,e,h)
  }
  if (!inHazard(h,g.hero) && !h.flanks?.some(f=>inHazard(f,g.hero))) return
  if (!ranged.has(e.kind) && !g.straight(e,g.hero)) return
  const loss = damage(g,e,power(g,e,h),h.kind==='arrow' ? 'arrow' : e.kind)
  if (!(loss>0)) return
  if (h.kind==='drain') e.hp = Math.min(e.maxHp,e.hp+loss)
  if (h.kind==='bind') g.hero.rootUntil = Math.max(g.hero.rootUntil||0,g.time+.85)
  if (h.kind==='net') {
    g.hero.rootUntil = Math.max(g.hero.rootUntil||0,g.time+.86)
    slow(g,2.15)
  }
  if (h.kind==='sting') poison(g,e)
  if (h.kind==='drag') slide(g,g.hero,angle(g.hero,e),Math.max(0,Math.min(2.5,distance(e,g.hero)-1)))
}
