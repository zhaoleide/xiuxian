import assert from 'node:assert/strict'
import test from 'node:test'
import {pixelCache,visibleBounds} from '../cells.mjs'

test('图集中透明边缘裁剪保留薄像素、四角与一圈插值余量',()=>{
  const v=new Uint8ClampedArray(10*10*4)
  assert.equal(visibleBounds(v,10,10),null)
  v[(34*4)+3]=1;v[75*4+3]=50
  assert.deepEqual(visibleBounds(v,10,10),[3,2,4,7])
  v[3]=1;v[99*4+3]=1
  assert.deepEqual(visibleBounds(v,10,10),[0,0,10,10])
})
test('图像缓存按总像素限制，命中续期，过大图像不挤走常用帧',()=>{
  const cache=pixelCache(128)
  const make=()=>({width:8,height:8})
  const first=cache('a',make),second=cache('b',make)
  assert.equal(cache('a',make),first)
  cache('c',make)
  assert.equal(cache('a',make),first)
  cache('d',()=>({width:12,height:12}))
  assert.equal(cache('a',make),first)
  assert.notEqual(cache('b',make),second)
})
