import {swordName} from '../src/gear.mjs'
import {awardSword,gainXP,inventoryLimit,dropSword} from './profile.mjs'
import {recordKill} from './encounters.mjs'
import {storyKill} from './stories.mjs'
import {skills} from './skills.mjs'
import {gradeName} from './activities.mjs'
import {panOf} from './spell-state.mjs'

const tally=(g,k,n)=>{if(g.auto?.active)g.auto[k]=(g.auto[k]||0)+n}
export function give(g,item,protectedItem=false){
  const {p}=g,prev=p.materials
  const result=awardSword(g,item,protectedItem)
  if(result==='salvaged')tally(g,'materials',p.materials-prev)
  if(result==='kept'||result==='overflow'){
    const tier=item.tier||0
    tally(g,'items',1)
    if(g.auto?.active){
      g.auto.grades??=[0,0,0,0,0,0]
      g.auto.grades[tier]++
    }
    if(p.inventory.length===inventoryLimit-50)g.say('行囊还剩 50 格，请及时整理','rare')
    if(tier>=2||protectedItem){
      g.say('获得 '+swordName(item),'loot')
      g.save()
    }
  }
  return result
}
// Normalise experience against travel, respawns and the density of each
// landscape. A kill always uses the same table for both schools.
const rates={he:.5,sha:1.25,ze:.98,xue:1.18,hai:1.06}
export function grant(g,e){
  if(!recordKill(g,e)||e.event||e.trial||g.mode==='trial')return
  const {p}=g
  const secret=g.mode==='secret'
  const before=p.level
  const bonus=secret?g.secret.bonus*rates[g.region]:(e.dense?1.22:1)*(g.region==='he'?.56:1)
  const base=(e.boss?68:e.elite?28:10)*(1+(e.level-1)*.037)
  const xp=gainXP(g,Math.max(1,Math.round(base*bonus)),g.map.max)
  tally(g,'xp',xp)
  tally(g,'kills',1)
  if(p.level>before){
    tally(g,'levels',p.level-before)
    const learned=skills.filter(s=>s.school===p.school&&s.level>before&&s.level<=p.level)
    const learn=learned.length?' · 习得'+learned.map(s=>s.name).join('、'):''
    g.say('升至 '+p.level+' 级'+learn,'level')
    if(before<=g.map.max&&p.level>g.map.max)g.say('此地经验衰减 · 可前往下一境','rare')
    g.effects.push({kind:'level',start:g.time,duration:1.6,radius:2.4,x:g.hero.x,y:g.hero.y})
    g.save()
  }
  const essence=e.boss?32:e.elite?8:g.rng()<(secret?.19:.42)?1:0
  p.cultivation.essence=Math.min(Number.MAX_SAFE_INTEGER,p.cultivation.essence+essence)
  tally(g,'essence',essence)
  if(e.lastInCamp){
    const material=e.boss?6:e.dense?3:1
    p.materials=Math.min(Number.MAX_SAFE_INTEGER,p.materials+material)
    tally(g,'materials',material)
  }
  if(p.potions<3&&(e.boss||e.elite||g.rng()<(secret?.055:.16)))p.potions++
  const first=e.kind==='horn'&&g.mode==='field'&&!p.cleared
  storyKill(g,e)
  const source=e.boss?'boss':e.elite?'elite':'wolf'
  const item=!first&&(!secret||e.elite||e.boss||g.rng()<.21)?dropSword(g,source):null
  const result=item&&give(g,item,e.boss)
  const label=result==='kept'||result==='overflow'?gradeName[item.tier]+'剑':null
  g.effects.push({kind:'reward',x:e.x,y:e.y,start:g.time,duration:1.1,xp,essence,label,tier:item?.tier})
  const orbs=[]
  if(xp>0)orbs.push('xp')
  if(essence>0)orbs.push('essence')
  if(e.lastInCamp)orbs.push('mat')
  if(orbs.length){
    let activeOrbs=0
    for(const f of g.effects)if(f.kind==='lootOrb')activeOrbs++
    for(let i=0;i<orbs.length&&activeOrbs<28;i++,activeOrbs++){
      g.effects.push({kind:'lootOrb',orb:orbs[i],x:e.x,y:e.y,start:g.time,duration:1.05,
        seed:e.x*13.7+e.y*7.3+i*2.9})
    }
    if(g.hero&&g.time>=(g.nextOrbSfx||0)){
      g.nextOrbSfx=g.time+.085
      ;(g.sfxQueue??=[]).push({time:g.time+.78,kind:'orbPickup',pan:panOf(g.hero,e)})
    }
  }
  if((result==='kept'||result==='overflow')&&(item.tier||0)>=2){
    g.effects.push({kind:'lootBeam',x:e.x,y:e.y,tier:item.tier,name:swordName(item),start:g.time,duration:2.4})
    g.fxSound?.(item.tier>=4?'lootMythic':'lootRare',g.hero?panOf(g.hero,e):0)
  }
  if(e.boss||e.story||e.lastInCamp)g.save()
}
