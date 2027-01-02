import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,manual,startSecret,step} from '../game.mjs'
import {location,rng} from '../world.mjs'
import {makeEnemy} from '../bestiary.mjs'
import {makeBuilds,setSlot,skill} from '../skills.mjs'
import {clearSpells,cast,tickSpells} from '../spells.mjs'
import {enemyHit} from '../monsters.mjs'
import {beginWaves,advanceSecret} from '../secrets.mjs'
import {newProfile,encodeProfile,parseProfile,awardSword,destroyBelow,swordScore} from '../profile.mjs'
import {grant} from '../rewards.mjs'
import {reaction,impactKinematics} from '../blade-path.mjs'

function arena(school='sword',level=30){
  const g=createGame(undefined,rng(211))
  const gate=location(g.map,'gu')
  Object.assign(g.hero,{x:gate.x,y:gate.y})
  assert.ok(startSecret(g,0))
  g.p.level=level
  g.p.school=school
  g.p.builds=makeBuilds(level)
  g.refresh()
  Object.assign(g.hero,{x:22,y:24,dir:0,cooldowns:{},hp:500,maxHp:500})
  g.enemies=[]
  g.effects=[]
  return g
}

function addTarget(g,x,y=24,hp=2000){
  const e=makeEnemy('wolf','t-'+g.enemies.length,{x,y},10)
  e.hp=e.maxHp=hp
  e.stunUntil=10
  e.aggro=true
  g.enemies.push(e)
  return e
}

test('多段招式 s2、s5、s10、s11、t5、t7、t10、t11 真实多段结算',()=>{
  const expected=[
    ['sword','s2',2,2],
    ['sword','s5',2,2],
    ['sword','s10',2,2],
    ['sword','s11',4,3],
    ['thunder','t5',2,3],
    ['thunder','t7',2,3],
    ['thunder','t10',2,3],
    ['thunder','t11',3,3]
  ]
  for(const [school,id,wantHits,distX] of expected){
    const g=arena(school)
    setSlot(g,0,id)
    const e=addTarget(g,22+distX,24,4000)
    g.rng=()=>.95
    assert.ok(cast(g,id,e),id+' cast failed')
    for(let i=0;i<60;i++){
      g.time+=1/30
      tickSpells(g,1/30)
    }
    const hits=g.effects.filter(f=>f.kind==='hit'&&f.source===id)
    assert.equal(hits.length,wantHits,id+' expected '+wantHits+' hits, got '+hits.length)
  }
})

test('延迟白条 trailHp、不改写坐标的受击浮空动力学与连斩清零',()=>{
  const g=arena('sword')
  const e=addTarget(g,24,24,500)
  const ox=e.x,oy=e.y
  g.rng=()=>.01
  g.hit(e,30,'s11')
  assert.equal(e.x,ox)
  assert.equal(e.y,oy)
  assert.ok(e.trailHp>e.hp&&e.trailAt===g.time)
  assert.ok(e.hurtUntil>g.time)
  const kin=impactKinematics(e,g.hero,g.time+.06)
  assert.ok(kin&&kin.lift>0&&Math.abs(kin.tilt)>0&&kin.sx>1)
  assert.deepEqual(reaction(e,g.hero,g.time+.06),{x:kin.x,y:kin.y})

  // 3 kills spawn streak, scars, and clearSpells resets streak
  for(let i=0;i<3;i++){
    const m=addTarget(g,24+i*.4,24,10)
    g.hit(m,100,'s11')
  }
  assert.ok(g.streak&&g.streak.count===3)
  assert.ok(g.effects.some(f=>f.kind==='scar'))
  assert.ok(g.effects.some(f=>f.kind==='death'&&f.duration===.62))
  clearSpells(g)
  assert.equal(g.streak,null)
})

test('掉落生成灵珠 lootOrb 与玄品以上冲天光柱 lootBeam',()=>{
  const g=arena('sword')
  const e=addTarget(g,25,24,1)
  e.boss=true
  e.hp=0
  const cues=[]
  g.fxSound=(k)=>cues.push(k)
  grant(g,e)
  assert.ok(g.effects.some(f=>f.kind==='lootOrb'&&f.orb==='xp'))
  assert.ok(g.effects.some(f=>f.kind==='lootOrb'&&f.orb==='essence'))
  assert.ok(g.effects.some(f=>f.kind==='lootBeam'&&f.tier>=2))
  assert.ok(g.sfxQueue?.some(q=>q.kind==='orbPickup'))
  assert.ok(cues.some(k=>k==='lootRare'||k==='lootMythic'))
})

test('salvageTier 兼容默认值与存取往返，swordScore 与 destroyBelow 安全批量分解',()=>{
  const base=newProfile()
  assert.deepEqual(base.config,{radius:30,threshold:45,salvage:false,difficulty:0,avoidBoss:true})
  const g=arena('sword')
  const p=g.p
  p.config.salvage=true
  p.config.salvageTier=2
  const roundtrip=parseProfile(encodeProfile(p))
  assert.equal(roundtrip.config.salvageTier,2)

  const sw=(id,tier,roll=0)=>({id,pierce:true,echo:false,tier,affix:1,roll})
  p.inventory=[]
  p.locked=[]
  for(const s of [sw('worn',0),sw('lock',0),sw('common',0),sw('rare',2),sw('epic',3),sw('sword-1',1)]){
    awardSword({p:{...p,config:{...p.config,salvage:false}}},s)
  }
  p.equipment.sword=p.inventory[0]
  p.locked.push('lock')
  assert.ok(swordScore(sw('a',3,2))>swordScore(sw('b',2,4)))
  const res=destroyBelow(p,2)
  assert.equal(res.count,2) // common (tier 0 -> 1) + rare (tier 2 -> 3)
  assert.equal(res.materials,4)
  assert.deepEqual(p.inventory.map(s=>s.id),['worn','lock','epic','sword-1'])
})

test('野外同营 4.8m 连锁警觉，秘境 <=2 活怪提前续刷',()=>{
  const g=createGame(undefined,rng(311))
  const c=g.map.camps.find(x=>!x.boss&&x.count>=4)
  Object.assign(g.hero,{x:c.x,y:c.y})
  g.enemies=[]
  g.safe=()=>false
  const a=makeEnemy('wolf','c1',{x:c.x+2,y:c.y},1)
  const b=makeEnemy('wolf','c2',{x:c.x+5.5,y:c.y},1)
  const far=makeEnemy('wolf','c3',{x:c.x+10,y:c.y},1)
  for(const e of [a,b,far])e.camp=c.id
  g.enemies=[a,b,far]
  enemyHit(g,a,10,'s0')
  assert.equal(a.aggro,true)
  assert.equal(b.aggro,true)
  assert.equal(far.aggro,false)

  const s=arena('sword')
  beginWaves(s,0)
  const first=s.enemies.slice(0,2)
  s.enemies=first
  s.time=s.secret.batchAt-1.0
  advanceSecret(s,1/30)
  assert.ok(s.enemies.length>2,'expected early wave reinforcement when <=2 enemies remain')
})
