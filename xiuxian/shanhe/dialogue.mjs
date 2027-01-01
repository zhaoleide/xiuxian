import {challenge} from '../src/trial.mjs'
import {adventures} from './stories.mjs'
import {springInterval,springRemaining} from './activities.mjs'
import {info} from './world.mjs'
import {secretInfo,traits,options} from './secrets.mjs'
import {button,choice,actions,panel} from './panel.mjs'
import {timeLeft} from './format.mjs'

function smith(q,p){
  const shop=[
    '<p class="muted">携十份锻材，可以打一柄灵品或玄品剑。现有 '+p.materials+' 份。</p>',
    choice('锻剑 · 10 锻材','do','forge',false,p.materials<10)
  ]
  if(q.id==='citySmith')return ['临川打出的剑，出了北门照样扛得住霜雪。',...shop]
  const opts=[]
  const ch=p.chapter
  let text
  if(!ch.accepted&&!ch.qi){
    text='小女阿绫说要去旧铸剑坊听一听剑鸣，天都快黑了，还没回来。劳你顺着柳堤往北找找她。'
    opts.push(choice('应下此事','do','accept',false,false,'primary'))
  }else if(!ch.qi){
    text='先沿竹林向北，过了聚灵谷再上银杏岭。遇见驭狼人，要赶在哨响之前截住他。'
    opts.push(choice('去旧铸剑坊','go','ling'))
  }else if(!p.cleared){
    text='那畜生的角是天雷劈出来的，硬拼划不来。把它引向潭边的石柱，趁它头晕再出手。'
    opts.push(choice('去沉剑潭','go','boss-he'))
  }else if(!ch.returned){
    text='阿绫已经回来了。她说是你平了沉剑潭，给我这炉子续上了火。门外的问心台，你也该去试试了。'
    opts.push(choice('报平安，结清古剑','do','report',false,false,'primary'))
  }else{
    text='旧剑坊的炉火又旺了。再战会开启下一周目，重置桥头、哨台与雷角兽。已经学会的本事和身上的东西都留下。'
    opts.push(button('再战 · 第 '+(p.round+1)+' 周目','again'))
  }
  if(p.pendingSword)opts.push(choice('补领古剑','do','claim'))
  if(p.relics.includes('blueprint')&&!p.relics.includes('blade-forged'))opts.push(choice('交付破甲剑胚','do','blade'))
  return [text,shop[0],...opts,shop[1]]
}
export function dialogue(g,q){
  const {p}=g
  const go=(label,id)=>choice(label,'go',id)
  const doIt=(label,action)=>choice(label,'do',action,false,false,'primary')
  let body='',buttons=[],tag='听闻',words=''
  switch(q.type){
    case 'smith':{
      const result=smith(q,p)
      words=result[0];body=result[1];buttons=result.slice(2);tag='铸剑'
      break
    }
    case 'story':
      if(!p.chapter.qi){
        words='你是爹托来的人吧？剑鸣里有一道气脉。让我教你引气，去开沉剑潭的闸。'
        body='<p>'+(p.school==='sword'?'按住 J 连击剑桩，第三击留印，按 K 归剑。':'按 Q 使剑桩感电，再按 K 引雷爆。')+'<br>这次试招会借给你需要的招式和剑穗。</p>'
        buttons=[doIt('开始引气','learn')]
      }else{
        words='引气之后，你可以按 C 内观，在灵气充足时突破。雷角兽冲撞前会低头，记得看准地上的红线。'
        buttons=[go('前往沉剑潭','boss-he'),button('内观','character')]
      }
      tag='旧铸剑坊'
      break
    case 'secret':{
      tag='连续修炼'
      const d=p.config.difficulty
      body='<p>'+traits[q.id]+'</p><div class="tabs">'+options.map((s,i)=>choice(s,'difficulty',i,i===d)).join('')+'</div>'
      const details=secretInfo(g.map,d)
      body+='<h3>第 '+details.level+' 级妖兽　每波 '+details.count+'–'+details.end+' 只</h3>'+
        '<p>击杀经验按安稳档的 '+details.bonus.toFixed(2)+' 倍计算。第五波有精英，第十波有守关兽，每波后补药。</p>'+
        '<p class="muted">入境后按 T 挂机，十波结束后按当前难度再来一轮，可随时接管或离开。</p>'
      if(p.level>g.map.max)body+='<p class="warn">超过本地推荐等级，目前只能获得 '+(p.level>g.map.max+5?'一成':'一半')+' 经验。</p>'
      if(p.level<details.level-2)body+='<p class="warn">敌人等级高于你，请留意气血和伤药。</p>'
      buttons=[button('进入'+q.name,'secret','primary')]
      break
    }
    case 'trial':{
      const n=p.cultivation.floors+1
      tag='手动挑战'
      if(!p.chapter.returned){
        body='<p>击败沉剑潭的雷角兽，找听雷渡陆铁匠报平安后可进入问心台。</p>'
        buttons=[button('前往主线目标','objective')]
      }else if(n<=18){
        const t=challenge(n)
        body='<h3>第 '+n+' 重 · '+t.name+'</h3><p>共 '+t.count+' 阵，阵间可到中央回春。'+t.rule+'</p><p>问心台内不能挂机。首次破阵奖励一柄佩剑和 '+(80+7*n)+' 灵气。</p>'
        buttons=[button('登台','trial','primary')]
      }else body='<p>十八重皆已通过。此心如镜，再无所惧。</p>'
      break
    }
    case 'event':{
      const event=adventures[g.region]
      tag='奇遇'
      const t=p.timers[q.id]
      words=event.intro
      body='<p>'+(p.relics.includes(event.relic)?'再访可得伤药和锻材。':'首次完成可得'+event.reward+'。')+'</p>'
      if(t)body+='<p>此地已平静，'+timeLeft(t)+' 后可再访。</p>'
      else if(!g.event)buttons=[doIt('出手相助','begin')]
      else buttons=[button('去下一处','objective')]
      break
    }
    case 'exit':{
      const other=info(q.to)
      tag='边境'
      body='<h3>'+other.name+'　推荐 '+other.min+'–'+other.max+' 级</h3><p>'+other.home+'、'+other.realm+'与奇遇「'+other.event+'」等你探索。由原路可返回。</p>'
      if(p.level<other.min)body+='<p class="warn">你只有 '+p.level+' 级，沿途妖兽十分危险。仍可步行前往。</p>'
      buttons=[button('前往'+other.name,'cross','primary')]
      break
    }
    case 'spring':{
      if(g.mode==='trial'){body='<p>击败本阵后，在台心的回春阵中疗伤。</p>';break}
      tag='疗伤'
      const left=springRemaining(g)
      words='在泉边按 F，选择「调息疗伤」恢复全部气血。每隔 '+springInterval+' 秒可用一次。'
      body=left?'<p>还需 '+timeLeft(left)+' 才能再次疗伤。请返回场景等待。</p>':'<p>泉水充盈，现在可以疗伤。</p>'
      buttons=[choice('调息疗伤','do','rest',false,!!left,'primary')]
      break
    }
    case 'supply':case 'station':
      tag=q.type==='station'?'驿站':'疗伤'
      words=q.id==='farmer'&&p.relics.includes('grain')?'恩人，又要远行吗？这一包伤药请务必收下。':'赶了一路，先歇歇脚吧。看你风尘仆仆的，气血和药都补一补。'
      buttons=[doIt('调息补给','rest')]
      if(g.mode==='field')buttons.push(button('去驿站','stations'))
      break
    case 'sword':case 'thunder':
      words=q.type==='sword'?'接敌前，先想好归剑的路。桥上狭窄，一线之敌，尽可穿过。':'先用连雷把几只妖物串起来，再让它们身上的电光一同炸开。'
      buttons=[button('整理招式','book')]
      break
    case 'leave':
      body='<p>离开后，本次阵势结束。已获得的物品、经验与已通过的重数都会保留。</p>'
      buttons=[button('确认离开','leaveNow','primary')]
      break
    default:
      body='<p>'+(q.id==='sentry'?'哨台上的驭狼人是雷角兽的眼线。击败他可以截断这周目的援军。':'桥头妖狼身上藏着一枚雷纹穗。往东是禾丰村，往北上银杏岭可去旧铸剑坊。')+'</p>'
      buttons=[button('打开郡图','map')]
  }
  panel(q.name,tag,(words?'<p class="quote">'+words+'</p>':'')+body,button('返回','close')+buttons.join(''),'compact')
}
export function menu(g){
  panel('凡尘问道','山河篇　·　V0.3',
    '<p class="manual">进度已暂停 · 当前场景不会计时</p><div class="controls">'+
    [['山河地图  M','map'],['招式谱  B','book'],['行囊  I','bag'],['内观  C','character'],['挂机策略','policy'],['江湖行记 · 存读档','records'],['操作指南  H','help'],[g.noNumbers?'显示伤害数字':'隐藏伤害数字','numbers'],[g.muted?'打开音效':'关闭音效','sound'],['重置视角','zoom']].map(([n,k])=>button(n,k)).join('')+'</div>',button('继续游戏','resume','primary'),'compact')
}
export function help(){
  const items=[
    ['移动','左键点地或 WASD。滚轮缩放。'],['目标','点击敌人追击，J 连斩，空格闪避。'],
    ['招式','右键或 K、Q、E、R、2、3。按 1 喝药。'],['交谈','靠近人物、宝箱或传送门按 F。'],
    ['B 招式谱','拖放招式，脱战五秒后自由换派。'],['M 山河图','点目的地寻路，已开驿站之间可以传送。'],
    ['I 行囊','更换武器与剑穗，锁定或手动分解。'],['C 内观','跟阿绫引气，攒灵气破境。'],
    ['T 挂机','按 T 开启，点地、移动、攻击或再按 T 接管。'],['Esc 菜单','存读三卷、导入与导出。重读时回到安全点。']
  ]
  panel('初入江湖','操作指南','<div class="controls">'+items.map(([k,v])=>'<div><kbd>'+k+'</kbd><br>'+v+'</div>').join('')+'</div>'+
    '<h3>第一趟远行</h3><p>沿柳堤向北进聚灵谷练级。出谷换派，过石拱桥，穿过禾丰村到临川南门。想登城，沿内墙找马道。</p>'+
    '<p class="muted">切到其他标签时，在线挂机只结算浏览器实际运行的时间。设备休眠、关闭游戏或标签冻结时没有收益。</p>',
    button('前往秘境入口','gate')+button('明白了','close','primary'))
}
