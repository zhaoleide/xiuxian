import {decode} from '../src/save.mjs'
import {initiate,stats,ascend,arts} from '../src/growth.mjs'
import {rollDrop,rollSword,parseSword} from '../src/gear.mjs'
import {makeBuilds,skill,learn} from './skills.mjs'

export const inventoryLimit=1500
const levelCap=60
const legacyLevels=[5,10,16,22,28,34,40,46,52]
const defaultName='陆青舟'
const relicIds=new Set(['grain','blueprint','blade-forged','antidote','cold','thunder'])
const shanheFields=['level','xp','school','builds','materials','relics','explored','lastSafe',
  'timers','config','elapsed','serial','locked','overflow']

function extend(old,name=defaultName){
  const level=old.chapter.qi?legacyLevels[old.cultivation.rank]:1
  const builds=makeBuilds(level)
  builds.sword.art=old.cultivation.art
  return {...old,name,level,xp:0,school:'sword',builds,materials:0,relics:[],
    explored:old.checkpoint==='forge'?['village','forge']:['village'],lastSafe:old.checkpoint,
    timers:{},config:{radius:30,threshold:45,salvage:false,difficulty:0,avoidBoss:true},
    elapsed:0,serial:0,locked:[],overflow:[]}
}
export function newProfile(){
  return extend({hp:100,potions:2,round:1,handlerDead:false,cleared:false,checkpoint:'village',
    cultivation:initiate(),chapter:{accepted:false,rescued:false,qi:false,wind:false,thunder:false,returned:false},
    inventory:[],pendingSword:null,equipment:{tassel:null,sword:null},defeated:[]})
}

const valid=ok=>{if(!ok)throw Error('存档数据无效')}
const count=n=>Number.isSafeInteger(n)&&n>=0
const seconds=n=>Number.isFinite(n)&&n>=0
const label=s=>typeof s==='string'&&s.trim().length>0
function list(a){
  valid(Array.isArray(a)&&a.every(label)&&new Set(a).size===a.length)
  return [...a]
}
function build(data,school,level){
  const {slots,priority,art}=data??{}
  valid(Array.isArray(slots)&&slots.length===6&&slots.every(id=>id===null||
    skill(id)?.school===school&&skill(id).level<=level))
  const assigned=slots.filter(Boolean)
  valid(new Set(assigned).size===assigned.length)
  valid(Array.isArray(priority)&&priority.length===6&&new Set(priority).size===6&&
    priority.every(i=>count(i)&&i<6)&&count(art)&&arts[art])
  return {slots:[...slots],priority:[...priority],art}
}
function settings(data){
  const {radius,threshold,salvage,difficulty,avoidBoss,salvageTier}=data??{}
  valid([15,30,50].includes(radius)&&count(threshold)&&threshold<=100&&
    [0,1,2].includes(difficulty)&&typeof salvage==='boolean'&&typeof avoidBoss==='boolean'&&
    (salvageTier===undefined||[0,1,2,3].includes(salvageTier)))
  return salvageTier!==undefined
    ?{radius,threshold,salvage,difficulty,avoidBoss,salvageTier}
    :{radius,threshold,salvage,difficulty,avoidBoss}
}

// Keep the V2 codec authoritative for the chapter, equipment, pending sword and realm gates.
function baseProfile(raw){
  const old=decode(raw)
  // V2 repeats the final encounter but records each additional clear.
  valid(old.potions<=3)
  return old
}
// Select only persistent fields so the runtime (including any circular references) stays out.
function snapshot(p){
  const {hp,potions,round,handlerDead,cleared,checkpoint,cultivation,chapter,inventory,
    pendingSword,equipment,defeated,name,level,xp,school,materials,lastSafe,timers,elapsed,serial}=p
  const old=baseProfile(JSON.stringify({version:2,hp,potions,round,handlerDead,cleared,checkpoint,
    cultivation,chapter,inventory,pendingSword,equipment,defeated}))
  valid(label(name)&&count(level)&&level>=1&&level<=levelCap&&count(xp)&&
    (level===levelCap?xp===0:xp<needXP(level))&&count(materials)&&count(serial)&&seconds(elapsed))
  valid(['sword','thunder'].includes(school))
  const builds={sword:build(p.builds?.sword,'sword',level),thunder:build(p.builds?.thunder,'thunder',level)}
  valid(builds[school].art===old.cultivation.art)
  valid(typeof lastSafe==='string'&&/^(village|forge|farm|city|harbor|(post|retreat)-(sha|ze|xue|hai))$/.test(lastSafe))
  valid(timers&&typeof timers==='object'&&!Array.isArray(timers)&&
    Object.entries(timers).every(([id,t])=>label(id)&&seconds(t)))
  const locked=list(p.locked),ids=new Set(old.inventory.map(s=>s.id))
  valid(locked.every(id=>ids.has(id))&&Array.isArray(p.overflow))
  if(old.pendingSword)ids.add(old.pendingSword.id)
  const overflow=p.overflow.map(s=>{
    const item=parseSword(s)
    valid(!ids.has(item.id))
    ids.add(item.id)
    return item
  })
  const relics=list(p.relics)
  valid(relics.every(id=>relicIds.has(id)))
  return {...old,name,level,xp,school,builds,materials,relics,explored:list(p.explored),
    lastSafe,timers:{...timers},config:settings(p.config),elapsed,serial,locked,overflow}
}
export function parseProfile(raw,expectedVersion){
  try{
    const data=JSON.parse(raw)
    valid(expectedVersion===undefined||data.version===expectedVersion)
    if(data.version===3)return snapshot(data)
    // The old decoder ignores unknown fields. A damaged version digit must
    // never make it silently discard Shanhe progress during file import.
    valid(!shanheFields.some(field=>Object.hasOwn(data,field)))
    return extend(baseProfile(raw),label(data.name)?data.name:defaultName)
  }catch{throw Error('存档损坏或版本不兼容')}
}
export function encodeProfile(p){
  return JSON.stringify({version:3,...snapshot(p)})
}

