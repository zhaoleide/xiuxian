import {post} from './training.mjs'
import {createBeast} from './beast.mjs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {W,D,tilt,ground} from './nav.mjs'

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
export function human(model,actor){
  const body=clone(model.scene),mixer=new T.AnimationMixer(body)
  if(actor.kind!=='hero'){
    const palette=actor.kind==='handler'?['#51151d','#211d2a']:actor.id==='ling'?['#d36d40','#652b36']:['#735231','#4e3929']
    body.traverse(o=>{
      if(!o.isMesh)return
      o.material=o.material.clone()
      if(['Hemp','Flax','Seam'].includes(o.material.name))o.material.color.set(palette[0])
      if(['Slate','Cloud fabric','Surf'].includes(o.material.name))o.material.color.set(palette[1])
      if(actor.kind==='npc'&&['Steel','Silver'].includes(o.material.name))o.visible=false
    })
    body.scale.set(actor.id==='smith'?1.3:1,actor.id==='ling'?.93:1,1)
  }
  const actions=Object.fromEntries(model.animations.map(c=>[c.name,mixer.clipAction(c)]))
  let current
  return {body, animate(actor,time,dt){
    const key=actor.action||(actor.moving?'Run':'Idle')
    const a=actions[key]||actions.Idle
    if(a!==current){
      current?.fadeOut(.085);current=a
      a.reset().fadeIn(.085).play()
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
  const sun=new T.DirectionalLight(0xffe4c3,2.2)
  sun.position.set(-7,11,3)
  const rim=new T.DirectionalLight(0xb6ebff,2.4);rim.position.set(1,5,-8)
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
    zone=next;field=fields.get(next);scene.add(field)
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
    followX=T.MathUtils.lerp(followX??x,x,k)
    followZ=T.MathUtils.lerp(followZ??z,z-y/Math.tan(tilt),k)
    const cx=clamp(followX,camera.right,W-camera.right)
    const cz=clamp(followZ,camera.top/s,D-camera.top/s)
    if(software){
      const scale=width/(2*camera.right)
      canvas.style.backgroundSize=W*scale+'px '+D*s*scale+'px'
      canvas.style.backgroundPosition=(width/2-cx*scale)+'px '+(height/2-cz*s*scale)+'px'
    }
    camera.position.set(cx,55*s,cz+55*Math.cos(tilt));camera.lookAt(cx,0,cz)
    camera.updateMatrixWorld()
    const visible=new Set([world.hero,...world.enemies,...(world.npcs||[])])
    for(const [a,r] of actors)if(!visible.has(a)){
      scene.remove(r.root,r.blob);actors.delete(a)
      r.blob.geometry.dispose();r.blob.material.dispose()
      if(['wolf','boss'].includes(a.kind))r.body.traverse(o=>o.geometry?.dispose())
      else if(a.kind!=='hero')r.body.traverse(o=>o.material?.dispose())
    }
    for(const a of visible){
      let r=actors.get(a)
      if(!r){
        r=a.kind==='dummy'?post():['wolf','boss'].includes(a.kind)?createBeast(a.kind==='boss'):human(model,a)
        r.root=new T.Group();r.root.add(r.body)
        r.blob=new T.Mesh(new T.PlaneGeometry(1.65,1.03),new T.MeshBasicMaterial({transparent:true,map:shade,depthWrite:false}))
        r.blob.rotation.x=-Math.PI/2
        if(a.kind==='boss')r.blob.scale.set(2.7,4.2,1)
        actors.set(a,r);scene.add(r.root,r.blob)
      }
      r.root.position.fromArray(a.pos)
      if(a.prev)r.root.position.lerp(vector.fromArray(a.prev),1-alpha)
      r.root.rotation.y=a.dir||0
      r.blob.position.copy(r.root.position);r.blob.position.y+=.045
      r.animate(a,clock,dt)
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
  return {load,pick,screen,draw,get scale(){return width/(2*camera.right)}}
}
