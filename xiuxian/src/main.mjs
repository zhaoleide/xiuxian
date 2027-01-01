import {practiceSweep} from './training.mjs'
import {save,load} from './save.mjs'
import {createView} from './view.mjs'
import {terrain,position,maps} from './terrain.mjs'
import {point,move,angle,distance} from './nav.mjs'
import {populate,objective} from './locations.mjs'
import {stepCombat} from './combat.mjs'
import {controls} from './input.mjs'
import {hud,initHud,panel,closePanel,help,notify,saveWarning} from './hud.mjs'
import {overlay} from './effects.mjs'
import {sound,unlock,toggleMute} from './audio.mjs'
import {bag,engaged} from './bag.mjs'
import {stepBoss} from './boss.mjs'
import {collect,settle,equip,restart} from './gear.mjs'
import {progress} from './chapter.mjs'
import {recall,stepMarks} from './marks.mjs'

const canvas=document.querySelector('#scene'),loading=document.querySelector('#loading')
const params=new URLSearchParams(location.search)
const test=params.has('test')
const manual=test&&params.has('manual')
const hero={id:'hero',kind:'hero',hp:100,maxHp:100,dir:2.5,pos:[0,0,0]}
const w={hero,enemies:[],npcs:[],places:[],timeMs:0,paused:false,path:[],fx:[],
  potions:2,round:1,handlerDead:false,cleared:false,checkpoint:'village',
  chapter:{accepted:false,rescued:false,qi:false,wind:false,thunder:false,returned:false},
  inventory:[],pendingSword:null,equipment:{tassel:null,sword:null},defeated:[],
  marks:[],waves:[],recallCd:0,training:false}
