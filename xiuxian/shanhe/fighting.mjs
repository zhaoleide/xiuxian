import {evade} from './spells.mjs'
import {enemyHit} from './monsters.mjs'
import {trainingHit} from './stories.mjs'
import {grant} from './rewards.mjs'
import {dist} from './path.mjs'
import {skill} from './skills.mjs'
import {panOf} from './spell-state.mjs'

const finishers=new Set(['s7','s11','t7','t10','t11'])
function contact(g,e,source,amount,crit,direction){
  const h=g.hero
  const heavy=source==='basic'?h.step===3:finishers.has(source)
  const weight=crit?3:heavy?2:source==='basic'?0:1
  const dir=direction??Math.atan2(e.y-h.y,e.x-h.x)
  const school=source?.[0]==='t'?'thunder':source?.[0]==='s'?'sword':'basic'
  const hit={kind:'hit',start:g.time,duration:crit?.88:.6,x:e.x,y:e.y,amount,crit,source,weight,dir,school}
  g.effects.push(hit)
  e.flash=g.time+.16
  e.hurtUntil=g.time+(e.boss?.13:weight>=2?.28:.20)
  if(!e.boss&&!e.elite&&!e.windup&&weight>=2){
    e.staggerUntil=Math.max(e.staggerUntil||0,g.time+(crit?.22:.14))
  }
  // 多段攻击保留每笔伤害，同一瞬间的姿势和声音只取最重的一击。
  if(e.impact?.start!==g.time||weight>e.impact.weight)e.impact=hit
  if(h.actionId===source&&g.time-h.actionStart<=(skill(source)?.windup??.17)+.05&&
    (!h.contact||h.contact.start===g.time&&weight>h.contact.weight))h.contact=hit
  if(!g.impactVoice||weight>g.impactVoice.weight)g.impactVoice=hit
}

// Resolve the sound after the entire volley. A low-priority tick from a
// lingering field must not suppress a newly landed critical strike.
export function playContact(g){
  const hit=g.impactVoice
  if(!hit)return
  g.impactVoice=null
  const {weight,source}=hit
  if(g.time<g.nextClang&&weight<=g.clangWeight)return
  g.clangWeight=weight
  g.nextClang=g.time+.055
  g.sound(weight===3?'critical':source==='basic'?weight===2?'finisher':'hit':
    source?.[0]==='t'?'boltHit':'edgeHit',panOf(g.hero,hit))
}

