import {sound} from '../src/audio.mjs'
import {$,hudScale} from './format.mjs'
import {createGame,toSave,step,onlineMode} from './game.mjs'
import {createRenderer} from './renderer.mjs'
import {createHUD} from './hud.mjs'
import {controls} from './controls.mjs'
import {controller} from './interface.mjs'
import {journal,temporarySession,Clock} from './session.mjs'

const clock=new Clock(performance.now())
const client={loading:true,locked:false}
let log,game,render,ui,input,epoch,nextSave=0,away=false,ended=false,frame
let releasing
function resize(){
  const fit=hudScale(innerWidth,innerHeight)
  document.documentElement.style.setProperty('--hudScale',fit)
  if(game&&render&&!client.loading){
    render.draw(game)
    client.display(game,true)
    if(ui.name==='map')ui.refresh()
  }
}
function warn(s){
  if(!s&&log?.temporary)s='临时试玩 · 关页前点「卷」导出进度'
  $('saveAlert').hidden=!s
  $('saveAlert').textContent=s
}
async function releaseSession(){
  try{await log?.release()}
  catch(error){warn(error.message)}
}
function blocked(message,allowBackup=false,allowGuest=false){
  client.locked=true
  releasing=releaseSession()
  if(game)game.paused=true
  $('blocked').hidden=false
  $('reason').textContent=message
  $('blocked').querySelector('[data-action=backup]').hidden=!allowBackup
  $('blocked').querySelector('[data-action=guest]').hidden=!allowGuest
  $('hud').hidden=$('overlay').hidden=$('loading').hidden=true
}
function assertSession(force=false){
  if(ended||client.locked)return false
  try{
    if(log.check(force))return true
    blocked('进度已由另一个标签页接管。请关闭另一页后重新进入。')
  }catch(error){
    warn(error.message+' · 可先在行记里导出文件')
    if(game&&onlineMode(game)){game.stop('存档不可用');ui.show('records')}
  }
  return false
}
function save(force=false){
  if(!game||client.locked||ended)return
  if(!force&&!game.requestSave&&game.time<nextSave)return
  nextSave=game.time+8
  game.requestSave=false
  try{
    log.save(toSave(game))
    warn('')
    game.savedAt=log.temporary?null:game.time
  }catch(error){
    warn(error.message)
    if(onlineMode(game)){
      game.stop('存档失败')
      ui.show('records')
    }
  }
}
function setGame(data){
  const fresh=!data
  game=client.game=createGame(data??undefined)
  game.first=fresh
  game.sound=(k,pan=0)=>{if(!document.hidden)sound(k,pan)}
  game.fxSound=(k,pan=0)=>{if(!document.hidden)sound(k,pan)}
  nextSave=8
  clock.reset(performance.now())
  if(fresh)game.save()
}
function loading(state){
  client.loading=state
  $('loading').hidden=!state
  $('hud').hidden=state
}
function progress(v){
  $('loading').querySelector('i').style.width=Math.max(1,v*100)+'%'
  $('progress').textContent=game.map.name+'　·　'+Math.round(v*100)+'%'
}
async function swap(){
  const last=epoch
  epoch=game.epoch
  input.reset()
  if(!last||render.biome!==game.region){
    loading(true)
    progress(0)
    try{
      await render.ensure(game.region,progress)
      render.biome=game.region
    }catch(error){
      blocked('地区资源未能载入，请重新进入。'+error.message)
      return
    }
    loading(false)
  }
  render.draw(game)
  client.display(game,true)
  clock.reset(performance.now())
}
function update(){
  if(client.loading||client.locked)return
  save()
  if(game.epoch!==epoch){swap();return}
  client.display(game,true)
}
function advance(now,hidden){
  if(!game||client.loading||client.locked||ended||!assertSession())return
  const active=onlineMode(game)
  if(game.paused||hidden&&!active){clock.reset(now);return}
  const ticks=clock.advance(now,hidden)
  if(!active&&ticks)input.sync()
  for(let i=0;i<ticks;i++){
    step(game,1/30)
    if(!hidden)render.track(game)
    if(active&&!onlineMode(game)||game.epoch!==epoch)break
  }
  if(game.epoch!==epoch){
    save()
    swap()
    return
  }
  if(game.open)ui.show('talk',game.open)
  if(hidden&&active&&!onlineMode(game))ui.show('away')
  save()
}
function loop(now){
  if(ended||client.locked)return
  frame=requestAnimationFrame(loop)
  if(document.hidden||client.loading)return
  if(game&&!game.paused&&!onlineMode(game))input.sync()
  advance(now,false)
  if(!game.paused&&!client.loading&&!client.locked){
    render.draw(game,clock.bank/1000)
    client.display(game)
  }
}
function pause(){
  if(!game||client.loading||client.locked)return
  input.reset()
  if(!onlineMode(game)&&!game.paused){
    ui.show('away')
    away=true
  }
  save(true)
}
function visibility(){
  clock.reset(performance.now())
  if(document.hidden)pause()
  else{
    if(log)assertSession(true)
    if(away&&game&&!game.paused)away=false
  }
}
function events(){
  window.addEventListener('resize',resize)
  window.addEventListener('blur',pause)
  document.addEventListener('visibilitychange',visibility)
  document.addEventListener('freeze',()=>{pause();clock.reset(performance.now())})
  document.addEventListener('resume',visibility)
  window.addEventListener('storage',e=>{
    if(e.key==='tingleidu.v3'||e.key==='tingleidu.v3.lease')assertSession(true)
  })
  setInterval(()=>{if(document.hidden)advance(performance.now(),true);else if(!ended&&!client.locked)assertSession()},500)
}
// Register before the first lease request. Decoding the initial artwork can
// outlast a short visit, and no partially loaded game should be saved on exit.
window.addEventListener('pagehide',()=>{
  if(ended)return
  if(!client.loading)save(true)
  ended=true
  cancelAnimationFrame(frame)
  releasing=releaseSession()
})
window.addEventListener('pageshow',async e=>{
  if(e.persisted&&ended){await releasing;location.reload()}
})
async function boot(backup=false){
  $('blocked').hidden=true;client.locked=false;loading(true)
  try{
    try{
      if(!log){
        const id=Date.now()+'-'+Math.random().toString(36).slice(2)
        log=client.journal=journal(localStorage,id,navigator.locks)
      }
      if(!await log.start()){
        blocked(backup?'行记已由另一页使用或更新。请关闭另一页后重新进入。':'另一个标签页正在使用这份行记。请先关闭那一页，再重新进入。')
        return
      }
      if(ended){await releaseSession();return}
    }catch{
      blocked('浏览器无法使用本地存档。可以开启存储权限后重试，或临时试玩。临时试玩只保留本页进度，关页前请导出文件。',false,true)
      return
    }
    let data
    try{data=log.read()}
    catch(error){
      if(!backup){blocked(error.message+'。存档已保留，开始新游戏会先保留异常档副本。',true);return}
    }
    setGame(data)
    render=client.render=await createRenderer($('scene'),progress,game.region)
    if(ended)return
    render.biome=game.region
    client.display=createHUD()
    client.update=update
    client.restore=p=>{
      log.save(p)
      setGame(p)
      epoch=-1
      game.say('已续写行程 · 回到安全点','rare')
    }
    ui=controller(client)
    input=controls(client,ui)
    resize()
    events()
    epoch=game.epoch
    render.draw(game)
    client.display(game,true)
    save()
    loading(false)
    clock.reset(performance.now())
    if(globalThis.__SHANHE_DEV__&&new URLSearchParams(location.search).has('check'))window.shanhe={client,ui,clock}
    frame=requestAnimationFrame(loop)
  }catch(error){
    blocked('无法进入山河篇。'+error.message)
    console.error(error)
  }
}
$('blocked').addEventListener('click',async e=>{
  await releasing
  if(ended||!client.locked)return
  if(e.target.dataset.action==='retry')location.reload()
  if(e.target.dataset.action==='backup')boot(true)
  if(e.target.dataset.action==='guest'){
    log=client.journal=temporarySession()
    boot()
  }
})
boot()
