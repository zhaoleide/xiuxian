import {giant,serpent,growing,winged} from './spirits.mjs'
import {creatureKinds} from '../fauna.mjs'
import {creatureBeat} from '../creature-motion.mjs'
import {node} from './parts.mjs'
import {humanKinds,humanoid} from './humanoids.mjs'
import {quadruped,crawler} from './beasts.mjs'
export {creatureKinds}

export function creatureShape(kind){
  const body=node(),motion=[]
  if(kind==='rider')quadruped(body,kind,motion)
  if(humanKinds.includes(kind))humanoid(body,kind,motion)
  else if(['boar','leopard','lizard','croc'].includes(kind))quadruped(body,kind,motion)
  else if(['wasp','spider','crab','scorpion'].includes(kind))crawler(body,kind,motion)
  else if(['boulder','magma','yeti','ape','golem'].includes(kind))giant(body,kind,motion)
  else if(['eel','worm','hydra','dragon'].includes(kind))serpent(body,kind,motion)
  else if(['bamboo','vine','wraith'].includes(kind))growing(body,kind,motion)
  else if(['clam','conch','angler','raven'].includes(kind))winged(body,kind,motion)
  else throw Error('Unknown model '+kind)
  return {body,frame(f){
    const motionState=creatureBeat(f)
    const {move,phase,hurt,hit}=motionState
    body.rotation.x=hurt?-.24:0
    body.rotation.z=hurt?.14:0
    body.position.y=hurt?-.038:move?0:.023*Math.sin(phase)
    body.position.z=hit*.124-(hurt?.095:0)
    for(const move of motion)move(motionState)
  }}
}
