import test from 'node:test'
import assert from 'node:assert/strict'
import {autoDeath,startAuto,stopAuto,tickAuto} from '../auto.mjs'
import {createGame,manual,startSecret,step,toggleAuto} from '../game.mjs'
import {makeEnemy} from '../bestiary.mjs'
import {makeBuilds} from '../skills.mjs'
import {remaining,tickSpells} from '../spells.mjs'
import {newProfile} from '../profile.mjs'
import {dist,flood,raster,rect,WATER} from '../path.mjs'
import {location,rng} from '../world.mjs'

// 小地图固定怪物站位，保留游戏里的寻路、碰撞、施法、伤害与掉落。
function arena(school='sword',level=1){
  const p=newProfile()
  Object.assign(p,{school,level,builds:makeBuilds(level)})
  const g=createGame(p,rng(57))
  g.map={mode:'field',width:128,height:128,max:15,pois:[],cities:[],camps:[],
    settlements:[{id:'village',name:'听雷渡',x:10,y:10,r:8}]}
  raster(g.map)
  Object.assign(g.hero,{x:60,y:60,hp:g.hero.maxHp})
  return g
}
function enemy(g,x,y=0,kind='wolf'){
  const e=makeEnemy(kind,'e'+g.enemies.length,{x:60+x,y:60+y},g.p.level)
  g.enemies.push(e)
  return e
}
function run(g,seconds){
  for(let i=0;i<Math.round(seconds*30);i++){
    g.time+=1/30
    g.hero.moving=false
    tickSpells(g,1/30)
    tickAuto(g,1/30)
  }
}
const hits=(g,source)=>g.effects.filter(f=>f.kind==='hit'&&f.source===source)

for(const [school,group,single] of [['sword','s0','s4'],['thunder','t0','t4']]){
  test(school+' 三怪先群攻，前摇完成后才命中',()=>{
    const g=arena(school,3)
    for(const x of [3,4,5])enemy(g,x)
    startAuto(g)
    run(g,.1)
    assert.ok(remaining(g,group)>0)
    assert.equal(hits(g,group).length,0)
    run(g,.24)
    assert.equal(hits(g,group).length,3)
    assert.equal(remaining(g,single),0)
  })
  test(school+' 单体优先点杀，当前动作未完不追加施法',()=>{
    const g=arena(school,3)
    enemy(g,4)
    startAuto(g)
    run(g,.3)
    assert.equal(hits(g,single).length,1)
    assert.equal(remaining(g,group),0)
  })
  test(school+' 远程目标接近到射程才用招',()=>{
    const g=arena(school)
    enemy(g,12)
    startAuto(g)
    run(g,1)
    assert.equal(remaining(g,group),0)
    assert.ok(Math.abs(g.hero.x-63.46)<.001)
    run(g,1)
    assert.equal(hits(g,group).length,1)
    assert.ok(g.hero.x<66)
  })
}

test('按当前流派已装招式和优先级选阵心，选敌密集处而非近处孤怪',()=>{
  const g=arena('thunder',5)
  g.p.builds.thunder.priority=[2,1,0,3,4,5]
  const solo=enemy(g,-2)
  for(const y of [-2,0,2])enemy(g,6,y)
  startAuto(g)
  run(g,.4)
  assert.equal(hits(g,'t1').length,3)
  assert.equal(solo.hp,solo.maxHp)
  assert.equal(remaining(g,'t0'),0)
})

test('满配群战默认优先控场，明确调序后尊重同类招式顺序',()=>{
  for(const custom of [false,true]){
    const g=arena('sword',5)
    if(custom)g.p.builds.sword.priority=[2,1,5,3,4,0]
    for(const y of [-1,0,1])enemy(g,2,y)
    startAuto(g)
    run(g,.42)
    const list=hits(g,custom?'s2':'s5')
    assert.equal(list.length,6)
    assert.equal(new Set(list.slice(0,3).map(h=>h.x+','+h.y)).size,3)
    assert.equal(new Set(list.slice(3,6).map(h=>h.x+','+h.y)).size,3)
  }
})

