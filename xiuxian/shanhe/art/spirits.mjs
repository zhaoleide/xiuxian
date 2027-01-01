import {part,pair,node,ink,brass,ivory,ice,blood,steel,walnut,eyes,horns,tusks,sides,tau,stepLeg} from './parts.mjs'
import {footstep} from '../choreography.mjs'

export function giant(root,kind,motion){
  const magma=kind==='magma',ape=kind==='ape',snow=kind==='yeti'||ape,rolling=kind==='boulder'
  const hide=magma?0x373338:snow?0xc8dce4:rolling?0x6f5138:0x714e39
  const trim=magma?0xe83812:snow?0x536b8c:rolling?0xba8e5c:0x53533a
  const power=magma?0xffbb21:snow?ice:rolling?0xff8327:0xbbee77
  const size=ape?1.68:magma?1.58:rolling?.82:.99
  root.scale.setScalar(size)
  const core=part(root,0,rolling?.67:.94,-.02,t=>{
    const {r,e,p}=t
    const form=snow?e:r
    form(hide,0,0,0,.5,.663,.47)
    form(trim,0,.214,.015,.621,.422,.433)
    for(let i=0;i<9;i++){
      const a=i*tau/9
      form(hide,.39*Math.cos(a),.155+.39*Math.sin(a),.261,.235,.19,.22)
      if(i%2&&kind!=='golem')p(trim,[.34*Math.cos(a),.17+.35*Math.sin(a),-.11],
        [.72*Math.cos(a),.25+.63*Math.sin(a),-.31],.136)
    }
    r(power,0,.09,.434,.142,.212,.091)
    if(rolling){
      eyes(t,.201,.271,.45,brass,.067)
      for(let i=0;i<9;i++)r(trim,Math.cos(i)*.57,Math.sin(i)*.57,0,.171,.171,.173)
    }
  })
  if(rolling){
    motion.push(({phase,move,hit,load})=>{
      core.rotation.x=phase*move-.1*load+.51*hit
      core.rotation.z=(1-move)*.065*Math.cos(phase)
      core.position.y=.664+.093*Math.sin(phase*2)+.21*hit
    })
    return
  }
  if(ape)part(core,0,.39,-.21,({p})=>{
    for(let i=-2;i<=2;i++)p(ice,[i*.14,.11,0],[i*.28,.98-.16*Math.abs(i),-.46],.208)
  })
  const head=part(core,0,.551,.244,t=>{
    const {e,p,r}=t
    e(hide,0,0,0,.35,.359,.328)
    e(trim,0,-.123,.167,.286,.226,.215)
    e(ink,0,-.146,.346,.175,.092,.071)
    if(!snow)horns(t,.23,.09,0,magma?.52:.24,power)
    else for(let j=-3;j<=3;j++)p(hide,[j*.065,.2,0],[j*.104,.45,-.244],.112)
    tusks(t,.145,-.216,.24,1.19)
    eyes(t,.149,.037,.293,power,.071)
    for(const s of sides){
      r(trim,s*.166,.113,.278,.153,.071,.095,0,s*.4)
      if(ape)p(ice,[s*.205,.21,-.11],[s*.34,.59,-.316],.084)
    }
  })
  const arms=pair(core,.52,.341,.015,({r,e,p},s)=>{
    const form=snow?e:r
    form(hide,s*.132,-.156,.02,.293,.357,.297,0,s*.14)
    form(trim,s*.254,-.539,.061,.253,.416,.258,0,-s*.14)
    form(hide,s*.247,-.872,.173,.289,.332,.277,-.341)
    for(let i=0;i<3;i++){
      p(snow?ivory:power,[s*(.121+.11*i),-1.023,.26],[s*(.127+.117*i),-1.202,.47],.063)
      if(magma||ape)p(power,[s*.12,.03,.116-i*.11],[s*(.46+i*.064),.39,-.15-i*.23],.114)
    }
  })
  const legs=pair(core,.268,-.29,-.061,({e})=>{
    e(trim,0,-.174,0,.218,.289,.236)
  })
  const shins=legs.map(l=>part(l,0,-.36,0,({p})=>p(hide,[0,0,0],[0,-.31,0],.177,.125)))
  const feet=shins.map((l,i)=>{
    const foot=part(l,0,-.31,0,({e})=>e(hide,0,0,.097,.203,.127,.273))
    foot.name=i?'BootL':'BootR'
    arms[i].name=i?'ArmL':'ArmR'
    return foot
  })
  const stride=(ape||magma?2.5:1.72)/size
  motion.push(({phase,move,hit,load})=>{
    core.position.x=.061*move*Math.sin(phase-1.25)
    core.position.y=.986-.147*load-move*(.074+.043*Math.cos(phase*2))
    core.rotation.x=.153+.221*hit-.14*load
    head.rotation.x=-core.rotation.x*.68
    head.rotation.y=.071*Math.cos(phase-.34)
    arms.forEach((a,i)=>{
      a.rotation.x=-.29-2.35*load-.85*hit-sides[i]*.52*Math.cos(phase-.16)*move
      a.rotation.z=sides[i]*(.17+.36*load+.031*Math.sin(phase-.2))
      const foot=footstep(phase/tau,sides[i],stride,0)
      stepLeg(legs[i],shins[i],feet[i],foot,move,.128,.51)
    })
  })
}

