// Each cell is an orthographic capture of one full skeletal pose. Columns
// share the same facing convention as the simulation, starting due east.
import {creatureKinds,leaders} from './fauna.mjs'
export const poses={}
for(const [clip,frames,duration] of [
  ['Idle',10,2],['Run',12,.56],['Slash1',10,.4],['Slash2',10,.4],['Slash3',10,.4],
  ['Dodge',8,.3],['Hurt',6,.32],['Cast',10,.6]
]){
  poses['hero-'+clip]={rig:'hero',clip,frames,duration,size:232,span:5,foot:.64}
}
for(const rig of ['smith','ling','trader','guard','post']){
  poses[rig]={rig,clip:'Idle',frames:4,duration:2,size:132,span:3.8,foot:.72}
}
for(const rig of ['wolf','horn']){
  poses[rig]={rig,clip:'Beast',frames:14,duration:.42,size:rig==='horn'?218:146,span:rig==='horn'?7.2:4.4,foot:.65}
}
for(const rig of creatureKinds){
  const large=leaders.has(rig)
  const span=large?6.9:rig==='rider'?5.2:['croc','lizard','leopard','merman','general','javelin','admiral'].includes(rig)?4.6:3.9
  poses[rig]={rig,clip:'Creature',frames:8,size:large?228:143,span,foot:.66}
}
export function poseAt(a,time){
  const column=((Math.round((a.dir||0)*4/Math.PI)%8)+8)%8
  let sheet=a.rig||a.kind
  let phase=time
  if(a.kind==='hero'){
    const active=a.action&&a.actionEnd>time&&poses['hero-'+a.action]
    sheet='hero-'+(active?a.action:a.moving?'Run':'Idle')
    phase=active?Math.max(0,(time-a.actionStart)/(a.actionEnd-a.actionStart)):time/poses[sheet].duration%1
    phase=Math.min(.9999,phase)
  }else if(poses[sheet]?.clip==='Creature'){
    const attacking=a.actionEnd>time||a.windup
    const frame=attacking?(a.action==='Windup'||a.windup?6:7):a.moving?1+Math.floor(time*12)%5:0
    return {sheet,column,row:frame}
  }else if(poses[sheet]?.clip==='Beast'){
    const attack=a.actionEnd>time||a.castingUntil>time
    const f=attack?9+Math.floor(time*10)%5:a.moving?1+Math.floor(time*19)%8:0
    return {sheet,column,row:f}
  }else phase=(time+(a.x||0))%2/2
  return {sheet,column,row:Math.floor(phase*(poses[sheet]?.frames||1))}
}
