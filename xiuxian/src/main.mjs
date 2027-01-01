import {createView} from './view.mjs'
import {terrain,position,maps} from './terrain.mjs'
import {point,route,move,angle,distance} from './nav.mjs'

const canvas=document.querySelector('#scene'),loading=document.querySelector('#loading')
const test=new URLSearchParams(location.search).has('test')
const keys=new Set()
const hero={id:'hero',kind:'hero',hp:100,maxHp:100,dir:2.5,pos:[0,0,0]}
const w={hero,enemies:[],npcs:[],timeMs:0,paused:false,path:[]}
let view
async function enter(zone,at=maps[zone][1]){
  w.loading=true;loading.hidden=false
  await view.load(zone)
  w.zone=zone;w.mesh=terrain(zone);w.path=[]
  hero.pos=position(zone,at);hero.prev=hero.pos
  view.draw(w);loading.hidden=true;w.loading=false
}
function walk(dt){
  hero.prev=hero.pos;hero.moving=false
  const dx=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))
  const dz=Number(keys.has('KeyS'))-Number(keys.has('KeyW'))
  if(dx||dz){
    w.path=[];hero.dir=Math.atan2(dx,dz)
    move(hero,hero.dir,3.46*dt/1000,w.mesh)
  }else if(w.path.length){
    const goal=w.path[0],d=distance(hero.pos,goal)
    hero.dir=angle(hero.pos,goal)
    if(!move(hero,hero.dir,Math.min(d,3.46*dt/1000),w.mesh)||d<.065)w.path.shift()
  }
}
function tick(dt){
  w.timeMs+=dt
  walk(dt)
}
let last,bank=0
function frame(now){
  bank+=Math.min(150,now-(last??now));last=now
  const dt=1000/60
  while(bank>=dt){
    if(!w.paused&&!w.loading)tick(dt)
    bank-=dt
  }
  if(!w.loading)view.draw(w,bank/dt)
  requestAnimationFrame(frame)
}
canvas.addEventListener('pointerdown',e=>{
  if(w.loading||w.paused)return
  const p=view.pick(e.clientX,e.clientY)
  w.path=route(hero.pos,p,w.mesh)
})
document.addEventListener('keydown',e=>keys.add(e.code))
document.addEventListener('keyup',e=>keys.delete(e.code))
async function start(){
  view=await createView(canvas)
  await enter('village')
  if(test)window.__test={ready:true,go:enter,screen:view.screen,spawn:()=>position(w.zone,maps[w.zone][1]),
    water:()=>view.screen(point(16,35)),target:()=>position('bridge',[30,50]),
    snapshot:()=>({...w,mesh:undefined})}
  requestAnimationFrame(frame)
}
start().catch(err=>{console.error(err);loading.textContent='场景载入失败，请检查 WebGL 2 与本地资源。'})
