// The original Qingzhou rig in its Blender bind axes: +X left, -Y forward,
// +Z up. Every joint has a position and an orthonormal 3x3 rotation. Hands
// and feet are targets, never scaled bones. One metre in this file is local.
import {skill} from './skills.mjs'
const {sin,cos,PI,abs}=Math, tau=2*PI
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>(x=clamp(x),x*x*(3-2*x))
const mix=(x,y,k)=>x+(y-x)*k
const blend=(a,b,k)=>a.map((v,i)=>mix(v,b[i],k))
const add=(a,b)=>a.map((v,i)=>v+b[i])
const sub=(a,b)=>a.map((v,i)=>v-b[i])
const times=(a,k)=>a.map(v=>v*k)
const dot=([x,y,z],b)=>x*b[0]+y*b[1]+z*b[2]
const unit=a=>times(a,1/(Math.hypot(...a)||1))
const rad=n=>n*PI/180
function rotate(r,[x,y,z]){
  return [r[0]*x+r[1]*y+r[2]*z,r[3]*x+r[4]*y+r[5]*z,r[6]*x+r[7]*y+r[8]*z]
}
// Positive lean pitches the chest forward, positive yaw turns to the left.
function rotation(lean=0,yaw=0,bank=0){
  const a=cos(lean),b=sin(lean),c=cos(yaw),d=sin(yaw),e=cos(bank),f=sin(bank)
  return [c*e,-d*a+c*f*b,d*b+c*f*a,d*e,c*a+d*f*b,-c*b+d*f*a,-f,e*b,e*a]
}
export const jointPoint=(joint,offset)=>add(joint.o,rotate(joint.r,offset))
function down(o,end){
  const [x,y,z]=unit(sub(end,o)),d=1-z
  if(d<1e-6)return {o,r:rotation(PI)}
  return {o,r:[1-x*x/d,-x*y/d,-x,-x*y/d,1-y*y/d,-y,x,y,-z]}
}
function limb(o,target,pole,a,b){
  const offset=sub(target,o),u=unit(offset)
  const d=Math.min(a+b-.00001,Math.max(abs(a-b)+.00001,Math.hypot(...offset)))
  const side=unit(sub(pole,times(u,dot(pole,u))))
  const l=(a*a-b*b+d*d)/(2*d)
  const mid=add(o,add(times(u,l),times(side,Math.sqrt(Math.max(0,a*a-l*l)))))
  const end=add(o,times(u,d))
  return [down(o,mid),down(mid,end),end]
}

export const stride=2.32
export function footstep(t,side,length,walk){
  // During contact the foot travels backwards by exactly the root's forward
  // travel. A Hermite return continues the toe-off velocity across the seam.
  const p=(t+(side>0?.5:0))%1
  const stance=.41+.13*walk
  const swing=clamp((p-stance)/(1-stance))
  const lift=sin(PI*swing)**1.55
  const s=p<stance?p-stance/2:stance/2-stance*ease(swing)+(1-stance)*swing*(1-swing)*(1-2*swing)
  return {position:[side*.113,length*s,.09+(.337-.17*walk)*lift],
    toe:lift*(1.12-.78*swing-.29*walk),sweep:cos(tau*p)}
}

