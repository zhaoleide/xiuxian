import {realm,nextRealm} from '../src/growth.mjs'
import {skill,skills} from './skills.mjs'
import {slots,nearestInteraction,objective,onlineMode,fighting} from './game.mjs'
import {remaining} from './spells.mjs'
import {miniMap} from './cartography.mjs'
import {zoneName,info,location} from './world.mjs'
import {dist,length} from './path.mjs'
import {options} from './secrets.mjs'
import {needXP,inventoryLimit,swordScore} from './profile.mjs'
import {$,keys,fmt,asTime,assign,sprite,schools,escapeText} from './format.mjs'

// Updating a settled HUD should not invalidate the browser's text layout.
function write(node,value){
  const text=String(value)
  if(node.textContent!==text)node.textContent=text
}
const common={
  basic:{name:'三叠锋',key:'J',description:'点敌人追击，按住 J 连斩三次。',pos:'0% 0%'},
  dodge:{name:'踏风',key:'空格',description:'朝移动或指针方向闪避。精准闪避能触发反击。',pos:'100% 0%'},
  drink:{name:'伤药',key:'1',description:'恢复 52% 气血，间隔五秒。',pos:'100% 100%'}
}
function docking(g){
  const bar=slots(g)
  // Level-up fills the first open slot in catalogue order, even after swaps.
  const pending=bar.includes(null)&&!g.lesson?skills.filter(s=>s.school===g.p.school&&!bar.includes(s.id)):[]
  const pool=['basic','dodge',...bar,'drink']
  const text=pool.map((id,i)=>{
    const c=common[id],s=skill(id)
    const next=id?null:pending.shift()
    const name=c?.name||s?.name||(next?.level>g.p.level?next.level+'级':'未配')
    const style=c?'background-position:'+c.pos:sprite(id)
    const label=c?.key||keys[i-2]
    return '<button class="'+(c?'old':s?'active':'empty')+'" data-use="'+(id||'')+'" aria-label="'+label+' '+name+'" style="'+style+'">'+
      (id?'':name)+'<kbd>'+label+'</kbd><em></em>'+(id==='drink'?'<small></small>':'')+'</button>'
  }).join('')
  assign('hotbar',text)
}
function slotsUpdate(g){
  docking(g)
  const h=g.hero
  for(const b of $('hotbar').children){
    const id=b.dataset.use
    if(!id)continue
    const left=id==='drink'?(h.drinkUntil||0)-g.time:remaining(g,id)
    const miss=(id==='s1'||id==='s8')&&!h.marks.length||id==='t2'&&!g.enemies.some(e=>e.shock)
    const cd=left>0?(left<1?left.toFixed(1):Math.ceil(left)):''
    b.classList.toggle('dim',!!miss||left>0)
    write(b.querySelector('em'),cd)
    if(id==='drink')write(b.querySelector('small'),g.p.potions)
  }
  const sword=g.p.school==='sword'
  const n=sword?h.marks.length:Math.max(0,...g.enemies.map(e=>e.shock||0))
  assign('resource',(sword?'剑印':'感电')+'　<i class="lit">'+'◆'.repeat(n)+'</i><i>'+'◇'.repeat(3-n)+'</i>')
}
function player(g){
  const {p,hero:h}=g
  write($('level'),p.level)
  write($('playerName'),p.name)
  write($('realm'),realm(p))
  write($('school'),schools[p.school])
  $('school').classList.toggle('thunder',p.school==='thunder')
  $('player').querySelector('.health i').style.width=(100*h.hp/h.maxHp)+'%'
  write($('player').querySelector('.health em'),Math.ceil(h.hp)+' / '+h.maxHp)
  $('player').querySelector('.xp i').style.width=(p.level===60?100:100*p.xp/needXP(p.level))+'%'
  write($('experience'),p.level===60?'境满 60 级':'经验 '+fmt(p.xp)+' / '+fmt(needXP(p.level)))
  write($('essence'),'灵气 '+fmt(p.cultivation.essence))
}
function tasks(g){
  const {mode,secret:s,trial:t,map:m,hero:h}=g
  const o=objective(g)
  let tag='主线　·　渡口寻人',title=o?.name||'',hint='点击寻路　'+Math.round(dist(h,o))+' 米'
  if(s){
    tag=m.name+'　·　'+options[s.difficulty]
    title='第 '+s.round+' 轮　'+s.wave+' / 10 波'
    hint=s.failed?(g.respawn?'即将重试':'战败 · 调整后再试'):s.resting?'本轮已停 · 按 T 继续':s.delay?'休整 '+Math.ceil(s.delay-g.time)+' 秒':'余 '+(g.enemies.length+s.left)+' 只　'+(g.auto.active?'自动战斗中':'按 T 连续挂机')
  }else if(t){
    tag='问心台　·　第 '+t.floor+' 重'
    title=t.name+'　'+t.wave+' / '+t.count+' 阵'
    hint=t.done?'已通关 · 返回听雷渡':t.rule||'手动试炼 · 逐阵破敌'
  }else if(g.event){
    tag='奇遇　·　'+m.event
    hint=g.event.point?'靠近后按 F':'击退附近的敌人'
  }else if(g.lesson){
    tag='引气　·　阿绫授诀'
    hint='手动试招　离开剑桩即可中止'
  }else if(g.region!=='he')tag='游历　·　'+m.name
  else if(g.p.chapter.qi)tag=g.p.chapter.returned?'修行　·　第 '+g.p.round+' 周目':'主线　·　沉剑潭'
  const obj=$('objective')
  write(obj.querySelector('.tag'),tag)
  write(obj.querySelector('.title'),title)
  write(obj.querySelector('.hint'),hint)
  const gate=$('shortcut')
  gate.hidden=!!g.lesson
  if(mode==='field'){
    const p=location(m,m.secret)
    write(gate,'◇  '+p.name+'　秘境练级　'+Math.round(dist(h,p))+' 米')
  }else write(gate,'◇  离开'+m.name+'　返回'+info(g.region).name)
  $('choice').hidden=!g.first||!!g.walk||g.time>45||mode!=='field'||g.auto.active||g.p.chapter.accepted
  const q=nearestInteraction(g)
  $('talk').hidden=!q||g.lesson||onlineMode(g)
  if(q&& !$('talk').hidden)assign('talk','<button data-action="interact"><kbd>F</kbd>'+q.name+'</button>')
  const walk=g.walk
  $('route').hidden=!walk
  if(walk)assign('route','前往 '+escapeText(walk.name||'目标位置')+'　'+Math.ceil(length(g.hero,walk.points))+' 米')
  $('regionTitle').hidden=!!walk||g.time-g.arrival>3.5||mode!=='field'
  if(!$('regionTitle').hidden){
    const place=zoneName(m,h)
    assign('regionTitle','<small>'+m.name+'</small>'+(place===m.name?'山河行旅':place))
    $('regionTitle').style.opacity=Math.min(1,3.5-g.time+g.arrival)
  }
}
function report(g){
  const {auto:a,p}=g
  const valid=a?.active||!g.walk?.hunt&&a?.reason&&g.time-(a.start+(a.duration||0))<7
  $('autoReport').hidden=!valid
  if(!valid)return
  if(a.active&&g.mode==='field'&&g.safe(g.hero)&&!a.kills&&!g.enemies.some(e=>!e.dummy&&dist(e,a.anchor)<=p.config.radius)){
    assign('autoReport','<b>在安全区等待</b><br>周围 '+p.config.radius+' 米没有敌人<br><button data-action="seekCamp">去怪区挂机</button><button data-action="policy">策略</button>')
    return
  }
  const total=(a.grades||[]).slice(2).reduce((sum,n)=>sum+n,0)
  const seconds=Math.ceil(p.timers[a.waitingFor]||0)
  const elapsed=g.time-a.start
  const rate=elapsed>=5?'<br>效率 '+Math.round(a.kills*60/elapsed)+' 怪/分 · 经验 +'+fmt(Math.round(a.xp*60/elapsed))+'/分':''
  const title=!a.active?escapeText(a.reason):seconds?'挂机中 · '+seconds+' 秒后补怪':'挂机中　'+asTime(elapsed)
  const more=g.mode==='secret'&&a.active?'<button data-action="stopRound">'+(a.stopAfterRound?'取消停挂':'本轮即停')+'</button>':''
  assign('autoReport','<b>'+title+'</b><br>击败 '+a.kills+'　经验 +'+fmt(a.xp)+'<br>灵气 +'+fmt(a.essence)+'　升级 '+a.levels+' 次<br>锻材 +'+a.materials+'　耗药 '+a.potions+' 瓶<br>获得 '+a.items+' 剑　玄品以上 '+total+rate+
  (p.inventory.length>inventoryLimit*.9?'<br>行囊余 '+Math.max(0,inventoryLimit-p.inventory.length)+' 格':'')+'<br>'+more+'<button data-action="policy">策略</button>')
}
function tooltip(e){
  const b=e.target.closest('[data-use]')
  if(!b)return
  const id=b.dataset.use,s=common[id]||skill(id)
  if(!s)return
  const r=b.getBoundingClientRect(),scale=$('hud').getBoundingClientRect().width/$('hud').offsetWidth
  const box=$('tooltip')
  box.innerHTML='<strong>'+s.name+'</strong>'+(s.type?'　'+s.type+'　冷却 '+s.cd+' 秒':'')+'<br>'+s.description
  box.hidden=false
  box.style.left=(r.x+r.width/2)/scale-121+'px'
  box.style.top=r.top/scale-box.offsetHeight-28+'px'
}
export function createHUD(){
  const paint=miniMap($('mini'))
  $('hotbar').addEventListener('mouseover',tooltip)
  $('hotbar').addEventListener('mouseout',()=>{$('tooltip').hidden=true})
  let next=0,old
  return function display(g,force=false){
    if(!force&&old===g&&g.time<next)return
    old=g
    next=g.time+.083
    player(g);tasks(g);slotsUpdate(g);report(g)
    const {p}=g
    const bagBtn=document.querySelector('#tools [data-action="bag"]')
    const charBtn=document.querySelector('#tools [data-action="character"]')
    const equipped=swordScore(p.equipment.sword)
    if(bagBtn)bagBtn.classList.toggle('alert',p.overflow.length>0||p.inventory.some(s=>swordScore(s)>equipped))
    if(charBtn)charBtn.classList.toggle('alert',!!nextRealm(p)?.ready&&!fighting(g))
    write($('zone'),zoneName(g.map,g.hero))
    write($('coord'),Math.round(g.hero.x)+' · '+Math.round(g.hero.y))
    paint(g)
    const a=onlineMode(g)
    if(String(a)!==$('auto').getAttribute('aria-pressed')){
      $('auto').setAttribute('aria-pressed',String(a))
      $('auto').innerHTML='<i>'+(a?'Ⅱ':'◎')+'</i>'+(a?'接管':'挂机')+' <kbd>T</kbd>'
    }
    const messages=g.messages.filter(m=>g.time-m.at<(m.kind==='rare'||m.kind==='autoHint'?4.2:2.5)).slice(-2)
    assign('toast',messages.map(m=>'<div class="'+m.kind+'">'+escapeText(m.text)+'</div>').join(''))
    $('saved').hidden=!g.savedAt||g.time-g.savedAt>1.1
  }
}
