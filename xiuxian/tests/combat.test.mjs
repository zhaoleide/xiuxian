import test from 'node:test'
import assert from 'node:assert/strict'
import {stepCombat, damageEnemy, hurtHero} from '../src/combat.mjs'

function duel(z=1.8,kind='dummy'){
  const hero={id:'h',kind:'hero',hp:100,dir:0,pos:[0,0,0]}
  const enemy={id:'a',kind,hp:80,dir:Math.PI,pos:[0,0,z]}
  const w={hero,enemies:[enemy],mesh:{ok:(x,z)=>z<4,at:(x,z)=>[x,0,z]}}
  const events=[]
  let clock=0
  function tick(cmd,ms=0){
    events.push(...stepCombat(w,cmd,ms))
    clock+=ms
  }
  return {hero,enemy,w,events,tick,attack:()=>tick({attack:true}),advanceTo(t,cmd={}){
    while(t>clock)tick(cmd,Math.min(10,t-clock))
    return {hits:events.filter(e=>e.kind==='hit').length}
  }}
}

test('同一刀不会在起手或收势中再次命中',()=>{
  const d=duel()
  d.attack()
  assert.equal(d.advanceTo(119).hits,0)
  assert.equal(d.advanceTo(219).hits,1)
  assert.equal(d.advanceTo(400).hits,1)
  assert.equal(d.hero.animMs,355)
  d.advanceTo(445)
  assert.ok(!d.hero.action)
})
test('挥空无停顿，最后120毫秒可预输入，第三击踏步',()=>{
  const d=duel(-1)
  d.attack()
  d.advanceTo(279)
  d.attack()
  assert.equal(d.advanceTo(400).hits,0)
  assert.ok(!d.hero.action)
  d.attack()
  d.advanceTo(680)
  d.attack()
  d.advanceTo(800)
  assert.equal(d.hero.action,'Slash2')
  d.advanceTo(1380,{attack:true})
  assert.equal(d.hero.action,'Slash3')
  assert.ok(d.hero.pos[2]>.4)
})
test('同刀多目标共用一次停顿和剑招编号',()=>{
  const d=duel()
  d.w.enemies.push({...d.enemy,id:'b',pos:[.7,0,1.35]})
  d.attack()
  d.advanceTo(850,{attack:true})
  const hits=d.events.filter(e=>e.kind==='hit')
  assert.deepEqual(hits.map(e=>e.step),[1,1,2,2])
  assert.equal(hits[0].strikeId,hits[1].strikeId)
  assert.notEqual(hits[0].strikeId,hits[2].strikeId)
  assert.equal(d.hero.animMs,360)
})
test('仅收势可取消，闪身不穿墙且有冷却',()=>{
  const d=duel(-1)
  d.hero.pos[2]=3
  d.attack()
  d.advanceTo(210)
  d.tick({dodge:true})
  assert.equal(d.hero.action,'Slash1')
  d.advanceTo(220)
  d.tick({dodge:true})
  assert.equal(d.hero.action,'Dodge')
  d.advanceTo(520)
  assert.ok(d.hero.pos[2]<4 && d.hero.pos[2]>3.8)
  assert.equal(d.hero.dodgeCd,900)
  d.tick({dodge:true})
  assert.ok(!d.hero.action)
})
test('闪身只在中间150毫秒无敌',()=>{
  const d=duel()
  d.tick({dodge:true})
  for(const [t,kind] of [[74,'hurt'],[75,'evade'],[224,'evade'],[225,'hurt']]){
    d.advanceTo(t)
    assert.equal(hurtHero(d.w,d.enemy,5)[0].kind,kind)
  }
  assert.equal(d.hero.hp,90)
})
test('妖狼蓄力、扑击一次、落地硬直',()=>{
  const d=duel(2.8,'wolf')
  d.advanceTo(500)
  assert.equal(d.enemy.action,'Windup')
  d.advanceTo(800)
  assert.equal(d.enemy.action,'Pounce')
  d.advanceTo(1700)
  assert.equal(d.enemy.action,'Recover')
  assert.equal(d.events.filter(e=>e.kind==='hurt').length,1)
})
test('召回造成的击杀只结算一次，无剑招段数',()=>{
  const d=duel()
  const events=damageEnemy(d.w,d.enemy,100)
  assert.deepEqual(events.map(e=>e.kind),['hit','kill'])
  assert.equal(events[0].step,undefined)
  assert.equal(d.enemy.hp,0)
  assert.deepEqual(damageEnemy(d.w,d.enemy,100),[])
})

test('兽身足底贴地，蓄力降低头部，扑击腾空，雷角兽更高',async()=>{
  const {createBeast}=await import('../src/beast.mjs')
  const {Box3}=await import('three')
  let height=0
  for(const boss of [false,true]){
    const {body,animate}=createBeast(boss)
    const bounds=()=>new Box3().setFromObject(body,true)
    animate({},0,0)
    const idle=bounds()
    assert.ok(Math.abs(idle.min.y)<.01)
    assert.ok(idle.max.y>height)
    height=idle.max.y
    animate({action:'Windup',animMs:600},600,1/60)
    assert.ok(bounds().max.y<height)
    if(!boss){
      animate({action:'Pounce',animMs:155},805,1/60)
      assert.ok(bounds().min.y>.1)
    }
  }
})

test('同一次扑击只判定一次成功闪避',()=>{
  const d=duel(1,'wolf')
  d.advanceTo(590)
  d.tick({dodge:true,dodgeDir:Math.PI/2})
  d.advanceTo(1000)
  assert.equal(d.events.filter(e=>e.kind==='evade').length,1)
  assert.equal(d.hero.hp,100)
})

test('第三击踏步能离开身后近敌',()=>{
  const d=duel(-.7)
  d.advanceTo(980,{attack:true})
  assert.equal(d.hero.action,'Slash3')
  assert.ok(Math.abs(d.hero.pos[2]-.56)<1e-6)
})
test('第三击踏步受前方近敌与地形阻挡',()=>{
  const d=duel(.7)
  d.advanceTo(1100,{attack:true})
  assert.equal(d.hero.action,'Slash3')
  assert.equal(d.hero.pos[2],0)
  const wall=duel(-1)
  wall.w.mesh.ok=(x,z)=>z<.27
  wall.advanceTo(980,{attack:true})
  assert.ok(wall.hero.pos[2]>.2&&wall.hero.pos[2]<.27)
})
