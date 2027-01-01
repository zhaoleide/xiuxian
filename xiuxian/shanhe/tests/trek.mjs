// Reproduce the first walks with the full game, including live camps,
// aggro, control effects and travel checks. Start fresh for each route.
import {strict as assert} from 'node:assert'
import {createGame,step,manual,travel} from '../game.mjs'
import {location,rng} from '../world.mjs'
import {dist} from '../path.mjs'

for(const id of ['gu','southGate','west','south','north','east']){
  const times=[],hp=[]
  for(const seed of [810,847,884]){
    const g=createGame(undefined,rng(seed)),map=g.map
    const goal=location(map,id)
    assert.ok(manual(g,'walk',goal))
    let lowest=g.hero.hp
    while(g.walk&&g.time<600){
      step(g,1/30)
      lowest=Math.min(lowest,g.hero.hp)
    }
    assert.ok(g.map===map&&!g.walk&&lowest>0&&dist(goal,g.hero)<1,goal.name)
    if(goal.type==='exit'){
      assert.ok(travel(g,id))
      assert.equal(g.map.id,goal.to)
    }
    times.push(Math.round(g.time))
    hp.push(Math.round(lowest))
  }
  console.log(id,'seconds',times,'lowest HP',hp)
}