// A short initiation stretch gets both schools through their first seven moves.
export const needXP=level=>level<8?130+50*(level-1):850+45*(level-8)
export function gainXP(g,amount,regionMax){
  const {p}=g,before=p.level
  if(before>=levelCap||!Number.isFinite(amount)||amount<=0)return 0
  const over=before-regionMax
  let gain=Math.max(1,Math.round(amount*(over>5?.1:over>0?.5:1)))
  p.xp+=gain
  while(p.level<levelCap&&p.xp>=needXP(p.level)){
    p.xp-=needXP(p.level)
    p.level++
  }
  if(p.level===levelCap){
    gain-=p.xp
    p.xp=0
  }
  if(p.level!==before){
    learn(g)
    updateStats(g)
  }
  return gain
}
export function updateStats(g){
  const {p,hero}=g
  p.builds[p.school].art=p.cultivation.art
  const {maxHp,power,crit,recall,guard}=stats(p)
  // 山河篇的基础暴击从共用的 3.5% 提至 10%，境界、心法和武器照常叠加。
  g.stats={power:power+(p.level-1)*.01,crit:crit+.065,recall,guard}
  hero.maxHp=maxHp+p.level-1
  hero.hp=Math.min(hero.hp,hero.maxHp)
}
export function advanceRealm(g){
  if(!ascend({...g.p,hero:g.hero}))return false
  updateStats(g)
  g.hero.hp=g.hero.maxHp
  return true
}

function ownsSword(p,id){
  return p.pendingSword?.id===id||p.inventory.some(s=>s.id===id)||p.overflow.some(s=>s.id===id)
}
export function dropSword({p,rng},source){
  // rollDrop appends to its argument. Keep that side effect out of the actual bag.
  const item=source==='boss'?rollSword(p.round,rng):
    rollDrop({round:p.round,inventory:[]},{id:p.serial+1,kind:'wolf',elite:source==='elite'},rng)
  if(!item)return null
  do{
    p.serial=p.serial===Number.MAX_SAFE_INTEGER?1:p.serial+1
    item.id='shanhe-'+p.serial
  }while(ownsSword(p,item.id))
  return item
}

const protectedSword=id=>id==='caravan-blade'||/^(sword|trial)-\d+$/.test(id)
const value=item=>(item.tier??0)+1
export function swordScore(s){
  return !s?0:((s.tier??0)+1)*100+(s.roll??0)*12+(s.pierce&&s.echo?35:0)+(s.affix===1||s.affix===4?8:4)
}
export function awardSword({p},item,protect=false){
  if(ownsSword(p,item.id))return 'duplicate'
  const maxTier=p.config.salvageTier??1
  if(p.config.salvage&&!protect&&!protectedSword(item.id)&&(item.tier||0)<=maxTier){
    p.materials=Math.min(Number.MAX_SAFE_INTEGER,p.materials+value(item))
    return 'salvaged'
  }
  if(p.inventory.length>=inventoryLimit){
    p.overflow.push(item)
    return 'overflow'
  }
  p.inventory.push(item)
  return 'kept'
}
export function takeOverflow(p){
  const count=Math.min(p.overflow.length,Math.max(0,inventoryLimit-p.inventory.length))
  p.inventory.push(...p.overflow.splice(0,count))
  return count
}
export function destroySword(p,id){
  if(protectedSword(id)||p.locked.includes(id)||p.equipment.sword?.id===id)return 0
  const i=p.inventory.findIndex(s=>s.id===id)
  if(i<0)return 0
  const gain=value(p.inventory.splice(i,1)[0])
  p.materials=Math.min(Number.MAX_SAFE_INTEGER,p.materials+gain)
  return gain
}
export function destroyBelow(p,maxTier){
  const keep=[],eqId=p.equipment.sword?.id
  let count=0,materials=0
  for(const s of p.inventory){
    if(protectedSword(s.id)||p.locked.includes(s.id)||s.id===eqId||(s.tier||0)>maxTier){
      keep.push(s)
    }else{
      count++
      materials+=value(s)
    }
  }
  if(count){
    p.inventory=keep
    p.materials=Math.min(Number.MAX_SAFE_INTEGER,p.materials+materials)
  }
  return {count,materials}
}