test('飞燕双回沿弧线对准目标，不能把敌人放在双剑之间',()=>{
  const g=arena('sword',8)
  g.p.builds.sword.slots=['s6',null,null,null,null,null]
  const target=enemy(g,4)
  startAuto(g)
  run(g,1.3)
  assert.ok(target.hp<target.maxHp)
  assert.ok(hits(g,'s6').length>0)
})

test('点破山打断身前正在召援的精英，不误打更近的杂兵',()=>{
  const g=arena('sword',12)
  g.p.builds.sword.slots[4]='s7'
  const front=enemy(g,1),whistler=enemy(g,2,0,'handler')
  whistler.windup={kind:'whistle',until:1}
  startAuto(g)
  run(g,.3)
  assert.ok(whistler.stunUntil>g.time)
  assert.equal(front.hp,front.maxHp)
})

test('追星刺前摇中寒鸦俯冲出挂机圈，不跟出边界也不扣冷却',()=>{
  const g=arena('sword',3)
  g.p.config.radius=15
  startAuto(g)
  g.hero.x=73.1
  const raven=enemy(g,14.4,0,'raven')
  raven.aggro=true
  raven.rush={h:{kind:'dive'},remaining:2.1,speed:16,hit:true}
  step(g,1/30)
  assert.ok(remaining(g,'s4')>0)
  step(g,5/30)
  assert.ok(raven.x>75)
  assert.equal(g.hero.x,73.1)
  assert.equal(remaining(g,'s4'),0)
  assert.equal(raven.hp,raven.maxHp)
  assert.equal(g.hero.marks.length,0)
})

for(const id of ['s4','s10'])for(const risk of ['预警','首领']){
  test(id+' 自动突进生效前落点新出现'+risk+'，取消位移、伤害和冷却',()=>{
    const g=arena('sword',25)
    g.p.builds.sword.slots=[id,null,null,null,null,null]
    const e=enemy(g,4)
    startAuto(g)
    run(g,(id==='s4'?5:4)/30)
    assert.ok(remaining(g,id)>0)
    if(risk==='预警')g.hazards.push({x:id==='s4'?63.12:66,y:60,radius:.5,until:1,warning:true})
    else enemy(g,14,0,'horn')
    run(g,1/30)
    assert.equal(g.hero.x,60)
    assert.equal(remaining(g,id),0)
    assert.equal(e.hp,e.maxHp)
    assert.equal(g.hero.marks.length,0)
  })
}

test('手动追星刺在前摇中开启挂机，仍依手动规则释放',()=>{
  const g=arena('sword',3)
  const e=enemy(g,4)
  assert.ok(manual(g,'s4',e))
  run(g,.1)
  startAuto(g)
  g.hazards.push({x:63.12,y:60,radius:.5,until:1,warning:true})
  run(g,.1)
  assert.ok(g.hero.x>63&&e.hp<e.maxHp)
  assert.equal(g.hero.marks.length,1)
})

test('追星刺前摇中手动接管，旧挂机不会再把角色带向目标',()=>{
  const g=arena('sword',3)
  const e=enemy(g,4)
  startAuto(g)
  run(g,.1)
  assert.ok(remaining(g,'s4')>0)
  assert.ok(manual(g,'walk',{x:58,y:60}))
  run(g,.15)
  assert.equal(g.hero.x,60)
  assert.equal(e.hp,e.maxHp)
  assert.equal(remaining(g,'s4'),0)
})

test('归剑等到回程穿两人，或只命中一人但剑印将消失',()=>{
  for(const until of [8,.8]){
    const g=arena()
    g.p.builds.sword.slots=['s1',null,null,null,null,null]
    g.hero.marks.push({x:67,y:60,until})
    enemy(g,5)
    startAuto(g)
    run(g,.2)
    if(until===8){
      assert.equal(remaining(g,'s1'),0)
      enemy(g,6)
      run(g,.2)
      assert.equal(hits(g,'s1').length,2)
    }else assert.equal(hits(g,'s1').length,1)
    assert.equal(g.hero.marks.length,0)
  }
})

test('回收远处有效剑印，先检查回程实际能穿到的目标',()=>{
  const g=arena()
  g.hero.marks.push({x:81,y:60,until:4})
  enemy(g,13)
  enemy(g,18)
  startAuto(g)
  run(g,.25)
  assert.equal(hits(g,'s1').length,2)
})

