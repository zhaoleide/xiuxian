import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,manual,startSecret,step} from '../game.mjs'
import {location,rng} from '../world.mjs'
import {makeEnemy} from '../bestiary.mjs'
import {bodyPose} from '../choreography.mjs'
import {reaction} from '../blade-path.mjs'
import {remaining} from '../spells.mjs'
import {makeBuilds} from '../skills.mjs'

function target(){
  const g=createGame(undefined,rng(137))
  const gate=location(g.map,'gu')
  Object.assign(g.hero,{x:gate.x,y:gate.y})
  assert.ok(startSecret(g,0))
  const h=g.hero
  Object.assign(h,{x:22,y:24,dir:0})
  const e=makeEnemy('wolf',41,{x:23.5,y:24})
  e.hp=e.maxHp=500
  e.stunUntil=8
  e.aggro=true
  g.enemies=[e]
  return {g,e,h}
}

test('开局暴击率一成，内观与真实扣血相符，心法还能叠加',()=>{
  const {g,e}=target()
  g.rng=()=>.099
  assert.equal(g.hit(e,20,'s0'),33)
  assert.ok(Math.abs(g.stats.crit-.10)<1e-8)
  assert.equal(g.effects.at(-1).crit,true)
  assert.equal(g.effects.at(-1).amount,33)
  g.rng=()=>.101
  assert.equal(g.hit(e,20,'s0'),20)
  assert.equal(g.effects.at(-1).crit,false)
  g.p.chapter.qi=true
  g.p.cultivation.art=1
  g.refresh()
  assert.equal(g.hit(e,20,'t0'),33)
  assert.equal(e.hp,414)
})

test('最后一击显示减伤后的威力，实扣、击杀和掉落不因溢出伤害重复计算',()=>{
  const {g,e,h}=target()
  h.riposteUntil=1
  e.hp=1
  e.windup={kind:'shell'}
  assert.equal(g.hit(e,20,'s0'),1)
  assert.equal(e.hp,0)
  assert.equal(g.hit(e,20,'s0'),0)
  const hits=g.effects.filter(f=>f.kind==='hit')
  assert.equal(hits.length,1)
  assert.ok(hits[0].crit)
  assert.equal(hits[0].amount,10) // 20 × 1.65 × 0.3, rounded.
  assert.equal(g.effects.filter(f=>f.kind==='death').length,1)
})

test('暴击触剑有短暂停顿，战斗时钟、连段和冷却仍然前进，挥空不顿',()=>{
  function swing(miss){
    const {g,h,e}=target()
    if(miss)e.x+=5
    h.riposteUntil=2
    assert.ok(manual(g,'basic',e))
    step(g,.2)
    const tip=()=>bodyPose(h,g.time).bones.Tip.o
    const first=tip()
    step(g,.045)
    const moved=Math.hypot(...tip().map((x,i)=>x-first[i]))
    assert.ok(Math.abs(remaining(g,'basic')-.155)<1e-6)
    step(g,.16)
    assert.ok(manual(g,'basic',e))
    assert.equal(h.step,miss?1:2)
    return moved
  }
  assert.ok(swing(false)<.04)
  assert.ok(swing(true)>.35)
})

test('暴击后仰更有力，不因施法者转身跑开而反向，判定坐标不变',()=>{
  const {g,e,h}=target()
  const {x,y}=e
  g.rng=()=>.9
  g.hit(e,20,'basic')
  const light=reaction(e,h,.058)
  h.riposteUntil=1
  g.hit(e,20,'s0')
  h.x=e.x+3
  const strong=reaction(e,h,.058)
  assert.ok(strong.x>light.x*2&&strong.x<.6)
  assert.equal(reaction(e,h,.38),null)
  assert.deepEqual({x:e.x,y:e.y},{x,y})
})

test('归剑、穿身斩和跳电各按碰撞段方向受力',()=>{
  const recall=target()
  recall.h.marks=[{x:26,y:24,until:1}]
  assert.ok(manual(recall.g,'s1',recall.e))
  step(recall.g,.25)
  assert.ok(Math.cos(recall.e.impact.dir)<-.99)
  const dash=target()
  dash.g.p.level=25
  dash.g.p.builds=makeBuilds(25)
  dash.g.p.builds.sword.slots[4]='s10'
  assert.ok(manual(dash.g,'s10',dash.e))
  step(dash.g,.25)
  assert.ok(dash.h.x>dash.e.x&&Math.cos(dash.e.impact.dir)>.99)
  const bolt=target()
  bolt.g.p.school='thunder'
  const second={...bolt.e,id:42,y:26}
  bolt.g.enemies.push(second)
  assert.ok(manual(bolt.g,'t0',bolt.e))
  step(bolt.g,.25)
  assert.ok(Math.sin(second.impact.dir)>.99)
})

test('群攻同帧只播放一次命中声，暴击不被先击中的普通目标吞掉',()=>{
  for(const rolls of [[.9,0,.9],[0,.9,0]]){
    const {g,e}=target()
    for(const i of [1,2])g.enemies.push({...e,id:41+i,x:e.x+i})
    const sounds=[]
    g.sound=k=>sounds.push(k)
    g.rng=()=>rolls.shift()??.9
    assert.ok(manual(g,'s0',e))
    sounds.length=0
    step(g,.29)
    const hits=g.effects.filter(f=>f.kind==='hit')
    assert.equal(hits.length,3)
    assert.ok(hits.some(f=>f.crit)&&hits.some(f=>!f.crit))
    assert.deepEqual(sounds,['critical'])
  }
})

test('剑气、落雷和三段收招各有命中声，招式打空没有命中声',()=>{
  function strike(id,miss=false,last=false){
    const {g,e,h}=target()
    const sounds=[]
    g.rng=()=>.8
    g.sound=k=>sounds.push(k)
    if(id==='t0')g.p.school='thunder'
    if(last)Object.assign(h,{comboUntil:1,step:2})
    assert.ok(manual(g,id,miss?{x:15,y:h.y}:e))
    sounds.length=0
    step(g,.32)
    return sounds
  }
  assert.deepEqual(strike('s0',true),[])
  const hitKinds=[strike('basic'),strike('basic',false,true),strike('s0'),strike('t0')]
  for(const hits of hitKinds)assert.equal(hits.length,1)
  assert.equal(new Set(hitKinds.flat()).size,4)
})
