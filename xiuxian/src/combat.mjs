import {stats} from './growth.mjs'
import {angle,clear,distance,move} from './nav.mjs'

function event(kind,source,target=source,amount=0){
  return {kind,source,target,amount,position:target.pos.slice()}
}

export function damageEnemy(w,enemy,amount,source='blade'){
  if(enemy.hp<=0)return []
  const {power,crit,recall}=stats(w)
  const critical=!w.training&&(w.hero.riposteMs>0||(crit>0&&Math.random()<crit))
  if(critical)w.hero.riposteMs=0
  const exposed=enemy.kind==='boss'&&enemy.action==='Stunned'
  amount=Math.round(amount*power*(source==='recall'?recall:1)*(critical?1.65:1)*(exposed?1.25:1))
  enemy.hp=Math.max(0,enemy.hp-amount)
  enemy.flashMs=120
  const out=[{...event('hit',w.hero,enemy,amount),crit:critical}]
  if(!enemy.hp)out.push(event('kill',w.hero,enemy,amount))
  return out
}
export function hurtHero(w,enemy,amount){
  const h=w.hero
  if(h.hp<=0)return []
  if(h.action==='Dodge'&&h.animMs>=75&&h.animMs<225){
    if(w.chapter?.qi&&!h.riposted){
      h.riposteMs=2400
      h.riposted=true
      w.qiCd=Math.max(0,(w.qiCd||0)-2000)
    }
    return [event('evade',enemy,h)]
  }
  amount=Math.round(amount*(1-stats(w).guard))
  h.hp=Math.max(0,h.hp-amount)
  h.flashMs=120
  if(!h.action){h.action='Hurt';h.animMs=0}
  return [event('hurt',enemy,h,amount)]
}

// Tip bone local XZ sampled every 10ms from 120 through 220ms in bridge.glb.
const tips=[
  [[-1.5,.48],[-1.38,.94],[-1.16,1.36],[-.85,1.73],[-.48,2.01],[-.08,2.15],[.22,2.1],[.5,1.98],[.74,1.8],[.92,1.57],[1.03,1.31]],
  [[.93,.92],[.83,1.28],[.67,1.61],[.44,1.89],[.18,2.07],[-.1,2.16],[-.43,2.1],[-.74,1.95],[-.99,1.73],[-1.16,1.46],[-1.26,1.16]],
  [[-.47,.81],[-.43,1.19],[-.37,1.53],[-.29,1.81],[-.2,2.04],[-.1,2.16],[-.11,2.14],[-.12,2.11],[-.12,2.06],[-.13,2],[-.14,1.93]]
]
function contact(h,e,from,to){
  const dx=e.pos[0]-h.pos[0],dz=e.pos[2]-h.pos[2],s=Math.sin(h.dir),c=Math.cos(h.dir)
  const x=c*dx-s*dz,z=c*dz+s*dx
  if(z<-.15)return false
  for(let i=Math.ceil((from-120)/10);i<=(to-120)/10;i++){
    const [a,b]=tips[h.step-1][i]
    const k=Math.max(0,Math.min(1,(x*a+z*b)/(a*a+b*b)))
    if(Math.hypot(x-k*a,z-k*b)<(e.kind==='boss'?.95:.46))return true
  }
  return false
}
function startSwing(w,dir,step,out){
  const h=w.hero
  h.comboMs=0
  h.dir=dir;h.action='Slash'+step;h.animMs=0;h.step=step
  h.strikeId=w.strikeId=(w.strikeId??0)+1
  h.hitIds=new Set()
  h.queuedAttack=null
  out.push({...event('swing',h),step,strikeId:h.strikeId})
}
// Clip the centre line to the walkable surface, then test each target's own
// sight line so that standing beside a wall does not allow a hit through it.
function qiSlash(w,dir,out){
  const h=w.hero, dx=Math.sin(dir), dz=Math.cos(dir)
  const ray=event('qiSlash',h)
  ray.end=h.pos.slice()
  let range=0
  for(let i=1;i<=90;i++){
    const pos=w.mesh.at(h.pos[0]+dx*i*.08,h.pos[2]+dz*i*.08)
    if(!w.mesh.ok(pos[0],pos[2]))break
    ray.end=pos
    range=i*.08
  }
  out.push(ray)
  const hits=[]
  for(const e of w.enemies){
    if(e.hp<=0)continue
    const x=e.pos[0]-h.pos[0],z=e.pos[2]-h.pos[2]
    const along=x*dx+z*dz
    if(along<0||along>range||Math.abs(x*dz-z*dx)>(e.kind==='boss'?1.26:.84))continue
    if(clear(h.pos,e.pos,w.mesh))hits.push({e,along})
  }
  for(const {e} of hits.sort((a,b)=>a.along-b.along)){
    out.push(...damageEnemy(w,e,32))
    ray.mark=e.pos.slice()
  }
  w.qiCd=5000
  Object.assign(h,{dir,action:'Cast',animMs:0,hitStop:0,queuedAttack:null,qiBuffer:null,comboMs:0})
}

