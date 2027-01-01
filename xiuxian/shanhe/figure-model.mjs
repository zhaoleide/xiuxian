import {wardrobe} from "./wardrobe.mjs"
// Read the rigidly weighted mesh from our own GLB (art/hero.py). Keep only
// joint-local vertex data. All animation and lighting is evaluated at runtime.
const types={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}
const components={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}
export function decodeFigure(bytes){
  const view=new DataView(bytes)
  if(view.getUint32(0,true)!==0x46546c67)throw Error('Invalid Qingzhou model')
  const length=view.getUint32(12,true)
  const file=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,length)))
  function data(id){
    const a=file.accessors[id],buffer=file.bufferViews[a.bufferView]
    if(buffer.byteStride)throw Error('Expected packed vertices')
    return new types[a.componentType](bytes,28+length+(buffer.byteOffset||0)+(a.byteOffset||0),a.count*components[a.type])
  }
  const skin=file.skins[0]
  const inv=data(skin.inverseBindMatrices)
  const names=skin.joints.map(id=>file.nodes[id].name)
  const groups=names.map(name=>({name,v:[],indices:[],materials:[]}))
  for(const p of file.meshes[0].primitives){
    const {POSITION,NORMAL,JOINTS_0,WEIGHTS_0}=p.attributes
    const pos=data(POSITION),norm=data(NORMAL),joints=data(JOINTS_0),weights=data(WEIGHTS_0)
    const remap=[]
    for(let i=0;i<pos.length;i+=3){
      const j=joints[i/3*4],k=16*j,group=groups[j]
      if(weights[i/3*4]!==1)throw Error('Expected a rigid joint')
      remap.push(group.v.length/6)
      for(const src of [pos,norm]){
        for(let d=k;d<k+3;d++){
          group.v.push(src[i]*inv[d]+src[i+1]*inv[d+4]+src[i+2]*inv[d+8]+(src===pos?inv[d+12]:0))
        }
      }
    }
    const ind=data(p.indices)
    for(let i=0;i<ind.length;i+=3){
      const a=ind[i],b=ind[i+1],c=ind[i+2],j=joints[a*4]
      if(j!==joints[b*4]||j!==joints[c*4])throw Error('Mixed rigid triangle')
      groups[j].indices.push(remap[a]*4,remap[b]*4,remap[c]*4)
      groups[j].materials.push(p.material)
    }
  }
  const materials=file.materials.map(m=>m.name)
  return {materials,groups:groups.filter(g=>g.v.length).map(g=>({
    name:g.name,v:new Float32Array(g.v),indices:new Uint16Array(g.indices),
    materials:new Uint8Array(g.materials)
  })).concat(wardrobe(materials))}
}
export async function loadFigure(){
  const src=globalThis.__SHANHE_RIG__||'../assets/bridge.glb'
  const res=await fetch(globalThis.__offlineAssets?.[src]||src)
  if(!res.ok)throw Error('Missing Qingzhou model')
  return decodeFigure(await res.arrayBuffer())
}
