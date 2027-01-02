// Shared layout for the eight facings of each creature. The baker and the
// runtime use the same phase definitions, including the wolf's two-link IK.
export const cycleFrames=12,creatureFrames=23
const tau=2*Math.PI
export function creatureBeat(row){
  const move=row>=1&&row<=cycleFrames
  const load=[.26,.68,1,.43][row-13]||0
  const hit=[.39,1,.48][row-16]||0
  const hurt=row===19
  const phase=move?tau*(row-1)/cycleFrames:row>=20?tau*(row-19)/4:0
  return {phase,move:+move,load,hit,hurt}
}

export function creatureRow(a,time){
  const since=a.actionStart??a.windup?.start??time
  const until=a.actionEnd||a.windup?.until||a.castingUntil
  const k=Math.max(0,Math.min(.999,(time-since)/(until-since||1)))
  if(a.hurtUntil>time||a.flash>time+.048||a.stunUntil>time||a.action==='Stunned'&&until>time)return 19
  if(a.windup||until>time){
    if(a.windup||a.action==='Windup'||a.castingUntil>time)return 13+Math.min(2,Math.floor(k*4))
    if(a.action!=='Charge')return k<.22?16:k<.72?17:18
  }
  const seed=Number.isFinite(a.id)?a.id*.38197:(a.home?.x||0)*.137+(a.home?.y||0)*.45
  if(a.moving){
    const stride=(a.boss?2.5:1.72)*(a.scale||1)
    const phase=(a.motion?a.motion.distance/stride:time*1.85)+seed
    return 1+Math.floor((phase-Math.floor(phase))*cycleFrames)
  }
  const index=Math.floor((time*.72+seed)*4)&3
  return index?19+index:0
}
