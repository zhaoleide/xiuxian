import {location} from './world.mjs'
import {dist,clamp} from './path.mjs'
import {drawAtlas,destinations} from './cartography.mjs'
import {fighting,objective} from './game.mjs'
import {adventures} from './stories.mjs'
import {$,escapeText,timeLeft} from './format.mjs'
import {button,choice,panel} from './panel.mjs'

const filters={major:'山河',station:'村镇',camp:'怪区',secret:'秘境',boss:'首领',places:'奇遇地标'}
const names={secret:'秘境',exit:'边境',trial:'试炼',event:'奇遇',boss:'首领',station:'驿站',landmark:'地标',story:'主线',wind:'剑穗',supply:'补给',smith:'铁匠'}
export const stations={
  village:'听雷渡',city:'临川城',farm:'禾丰村',forge:'旧铸剑坊',harbor:'潮生港',
  'post-sha':'黄土城','retreat-sha':'绿洲村','post-ze':'树屋寨','retreat-ze':'百草村',
  'post-xue':'猎户村','retreat-xue':'松雪驿','post-hai':'听潮村','retreat-hai':'潮汐神殿'
}
export function timer(g,p){
  const key=p.type==='boss'?g.region+'-0':p.id
  return g.p.timers[key]
}
export function atlas(g,u){
  const {map:m,p}=g
  const filter=u.filter||'major'
  const list=destinations(g,filter)
  const tabs=m.mode==='field'?Object.entries(filters).map(([id,name])=>choice(name,'filter',id,filter===id,false,'tiny')).join(''):''
  const key=objective(g)
  const cleared=q=>q.type==='event'&&p.relics.includes(adventures[g.region].relic)
  const items=list.map(q=>{
    const teleport=q.type==='station'&&p.explored.includes(q.id)
    const shortcut=teleport?choice('传送','warp',q.id,false,fighting(g),'tiny'):''
    const remaining=timer(g,q)
    const tag=remaining?timeLeft(remaining)+' 后刷新':q.level?q.level+' 级 · '+q.count+' 只':names[q.type]||'沿途'
    return '<div class="row"><button class="go" data-go="'+q.id+'">'+(q.id===key.id?'<span class="green">◆ </span>':'')+q.name+
      '<small>'+(cleared(q)?'已完成 · ':'')+tag+'　'+Math.round(dist(g.hero,q))+' 米</small></button>'+shortcut+'</div>'
  }).join('')
  panel(m.name,(m.mode==='field'?m.min+'–'+m.max+' 级　':'')+m.width+' × '+m.height+' 米',
    '<div class="tabs">'+tabs+'<small class="bar-label">点击图上任意位置寻路</small></div>'+
    '<div class="cartography"><div class="paper" id="paper"><canvas id="atlasCanvas"></canvas></div>'+
    '<aside class="itinerary"><h4>目的地　<small>'+list.length+' 处</small></h4><div class="waypoints">'+(items||'<p>此处没有这类地点</p>')+'</div></aside></div>',
    '<small class="bar-label">青色箭头为当前位置　红点为营地</small>'+
    (m.mode==='field'?button('已开驿站','stations')+button('前往目标','objective','primary'):button('离开'+m.name,'leave')),'atlas')
  const canvas=$('atlasCanvas')
  drawAtlas(canvas,g)
  const paper=$('paper')
  const k=Math.min(paper.clientWidth/m.width,paper.clientHeight/m.height)
  canvas.style.width=m.width*k+'px'
  canvas.style.height=m.height*k+'px'
  const x=(paper.clientWidth-m.width*k)/2,y=(paper.clientHeight-m.height*k)/2
  // Keep the player and border routes visible even when several map labels
  // compete for the same area. The parchment and the hit targets share k.
  const used=[{x:x+g.hero.x*k-11,y:y+g.hero.y*k-11,w:22,h:22}]
  const free=(left,top,w,h)=>!used.some(s=>s.x<left+w+3&&s.x+s.w>left-3&&s.y<top+h+2&&s.y+s.h>top-2)
  const rank=t=>['secret','boss','exit','station','trial','event','camp'].indexOf(t)
  const priority=a=>rank(a.type)<0?10:rank(a.type)
  for(const q of list.slice().sort((a,b)=>priority(a)-priority(b))){
    const b=document.createElement('button')
    b.className='pin '+q.type
    b.dataset.go=q.id
    b.title=q.name+(cleared(q)?' · 已完成':'')+' · 点击寻路'
    b.textContent=q.type==='camp'?q.level:q.type==='boss'?q.name.split(' · ').at(-1):q.name
    if(cleared(q))b.textContent+=' ✓'
    paper.append(b)
    const w=b.offsetWidth,h=b.offsetHeight
    const cx=x+q.x*k,cy=y+q.y*k
    const offsets=[[0,-4],[0,-h/2-13],[0,h/2+13]]
    if(priority(q)<=3)offsets.push([-w/2-12,0],[w/2+12,0],[0,h+12],[0,-h-12])
    const target=offsets.map(([dx,dy])=>[
      clamp(cx+dx-w/2,3,paper.clientWidth-w-3),
      clamp(cy+dy-h/2,2,paper.clientHeight-h-3)
    ]).find(([l,t])=>free(l,t,w,h))
    if(!target){b.remove();continue}
    const [left,top]=target
    if(Math.abs(cy-top-h/2)>h/2||Math.abs(cx-left-w/2)>w/2){
      const ctx=canvas.getContext('2d')
      ctx.lineWidth=1.35/k;ctx.strokeStyle='#72532e'
      ctx.beginPath();ctx.moveTo(q.x,q.y)
      ctx.lineTo((left+w/2-x)/k,(top+h/2-y)/k);ctx.stroke()
    }
    used.push({x:left,y:top,w,h})
    b.style.left=left+'px';b.style.top=top+'px'
  }
}
export function inns(g){
  const active=Object.keys(stations).filter(id=>g.p.explored.includes(id))
  panel('驿站','同一角色共用地图探索',
    '<p>步行抵达可点亮驿站，脱战后即可传送。重读存档从最近的驿站出发。</p>'+
    '<div class="actions">'+active.map(id=>choice(stations[id],'warp',id,id===g.p.lastSafe,fighting(g))).join('')+
    '</div><h3>五方往来</h3><p class="muted">听雷郡西出赤砂道，南入青冥泽，北越雁回关抵朔雪原，东渡沧海诸屿。每境都可原路返回。</p>',button('郡图','map'))
}
