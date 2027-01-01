const grades=['凡品','灵品','玄品','地品','天品','仙品']
const affixes=['hp','power','recall','guard','crit']
const titles=['长生','破军','归鸿','玄甲','鸣锋']

export function swordName(s){
  if(!s)return '缺口短剑'
  const name=s.echo&&s.pierce?'惊鸿双纹剑':s.pierce?'穿云剑':'回响剑'
  if(s.tier==null)return name
  return grades[s.tier]+' · '+titles[s.affix]+name
}

export function parseSword(s){
  if(typeof s?.id!=='string'||!s.id.length||typeof s.pierce!=='boolean'||typeof s.echo!=='boolean')
    throw Error('兵器数据无效')
  const sword={id:s.id,pierce:s.pierce,echo:s.echo}
  // Original swords predate tempering. They keep their exact traits on migration.
  if(s.tier===undefined&&s.affix===undefined&&s.roll===undefined)return sword
  if(!Number.isInteger(s.tier)||!grades[s.tier]||!Number.isInteger(s.affix)||!affixes[s.affix]||
     !Number.isInteger(s.roll)||s.roll<0||s.roll>4||!(s.echo||s.pierce))
    throw Error('兵器词条无效')
  return {...sword,tier:s.tier,affix:s.affix,roll:s.roll}
}

export function enchantment(s){
  if(s?.tier==null)return null
  const key=affixes[s.affix]
  const strength=s.tier*3+3+s.roll
  const value=key==='hp'?strength*2:Math.ceil(strength*({power:1,recall:1.8,guard:.65,crit:.9})[key])/100
  return {key,value}
}

export function gearBonus(w){
  const {sword:s,tassel}=w.equipment||{}
  const bonus={power:0,crit:0,hp:0,recall:0,guard:0}
  const mod=enchantment(s)
  if(mod)bonus[mod.key]=mod.value
  if(s?.pierce&&tassel==='thunder'){
    bonus.hp+=12
    bonus.guard+=.04
  }
  if(s?.echo&&tassel==='wind'){
    bonus.recall+=.18
    bonus.guard+=.04
  }
  return bonus
}

function forge(id,round,random,source){
  const n=random()
  const pierce=n<.5||(round>1&&n>=.9)
  const luck=random()+Math.min(8,round-1)*.012
  // Boss and trial rewards use the top table. Later rounds also lift its minimum.
  const tier=source==='boss'?(luck>=.99?5:luck>=.89?4:luck>=.52||round>=5?3:2)
    :source==='elite'?(luck>=.98?4:luck>=.8?3:luck>=.42?2:1)
    :luck>=.98?2:luck>=.67?1:0
  const draw=()=>Math.min(4,Math.floor(random()*5))
  return {id,pierce,echo:n>=.5,tier,affix:draw(),roll:draw()}
}

export function rollSword(round,random=Math.random){
  return forge('sword-'+round,round,random,'boss')
}

export function rollDrop(w,enemy,random=Math.random){
  if(enemy.summon||enemy.kind==='boss'||enemy.kind==='dummy')return null
  const elite=enemy.elite||enemy.kind==='handler'
  if(!elite&&(enemy.kind!=='wolf'||random()>=.28))return null
  const id='drop-'+w.round+'-'+enemy.id
  if(w.inventory.some(s=>s.id===id))return null
  const item=forge(id,w.round,random,elite?'elite':'wolf')
  w.inventory.push(item)
  return item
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
