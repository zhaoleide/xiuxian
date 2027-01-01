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

test('高处靠北边沿点击仍然选中桥面或马道',()=>{
  const m=region('he')
  for(const point of [{x:215,y:433},{x:320,y:325},{x:468,y:258}]){
    const cam=camera(m,point,1280,720)
    assert.ok(dist(unproject(cam,project(cam,point)),point)<.01,JSON.stringify(point))
  }
})
test('720p 至 4K，靠边和缩放都让地图完整覆盖视口',()=>{
  for(const id of ['he','gu']){
    const m=region(id)
    for(const w of [1280,2560,3840]){
      for(const k of [.65,1,1.5]){
        for(const p of [{x:1,y:1},{x:1,y:m.height-1},{x:m.width-1,y:m.height-1}]){
          const c=camera(m,p,w,w*9/16,k)
          assert.ok(c.ox<=.01&&c.oy<=.01)
          const edge=project(c,{x:m.width,y:m.height},0)
          assert.ok(edge.x>=w-.01&&edge.y>=c.h-.01)
        }
      }
    }
  }
})

test('4K 最远缩放下地块缓存包含相邻预取区，第二帧不分配新地块',async()=>{
  const {landscape}=await import('../landscape.mjs')
  let made=0
  const gradient={addColorStop(){}},pattern={setTransform(){}}
  const fake=new Proxy({createRadialGradient:()=>gradient,createPattern:()=>pattern},{get:(t,k)=>t[k]??(()=>{})})
  const old=globalThis.document,matrix=globalThis.DOMMatrix
  globalThis.document={createElement:()=>{made++;return {getContext:()=>fake}}}
  globalThis.DOMMatrix=class {scale(){return this}}
  try{
    const m=region('he')
    const draw=landscape({})
    const c=camera(m,location(m,'village'),3840,2160,.65)
    draw(fake,c)
    const first=made
    draw(fake,c)
    assert.ok(first>0)
    assert.equal(made,first)
  }finally{
    globalThis.document=old
    globalThis.DOMMatrix=matrix
  }
})

test('石桥与马道北线的半格边缘可精确拾取',()=>{
  const m=region('he')
  for(const p of [{x:215,y:432},{x:320,y:322.5}]){
    const c=camera(m,p,1536,864)
    assert.ok(dist(unproject(c,project(c,p)),p)<.001)
  }
})
test('戈壁可通行的景物不会复用实体石崖',()=>{
  const m=region('sha')
  for(let i=0;i<12;i++)
    assert.ok(!decorations(m,i,i).some(p=>p.type==='redCliff'))
})
