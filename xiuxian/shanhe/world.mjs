import {regions,info,tinglei,outer,sanctum} from './geography.mjs'
import {route,straight,flood,raster,rect,disk,dist,clamp,canWalk,nearest,length,segmentDistance,WATER,CLIFF,WALL} from './path.mjs'
export {regions,info}
export const location=(m,id)=>m.pois.find(p=>p.id===id)
export const isCity=(c,p)=>Math.abs(p.x-c.x)<=c.w/2+3&&Math.abs(p.y-c.y)<=c.h/2+3
export function safe(m,p){
  if(m.mode!=='field')return false
  return m.cities.some(c=>isCity(c,p))||m.settlements.some(s=>dist(p,s)<s.r)||
    m.pois.some(a=>(a.type==='secret'||a.type==='exit')&&dist(p,a)<6)
}
export const station=(m,p)=>m.settlements.reduce((s,t)=>dist(p,t)<dist(p,s)?t:s)
export const zoneAt=(m,p)=>m.zones.find(z=>dist(z,p)<z.r)
export function zoneName(m,p){
  if(m.mode!=='field')return m.name
  for(const a of m.pois){
    if(['secret','landmark','boss','event'].includes(a.type)&&dist(a,p)<11)return a.name
  }
  if(m.cities.some(c=>isCity(c,p)))return m.home
  return zoneAt(m,p)?.name||m.name
}
export function rng(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
export function nearRoad(m,p){
  let distance=Infinity
  for(const road of m.roads){
    if(p.x<road.x0-12||p.y<road.y0-12||p.x>road.x1+12||p.y>road.y1+12)continue
    for(let i=1;i<road.points.length;i++){
      const d=segmentDistance(p.x,p.y,road.points[i-1],road.points[i])-road.w/2
      distance=Math.min(distance,d)
    }
  }
  return distance
}
function waterways(m){
  for(const f of [...m.rivers,...m.roads]){
    const xx=f.points.map(p=>p.x),yy=f.points.map(p=>p.y)
    f.x0=Math.min(...xx)-f.w/2;f.x1=Math.max(...xx)+f.w/2
    f.y0=Math.min(...yy)-f.w/2;f.y1=Math.max(...yy)+f.w/2
  }
  for(const f of m.rivers){
    for(let i=1;i<f.points.length;i++){
      const a=f.points[i-1],b=f.points[i]
      const n=Math.ceil(dist(a,b))
      for(let j=0;j<=n;j++)disk(m,a.x+(b.x-a.x)*j/n,a.y+(b.y-a.y)*j/n,f.w/2,WATER)
    }
  }
  for(const p of m.pools)disk(m,p.x,p.y,p.rx,WATER,p.ry)
  for(const b of m.bridges)rect(m,b.x,b.y,b.w,b.h,0)
}
function walls(m){
  for(const c of m.cities){
    const {x,y,w,h}=c
    for(const s of [-1,1]){
      const wallX=x+s*w/2,wallY=y+s*h/2
      for(const edge of [-1,1]){
        rect(m,x,wallY+s*edge*2.5,w+edge*5+1,1,WALL)
        rect(m,wallX+s*edge*2.5,y,1,h+edge*5+1,WALL)
      }
      // Open at the foot of each sloping access ramp, leaving the outer merlon solid.
      for(const end of [-1,1]){
        const rampY=y+end*(h/2-17)
        rect(m,wallX-2.5*s,rampY,1,5,0)
        for(const d of [-1,1])rect(m,wallX-6.5*s,rampY+d*2.75,9,.5,WALL)
        m.ramps.push({x:wallX,y:rampY,s})
      }
      rect(m,x,wallY,14,6,WALL);rect(m,wallX,y,6,14,WALL)
      rect(m,x,wallY,6,6,0);rect(m,wallX,y,6,6,0)
      // Finish the wall walk on both sides of a gate. Ground traffic passes below.
      for(const d of [-1,1]){
        rect(m,x+d*6.5,wallY,1,6,WALL)
        rect(m,wallX,y+d*6.5,6,1,WALL)
        m.props.push({type:'tower',x:x+w/2*d,y:wallY,w:8})
      }
      m.props.push({type:'gate',x,y:wallY,w:21},{type:'arch',x:wallX,y,w:9})
    }
  }
}
export function elevation(m,p){
  for(const {x,y,s} of m.ramps){
    const d=(x-p.x)*s
    if(d>=0&&d<=11&&p.y>=y-2.5&&p.y<y+2.5)return 4*clamp((11-d)/9,0,1)
  }
  for(const c of m.cities){
    const dx=Math.abs(p.x-c.x),dy=Math.abs(p.y-c.y)
    if(isCity(c,p)&&((dx>=c.w/2-2&&dy>6)||(dy>=c.h/2-2&&dx>6)))return 4
  }
  for(const b of m.bridges){
    if(b.wood||Math.abs(p.x-b.x)>b.w/2||Math.abs(p.y-b.y)>b.h/2)continue
    return 1.3*Math.cos((p.x-b.x)*Math.PI/b.w)
  }
  return 0
}

function buildTowns(m){
  const add=(type,x,y,w,solid=false,more={})=>m.props.push({type,x,y,w,solid,...more})
  for(const s of m.settlements){
    const {x,y,style,id}=s
    if(id==='village'){
      // The main lane deliberately leaves the bridge, the first grove, and
      // the smith in view at the same time. Clear the whole centre for combat.
      for(const [type,dx,dy,w,solid] of [
        ['house',-13,-8,10,true],['smithy',-5.5,-6.5,8.4,true],['shop',7,-6.7,7,true],['inn',15,-9,10,true],
        ['willow',-11,1.8,6],['blossom',12.5,.8,5.8],['maple',2,-9,5.2],
        ['pavilion',-14,8.5,6,true],['cottage',17,8,7,true],['shopRed',9,11,5.4,true],
        ['basket',-7.8,-3.4,1.8],['wagon',-6.5,1.5,3.1],['post',-1.9,-4.8,1.15],
        // Keep both sides of the sword drill in view from the high camera.
        ['post',4.6,-4.1,1.2],['post',-4.2,7,1.25],['post',5.9,7.5,1.1],
        ['arch',0,-15,7],['well',4,4.3,2.4,true],['pine',-16,13,5.9],
        ['willow',14.7,13.5,7.2],['willow',-4,16,7.1],['flower',-4.2,-4.4,1.7],
        ['banner',-8.6,-5,1],['boat',-1,22,6.7],['boat',8,24,5]
      ])add(type,x+dx,y+dy,w,!!solid)
      continue
    }
    if(style==='city'){
      for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
        if(i===0||j===0)continue
        add(['palace','inn','house','pavilion','shopRed','house'][Math.abs(i+2*j)%6],
          x+i*23,y-5+j*20,12,true)
      }
      for(const dx of [-1,1]){
        for(const dy of [-50,-34,-19,5,24,41]){
          add(dy%3?'post':'stoneLight',x+dx*5,y+dy,1.5)
          add(dy%2?'blossom':'ginkgo',x+dx*9,y+dy,6)
        }
        for(let i=0;i<5;i++)add(i%2?'shopRed':'shop',x+dx*(13+9*i),y+39,7,true)
      }
      add('palace',x+13,y-55,15,true)
      add('arch',x,y-41,11)
      add('smithy',362,301,8,true)
      add('pavilion',350,249,10,true)
      add('pavilion',434,249,10,true)
      add('shrine',407,271,6,true)
      continue
    }
    const family={farm:['cottage','house','shop'],port:['house','inn','shopRed'],desert:['sandHouse','tent','shopRed'],swamp:['treeHome','shrine','cottage'],frost:['snowHome','snowHome','tent'],forge:['smithy','house','pavilion']}[style]||['house','inn','shop']
    for(const [i,dx,dy,w] of [[0,-10,-5,9],[1,10,-7,8],[2,7,9,7],[0,-10,10,7]]){
      add(family[i],x+dx,y+dy,w,true)
    }
    add(style==='forge'?'smithy':family[2],x+2,y-9,7,true)
    add('post',x-3,y-4,1.4)
    add('well',x-4,y+5,3,true)
    add('wagon',x+8,y+2,3)
    add(style==='frost'?'fir':style==='desert'?'palm':'blossom',x-12,y+2,6)
    add('banner',x+3,y+5,1.3)
    if(id==='harbor')add('ship',728,253,12)
    if(id==='farm')add('wagon',x-4,y+8,4.6,false,{origin:'returned'})
  }
  for(const p of m.pois){
    if(p.type==='secret')add('portal',p.x,p.y-1.4,6)
    if(p.type==='station')add('sign',p.x-2.8,p.y+1.2,1.7)
    if(p.type==='trial'||p.type==='spring')add('shrine',p.x,p.y-1,3.6)
    if(p.type==='event'){
      const prop={he:'wagon',sha:'wagon',xue:'tower',ze:'basket',hai:'ship'}[m.id]
      add(prop,p.x+2.8,p.y-1,m.id==='hai'?9:m.id==='ze'?2.4:4.6,false,{origin:p.id})
    }
    if(p.minor)add({herb:'flower',chest:'chest',campfire:'fire'}[p.type],p.x,p.y,1.75,false,{origin:p.id})
    if(p.theme==='camp')add('tent',p.x+3,p.y-6,6)
    if(p.theme==='tower'||p.theme==='gate')add(p.theme,p.x,p.y-2,13)
    if(p.type==='exit')add(['east','back-hai'].includes(p.id)?'boat':'arch',p.x,p.y-2,8)
    if(p.type==='boss')for(const dx of [-7,7])add('spire',p.x+dx,p.y,2.3,true)
    if(p.id==='herbs')add('flower',p.x,p.y,2.8)
  }
  for(const a of m.props)if(a.solid){
    const w=a.w*(a.type==='spire'?.65:.75)
    rect(m,a.x,a.y,w,a.w*.39,a.type==='cliff'?CLIFF:undefined)
  }
}
function camps(m,random){
  const boss=m.pois.find(a=>a.type==='boss')
  const place=(x,y,level,count,group,extra={})=>{
    m.camps.push({x,y,id:m.id+'-'+m.camps.length,level,count,group,...extra})
  }
  place(boss.x,boss.y,m.max,1,7,{boss:true,name:boss.name})
  if(m.id==='he'){
    place(120,417,1,6,2,{name:'竹林外沿'})
    place(171,436,1,5,0,{name:'桥头妖狼',story:'wolf'})
    place(242,436,3,11,3,{name:'拦路山贼'})
    place(156,139,6,9,0,{name:'银杏哨台',elite:true,story:'handler'})
    place(98,365,2,7,2,{name:'柳堤竹魅'})
    place(92,304,3,12,2,{name:'竹魅林地'})
    place(300,453,4,8,3,{name:'禾丰劫匪'})
  }else{
    const p=m.settlements[0]
    const a=nearest(m,{x:p.x-59,y:p.y+13},22,p=>!safe(m,p))
    if(a)place(a.x,a.y,m.min,10,0,{name:m.home+'郊野'})
  }
  // Best of a small set of candidates keeps encounters spread out. Authored
  // camps come first, so exploring in another order never changes their ids.
  const target=m.id==='he'?76:52
  while(m.camps.length<target){
    let best=null,score=0
    for(let i=0;i<54;i++){
      const p={x:19+random()*(m.width-38),y:19+random()*(m.height-38)}
      if(safe(m,p)||!canWalk(m,p.x,p.y)||nearRoad(m,p)<3)continue
      if(m.settlements.some(s=>dist(s,p)<s.r+16)||m.pois.some(s=>dist(s,p)<14))continue
      const nearestGap=Math.min(...m.camps.map(c=>dist(c,p)))
      if(nearestGap>score){score=nearestGap;best=p}
    }
    if(!best)continue
    const {x,y}=best
    const d=dist(best,m.settlements[0])
    const level=clamp(m.min+Math.floor((d/690+random()*.25)*(m.max-m.min)),m.min,m.max)
    const dense=m.camps.length%6===0
    const count=dense?15+Math.floor(random()*10):8+Math.floor(random()*7)
    const group=m.camps.length%6
    place(x,y,level,count,group,{elite:dense||random()<.14,dense})
  }
  for(const c of m.camps)if(c.dense){
    m.props.push({type:'tent',x:c.x-4,y:c.y-4,w:4.5},{type:'fire',x:c.x+2,y:c.y+1,w:1.5},{type:'banner',x:c.x-1,y:c.y-5,w:1.4})
  }
}
function groundFeatures(m,random){
  for(let i=0;i<Math.floor(m.width*m.height/1600);i++){
    const x=random()*(m.width-18)+9,y=random()*(m.height-18)+9
    if(m.bridges.some(b=>Math.hypot(b.x-x,b.y-y)<30)||nearRoad(m,{x,y})<9||safe(m,{x,y})||m.pois.some(a=>dist({x,y},a)<13)||
       m.camps.some(a=>dist({x,y},a)<9)||!canWalk(m,x,y))continue
    const w=4+random()*8
    m.props.push({type:m.id==='sha'?'redCliff':'cliff',x,y,w,solid:true})
    disk(m,x,y,w*.41,CLIFF,w*.24)
  }
  let n=0
  for(const road of m.roads){
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1],b=road.points[i],d=dist(a,b)
      for(let j=32;j<d-10;j+=59){
        const x=a.x+(b.x-a.x)*j/d-(b.y-a.y)/d*(road.w/2+2)
        const y=a.y+(b.y-a.y)*j/d+(b.x-a.x)/d*(road.w/2+2)
        if(!canWalk(m,x,y)||safe(m,{x,y})||m.pois.some(p=>dist(p,{x,y})<8))continue
        const type=['herb','sign','chest','campfire'][n++%4]
        if(type==='sign')m.props.push({type,x,y,w:1.6})
        else{
          const name={herb:'灵草',chest:'旧木匣',campfire:'旅人篝火'}[type]
          const id=m.id+'-road-'+n
          m.pois.push({x,y,id,name,type,minor:true})
          m.props.push({type:{herb:'flower',chest:'chest',campfire:'fire'}[type],x,y,w:1.55,origin:id})
        }
      }
    }
  }
}
function generate(id){
  const spec=info(id==='trial'?'he':id)
  if(!spec)throw Error('无此地图 '+id)
  const field=id===spec.id
  const m={...spec,id,region:spec.id,mode:field?'field':id==='trial'?'trial':'secret',
    props:[],cities:[],settlements:[],zones:[],plots:[],pois:[],camps:[],ramps:[],
    roads:[],rivers:[],bridges:[],pools:[]}
  if(!field)Object.assign(m,{width:48,height:48,name:id==='trial'?'问心台':m.realm,start:'spring'})
  const random=rng(700+regions.indexOf(spec))
  raster(m)
  if(!field)sanctum(m)
  else if(id==='he')tinglei(m)
  else outer(m)
  waterways(m)
  walls(m)
  buildTowns(m)
  if(field){
    // Resolve local diversions around built-up plots and through bridge decks
    // before choosing camps. The displayed and navigated road is identical.
    for(const road of m.roads){
      const pts=[road.points[0]]
      for(const b of road.points.slice(1)){
        const a=pts.at(-1)
        if(straight(m,a,b))pts.push(b)
        else{
          const detour=route(m,a,b)
          if(!detour)throw Error(m.name+'道路未通 '+b.x+','+b.y)
          pts.push(...detour)
        }
      }
      road.points=pts
      road.x0=Math.min(...pts.map(p=>p.x))-road.w/2;road.x1=Math.max(...pts.map(p=>p.x))+road.w/2
      road.y0=Math.min(...pts.map(p=>p.y))-road.w/2;road.y1=Math.max(...pts.map(p=>p.y))+road.w/2
    }
    const pts=m.roads[0].points
    m.mainRoadLength=length(pts[0],pts.slice(1))
    camps(m,random)
    groundFeatures(m,random)
  }
  if(!field)for(const p of m.props)if(p.solid)rect(m,p.x,p.y,p.w*.68,p.w*.4,CLIFF)
  for(const p of m.pois)if(!canWalk(m,p.x,p.y)){
    const q=nearest(m,p,5)
    if(q)Object.assign(p,q)
  }
  m.connected=flood(m,location(m,m.start))
  return m
}
// Retain the current and the most recently visited map, e.g. entering a secret
// and leaving it should not rebuild the whole province.
const maps=new Map()
export function region(id){
  if(!maps.has(id)){
    if(maps.size>=2)maps.delete(maps.keys().next().value)
    maps.set(id,generate(id))
  }
  return maps.get(id)
}

// A saved expedition can change what stands in town. Maps are shared and
// cached, so resolve these small visual changes per profile.
export function visibleProp(prop,p){
  const id=prop.origin
  if(!id)return true
  if(id==='returned')return p.relics?.includes('grain')||false
  if(id.startsWith('event-')&&id!=='event-he')return true
  return !p.timers[id]
}