test('引爆等待三名感电者或三层精英，没有资源就普攻',()=>{
  for(const elite of [false,true]){
    const g=arena('thunder')
    g.p.builds.thunder.slots=['t2',null,null,null,null,null]
    const front=enemy(g,1.5,0,elite?'handler':'wolf')
    startAuto(g)
    run(g,.3)
    assert.equal(hits(g,'basic').length,1)
    assert.equal(remaining(g,'t2'),0)
    Object.assign(front,{shock:elite?3:1,shockUntil:6})
    if(!elite)for(const y of [-1,1])Object.assign(enemy(g,2,y),{shock:1,shockUntil:6})
    run(g,.4)
    assert.ok(hits(g,'t2').length)
    assert.equal(front.shock,0)
  }
})

test('普通攻击预警下仍然能出剑，不消耗手动闪避',()=>{
  for(const flags of [{},{harmless:true},{safe:true}]){
    const g=arena()
    enemy(g,3)
    const hazard={kind:'pounce',x:60,y:60,radius:1.4,warning:true,until:.6,...flags}
    g.hazards=[hazard]
    startAuto(g)
    run(g,.27)
    assert.equal(remaining(g,'dodge'),0)
    assert.equal(hits(g,'s0').length,1)
    assert.equal(dist(g.hero,g.auto.anchor),0)
    run(g,.4)
    const from=g.hero.x
    assert.ok(manual(g,'dodge',{x:55,y:60})&&!g.auto.active)
    run(g,.35)
    assert.ok(from-g.hero.x>2.9)
  }
})

for(const [school,escape] of [['sword','s8'],['thunder','t8']]){
  test(school+' 三道攻击预警同时覆盖脚下，原地开盾后还击',()=>{
    const g=arena(school)
    const e=enemy(g,3)
    g.hazards=Array.from({length:3},(_,i)=>({kind:'pounce',owner:'m'+i,monster:true,
      x:60,y:60,radius:1.4,warning:true,until:.48}))
    startAuto(g)
    run(g,.1)
    assert.ok(g.hero.shield>0)
    assert.equal(remaining(g,'dodge'),0)
    assert.equal(dist(g.hero,g.auto.anchor),0)
    run(g,.82)
    assert.ok(e.hp<e.maxHp)
  })

  test(school+' 挂机不传送，身法和踏风都留给手动操作',()=>{
    const g=arena(school,30)
    g.p.builds[school].slots=[escape,null,null,null,null,null]
    g.hero.marks.push({x:57,y:60,until:3})
    g.hero.cooldowns.dodge=2
    const e=enemy(g,1.6)
    g.hazards=[{kind:'pounce',x:60,y:60,radius:1.2,warning:true,until:.6}]
    startAuto(g)
    run(g,.32)
    assert.equal(remaining(g,escape),0)
    assert.equal(dist(g.hero,g.auto.anchor),0)
    assert.ok(e.hp<e.maxHp)
  })
}

test('游龙过隙不穿过近身孤怪再折返',()=>{
  const g=arena('sword',25)
  g.p.builds.sword.slots=['s10',null,null,null,null,null]
  const e=enemy(g,1.3)
  startAuto(g)
  run(g,.35)
  assert.ok(e.hp<e.maxHp)
  assert.equal(remaining(g,'s10'),0)
  assert.equal(g.hero.x,60)
})

for(const change of ['死亡','冲到脚下','离开剑路','开始回巢']){
  test('游龙过隙起手后唯一目标'+change+'，挂机不向空地突进',()=>{
    const g=arena('sword',25)
    g.p.builds.sword.slots=['s10',null,null,null,null,null]
    const e=enemy(g,5)
    startAuto(g)
    run(g,4/30)
    assert.ok(remaining(g,'s10')>0)
    if(change==='死亡')e.hp=0
    if(change==='冲到脚下')e.x=61.25
    if(change==='离开剑路')e.y+=1.5
    if(change==='开始回巢')e.returning=true
    run(g,1/30)
    assert.equal(g.hero.x,60)
    assert.equal(remaining(g,'s10'),0)
    assert.equal(g.hero.marks.length,0)
    assert.ok(!g.effects.some(f=>f.kind==='dash'))
  })
}

