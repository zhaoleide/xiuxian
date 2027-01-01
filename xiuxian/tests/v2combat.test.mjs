import test from 'node:test'
import assert from 'node:assert/strict'
import {stepCombat,hurtHero,damageEnemy} from '../src/combat.mjs'
import {stepMarks,recall} from '../src/marks.mjs'
import {stepBoss} from '../src/boss.mjs'
import {terrain} from '../src/terrain.mjs'
import {point} from '../src/nav.mjs'

function arena(){
  return {hero:{id:'hero',hp:100,pos:[0,0,0],dir:0},mesh:{at:(x,z)=>[x,0,z],ok:(x,z)=>z<6},
    chapter:{qi:true},marks:[],equipment:{},enemies:[4,1,7,-2].map((z,id)=>({id,hp:150,pos:[0,0,z]}))}
}
function tick(w,ms,cmd={}){
  const events=[]
  while(ms>0){
    const dt=Math.min(10,ms)
    const list=stepCombat(w,cmd,dt)
    stepMarks(w,list,dt)
    events.push(...list)
    ms-=dt
  }
  return events
}

test('裂空剑气贯穿并在最远的命中点留印，墙后与身后的敌人不受伤',()=>{
  const w=arena()
  const events=tick(w,10,{qiSlash:true})
  assert.equal(events[0].kind,'qiSlash')
  assert.ok(events[0].end[2]<6&&events[0].end[2]>5.9)
  assert.deepEqual(events.filter(e=>e.kind==='hit').map(e=>e.target.id),[1,0])
  assert.deepEqual(w.marks.map(m=>m.pos),[[0,0,4]])
  assert.deepEqual(recall(w).filter(e=>e.kind==='hit').map(e=>e.target.id),[0,1])
  assert.equal(tick(w,4500,{qiSlash:true}).length,0)
  assert.equal(tick(w,550,{qiSlash:true}).filter(e=>e.kind==='qiSlash').length,1)
})

test('剑气需先引气，能在连斩中预输入但不抢掉起手命中',()=>{
  const w=arena()
  w.chapter.qi=false
  assert.deepEqual(tick(w,10,{qiSlash:true}),[])
  assert.equal(w.qiCd,0)
  w.chapter.qi=true
  tick(w,10,{attack:true})
  assert.deepEqual(tick(w,10,{qiSlash:true}),[])
  const events=tick(w,400)
  assert.equal(events[0].step,1)
  assert.equal(events[1].kind,'qiSlash')
})

test('点按命中后短暂松开仍可续招，空挥不会延续',()=>{
  const w=arena()
  tick(w,10,{attack:true})
  tick(w,530)
  tick(w,10,{attack:true,aim:Math.PI/2})
  assert.equal(w.hero.action,'Slash2')
  tick(w,430)
  tick(w,10,{attack:true})
  assert.equal(w.hero.action,'Slash1')
})

test('完美闪避缩短剑气冷却，反击只暴击一次且不能无限保留',()=>{
  const w=arena(),target=w.enemies[0]
  w.qiCd=4000
  tick(w,100,{dodge:true,dodgeDir:Math.PI/2})
  assert.equal(hurtHero(w,target,14)[0].kind,'evade')
  assert.equal(w.qiCd,1900)
  assert.equal(damageEnemy(w,target,20)[0].amount,33)
  assert.equal(damageEnemy(w,target,20)[0].amount,20)
  hurtHero(w,target,14)
  tick(w,2500)
  assert.equal(damageEnemy(w,target,20)[0].amount,20)
})

test('精英妖狼追击一次，第二扑仍有预警',()=>{
  const w=arena()
  w.enemies=[{id:'elite',kind:'wolf',elite:true,pos:[0,0,2.6],hp:90}]
  const events=tick(w,2200)
  assert.deepEqual(events.map(e=>e.kind),['windup','swing','hurt','windup','swing','hurt'])
  assert.equal(w.enemies[0].action,'Recover')
})

