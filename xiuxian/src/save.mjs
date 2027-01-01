const key='tingleidu.v1'
const flags=['accepted','rescued','qi','thunder','wind','returned']

function requireValue(ok){
  if(!ok)throw Error('存档数据无效')
}
function sword(value){
  requireValue(typeof value?.id==='string' && value.id.length &&
    typeof value.pierce==='boolean' && typeof value.echo==='boolean')
  return {id:value.id,pierce:value.pierce,echo:value.echo}
}
function snapshot(d){
  requireValue(d?.version===1 && Number.isSafeInteger(d.round) && d.round>=1 &&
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
  requireValue(!equipped || inventory.some(s=>s.id===equipped.id &&
    s.pierce===equipped.pierce && s.echo===equipped.echo))
  return {round:d.round,handlerDead:d.handlerDead,cleared:d.cleared,potions:d.potions,
    checkpoint:d.checkpoint,inventory,pendingSword,equipment:{tassel:d.equipment.tassel,sword:equipped},
    chapter:Object.fromEntries(flags.map(f=>[f,d.chapter[f]])),defeated:[...d.defeated],hp:d.hp}
}

function read(storage){
  try{return storage.getItem(key)}
  catch{throw Error('无法读取存档，请检查浏览器存储权限')}
}
function backup(storage,raw){
  try{
    let slot=key+'.corrupt'
    for(let i=1;;i++){
      const old=storage.getItem(slot)
      if(old===raw)return
      if(old===null){
        storage.setItem(slot,raw)
        return
      }
      slot=key+'.corrupt.'+i
    }
  }catch{throw Error('保存失败：旧存档备份失败，原档已保留')}
}

export function load(storage){
  const raw=read(storage)
  if(raw===null)return null
  try{return snapshot(JSON.parse(raw))}
  catch{
    backup(storage,raw)
    throw Error('存档损坏或版本不兼容，原档已备份')
  }
}
export function save(w,storage){
  const raw=read(storage)
  if(raw!==null){
    try{snapshot(JSON.parse(raw))}
    catch{backup(storage,raw)}
  }
  try{
    const data=snapshot({...w,version:1,hp:w.hero.hp})
    storage.setItem(key,JSON.stringify({version:1,...data}))
  }catch{throw Error('保存失败，请检查存档数据和浏览器存储空间')}
}
