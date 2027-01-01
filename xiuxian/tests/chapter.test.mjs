import test from 'node:test'
import assert from 'node:assert/strict'
import {progress} from '../src/chapter.mjs'
import {mark,stepMarks,recall} from '../src/marks.mjs'

function world(){
  return {hero:{pos:[0,0,0],hp:8,maxHp:100},enemies:[],chapter:{},equipment:{},marks:[],
    potions:0,defeated:[],checkpoint:'village',recallCd:0,zone:'bridge'}
}
test('rescueBeforeQuest',()=>{
  const w=world()
  const act=kind=>progress(w,{kind})
  act('rescue');act('qi');act('accept');act('accept')
  progress(w,{kind:'kill',target:{kind:'wolf',id:'grey'}})
  assert.deepEqual(w.defeated,['grey'])
  assert.equal(w.chapter.thunder,true)
  assert.equal(w.equipment.tassel,'thunder')
  assert.equal(w.chapter.qi,true)
  assert.equal(w.checkpoint,'forge')
  assert.equal(w.potions,1)
})
test('markLimit across frames of one swing',()=>{
  const w=world()
  w.equipment.tassel='thunder'
  for(const x of [1,2,3])mark(w,[x,0,0])
  for(const x of [4,5])stepMarks(w,[{kind:'hit',step:3,strikeId:8,position:[x,0,0]}],0)
  assert.deepEqual(w.marks.map(m=>m.pos[0]),[2,3,4])
  stepMarks(w,[],8000)
  assert.equal(w.marks.length,0)
})
test('recallLine',()=>{
  const w=world()
  w.training=true
  w.enemies=[[2,0,0],[4,0,0],[2,0,2]].map((pos,id)=>({id,pos,hp:100}))
  assert.deepEqual(recall(w),[])
  assert.equal(w.recallCd,0)
  mark(w,[6,0,0])
  const events=recall(w)
  assert.deepEqual(events.filter(e=>e.kind==='hit').map(e=>e.target.id),[1,0])
  assert.equal(w.enemies[2].hp,100)
  assert.equal(w.recallCd,2000)
  w.hero.pos[0]=10
  assert.deepEqual(events[0].end,[0,0,0])
})
test('taking medicine at the village is capped, rest retains a full pouch',()=>{
  const w=world()
  w.potions=3
  progress(w,{kind:'accept'})
  progress(w,{kind:'rest'})
  assert.equal(w.potions,3)
  assert.equal(w.hero.hp,100)
})
