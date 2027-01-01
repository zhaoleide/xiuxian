import {angle,clear,distance,point,W} from './nav.mjs'
import {maps} from './terrain.mjs'
import {hurtHero} from './combat.mjs'

const pillars=maps.pool[3].map(([x,z,r])=>({pos:point(x,z),r}))

function summon(w,b){
  const h=w.hero,dir=angle(h.pos,b.pos)
  for(const side of [-1,1]){
    // Try the flanks first, then rotate around the hero near banks or pillars.
    let pos=h.pos.slice()
    for(let i=0;i<16;i++){
      const a=dir+side*(1+i*Math.PI/8)
      const p=w.mesh.at(h.pos[0]+4*Math.sin(a),h.pos[2]+4*Math.cos(a))
      if(clear(h.pos,p,w.mesh)&&distance(p,b.pos)>1.5&&
        !w.enemies.some(e=>e.summon&&distance(p,e.pos)<1)){
        pos=p
        break
      }
    }
    w.enemies.push({id:'pack'+side,kind:'wolf',summon:true,hp:36,maxHp:36,pos,dir:angle(pos,h.pos)})
  }
}

function advanceWaves(w,b,dt,out){
  const p=w.hero.pos
  for(const wave of w.waves){
    const prev=wave.radius
    wave.radius+=7*dt/1000
    const d=distance(wave.pos,p)
    if(!wave.connected&&d>=prev-.3&&d<=wave.radius+.3){
      wave.connected=true
      if(p[0]>=W*.35)out.push(...hurtHero(w,b,14))
    }
  }
  w.waves=w.waves.filter(wave=>wave.radius<30)
}

export function stepBoss(w,dt){
  const b=w.enemies.find(e=>e.kind==='boss'),h=w.hero,out=[]
  if(!b||b.hp<=0||h.hp<=0)return out
  const emit=kind=>out.push({kind,source:b,target:b,amount:0,position:b.pos.slice()})
  const start=action=>{b.action=action;b.animMs=0}
  w.waves??=[]
  advanceWaves(w,b,dt,out)
  if(h.hp<=0)return out
  if(!b.enraged&&b.hp<=b.maxHp/2){
    b.enraged=true
    if(!w.handlerDead){
      summon(w,b)
      emit('summon')
    }
  }
  const prev=b.animMs||0
  b.animMs=prev+dt
  if(!b.action){
    const d=distance(b.pos,h.pos)
    if(d<=10){
      b.dir=angle(b.pos,h.pos)
      b.remaining=d+1.8
      start('Windup')
      emit('windup')
    }
  }else if(b.action==='Windup'&&b.animMs>=1050){
    start('Charge')
    b.connected=false
    emit('swing')
  }else if(b.action==='Charge'){
    const step=Math.min(b.remaining,14*dt/1000)
    const next=w.mesh.at(b.pos[0]+step*Math.sin(b.dir),b.pos[2]+step*Math.cos(b.dir))
    // Keep the charge straight. The normal movement helper slides along walls.
    if(pillars.some(p=>distance(next,p.pos)<p.r+.55&&distance(next,p.pos)<distance(b.pos,p.pos))){
      start('Stunned')
      emit('stun')
    }else if(!clear(b.pos,next,w.mesh)){
      start('Recover')
    }else{
      b.pos=next
      b.remaining-=step
      if(!b.connected&&distance(b.pos,h.pos)<1.45&&clear(b.pos,h.pos,w.mesh)){
        b.connected=true
        out.push(...hurtHero(w,b,22))
      }
      if(b.remaining<=0)start('Recover')
    }
  }else if(b.action==='Stunned'||b.action==='Recover'){
    if(b.animMs>=(b.action==='Stunned'?2000:1250)){
      start(b.enraged?'Roar':null)
      if(b.enraged)emit('roar')
    }
  }else if(b.action==='Roar'){
    for(const t of [700,2200]){
      if(b.animMs>=t&&prev<t){
        w.waves.push({pos:b.pos.slice(),radius:0,connected:false})
        emit('wave')
      }
    }
    if(b.animMs>=2650)start(null)
  }
  return out
}
