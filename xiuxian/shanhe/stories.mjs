import {location} from './world.mjs'
import {dist,nearest} from './path.mjs'
import {makeBuilds} from './skills.mjs'
import {clearSpells} from './spells.mjs'
import {spawn} from './encounters.mjs'
import {settle} from '../src/gear.mjs'

// Fixed local objectives and interactions. The order is also used for the
// map marker, so a player returning from combat can always find the next step.
export const adventures={
  he:{relic:'grain',reward:'禾丰村医免费补满伤药',intro:'两队山贼截住了粮车。护住粮袋，再扶起陷进泥里的车轮。',steps:[
    [5,-6,'击退第一队山贼','bandit bandit bandit bandit archer'],
    [-10,-5,'击退增援','bandit bandit archer archer bandit bandit handler'],
    [2,0,'扶起车轮']]},
  sha:{relic:'blueprint',reward:'破甲剑胚 · 交给陆铁匠',intro:'商队被困峡口，甲俑挡住了绞盘。破盾，开闸，让车队过去。',steps:[
    [9,-3,'击破盾阵','guardian guardian guardian javelin javelin'],
    [-6,9,'击退沙将军','guardian javelin guardian general'],[7,0,'扳动绞盘']]},
  ze:{relic:'antidote',reward:'解毒药方 · 服药可清除中毒',intro:'药篓滚到了脚边，藤网后传出求救声。斩开藤蔓，赶走蛊师。',steps:[
    [-7,-4,'拾起药篓'],[4,-9,'斩断藤妖','vine vine vine spider spider'],
    [9,6,'击败蛊师','shaman shaman wasp wasp vine'],[5,4,'救下采药人']]},
  xue:{relic:'cold',reward:'御寒符 · 缩短冰冻时间',intro:'雪线下失了守军的消息。点燃三座烽台，引出狼骑统领。',steps:[
    [0,0,'点燃南烽台'],[-12,-9,'点燃西烽台'],[9,-14,'点燃北烽台'],
    [7,-6,'击退狼骑统领','rider raven leopard sentinel sentinel leopard']]},
  hai:{relic:'thunder',reward:'引雷法器 · 群体归剑或引爆时追加落雷',intro:'趁退潮登上搁浅的船，点亮三盏船灯。留神暗礁后的海寇。',steps:[
    [2,0,'登上沉船'],[-8,7,'掌舵灯'],[1,-7,'挂桅灯'],[11,5,'点亮船头灯'],
    [6,4,'击退海寇','pirate pirate pirate pirate merman merman admiral']]}
}
function next(g){
  const e=g.event,d=adventures[g.region],step=d.steps[e.index++]
  if(!step){
    const p=g.p,first=!p.relics.includes(d.relic)
    if(first)p.relics.push(d.relic)
    p.materials=Math.min(Number.MAX_SAFE_INTEGER,p.materials+(first?6:3))
    p.potions=3
    p.timers[e.anchor.id]=600
    g.say(g.map.event+' · '+(first?d.reward:'锻材 +3，伤药已补满'),'rare')
    g.event=null;g.save()
    return
  }
  const [dx,dy,name,group]=step
  const p=nearest(g.map,{x:e.anchor.x+dx,y:e.anchor.y+dy},12,v=>!g.safe(v)&&g.path(g.hero,v))
  e.title=name
  e.target={...(p||e.anchor),id:'objective',type:'objective',name}
  e.point=group?null:e.target
  if(group){
    const kinds=group.split(' ')
    // Reserve the encounter slots ahead of remote, non-hostile camps.
    const far=g.enemies.filter(m=>!m.aggro&&!m.event).sort((a,b)=>dist(g.hero,b)-dist(g.hero,a))
    const remove=far.slice(0,Math.max(0,g.enemies.length+kinds.length-40))
    g.enemies=g.enemies.filter(m=>!remove.includes(m))
    e.queue=kinds
    summonGroup(g)
  }
  g.say('奇遇 · '+name)
}
function summonGroup(g){
  const e=g.event,p=e.target
  while(e.queue?.length){
    const a=e.queue.length*2.4
    const point={x:p.x+Math.sin(a)*2.1,y:p.y+Math.cos(a)*2.1}
    if(!spawn(g,e.queue[0],point,g.map.min+3,{event:true,aggro:true}))break
    e.queue.shift()
  }
}
export function startEvent(g,anchor){
  if(g.event||g.p.timers[anchor.id]||g.auto?.active)return false
  g.event={anchor,index:0}
  next(g)
  return true
}
export function eventAction(g){
  const p=g.event?.point
  if(!p||g.auto?.active||dist(p,g.hero)>3.5)return false
  g.effects.push({kind:'heal',x:p.x,y:p.y,radius:1.7,start:g.time,duration:.75})
  next(g)
  return true
}
export function tickAdventure(g){
  const e=g.event
  if(!e)return
  if(dist(g.hero,e.anchor)>40){
    g.enemies=g.enemies.filter(m=>!m.event)
    g.event=null
    g.say('已走出事发地，回到现场可重试')
    return
  }
  if(e.queue?.length)summonGroup(g)
  if(!e.point&&!e.queue?.length&&!g.enemies.some(m=>m.event&&m.hp>0))next(g)
}
export function storyKill(g,e){
  const {p,map}=g
  if(g.mode!=='field'||map.id!=='he'||e.summon||e.event)return
  if(e.story==='wolf'){
    if(!p.chapter.thunder){
      p.chapter.thunder=true
      p.equipment.tassel??='thunder'
      g.say('桥头拾得雷纹穗 · 三击留印','rare')
      g.refresh()
    }
    const id=['grey','stripe'][e.index]
    if(id&&!p.defeated.includes(id))p.defeated.push(id)
  }
  if(e.story==='handler'&&e.kind==='handler'&&!p.handlerDead){
    p.handlerDead=true
    if(!p.defeated.includes('hunter'))p.defeated.push('hunter')
    g.say('哨声已息 · 沉剑潭援兵不再出现','rare')
  }
  if(e.kind==='horn'&&p.chapter.qi&&!p.cleared){
    settle(p,g.rng)
    g.say('沉剑潭已平 · 古剑在潭边，也可回村补领','rare')
  }
}
export function claim(g){
  const item=g.p.pendingSword
  if(!item)return false
  g.p.pendingSword=null
  g.give(item,true)
  g.save()
  return true
}
export function rematch(g){
  const p=g.p
  if(!p.chapter.returned||!p.cleared||g.auto?.active)return false
  claim(g)
  p.cleared=false;p.round=Math.min(Number.MAX_SAFE_INTEGER,p.round+1);p.defeated=[];p.handlerDead=false
  const ids=g.map.camps.filter(c=>c.story||c.boss).map(c=>c.id)
  for(const k in p.timers)if(ids.some(id=>k===id||k.startsWith(id+'-')))delete p.timers[k]
  g.enemies=g.enemies.filter(e=>!ids.includes(e.camp))
  g.say('第 '+p.round+' 周目 · 银杏岭哨声再起','rare')
  g.save()
  return true
}
export const slots=g=>g.lesson?.slots||g.p.builds[g.p.school].slots
export function endPractice(g){
  g.enemies=g.enemies.filter(e=>!e.dummy)
  g.lesson=g.practice=g.target=null
  clearSpells(g)
}
export function practice(g,p,lesson=false){
  if(g.auto?.active||g.mode!=='field')return false
  endPractice(g)
  g.walk=null
  const h=g.hero
  if(lesson){
    g.p.chapter.accepted=true
    g.p.chapter.rescued=true
    // Only the runtime bar changes. Saving, exporting and changing scene
    // always see the user's own build and equipment.
    const {slots}=makeBuilds(1)[g.p.school]
    g.lesson={slots,primed:false}
    const anchor=location(g.map,'dummy')
    h.x=anchor.x-1.6;h.y=anchor.y
    p=anchor
    g.say(g.p.school==='sword'?'按住 J 三连击留印，再按 K 归剑':'按 Q 使剑桩感电，再按 K 引雷爆','rare')
  }else if(dist(h,p)>2||dist(h,p)<.6){
    const pos=nearest(g.map,{x:p.x-1.6,y:p.y},2,v=>g.straight(v,p))
    if(pos){h.x=pos.x;h.y=pos.y}
  }
  h.dir=Math.atan2(p.y-h.y,p.x-h.x)
  g.practice={x:p.x,y:p.y,id:'practice-post',kind:'dummy',rig:'post',dummy:true,
    name:lesson?'引气剑桩':'试剑桩',level:1,dir:0,hp:99999,maxHp:99999,home:p}
  g.enemies.push(g.practice)
  g.save()
  return true
}
export function trainingHit(g,source){
  const {p,hero:h,lesson:l}=g
  if(!l)return
  const sword=p.school==='sword'
  if(sword?source==='basic'&&h.step===3:source==='t0')l.primed=true
  if(l.primed&&source===(sword?'s1':'t2'))l.done=true
}
export function tickPractice(g){
  if(g.lesson?.done){
    const {p}=g
    p.chapter.qi=p.chapter.thunder=true
    p.equipment.tassel??='thunder'
    p.lastSafe=p.checkpoint='forge'
    if(!p.explored.includes('forge'))p.explored.push('forge')
    g.refresh()
    g.hero.hp=g.hero.maxHp
    endPractice(g)
    g.save()
    g.say('引气入体 · 沉剑潭开闸，按 C 查看内观','rare')
  }else if(g.practice&&dist(g.hero,g.practice)>8)endPractice(g)
}
export function objective(g){
  if(g.event)return g.event.target
  const {map,p,lesson}=g
  if(g.mode!=='field')return location(map,'leave')
  if(lesson)return {...g.practice,name:p.school==='sword'?'按住 J 三击留印，K 归剑':'Q 掌心连雷，K 引雷爆'}
  if(g.region!=='he')return location(map,p.relics.includes(adventures[g.region].relic)?map.secret:'event-'+g.region)
  const id=!p.chapter.accepted?'smith':!p.chapter.qi?'ling':!p.cleared?'boss-he':!p.chapter.returned?'smith':'trial'
  const text={smith:p.cleared?'向陆铁匠报平安':'与陆铁匠交谈',ling:'旧铸剑坊 · 寻阿绫','boss-he':'沉剑潭 · 讨伐雷角兽',trial:p.cultivation.floors>=18?'问心台 · 十八重已破':'问心台 · 第 '+(p.cultivation.floors+1)+' 重'}
  return {...location(map,id),name:text[id]}
}
