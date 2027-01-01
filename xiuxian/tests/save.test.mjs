import test from 'node:test'
import assert from 'node:assert/strict'
import {collect, settle} from '../src/gear.mjs'
import {save, load} from '../src/save.mjs'

const key='tingleidu.v1'
class Storage {
  data=new Map()
  blocked=false
  getItem(k){return this.data.get(k)??null}
  setItem(k,v){
    if(this.blocked)throw Error('QuotaExceededError')
    this.data.set(k,String(v))
  }
}
function world(){
  return {round:2,handlerDead:true,cleared:false,potions:1,checkpoint:'forge',
    inventory:[],pendingSword:null,equipment:{tassel:'wind',sword:null},
    chapter:{accepted:true,rescued:true,qi:true,thunder:true,wind:true,returned:false},
    defeated:['handler'],hero:{hp:47,action:'Slash'},marks:[{}],recallCd:480}
}
test('unclaimedDrop survives repeated loads and collection commits exactly one sword',()=>{
  const storage=new Storage(),w=world()
  assert.equal(load(storage),null)
  const sword=settle(w,()=>.95)
  save(w,storage)
  for(let i=0;i<2;i++){
    const state=load(storage)
    assert.deepEqual(state.pendingSword,sword)
    assert.equal(state.cleared,true)
    assert.deepEqual(state.inventory,[])
    assert.equal(state.hp,47)
    for(const field of ['hero','marks','recallCd'])assert.equal(field in state,false)
  }
  const restored=Object.assign(world(),load(storage))
  collect(restored)
  save(restored,storage)
  assert.deepEqual(load(storage).inventory,[sword])
  assert.equal(load(storage).pendingSword,null)
})
test('corruptedSave preserves exact text through a failed backup and later recovery',()=>{
  const storage=new Storage(),bad='{half'
  storage.setItem(key,bad)
  storage.blocked=true
  assert.throws(()=>load(storage),/备份/)
  assert.throws(()=>save(world(),storage),/备份/)
  assert.equal(storage.getItem(key),bad)
  storage.blocked=false
  assert.throws(()=>load(storage),/已备份/)
  assert.equal(storage.getItem(key),bad)
  save(world(),storage)
  assert.ok([...storage.data.values()].includes(bad))
  assert.equal(load(storage).round,2)
})
test('quotaExceeded leaves the previous snapshot available on reload',()=>{
  const storage=new Storage(),w=world()
  save(w,storage)
  storage.blocked=true
  w.round++
  assert.throws(()=>save(w,storage),/保存失败/)
  assert.equal(load(storage).round,2)
})
test('malformed progress and unsupported versions are rejected before hydration',()=>{
  for(const edit of [d=>d.version++,d=>d.chapter.qi='yes',d=>d.hp=null,
    d=>d.inventory.push({id:'broken'}),d=>delete d.defeated]){
    const storage=new Storage()
    save(world(),storage)
    const data=JSON.parse(storage.getItem(key))
    edit(data)
    const raw=JSON.stringify(data)
    storage.setItem(key,raw)
    assert.throws(()=>load(storage),/已备份/)
    assert.equal(storage.getItem(key),raw)
  }
})
