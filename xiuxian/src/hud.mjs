import {realm,nextRealm} from './growth.mjs'
const $=id=>document.getElementById(id)
const skills=[
  ['斩','左键','三叠锋','点击敌人追击，按住连出三剑。J 可朝鼠标挥剑。'],
  ['闪','空格','踏风','沿移动方向闪避，静止时朝鼠标闪避。'],
  ['召','右键','归剑','凝气后召回所有剑印，穿透沿途敌人。'],
  ['药','1','金疮药','回复 45 点气血。在渡口或铸剑坊休息补药。'],
  ['气','Q','裂空剑气','引气后朝鼠标方向贯穿敌群，最远命中处留印。精准闪避可缩短冷却并使下一击必暴。']
]
export function initHud(onAction){
  document.body.insertAdjacentHTML('beforeend',`
  <aside id="player"><i class="seal" data-act="cultivate"></i><section>
  <div class="name">陆青舟 <small id="realm">凡人</small></div>
  <div class="bar hp"><div></div></div><div class="bar qi"><div></div></div>
  <button id="spirit" data-act="cultivate"></button>
  </section></aside>
  <section id="objective"><div><span id="zone"></span><i>問<br>道</i></div>
  <button id="hint" data-act="guide"></button></section>
  <div id="enemy"><strong>雷角兽</strong><div class="bar"><div></div></div></div>
  <div id="save-warning" role="alert"></div>
  <div id="notice" role="status"></div>
  <nav id="tools"><button data-act="cultivate" title="内观 C">修</button><button data-act="bag" title="行囊 I">囊</button><button data-act="help" title="玩法与操作 H">？</button><button data-act="pause" title="暂停 Esc">Ⅱ</button></nav>
  <section id="hotbar">${skills.map(([char,key,name,desc],i)=>`<button data-act="skill${i}" aria-label="${name}" title="${name} · ${desc}"><b>${key}</b><em></em></button>`).join('')}</section>
  <div id="tip"></div>
  <dialog id="panel"><section></section></dialog>`)
  document.addEventListener('click',e=>{
    const key=e.target.closest('[data-act]')?.dataset.act
    if(key)onAction(key)
  })
  $('panel').addEventListener('cancel',e=>{e.preventDefault();onAction('close')})
}
export function panel(title,body,options,subtitle='听 雷 渡'){
  const d=$('panel')
  d.querySelector('section').innerHTML=`<small>—　${subtitle}　—</small><h2>${title}</h2>
   <div class="copy">${body}</div><footer>${options.map(([act,label])=>`<button data-act="${act}">${label}</button>`).join('')}</footer>`
  if(!d.open)d.showModal()
}
export function closePanel(){ $('panel').close() }
export function help(){
  panel('行走江湖',`<p>左键点地寻路，或用 <b>W A S D</b> 移动。点击人物、路标和物品即可走近互动。<b>F</b> 走向最近的目标。</p>
  <p>点击右上角金色线索可寻路。按 <b>I</b> 查看装备，<b>C</b> 切换心法与突破境界。<b>Esc</b> 暂停、存档和导出。</p>
  ${skills.map(([,k,n,d])=>`<p><b>${k} · ${n}</b>　${d}</p>`).join('')}`,[['close','继续行路']])
}
export function saveWarning(message){
  $('save-warning').textContent=message
}
let expiry=0
export function notify(s,duration=2600){
  $('notice').textContent=s;expiry=performance.now()+duration
}
function label(el,s){if(el.textContent!==s)el.textContent=s}
export function hud(w,title,clue,tip){
  const h=w.hero,b=w.enemies.find(e=>e.kind==='boss')
  label($('zone'),title);label($('hint'),'◇  '+clue)
  label($('realm'),realm(w))
  const next=nextRealm(w)
  label($('spirit'),'灵气 '+w.cultivation.essence+(next?' / '+next.cost:'')+(next?.ready?'　可突破 C':'　内观 C'))
  $('spirit').classList.toggle('full',!!next?.ready)
  label($('enemy').querySelector('strong'),w.trial?'雷角兽 · 心魔':'雷角兽'+(w.round>1?' · '+w.round:''))

  label($('tip'),tip||'')
  $('notice').classList.toggle('visible',performance.now()<expiry)
  const health=h.hp/h.maxHp
  document.querySelector('.hp div').style.width=100*Math.max(0,health)+'%'
  $('player').title='气血 '+Math.ceil(h.hp)+' / '+h.maxHp+'　身法 '+(h.dodgeCd>0?'调息中':'就绪')
  document.querySelector('.qi div').style.width=Math.max(0,100-(h.dodgeCd||0)/12)+'%'
  $('enemy').hidden=!b
  if(b)$('enemy').querySelector('.bar div').style.width=100*b.hp/b.maxHp+'%'
  Array.from($('hotbar').children).forEach((el,i)=>{
    const cd=i===1?h.dodgeCd:i===2?w.recallCd:i===4?w.qiCd:0
    const locked=(i===2||i===4)&&!w.chapter.qi&&!(i===2&&w.training)
    el.classList.toggle('dim',locked||cd>0||i===3&&!w.potions)
    label(el.querySelector('em'),locked?'未悟':cd>0?(cd/1000).toFixed(1):i===3?String(w.potions):i===2?'◆'.repeat(w.marks?.length||0):'')
  })
}
