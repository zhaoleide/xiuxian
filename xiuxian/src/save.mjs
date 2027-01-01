import {parseSword as sword} from './gear.mjs'
import {initiate,realms,arts} from './growth.mjs'

const key='tingleidu.v2', legacy='tingleidu.v1'
const flags=['accepted','rescued','qi','thunder','wind','returned']

function requireValue(ok){
  if(!ok)throw Error('存档数据无效')
}
function advancement(d){
  if(d.version===1)return initiate()
  const {rank,art,essence,floors}=d.cultivation??{}
  requireValue(Number.isInteger(rank)&&realms[rank]&&Number.isInteger(art)&&arts[art]&&
    Number.isSafeInteger(essence)&&essence>=0&&Number.isSafeInteger(floors)&&floors>=0&&
    (rank===0||d.chapter.qi&&floors>=realms[rank][2]))
  return {rank,art,essence,floors}
}
function snapshot(d){
  requireValue([1,2].includes(d?.version) && Number.isSafeInteger(d.round) && d.round>=1 &&
    Number.isSafeInteger(d.potions) && d.potions>=0 && Number.isFinite(d.hp) && d.hp>=0 &&
    ['forge','village'].includes(d.checkpoint) && typeof d.handlerDead==='boolean' &&
    typeof d.cleared==='boolean')
  requireValue(Array.isArray(d.defeated) && d.defeated.every(id=>typeof id==='string') &&
    Array.isArray(d.inventory) && flags.every(f=>typeof d.chapter?.[f]==='boolean') &&
    [null,'wind','thunder'].includes(d.equipment?.tassel))
  const inventory=d.inventory.map(sword)
  const ids=new Set(inventory.map(s=>s.id))
  const pendingSword=d.pendingSword===null?null:sword(d.pendingSword)
  requireValue(ids.size===inventory.length && (!pendingSword || (d.cleared && !ids.has(pendingSword.id))))
  const equipped=d.equipment.sword===null?null:sword(d.equipment.sword)
  requireValue(!equipped || inventory.some(s=>JSON.stringify(s)===JSON.stringify(equipped)))
  return {cultivation:advancement(d),round:d.round,handlerDead:d.handlerDead,cleared:d.cleared,potions:d.potions,
    checkpoint:d.checkpoint,inventory,pendingSword,equipment:{tassel:d.equipment.tassel,sword:equipped},
    chapter:Object.fromEntries(flags.map(f=>[f,d.chapter[f]])),defeated:[...d.defeated],hp:d.hp}
}

function read(storage,slot=key){
  try{return storage.getItem(slot)}
  catch{throw Error('无法读取存档，请检查浏览器存储权限')}
}
function backup(storage,raw,source=key){
  try{
    let slot=source+'.corrupt'
    for(let i=1;;i++){
      const old=storage.getItem(slot)
      if(old===raw)return
      if(old===null){
        storage.setItem(slot,raw)
        return
      }
      slot=source+'.corrupt.'+i
    }
  }catch{throw Error('保存失败：旧存档备份失败，原档已保留')}
}

export function load(storage){
  const current=read(storage)
  const source=current===null?legacy:key
  const raw=current??read(storage,legacy)
  if(raw===null)return null
  try{return decode(raw)}
  catch{
    backup(storage,raw,source)
    throw Error('存档损坏或版本不兼容，原档已备份')
  }
}
export function decode(raw){return snapshot(JSON.parse(raw))}
export function encode(w){
  const data=snapshot({...w,version:2,cultivation:w.cultivation??initiate(),hp:w.hero.hp})
  return JSON.stringify({version:2,...data})
}
export function save(w,storage){
  const raw=read(storage)
  if(raw!==null){
    try{decode(raw)}
    catch{backup(storage,raw)}
  }
  try{storage.setItem(key,encode(w))}
  catch{throw Error('保存失败，请检查存档数据和浏览器存储空间')}
}
