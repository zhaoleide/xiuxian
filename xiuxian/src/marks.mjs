import {damageEnemy} from './combat.mjs'

export function mark(w,point){
  if(w.marks.length>=3)w.marks.shift()
  w.marks.push({pos:point.slice(),ttl:8000})
}

export function stepMarks(w,events,dtMs){
  w.recallCd=Math.max(0,(w.recallCd||0)-dtMs)
  for(const m of w.marks)m.ttl-=dtMs
  w.marks=w.marks.filter(m=>m.ttl>0)
  for(const e of events){
    if(e.kind==='qiSlash'&&e.mark)mark(w,e.mark)
    if(e.kind==='evade'){
      if(w.equipment.tassel==='wind')mark(w,e.position)
      w.echoReady=!!w.equipment.sword?.echo
    }
    if(e.kind!=='hit'||e.strikeId==null||e.strikeId===w.lastMarkedStrike)continue
    w.lastMarkedStrike=e.strikeId
    if(e.step===3&&w.equipment.tassel==='thunder')mark(w,e.position)
    if(w.echoReady&&w.equipment.sword?.echo)mark(w,e.position)
    w.echoReady=false
  }
}

function lineContact(start,end,e){
  const dx=end[0]-start[0],dz=end[2]-start[2]
  const x=e.pos[0]-start[0],z=e.pos[2]-start[2]
  const t=Math.max(0,Math.min(1,(x*dx+z*dz)/(dx*dx+dz*dz||1)))
  return Math.hypot(x-t*dx,z-t*dz)<=(e.kind==='boss'?1.05:.64)?t:null
}

export function recall(w){
  if(!(w.chapter.qi||w.training)||w.recallCd>0||!w.marks.length)return []
  w.recallCd=2000
  const out=[]
  for(const m of w.marks){
    const end=w.hero.pos.slice()
    out.push({kind:'flight',source:w.hero,target:w.hero,amount:0,position:m.pos.slice(),end})
    const hits=[]
    for(const e of w.enemies){
      if(e.hp<=0)continue
      const t=lineContact(m.pos,end,e)
      if(t!==null)hits.push({e,t})
    }
    hits.sort((a,b)=>a.t-b.t)
    for(const [i,{e}] of hits.entries()){
      const amount=i>0&&w.equipment.sword?.pierce?26:20
      out.push(...damageEnemy(w,e,amount,'recall'))
    }
  }
  w.marks.length=0
  return out
}
