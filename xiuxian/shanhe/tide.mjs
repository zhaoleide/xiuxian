// When the wave recedes a pair of stepping-stone paths lead in from the
// flanks. Reaching the inner ring is optional, even during automatic combat.
const paths=[-1,1].map(d=>({id:d<0?'west-reef':'east-reef',type:'shoal',name:'踏石入内环',
  x:24+10.5*d,y:27,tx:24+3*d,ty:24}))
export function shoals(g){
  const s=g.secret
  return g.map.id==='yan'&&s&&!s.surge&&!s.resting&&!s.delay&&s.tideAt>g.time?paths:[]
}
export function crossShoal(g,p){
  const h=g.hero
  if(!shoals(g).includes(p)||h.freezeUntil>g.time||h.rootUntil>g.time||h.busyUntil>g.time)return false
  const x=h.x,y=h.y
  if(!g.move(h,p.tx-x,p.ty-y))return false
  g.walk=g.target=null
  h.dir=Math.atan2(p.ty-y,p.tx-x)
  g.effects.push({kind:'dash',x,y,tx:p.tx,ty:p.ty,start:g.time,duration:.37,radius:.6,school:'sword'})
  g.sound('flight')
  return true
}
