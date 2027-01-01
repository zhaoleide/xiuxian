import test from 'node:test'
import assert from 'node:assert/strict'
import {region,location} from '../world.mjs'
import {camera} from '../scenery.mjs'
import {landscape} from '../landscape.mjs'

// Keep the buffers observable without relying on timings or a particular GPU.
test('只生成视口所需的地表纹理和色块，移动后按需补齐，原位绘制全部复用',t=>{
  const blocks=new Set()
  let textures=0
  const noop=()=>{}
  const context=new Proxy({
    createPattern(){textures++;return {setTransform:noop}},
    createRadialGradient(){return {addColorStop:noop}}
  },{get:(obj,k)=>obj[k]??noop})
  globalThis.document={createElement:()=>({
    getContext(name,opts){
      if(opts?.alpha===false)blocks.add(this)
      return context
    }
  })}
  globalThis.DOMMatrix=class {scale(){return this}}
  t.after(()=>{delete globalThis.document;delete globalThis.DOMMatrix})
  const m=region('he'),v=location(m,'village'),paint=landscape({})
  const seen=new Set()
  const ctx={drawImage:b=>seen.add(b)}
  const draw=x=>paint(ctx,camera(m,{x,y:v.y},1280,720))
  const first=draw(v.x)
  const n=blocks.size
  assert.ok(seen.size>0)
  assert.equal(blocks.size,seen.size)
  assert.ok(textures>0&&textures<=5,'出发时不用烘焙冰原、熔岩和海岛纹理')
  assert.deepEqual(draw(v.x),first)
  assert.equal(blocks.size,n)
  draw(v.x+18)
  assert.ok(blocks.size>n)
  assert.equal(blocks.size,seen.size)
})
