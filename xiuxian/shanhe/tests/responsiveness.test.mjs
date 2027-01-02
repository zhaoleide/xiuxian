import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,manual,triggerManual,cancelRecovery,step,toSave} from '../game.mjs'
import {rng} from '../world.mjs'
import {landscape} from '../landscape.mjs'
import {createPortraits} from '../portrait.mjs'
import {createGLPortraits} from '../figure-gl.mjs'

function setup(){
  const g=createGame(undefined,rng(42))
  g.enemies=[]
  g.hero.dir=0
  return g
}

test('triggerManual 在后摇缓冲窗口内预存闪避/招式，到期自动施放且不污染存档',()=>{
  const g=setup(),h=g.hero
  assert.equal(triggerManual(g,'basic',{x:h.x+2,y:h.y}),'used')
  // Step just before the 0.205s cancel gate (busyUntil still > time, <= 0.24s left)
  step(g,.18)
  assert.ok(h.busyUntil>g.time)
  assert.equal(triggerManual(g,'dodge',{x:h.x+3,y:h.y}),'buffered')
  assert.ok(g.input.buffer&&g.input.buffer.action==='dodge')
  assert.equal(toSave(g).buffer,undefined)
  assert.equal(toSave(g).input,undefined)
  // Advance past 0.205s post-hit cancel gate; buffered dodge fires automatically!
  step(g,1/30)
  assert.equal(g.input.buffer,null)
  assert.equal(h.actionId,'dodge')
  assert.ok(h.roll)
})

test('cancelRecovery 在命中前与法术前摇期间拒绝打断，命中后允许闪避/技能取消及晚段移动取消',()=>{
  const g=setup(),h=g.hero
  assert.ok(manual(g,'basic',{x:h.x+2,y:h.y}))
  // Before hit lands (< 0.205s)
  step(g,.10)
  assert.equal(cancelRecovery(g,'dodge'),false)
  assert.equal(cancelRecovery(g,'s0'),false)
  assert.equal(cancelRecovery(g,'move'),false)
  // After hit lands (0.21s), skill/dodge cancel succeeds, move still waits until 0.28s
  step(g,.11)
  assert.equal(cancelRecovery(g,'move'),false)
  assert.equal(cancelRecovery(g,'s0'),true)
  assert.equal(triggerManual(g,'s0',{x:h.x+4,y:h.y}),'used')
  assert.ok(h.pendingSpells?.length>0)
  // Never cancel an active spell windup while pendingSpells remain
  assert.equal(cancelRecovery(g,'dodge'),false)

  // Late WASD move cancel during basic attack tail (>= 0.28s)
  const g2=setup()
  assert.ok(manual(g2,'basic',{x:g2.hero.x+2,y:g2.hero.y}))
  step(g2,.29)
  assert.equal(cancelRecovery(g2,'move'),true)
})

test('triggerManual 技能条件不满足时回滚 busyUntil，不会白白解除硬直',()=>{
  const g=setup(),h=g.hero
  g.p.school='sword'
  assert.ok(manual(g,'basic',{x:h.x+2,y:h.y}))
  step(g,.21)
  const before=h.busyUntil
  // s1 requires sword marks; none exist
  assert.equal(triggerManual(g,'s1',{x:h.x+3,y:h.y}),'failed')
  assert.equal(h.busyUntil,before)
})

test('landscape.warm 在无 DOM 桩下预热邻近区块不破坏常规返回接口',()=>{
  let made=0
  const fakeCtx={
    setTransform(){},fillRect(){},beginPath(){},ellipse(){},fill(){},stroke(){},
    moveTo(){},lineTo(){},save(){},restore(){},translate(){},scale(){},rotate(){},
    drawImage(){},createRadialGradient(){return {addColorStop(){}}},
    createPattern(){return {setTransform(){}}},
    fillStyle:'',strokeStyle:'',lineWidth:1,lineCap:'',lineJoin:'',
  }
  const origDoc=globalThis.document
  const origMatrix=globalThis.DOMMatrix
  globalThis.DOMMatrix=class{scale(){return this}}
  globalThis.document={createElement:()=>{made++;return {width:100,height:100,getContext:()=>fakeCtx}}}
  try{
    const g=setup()
    const drawGround=landscape({ground:{},props:{}})
    assert.equal(typeof drawGround.warm,'function')
    const c={m:g.map,w:1280,h:720,u:44,ox:0,oy:0}
    const items=drawGround(fakeCtx,c)
    assert.ok(Array.isArray(items))
    const before=made
    const baked=drawGround.warm(c,1,0,10)
    assert.ok(baked>=0)
    assert.ok(made>=before)
  }finally{
    globalThis.document=origDoc
    globalThis.DOMMatrix=origMatrix
  }
})

test('figure-gl 与 portrait 在无浏览器环境优雅回退而不抛出异常',()=>{
  assert.equal(typeof createGLPortraits,'function')
  assert.equal(typeof createPortraits,'function')
  assert.equal(createGLPortraits({groups:[],materials:[]}, {}, {}),null)
})
