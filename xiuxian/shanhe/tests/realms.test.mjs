import test from 'node:test'
import assert from 'node:assert/strict'
import {region,regions,location} from '../world.mjs'
import {sprites} from '../atlas.mjs'
import {dressing} from '../realm-art.mjs'

test('五处秘境有各自的标志性景物，泉畔不挡住入场人物和退路',()=>{
  const motifs={gu:'bamboo',ku:'redCliff',ta:'crystal',chao:'mushroom',yan:'boat'}
  for(const {secret} of regions){
    const m=region(secret),spring=location(m,'spring'),exit=location(m,'leave')
    const props=dressing(m)
    assert.ok(props.some(p=>p.type===motifs[m.id]))
    assert.deepEqual(dressing(m),props)
    for(const p of props){
      assert.ok(sprites[p.type]&&!p.solid)
      assert.ok(p.x>0&&p.x<m.width&&p.y>0&&p.y<m.height)
      for(const q of [spring,exit])assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>p.w*.5)
    }
  }
})
