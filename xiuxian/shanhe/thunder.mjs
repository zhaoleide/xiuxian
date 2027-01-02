import {angle,at,blink,clip,distance,effect,groundCast,grounded,lock,moveTo,nearest,offset,panOf,position,relic,shock} from './spell-state.mjs'

const charged = (g,e) => e.shock>0 && e.shockUntil>g.time
const outward = (center,e) => distance(center,e)>.01 ? angle(center,e) : undefined
function around(g,point,radius) {
  return g.enemies.filter(e=>e.hp>0 && distance(point,e)<=radius && g.visible(point,e))
}

function chain(g,id,first) {
  let from = g.hero, e = first
  const hit = new Set()
  while (e && hit.size<5) {
    effect(g,id,'chain',from,.34,.16,e,{hop:hit.size})
    const pierce = hit.size>0 && g.p.equipment?.sword?.pierce
    hit.add(e)
    g.hit(e,pierce ? 26 : 20,id,angle(from,e))
    shock(g,id,e)
    from = e
    e = nearest(g,from,next=>!hit.has(next) && distance(from,next)<=4 && g.visible(from,next))
  }
}

function field(g,id,start,point) {
  const banner = id==='t9'
  const radius = banner ? 3.8 : 3
  effect(g,id,banner?'banner':'field',point,banner?5:3,radius)
  for (let i=0;i<5;i++) {
    at(g,start+i*(banner?1:.6),()=>{
      if (!banner || i>0) g.fxSound?.(banner?'t9_pulse':'t1_pulse',panOf(g.hero,point))
      effect(g,id,banner?'ring':'bolt',point,.3,radius)
      for (const e of around(g,point,radius)) {
        g.hit(e,banner ? 14 : 12,id,outward(point,e))
        if (banner) shock(g,id,e)
      }
    })
  }
}

// 先记录再结算，避免前一个电环击杀的目标不再引爆。多环重叠时取强度最高的三环。
function detonate(g,id,targets) {
  const rings = targets.map(e=>({center:e,stacks:e.shock})).sort((a,b)=>b.stacks-a.stacks)
  const hits = new Map()
  for (const {center,stacks} of rings) {
    center.shock = 0
    center.shockUntil = 0
    effect(g,id,'ring',center,.38,2.4,null,{stacks})
    for (const e of around(g,center,2.4)) {
      const count = hits.get(e) || 0
      if (count>=3) continue
      if (g.hit(e,(14+stacks*7)*g.stats.recall,id,outward(center,e))>0) hits.set(e,count+1)
    }
  }
  relic(g,id,new Set(hits.keys()))
}

export function prepareThunder(g,s,point,dir) {
  const h = g.hero, {id,range} = s
  switch (id) {
    case 't0':
    case 't4':
    case 't7': {
      const e = lock(g,point,range)
      if (!e) return
      return start => {
        if (e.hp<=0 || !g.enemies.includes(e) || distance(h,e)>range || !g.visible(h,e)) return false
        if (id==='t0') chain(g,id,e)
        else if (id==='t7') {
          const stacks = charged(g,e) ? e.shock : 0
          effect(g,id,'chain',h,.36,.44,e)
          g.hit(e,26+10*stacks,id)
          at(g,start+.10,()=>{
            if (e.hp<=0 || !g.enemies.includes(e)) return
            effect(g,id,'spark',e,.24,.65)
            g.hit(e,20+8*stacks,id)
          })
        } else {
          effect(g,id,'chain',h,.24,.24,e)
          e.stunUntil = Math.max(e.stunUntil||0,g.time+.75)
          g.hit(e,27,id)
          shock(g,id,e,2)
        }
      }
    }
    case 't1':
    case 't9':
      return groundCast(g,point,range,start=>field(g,id,start,point))
    case 't2': {
      const usable = e => e.hp>0 && charged(g,e) && distance(h,e)<=range && g.visible(h,e)
      if (!g.enemies.some(usable)) return
      return () => {
        const targets = g.enemies.filter(usable)
        if (!targets.length) return false
        detonate(g,id,targets)
      }
    }
    case 't5':
      return groundCast(g,point,range,start=>{
        effect(g,id,'field',point,.65,3)
        for (const e of around(g,point,3)) {
          if (!e.boss && !e.elite) e.rootUntil = Math.max(e.rootUntil||0,g.time+2)
          g.hit(e,11,id)
        }
        at(g,start+.12,()=>{
          effect(g,id,'spark',point,.24,.95)
          for (const e of around(g,point,3)) g.hit(e,13,id)
        })
      })
    case 't6':
      return start => wave(g,id,start,position(h),range)
    case 't8': {
      const end = offset(h,dir,Math.min(range,distance(h,point)))
      if (distance(h,end)<.1 || !grounded(g,h,end)) return
      return () => {
        if (!blink(g,id,end)) return false
        h.rootUntil = 0
      }
    }
    case 't10': {
      if (!g.visible(h,point)) return
      const end = clip(g,h,offset(h,dir,range))
      if (distance(h,end)<.1 || !g.visible(h,dragonPoint(h,dir,distance(h,end),1))) return
      return start => dragon(g,id,start,position(h),dir,distance(h,end))
    }
    case 't11': {
      if (distance(h,point)>range || !g.visible(h,point)) return
      const targets = around(g,point,4.5).filter(e=>distance(h,e)<=range && g.visible(h,e))
      if (!targets.length) return
      targets.sort((a,b)=>distance(a,point)-distance(b,point))
      return start => {
        const live = targets.slice(0,7).filter(e=>e.hp>0 && g.enemies.includes(e) &&
          distance(h,e)<=range && g.visible(h,e))
        if (!live.length) return false
        judgement(g,id,live,start)
      }
    }
  }
}

