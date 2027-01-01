import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {poses,poseAt} from '../poses.mjs'

test('八方向人物不同动作和循环帧正确，运行不请求未生成的图集',async()=>{
  assert.equal(poseAt({kind:'hero',dir:Math.PI/2,moving:true},.05).column,2)
  assert.equal(poseAt({kind:'hero',dir:-Math.PI/2,moving:true},.05).column,6)
  const a={kind:'hero',dir:.1,action:'Slash3',actionStart:10,actionEnd:10.4}
  assert.equal(poseAt(a,10.02).sheet,'hero-Slash3')
  assert.equal(poseAt(a,10.41).sheet,'hero-Idle')
  for(const name of ['Idle','Run','Slash1','Slash2','Slash3','Hurt','Cast','Dodge']){
    const key='hero-'+name
    assert.ok(poses[key].frames>=5)
    const f=await readFile(new URL('../assets/'+key+'.webp',import.meta.url))
    assert.equal(f.toString('ascii',8,12),'WEBP')
    assert.equal(f.readUintLE(24,3)+1,poses[key].size*8)
    assert.equal(f.readUintLE(27,3)+1,poses[key].size*poses[key].frames)
  }
})
