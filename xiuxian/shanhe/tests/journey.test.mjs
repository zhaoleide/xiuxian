import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,manual,interact,startSecret,startTrial,travel,travelHome,changeSchool,
  teleport,toSave,objective,nearestInteraction,toggleAuto} from '../game.mjs'
import {newProfile,parseProfile,encodeProfile,inventoryLimit} from '../profile.mjs'
import {location,regions,rng,safe} from '../world.mjs'
import {dist} from '../path.mjs'
import {loadCamps,spawn} from '../encounters.mjs'

const setup=()=>createGame(newProfile(),rng(73))
const run=(g,t)=>{for(let i=0;i<Math.round(t*30);i++)step(g,1/30)}
function at(g,id){
  const p=location(g.map,id)
  assert.ok(p,id)
  Object.assign(g.hero,{x:p.x,y:p.y})
  g.walk=g.target=null
}
function kill(g,e){
  assert.ok(g.hit(e,99999,'basic')>0,e.kind)
}
test('四个边境原路往返，首次到达驿站后才可传送。存档只恢复安全点',()=>{
  const g=setup()
  assert.ok(!teleport(g,'city'))
  assert.ok(!travel(g,'east'))
  const exits=g.map.pois.filter(p=>p.type==='exit')
  assert.equal(exits.length,4)
  for(const p of exits){
    at(g,p.id)
    assert.ok(travel(g,p.id))
    assert.equal(g.map.id,p.to)
    assert.equal(nearestInteraction(g).id,p.returnId)
    at(g,g.map.start);run(g,.6)
    assert.equal(g.p.lastSafe,g.map.start)
    const copy=createGame(parseProfile(encodeProfile(toSave(g))))
    assert.ok(dist(copy.hero,location(g.map,g.map.start))<2)
    assert.ok(!copy.auto?.active)
    at(g,p.returnId)
    assert.ok(travel(g,p.returnId))
    assert.equal(g.map.id,'he')
  }
  assert.ok(teleport(g,'post-xue'))
  assert.equal(g.map.id,'xue')
  assert.ok(teleport(g,'village'))
})
for(const school of ['sword','thunder'])test(school+' 从陆铁匠接任务到旧剑坊教学，招式还原并开启沉剑潭',()=>{
  const g=setup()
  if(school==='thunder')assert.ok(changeSchool(g,school))
  at(g,'smith')
  assert.ok(interact(g,'smith','accept'))
  assert.ok(g.p.chapter.accepted)
  at(g,'ling')
  const {slots}=g.p.builds[school]
  ;[slots[1],slots[3]]=[slots[3],slots[1]]
  const before=slots.slice()
  assert.ok(interact(g,'ling','learn'))
  assert.ok(g.lesson)
  assert.ok(!toggleAuto(g))
  assert.ok(!changeSchool(g,school==='sword'?'thunder':'sword'))
  const dummy=g.enemies.find(e=>e.dummy)
  assert.ok(dummy)
  if(school==='sword'){
    for(let i=0;i<3;i++){
      assert.ok(manual(g,'basic',dummy))
      run(g,.47)
    }
    assert.ok(g.hero.marks.length)
  }else{
    assert.ok(manual(g,'t0',dummy))
    run(g,.8)
    assert.ok(dummy.shock)
  }
  assert.ok(manual(g,school==='sword'?'s1':'t2',dummy))
  run(g,.8)
  assert.ok(g.p.chapter.qi&&g.p.chapter.rescued&&g.p.chapter.thunder)
  assert.deepEqual(g.p.builds[school].slots,before)
  assert.ok(!g.lesson)
  assert.equal(objective(g).id,'boss-he')
})
test('哨台援兵、计时再现、古剑补领与周目各自独立',()=>{
  const g=setup()
  Object.assign(g.p.chapter,{accepted:true,rescued:true,qi:true,thunder:true})
  at(g,'sentry');loadCamps(g)
  kill(g,g.enemies.find(e=>e.kind==='handler'))
  run(g,.1)
  assert.ok(g.p.handlerDead)
  at(g,'boss-he');loadCamps(g)
  kill(g,g.enemies.find(e=>e.boss))
  run(g,.2)
  assert.ok(g.p.cleared&&g.p.pendingSword)
  assert.equal(g.p.round,1)
  assert.ok(g.p.timers['he-0']>599)
  g.p.timers['he-0']=.1
  run(g,1)
  kill(g,g.enemies.find(e=>e.boss))
  run(g,.2)
  assert.equal(g.p.round,1)
  assert.equal(g.p.pendingSword.id,'sword-1')
  at(g,'smith');run(g,6)
  assert.ok(interact(g,'smith','report'))
  assert.ok(g.p.chapter.returned&&g.p.cleared)
  assert.equal(g.p.inventory.filter(s=>s.id==='sword-1').length,1)
  assert.ok(!g.p.pendingSword)
  assert.ok(interact(g,'smith','restart'))
  assert.ok(!g.p.handlerDead&&!g.p.cleared&&!g.p.timers['he-0'])
  assert.equal(g.p.round,2)
  assert.ok(!interact(g,'smith','restart'))
  assert.equal(g.p.round,2)
  assert.ok(!startTrial(g))
  at(g,'trial')
  assert.ok(startTrial(g))
  assert.ok(!toggleAuto(g))
})
test('秘境主动开挂，手动接管，连续战败安全停止，离场不再挂机',()=>{
  const g=setup()
  assert.ok(!startSecret(g,0))
  at(g,'gu')
  assert.ok(startSecret(g,0))
  assert.equal(g.mode,'secret')
  assert.ok(!g.auto?.active)
  assert.ok(toggleAuto(g))
  assert.ok(manual(g,'walk',{x:24,y:23}))
  assert.ok(!g.auto.active)
  assert.ok(toggleAuto(g))
  for(let i=0;i<2;i++){
    g.hero.hp=0;step(g,.04)
    if(i===0){assert.ok(g.auto.active);run(g,4)}
  }
  assert.ok(!g.auto.active)
  assert.ok(travelHome(g))
  assert.equal(g.mode,'field')
  assert.equal(g.map.id,'he')
  assert.ok(!g.auto.active)
})
test('秘境战败自动重试沿用本轮难度，停挂后手动重开采用新档位',()=>{
  const g=setup()
  at(g,'gu')
  assert.ok(startSecret(g,2)&&toggleAuto(g))
  g.p.config.difficulty=1
  g.hero.hp=0
  run(g,3.2)
  assert.ok(g.auto.active)
  assert.equal(g.secret.difficulty,2)
  assert.ok(g.enemies.length&&g.enemies.every(e=>e.level===14))
  g.hero.hp=0
  step(g,1/30)
  assert.ok(!g.auto.active&&g.secret.failed)
  g.p.config.difficulty=0
  assert.ok(toggleAuto(g))
  assert.equal(g.secret.difficulty,0)
  assert.equal(g.secret.wave,1)
  assert.ok(g.enemies.length&&g.enemies.every(e=>e.level===2))
  assert.equal(g.secret.total,10)
  assert.equal(g.secret.bonus,1)
})
test('行囊已满时先记完同一剑气的全部击杀和掉落，再停挂且不再自动喝药',()=>{
  const g=createGame(newProfile(),()=>0)
  at(g,'event-he')
  g.p.inventory=Array.from({length:inventoryLimit},(_,i)=>({id:'old-'+i,pierce:true,echo:false}))
  for(const dx of [2,4,6]){
    spawn(g,'wolf',{x:g.hero.x+dx,y:g.hero.y},1,{hp:1,stunUntil:1})
  }
  assert.ok(toggleAuto(g))
  step(g,1/30)
  assert.ok(g.hero.cooldowns.s0>0)
  // 击杀时才获得伤药，若本帧继续挂机就会立即喝掉一瓶。
  g.p.potions=0
  g.hero.hp=30
  run(g,.3)
  assert.ok(!g.auto.active)
  assert.match(g.auto.reason,/行囊/)
  assert.equal(g.auto.potions,0)
  assert.equal(g.p.potions,3)
  assert.deepEqual([g.p.xp,g.p.cultivation.essence,g.p.overflow.length],[18,3,3])
  assert.deepEqual([g.auto.kills,g.auto.xp,g.auto.essence,g.auto.items,g.auto.grades[0]],[3,18,3,3,3])
  assert.deepEqual(parseProfile(encodeProfile(toSave(g))).overflow,g.p.overflow)
  assert.ok(!toggleAuto(g))
})
test('野外战败归最近安全点，失效事件不发奖励',()=>{
  const g=setup()
  at(g,'event-he')
  interact(g,'event-he','begin')
  assert.ok(g.event)
  g.hero.hp=0;run(g,.2)
  assert.ok(safe(g.map,g.hero)&&g.hero.hp>0)
  assert.ok(!g.event&&!g.p.relics.length)
})
for(const [i,r] of regions.entries())test(r.event+' 奖励仅发一次，有冷却，自动寻敌不能代接',()=>{
  const g=setup()
  if(i){
    const exit=g.map.pois.find(p=>p.to===r.id)
    at(g,exit.id)
    assert.ok(travel(g,exit.id))
  }
  const id='event-'+r.id
  at(g,id)
  assert.ok(!g.event)
  assert.ok(interact(g,id,'begin'))
  for(let j=0;j<14&&g.event;j++){
    const e=g.event
    if(e.point){
      Object.assign(g.hero,{x:e.point.x,y:e.point.y})
      assert.ok(interact(g,'objective','act'))
    }
    for(const monster of g.enemies.filter(m=>m.event&&m.hp>0))kill(g,monster)
    run(g,.4)
  }
  assert.ok(!g.event)
  const relic=['grain','blueprint','antidote','cold','thunder'][i]
  assert.ok(g.p.relics.includes(relic))
  assert.deepEqual([g.p.level,g.p.xp,g.p.cultivation.essence,g.p.inventory.length],[1,0,0,0])
  assert.deepEqual([g.p.materials,g.p.potions],[6,3])
  assert.ok(g.p.timers[id]>599)
  at(g,id)
  assert.ok(!interact(g,id,'begin'))
  assert.equal(g.p.relics.filter(r=>r===relic).length,1)
  assert.ok(parseProfile(encodeProfile(g.p)).relics.includes(relic))
})

