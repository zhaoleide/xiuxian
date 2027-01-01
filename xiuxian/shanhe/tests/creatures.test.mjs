import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {creatureKinds,creatureShape} from '../art/creatures.mjs'
import {poses,poseAt} from '../poses.mjs'

test('三十八个新敌人模型能行走和攻击，关节变换有效',()=>{
  assert.equal(new Set(creatureKinds).size,38)
  for(const kind of creatureKinds){
    const shape=creatureShape(kind)
    const transforms=new Set()
    for(const f of [0,1,3,6,7]){
      shape.frame(f)
      shape.body.updateWorldMatrix(false,true)
      const sample=[]
      shape.body.traverse(part=>{
        if(!part.isMesh)return
        assert.ok(part.matrixWorld.elements.every(Number.isFinite))
        sample.push(...part.matrixWorld.elements)
      })
      assert.ok(sample.length>=16,kind)
      transforms.add(sample.join(' '))
    }
    assert.ok(transforms.size>=3,kind)
  }
})
test('动作图集与朝向匹配，能显示攻击帧',async()=>{
  for(const kind of creatureKinds){
    const cfg=poses[kind],pose=poseAt({kind,dir:0,actionEnd:1,actionStart:0},.8)
    assert.ok(cfg&&pose.row>=6,kind)
    const f=await readFile(new URL('../assets/'+kind+'.webp',import.meta.url))
    assert.equal(f.toString('ascii',8,12),'WEBP')
    assert.equal(f.readUintLE(24,3)+1,cfg.size*8)
    assert.equal(f.readUintLE(27,3)+1,cfg.size*cfg.frames)
  }
})

test('公共动作、出生地与其他地区分开加载，切图后释放旧怪物',async()=>{
  const {roster,loadCharacters}=await import('../actors.mjs')
  assert.deepEqual(roster('sha').length,21)
  assert.ok(roster('he').includes('wolf')&&!roster('he').includes('dragon'))
  const seen=[]
  const images=await loadCharacters(()=>{},'he',async path=>{seen.push(path);return {path}})
  const before=seen.length
  await images.ensure('he')
  assert.equal(seen.length,before)
  await images.ensure('xue')
  assert.equal(seen.length,before+8)
  assert.ok(images.get('ape')&&!images.get('wolf')&&images.get('hero-Run'))
})

test('区域切换中四十种战斗单位与可加载的美术表顺序一致',async()=>{
  const {bestiary}=await import('../bestiary.mjs')
  const {localKinds}=await import('../fauna.mjs')
  const {loadCharacters}=await import('../actors.mjs')
  const loaded=await loadCharacters(()=>{},'he',async file=>file)
  for(const region of ['he','sha','ze','xue','hai','he']){
    await loaded.ensure(region)
    const list=bestiary.filter(e=>e.region===region).map(e=>e.kind)
    assert.deepEqual(localKinds(region),list)
    for(const kind of list){
      assert.equal(loaded.get(kind),'assets/'+kind+'.webp')
      const load=poseAt({kind,action:'Windup',actionEnd:2},1)
      const strike=poseAt({kind,action:'Pounce',actionEnd:2},1.25)
      assert.notEqual(load.row,strike.row,kind)
    }
  }
})
