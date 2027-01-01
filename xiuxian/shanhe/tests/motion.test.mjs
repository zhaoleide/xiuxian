import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,step,manual,toSave} from '../game.mjs'
import {rng} from '../world.mjs'

async function setup(){
  const {createMotion}=await import('../motion.mjs')
  const g=createGame(undefined,rng(56))
  const motion=createMotion()
  g.hero.dir=0
  motion.track(g)
  return {motion,g,h:g.hero}
}
const close=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
const tick=g=>step(g,1/30)

test('同一逻辑步内人物、目标和镜头连续移动，画面不会改写战斗和存档',async()=>{
  const {motion,g,h}=await setup()
  const x=h.x,y=h.y
  g.input.dx=1
  const target={x:x+2,y,hp:12,dir:0,kind:'wolf'}
  tick(g)
  g.enemies=[target];g.hover=g.target=target
  motion.track(g)
  target.x+=.1
  g.time+=1/30
  h.x+=.1
  const snapshot=JSON.stringify([h,g.enemies,toSave(g)])
  const a=motion.sample(g,0),b=motion.sample(g,.5),c=motion.sample(g,1)
  close(b.scene.hero.x,h.x-.05)
  close(b.scene.target.x,x+2.05)
  assert.equal(b.scene.hover,b.scene.enemies[0])
  assert.equal(b.scene.target,b.scene.enemies[0])
  assert.ok(a.focus.x<b.focus.x&&b.focus.x<c.focus.x)
  close(b.scene.time,g.time-1/60)
  assert.equal(snapshot,JSON.stringify([h,g.enemies,toSave(g)]))
  assert.deepEqual(motion.sample(g,.5).scene.hero,b.scene.hero)
})
test('步相跟随实际移动距离，停下不继续走，反向有中间姿态且镜头收稳',async()=>{
  const {motion,g,h}=await setup()
  function move(distance){
    h.x+=distance;h.moving=!!distance;g.time+=1/30
    return motion.sample(g).scene.hero.motion
  }
  const a=move(.1),b=move(.05),c=move(.1)
  close(2*(b.distance-a.distance),c.distance-b.distance)
  for(let i=0;i<9;i++)move(.1)
  h.dir=Math.PI
  const turn=move(-.1)
  assert.ok(Math.abs(turn.yaw)>0&&Math.abs(turn.yaw)<Math.PI*.85)
  const stop=move(0)
  assert.ok(stop.run>0&&stop.run<turn.run)
  for(let i=0;i<26;i++)move(0)
  const rest=move(0)
  close(rest.distance,stop.distance)
  assert.ok(rest.run<.01)
  close(motion.sample(g).focus.x,h.x,.01)
})
test('越境、原地传送与重新读档不会把沿途画面拉过来',async()=>{
  const {motion,g,h}=await setup()
  h.x+=7;g.time+=1/30
  close(motion.sample(g,.25).scene.hero.x,h.x)
  g.epoch++;h.x+=1;g.time+=1/30
  close(motion.sample(g,.25).focus.x,h.x)
  const fresh=createGame()
  close(motion.sample(fresh,.2).focus.x,fresh.hero.x)
  fresh.time+=8;fresh.hero.y+=2
  close(motion.sample(fresh,.1).scene.hero.y,fresh.hero.y)
})
test('巡逻者在两次村庄扫描之间前进，驻足时双脚停止',async()=>{
  const {motion,g,h}=await setup(),n=g.npcs.find(a=>a.origin)
  h.x=n.x;h.y=n.y
  g.time=1;motion.track(g)
  n.x+=.25;n.moving=true;n.dir=0
  const positions=[]
  for(let i=0;i<8;i++){
    g.time+=1/30
    positions.push(motion.sample(g).scene.npcs[g.npcs.indexOf(n)].x)
  }
  assert.ok(positions[0]<n.x-.15)
  assert.ok(positions[7]>n.x-.04)
  assert.ok(positions.every((x,i)=>!i||positions[i-1]<x))
})
test('施法过了释放时刻仍能辨认是哪一招，不能污染行记',async()=>{
  const g=createGame()
  assert.ok(manual(g,'s0',{x:g.hero.x+4,y:g.hero.y}))
  step(g,.3)
  assert.equal(g.hero.castLight,null)
  assert.equal(g.hero.actionId,'s0')
  assert.equal(toSave(g).actionId,undefined)
})
test('闪身、突刺时人物和镜头循着冲刺前进，瞬时落点、伤害和冷却保持原值',async()=>{
  const {makeBuilds,setSlot}=await import('../skills.mjs')
  const {makeEnemy}=await import('../bestiary.mjs')
  for(const id of ['s4','s8','s10','t8']){
    const {motion,g,h}=await setup()
    g.p.level=45;g.p.builds=makeBuilds(45)
    if(id==='t8')g.p.school='thunder'
    if(id!=='s4')setSlot(g,5,id)
    g.refresh()
    const x=h.x,end={x:x+4,y:h.y}
    if(id==='s8')h.marks=[{...end,until:4}]
    if(id==='s4'){
      const e=makeEnemy('wolf','m1',end,4)
      g.enemies.push(e)
      e.rootUntil=3
    }
    assert.ok(manual(g,id,end),id)
    for(let i=0;i<7&&h.x===x;i++){tick(g);motion.track(g)}
    const target=h.x
    assert.ok(target>x+1.3,id)
    const xs=[],cx=[]
    for(let i=0;i<6;i++){
      const saved=JSON.stringify([h,g.enemies])
      const view=motion.sample(g,.5)
      assert.equal(JSON.stringify([h,g.enemies]),saved)
      xs.push(view.scene.hero.x)
      cx.push(view.focus.x)
      tick(g);motion.track(g)
    }
    assert.ok(xs.filter(t=>t>x+.01&&t<target-.01).length>=2,[id,x,xs,target])
    assert.ok(cx.every((v,i)=>!i||v>=cx[i-1]-.0001),id+' '+cx)
    assert.ok(xs.every(v=>v<=target+.01))
    close(xs.at(-1),target)
    assert.equal(motion.sample(g).scene.footfalls.length,0)
  }
})
test('伤害、受击与倒下在命中帧交接，上一帧不抢亮或闪空',async()=>{
  const {motion,g,h}=await setup()
  const e={x:h.x+1,y:h.y,dir:1.2,hp:70,kind:'wolf',id:'m1',moving:true}
  g.enemies=[e];g.time+=1/30
  motion.track(g)
  g.time+=1/30
  e.hp=42;e.flash=g.time+.13
  const before=motion.sample(g,.5).scene.enemies[0]
  assert.equal(before.hp,70)
  assert.ok(!before.flash)
  assert.equal(motion.sample(g).scene.enemies[0].hp,42)
  g.time+=1/30
  e.hp=0;g.enemies=[]
  g.effects=[{kind:'death',rig:'wolf',dir:e.dir,x:e.x,y:e.y,start:g.time,duration:.42}]
  const last=motion.sample(g,.5)
  assert.equal(last.scene.enemies.length,1)
  assert.equal(last.scene.enemies[0].hp,42)
  assert.equal(last.positions.has(e),false)
  assert.equal(motion.sample(g).scene.enemies.length,0)
  assert.equal(g.enemies.length,0)
  assert.equal(e.hp,0)
})