test('再战半血首领追加冲撞，撞柱打断追击，第三轮起雷波增至三道',()=>{
  for(const round of [1,2,3]){
    const w=arena()
    w.round=round
    w.mesh=terrain('pool')
    w.hero.pos=point(55,45)
    w.handlerDead=true
    const boss={id:'boss',kind:'boss',hp:100,maxHp:430,pos:point(66,45),action:'Recover',animMs:1245}
    w.enemies=[boss]
    stepBoss(w,10)
    assert.equal(boss.action,round===1?'Roar':'Windup')
    if(round>1){
      Object.assign(boss,{action:'Stunned',animMs:1995})
      assert.equal(damageEnemy(w,boss,20)[0].amount,25)
      stepBoss(w,10)
      assert.equal(boss.action,'Roar')
    }
    const events=[]
    while(boss.action==='Roar'&&boss.animMs<6000)events.push(...stepBoss(w,10))
    assert.equal(events.filter(e=>e.kind==='wave').length,round===3?3:2)
    assert.equal(boss.action,null)
  }
})

test('境界、心法与兵器加成实际作用于普攻、归剑、暴击和减伤',t=>{
  const w=arena(),target=w.enemies[0]
  w.cultivation={rank:1,art:1}
  w.equipment.sword={id:'sword-1',tier:2,affix:1,roll:1,echo:true,pierce:false}
  const rng=t.mock.method(Math,'random',()=>.99)
  // 筑基 +14%, 破军 +10%, 听雷引归剑再乘 1.45
  assert.equal(damageEnemy(w,target,20)[0].amount,25)
  w.marks=[{pos:target.pos.slice()}]
  assert.equal(recall(w).find(e=>e.kind==='hit').amount,36)
  rng.mock.mockImplementation(()=>0)
  const hit=damageEnemy(w,target,20)[0]
  assert.equal(hit.crit,true)
  assert.equal(hit.amount,41)
  w.cultivation.art=2
  assert.equal(hurtHero(w,target,25)[0].amount,22)
  assert.equal(w.hero.hp,78)
})

test('问心台无潭底石柱与援狼，按试炼层数开启追击与雷波，西侧仍可避雷',()=>{
  for(const floor of [5,6,11,12]){
    const w=arena()
    w.zone='arena'
    w.mesh=terrain(w.zone)
    w.trial={floor}
    w.round=floor<6?4:1
    w.hero.pos=point(33,31)
    const boss={id:'boss',kind:'boss',hp:100,maxHp:430,pos:point(54,31)}
    w.enemies=[boss]
    const events=[]
    for(let i=0;i<1200;i++){
      events.push(...stepBoss(w,10))
      if(boss.enraged&&!boss.action)break
    }
    assert.equal(boss.action,null)
    assert.equal(w.enemies.length,1)
    assert.ok(!events.some(e=>e.kind==='stun'||e.kind==='summon'))
    const charges=floor>=6?2:1
    assert.equal(events.filter(e=>e.kind==='swing').length,charges)
    assert.equal(events.filter(e=>e.kind==='wave').length,floor>=12?3:2)
    assert.equal(w.hero.hp,100-22*charges)
  }
})

test('问心台远处的狼、驭狼人和首领都会主动追击，靠近后出招',()=>{
  for(const kind of ['wolf','handler','boss']){
    const w=arena()
    w.zone='arena'
    w.mesh=terrain(w.zone)
    w.trial={floor:3}
    w.hero.pos=point(15,50)
    const enemy={id:kind,kind,hp:200,maxHp:200,pos:point(85,50)}
    w.enemies=[enemy]
    const advance=()=>kind==='boss'?stepBoss(w,20):stepCombat(w,{},20)
    const initialX=enemy.pos[0]
    advance()
    assert.ok(enemy.pos[0]<initialX,kind)
    for(let i=0;i<500&&!enemy.action;i++)advance()
    assert.equal(enemy.action,'Windup',kind)
  }
})
