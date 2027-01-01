import {part,ink,brass,ivory,ice,blood,steel,walnut,eyes,horns,tusks,sides,tau} from './parts.mjs'

export function quadruped(root,kind,motion){
  const pig=kind==='boar',cat=kind==='leopard',lizard=kind==='lizard',croc=kind==='croc'
  const reptile=croc||lizard
  const color=pig?0x624138:cat?0xcae0ee:lizard?0xbf4522:croc?0x3f6756:0x415467
  const mane=pig?0x2b2123:cat?0x7496a4:lizard?0xff8a28:croc?0x2c4d37:0x8fa6c5
  const h=reptile?.38:pig?.69:.76
  const body=part(root,0,h,0,({e,p,b})=>{
    e(color,0,0,0,pig?.477:.36,pig?.533:reptile?.274:.367,.874)
    e(mane,0,.052,.424,pig?.435:.31,pig?.448:.27,.491)
    if(!cat)for(let i=-5;i<=5;i++){
      const a=(1-.019*i*i)
      p(mane,[0,h*.28,i*.145],[0,h*a*(reptile?1.35:.93),i*.145-.105],.092)
      if(croc)for(const s of sides)b(0x769059,.17*s,.176,i*.117,.142,.114,.103)
    }
    if(cat)for(let i=0;i<30;i++){
      const theta=i*2.39
      e(i%4?ink:0x49566a,.335*Math.sin(theta),.353*Math.cos(theta),i*.043-.67,.061,.056,.062)
    }
  })
  const head=part(body,0,pig?.123:.059,.685,t=>{
    const {e,p}=t
    e(color,0,0,.167,pig?.378:.274,pig?.35:.261,.356)
    const len=croc?.64:pig?.34:.25
    e(cat?ivory:color,0,-.08,.34+len*.38,croc?.223:.202,.139,len)
    e(pig?0xb88272:ink,0,-.044,.34+len*1.25,.155,.091,.047)
    if(croc)for(const f of sides)for(let i=0;i<8;i++){
      p(ivory,[f*.18,-.128,.454+.065*i],[f*.2,.024,.485+.065*i],.032)
    }
    eyes(t,.193,.071,.393,lizard?brass:0xff9c45,.044)
    if(pig)tusks(t,.194,-.171,.469,1.38)
    for(const s of sides){
      if(!reptile)p(mane,[s*.17,.153,.123],[s*.328,.383,.078],.116,cat?.05:.009)
      if(lizard)for(let j=0;j<6;j++){
        const a=j*.56
        p(mane,[s*.139,.05,.13],[s*.52*Math.sin(a),.51*Math.cos(a),-.138],.114,.065)
      }
    }
  })
  const legs=[]
  for(const s of sides)for(const f of sides){
    const upper=part(body,s*.265,0,f*.45,({e,p})=>{
      e(color,s*.049,-h*.19,0,.164,h*.37,.197)
      p(color,[0,-.06,0],[s*(reptile?.258:.05),-h*.48,-f*.096],.149,.079)
    })
    const lower=part(upper,s*(reptile?.258:.05),-h*.48,-f*.096,({e,p})=>{
      p(mane,[0,0,0],[s*.028,-h*.422,f*.099],.092,.056)
      e(pig?ink:mane,s*.028,-h*.44,f*.099+.044,.094,.081,.128)
      if(!pig)for(let j=-1;j<=1;j++)p(ivory,[s*.026+j*.042,-h*.46,.072+f*.096],[s*.026+j*.042,-h*.516,.205+f*.096],.026)
    })
    legs.push({s,f,upper,lower})
  }
  const tail=part(body,0,0,-.692,({p,e})=>{
    p(color,[0,0,0],[0,pig?.12:-.1,-.49],croc?.28:.087,reptile?.14:.065)
    if(!pig)p(mane,[0,-.1,-.49],[.211,cat?.33:-.164,-1.099],reptile?.14:.073,cat?.057:.01)
    if(cat)e(ink,.205,.327,-1.082,.081,.094,.081)
  })
  motion.push(({phase,move,hit,load})=>{
    body.position.y=h+move*.056*Math.cos(phase*2)+hit*.117-load*.15
    body.rotation.x=load*.164-hit*.187
    head.rotation.x=load*.46-hit*.49-.054*Math.cos(phase)
    head.rotation.z=.047*Math.cos(phase-.31)
    tail.rotation.y=.33*Math.sin(phase-.38)+.17
    legs.forEach(({s,f,upper,lower})=>{
      const a=phase+(s*f===1?Math.PI:0)
      upper.rotation.x=move*.57*Math.sin(a)-.47*hit*f
      lower.rotation.x=move*.43*Math.max(0,Math.cos(a))*f-load*.22
    })
  })
}

