import {newProfile,updateStats,dropSword} from './profile.mjs'
import {startAuto,stopAuto,tickAuto} from './auto.mjs'
import {tickMonsters} from './monsters.mjs'
import {tickSpells,basic,cast,dodge} from './spells.mjs'
import {switchSchool} from './skills.mjs'
import {nearest,offset} from './spell-state.mjs'
import {dist} from './path.mjs'
import {walkTo,tickWalk,wireMovement,manualStep,speed} from './navigation.mjs'
import {advanceTimers,reinforce,loadCamps} from './encounters.mjs'
import {strike,hurt,drink,spread,playContact} from './fighting.mjs'
import {give} from './rewards.mjs'
import {advanceSecret} from './secrets.mjs'
import {tickTrial} from './trials.mjs'
import {tickVillages} from './activities.mjs'
import {tickPractice,tickAdventure,endPractice} from './stories.mjs'
import {regionOf,enter,retreat,fall,revive} from './travel.mjs'
export {travel,travelHome,startSecret,startTrial,teleport,fighting} from './travel.mjs'
export {interact,nearestInteraction,pointsOfInterest} from './activities.mjs'
export {objective,slots,endPractice} from './stories.mjs'

// A requested camp walk runs online until arrival hands control to combat.
export const onlineMode=g=>g.auto.active||!!g.walk?.hunt

