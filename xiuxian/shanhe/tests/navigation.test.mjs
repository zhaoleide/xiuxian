import test from 'node:test'
import assert from 'node:assert/strict'
import {location,region} from '../world.mjs'
import {dist,canWalk} from '../path.mjs'
import {wireMovement,walkTo,tickWalk} from '../navigation.mjs'
import {cast,tickSpells} from '../spells.mjs'
import {makeBuilds} from '../skills.mjs'
function setup(id='he'){
  const map=region(id)
  const g={map,hero:{x:120,y:458,hp:100},hazards:[],time:0,enemies:[],effects:[],p:{builds:makeBuilds(1),school:'sword',level:1}}
  wireMovement(g)
  return g
}
test('实走从村口到谷口到南门登城再抵达关外，全程同一张地图',()=>{
  const g=setup(),m=g.map
  for(const id of ['gu','southGate','parapet','north']){
    const destination=location(m,id)
    assert.ok(walkTo(g,destination))
    let n=0
    while(g.walk&&n++<15000){
      g.time+=1/30
      tickWalk(g,1/30)
      assert.ok(canWalk(m,g.hero.x,g.hero.y))
    }
    assert.ok(dist(g.hero,destination)<.1,id+' '+JSON.stringify(g.hero))
    assert.equal(g.map,m)
  }
})
test('冰墙切断视线、突进、步行和剑气前摇，可寻路绕行',()=>{
  const g=setup('ta'),a={x:21,y:24},b={x:26,y:24}
  Object.assign(g.hero,a)
  g.enemies=[{...b,hp:10}]
  g.hit=e=>e.hp--
  assert.ok(cast(g,'s0',b))
  g.hazards.push({kind:'wall',x:23,y:22,tx:23,ty:26,radius:.38,until:10})
  assert.ok(!g.straight(a,b)&&!g.visible(a,b)&&!g.move(g.hero,5,0))
  g.time=.23
  tickSpells(g,.23)
  assert.equal(g.enemies[0].hp,10)
  assert.ok(g.effects.every(f=>f.kind!=='line'||f.tx<23))
  for(let i=0;i<90;i++)g.seek(g.hero,b,.12)
  assert.ok(dist(g.hero,b)<.1)
  g.time=11
  assert.ok(g.straight(a,b)&&g.visible(a,b))
})
test('敌人绕灯笼回巢，沿途每步都在安全区以外',()=>{
  const g=setup(),a={x:93,y:458},b={x:149,y:458}
  const points=g.path(a,b,60000,{avoidSafe:true})
  assert.ok(points?.length)
  let p=a
  for(const q of points){
    const steps=Math.ceil(dist(p,q)*8)
    for(let j=0;j<=steps;j++)assert.ok(!g.safe({x:p.x+(q.x-p.x)*j/steps,y:p.y+(q.y-p.y)*j/steps}))
    p=q
  }
  assert.ok(dist(p,b)<.01)
})
