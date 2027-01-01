import {dist,tile,WATER,clamp} from './path.mjs'
import {elevation,rng,zoneAt,nearRoad,isCity} from './world.mjs'
export const TY=.62, VY=Math.sqrt(1-TY*TY),CHUNK=16
export function camera(m,p,w,h,zoom=1){
  const u=Math.max(w/m.width,h/(m.height*TY),w/68,clamp(Math.min(w/29,h/16),25,88)*zoom)
  const cx=clamp(p.x,w/(2*u),m.width-w/(2*u))
  const cy=clamp(p.y-elevation(m,p)*VY/TY,h*.53/(u*TY),m.height-h*.47/(u*TY))
  return {m,w,h,u,cx,cy,ox:w*.5-cx*u,oy:h*.53-cy*u*TY}
}
export function project(c,p,z=elevation(c.m,p)){
  return {x:c.ox+p.x*c.u,y:c.oy+c.u*(p.y*TY-z*VY)}
}
export function unproject(c,p){
  const x=(p.x-c.ox)/c.u
  const y=(p.y-c.oy)/(c.u*TY)
  const top={x,y:y+4*VY/TY}
  if(elevation(c.m,top)===4)return top
  // A top edge can project north of its own footprint. Intersect the
  // ray with each raised surface before trying the ground underneath it.
  for(const r of [...c.m.ramps,...c.m.bridges]){
    if(Math.abs(x-r.x)>Math.max(11,r.w/2||0))continue
    const height=elevation(c.m,{x,y:r.y})
    const q={x,y:Math.round((y+height*VY/TY)*1e8)/1e8}
    if(height>0&&elevation(c.m,q)===height)return q
  }
  return {x,y}
}
export const trees=new Set(['willow','broadleaf','bamboo','pine','blossom','fir','maple','ginkgo','palm'])
function canopy(m,p,roll){
  const kind=zoneAt(m,p)?.biome
  if(m.region==='sha')return roll<.57?'palm':'bush'
  if(m.region==='xue')return roll<.83?'fir':'pine'
  if(m.region==='hai')return roll<.61?'palm':'broadleaf'
  if(m.region==='ze')return roll<.42?'willow':'broadleaf'
  if(kind==='bamboo'||m.id==='gu')return roll<.88?'bamboo':'pine'
  if(kind==='ginkgo')return roll<.76?'ginkgo':'maple'
  if(kind==='pool')return roll<.47?'blossom':'pine'
  if(kind==='marsh'||kind==='willow'||kind==='farmfield')return roll<.78?'willow':'blossom'
  return ['pine','broadleaf','pine','broadleaf','ginkgo','maple','bamboo'][Math.floor(roll*7)]
}
// Only the immediate neighbourhood gets detailed foliage. Re-entering a
// chunk regenerates the same placements without persisting thousands of trees.
export function decorations(m,ix,iy){
  const random=rng((ix+381)*173699+(iy+924)*797739+m.region.charCodeAt(0))
  const out=[],x0=ix*CHUNK,y0=iy*CHUNK
  const centre={x:x0+8,y:y0+8}
  const props=m.props.filter(p=>dist(p,centre)<22)
  const near=m.pois.filter(a=>dist(a,centre)<17)
  const camps=m.camps.filter(a=>dist(a,centre)<25)
  const plots=m.plots.filter(a=>dist(a,centre)<49)
  const forest=zoneAt(m,centre)?.biome
  const density=forest==='bamboo'?10:forest==='farmfield'?2:m.region==='sha'?3:6
  for(let i=0;i<density+39;i++){
    const x=x0+random()*CHUNK,y=y0+random()*CHUNK, p={x,y}
    if(m.bridges.some(b=>Math.abs(x-b.x)<b.w/2+1&&Math.abs(y-b.y)<b.h/2+1))continue
    const type=tile(m,x,y)
    if(type===WATER){
      if(random()<.25&&(m.region==='he'||m.region==='ze')&&m.mode==='field')out.push({type:'lotus',x,y,w:.7+random()*1.2})
      continue
    }
    if(type||plots.some(q=>Math.abs(q.x-x)<q.w/2&&Math.abs(q.y-y)<q.h/2))continue
    if(m.cities.some(c=>isCity({...c,w:c.w+4,h:c.h+4},p)))continue
    if(m.mode!=='field'&&dist(p,{x:24,y:24})<19)continue
    if(near.some(a=>dist(a,p)<2.4))continue
    const d=nearRoad(m,p)
    if(d<.1)continue
    const water=[[-1,0],[1,0],[0,-1],[0,1]].some(([a,b])=>tile(m,x+a*2,y+b*2)===WATER)
    if(i<density){
      if(d<1.5||camps.some(a=>dist(a,p)<7)||m.settlements.some(a=>dist(a,p)<a.r*.9)||
        props.some(a=>dist(a,p)<a.w*.6+2)||out.some(a=>a.w>3&&dist(a,p)<2.8))continue
      const type=canopy(m,p,random())
      out.push({type,x,y,w:type==='bush'?1+random():3.5+random()*3.9,flip:random()<.48})
    }else{
      if(m.settlements.some(a=>dist(a,p)<a.r*.65))continue
      const type=water?'reeds':m.region==='xue'?(random()<.13?'crystal':'stones'):
        m.region==='sha'?(random()<.64?'stones':'wheat'):
        m.region==='ze'&&random()<.31?'mushroom':random()<.42?'bush':random()<.6?'flower':'stones'
      const factor=type==='stones'?.86:1
      out.push({type,x,y,w:(.42+1.4*random())*factor,flip:random()<.5})
    }
  }
  return out
}

export function area(c,padding=0){
  return {x0:Math.max(0,Math.floor(-c.ox/c.u/CHUNK)),
    y0:Math.max(0,Math.floor(-c.oy/c.u/TY/CHUNK)),
    x1:Math.min(c.m.width/CHUNK-1,Math.floor((c.w-c.ox)/c.u/CHUNK)),
    y1:Math.min(c.m.height/CHUNK-1,Math.floor(((c.h-c.oy)/c.u/TY+padding)/CHUNK))}
}
