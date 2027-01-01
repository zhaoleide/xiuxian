// Each cell is an orthographic capture of one full skeletal pose. Columns
// share the same facing convention as the simulation, starting due east.
import {creatureRow,creatureFrames} from './creature-motion.mjs'
import {stride} from './choreography.mjs'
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
  poses[rig]={rig,clip:'Beast',frames:creatureFrames,duration:.42,size:rig==='horn'?218:146,span:rig==='horn'?7.2:4.4,foot:.65}
}
for(const rig of creatureKinds){
  const large=leaders.has(rig)
  const span=large?6.9:rig==='rider'?5.2:['croc','lizard','leopard','merman','general','javelin','admiral'].includes(rig)?4.6:3.9
  // More headroom for the two smaller giants' raised fists. This anchor
  // is shared with the baker so the feet do not shift on screen.
  const foot=(rig==='golem'||rig==='yeti') ? .69 : .66
  poses[rig]={rig,clip:'Creature',frames:creatureFrames,size:large?228:143,span,foot}
}
export function poseAt(a,time){
  const column=((Math.round((a.dir||0)*4/Math.PI)%8)+8)%8
  let sheet=a.rig||a.kind
  let phase=time
  if(a.kind==='hero'){
    const active=a.action&&a.actionEnd>time&&poses['hero-'+a.action]
    sheet='hero-'+(active?a.action:a.moving?'Run':'Idle')
    phase=active?Math.max(0,(time-a.actionStart)/(a.actionEnd-a.actionStart)):
      a.moving&&a.motion?a.motion.distance/stride%1:time/poses[sheet].duration%1
    phase=Math.min(.9999,phase)
  }else if(poses[sheet]?.clip==='Creature'||poses[sheet]?.clip==='Beast'){
    return {sheet,column,row:creatureRow(a,time)}
  }else phase=(time+(a.x||0))%2/2
  return {sheet,column,row:Math.floor(phase*(poses[sheet]?.frames||1))}
}
