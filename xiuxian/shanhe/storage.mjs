import {parseProfile,encodeProfile} from './profile.mjs'

const key='tingleidu.v3',lease=key+'.lease'
const leaseMs=12000
const lastWritten=new WeakMap()

function read(storage,k){
  try{return storage.getItem(k)}
  catch{throw Error('无法读取存档，请检查浏览器存储权限')}
}
function put(storage,k,raw){
  try{storage.setItem(k,raw)}
  catch{throw Error('保存失败，请检查存储权限和剩余空间，可先导出当前进度')}
}
function manual(i){
  if(![1,2,3].includes(i))throw Error('请指定第一至第三卷')
  return '.manual.'+i
}
function load(storage,suffix){
  // A present but unreadable snapshot must never silently roll back to an older save.
  for(const version of [3,2,1]){
    const raw=read(storage,'tingleidu.v'+version+suffix)
    if(raw!==null)return parseProfile(raw,version)
  }
  return null
}
export const readProfile=storage=>load(storage,'')
export const readSlot=(storage,i)=>load(storage,manual(i))

function preserve(storage,k){
  const raw=read(storage,k)
  // Avoid decoding a full bag twice per auto-save. Always re-read the slot in
  // case another tab changed it, and only trust the exact text we last wrote.
  if(raw===null||raw===lastWritten.get(storage))return
  try{parseProfile(raw,3);return}
  catch{
    for(let i=0;;i++){
      const backup=k+'.corrupt'+(i?'.'+i:'')
      const previous=read(storage,backup)
      if(previous===raw)return
      if(previous!==null)continue
      try{put(storage,backup,raw)}
      catch{throw Error('旧存档备份失败，原档已保留，请先导出当前进度')}
      return
    }
  }
}
function save(storage,k,p,owner,nowMs){
  function checkOwner(){
    if(owner!==undefined&&!owns(storage,owner,nowMs))throw Error('存档已由其他标签页接管，请先导出当前进度')
  }
  checkOwner()
  const raw=encodeProfile(p)
  preserve(storage,k)
  checkOwner()
  put(storage,k,raw)
  lastWritten.set(storage,raw)
}
export const writeProfile=(storage,p,owner,nowMs)=>save(storage,key,p,owner,nowMs)
export const writeSlot=(storage,i,p,owner,nowMs)=>save(storage,key+manual(i),p,owner,nowMs)

// Browser Web Locks serialize active sessions. The short local lease also lets a
// suspended tab detect another tab's takeover before resuming simulation or saving.
function current(storage){
  const raw=read(storage,lease)
  if(raw===null)return null
  try{
    const data=JSON.parse(raw)
    if(typeof data?.owner==='string'&&data.owner&&Number.isFinite(data.expires))return data
  }catch{/* A torn lease carries no progress and can be reclaimed. */}
  return null
}
export function owns(storage,owner,nowMs=Date.now()){
  const held=current(storage)
  return !!held&&held.owner===owner&&held.expires>nowMs
}
export function acquire(storage,owner,nowMs=Date.now()){
  if(typeof owner!=='string'||!owner||!Number.isFinite(nowMs))return false
  const held=current(storage)
  if(held&&held.owner!==owner&&held.expires>nowMs)return false
  put(storage,lease,JSON.stringify({owner,expires:nowMs+leaseMs}))
  return owns(storage,owner,nowMs)
}
export function release(storage,owner){
  if(current(storage)?.owner!==owner)return
  try{storage.removeItem(lease)}
  catch{throw Error('无法释放存档，请检查浏览器存储权限')}
}
