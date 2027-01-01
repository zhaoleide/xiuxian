import {makeMesh,point} from './nav.mjs'
// Coordinates are percentages of each orthographic plate, top left origin.
const court=Array.from({length:48},(_,i)=>{
  const a=i*Math.PI/24
  return [50+41*Math.cos(a),50+39*Math.sin(a)]
})
export const maps={
 arena:['问心台',[50,62],court],
 village:['听雷渡',[43,43],[[14,46],[34,30],[58,22],[69,28],[88,6],[92,10],[77,31],[70,64],[60,84],[31,85],[26,69],[20,65]]],
 bridge:['石拱桥',[16,61],[[3,75],[15,56],[33,46],[41,32],[68,23],[82,19],[96,4],[91,31],[76,58],[71,78],[48,74],[39,54],[25,56],[4,87]]],
 fork:['银杏岭',[18,50],[[3,47],[34,46],[47,31],[59,20],[64,24],[45,47],[68,61],[78,53],[80,38],[74,30],[90,10],[92,22],[83,40],[80,67],[98,87],[96,94],[71,73],[44,61],[32,54],[4,54]]],
 mill:['旧水磨',[15,44],[[4,34],[18,43],[44,31],[59,43],[79,43],[96,42],[95,48],[87,53],[88,61],[57,75],[14,59]]],
 forge:['铸剑坊',[15,51],[[3,45],[16,44],[25,28],[68,28],[89,43],[93,32],[96,40],[88,54],[87,65],[71,82],[41,87],[15,60],[3,56]]],
 pool:['沉剑潭',[22,47],[[4,46],[14,45],[20,35],[30,35],[46,17],[74,15],[90,35],[91,63],[75,83],[26,86],[15,55],[4,53]],[[39,31,1.3],[67,79,1.5]]]
}
const cache=new Map()
export function terrain(zone){
  const [,,shape,blocks]=maps[zone]
  if(!cache.has(zone))cache.set(zone,makeMesh(zone,[shape],blocks))
  return cache.get(zone)
}
export function position(zone,pct) {
  const [x,,z]=point(...pct)
  return terrain(zone).at(x,z)
}
