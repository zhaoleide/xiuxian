import {skill} from './skills.mjs'
import {basic,cast,remaining} from './spells.mjs'
import {CHARGED_SFX,along,angle,offset,panOf,position} from './spell-state.mjs'
import {dist,length,segmentDistance} from './path.mjs'
import {inHazard} from './monsters.mjs'
import {speed} from './navigation.mjs'

const meleeReach=2.15
export function startAuto(g){
  if(g.auto?.active||g.mode==='trial'||g.lesson||g.event||g.hero.hp<=0||g.p.overflow?.length)return false
  const a={active:true,start:g.time,anchor:position(g.hero),reason:'',duration:0,stopAfterRound:false,
    kills:0,levels:0,xp:0,essence:0,potions:0,items:0,materials:0,grades:[0,0,0,0,0,0],
    route:null,lastDeath:-Infinity}
  // 前摇结算早于本帧选路。复查当下的首领与落点，并只接受本次挂机的动作。
  a.canLand=(p,targets)=>a.active&&safeLanding(g,p,fieldBosses(g))&&
    targets.some(e=>hostile(g,e)&&dist(p,e)<=meleeReach&&g.straight(g.hero,e))
  g.auto=a
  return true
}
export function stopAuto(g,reason){
  const a=g.auto
  if(!a?.active)return
  a.active=false
  a.duration=g.time-a.start
  a.reason=reason
  a.route=null
  a.bosses=[]
  g.hero.moving=false
}
export function autoDeath(g){
  const a=g.auto
  if(!a?.active)return false
  a.route=null
  if(g.mode==='field')g.stop('野外战败 · 返回安全点')
  else if(g.time-a.lastDeath<=300)g.stop('五分钟内战败两次 · 请调低难度')
  else{
    a.lastDeath=g.time
    return true
  }
  return false
}

const inside=(g,p)=>g.mode==='secret'||dist(g.auto.anchor,p)<=(g.p.config.radius??30)
const hostile=(g,e)=>e.hp>0&&!e.returning&&!e.dummy&&e.windup?.kind!=='burrow'&&
  inside(g,e)&&!g.safe(e)&&!(g.auto.skipped.get(e)>g.time)
const trackable=(g,e)=>hostile(g,e)&&(g.mode==='secret'||g.visible(g.hero,e))
const danger=(g,p)=>g.hazards.some(h=>h.until>g.time&&inHazard(h,p))
const avoidBoss=g=>g.mode==='field'&&g.p.config.avoidBoss!==false
const fieldBosses=g=>avoidBoss(g)?g.enemies.filter(e=>e.boss&&e.hp>0):[]
const allowed=(g,a,b,bosses=g.auto.bosses)=>inside(g,b)&&!bosses.some(e=>segmentDistance(e.x,e.y,a,b)<=12)
const safeLanding=(g,p,bosses)=>allowed(g,g.hero,p,bosses)&&!danger(g,p)&&g.straight(g.hero,p)