// Hand targets are measured from the base of the chest. The weapon follows
// the right hand, the free arm balances the body or forms a seal.
const readyR=[-.335,-.407,-.378]
const strikeHand=[-.273,-.544,.84]
const anvil=[strikeHand[0],strikeHand[1]-.45,strikeHand[2]-.218]
// Two blows, then a pause to study the edge. The strike is in world time
// so the head of the hammer, the hot bar and the sparks meet on one beat.
function forging(time){
  const t=((time-.8)%4.2+4.2)%4.2
  const age=t<.99?t:t-.99
  const until=t<.99?.99-t:4.2-t
  const raise=ease((.72-until)/.51)*(1-ease((.21-until)/.21))
  const rebound=ease((age-.045)/.11)
  const rest=.126+.024*sin(3*time)
  return {age,lift:raise+rest*(1-raise)*rebound,impact:1-rebound}
}
const forms={
  // preparation, extension, counter arm, sword yaw / elevation at the three beats
  cut:[[-.62,.01,.29],[.016,-.754,.225],[.36,.39,.04],[-116,1,83],[48,4,-31]],
  return:[[.31,-.34,-.06],[.014,-.76,.12],[.51,.275,.32],[94,7,-112],[-36,21,43]],
  cleave:[[-.21,-.19,.86],[-.105,-.81,.31],[.441,.11,.03],[-8,1,4],[115,11,-51]],
  thrust:[[-.315,.09,.102],[-.183,-.92,.155],[.184,.54,.274],[-16,0,4],[8,-4,-9]],
  recall:[[-.62,-.241,-.1],[.263,-.534,.51],[.281,-.263,.147],[-68,48,69],[-14,27,32]],
  split:[[-.065,-.33,.55],[-.742,-.214,.342],[.742,-.214,.342],[56,-86,-102],[40,26,48]],
  swords:[[-.264,-.415,.602],[-.122,-.78,.36],[.376,-.56,.34],[-28,3,6],[87,3,-14]],
  array:[[-.446,-.14,.765],[-.429,-.312,-.269],[.247,-.611,.012],[-53,-34,-48],[76,-28,-31]],
  guard:[[-.478,-.02,-.118],[.099,-.449,.36],[.049,-.41,.205],[-74,56,63],[-14,28,69]],
  palm:[[-.406,-.21,.315],[-.426,.388,-.124],[.055,-.858,.35],[-38,-118,-139],[39,-7,-21]],
  sky:[[-.403,.01,.167],[-.147,-.133,.902],[.271,-.613,.238],[-81,-7,-31],[-12,85,39]],
  hammer:[[-.478,-.033,.617],[-.257,-.574,-.146],[.296,.064,.186],[-53,-11,4],[57,-39,-28]],
  spear:[[-.266,-.621,.429],[-.141,-.849,.351],[.102,-.765,.161],[-6,0,12],[67,1,-10]],
  dragon:[[-.061,-.428,.499],[-.596,.172,.436],[.019,-.894,.497],[57,-124,-133],[27,18,7]],
  tempest:[[-.366,-.124,.765],[-.508,.193,.024],[.221,-.613,-.03],[-45,-107,-114],[91,-4,-24]]
}
const families={
  s0:'cleave',s1:'recall',s2:'return',s3:'guard',s4:'thrust',s5:'cut',s6:'split',s7:'thrust',
  s9:'array',s10:'return',s11:'swords',t0:'palm',t1:'sky',t2:'recall',t3:'guard',t4:'palm',
  t5:'split',t6:'hammer',t7:'spear',t9:'sky',t10:'dragon',t11:'tempest'
}
const strikes={Slash1:'cut',Slash2:'return',Slash3:'cleave'}
const cutForms=new Set(['cut','return','cleave','thrust','hammer'])
function gesture(a,time){
  if(!a.action||time<a.actionStart||time>=a.actionEnd)return null
  // 命中时短暂压住出招的手，收势仍在原动作结束前完成。脚步、
  // 飘带、镜头和战斗时钟都继续走，挥空和后续法阵脉冲没有停顿。
  if(a.contact&&time>=a.contact.start){
    const {start,weight}=a.contact,rest=a.actionEnd-start
    const hold=Math.min(rest*.46,[.03,.045,.062,.076][weight])
    time=start+Math.max(0,time-start-hold)*rest/(rest-hold)
  }
  const age=time-a.actionStart,len=a.actionEnd-a.actionStart
  if(a.action==='Dodge')return {dodge:sin(PI*age/len)**1.55}
  const family=families[a.actionId]||strikes[a.action]||'palm'
  const [prepare,finish,left,angles,tilts]=forms[family]
  const hit=skill(a.actionId)?.windup|| (family==='guard'?.086:.17)
  const cut=cutForms.has(family),reverse=family==='return'?-1:1
  const anticipate=hit*(cut?.56:.67)
  const lift=ease(age/anticipate),strike=ease((age-anticipate)/(hit-anticipate))
  const follow=ease((age-hit)/Math.min(.082,(len-hit)*.4))
  const fade=1-ease((age-hit-(len-hit)*.29)/((len-hit)*.71))
  const reach=strike*fade,load=lift*(1-strike)*fade
  const sweep=family==='cleave'||family==='thrust'?0:follow*reverse
  const angle=curve=>mix(mix(curve[0],curve[1],strike),curve[2],follow)
  const high=family==='sky'||family==='tempest'||family==='swords'
  return {load,reach,cut,high,family,reverse,
    weight:lift*fade,hand:blend(prepare,add(finish,[.26*sweep,follow*.115,-follow*.094]),strike),
    free:blend(high?[.057,-.32,.274]:cut?[.23,-.362,.234]:[.095,-.533,.263],left,strike),
    blade:angle(angles),pitch:angle(tilts),
    twist:reverse*(cut?(-42*load+reach*(32+follow*30)):family==='palm'||family==='dragon'?-53*reach:27*load-22*reach)}
}