test('粮车重做中途离开没有战利品，扶起车轮后只补药和锻材',()=>{
  const g=setup(),p=g.p
  p.relics.push('grain')
  p.potions=0
  for(let attempt=0;attempt<2;attempt++){
    at(g,'event-he')
    assert.ok(interact(g,'event-he','begin'))
    for(let wave=0;wave<2;wave++){
      const group=g.enemies.filter(e=>e.event&&e.hp>0)
      assert.ok(group.length)
      for(const e of group)kill(g,e)
      step(g,1/30)
    }
    assert.ok(g.event.point)
    if(!attempt){
      at(g,'village')
      step(g,1/30)
      assert.ok(!g.event)
    }
    assert.deepEqual([p.level,p.xp,p.cultivation.essence,p.inventory.length,p.potions,p.materials],[1,0,0,0,0,0])
    assert.ok(!p.timers['event-he'])
  }
  const {x,y}=g.event.point
  Object.assign(g.hero,{x,y})
  assert.ok(interact(g,'objective','act'))
  assert.deepEqual(p.relics,['grain'])
  assert.deepEqual([p.level,p.xp,p.cultivation.essence,p.inventory.length,p.potions,p.materials],[1,0,0,0,3,3])
  assert.equal(p.timers['event-he'],600)
})

