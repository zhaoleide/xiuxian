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

function returnHome(g,e,dt) {
  interrupt(g,e)
  e.aggro = false
  e.stuck = 0
  e.returning = distance(e,e.home)>.05
  if (e.returning) pursue(g,e,e.home,e.speed*dt*1.35)
  else {
    e.hp = e.maxHp
    e.exposedUntil = e.stunUntil = 0
    e.severed = 0
  }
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

function takeTurn(g,e,dt) {
  if (e.stunUntil>g.time) {
    interrupt(g,e)
    action(g,e,'Stunned',e.stunUntil-g.time)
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
  const step = e.speed*dt*(e.slowUntil>g.time ? .5 : 1)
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
  if (!inRange(g,e,d)) {
    pursue(g,e,g.hero,step)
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
