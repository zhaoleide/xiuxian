// The collision raster is local to the active landscape. A cell is half a metre.
// Walkers and projectiles share it, with shallow water transparent to projectiles.
export const WATER=1, SOLID=2, CLIFF=3, WALL=4
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export function length(a,path){
  let sum=0
  for(const b of path){sum+=dist(a,b);a=b}
  return sum
}
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
export function segmentDistance(x,y,a,b){
  const u=b.x-a.x,v=b.y-a.y
  const t=clamp(((x-a.x)*u+(y-a.y)*v)/(u*u+v*v||1),0,1)
  return Math.hypot(x-a.x-u*t,y-a.y-v*t)
}
export function raster(m){
  m.stride=2*m.width
  m.tiles=new Uint8Array(m.stride*m.height*2)
}
export function rect(m,x,y,w,h,value=SOLID){
  const l=Math.max(Math.floor((x-w/2)*2),0), r=Math.min(Math.ceil((x+w/2)*2),m.stride)
  if(l>=r)return
  const top=Math.max(Math.floor((y-h/2)*2),0),end=Math.min(Math.ceil((y+h/2)*2),m.height*2)
  for(let j=top;j<end;j++)m.tiles.fill(value,j*m.stride+l,j*m.stride+r)
}
export function disk(m,x,y,r,value=SOLID,ry=r){
  for(let j=Math.max(0,Math.floor((y-ry)*2));j<Math.min(m.height*2,Math.ceil((y+ry)*2));j++){
    const d=(j*.5+.25-y)/ry
    if(Math.abs(d)>1)continue
    const span=r*Math.sqrt(1-d*d)
    const l=clamp(Math.floor((x-span)*2),0,m.stride),h=clamp(Math.ceil((x+span)*2),0,m.stride)
    m.tiles.fill(value,j*m.stride+l,j*m.stride+h)
  }
}
export function tile(m,x,y) {
  if(!(x>=0&&y>=0&&x<m.width&&y<m.height))return CLIFF
  return m.tiles[Math.floor(y*2)*m.stride+Math.floor(x*2)]
}
export const canWalk=(m,x,y)=>tile(m,x,y)===0
// Test each cell crossed by the segment, including diagonals at a corner.
function ray(m,a,b,pass) {
  if(tile(m,a.x,a.y)>pass||tile(m,b.x,b.y)>pass)return false
  const x=a.x*2,y=a.y*2,dx=b.x*2-x,dy=b.y*2-y
  const toX=Math.floor(b.x*2),toY=Math.floor(b.y*2)
  let i=Math.floor(x),j=Math.floor(y)
  const sx=Math.sign(dx),sy=Math.sign(dy)
  const ux=dx?Math.abs(1/dx):Infinity,uy=dy?Math.abs(1/dy):Infinity
  let tx=dx?(sx>0?i+1-x:x-i)*ux:Infinity
  let ty=dy?(sy>0?j+1-y:y-j)*uy:Infinity
  while(i!==toX||j!==toY){
    if(i===toX){j+=sy}
    else if(j===toY){i+=sx}
    else if(Math.abs(tx-ty)<1e-9){
      if(m.tiles[j*m.stride+i+sx]>pass||m.tiles[(j+sy)*m.stride+i]>pass)return false
      i+=sx;j+=sy;tx+=ux;ty+=uy
    }else if(tx<ty){i+=sx;tx+=ux}
    else{j+=sy;ty+=uy}
    if(m.tiles[j*m.stride+i]>pass)return false
  }
  return true
}
export const straight=(m,a,b)=>ray(m,a,b,0)
export const line=(m,a,b)=>ray(m,a,b,WATER)
export function nearest(m,p,r=5,filter=()=>true){
  if(canWalk(m,p.x,p.y)&&filter(p))return {x:p.x,y:p.y}
  for(let d=.5;d<=r;d+=.5){
    for(let a=0;a<Math.PI*2;a+=.45/d){
      const t={x:p.x+Math.cos(a)*d,y:p.y+Math.sin(a)*d}
      if(canWalk(m,t.x,t.y)&&filter(t))return t
    }
  }
  return null
}

