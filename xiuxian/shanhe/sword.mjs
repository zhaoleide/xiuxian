import {along,angle,at,blink,clip,distance,effect,groundCast,grounded,lock,mark,moveTo,offset,panOf,position,relic,sector} from './spell-state.mjs'

export function prepareSword(g,s,point,dir) {
  const h = g.hero, {id,range} = s
  // 按起手时的控制者判断，手动出招不受随后开启的挂机影响。
  const canLand = g.auto?.active && g.auto.canLand
  switch (id) {
    case 's0': {
      const end = clip(g,h,offset(h,dir,range))
      if (distance(h,end)<.1 || !g.visible(h,point)) return
      return () => {
        const stop=clip(g,h,end)
        if (distance(h,stop)<.1) return false
        effect(g,id,'line',h,.3,.84,stop)
        let last
        for (const e of along(g,h,stop,.84)) {
          if (g.hit(e,32,id,dir)>0) last = e
        }
        if (last) mark(g,id,last)
      }
    }
    case 's1': {
      const usable = m => m.until>g.time && g.visible(h,m)
      if (!h.marks?.some(usable)) return
      return () => {
        const marks = h.marks.filter(usable)
        if (!marks.length) return false
        const victims = new Set()
        for (const m of marks) {
          effect(g,id,'line',m,.4,.64,h)
          for (const [i,e] of along(g,m,h,.64).entries()) {
            const base = i>0 && g.p.equipment?.sword?.pierce ? 26 : 20
            if (g.hit(e,base*g.stats.recall,id,angle(m,h))>0) victims.add(e)
          }
        }
        h.marks = h.marks.filter(m => !marks.includes(m))
        relic(g,id,victims)
      }
    }
    case 's2':
      return start => {
        const origin = position(h)
        effect(g,id,'ring',origin,.34,range,null,{dir})
        let hits = 0
        for (const e of sector(g,origin,dir,range,Math.PI,true)) {
          if (g.hit(e,14,id)>0) hits++
        }
        if (hits>=3) mark(g,id,clip(g,origin,offset(origin,dir,-1.2),true))
        at(g,start+.095,()=>{
          effect(g,id,'ring',origin,.24,range*.92,null,{dir:dir+Math.PI*.5})
          for (const e of sector(g,origin,dir,range,Math.PI,true)) {
            g.hit(e,14,id)
          }
        })
      }
    case 's4':
    case 's7': {
      if (id==='s4' && h.rootUntil>g.time) return
      const e = lock(g,point,range,true)
      if (!e) return
      return () => {
        if (e.hp<=0 || !g.enemies.includes(e) || distance(h,e)>range || !grounded(g,h,e)) return false
        if (id==='s4') {
          if (h.rootUntil>g.time) return false
          const from = position(h)
          const end = offset(h,angle(h,e),Math.max(0,distance(h,e)-.88))
          if (canLand && !canLand(end,[e])) return false
          if (!moveTo(g,h,end)) Object.assign(h,from)
          if (distance(h,e)>1.8 || !grounded(g,h,e)) {
            Object.assign(h,from)
            return false
          }
          effect(g,id,'dash',from,.24,.52,h)
          if (g.hit(e,38,id)>0) mark(g,id,e)
        } else {
          effect(g,id,'line',h,.25,.42,e)
          e.stunUntil = Math.max(e.stunUntil||0,g.time+.6)
          e.armorBreakUntil = g.time+3
          g.hit(e,e.boss && e.exposedUntil>g.time ? 84 : 48,id)
        }
      }
    }
    case 's5':
      return start => {
        const halfAngle = 1.1, origin = position(h)
        effect(g,id,'fan',origin,.4,range,offset(origin,dir,range),{halfAngle})
        const center = offset(origin,dir,1)
        for (const e of sector(g,origin,dir,range,halfAngle,true)) {
          g.hit(e,10,id)
          if (e.hp<=0 || e.elite || e.boss) continue
          const end = offset(e,angle(e,center),distance(e,center)*.68)
          moveTo(g,e,clip(g,e,end,true))
        }
        at(g,start+.11,()=>{
          effect(g,id,'fan',origin,.26,range*.9,offset(origin,dir,range*.9),{halfAngle})
          for (const e of sector(g,origin,dir,range,halfAngle,true)) {
            g.hit(e,15,id)
          }
        })
      }
    case 's6':
      if (!g.visible(h,point) || ![-1,1].some(side=>g.visible(h,twinPoint(h,dir,range,side,1)))) return
      return start => twins(g,id,start,position(h),dir,range)
    case 's8': {
      if (h.rootUntil>g.time) return
      const marks = h.marks?.filter(m => m.until>g.time && distance(h,m)>.05 &&
        distance(h,m)<=range && grounded(g,h,m))
      const dest = marks?.sort((a,b)=>distance(h,a)-distance(h,b))[0]
      if (!dest) return
      return () => {
        const from = position(h)
        if (!blink(g,id,dest)) return false
        h.marks.splice(h.marks.indexOf(dest),1)
        mark(g,id,from)
      }
    }
    case 's9':
      return groundCast(g,point,range,start=>swordArray(g,id,start,point))
    case 's10': {
      if (h.rootUntil>g.time) return
      const end = clip(g,h,offset(h,dir,range),true)
      if (distance(h,end)<.2) return
      return start => {
        const from = position(h)
        if (h.rootUntil>g.time) return false
        const stop = clip(g,h,end,true)
        if (canLand && !canLand(stop,along(g,from,stop,1))) return false
        if (!moveTo(g,h,stop)) return false
        const endAt = position(h), slashDir = angle(from,endAt)
        effect(g,id,'dash',from,.35,1,endAt)
        for (const e of along(g,from,endAt,1)) {
          if (grounded(g,from,e)) g.hit(e,22,id,slashDir)
        }
        mark(g,id,endAt)
        at(g,start+.14,()=>{
          effect(g,id,'line',from,.28,.9,endAt)
          for (const e of along(g,from,endAt,1.15)) {
            if (grounded(g,from,e)) g.hit(e,18,id,slashDir)
          }
        })
      }
    }
    case 's11':
      if (!g.visible(h,point)) return
      return start => {
        const halfAngle = .88, origin = position(h)
        effect(g,id,'fan',origin,.72,range,offset(origin,dir,range),{halfAngle})
        let marked = false
        const volley = base => {
          let hit = false
          for (const e of sector(g,origin,dir,range,halfAngle)) {
            if (g.hit(e,base,id)>0) hit = true
          }
          if (hit && !marked) {
            marked = true
            for (const side of [-1,1]) mark(g,id,clip(g,origin,offset(origin,dir+side*halfAngle,range)))
          }
        }
        volley(12)
        at(g,start+.09,()=>volley(13))
        at(g,start+.18,()=>volley(15))
        at(g,start+.28,()=>volley(22))
      }
  }
}

