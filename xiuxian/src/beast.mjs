import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const up=new T.Vector3(0,1,0)
const fur=new T.MeshStandardMaterial({vertexColors:true,roughness:.67})
const fire=new T.MeshBasicMaterial({vertexColors:true})
const {sin,cos,PI}=Math

// Bake each rigid cluster to one vertex-coloured mesh. All dimensions before
// scaling are metres, with the origin on the ground between the paws.
function cluster(parent,x,y,z,build,material=fur){
  const parts=[]
  function paint(g,color){
    const c=new T.Color(color)
    const rgb=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<rgb.length;i+=3)c.toArray(rgb,i)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    parts.push(g)
  }
  function mass(color,x,y,z,a,b,c,rx=0,rz=0){
    paint(new T.SphereGeometry(1,10,7).scale(a,b,c).rotateX(rx).rotateZ(rz).translate(x,y,z),color)
  }
  function taper(color,base,tip,r,end=.002){
    const a=new T.Vector3(...base),b=new T.Vector3(...tip)
    const q=new T.Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize())
    const mid=a.clone().lerp(b,.5)
    paint(new T.CylinderGeometry(end,r,a.distanceTo(b),7).applyQuaternion(q).translate(...mid),color)
  }
  build(mass,taper)
  const mesh=new T.Mesh(mergeGeometries(parts),material)
  mesh.position.set(x,y,z)
  parent.add(mesh)
  return mesh
}

