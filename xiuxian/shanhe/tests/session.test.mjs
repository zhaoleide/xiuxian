import test from 'node:test'
import assert from 'node:assert/strict'
import {journal,Clock} from '../session.mjs'
import {newProfile} from '../profile.mjs'
class Memory{
  constructor(){this.data=new Map()}
  getItem(k){return this.data.get(k)??null}
  setItem(k,v){this.data.set(k,v)}
  removeItem(k){this.data.delete(k)}
}
test('在线时钟只补浏览器实际运行的小间隔，不追算冻结的分钟',()=>{
  const c=new Clock(10)
  assert.equal(c.advance(1010,true),30)
  assert.equal(c.advance(11010,true),0)
  assert.equal(c.advance(11044,false),1)
  assert.equal(c.advance(11999,false),0)
  c.reset(12000)
  assert.equal(c.advance(12033.34,false),1)
})
test('后台冻结后旧页面不能抢回已被其他标签更新的自动存档',async()=>{
  const storage=new Memory()
  let now=12
  const session=id=>journal(storage,id,null,()=>now)
  const a=session('first'),b=session('second')
  assert.ok(await a.start())
  a.save(newProfile())
  assert.equal(await b.start(),false)
  now+=14000
  assert.ok(await b.start())
  const p=b.read()
  p.materials=70
  b.save(p)
  b.release()
  assert.equal(a.check(),false)
  assert.throws(()=>a.save(newProfile()))
  const c=session('third')
  assert.ok(await c.start())
  assert.equal(c.read().materials,70)
})
test('仅持有浏览器独占锁的标签能推进，主动释放后可接续',async()=>{
  const storage=new Memory()
  let locked=false
  const manager={request(name,opts,fn){
    if(locked)return fn(null)
    locked=true
    return fn({name}).finally(()=>locked=false)
  }}
  const a=journal(storage,'first',manager),b=journal(storage,'second',manager)
  assert.ok(await a.start())
  assert.equal(await b.start(),false)
  a.release()
  await new Promise(r=>setImmediate(r))
  assert.ok(await b.start())
  b.release()
})
