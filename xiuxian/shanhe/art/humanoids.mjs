import {part,pair,ink,brass,ivory,ice,blood,steel,walnut,eyes,horns,sides,stepLeg,tau} from './parts.mjs'
import {footstep} from '../choreography.mjs'
const uniforms={
  bandit:[0x912819,0x482825,'blade','wrap'], archer:[0x335e44,0x223430,'bow','hat'],
  handler:[0x80341c,0x332029,'whip','fur'], javelin:[0xa5652f,0x6a2213,'spear','wrap'],
  guardian:[0x966039,0x564031,'shield','guard'],general:[0xc3331e,0x45372f,'halberd','general'],
  shaman:[0x438352,0x173942,'staff','horn'],mist:[0x653679,0x3e224e,'staff','veil'],
  sentinel:[0x517ca9,0x172542,'iceGuard','guard'],witch:[0x6290c0,0x473681,'ice','veil'],
  rider:[0x466692,0x243b56,'spear','fur'], merman:[0x2a927a,0x153c50,'trident','fin'],
  pirate:[0x8d3423,0x272538,'net','hat'],admiral:[0x2a627e,0x1b2341,'mine','naval']
}
export const humanKinds=Object.keys(uniforms)
function weapon(wrist,weapon,s){
  const q=part(wrist,0,-.46,.07,({e,p,o,b})=>{
    e(0xd2976e,0,0,0,.086,.106,.105)
    if(weapon==='iceGuard'&&s===1){
      for(let i=-2;i<=2;i++){
        const tip=.73-Math.abs(i)*.12
        p(i%2?ice:steel,[i*.144,-.32,.24],[i*.144,tip,.26],.113,.082,5)
        p(ivory,[i*.144,tip,.26],[i*.144,tip+.221,.24],.092,.004,5)
      }
    }else if(weapon==='mine'){
      if(s===1){
        e(ink,.07,-.09,.2,.285,.296,.285)
        o(brass,.07,-.09,.2,.283,.279,.29)
        for(let i=0;i<7;i++)p(blood,[.07,-.09,.2],[.07+Math.cos(i*.9)*.415,-.09+Math.sin(i*.9)*.415,.34],.097)
      }else{
        p(walnut,[0,-.19,0],[0,.98,.21],.034,.034)
        p(brass,[0,.96,.21],[0,1.18,.21],.066)
        b(blood,-.29,.76,.21,.58,.41,.029)
        b(brass,-.27,.77,.24,.165,.165,.028,0,.785)
      }
    }else if(weapon==='shield'&&s===1){
      e(0x814526,0,.13,.19,.38,.61,.088)
      o(brass,0,.13,.23,.37,.59,.37)
      e(brass,0,.13,.29,.125,.155,.066)
      for(const sign of sides)b(steel,.18*sign,.13,.27,.047,.82,.04)
    }else if(s===1&&weapon!=='bow'&&weapon!=='net'){
      e(ink,0,.115,0,.091,.07,.093)
    }else if(weapon==='bow'&&s===1){
      const bow=[[0,-.66,0],[0,-.52,.12],[0,-.25,.24],[0,.26,.24],[0,.52,.12],[0,.66,0]]
      for(let i=1;i<bow.length;i++)p(walnut,bow[i-1],bow[i],.045,.035)
      p(ivory,bow[0],[0,.09,-.28],.012,.012);p(ivory,bow.at(-1),[0,.09,-.28],.012,.012)
      p(brass,[0,0,-.26],[0,0,.75],.021,.021)
    }else if(weapon==='net'&&s===1){
      for(let i=-2;i<=2;i++){
        p(0xcf9d58,[i*.05,0,.11],[i*.157,-.49,.24],.013,.023)
        e(steel,i*.157,-.49,.24,.05,.05,.05)
        p(walnut,[-.19-i*.05,-.26-i*.09,.21],[.19+i*.05,-.26-i*.09,.21],.015,.015)
      }
    }else if(['staff','ice'].includes(weapon)){
      p(walnut,[0,-.63,.12],[0,1.18,.12],.031,.045)
      o(brass,0,1.17,.12,.198,.22,.18);e(weapon==='ice'?ice:0xd07cef,0,1.17,.12,.114,.15,.114)
      for(const sign of sides)p(brass,[sign*.09,1.02,.12],[sign*.26,1.38,.12],.049)
    }else if(['spear','halberd','trident'].includes(weapon)){
      p(walnut,[0,-.6,-.11],[0,1.23,.45],.036,.034)
      p(steel,[0,1.19,.44],[0,1.64,.58],.086)
      p(blood,[0,1.18,.44],[-.18,.96,.49],.071,.023)
      if(weapon==='halberd')e(brass,-.09,1.13,.43,.105,.265,.05,.25)
      if(weapon==='trident')for(const sign of sides){
        p(brass,[0,1.14,.41],[sign*.19,1.29,.46],.043,.036)
        p(steel,[sign*.19,1.29,.46],[sign*.19,1.58,.56],.046)
      }
    }else if(weapon==='whip'){
      for(let i=0;i<14;i++){
        const f=n=>[-Math.sin(n*.33)*.23,n*.057,.073*n]
        p(brass,f(i),f(i+1),.038,.03)
      }
    }else{
      p(walnut,[0,-.08,-.2],[0,.09,.15],.052,.045)
      e(brass,0,.08,.12,.16,.068,.053)
      p(steel,[0,.09,.17],[-.11,.56,.89],.08,.052)
      p(ivory,[-.11,.56,.89],[-.1,.77,1.02],.065)
    }
  })
  return q
}

