import {panel} from './hud.mjs'
import {distance} from './nav.mjs'
import {swordName,enchantment} from './gear.mjs'
import {stats} from './growth.mjs'

export function engaged(w){
  return w.enemies.some(e=>e.kind!=='dummy'&&(distance(e.pos,w.hero.pos)<7||e.action))
}

const colors=['#e3e3d7','#8bdeb1','#8bcaff','#deb0ff','#ffb558','#ff8274']
const attributes={power:'伤害',crit:'暴击率',hp:'气血上限',recall:'归剑伤害',guard:'减伤'}
const charms=[
  ['thunder','雷纹穗','第三剑命中留印','石桥妖狼'],
  ['wind','回风穗','闪避成功留印','水磨木匣']
]

function blade(s){
  // The fuller, guard and tassel carry the blade's quality tint.
  return `<svg viewBox="0 0 76 76" aria-hidden="true">
    <g transform="rotate(45,38,38)">
      <path fill="#ecf8ff" d="M38 -6 43 7 42 55H34L33 7Z"/>
      <path fill="currentColor" d="M38 -6 43 7 42 55H38Z"/>
      <path fill="#152529" d="M38 7 39 52H37Z"/>
      <path fill="#988057" stroke="#ffdc96" d="M35 55H41V74H35Z"/>
      <path fill="#334749" d="M36 55H40V73H36Z"/>
      <path fill="none" stroke="currentColor" d="m36 59 4 2-4 2 4 2-4 2 4 2"/>
      <path fill="#cba671" stroke="#ffe4a4" d="M22 50 33 53 38 47 43 53 54 50 50 56 42 57 38 60 34 57 26 56ZM33 73H43L38 78Z"/>
      <path fill="currentColor" stroke="#51391b" d="M38 50 42 54 38 58 34 54Z"/>
      ${s?.echo?'<path fill="none" stroke="currentColor" d="M32 55Q26 65 25 75M32 55Q30 69 28 76"/>':''}
      ${s?.pierce?'<path fill="currentColor" stroke="#51391b" d="M38 31 41 40 38 49 35 40Z"/>':''}
    </g>
  </svg>`
}

function trait(s){
  if(!s)return '铁匠打磨过的旧剑，刃上还有一道缺口。'
  const mod=enchantment(s)
  return [
    mod&&`<strong>${attributes[mod.key]} +${mod.key==='hp'?mod.value:Math.round(mod.value*100)+'%'}</strong>`,
    s.pierce&&'穿云 · 归剑穿过首个目标后，伤害提高 30%',
    s.echo&&'回响 · 闪避成功后，下一剑额外留印'
  ].filter(Boolean).join('<br>')
}

function affinity(s,tassel){
  const set=(id,name,bonus)=>`<div class="attune ${id===tassel?'lit':''}">${id===tassel?'◆':'◇'} ${name} · ${bonus}</div>`
  return [
    s?.pierce&&set('thunder','雷纹穗','气血 +12，减伤 +4%'),
    s?.echo&&set('wind','回风穗','归剑伤害 +18%，减伤 +4%')
  ].filter(Boolean).join('')
}

function comparison(w,sword){
  const now=stats(w),after=stats({...w,equipment:{...w.equipment,sword}})
  const rows=Object.entries(attributes).map(([attr,label])=>{
    const key=attr==='hp'?'maxHp':attr
    const fmt=n=>key==='maxHp'?n:Math.round(n*1000)/10+'%'
    const delta=after[key]-now[key]
    const change=delta>.0001?'gain':delta<-.0001?'loss':''
    return `<tr><th>${label}</th><td>${fmt(now[key])}</td><td class="${change}">${fmt(after[key])} ${change?(delta>0?'↑':'↓'):''}</td></tr>`
  })
  return `<table><thead><tr><th>属性</th><th>当前</th><th>换装后</th></tr></thead><tbody>${rows.join('')}</tbody></table>`
}

