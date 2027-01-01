import {dist,nearest} from './path.mjs'
import {location} from './world.mjs'
import {eventAction,startEvent,practice,claim,rematch,endPractice} from './stories.mjs'
import {shoals,crossShoal} from './tide.mjs'
import {swordName} from '../src/gear.mjs'

export const gradeName=['凡品','灵品','玄品','地品','天品','仙品']
export const treasureName={grain:'禾丰粮车',blueprint:'破甲剑胚',antidote:'解毒药方',cold:'御寒符',thunder:'引雷法器','blade-forged':'破甲剑已铸成'}
export const npcKind={supply:'trader',smith:'smith',story:'ling',sword:'guard',thunder:'ling'}
export const springInterval=30
const springKey=g=>'spring-'+g.region
export const springRemaining=g=>g.p.timers[springKey(g)]||0
export function characters(map){
  const npcs=map.pois.filter(p=>npcKind[p.type]).map(p=>({
    ...p,kind:npcKind[p.type],dir:1.35
  }))
  for(const p of map.pois)if(p.type==='practice')npcs.push({...p,kind:'post',rig:'post',dir:1.57})
  if(map.id==='he'){
    for(const [x,y,kind] of [[386,339,'guard'],[398,339,'guard'],[388,218,'guard'],[371,321,'trader'],[417,321,'trader'],[395,350,'trader'],[380,278,'guard'],[137,450,'guard']]){
      const p=nearest(map,{x,y})
      if(p)npcs.push({...p,kind,dir:1.8,origin:p})
    }
  }
  return npcs
}
export function tickVillages(g){
  const {p,map,hero:h}=g
  if(map.mode!=='field')return
  for(const n of g.npcs){
    if(n.rig==='post'||dist(h,n)>22)continue
    if(n.id==='citySmith'&&g.time>=(g.nextHammer??0)&&dist(h,n)<15){
      g.sound('hammer')
      g.nextHammer=g.time+4.2
    }
    if(n.origin){
      const d=Math.sin(g.time*.42+n.origin.x)*3.2
      const dest={x:n.origin.x+d,y:n.origin.y}
      n.moving=Math.abs(n.x-dest.x)>.03&&g.straight(n,dest)
      if(n.moving){
        n.dir=dest.x>n.x?0:Math.PI
        n.x=dest.x
      }
    }else if(dist(h,n)<5)n.dir=Math.atan2(h.y-n.y,h.x-n.x)
  }
  for(const q of map.pois){
    if(dist(h,q)>(q.type==='station'?9:5))continue
    if(!p.explored.includes(q.id)){
      p.explored.push(q.id)
      if(q.type==='station')g.say('驿站已点亮 · '+q.name,'rare')
      if(q.type==='secret')g.say('发现秘境 · '+q.name,'rare')
      if(q.type==='event'&&!g.event&&!p.timers[q.id])g.say(q.name+' · 按 F 查看')
      if(q.id==='market')g.say('小贩喊道「新到的灵草，伤药补足再出城！」')
      g.save()
    }
    if(q.type==='station'&&p.lastSafe!==q.id){
      p.lastSafe=q.id
      if(['forge','village'].includes(q.id))p.checkpoint=q.id
      g.save()
    }
  }
}
export function pointsOfInterest(g){
  const {map,p}=g
  let points=map.id==='yan'?[...map.pois,...shoals(g)]:map.pois
  if(g.event?.point)points=[g.event.point,...points]
  if(map.id==='he'&&p.pendingSword){
    const q=location(map,'boss-he')
    points=[{...q,id:'loot',type:'loot',name:'雷纹古剑'},...points]
  }
  return points
}
const reach=q=>q.type==='objective'?3.5:q.type==='shoal'?2:4.4
export function nearestInteraction(g){
  const {p,hero:h}=g
  let d=Infinity,result
  for(const q of pointsOfInterest(g)){
    if(q.type==='boss'||q.type==='landmark'&&!['stoneBridge','sentry'].includes(q.id))continue
    const range=dist(h,q)
    if(range>reach(q)||!g.visible(h,q))continue
    if(q.id==='objective'&&range<3.5||q.type==='loot'&&range<3.5)return q
    const score=range+(q.type==='station'?5:0)+(q.minor?1:0)
    if(score>=d||q.type==='wind'&&p.chapter.wind||q.minor&&p.timers[q.id])continue
    d=score;result=q
  }
  return result
}
function rest(g,q){
  const {p,hero:h}=g
  h.hp=h.maxHp
  const full=q.id==='farmer'&&p.relics.includes('grain')
  p.potions=Math.max(p.potions,full?3:2)
  h.poisonUntil=0
  g.sound('heal')
  g.say(full?'粮车之恩，村医为你补满了伤药':'气血已满 · 伤药 '+p.potions+' 瓶')
}
function smith(g,q,choice){
  const {p}=g
  if(choice==='forge'&&p.materials>=10){
    const item=g.drop('elite')
    if(!item)return false
    item.tier=g.rng()<.35?2:1
    p.materials-=10
    g.give(item,true)
    g.say('锻成 '+swordName(item),'rare')
    g.sound('hammer')
    return true
  }
  if(q.id!=='smith')return false
  if(choice==='accept'&&!p.chapter.accepted){
    p.chapter.accepted=true
    p.potions=Math.min(3,p.potions+1)
    g.say('陆铁匠所托 · 前往北面的旧铸剑坊')
  }else if(choice==='report'&&p.cleared&&!p.chapter.returned){
    claim(g)
    p.chapter.returned=true
    rest(g,q)
    g.say('父女团聚 · 问心台已开启','rare')
  }else if(choice==='claim')return claim(g)
  else if(choice==='restart')return rematch(g)
  else if(choice==='blade'&&p.relics.includes('blueprint')&&!p.relics.includes('blade-forged')){
    p.relics.push('blade-forged')
    g.give({id:'caravan-blade',pierce:true,echo:false,tier:3,affix:1,roll:3},true)
    g.say('破甲剑已入行囊 · 正面击破盾阵','rare')
    g.sound('hammer')
  }else return false
  return true
}
function gather(g,q){
  const p=g.p
  if(p.timers[q.id])return false
  if(q.type==='chest'){
    p.materials=Math.min(Number.MAX_SAFE_INTEGER,p.materials+3)
    g.say('寻得锻材 ×3')
  }else if(q.type==='herb'){
    const potions=q.id==='herbs'?3:1
    p.potions=Math.min(3,p.potions+potions)
    g.say('采到灵草 · 伤药 '+p.potions+' 瓶')
  }else{
    g.hero.hp=g.hero.maxHp;g.say('篝火暖身 · 气血已满')
  }
  p.timers[q.id]=120
  return true
}
export function interact(g,id,choice){
  if(g.auto?.active)return false
  const q=id?pointsOfInterest(g).find(p=>p.id===id):nearestInteraction(g)
  if(!q||dist(g.hero,q)>reach(q)||!g.visible(g.hero,q))return false
  const {p}=g
  const manual=['shoal','loot','wind','chest','campfire','herb','practice','objective'].includes(q.type)
  if(!choice&&!manual){
    g.open=q
    return true
  }
  let done=true
  switch(q.type){
    case 'objective':done=eventAction(g);break
    case 'shoal':
      done=crossShoal(g,q)
      if(!done)g.say('等招式结束或解除束缚，再踏石入阵')
      break
    case 'event':done=choice==='begin'&&startEvent(g,q);break
    case 'loot':done=claim(g);break
    case 'story':done=choice==='learn'&&!p.chapter.qi&&practice(g,q,true);break
    case 'smith':done=smith(g,q,choice);break
    case 'station':case 'supply':case 'spring':
      if(choice==='rest'&&g.mode==='field')rest(g,q)
      else if(choice==='rest'&&g.mode==='secret'&&!springRemaining(g)){
        g.hero.hp=g.hero.maxHp;p.timers[springKey(g)]=springInterval
        g.say('泉水回春');g.sound('heal')
      }else done=false
      break
    case 'herb':case 'chest':case 'campfire':done=gather(g,q);break
    case 'wind':
      if(p.chapter.wind)return false
      p.chapter.wind=true
      p.equipment.tassel??='wind'
      g.refresh()
      g.say('漆木匣中藏着一枚回风穗','rare')
      break
    case 'practice':
      if(g.practice)endPractice(g)
      else done=practice(g,q)
      break
    default:done=false
  }
  if(done)g.save()
  return !!done
}
