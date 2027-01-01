function grantThunder(w, equip){
  w.chapter.thunder=true
  if(equip||!w.equipment.tassel){
    if(w.equipment.tassel!=='thunder')w.marks.length=0
    w.equipment.tassel='thunder'
  }
}

export function progress(w,event){
  const ch=w.chapter
  switch(event.kind){
    case 'accept':
      if(!ch.accepted)w.potions=Math.min(3,w.potions+1)
      ch.accepted=true
      break
    case 'rescue':
      ch.rescued=true
      grantThunder(w,!ch.qi)
      break
    case 'wind':
      ch.wind=true
      break
    case 'qi':
      if(ch.rescued&&!ch.qi){
        ch.qi=true
        w.checkpoint='forge'
      }
      break
    case 'return':
      if(w.cleared)ch.returned=true
      break
    case 'rest':
      w.potions=Math.max(2,w.potions)
      w.hero.hp=w.hero.maxHp
      break
    case 'kill':{
      const e=event.target
      if(!e||e.summon||!['handler','wolf'].includes(e.kind)||w.defeated.includes(e.id))break
      w.defeated.push(e.id)
      if(e.kind==='handler')w.handlerDead=true
      if(w.zone==='bridge'&&e.kind==='wolf')grantThunder(w,false)
      break
    }
  }
}
