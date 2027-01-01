import {makeEnemy} from './bestiary.mjs'
import {localKinds} from './fauna.mjs'
import {nearest,dist,straight} from './path.mjs'

export function advanceTimers(g,dt){
  const t=g.p.timers
  for(const k in t)if((t[k]-=dt)<=0)delete t[k]
}
export function spawn(g,kind,point,level,more={}){
  if(g.enemies.length>=40)return null
  const p=nearest(g.map,point,9,p=>!g.safe(p))
  if(!p)return null
  const e=makeEnemy(kind,'m'+(++g.sequence),p,level)
  Object.assign(e,more)
  e.dir=Math.atan2(g.hero.y-e.y,g.hero.x-e.x)
  g.enemies.push(e)
  return e
}
export function reinforce(g,owner,kind,point){
  if(owner.hp<=0)return null
  return spawn(g,kind,point,owner.level,{summon:true,master:owner.id,aggro:true,
    event:owner.event,guardian:owner.guardian,trial:owner.trial})
}
const part=(c,i)=>c.id+'-'+i
const memberDelay=20
const packDelay=6
const spread=3
function formation(g,c,i){
  const group=localKinds(g.region)
  if(c.boss)return group[7]
  if(c.elite&&i===0)return group[6]
  if(c.story)return group[0]
  if(c.name==='拦路山贼'||c.name==='禾丰劫匪')return group[i%4===1?4:3]
  return group[c.count<8||i%4!==3?c.group:(c.group+1)%6]
}
// Sandstone outcrops drain toward the nearest section of the trade road.
export function downhill(map,c){
  if(c.downhill!=null)return c.downhill
  let best=Infinity,angle=0
  for(const road of map.roads)for(let j=1;j<road.points.length;j++){
    const a=road.points[j-1],b=road.points[j],u=b.x-a.x,v=b.y-a.y
    const t=Math.max(0,Math.min(1,((c.x-a.x)*u+(c.y-a.y)*v)/(u*u+v*v||1)))
    const x=a.x+u*t-c.x,y=a.y+v*t-c.y,d=x*x+y*y
    if(d<best){best=d;angle=Math.atan2(y,x)}
  }
  return c.downhill=angle
}
function campPoint(g,c,i){
  const a=i*2.4,d=i===0?0:1.15*Math.sqrt(i)
  const p={x:c.x+d*Math.cos(a),y:c.y+d*Math.sin(a)}
  const valid=v=>!g.safe(v)&&dist(g.hero,v)>=5&&straight(g.map,c,v)
  // A cleared camp may refill while the hero waits at its centre. Keep the
  // free circle around them and spread the new arrivals over the near bank.
  if(dist(g.hero,p)<5){
    p.x=g.hero.x+Math.cos(a)*5.35
    p.y=g.hero.y+Math.sin(a)*5.35
  }
  return nearest(g.map,p,12,valid)||nearest(g.map,c,12,valid)
}
export function loadCamps(g){
  if(g.mode!=='field')return
  const {p,hero}=g
  const close=g.map.camps.filter(c=>dist(c,hero)<=55)
    .sort((a,b)=>dist(a,hero)-dist(b,hero))
  const kept=new Set()
  // Prioritise the closest camps. Active pursuers have their own leash.
  let free=40-g.enemies.filter(e=>!e.camp&&e.hp>0&&dist(e,hero)<55).length
  for(const c of close){
    // 旧行记可能仍有 45 秒整营或 180 秒单只的计时。只缩短附近
    // 营地的旧等待，不改首领、奇遇，也不把剩余时间重新计满。
    if(!c.boss&&p.timers[c.id]>packDelay+spread)p.timers[c.id]=packDelay+spread
    if(p.timers[c.id]||g.region==='he'&&c.boss&&!p.chapter.qi)continue
    if(c.count<=free){kept.add(c.id);free-=c.count}
  }
  g.enemies=g.enemies.filter(e=>e.hp>0&&(e.dummy||dist(e,hero)<65&&(!e.camp||kept.has(e.camp)||e.aggro)))
  for(const c of close){
    if(!kept.has(c.id))continue
    const living=new Set(g.enemies.filter(e=>e.camp===c.id).map(e=>e.index))
    for(let i=0;i<c.count&&g.enemies.length<40;i++){
      const key=part(c,i)
      if(!c.boss&&p.timers[key]>memberDelay)p.timers[key]=memberDelay
      if(living.has(i)||p.timers[key])continue
      const point=campPoint(g,c,i)
      if(!point)continue
      const e=spawn(g,formation(g,c,i),point,c.level,{camp:c.id,index:i,story:c.story,dense:c.dense})
      if(e?.kind==='boulder')e.slopeDir=downhill(g.map,c)
      if(c.story||c.boss&&g.region==='he'){
        const scale=1+Math.min(8,(p.round||1)-1)*(c.boss?.22:.16)
        e.hp=e.maxHp=Math.ceil(e.maxHp*scale)
      }
    }
  }
}
export function recordKill(g,e){
  if(e.paid||e.summon||e.hp>0||e.dummy)return false
  e.paid=true
  const c=e.camp&&g.map.camps.find(c=>c.id===e.camp)
  if(c){
    const timers=g.p.timers,key=part(c,e.index)
    if(timers[c.id]||timers[key])return false
    timers[key]=memberDelay
    for(let i=0;i<c.count;i++)if(!timers[part(c,i)])return true
    for(let i=0;i<c.count;i++)delete timers[part(c,i)]
    timers[c.id]=c.boss?600:packDelay+Math.floor(g.rng()*(spread+1))
    e.lastInCamp=true
  }
  return true
}
