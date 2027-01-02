import {manual,triggerManual,slots,nearestInteraction,pointsOfInterest} from './game.mjs'
import {dist} from './path.mjs'
import {unlock} from '../src/audio.mjs'
import {skill} from './skills.mjs'
import {$,keys as slotKeys} from './format.mjs'

const bar=['KeyK','KeyQ','KeyE','KeyR','Digit2','Digit3']
const movement=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
const screens={KeyB:'book',KeyC:'character',KeyM:'map',KeyH:'help',KeyI:'bag'}
function resourceHint(g){
  const sword=g.p.school==='sword'
  const sources=sword?['s0','s4','s10','s11','s2']:['t0','t4','t9']
  const bar=slots(g),id=sources.find(s=>bar.includes(s))
  if(!id)return '按 B 配入'+(sword?'裂空剑气留印':'掌心连雷使敌人感电')
  const action=id==='s2'?'命中三人留印':sword?'留印':'使敌人感电'
  return '先按 '+slotKeys[bar.indexOf(id)]+' 用'+skill(id).name+action
}
export function controls(c,ui){
  const keys=new Set(),canvas=$('scene')
  let cursor,zoom=1
  function active(){return c.game&&!c.locked&&!c.loading}
  function aim(){return cursor&&c.render.cam?c.render.pick(cursor):undefined}
  function sync(){
    const inp=c.game.input
    const down=(a,b)=>Number(keys.has(a)||keys.has(b))
    inp.dx=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')
    inp.dy=down('KeyS','ArrowDown')-down('KeyW','ArrowUp')
    inp.attack=keys.has('KeyJ')
    inp.aim=inp.attack?point():aim()
  }
  function reset(){
    keys.clear()
    if(!c.game)return
    c.game.input={dx:0,dy:0,attack:false,buffer:null}
  }
  const nearest=(list,radius,offset)=>{
    let best,minimum=radius
    for(const p of list){
      if(p.hp===0)continue
      const at=c.render.screen(p)
      const d=Math.hypot(at.x-cursor.x,at.y-cursor.y-offset*(p.boss?1.5:1))
      if(d<minimum){minimum=d;best=p}
    }
    return best
  }
  const target=()=>{
    if(!cursor||!c.render.cam)return
    const u=c.render.cam.u
    return nearest(c.game.enemies,u*1.05,u*.72)
  }
  function point(){
    return target()||aim()
  }
  function play(id,p){
    if(!id){ui.show('book');return}
    const g=c.game
    const status=id==='drink'?(manual(g,id,p)?'used':'failed'):triggerManual(g,id,p)
    if(status==='failed'&&!(g.hero.busyUntil>g.time)){
      if(id==='drink')g.say(!g.p.potions?'伤药用尽':'气血已满或伤药尚未冷却')
      else if((id==='s1'||id==='s8')&&!g.hero.marks.length||id==='t2'&&!g.enemies.some(e=>e.shock))g.say(resourceHint(g))
      else if(id!=='basic')g.say('检查目标、距离和冷却')
    }
  }
  c.play=id=>play(id,point())
  c.reset=reset
  c.zoom=n=>{
    zoom=n?Math.max(.65,Math.min(1.5,zoom+n)):1
    if(c.render.smoothZoom)c.render.smoothZoom(zoom)
    else c.render.setZoom(zoom)
  }
  window.addEventListener('keydown',e=>{
    if(!active()||e.metaKey||e.altKey||e.ctrlKey)return
    unlock()
    const key=e.code,g=c.game
    if(key==='Tab')return
    if(key==='Enter'&&document.activeElement?.tagName==='BUTTON')return
    if(e.repeat){if(key==='Space')e.preventDefault();return}
    if(key==='Escape'){
      e.preventDefault();reset()
      if(!g.paused)ui.show('menu')
      else if(ui.name!=='paused')ui.close()
      return
    }
    if(screens[key]){
      reset()
      if(ui.name===screens[key])ui.close()
      else ui.show(screens[key])
      return
    }
    if(g.paused)return
    e.preventDefault()
    if(key==='KeyT'){reset();ui.start();return}
    if(key==='KeyF'){reset();ui.talk();return}
    if(movement.includes(key)||key==='KeyJ'){
      ui.stop()
      g.target=g.walk=null
      keys.add(key);sync()
      if(key==='KeyJ')triggerManual(g,'basic',g.input.aim)
      c.display(g,true)
    }else if(key==='Space'){
      const {dx,dy}=g.input
      play('dodge',dx||dy?{x:g.hero.x+dx,y:g.hero.y+dy}:aim())
    }else if(key==='Digit1')play('drink')
    else if(bar.includes(key))c.play(slots(g)[bar.indexOf(key)])
  })
  window.addEventListener('keyup',e=>{
    keys.delete(e.code)
    if(active()&&!c.game.paused)sync()
  })
  window.addEventListener('pointerdown',unlock,{capture:true})
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  canvas.addEventListener('pointermove',e=>{
    if(!active()||c.game.paused)return
    cursor={x:e.clientX,y:e.clientY}
    const p=target()
    c.game.hover=p
    canvas.style.cursor=p?'pointer':'crosshair'
    c.game.input.aim=point()
  })
  canvas.addEventListener('pointerleave',()=>{
    cursor=null
    if(c.game){c.game.hover=null;c.game.input.aim=null}
  })
  canvas.addEventListener('pointerdown',e=>{
    if(!active()||c.game.paused||!c.render.cam)return
    const g=c.game
    cursor={x:e.clientX,y:e.clientY}
    e.preventDefault()
    const foe=target()
    if(e.button===2){c.play(slots(g)[0]);return}
    if(e.button!==0)return
    if(foe){manual(g,'attack',foe);return}
    const u=c.render.cam.u
    const poi=nearest(pointsOfInterest(g).filter(p=>p.type!=='station'&&p.type!=='landmark'&&p.type!=='boss'),1.3*u,u)
    if(poi){
      if(dist(g.hero,poi)<4.4&&nearestInteraction(g)?.id===poi.id)ui.talk()
      else ui.go(poi)
    }else ui.go(aim())
  })
  canvas.addEventListener('wheel',e=>{
    if(!active()||c.game.paused)return
    e.preventDefault()
    c.zoom(-Math.sign(e.deltaY)*.085)
  },{passive:false})
  return {sync,reset}
}