class Frontier {
  constructor(){this.h=[]}
  push(key,f,cost) {
    const h=this.h, value={key,f,cost}
    let i=h.length
    while(i>0){
      const parent=(i-1)>>1
      if(h[parent].f<=f)break
      h[i]=h[parent];i=parent
    }
    h[i]=value
  }
  pop(){
    const h=this.h,top=h[0],end=h.pop()
    if(h.length){
      let i=0
      for(let c=1;c<h.length;c=2*i+1){
        if(c+1<h.length&&h[c+1].f<h[c].f)c++
        if(h[c].f>=end.f)break
        h[i]=h[c];i=c
      }
      h[i]=end
    }
    return top
  }
}
const dirs=[[0,1],[1,0],[0,-1],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]
function workArea(m){
  const n=m.tiles.length
  if(!m.search)m.search={seen:new Uint32Array(n),parent:new Int32Array(n),cost:new Float32Array(n),stamp:0}
  if(++m.search.stamp===0xffffffff){m.search.stamp=1;m.search.seen.fill(0)}
  return m.search
}
// Weighted octile A* with swept line-of-sight smoothing. Reuse memory even when
// pursuing a moving target. Work is bounded by explored cells, not map area.
export function route(m,a,b,limit=350000) {
  if(!a||!b||!canWalk(m,a.x,a.y)||!canWalk(m,b.x,b.y))return null
  if(m.connected){
    const index=p=>Math.floor(p.y*2)*m.stride+Math.floor(p.x*2)
    if(m.connected[index(a)]!==m.connected[index(b)])return null
  }
  const end={x:b.x,y:b.y}
  if(straight(m,a,b))return [end]
  if(dist(a,b)>18){
    const coarse=macroPath(m,a,end,limit)
    if(coarse)return coarse
  }
  const {stride:w,tiles}=m,{seen,cost,parent,stamp}=workArea(m)
  const start=Math.floor(a.y*2)*w+Math.floor(a.x*2)
  const tx=Math.floor(b.x*2),ty=Math.floor(b.y*2),target=ty*w+tx
  const q=new Frontier()
  q.push(start,0,0)
  seen[start]=stamp;cost[start]=0
  while(q.h.length&&limit-->0){
    const {key,cost:g}=q.pop()
    if(cost[key]+.001<g)continue
    const x=key%w,y=(key-x)/w
    if(key===target){
      let raw=[end]
      for(let k=target;k!==start;k=parent[k])raw.push({x:(k%w+.5)*.5,y:((k/w|0)+.5)*.5})
      raw.push({x:(start%w+.5)*.5,y:((start/w|0)+.5)*.5})
      const result=[]
      let prev=a
      for(let i=raw.length-1;i>=0;){
        // Walk until the next turn is occluded. Skip grid centres whenever safe.
        while(i>0&&straight(m,prev,raw[i-1]))i--
        if(!straight(m,prev,raw[i]))return null
        result.push(prev=raw[i--])
      }
      return result
    }
    for(const [dx,dy] of dirs){
      const v=key+dy*w+dx
      if(x+dx<0||x+dx>=w||tiles[v]!==0)continue
      if(dx&&dy&&(tiles[key+dx]||tiles[key+dy*w]))continue
      const next=g+(dx&&dy?1.41421356:1)
      if(seen[v]===stamp&&cost[v]<=next+.001)continue
      const u=Math.abs(tx-x-dx),t=Math.abs(ty-y-dy)
      const h=Math.max(u,t)+Math.min(u,t)*.41421356
      cost[v]=next;seen[v]=stamp;parent[v]=key
      q.push(v,next+h*1.28,next)
    }
  }
  return null
}

// For longer trips use a sparse graph of two-metre steps. A cached edge
// always represents a complete collision-tested segment, even over a gate.
// Short chases and endpoints in narrow alleys can still use the fine grid.
function macroPath(m,a,b,limit){
  const width=m.width/2,n=m.width*m.height/4
  if(!m.macro)m.macro={tiles:new Uint8Array(n),edges:new Uint16Array(n)}
  const {edges}=m.macro,{seen,cost,parent,stamp}=workArea(m.macro)
  const prev=new Frontier()
  const fromX=Math.floor(a.x/2),fromY=Math.floor(a.y/2)
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const x=fromX+i,y=fromY+j,p={x:x*2+1,y:y*2+1}
    if(!straight(m,a,p))continue
    const v=y*width+x,d=dist(a,p)
    prev.push(v,d+dist(p,b)*1.19,d)
    seen[v]=stamp;parent[v]=-1;cost[v]=d
  }
  const pos=k=>({x:k%width*2+1,y:Math.floor(k/width)*2+1})
  while(prev.h.length&&limit-->0){
    const {key,cost:g}=prev.pop()
    if(g>cost[key]+.001)continue
    const p=pos(key)
    if(dist(p,b)<12&&straight(m,p,b)){
      const reverse=[b]
      for(let k=key;k>=0;k=parent[k])reverse.push(pos(k))
      const steps=[]
      let start=a
      for(let i=reverse.length-1;i>=0;){
        while(i>0&&straight(m,start,reverse[i-1]))i--
        steps.push(start=reverse[i--])
      }
      return steps
    }
    if(!edges[key]){
      let mask=256
      for(let i=0;i<8;i++){
        const [dx,dy]=dirs[i]
        if(straight(m,p,{x:p.x+dx*2,y:p.y+dy*2}))mask|=1<<i
      }
      edges[key]=mask
    }
    for(let i=0;i<8;i++)if(edges[key]&(1<<i)){
      const [dx,dy]=dirs[i],v=key+dx+dy*width,d=g+(dx&&dy?Math.SQRT2*2:2)
      if(seen[v]===stamp&&cost[v]<=d+.001)continue
      cost[v]=d;seen[v]=stamp;parent[v]=key
      prev.push(v,d+dist(pos(v),b)*1.19,d)
    }
  }
  return null
}

// The permanent terrain is static within one map. One four-neighbour flood
// avoids running two A* searches for every click on a cut-off island.
export function flood(m,p){
  const bits=new Uint8Array(m.tiles.length),queue=new Int32Array(m.tiles.length)
  const w=m.stride,tiles=m.tiles
  let first=0,last=0
  function mark(k){
    if(tiles[k]===0&&!bits[k]){
      bits[k]=1
      queue[last++]=k
    }
  }
  mark(Math.floor(p.y*2)*w+Math.floor(p.x*2))
  while(first<last){
    const k=queue[first++],col=k%w
    if(col)mark(k-1)
    if(col!==w-1)mark(k+1)
    mark(k+w);mark(k-w)
  }
  return bits
}
