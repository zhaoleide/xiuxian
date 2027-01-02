import {setSlot,skill} from './skills.mjs'
import {changeSchool,fighting} from './game.mjs'
import {advanceRealm,destroySword,destroyBelow,swordScore,takeOverflow} from './profile.mjs'
import {clearSpells} from './spells.mjs'
import {confirm,message} from './panel.mjs'
import {weapon} from './format.mjs'

export function configuration(g,u,data,refresh){
  const {p}=g
  const b=p.builds[p.school]
  const save=(note='')=>{g.save();refresh();if(note)message(note)}
  if(data.school){
    if(p.school===data.school)return
    if(!changeSchool(g,data.school))return message('请先结束教学或脱战五秒，且没有敌人在追击。')
    u.spell=null;g.first=false;save()
  }else if(data.spell){
    u.spell=data.spell;refresh()
  }else if(data.slot!=null){
    if(g.lesson)return message('先结束引气教学')
    const index=Number(data.slot),id=u.spell||b.slots[1]
    if(!setSlot(g,index,id))return message('角色等级不足，尚未习得这招。')
    save('已配入'+skill(id).name)
  }else if(data.order!=null){
    const i=Number(data.order),j=u.order
    if(j==null){u.order=i;refresh();return}
    ;[b.priority[i],b.priority[j]]=[b.priority[j],b.priority[i]]
    u.order=null;save()
  }else if(data.art!=null){
    if(!p.chapter.qi||fighting(g))return message('引气后脱战可以更换心法。')
    p.cultivation.art=Number(data.art)
    g.refresh();save()
  }else if(data.action==='ascend'){
    if(!fighting(g)&&advanceRealm(g)){g.sound('breakthrough');save('气脉贯通，已突破。')}
  }else if(data.page!=null){
    u.page=Number(data.page);u.item=u.page*12;refresh()
  }else if(data.item!=null){
    u.item=Number(data.item);refresh()
  }else if(data.charm||data.equip!=null){
    if(fighting(g)||g.lesson)return message('请先结束教学或脱战五秒。')
    if(data.charm){
      if(!p.chapter[data.charm])return
      p.equipment.tassel=p.equipment.tassel===data.charm?null:data.charm
    }else p.equipment.sword=data.equip==='none'?null:p.inventory[Number(data.equip)]
    clearSpells(g);g.refresh();save()
  }else if(data.lock!=null){
    const {id}=p.inventory[Number(data.lock)]
    if(p.locked.includes(id))p.locked=p.locked.filter(k=>k!==id)
    else p.locked.push(id)
    save()
  }else if(data.destroy!=null){
    const s=p.inventory[Number(data.destroy)]
    u.destroy=s.id
    confirm('分解佩剑','<p>将分解「'+weapon(s)+'」，获得 '+((s.tier||0)+1)+' 份锻材。分解后无法恢复。</p>','confirmDestroy','bag')
  }else if(data.action==='confirmDestroy'){
    const n=destroySword(p,u.destroy)
    u.destroy=null;u.page=null;u.item=null
    save(n?'已获得 '+n+' 份锻材。':'此剑处于保护中。')
  }else if(data.action==='recover'){
    const n=takeOverflow(p)
    save(n?'收回 '+n+' 柄佩剑':'行囊已满，请腾出空位。')
  }else if(data.action==='sortBag'){
    const eqId=p.equipment.sword?.id
    p.inventory.sort((a,b)=>((b.id===eqId)-(a.id===eqId))||(swordScore(b)-swordScore(a)))
    u.page=0;u.item=0;save('已按品阶战力排序。')
  }else if(data.action==='bulkSalvage'){
    const maxTier=p.config.salvage?(p.config.salvageTier??1):1
    const names=['凡品','凡·灵','凡~玄','凡~地']
    confirm('批量分解低品','<p>将分解所有未上锁、未佩戴且非任务保护的「'+names[maxTier]+'」佩剑。分解后无法恢复。</p>','confirmBulkSalvage','bag')
  }else if(data.action==='confirmBulkSalvage'){
    const maxTier=p.config.salvage?(p.config.salvageTier??1):1
    const {count,materials}=destroyBelow(p,maxTier)
    u.page=0;u.item=null
    save(count?'已分解 '+count+' 柄，获得 '+materials+' 份锻材。':'没有可分解的低品佩剑。')
  }else if(data.avoid!=null){
    p.config.avoidBoss=!p.config.avoidBoss;save()
  }else if(data.salvageMode!=null){
    const mode=Number(data.salvageMode)
    if(mode<0){p.config.salvage=false;delete p.config.salvageTier}
    else if(mode===1){p.config.salvage=true;delete p.config.salvageTier}
    else{p.config.salvage=true;p.config.salvageTier=mode}
    save()
  }else if(data.salvage!=null){
    p.config.salvage=!!Number(data.salvage);save()
  }else for(const key of ['threshold','radius','difficulty'])if(data[key]!=null){
    p.config[key]=Number(data[key]);save()
  }
}
