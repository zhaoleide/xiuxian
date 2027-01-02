import {project,TY} from './scenery.mjs'
import {dist,clamp} from './path.mjs'
import {pointsOfInterest} from './activities.mjs'
import {objective} from './stories.mjs'
import {damageNumber} from './damage-numbers.mjs'
import {hudScale} from './format.mjs'

export const tierColors=['#e3dcd0','#a5eb97','#8fdaff','#d9a3ff','#ffb761','#ffe585']
// Reuse outlined glyphs, especially for repeated damage rolls. The bounded
// cache also limits memory after long journeys across several maps.
const captions=new Map()
function caption(c,s,x,y,size=14,color='#fff3ce',weight=600){
  const key=[s,size,color,weight].join('/')
  let v=captions.get(key)
  if(!v){
    const font=weight+' '+size+'px "Noto Serif CJK SC","Songti SC",SimSun,serif'
    c.font=font
    const width=Math.ceil(c.measureText(s).width)+12
    v=document.createElement('canvas')
    v.width=width;v.height=size*2+8
    const ink=v.getContext('2d')
    ink.font=font;ink.textAlign='center';ink.lineJoin='round';ink.lineWidth=3.25
    ink.strokeStyle='#101510dd';ink.strokeText(s,width/2,size+4)
    ink.fillStyle=color;ink.fillText(s,width/2,size+4)
    if(captions.size>=256)captions.delete(captions.keys().next().value)
    captions.set(key,v)
  }
  c.drawImage(v,Math.round(x-v.width/2),Math.round(y-size-4))
}
const bossHint={horn:'引它撞上石柱',magma:'躲到岩脊上',ape:'躲入蓝色岩棚',dragon:'靠近潮眼',hydra:'蓄力时斩毒囊'}
const badge={shoal:'渡',secret:'秘',event:'缘',trial:'试',station:'驿',spring:'泉',exit:'行',loot:'剑',practice:'武',wind:'宝',objective:'！'}
function marker(c,p,x,y,size,color){
  c.save()
  c.translate(x,y)
  c.rotate(Math.PI/4)
  c.fillStyle='#182323df';c.fillRect(-size*.55,-size*.55,size*1.1,size*1.1)
  c.lineWidth=1.2;c.strokeStyle=color;c.strokeRect(-size*.57,-size*.57,size*1.14,size*1.14)
  c.rotate(-Math.PI/4)
  caption(c,p,0,size*.31,Math.round(size*.8),color)
  c.restore()
}
function placeNames(c,cam,g,size){
  const quest=objective(g)?.id
  for(const p of pointsOfInterest(g)){
    if(p.type==='boss'||p.id==='sentry'||p.type==='landmark'||p.type==='station'&&dist(g.hero,p)<4)continue
    if(g.p.timers[p.id]&&p.minor||p.type==='wind'&&g.p.chapter.wind)continue
    if(p.type==='practice'&&g.practice&&dist(p,g.practice)<1)continue
    if(p.type==='spring'&&g.mode==='trial')continue
    const pt=project(cam,p)
    const offset={shoal:.8,secret:6,trial:3.45,exit:4.25,station:.45,practice:2.3,leave:.65,spring:3.6,loot:1.6}
    const x=pt.x,y=pt.y-cam.u*(offset[p.type]??(p.minor?1.1:2.23))
    if(p.type==='spring'&&g.mode==='secret'&&(dist(g.hero,p)<4||g.auto?.active))continue
    if(x<28||x>cam.w-28||y<15||y>cam.h+18||p.minor&&dist(p,g.hero)>7)continue
    if(p.type==='station'&&p.id!=='forge'&&dist(p,g.hero)<8)continue
    const main=p.id===quest
    const color=main?'#ffe18b':p.type==='secret'?'#acfff7':p.type==='event'?'#ffc884':p.minor?'#cce7ad':'#fff0bd'
    if(main||badge[p.type]&&!p.minor)marker(c,main?'！':badge[p.type],x,y-size*1.78+Math.sin(g.time*3)*1.5,size,color)
    caption(c,p.name,x,y,p.minor?size-2:size,color)
  }
}
function trailRatio(a,time){
  if(a.trailHp==null||a.trailAt==null||!(a.maxHp>0))return a.hp/(a.maxHp||1)
  const trail=Math.max(a.hp,a.trailHp-Math.max(0,time-a.trailAt-.15)*a.maxHp*2.1)
  return trail/a.maxHp
}
function bar(c,x,y,w,frac,color,trailFrac=frac){
  const left=Math.round(x-w*.5)
  const f=clamp(frac,0,1),tf=clamp(trailFrac,0,1)
  c.fillStyle='#130c0ce0';c.fillRect(left-1,y-1,w+2,6)
  c.fillStyle='#472524';c.fillRect(left,y,w,4)
  if(tf>f+.005){
    c.fillStyle='#fff2cc'
    c.fillRect(left+w*f,y,w*(tf-f),4)
  }
  c.fillStyle=color;c.fillRect(left,y,w*f,4)
  c.fillStyle='#ffffff45';c.fillRect(left,y,w,1)
}
const nameHeight=e=>e.boss?3.25:e.kind==='rider'?2.96:e.dummy||e.elite||e.nest?2.54:1.97
function units(c,cam,g,size,protectedHero){
  const u=cam.u,occupied=[],reserved=[]
  if(protectedHero)reserved.push({x:protectedHero.x,half:Math.max(32,.7*u),
    top:Math.round(protectedHero.y-2.4*u)-size-8,bottom:protectedHero.y+.35*u})
  const priority=e=>e===g.target||e===g.hover||e.boss?3:e.elite||e.nest?2:
    e.exposedUntil>g.time||e.windup?.kind==='venom'||e.windup?.kind==='whistle'?1:0
  const set=g.enemies.filter(e=>e.hp>0&&dist(e,g.hero)<Math.max(cam.w,cam.h/TY)/u)
    .sort((a,b)=>priority(b)-priority(a)||a.y-b.y)
  const crowd=set.length>12||set.length>=5&&g.time-g.lastFight<2
  for(const e of set){
    const {x,y}=project(cam,e)
    if(x<-60||x>cam.w+60||y<-30||y>cam.h+120)continue
    let py=Math.round(y-nameHeight(e)*u)
    const strong=priority(e)
    const width=e.boss?107:e.elite||e.nest?68:crowd?32:44
    const text=e.dummy?e.name:e.level+'  '+e.name
    const hint=e.boss&&!e.guardian&&e.aggro&&g.mode==='field'&&e.windup&&bossHint[e.kind]
    const warning=e.exposedUntil>g.time?['破绽','#fff494']:
      e.windup?.kind==='venom'?['毒囊 '+Math.ceil(e.windup.sacHp),'#fcce65']:
      e.windup?.kind==='whistle'?['哨声','#ffd267']:null
    // Reserve the entire stack before painting any part. Shock pips sit
    // between the health bar and warning, with a second line above for bosses.
    const warningY=size+(e.shock?16:7)
    const above=size+9+(hint?size+5:0)
    const below=warning?warningY+5:e.shock?14:6
    const half=strong?Math.max(width,size*Math.max(text.length,hint?.length||0,warning?.[0].length||0)+8)/2:width/2
    const collision=r=>Math.abs(x-r.x)<half+r.half+2&&py+below>=r.top&&py-above<=r.bottom
    if(strong){
      let row
      while((row=reserved.find(collision)))py=row.top-below-4
      reserved.push({x,half,top:py-above,bottom:py+below})
    }else if(reserved.some(collision))continue
    if(!e.dummy)bar(c,x,py,width,e.hp/e.maxHp,e.exposedUntil>g.time?'#ffcc73':e.elite?'#e98649':'#df5646',trailRatio(e,g.time))
    if(e.shock){
      c.fillStyle='#daecff';c.strokeStyle='#5234aa';c.lineWidth=1
      for(let j=0;j<e.shock;j++){
        c.beginPath();c.arc(x+(j-.5*(e.shock-1))*9,py+9,3.4,0,6.29);c.fill();c.stroke()
      }
    }
    if(warning)caption(c,warning[0],x,py+warningY,size,warning[1])
    if(!strong&&!e.dummy&&(crowd||occupied.some(p=>Math.abs(p.x-x)<98&&Math.abs(p.y-py)<26)))continue
    occupied.push({x,y:py})
    const color=e.dummy?'#e5c593':e.boss?'#ffd59a':e.elite?'#ffbe65':'#ffe4cd'
    caption(c,text,x,py-5,strong?size:Math.max(12,size-2),color)
    if(hint)caption(c,hint,x,py-size-9,size-1,'#ffdf84')
  }
  return reserved
}
const columns=[0,1,-1,2,-2,3,-3,4,-4]
const importance=f=>f.crit?3:f.kind==='hurt'||f.label?2:f.kind==='reward'?0:1
// Keep an assigned lane until this number expires. Neighbours should not
// shove a live number up and down as volleys arrive and fade.
const lanes=new WeakMap()
function numbers(c,cam,g,size,hero,debuff,occupied){
  if(g.noNumbers||!g.effects.length)return
  // A volley may kill a whole pack in one simulation step. Sum its XP once,
  // away from the blades, retaining the separate labels for actual drops.
  const rewards=new Map(),events=[]
  for(const f of g.effects){
    if(f.start>g.time||g.time>=f.start+f.duration)continue
    if(f.kind==='hit'||f.kind==='hurt'||f.kind==='miss'||f.kind==='reward')events.push(f)
    if(f.kind!=='reward')continue
    if(!rewards.has(f.start))rewards.set(f.start,{count:0,xp:0,duration:f.duration})
    const batch=rewards.get(f.start)
    batch.count++
    batch.xp+=f.xp
  }
  if(!events.length)return
  let rows=0
  for(const [time,batch] of rewards)if(batch.count>1){
    const k=(g.time-time)/batch.duration
    c.globalAlpha=clamp(3*(1-k),0,1)
    const y=hero.y+cam.u*(.98-.42*k)+(size+6)*rows++
    caption(c,'经验 +'+batch.xp,hero.x,y,size-1,'#d6f4b4')
  }
  // Reserve room for the real critical hits first, even when one volley
  // produces more events than the display budget.
  events.sort((a,b)=>importance(b)-importance(a)||a.start-b.start)
  // Leave the player readout, quest, radar and auto report unobstructed.
  // Use CSS units without measuring the DOM during a combat frame.
  const ui=hudScale(cam.w,cam.h)
  occupied.push({x:0,half:343*ui,top:0,bottom:122*ui},
    {x:0,half:267*ui,top:0,bottom:277*ui},
    {x:cam.w,half:253*ui,top:0,bottom:(g.auto?.active?445:230)*ui})
  if(g.streak&&g.streak.count>=3&&g.streak.until>g.time){
    const sx=clamp(cam.w-118*ui,110,cam.w-92)
    const sy=clamp((g.auto?.active?470:262)*ui,160,cam.h-140)
    occupied.push({x:sx,half:62,top:sy-40,bottom:sy+42})
  }
  const budget=occupied.length+58
  const compact=events.length>20
  for(const f of events){
    if(occupied.length>=budget)break
    const hurt=f.kind==='hurt',drop=f.kind==='reward'
    const k=(g.time-f.start)/f.duration
    if(drop&&!f.label&&(g.enemies.length>6||rewards.get(f.start)?.count>1))continue
    c.globalAlpha=clamp(3*(1-k),0,1)
    const p=project(cam,f)
    const previous=lanes.get(f)
    const lane=previous?.unit===cam.u&&previous.size===size&&previous.time<=g.time?previous:null
    const small=lane?.small??compact
    const sprite=(hurt||f.kind==='hit')&&damageNumber(f,size,g.time-f.start,small)
    let x=p.x+Math.sin(f.x*8+f.start*13)*14
    const side=lane?.side??(x<hero.x?-1:1)
    // Red losses sit beside the player, away from outgoing damage and
    // the status text above the health bar.
    if(hurt)x=p.x+side*(sprite.half+Math.max(39,cam.u*.9)+10*k)
    if(f.crit)x+=side*size*1.4*k
    else if(f.kind==='hit')x+=Math.sin(f.x*11+f.start*31+f.amount)*24*k
    if(drop&&Math.abs(x-hero.x)<cam.u*1.36&&Math.abs(p.y-hero.y)<cam.u*2.2){
      x=hero.x+(x<hero.x?-1:1)*cam.u*1.4
    }
    // A practice target always has a caption. Start above the name so
    // consecutive cuts keep their full rising arc without crossing the text.
    const post=g.practice
    const training=f.kind==='hit'&&post&&post.x===f.x&&post.y===f.y
    const rise=training?cam.u*nameHeight(post)+size+14:cam.u*(drop?.81:hurt?1.24:2.32)
    let y=p.y-rise-(f.crit?size*(5.4*k-1.9*k*k):f.kind==='hit'?66*k-26*k*k:k*42)
    if(p.x<0||p.x>cam.w||p.y<0||y>cam.h+80)continue
    const gap=sprite?sprite.height:size+5
    const half=sprite?sprite.half:drop?Math.max(36,(f.label?.length||0)*size*.5):size+3
    // A far-side target may be closer to the top edge than the height of
    // its damage arc. Leave room for the initial rebound and fan sideways.
    if(f.crit){
      y=Math.max(gap+10+16*(1-k),y)
      x=clamp(x,half+6,cam.w-half-6)
    }else if(y<gap)continue
    // Keep large groups of damage numbers off the player's head and fan
    // them to either side when there is no room left in the first column.
    const startX=x,startY=y
    let placed=false
    for(const column of columns){
      x=startX+(lane?.dx||0)+column*side*(drop?78:Math.max(42,half*2.1))
      if(x<half||x>cam.w-half)continue
      y=Math.max(gap+5,startY+(lane?.dy||0))
      if(Math.abs(x-hero.x)<half+Math.max(32,.75*cam.u)){
        const barY=Math.round(hero.y-2.4*cam.u)
        y=Math.min(y,hero.y-2.63*cam.u,barY-(debuff?size+16:6))
      }
      for(let row=0;row<5&&y>=gap;row++){
        const other=occupied.find(v=>Math.abs(v.x-x)<half+v.half&&v.bottom>y-gap&&v.top<y)
        if(other){y=other.top-2;continue}
        placed=true
        break
      }
      if(placed)break
    }
    if(!placed)continue
    if(!lane)lanes.set(f,{unit:cam.u,size,small,side,time:g.time,dx:x-startX,dy:y-startY})
    occupied.push({x,top:y-gap,bottom:y,half})
    if(drop)caption(c,f.label||('经验 +'+f.xp),x,y,size-1,f.label?tierColors[f.tier]:'#d6f4b4')
    else if(sprite)c.drawImage(sprite.tile,x-sprite.w/2,y-(gap+sprite.h)/2,sprite.w,sprite.h)
    else caption(c,'闪避',x,y,size+2,'#a2ffff')
  }
  c.globalAlpha=1
}
function drawStreak(c,cam,g){
  const st=g.streak
  if(!st||st.count<3||st.until<=g.time||g.noNumbers)return
  const ui=hudScale(cam.w,cam.h)
  const age=g.time-st.at,pop=1+.32*Math.max(0,1-age/.18)**2
  const left=clamp((st.until-g.time)/4.5,0,1)
  const title=st.count>=25?'诛灭':st.count>=10?'破阵':'连斩'
  const color=st.count>=25?'#ff9d52':st.count>=10?'#ffe078':'#9fffe8'
  const x=clamp(cam.w-118*ui,110,cam.w-92)
  const y=clamp((g.auto?.active?470:262)*ui,160,cam.h-140)
  c.save()
  c.globalAlpha=clamp(left*4,0,1)
  c.translate(x,y)
  c.scale(pop,pop)
  c.font='900 32px "Arial Black","Noto Serif CJK SC",serif'
  c.lineWidth=6;c.strokeStyle='#140f0c';c.strokeText(String(st.count),0,0)
  c.fillStyle=color;c.fillText(String(st.count),0,0)
  c.font='700 16px "Noto Serif CJK SC","Songti SC",serif'
  c.lineWidth=4;c.strokeStyle='#140f0c';c.strokeText(title,0,22)
  c.fillStyle='#fff6df';c.fillText(title,0,22)
  c.fillStyle='#0d1414cc';c.fillRect(-38,29,76,4)
  c.fillStyle=color;c.fillRect(-38,29,76*left,4)
  c.restore()
}
export function labels(c,cam,g,crowded){
  if(!g.p.explored)return
  const size=clamp(Math.round(cam.h/49),14,19)
  c.save();c.textAlign='center';c.lineJoin='round'
  placeNames(c,cam,g,size)
  const h=g.hero,pt=project(cam,h)
  const occupied=units(c,cam,g,size,crowded?pt:null)
  const debuff=h.freezeUntil>g.time?'冰冻':h.rootUntil>g.time?'束缚':h.poisonUntil>g.time?'中毒':h.slowUntil>g.time?'缓速':''
  if(h.hp<h.maxHp||g.mode!=='field'||g.auto?.active){
    bar(c,pt.x,Math.round(pt.y-2.4*cam.u),56,h.hp/h.maxHp,'#76e1a4',trailRatio(h,g.time))
    if(debuff)caption(c,debuff,pt.x,pt.y-2.4*cam.u-4,size-1,'#c1e7fa')
  }
  for(const z of g.hazards)if(z.safe){
    const {x,y}=project(cam,z)
    caption(c,z.kind==='ward'?'护心':'安全',x,y+3,size-1,'#cbffff')
  }
  numbers(c,cam,g,size,pt,debuff,occupied)
  drawStreak(c,cam,g)
  c.restore()
}
