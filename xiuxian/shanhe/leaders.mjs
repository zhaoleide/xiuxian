import {angle,distance,offset,position} from './spell-state.mjs'
import {action,circle,damage,freeze,inHazard,interrupt,lane,poison,slide,summonPair,warn,zone} from './danger.mjs'

const biteRange = 2.35
export const usesBite = e=>e.kind==='hydra' && (e.guardian || e.severed===0x1ff)
export const canBite = (g,e)=>distance(e,g.hero)<=biteRange && g.straight(e,g.hero)

export function aimLeader(g,e,d) {
  if (e.kind==='horn') {
    const end = offset(e,e.dir,d+2.6)
    warn(g,e,'horn',1.05,2.2,lane(e,end,1.05))
  } else if (e.kind==='magma') {
    warn(g,e,'fissure',1.05,3.2,{...lane(e,offset(e,e.dir,d+2),1),target:position(g.hero)})
  } else if (e.kind==='hydra') {
    if (usesBite(e)) return warn(g,e,'bite',.8,2.2,{...circle(e,biteRange),dir:e.dir,halfAngle:1.12})
    let head = e.head ?? -1
    do head = (head+1)%9
    while (e.severed & (1<<head))
    e.head = head
    const mouth = offset(e,e.dir+(head-4)*.32,Math.min(.85,d*.65))
    const shape = lane(g.visible(e,mouth) ? mouth : e,g.hero,.86)
    warn(g,e,'venom',.95,1.35,{...shape,head,sacHp:Math.ceil(e.maxHp*.06)})
  } else if (e.kind==='ape') {
    const shelters = e.guardian ? [] : refuge(g,e,'shelter',g.hero,1.5)
    const shape = shelters.length ? circle(e,9) : circle(g.hero,1.85)
    warn(g,e,'icicles',1.5,2.75,{...shape,shelters})
  } else if (e.kind==='dragon') {
    // 潮眼只躲得过当次涨潮。退潮后贴身久留会遭到有预警的扫尾。
    if (e.tailReady && d<2.65 && g.straight(e,g.hero)) {
      e.tailReady = false
      return warn(g,e,'tail',.85,1.65,circle(e,3.25))
    }
    const shape = e.guardian ? circle(g.hero,1.9) : {...circle(e,8.8),innerRadius:2.65}
    warn(g,e,'tide',1.35,3.15,shape)
  }
}

export function sever(g,e,amount) {
  const h = e.windup
  if (h?.kind!=='venom') return
  h.sacHp -= amount
  if (h.sacHp<=0) {
    e.severed |= 1<<h.head
    interrupt(g,e)
    expose(g,e,2.35)
  }
}

function refuge(g,e,kind,center,seconds) {
  const shelters = []
  for (let i=0;i<12 && shelters.length<2;i++) {
    const p = offset(center,e.dir+Math.PI*(i%2)+Math.PI*(.5+Math.floor(i/2)/6),2.25)
    if (!g.safe(p) && g.walkable(p.x,p.y) && g.straight(center,p) && shelters.every(s=>distance(p,s)>2.6)) {
      shelters.push(zone(g,e,kind,seconds,circle(p,1.25),{safe:true,warning:kind==='shelter'}))
    }
  }
  return shelters
}

export function releaseLeader(g,e,h) {
  if (h.kind==='fissure') {
    if (inHazard(h,g.hero) && g.straight(e,g.hero)) damage(g,e,.7)
    if (!e.guardian && g.visible(e,h.target)) {
      const shelters = refuge(g,e,'ridge',h.target,2.9)
      if (shelters.length) zone(g,e,'lava',2.9,circle(h.target,4.5),{
        shelters,next:g.time+1.05,period:.8,factor:.48
      })
    }
    expose(g,e,2.5)
  } else if (h.kind==='bite') {
    if (inHazard(h,g.hero) && canBite(g,e)) damage(g,e)
  } else if (h.kind==='venom') {
    if (inHazard(h,g.hero) && g.visible(h,g.hero) && damage(g,e)>0) poison(g,e)
  } else if (h.kind==='icicles') {
    if (inHazard(h,g.hero) && damage(g,e)>0 && !e.guardian) freeze(g,1.05)
    expose(g,e,2.45)
  } else if (h.kind==='tide') {
    e.tailReady = !e.guardian
    if (inHazard(h,g.hero) && damage(g,e)>0 && !e.guardian) slide(g,g.hero,angle(e,g.hero),2)
    expose(g,e,2.85)
  } else if (h.kind==='tail' && inHazard(h,g.hero) && g.straight(e,g.hero)) {
    damage(g,e,.72)
  }
}

export function callPack(g,e) {
  if (e.kind!=='horn' || e.enraged || e.hp>e.maxHp/2 || e.guardian || g.mode!=='field') return
  e.enraged = true
  if (!g.p.handlerDead && !g.p.cleared) summonPair(g,e,'wolf')
}

export function strikesPillar(g,e,next) {
  if (e.kind!=='horn' || e.guardian || g.mode!=='field') return false
  // 只认沉剑潭的实柱，撞房屋和河岸均不能制造破绽。
  const pillars = g.map?.props ?? [-7,7].map(dx=>({type:'spire',x:e.home.x+dx,y:e.home.y}))
  return pillars.some(p=>p.type==='spire' && distance(p,next)<=1.2 && distance(p,next)<distance(p,e))
}

export function expose(g,e,seconds) {
  e.stunUntil = e.exposedUntil = g.time+seconds
  action(g,e,'Stunned',seconds)
}