function charmList(w,locked){
  return charms.map(([id,name,hint,where])=>{
    const available=w.chapter[id],on=w.equipment.tassel===id
    return `<button data-act="tie-${id}" aria-pressed="${on}" ${locked||!available||on?'disabled':''}>
      <strong>${on?'◆ ':'◇ '}${name}</strong><span>${available?hint:where+'可得'}</span></button>`
  }).join('')
}

function slot(s,i,current){
  const active=s?.id===current?.id
  return `<button data-item="${i}" aria-label="${swordName(s)}" style="--quality:${colors[s?.tier??0]}" title="${swordName(s)}">
    ${blade(s)}<span>${active?'佩':s?.echo&&s?.pierce?'双':s?.echo?'回':s?.pierce?'穿':'旧'}</span>
  </button>`
}

export function bag(w){
  const locked=w.training||engaged(w)
  const current=w.equipment.sword
  const previous=document.querySelector('#panel[open] .armory')
  let byGrade=previous?.querySelector('.by-grade')?.getAttribute('aria-pressed')==='true'
  const last=previous?.querySelector('.rack [aria-pressed=true]')
  let cursor=last?Number(last.dataset.item):w.inventory.length-1
  const body=`<div class="armory"><div>
    <button class="worn" title="查看当前佩剑"><b>佩剑</b>　${swordName(current)}</button>
    <div class="knots">${charmList(w,locked)}</div>
    <div class="rack-title"><b>藏剑 · ${w.inventory.length+1}</b><span>点选对比</span>
      <button class="by-grade" title="切换排序"></button></div>
    <div class="rack"></div>
    <div class="forge-hint">${w.inventory.length?'◆ 剑穗相合　◇ 需系对应剑穗':'击败驭狼人必得一剑，沉剑潭可寻仙品。'}</div>
  </div><div class="inspect" aria-live="polite"></div></div>`
  panel('行囊',body,[['close','收起']],'金 疮 药　'+w.potions+' / 3')
  const root=document.querySelector('#panel .armory')
  const detail=root.querySelector('.inspect')
  function inspect(index){
    cursor=index
    const s=w.inventory[index],on=s?.id===current?.id
    const caption=on?'当前佩剑':w.training?'引气时无法换装':locked?'脱战后可换装':s?'佩上此剑':'换回短剑'
    for(const button of root.querySelectorAll('[data-item]'))
      button.setAttribute('aria-pressed',Number(button.dataset.item)===index)
    detail.style.setProperty('--quality',colors[s?.tier??0])
    detail.innerHTML=`<h3>${swordName(s)}</h3>
      <div>${trait(s)}</div>${affinity(s,w.equipment.tassel)}
      ${comparison(w,s)}
      <button data-act="equip-${index}" ${on||locked?'disabled':''}>${caption}</button>`
  }
  const rack=root.querySelector('.rack'),sort=root.querySelector('.by-grade')
  function showSelected(){
    rack.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
  }
  function drawRack(){
    const order=w.inventory.map((_,i)=>i).reverse()
    if(byGrade)order.sort((i,j)=>(w.inventory[j].tier??0)-(w.inventory[i].tier??0))
    order.push(-1)
    const grid=order.map(i=>slot(w.inventory[i],i,current))
    while(grid.length<8||grid.length%4)grid.push('<i></i>')
    rack.innerHTML=grid.join('')
    sort.setAttribute('aria-pressed',byGrade)
    sort.textContent=byGrade?'品阶 ↓':'新得 ↓'
    inspect(cursor)
    showSelected()
  }
  sort.addEventListener('click',()=>{byGrade=!byGrade;drawRack()})
  root.querySelector('.worn').addEventListener('click',()=>{
    inspect(w.inventory.findIndex(s=>s.id===current?.id))
    showSelected()
  })
  rack.addEventListener('click',e=>{
    const slot=e.target.closest('[data-item]')
    if(slot)inspect(Number(slot.dataset.item))
  })
  drawRack()
}
