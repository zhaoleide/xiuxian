// Sweep the actual non-boss camps, including the outskirts of each region.
// Standalone long check. No changes to aggro, damage, monster HP or potions.
import assert from 'node:assert/strict'
import {step,toggleAuto} from '../game.mjs'
import {makeBuilds} from '../skills.mjs'
import {regions} from '../world.mjs'
import {traveller} from './soak.mjs'

for(const match of [false,true]){
  const summary={level:match?'camp':'region',runs:0,active:0,defeats:0,retreats:0,
    longestChase:0,longestDry:0,smallestKillCount:Infinity}
  for(const i of regions.keys()){
    const {camps}=traveller(i,'sword',810).map
    for(const camp of camps)if(!camp.boss)for(const school of ['sword','thunder']){
      const g=traveller(i,school,810)
      if(match){
        g.p.level=camp.level
        g.p.builds=makeBuilds(camp.level)
        g.refresh()
        g.hero.hp=g.hero.maxHp
      }
      Object.assign(g.hero,{x:camp.x,y:camp.y})
      assert.ok(toggleAuto(g))
      const where=camp.id+' '+school+' level '+g.p.level
      let chasing=0,dry=0
      for(let j=0;j<45*30;j++){
        const before=g.auto.kills
        step(g,1/30)
        const {hero:h,auto:a}=g
        assert.ok(!h.roll&&h.action!=='Dodge',where)
        if(!a.active)break
        chasing=h.moving&&!h.action&&a.route?.target!==a.anchor?chasing+1:0
        dry=before===a.kills?dry+1:0
        summary.longestChase=Math.max(summary.longestChase,chasing/30)
        summary.longestDry=Math.max(summary.longestDry,dry/30)
        assert.ok(chasing<6*30&&dry<25*30,where)
      }
      summary.runs++
      assert.ok(g.auto.kills>0,where)
      summary.smallestKillCount=Math.min(summary.smallestKillCount,g.auto.kills)
      if(g.auto.active)summary.active++
      else if(g.auto.reason.startsWith('野外战败'))summary.defeats++
      else if(g.auto.reason.startsWith('伤药用尽'))summary.retreats++
      else assert.fail(where+' '+g.auto.reason)
    }
  }
  console.log(JSON.stringify(summary))
}