export function strike(g,e,base,source,direction){
  const {hero:h,stats:s}=g
  if(e.hp<=0||h.hp<=0||base<=0||!g.enemies.includes(e))return 0
  const crit=h.riposteUntil>g.time||g.rng()<s.crit
  const raw=base*s.power*(crit?1.65:1)
  const amount=e.dummy?raw:enemyHit(g,e,raw,source)
  if(amount<=0)return 0
  // 飘字保留暴击、破绽和减伤结算出的整击威力，实扣不超过余血。
  const damage=Math.max(1,Math.round(amount)),hp=Math.min(e.hp,damage)
  h.riposteUntil=0
  if(e.dummy)trainingHit(g,source)
  else{
    e.hp-=hp
    g.lastFight=g.time
  }
  const prevTrail=e.trailHp!=null&&e.trailAt!=null
    ?Math.max(e.hp,e.trailHp-Math.max(0,g.time-e.trailAt-.15)*e.maxHp*2.1)
    :e.hp+hp
  e.trailHp=Math.max(e.hp+hp,prevTrail)
  e.trailAt=g.time
  contact(g,e,source,damage,crit,direction)
  if(e.hp===0){
    const school=source?.[0]==='t'?'thunder':'sword'
    g.effects.push({kind:'death',start:g.time,duration:.62,x:e.x,y:e.y,rig:e.kind,dir:e.dir,
      scale:e.scale,impact:e.impact,school,boss:!!e.boss,elite:!!e.elite})
    let scars=0
    for(const f of g.effects)if(f.kind==='scar')scars++
    if(scars<14){
      g.effects.push({kind:'scar',start:g.time,duration:2.2,x:e.x,y:e.y,
        dir:e.impact?.dir??e.dir,school,radius:e.boss?1.7:e.elite?1.1:.78})
    }
    if(!e.dummy){
      const active=g.streak&&g.streak.until>g.time
      const count=(active?g.streak.count:0)+1
      const burst=g.streak?.lastAt===g.time?(g.streak.burst||1)+1:1
      g.streak={count,until:g.time+4.5,at:g.time,lastAt:g.time,burst}
      if(burst===3||count===10||count===25||count===50)g.fxSound?.('multikill',0)
    }
    grant(g,e)
    if(e===g.target)g.target=null
  }
  return hp
}
export function hurt(g,amount,source){
  const h=g.hero
  if(!h.hp||g.safe(h)||amount<=0)return 0
  if(evade(g,source)){
    if(!(h.lastDodge>g.time)){
      h.lastDodge=g.time+.18;g.sound('evade')
      g.effects.push({kind:'miss',start:g.time,duration:.55,x:h.x,y:h.y})
    }
    return 0
  }
  let value=Math.max(1,Math.round(amount*(1-g.stats.guard)))
  if(h.shieldUntil>g.time&&h.shield>0){
    const blocked=Math.min(h.shield,value)
    h.shield-=blocked;value-=blocked
    if(!value)return 0
  }
  value=Math.min(h.hp,value)
  const prevTrail=h.trailHp!=null&&h.trailAt!=null
    ?Math.max(h.hp-value,h.trailHp-Math.max(0,g.time-h.trailAt-.15)*h.maxHp*2.1)
    :h.hp
  h.trailHp=Math.max(h.hp,prevTrail)
  h.trailAt=g.time
  h.hp-=value
  g.lastFight=g.time
  h.flash=g.time+.17
  g.effects.push({kind:'hurt',x:h.x,y:h.y,start:g.time,duration:.6,amount:value})
  if(!(h.nextCry>g.time)){g.sound('hurt');h.nextCry=g.time+.45}
  return value
}
export function drink(g){
  const {hero:h,p}=g
  if(!p.potions||h.hp<=0||h.drinkUntil>g.time)return false
  const cleanse=h.poisonUntil>g.time&&p.relics.includes('antidote')
  if(!cleanse&&h.hp>=h.maxHp)return false
  p.potions--
  if(g.auto?.active)g.auto.potions++
  h.drinkUntil=g.time+5
  if(cleanse)h.poisonUntil=0
  h.hp=Math.min(h.maxHp,h.hp+Math.ceil(h.maxHp*.52))
  g.effects.push({kind:'heal',x:h.x,y:h.y,radius:1,start:g.time,duration:.72})
  g.sound('heal')
  return true
}
// Separate only local neighbours. A pair of immobile casters cannot push a
// rooted enemy through a wall, and no one gets pushed by a distant pack.
export function spread(g,dt){
  const active=g.enemies.filter(e=>e.hp>0&&e.aggro&&!e.dummy)
  for(let i=0;i<active.length;i++){
    const a=active[i]
    if(!a.moving||a.windup||a.rush||a.nest)continue
    const gap=a.boss?1.06:.67
    let x=0,y=0
    for(let j=0;j<active.length;j++){
      const b=active[j]
      if(i===j||Math.abs(a.x-b.x)>1.3||Math.abs(a.y-b.y)>1.3)continue
      const d=dist(a,b),space=b.boss?1.06:gap
      if(d>=space)continue
      const force=Math.min(1,(space-d)*3.4)/Math.max(.01,d)
      x+=d?(a.x-b.x)*force:Math.sin(i*4)
      y+=d?(a.y-b.y)*force:Math.cos(i*4)
    }
    if(x||y){
      const k=dt*1.9/Math.max(1,Math.hypot(x,y))
      g.move(a,x*k,y*k)
    }
  }
}
