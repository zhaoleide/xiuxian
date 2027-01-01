import {panel} from './hud.mjs'
import {distance} from './nav.mjs'

export function engaged(w){
  return w.enemies.some(e=>e.kind!=='dummy'&&(distance(e.pos,w.hero.pos)<7||e.action))
}
const properties=s=>s?[
  s.pierce?'穿云 · 召回命中第二个及后续目标时，伤害提高 30%':'',
  s.echo?'回响 · 成功闪避后，下一剑额外留下剑印':''
].filter(Boolean).join('<br>'):'铁匠打磨过的旧剑，刃上还有一道缺口。'
const name=s=>s?(s.echo&&s.pierce?'惊鸿双纹剑':s.pierce?'穿云剑':'回响剑'):'缺口短剑'
export function bag(w){
  const {chapter:ch,equipment:eq}=w,locked=engaged(w)
  const choices=[['thunder','雷纹穗','第三剑命中留印'],['wind','回风穗','闪过攻击时留印']]
  let html='<p><b>佩剑　'+name(eq.sword)+'</b><br>'+properties(eq.sword)+'</p>'
  html+='<p><b>剑穗</b></p>'
  if(!ch.thunder&&!ch.wind)html+='<p>暂无剑穗。过桥后，留意妖狼身上的雷纹。</p>'
  for(const [id,title,hint] of choices){
    if(!ch[id])continue
    const active=eq.tassel===id
    html+='<p><button data-act="tie-'+id+'">'+(active?'✓ ':'')+title+'</button>　'+hint+'</p>'
  }
  if(w.inventory.length){
    html+='<p><b>藏剑 · '+w.inventory.length+'</b></p>'
    for(const [i,s] of w.inventory.entries()){
      html+='<p><button data-act="equip-'+i+'">'+(s.id===eq.sword?.id?'✓ ':'')+name(s)+'</button>　'+properties(s)+'</p>'
    }
  }
  if(locked)html+='<p>激战中，脱离战斗后方可换装。</p>'
  if(w.training)html+='<p>引气时请使用雷纹穗。</p>'
  panel('行囊',html,[['close','收起']],'金 疮 药　'+w.potions+' / 3')
}