// 只沿已验证的路段行走。可透过水面看见目标，并不意味着能在圈内抵达。
function routeTo(g,target){
  const points=g.path(g.hero,target,12000)
  if(!points?.length)return null
  let from=g.hero
  for(const p of points){
    if(!allowed(g,from,p))return null
    from=p
  }
  return {target,points,best:length(g.hero,points),progress:g.time,retries:0}
}
function nearestRoute(g){
  const h=g.hero
  const candidates=g.enemies.filter(e=>trackable(g,e))
    .sort((a,b)=>dist(h,a)-dist(h,b))
  let best
  for(const e of candidates){
    if(best&&dist(h,e)>=best.best)break
    const route=routeTo(g,e)
    if(!route)g.auto.skipped.set(e,g.time+3)
    else if(!best||route.best<best.best)best=route
  }
  return best
}
function returnRoute(g){
  const {auto:a}=g
  if(a.retryAt>g.time)return
  const route=routeTo(g,a.anchor)
  if(route){
    a.retryAt=a.blockedAt=0
    return route
  }
  // 冰墙可能刚好截断归路。给临时地形留出消融时间，避免每帧跑寻路。
  if(!a.blockedAt)a.blockedAt=g.time
  if(g.time-a.blockedAt>=6)g.stop('归路受阻 · 无法返回挂机点')
  else a.retryAt=g.time+3
}
function skipBlocked(g,target,seconds){
  const e=target.lastSeenId==null?target:g.enemies.find(e=>e.id===target.lastSeenId)
  if(e)g.auto.skipped.set(e,g.time+seconds)
}
function chooseRoute(g){
  const {hero:h,auto:a}=g
  a.waitingFor=null
  const t=a.route?.target
  if(t&&t!==a.anchor&&t.lastSeenId==null){
    if(!g.enemies.includes(t)||!hostile(g,t))a.route=null
    else if(g.mode==='field'&&!g.visible(h,t)){
      // 绕河时可能短暂看不到对岸。放弃活目标，只记住上次可见时
      // 验证过的路线终点。原怪物编号只用于卡路后暂时跳过。
      a.route.target={...position(a.route.points.at(-1)),lastSeenId:t.id}
    }
  }
  if(t===a.anchor&&dist(h,t)<.05)a.route=null
  if(!inside(g,h)&&t!==a.anchor)a.route=null
  if(inside(g,h)&&(!a.route||a.route.target===a.anchor||a.route.target.lastSeenId!=null)){
    const search=a.route
    a.route=nearestRoute(g)
    if(!a.route&&search&&dist(h,search.target)>.05)a.route=search
    if(a.route)a.retryAt=a.blockedAt=0
  }
  if(!a.route&&g.mode==='field'){
    // 清营后只等眼前这一批。下一帧依旧先找怪，范围变化或被推
    // 出圈时也会立刻放弃等待，防止沿原路反复折返。
    const camp=inside(g,h)&&!g.safe(h)&&g.map.camps.find(c=>!c.boss&&g.p.timers[c.id]>0&&
      dist(h,c)<=9&&inside(g,c)&&g.visible(h,c))
    if(camp)a.waitingFor=camp.id
    else if(dist(h,a.anchor)>.05)a.route=returnRoute(g)
  }
  const r=a.route
  if(!r)return
  const {target,points}=r
  const changed=dist(points.at(-1),target)>1||!g.straight(h,points[0])||!allowed(g,h,points[0])
  if(changed){
    const next=routeTo(g,target)
    if(!next){
      skipBlocked(g,target,3)
      a.route=null
      return
    }
    r.points=next.points
  }
  return r
}
function advance(g,route,step){
  const {auto:a,hero:h}=g
  if(h.rootUntil>g.time)return
  const {points,target}=route
  while(points.length>1&&dist(h,points[0])<.001)points.shift()
  const p=points.length===1&&g.straight(h,target)?target:points[0]
  if(!allowed(g,h,p))return
  // A telegraph, a slowing web and an ice wall are different things.
  // Actual obstacles still go through the same swept collision check.
  g.seek(h,p,step)
  // 以剩余路程判进展。绕墙时直线距离可能暂时增加。
  const left=length(h,points)
  if(left<route.best-.05){
    route.best=left
    route.progress=g.time
    route.retries=0
  }else if(g.time-route.progress>=3){
    if(!route.retries){
      a.route=routeTo(g,target)
      if(a.route){a.route.retries=1;return}
    }
    if(target===a.anchor)g.stop('无法返回挂机点')
    else skipBlocked(g,target,8)
    a.route=null
  }
}

function perform(g,id,p){
  const ok=id==='basic'?basic(g,p):cast(g,id,p)
  if(ok)g.sound?.(id==='basic'?'swing'+(g.hero.step||1):CHARGED_SFX.has(id)?id+'_charge':id,panOf(g.hero,p))
  return ok
}

// 技能都在冷却时，向身边的敌人靠拢。用距离差防止两只怪
// 一前一后跑动时反复换目标。
function closeTarget(g,route){
  const {hero:h,auto:a}=g
  if(a.review>g.time)return route
  a.review=g.time+.18
  let nearest,limit=Math.min(9,length(h,route.points)-1.25)
  for(const e of g.enemies){
    if(e===route.target||dist(h,e)>=limit||!hostile(g,e)||!g.straight(h,e)||
      !g.visible(h,e)||!allowed(g,h,e))continue
    nearest=e
    limit=dist(h,e)
  }
  if(nearest)a.route=routeTo(g,nearest)||route
  return a.route
}