test('新档在铁匠身前按 F 可直接交谈，练武桩有实体',()=>{
  const g=setup()
  assert.equal(nearestInteraction(g)?.id,'smith')
  assert.ok(g.npcs.some(n=>n.rig==='post'&&n.id==='practice'))
})
test('锻材与灵气达到存档上限时，继续获得材料不会让角色无法保存',()=>{
  const g=setup()
  g.p.materials=g.p.cultivation.essence=Number.MAX_SAFE_INTEGER
  g.p.config.salvage=true
  assert.equal(g.give({id:'shanhe-22',tier:1,echo:true,pierce:false,roll:1,affix:2}),'salvaged')
  at(g,'sentry');loadCamps(g)
  for(const e of g.enemies.filter(e=>e.story==='handler'))kill(g,e)
  assert.equal(parseProfile(encodeProfile(toSave(g))).materials,Number.MAX_SAFE_INTEGER)
})

test('安全区原地挂机不会擅自出村，明确选择前往怪区后在村外重新定点',async()=>{
  const {seekCamp}=await import('../game.mjs')
  const g=setup()
  const start={x:g.hero.x,y:g.hero.y}
  assert.ok(toggleAuto(g))
  run(g,5)
  assert.ok(dist(start,g.hero)<1)
  assert.ok(seekCamp(g))
  assert.ok(!g.auto.active&&g.walk.hunt)
  run(g,32)
  assert.ok(g.auto.active&&g.auto.kills>0)
  assert.ok(dist(g.auto.anchor,start)>30)
  assert.ok(!seekCamp(g),'野外挂机不允许自动换点')
})
test('手动取消前往怪区不会在随后偷偷恢复挂机，新档能直接走到聚灵谷',async()=>{
  const {seekCamp}=await import('../game.mjs')
  const g=setup()
  toggleAuto(g)
  assert.ok(seekCamp(g))
  run(g,.5)
  toggleAuto(g)
  assert.equal(g.walk,null)
  assert.equal(g.auto.active,false)
  const destination=location(g.map,'gu')
  assert.ok(manual(g,'walk',destination))
  run(g,55)
  assert.ok(dist(g.hero,destination)<1)
  assert.equal(g.auto.active,false)
  assert.equal(nearestInteraction(g).id,'gu')
})

