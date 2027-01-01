import {trees,project,TY,VY} from './scenery.mjs'
import {halo} from './spell-light.mjs'
import {nearRoad} from './world.mjs'

export function lighting(region,actor,props,t){
  let warm=region==='sha'?.34:0,cool=region==='xue'?.63:region==='hai'?.28:0,shade=region==='ze'?.14:0
  for(const source of props){
    const p=source.p||source
    const dx=p.x-actor.x,dy=p.y-actor.y
    if(trees.has(p.type)){
      const r=p.w*.51
      const d=(dx*dx+(dy-1)**2)/r**2
      if(d<1)shade=Math.max(shade,(1-d)*.74)
    }else if(p.type==='fire'||p.type==='post'||p.type==='smithy'||p.type==='portal'){
      const r=p.type==='post'?3.15:5.6
      const d=Math.max(0,1-(dx*dx+dy*dy)/(r*r))
      if(p.type==='portal')cool+=d*.48
      else warm+=d*d*(.82+.12*Math.sin(t*5+p.x))
    }
  }
  return {warm:Math.min(1,warm),cool:Math.min(1,cool),shade}
}

export function projectJoint(pose,name,u,shadow=false){
  const [x,y,z]=pose.bones[name].o,k=u*pose.scale
  const a=Math.cos(pose.yaw),b=Math.sin(pose.yaw)
  return {x:k*(x*b-y*a+(shadow?z*.59:0)),y:k*((-x*a-y*b)*TY+z*(shadow?.175:-VY)),height:z}
}

// Project the same joints that drive the visible mesh onto the floor. One
// continuous fill prevents overlapping limbs from stacking black seams.
const limbs=[
  ['Hip','Chest',.174],['Chest','Head',.158],['Head','Locks',.119],
  ['UpperR','LowerR',.092],['LowerR','FistR',.064],
  ['UpperL','LowerL',.092],['LowerL','FistL',.064],
  ['ThighL','ShinL',.108],['ThighR','ShinR',.108],
  ['ShinL','BootL',.067],['ShinR','BootR',.067],['Blade','Tip',.017],
  ['FistR','Hammer',.024],['Hammer','Hammer',.103]
]
export function castShadow(c,x,y,frame,u,armed){
  const {pose}=frame,points={}
  const get=name=>points[name]??=projectJoint(pose,name,u,true)
  c.save()
  c.translate(x,y)
  c.beginPath()
  for(const [a,b,weight] of limbs){
    if(a==='Blade'&&!armed)continue
    if(b==='Hammer'&&!pose.work)continue
    const A=get(a),B=get(b),r=weight*u*pose.scale
    const angle=Math.atan2(B.y-A.y,B.x-A.x)
    c.moveTo(A.x+r*Math.sin(angle),A.y-r*Math.cos(angle))
    c.arc(B.x,B.y,r,angle-Math.PI*.5,angle+Math.PI*.5)
    c.arc(A.x,A.y,r,angle+Math.PI*.5,angle+Math.PI*1.5)
    c.closePath()
  }
  c.fillStyle='#0e1722'
  c.globalAlpha=.33-(frame.light?.shade||0)*.2
  c.fill()
  c.globalAlpha=1
  for(const name of ['BootR','BootL']){
    const p=projectJoint(pose,name,u,true)
    const h=Math.max(0,p.height-.09)
    const strength=.88/(1+h*10)
    halo(c,p.x-.064*u,p.y-.016*u,u*(.3+h*.4),'#0b0c15',.46,strength)
  }
  c.restore()
}

export function tracks(c,cam,g){
  if(!g.footfalls?.length)return
  const {u,m}=cam
  const snow=g.region==='xue',sand=g.region==='sha'
  c.save()
  for(const p of g.footfalls){
    const t=g.time-p.start
    if(t<0||t>=1)continue
    const {x,y}=project(cam,p)
    const soft=snow||sand
    const hard=g.mode!=='field'||(!soft&&nearRoad(m,p)<.25)
    c.save()
    c.translate(x,y);c.scale(u,u*TY);c.rotate(p.dir)
    if(soft){
      c.globalAlpha=.49*(1-t)
      c.fillStyle=snow?'#4d6c82':'#824626'
      c.beginPath()
      c.ellipse(0,0,.124,.072,0,0,6.29)
      c.ellipse(-.15,0,.052,.062,0,0,6.29)
      c.fill()
    }
    if(t<.44){
      const k=t/.44
      c.globalAlpha=(hard?.13:.25)*Math.sin(k*Math.PI)
      halo(c,-.11-.29*k,0,.25+.42*k,snow?'#efffff':sand?'#ffc367':'#d6c697',.72)
      c.fillStyle=snow?'#eaffff':sand?'#fbd58a':'#e0c590'
      for(let i=0;i<(hard?3:6);i++){
        const a=i*2.45+p.start,r=k*(.38+.16*Math.sin(i*42))
        c.globalAlpha=(hard?.4:.7)*(1-k)
        c.fillRect(Math.cos(a)*r-.13-k*.22,Math.sin(a)*r,.035*(1-k*.5),.054)
      }
    }
    c.restore()
  }
  c.restore()
}