function wave(g,id,start,center,range) {
  const hits = new Set()
  effect(g,id,'ring',center,.42,range)
  for (let i=1;i<=4;i++) {
    at(g,start+(i-1)*.1,()=>{
      for (const e of around(g,center,range*i/4)) {
        if (hits.has(e)) continue
        hits.add(e)
        g.hit(e,30,id,angle(center,e))
        if (e.hp>0 && distance(center,e)<=2 && !e.elite && !e.boss) {
          const end = offset(e,angle(center,e),1.8)
          moveTo(g,e,clip(g,e,end,true))
        }
      }
    })
  }
}

function dragonPoint(from,dir,range,i) {
  const p = offset(from,dir,range*i/12)
  return offset(p,dir+Math.PI/2,Math.sin(i*Math.PI/3)*.82)
}

function dragon(g,id,start,from,dir,range) {
  const hits = new Set()
  let prev = from
  for (let i=1;i<=12;i++) {
    const a = prev
    const b = dragonPoint(from,dir,range,i)
    if (!g.visible(a,b) || !g.visible(from,b)) break
    const segTime = start+(i-1)*.08
    at(g,segTime,()=>{
      effect(g,id,'dragon',a,.54,1.6,b,{facing:Math.cos(dir)<-1e-6?-1:1})
      const segDir = angle(a,b)
      for (const e of around(g,b,1.6)) {
        if (hits.has(e) || !g.visible(from,e)) continue
        hits.add(e)
        g.hit(e,24,id,segDir)
        at(g,segTime+.085,()=>{
          if (e.hp<=0 || !g.enemies.includes(e)) return
          effect(g,id,'spark',e,.22,.6)
          g.hit(e,22,id,segDir)
        })
      }
    })
    prev = b
  }
  return prev !== from
}

function judgement(g,id,targets,start=g.time) {
  const hits = new Map()
  const centers = targets.map(position)
  for (const [order,p] of centers.entries()) {
    effect(g,id,'bolt',p,.62,1.8,null,{order})
    for (const e of around(g,p,1.8)) {
      const count = hits.get(e)||0
      if (count>=3) continue
      hits.set(e,count+1)
      g.hit(e,count ? 10 : 28,id,outward(p,e))
    }
  }
  for (const [dt,first,extra] of [[.11,12,6],[.22,16,8]]) {
    at(g,start+dt,()=>{
      const waveHits = new Map()
      for (const p of centers) {
        effect(g,id,'spark',p,.26,.95)
        for (const e of around(g,p,1.8)) {
          const count = waveHits.get(e)||0
          if (count>=2) continue
          waveHits.set(e,count+1)
          g.hit(e,count ? extra : first,id,outward(p,e))
        }
      }
    })
  }
}
