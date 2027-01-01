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

test('怪物移动按路程驱动，原地不会跑步，同步追击有各自步相',async()=>{
  const {bestiary}=await import('../bestiary.mjs')
  for(const {kind} of bestiary){
    const e={kind,id:3,dir:0,moving:true,motion:{distance:.71}}
    assert.deepEqual(poseAt(e,.3),poseAt(e,.48),kind)
    const poses=new Set()
    for(let i=0;i<60;i++){
      e.motion.distance=i*.05
      poses.add(poseAt(e,1).row)
    }
    assert.ok(poses.size>=10,kind)
    assert.notEqual(poseAt({...e,id:4},1).row,poseAt(e,1).row,kind)
  }
})
test('怪物举手蓄力、出击、受击和恢复各有轮廓，眩晕不再做出攻击',async()=>{
  const {bestiary}=await import('../bestiary.mjs')
  for(const {kind} of bestiary){
    const e={kind,id:1,actionStart:0,actionEnd:1}
    const row=(action,time,extra={})=>poseAt({...e,action,...extra},time).row
    const wind=row('Windup',.91)
    assert.notEqual(wind,row('Windup',.05),kind)
    const hit=row('Pounce',.5)
    assert.notEqual(hit,wind,kind)
    assert.notEqual(row('Pounce',.97),hit,kind)
    assert.notEqual(row('Stunned',.5),hit,kind)
    assert.notEqual(row(null,2,{flash:2.1}),row(null,2),kind)
  }
})
test('模型不可用时，备用角色的跑步也按走过的距离推进',()=>{
  const hero={kind:'hero',moving:true,motion:{distance:.35}}
  assert.equal(poseAt(hero,0).row,poseAt(hero,.25).row)
  const a=poseAt(hero,.25)
  hero.motion.distance+=1.16
  assert.notEqual(a.row,poseAt(hero,.25).row)
})
