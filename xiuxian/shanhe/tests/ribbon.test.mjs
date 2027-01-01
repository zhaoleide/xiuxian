import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bodyPose} from '../choreography.mjs'
import {projectJoint} from '../stage-light.mjs'

test('挥剑前后拖光消退，三段出剑时轨迹末点跟随当前剑尖',async()=>{
  const {bladePath}=await import('../blade-path.mjs')
  for(const step of [1,2,3]){
    const a={kind:'hero',actionId:'basic',dir:.28,action:'Slash'+step,actionStart:1,actionEnd:1.4}
    assert.equal(bladePath(a,1.01,52).length,0)
    assert.equal(bladePath(a,1.39,52).length,0)
    const arc=bladePath(a,1.174,52)
    assert.ok(arc.length>4)
    const tip=projectJoint(bodyPose(a,1.174),'Tip',52)
    assert.ok(Math.hypot(tip.x-arc.at(-1).x,tip.y-arc.at(-1).y)<.1)
    assert.ok(Math.hypot(tip.x-arc[0].x,tip.y-arc[0].y)>14)
  }
})
test('怪物受击沿来袭方向短暂后仰并复位，首领受力较轻',async()=>{
  const {reaction}=await import('../blade-path.mjs')
  const e={x:2,y:-1,flash:1.13}
  const h={x:0,y:0}
  const b=reaction(e,h,1.05)
  assert.ok(b.x>.02&&b.y<0&&b.x<.19)
  assert.ok(reaction({...e,boss:true},h,1.05).x<b.x)
  assert.equal(reaction(e,h,1.26),null)
})
test('踏风残影沿已经走到的路径复用真人物姿势，不在目的地提前出现',async()=>{
  const {afterimages}=await import('../actors.mjs')
  const calls=[],drawn=[]
  const ctx={save(){},restore(){},drawImage(tile,sx,sy,w,h,x,y){drawn.push([tile,x,y])}}
  const images={figure(a,g,u){
    calls.push({a,time:g.time})
    return {tile:calls.length,pixels:u,sx:0,sy:0,sw:1,sh:1,ox:0,oy:0,pose:{}}
  },get(){throw Error('loaded old hair or sword for a ghost')}}
  const cam={u:60,ox:0,oy:0,m:{mode:'secret',cities:[],ramps:[],bridges:[]}}
  const dash={kind:'dash',id:'dodge',x:2,y:2,tx:5,ty:2,start:0,duration:.3}
  const g={time:.14,hero:{kind:'hero',x:3.37,y:2,action:'Dodge',actionId:'dodge'},effects:[dash],p:{school:'sword'}}
  afterimages(ctx,cam,images,g)
  assert.ok(calls.length>0)
  assert.ok(drawn.every(([,x])=>x<3.37*60))
  const n=calls.length
  afterimages(ctx,cam,images,g)
  assert.equal(n,calls.length)
  assert.ok(calls.every(({a})=>a.kind==='hero'&&a.action==='Dodge'))
  g.time=.26;g.hero.x=4.89
  afterimages(ctx,cam,images,g)
  assert.ok(calls.length>n&&calls.length<=4)
  assert.equal(new Set(calls.map(v=>v.time)).size,calls.length)
})