export function serpent(root,kind,motion){
  const hydra=kind==='hydra',dragon=kind==='dragon',eel=kind==='eel',worm=kind==='worm'
  const coat=hydra?0x216351:dragon?0x258ba4:worm?0x9a4d1c:0x414694
  const belly=hydra?0x89c045:dragon?brass:worm?0xc38236:ice
  const count=hydra?9:1
  if(hydra)part(root,0,.411,-.15,({e,o,r})=>{
    e(coat,0,0,0,1.224,.618,.923)
    o(0x264952,0,-.063,0,1.32,1.08,1.17,Math.PI/2)
    for(let i=0;i<9;i++)r(belly,Math.sin(i*2.4),.36,Math.cos(i*2.4)*.7,.29,.214,.31)
  })
  for(let k=0;k<count;k++){
    const j=hydra?k-4:0
    const base=node(root,j*.2,hydra?.55:.25,hydra?Math.abs(j)*.15-.34:0)
    const segments=[]
    const n=hydra?7:dragon?16:9
    for(let i=0;i<n;i++){
      const scale=(dragon?.37:hydra?.176:eel?.158:.247)*(.6+.5*i/n)
      segments.push(part(base,0,0,0,({e,p})=>{
        e(i%2&&worm?belly:coat,0,0,0,scale,scale*1.17,scale*1.22)
        e(belly,0,-scale*.36,scale*.63,scale*.718,scale*.666,scale*.66)
        if(dragon||eel)p(belly,[0,scale*.5,0],[0,scale*1.51,-scale*1.47],scale*.47)
      }))
    }
    const head=part(base,0,0,0,t=>{
      const {e,p,o}=t
      if(worm){
        e(coat,0,.011,.05,.341,.339,.36)
        o(belly,0,.08,.292,.31,.31,.14)
        e(ink,0,.091,.31,.303,.29,.071)
        for(let i=0;i<12;i++){
          const x=Math.cos(tau*i/12),y=Math.sin(tau*i/12)
          p(ivory,[x*.29,y*.29+.079,.335],[x*.145,y*.145+.079,.49],.049)
        }
      }else{
        e(coat,0,0,0,.303,.268,.362)
        e(belly,0,-.108,.274,.233,.124,.236)
        e(ink,0,-.056,.418,.186,.044,.074)
        tusks(t,.129,-.097,.349,.72)
        eyes(t,.166,.074,.245,hydra?blood:brass,.061)
        if(!eel)horns(t,.15,.144,-.045,dragon?.475:.267,brass)
        for(const side of sides){
          p(belly,[side*.14,.013,.14],[side*.553,.173,-.298],.109)
          if(dragon){
            p(brass,[side*.12,-.069,.321],[side*.528,-.294,.572],.026,.02)
            p(brass,[side*.528,-.294,.572],[side*.69,-.264,.792],.021)
          }
        }
      }
    })
    head.scale.setScalar(dragon?1.57:hydra?.84:eel?.72:1)
    motion.push(({phase,move,hit,load})=>{
      for(let i=0;i<n;i++){
        const a=i/(n-1),s=segments[i],wave=Math.sin(phase+i*.69+k*.84)
        if(hydra){
          s.position.set(j*.254*a+wave*.091,(2.01-Math.abs(j)*.21)*a-.34*a*hit,
            a*a*.635+hit*.38*a-load*a*.197)
        }else if(dragon){
          s.position.set(.245*wave+1.073*Math.sin(a*tau)*.88,.145+2.018*a+.3*wave-hit*a*.48,
            -1.8+2.617*a+hit*a*.5)
        }else if(eel)s.position.set(.22*wave,.36+.104*wave,-.99+1.81*a+hit*.127*a)
        else s.position.set(.083*wave,.06+1.05*a-.244*hit,-.41+.56*a+.41*a*hit)
      }
      head.position.copy(segments.at(-1).position)
      head.position.y+=.09;head.position.z+=.117
      head.rotation.y=.211*Math.sin(phase+.3*j)+.128*j
      head.rotation.x=hit*.4-.15*load
    })
  }
}

