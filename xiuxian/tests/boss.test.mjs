import test from 'node:test'
import assert from 'node:assert/strict'
import {point,distance,angle,move} from '../src/nav.mjs'
import {terrain} from '../src/terrain.mjs'
import {stepBoss} from '../src/boss.mjs'
import {rollSword,settle,collect,equip,restart} from '../src/gear.mjs'
import {stepMarks,recall,mark} from '../src/marks.mjs'
import {stepCombat} from '../src/combat.mjs'

function pool(){
  const w={mesh:terrain('pool'),hero:{pos:point(50,46),hp:100},round:1,handlerDead:false,
    equipment:{sword:null,tassel:'thunder'},inventory:[],pendingSword:null,marks:[],
    chapter:{thunder:true,wind:true,qi:true},defeated:[],waves:[]}
  retry(w)
  return w
}
function retry(w){
  w.enemies=[{kind:'boss',id:'boss',pos:point(68,46),hp:430,maxHp:430}]
  w.waves=[]
}
function tick(w,n=1){
  const events=[]
  while(n--)events.push(...stepBoss(w,1000/60))
  return events
}

test('reinforcements once per attempt, handler death persists until a new round',()=>{
  const w=pool()
  for(const dead of [false,false,true,true]){
    w.handlerDead=dead
    retry(w)
    const b=w.enemies[0]
    b.hp=216
    tick(w)
    assert.equal(w.enemies.length,1)
    b.hp=215
    tick(w,10)
    const wolves=w.enemies.filter(e=>e.kind==='wolf'&&e.summon)
    assert.equal(wolves.length,dead?0:2)
    for(const wolf of wolves)assert.ok(w.mesh.ok(wolf.pos[0],wolf.pos[2]))
    w.enemies=[b]
    tick(w,20)
    assert.equal(w.enemies.length,1)
  }
  w.defeated.push('hunter')
  settle(w)
  restart(w)
  retry(w)
  w.enemies[0].hp=210
  tick(w)
  assert.equal(w.enemies.length,3)
  assert.deepEqual(w.defeated,[])
})

test('chargeAndWave — both pillars stun for two seconds, boundary does not',()=>{
  for(const [x,z] of [[39,31],[67,79],[94,50]]){
    const w=pool(),b=w.enemies[0]
    b.pos=point(x===39?x+15:x-15,z)
    w.hero.pos=point(x===39?x+6:x-6,z)
    for(let i=0;i<150&&b.action!=='Stunned'&&b.action!=='Recover';i++)tick(w)
    assert.ok(w.mesh.ok(b.pos[0],b.pos[2]))
    assert.equal(b.action,x===94?'Recover':'Stunned')
    if(x!==94){
      tick(w,119)
      assert.equal(b.action,'Stunned')
      tick(w,2)
      assert.notEqual(b.action,'Stunned')
    }
  }
})

test('chargeAndWave — two expanding waves hit once each in water and spare stone',()=>{
  for(const x of [34,36]){
    const w=pool(),b=w.enemies[0]
    w.handlerDead=true
    b.hp=215
    for(let i=0;i<300&&b.action!=='Roar';i++)tick(w)
    assert.equal(b.action,'Roar')
    w.hero.pos=point(x,46)
    const events=tick(w,200)
    assert.equal(events.filter(e=>e.kind==='wave').length,2)
    assert.equal(events.filter(e=>e.kind==='hurt').length,x<35?0:2)
  }
})

test('distant hero is safe, charge locks aim and a dodge can evade it once',()=>{
  const w=pool(),b=w.enemies[0]
  w.hero.pos=point(22,47)
  assert.deepEqual(tick(w,240),[])
  w.hero.pos=point(50,46)
  tick(w)
  const dir=b.dir
  w.hero.pos=point(50,50)
  Object.assign(w.hero,{action:'Dodge',animMs:125})
  assert.equal(tick(w,110).filter(e=>e.kind==='evade').length,1)
  assert.equal(b.dir,dir)
  assert.equal(w.hero.hp,100)
})

test('swordRoll and once-only collection including forgotten loot',()=>{
  for(const [round,n,pierce,echo] of [[1,0,true,false],[1,.6,false,true],[1,.99,false,true],[2,.9,true,true],[2,.99,true,true]]){
    const sword=rollSword(round,()=>n)
    assert.equal(sword.pierce,pierce)
    assert.equal(sword.echo,echo)
  }
  const w=pool()
  assert.equal(restart(w),false)
  const first=settle(w,()=>0)
  assert.equal(settle(w),null)
  assert.equal(collect(w),first)
  assert.equal(collect(w),null)
  assert.equal(settle(w),null)
  assert.equal(restart(w),true)
  const second=settle(w,()=>.99)
  assert.notEqual(first.id,second.id)
  restart(w)
  assert.deepEqual(w.inventory,[first,second])
  assert.equal(w.pendingSword,null)
  assert.equal(w.round,3)
})

test('equipped weapons affect actual recall and next sword hit after evade',()=>{
  const w=pool(),b=w.enemies[0]
  w.inventory=[rollSword(1,()=>0),rollSword(2,()=>.6)]
  const other={id:'dummy',kind:'dummy',hp:100,pos:point(55,46)}
  w.enemies.push(other)
  mark(w,b.pos)
  assert.equal(equip(w,w.inventory[0].id,'thunder'),true)
  recall(w)
  assert.equal(b.hp,410)
  assert.equal(other.hp,74)
  mark(w,b.pos)
  assert.equal(equip(w,'missing','wind'),false)
  assert.equal(equip(w,w.inventory[1].id,'wind'),true)
  assert.equal(w.marks.length,0)
  stepMarks(w,[{kind:'evade',position:w.hero.pos}],16)
  for(let i=0;i<50;i++)stepMarks(w,stepCombat(w,{attack:true,attackTarget:other},1000/60),1000/60)
  assert.equal(other.hp,48)
  assert.equal(w.marks.length,2)
  assert.equal(equip(w,null,'wind'),true)
  assert.equal(w.equipment.sword,null)
})

test('ordinary melee can finish the encounter after eliminating the handler',()=>{
  const w=pool(),h=w.hero,b=w.enemies[0]
  w.handlerDead=true
  let potions=2
  const dt=1000/60
  for(let i=0;i<3600&&h.hp>0&&b.hp>0;i++){
    if(h.hp<=55&&potions>0){h.hp+=45;potions--}
    const d=distance(h.pos,b.pos),dir=angle(h.pos,b.pos)
    if(!h.action&&d>2.5)move(h,dir,3.46*dt/1000,w.mesh)
    const dodge=b.action==='Windup'&&b.animMs>=925&&d<2
    stepCombat(w,{attack:d<=2.5,attackTarget:b,dodge,dodgeDir:dir},dt)
    stepBoss(w,dt)
  }
  assert.ok(h.hp>0)
  assert.equal(b.hp,0)
})
