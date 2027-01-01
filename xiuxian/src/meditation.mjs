import {arts,realm,stats,nextRealm} from './growth.mjs'
import {panel} from './hud.mjs'
import {engaged} from './bag.mjs'

export function canMeditate(w){
  return w.chapter.qi&&!w.training&&!engaged(w)
}
export function meditation(w,message=''){
  const c=w.cultivation,n=nextRealm(w),s=stats(w)
  const enabled=canMeditate(w)
  const pct=v=>Math.round(v*1000)/10+'%'
  const target=n?'下境 · '+n.name:'境界圆满'
  const hint=!w.chapter.qi?'去铸剑坊找阿绫引气，开启功法与突破。':!enabled?'脱战后方可运功。':
    n&&c.floors<n.gate?'需通过问心台第 '+n.gate+' 重。击败雷角兽后回村报平安，解锁试炼。':
    n&&!n.ready?'击败山野妖兽、首领或通过试炼，积攒灵气。':''
  const choices=arts.map(([name,description],i)=>{
    const active=i===c.art&&w.chapter.qi
    return '<button data-act="art'+i+'" aria-pressed="'+active+'" '+(!enabled||active?'disabled':'')+'><b>'+name+'</b><span>'+description+'</span><i>'+(active?'运转中':'')+'</i></button>'
  }).join('')
  const body=`<div class="cult">
    <header><strong>${realm(w)}</strong><div>${target}<br>灵气　${c.essence}${n?' / '+n.cost:''}</div></header>
    <div class="meridian"><div style="width:${n?pct(Math.min(1,c.essence/n.cost)):'100%'}"></div></div>
    <p>${message||hint||'心法可随时在脱战后切换。'}</p>
    <div class="cult-stats">气血 ${w.hero.hp}/${s.maxHp}　伤害 ${pct(s.power)}　暴击 ${pct(s.crit)}　减伤 ${pct(s.guard)}</div>
    ${choices}
    ${n?'<p>突破后气血上限 +16，伤害 +14%，暴击率 +1.2%，气血回满。</p>':''}
  </div>`
  panel('内观',body,[...(n?.ready&&enabled?[['ascend','突破 · '+n.name]]:[]),['close','收功']],'问 心 台　·　已 过 '+c.floors+' 重')
}