test('游龙过隙有接战目标能生效，手动释放仍可借位赶路',()=>{
  for(const auto of [true,false]){
    const g=arena('sword',25)
    g.p.builds.sword.slots=['s10',null,null,null,null,null]
    const e=auto&&enemy(g,5)
    if(auto)startAuto(g)
    else assert.ok(manual(g,'s10',{x:65,y:60}))
    run(g,.26)
    assert.ok(g.hero.x>=65.9&&remaining(g,'s10')>0)
    if(auto)assert.ok(e.hp<e.maxHp)
  }
})

test('技能冷却时改追近身新怪，普攻接上，不继续跑向远方',()=>{
  const g=arena()
  g.p.builds.sword.slots=[null,null,null,null,null,null]
  const far=enemy(g,18)
  startAuto(g)
  run(g,.5)
  const near=enemy(g,-1.65)
  run(g,.8)
  assert.ok(near.hp<near.maxHp)
  assert.equal(far.hp,far.maxHp)
  assert.ok(g.hero.x<61)
})

test('有减速网横在脚下且远程技能未转好时继续接敌，不能在预警边缘反复停步',()=>{
  const g=arena()
  g.p.builds.sword.slots=[null,null,null,null,null,null]
  const e=enemy(g,4)
  g.hazards=[{kind:'web',x:62,y:60,radius:1.5,until:5}]
  startAuto(g)
  run(g,1.2)
  assert.ok(e.hp<e.maxHp)
  assert.equal(remaining(g,'dodge'),0)
})

test('清营后就地等下一批，附近来怪直接拦截，不在起点和营地之间来回跑',()=>{
  const g=arena()
  const camp={x:76,y:60,id:'test-camp',count:1}
  g.map.camps=[camp]
  startAuto(g)
  g.hero.x=75
  const killed=Object.assign(enemy(g,16),{camp:camp.id,index:0,hp:1})
  assert.equal(g.hit(killed,90,'basic'),1)
  run(g,2)
  assert.equal(g.hero.x,75)
  const add=enemy(g,18)
  run(g,.4)
  assert.ok(add.hp<add.maxHp)
  assert.equal(g.auto.anchor.x,60)
})

for(const school of ['sword','thunder'])test(school+' 聚灵谷普通预警不打断连续清怪，也不占用任何闪避',()=>{
  const g=createGame(newProfile(),rng(810))
  g.p.school=school
  const gate=location(g.map,'gu')
  Object.assign(g.hero,{x:gate.x,y:gate.y})
  assert.ok(startSecret(g,0)&&toggleAuto(g))
  let dodge=0,backtrack=0,dir
  for(let i=0;i<30*120;i++){
    step(g,1/30)
    if(g.hero.roll||g.hero.action==='Dodge')dodge++
    if(g.hero.moving&&dir!=null&&Math.cos(g.hero.dir-dir)<-.6)backtrack++
    dir=g.hero.moving?g.hero.dir:null
  }
  assert.equal(dodge,0)
  assert.ok(backtrack<8,backtrack)
  assert.ok(g.auto.active&&g.auto.kills>=100,g.auto.kills)
})

test('定身无法避险时先用已装护盾，冰冻时不能出招',()=>{
  const g=arena()
  g.hero.freezeUntil=.5
  g.hero.rootUntil=2
  g.hazards=[{x:60,y:60,radius:2,warning:true,until:1}]
  enemy(g,2)
  startAuto(g)
  run(g,.4)
  assert.equal(g.hero.shield,0)
  assert.equal(remaining(g,'s0'),0)
  run(g,.2)
  assert.ok(g.hero.shield>0)
  assert.equal(remaining(g,'s0'),0)
})

test('默认低于 45% 才喝药，可调阈值，间隔五秒且药耗只记一次',()=>{
  const g=arena()
  g.hero.hp=45
  startAuto(g)
  run(g,.1)
  assert.equal(g.p.potions,2)
  g.hero.hp=44
  run(g,.1)
  assert.ok(g.hero.hp>44)
  assert.equal(g.p.potions,1)
  assert.equal(g.auto.potions,1)
  g.hero.hp=55
  g.p.config.threshold=60
  run(g,4.8)
  assert.equal(g.p.potions,1)
  run(g,.25)
  assert.equal(g.p.potions,0)
  assert.equal(g.auto.potions,2)
})

