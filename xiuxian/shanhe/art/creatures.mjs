import {giant,serpent,growing,winged} from './spirits.mjs'
import {creatureKinds} from '../fauna.mjs'
import {node,tau} from './parts.mjs'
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
    const phase=f>=1&&f<=5?tau*(f-1)/5:f*.43
    const motionState={phase,move:f>0&&f<6?1:0,load:f===6?1:0,hit:f===7?1:0}
    for(const move of motion)move(motionState)
  }}
}
