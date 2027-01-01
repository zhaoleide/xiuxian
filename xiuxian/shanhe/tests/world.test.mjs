import test from 'node:test'
import assert from 'node:assert/strict'
import {region, regions, location, safe, elevation, zoneName} from '../world.mjs'
import {canWalk, line, route, straight, length, dist} from '../path.mjs'

test('五张郡图的区域均可绘制，首领地名与坐标对应正确',()=>{
  const bad=[]
  for(const {id} of regions){
    const m=region(id),boss=location(m,'boss-'+id)
    for(const {name,x,y,r,biome} of m.zones){
      if(![x,y,r].every(Number.isFinite)||r<=0||typeof biome!=='string')bad.push(name)
    }
    assert.ok(m.zones.some(z=>z.x===boss.x&&z.y===boss.y&&z.name===boss.name.split(' · ')[0]),id)
  }
  assert.deepEqual(bad,[])
})

function reachable(m,a,b) {
  assert.ok(canWalk(m,a.x,a.y), 'start '+JSON.stringify(a))
  assert.ok(canWalk(m,b.x,b.y), 'end '+JSON.stringify(b))
  const path=route(m,a,b)
  assert.ok(path?.length,'unreachable '+a.id+' -> '+b.id)
  let previous=a
  for(const step of path){
    assert.ok(straight(m,previous,step),JSON.stringify([previous,step]))
    previous=step
  }
  assert.ok(dist(previous,b)<.01)
  return length(a,path)
}

test('五境、四向边境、五个不同秘境与问心台均能步行抵达',()=>{
  assert.deepEqual(regions.map(r=>[r.id,r.width,r.height,r.min,r.max]),[
    ['he',768,576,1,15],['sha',640,512,12,25],['ze',640,576,22,35],['xue',704,512,32,48],['hai',768,576,45,60]])
  let n=0
  for (const spec of regions) {
    const m=region(spec.id), start=location(m,m.start)
    assert.ok(safe(m,start))
    assert.ok(m.camps.length>=(spec.id==='he'?48:32))
    assert.equal(m.camps.filter(c=>c.boss).length,1)
    assert.equal(m.pois.filter(p=>p.type==='exit').length,spec.id==='he'?4:1)
    assert.equal(m.pois.filter(p=>p.type==='secret').length,1)
    assert.equal(m.pois.filter(p=>p.type==='event').length,1)
    assert.equal(new Set(m.pois.map(p=>p.id)).size,m.pois.length)
    for(const p of m.pois) {
      assert.ok(zoneName(m,p))
      reachable(m,start,p)
      if (p.type==='exit'){
        const next=region(p.to),back=location(next,p.returnId)
        assert.equal(back.to,m.id)
        assert.equal(back.returnId,p.id)
      }
      if(p.type==='secret'||p.type==='trial'){
        const instance=region(p.to)
        reachable(instance,location(instance,instance.start),location(instance,'leave'))
      }
    }
    for(const c of m.camps){
      assert.ok(c.level>=m.min && c.level<=m.max)
      assert.ok((c.boss && c.count===1) || (c.count>=5 && c.count<=24))
      assert.ok(!safe(m,c))
      assert.ok(canWalk(m,c.x,c.y))
      assert.ok(route(m,start,c)?.length,c.id)
    }
    n+=m.camps.length
  }
  assert.ok(n>=176)
})

test('出村、练级、入城路线都有实走距离，出门和登墙不用换场景',()=>{
  const m=region('he'), v=location(m,'village')
  const first=Math.min(...m.camps.map(c=>dist(c,v)))
  assert.ok(first/3.46>=7 && first/3.46<=17,first)
  const valley=reachable(m,v,location(m,'gu'))/3.46
  const city=reachable(m,v,location(m,'southGate'))/3.46
  assert.ok(valley>=40&&valley<=77,valley)
  assert.ok(city>=60&&city<=120,city)
  assert.ok(m.mainRoadLength/3.46>=240&&m.mainRoadLength/3.46<=360)
  const high=location(m,'parapet')
  assert.ok(elevation(m,high)>3)
  reachable(m,v,high)
  reachable(m,high,location(m,'north'))
  assert.ok(safe(m,high))
  assert.ok(!canWalk(m,355,344.5))
  assert.ok(!line(m,{x:355,y:332},{x:355,y:352}))
  assert.ok(straight(m,{x:392,y:331},{x:392,y:352}))
})

test('石桥过河、窄河可隔岸施法，禁穿房、墙与水面',()=>{
  const m=region('he')
  assert.ok(straight(m,{x:189,y:436},{x:238,y:436}))
  const a={x:199,y:420}, b={x:231,y:420}
  assert.ok(!straight(m,a,b))
  assert.ok(line(m,a,b))
  assert.ok(reachable(m,a,b)>dist(a,b)+7)
  assert.equal(route(m,a,{x:215,y:420}),null)
  assert.ok(!canWalk(m,-1,0))
  assert.equal(route(m,a,{x:Infinity,y:1}),null)
  for(const p of m.props.filter(o=>o.solid)) assert.ok(!canWalk(m,p.x,p.y),p.type)
})

test('竹林有一条雷法射程内可以打到对岸的窄溪',()=>{
  const m=region('he'),a={x:139,y:384},b={x:139,y:391}
  assert.ok(line(m,a,b)&&!straight(m,a,b))
  assert.ok(reachable(m,a,b)>15)
})

test('城门两侧的砖石和城内巡道之间有边界，门洞可通行',()=>{
  const m=region('he')
  assert.ok(!canWalk(m,397,342))
  assert.ok(canWalk(m,393,342))
  assert.ok(canWalk(m,326,325))
  assert.ok(elevation(m,{x:320,y:325})>2.8)
})

test('城墙四角可达，不能从侧面跳上马道',()=>{
  const m=region('he'),v=location(m,'village')
  assert.equal(straight(m,{x:319.25,y:322.49},{x:319.25,y:322.51}),false)
  for(const p of [{x:316,y:260},{x:468,y:302},{x:461,y:235},{x:320,y:325}])reachable(m,v,p)
})
test('道路中心线逐段可走，官道不会钻进城墙或水里',()=>{
  for(const {id} of regions){
    const map=region(id)
    for(const {points} of map.roads){
      for(let i=1;i<points.length;i++)
        assert.ok(straight(map,points[i-1],points[i]),id+': '+JSON.stringify(points[i]))
    }
    assert.ok(map.connected instanceof Uint8Array)
  }
})
