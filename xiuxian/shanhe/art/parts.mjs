// Joint-local geometry, consolidated into one colour mesh per moving part.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.08})
const yAxis=new T.Vector3(0,1,0)
const sphere=new T.SphereGeometry(1,12,9)
const facet=new T.DodecahedronGeometry(1,0)
const ring=new T.TorusGeometry(1,.105,6,16)
const box=new T.BoxGeometry()
const v=(...p)=>new T.Vector3(...p)
export const ink=0x161823,brass=0xf2ba60,ivory=0xffeac2,ice=0x8eefff,blood=0xe14721,steel=0xbdd2d5,walnut=0x553322
export const sides=[-1,1],tau=Math.PI*2
export function node(parent,x=0,y=0,z=0){
  const group=new T.Group()
  group.position.set(x,y,z)
  parent?.add(group)
  return group
}
export function part(parent,x,y,z,draw){
  const obj=node(parent,x,y,z),primitives=[]
  function add(geo,tint){
    const g=geo.index?geo.toNonIndexed():geo
    if(!g.attributes.normal)g.computeVertexNormals()
    g.deleteAttribute('uv')
    const color=new T.Color(tint)
    const rgb=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    primitives.push(g)
  }
  function ellipse(c,x,y,z,a,b,d,rx=0,rz=0,ry=0,shape=sphere){
    const geo=shape.clone().scale(a,b,d)
    if(rx)geo.rotateX(rx)
    if(rz)geo.rotateZ(rz)
    if(ry)geo.rotateY(ry)
    add(geo.translate(x,y,z),c)
  }
  function pole(c,a,b,r,end=.004,n=9){
    const p=v(...a),q=v(...b),dif=q.clone().sub(p)
    const geo=new T.CylinderGeometry(end,r,Math.max(.001,dif.length()),n)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(yAxis,dif.normalize()))
    const mid=p.lerp(q,.5)
    add(geo.translate(...mid.toArray()),c)
  }
  const rock=(...args)=>ellipse(...rotation(args),facet)
  const slab=(...args)=>ellipse(...rotation(args),box)
  const loop=(...args)=>ellipse(...rotation(args),ring)
  function rotation(args){while(args.length<10)args.push(0);return args}
  draw({e:ellipse,p:pole,r:rock,b:slab,o:loop})
  obj.add(new T.Mesh(mergeGeometries(primitives),finish))
  return obj
}

export function eyes({e},x,y,z,tint=0xffdb54,size=.04){
  for(const s of sides){
    e(ink,s*x,y,z,size*1.73,size*1.24,size,0,s*.21)
    e(tint,s*x,y,z+size*.62,size*.95,size*.69,size*.75)
    e(0xffffff,s*(x-.014),y+size*.36,z+size*1.2,size*.32,size*.32,size*.35)
  }
}
export function tusks({p},x,y,z,scale=1,c=ivory){
  for(const s of sides){
    const bend=[x*s*1.27,y+.05*scale,z+.12*scale]
    p(c,[s*x,y,z],bend,.055*scale,.038*scale)
    p(c,bend,[s*x*1.33,y+.21*scale,z+.11*scale],.038*scale)
  }
}
export function horns({p},x,y,z,size,c=brass){
  for(const s of sides){
    const bend=[s*(x+size*.49),y+size*.45,z-size*.22]
    p(c,[s*x,y,z],bend,size*.2,size*.14)
    p(ivory,bend,[s*(x+size*.64),y+size,z-size*.61],size*.14)
    p(c,bend,[s*(x+size*.88),y+size*.62,z-size*.13],size*.078)
  }
}
export function pair(body,x,y,z,draw){
  return sides.map(s=>part(body,s*x,y,z,t=>draw(t,s)))
}

// The model faces +Z. Solve the thigh and shin in its sagittal plane,
// compensating for torso pitch and for the creature's baked scale.
export function stepLeg(thigh,shin,boot,step,move,sole,lift){
  const torso=thigh.parent,root=torso.parent
  const pitch=torso.rotation.x
  const a=-shin.position.y,b=-boot.position.y
  const hip=torso.position.y+thigh.position.y*Math.cos(pitch)-thigh.position.z*Math.sin(pitch)
  const down=hip+root.position.y/root.scale.y-sole-(step.position[2]-.09)*move*lift
  const forward=-step.position[1]*move
  const cos=(down*down+forward*forward-a*a-b*b)/(2*a*b)
  const knee=Math.acos(Math.min(.99999,Math.max(-.99999,cos)))
  thigh.rotation.x=-pitch-Math.atan2(forward,down)-Math.atan2(b*Math.sin(knee),a+b*Math.cos(knee))
  shin.rotation.x=knee
  boot.rotation.x=step.toe*move*.63-pitch-thigh.rotation.x-knee
}
