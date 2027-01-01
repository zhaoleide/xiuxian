import assert from 'node:assert/strict'
import test from 'node:test'
import {pixelCache,visibleBounds} from '../cells.mjs'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {poses} from '../poses.mjs'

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

test('全部动作图集在出包前已有每格的可见边界，战斗中无需读回图像',async()=>{
  const {crops,cropRevision}=await import('../frame-crops.mjs')
  const {frameBounds}=await import('../cells.mjs')
  const sha=createHash('sha256')
  assert.deepEqual(Object.keys(crops).sort(),Object.keys(poses).sort())
  for(const name of Object.keys(poses).sort()){
    const {size,frames}=poses[name]
    sha.update(await readFile(new URL('../assets/'+name+'.webp',import.meta.url)))
    assert.equal(atob(crops[name]).length,8*4*frames)
    for(let r=0;r<frames;r++)for(let d=0;d<8;d++){
      const [x,y,w,h]=frameBounds(name,d,r,size)
      assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=size&&y+h<=size&&w*h<size*size,name)
    }
  }
  assert.equal(cropRevision,sha.digest('hex').slice(0,12))
  assert.deepEqual(frameBounds('unknown',0,0,42),[0,0,42,42])
})
