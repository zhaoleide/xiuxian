import {skill,skills} from './skills.mjs'
import {schools,keys,icon,$,fmt,weapon,bonus,tassel,asTime} from './format.mjs'
import {button,choice,actions,row,panel} from './panel.mjs'
import {arts,nextRealm,realm} from '../src/growth.mjs'
import {tierColors} from './labels.mjs'
import {treasureName,gradeName} from './activities.mjs'
import {options} from './secrets.mjs'
import {inventoryLimit,needXP,swordScore} from './profile.mjs'
import {fighting,onlineMode} from './game.mjs'
import {finalFloor} from '../src/trial.mjs'

const artDescription=(p,i)=>arts[i][1].replace('归剑',p.school==='sword'?'归剑':'引爆')
function facts(list){
  return '<div class="facts">'+list.map(([k,v])=>'<div><b>'+v+'</b><small>'+k+'</small></div>').join('')+'</div>'
}
export function book(g,u){
  const {p}=g,{school}=p,{slots}=p.builds[school]
  const active=skill(u.spell)||skill(slots[1])||skill(school[0]+'0')
  const list=skills.filter(s=>s.school===school)
  const tabs=Object.keys(schools).map(k=>choice(schools[k],'school',k,k===school)).join('')
  const state=g.lesson?'教学中暂时不能换派':fighting(g)?'仍在战斗 · 脱战五秒可换派':'脱战可换派 · 两派各记一套配招'
  const grid=list.map(s=>{
    const locked=s.level>p.level,pos=slots.indexOf(s.id)
    return '<button class="move '+(active.id===s.id?'selected ':'')+(locked?'locked':'')+'" draggable="'+(!locked)+'" data-spell="'+s.id+'">'+
      icon(s.id)+'<span><b>'+s.name+'</b><small>'+s.type+' · '+(locked?s.level+' 级习得':'冷却 '+s.cd+' 秒')+'</small></span>'+
      (pos>=0?'<span class="chip">'+keys[pos]+'</span>':'')+'</button>'
  }).join('')
  const bar=slots.map((id,i)=>'<button draggable="'+!!id+'" class="slot '+(id===active.id?'selected':'')+'" data-slot="'+i+'">'+
    '<kbd>'+keys[i]+'</kbd>'+icon(id)+'<small>'+(skill(id)?.name||'未配')+'</small></button>').join('')
  const detail='<div class="details"><b>'+active.name+'</b>　'+(active.range?'距离 '+active.range+' 米　':'')+'前摇 '+active.windup+' 秒　'+
    (active.level>p.level?'<span class="warn">'+active.level+' 级习得</span>':'<span class="green">点下方技能位配招</span>')+'<br>'+active.description+'</div>'
  const passive=bonus(p.equipment.sword,school)+'　'+tassel(p.equipment.tassel,school)+(p.chapter.qi?'　'+arts[p.cultivation.art][0]+' · '+artDescription(p,p.cultivation.art):'')
  panel('招式谱','十二招　·　八式群攻','<div class="tabs">'+tabs+'<small class="bar-label">'+state+'</small></div><h3>'+schools[school]+' · '+(school==='sword'?'留印归剑':'感电引爆')+'</h3>'+
    '<div class="moves">'+grid+'</div>'+detail+'<h3>当前配招　<small>选择招式后点技能位，或拖放换位</small></h3><div class="slots">'+bar+'</div>'+
    '<small>'+passive+'</small>',button('挂机优先级','policy')+button('完成','close','primary'),'large')
}
export function character(g){
  const {p,hero:h,stats:s}=g,c=p.cultivation,next=nextRealm(p)
  const detail=facts([['境界',realm(p)],['角色等级',p.level],['灵气',fmt(c.essence)],['气血上限',h.maxHp],['伤害倍率',s.power.toFixed(2)],['暴击率',(s.crit*100).toFixed(1)+' %']])
  const trial=c.floors>finalFloor?'已通关 · 旧档 '+c.floors+' 重':c.floors+' / '+finalFloor+' 重'
  const info='问心台 '+trial+'　减伤 '+(s.guard*100).toFixed(1)+'%　'+(p.school==='sword'?'归剑':'引爆')+' ×'+s.recall.toFixed(2)
  const msg=!p.chapter.qi?'先去旧铸剑坊找阿绫引气。':next?'下境 <strong>'+next.name+'</strong>　需 '+next.cost+' 灵气　'+(next.gate?'问心台通关 '+next.gate+' 重':'无试炼门槛'):'渡劫圆满。'
  const list=arts.map(([name],i)=>row(name,artDescription(p,i),choice(i===c.art?'已选':'修习','art',i,i===c.art,!p.chapter.qi||fighting(g)))).join('')
  panel('内观',schools[p.school]+'　·　第 '+p.round+' 周目',detail+'<p>'+info+'</p><div class="boxed">'+msg+'</div><h3>心法 · 脱战更换</h3>'+list,
    button('前往问心台','toTrial','',!p.chapter.returned||g.region!=='he'||g.mode!=='field')+button('突破','ascend','primary',!next?.ready||fighting(g)))
}
export function bag(g,u){
  const {p}=g,inv=p.inventory
  const selected=inv[u.item]||inv.find(s=>s.id===p.equipment.sword?.id)||inv.at(-1)
  const index=inv.indexOf(selected),locked=p.locked.includes(selected?.id)
  const page=u.page??Math.max(0,Math.floor(index/12))
  const pages=Math.max(1,Math.ceil(inv.length/12))
  const list=inv.slice(page*12,(page+1)*12).map((s,i)=>{
    const id=page*12+i
    const status=(s.id===p.equipment.sword?.id?'佩 · ':'')+(p.locked.includes(s.id)?'锁':'')
    return '<button data-item="'+id+'" class="'+(id===index?'selected':'')+'"><span style="color:'+tierColors[s.tier||0]+'">'+weapon(s)+'</span><small>'+status+'</small></button>'
  }).join('')
  const footer=actions(choice('上页','page',page-1,false,page===0,'tiny'),'<small>'+ (page+1)+' / '+pages+'</small>',choice('下页','page',page+1,false,page>=pages-1,'tiny'))
  const equipped=selected&&selected.id===p.equipment.sword?.id
  const immune=selected&&(/^(sword|trial)-\d+$/.test(selected.id)||selected.id==='caravan-blade')
  const diff=selected&&!equipped?swordScore(selected)-swordScore(p.equipment.sword):0
  const cmp=selected&&!equipped?(diff>0?' <span class="green">▲ 强于当前</span>':diff<0?' <span class="warn">▼ 弱于当前</span>':' <small class="muted">＝ 战力相近</small>'):''
  const operations=selected?'<h3>'+weapon(selected)+cmp+'</h3><p>'+bonus(selected,p.school)+'</p>'+actions(
    choice(equipped?'卸下':'佩戴','equip',equipped?'none':index,false,fighting(g),'primary'),
    choice(locked?'解锁':'上锁','lock',index),
    choice('分解','destroy',index,false,immune||locked||equipped)):'<p class="muted">击败妖兽、通关试炼，或收集十份锻材找铁匠铸剑。</p>'
  const charms=['thunder','wind'].map(t=>row(tassel(t,p.school),p.chapter[t]?'已收藏':t==='wind'?'旧水磨 · 漆木匣':'桥头妖狼或阿绫教学',
    choice(p.equipment.tassel===t?'卸下':'佩戴','charm',t,false,!p.chapter[t]||fighting(g),'tiny'))).join('')
  const found=p.relics.map(k=>treasureName[k]).filter(Boolean).join('、')
  const over=p.overflow.length?'<p class="warn">暂存 '+p.overflow.length+' 柄　'+button('收回暂存','recover','tiny')+'</p>':''
  panel('行囊','藏剑 '+inv.length+' / '+inventoryLimit+'　锻材 '+p.materials+'　伤药 '+p.potions+' / 3',
    over+'<div class="gear"><section><h3>藏剑</h3><div class="items">'+(list||'<p>尚无藏剑</p>')+'</div>'+footer+
    '</section><section><div class="boxed"><small>当前佩剑　'+weapon(p.equipment.sword)+'</small>'+operations+'</div><h3>剑穗</h3>'+charms+
    '<h3>奇遇珍藏</h3><p class="muted">'+(found||'五境奇遇，各有机缘')+'</p></section></div>',
    button('按品阶排序','sortBag','',inv.length<2)+button('批量分解低品','bulkSalvage','',inv.length<1)+button('分解设置','policy')+button('返回','close','primary'),'large')
}
export function policy(g,u){
  const {p,auto:a,mode}=g,b=p.builds[p.school],cfg=p.config
  const select=(key,labels,values)=>labels.map((label,i)=>choice(label,key,values[i],cfg[key]===values[i],false,'tiny')).join('')
  const modeVal=cfg.salvage?(cfg.salvageTier??1):-1
  const salvageChoices=[['全收',-1],['凡品',0],['凡·灵',1],['凡~玄',2],['凡~地',3]]
    .map(([l,v])=>choice(l,'salvageMode',v,modeVal===v,false,'tiny')).join('')
  const zone=mode==='field'?row('挂机范围','不跨区，不接任务',select('radius',['15 米','30 米','50 米'],[15,30,50]))+
    row('野外首领','避开独立领地',choice(cfg.avoidBoss?'默认绕开':'允许挑战','avoid',1,cfg.avoidBoss,false,'tiny')):
    mode==='secret'?row('下轮难度','下一轮生效',select('difficulty',options,[0,1,2])):''
  const order=b.priority.map((n,i)=>'<button data-order="'+i+'" class="'+(u.order===i?'selected':'')+'" draggable="true">'+(i+1)+icon(b.slots[n])+'<small>'+keys[n]+'</small></button>').join('')
  const summary=a.start!=null?'<h3>挂机结算 · '+asTime(a.active?g.time-a.start:a.duration||0)+'</h3><div class="boxed">击败 '+a.kills+'　升级 '+a.levels+' 次　经验 +'+fmt(a.xp)+'　灵气 +'+fmt(a.essence)+'<br>锻材 +'+a.materials+'　耗药 '+a.potions+'　藏剑 +'+a.items+
    '<br><small>'+(a.grades||[]).map((n,i)=>gradeName[i]+' '+n).join('　')+'</small><br><small>'+(a.active?'等待继续':a.reason||'已停挂')+'</small></div>':''
  const stop=mode==='secret'&&a.active?button(a.stopAfterRound?'取消本轮停挂':'本轮结束即停','stopRound'):''
  panel('挂机策略',schools[p.school]+'　·　仅在线生效',zone+
    row('喝药阈值','间隔五秒，最多三瓶',select('threshold',['30%','45%','60%','75%'],[30,45,60,75]))+
    row('拾取与分解','仅处理新掉落，保护首领与任务物品',salvageChoices)+
    '<h3>施放顺序　<small>拖动或依次点两项交换</small></h3><div class="order">'+order+'</div>'+
    '<p class="muted">近敌优先，三只以上优先群攻。技能冷却时接普攻，血少时开盾、喝药。空格和身法保留给你手动使用。</p>'+summary,
    button('改配招','book')+stop+button(onlineMode(g)?'继续挂机':'开始挂机','goAuto','primary',mode==='trial'||g.lesson||g.event))
}
