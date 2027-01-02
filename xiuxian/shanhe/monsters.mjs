import {angle,distance,offset} from './spell-state.mjs'
import {action,damage,inHazard,interrupt,pursue,slide,tickZones} from './danger.mjs'
import {segmentDistance} from './path.mjs'
import {advanceRush,aim,inRange,release} from './monster-attacks.mjs'
import {callPack,sever} from './leaders.mjs'
export {inHazard}
export {blockedByIce} from './danger.mjs'

function shielding(g,e) {
  if (e.armorBreakUntil>g.time || e.hp<=0) return false
  const dir = e.windup?.kind==='shield' ? e.dir : e.shieldUntil>g.time ? e.shieldDir : null
  return dir!=null && Math.cos(angle(e,g.hero)-dir)>.15
}

function protectedByAlly(g,e) {
  return g.enemies.some(a=>a!==e && shielding(g,a) && distance(e,a)<4 &&
    distance(g.hero,a)<distance(g.hero,e) && segmentDistance(a.x,a.y,g.hero,e)<.95 && g.visible(a,e))
}

export function enemyHit(g,e,amount,source) {
  if (e.hp<=0 || amount<=0 || e.returning || g.safe(g.hero)) return 0
  e.aggro = true
  if (e.camp && g.enemies) {
    for (const a of g.enemies) {
      if (a===e || a.camp!==e.camp || a.hp<=0 || a.boss || a.aggro || a.returning) continue
      if (distance(a,e)<=4.8 && g.visible(a,e)) {
        a.aggro = true
        a.nextAttack = g.time+.35+(g.rng?g.rng()*.4:.2)
      }
    }
  }
  if (e.windup?.kind==='burrow') return 0
  if (!(e.armorBreakUntil>g.time)) {
    if (e.windup?.kind==='shell') amount *= .3
    else if (e.windup?.kind==='counter' && distance(e,g.hero)<=2.6) {
      e.windup.retaliate = true
      amount *= .5
    } else if (e.windup?.kind==='reflect' && !e.windup.reflected && source!=='basic' && distance(e,g.hero)>2.5) {
      e.windup.reflected = true
      damage(g,e,1,'reflect')
    } else if (shielding(g,e)) amount *= g.p.equipment?.sword?.id==='caravan-blade' ? 1.35 : .42
    else if (!['s0','s1','s10'].includes(source) && protectedByAlly(g,e)) amount *= .6
  }
  if (distance(e,g.hero)>2.6 && g.hazards.some(h=>h.kind==='fog' && h.until>g.time && distance(h,e)<=h.radius)) amount *= .55
  if (e.exposedUntil>g.time) amount *= 1.4
  sever(g,e,amount)
  return amount
}

function pathHome(g,e) {
  if (!g.path) return []
  const options = {avoidSafe:true}
  const path = g.path(e,e.home,9500,options)
  if (path) return path.slice()
  // 靠近村口时，怪物可能已在寻路栅格的额外留白里。向外退一步再寻路。
  const outside = offset(e,angle(e.home,e),1.25)
  if (!g.safe(outside) && g.straight(e,outside)) {
    const around = g.path(outside,e.home,9500,options)
    if (around) return [outside,...around]
  }
  return []
}

function followHomePath(g,e,dt) {
  if (e.rootUntil>g.time) return
  // 寻路用禁入安全区的地图。只在当前路段确实受阻时重算，不能按
  // 到巢穴的直线距离判定停滞，因为正常绕行也可能暂时远离巢穴。
  const back = e.homeward ??= {blocked:0,retry:1}
  if (!back.path || back.blocked>=back.retry) {
    back.path = pathHome(g,e)
    back.retry = back.blocked+1
  }
  while (back.path.length && distance(e,back.path[0])<.001) back.path.shift()
  const next = back.path[0] ?? e.home
  const before = distance(e,next)
  pursue(g,e,next,e.speed*dt*1.35)
  if (distance(e,next)<before-.00001) {
    back.blocked = 0
    back.retry = 1
    return
  }
  back.blocked += dt
  // 完全断路时结束脱战回收，保留同一实例与奖励标记。
  if (back.blocked>=3 && !g.safe(e.home) && g.walkable(e.home.x,e.home.y)) {
    Object.assign(e,e.home)
    e.moving = false
  }
}

function resetEncounter(e) {
  // called、enraged 和 split 按实例限次，回巢不补充援军。
  Object.assign(e,{
    hp:e.maxHp,moving:false,detour:null,homeward:null,
    action:null,actionStart:0,actionEnd:0,nextAttack:0,
    stunUntil:0,exposedUntil:0,slowUntil:0,rootUntil:0,armorBreakUntil:0,shock:0,shockUntil:0,
    shieldUntil:0,commandUntil:0,fogUntil:0,iceUntil:0,flankUntil:0,sidestepped:0,
    ambushed:false,tailReady:false,severed:0,head:-1,rolled:false
  })
}