test('野外无药低于四分之一血时回安全点停挂，秘境不撤离',()=>{
  for(const mode of ['field','secret']){
    const g=arena()
    g.mode=mode
    g.p.potions=0
    g.hero.hp=25
    startAuto(g)
    run(g,.1)
    assert.ok(g.auto.active)
    g.hero.hp=24
    run(g,.1)
    if(mode==='secret')assert.ok(g.auto.active&&!g.safe(g.hero))
    else{
      assert.ok(!g.auto.active&&g.safe(g.hero))
      assert.match(g.auto.reason,/药/)
    }
  }
})

test('看得见的隔水孤岛没有可走路线，跳过无效目标与隔墙目标',()=>{
  const g=arena('thunder')
  rect(g.map,62,64,1,128,WATER)
  rect(g.map,60,58,3,1)
  const island=enemy(g,3), hidden=enemy(g,0,-4), valid=enemy(g,-5)
  const dummy=enemy(g,0,1), back=enemy(g,1,0)
  dummy.dummy=true
  back.returning=true
  assert.ok(g.visible(g.hero,island)&&!g.path(g.hero,island))
  assert.ok(!g.visible(g.hero,hidden))
  startAuto(g)
  run(g,.34)
  assert.ok(valid.hp<valid.maxHp)
  for(const e of [island,hidden,dummy,back])assert.equal(e.hp,e.maxHp)
})

test('冰墙挡住已追击的野怪后立刻改追可见目标，秘境仍能绕墙巡视',()=>{
  for(const mode of ['field','secret']){
    const g=arena()
    g.mode=mode
    const distant=enemy(g,16)
    startAuto(g)
    run(g,.5)
    const before=g.hero.x
    assert.ok(before>61)
    g.hazards.push({kind:'wall',x:67,y:57,tx:67,ty:63,radius:.28,until:5,harmless:true})
    assert.ok(!g.visible(g.hero,distant)&&g.path(g.hero,distant))
    if(mode==='field')enemy(g,-9)
    run(g,.5)
    if(mode==='field')assert.ok(g.hero.x<before-1)
    else assert.ok(g.hero.x>before+1)
    assert.equal(remaining(g,'s0'),0)
  }
})

function riverBend(){
  const g=arena('sword',3)
  rect(g.map,70,64,1,18,WATER)
  rect(g.map,71,56,1,4)
  const wolf=enemy(g,20)
  assert.ok(g.visible(g.hero,wolf)&&!g.straight(g.hero,wolf)&&g.path(g.hero,wolf))
  startAuto(g)
  while(g.time<3&&g.visible(g.hero,wolf))run(g,1/30)
  assert.ok(!g.visible(g.hero,wolf))
  return {g,wolf}
}

test('绕水时短暂丢失视线，沿已知路线继续走，恢复视线后清怪',()=>{
  const {g,wolf}=riverBend()
  run(g,10)
  assert.equal(wolf.hp,0)
  assert.equal(g.auto.kills,1)
})

test('绕水时敌人悄然转向，只走到最后看见的位置，不跟随墙后目标',()=>{
  const {g,wolf}=riverBend()
  const seen={x:wolf.x,y:wolf.y}
  rect(g.map,80,65,20,1)
  wolf.y=70
  run(g,5.2)
  assert.ok(dist(g.hero,seen)<1)
  assert.ok(!g.visible(g.hero,wolf))
  assert.equal(wolf.hp,wolf.maxHp)
  assert.equal(g.hero.cooldowns.s0,undefined)
  run(g,8)
  assert.ok(dist(g.hero,g.auto.anchor)<.1)
})

test('绕水途中丢失视线后，优先改追新出现的可见目标',()=>{
  const {g,wolf}=riverBend()
  run(g,.5)
  const visible=enemy(g,0,-12)
  assert.ok(g.visible(g.hero,visible))
  run(g,1.8)
  assert.ok(visible.hp<visible.maxHp)
  assert.equal(wolf.hp,wolf.maxHp)
})

