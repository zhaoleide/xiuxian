import {test} from 'node:test'
import assert from 'node:assert/strict'
import {skills} from '../skills.mjs'
const hero={kind:'hero',dir:0}
function run(distance){
  return {...hero,moving:true,motion:{run:1,distance,yaw:0,speed:3.46,sway:1,bank:0,twist:0,brake:0}}
}
test('跑步支撑脚锁在同一块地面，左右脚交替离地且鞋底不穿地',async()=>{
  const {bodyPose}=await import('../choreography.mjs')
  const step=d=>bodyPose(run(d),d/3.46)
  const a=step(.14),b=step(.67)
  const worldFoot=(body,d)=>d-body.bones.BootR.o[1]*body.scale
  assert.ok(Math.abs(worldFoot(a,.14)-worldFoot(b,.67))<.014)
  let left=false,right=false
  for(let i=0;i<150;i++){
    const {BootL:l,BootR:r}=step(i*.02).bones
    left||=l.o[2]>.27&&r.o[2]<.10
    right||=r.o[2]>.27&&l.o[2]<.10
    assert.ok(Math.min(l.o[2],r.o[2])>=.085)
  }
  assert.ok(left&&right)
})
test('二十四式与三段剑招中关节长度保持不变，施法动作随前摇和流派变化',async()=>{
  const {bodyPose}=await import('../choreography.mjs')
  const forms=[]
  for(const move of [...skills,...[1,2,3].map(i=>({id:'basic',action:'Slash'+i,windup:.17}))]){
    const action=move.action||'Cast'
    const actor={...hero,actionId:move.id,action,actionStart:1,actionEnd:1+(action==='Cast'?Math.max(.6,move.windup+.14):.4)}
    for(let n=0;n<21;n++){
      const pose=bodyPose(actor,1+n*(actor.actionEnd-1)/20)
      const b=pose.bones
      for(const [first,next,len] of [['UpperL','LowerL',.315],['LowerL','FistL',.34],['ThighR','ShinR',.45],['ShinR','BootR',.45],['Blade','Tip',1.075]]){
        const d=Math.hypot(...b[first].o.map((x,i)=>x-b[next].o[i]))
        assert.ok(Math.abs(d-len)<.0005,move.id+' '+first+' '+d)
      }
      for(const bone of Object.values(b))assert.ok(bone.r.every(Number.isFinite))
    }
    const release=bodyPose(actor,1+move.windup).bones
    forms.push([release.FistL.o,release.Tip.o].flat().map(x=>Math.round(x*8)).join())
  }
  assert.ok(new Set(forms).size>=9)
  assert.equal(new Set(forms.slice(-3)).size,3)
})
test('静止呼吸落在肩和衣带上，原地待机不移动靴子，同一时刻重绘一致',async()=>{
  const {bodyPose}=await import('../choreography.mjs')
  const a=bodyPose(hero,.1),b=bodyPose(hero,.69)
  assert.deepEqual(a,bodyPose(hero,.1))
  assert.notDeepEqual(a.bones.Silk.r,b.bones.Silk.r)
  assert.notDeepEqual(a.bones.Head.o,b.bones.Head.o)
  for(const name of ['BootL','BootR'])for(let i=0;i<3;i++)assert.ok(Math.abs(a.bones[name].o[i]-b.bones[name].o[i])<.001)
})
test('无移动字段的村民和木桩附近的主角都必须能落到画面内',async()=>{
  const {createMotion}=await import('../motion.mjs')
  const {createGame}=await import('../game.mjs')
  const {bodyPose}=await import('../choreography.mjs')
  const g=createGame(),motion=createMotion()
  for(let i=0;i<3;i++){
    const scene=motion.sample(g).scene
    for(const a of scene.npcs.filter(n=>n.kind!=='post').concat(scene.hero)){
      const b=bodyPose(a,scene.time).bones
      assert.ok(b.Hip.o.every(Number.isFinite),a.kind)
    }
    g.time+=1/30
  }
})
test('向下劈砍时剑尖不穿过地面',async()=>{
  const {bodyPose}=await import('../choreography.mjs')
  for(const s of skills.filter(s=>s.type!=='身法')){
    const a={...hero,action:'Cast',actionId:s.id,actionStart:0,actionEnd:Math.max(.6,s.windup+.14)}
    for(let i=0;i<60;i++){
      const p=bodyPose(a,i/60*a.actionEnd)
      assert.ok(p.bones.Tip.o[2]>=.008,s.id+' '+p.bones.Tip.o[2])
    }
  }
})
test('连续走动的落脚痕留在地表，停步后消散，跨境清空',async()=>{
  const {createMotion}=await import('../motion.mjs')
  const {createGame,step}=await import('../game.mjs')
  const motion=createMotion(),g=createGame()
  g.hero.dir=0;g.input.dx=1
  motion.track(g)
  function frames(n){
    for(let i=0;i<n;i++){step(g,1/30);motion.track(g)}
    return motion.sample(g).scene.footfalls
  }
  const steps=frames(23)
  assert.ok(steps?.length>=2)
  const last=steps.at(-1)
  assert.ok((steps.at(-2).y-457)*(last.y-457)<0)
  assert.ok(frames(3).some(p=>p.x===last.x&&p.y===last.y))
  g.input.dx=0
  assert.equal(frames(40).length,0)
  g.input.dx=1;frames(15)
  g.epoch++
  assert.equal(frames(1).length,0)
})
test('光源照到衣袖和地面时遵循距离和区域，暗处不残留',async()=>{
  const {lighting}=await import('../stage-light.mjs')
  const h={x:20,y:20},source={type:'fire',x:22,y:20}
  const day=lighting('he',h,[],0)
  assert.ok(lighting('he',h,[source],0).warm>day.warm)
  assert.equal(lighting('he',h,[{...source,x:36}],0).warm,day.warm)
  assert.ok(lighting('xue',h,[],0).cool>day.cool)
  assert.ok(lighting('he',h,[{type:'willow',x:20,y:21,w:6}],0).shade>day.shade)
})
test('陆铁匠的锤头随右手起落，走过商铺时不会在手里切出佩剑',async()=>{
  const {bodyPose}=await import('../choreography.mjs')
  const smith={kind:'smith',dir:0,x:116,id:'smith'}
  const positions=[]
  for(let i=0;i<=84;i++){
    const {bones}=bodyPose(smith,i/30)
    assert.ok(bones.Hammer)
    const reach=Math.hypot(...bones.Hammer.o.map((q,i)=>q-bones.FistR.o[i]))
    assert.ok(reach>.37&&reach<.54)
    positions.push(bones.Hammer.o[2])
  }
  assert.ok(Math.max(...positions)-Math.min(...positions)>.6)
  assert.equal(bodyPose({kind:'trader'},1).bones.Hammer,undefined)
})
test('按键发生在两次时钟更新之间时，攻击转身仍从上一姿态开始',async()=>{
  const {createMotion}=await import('../motion.mjs')
  const {createGame,manual,step}=await import('../game.mjs')
  const g=createGame(),m=createMotion()
  const h=g.hero
  h.dir=0;m.track(g)
  assert.ok(manual(g,'basic',{x:h.x-1,y:h.y}))
  assert.ok(Math.abs(m.sample(g,.4).scene.hero.dir)<1)
  for(let i=0;i<6;i++){step(g,1/30);m.track(g)}
  assert.ok(Math.cos(m.sample(g).scene.hero.dir)<-.98)
})
test('铁匠面前的砧面固定；锤底两次准确落在砧上，休息时略抬，不能砸入地面',async()=>{
  const {bodyPose,jointPoint}=await import('../choreography.mjs')
  const {projectJoint}=await import('../stage-light.mjs')
  const smith={kind:'smith',x:116,y:455}
  let position,previous=false,hits=0
  for(let i=0;i<252;i++){
    const p=bodyPose({...smith,dir:Math.sin(i*.22)*3},i/60)
    assert.ok(p.bones.Anvil)
    const q=projectJoint(p,'Anvil',64)
    position??=q
    assert.deepEqual(q,position)
    const head=jointPoint(p.bones.Hammer,[0,0,-.218])
    const gap=head[2]-p.bones.Anvil.o[2]
    assert.ok(gap>-.005)
    if(gap<.005){
      if(!previous)hits++
      assert.ok(Math.hypot(...head.map((v,k)=>v-p.bones.Anvil.o[k]))<.018)
    }
    previous=gap<.005
  }
  assert.equal(hits,2)
})
test('闲置与脚步、出手的交界处，手掌不会突然切换位置',async()=>{
  const {bodyPose}=await import('../choreography.mjs')
  const p=bodyPose(hero,.54).bones.FistL.o
  for(const a of [{motion:{run:.00001}},{action:'Slash1',actionStart:.54-.00001,actionEnd:.94}]){
    const q=bodyPose({...hero,...a},.54).bones.FistL.o
    assert.ok(Math.hypot(...p.map((v,k)=>v-q[k]))<.002)
  }
})
