import test from 'node:test'
import assert from 'node:assert/strict'
import {parseSword,swordName,rollSword,rollDrop,enchantment,gearBonus,equip} from '../src/gear.mjs'
import {stats,initiate} from '../src/growth.mjs'
import {decode,encode} from '../src/save.mjs'

function world(){
  return {equipment:{sword:null,tassel:null},cultivation:initiate(),chapter:{wind:true,thunder:true},
    marks:[],round:1,inventory:[]}
}

test('field finds cannot duplicate within a round, summoned wolves and the boss never grant field loot',()=>{
  const w=world()
  const wolf={kind:'wolf',id:'grey'}
  const drop=()=>rollDrop(w,wolf,()=>.1)
  assert.equal(rollDrop(w,wolf,()=>.5),null)
  assert.equal(drop().tier,0)
  assert.equal(drop(),null)
  w.round++
  assert.notEqual(drop().id,w.inventory[0].id)
  for(const invalid of [{...wolf,summon:true},{kind:'boss'},{kind:'dummy'}])
    assert.equal(rollDrop(w,invalid,()=>0),null)
  assert.equal(w.inventory.length,2)
  for(const e of [{...wolf,id:'feral',elite:true},{kind:'handler',id:'piper'}]){
    const item=rollDrop(w,e,()=>.99)
    assert.ok(item.tier>=1&&item.tier<=4)
    assert.equal(w.inventory.at(-1),item)
  }
})

test('tier progression covers six grades and all numeric affixes change in-game stats',()=>{
  const w=world(),baseline=stats(w)
  assert.deepEqual(gearBonus(w),{hp:0,guard:0,power:0,recall:0,crit:0})
  const tiers=new Set()
  for(const [i,n] of [0,.25,.45,.65,.92,.99].entries()){
    const sword=rollSword(1,()=>n)
    assert.deepEqual(parseSword(sword),sword)
    const {key,value}=enchantment(sword)
    assert.equal(key,['hp','power','recall','guard','crit','crit'][i])
    w.equipment.sword=sword
    assert.equal(gearBonus(w)[key],value)
    const stat=key==='hp'?'maxHp':key
    assert.ok(stats(w)[stat]>baseline[stat])
    tiers.add(sword.tier)
  }
  for(const elite of [true,false])
    tiers.add(rollDrop(w,{kind:'wolf',id:'test'+elite,elite},()=>0).tier)
  assert.deepEqual([...tiers].sort(),[0,1,2,3,4,5])
})

test('matching the tassel activates only one set, including inherited and twin blades',()=>{
  const w=world(),old={id:'sword-1',pierce:true,echo:false}
  assert.deepEqual(parseSword({...old,extra:'obsolete'}),old)
  assert.equal(swordName(old),'穿云剑')
  const both=rollSword(2,()=>.99)
  w.inventory=[old,both]
  equip(w,old.id,'wind')
  assert.equal(gearBonus(w).hp,0)
  equip(w,old.id,'thunder')
  assert.equal(gearBonus(w).hp,12)
  equip(w,both.id,'thunder')
  assert.equal(gearBonus(w).recall,0)
  equip(w,both.id,'wind')
  assert.equal(gearBonus(w).hp,0)
  assert.equal(gearBonus(w).recall,.18)
  assert.equal(gearBonus(w).guard,.04)
})

test('malformed affixes and partial records are rejected',()=>{
  const sword=rollSword(2,()=>.9)
  for(const edit of [{tier:-1},{tier:6},{tier:null},{tier:undefined},{affix:'power'},{affix:5},
    {roll:4.1},{roll:NaN},{roll:-1},{roll:5},{id:''},{pierce:'true'},{pierce:false,echo:false}])
    assert.throws(()=>parseSword({...sword,...edit}))
})

test('the save round trip preserves tempering and rejects stale equipped stats',()=>{
  const w={...world(),potions:2,hero:{hp:80},checkpoint:'forge',pendingSword:null,
    cleared:false,handlerDead:false,defeated:[]}
  Object.assign(w.chapter,{accepted:true,rescued:true,qi:true,returned:false})
  const item=rollDrop(w,{id:'hunter',kind:'handler'},()=>.92)
  equip(w,item.id,'wind')
  const raw=encode(w)
  assert.deepEqual(decode(raw).equipment.sword,item)
  assert.deepEqual(stats(decode(raw)),stats(w))
  const edited=JSON.parse(raw)
  edited.equipment.sword.roll--
  assert.throws(()=>decode(JSON.stringify(edited)))
})
