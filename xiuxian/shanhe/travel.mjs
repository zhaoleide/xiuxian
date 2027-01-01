import {regions,region,location,station} from './world.mjs'
import {dist} from './path.mjs'
import {clearSpells} from './spells.mjs'
import {characters,tickVillages} from './activities.mjs'
import {beginWaves,retryRound} from './secrets.mjs'
import {beginTrial} from './trials.mjs'
import {autoDeath} from './auto.mjs'

export const regionOf=id=>regions.find(r=>id==='post-'+r.id||id==='retreat-'+r.id)?.id||'he'
export const fighting=g=>g.time-g.lastFight<5||g.enemies.some(e=>e.hp>0&&e.aggro&&!e.dummy)
function purge(g){
  const h=g.hero
  g.enemies=[];g.hazards=[];g.effects=[]
  g.walk=g.target=g.practice=g.lesson=g.event=g.open=null
  Object.assign(h,{moving:false,freezeUntil:0,rootUntil:0,slowUntil:0,poisonUntil:0,detour:null,flash:0})
  clearSpells(g)
}
export function enter(g,id,anchor,fromLoad=false){
  const map=region(id)
  const q=location(map,anchor||map.start)
  if(!q)return false
  if(g.auto?.active)g.stop('换区')
  purge(g)
  Object.assign(g,{map,region:map.region,mode:map.mode,secret:null,trial:null,npcs:characters(map),scan:0,
    respawn:0,arrival:g.time,epoch:g.epoch+1})
  Object.assign(g.hero,{x:q.x,y:q.y,dir:id==='he'?1.94:-1.57})
  if(fromLoad&&q.id==='village'&&!g.p.chapter.accepted){g.hero.x-=1;g.hero.y-=1}
  tickVillages(g)
  if(!fromLoad)g.save()
  return true
}
export function startSecret(g,difficulty=0){
  const m=g.map
  if(m.mode!=='field'||![0,1,2].includes(difficulty)||dist(g.hero,location(m,m.secret))>4.4)return false
  enter(g,m.secret)
  beginWaves(g,difficulty)
  g.say(m.realm+' · 按 T 开启连续修炼','autoHint')
  g.save()
  return true
}
export function startTrial(g){
  const entrance=location(g.map,'trial')
  if(!g.p.chapter.returned||g.p.cultivation.floors>=18||!entrance||dist(g.hero,entrance)>4.4)return false
  enter(g,'trial')
  beginTrial(g)
  g.say('问心台 · '+g.trial.name+'  '+g.trial.rule,'rare')
  return true
}
export function travel(g,id){
  const exit=location(g.map,id)
  if(exit?.type!=='exit'||dist(g.hero,exit)>4.4||!g.visible(g.hero,exit))return false
  return enter(g,exit.to,exit.returnId)
}
export function travelHome(g){
  if(g.mode==='field')return false
  const home=g.region
  return enter(g,home,g.mode==='secret'?g.map.id:'trial')
}
export function teleport(g,id){
  if(g.mode!=='field'||g.lesson||fighting(g)||!g.p.explored.includes(id))return false
  const dest=regionOf(id)
  if(location(region(dest),id)?.type!=='station')return false
  return enter(g,dest,id)
}
export function retreat(g){
  const q=station(g.map,g.hero)
  g.hero.hp=g.hero.maxHp
  g.p.potions=Math.max(1,g.p.potions)
  enter(g,g.region,q.id)
  g.say('回到'+q.name+' · 已调息','rare')
}
export function fall(g){
  if(g.mode==='secret'){
    const retry=g.auto?.active&&autoDeath(g)
    purge(g)
    g.hero.hp=g.hero.maxHp
    g.p.potions=3
    g.hero.x=24;g.hero.y=34
    g.secret.resting=true;g.secret.failed=true
    g.respawn=retry?g.time+3:0
    g.say(retry?'战败 · 三秒后从本轮第一波重试':'战败 · 可降低难度或离开秘境','rare')
  }else if(g.mode==='trial'){
    g.hero.hp=g.hero.maxHp
    travelHome(g)
    g.say('问心未过 · 可重新挑战本重','rare')
  }else{
    if(g.auto?.active)autoDeath(g)
    retreat(g)
  }
  g.save()
}
export function revive(g){
  g.respawn=0
  g.secret.failed=false
  retryRound(g)
}
