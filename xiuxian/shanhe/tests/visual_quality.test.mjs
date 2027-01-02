import test from 'node:test'
import assert from 'node:assert/strict'
import {sprites,sheets,variants} from '../atlas.mjs'
import {backdrop} from '../backdrop.mjs'
import {landscape} from '../landscape.mjs'
import {region,location} from '../world.mjs'
import {camera} from '../scenery.mjs'

test('多形态树种变体与新图集均已在 atlas 中注册且坐标合法',()=>{
  assert.ok(sheets.includes('trees_alt'))
  for(const [base,list] of Object.entries(variants)){
    assert.ok(sprites[base],base)
    assert.ok(list.length>=2,base)
    for(const name of list){
      const entry=sprites[name]
      assert.ok(entry,name)
      const [x,y,w,h]=entry.rect
      assert.ok(x>=0&&y>=0&&w>0&&h>0,name)
    }
  }
})

test('backdrop 缓存层按 DPR 缩放像素缓冲并保留小数平移',t=>{
  const oldDoc=globalThis.document
  const canvases=[]
  const noop=()=>{}
  const makeCtx=()=>new Proxy({
    createRadialGradient:()=>({addColorStop:noop}),
    createLinearGradient:()=>({addColorStop:noop}),
    setTransform:noop,
    drawImage:noop,
    save:noop,
    restore:noop,
    beginPath:noop,
    rect:noop,
    clip:noop,
    fillRect:noop,
    ellipse:noop,
    fill:noop,
    calls:[]
  },{get:(obj,k)=>obj[k]??noop})
  globalThis.document={createElement:()=>{
    const c={width:0,height:0,getContext(){return this._ctx??=makeCtx()}}
    canvases.push(c)
    return c
  }}
  t.after(()=>{globalThis.document=oldDoc})

  const drawArgs=[]
  const target={drawImage:(...args)=>drawArgs.push(args)}
  let groundCalls=0
  const bg=backdrop(()=>{groundCalls++;return []}, {}, noop, new Set())
  const m={mode:'field',props:[]}

  bg(target,{w:200,h:100,ox:10.25,oy:5.5,m,u:30},{})
  const layer=canvases[0]
  const pad=Math.min(200,Math.ceil(4.2*30))
  assert.equal(layer.width,200+pad*2)
  assert.equal(layer.height,100+pad*2)
  assert.equal(groundCalls,1)
  const firstBlit=drawArgs.at(-1)
  assert.equal(firstBlit[7],200+pad*2)
  assert.equal(firstBlit[8],100+pad*2)
  assert.ok(Math.abs(firstBlit[5]-(10.25-(Math.round(10.25)+pad)))<1e-9)

  bg(target,{w:200,h:100,ox:10.25,oy:5.5,m,u:30,dpr:1.75},{})
  assert.equal(groundCalls,2)
  assert.equal(layer.width,Math.round((200+pad*2)*1.75))
  assert.equal(layer.height,Math.round((100+pad*2)*1.75))
  const secondBlit=drawArgs.at(-1)
  assert.equal(secondBlit[3],layer.width)
  assert.equal(secondBlit[4],layer.height)
  assert.equal(secondBlit[7],200+pad*2)
  assert.equal(secondBlit[8],100+pad*2)
})

test('landscape 地表区块采样密度随 DPR 提升并在 DPR 稳定时复用缓存',t=>{
  const oldDoc=globalThis.document,oldMatrix=globalThis.DOMMatrix
  const blocks=[]
  const noop=()=>{}
  const ctxMock=new Proxy({
    createPattern:()=>({setTransform:noop}),
    createRadialGradient:()=>({addColorStop:noop}),
    getImageData:()=>null
  },{get:(obj,k)=>obj[k]??noop})
  globalThis.document={createElement:()=>{
    const c={width:0,height:0,getContext:(_,opts)=>{
      if(opts?.alpha===false)blocks.push(c)
      return ctxMock
    }}
    return c
  }}
  globalThis.DOMMatrix=class {scale(){return this}}
  t.after(()=>{globalThis.document=oldDoc;globalThis.DOMMatrix=oldMatrix})

  const m=region('he'),v=location(m,'village')
  const draw=landscape({})
  const out={drawImage:noop}
  const c1={...camera(m,v,640,360),dpr:1}
  draw(out,c1)
  const count1=blocks.length
  assert.ok(count1>0)
  assert.equal(blocks[0].width,16*48+4)

  draw(out,c1)
  assert.equal(blocks.length,count1)

  const c2={...camera(m,v,640,360),dpr:1.5}
  draw(out,c2)
  assert.ok(blocks.length>count1)
  assert.equal(blocks.at(-1).width,16*72+4)
})
