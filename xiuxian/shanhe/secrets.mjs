import {dist,nearest} from './path.mjs'
import {spawn} from './encounters.mjs'
import {localKinds} from './fauna.mjs'

export const options=['安稳','历练','凶险']
export const traits={
  gu:'三路竹径在谷心相交，南边有疗伤泉。',
  ku:'岩壁令矿道收窄。绕过甲俑，先找投矛匪。',
  chao:'菌伞分批孵化，击破母巢可断绝治疗。',
  ta:'四面回廊交替进攻，击退雪巫能融化冰墙。',
  yan:'两股潮汐夹击。涨潮前回到内圈，退潮后从两翼截杀。'
}
export function secretInfo(r,d){
  const scale=[.08,.5,.95][d]
  const level=r.min+Math.floor((r.max-r.min)*scale)
  const count=10+2*d, end=20+6*d
  return {level,count,end,bonus:[1,1.32,1.75][d],name:options[d]}
}
export function beginWaves(g,d){
  g.p.config.difficulty=d
  g.secret={difficulty:d,round:1,completed:0,resting:false}
  g.hero.hp=g.hero.maxHp
  nextWave(g,1)
}
function nextWave(g,wave){
  const s=g.secret,info=secretInfo(g.map,s.difficulty)
  const total=Math.round(info.count+(wave-1)*(info.end-info.count)/9)
  Object.assign(s,{wave,total,level:info.level,left:total,sent:0,delay:0,batchAt:g.time,
    nextHeal:g.time+3,tideAt:g.time+5,bonus:info.bonus,completed:wave-1,resting:false})
  batch(g)
}
export function retryRound(g){
  const {hero:h}=g
  g.enemies=[];g.hazards=[]
  h.x=24;h.y=29;h.hp=h.maxHp
  g.p.potions=3
  nextWave(g,1)
}
function arrival(id,wave,i,random){
  const jitter=()=>random()*2.8-1.4
  if(id==='gu')return {x:24+(i%3-1)*6.2+jitter(),y:16+jitter()}
  if(id==='ku'){
    const side=(i%2)*2-1
    return {x:24+side*(i%4>=2?8:5)+jitter(),y:24-side*(i%4>=2?8:5)+jitter()}
  }
  if(id==='chao')return {x:24+(i%2?1:-1)*9+jitter(),y:24+(wave%2?1:-1)*10+jitter()}
  if(id==='ta'){
    const a=(wave+(i%2)*2)*Math.PI/2
    return {x:24+Math.cos(a)*10+jitter(),y:24+Math.sin(a)*10+jitter()}
  }
  return {x:24+(i%2?1:-1)*10+jitter(),y:24+jitter()*2.5}
}
function batch(g){
  const s=g.secret,{id}=g.map
  const pool=localKinds(g.region)
  const size=Math.min(s.left,s.wave<4?6:10,40-g.enemies.length)
  for(let j=0;j<size;j++){
    const i=s.sent
    const guardian=s.wave===10&&i===0
    const elite=i===0&&s.wave===5||i===1&&s.wave%5===0&&s.difficulty===2
    const nest=id==='chao'&&i===2
    let kind=pool[(s.wave-1+Math.floor(i/4))%6]
    if(id==='gu'&&s.wave<=2)kind=pool[i%3===1?2:0]
    if(id==='ku')kind=i%4>=2?'javelin':i%4?'guardian':kind
    if(id==='ta'&&i===2)kind='witch'
    if(nest)kind='vine'
    if(guardian||elite)kind=pool[guardian?7:6]
    const p=nest?{x:24,y:17}:arrival(id,s.wave,i,g.rng)
    // At the south entrance of the tower a corridor ends at the spring.
    // Give the player room to react to the very first group.
    const entry=s.wave===1&&s.sent<6&&dist(g.hero,p)<5
      ? nearest(g.map,{x:p.x+(i%4<2?-5.5:5.5),y:p.y},7,q=>dist(g.hero,q)>=5)
      : p
    const e=spawn(g,kind,entry||p,s.level,{guardian,nest})
    if(!e)break
    if(nest)Object.assign(e,{name:'母巢',stunUntil:Infinity,scale:1.35,aggro:true})
    const hp=[.62,.88,1.12][s.difficulty]*(guardian?.58:nest?1.6:1)
    e.hp=e.maxHp=Math.max(1,Math.round(e.hp*hp))
    e.damage=Math.max(1,Math.round(e.damage*[.48,.75,1][s.difficulty]))
    s.left--;s.sent++
  }
  const pace=id==='gu'?1.14:id==='chao'?.45:.42
  s.batchAt=g.time+Math.max(1.6,Math.min(10.8,pace*size)/(1+s.difficulty*.4))
}
function environment(g){
  const {secret:s,hero:h}=g
  const id=g.map.id
  if(id==='chao'&&s.nextHeal<=g.time){
    s.nextHeal=g.time+3
    const nest=g.enemies.find(e=>e.nest&&e.hp>0)
    if(nest)for(const e of g.enemies)if(e!==nest&&e.hp>0&&e.hp<e.maxHp){
      e.hp=Math.min(e.maxHp,e.hp+Math.ceil(e.maxHp*.08))
      g.effects.push({kind:'heal',x:e.x,y:e.y,start:g.time,duration:.6,radius:.72})
    }
  }
  if(id==='yan'){
    if(s.tideAt<=g.time){
      s.tideAt=g.time+8
      const ring={kind:'surge',x:24,y:24,radius:35,innerRadius:9-s.difficulty,
        warning:true,start:g.time,until:g.time+2}
      s.surge=ring
      g.hazards.push(ring)
    }
    if(s.surge&&s.surge.until<=g.time){
      if(dist(h,s.surge)>s.surge.innerRadius){
        g.hurt(3+4*s.difficulty,'surge')
        h.slowUntil=g.time+1.5
      }
      g.hazards=g.hazards.filter(f=>f!==s.surge)
      s.surge=null
    }
  }
}
export function stopIfRoundEnded(g){
  if(g.secret?.completed!==10||!g.auto?.active||!g.auto.stopAfterRound)return false
  g.secret.resting=true
  g.stop('本轮结束')
  return true
}
function complete(g){
  const s=g.secret
  s.completed=s.wave
  s.delay=g.time+(s.wave===10?5:1.65)
  s.surge=null
  g.hazards=[]
  g.p.potions=Math.min(3,g.p.potions+1)
  const h=g.hero
  h.hp=Math.min(h.maxHp,h.hp+Math.ceil(h.maxHp*(s.wave===10?1:.23)))
  h.poisonUntil=h.freezeUntil=h.rootUntil=0
  g.say(s.wave===10?'守关兽已伏诛 · 休整五秒':'第 '+s.wave+' 波已清 · 回气补药','wave')
  stopIfRoundEnded(g)
  g.save()
}
export function advanceSecret(g,dt){
  const s=g.secret
  if(!s||g.hero.hp<=0||s.resting)return
  if(s.delay){
    if(stopIfRoundEnded(g)||g.time<s.delay)return
    if(s.wave===10){
      s.round++;s.difficulty=g.p.config.difficulty
      nextWave(g,1)
    }else nextWave(g,s.wave+1)
    return
  }
  if(s.left&&g.time>=s.batchAt)batch(g)
  if(!s.left&&!g.enemies.length)complete(g)
  else environment(g)
}
