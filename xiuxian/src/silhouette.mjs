import * as T from 'three'

// Cast a soft silhouette from the animated joints without a second skinned
// render pass. The penumbra and contact shadow share one ground decal.
const limbs=[
  ['Hip','Head',.43],['Head','Silk',.26],['UpperL','UpperR',.26],
  ...['L','R'].flatMap(side=>[
    ['Upper'+side,'Lower'+side,.21],['Lower'+side,'Fist'+side,.15],
    ['Hip','Shin'+side,.27],['Shin'+side,'Boot'+side,.16]
  ]),
  ['Blade','Tip',.055]
]
export function silhouette(body,armed){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=96
  const g=canvas.getContext('2d')
  const texture=new T.CanvasTexture(canvas)
  texture.generateMipmaps=false
  texture.minFilter=T.LinearFilter
  const joints=new Map()
  body.traverse(o=>{if(o.isBone)joints.set(o.name,o)})
  const bones=limbs.filter(([a])=>armed||a!=='Blade').map(([a,b,width])=>[joints.get(a),joints.get(b),width])
  const mesh=new T.Mesh(new T.PlaneGeometry(5.6,5.6),new T.MeshBasicMaterial({
    map:texture,transparent:true,depthWrite:false,opacity:.53
  }))
  mesh.rotation.x=-Math.PI/2
  const contact=g.createRadialGradient(0,0,0,0,0,.79)
  contact.addColorStop(0,'#0f0a0f');contact.addColorStop(1,'#0f0a0f00')
  let previous=-Infinity,field
  function update(root,time,zone){
    if(zone===field&&time-previous<32)return
    previous=time;field=zone
    body.updateWorldMatrix(true,true)
    g.setTransform(1,0,0,1,0,0)
    g.clearRect(0,0,96,96)
    g.setTransform(96/5.6,0,0,96/5.6,48,48)
    const {x,y,z}=root.position
    const direction=zone==='village'||zone==='bridge'?-.55:.62
    const dim=zone==='pool'||zone==='forge'
    const sx=direction*(dim?.6:1),sz=dim?.26:.48
    function draw(bone,move){
      const a=bone.matrixWorld.elements
      const u=a[12]-x+sx*(a[13]-y),v=a[14]-z+sz*(a[13]-y)
      if(move)g.moveTo(u,v)
      else g.lineTo(u,v)
    }
    g.lineCap='round';g.strokeStyle='#191424'
    for(const [a,b,width] of bones){
      g.beginPath();g.lineWidth=width;draw(a,true);draw(b,false);g.stroke()
    }
    g.globalCompositeOperation='destination-in'
    g.fillStyle=dim?'#0006':'#000a';g.fillRect(-3,-3,6,6)
    g.globalCompositeOperation='source-over'
    g.scale(1,.75);g.fillStyle=contact;g.fillRect(-1,-1,2,2)
    texture.needsUpdate=true
  }
  return {mesh,update}
}
