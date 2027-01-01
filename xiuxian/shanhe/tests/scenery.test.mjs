import test from 'node:test'
import assert from 'node:assert/strict'
import {region,regions,location} from '../world.mjs'
import {decorations,camera,project,unproject} from '../scenery.mjs'
import {sprites} from '../atlas.mjs'
import {dist} from '../path.mjs'

test('地表分区稳定，所有可绘制景物有对应美术资源',()=>{
  for(const spec of [...regions,...regions.map(r=>({id:r.secret})),{id:'trial'}]){
    const m=region(spec.id)
    for(const a of m.props)assert.ok(sprites[a.type],a.type)
    for(const p of m.pois){
      const ix=Math.floor(p.x/16),iy=Math.floor(p.y/16),items=decorations(m,ix,iy)
      assert.deepEqual(items,decorations(m,ix,iy))
      for(const a of items)assert.ok(sprites[a.type],a.type)
    }
  }
})
test('平地、桥面与城头鼠标拾取可逆',()=>{
  const m=region('he')
  for(const id of ['stoneBridge','parapet','village','gu']){
    const center=location(m,id), c=camera(m,center,1280,720)
    const q=project(c,center)
    assert.ok(dist(unproject(c,q),center)<.1,id)
  }
})
