import test from 'node:test'
import assert from 'node:assert/strict'
import {region,location,safe,regions,rng} from '../world.mjs'
import {canWalk,dist} from '../path.mjs'
import {loadCamps,recordKill,advanceTimers,reinforce} from '../encounters.mjs'

function field(id){
  const map=region(id)
  return {map,region:id,mode:'field',rng:rng(121),time:0,safe:p=>safe(map,p),enemies:[],hazards:[],
    p:{chapter:{qi:true},timers:{},defeated:[]},hero:{...location(map,map.start)},sequence:0}
}
test('逐个营地进入，常规、密集与剧情首领人数正确，安全区和脚下不会刷怪',()=>{
  for(const {id} of regions){
    const g=field(id),species=new Set()
    for(const c of g.map.camps){
      g.enemies=[]
      Object.assign(g.hero,{x:c.x,y:c.y})
      loadCamps(g)
      const pack=g.enemies.filter(e=>e.camp===c.id)
      assert.equal(pack.length,c.count,c.id)
      assert.ok(g.enemies.length<=40)
      for(const e of pack){
        assert.ok(canWalk(g.map,e.x,e.y)&&!g.safe(e)&&dist(g.hero,e)>=5,e.id)
        if(e.kind==="boulder")assert.ok(Number.isFinite(e.slopeDir))
        species.add(e.kind)
      }
      if(c.boss)assert.ok(pack[0].boss)
      else if(c.dense)assert.ok(pack.length>=15&&pack.length<=24)
      else if(c.name&&c.count<=7)assert.ok(pack.length>=5)
      else assert.ok(pack.length>=8&&pack.length<=14,c.id)
    }
    assert.equal(species.size,8)
  }
})
test('离开营地、重新进场和读档保留刷新时间，清完后一次补齐',()=>{
  const g=field('he'),c=g.map.camps[1],spawn=()=>g.enemies.filter(e=>e.camp===c.id)
  g.hero={...c}
  loadCamps(g)
  const [first]=spawn()
  first.hp=0
  assert.ok(recordKill(g,first))
  assert.equal(recordKill(g,first),false)
  g.hero={...location(g.map,'forge')}
  loadCamps(g)
  assert.equal(spawn().length,0)
  g.hero={...c}
  loadCamps(g)
  assert.equal(spawn().length,c.count-1)
  for(const e of spawn()){e.hp=0;recordKill(g,e)}
  const t=g.p.timers[c.id]
  assert.ok(t>=5&&t<=9)
  const restored=field('he')
  restored.p=structuredClone(g.p)
  restored.hero={...c}
  advanceTimers(restored,t-.01)
  loadCamps(restored)
  assert.ok(!restored.enemies.some(e=>e.camp===c.id))
  advanceTimers(restored,.02)
  loadCamps(restored)
  loadCamps(restored)
  assert.equal(restored.enemies.filter(e=>e.camp===c.id).length,c.count)
})
test('漏怪时也能及时补位，补回的怪不叠在脚下，不能重复领奖',()=>{
  const g=field('he'),c=g.map.camps[1]
  g.hero={...c}
  loadCamps(g)
  const first=g.enemies.find(e=>e.camp===c.id)
  first.hp=0
  assert.ok(recordKill(g,first))
  advanceTimers(g,5)
  loadCamps(g)
  const pack=()=>g.enemies.filter(e=>e.camp===c.id)
  assert.equal(pack().length,c.count-1)
  advanceTimers(g,18)
  loadCamps(g)
  const fresh=pack().filter(e=>e.index===first.index)
  assert.equal(fresh.length,1)
  assert.ok(fresh[0]!==first&&dist(fresh[0],g.hero)>=5)
  assert.equal(recordKill(g,first),false)
})
test('进入旧档的刷怪区会缩短普通怪等待，首领与奇遇计时不变',()=>{
  const g=field('he'),c=g.map.camps[1],other=g.map.camps[5]
  g.hero={...c}
  const timers=g.p.timers={'he-0':577,'event-he':512,[c.id]:39,[other.id+'-1']:166}
  loadCamps(g)
  assert.ok(timers[c.id]>0&&timers[c.id]<=9)
  advanceTimers(g,9)
  loadCamps(g)
  assert.equal(g.enemies.filter(e=>e.camp===c.id).length,c.count)
  g.hero={...other}
  loadCamps(g)
  assert.ok(timers[other.id+'-1']>0&&timers[other.id+'-1']<=23)
  assert.equal(timers['he-0'],568)
  assert.equal(timers['event-he'],503)
})
test('沉剑潭受引气门槛约束，召唤无营地计数、无奖励且计入同屏上限',()=>{
  const g=field('he'),c=g.map.camps[0]
  g.hero={...c}
  g.p.chapter.qi=false
  loadCamps(g)
  assert.ok(!g.enemies.some(e=>e.boss))
  g.p.chapter.qi=true
  loadCamps(g)
  const boss=g.enemies.find(e=>e.boss)
  for(let i=0;i<52;i++)reinforce(g,boss,'wolf',g.hero)
  assert.equal(g.enemies.length,40)
  const wolf=g.enemies.find(e=>e.summon)
  wolf.hp=0
  assert.ok(!recordKill(g,wolf))
  assert.equal(g.p.timers[c.id],undefined)
  boss.hp=0
  assert.ok(recordKill(g,boss))
  assert.equal(g.p.timers[c.id],600)
})
