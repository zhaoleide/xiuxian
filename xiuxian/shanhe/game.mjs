import {newProfile,updateStats,dropSword} from './profile.mjs'
import {startAuto,stopAuto,tickAuto} from './auto.mjs'
import {tickMonsters} from './monsters.mjs'
import {tickSpells,basic,cast,dodge,remaining} from './spells.mjs'
import {switchSchool,skill} from './skills.mjs'
import {CHARGED_SFX,nearest,offset,panOf} from './spell-state.mjs'
import {dist} from './path.mjs'
import {walkTo,tickWalk,wireMovement,manualStep,speed} from './navigation.mjs'
import {advanceTimers,reinforce,loadCamps} from './encounters.mjs'
import {strike,hurt,drink,spread,playContact} from './fighting.mjs'
import {give} from './rewards.mjs'
import {advanceSecret} from './secrets.mjs'
import {tickTrial} from './trials.mjs'
import {tickVillages} from './activities.mjs'
import {tickPractice,tickAdventure,endPractice,objective,slots} from './stories.mjs'
import {regionOf,enter,retreat,fall,revive} from './travel.mjs'
export {travel,travelHome,startSecret,startTrial,teleport,fighting} from './travel.mjs'
export {interact,nearestInteraction,pointsOfInterest} from './activities.mjs'
export {objective,slots,endPractice}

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
    if(g.input)g.input.buffer=null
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
  if(g.input)g.input.buffer=null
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
  g.input={dx:0,dy:0,attack:false,buffer:null}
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
  if(result)g.sound(action==='basic'?'swing'+(g.hero.step||1):action==='dodge'?'dodge':CHARGED_SFX.has(action)?action+'_charge':action,panOf(h,action==='dodge'?point:q))
  return result
}
// Allow manual dodging, skill weaving, or late WASD steps during post-hit
// recovery without ever cutting off an active windup or pending spell hit.
export function cancelRecovery(g,nextAction){
  const h=g.hero
  if(h.hp<=0||h.freezeUntil>g.time||!(h.busyUntil>g.time))return false
  if(h.actionId==='basic'&&g.time>=h.actionStart+.205){
    if(nextAction==='dodge'){
      if(remaining(g,'dodge')||h.rootUntil>g.time)return false
      h.busyUntil=g.time
      return true
    }
    if(nextAction==='move'){
      if(g.time>=h.actionStart+.28){h.busyUntil=g.time;return true}
      return false
    }
    if(nextAction&&nextAction!=='basic'&&nextAction!=='drink'){
      const s=skill(nextAction)
      if(!s||s.school!==g.p.school||s.level>g.p.level||!slots(g).includes(nextAction)||remaining(g,nextAction))return false
      h.busyUntil=g.time
      return true
    }
    return false
  }
  if(nextAction==='dodge'&&h.actionId&&h.actionId!=='basic'&&h.actionId!=='dodge'&&
      !h.pendingSpells?.length&&g.time>=h.actionEnd-.14){
    if(remaining(g,'dodge')||h.rootUntil>g.time)return false
    h.busyUntil=g.time
    return true
  }
  return false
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
export function triggerManual(g,action,point){
  if(action==='walk'||action==='attack'||action==='drink'){
    return manual(g,action,point)?'used':'failed'
  }
  const h=g.hero,prevBusy=h.busyUntil
  const cancelled=cancelRecovery(g,action)
  if(cancelled||!(h.busyUntil>g.time)){
    if(manual(g,action,point)){
      if(g.input)g.input.buffer=null
      return 'used'
    }
    if(cancelled)h.busyUntil=prevBusy
    return 'failed'
  }
  if(h.hp>0&&h.busyUntil>g.time&&h.busyUntil-g.time<=.24&&!(h.freezeUntil>g.time)){
    g.stop('手动接管')
    g.walk=null
    g.input.buffer={action,point:point?{x:point.x,y:point.y}:undefined,until:g.time+.18}
    return 'buffered'
  }
  return 'failed'
}
function control(g,dt){
  const {hero:h,input,target:e}=g
  if(input.buffer){
    const buf=input.buffer
    if(buf.until<g.time||h.hp<=0)input.buffer=null
    else{
      const prevBusy=h.busyUntil
      const cancelled=cancelRecovery(g,buf.action)
      if(cancelled||!(h.busyUntil>g.time)){
        if(buf.action==='dodge')g.target=null
        const fired=use(g,buf.action,buf.point)
        input.buffer=null
        if(fired)return
        if(cancelled)h.busyUntil=prevBusy
      }
    }
  }
  if((input.dx||input.dy)&&!input.attack&&h.busyUntil>g.time)cancelRecovery(g,'move')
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
  if(g.sfxQueue?.length){
    let i=0
    while(i<g.sfxQueue.length){
      const s=g.sfxQueue[i]
      if(s.time<=g.time){
        g.fxSound?.(s.kind,s.pan)
        g.sfxQueue.splice(i,1)
      }else i++
    }
  }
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