function twinPoint(from,dir,range,side,i) {
  const p = offset(from,dir,range*i/8)
  return offset(p,dir+side*Math.PI/2,2.1*Math.sin(Math.PI*i/8))
}

// 两条折线采样同一对弧线，伤害与画面沿相同的路径。每个方向只结算一次。
function twins(g,id,start,from,dir,range) {
  const out = new Set(), back = new Set()
  let launched = false
  function travel(a,b,t,hits,side) {
    at(g,start+t,()=>{
      if (!g.visible(a,b)) return
      effect(g,id,'line',a,.21,.68,b,{side})
      for (const e of along(g,a,b,.68)) {
        if (hits.has(e) || !g.visible(from,e)) continue
        hits.add(e)
        g.hit(e,17,id,angle(a,b))
      }
    })
  }
  for (const side of [-1,1]) {
    let prev = from
    for (let i=1;i<=8;i++) {
      const next = twinPoint(from,dir,range,side,i)
      if (!g.visible(prev,next) || !g.visible(from,next)) break
      launched = true
      travel(prev,next,(i-1)*.06,out,side)
      travel(next,prev,(16-i)*.06,back,side)
      prev = next
    }
  }
  if (launched) at(g,start+8*.06,()=>g.fxSound?.('s6_return',panOf(g.hero,offset(from,dir,range*.5))))
  return launched
}

function swordArray(g,id,start,center) {
  const lines = [Math.PI/4,-Math.PI/4].map(dir=>[
    clip(g,center,offset(center,dir,-3.6)),clip(g,center,offset(center,dir,3.6))])
  effect(g,id,'field',center,4,3.6,null,{lines})
  for (let i=0;i<5;i++) {
    at(g,start+i*.8,()=>{
      if (i>0) g.fxSound?.('s9_pulse',panOf(g.hero,center))
      const hits = new Set()
      for (const [a,b] of lines) {
        effect(g,id,'line',a,.36,.72,b)
        for (const e of along(g,a,b,.72)) {
          if (hits.has(e) || !g.visible(center,e)) continue
          hits.add(e)
          e.slowUntil = Math.max(e.slowUntil||0,g.time+1)
          g.hit(e,16,id,angle(a,b))
        }
      }
    })
  }
}
