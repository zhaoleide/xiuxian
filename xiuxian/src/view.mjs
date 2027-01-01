import {silhouette} from './silhouette.mjs'
import {post} from './training.mjs'
import {createBeast} from './beast.mjs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {W,D,tilt,ground} from './nav.mjs'

export const bladeColors=['#f6f4dc','#8cf4a3','#74c9ff','#cf91ff','#ffac43','#ff5350']
const clamp=T.MathUtils.clamp
const asset=name=>globalThis.__offlineAssets?.[name]??new URL('../assets/'+name,import.meta.url).href
const vector=new T.Vector3()

// Project the environment onto a raised bridge deck and sunken pond.
function landscape(zone,map){
  const g=new T.PlaneGeometry(W,D,96,2).rotateX(-Math.PI/2).translate(W/2,0,D/2)
  const p=g.attributes.position,uv=g.attributes.uv
  for(let i=0;i<p.count;i++){
    const y=ground(zone,p.getX(i),p.getZ(i))[1]
    p.setY(i,y)
    uv.setY(i,1-(p.getZ(i)-y/Math.tan(tilt))/D)
  }
  return new T.Mesh(g,new T.MeshBasicMaterial({map}))
}
function shadow(){
  const c=document.createElement('canvas');c.width=c.height=64
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,1,32,32,32)
  g.addColorStop(0,'rgba(10,8,10,.91)');g.addColorStop(1,'rgba(10,8,10,0)')
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
  return new T.CanvasTexture(c)
}
const shade=shadow()
function smithHammer(body){
  const hand=body.getObjectByName('Blade')
  function piece(x,y,z,length,color,metalness){
    const geo=new T.BoxGeometry(x,y,z)
    const mat=new T.MeshStandardMaterial({color,metalness,roughness:.44})
    const mesh=new T.Mesh(geo,mat)
    mesh.position.y=-length
    hand.add(mesh)
  }
  piece(.055,.56,.055,.19,0x783e22,0)
  piece(.12,.15,.35,.415,0x444550,.34)
  piece(.14,.045,.368,.417,0xb27531,.28)
}
export function human(model,actor){
  const body=clone(model.scene),mixer=new T.AnimationMixer(body)
  const hero=actor.kind==='hero',npc=actor.kind==='npc',ling=actor.id==='ling'||actor.id==='lingHome'
  const palette=actor.kind==='handler'?(actor.elite?['#982516','#2c1a21']:['#51151d','#211d2a']):
    ling?['#d36d40','#652b36']:['#885932','#35292a']
  const cloth={'Cloud fabric':'#197884',Slate:'#163e54',Surf:'#8adbc9',Seam:'#967346',Cinnabar:'#ff3516'}
  const blade=[]
  body.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material=o.material.clone()
    if(hero){
      if(cloth[m.name])m.color.set(cloth[m.name])
      if(['Steel','Silver'].includes(m.name))blade.push(m)
      if(['Brass','Cinnabar'].includes(m.name))m.emissive.copy(m.color).multiplyScalar(.25)
    }else{
      if(['Hemp','Flax','Seam'].includes(m.name))m.color.set(palette[0])
      if(['Slate','Cloud fabric','Surf'].includes(m.name))m.color.set(palette[1])
      if(npc&&['Steel','Silver'].includes(m.name))o.visible=false
      if(actor.id==='smith'){
        if(['Cinnabar','Vermilion'].includes(m.name))o.visible=false
        if(m.name==='Ink')m.color.set('#454047')
        if(m.name==='Hair sheen')m.color.set('#887572')
        if(m.name==='Flax')m.color.set('#efb26b')
      }
    }
  })
  if(actor.id==='smith')smithHammer(body)
  if(hero)body.scale.set(1.06,1.1,1.06)
  else body.scale.set(actor.id==='smith'?1.34:1,ling?.93:1,1)
  const cast=silhouette(body,!npc)
  const actions=Object.fromEntries(model.animations.map(c=>[c.name,mixer.clipAction(c)]))
  // Cache blade samples in local space. Even at low FPS the ribbon follows
  // the animated sword through its entire arc, including the vertical finisher.
  const paths={}
  if(hero){
    const tip=body.getObjectByName('Tip'),base=body.getObjectByName('Blade')
    for(const name of ['Slash1','Slash2','Slash3']){
      const a=actions[name]
      a.play()
      paths[name]=Array.from({length:34},(_,i)=>{
        mixer.setTime(i*.01)
        return [tip.getWorldPosition(new T.Vector3()),base.getWorldPosition(new T.Vector3())]
      })
      a.stop()
    }
  }
  let current
  return {body,cast,paths,animate(actor,time,dt,world){
    if(hero)for(const mat of blade){
      const sword=world?.equipment?.sword
      mat.emissive.set(sword?bladeColors[sword.tier]||'#9ae5ff':'#a8dcff')
      mat.emissiveIntensity=(sword?.72:.2)+.1*Math.sin(time*.005)+(actor.action?.startsWith('Slash')?.5:0)
    }
    const key=actor.action||(actor.moving?'Run':'Idle')
    const a=actions[key]||actions.Idle
    if(a!==current){
      if(actor.action&&actor.animMs>=85)current?.stop()
      else current?.fadeOut(.085)
      current=a
      a.reset().play()
      if(!actor.action||actor.animMs<85)a.fadeIn(.085)
    }
    if(actor.action&&actor.animMs!=null){
      a.paused=true;a.time=Math.min(a.getClip().duration,actor.animMs/1000)
    }else a.paused=false
    mixer.update(dt)
  }}
}
export async function createView(canvas){
  const probe=document.createElement('canvas').getContext('webgl2')
  if(!probe)throw Error('当前浏览器不支持 WebGL 2')
  const ext=probe.getExtension('WEBGL_debug_renderer_info')
  const software=ext&&/SwiftShader|llvmpipe|software/i.test(probe.getParameter(ext.UNMASKED_RENDERER_WEBGL))
  probe.getExtension('WEBGL_lose_context')?.loseContext()
  // With CPU rendering, composite the orthographic terrain plate in the browser
  // and reserve the 3D buffer for moving meshes. Picking uses the same terrain.
  const renderer=new T.WebGLRenderer({canvas,antialias:!software,alpha:!!software,powerPreference:'high-performance'})
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,140)
  const ray=new T.Raycaster(),mouse=new T.Vector2()
  const sun=new T.DirectionalLight(0xffe4c3,2.05)
  sun.position.set(-7,11,3)
  const rim=new T.DirectionalLight(0xb6ebff,2.13);rim.position.set(1,5,-8)
  scene.add(new T.HemisphereLight(0xfffaff,0xaab6cb,1.6),sun,rim)
  const loader=new T.TextureLoader(),model=await new GLTFLoader().loadAsync(asset('bridge.glb'))
  let field,zone,clock=0,followX,followZ,width,height
  const actors=new Map(),fields=new Map()
  async function load(next){
    if(!fields.has(next)){
      const map=await loader.loadAsync(asset(next+'.png'))
      map.colorSpace=T.SRGBColorSpace
      fields.set(next,landscape(next,map))
    }
    if(field)scene.remove(field)
    zone=next
    sun.position.set(zone==='village'||zone==='bridge'?7:-7,11,3)
    sun.color.set(zone==='arena'?0xadcfff:zone==='pool'?0xbce7ff:zone==='forge'?0xffbb76:0xffe6be)
    field=fields.get(next);scene.add(field)
    if(software){
      field.visible=false
      canvas.style.backgroundImage='url("'+asset(next+'.png')+'")'
      canvas.style.backgroundRepeat='no-repeat'
    }
    followX=null
  }
  function resize(){
    width=canvas.clientWidth;height=canvas.clientHeight
    const h=Math.min(17.95,31.95*height/width,Math.max(13.35,17*height/width))
    camera.top=h/2;camera.bottom=-h/2;camera.right=h*width/height/2;camera.left=-camera.right
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(software?.8:Math.min(devicePixelRatio,1.6))
    renderer.setSize(width,height,false)
  }
  resize()
  function draw(world,alpha=1){
    if(width!==canvas.clientWidth||height!==canvas.clientHeight)resize()
    const dt=Math.min(.12,(world.timeMs-clock)/1000)
    clock=world.timeMs
    const [x,y,z]=world.hero.pos,s=Math.sin(tilt)
    const k=followX==null?1:1-Math.exp(-dt*7)
    // Keep the centre sigil and opposite spawn in view on entering the trial.
    const aimX=zone==='arena'?x+clamp((W/2-x)*.65,-2.4,2.4):x
    const aimZ=zone==='arena'?z+clamp((D/2-z)*.65,-2.5,2.5):z-y/Math.tan(tilt)
    followX=T.MathUtils.lerp(followX??aimX,aimX,k)
    followZ=T.MathUtils.lerp(followZ??aimZ,aimZ,k)
    const cx=clamp(followX,camera.right,W-camera.right)
    const cz=clamp(followZ,camera.top/s,D-camera.top/s)
    if(software){
      const scale=width/(2*camera.right)
      canvas.style.backgroundSize=W*scale+'px '+D*s*scale+'px'
      canvas.style.backgroundPosition=(width/2-cx*scale)+'px '+(height/2-cz*s*scale)+'px'
    }
    camera.position.set(cx,55*s,cz+55*Math.cos(tilt));camera.lookAt(cx,0,cz)
    camera.updateMatrixWorld()
    sun.intensity=zone==='forge'?1.87+.16*Math.sin(clock*.012)+.11*Math.cos(clock*.023):
      1.98+.25*Math.sin(clock*.0013+x*.52+z*.2)
    const visible=new Set([world.hero,...world.enemies,...(world.npcs||[])])
    for(const [a,r] of actors)if(!visible.has(a)){
      scene.remove(r.root,r.blob);actors.delete(a)
      if(r.cast)r.blob.material.map.dispose()
      r.blob.geometry.dispose();r.blob.material.dispose()
      if(['wolf','boss'].includes(a.kind))r.body.traverse(o=>o.geometry?.dispose())
      else r.body.traverse(o=>{
        o.material?.dispose()
        if(o.isSkinnedMesh)o.skeleton.dispose()
        else o.geometry?.dispose()
      })
    }
    for(const a of visible){
      let r=actors.get(a)
      if(!r){
        r=a.kind==='dummy'?post():['wolf','boss'].includes(a.kind)?createBeast(a.kind==='boss',a.elite):human(model,a)
        r.root=new T.Group();r.root.add(r.body)
        r.blob=r.cast?.mesh??new T.Mesh(new T.PlaneGeometry(1.65,1.03),new T.MeshBasicMaterial({transparent:true,map:shade,depthWrite:false}))
        r.blob.rotation.x=-Math.PI/2
        if(a.kind==='boss')r.blob.scale.set(2.7,4.2,1)
        actors.set(a,r);scene.add(r.root,r.blob)
      }
      r.root.position.fromArray(a.pos)
      if(a.prev)r.root.position.lerp(vector.fromArray(a.prev),1-alpha)
      r.root.rotation.y=a.dir||0
      if(a.kind==='npc')r.root.rotation.y=clamp(Math.atan2(x-a.pos[0],Math.max(.75,z-a.pos[2])),-1.2,1.2)
      r.blob.position.copy(r.root.position);r.blob.position.y+=.045
      r.animate(a,clock,dt,world)
      r.cast?.update(r.root,clock,zone)
      // Match the local slope so the terrain does not clip the shadow.
      const here=r.root.position
      const slope=ground(zone,here.x+.5,here.z)[1]-ground(zone,here.x-.5,here.z)[1]
      r.blob.rotation.order='ZXY'
      r.blob.rotation.z=Math.atan(slope)
    }
    renderer.render(scene,camera)
  }
  function pick(x,y){
    const box=canvas.getBoundingClientRect()
    mouse.set((x-box.left)/width*2-1,1-(y-box.top)/height*2)
    ray.setFromCamera(mouse,camera)
    return ray.intersectObject(field)[0]?.point.toArray()||null
  }
  function screen(p,h=0){
    vector.fromArray(p);vector.y+=h;vector.project(camera)
    return [(1+vector.x)*width/2,(1-vector.y)*height/2]
  }
  function ribbon(actor){
    const r=actors.get(actor)
    const samples=r.paths[actor.action]
    const last=Math.min(Math.round(actor.animMs/10),25)
    const first=Math.max(10,Math.round(actor.animMs/10)-12)
    if(!samples||first>=last)return []
    const project=p=>screen(p.clone().applyMatrix4(r.root.matrixWorld).toArray())
    return samples.slice(first,last+1).map(([tip,hilt])=>[project(tip),project(hilt)])
  }
  return {load,pick,screen,draw,ribbon,get scale(){return width/(2*camera.right)}}
}
