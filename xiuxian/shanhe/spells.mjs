import {prepareThunder} from './thunder.mjs'
import {prepareSword} from './sword.mjs'
import {skill} from './skills.mjs'
import {CHARGED_SFX,angle,at,clip,distance,effect,mark,nearest,offset,panOf,position,sector,shock} from './spell-state.mjs'
export {clearSpells} from './spell-state.mjs'

export function remaining(g,id) {
  return Math.max(0,(g.hero.cooldowns?.[id] ?? 0)-g.time)
}

function ready(g,id,point) {
  const h = g.hero
  return (!point || Number.isFinite(point.x) && Number.isFinite(point.y)) &&
    h.hp>0 && !(h.busyUntil>g.time) && !remaining(g,id)
}

function begin(g,id,dir,action,duration,cd) {
  const h = g.hero
  h.cooldowns ??= {}
  h.cooldowns[id] = g.time+cd
  Object.assign(h,{dir,action,actionId:id,contact:null,actionStart:g.time,actionEnd:g.time+duration,busyUntil:g.time+duration,moving:false})
}

function trigger(g,id,point) {
  if (g.p.school === 'sword') mark(g,id,point)
  else shock(g,id,nearest(g,g.hero,e => distance(g.hero,e)<=8 && g.visible(g.hero,e)))
}

export function basic(g,point) {
  if (!ready(g,'basic',point)) return false
  const h = g.hero
  const dir = angle(h,point ?? h)
  const step = h.comboUntil>g.time ? h.step%3+1 : 1
  begin(g,'basic',dir,'Slash'+step,.4,.4)
  h.step = step
  h.comboUntil = 0
  at(g,g.time+.17,() => {
    const halfAngle = step===3 ? .45 : 1.18
    effect(g,'basic','fan',h,.2,2.25,offset(h,dir,2.25),{halfAngle,step})
    const enemies = sector(g,h,dir,2.25,halfAngle,true)
    let first
    for (const e of enemies) {
      if (g.hit(e,[16,17,24][step-1],'basic')>0) first ??= e
    }
    if (!first) return
    h.comboUntil = h.actionEnd+.32
    if (step===3 && (g.lesson || g.p.equipment?.tassel==='thunder')) trigger(g,'basic',first)
    if (h.echoReady && g.p.equipment?.sword?.echo) trigger(g,'basic',first)
    h.echoReady = false
  })
  return true
}

export function dodge(g,point) {
  const h = g.hero
  if (!ready(g,'dodge',point) || h.rootUntil>g.time) return false
  const dir = angle(h,point ?? h)
  const end = clip(g,h,offset(h,dir,2.96),true)
  if (distance(h,end)<.1) return false
  begin(g,'dodge',dir,'Dodge',.3,1.2)
  h.comboUntil = 0
  h.roll = {from:position(h),end,start:h.actionStart,until:h.actionEnd,evaded:false}
  h.invulnerableFrom = g.time+.075
  h.invulnerableUntil = g.time+.225
  effect(g,'dodge','dash',h,.3,.45,end)
  return true
}

// 受击入口在扣盾、扣血前调用。精准闪避只奖励一次，窗口内仍可躲开多段伤害。
export function evade(g,source) {
  const h = g.hero
  if (h.invulnerableUntil>g.time && !(h.invulnerableFrom>g.time)) {
    if (h.roll && !h.roll.evaded) {
      h.roll.evaded = true
      if (g.p.chapter?.qi) {
        h.riposteUntil = g.time+2.4
        const id = g.p.school==='sword' ? 's0' : 't0'
        h.cooldowns[id] = g.time+Math.max(0,remaining(g,id)-2)
      }
      if (g.p.equipment?.tassel==='wind') trigger(g,'dodge',h)
      h.echoReady = !!g.p.equipment?.sword?.echo
    }
    return true
  }
  if (h.blockArrow && h.shieldUntil>g.time && (source==='archer' || source==='arrow')) {
    h.blockArrow = false
    effect(g,'s3','spark',h,.2,.7)
    return true
  }
  return false
}

function shield(g,id) {
  const h = g.hero
  h.shield = Math.ceil(h.maxHp*(id==='s3' ? .36 : .3))
  h.shieldUntil = g.time+4
  if (id==='s3') h.blockArrow = true
  else {
    h.slowUntil = 0
    h.slowImmuneUntil = h.shieldUntil
  }
  effect(g,id,'shield',h,.5,1)
}

const actions = {s2:'Slash2',s4:'Slash3',s5:'Slash1',s7:'Slash3',s8:'Dodge',s10:'Slash2',t8:'Dodge'}

export function cast(g,id,point) {
  const s = skill(id)
  if (!s || s.school!==g.p.school || s.level>g.p.level ||
      !(g.lesson?.slots ?? g.p.builds[s.school].slots).includes(id) || !ready(g,id,point)) return false
  const h = g.hero
  const target = position(point ?? h)
  const dir = angle(h,target)
  const release = s.type==='防护' ? () => shield(g,id) :
    s.school==='sword' ? prepareSword(g,s,target,dir) : prepareThunder(g,s,target,dir)
  if (!release) return false
  const action = actions[id] ?? 'Cast'
  if (!s.windup && release(g.time)===false) return false
  const duration = action==='Cast' ? Math.max(.6,s.windup+.14) : action==='Dodge' ? .3 : .4
  begin(g,id,s.type==='身法' ? h.dir : dir,action,duration,s.cd)
  h.comboUntil = 0
  if (s.windup) {
    // Telegraph the existing windup. This is transient and never schedules a second hit.
    h.castLight = {id,dir,until:g.time+s.windup}
    at(g,h.castLight.until,start=>{
      h.castLight = null
      // 前摇中目标失效、地形改变或资源消失时不占用冷却。
      if (release(start)===false) h.cooldowns[id] = g.time
      else if (CHARGED_SFX.has(id)) g.fxSound?.(id+'_release',panOf(h,target))
    })
  }
  return true
}

export function tickSpells(g,dt) {
  const h = g.hero
  if (h.roll) {
    const {from,end,start,until} = h.roll
    const t = g.time>=until ? 1 : (g.time-start)/.3
    const k = .5-.5*Math.cos(t*Math.PI)
    g.move(h,from.x+(end.x-from.x)*k-h.x,from.y+(end.y-from.y)*k-h.y)
    if (t>=1) h.roll = null
  }
  const queue = h.pendingSpells
  while (queue?.length && queue[0].time<=g.time+1e-9) {
    const {time,run} = queue.shift()
    if (h.hp>0) run(time)
    if (queue !== h.pendingSpells) break
  }
  if (h.actionEnd<=g.time) h.action = h.actionId = null
  if (h.shieldUntil<=g.time) {
    h.shield = 0
    h.blockArrow = false
  }
  if (h.marks?.length) h.marks = h.marks.filter(m => m.until>g.time)
  for (const e of g.enemies) if (e.shock && e.shockUntil<=g.time) e.shock = 0
}
