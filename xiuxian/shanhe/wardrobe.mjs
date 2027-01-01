// Extra joint-local geometry for the travelling coat, trim and village tools.
// Use the mesh's original material names so changing schools recolours every
// part of a garment together. All dimensions use the rig's bind units.
export function wardrobe(materials){
  const result=[]
  const gold='Brass',deep='Slate',cloth='Cloud fabric',piping='Surf'
  function piece(name,role,make){
    const v=[],indices=[],mats=[]
    function strip(rows,tint){
      const n=rows[0].length,base=v.length/6
      for(let i=0;i<rows.length;i++)for(let j=0;j<n;j++){
        const a=rows[i][j],b=rows[i][j+1]||rows[i][j-1],c=rows[i+1]?.[j]||rows[i-1][j]
        const [ux,uy,uz]=b.map((x,k)=>x-a[k]),[vx,vy,vz]=c.map((x,k)=>x-a[k])
        const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
        const d=((j+1===n)===(i+1===rows.length)?1:-1)/(Math.hypot(x,y,z)||1)
        v.push(...a,x*d,y*d,z*d)
        if(i&&j){
          const q=4*(base+i*n+j),h=4*n
          indices.push(q-h-4,q-h,q,q-h-4,q,q-4)
          const id=materials.indexOf(typeof tint==='function'?tint(i-1,j-1):tint)
          mats.push(id,id)
        }
      }
    }
    function hoop(z,r,length,tint){
      strip([z,z-length].map(h=>Array.from({length:17},(_,j)=>{
        const a=-j*Math.PI/8
        return [Math.cos(a)*r,Math.sin(a)*r*1.05,h]
      })),tint)
    }
    function box(x,y,z,w,d,h,tint){
      const ends=[-1,1].map(k=>[[-1,-1],[-1,1],[1,1],[1,-1],[-1,-1]].map(
        ([i,j])=>[x+i*w/2,y+j*d/2,z+k*h/2]))
      strip(ends,tint)
      for(const [a,b,c,d] of ends)strip([[a,b],[d,c]],tint)
    }
    make(strip,hoop,box)
    result.push({name,role,twoSides:true,v:new Float32Array(v),
      indices:new Uint16Array(indices),materials:new Uint8Array(mats)})
  }
  piece('Chest','hero',strip=>{
    for(const s of [-1,1]){
      // Crossed inner lapels and the edge of the short shoulder mantle.
      const lapel=[[.061,.018,.46],[.104,-.096,.399],[.066,-.15,.305],
        [-.014,-.158,.23],[-.112,-.123,.134],[-.15,-.059,.023]]
      strip(lapel.map(([x,y,z])=>[-.009,.014,.022,.049].map(offset=>
        [s*(x+offset*.8),y-.01+(s<0?.009:0),z-offset*.67])),
        (_,j)=>[deep,gold,cloth][j])
      const edge=[[.066,.035,.462],[.18,.061,.413],[.213,.062,.319],
        [.174,.102,.22],[.115,.126,.134],[.148,.058,.029]]
      strip(edge.map(([x,y,z])=>[0,.015,.042,.058].map(q=>[s*(x-q),y+q*.54,z+q*.2])),
        (_,j)=>[cloth,deep,gold][j])
    }
  })
  for(const side of [-1,1]){
    const suffix=side<0?'R':'L'
    piece('Upper'+suffix,'hero',(_,hoop)=>{
      hoop(-.072,.111,.047,cloth)
      hoop(-.073,.113,.009,gold)
      hoop(-.108,.113,.012,deep)
      hoop(-.228,.115,.018,deep)
    })
    piece('Thigh'+suffix,'hero',strip=>{
      const panel=[.016,.1,.23,.36,.474,.49,.522,.536]
      strip(panel.map(d=>Array.from({length:12},(_,j)=>{
        const a=-2.08+j*.26,k=d/.54
        const r=.14+.059*k+.012*Math.cos(4*a+k)
        const point=[r*Math.cos(a)*side+.018*k,r*Math.sin(a)-.011,-d-k*k*(.038*Math.cos(a*2)+.049*side)]
        return point
      }).reverse()),(i,j)=>i===4||j===0?gold:i===6||j===10?piping:
        i===5||j===1?deep:cloth)
    })
  }
  piece('Blade','smith',(_,hoop,box)=>{
    box(0,-.17,0,.054,.72,.056,'Oak')
    box(0,-.45,0,.153,.169,.423,'Trousers')
    box(0,-.45,0,.161,.178,.073,gold)
    for(const s of [-1,1])box(0,-.45,s*.201,.164,.18,.034,'Steel')
  })
  return result
}