function player(w,cmd,dt,out){
  const h=w.hero
  const aim=cmd.attackTarget?.hp>0?angle(h.pos,cmd.attackTarget.pos):cmd.aim??h.dir
  const slash=h.action?.startsWith('Slash')
  const ready=!h.action||slash&&h.animMs>=220
  h.comboMs=Math.max(0,(h.comboMs||0)-dt)
  h.riposteMs=Math.max(0,(h.riposteMs||0)-dt)
  w.qiCd=Math.max(0,(w.qiCd||0)-dt)
  if(h.qiBuffer&&(h.qiBuffer.ttl-=dt)<=0)h.qiBuffer=null
  if(cmd.qiSlash&&w.chapter?.qi&&!w.qiCd)h.qiBuffer={dir:aim,ttl:340}
  if(cmd.dodge&&!h.dodgeCd&&ready){
    h.action='Dodge';h.animMs=0;h.dir=cmd.dodgeDir??aim;h.dodgeCd=1200
    h.riposted=false
    h.queuedAttack=h.qiBuffer=null
    out.push(event('dodge',h))
  }else if(h.qiBuffer&&ready){
    qiSlash(w,h.qiBuffer.dir,out)
  }else if(cmd.attack){
    if(!h.action)startSwing(w,aim,h.comboMs>0?h.step%3+1:1,out)
    else if(slash&&h.animMs>=280)h.queuedAttack=aim
  }
  h.dodgeCd=Math.max(0,(h.dodgeCd||0)-dt)
  if(!h.action)return
  const prev=h.animMs
  const pause=Math.min(dt,h.hitStop||0)
  h.hitStop=(h.hitStop||0)-pause
  h.animMs+=dt-pause
  const t=h.animMs
  if(h.action==='Dodge'){
    const travel=ms=>1.48*(1-Math.cos(Math.PI*Math.min(ms,300)/300))
    move(h,h.dir,travel(t)-travel(prev),w.mesh)
    if(t>=300)h.action=null
  }else if(h.action==='Cast'){
    if(t>=600)h.action=null
  }else if(h.action==='Hurt'){
    if(t>=320)h.action=null
  }else if(h.action.startsWith('Slash')){
    if(h.step===3&&prev<165){
      const meters=.56*(Math.min(t,165)-prev)/165
      const forwardX=Math.sin(h.dir),forwardZ=Math.cos(h.dir)
      const blocked=w.enemies.some(e=>e.hp>0&&distance(h.pos,e.pos)<.86&&
        (e.pos[0]-h.pos[0])*forwardX+(e.pos[2]-h.pos[2])*forwardZ>0)
      if(!blocked)move(h,h.dir,meters,w.mesh)
    }
    if(prev<220&&t>=120&&t>prev){
      for(const e of w.enemies){
        if(e.hp<=0||h.hitIds.has(e.id)||!contact(h,e,Math.max(120,prev),Math.min(220,t)))continue
        if(!clear(h.pos,e.pos,w.mesh))continue
        h.hitIds.add(e.id)
        const hits=damageEnemy(w,e,[12,14,22][h.step-1])
        if(h.hitIds.size===1)h.hitStop=hits[0].crit?70:h.step===3?60:45
        Object.assign(hits[0],{strikeId:h.strikeId,step:h.step})
        out.push(...hits)
      }
    }
    if(t>=400){
      h.action=null
      if(h.hitIds.size)h.comboMs=260
      if(h.queuedAttack!=null){
        startSwing(w,h.queuedAttack,h.step%3+1,out)
        h.animMs=t-400
      }
    }
  }
}

function ai(w,e,dt,out){
  const h=w.hero, handler=e.kind==='handler'
  const d=distance(h.pos,e.pos)
  const action=name=>{e.action=name;e.animMs=0}
  e.animMs=(e.animMs||0)+dt
  if(!e.action){
    if(w.zone!=='arena'&&(d>8||!clear(e.pos,h.pos,w.mesh)))return
    e.dir=angle(e.pos,h.pos)
    if(d>(handler?2:3.6)){
      move(e,e.dir,(handler?2.5:3.2)*dt/1000,w.mesh)
    }else{
      action('Windup')
      out.push(event('windup',e))
    }
  }else if(e.action==='Windup'&&e.animMs>=650){
    action(handler?'Slash1':'Pounce')
    e.lunge=Math.max(0,d-.84)
    e.connected=false
    out.push(event('swing',e))
  }else if(e.action==='Pounce'||e.action==='Slash1'){
    if(!handler)move(e,e.dir,Math.min(4,e.lunge)*dt/310,w.mesh)
    if(!e.connected&&(!handler||e.animMs>=150&&e.animMs<=220)
      &&distance(e.pos,h.pos)<(handler?2.35:1.32)
      &&Math.cos(e.dir-angle(e.pos,h.pos))>.3&&clear(e.pos,h.pos,w.mesh)){
      e.connected=true
      out.push(...hurtHero(w,e,handler?16:12))
    }
    if(e.animMs>=(handler?400:310)){
      // Elite enemies turn once for the follow-up, then commit to the new line.
      if(e.elite&&!e.followup&&distance(e.pos,h.pos)<(handler?2.35:4)&&clear(e.pos,h.pos,w.mesh)){
        e.followup=true
        e.dir=angle(e.pos,h.pos)
        action('Windup')
        out.push(event('windup',e))
      }else{
        e.followup=false
        action('Recover')
      }
    }
  }else if(e.action==='Recover'&&e.animMs>=1050)action(null)
}

export function stepCombat(w,cmd,dtMs){
  const out=[]
  for(const a of [w.hero,...w.enemies])a.flashMs=Math.max(0,(a.flashMs||0)-dtMs)
  if(w.hero.hp>0)player(w,cmd,dtMs,out)
  for(const e of w.enemies){
    if(e.hp>0&&w.hero.hp>0&&(e.kind==='wolf'||e.kind==='handler'))ai(w,e,dtMs,out)
  }
  return out
}