test('绕水途中丢失视线再卡住，重算后仍失败则暂时跳过原目标',()=>{
  const {g,wolf}=riverBend()
  const move=g.move,path=g.path
  let replanned=false
  g.move=(a,dx,dy)=>dx<=0&&move(a,dx,dy)
  g.path=(a,b,...args)=>{
    if(g.time>4.5&&g.time<5.5&&b.x===80&&b.y===60)replanned=true
    return path(a,b,...args)
  }
  run(g,6.3)
  assert.ok(replanned)
  g.move=move
  run(g,3)
  assert.ok(dist(g.hero,g.auto.anchor)<.1)
  assert.equal(wolf.hp,wolf.maxHp)
  run(g,16)
  assert.equal(wolf.hp,0)
})

test('安全区内不会空耗技能，走出边界后再打',()=>{
  const g=arena()
  g.map.settlements.push({x:60,y:60,r:3})
  const e=enemy(g,6)
  startAuto(g)
  run(g,.5)
  assert.equal(remaining(g,'s0'),0)
  run(g,.8)
  assert.ok(e.hp<e.maxHp)
})

test('按沿路距离找最近怪，不能沿小路绕到挂机圈外',()=>{
  const g=arena()
  g.p.config.radius=15
  rect(g.map,62,60,1,40,WATER)
  enemy(g,4)
  const near=enemy(g,-10)
  startAuto(g)
  run(g,1.2)
  assert.ok(near.hp<near.maxHp)
})

test('三秒未接近重算，再次受阻后暂时跳过，稍后能重试',()=>{
  const g=arena()
  const left=enemy(g,-12), right=enemy(g,14)
  const move=g.move,path=g.path
  let replanned=false
  g.path=(a,b,...args)=>{
    if(g.time>=3&&g.time<4&&b.x===left.x)replanned=true
    return path(a,b,...args)
  }
  g.move=(a,dx,dy)=>dx>=0&&move(a,dx,dy)
  startAuto(g)
  run(g,5.9)
  assert.equal(g.hero.x,60)
  assert.ok(replanned)
  run(g,1)
  assert.ok(g.hero.x>60)
  right.hp=0
  g.move=move
  run(g,20)
  assert.ok(left.hp<left.maxHp)
})

test('回程临时断路可恢复，六秒仍断路就停挂，不会每帧重算',()=>{
  for(const reopen of [false,true]){
    const g=arena(),target=enemy(g,14)
    startAuto(g)
    run(g,1.5)
    target.hp=0
    rect(g.map,62,64,1,128)
    g.map.connected=flood(g.map,g.hero)
    const path=g.path
    let searches=0
    g.path=(...args)=>{searches++;return path(...args)}
    run(g,2)
    assert.ok(g.auto.active)
    if(reopen){
      rect(g.map,62,64,1,128,0)
      g.map.connected=flood(g.map,g.hero)
    }
    run(g,5)
    assert.ok(searches<=4)
    if(reopen)assert.ok(g.auto.active&&dist(g.hero,g.auto.anchor)<.1)
    else{
      assert.ok(!g.auto.active)
      assert.match(g.auto.reason,/返|路/)
    }
  }
})

test('以开启点为中心追击，目标越界后返回原处等刷新',()=>{
  for(const radius of [15,30,50]){
    const g=arena()
    g.p.config.radius=radius
    const e=enemy(g,radius-.1)
    startAuto(g)
    run(g,1)
    assert.ok(g.hero.x>63)
    e.x=60+radius+.1
    run(g,2)
    assert.ok(dist(g.hero,{x:60,y:60})<.1)
    assert.equal(e.hp,e.maxHp)
    assert.ok(g.auto.active)
    enemy(g,-3)
    run(g,.8)
    assert.equal(hits(g,'s0').length,1)
  }
})