export function bodyPose(actor,time){
  const hero=actor.kind==='hero',smith=actor.kind==='smith'
  const scale=hero?1.21:actor.kind==='ling'?.99:smith?1.135:1.058
  const m=actor.motion||{}
  const {distance=0,bank=0,twist=0,brake=0,speed=0,sway=0}=m
  const act=gesture(actor,time)
  const {load=0,reach=0,weight=0,dodge=0,cut=false,high=false}=act||{}
  const run=(m.run??+!!actor.moving)*(1-weight)*(1-dodge)
  const walk=hero?0:1,length=(hero?stride:1.34)/scale
  const phase=distance/(length*scale)%1,cycle=tau*phase
  const t=time+(hero?0:(actor.origin?.x??actor.x??0)*.867)
  const breath=sin(t*2.84)*(1-run)*(1-weight)
  const hit=actor.flash?clamp((actor.flash-time)/.17):0
  const recoil=sin(PI*hit)*hit*(1-weight*.83)
  const push=reach*(cut?1:.43)
  const work=smith?forging(time):null
  const hammer=work?.lift||0
  const look=smith?Math.max(-.66,Math.min(.66,Math.sin((actor.dir||0)-.35)))*(1-hammer)*ease(work.age-1):0
  const glance=(1-run)*(1-weight)*(hero?.054:.26)*sin(t*1.3)*sin(t*.77)+look
  const root=.937+.008*breath-run*(.083-.044*walk+.031*cos(2*cycle-.7*PI))-
    .113*load-.126*push-.226*dodge-.06*brake-.044*recoil-.046*(work?.impact||0)
  const advance=.147*push+.065*brake+.043*(work?.impact||0)-.06*recoil
  const hipYaw=rad(7+run*(-7+11*sin(cycle))+weight*7+(act?.twist||0)*.17)+twist*.12
  const hip={o:[-.011+.029*run*sin(cycle)-bank*.022,-advance,root],r:rotation(0,hipYaw)}
  const lean=rad(6+run*(11-8*walk)-3*load+push*22+dodge*45-24*recoil+breath*1.2+
    15*brake+(smith?14-17*hammer+6*work.impact:0)-(high?reach*10:0))
  const yaw=rad(14-14*run-19*run*cos(cycle)+(act?.twist||0))+glance*.44-twist*.28
  const chest={o:jointPoint(hip,[0,0,.085]),r:rotation(lean,yaw,-.205*bank-.04*run*sin(cycle))}
  const head={o:jointPoint(chest,[0,0,.455]),r:rotation(lean*.28+.075-(high?.28*load:0),yaw*.24+glance-twist*.59,-.123*bank)}
  const flutter=sin(t*4.42)+sin(t*8.8)*.37+run*sin(cycle-.6)
  const drag=sway*.42+push*.32+dodge*.66
  const trail=twist*.71+bank*.38+sin(t*3)*.13+.36*run*sin(cycle-.75)+yaw*.38
  const locks={o:jointPoint(head,[0,.07,.25]),r:rotation(drag+flutter*.075,trail*.87)}
  const silk={o:jointPoint(head,[0,.085,.28]),r:rotation(-.36+drag*.84+flutter*.115,.24+trail+sin(t*3.9)*.23)}
  const bones={Hip:hip,Chest:chest,Head:head,Locks:locks,Silk:silk}
  for(const side of [-1,1]){
    const suffix=side<0?'R':'L',s=footstep(phase,side,length,walk)
    const rest=[side*(.193+.105*dodge),-side*(.16+.235*push+.185*dodge),.09]
    const foot=blend(rest,s.position,run)
    const leg=jointPoint(hip,[side*.098,0,0])
    const [thigh,shin,ankle]=limb(leg,foot,[side*.32,-1,0],.45,.45)
    bones['Thigh'+suffix]=thigh;bones['Shin'+suffix]=shin
    bones['Boot'+suffix]={o:ankle,r:rotation(s.toe*run,side*rad(15-11*run))}
    bones['Skirt'+suffix]={o:jointPoint(hip,[side*.105,.04,.02]),
      r:rotation(.054+drag*.86+.16*run*s.sweep+.038*flutter,hipYaw*.65+trail*.46+side*.046)}
    const shoulder=jointPoint(chest,[side*.194,0,.365])
    const right=side<0
    const relaxed=right?readyR:hero?[.287,-.229+.044*breath,-.365+.034*breath]:
      [.301,-.201-.106*sin(t*.93),-.389+.102*cos(t*1.6)]
    const strideHand=[side*.33,-.197+.367*s.sweep,-.278-.163*s.sweep]
    let hand=blend(relaxed,strideHand,run)
    if(weight)hand=blend(hand,right?act.hand:act.free,weight)
    if(dodge)hand=blend(hand,[side*.37,.338,-.159],dodge)
    if(actor.kind==='trader'&&!actor.origin){
      const greet=ease((cos(t*1.18)-.39)*1.75)
      if(right)hand=blend([-.145,-.287,-.042],[-.32,-.465,.51],greet)
      else hand=[.098,-.396,-.045+.03*breath]
    }
    hand=add(hand,[.025*breath*side,.08*recoil,.018*breath+.08*recoil])
    const pole=[side*.83,.95,-.87]
    const target=smith&&right?blend(strikeHand,[-.338,-.429,1.503],hammer):add(chest.o,hand)
    const [upper,lower,fist]=limb(shoulder,target,pole,.315,.34)
    bones['Upper'+suffix]=upper;bones['Lower'+suffix]=lower
    bones['Fist'+suffix]={o:fist,r:lower.r}
  }
  let angle=mix(-31+breath*2,-141+7*cos(cycle-.28),run)
  let pitch=mix(-23+breath*2.5,-4-12*cos(cycle-.23),run)
  if(weight){angle=mix(angle,act.blade,weight);pitch=mix(pitch,act.pitch,weight)}
  if(smith){angle=-11*hammer;pitch=hammer*74}
  const blade=bones.FistR.r=rotation(-rad(mix(pitch,13,dodge)),rad(mix(angle,-152,dodge)))
  bones.Blade={o:bones.FistR.o,r:blade}
  if(smith){
    bones.Hammer={o:jointPoint(bones.Blade,[0,-.45,0]),r:blade}
    bones.Anvil={o:anvil,r:rotation()}
  }
  bones.Tip={o:jointPoint(bones.Blade,[0,-1.075,0]),r:blade}
  return {bones,scale,yaw:smith?.35:actor.dir||0,run,weight,reach,load,drag,flutter,phase,work}
}
