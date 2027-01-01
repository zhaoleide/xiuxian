// Optional long check with manually arranged endgame builds. Unlike the
// standard comparison against wild camps, this measures a single arena,
// including cooldowns, actual damage sources and periodic save/restore.
import {strict as assert} from 'node:assert'
import {traveller} from './soak.mjs'
import {step,startSecret,toggleAuto,toSave} from '../game.mjs'
import {encodeProfile,parseProfile} from '../profile.mjs'
import {location} from '../world.mjs'
import {skill} from '../skills.mjs'

const loadouts={
  sword:['s1','s0','s5','s9','s3','s11'],
  thunder:['t2','t0','t5','t9','t3','t11']
}
for(const [school,slots] of Object.entries(loadouts)){
  const g=traveller(4,school,810),gate=location(g.map,g.map.secret)
  assert.equal(g.p.level,45)
  Object.assign(g.p.builds[school],{slots,priority:[2,3,1,0,5,4]})
  Object.assign(g.hero,{x:gate.x,y:gate.y})
  assert.ok(startSecret(g,0)&&toggleAuto(g))
  const hits=new Set(),cooldowns=new Map(),counts={}
  const strike=g.hit
  g.hit=(e,amount,src)=>{
    const damage=strike(e,amount,src)
    if(damage>0)hits.add(src)
    return damage
  }
  let longest=0,lastKill=0,peak=0
  for(let i=1;i<=3600*30;i++){
    const before=g.auto.kills
    step(g,1/30)
    assert.ok(g.auto.active&&!g.respawn,g.auto.reason||'战败')
    if(g.auto.kills!==before)lastKill=g.time
    peak=Math.max(peak,g.enemies.length)
    longest=Math.max(longest,g.time-lastKill)
    for(const id of slots){
      const ready=g.hero.cooldowns[id]
      if(ready>g.time&&ready!==cooldowns.get(id)){
        const name=skill(id).name
        counts[name]=(counts[name]||0)+1
        cooldowns.set(id,ready)
      }
    }
    if(i%(300*30)===0){
      const copy=parseProfile(encodeProfile(toSave(g)))
      assert.equal(copy.inventory.length+copy.overflow.length,g.auto.items+1)
      assert.deepEqual(copy.builds[school],g.p.builds[school])
      assert.equal(copy.level,g.p.level)
    }
  }
  assert.ok(peak<=40&&longest<90)
  for(const id of slots){
    if(skill(id).type==='群攻')assert.ok(hits.has(id),skill(id).name)
  }
  const waves=(g.secret.round-1)*10+g.secret.completed
  console.log(school,JSON.stringify({level:g.p.level,kills:g.auto.kills,waves,items:g.auto.items,peak,counts}))
}
