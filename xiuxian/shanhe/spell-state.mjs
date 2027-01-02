// 冷却用世界时间，跨场景和换派都保留。只清理招式产生的瞬态。
export function clearSpells(g) {
  g.impactVoice=null
  g.streak=null
  g.sfxQueue=null
  Object.assign(g.hero, {
    marks:[],pendingSpells:[],castLight:null,contact:null,action:null,actionId:null,actionStart:0,actionEnd:0,busyUntil:0,
    shield:0,shieldUntil:0,blockArrow:false,slowImmuneUntil:0,invulnerableUntil:0,
    invulnerableFrom:0,riposteUntil:0,echoReady:false,comboUntil:0,roll:null
  })
  for (const e of g.enemies) {
    Object.assign(e,{shock:0,shockUntil:0,slowUntil:0,rootUntil:0,stunUntil:0,armorBreakUntil:0})
  }
  g.effects = g.effects.filter(f => !f.school)
}

export function effect(g,id,kind,a,duration,radius,b,options) {
  const f = {kind,x:a.x,y:a.y,radius,start:g.time,duration,school:g.p.school,id}
  if (b) Object.assign(f,{tx:b.x,ty:b.y})
  g.effects.push(Object.assign(f,options))
}

// 按绝对时刻排队，阵法、飞剑与前摇共用。一次步进跨过多次命中时不会漏掉中间的脉冲。
export function at(g,time,run) {
  const queue = g.hero.pendingSpells ??= []
  let i = queue.length
  while (i > 0 && queue[i-1].time > time) i--
  queue.splice(i,0,{time,run})
}

export const position = a => ({x:a.x,y:a.y})
export const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)
export const offset = (a,dir,r) => ({x:a.x+Math.cos(dir)*r,y:a.y+Math.sin(dir)*r})
export function angle(a,b) {
  return a.x===b.x && a.y===b.y ? (a.dir ?? 0) : Math.atan2(b.y-a.y,b.x-a.x)
}

// 远程只查视线。近战与位移还需沿整段查脚下，终点可走不代表中间没有河道。
export function grounded(g,a,b) {
  if (!g.visible(a,b)) return false
  if (g.straight) return g.straight(a,b)
  const n = Math.max(1,Math.ceil(distance(a,b)/.12))
  const dx = (b.x-a.x)/n, dy = (b.y-a.y)/n
  const probe = position(a)
  for (let i=1;i<=n;i++) {
    const x = a.x+dx*i, y = a.y+dy*i
    if (g.walkable) {
      if (!g.walkable(x,y)) return false
    } else if (distance(a,b)>0 && (!g.move(probe,dx,dy) || distance(probe,{x,y})>.001)) return false
  }
  return true
}

export function clip(g,a,b,ground=false) {
  const clear = ground ? p => grounded(g,a,p) : p => g.visible(a,p)
  if (clear(b)) return b
  let lo = 0, hi = 1
  for (let i=0;i<10;i++) {
    const t = (lo+hi)/2
    if (clear({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})) lo = t
    else hi = t
  }
  return {x:a.x+(b.x-a.x)*lo,y:a.y+(b.y-a.y)*lo}
}

export function nearest(g,point,accept) {
  let best, d = Infinity
  for (const e of g.enemies) {
    const r = distance(point,e)
    if (e.hp > 0 && r < d && accept(e)) {
      best = e
      d = r
    }
  }
  return best
}

export function sector(g,a,dir,range,halfAngle,ground=false) {
  return g.enemies.filter(e => e.hp>0 && distance(a,e)<=range &&
    Math.cos(angle(a,e)-dir)>=Math.cos(halfAngle) &&
    (ground ? grounded(g,a,e) : g.visible(a,e)))
}

export function mark(g,id,p) {
  const marks = g.hero.marks ??= []
  if (marks.length >= 3) marks.shift()
  marks.push({...position(p),until:g.time+8})
  effect(g,id,'mark',p,.32,.5)
}

export function shock(g,id,e,n=1) {
  if (!e || e.hp<=0) return
  e.shock = Math.min(3,(e.shockUntil>g.time ? e.shock : 0)+n)
  e.shockUntil = g.time+6
  effect(g,id,'spark',e,.2,.38)
}

// 直线招式按投影从起点到终点结算，首尾都含在判定内。
export function along(g,a,b,width) {
  const dx = b.x-a.x, dy = b.y-a.y, len2 = dx*dx+dy*dy
  const hits = []
  for (const e of g.enemies) {
    if (e.hp<=0) continue
    const t = ((e.x-a.x)*dx+(e.y-a.y)*dy)/(len2||1)
    if (t < -1e-6 || t > 1+1e-6) continue
    if (Math.hypot(e.x-a.x-t*dx,e.y-a.y-t*dy)>width+(e.boss ? .4 : 0)) continue
    if (g.visible(a,e) && g.visible(b,e)) hits.push({e,t})
  }
  return hits.sort((a,b)=>a.t-b.t).map(hit=>hit.e)
}

export function relic(g,id,victims) {
  const h = g.hero
  if (victims.size<3 || !g.p.relics?.includes('thunder') || h.relicUntil>g.time) return
  const target = [...victims].find(e=>e.hp>0)
  if (!target) return
  h.relicUntil = g.time+8
  effect(g,id,'bolt',target,.35,.9)
  g.hit(target,28,id)
}

export function lock(g,point,range,melee=false) {
  const h = g.hero
  return nearest(g,point,e=>distance(point,e)<=1.5 && distance(h,e)<=range &&
    (melee ? grounded(g,h,e) : g.visible(h,e)))
}

export function moveTo(g,actor,p) {
  return g.move(actor,p.x-actor.x,p.y-actor.y)
}

// 瞬移要求准确落在目标点，地形允许但动态碰撞拒绝或令其滑动时不能扣冷却。
export function blink(g,id,dest) {
  const h = g.hero
  const from = position(h)
  if (!moveTo(g,h,dest) || distance(h,dest)>.001) {
    Object.assign(h,from)
    return false
  }
  h.dir = angle(from,dest)
  h.invulnerableFrom = g.time
  h.invulnerableUntil = g.time+.22
  effect(g,id,'dash',from,.3,.6,h)
  return true
}

// 地面阵在选点和生效时都需要能到达，落阵后在原处独立结算。
export function groundCast(g,point,range,release) {
  const valid = () => distance(g.hero,point)<=range && g.visible(g.hero,point)
  if (valid()) return start => valid() && release(start)
}

export const CHARGED_SFX = new Set(['s9','s11','t1','t7','t9','t10','t11'])
export const panOf = (h,p) => Math.max(-.75,Math.min(.75,((p?.x ?? h.x)-h.x)/9))

