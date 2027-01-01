import * as T from 'three'
import {hurtHero} from './combat.mjs'
import {distance} from './nav.mjs'

export function post(){
  const body=new T.Group()
  const wood=new T.MeshStandardMaterial({color:0x85462a})
  const rope=new T.MeshStandardMaterial({color:0xe1b66d})
  const red=new T.MeshStandardMaterial({color:0xb02b16})
  function beam(r1,r2,length,y,mat,horizontal=false){
    const obj=new T.Mesh(new T.CylinderGeometry(r1,r2,length,12),mat)
    if(horizontal)obj.rotation.z=Math.PI*.5
    obj.position.y=y;body.add(obj)
  }
  beam(.17,.37,.29,.15,wood)
  beam(.13,.16,1.67,.84,wood)
  beam(.064,.064,1.1,1.04,wood,true)
  beam(.175,.175,.47,1.09,rope)
  beam(.181,.181,.16,1.11,red)
  beam(.18,.16,.25,1.55,rope)
  beam(.18,.18,.08,1.59,red)
  return {body,animate(a){body.rotation.z=-(a.flashMs||0)/640}}
}

// The sparring yard has a repeating non-lethal sweep for evade-based gear.
export function practiceSweep(w,dt){
  const post=w.enemies[0]
  if(!w.practice||!post)return []
  post.animMs=(post.animMs||0)+dt
  if(!post.action&&post.animMs>=1600){
    post.action='Windup';post.animMs=0;post.dir=-Math.PI/2
  }
  if(post.action==='Windup'&&post.animMs>=650){
    post.action=null;post.animMs=0
    if(distance(w.hero.pos,post.pos)<3.6)return hurtHero(w,post,0)
  }
  return []
}