export function growing(root,kind,motion){
  const bamboo=kind==='bamboo',ghost=kind==='wraith'
  const trunk=bamboo?0x387531:ghost?0x31476b:0x6c3c21
  const leaf=ghost?ice:bamboo?0xa6d953:0xa542b6
  const face=part(root,0,.88,0,t=>{
    const {e,p,o}=t
    if(ghost){
      o(ice,0,.33,-.13,.513,.578,.16)
      for(const s of sides)p(ice,[s*.13,.2,-.04],[s*.59,.69,-.3],.12,.002)
    }
    e(trunk,0,0,0,.221,.474,.219)
    p(ghost?0x669fd2:trunk,[0,-.65,-.162],[0,.1,0],.04,.278)
    if(bamboo)for(let i=0;i<4;i++)p(leaf,[0,i*.213-.33,0],[0,i*.213-.294,0],.251,.233)
    e(trunk,0,.42,0,.294,.278,.263)
    eyes(t,.118,.409,.213,ghost?ice:brass,.048)
    for(let i=0;i<8;i++){
      const a=tau*i/8
      if(bamboo)e(i%2?leaf:trunk,.259*Math.sin(a),.674,.226*Math.cos(a),.101,.315,.078,0,-.76,a)
      if(!bamboo&&!ghost){
        const x=Math.sin(a),z=Math.cos(a)
        e(leaf,.29*x,.589,.29*z,.146,.095,.324,0,0,a)
        e(0xffb642,0,.637,0,.187,.184,.19)
      }
      if(!ghost)p(trunk,[0,-.311,0],[.493*Math.sin(a),-.861,.483*Math.cos(a)],.11)
    }
  })
  const branches=pair(face,.23,.14,0,({p,e},s)=>{
    for(let i=0;i<4;i++){
      const a=[s*(.117*i),-.13*i,.112*i]
      p(i%2?trunk:leaf,a,[s*(.117*i+.124),-.13*i-.14,.112*i+.124],.071,.064)
      e(leaf,a[0],a[1],a[2],.088,.178,.059,0,s*.692)
    }
    p(ghost?ivory:leaf,[s*.457,-.51,.43],[s*.751,-.46,.712],.086)
  })
  motion.push(({phase,move,hit,load})=>{
    face.position.y=.91+.064*Math.sin(phase)
    face.rotation.y=.173*Math.cos(phase)
    branches.forEach((a,i)=>{
      a.rotation.x=-.235*Math.cos(phase+i*3)-hit*.82
      a.rotation.z=sides[i]*(.033+.169*Math.cos(phase)+load*.73)
    })
  })
}

export function winged(root,kind,motion){
  const raven=kind==='raven',angler=kind==='angler',shell=kind==='clam'
  const color=raven?0x202535:angler?0x326492:shell?0x966584:0xa96526
  const core=part(root,0,.627,0,t=>{
    const {e,p,o}=t
    e(color,0,0,0,.391,.322,.508)
    if(raven){
      e(ink,0,.161,.37,.224,.221,.284)
      p(steel,[0,.16,.553],[0,.094,.923],.106)
      eyes(t,.133,.247,.558,ice,.037)
      for(let i=-2;i<=2;i++)p(ink,[0,0,-.39],[i*.161,-.173,-1],.096,.036)
    }else if(angler){
      eyes(t,.226,.134,.383,brass,.058)
      e(ink,0,-.036,.439,.279,.185,.095)
      for(let i=-2;i<=2;i++)p(ivory,[i*.093,-.165,.485],[i*.093,.013,.557],.036)
      p(ice,[0,.27,.11],[0,.707,.356],.022,.027)
      p(ice,[0,.707,.356],[0,.65,.591],.026,.022)
      e(0xffff9a,0,.611,.612,.092,.092,.092)
    }else if(shell){
      e(0xd194b9,0,.013,0,.614,.15,.522)
      e(ivory,0,.17,.105,.198,.19,.198)
      eyes(t,.106,.071,.423,brass,.048)
    }else{
      for(let i=0;i<4;i++){
        e(i%2?brass:color,0,.163+i*.164,-.066,.48-i*.107,.22,.41-i*.091)
      }
      p(ivory,[0,.658,-.066],[0,.947,-.294],.134)
      eyes(t,.149,.025,.461,ivory,.057)
    }
  })
  const wings=pair(core,.282,.057,-.04,({e,p},s)=>{
    if(raven||angler){
      for(let i=0;i<7;i++){
        const len=(raven?1:.56)*(1-i*.062)
        p(i%2?color:raven?0x4d536c:ice,[0,0,.19-.065*i],[len*s,.14,-i*.124+.15],.124,.014)
      }
    }else{
      for(let i=0;i<5;i++){
        e(i%2?color:shell?0xffb594:brass,s*(i*.069-.242),0,.023,.126,.079,.481,0,0,s*(.12-i*.125))
      }
    }
  })
  motion.push(({phase,move,hit,load})=>{
    core.position.y=(raven?1.16:angler?.85:.32)+Math.cos(phase)*.072
    core.rotation.x=hit*.416-load*.24
    wings.forEach((a,i)=>{
      if(raven||angler)a.rotation.z=sides[i]*(.55*Math.sin(phase)+load*.68)
      else{
        a.rotation.x=-.621-.15*Math.sin(phase)-.492*load+.641*hit
        a.position.y=.29+.056*Math.sin(phase)
      }
    })
  })
}