test('默认避开野外首领领地，可主动挑战，不回避秘境守关兽',()=>{
  for(const mode of ['field','secret']){
    const g=arena()
    g.mode=mode
    const boss=enemy(g,14,0,'horn')
    const companion=mode==='field'&&enemy(g,13)
    startAuto(g)
    run(g,3)
    if(mode==='field'){
      assert.ok(g.hero.x<=62)
      assert.equal(boss.hp,boss.maxHp)
      assert.equal(companion.hp,companion.maxHp)
      g.p.config.avoidBoss=false
      run(g,6)
      assert.equal(companion.hp,0)
    }
    assert.ok(boss.hp<boss.maxHp)
  }
})

test('野外突然进入首领警戒区时安全停挂，不能留在原地挨打',()=>{
  const g=arena()
  startAuto(g)
  run(g,.5)
  enemy(g,6,0,'horn')
  run(g,.2)
  assert.ok(!g.auto.active)
  assert.ok(g.safe(g.hero))
  assert.match(g.auto.reason,/首领/)
})

test('解除首领避让后立即重新选路，无需等待原目标冷却',()=>{
  const g=arena()
  enemy(g,14,0,'horn')
  startAuto(g)
  run(g,.4)
  assert.equal(g.hero.x,60)
  g.p.config.avoidBoss=false
  run(g,.4)
  assert.ok(g.hero.x>61)
})

test('问心台、教学、奇遇、待收回暂存和死亡期间不能开启',()=>{
  const g=arena()
  for(const state of [{mode:'trial'},{lesson:{}},{event:{}},{hero:{hp:0}},{p:{...g.p,overflow:[{}]}}]){
    assert.equal(startAuto({...g,...state}),false)
  }
})

test('挂机统计随真实击杀入账，手动接管后结算不变，重开从零记',()=>{
  const g=arena()
  enemy(g,2).hp=1
  assert.ok(toggleAuto(g))
  run(g,.5)
  assert.equal(g.auto.kills,1)
  assert.ok(g.auto.xp>0)
  assert.equal(g.auto.xp,g.p.xp)
  assert.ok(manual(g,'walk',{x:59,y:60}))
  assert.ok(!g.auto.active)
  assert.match(g.auto.reason,/接管/)
  assert.ok(Math.abs(g.auto.duration-.5)<.001)
  run(g,2)
  stopAuto(g,'重复停止')
  assert.equal(g.auto.kills,1)
  assert.match(g.auto.reason,/接管/)
  assert.ok(toggleAuto(g))
  assert.equal(g.auto.kills,0)
  assert.equal(g.auto.xp,0)
  assert.deepEqual(g.auto.grades,[0,0,0,0,0,0])
  assert.equal(g.auto.stopAfterRound,false)
})

test('秘境战败按仿真时钟滑动五分钟，连续两次停挂，野外首次即停',()=>{
  const g=arena()
  startAuto(g)
  assert.equal(autoDeath(g),false)
  assert.ok(!g.auto.active)
  g.mode='secret'
  startAuto(g)
  assert.equal(autoDeath(g),true)
  g.time=301
  assert.equal(autoDeath(g),true)
  g.time=599
  assert.equal(autoDeath(g),false)
  assert.ok(!g.auto.active)
  assert.match(g.auto.reason,/降低|调低/)
})

for(const school of ['sword','thunder'])test(school+' 聚灵谷真实战斗连续换波且自动入账',()=>{
  const g=createGame(newProfile(),rng(92))
  g.p.school=school
  const {x,y}=location(g.map,'gu')
  Object.assign(g.hero,{x,y})
  assert.ok(startSecret(g,0))
  assert.ok(toggleAuto(g))
  step(g,60)
  assert.ok(g.auto.active)
  assert.ok(g.secret.wave>=2||g.secret.round>=2)
  assert.ok(g.auto.kills>=10&&g.auto.xp>0)
})

test('返程中途有新怪时只追圈内可达目标，不用先走回起点',()=>{
  const g=arena()
  g.p.config.radius=15
  startAuto(g)
  g.hero.x+=13
  const outside=enemy(g,16,-4) // 避开剑气穿透线，验证圈外不会被主动追击。
  run(g,.3)
  assert.equal(g.auto.route.target,g.auto.anchor)
  const inside=enemy(g,14)
  run(g,.6)
  assert.ok(inside.hp<inside.maxHp)
  assert.equal(outside.hp,outside.maxHp)
  assert.equal(g.auto.anchor.x,60)
})