function recall(g,enemies,windup){
  const hits=new Set()
  let expires=false
  for(const m of g.hero.marks||[]){
    if(m.until<=g.time+windup||!g.visible(g.hero,m))continue
    for(const e of along(g,m,g.hero,.64))if(enemies.includes(e)){
      hits.add(e)
      if(m.until-g.time<1)expires=true
    }
  }
  return hits.size>=2||expires||
    (enemies.length<=2&&[...hits].some(e=>e.hp<=e.maxHp*.45)&&
      (g.hero.marks||[]).every(m=>m.until-g.time<7.3))
}
function aim(g,s,targets){
  const {id,range}=s,h=g.hero
  if(id==='s1')return recall(g,targets,s.windup)&&targets[0]
  const near=targets.filter(e=>dist(h,e)<=range)
  if(!near.length)return
  if(id==='t2'){
    const charged=near.filter(e=>e.shock&&e.shockUntil>g.time+s.windup)
    return (charged.length>=3||charged.some(e=>(e.elite||e.boss)&&e.shock>=3)||
      (targets.length<=2&&charged.some(e=>e.shock>=2)))&&charged[0]
  }
  if(id==='s6'){
    // 飞燕绕过中线。将准星偏到一侧，让一翼扫过敌人脚下。
    for(const e of near){
      const d=dist(h,e),turn=Math.atan2(2.1*Math.sin(Math.PI*d/range),d)
      for(const side of [-1,1]){
        const p=offset(h,angle(h,e)+side*turn,d)
        if(g.visible(h,p))return p
      }
    }
    return
  }
  if(['s2','s4','s5','s7','s10'].includes(id)){
    const direct=near.filter(e=>g.straight(h,e)&&(id!=='s10'||range-dist(h,e)<=meleeReach&&safeLanding(g,offset(h,angle(h,e),range)))&&
      (id!=='s4'||safeLanding(g,offset(h,angle(h,e),Math.max(0,dist(h,e)-.88)))))
    return (id==='s7'&&direct.find(e=>e.windup))||direct[0]
  }
  if(s.type==='单体')return near.find(e=>e.windup)||near[0]
  let best,score=-1
  for(const e of near){
    const n=id==='s0'?along(g,h,offset(h,angle(h,e),range),.84).length:
      targets.filter(t=>dist(t,e)<=(id==='t0'?4:3)&&g.visible(t,e)).length
    if(n>score){best=e;score=n}
  }
  return best
}
function attack(g,route){
  const {hero:h,p}=g
  // 最远的主动攻击是雷龙；有剑印时还要检查更远的归剑沿途。
  const reach=(h.marks||[]).reduce((r,m)=>Math.max(r,dist(h,m)+1),skill('t10').range)
  const targets=g.enemies.filter(e=>hostile(g,e)&&dist(h,e)<=reach&&g.visible(h,e)&&
    (e===route.target||g.straight(h,e)&&allowed(g,h,e))).sort((a,b)=>dist(h,a)-dist(h,b))
  if(!targets.length)return false
  const build=p.builds[p.school]
  const group=targets.length>=3&&dist(h,targets[2])<=skill('t10').range
  const preset=build.priority.every((slot,i)=>slot===i)
  const skills=build.priority.map(i=>skill(build.slots[i])).filter(s=>
    s&&['群攻','单体'].includes(s.type)&&!remaining(g,s.id))
  // 优先打断蓄力。默认群战先控场，玩家调序后同类招式严格按新顺序选。
  const rank=s=>{
    if((s.id==='s7'||s.id==='t4')&&targets.some(e=>e.windup&&dist(h,e)<=s.range))return 0
    if(group&&preset&&(s.id==='s5'||s.id==='t5'))return 1
    return s.type===(group?'群攻':'单体')?2:3
  }
  skills.sort((a,b)=>rank(a)-rank(b))
  for(const s of skills){
    const q=aim(g,s,targets)
    if(q&&perform(g,s.id,q))return true
  }
  const target=targets.find(e=>dist(h,e)<=meleeReach&&g.straight(h,e))
  return !!target&&perform(g,'basic',target)
}

function shouldGuard(g){
  const h=g.hero
  if(h.shieldUntil>g.time&&h.shield>0)return false
  if(h.rootUntil>g.time&&danger(g,h))return true
  if(h.hp<h.maxHp*.65&&g.enemies.some(e=>e.aggro&&e.hp>0))return true
  // 多只怪同时起手时，等第一轮伤害结算后再开盾可能已经来不及。
  let aimed=0
  for(const z of g.hazards){
    if(z.monster&&z.warning&&z.until>g.time&&inHazard(z,h)&&++aimed>=3)return true
  }
  return false
}

export function tickAuto(g,dt){
  const {hero:h,p,auto:a}=g
  if(!a?.active||h.hp<=0||g.secret?.resting||g.secret?.delay>g.time)return
  if(g.mode==='field'&&!p.potions&&h.hp<h.maxHp*.25){
    g.stop('伤药用尽 · 回安全点调息')
    g.retreat()
    return
  }
  const avoid=avoidBoss(g)
  if(a.avoid!==avoid||a.radius!==p.config.radius){
    a.avoid=avoid
    a.radius=p.config.radius
    a.skipped=new WeakMap()
    a.route=null
    a.retryAt=a.blockedAt=0
  }
  a.bosses=fieldBosses(g)
  if(a.bosses.some(e=>!e.returning&&(e.aggro||dist(h,e)<=12&&g.visible(h,e)))&&!g.safe(h)){
    g.stop('已遇野外首领 · 回安全点避让')
    g.retreat()
    return
  }
  if(h.hp*100<h.maxHp*(p.config.threshold??45)&&p.potions&&!(h.drinkUntil>g.time))g.drink()
  if(h.freezeUntil>g.time||h.busyUntil>g.time)return
  const step=dt*speed*(h.slowUntil>g.time?.5:1)
  // Leave rolls and teleport skills to the player. Guard in place under
  // pressure instead of giving up a strike each time a wolf winds up.
  const shield=p.school==='sword'?'s3':'t3'
  if(!remaining(g,shield)&&shouldGuard(g)&&perform(g,shield,h))return
  const route=chooseRoute(g)
  if(!route)return
  if(route.target!==a.anchor&&route.target.lastSeenId==null&&!g.safe(h)&&attack(g,route)){
    route.progress=g.time
    return
  }
  advance(g,closeTarget(g,route),step)
}
