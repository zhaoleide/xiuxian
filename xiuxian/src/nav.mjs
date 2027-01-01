// The ortho projection maps the painted terrain onto a 32 m wide height field.
export const tilt = 38 * Math.PI / 180, W = 32, D = 18 / Math.sin(tilt)
export const distance = (a,b) => Math.hypot(a[0]-b[0],a[2]-b[2])
export const angle = (a,b) => Math.atan2(b[0]-a[0],b[2]-a[2])
export function point(x,z) { return [W*x/100,0,D*z/100] }
export function ground(zone,x,z) {
  const u = x/W
  const y = zone==='bridge' && u<.37 ? .85 * Math.sin(Math.PI*u/.37) :
    zone==='village' && u>.69 ? .72*Math.sin(Math.PI*(u-.69)/.31) :
    zone==='pool' ? Math.max(0,Math.min(.19,(.352-u)*3)) : 0
  return [x,y,z]
}
function inPoly(x,z,points) {
  let inside=false
  for(let i=0,j=points.length-1;i<points.length;j=i++) {
    const [a,b]=points[i], [c,d]=points[j]
    if((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) inside=!inside
  }
  return inside
}
export function makeMesh(zone,polys,blocks=[]) {
  const at=(x,z)=>ground(zone,x,z)
  const ok=(x,z)=>polys.some(p=>inPoly(x/W*100,z/D*100,p)) &&
    !blocks.some(([a,b,r])=>Math.hypot(x-a*W/100,z-b*D/100)<r)
  const size=.32, cols=Math.ceil(W/size), rows=Math.ceil(D/size)
  const cells=Array.from({length:rows*cols},(_,i)=>{
    const x=(i%cols+.5)*size,z=(Math.floor(i/cols)+.5)*size
    return ok(x,z)?at(x,z):null
  })
  // Triangle pairs share the grid edges, never join across closed corners.
  const triangles=[]
  for(const p of cells) if(p) {
    const [x,,z]=p,h=size/2
    const a=at(x-h,z-h),b=at(x+h,z-h),c=at(x+h,z+h),d=at(x-h,z+h)
    triangles.push(a,d,c,a,c,b)
  }
  return {at,ok,cells,cols,size,triangles}
}
export function clear(a,b,m) {
  const n=Math.ceil(distance(a,b)/.09)
  for(let k=1;k<=n;k++)
    if(!m.ok(a[0]+(b[0]-a[0])*k/n,a[2]+(b[2]-a[2])*k/n))return false
  return true
}
export function route(from,to,m) {
  if(!to||!m.ok(to[0],to[2]))return []
  const goal=m.at(to[0],to[2])
  if(clear(from,goal,m)) return [goal]
  const {cells,cols}=m
  function nearest(p) {
    let best=-1,d=Infinity
    for(let i=0;i<cells.length;i++)if(cells[i]){
      const gap=distance(cells[i],p)
      if(gap<d && clear(p,cells[i],m)){d=gap;best=i}
    }
    return best
  }
  const a=nearest(from), b=nearest(goal), q=[a], prev=new Map([[a,null]])
  if(a<0||b<0)return []
  for(let i=0;i<q.length&&!prev.has(b);i++){
    const n=q[i]
    for(const t of [n+1,n-1,n+cols,n-cols]){
      if(cells[t]&&!prev.has(t)&&distance(cells[n],cells[t])<.4&&clear(cells[n],cells[t],m)){
        prev.set(t,n);q.push(t)
      }
    }
  }
  if(!prev.has(b))return []
  const path=[goal],out=[]
  for(let i=b;i!==null;i=prev.get(i)) path.push(cells[i])
  let p=from
  while(path.length){
    const j=path.findIndex(t=>clear(p,t,m))
    if(j<0)return []
    p=path[j];out.push(p);path.length=j
  }
  return out
}
export function move(actor,dir,meters,m) {
  const [x,,z]=actor.pos, dx=Math.sin(dir)*meters,dz=Math.cos(dir)*meters
  for(const [a,b] of [[dx,dz],[dx,0],[0,dz]]){
    if(Math.hypot(a,b)>.00001&&clear(actor.pos,[x+a,0,z+b],m)){
      actor.pos=m.at(x+a,z+b);actor.moving=true;return true
    }
  }
  return false
}
