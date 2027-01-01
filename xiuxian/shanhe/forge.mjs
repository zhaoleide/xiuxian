import {projectJoint} from './stage-light.mjs'
import {halo,noise} from './spell-light.mjs'

// The top of the hot bar is the reference point for the right hand.
// Its screen position stays fixed, including while the smith looks around.
export function forge(ctx,x,y,u,pose){
  const top=projectJoint(pose,'Anvil',u)
  const {age,impact}=pose.work
  const c=ctx
  c.save()
  c.translate(x+top.x,y+top.y)
  c.scale(u*pose.scale,u*pose.scale)
  const patch=(paint,...v)=>{
    c.fillStyle=paint;c.beginPath();c.moveTo(v[0],v[1])
    for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1])
    c.closePath();c.fill()
  }
  const wood=c.createLinearGradient(-.29,0,.29,0)
  for(const [pos,color] of [[0,'#3d251d'],[.19,'#94613b'],[.38,'#805339'],[.76,'#49312a'],[1,'#2d211f']])wood.addColorStop(pos,color)
  halo(c,.09,.485,.59,'#100f12',.4,.84)
  patch(wood,-.233,.215,.23,.218,.28,.494,.132,.561,-.145,.56,-.29,.486)
  for(let i=0;i<13;i++){
    const x=i*.033-.2
    patch(i%3?'#211312aa':'#ffc47c88',x,.25,x*1.2,.406+noise(i)*.12,x+.013,.24)
  }
  for(const h of [.286,.428]){
    patch('#32272a',-.253,h,.243,h,.25,h+.046,.012,h+.083,-.261,h+.045)
    patch('#ae8971',-.253,h,-.053,h+.036,.246,h,-.053,h+.055)
  }
  patch('#bc8552',-.253,.226,-.11,.155,.114,.159,.248,.213,.108,.292,-.118,.286)
  const iron=c.createLinearGradient(-.27,0,.3,0)
  for(const [pos,color] of [[0,'#2b2225'],[.3,'#64504a'],[.54,'#342834'],[.9,'#17151d']])iron.addColorStop(pos,color)
  patch(iron,-.415,.006,.363,.017,.23,.144,.114,.146,.095,.195,.219,.234,-.186,.243,
    -.12,.166,-.161,.118,-.337,.114)
  patch('#8b7669',-.214,.232,-.129,.154,-.12,.201,.015,.239)
  patch('#7d8083',-.43,.008,-.325,-.055,.237,-.04,.435,.006,.161,.062,-.283,.052)
  patch('#cfba9d',-.43,.008,-.284,.038,.201,.048,.433,.006,.172,.074,-.275,.062)
  patch('#aa3112',-.29,.004,.282,-.022,.254,.02,-.28,.041)
  patch('#ffac47',-.309,-.013,.28,-.036,.289,-.013,-.283,.018)
  halo(c,0,-.014,.375,'#ff6f12',.51,.39+impact*.46)
  if(age<.32){
    const t=age/.32
    c.globalCompositeOperation='lighter'
    halo(c,0,0,.55*(1-t),'#ffac38',.55,1-t)
    for(let i=0;i<13;i++){
      const direction=i%2?1:-1,k=.36+noise(i+1)*.62
      const sx=direction*t*k,sy=t*(.49*t-.3-noise(i+3)*.93)
      c.globalAlpha=1-t*t
      patch(i%3?'#ffb33c':'#fff3bc',sx,sy,sx+.021,sy+.019,sx+direction*(1-t)*.085,sy+(t-k)*.085)
    }
  }
  c.restore()
}
