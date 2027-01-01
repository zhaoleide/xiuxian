import {strict as assert} from 'node:assert'
import test from 'node:test'
import {createGame,step,interact,startSecret,nearestInteraction,pointsOfInterest,toggleAuto,seekCamp} from '../game.mjs'
import {location} from '../world.mjs'
import {enter} from '../travel.mjs'
import {dist} from '../path.mjs'

test('归墟眼退潮露出的踏石可接近内环，涨潮不能使用',()=>{
  const g=createGame()
  enter(g,'hai','yan')
  assert.ok(startSecret(g,0))
  step(g,7.2)
  assert.ok(!g.secret.surge)
  const lanes=pointsOfInterest(g).filter(p=>p.type==='shoal')
  assert.equal(lanes.length,2)
  const q=lanes[0]
  Object.assign(g.hero,{x:q.x,y:q.y})
  assert.equal(nearestInteraction(g).id,q.id)
  assert.ok(interact(g,q.id))
  assert.ok(dist(g.hero,{x:24,y:24})<5)
  assert.ok(dist(g.hero,q)>5)
  g.secret.surge={until:g.time+2}
  assert.equal(pointsOfInterest(g).filter(p=>p.type==='shoal').length,0)
  Object.assign(g.hero,{x:q.x,y:q.y})
  assert.equal(interact(g,q.id),false)
})
test('奇遇现场只在能操作的位置提示互动',()=>{
  const g=createGame()
  const q=location(g.map,'event-he')
  g.event={point:{x:q.x+2,y:q.y,id:'objective',type:'objective'}}
  Object.assign(g.hero,{x:q.x+6,y:q.y})
  assert.notEqual(nearestInteraction(g)?.id,'objective')
  g.hero.x-=.75
  assert.equal(nearestInteraction(g)?.id,'objective')
})

test('前往怪区途中接管会取消路线，之后不再自行开挂',()=>{
  const g=createGame()
  assert.ok(toggleAuto(g)&&seekCamp(g)&&g.walk.hunt)
  assert.ok(!g.messages.some(m=>m.kind==='stop'))
  step(g,.5)
  g.stop('手动接管')
  assert.equal(g.walk,null)
  step(g,12)
  assert.equal(g.auto.active,false)
})

test('野外战败会提示实际返回的安全点',()=>{
  const g=createGame()
  enter(g,'he','farm')
  g.hero.hp=0
  step(g,1/30)
  assert.match(g.messages.at(-1).text,/回到禾丰村/)
})
