import {gearBonus} from './gear.mjs'

// name, cost to enter, minimum completed trials
export const realms=[
  ['炼气',0,0],['筑基',65,0],['金丹',105,1],['元婴',140,3],['化神',180,5],
  ['炼虚',210,7],['合体',245,9],['大乘',300,12],['渡劫',360,15]
]
export const arts=[
  ['松风诀','剑气贯体，所有伤害提高 12%'],
  ['听雷引','归剑伤害提高 45%，暴击率增加 6%'],
  ['磐石经','气血上限增加 32，受到的伤害降低 12%']
]
export function initiate(){
  return {rank:0,essence:0,art:0,floors:0}
}
export function realm(w){
  return w.chapter.qi?realms[w.cultivation.rank][0]:'凡人'
}
export function stats(w){
  if(!w.cultivation)return {power:1,crit:0,maxHp:100,recall:1,guard:0}
  const g=gearBonus(w),active=w.chapter.qi
  const {rank,art}=w.cultivation
  return {
    power:1+rank*.14+g.power+(active&&art===0?.12:0),
    crit:.035+rank*.012+g.crit+(active&&art===1?.06:0),
    maxHp:100+rank*16+g.hp+(active&&art===2?32:0),
    recall:1+g.recall+(active&&art===1?.45:0),
    guard:g.guard+(active&&art===2?.12:0)
  }
}
export function refresh(w){
  w.hero.maxHp=stats(w).maxHp
  w.hero.hp=Math.min(w.hero.maxHp,w.hero.hp)
}
export function earn(w,e){
  if(e.summon||e.kind==='dummy'||w.zone==='arena')return 0
  const amount=e.kind==='boss'?70:e.elite?32:e.kind==='handler'?24:12
  w.cultivation.essence+=amount
  return amount
}
export function nextRealm(w){
  const {rank,essence,floors}=w.cultivation
  const next=realms[rank+1]
  if(!next)return null
  const [name,cost,gate]=next
  return {name,cost,gate,ready:w.chapter.qi&&essence>=cost&&floors>=gate}
}
export function ascend(w){
  const next=nextRealm(w)
  if(!next?.ready)return false
  w.cultivation.essence-=next.cost
  w.cultivation.rank++
  refresh(w)
  w.hero.hp=w.hero.maxHp
  return true
}
