import test from 'node:test'
import assert from 'node:assert/strict'
import {ascend,earn,initiate,realm,refresh,stats} from '../src/growth.mjs'
import {advanceTrial,begin,reward,finalFloor} from '../src/trial.mjs'
import {load,save,encode,decode} from '../src/save.mjs'
import {terrain,position} from '../src/terrain.mjs'

function player(){
  return {round:1,handlerDead:false,cleared:true,potions:2,checkpoint:'village',
    chapter:{accepted:true,rescued:true,qi:true,wind:false,thunder:true,returned:true},
    inventory:[],pendingSword:null,equipment:{tassel:'thunder',sword:null},defeated:[],
    hero:{hp:76,maxHp:100,pos:position('arena',[50,62])},cultivation:initiate(),enemies:[]}
}

test('V1 旧档只读迁移，V2 独立保存并校验修炼进度',()=>{
  const w=player()
  const old=JSON.parse(encode(w))
  old.version=1;delete old.cultivation
  old.inventory=[{id:'sword-1',pierce:true,echo:false}]
  old.equipment.sword=old.inventory[0]
  const map=new Map([['tingleidu.v1',JSON.stringify(old)]])
  const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}
  Object.assign(w,load(storage))
  assert.equal(stats(w).maxHp,112)
  earn(w,{kind:'boss'})
  assert.ok(ascend(w))
  save(w,storage)
  assert.equal(map.get('tingleidu.v1'),JSON.stringify(old))
  assert.equal(load(storage).cultivation.rank,1)
  for(const bad of [{rank:-1},{art:4},{essence:-5},{floors:1.2},{rank:8}]){
    const data=JSON.parse(encode(w))
    Object.assign(data.cultivation,bad)
    assert.throws(()=>decode(JSON.stringify(data)))
  }
})

test('灵气、试炼和引气共同限制破境，切换功法不能无限回血',()=>{
  const w=player()
  w.chapter.qi=false
  earn(w,{kind:'wolf',summon:true})
  assert.equal(w.cultivation.essence,0)
  earn(w,{kind:'boss'})
  assert.equal(ascend(w),false)
  w.chapter.qi=true
  assert.ok(ascend(w))
  assert.equal(w.hero.hp,116)
  w.cultivation.art=2
  refresh(w)
  assert.equal(w.hero.maxHp,148)
  assert.equal(w.hero.hp,116)
  w.cultivation.essence=999
  assert.equal(ascend(w),false)
  w.cultivation.floors=1
  assert.ok(ascend(w))
  assert.equal(realm(w),'金丹')
})

test('十八重阵型、通关奖励、一次结算与最终破境',()=>{
  const w=player(),mesh=terrain('arena')
  earn(w,{kind:'boss'})
  for(let i=1;i<=finalFloor;i++){
    ascend(w)
    begin(w)
    assert.equal(w.trial.floor,i)
    assert.equal(reward(w),null)
    for(let n=1;n<=w.trial.count;n++){
      assert.equal(w.trial.wave,n)
      assert.ok(w.enemies.length>0)
      for(const e of w.enemies)assert.ok(mesh.ok(e.pos[0],e.pos[2]))
      w.enemies=[]
      if(n===w.trial.count)assert.equal(advanceTrial(w,16)[0].kind,'victory')
      else advanceTrial(w,3500)
    }
    assert.ok(reward(w,()=>0).item.tier>=(i===18?5:i%6===0?4:2))
    assert.equal(reward(w),null)
    assert.equal(decode(encode(w)).inventory.length,i)
  }
  assert.equal(realm(w),'渡劫')
})

test('落雷有预警、可躲避，阵间回春只触发一次',()=>{
  const w=player()
  w.cultivation.floors=1
  begin(w)
  assert.equal(advanceTrial(w,3600)[0].kind,'windup')
  assert.equal(w.hero.hp,100)
  w.hero.pos=position('arena',[50,50])
  advanceTrial(w,1200)
  assert.equal(w.hero.hp,100)
  advanceTrial(w,2900)
  advanceTrial(w,1200)
  assert.equal(w.hero.hp,82)
  w.enemies=[]
  w.hero.hp=40
  advanceTrial(w,16);advanceTrial(w,16)
  assert.equal(w.hero.hp,68)
})

test('问心台每阵与玩家拉开距离，蓝色护心阵只庇护阵内',()=>{
  const w=player()
  w.cultivation.floors=3
  begin(w)
  for(const e of w.enemies)assert.ok(Math.hypot(e.pos[0]-w.hero.pos[0],e.pos[2]-w.hero.pos[2])>=3.2)
  advanceTrial(w,3600)
  advanceTrial(w,2000)
  assert.equal(w.hero.hp,82)
  advanceTrial(w,3500)
  w.hero.pos=w.trial.storm.pos
  advanceTrial(w,2000)
  assert.equal(w.hero.hp,82)
})
