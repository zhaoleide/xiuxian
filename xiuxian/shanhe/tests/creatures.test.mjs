import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {creatureKinds,creatureShape} from '../art/creatures.mjs'
import {poses,poseAt} from '../poses.mjs'

// Test the projected positions before baking. Across the eight 45-degree
// camera angles, the furthest horizontal or depth coordinate is the maximum
// of either axis and either diagonal.
const eyeY=Math.cos(.667),eyeZ=Math.sin(.667)
function margin(part,pose){
  const p=part.geometry.attributes.position.array,m=part.matrixWorld.elements
  let gap=Infinity
  for(let i=0;i<p.length;i+=3){
    const a=p[i],b=p[i+1],c=p[i+2]
    const x=Math.abs(a*m[0]+b*m[4]+c*m[8]+m[12])
    const y=a*m[1]+b*m[5]+c*m[9]+m[13]
    const z=Math.abs(a*m[2]+b*m[6]+c*m[10]+m[14])
    const extent=Math.max(x,z,(x+z)*Math.SQRT1_2)
    const top=pose.span*pose.foot-y*eyeY
    gap=Math.min(gap,pose.span*.5-extent,top-extent*eyeZ,pose.span-top-extent*eyeZ)
  }
  return gap*pose.size/pose.span
}

test('三十八个新敌人模型能行走和攻击，关节变换有效',()=>{
  assert.equal(new Set(creatureKinds).size,38)
  const clipped=[]
  for(const kind of creatureKinds){
    const shape=creatureShape(kind)
    const transforms=[]
    for(let f=0;f<23;f++){
      shape.frame(f)
      shape.body.updateWorldMatrix(false,true)
      const sample=[]
      let space=Infinity
      shape.body.traverse(part=>{
        if(!part.isMesh)return
        assert.ok(part.matrixWorld.elements.every(Number.isFinite))
        sample.push(...part.matrixWorld.elements)
        space=Math.min(space,margin(part,poses[kind]))
      })
      if(space<1)clipped.push([kind,f,space])
      assert.ok(sample.length>=16,kind)
      transforms.push(sample.map(v=>Math.round(v*1000)).join(' '))
    }
    for(const rows of [transforms.slice(1,13),transforms.slice(13,20),[transforms[0],...transforms.slice(20)]]){
      assert.equal(new Set(rows).size,rows.length,kind+' repeated poses')
    }
  }
  assert.deepEqual(clipped,[])
})
test('四十种怪物的动作图集与朝向匹配，能显示攻击帧',async()=>{
  for(const kind of ['wolf','horn',...creatureKinds]){
    const cfg=poses[kind],pose=poseAt({kind,dir:0,actionEnd:1,actionStart:0},.8)
    assert.ok(cfg&&pose.row>=16&&pose.row<=18,kind)
    assert.equal(cfg.frames,23,kind)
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
test('双足追击时同侧手脚交替，支撑脚按怪物实际步幅踩稳',()=>{
  for(const kind of ['bandit','archer','shaman','golem','magma','ape','yeti']){
    const {body,frame}=creatureShape(kind)
    const foot=body.getObjectByName('BootR'),arm=body.getObjectByName('ArmR')
    assert.ok(foot&&arm,kind)
    const stride=kind==='magma'||kind==='ape'?2.5:1.72
    const contact=[],height=[],hands=[]
    for(let row=1;row<=5;row++){
      frame(row)
      body.updateWorldMatrix(false,true)
      const f=foot.matrixWorld.elements,a=arm.matrixWorld.elements
      contact.push(f[14]+(row-1)*stride/12)
      height.push(f[13])
      hands.push(a[14]-a[6]*.46)
    }
    const span=values=>Math.max(...values)-Math.min(...values)
    assert.ok(span(contact)<.04,kind+' slide '+contact)
    assert.ok(span(height)<.04,kind+' height '+height)
    assert.ok(hands.at(-1)>hands[0]+.12,kind+' arms '+hands)
  }
})