export function createBeast(boss=false,elite=false){
  const body=new T.Group()
  body.scale.setScalar(boss?1.77:elite?1.12:1)
  const ink=0x11141f, coat=boss?0x254253:elite?0x552b2a:0x263041, guard=boss?0x447483:elite?0xbc5827:0x505c70
  const silver=boss?0xb3cde0:elite?0xffcd85:0x8993a2, bone=0xffefc7, bronze=0xd69746
  const sides=[-1,1]
  const torso=cluster(body,0,.87,0,(mass,taper)=>{
    mass(coat,0,0,0,.266,.29,.8)
    mass(ink,0,.015,-.48,.295,.287,.36)
    mass(coat,0,.02,.38,.327,.40,.43)
    mass(guard,0,.16,.46,.30,.43,.285,.47)
    mass(silver,0,.01,.634,.18,.277,.095,.41)
    for(const s of sides){
      for(let i=0;i<6;i++){
        const z=.53-.105*i
        taper(i%2?guard:coat,[s*.19,.23,z],[s*.42,.13,z-.335],.122)
        taper(i%2?coat:guard,[s*.1,.36,z],[s*.24,.47,z-.39],.128)
      }
      if(boss){
        for(let i=0;i<7;i++)for(let j=0;j<3;j++){
          const theta=.3+j*.47
          const z=.15-i*.116+.035*(j%2)
          mass((i+j)%2?guard:coat,s*.25*sin(theta),.27*cos(theta),z,.10,.053,.145,0,-s*theta)
        }
        for(let i=0;i<3;i++)taper(bronze,[s*.24,.29,.42-i*.14],[s*.43,.43,.18-i*.14],.048)
      }
    }
    for(let i=0;i<6;i++)taper(i%2?guard:silver,[0,.395-i*.023,.575-i*.106],[0,.59-i*.042,.22-i*.115],.112)
  })
  const head=cluster(torso,0,.29,.67,(mass,taper)=>{
    mass(coat,0,.035,.118,.25,.234,.279)
    mass(silver,0,-.047,.30,.145,.105,.219,.25)
    mass(ink,0,-.122,.39,.113,.075,.163,.17)
    mass(ink,0,-.078,.512,.107,.068,.071)
    mass(guard,0,-.184,.363,.109,.046,.167,.24)
    for(const s of sides){
      taper(ink,[s*.149,.15,.048],[s*.255,.418,-.008],.107)
      taper(0xa77268,[s*.154,.175,.108],[s*.241,.381,.025],.049)
      for(let i=0;i<4;i++)
        taper(i%2?guard:silver,[s*.17,.052-i*.047,.163],[s*(.39-.032*i),.084-i*.105,-.18],.097)
      mass(ink,s*.146,.044,.307,.088,.068,.053,0,s*.34)
      mass(silver,s*.132,.097,.313,.122,.032,.061,0,s*.42)
      taper(bone,[s*.094,-.111,.439],[s*.094,-.222,.469],.029)
      if(boss){
        const a=[s*.125,.158,.227],b=[s*.275,.46,.19],c=[s*.48,.70,-.09]
        taper(bronze,a,b,.084,.056)
        taper(bone,b,c,.059,.034)
        taper(bronze,c,[s*.49,1.02,-.26],.036)
        taper(bone,b,[s*.31,.79,.28],.041)
        taper(bone,c,[s*.76,.91,-.13],.033)
        taper(bronze,[s*.12,.147,.293],[s*.25,.26,.11],.036)
      }
    }
    if(boss)for(let i=-2;i<=2;i++)
      taper(silver,[i*.052,.212,.14],[i*.097,.48,-.27],.088)
  })
  cluster(head,0,0,0,(mass,taper)=>{
    for(const s of sides){
      mass(boss?0xffe17a:0xff5423,s*.148,.046,.354,.059,.024,.021,0,s*.42)
      if(boss){
        taper(0xc2edff,[s*.275,.46,.222],[s*.48,.70,-.054],.021,.016)
        taper(0xe3ffff,[s*.48,.70,-.054],[s*.56,.98,.026],.017)
      }
    }
  },fire)
  const tail=cluster(torso,0,.083,-.694,(mass,taper)=>{
    for(let i=-2;i<=2;i++){
      const color=boss?(i%2?guard:silver):(i%2?coat:ink)
      taper(color,[0,0,0],[i*.041,-.192,-.46],.077,.108)
      taper(color,[i*.041,-.192,-.46],[i*.068,-.134+i*.04,-.965+.08*Math.abs(i)],.11)
    }
  })

  const legs=[]
  for(const s of sides)for(const f of sides){
    const upper=cluster(body,s*.198,.86,f*.443,(mass,taper)=>{
      mass(coat,0,-.082,0,.144,.264,.18)
      taper(guard,[0,-.12,0],[0,-.448,0],.124,.073)
      if(boss||elite)mass(bronze,0,-.309,0,.103,.033,.103)
    })
    const lower=cluster(upper,0,-.435,0,(mass,taper)=>{
      mass(guard,0,0,0,.085,.11,.09)
      taper(coat,[0,0,0],[0,-.43,0],.078,.053)
      if(boss||elite)mass(bronze,0,-.31,0,.077,.044,.079)
    })
    const paw=cluster(lower,0,-.435,0,(mass,taper)=>{
      mass(ink,0,.019,.028,.091,.084,.132)
      for(let i=-1;i<=1;i++){
        mass(coat,.051*i,-.025,.117,.044,.052,.078)
        taper(bone,[.052*i,-.028,.152],[.056*i,-.058,.218],.02)
      }
    })
    legs.push({upper,lower,paw,f,s})
  }
  let cycle=0
  return {body,animate(actor,clock,dt){
    const t=actor.animMs||0,a=actor.action
    const wind=a==='Windup'?Math.min(1,t/480):0
    const leap=a==='Pounce'?sin(PI*Math.min(1,t/310)):0
    const run=actor.moving&&!leap
    const low=wind*.18+(a==='Stunned'?.18:0)+(a==='Recover'?.16*Math.max(0,1-t/400):0)
    const recoil=(actor.flashMs||0)/120
    if(run)cycle+=dt*(a==='Charge'?22:15)
    const hip=.86-low+(run?.032*sin(cycle*2):0)
    body.position.y=leap*.364
    torso.position.y=hip+.01+.016*sin(clock*.004)
    torso.rotation.x=low*.56-.15*leap
    torso.rotation.z=.126*recoil
    head.rotation.x=.35*wind+low-.18*leap-.24*recoil+(a==='Roar'?-.63:.045*sin(clock*.005))
    tail.rotation.y=.32*sin(clock*.006)
    tail.rotation.x=.15*sin(clock*.008)+low+leap*.23
    for(const {upper,lower,paw,s,f} of legs){
      const phase=cycle+(s*f<0?PI:0)
      const pawing=boss&&wind&&f>0&&s>0?Math.max(0,sin(t*.016)):0
      const raise=(run?.184*Math.max(0,sin(phase)):0)+.16*pawing+.18*leap
      const offset=(run?-.29*cos(phase):0)+f*(.069+.48*leap)+pawing*.23
      const y=hip-.077-raise
      // Solve the two bones to keep the toes level through the stride.
      const bend=f*Math.acos(Math.min(1,Math.hypot(y,offset)/.87))
      upper.position.y=hip
      upper.rotation.x=bend-Math.atan2(offset,y)
      lower.rotation.x=-2*bend
      paw.rotation.x=-upper.rotation.x-lower.rotation.x
    }
  }}
}
