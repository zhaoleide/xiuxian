import {toggleMute} from '../src/audio.mjs'
import {destination} from './cartography.mjs'
import {location} from './world.mjs'
import {changeSchool,seekCamp,interact,manual,nearestInteraction,objective,onlineMode,startSecret,
  startTrial,toggleAuto,travel,travelHome,teleport,toSave} from './game.mjs'
import {stopIfRoundEnded} from './secrets.mjs'
import {button,panel,confirm,message} from './panel.mjs'
import {book,character,policy,bag} from './lists.mjs'
import {atlas,inns,stations} from './map-panel.mjs'
import {dialogue,menu,help} from './dialogue.mjs'
import {archive,exportGame,readFile,verifyRead} from './archive.mjs'
import {configuration} from './inventory-ui.mjs'
import {$} from './format.mjs'

export function controller(client){
  const {journal,render,display}=client
  const overlay=$('overlay')
  let u={},pending
  function show(name,q){
    const g=client.game
    if(name!==u.name)u={name,q}
    else if(q)u.q=q
    g.open=null
    g.paused=true
    client.reset()
    $('scene').inert=$('hud').inert=true
    overlay.hidden=false
    $('tooltip').hidden=true
    if(name==='talk')dialogue(g,u.q)
    else if(name==='records')archive(g,journal)
    else if(name==='paused')panel('挂机已暂停','战斗和计时均已暂停',
      '<p>继续后，仍按原有挂机范围与顺序寻敌。</p>',button('接管','manual')+button('继续挂机','resume','primary'),'compact')
    else if(name==='away')panel('暂离江湖','已暂停','<p>离开时已暂停战斗。返回后可继续行走或手动战斗。</p>',button('继续','resume','primary'),'compact')
    else ({book,character,policy,bag,map:atlas,stations:inns,menu,help})[name]?.(g,u)
  }
  const refresh=()=>show(u.name,u.q)
  function close(resume=false){
    const g=client.game
    if(!resume&&onlineMode(g)){show('paused');return}
    g.paused=false
    g.open=null;overlay.hidden=true
    $('scene').inert=$('hud').inert=false
    pending=null;u={}
    display(g,true)
    $('scene').focus({preventScroll:true})
  }
  function stop(reason='手动接管'){
    const g=client.game
    g.stop(reason)
    g.first=false
    if(g.paused)close(true)
  }
  function go(point){
    const g=client.game
    if(!point){g.say('先返回听雷郡');return}
    stop('手动寻路')
    if(!manual(g,'walk',point))g.say('此处道路不通，换个落脚点试试')
  }
  function talk(){
    const g=client.game
    stop()
    const q=nearestInteraction(g)
    if(!q){g.say('靠近人物或路标，再按 F 互动');return}
    if(interact(g,q.id)&&g.open)show('talk',q)
  }
  function start(){
    const g=client.game
    if(g.paused)close(true)
    g.first=false
    if(!toggleAuto(g))g.say(g.mode==='trial'?'问心台需要手动挑战':g.p.overflow.length?'请先整理行囊中的暂存装备':'请先完成教学或奇遇目标')
    display(g,true)
  }
  function success(ok){
    if(ok)close(true)
    else message('当前无法执行，请检查距离、战斗状态或物品数量。')
  }
  function click(data){
    const g=client.game,key=data.action,q=u.q
    if(!g)return
    if(['book','map','bag','menu','character','help','policy','records','stations'].includes(key)){
      show(key);return
    }
    if(data.use!=null){
      client.play(data.use)
      return
    }
    if(data.choose){
      if(data.choose!==g.p.school)changeSchool(g,data.choose)
      g.first=false;g.save()
      display(g,true);return
    }
    if(data.go){go(destination(g,data.go));return}
    if(data.filter){u.filter=data.filter;refresh();return}
    if(data.warp){
      u.warp=data.warp
      confirm('驿站传送','<p>将传送至'+stations[data.warp]+'，当前路线和未完成的奇遇会结束。</p>','teleport',u.name)
      return
    }
    if(data.do){
      success(interact(g,q.id,data.do));return
    }
    if(data.overwrite){
      u.overwrite=Number(data.overwrite)
      confirm('覆盖第 '+u.overwrite+' 卷','<p>这份手动存档将被当前进度替换。</p>','writeConfirmed','records')
      return
    }
    if(data.write||key==='writeConfirmed'){
      journal.save(toSave(g),Number(data.write||u.overwrite))
      show('records');message('已写入手动卷。');return
    }
    if(data.read){
      pending=journal.read(Number(data.read))
      verifyRead(pending)
      return
    }
    switch(key){
      case 'close':close();break
      case 'resume':close(true);break
      case 'manual':stop();break
      case 'auto':start();break
      case 'interact':talk();break
      case 'talk':show('talk',q);break
      case 'seekCamp':
        if(!seekCamp(g))g.say('附近没有合适的怪区，按 M 另选目的地')
        break
      case 'objective':
        if(g.lesson)close(true)
        else if(g.mode!=='field')show('talk',location(g.map,'leave'))
        else go(objective(g))
        break
      case 'toTrial':go(location(g.map,'trial'));break
      case 'gate':if(g.mode==='field')go(location(g.map,g.map.secret));else show('talk',location(g.map,'leave'));break
      case 'leave':show('talk',location(g.map,'leave'));break
      case 'leaveNow':success(travelHome(g));break
      case 'secret':success(startSecret(g,g.p.config.difficulty));break
      case 'trial':success(startTrial(g));break
      case 'cross':success(travel(g,q.id));break
      case 'teleport':success(teleport(g,u.warp));break
      case 'again':
        confirm('开启下一周目','<p>领取未结清的古剑，重置剧情敌人与援军。原有修为和藏剑不会改变。</p>','rematch','talk')
        break
      case 'rematch':success(interact(g,q.id,'restart'));break
      case 'goAuto':if(onlineMode(g))close(true);else start();break
      case 'stopRound':
        g.auto.stopAfterRound=!g.auto.stopAfterRound
        stopIfRoundEnded(g)
        if(g.paused)refresh()
        display(g,true)
        break
      case 'numbers':g.noNumbers=!g.noNumbers;refresh();break
      case 'sound':
        g.muted=toggleMute()
        document.querySelector('#quick [data-action=sound]').textContent=g.muted?'静':'音'
        if(g.paused)refresh()
        break
      case 'zoom':client.zoom(0);close();break
      case 'download':exportGame(g);break
      case 'upload':$('file').click();break
      case 'restore':
        if(pending){client.restore(pending);close(true)}
        break
      default:configuration(g,u,data,refresh)
    }
  }
  function reportError(e){
    if(client.game.paused)message(e.message)
    else client.game.say(e.message,'rare')
  }
  overlay.addEventListener('click',e=>{if(e.target===overlay)close()})
  overlay.addEventListener('keydown',e=>{
    if(e.key!=='Tab')return
    const buttons=overlay.querySelectorAll('button:enabled')
    const first=buttons[0],last=buttons[buttons.length-1]
    const wrap=e.shiftKey?e.target===first||e.target===$('panel'):e.target===last
    if(wrap){
      const next=e.shiftKey?last:first
      e.preventDefault()
      next.focus()
    }
  })
  document.addEventListener('click',e=>{
    if(!client.game||client.locked||client.game.paused&&!overlay.contains(e.target))return
    const b=e.target.closest('button')
    if(b){
      try{click(b.dataset);client.update()}
      catch(err){reportError(err)}
    }else if(e.target===$('atlasCanvas')){
      const rect=e.target.getBoundingClientRect(),m=client.game.map
      go({x:(e.clientX-rect.x)*m.width/rect.width,y:(e.clientY-rect.y)*m.height/rect.height,name:'图上标记'})
    }
  })
  $('file').addEventListener('change',async e=>{
    try{
      pending=await readFile(e.target.files[0])
      if(pending)verifyRead(pending)
    }catch(err){reportError(err)}
    finally{e.target.value=''}
  })
  overlay.addEventListener('dragstart',e=>{
    const b=e.target.closest('[draggable=true]')
    if(!b)return
    const {spell,slot,order}=b.dataset
    const p=client.game.p
    const item=order==null?{spell:spell||p.builds[p.school].slots[Number(slot)]}:{order:Number(order)}
    e.dataTransfer.setData('application/x-shanhe',JSON.stringify(item))
  })
  overlay.addEventListener('dragover',e=>{if(e.target.closest('[data-slot],[data-order]'))e.preventDefault()})
  overlay.addEventListener('drop',e=>{
    e.preventDefault()
    const b=e.target.closest('[data-slot],[data-order]'),raw=e.dataTransfer.getData('application/x-shanhe')
    if(!b||!raw)return
    try{
      const data=JSON.parse(raw)
      if(data.spell&&b.dataset.slot!=null)u.spell=data.spell
      else if(Number.isInteger(data.order)&&data.order>=0&&data.order<=5&&b.dataset.order!=null)u.order=data.order
      else return
      click(b.dataset)
    }catch(err){reportError(err)}
  })
  return {show,close,talk,go,start,stop,refresh,click,get name(){return u.name}}
}
