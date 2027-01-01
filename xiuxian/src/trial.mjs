import {point,distance,angle,tilt} from './nav.mjs'
import {hurtHero} from './combat.mjs'
import {rollSword} from './gear.mjs'

export const finalFloor=18
const names=['听风','穿林','拨云','雁阵','寒池','惊雷','烛影','围猎','回澜','追月','饮雪','天罚','照骨','无相','碎星','万剑','寂灭','问心']
// w/h = wolf/handler. Capitals are elite, B is the thunder beast.
const patterns=[
  ['ww','hw','H'],['wh','Ww','Hw'],['hw','ww','B'],
  ['wwh','Ww','hH'],['hh','wWw','WH'],['Ww','wH','B']
]
export function challenge(floor){
  const level=Math.min(floor,finalFloor)
  const waves=patterns[(level-1)%6].slice()
  if(level>6)waves.splice(2,0,level>12?'wWh':'Ww')
  if(level>12)waves.unshift(level%2?'Hh':'WwW')
  const ward=floor>=4&&floor%3===1
  const rule=ward?'玄冰袭来时，踏入蓝色护阵避寒。':floor>=2?'红圈合拢前闪出雷区。圈内的敌人也会被雷击。':''
  return {name:names[level-1],waves,floor,ward,rule,count:waves.length,wave:0,
    delay:0,storm:null,spring:null,timer:3600,done:false}
}

function spawn(w){
  const t=w.trial,pattern=t.waves[t.wave++]
  for(const [i,letter] of [...pattern].entries()){
    const kind=({w:'wolf',h:'handler',b:'boss'})[letter.toLowerCase()]
    const elite=letter!=='B'&&letter===letter.toUpperCase()
    let a=1.35+(t.wave-1)*2.4+i*2*Math.PI/pattern.length
    let pos=point(50+16*Math.sin(a),50-14*Math.cos(a))
    for(let j=0;j<16&&distance(pos,w.hero.pos)<3.2;j++){
      a+=Math.PI/8
      pos=point(50+16*Math.sin(a),50-14*Math.cos(a))
    }
    const base=kind==='boss'?415:kind==='handler'?90:68
    const hp=Math.round(base*(elite?1.36:1)*(1+Math.min(18,t.floor)*.105))
    w.enemies.push({id:'shade-'+t.wave+'-'+i,hp,maxHp:hp,kind,elite,pos,dir:angle(pos,w.hero.pos)})
  }
}
export function begin(w){
  w.trial=challenge(w.cultivation.floors+1)
  w.hero.hp=w.hero.maxHp
  w.potions=3
  spawn(w)
}

export function advanceTrial(w,dt){
  const t=w.trial,h=w.hero
  if(t.done||!h.hp)return []
  if(!w.enemies.length){
    if(!t.delay){
      t.storm=null
      w.waves=[]
      if(t.wave===t.count){
        t.done=true
        return [{kind:'victory'}]
      }
      t.delay=3400
      t.spring=point(50,50)
    }
    if(t.spring&&distance(h.pos,t.spring)<1.9){
      h.hp=Math.min(h.maxHp,h.hp+28)
      t.spring=null
      return [{kind:'heal'}]
    }
    t.delay=Math.max(0,t.delay-dt)
    if(!t.delay){
      t.spring=null
      t.timer=3000
      spawn(w)
      return [{kind:'reinforce'}]
    }
    return []
  }
  if(t.floor<2)return []
  t.timer-=dt
  if(t.timer<=0){
    if(t.ward){
      const a=angle(h.pos,point(50,50))
      const pos=[h.pos[0]+4*Math.sin(a),0,h.pos[2]+4*Math.cos(a)]
      t.storm={pos,age:0,radius:2.1,charge:2000}
    }else t.storm={pos:h.pos.slice(),age:0,radius:t.floor>=8?2.4:1.95,charge:1200}
    t.timer=t.floor%3===2?4100:5500
    return [{kind:'windup'}]
  }
  const storm=t.storm
  if(storm){
    storm.age+=dt
    if(storm.age>=storm.charge+350)t.storm=null
    else if(storm.age>=storm.charge&&!storm.hit){
      storm.hit=true
      const inside=a=>distance(storm.pos,a.pos)<=storm.radius
      const hits=inside(h)!==t.ward?hurtHero(w,storm,18):[]
      // Lure a pursuer under the bolt. The blast can also strike the boss.
      if(!t.ward)for(const e of w.enemies){
        if(!inside(e)||e.hp<=0)continue
        const amount=Math.ceil(e.maxHp*.15)
        e.hp=Math.max(0,e.hp-amount)
        e.flashMs=120
        hits.push({kind:'hit',position:e.pos.slice(),amount,target:e,source:storm})
      }
      return [{kind:'thunder'},...hits]
    }
  }
  return []
}
export function reward(w,random=Math.random){
  const t=w.trial,c=w.cultivation
  if(!t?.done||t.floor!==c.floors+1)return null
  const item=rollSword(Math.max(2,t.floor),random)
  item.id='trial-'+t.floor
  if(t.floor%6===0)item.tier=Math.max(4,item.tier)
  if(t.floor===finalFloor)item.tier=5
  const gain=80+Math.min(18,t.floor)*7
  w.inventory.push(item)
  c.floors++
  c.essence+=gain
  return {item,gain}
}

export function signs(w,view,ctx){
  const {storm,spring,ward}=w.trial
  const scale=view.scale,ratio=Math.sin(tilt)
  ctx.save()
  if(spring||storm){
    const [x,y]=view.screen(spring||storm.pos)
    const r=scale*(spring?1.9:storm.radius)
    const color=spring?'#80ffcf':ward?'#89dcff':'#ff7951'
    ctx.lineWidth=2
    ctx.shadowColor=color;ctx.shadowBlur=8
    function disk(size,fill){
      ctx.beginPath()
      ctx.ellipse(x,y,r*size,r*size*ratio,0,0,2*Math.PI)
      ctx.strokeStyle=color;ctx.stroke()
      ctx.fillStyle=fill;ctx.fill()
    }
    disk(1,color+'26')
    if(spring){
      ctx.font='bold 16px serif';ctx.textAlign='center';ctx.fillStyle='#e5fff5'
      ctx.fillText('回春',x,y+4)
    }else if(ward){
      disk(Math.min(1,storm.age/storm.charge),'#50b2fc4a')
      ctx.font='bold 16px serif';ctx.textAlign='center';ctx.fillStyle='#ecfffb'
      ctx.fillText('护心',x,y+5)
    }else if(!storm.hit)disk(storm.age/storm.charge,'#f254233c')
    else{
      ctx.strokeStyle='#fff8cf';ctx.shadowBlur=17;ctx.lineWidth=4
      ctx.beginPath();ctx.moveTo(x,y)
      for(let i=1;i<=20;i++)ctx.lineTo(x+Math.sin(i*17+storm.age*.03)*18,y-y*i/20)
      ctx.stroke()
    }
  }
  ctx.restore()
}