let view,input,last,bank=0,footAt=0,hammerAt=1100
function persist(){
  try{save(w,localStorage);saveWarning('')}
  catch(err){saveWarning(err.message)}
}
function pause(){
  input.reset();w.paused=true
}
function close(){
  closePanel();input.reset();w.paused=false
}
function modal(title,copy,buttons,tag){
  pause();panel(title,copy,buttons,tag)
}
async function enter(zone,at=maps[zone][1]){
  // Initial hydration must leave the original save untouched, even if unreadable.
  const travelling=Boolean(w.zone)
  w.loading=true;loading.hidden=false;input.reset()
  await view.load(zone)
  w.zone=zone;w.mesh=terrain(zone);w.path=[];w.fx=[];w.click=null
  w.marks=[];w.waves=[];w.training=false;w.echoReady=false
  w.recallCd=0;w.practice=false
  Object.assign(hero,{pos:position(zone,at??maps[zone][1]),moving:false,action:null,hitStop:0,dodgeCd:0})
  hero.prev=hero.pos
  populate(w)
  if(travelling&&(zone==='village'||zone==='forge')){
    w.checkpoint=zone
    persist()
  }
  paint(1);loading.hidden=true;w.loading=false
}
function walk(dt,dir){
  if(dir!=null){
    hero.dir=dir;move(hero,dir,3.46*dt/1000,w.mesh)
  }else if(w.path.length){
    const goal=w.path[0],d=distance(hero.pos,goal)
    hero.dir=angle(hero.pos,goal)
    if(!move(hero,hero.dir,Math.min(d,3.46*dt/1000),w.mesh)||d<.065)w.path.shift()
  }
  if(hero.moving&&w.timeMs>footAt){
    sound('step');footAt=w.timeMs+285
  }
}
function events(list){
  for(const e of list){
    sound(['wave','stun','roar'].includes(e.kind)?'thunder':e.kind)
    if(e.kind==='summon')notify('山中哨响 · 妖狼来援')
    if(e.kind==='stun')notify('雷角兽撞柱 · 趁隙出剑',1500)
    if(e.kind==='roar')notify('雷波将至 · 退到西侧高台',2000)
    if(['hit','hurt','evade','flight','dodge'].includes(e.kind))
      w.fx.push({...e,start:w.timeMs,life:e.kind==='flight'?480:405})
    if(w.training&&e.kind==='hit')sound('hammer')
    if(e.kind==='kill'){
      const has=w.chapter.thunder
      if(e.target.kind==='boss'){
        settle(w);w.waves=[]
        w.enemies=w.enemies.filter(a=>!a.summon)
        w.places.push({id:'loot',name:'雷纹古剑',kind:'spot',pos:e.position.slice()})
        notify('雷声已歇 · 古剑出水',3000)
      }
      progress(w,e)
      if(!has&&w.chapter.thunder)notify('拾得雷纹穗 · 第三剑可留印')
      if(e.target.kind==='handler')notify('哨声止息 · 潭边不再有群狼来援')
      persist()
    }
  }
  w.enemies=w.enemies.filter(e=>e.hp>0)
}
function tick(dt){
  w.timeMs+=dt
  if(w.timeMs>=hammerAt&&!w.chapter.rescued){
    sound('hammer',w.zone==='village'?-0.65:.65)
    hammerAt=w.timeMs+6300
  }
  const cmd=input.read()
  if(w.loading||w.paused)return
  for(const a of [hero,...w.enemies]){a.prev=a.pos;a.moving=false}
  if(!hero.action)walk(dt,cmd.dir)
  if(hero.action==='Cast'&&(hero.animMs+=dt)>=600)hero.action=null
  const list=stepCombat(w,cmd,dt)
  if(w.practice)list.push(...practiceSweep(w,dt))
  if(w.zone==='pool'&&!w.cleared&&w.enemies.some(e=>e.kind==='boss'&&e.hp>0))
    list.push(...stepBoss(w,dt))
  stepMarks(w,list,dt)
  events(list)
  w.fx=w.fx.filter(f=>w.timeMs-f.start<f.life)
  if(hero.hp<=0)modal('胜败乃常事','耳边又响起了锤声。装备和已学会的招式都会保留。',[['revive','在休息点醒来']])
}
function training(practice){
  w.practice=practice;w.training=!practice
  const p=position(w.zone,practice?[54,50]:[43,51])
  hero.pos=p;hero.prev=p;hero.dir=Math.PI/2
  w.enemies=[1.65,3.4,5.15].map((d,i)=>({
    id:'dummy'+i,kind:'dummy',pos:[p[0]+d,p[1],p[2]],hp:1e6,maxHp:1e6,dir:0
  }))
  if(!practice)w.equipment.tassel='thunder'
}
function cast(){
  if(!w.chapter.qi&&!w.training)return notify('前往铸剑坊，向阿绫请教引气之法')
  if(!w.marks.length)return notify(w.equipment.tassel==='wind'?'闪过攻击时留下剑印':'按住敌人，第三剑命中可留印')
  if(w.recallCd>0)return
  if(hero.action==='Dodge')return
  const hits=recall(w)
  if(!hits.length)return
  input.reset();hero.action='Cast';hero.animMs=0
  events(hits)
  if(w.training){
    progress(w,{kind:'qi'});w.training=false;w.enemies=[];populate(w);persist()
    notify('引气入体 · 炼气初成',3500)
    sound('hammer')
  }
}
function change(kind){
  progress(w,{kind});persist()
}
function act(key){
  if(w.loading)return
  unlock()
  if(!hero.hp){if(key==='revive'){close();hero.hp=hero.maxHp;change('rest');enter(w.checkpoint)}return}
  const ch=w.chapter
  const targets=[...w.npcs,...w.places]
  const closeTo=targets.find(o=>o.id===key)
  if(closeTo?.kind==='exit'){enter(closeTo.to,closeTo.start);return}
  if(key.startsWith('tie-')||key.startsWith('equip-')){
    if(engaged(w)||w.training)return
    const changeSword=key.startsWith('equip-')
    const sword=changeSword?w.inventory[Number(key.slice(6))]:w.equipment.sword
    equip(w,sword?.id??null,changeSword?w.equipment.tassel:key.slice(4))
    persist();bag(w);return
  }
  switch(key){
    case 'bag':pause();bag(w);return
    case 'loot':
      if(collect(w)){
        w.places=w.places.filter(p=>p.id!=='loot')
        persist();sound('hammer');notify('古剑已收入行囊 · 按 I 查看')
      }
      return
    case 'again':
      if(restart(w)){change('rest');close();enter('village');notify('山雨又来 · 妖兽重现')}
      return
    case 'close':close();return
    case 'pause':modal('暂歇片刻','雨声渐远，剑意未散。',[['close','继续'],['help','操作'],['mute',w.mute?'开启音效':'关闭音效']]);return
    case 'mute':w.mute=toggleMute();close();return
    case 'help':pause();help();return
    case 'guide':{
      const o=targets.find(o=>o.id===objective(w)[0])
      if(o)input.seek(o)
      else notify('诱使雷角兽撞上石柱，趁机出剑')
      return
    }
    case 'near':input.seek(targets.sort((a,b)=>distance(a.pos,hero.pos)-distance(b.pos,hero.pos))[0]);return
    case 'skill0':input.slash();return
    case 'skill1':input.dash();return
    case 'skill2':cast();return
    case 'skill3':
      if(!w.potions||hero.hp>=hero.maxHp)return notify(w.potions?'气血充盈':'药已用尽，回村休息可补充')
      w.potions--;hero.hp=Math.min(hero.maxHp,hero.hp+45);sound('heal');persist();return
    case 'smith':
      if(!ch.accepted&&!ch.rescued){
        modal('陆铁匠','阿绫去修桥，一夜未归。方才河那边响了两声锤，第三声却让雷截断了。青舟，替我去瞧瞧吧。',[['accept','收下伤药，过桥寻人'],['close','稍后再去']],'村 口 · 断 锤 声')
      }else{
        if(w.pendingSword&&collect(w))notify('铁匠已将遗落的古剑交还')
        if(w.cleared){change('return');w.practice=false;populate(w)}
        modal('陆铁匠',w.cleared?'丫头回家了，桥也修好了。潭底的剑沾了雷气，拿到院里试试看。':'过了石桥往银杏岭去。山上有人吹哨唤狼，走水磨那条路也能到剑坊。',[['rest','歇脚补药'],...(w.cleared?[[ 'again','再战沉剑潭']]:[]),['close','告辞']])
      }
      return
    case 'accept':change('accept');close();sound('heal');input.seek(targets.find(o=>o.id==='bridge'));return
    case 'rest':change('rest');close();notify('已休整 · 气血恢复');return
    case 'chest':change('wind');w.places=w.places.filter(p=>p.id!=='chest');notify('拾得回风穗 · 闪过攻击即可留印');return
    case 'hearth':change('rest');notify('炉边小憩 · 气血恢复');return
    case 'lingHome':modal('阿绫','你听，渡口又响起了三声锤。第一声打铁，第二声定形，第三声，送你去更远的地方。',[['close','后会有期']],'听 雷 渡 · 桥 已 修 好');return
    case 'ling':
      if(!ch.qi){
        change('rescue')
        modal('阿绫','我被雷封住了去路。你剑穗上的纹路，倒和师父的剑诀一模一样。按住第一具木桩连出三剑，等剑印浮起，按右键将它收回。',[['train','试着引气'],['close','稍后再试']],'铸 剑 坊 · 一 息 归 元')
      }else modal('阿绫','闸门开了。雷角兽刨地时，借石柱挡住它。若见潭水泛白，就往西侧高台退。',[['rest','歇脚补药'],['close','告辞']])
      return
    case 'train':close();training(false);sound('hammer');return
    case 'practice':training(true);notify('按住木桩练剑 · 打开行囊可切换装备');return
  }
}
function paint(alpha){
  view.draw(w,alpha);overlay(w,view)
  const tip=w.training?'按住左侧木桩连斩 · 出现剑印后按右键':
    w.zone==='village'&&!w.chapter.accepted&&!w.chapter.rescued?'点击铁匠交谈　·　WASD 移动　·　H 操作':
    w.zone==='bridge'&&!w.chapter.thunder?'按住妖狼连斩　·　空格闪身':''
  hud(w,maps[w.zone][0],objective(w)[1],tip)
}
function frame(now){
  bank+=Math.min(150,now-(last??now));last=now
  const dt=1000/60
  while(bank>=dt){
    if(!w.paused&&!w.loading)tick(dt)
    bank-=dt
  }
  if(!w.loading)paint(bank/dt)
  requestAnimationFrame(frame)
}
async function start(){
  view=await createView(canvas)
  input=controls(w,view,canvas,act);initHud(act)
  let message=''
  try{
    const restored=load(localStorage)
    if(restored){
      const {hp,...progress}=restored
      Object.assign(w,progress)
      hero.hp=hp>0?Math.min(hp,hero.maxHp):hero.maxHp
      message='已续上次行程 · '+maps[w.checkpoint][0]
    }
  }catch(e){message=e.message}
  await enter(w.checkpoint)
  if(message)notify(message,4500)
  if(test)window.__test={ready:true,go:enter,screen:view.screen,spawn:()=>position(w.zone,maps[w.zone][1]),
    water:()=>view.screen(point(16,35)),target:()=>position('bridge',[30,50]),
    snapshot:()=>({...w,mesh:undefined,fx:undefined}),act,
    advance(n){
      for(let i=0;i<n&&!w.loading&&!w.paused;i++)tick(1000/60)
    },paint:()=>paint(1),seek(id){
      const target=[...w.npcs,...w.places].find(o=>o.id===id)
      if(!target)throw new Error('No destination '+id)
      input.seek(target)
    }}
  if(!manual)requestAnimationFrame(frame)
}
start().catch(err=>{console.error(err);loading.textContent='场景载入失败，请检查 WebGL 2 与本地资源。'})