export function toSave(g){
  g.p.hp=g.hero.hp
  return g.p
}
export function createGame(p=newProfile(),random=Math.random){
  const hero={id:'hero',kind:'hero',dir:1.94,moving:false,hp:p.hp,maxHp:100,cooldowns:{}}
  const g={hero,p,rng:random,time:0,lastFight:-10,sequence:0,epoch:0,scan:0,sound:()=>{},
    messages:[],requestSave:false,auto:{active:false},input:{dx:0,dy:0,attack:false},enemies:[],effects:[],hazards:[]}
  g.say=(text,kind='note')=>{
    if(g.messages.length>=24)g.messages.shift()
    g.messages.push({text,kind,at:g.time})
  }
  g.save=()=>{toSave(g);g.requestSave=true}
  g.hit=(e,value,source,dir)=>strike(g,e,value,source,dir)
  g.hurt=(value,source)=>hurt(g,value,source)
  g.drink=()=>drink(g)
  g.retreat=()=>retreat(g)
  g.summon=(e,kind,point)=>reinforce(g,e,kind,point)
  g.refresh=()=>updateStats(g)
  g.give=(item,protect)=>give(g,item,protect)
  g.drop=source=>dropSword(g,source)
  g.stop=reason=>{
    if(g.walk?.hunt){
      g.walk=null
      g.hero.moving=false
      g.auto.reason=reason
      g.say('已取消前往怪区')
    }
    if(g.auto?.active){
      stopAuto(g,reason)
      g.say('已停挂 · '+reason,'stop')
      g.save()
    }
    g.respawn=0
  }
  wireMovement(g)
  g.refresh()
  if(!hero.hp)hero.hp=hero.maxHp
  if(!enter(g,regionOf(p.lastSafe),p.lastSafe,true))enter(g,'he','village',true)
  return g
}
export function changeSchool(g,school){
  if(g.lesson)return false
  g.stop('切换流派')
  if(g.practice)endPractice(g)
  if(!switchSchool(g,school))return false
  g.refresh()
  g.walk=g.target=null
  g.say('转修'+(school==='sword'?'剑道':'雷法')+' · 已恢复配招','rare')
  g.save()
  return true
}
// A town is a safe place to wait. Only an explicit second action may send
// the hero to a camp beyond the chosen radius and set a fresh anchor.
export function seekCamp(g){
  const {hero:h,map,auto}=g
  if(g.mode!=='field'||!auto.active||!g.safe(h))return false
  const choices=map.camps.filter(c=>!c.boss&&!c.elite&&!c.dense&&!g.p.timers[c.id])
    .sort((a,b)=>dist(h,a)-dist(h,b))
  for(const c of choices){
    if(!walkTo(g,{...c,name:'普通怪区 · 抵达后挂机'}))continue
    stopAuto(g,'前往怪区')
    g.walk.hunt=true
    g.save()
    return true
  }
  return false
}
export function toggleAuto(g){
  if(onlineMode(g)){g.stop('手动接管');return true}
  if(g.lesson||g.event||g.mode==='trial'||g.hero.hp<=0||g.p.overflow.length)return false
  if(g.practice)endPractice(g)
  g.walk=g.target=null
  g.input={dx:0,dy:0,attack:false}
  if(g.secret?.resting){
    if(g.secret.failed){
      g.secret.difficulty=g.p.config.difficulty
      revive(g)
    }else {g.secret.resting=false;g.secret.delay=g.time||.01}
  }
  if(!startAuto(g))return false
  g.messages=g.messages.filter(m=>m.kind!=='autoHint')
  g.say('开始挂机 · 按 T 或手动操作接管')
  return true
}
function aim(g,point){
  const h=g.hero
  if(g.lesson&&g.practice)return g.practice
  return point||g.target||nearest(g,h,e=>dist(h,e)<10&&g.visible(h,e))||offset(h,h.dir,3)
}
function use(g,action,point){
  const h=g.hero
  if(h.freezeUntil>g.time||h.busyUntil>g.time)return false
  const q=aim(g,point)
  const result=action==='basic'?basic(g,q):action==='dodge'?dodge(g,point||offset(h,h.dir,3)):cast(g,action,q)
  if(result)g.sound(action==='basic'?'swing':action==='dodge'?'dodge':action[0]==='t'?'thunder':'qiSlash')
  return result
}
export function manual(g,action,point){
  g.stop('手动接管')
  if(g.hero.hp<=0)return false
  g.walk=null
  if(action==='walk')return walkTo(g,point)
  if(action==='attack'){
    g.target=g.enemies.find(e=>e===point&&e.hp>0)
    return !!g.target
  }
  if(action==='drink')return g.drink()
  if(action==='dodge')g.target=null
  return use(g,action,point)
}
function control(g,dt){
  const {hero:h,input,target:e}=g
  if(h.busyUntil>g.time||h.freezeUntil>g.time)return
  if(input.dx||input.dy){
    g.walk=g.target=null
    manualStep(g,input.dx,input.dy,dt)
  }else if(e){
    if(!g.enemies.includes(e)||e.hp<=0||dist(h,e)>38)g.target=null
    else if(dist(h,e)>1.89||!g.straight(h,e))g.seek(h,e,dt*speed*(h.slowUntil>g.time?.5:1))
    else use(g,'basic',e)
  }else if(g.walk?.hunt&&!g.safe(h)&&dist(h,g.walk.goal)<=7&&g.straight(h,g.walk.goal)){
    g.walk=null
    toggleAuto(g)
  }else tickWalk(g,dt)
  if(input.attack)use(g,'basic',input.aim)
}
function tick(g,dt){
  g.time+=dt;g.p.elapsed+=dt
  const {hero:h}=g
  h.moving=false
  if(g.effects.length)g.effects=g.effects.filter(f=>f.start+f.duration>g.time)
  advanceTimers(g,dt)
  if(h.hp<=0){fall(g);return}
  if(g.respawn){
    if(g.time>=g.respawn)revive(g)
    return
  }
  if(g.mode==='field'&&g.time>=g.scan){
    tickVillages(g)
    loadCamps(g)
    g.scan=g.time+.24
  }
  tickSpells(g,dt)
  playContact(g)
  // 群攻的全部掉落入账后才停挂，避免漏记同一招的后续击杀。
  if(g.auto?.active&&g.p.overflow.length)g.stop('行囊已满 · 战利品已暂存')
  else if(g.auto?.active)tickAuto(g,dt)
  else control(g,dt)
  if(g.enemies.length||g.hazards.length||h.poisonUntil>g.time){
    tickMonsters(g,dt)
    spread(g,dt)
    g.enemies=g.enemies.filter(e=>e.hp>0)
  }
  if(h.hp<=0){fall(g);return}
  if(g.mode==='field'){
    tickAdventure(g)
    tickPractice(g)
    if(!g.enemies.some(e=>e.aggro)&&g.time-g.lastFight>5&&h.hp<h.maxHp){
      h.hp=Math.min(h.maxHp,h.hp+dt*h.maxHp*(g.safe(h)?.15:.032))
    }
  }else if(g.mode==='secret')advanceSecret(g,dt)
  else tickTrial(g,dt)
  if(h.hp<=0)fall(g)
}
export function step(g,dt){
  if(g.paused||!(dt>0&&Number.isFinite(dt)))return
  // The clock decides how much foreground time actually elapsed. Bound each
  // physics step even in tests and never use wall-clock time for rewards.
  while(dt>1e-8){
    const slice=Math.min(dt,1/30)
    tick(g,slice)
    dt-=slice
  }
}