function returnHome(g,e,dt) {
  interrupt(g,e)
  e.aggro = false
  e.stuck = 0
  if (distance(e,e.home)>.05) followHomePath(g,e,dt)
  e.returning = distance(e,e.home)>.05
  if (!e.returning) resetEncounter(e)
}

function engage(g,e,dt) {
  const d = distance(e,g.hero)
  if (g.mode==='field') {
    const leash = e.boss ? 22 : 26
    if (e.returning || e.aggro && (distance(e.home,g.hero)>leash || distance(e,e.home)>leash)) {
      returnHome(g,e,dt)
      return false
    }
    const sight = e.boss ? 12 : e.kind==='croc' ? 4.5 : 9
    if (!e.aggro && (e.ignoreUntil>g.time || d>sight || !g.visible(e,g.hero))) return false
  }
  if (!e.aggro) {
    e.aggro = true
    e.nextAttack = g.time+g.rng()*.5
  }
  return true
}

function flank(g,e,step) {
  if (!e.flankUntil) e.flankUntil = g.time+1.7
  const dir = angle(g.hero,e), turn = g.hero.dir+Math.PI-dir
  if (g.time>=e.flankUntil || Math.cos(turn)>.74) return false
  const side = Math.sin(turn)<0 ? -1 : 1
  pursue(g,e,offset(g.hero,dir+side*.85,1.42),step)
  return e.moving
}

function approach(g,e) {
  // 滚石落坡后要先绕回玩家上方，碾压本身始终顺坡，不能拐弯追人。
  if (e.rolled && Number.isFinite(e.slopeDir)) {
    const uphill = offset(g.hero,e.slopeDir,-3.5)
    if (distance(e,uphill)>.45 && !g.safe(uphill) && g.straight(uphill,g.hero)) return uphill
  }
  return g.hero
}

function takeTurn(g,e,dt) {
  if (e.stunUntil>g.time) {
    interrupt(g,e)
    if(e.action!=='Stunned')action(g,e,'Stunned',e.stunUntil-g.time)
    else e.actionEnd=e.stunUntil
    return
  }
  callPack(g,e)
  if (e.rush) return advanceRush(g,e,dt)
  if (e.windup) {
    const h = e.windup
    if (g.time>=h.until) {
      interrupt(g,e)
      release(g,e,h)
    }
    return
  }
  const step = e.speed*dt*(e.slowUntil>g.time ? .5 : 1)*
    (e.staggerUntil>g.time && !e.windup && !e.boss && !e.elite ? .15 : 1)
  e.dir = angle(e,g.hero)
  const d = distance(e,g.hero)
  if (e.kind==='leopard' && d<3.2 && flank(g,e,step)) return
  if (e.kind==='crab' && d<3 && !(e.rootUntil>g.time) && !(e.sidestepped>=.74)) {
    if (!e.sidestepped) e.side = g.rng()<.5 ? -1 : 1
    if (slide(g,e,e.dir+e.side*Math.PI/2,step)) {
      e.moving = true
      e.sidestepped = (e.sidestepped||0)+step
      return
    }
  }
  if (e.kind==='archer' && d<3.5 && !(e.rootUntil>g.time) && slide(g,e,e.dir,-step)) {
    e.moving = true
    return
  }
  const target = approach(g,e)
  if (target!==g.hero || !inRange(g,e,d)) {
    pursue(g,e,target,step)
    // 能看见对岸不一定能走到。短暂停追，避免锁死脱战计时和换派。
    if (g.mode==='field' && !e.moving && !(e.rootUntil>g.time)) {
      e.stuck = (e.stuck||0)+dt
      if (e.stuck>=3) {
        e.ignoreUntil = g.time+5
        returnHome(g,e,dt)
      }
    } else e.stuck = 0
    return
  }
  e.stuck = 0
  if (e.nextAttack>g.time) return
  // 同时蓄力的杂兵限定为五只，避免怪群重叠时让一次失误结算几十次命中。
  if (!e.elite && !e.boss && g.hazards.filter(h=>h.monster && h.warning).length>=5) {
    e.nextAttack = g.time+.12+g.rng()*.25
    return
  }
  aim(g,e,d)
}

export function tickMonsters(g,dt) {
  for (const e of g.enemies) {
    e.moving = false
    if (e.actionEnd<=g.time) e.action = null
    if (e.hp<=0) {
      interrupt(g,e)
      e.aggro = false
    } else if (g.hero.hp<=0 || g.safe(g.hero) || g.safe(e)) {
      if (e.aggro || e.returning) returnHome(g,e,dt)
    } else if (engage(g,e,dt)) takeTurn(g,e,dt)
  }
  tickZones(g,dt)
}
