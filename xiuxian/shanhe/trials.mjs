import {challenge,reward,finalFloor} from '../src/trial.mjs'
import {spawn} from './encounters.mjs'
import {dist} from './path.mjs'

export function beginTrial(g){
  if(g.p.cultivation.floors>=finalFloor)return false
  g.trial=challenge(g.p.cultivation.floors+1)
  g.hero.hp=g.hero.maxHp
  g.p.potions=3
  next(g)
  return true
}
function next(g){
  const t=g.trial,pattern=t.waves[t.wave++]
  t.timer=3.6;t.spring=null;t.delay=0
  for(const [i,letter] of [...pattern].entries()){
    const kind=({w:'wolf',h:'handler',b:'horn'})[letter.toLowerCase()]
    const elite=letter!=='B'&&letter===letter.toUpperCase()
    let a=t.wave*2.4+i*Math.PI*2/pattern.length
    const pos=()=>({x:24+Math.sin(a)*10,y:24-Math.cos(a)*10})
    while(dist(pos(),g.hero)<4)a+=Math.PI/6
    const e=spawn(g,kind,pos(),t.floor*3,{trial:true,elite})
    const base=kind==='horn'?415:kind==='handler'?90:68
    e.hp=e.maxHp=Math.round(base*(elite?1.36:1)*(1+t.floor*.105))
    e.name=(elite?'精魄 · ':'幻影 · ')+e.name
  }
}
function storm(g,dt){
  const {trial:t,hero:h}=g
  if(t.floor<2)return
  t.timer-=dt
  if(t.timer<=0){
    const dir=Math.atan2(24-h.y,24-h.x),d=t.ward?4:0
    t.storm={kind:t.ward?'ward':'storm',x:h.x+Math.cos(dir)*d,y:h.y+Math.sin(dir)*d,
      warning:true,safe:t.ward,start:g.time,until:g.time+(t.ward?2:1.2),
      radius:t.ward?2.1:t.floor>=8?2.4:1.95}
    g.hazards.push(t.storm)
    t.timer=t.floor%3===2?4.1:5.5
  }
  const z=t.storm
  if(!z||g.time<z.until)return
  g.hazards=g.hazards.filter(v=>v!==z)
  t.storm=null
  if((dist(h,z)<=z.radius)!==t.ward)g.hurt(18,'storm')
  if(!t.ward)for(const e of g.enemies)if(dist(e,z)<=z.radius){
    e.hp=Math.max(0,e.hp-Math.ceil(e.maxHp*.15))
    e.flash=g.time+.12
  }
  g.effects.push({kind:t.ward?'ring':'bolt',x:z.x,y:z.y,start:g.time,duration:.4,radius:z.radius})
}
export function tickTrial(g,dt){
  const {trial:t,hero:h}=g
  if(!t||t.done||!h.hp)return
  if(g.enemies.length){storm(g,dt);return}
  if(!t.delay){
    g.hazards=[];t.storm=null
    if(t.wave>=t.count){
      t.done=true
      // Retain the exact first-clear table. Send its one weapon through the
      // common award path once, including when the bag is already full.
      const win=reward({trial:t,cultivation:g.p.cultivation,inventory:[]},g.rng)
      if(win){
        g.p.cultivation.essence=Math.min(Number.MAX_SAFE_INTEGER,g.p.cultivation.essence)
        g.give(win.item,true)
        g.say('问心台第 '+t.floor+' 重已破 · 灵气 +'+win.gain,'rare')
        g.save()
      }
      return
    }
    t.delay=g.time+3.4;t.spring={x:24,y:24}
  }
  if(t.spring&&dist(h,t.spring)<1.9){
    h.hp=Math.min(h.maxHp,h.hp+28)
    g.say('回春 · 气血恢复')
    t.spring=null
  }
  if(t.delay<=g.time)next(g)
}
