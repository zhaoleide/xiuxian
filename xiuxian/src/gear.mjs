export function rollSword(round,random=Math.random){
  const n=random()
  return {id:'sword-'+round,pierce:n<.5||(round>1&&n>=.9),echo:n>=.5}
}

export function settle(w,random=Math.random){
  if(w.cleared||w.pendingSword)return null
  w.pendingSword=rollSword(w.round,random)
  w.cleared=true
  return w.pendingSword
}

export function collect(w){
  const sword=w.pendingSword
  if(!sword)return null
  w.pendingSword=null
  if(w.inventory.some(s=>s.id===sword.id))return null
  w.inventory.push(sword)
  return sword
}

export function equip(w,swordId,tassel=w.equipment.tassel){
  const sword=swordId==null?null:w.inventory.find(s=>s.id===swordId)
  if(sword===undefined)return false
  if(tassel!=null&&(!['thunder','wind'].includes(tassel)||!w.chapter[tassel]))return false
  if(tassel!==w.equipment.tassel)w.marks.length=0
  if(sword?.id!==w.equipment.sword?.id)w.echoReady=false
  w.equipment={sword,tassel}
  return true
}

export function restart(w){
  if(!w.cleared)return false
  collect(w)
  w.round++
  w.cleared=false
  w.handlerDead=false
  w.defeated=[]
  return true
}