export function humanoid(root,kind,motion){
  const [cloth,trim,arm,hat]=uniforms[kind]
  const heavy=['guard','general'].includes(hat),robe=['veil','horn'].includes(hat)
  const mount=kind==='rider'
  const armor=kind==='sentinel'?0x94c3ed:heavy?0x664431:trim
  const torso=part(root,0,mount?1.29:.9,0,({e,p,b,o})=>{
    e(cloth,0,.21,0,heavy?.304:.231,.382,.188)
    p(trim,[0,-(robe?.78:.36),-.03],[0,.1,0],robe?.42:.29,.19,12)
    p(armor,[0,.1,0],[0,.47,0],.19,heavy?.32:.244,10)
    p(brass,[0,.085,0],[0,.142,0],.224,.212)
    b(brass,0,.119,.218,.117,.107,.04)
    for(const s of sides){
      p(cloth,[s*.153,.49,.11],[-s*.08,.16,.2],.067,.04)
      e(heavy?brass:cloth,s*.273,.434,0,.156,.102,.209,0,-s*.24)
      if(kind==='mist'){
        for(let i=0;i<4;i++)p(0xbb79d6,[.1*s,.41,-.14],[s*(.52+.106*i),.94-.204*i,-.62],.11,.039)
      }
      if(kind==='witch')for(let i=0;i<3;i++)p(ice,[.21*s,.34,-.104],[s*(.28+.145*i),.98-.16*i,-.34],.12)
      if(robe)o(ice,s*.2,.28,.04,.14,.17,.13)
      if(heavy)for(let j=0;j<4;j++)b(j===3?brass:cloth,s*.153,-j*.097,.158,.172,.104,.087,.16,s*.09)
    }
    if(heavy||mount)p(cloth,[0,-.55,-.48],[0,.45,-.12],.33,.114)
    if(arm==='bow')for(let j=-2;j<=2;j++){
      p(walnut,[.15,.04,-.22],[.39+j*.042,.77,-.22],.019,.022)
      e(ivory,.39+j*.042,.76,-.22,.026,.075,.029,0,-.32)
    }
  })
  const head=part(torso,0,.672,.04,t=>{
    const {e,p,b}=t
    e(ink,0,0,0,.19,.233,.205)
    e(hat==='fin'?0x62c9b6:heavy?0x806144:0xb5724c,0,.015,.068,.174,.195,.158)
    eyes(t,.074,.025,.202,heavy?0xffb329:ivory,.03)
    e(trim,0,-.072,.174,.169,.097,.084)
    p(cloth,[0,.094,.018],[0,.195,.012],.204,.165)
    if(hat==='hat')p(0xc49a55,[0,.09,0],[0,.327,.015],.415,.027,15)
    if(hat==='naval'){
      p(ink,[0,.115,0],[0,.31,0],.197,.249,8)
      b(brass,0,.319,0,.511,.041,.417)
      for(const side of sides){
        p(brass,[side*.16,.197,.034],[side*.48,.32,-.071],.073,.041)
        p(ink,[side*.16,-.072,.153],[side*.04,-.47,.25],.077,.021)
      }
    }else if(hat==='guard'||hat==='general'){
      e(armor,0,.133,0,.217,.186,.229)
      b(brass,0,.146,.219,.032,.258,.038)
      p(arm==='iceGuard'?ice:blood,[0,.224,0],[0,.423,-.183],.079,.058)
      if(hat==='general')horns(t,.15,.17,0,.37)
    }else if(hat==='fur'){
      e(0x56473c,0,.145,0,.25,.151,.261)
      for(const s of sides)p(0x6a5a4b,[s*.147,.19,0],[s*.242,.394,-.082],.09)
    }else if(hat==='horn')horns(t,.143,.143,0,.31)
    else if(hat==='fin')for(let j=-2;j<=2;j++)p(0x77efc3,[j*.057,.109,0],[j*.19,.381,-.139],.077)
    else if(robe){
      p(trim,[0,.16,0],[0,.32,-.19],.232,.165)
      p(cloth,[0,.32,-.19],[0,.312,-.52],.165,.002)
      for(const sign of sides)p(0xdedceb,[sign*.117,.15,.07],[sign*.25,-.43,-.19],.064,.066)
    }else e(ink,0,.213,-.074,.102,.132,.119)
  })
  const arms=pair(torso,.298,.42,.023,({e,p})=>{
    p(cloth,[0,0,0],[0,-.316,.03],.129,.082)
    e(armor,0,-.346,.035,.093,.164,.097)
    e(brass,0,-.394,.04,.096,.035,.103)
  })
  arms.forEach((a,i)=>{
    a.name=i?'ArmL':'ArmR'
    weapon(a,arm,sides[i])
  })
  const legs=pair(torso,.128,-.089,0,({e,p})=>{
    p(trim,[0,0,0],[0,-.45,0],.123,.09)
    e(trim,0,-.431,0,.093,.094,.102)
  })
  const shins=legs.map(l=>part(l,0,-.44,0,({p})=>p(ink,[0,0,0],[0,-.334,0],.104,.065)))
  const boots=shins.map((l,i)=>{
    const shoe=part(l,0,-.323,0,({e})=>e(ink,0,0,.061,.108,.082,.177))
    shoe.name=i?'BootL':'BootR'
    return shoe
  })
  motion.push(({phase,move,hit,load})=>{
    const sway=Math.cos(phase)
    torso.position.y=(mount?1.29:.9)+move*(mount?.05*Math.cos(phase*2):-.054-.033*Math.cos(phase*2))-load*.102
    torso.rotation.x=hit*.34+move*.125-.083*load
    torso.position.x=move*.029*Math.sin(phase-1.24)
    head.rotation.y=-sway*(move?.089:.055)
    head.rotation.x=-hit*.27-.038*move*Math.cos(phase*2-.52)
    arms.forEach((a,i)=>{
      a.rotation.z=sides[i]*(.23+(robe?.42:0)+(i?0:.44)*load)
      a.rotation.x=-(i?.38:.6)-sides[i]*move*(mount?.19:.5)*Math.cos(phase+.11)-(i?.45:1.38)*hit
      if(mount){
        legs[i].rotation.x=-.79;legs[i].rotation.z=sides[i]*.54
        shins[i].rotation.x=.66
      }else{
        const foot=footstep(phase/tau,sides[i],1.72,0)
        stepLeg(legs[i],shins[i],boots[i],foot,move,.084,.69)
      }
    })
  })
}
