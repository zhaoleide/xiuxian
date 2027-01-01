import {angle,distance,route,clear} from './nav.mjs'
import {unlock} from './audio.mjs'

export function controls(w,view,canvas,act){
  const keys=new Set()
  let qiSlash=false,held=false,strike=false,dodge=false,aimPoint=null,target=null,object=null
  const h=w.hero
  function reset(){
    keys.clear();held=strike=dodge=qiSlash=false;target=object=null
    h.qiBuffer=null;h.queuedAttack=null;w.path=[];w.hover=null
  }
  function seek(o){
    reset()
    if(!o)return
    w.path=route(h.pos,o.pos,w.mesh)
    if(o.kind!=='ground')object=o
  }
  function find(e){
    const visible=[...w.enemies,...w.npcs,...w.places]
    return visible.filter(o=>{
      if(o.labelXY&&Math.abs(e.clientX-o.labelXY[0])<55&&Math.abs(e.clientY-o.labelXY[1])<18)return true
      const [x,y]=view.screen(o.pos,.7)
      const sx=o.kind==='boss'?85:o.hp?42:45
      return Math.abs(e.clientX-x)<sx && Math.abs(e.clientY-y)<(o.kind==='boss'?75:o.hp||o.kind==='npc'?52:36)
    }).sort((a,b)=>distance(h.pos,a.pos)-distance(h.pos,b.pos))[0]
  }
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  canvas.addEventListener('pointermove',e=>{
    if(w.paused||w.loading)return
    aimPoint=view.pick(e.clientX,e.clientY)
    w.hover=find(e)
    canvas.style.cursor=w.hover?.hp?'crosshair':w.hover?'pointer':'default'
  })
  canvas.addEventListener('pointerdown',e=>{
    if(w.loading||w.paused)return
    unlock()
    if(e.button===2){act('skill2');return}
    const p=aimPoint=view.pick(e.clientX,e.clientY)
    const o=find(e)
    if(o?.hp){
      target=o;object=null;held=true;w.path=[]
    }else if(o)seek(o)
    else if(p){
      seek({kind:'ground',pos:p})
      w.click=w.path.length?{pos:p,time:w.timeMs}:null
    }
  })
  window.addEventListener('pointerup',()=>{held=false})
  window.addEventListener('keydown',e=>{
    if(e.repeat||w.loading||e.ctrlKey||e.metaKey||e.altKey)return
    if(e.code==='Escape'){e.preventDefault();act(w.paused?'close':'pause');return}
    if(e.code==='KeyI'){act(w.paused?'close':'bag');return}
    if(w.paused)return
    unlock()
    keys.add(e.code)
    if(e.code==='Space'){e.preventDefault();dodge=true}
    if(e.code==='KeyJ')strike=true
    const k={KeyC:'cultivate',KeyQ:'skill4',KeyF:'near',KeyK:'skill2',Digit1:'skill3',KeyH:'help',KeyP:'pause'}[e.code]
    if(k)act(k)
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>{reset();if(!w.paused&&!w.loading)act('pause')})
  function read(){
    const dx=+keys.has('KeyD')-keys.has('KeyA'),dz=+keys.has('KeyS')-keys.has('KeyW')
    const dir=dx||dz?Math.atan2(dx,dz):null
    const aim=aimPoint?angle(h.pos,aimPoint):h.dir
    if(dir!=null||dodge||strike){target=object=null;w.path=[]}
    if(object&&distance(h.pos,object.pos)<1.35){
      const id=object.id;reset();act(id)
    }
    let attack=strike||keys.has('KeyJ')
    if(target?.hp>0){
      if(distance(h.pos,target.pos)<(target.kind==='boss'?2.5:1.93)&&clear(h.pos,target.pos,w.mesh)){
        attack=true;w.path=[]
      }else if(!w.path.length||distance(w.path.at(-1),target.pos)>.4){
        w.path=route(h.pos,target.pos,w.mesh)
      }
    }else target=null
    const command={dir,qiSlash,aim,dodgeDir:dir??aim,dodge,attack,attackTarget:target}
    if(attack&&!held)target=null
    strike=dodge=qiSlash=false
    return command
  }
  return {read,reset,seek,qi(){qiSlash=true},slash(){strike=true},dash(){dodge=true}}
}
