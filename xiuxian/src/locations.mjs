import {maps,position} from './terrain.mjs'

export function populate(w){
  const zone=w.zone, ch=w.chapter
  const at=(x,y)=>position(zone,[x,y])
  w.places=[];w.enemies=[];w.npcs=[]
  function place(id,name,x,y,kind='exit',to=null,start=null){
    const obj={id,name,pos:at(x,y),kind,to,start}
    if(kind==='npc'){obj.dir=0;w.npcs.push(obj)}
    else w.places.push(obj)
  }
  function road(to,x,y,start,name=maps[to][0]){
    place(to,name,x,y,'exit',to,start)
  }
  function enemy(id,kind,x,y,hp){
    if(w.defeated.includes(id))return
    const elite=id==='mill2'||w.round>1&&['stripe','hunter','mill1'].includes(id)
    const scale=1+Math.min(8,w.round-1)*(kind==='boss'?.22:.16)
    hp=Math.round(hp*scale*(elite?1.3:1))
    w.enemies.push({id,kind,hp,elite,maxHp:hp,pos:at(x,y),dir:-1.1})
  }
  if(zone==='arena')return
  if(zone==='village'){
    place('smith','陆铁匠',28,37,'npc')
    road('bridge',78,20)
    if(ch.qi)road('forge',51,77,[26,71],'后山小径')
    if(w.cleared)place('lingHome','阿绫',35,36,'npc')
    if(ch.returned)place('trial','问心台',45,64,'spot')
    if(ch.returned)place('practice','试剑坪',64,55,'spot')
  }else if(zone==='bridge'){
    road('village',10,70,[66,32])
    road('fork',87,21)
    enemy('grey','wolf',46,47,60);enemy('stripe','wolf',65,54,64)
  }else if(zone==='fork'){
    road('bridge',9,50,[76,34])
    road('mill',88,81)
    road('forge',59,24,undefined,'山道 · 剑坊')
    if(!w.handlerDead)enemy('hunter','handler',48,36,100)
    enemy('ginkgo','wolf',54,59,68)
  }else if(zone==='mill'){
    road('fork',10,42,[76,65])
    road('forge',91,47)
    if(!ch.wind)place('chest','漆木匣',77,46,'spot')
    enemy('mill1','wolf',48,56,62);enemy('mill2','wolf',67,52,60)
  }else if(zone==='forge'){
    road('fork',9,52,[48,37])
    road('mill',31,75,[81,48])
    if(!w.cleared)place('ling','阿绫',48,36,'npc')
    else place('hearth','铸剑炉',48,36,'spot')
    if(ch.qi){
      road('pool',91,44)
      road('village',64,76,[47,64],'小径回村')
    }
  }else{
    road('forge',10,48,[78,52])
    if(!w.cleared)enemy('boss','boss',68,46,430)
    if(w.pendingSword)place('loot','雷纹古剑',56,51,'spot')
  }
}
export function objective(w){
  const ch=w.chapter
  switch(w.zone){
    case 'arena':return ['trialHelp','第 '+w.trial.floor+' 重　·　第 '+w.trial.wave+' / '+w.trial.count+' 阵']
    case 'village':return w.cleared?(ch.returned?['trial','问心台试炼']:['smith','向铁匠报平安']):
      ch.qi?['forge','经小径前往剑坊']:ch.accepted?['bridge','过桥寻人']:['smith','与铁匠交谈']
    case 'bridge':return ['fork','循锤声入山']
    case 'fork':return ['forge',w.handlerDead?'前往铸剑坊':'上山追哨声，或绕行水磨']
    case 'mill':return ch.wind?['forge','前往铸剑坊']:['chest','查看水车下的木匣']
    case 'forge':return w.cleared?['village','回村报平安']:ch.qi?['pool','深入沉剑潭']:['ling',w.training?'留印后按右键收剑':'寻找阿绫']
    case 'pool':return !w.cleared?['boss','击败雷角兽']:w.pendingSword?['loot','拾取古剑']:['forge','返回铸剑坊']
  }
}
