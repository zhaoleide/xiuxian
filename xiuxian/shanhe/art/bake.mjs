import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {human} from '../../src/view.mjs'
import {createBeast} from '../../src/beast.mjs'
import {post} from '../../src/training.mjs'
import {creatureShape} from './creatures.mjs'
import {creatureBeat,cycleFrames} from '../creature-motion.mjs'
import {poses} from '../poses.mjs'

const model=await new GLTFLoader().loadAsync('../../assets/bridge.glb')
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
const scene=new T.Scene()
const sun=new T.DirectionalLight(0xffe9c3,2.45)
sun.position.set(-7,11,5)
const rim=new T.DirectionalLight(0xb0edff,2.36)
rim.position.set(1,5,-8)
scene.add(new T.HemisphereLight(0xfffaff,0xaab6cb,1.8),sun,rim)
const camera=new T.OrthographicCamera(-1,1,1,-1,.1,100)
camera.position.set(0,25*Math.sin(.667),25*Math.cos(.667))
camera.lookAt(0,0,0)
const pivot=new T.Group()
scene.add(pivot)
document.body.append(renderer.domElement)
function build(rig){
  if(rig==='post')return post()
  if(['wolf','horn'].includes(rig))return createBeast(rig==='horn')
  const kind=rig==='hero'?'hero':rig==='guard'?'handler':'npc'
  const h=human(model,{kind,id:rig})
  if(rig==='hero')h.body.scale.set(1.15,1.17,1.15)
  return h
}
window.sheets=Object.keys(poses)
window.bake=name=>{
  const {size,span,foot,frames,duration,rig,clip}=poses[name]
  const actor=clip==='Creature'?creatureShape(rig):build(rig)
  pivot.clear()
  pivot.add(actor.body)
  camera.left=-span/2;camera.right=span/2
  camera.top=span*foot;camera.bottom=camera.top-span
  camera.updateProjectionMatrix()
  renderer.setSize(size,size)
  const out=document.createElement('canvas')
  out.width=8*size;out.height=frames*size
  const ctx=out.getContext('2d')
  for(let r=0;r<frames;r++){
    if(actor.frame)actor.frame(r)
    else if(clip==='Beast'){
      const {move,load,hit,hurt,phase}=creatureBeat(r)
      const a={moving:!!move,action:hurt?'Stunned':hit?'Pounce':load?'Windup':null,
        animMs:hit?Math.asin(hit)*310/Math.PI:load*480,flashMs:hurt?120:0}
      actor.animate(a,phase*175,Math.PI*2/(15*cycleFrames),{})
    }else{
      const time=duration*r/frames
      actor.animate({action:clip,animMs:time*1000},time*1000,duration/frames,{})
    }
    for(let col=0;col<8;col++){
      pivot.rotation.y=Math.PI/2-col*Math.PI/4
      renderer.render(scene,camera)
      ctx.drawImage(renderer.domElement,col*size,r*size)
    }
  }
  return out.toDataURL('image/webp',.95)
}