test('每处聚落都能找到补给以及可试招、采药或搜集物品的位置',()=>{
  for(const r of regions){
    const p=newProfile()
    p.lastSafe=r.start
    const g=createGame(p,rng(4))
    for(const s of g.map.settlements){
      const nearby=g.map.pois.filter(q=>dist(q,s)<=s.r+3||s.id==='city'&&g.safe(q)&&dist(q,s)<61)
      assert.ok(nearby.some(q=>['station','supply'].includes(q.type)))
      const q=nearby.find(q=>['practice','chest','herb','campfire'].includes(q.type))
      assert.ok(q,s.id)
      at(g,q.id)
      assert.ok(interact(g,q.id),q.id)
      if(q.type==='practice')assert.ok(interact(g,q.id))
      else assert.ok(!interact(g,q.id))
    }
  }
})

test('禾丰村救援后粮车回村，采走的药草会在两分钟后重新出现',async()=>{
  const {visibleProp}=await import('../world.mjs')
  const g=setup()
  const props=origin=>g.map.props.some(p=>p.origin===origin&&visibleProp(p,g.p))
  assert.ok(props('event-he')&&!props('returned')&&props('farm-herbs'))
  at(g,'farm-herbs')
  interact(g,'farm-herbs')
  assert.ok(!props('farm-herbs'))
  g.p.relics.push('grain')
  g.p.timers['event-he']=600
  assert.ok(!props('event-he')&&props('returned'))
  run(g,121)
  assert.ok(props('farm-herbs'))
})