export function crawler(root,kind,motion){
  const crab=kind==='crab',wasp=kind==='wasp',scorpion=kind==='scorpion',spider=kind==='spider'
  const tint=crab?0xd74924:wasp?0xf3b738:spider?0x723a95:0xb57030
  const h=wasp?1.21:.38
  const body=part(root,0,h,0,t=>{
    const {p,e,r}=t
    if(wasp){
      e(ink,0,0,0,.209,.221,.433)
      e(ink,0,.092,.347,.224,.201,.22)
      e(tint,0,-.106,-.344,.215,.22,.322)
      for(let i=0;i<3;i++)e(ink,0,-.085-.03*i,-.263-.128*i,.222-i*.013,.227-i*.015,.046)
      p(ivory,[0,-.16,-.6],[0,-.29,-.96],.052)
      eyes(t,.128,.112,.52,0xff413c,.067)
    }else{
      e(tint,0,.024,0,crab?.545:.361,.254,.411)
      if(spider)e(ink,0,.161,-.332,.348,.33,.403)
      if(spider)for(const s of sides)p(blood,[s*.14,.422,-.406],[-s*.09,.469,-.194],.056,.064)
      if(crab)for(let i=-2;i<=2;i++)r(0xffac68,i*.186,.203,0,.114,.17,.128)
      e(spider?0x382446:tint,0,.041,.312,.266,.239,.181)
      eyes(t,.167,.134,.425,spider?0xff1955:ivory,.065)
      tusks(t,.073,-.073,.423,.59)
    }
  })
  const legs=[],claws=[]
  for(const s of sides){
    for(let i=0;i<(wasp?3:4);i++){
      const d=i*.189-.291
      const leg=part(body,s*(crab?.4:wasp?.1:.21),0,d,t=>{
        const p=t.p,knee=[s*.342,wasp?-.09:.236,d*.818]
        p(wasp?ink:tint,[0,0,0],knee,wasp?.031:.06,wasp?.019:.047)
        p(ink,knee,[s*(wasp?.32:.66),-.369,d*1.23],wasp?.024:.059)
      })
      legs.push({s,leg,i})
    }
    if(crab||scorpion){
      const claw=part(body,s*.292,.018,.231,({e,p})=>{
        p(tint,[0,0,0],[s*.411,.108,.289],.075,.117)
        e(tint,s*.421,.131,.463,.169,.149,.241)
        p(crab?0xf57a38:brass,[s*.431,.162,.498],[s*.47,.313,.934],.123)
        p(tint,[s*.422,.124,.536],[s*.27,.155,.86],.114)
      })
      claws.push({s,claw})
    }
    if(wasp)claws.push({s,claw:part(body,s*.12,.15,.12,({e})=>{
      e(0xd3e8f3,s*.359,0,-.074,.411,.021,.155,0,0,s*.22)
      e(0xa4cdf1,s*.286,0,-.236,.317,.019,.114,0,0,s*.53)
    })})
  }
  if(scorpion)claws.push({s:0,claw:part(body,0,.05,-.26,({e,p})=>{
    for(let i=0;i<10;i++){
      const a=i*Math.PI/9
      e(i===9?blood:tint,0,.54-.532*Math.cos(a),-.509*Math.sin(a),.141-i*.004,.165,.144)
    }
    p(ink,[0,1.062,0],[0,.84,.334],.097)
  })})
  motion.push(({phase,move,hit,load})=>{
    const gather=wasp||spider?load:0
    body.position.y=h+.06*Math.cos(phase)+hit*.134-(wasp?.14:.09)*gather
    body.rotation.x=hit*.25-gather*(wasp?.51:.26)
    legs.forEach(({s,leg,i})=>{
      const t=phase+(i%2?Math.PI:0)
      leg.rotation.y=s*.21*move*Math.sin(t)
      leg.rotation.z=s*(.18*move*Math.max(0,Math.cos(t))+gather*(i<2?.21:-.26))
    })
    claws.forEach(({s,claw})=>{
      if(s===0)claw.rotation.x=hit*1.02-.27*load
      else if(wasp)claw.rotation.z=s*(Math.sin(phase)*1.13+load*.85-hit*.49)
      else claw.rotation.y=s*(.37*load-.51*hit)
    })
  })
}
