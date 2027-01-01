import test from 'node:test'
import assert from 'node:assert/strict'
import {beginWaves,advanceSecret,secretInfo,retryRound} from '../secrets.mjs'
import {beginTrial,tickTrial} from '../trials.mjs'
import {region,regions,rng} from '../world.mjs'
import {canWalk} from '../path.mjs'
function arena(id){
  const map=region(id)
  return {map,mode:map.mode,region:map.region,enemies:[],hazards:[],time:0,effects:[],sequence:0,
    safe:()=>false,hero:{x:24,y:24,hp:98,maxHp:100},p:{potions:0,config:{difficulty:0},cultivation:{floors:0,essence:0}},
    auto:{active:true},rng:rng(5),say(){},save(){},stop(reason){this.auto={active:false,reason}},
    give(s){this.item=s},hurt(n){this.hero.hp-=n}}
}
for(const r of regions)for(const d of [0,1,2]){
  test(r.realm+' 档位'+d+' 连续十波，第五波精英，第十波守关，波末补药',()=>{
    const g=arena(r.secret)
    beginWaves(g,d)
    const s=g.secret
    assert.equal(s.difficulty,d)
    for(let wave=1;wave<=10;wave++){
      let n=0,boss=0,elite=0
      for(let i=0;i<205&&s.completed<wave;i++){
        g.time+=.1;advanceSecret(g,.1)
        assert.ok(g.enemies.length<=40)
        for(const e of g.enemies){
          assert.equal(e.region,r.id)
          assert.equal(e.level,secretInfo(r,d).level)
          assert.ok(canWalk(g.map,e.x,e.y))
          n++
          if(e.boss&&e.guardian)boss++
          if(e.elite)elite++
        }
        g.enemies=[]
      }
      assert.ok(n>=10&&n<=32,n)
      if(wave===5)assert.ok(elite>0)
      assert.equal(boss,wave===10?1:0)
      assert.equal(s.completed,wave)
      assert.equal(g.p.potions,Math.min(3,wave))
      g.p.config.difficulty=(d+1)%3
      assert.equal(s.difficulty,d)
    }
    assert.ok(g.auto.active)
    g.time+=4.8;advanceSecret(g,.1)
    assert.equal(s.round,1)
    g.time+=.25;advanceSecret(g,.1)
    assert.equal(s.round,2)
    assert.equal(s.difficulty,(d+1)%3)
    assert.equal(s.wave,1)
    retryRound(g)
    assert.equal(g.secret.wave,1)
    assert.equal(g.secret.round,2)
  })
}
test('本轮结束即停不会继续生成，也不会自动升难度',()=>{
  const g=arena('gu')
  g.auto.stopAfterRound=true
  beginWaves(g,0)
  for(let i=0;i<420;i++){
    g.time+=.5
    advanceSecret(g,.5)
    g.enemies=[]
  }
  assert.equal(g.secret.round,1)
  assert.equal(g.secret.completed,10)
  assert.ok(g.secret.resting&&!g.auto.active)
})

test('清完第一批不空等，普通波之间不到一秒就能再接敌',()=>{
  for(const r of regions){
    const g=arena(r.secret)
    beginWaves(g,0)
    g.enemies=[]
    g.time=.4
    advanceSecret(g,1/30)
    assert.equal(g.enemies.length,4,r.realm)
    g.enemies=[]
    g.time=.8
    advanceSecret(g,1/30)
    assert.equal(g.secret.completed,1)
    g.time=1.6
    advanceSecret(g,1/30)
    assert.equal(g.secret.wave,2)
    assert.equal(g.enemies.length,6)
  }
})
test('聚灵谷第一批仍有人时也有援军，已站在竹径的角色不被贴身刷新',()=>{
  const g=arena('gu')
  beginWaves(g,0)
  Object.assign(g.hero,{x:24,y:16})
  g.time=2.5
  advanceSecret(g,1/30)
  assert.equal(g.enemies.length,10)
  for(const e of g.enemies.slice(6))assert.ok(Math.hypot(g.hero.x-e.x,g.hero.y-e.y)>=2)
})
test('第十波已结算，在休整最后一刻请求停挂仍不刷下一轮',()=>{
  const g=arena('gu')
  beginWaves(g,0)
  for(let i=0;i<420&&g.secret.completed!==10;i++){
    g.time+=.5
    g.enemies=[]
    advanceSecret(g,.5)
  }
  assert.equal(g.secret.completed,10)
  g.time=g.secret.delay
  g.auto.stopAfterRound=true
  advanceSecret(g,1/30)
  assert.equal(g.secret.round,1)
  assert.equal(g.enemies.length,0)
  assert.ok(g.secret.resting&&!g.auto.active)
})
test('问心台每重首通只结算一次，保留十八重、守阵和最后仙品',()=>{
  const g=arena('trial')
  g.auto.active=false
  for(let i=1;i<=18;i++){
    assert.ok(beginTrial(g))
    const t=g.trial
    assert.equal(t.floor,i)
    if(i===4)assert.ok(t.ward)
    const gain0=g.p.cultivation.essence
    for(let j=0;j<30;j++){
      g.time+=3.6
      g.enemies=[]
      tickTrial(g,3.6)
    }
    assert.ok(t.done)
    assert.equal(g.p.cultivation.essence,gain0+80+i*7)
    assert.equal(g.item.id,'trial-'+i)
    if(i%6===0)assert.ok(g.item.tier>=4)
  }
  assert.equal(g.p.cultivation.floors,18)
  assert.equal(g.item.tier,5)
  assert.ok(!beginTrial(g))
})

test('五处秘境从疗伤泉入场，首批敌人不直接叠在角色脚下',()=>{
  for(const r of regions){
    const g=arena(r.secret)
    Object.assign(g.hero,{x:24,y:34})
    beginWaves(g,0)
    assert.equal(g.enemies.length,6)
    for(const e of g.enemies)assert.ok(Math.hypot(g.hero.x-e.x,g.hero.y-e.y)>=5,r.realm+' '+e.kind)
  }
})
